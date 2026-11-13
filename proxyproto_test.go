package main

import (
	"context"
	"crypto/tls"
	"encoding/binary"
	"net"
	"net/http"
	"testing"
	"time"

	"golang.org/x/net/http2"
)

// proxyV2Header builds what haproxy's send-proxy-v2 sends for an IPv6 client, plus tlv.
func proxyV2Header(src net.IP, srcPort uint16, tlv ...byte) []byte {
	body := make([]byte, 36, 36+len(tlv))
	copy(body[0:16], src.To16())
	copy(body[16:32], net.ParseIP("2001:db8::443").To16())
	binary.BigEndian.PutUint16(body[32:], srcPort)
	binary.BigEndian.PutUint16(body[34:], 443)
	body = append(body, tlv...)
	h := append([]byte{}, proxyV2Sig...)
	h = append(h, 0x21, 0x21, 0, byte(len(body)))
	return append(h, body...)
}

func TestProxyProtocolReportsClientAndDropsSYN(t *testing.T) {
	testProxyProtocol(t, nil)
}

// A Linux SYN to [2001:db8::443]:443: MSS 1440, SACK, timestamps, window scale 7.
const forwardedSYN = "6000000000280640" + "20010db8000000000000000000000001" + "20010db8000000000000000000000443" +
	"c73801bb1234567800000000a002fd2000000000" + "020405a00402080a0001020300000000" + "01030307"

func TestProxyProtocolForwardsSYN(t *testing.T) {
	hexSYN := []byte(forwardedSYN)
	tlv := append([]byte{tlvSYN, byte(len(hexSYN) >> 8), byte(len(hexSYN))}, hexSYN...)
	testProxyProtocol(t, tlv)
}

func testProxyProtocol(t *testing.T, tlv []byte) {
	cert, err := loadCert("", "", "localhost")
	if err != nil {
		t.Fatal(err)
	}
	lc := net.ListenConfig{Control: listenControl}
	ln, err := lc.Listen(context.Background(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	_, handler := NewApp(NewStore(time.Minute, 3), "localhost", "cross.example", "")
	srv := NewServer(&tls.Config{Certificates: []tls.Certificate{cert}}, handler, ln.Addr())
	srv.ProxyProtocol = true
	go srv.Serve(ln) //nolint:errcheck // ends with the listener

	client := &http.Client{Transport: &http2.Transport{
		TLSClientConfig: &tls.Config{InsecureSkipVerify: true},
		DialTLSContext: func(ctx context.Context, network, _ string, cfg *tls.Config) (net.Conn, error) {
			c, err := net.Dial(network, ln.Addr().String())
			if err != nil {
				return nil, err
			}
			if _, err := c.Write(proxyV2Header(net.ParseIP("2001:db8::1"), 51000, tlv...)); err != nil {
				return nil, err
			}
			return tls.Client(c, cfg), nil
		},
	}}
	all := getJSON(t, client, "https://localhost/api/all")
	if all["ip"] != "[2001:db8::1]:51000" {
		t.Errorf("ip = %v", all["ip"])
	}
	tcp, ok := all["tcpip"].(map[string]any)
	switch {
	case tlv == nil && ok:
		t.Errorf("tcpip present behind a proxy without a forwarded SYN: %v", tcp)
	case tlv != nil && !ok:
		t.Error("forwarded SYN not reported")
	case tlv != nil:
		syn := tcp["tcp_syn"].(map[string]any)
		if syn["src_ip"] != "2001:db8::1" || syn["mss"] != float64(1440) || syn["window_scale"] != float64(7) {
			t.Errorf("syn = %v", syn)
		}
	}
	if all["tls"] == nil {
		t.Error("no tls section")
	}

	// A connection without the header is refused.
	c, err := tls.Dial("tcp", ln.Addr().String(), &tls.Config{InsecureSkipVerify: true})
	if err == nil {
		c.Close()
		t.Error("plain TLS accepted while PROXY protocol is required")
	}
}
