package main

import (
	"bytes"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net"
	"time"
)

// proxyV2Sig opens every PROXY protocol v2 header.
var proxyV2Sig = []byte("\r\n\r\n\x00\r\nQUIT\n")

// tlvSYN is the PROXY v2 TLV type (from the custom 0xE0-0xEF range) carrying the client's SYN
// as hex: IP and TCP headers, as TCP_SAVED_SYN returns them. The front haproxy fills it from a map
// that its syn-capture daemon keeps.
const tlvSYN = 0xE0

// proxyConn is a connection whose real peer was announced in a PROXY protocol header.
type proxyConn struct {
	net.Conn
	remote net.Addr
	syn    []byte // the client's SYN, when the proxy forwarded it
}

func (c *proxyConn) RemoteAddr() net.Addr { return c.remote }

// readProxyV2 consumes the PROXY protocol v2 header a TCP passthrough proxy (haproxy
// send-proxy-v2) sends before the client's bytes, and returns a connection that reports the
// client's address. Bytes after the header are left unread, so the ClientHello reaches TLS intact.
// A LOCAL header (the proxy's own health check) keeps the proxy's address.
func readProxyV2(c net.Conn, timeout time.Duration) (net.Conn, error) {
	if err := c.SetReadDeadline(time.Now().Add(timeout)); err != nil {
		return nil, err
	}
	defer c.SetReadDeadline(time.Time{}) //nolint:errcheck // best effort reset
	var hdr [16]byte
	if _, err := io.ReadFull(c, hdr[:]); err != nil {
		return nil, fmt.Errorf("reading PROXY header: %w", err)
	}
	if !bytes.Equal(hdr[:12], proxyV2Sig) {
		return nil, errors.New("connection did not start with a PROXY v2 header")
	}
	if hdr[12]>>4 != 2 {
		return nil, fmt.Errorf("PROXY version %d", hdr[12]>>4)
	}
	body := make([]byte, binary.BigEndian.Uint16(hdr[14:]))
	if _, err := io.ReadFull(c, body); err != nil {
		return nil, fmt.Errorf("reading PROXY addresses: %w", err)
	}
	switch hdr[12] & 0xf {
	case 0: // LOCAL
		return c, nil
	case 1: // PROXY
	default:
		return nil, fmt.Errorf("PROXY command %d", hdr[12]&0xf)
	}
	var ip net.IP
	var port uint16
	var tlvs []byte
	switch hdr[13] {
	case 0x11: // TCP over IPv4
		if len(body) < 12 {
			return nil, errors.New("short PROXY IPv4 block")
		}
		ip, port, tlvs = net.IP(body[0:4]), binary.BigEndian.Uint16(body[8:]), body[12:]
	case 0x21: // TCP over IPv6
		if len(body) < 36 {
			return nil, errors.New("short PROXY IPv6 block")
		}
		ip, port, tlvs = net.IP(body[0:16]), binary.BigEndian.Uint16(body[32:]), body[36:]
	default: // UNSPEC or a family this service never sees
		return c, nil
	}
	if v4 := ip.To4(); v4 != nil {
		ip = v4
	}
	pc := &proxyConn{Conn: c, remote: &net.TCPAddr{IP: ip, Port: int(port)}}
	for len(tlvs) >= 3 {
		typ, n := tlvs[0], int(binary.BigEndian.Uint16(tlvs[1:]))
		if len(tlvs) < 3+n {
			break
		}
		if typ == tlvSYN && n > 0 {
			if syn, err := hex.DecodeString(string(tlvs[3 : 3+n])); err == nil {
				pc.syn = syn
			}
		}
		tlvs = tlvs[3+n:]
	}
	return pc, nil
}
