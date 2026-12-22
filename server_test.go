package main

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"regexp"
	"strings"
	"testing"
	"time"

	"golang.org/x/net/http2"
)

// testDataset holds a few captures of the browser-dataset repository.
const testDataset = "testdata/dataset"

// startServer runs the real listener, TLS and tap stack on a loopback port.
func startServer(t *testing.T) (addr string, store *Store) {
	t.Helper()
	certs, err := loadCerts("", "", "localhost", "fp-check.localhost", "127.0.0.1")
	if err != nil {
		t.Fatal(err)
	}
	lc := net.ListenConfig{Control: listenControl}
	ln, err := lc.Listen(context.Background(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	store = NewStore(time.Minute, 3)
	addr = ln.Addr().String()
	app, handler := NewApp(store, addr, "cross.example:443", "")
	if app.captureSet, err = OpenDataset(testDataset); err != nil {
		t.Fatal(err)
	}
	srv := NewServer(&tls.Config{GetCertificate: pickCert(certs)}, handler, ln.Addr())
	go srv.Serve(ln) //nolint:errcheck // ends with the listener
	return addr, store
}

func h2Client() *http.Client {
	return &http.Client{
		Transport:     &http2.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}},
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
}

func h1Client() *http.Client {
	return &http.Client{
		Transport:     &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}, ForceAttemptHTTP2: false, TLSNextProto: map[string]func(string, *tls.Conn) http.RoundTripper{}},
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
}

func getJSON(t *testing.T, c *http.Client, url string) map[string]any {
	t.Helper()
	r, err := c.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	defer r.Body.Close()
	var out map[string]any
	if err := json.NewDecoder(r.Body).Decode(&out); err != nil {
		t.Fatalf("%s: %v", url, err)
	}
	return out
}

func TestAPIOverHTTP2(t *testing.T) {
	addr, _ := startServer(t)
	all := getJSON(t, h2Client(), "https://"+addr+"/api/all")
	if all["http_version"] != "h2" {
		t.Errorf("http_version = %v", all["http_version"])
	}
	tlsPart := all["tls"].(map[string]any)
	if !strings.HasPrefix(tlsPart["ja4"].(string), "t13i") { // an IP address gets no SNI
		t.Errorf("ja4 = %v", tlsPart["ja4"])
	}
	akamai := all["http2"].(map[string]any)["akamai_fingerprint"].(string)
	if !regexp.MustCompile(`^[\d:;]+\|\d+\|0\|[masp],[masp],[masp],[masp]$`).MatchString(akamai) {
		t.Errorf("akamai = %q", akamai)
	}
	if tcp, ok := all["tcpip"].(map[string]any); ok && !strings.HasPrefix(tcp["p0f"].(string), "4:") {
		t.Errorf("p0f = %v", tcp["p0f"])
	}
}

func TestAPIOverHTTP1KeepsHeaderOrder(t *testing.T) {
	addr, _ := startServer(t)
	conn, err := tls.Dial("tcp", addr, &tls.Config{InsecureSkipVerify: true, NextProtos: []string{"http/1.1"}})
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	fmt.Fprintf(conn, "GET /api/all HTTP/1.1\r\nHost: x\r\nZ-Last: 1\r\nA-First: 2\r\nConnection: close\r\n\r\n")
	body, err := io.ReadAll(conn)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(body), `"Z-Last: 1",`+"\n"+`      "A-First: 2"`) {
		t.Errorf("order or case lost:\n%s", body)
	}
}

func newSession(t *testing.T, c *http.Client, addr string) string {
	t.Helper()
	r, err := c.Get("https://" + addr + "/")
	if err != nil {
		t.Fatal(err)
	}
	defer r.Body.Close()
	body, _ := io.ReadAll(r.Body)
	m := regexp.MustCompile(`data-sid="([0-9a-f]{32})"`).FindSubmatch(body)
	if m == nil {
		t.Fatalf("no session id in page:\n%s", body)
	}
	return string(m[1])
}

func TestSessionFlow(t *testing.T) {
	addr, _ := startServer(t)
	c := h2Client()
	sid := newSession(t, c, addr)
	base := "https://" + addr

	req, _ := http.NewRequest("POST", base+"/c/"+sid+"/challenge_post", strings.NewReader("payload"))
	req.Header.Set("X-Fp-Token", "abc")
	req.Header.Set("X-Fp-Attempt", "0")
	req.Header.Set("Content-Type", "text/plain;charset=UTF-8")
	if r, err := c.Do(req); err != nil || r.StatusCode != http.StatusNoContent {
		t.Fatalf("post: %v %v", r, err)
	}
	if r, err := c.Get(base + "/c/" + sid + "/not_a_kind.js"); err != nil {
		t.Fatal(err)
	} else {
		r.Body.Close()
	}

	redirect, err := c.Get(base + "/c/" + sid + "/redirect.js")
	if err != nil {
		t.Fatal(err)
	}
	redirect.Body.Close()
	if loc := redirect.Header.Get("Location"); redirect.StatusCode != 302 || loc != "/c/"+sid+"/script_redirect.js" {
		t.Errorf("redirect = %d %q", redirect.StatusCode, loc)
	}

	form, err := c.Post(base+"/c/"+sid+"/form", "application/x-www-form-urlencoded", strings.NewReader("done=1"))
	if err != nil {
		t.Fatal(err)
	}
	form.Body.Close()
	if loc := form.Header.Get("Location"); form.StatusCode != 303 || loc != "/report/"+sid {
		t.Errorf("form = %d %q", form.StatusCode, loc)
	}

	// Only known sections are stored.
	stored, err := c.Post(base+"/api/session/"+sid, "application/json", strings.NewReader(`{"collector":2,"engine":"webkit","evil":1,"second":{"startup_ms":5},"timeline":{"sent":7}}`))
	if err != nil || stored.StatusCode != http.StatusNoContent {
		t.Fatalf("store: %v %v", stored, err)
	}

	view := getJSON(t, c, base+"/api/session/"+sid)
	reqs := view["requests"].(map[string]any)
	if _, ok := reqs["not_a_kind"]; ok {
		t.Error("recorded an unknown kind")
	}
	if _, ok := reqs["redirect"]; ok {
		t.Error("recorded the redirect's first hop")
	}
	if _, ok := view["client"].(map[string]any)["evil"]; ok {
		t.Error("stored an unknown section")
	}
	if got := view["client"].(map[string]any)["collector"]; got != float64(2) {
		t.Errorf("collector = %v", got)
	}
	order := fmt.Sprint(reqs["challenge_post"].(map[string]any)["order"])
	for _, want := range []string{"x-fp-token ", "x-fp-attempt: 0", "content-type: text/plain;charset=UTF-8"} {
		if !strings.Contains(order, want) {
			t.Errorf("challenge_post order %s lacks %q", order, want)
		}
	}
	if strings.Contains(order, ":method") {
		t.Errorf("pseudo-headers belong outside the order: %s", order)
	}
	if _, ok := reqs["navigation"]; !ok {
		t.Error("navigation not recorded")
	}

	prof := getJSON(t, c, base+"/api/profile/"+sid)
	if prof["engine"] != "webkit" {
		t.Errorf("profile engine = %v", prof["engine"])
	}
	if prof["second"].(map[string]any)["startup_ms"] != float64(5) {
		t.Errorf("profile second = %v", prof["second"])
	}
	if prof["timeline"] != nil {
		t.Errorf("stored a retired section: %v", prof["timeline"])
	}
	nav := prof["transport"].(map[string]any)["requests"].(map[string]any)["headers"].(map[string]any)["navigation"]
	if nav == nil {
		t.Error("profile has no navigation order")
	}

	// The first capture of a kind wins.
	again, _ := http.NewRequest("POST", base+"/c/"+sid+"/challenge_post", strings.NewReader("x"))
	again.Header.Set("Later", "1")
	if r, err := c.Do(again); err == nil {
		r.Body.Close()
	}
	view = getJSON(t, c, base+"/api/session/"+sid)
	if strings.Contains(fmt.Sprint(view["requests"].(map[string]any)["challenge_post"]), "later") {
		t.Error("a later request replaced the first capture")
	}
}

// One certificate covering both hosts lets a browser coalesce the cross-site requests onto the main
// site's connection, since both hosts reach the same address. Each host must get its own.
func TestEachHostHasItsOwnCertificate(t *testing.T) {
	addr, _ := startServer(t)
	_, port, _ := net.SplitHostPort(addr)
	for _, tc := range []struct{ sni, want, other string }{
		{"localhost", "localhost", "fp-check.localhost"},
		{"fp-check.localhost", "fp-check.localhost", "localhost"},
		{"", "127.0.0.1", "localhost"}, // a client connecting to an IP address sends no SNI
	} {
		conn, err := tls.Dial("tcp", "127.0.0.1:"+port, &tls.Config{ServerName: tc.sni, InsecureSkipVerify: true})
		if err != nil {
			t.Fatal(err)
		}
		leaf := conn.ConnectionState().PeerCertificates[0]
		conn.Close()
		if leaf.VerifyHostname(tc.want) != nil {
			t.Errorf("SNI %q: certificate does not cover %s", tc.sni, tc.want)
		}
		if leaf.VerifyHostname(tc.other) == nil {
			t.Errorf("SNI %q: certificate also covers %s, which allows connection coalescing", tc.sni, tc.other)
		}
	}
}

func TestRunTagFindsTheVisit(t *testing.T) {
	addr, _ := startServer(t)
	c := h2Client()
	base := "https://" + addr
	run := strings.Repeat("ab", 16)
	if r, err := c.Get(base + "/api/run/" + run); err != nil || r.StatusCode != http.StatusNotFound {
		t.Fatalf("unknown run: %v %v", r, err)
	}
	r, err := c.Get(base + "/?auto&run=" + run)
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(r.Body)
	r.Body.Close()
	sid := string(regexp.MustCompile(`data-sid="([0-9a-f]{32})"`).FindSubmatch(body)[1])
	if got := getJSON(t, c, base+"/api/run/"+run); got["id"] != sid || got["sent"] != false {
		t.Errorf("before sending: %v, want id %s", got, sid)
	}
	if r, err := c.Post(base+"/api/session/"+sid, "application/json", strings.NewReader(`{"engine":"blink"}`)); err != nil || r.StatusCode != http.StatusNoContent {
		t.Fatalf("store: %v %v", r, err)
	}
	if got := getJSON(t, c, base+"/api/run/"+run); got["id"] != sid || got["sent"] != true || got["done"] != false {
		t.Errorf("after sending: %v", got)
	}
	if r, err := c.Post(base+"/c/"+sid+"/form", "application/x-www-form-urlencoded", strings.NewReader("done=1")); err == nil {
		r.Body.Close()
	}
	if got := getJSON(t, c, base+"/api/run/"+run); got["done"] != true {
		t.Errorf("after the form: %v", got)
	}
	// A tag that is not 32 hex digits is ignored rather than recorded.
	if r, err := c.Get(base + "/?run=short"); err == nil {
		r.Body.Close()
	}
	if r, err := c.Get(base + "/api/run/short"); err != nil || r.StatusCode != http.StatusNotFound {
		t.Errorf("short tag: %v %v", r, err)
	}
}

func TestUnknownSessionAndLimits(t *testing.T) {
	addr, store := startServer(t)
	c := h2Client()
	base := "https://" + addr
	for _, u := range []string{"/c/nope/script.js", "/api/session/nope", "/api/profile/nope", "/report/nope"} {
		r, err := c.Get(base + u)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		if r.StatusCode != 404 {
			t.Errorf("%s = %d", u, r.StatusCode)
		}
	}
	sid := newSession(t, c, addr)
	big := bytes.Repeat([]byte("x"), maxClientBody+10)
	r, err := c.Post(base+"/api/session/"+sid, "application/json", strings.NewReader(`{"engine":"`+string(big)+`"}`))
	if err != nil {
		t.Fatal(err)
	}
	r.Body.Close()
	if r.StatusCode != 400 {
		t.Errorf("oversized body = %d", r.StatusCode)
	}
	// The store evicts at capacity rather than growing.
	for i := 0; i < 5; i++ {
		newSession(t, c, addr)
	}
	store.mu.Lock()
	n := len(store.sessions)
	store.mu.Unlock()
	if n > 3 {
		t.Errorf("store holds %d sessions, max 3", n)
	}
	store.expire(time.Now().Add(time.Hour))
	store.mu.Lock()
	n = len(store.sessions)
	store.mu.Unlock()
	if n != 0 {
		t.Errorf("%d sessions survived expiry", n)
	}
}

func TestWebSocketHandshakeRecorded(t *testing.T) {
	addr, _ := startServer(t)
	sid := newSession(t, h1Client(), addr)
	conn, err := tls.Dial("tcp", addr, &tls.Config{InsecureSkipVerify: true, NextProtos: []string{"http/1.1"}})
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	fmt.Fprintf(conn, "GET /c/%s/websocket HTTP/1.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nHost: x\r\nOrigin: https://o\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n", sid)
	head := make([]byte, 512)
	n, err := conn.Read(head)
	if err != nil {
		t.Fatal(err)
	}
	// The RFC 6455 example key and its accept value.
	if s := string(head[:n]); !strings.HasPrefix(s, "HTTP/1.1 101") || !strings.Contains(s, "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=") {
		t.Fatalf("handshake reply:\n%s", s)
	}
	view := getJSON(t, h2Client(), "https://"+addr+"/api/session/"+sid)
	got := fmt.Sprint(view["requests"].(map[string]any)["websocket"].(map[string]any)["order"])
	if want := "[upgrade: websocket connection: Upgrade origin sec-websocket-version: 13 sec-websocket-key]"; got != want {
		t.Errorf("order = %s, want %s", got, want)
	}
}

// A resumed connection adds pre_shared_key to the ClientHello, so it would change JA4 and PeetPrint
// and make a returning visitor look like a different client. The server must never offer resumption.
func TestFingerprintStableOnReconnect(t *testing.T) {
	addr, _ := startServer(t)
	c := &http.Client{Transport: &http2.Transport{TLSClientConfig: &tls.Config{
		InsecureSkipVerify: true,
		ClientSessionCache: tls.NewLRUClientSessionCache(4),
	}}}
	var seen []string
	for i := 0; i < 3; i++ {
		tlsPart := getJSON(t, c, "https://"+addr+"/api/all")["tls"].(map[string]any)
		seen = append(seen, tlsPart["ja4"].(string)+" "+tlsPart["peetprint"].(string))
		// Drop the pooled connection, and let the client read any ticket first.
		c.CloseIdleConnections()
		time.Sleep(20 * time.Millisecond)
	}
	if seen[0] != seen[1] || seen[1] != seen[2] {
		t.Errorf("fingerprint changed across reconnects:\n%s", strings.Join(seen, "\n"))
	}
}

func TestAPIDocs(t *testing.T) {
	addr, _ := startServer(t)
	r, err := h2Client().Get("https://" + addr + "/api/docs")
	if err != nil {
		t.Fatal(err)
	}
	defer r.Body.Close()
	body, _ := io.ReadAll(r.Body)
	if r.StatusCode != 200 || !strings.HasPrefix(r.Header.Get("Content-Type"), "text/html") {
		t.Fatalf("status %d, type %q", r.StatusCode, r.Header.Get("Content-Type"))
	}
	if !strings.Contains(r.Header.Get("Content-Security-Policy"), "script-src 'self'") {
		t.Errorf("csp = %q", r.Header.Get("Content-Security-Policy"))
	}
	for _, want := range []string{`data-path="/api/clean"`, `data-path="/api/profile/{sid}"`, `data-path="/ws/echo"`, `value="https://` + addr + `"`, `value="https://cross.example:443"`, "/static/docs.js", "/static/docs.css"} {
		if !bytes.Contains(body, []byte(want)) {
			t.Errorf("docs page lacks %q", want)
		}
	}
	js, err := h2Client().Get("https://" + addr + "/static/docs.js")
	if err != nil || js.StatusCode != 200 {
		t.Fatalf("docs.js: %v %v", err, js)
	}
	js.Body.Close()
}
