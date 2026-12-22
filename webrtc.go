package main

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha1"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"hash/crc32"
	"net"
	"net/netip"
	"sync"
	"time"
)

// WebRTC plays the passive end of a WebRTC connection (-webrtc HOST:PORT) for as long as it takes the
// browser to speak first: it answers the browser's STUN checks, which makes the browser open DTLS,
// and keeps the ClientHello. It never answers DTLS, so no connection is ever made.
//
// The page builds the server's SDP answer itself (web/webrtc.js). The ICE user name is the visit's
// id and the password derives from it, so a check is tied to a live visit and can't be forged:
// anything else is dropped without an answer. An answer is never much longer than its request.
type WebRTC struct {
	store  *Store
	host   string
	port   uint16
	secret []byte

	mu    sync.Mutex
	peers map[netip.AddrPort]*rtcPeer
}

// rtcPeer is an address that passed a STUN check, and the ClientHello it is sending.
type rtcPeer struct {
	session *Session
	seen    time.Time
	hello   []byte // the handshake body, filled as fragments come
	have    []bool
	done    bool
}

const (
	maxPeers = 4096
	peerTTL  = 30 * time.Second
	maxHello = 16 << 10
)

// NewWebRTC listens on every address at hostport's port. Its host is what visitors are told to reach.
func NewWebRTC(store *Store, hostport string) (*WebRTC, *net.UDPConn, error) {
	host, portText, err := net.SplitHostPort(hostport)
	if err != nil {
		return nil, nil, err
	}
	port, err := net.LookupPort("udp", portText)
	if err != nil || host == "" {
		return nil, nil, fmt.Errorf("%q must be HOST:PORT", hostport)
	}
	conn, err := net.ListenUDP("udp", &net.UDPAddr{Port: port})
	if err != nil {
		return nil, nil, err
	}
	if err := answerFromSameAddress(conn); err != nil {
		conn.Close()
		return nil, nil, err
	}
	w := &WebRTC{store: store, host: host, port: uint16(port), secret: make([]byte, 32), peers: map[netip.AddrPort]*rtcPeer{}}
	if _, err := rand.Read(w.secret); err != nil {
		return nil, nil, err
	}
	return w, conn, nil
}

func (w *WebRTC) password(sid string) string {
	m := hmac.New(sha256.New, w.secret)
	m.Write([]byte(sid))
	return hex.EncodeToString(m.Sum(nil))[:32]
}

// Serve reads packets until the connection closes.
func (w *WebRTC) Serve(conn *net.UDPConn) error {
	buf, oob := make([]byte, 2048), make([]byte, 128)
	for {
		n, extra, _, from, err := conn.ReadMsgUDPAddrPort(buf, oob)
		if errors.Is(err, net.ErrClosed) {
			return err
		}
		if err != nil {
			continue // an ICMP error for an earlier answer
		}
		if answer := w.packet(buf[:n], netip.AddrPortFrom(from.Addr().Unmap(), from.Port()), time.Now()); answer != nil {
			_, _, _ = conn.WriteMsgUDPAddrPort(answer, sameAddress(oob[:extra]), from)
		}
	}
}

// packet handles one datagram and returns the answer, if it gets one. The first byte tells STUN from
// DTLS (RFC 7983).
func (w *WebRTC) packet(b []byte, from netip.AddrPort, now time.Time) []byte {
	switch {
	case len(b) >= 20 && b[0] < 4:
		return w.check(b, from, now)
	case len(b) >= 13 && b[0] >= 20 && b[0] < 64:
		w.mu.Lock()
		defer w.mu.Unlock()
		if p := w.peers[from]; p != nil && !p.done {
			p.dtls(b)
		}
	}
	return nil
}

const stunMagic = 0x2112A442

// stunAttr is one STUN attribute, in wire order.
type stunAttr struct {
	Type  uint16
	Value []byte
	at    int // where it starts in the message
}

func stunAttrs(b []byte) ([]stunAttr, bool) {
	if len(b) < 20 || binary.BigEndian.Uint32(b[4:]) != stunMagic || int(binary.BigEndian.Uint16(b[2:])) != len(b)-20 {
		return nil, false
	}
	var out []stunAttr
	for p := 20; p < len(b); {
		if len(b) < p+4 {
			return nil, false
		}
		n := int(binary.BigEndian.Uint16(b[p+2:]))
		if len(b) < p+4+n {
			return nil, false
		}
		out = append(out, stunAttr{binary.BigEndian.Uint16(b[p:]), b[p+4 : p+4+n], p})
		p += 4 + (n+3)&^3
	}
	return out, true
}

// stunIntegrity is the HMAC of a message up to its MESSAGE-INTEGRITY attribute, which starts at at.
func stunIntegrity(b []byte, at int, password string) []byte {
	head := append([]byte(nil), b[:at]...)
	binary.BigEndian.PutUint16(head[2:], uint16(at-20+24))
	m := hmac.New(sha1.New, []byte(password))
	m.Write(head)
	return m.Sum(nil)
}

// check answers a binding request signed for a live visit, and remembers where it came from.
func (w *WebRTC) check(b []byte, from netip.AddrPort, now time.Time) []byte {
	attrs, ok := stunAttrs(b)
	if !ok || binary.BigEndian.Uint16(b) != 1 {
		return nil
	}
	var session *Session
	signed := false
	for _, a := range attrs {
		switch a.Type {
		case 0x0006: // USERNAME: ours, a colon, theirs
			if len(a.Value) > 33 && a.Value[32] == ':' {
				session = w.store.Get(string(a.Value[:32]))
			}
		case 0x0008: // MESSAGE-INTEGRITY
			signed = session != nil && hmac.Equal(a.Value, stunIntegrity(b, a.at, w.password(session.ID)))
		}
	}
	if !signed {
		return nil
	}
	w.mu.Lock()
	p := w.peers[from]
	if p == nil || p.session != session {
		w.expire(now)
		if len(w.peers) >= maxPeers {
			w.mu.Unlock()
			return nil
		}
		p = &rtcPeer{session: session}
		w.peers[from] = p
	}
	p.seen = now
	w.mu.Unlock()
	session.setSTUN(attrs, from.Addr())
	return stunSuccess(b[4:20], from, w.password(session.ID))
}

func (w *WebRTC) expire(now time.Time) {
	for a, p := range w.peers {
		if now.Sub(p.seen) > peerTTL {
			delete(w.peers, a)
		}
	}
}

// stunSuccess is a binding response: XOR-MAPPED-ADDRESS, MESSAGE-INTEGRITY, FINGERPRINT.
func stunSuccess(cookieAndID []byte, to netip.AddrPort, password string) []byte {
	b := append([]byte{1, 1, 0, 0}, cookieAndID...)
	addr := to.Addr().AsSlice()
	family := byte(1)
	if len(addr) == 16 {
		family = 2
	}
	for i := range addr {
		addr[i] ^= cookieAndID[i]
	}
	b = append(b, 0, 0x20, 0, byte(4+len(addr)), 0, family)
	b = binary.BigEndian.AppendUint16(b, to.Port()^(stunMagic>>16))
	b = append(b, addr...)
	sum := stunIntegrity(b, len(b), password)
	b = append(append(b, 0, 8, 0, 20), sum...)
	binary.BigEndian.PutUint16(b[2:], uint16(len(b)-20+8))
	crc := crc32.ChecksumIEEE(b) ^ 0x5354554e
	return binary.BigEndian.AppendUint32(append(b, 0x80, 0x28, 0, 4), crc)
}

// dtls collects the ClientHello from a datagram's records. Chrome's post-quantum key share makes it
// longer than one packet, so it comes in fragments, in any order.
func (p *rtcPeer) dtls(b []byte) {
	for len(b) >= 13 {
		n := int(binary.BigEndian.Uint16(b[11:]))
		if len(b) < 13+n {
			return
		}
		record, version := b[13:13+n], binary.BigEndian.Uint16(b[1:])
		// Handshake, epoch 0, and a first message of type ClientHello.
		if b[0] == 22 && b[3] == 0 && b[4] == 0 {
			for len(record) >= 12 {
				total := int(record[1])<<16 | int(record[2])<<8 | int(record[3])
				off := int(record[6])<<16 | int(record[7])<<8 | int(record[8])
				size := int(record[9])<<16 | int(record[10])<<8 | int(record[11])
				if record[0] != 1 || total > maxHello || off+size > total || len(record) < 12+size {
					break
				}
				if p.hello == nil {
					p.hello, p.have = make([]byte, total), make([]bool, total)
				}
				if len(p.hello) != total {
					break
				}
				copy(p.hello[off:], record[12:12+size])
				for i := off; i < off+size; i++ {
					p.have[i] = true
				}
				record = record[12+size:]
			}
			if p.complete() {
				p.done = true
				if h, err := parseDTLSHello(p.hello, version); err == nil {
					p.session.setDTLS(h)
				}
				p.hello, p.have = nil, nil
				return
			}
		}
		b = b[13+n:]
	}
}

func (p *rtcPeer) complete() bool {
	for _, ok := range p.have {
		if !ok {
			return false
		}
	}
	return len(p.have) > 0
}

// parseDTLSHello parses a DTLS ClientHello's body, which is TLS's with a cookie after the session id.
func parseDTLSHello(body []byte, recordVersion uint16) (*ClientHello, error) {
	r := &reader{b: body}
	r.bytes(34)
	r.vec8()
	before := len(body) - len(r.b)
	r.vec8()
	if r.err != nil {
		return nil, r.err
	}
	tls := append(append([]byte{1, 0, 0, 0}, body[:before]...), r.b...)
	h, err := ParseClientHello(tls, recordVersion)
	if h != nil {
		h.Datagram = true
	}
	return h, err
}

// What a visit's report keeps ("webrtc"): no address, user name or password.

var stunNames = map[uint16]string{
	0x0006: "USERNAME", 0x0008: "MESSAGE-INTEGRITY", 0x0024: "PRIORITY", 0x0025: "USE-CANDIDATE", 0x001c: "MESSAGE-INTEGRITY-SHA256",
	0x8022: "SOFTWARE", 0x8028: "FINGERPRINT", 0x8029: "ICE-CONTROLLED", 0x802a: "ICE-CONTROLLING",
	0xc057: "GOOG-NETWORK-INFO", 0xc058: "GOOG-LAST-ICE-CHECK-RECEIVED", 0xc059: "GOOG-MISC-INFO", 0xc060: "GOOG-MESSAGE-INTEGRITY-32",
}

// sameVisitor compares the address a page's request came from with WebRTC's: "same", "different" or
// "other family". Empty when either isn't public, as behind a tunnel or Docker's IPv6 proxy. An IPv6
// device has many addresses, so only the network half counts.
func sameVisitor(page string, rtc netip.Addr) string {
	p, err := netip.ParseAddrPort(page)
	if err != nil {
		return ""
	}
	a, b := p.Addr().Unmap().WithZone(""), rtc.Unmap().WithZone("")
	for _, x := range []netip.Addr{a, b} {
		if !x.IsGlobalUnicast() || x.IsPrivate() {
			return ""
		}
	}
	if a.Is4() != b.Is4() {
		return "other family"
	}
	bits := 32
	if a.Is6() {
		bits = 64
	}
	if netip.PrefixFrom(a, bits).Masked().Contains(b) {
		return "same"
	}
	return "different"
}

// setSTUN keeps the attributes of the visit's first check, in order.
func (v *Session) setSTUN(attrs []stunAttr, from netip.Addr) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.webrtc["stun"] != nil {
		return
	}
	names := make([]string, len(attrs))
	out := map[string]any{}
	for i, a := range attrs {
		if names[i] = stunNames[a.Type]; names[i] == "" {
			names[i] = fmt.Sprintf("0x%04x", a.Type)
		}
		switch a.Type {
		case 0x0006:
			out["ufrag_length"] = len(a.Value) - 33
		case 0x8022:
			out["software"] = string(a.Value)
		}
	}
	out["attributes"] = names
	if v.webrtc == nil {
		v.webrtc = map[string]any{}
	}
	v.webrtc["stun"] = out
	if page, ok := v.base["ip"].(string); ok {
		if same := sameVisitor(page, from); same != "" {
			v.webrtc["address"] = same
		}
	}
}

func (v *Session) setDTLS(h *ClientHello) {
	r := h.Report(0)
	d := map[string]any{"record_version": versionName(h.RecordVersion), "hello_version": versionName(h.LegacyVersion),
		"ja4": r.JA4, "ja4_r": r.JA4R, "ciphers": r.Ciphers, "extensions": r.Extensions}
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.webrtc == nil {
		v.webrtc = map[string]any{}
	}
	if v.webrtc["dtls"] == nil {
		v.webrtc["dtls"] = d
	}
}

// offerTo is what the frame needs to reach this server for a visit: the password, then its
// addresses as ip:port, separated by spaces. The host is looked up each time, since a home
// connection's address changes. Empty without -webrtc or when the lookup fails.
func (w *WebRTC) offerTo(sid string) string {
	if w == nil {
		return ""
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	addrs, err := net.DefaultResolver.LookupNetIP(ctx, "ip", w.host)
	if err != nil {
		return ""
	}
	out := w.password(sid)
	for _, a := range addrs {
		out += " " + netip.AddrPortFrom(a.Unmap(), w.port).String()
	}
	return out
}
