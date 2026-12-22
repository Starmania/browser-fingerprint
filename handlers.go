package main

import (
	"bufio"
	"context"
	"crypto/sha1"
	"embed"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"html/template"
	"io"
	"io/fs"
	"net"
	"net/http"
	"regexp"
	"strings"
	"time"
)

//go:embed web
var webFS embed.FS

// baselineFS holds every published baseline profile and reference/index.json, which lists them.
//
//go:embed reference/*.json
var baselineFS embed.FS

// Baseline describes one published profile in reference/index.json.
type Baseline struct {
	Name     string `json:"name"`
	Label    string `json:"label"`
	Browser  string `json:"browser"`
	Engine   string `json:"engine"`
	Mobile   bool   `json:"mobile"`
	Source   string `json:"source"`
	Captured string `json:"captured"`
	UA       string `json:"user_agent"`
	Device   string `json:"device,omitempty"`
	Version  string `json:"version,omitempty"`
	JA4      string `json:"ja4,omitempty"`
	Akamai   string `json:"akamai,omitempty"`
	P0f      string `json:"p0f,omitempty"`
}

// baselines reads the index once. A baseline whose file is missing is a build error, caught by tests.
var baselines = func() []Baseline {
	raw, err := baselineFS.ReadFile("reference/index.json")
	if err != nil {
		panic(err)
	}
	var out []Baseline
	if err := json.Unmarshal(raw, &out); err != nil {
		panic(err)
	}
	return out
}()

// clientSections are the only top-level keys a page may store.
var clientSections = map[string]bool{
	"collector": true, "engine": true, "transport": true, "browser": true, "timeline": true, "challenge_page_timeline": true,
	"intervals": true, "orchestrator": true, "interaction": true, "resource_timing": true, "second": true,
	"probes": true, "provenance": true, "gate": true, "click": true, "before_click": true, "after_click": true, "chrome": true, "vendors": true, "partition": true,
}

const maxClientBody = 2 << 20

// App is the HTTP application.
type App struct {
	store   *Store
	primary string
	cross   string
	pages   *template.Template
	stun    string
	// captures is the directory -captures names: saved runs to browse at /runs. Empty turns that off.
	captures string
}

// NewApp wires routes. primary and cross are host[:port] values of two different sites.
func NewApp(store *Store, primary, cross, stun string) (*App, http.Handler) {
	a := &App{store: store, primary: primary, cross: cross, stun: stun}
	a.pages = template.Must(template.ParseFS(webFS, "web/run.html", "web/report.html", "web/iframe.html", "web/docs.html", "web/runs.html"))
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", a.index)
	mux.HandleFunc("GET /report/{sid}", a.report)
	mux.HandleFunc("GET /runs", a.runs)
	mux.HandleFunc("GET /runs/{run}", a.runs)
	mux.HandleFunc("GET /runs/{run}/{client}", a.captureReport)
	mux.HandleFunc("GET /api/results", a.apiResults)
	mux.HandleFunc("GET /api/docs", a.docs)
	mux.HandleFunc("GET /api/all", a.apiAll)
	mux.HandleFunc("GET /api/clean", a.apiClean)
	mux.HandleFunc("GET /api/tls", a.apiPart("tls"))
	mux.HandleFunc("GET /api/http2", a.apiPart("http2"))
	mux.HandleFunc("GET /api/tcpip", a.apiPart("tcpip"))
	mux.HandleFunc("GET /api/references", a.apiBaselines)
	mux.HandleFunc("GET /api/reference/{name}", a.apiBaseline)
	mux.HandleFunc("GET /api/session/{sid}", a.apiSession)
	mux.HandleFunc("GET /api/profile/{sid}", a.apiProfile)
	mux.HandleFunc("GET /api/run/{run}", a.apiRun)
	mux.HandleFunc("POST /api/session/{sid}", a.apiStore)
	mux.HandleFunc("OPTIONS /api/session/{sid}", a.preflight)
	mux.HandleFunc("/c/{sid}/{file}", a.capture)
	// Brotector loads its test PDF relative to the page it runs in, the widget frame (web/vendors/brotector).
	mux.HandleFunc("GET /c/{sid}/assets/test.pdf", a.brotectorPDF)
	mux.HandleFunc("GET /ws/echo", a.websocketEcho)
	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		panic(err)
	}
	static := http.FileServer(http.FS(sub))
	mux.Handle("GET /static/", http.StripPrefix("/static/", static))
	return a, secure(mux)
}

// secure sets common headers and claims the request's wire record. Every request claims its record
// here, whatever its route, so a connection's log only holds requests still being read. It sets no
// Referrer-Policy: that would change the referer headers this service exists to observe.
func secure(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		if info := connOf(r); info != nil {
			if wire := info.Wire.take(r.Method, r.RequestURI); wire != nil {
				r = r.WithContext(context.WithValue(r.Context(), wireKey{}, wire))
			}
		}
		next.ServeHTTP(w, r)
	})
}

type wireKey struct{}

func wireOf(r *http.Request) *WireRequest {
	wire, _ := r.Context().Value(wireKey{}).(*WireRequest)
	return wire
}

// fingerprint renders one request in tls.peet.ws's /api/all shape, and returns its wire record.
func fingerprint(r *http.Request) (map[string]any, *WireRequest) {
	info := connOf(r)
	if info == nil {
		return map[string]any{"ip": r.RemoteAddr}, nil
	}
	wire := wireOf(r)
	out := map[string]any{
		"ip": info.Remote, "http_version": r.Proto, "method": r.Method, "path": r.RequestURI,
		"user_agent": r.UserAgent(),
	}
	if info.H2 != nil {
		out["http_version"] = "h2"
		out["http2"] = info.H2.Report(wire)
	} else if wire != nil {
		var lines []string
		for _, h := range wire.Headers {
			lines = append(lines, h[0]+": "+h[1])
		}
		out["http1"] = map[string]any{"headers": lines}
	}
	if info.Hello != nil {
		out["tls"] = info.Hello.Report(info.Negotiated)
	}
	if info.SYN != nil {
		out["tcpip"] = map[string]any{"tcp_syn": info.SYN, "p0f": info.SYN.P0f()}
	}
	return out, wire
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	_ = enc.Encode(v)
}

func (a *App) apiAll(w http.ResponseWriter, r *http.Request) {
	fp, _ := fingerprint(r)
	writeJSON(w, fp)
}

func (a *App) apiPart(key string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		fp, _ := fingerprint(r)
		if v, ok := fp[key]; ok {
			writeJSON(w, map[string]any{key: v})
			return
		}
		w.WriteHeader(http.StatusNotFound)
		writeJSON(w, map[string]any{"error": "this connection has no " + key + " data"})
	}
}

func (a *App) apiClean(w http.ResponseWriter, r *http.Request) {
	fp, _ := fingerprint(r)
	out := map[string]any{"http_version": fp["http_version"]}
	if t, ok := fp["tls"].(*TLSReport); ok {
		out["ja3"], out["ja3_hash"], out["ja4"], out["ja4_r"] = t.JA3, t.JA3Hash, t.JA4, t.JA4R
		out["peetprint"], out["peetprint_hash"] = t.PeetPrint, t.PeetPrintHash
	}
	if h, ok := fp["http2"].(map[string]any); ok {
		out["akamai"], out["akamai_hash"] = h["akamai_fingerprint"], h["akamai_fingerprint_hash"]
	}
	writeJSON(w, out)
}

func (a *App) apiBaselines(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, baselines)
}

func (a *App) apiBaseline(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	for _, b := range baselines {
		if b.Name == name {
			raw, err := baselineFS.ReadFile("reference/" + name + ".json")
			if err != nil {
				break
			}
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Access-Control-Allow-Origin", "*")
			_, _ = w.Write(raw)
			return
		}
	}
	w.WriteHeader(http.StatusNotFound)
	writeJSON(w, map[string]any{"error": "no baseline named " + name})
}

func captureOf(kind string, r *http.Request, wire *WireRequest, info *ConnInfo) *Capture {
	c := &Capture{Kind: kind, Method: r.Method, Path: r.URL.Path, Host: r.Host, Version: r.Proto, Order: []string{}, Headers: []string{}}
	if info != nil {
		c.Conn = info.ID
		if info.Hello != nil {
			c.JA4, _ = info.Hello.JA4()
		}
		if info.H2 != nil {
			c.Version = "h2"
			info.H2.mu.Lock()
			c.Akamai = info.H2.akamai(wire)
			info.H2.mu.Unlock()
		}
	}
	if wire == nil {
		return c
	}
	if wire.Frame != nil {
		c.Priority = wire.Frame.Priority
	}
	for _, h := range wire.Headers {
		name := strings.ToLower(h[0])
		c.Headers = append(c.Headers, h[0]+": "+h[1])
		// The profile format leaves out what every request has by construction.
		if strings.HasPrefix(name, ":") || name == "host" || name == "cookie" {
			continue
		}
		c.Order = append(c.Order, orderEntry(kind, name, h[1]))
	}
	return c
}

func (a *App) index(w http.ResponseWriter, r *http.Request) {
	fp, wire := fingerprint(r)
	s := a.store.New(fp)
	s.Record(captureOf("navigation", r, wire, connOf(r)))
	if run := r.URL.Query().Get("run"); runTag.MatchString(run) {
		s.Tag(run)
	}
	a.render(w, "run.html", map[string]any{"SID": s.ID, "Primary": a.primary, "Cross": a.cross, "STUN": a.stun})
}

func (a *App) report(w http.ResponseWriter, r *http.Request) {
	sid := r.PathValue("sid")
	if a.store.Get(sid) == nil {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusNotFound)
		_, _ = io.WriteString(w, `<!doctype html><meta charset=utf-8><title>Report expired</title><p>This report no longer exists. Reports stay in memory for 30 minutes. <a href="/">Run the test again</a>.`)
		return
	}
	// Reports hold visitor-supplied values and may be shared by link, so nothing but this site's own
	// files may run. The page only ever writes those values with textContent.
	w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
	// A saved capture opened from /runs links back to its run, and shows what the run found.
	from, client := r.URL.Query().Get("from"), r.URL.Query().Get("client")
	if !captureName.MatchString(from) {
		from = ""
	}
	if from == "" || !captureName.MatchString(client) {
		client = ""
	}
	a.render(w, "report.html", map[string]any{"SID": sid, "From": from, "Client": client})
}

func (a *App) docs(w http.ResponseWriter, _ *http.Request) {
	// The page's Servers menu sends its requests to either test site.
	sites := "https://" + a.primary + " https://" + a.cross + " wss://" + a.primary + " wss://" + a.cross
	w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' "+sites+"; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
	a.render(w, "docs.html", map[string]any{"Primary": a.primary, "Cross": a.cross})
}

func (a *App) render(w http.ResponseWriter, name string, data any) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_ = a.pages.ExecuteTemplate(w, name, data)
}

func (a *App) apiSession(w http.ResponseWriter, r *http.Request) {
	s := a.store.Get(r.PathValue("sid"))
	if s == nil {
		http.Error(w, "unknown or expired session", http.StatusNotFound)
		return
	}
	writeJSON(w, s.View())
}

// runTag is what a launcher may pass as ?run=: long and random enough that only it can guess it.
var runTag = regexp.MustCompile(`^[0-9a-f]{32}$`)

// apiRun tells a launcher which visit its ?run= tag opened, whether the page has sent its results,
// and whether its last request, the form POST that leads to the report, has arrived: a launcher
// that stops the browser at "sent" can lose it. It lets a plain browser launch, with no automation
// attached, be collected.
func (a *App) apiRun(w http.ResponseWriter, r *http.Request) {
	run := r.PathValue("run")
	s := a.store.ByRun(run)
	if !runTag.MatchString(run) || s == nil {
		http.Error(w, "no visit with this run tag", http.StatusNotFound)
		return
	}
	writeJSON(w, map[string]any{"id": s.ID, "sent": s.Sent(), "done": s.Has("form")})
}

func (a *App) apiProfile(w http.ResponseWriter, r *http.Request) {
	s := a.store.Get(r.PathValue("sid"))
	if s == nil {
		http.Error(w, "unknown or expired session", http.StatusNotFound)
		return
	}
	writeJSON(w, s.Profile())
}

// allowOrigin lets the two test sites read each other's responses; nothing else is allowed.
func (a *App) allowOrigin(w http.ResponseWriter, r *http.Request) {
	o := r.Header.Get("Origin")
	if o == "https://"+a.primary || o == "https://"+a.cross {
		w.Header().Set("Access-Control-Allow-Origin", o)
		w.Header().Add("Vary", "Origin")
	}
}

func (a *App) preflight(w http.ResponseWriter, r *http.Request) {
	a.allowOrigin(w, r)
	w.Header().Set("Access-Control-Allow-Methods", "POST")
	w.Header().Set("Access-Control-Allow-Headers", "content-type")
	w.WriteHeader(http.StatusNoContent)
}

func (a *App) apiStore(w http.ResponseWriter, r *http.Request) {
	a.allowOrigin(w, r)
	s := a.store.Get(r.PathValue("sid"))
	if s == nil {
		http.Error(w, "unknown or expired session", http.StatusNotFound)
		return
	}
	var body map[string]json.RawMessage
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxClientBody)).Decode(&body); err != nil {
		http.Error(w, "the body must be a JSON object of at most 2 MiB", http.StatusBadRequest)
		return
	}
	for k := range body {
		if !clientSections[k] {
			delete(body, k)
		}
	}
	s.SetClient(body)
	w.WriteHeader(http.StatusNoContent)
}

// A 1x1 transparent PNG.
var pixel, _ = base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")

// capture serves /c/{sid}/{file}: every request the page provokes in order to be recorded. The file's
// base name is the request kind. Only known kinds and live sessions are recorded.
func (a *App) capture(w http.ResponseWriter, r *http.Request) {
	info, wire := connOf(r), wireOf(r)
	sid, file := r.PathValue("sid"), r.PathValue("file")
	s := a.store.Get(sid)
	if s == nil {
		http.Error(w, "unknown or expired session", http.StatusNotFound)
		return
	}
	kind, ext, _ := strings.Cut(file, ".")
	known := false
	for _, k := range requestKinds {
		known = known || k == kind
	}
	h := w.Header()
	h.Set("Timing-Allow-Origin", "*")
	a.allowOrigin(w, r)
	if known {
		s.Record(captureOf(kind, r, wire, info))
	}
	switch {
	case file == "redirect.js":
		// A script request's first hop. cfsolve records only the hop after the redirect.
		http.Redirect(w, r, "/c/"+sid+"/script_redirect.js", http.StatusFound)
	case kind == "iframe":
		h.Set("Content-Security-Policy", "frame-ancestors https://"+a.primary)
		a.render(w, "iframe.html", map[string]any{"SID": sid, "Primary": a.primary, "STUN": a.stun})
	case kind == "websocket":
		a.websocket(w, r)
	case kind == "form":
		_, _ = io.Copy(io.Discard, http.MaxBytesReader(w, r.Body, 1<<16))
		http.Redirect(w, r, "/report/"+sid, http.StatusSeeOther)
	case ext == "png":
		h.Set("Content-Type", "image/png")
		_, _ = w.Write(pixel)
	case ext == "js":
		h.Set("Content-Type", "text/javascript")
		_, _ = io.WriteString(w, scriptBody(kind))
	case strings.HasPrefix(kind, "worker_fetch"), strings.HasSuffix(kind, "_post"):
		_, _ = io.Copy(io.Discard, http.MaxBytesReader(w, r.Body, 1<<20))
		w.WriteHeader(http.StatusNoContent)
	default:
		w.WriteHeader(http.StatusNotFound)
	}
}

// scriptBody returns the small body of a captured script. It only reports that it ran; the padding
// keeps the timing phases from being all zero.
func scriptBody(kind string) string {
	return "self.__ran=self.__ran||{};self.__ran[" + mustJSON(kind) + "]=performance.now();/*" + strings.Repeat(" ", 2048) + "*/\n"
}

func mustJSON(v any) string {
	b, err := json.Marshal(v)
	if err != nil {
		panic(err)
	}
	return string(b)
}

// upgrade completes a WebSocket handshake over HTTP/1.1 and hands over the raw connection.
func upgrade(w http.ResponseWriter, r *http.Request) (net.Conn, *bufio.ReadWriter, bool) {
	key := r.Header.Get("Sec-WebSocket-Key")
	hj, ok := w.(http.Hijacker)
	if !ok || key == "" {
		http.Error(w, "this endpoint needs a WebSocket handshake over HTTP/1.1", http.StatusBadRequest)
		return nil, nil, false
	}
	conn, buf, err := hj.Hijack()
	if err != nil {
		return nil, nil, false
	}
	sum := sha1.Sum([]byte(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))
	_, _ = buf.WriteString("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " +
		base64.StdEncoding.EncodeToString(sum[:]) + "\r\n\r\n")
	if err := buf.Flush(); err != nil {
		conn.Close()
		return nil, nil, false
	}
	return conn, buf, true
}

// websocket completes the handshake so the page sees it succeed, then discards frames for a moment.
// Only the handshake matters: its headers are what cfsolve's "websocket" order describes.
func (a *App) websocket(w http.ResponseWriter, r *http.Request) {
	conn, _, ok := upgrade(w, r)
	if !ok {
		return
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(5 * time.Second))
	_, _ = io.Copy(io.Discard, conn)
}

// Limits of the echo socket: cfsolve's websocket_echo probe needs six short text echoes in 500 ms.
const (
	echoMaxPayload  = 1024
	echoMaxMessages = 32
	echoLifetime    = 5 * time.Second
)

// websocketEcho serves /ws/echo, the server side of the websocket_echo probe: it sends every text
// or binary message back unchanged, answers pings, and closes when the client does. Only the two
// test sites may open it, so it is not an open echo service.
func (a *App) websocketEcho(w http.ResponseWriter, r *http.Request) {
	if o := r.Header.Get("Origin"); o != "https://"+a.primary && o != "https://"+a.cross {
		http.Error(w, "origin not allowed", http.StatusForbidden)
		return
	}
	conn, buf, ok := upgrade(w, r)
	if !ok {
		return
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(echoLifetime))
	for n := 0; n < echoMaxMessages; n++ {
		op, payload, err := readClientFrame(buf.Reader)
		if err != nil {
			return
		}
		switch op {
		case 0x1, 0x2: // text, binary
			err = writeFrame(conn, op, payload)
		case 0x9: // ping
			err = writeFrame(conn, 0xA, payload)
		case 0x8: // close
			_ = writeFrame(conn, 0x8, payload)
			return
		}
		if err != nil {
			return
		}
	}
	_ = writeFrame(conn, 0x8, []byte{0x03, 0xf0}) // 1008, policy violation: too many messages
}

// readClientFrame reads one masked, unfragmented client frame of at most echoMaxPayload bytes.
func readClientFrame(r *bufio.Reader) (byte, []byte, error) {
	var h [2]byte
	if _, err := io.ReadFull(r, h[:]); err != nil {
		return 0, nil, err
	}
	if h[0]&0x80 == 0 || h[1]&0x80 == 0 {
		return 0, nil, errors.New("fragmented or unmasked frame")
	}
	n := int(h[1] & 0x7f)
	switch n {
	case 126:
		var ext [2]byte
		if _, err := io.ReadFull(r, ext[:]); err != nil {
			return 0, nil, err
		}
		n = int(binary.BigEndian.Uint16(ext[:]))
	case 127:
		return 0, nil, errors.New("frame too large")
	}
	if n > echoMaxPayload {
		return 0, nil, errors.New("frame too large")
	}
	var mask [4]byte
	if _, err := io.ReadFull(r, mask[:]); err != nil {
		return 0, nil, err
	}
	payload := make([]byte, n)
	if _, err := io.ReadFull(r, payload); err != nil {
		return 0, nil, err
	}
	for i := range payload {
		payload[i] ^= mask[i%4]
	}
	return h[0] & 0x0f, payload, nil
}

// writeFrame writes one unmasked server frame. Payloads are at most echoMaxPayload bytes.
func writeFrame(w io.Writer, op byte, payload []byte) error {
	h := []byte{0x80 | op}
	if len(payload) < 126 {
		h = append(h, byte(len(payload)))
	} else {
		h = append(h, 126, byte(len(payload)>>8), byte(len(payload)))
	}
	_, err := w.Write(append(h, payload...))
	return err
}

// brotectorPDF serves the PDF Brotector opens in a hidden frame to read the viewer's style
// (web/vendors/brotector/brotector.js, test_pdfStyle).
func (a *App) brotectorPDF(w http.ResponseWriter, _ *http.Request) {
	b, err := webFS.ReadFile("web/vendors/brotector/test.pdf")
	if err != nil {
		http.Error(w, "missing", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/pdf")
	_, _ = w.Write(b)
}
