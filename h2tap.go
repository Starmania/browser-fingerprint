package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"strconv"
	"strings"
	"sync"

	"golang.org/x/net/http2/hpack"
)

const h2Preface = "PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n"

// Frame is one client-to-server HTTP/2 frame in tls.peet.ws's format.
type Frame struct {
	Type      string     `json:"frame_type"`
	StreamID  uint32     `json:"stream_id,omitempty"`
	Length    int        `json:"length"`
	Settings  []string   `json:"settings,omitempty"`
	Increment uint32     `json:"increment,omitempty"`
	Headers   []string   `json:"headers,omitempty"`
	Flags     []string   `json:"flags,omitempty"`
	Priority  *FramePrio `json:"priority,omitempty"`
}

// FramePrio is the priority carried by HEADERS and PRIORITY frames. Weight is on the 1-256 scale.
type FramePrio struct {
	Weight    int    `json:"weight"`
	DependsOn uint32 `json:"depends_on"`
	Exclusive int    `json:"exclusive"`
}

// WireRequest is one request as it appeared on the wire, before Go's header canonicalization.
type WireRequest struct {
	Method, Path string
	Version      string // "h2" or "HTTP/1.1"
	Headers      [][2]string
	Frame        *Frame // HEADERS frame; nil on HTTP/1.1
	taken        bool
}

// wireLog correlates raw requests seen by a tap with the handlers that serve them. The tap reads
// bytes before the HTTP server does, so a request is always logged before its handler runs.
type wireLog struct {
	mu   sync.Mutex
	reqs []*WireRequest
}

func (l *wireLog) add(r *WireRequest) {
	l.mu.Lock()
	defer l.mu.Unlock()
	// Handlers claim their requests, so this only trips on a client whose requests never reach one.
	if len(l.reqs) >= 512 {
		l.reqs = l.reqs[1:]
	}
	l.reqs = append(l.reqs, r)
}

func (l *wireLog) take(method, path string) *WireRequest {
	l.mu.Lock()
	defer l.mu.Unlock()
	for i, r := range l.reqs {
		if !r.taken && r.Method == method && r.Path == path {
			l.reqs = append(l.reqs[:i], l.reqs[i+1:]...)
			r.taken = true
			return r
		}
	}
	return nil
}

var settingNames = map[uint16]string{
	1: "HEADER_TABLE_SIZE", 2: "ENABLE_PUSH", 3: "MAX_CONCURRENT_STREAMS", 4: "INITIAL_WINDOW_SIZE",
	5: "MAX_FRAME_SIZE", 6: "MAX_HEADER_LIST_SIZE", 8: "ENABLE_CONNECT_PROTOCOL", 9: "NO_RFC7540_PRIORITIES",
}

// h2Tap passively decodes the client side of an HTTP/2 connection. It never alters the bytes.
type h2Tap struct {
	log       *wireLog
	buf       []byte
	preface   bool
	skip      int // DATA payload left to discard without buffering
	dec       *hpack.Decoder
	block     []byte
	current   *Frame
	broken    bool
	mu        sync.Mutex
	early     []Frame // SETTINGS, WINDOW_UPDATE and PRIORITY frames, capped
	settings  []string
	sawSet    bool
	wu        string
	prio      []string
	sawHeader bool
}

func newH2Tap(log *wireLog) *h2Tap {
	return &h2Tap{log: log, dec: hpack.NewDecoder(4096, nil), wu: "00"}
}

const maxH2Buffer = 1 << 20

func (t *h2Tap) feed(p []byte) {
	if t.broken {
		return
	}
	if t.skip > 0 {
		n := min(t.skip, len(p))
		t.skip -= n
		p = p[n:]
	}
	t.buf = append(t.buf, p...)
	if !t.preface {
		if len(t.buf) < len(h2Preface) {
			return
		}
		if !bytes.HasPrefix(t.buf, []byte(h2Preface)) {
			t.broken = true
			return
		}
		t.buf = t.buf[len(h2Preface):]
		t.preface = true
	}
	for len(t.buf) >= 9 {
		n := int(t.buf[0])<<16 | int(t.buf[1])<<8 | int(t.buf[2])
		typ, flags := t.buf[3], t.buf[4]
		stream := binary.BigEndian.Uint32(t.buf[5:]) & 0x7fffffff
		if typ == 0 { // DATA: uploads are not fingerprinted, and need not be buffered.
			have := min(n, len(t.buf)-9)
			t.skip = n - have
			t.buf = t.buf[9+have:]
			if t.skip > 0 {
				return
			}
			continue
		}
		if len(t.buf) < 9+n {
			if len(t.buf) > maxH2Buffer {
				t.broken = true
			}
			return
		}
		t.frame(typ, flags, stream, t.buf[9:9+n])
		t.buf = t.buf[9+n:]
	}
	// Reclaim the consumed prefix.
	t.buf = append([]byte(nil), t.buf...)
}

func (t *h2Tap) keep(f Frame) {
	if len(t.early) < 64 {
		t.early = append(t.early, f)
	}
}

func (t *h2Tap) frame(typ, flags byte, stream uint32, p []byte) {
	t.mu.Lock()
	defer t.mu.Unlock()
	switch typ {
	case 4: // SETTINGS
		if flags&1 != 0 {
			return
		}
		f := Frame{Type: "SETTINGS", Length: len(p)}
		var akamai []string
		for i := 0; i+6 <= len(p); i += 6 {
			id, v := binary.BigEndian.Uint16(p[i:]), binary.BigEndian.Uint32(p[i+2:])
			name, ok := settingNames[id]
			if !ok {
				name = fmt.Sprintf("UNKNOWN_%d", id)
			}
			f.Settings = append(f.Settings, fmt.Sprintf("%s = %d", name, v))
			akamai = append(akamai, fmt.Sprintf("%d:%d", id, v))
		}
		if !t.sawSet {
			t.settings, t.sawSet = akamai, true
		}
		t.keep(f)
	case 8: // WINDOW_UPDATE
		if len(p) != 4 || t.sawHeader {
			return // later updates are flow control, not fingerprint
		}
		inc := binary.BigEndian.Uint32(p) & 0x7fffffff
		if stream == 0 && t.wu == "00" {
			t.wu = strconv.Itoa(int(inc))
		}
		t.keep(Frame{Type: "WINDOW_UPDATE", StreamID: stream, Length: 4, Increment: inc})
	case 2: // PRIORITY
		if len(p) != 5 {
			return
		}
		dep := binary.BigEndian.Uint32(p)
		pr := &FramePrio{Weight: int(p[4]) + 1, DependsOn: dep & 0x7fffffff, Exclusive: int(dep >> 31)}
		// Only frames before the first request describe the client. Later ones reflect page content.
		if !t.sawHeader {
			t.prio = append(t.prio, fmt.Sprintf("%d:%d:%d:%d", stream, pr.Exclusive, pr.DependsOn, pr.Weight))
		}
		t.keep(Frame{Type: "PRIORITY", StreamID: stream, Length: 5, Priority: pr})
	case 1: // HEADERS
		t.sawHeader = true
		f := &Frame{Type: "HEADERS", StreamID: stream, Length: len(p)}
		q := p
		if flags&0x8 != 0 && len(q) > 0 { // padded
			pad := int(q[0])
			q = q[1:]
			if pad > len(q) {
				t.broken = true
				return
			}
			q = q[:len(q)-pad]
		}
		if flags&0x1 != 0 {
			f.Flags = append(f.Flags, "EndStream (0x1)")
		}
		if flags&0x4 != 0 {
			f.Flags = append(f.Flags, "EndHeaders (0x4)")
		}
		if flags&0x8 != 0 {
			f.Flags = append(f.Flags, "Padded (0x8)")
		}
		if flags&0x20 != 0 && len(q) >= 5 {
			dep := binary.BigEndian.Uint32(q)
			f.Priority = &FramePrio{Weight: int(q[4]) + 1, DependsOn: dep & 0x7fffffff, Exclusive: int(dep >> 31)}
			f.Flags = append(f.Flags, "Priority (0x20)")
			q = q[5:]
		}
		t.current, t.block = f, append([]byte(nil), q...)
		if flags&0x4 != 0 {
			t.finishHeaders()
		}
	case 9: // CONTINUATION
		if t.current == nil {
			return
		}
		t.block = append(t.block, p...)
		t.current.Length += len(p)
		if len(t.block) > maxH2Buffer {
			t.broken = true
			return
		}
		if flags&0x4 != 0 {
			t.finishHeaders()
		}
	}
}

func (t *h2Tap) finishHeaders() {
	fields, err := t.dec.DecodeFull(t.block)
	f := t.current
	t.current, t.block = nil, nil
	if err != nil {
		t.broken = true
		return
	}
	w := &WireRequest{Version: "h2", Frame: f}
	for _, hf := range fields {
		f.Headers = append(f.Headers, hf.Name+": "+hf.Value)
		w.Headers = append(w.Headers, [2]string{hf.Name, hf.Value})
		switch hf.Name {
		case ":method":
			w.Method = hf.Value
		case ":path":
			w.Path = hf.Value
		}
	}
	t.log.add(w)
}

// Report returns the `http2` API object for a request on this connection.
func (t *h2Tap) Report(w *WireRequest) map[string]any {
	t.mu.Lock()
	defer t.mu.Unlock()
	akamai := t.akamai(w)
	frames := append([]Frame(nil), t.early...)
	if w != nil && w.Frame != nil {
		frames = append(frames, *w.Frame)
	}
	return map[string]any{"akamai_fingerprint": akamai, "akamai_fingerprint_hash": md5hex(akamai), "sent_frames": frames}
}

func (t *h2Tap) akamai(w *WireRequest) string {
	prio := "0"
	if len(t.prio) > 0 {
		prio = strings.Join(t.prio, ",")
	}
	var pseudo []string
	if w != nil {
		for _, h := range w.Headers {
			if strings.HasPrefix(h[0], ":") {
				pseudo = append(pseudo, h[0][1:2])
			}
		}
	}
	return strings.Join(t.settings, ";") + "|" + t.wu + "|" + prio + "|" + strings.Join(pseudo, ",")
}

// h1Tap passively splits an HTTP/1.1 stream into request heads, preserving header case and order.
type h1Tap struct {
	log    *wireLog
	buf    []byte
	skip   int
	opaque bool // past a WebSocket upgrade, or a chunked upload: stop parsing
}

func (t *h1Tap) feed(p []byte) {
	if t.opaque {
		return
	}
	if t.skip > 0 {
		n := min(t.skip, len(p))
		t.skip -= n
		p = p[n:]
	}
	t.buf = append(t.buf, p...)
	for len(t.buf) > 0 {
		end := bytes.Index(t.buf, []byte("\r\n\r\n"))
		if end < 0 {
			if len(t.buf) > 1<<18 {
				t.opaque = true
				t.buf = nil
			}
			return
		}
		lines := strings.Split(string(t.buf[:end]), "\r\n")
		parts := strings.SplitN(lines[0], " ", 3)
		w := &WireRequest{}
		if len(parts) == 3 {
			w.Method, w.Path, w.Version = parts[0], parts[1], parts[2]
		}
		body := 0
		for _, l := range lines[1:] {
			k, v, ok := strings.Cut(l, ":")
			if !ok {
				continue
			}
			v = strings.TrimSpace(v)
			w.Headers = append(w.Headers, [2]string{k, v})
			switch strings.ToLower(k) {
			case "content-length":
				body, _ = strconv.Atoi(v)
			case "upgrade":
				t.opaque = true
			case "transfer-encoding":
				t.opaque = true
			}
		}
		t.log.add(w)
		t.buf = t.buf[end+4:]
		if t.opaque {
			t.buf = nil
			return
		}
		n := min(body, len(t.buf))
		t.skip = body - n
		t.buf = t.buf[n:]
		if t.skip > 0 {
			return
		}
	}
	t.buf = append([]byte(nil), t.buf...)
}
