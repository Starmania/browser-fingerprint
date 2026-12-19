package main

import (
	"bytes"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"testing"

	"golang.org/x/net/http2"
	"golang.org/x/net/http2/hpack"
)

func vec16(b ...byte) []byte { return append(binary.BigEndian.AppendUint16(nil, uint16(len(b))), b...) }

// testHello builds a Chrome-like ClientHello with GREASE values throughout.
func testHello() []byte {
	ext := func(t uint16, d []byte) []byte {
		out := binary.BigEndian.AppendUint16(nil, t)
		return append(out, vec16(d...)...)
	}
	var exts []byte
	exts = append(exts, ext(0x0a0a, nil)...)
	sniName := []byte("example.com")
	sni := append([]byte{0}, vec16(sniName...)...)
	exts = append(exts, ext(0, vec16(sni...))...)
	exts = append(exts, ext(10, vec16(0x1a, 0x1a, 0, 29, 0, 23))...)
	exts = append(exts, ext(11, []byte{1, 0})...)
	exts = append(exts, ext(13, vec16(0x04, 0x03, 0x08, 0x04))...)
	exts = append(exts, ext(16, vec16(2, 'h', '2', 8, 'h', 't', 't', 'p', '/', '1', '.', '1'))...)
	exts = append(exts, ext(43, []byte{6, 0x2a, 0x2a, 3, 4, 3, 3})...)
	exts = append(exts, ext(45, []byte{2, 1, 0})...)
	exts = append(exts, ext(27, []byte{2, 0, 2})...)

	body := []byte{3, 3}
	body = append(body, bytes.Repeat([]byte{0xab}, 32)...)
	body = append(body, 0)
	body = append(body, vec16(0x3a, 0x3a, 0x13, 0x01, 0xc0, 0x2b)...)
	body = append(body, 1, 0)
	body = append(body, vec16(exts...)...)
	return append([]byte{1, byte(len(body) >> 16), byte(len(body) >> 8), byte(len(body))}, body...)
}

func record(payload []byte) []byte {
	return append([]byte{22, 3, 1, byte(len(payload) >> 8), byte(len(payload))}, payload...)
}

func TestFingerprintsOfHello(t *testing.T) {
	hs := testHello()
	h, err := ParseClientHello(hs, 0x0301)
	if err != nil {
		t.Fatal(err)
	}
	if want := "771,4865-49195,0-10-11-13-16-43-45-27,29-23,0"; h.JA3() != want {
		t.Errorf("JA3 = %q, want %q", h.JA3(), want)
	}
	// Sorted extensions without SNI and ALPN, then signatures in wire order.
	ja4, raw := h.JA4()
	if want := "t13d0208h2_1301,c02b_000a,000b,000d,001b,002b,002d_0403,0804"; raw != want {
		t.Errorf("ja4_r = %q, want %q", raw, want)
	}
	if want := "t13d0208h2_" + sha12("1301,c02b") + "_" + sha12("000a,000b,000d,001b,002b,002d_0403,0804"); ja4 != want {
		t.Errorf("ja4 = %q, want %q", ja4, want)
	}
	// Extensions sort as strings and GREASE stays in, exactly as tls.peet.ws prints them.
	if want := "GREASE-772-771|2-1.1|GREASE-29-23|1027-2052|1|2|GREASE-4865-49195|0-10-11-13-16-27-43-45-GREASE"; h.PeetPrint() != want {
		t.Errorf("peetprint = %q, want %q", h.PeetPrint(), want)
	}
}

func TestHelloSpanningRecords(t *testing.T) {
	hs := testHello()
	stream := append(record(hs[:50]), record(hs[50:])...)
	stream = append(stream, 23, 3, 3, 0, 0) // application data after the hello must not be read
	got, rv, ok, err := helloRecords(stream)
	if err != nil || !ok || rv != 0x0301 || !bytes.Equal(got, hs) {
		t.Fatalf("got ok=%v err=%v rv=%x, same=%v", ok, err, rv, bytes.Equal(got, hs))
	}
	if _, _, ok, _ := helloRecords(record(hs)[:40]); ok {
		t.Error("a truncated stream must ask for more bytes")
	}
	if _, _, _, err := helloRecords([]byte{23, 3, 3, 0, 1, 0}); err == nil {
		t.Error("a non-handshake stream must fail")
	}
}

func TestMalformedHelloDoesNotPanic(t *testing.T) {
	hs := testHello()
	for i := range hs {
		h, err := ParseClientHello(hs[:i], 0x0301)
		if err == nil && h != nil {
			h.Report(0x0304)
		}
	}
	// A mutated hello can parse with nonsense inside its extensions; rendering must survive that.
	for i := range hs {
		m := append([]byte(nil), hs...)
		m[i] ^= 0xff
		if h, err := ParseClientHello(m, 0x0301); err == nil {
			h.Report(0x0304)
		}
	}
}

// The expected signature is what tls.peet.ws reported for this SYN's options.
func TestParseSYNMatchesPeet(t *testing.T) {
	opts, _ := hex.DecodeString("020405640402080a487efd76000000000103030a")
	b := make([]byte, 40+len(opts))
	b[0] = 0x45
	binary.BigEndian.PutUint16(b[4:], 5978)
	b[6] = 0x40
	b[8] = 46
	copy(b[12:], []byte{90, 48, 214, 142})
	copy(b[16:], []byte{205, 185, 123, 167})
	binary.BigEndian.PutUint16(b[20:], 63460)
	binary.BigEndian.PutUint16(b[22:], 443)
	b[32] = byte((20+len(opts))/4) << 4
	binary.BigEndian.PutUint16(b[34:], 64860)
	copy(b[40:], opts)
	s, err := ParseSYN(b)
	if err != nil {
		t.Fatal(err)
	}
	if want := "4:46+?:0:1380:64860,10:mss,sok,ts,nop,ws:df,id+:0"; s.P0f() != want {
		t.Errorf("p0f = %q, want %q", s.P0f(), want)
	}
	if want := "mss,sackOK,timestamp,nop,wscale"; s.OptionOrder != want {
		t.Errorf("option order = %q, want %q", s.OptionOrder, want)
	}
	for i := range b {
		_, _ = ParseSYN(b[:i]) // must not panic
	}
}

func encodeHeaders(enc *hpack.Encoder, buf *bytes.Buffer, kv ...string) []byte {
	buf.Reset()
	for i := 0; i < len(kv); i += 2 {
		_ = enc.WriteField(hpack.HeaderField{Name: kv[i], Value: kv[i+1]})
	}
	return append([]byte(nil), buf.Bytes()...)
}

func TestH2TapAcrossArbitraryReads(t *testing.T) {
	var wire, hb bytes.Buffer
	enc := hpack.NewEncoder(&hb)
	wire.WriteString(h2Preface)
	fr := http2.NewFramer(&wire, nil)
	_ = fr.WriteSettings(http2.Setting{ID: 1, Val: 65536}, http2.Setting{ID: 2, Val: 0})
	_ = fr.WriteWindowUpdate(0, 15663105)
	block := encodeHeaders(enc, &hb, ":method", "GET", ":authority", "a", ":scheme", "https", ":path", "/one", "zebra", "1", "apple", "2")
	_ = fr.WriteHeaders(http2.HeadersFrameParam{StreamID: 1, BlockFragment: block[:3], EndStream: true, Priority: http2.PriorityParam{Weight: 255, Exclusive: true}})
	_ = fr.WriteContinuation(1, true, block[3:])
	_ = fr.WriteData(1, false, bytes.Repeat([]byte{'x'}, 5000))
	_ = fr.WritePriority(7, http2.PriorityParam{StreamDep: 3, Weight: 9}) // after the first request: not fingerprint
	_ = fr.WriteWindowUpdate(0, 42)
	block = encodeHeaders(enc, &hb, ":method", "POST", ":path", "/two", ":scheme", "https", ":authority", "a")
	_ = fr.WriteHeaders(http2.HeadersFrameParam{StreamID: 3, BlockFragment: block, EndHeaders: true})

	for _, chunk := range []int{1, 7, 100, wire.Len()} {
		log := &wireLog{}
		tap := newH2Tap(log)
		b := wire.Bytes()
		for len(b) > 0 {
			n := min(chunk, len(b))
			tap.feed(b[:n])
			b = b[n:]
		}
		one := log.take("GET", "/one")
		two := log.take("POST", "/two")
		if one == nil || two == nil {
			t.Fatalf("chunk %d: one=%v two=%v", chunk, one, two)
		}
		if got := fmt.Sprint(one.Headers[4:]); got != "[[zebra 1] [apple 2]]" {
			t.Errorf("chunk %d: order lost: %s", chunk, got)
		}
		if p := one.Frame.Priority; p == nil || p.Weight != 256 || p.Exclusive != 1 {
			t.Errorf("chunk %d: priority = %+v", chunk, p)
		}
		tap.mu.Lock()
		first, second := tap.akamai(one), tap.akamai(two)
		tap.mu.Unlock()
		if want := "1:65536;2:0|15663105|0|m,a,s,p"; first != want {
			t.Errorf("chunk %d: akamai = %q, want %q", chunk, first, want)
		}
		if want := "1:65536;2:0|15663105|0|m,p,s,a"; second != want {
			t.Errorf("chunk %d: akamai = %q, want %q", chunk, second, want)
		}
		if len(tap.buf) != 0 {
			t.Errorf("chunk %d: %d bytes left buffered", chunk, len(tap.buf))
		}
	}
}

func TestH1TapKeepsCaseOrderAndSkipsBodies(t *testing.T) {
	stream := "POST /a HTTP/1.1\r\nHost: x\r\nContent-Length: 22\r\nX-Zed: 1\r\nAccept: 2\r\n\r\n" +
		"GET /fake HTTP/1.1\r\n\r\n" + // a body that looks like a request
		"GET /b HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\n\r\n" +
		"GET /opaque HTTP/1.1\r\n\r\n"
	for _, chunk := range []int{1, 13, len(stream)} {
		log := &wireLog{}
		tap := &h1Tap{log: log}
		for s := stream; len(s) > 0; {
			n := min(chunk, len(s))
			tap.feed([]byte(s[:n]))
			s = s[n:]
		}
		a := log.take("POST", "/a")
		if a == nil || a.Headers[2][0] != "X-Zed" {
			t.Fatalf("chunk %d: /a = %+v", chunk, a)
		}
		if log.take("GET", "/fake") != nil {
			t.Errorf("chunk %d: parsed a request body as a request", chunk)
		}
		if log.take("GET", "/b") == nil {
			t.Errorf("chunk %d: missed the request after the body", chunk)
		}
		if log.take("GET", "/opaque") != nil {
			t.Errorf("chunk %d: parsed bytes after an upgrade", chunk)
		}
	}
}

// Every slot in the reference profile must keep its form when passed through orderEntry, or orders
// produced here would not be comparable with the baselines'.
func TestOrderEntryAgreesWithReferenceProfile(t *testing.T) {
	raw, err := os.ReadFile("reference/chrome-158-linux.json")
	if err != nil {
		t.Fatal(err)
	}
	var p struct {
		Transport struct {
			Requests struct {
				Headers map[string][]string `json:"headers"`
			} `json:"requests"`
		} `json:"transport"`
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		t.Fatal(err)
	}
	for kind, order := range p.Transport.Requests.Headers {
		for _, slot := range order {
			name, value, fixed := strings.Cut(slot, ": ")
			if !fixed {
				value = "anything"
			}
			if got := orderEntry(kind, name, value); got != slot {
				t.Errorf("%s: %q became %q", kind, slot, got)
			}
		}
	}
	if len(p.Transport.Requests.Headers) != len(requestKinds) {
		t.Errorf("reference has %d kinds, this service captures %d", len(p.Transport.Requests.Headers), len(requestKinds))
	}
}
