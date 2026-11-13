package main

import (
	"bufio"
	"crypto/tls"
	"fmt"
	"io"
	"strings"
	"testing"
)

// openEcho performs the /ws/echo handshake from origin and returns the connection and the status
// line of the reply.
func openEcho(t *testing.T, addr, origin string) (*tls.Conn, *bufio.Reader, string) {
	t.Helper()
	conn, err := tls.Dial("tcp", addr, &tls.Config{InsecureSkipVerify: true, NextProtos: []string{"http/1.1"}})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.Close() })
	fmt.Fprintf(conn, "GET /ws/echo HTTP/1.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nHost: x\r\nOrigin: %s\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n", origin)
	br := bufio.NewReader(conn)
	status, err := br.ReadString('\n')
	if err != nil {
		t.Fatal(err)
	}
	for {
		line, err := br.ReadString('\n')
		if err != nil || line == "\r\n" {
			break
		}
	}
	return conn, br, status
}

// maskedFrame builds a client frame, masked as RFC 6455 requires.
func maskedFrame(op byte, payload string) []byte {
	mask := [4]byte{1, 2, 3, 4}
	f := []byte{0x80 | op, 0x80 | byte(len(payload)), mask[0], mask[1], mask[2], mask[3]}
	for i := range len(payload) {
		f = append(f, payload[i]^mask[i%4])
	}
	return f
}

func TestWebSocketEchoesSixReadings(t *testing.T) {
	addr, _ := startServer(t) // primary is addr itself
	conn, br, status := openEcho(t, addr, "https://"+addr)
	if !strings.HasPrefix(status, "HTTP/1.1 101") {
		t.Fatalf("status %q", status)
	}
	for i := range 6 {
		reading := fmt.Sprintf("%d.25", 1000+i)
		if _, err := conn.Write(maskedFrame(0x1, reading)); err != nil {
			t.Fatal(err)
		}
		var h [2]byte
		if _, err := io.ReadFull(br, h[:]); err != nil {
			t.Fatal(err)
		}
		if h[0] != 0x81 || h[1]&0x80 != 0 {
			t.Fatalf("echo header % x", h)
		}
		body := make([]byte, h[1])
		if _, err := io.ReadFull(br, body); err != nil || string(body) != reading {
			t.Fatalf("echo %d = %q, %v", i, body, err)
		}
	}
	if _, err := conn.Write(maskedFrame(0x8, "")); err != nil {
		t.Fatal(err)
	}
	var h [2]byte
	if _, err := io.ReadFull(br, h[:]); err != nil || h[0] != 0x88 {
		t.Fatalf("close reply % x, %v", h, err)
	}
}

func TestWebSocketEchoRefusesOtherOrigins(t *testing.T) {
	addr, _ := startServer(t)
	_, _, status := openEcho(t, addr, "https://elsewhere.example")
	if !strings.HasPrefix(status, "HTTP/1.1 403") {
		t.Fatalf("status %q", status)
	}
}

func TestProfileHasAnswerKeys(t *testing.T) {
	addr, _ := startServer(t)
	sid := newSession(t, h1Client(), addr)
	prof := getJSON(t, h2Client(), "https://"+addr+"/api/profile/"+sid)
	for _, k := range []string{"answers", "challenge_page_answers"} {
		if v, ok := prof[k]; !ok || v != nil {
			t.Errorf("%s = %v (present %v), want null", k, v, ok)
		}
	}
}
