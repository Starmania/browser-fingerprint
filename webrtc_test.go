package main

import (
	"bytes"
	"encoding/binary"
	"encoding/hex"
	"hash/crc32"
	"net/netip"
	"os"
	"strings"
	"testing"
	"time"
)

func testRTC(t *testing.T) (*WebRTC, *Session) {
	t.Helper()
	w := &WebRTC{store: NewStore(time.Minute, 3), secret: []byte("secret"), peers: map[netip.AddrPort]*rtcPeer{}}
	return w, w.store.New(map[string]any{"ip": "198.51.100.7:443"})
}

// signedCheck is a browser's binding request for a visit.
func signedCheck(sid, password string) []byte {
	b := append([]byte{0, 1, 0, 0, 0x21, 0x12, 0xa4, 0x42}, bytes.Repeat([]byte{7}, 12)...)
	add := func(typ uint16, v []byte) {
		b = binary.BigEndian.AppendUint16(b, typ)
		b = binary.BigEndian.AppendUint16(b, uint16(len(v)))
		b = append(append(b, v...), make([]byte, (4-len(v)%4)%4)...)
	}
	add(0x0006, []byte(sid+":abcd"))
	add(0x0024, []byte{1, 2, 3, 4})
	add(0x0008, stunIntegrity(b, len(b), password))
	binary.BigEndian.PutUint16(b[2:], uint16(len(b)-20))
	return b
}

func hexPackets(t *testing.T, name string) (out [][]byte) {
	t.Helper()
	raw, err := os.ReadFile("testdata/dtls/" + name + ".hex")
	if err != nil {
		t.Fatal(err)
	}
	for _, line := range strings.Fields(string(raw)) {
		b, err := hex.DecodeString(line)
		if err != nil {
			t.Fatal(err)
		}
		out = append(out, b)
	}
	return out
}

func TestCheckAnswersOnlyLiveVisits(t *testing.T) {
	w, s := testRTC(t)
	now, from := time.Now(), netip.MustParseAddrPort("198.51.100.7:5000")
	good := signedCheck(s.ID, w.password(s.ID))
	answer := w.packet(good, from, now)
	attrs, ok := stunAttrs(answer)
	if !ok || answer[0] != 1 || answer[1] != 1 || len(attrs) != 3 || !bytes.Equal(answer[4:20], good[4:20]) {
		t.Fatalf("answer %x", answer)
	}
	if port := binary.BigEndian.Uint16(attrs[0].Value[2:]) ^ 0x2112; port != 5000 {
		t.Errorf("mapped port %d", port)
	}
	if !bytes.Equal(attrs[1].Value, stunIntegrity(answer, attrs[1].at, w.password(s.ID))) {
		t.Error("the answer isn't signed")
	}
	if crc := crc32.ChecksumIEEE(answer[:attrs[2].at]) ^ 0x5354554e; binary.BigEndian.Uint32(attrs[2].Value) != crc {
		t.Error("wrong checksum")
	}
	if len(answer) > len(good) {
		t.Errorf("a %d byte answer to %d bytes", len(answer), len(good))
	}
	got := s.View()["webrtc"].(map[string]any)
	if got["address"] != "same" || strings.Join(got["stun"].(map[string]any)["attributes"].([]string), " ") != "USERNAME PRIORITY MESSAGE-INTEGRITY" {
		t.Errorf("kept %v", got)
	}

	forged := append([]byte(nil), good...)
	forged[len(forged)-1] ^= 1
	unsigned := append([]byte(nil), good[:len(good)-24]...)
	binary.BigEndian.PutUint16(unsigned[2:], uint16(len(unsigned)-20))
	for name, b := range map[string][]byte{
		"forged": forged, "unsigned": unsigned, "cut": good[:len(good)-3], "short": good[:10], "empty": {},
		"unknown visit": signedCheck(strings.Repeat("0", 32), w.password(s.ID)), "response": answer,
		"plain binding request": append([]byte{0, 1, 0, 0}, good[4:20]...), "quic": append([]byte{0xc0}, good...),
	} {
		if a := w.packet(b, netip.MustParseAddrPort("203.0.113.1:1"), now); a != nil {
			t.Errorf("%s: answered %x", name, a)
		}
	}
	if len(w.peers) != 1 {
		t.Errorf("%d peers", len(w.peers))
	}
}

// Real hellos, as each engine's packets came in.
func TestDTLSHello(t *testing.T) {
	from := netip.MustParseAddrPort("198.51.100.7:5000")
	for name, want := range map[string]string{"chromium": "dd3i140900_fa23b50283d1_5b7924170461", "firefox": "dd3i0910wc_", "webkit": "dd3i140900_fa23b50283d1_01b4b87481e4"} {
		packets := hexPackets(t, name)
		reversed := make([][]byte, len(packets))
		for i, p := range packets {
			reversed[len(packets)-1-i] = p
		}
		for order, list := range map[string][][]byte{"in order": packets, "reversed": reversed, "repeated": append(append([][]byte{}, packets[:1]...), packets...)} {
			w, s := testRTC(t)
			w.packet(signedCheck(s.ID, w.password(s.ID)), from, time.Now())
			for _, p := range list {
				if a := w.packet(p, from, time.Now()); a != nil {
					t.Errorf("%s: answered DTLS", name)
				}
			}
			d, _ := s.View()["webrtc"].(map[string]any)["dtls"].(map[string]any)
			if d == nil || !strings.HasPrefix(d["ja4"].(string), want) {
				t.Errorf("%s %s: %v", name, order, d["ja4"])
			}
		}
	}
}

// Without a signed check first, or malformed, a hello leaves nothing and nothing breaks.
func TestDTLSRubbish(t *testing.T) {
	from := netip.MustParseAddrPort("198.51.100.7:5000")
	hello := hexPackets(t, "firefox")[0]
	w, s := testRTC(t)
	w.packet(hello, from, time.Now())
	if s.View()["webrtc"] != nil || len(w.peers) != 0 {
		t.Error("kept a hello from an unknown address")
	}
	w.packet(signedCheck(s.ID, w.password(s.ID)), from, time.Now())
	for i := range hello {
		w.packet(hello[:i], from, time.Now())
		bad := append([]byte(nil), hello...)
		bad[i] ^= 0xff
		w.peers[from].done, w.peers[from].hello, w.peers[from].have = false, nil, nil
		w.packet(bad, from, time.Now())
	}
}

func TestSameVisitor(t *testing.T) {
	for _, c := range [][3]string{
		{"198.51.100.7:1", "198.51.100.7", "same"}, {"198.51.100.7:1", "198.51.100.8", "different"}, {"[2001:db8:1:2::1]:1", "2001:db8:1:2::9", "same"},
		{"[2001:db8:1:2::1]:1", "2001:db8:1:3::1", "different"}, {"198.51.100.7:1", "2001:db8::1", "other family"}, {"198.51.100.7:1", "172.18.0.1", ""}, {"127.0.0.1:1", "198.51.100.7", ""}, {"", "198.51.100.7", ""},
	} {
		if got := sameVisitor(c[0], netip.MustParseAddr(c[1])); got != c[2] {
			t.Errorf("%s and %s: %q, want %q", c[0], c[1], got, c[2])
		}
	}
}
