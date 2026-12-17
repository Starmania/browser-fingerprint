package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"strings"
	"sync"
	"time"
)

// Request kinds, named as in cfsolve's transport.requests.headers. The doc on each handler in
// web/ says how the page provokes it.
var requestKinds = []string{
	"navigation", "iframe", "script", "cors_script", "script_redirect", "orchestrator", "page_image",
	"orchestrator_post", "challenge_post", "image", "worker_fetch", "worker_fetch_without_credentials",
	"form", "websocket",
}

// supplied lists, per kind, headers whose value belongs to the request rather than the browser. It
// mirrors cfsolve's RequestKind::supplied, so orders here use the same "name" vs "name: value" form.
var supplied = map[string][]string{
	"iframe": {"referer"}, "script": {"referer"}, "script_redirect": {"referer"}, "orchestrator": {"referer"},
	"page_image": {"referer"}, "image": {"referer"}, "cors_script": {"origin", "referer"},
	"orchestrator_post": {"content-length", "x-fp-token", "origin", "referer"},
	"challenge_post":    {"content-length", "x-fp-token", "origin", "referer"},
	"worker_fetch":      {"sec-fetch-site"}, "worker_fetch_without_credentials": {"sec-fetch-site"},
	"form":      {"content-length", "origin", "sec-fetch-site", "referer"},
	"websocket": {"origin", "sec-websocket-key"},
}

// orderEntry formats a header as a profile order slot.
func orderEntry(kind, name, value string) string {
	if name == "user-agent" || strings.HasPrefix(name, "sec-ch-") {
		return name
	}
	for _, s := range supplied[kind] {
		if s == name {
			return name
		}
	}
	return name + ": " + value
}

// Capture is one request of a kind, as the browser sent it.
type Capture struct {
	Kind     string     `json:"kind"`
	Version  string     `json:"http_version"`
	Method   string     `json:"method"`
	Path     string     `json:"path"`
	Host     string     `json:"host"`
	Order    []string   `json:"order"`
	Headers  []string   `json:"headers"`
	Priority *FramePrio `json:"priority,omitempty"`
	Conn     uint64     `json:"conn"`
	JA4      string     `json:"ja4,omitempty"`
	Akamai   string     `json:"akamai,omitempty"`
}

// Session gathers one visit: the first navigation's connection plus each request kind.
type Session struct {
	ID      string
	Created time.Time
	mu      sync.Mutex
	run     string
	base    map[string]any
	reqs    map[string]*Capture
	client  map[string]json.RawMessage
}

// Store keeps sessions in memory only. Nothing is written to disk, and sessions expire.
type Store struct {
	mu       sync.Mutex
	sessions map[string]*Session
	ttl      time.Duration
	max      int
}

// NewStore returns an empty store and starts its expiry loop.
func NewStore(ttl time.Duration, max int) *Store {
	s := &Store{sessions: map[string]*Session{}, ttl: ttl, max: max}
	go func() {
		for range time.Tick(time.Minute) {
			s.expire(time.Now())
		}
	}()
	return s
}

func (s *Store) expire(now time.Time) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for id, v := range s.sessions {
		if now.Sub(v.Created) > s.ttl {
			delete(s.sessions, id)
		}
	}
}

// New creates a session, evicting the oldest when full.
func (s *Store) New(base map[string]any) *Session {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	v := &Session{ID: hex.EncodeToString(b), Created: time.Now(), base: base, reqs: map[string]*Capture{}, client: map[string]json.RawMessage{}}
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.sessions) >= s.max {
		var oldest *Session
		for _, o := range s.sessions {
			if oldest == nil || o.Created.Before(oldest.Created) {
				oldest = o
			}
		}
		delete(s.sessions, oldest.ID)
	}
	s.sessions[v.ID] = v
	return v
}

// Get finds a live session.
func (s *Store) Get(id string) *Session {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.sessions[id]
}

// Record keeps the first capture of a kind. A later one (say, a reload's) cannot overwrite it.
func (v *Session) Record(c *Capture) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if _, dup := v.reqs[c.Kind]; !dup {
		v.reqs[c.Kind] = c
	}
}

// Tag names the launch that opened this visit, so a runner that started a browser without
// automation can find the visit afterwards.
func (v *Session) Tag(run string) {
	v.mu.Lock()
	defer v.mu.Unlock()
	v.run = run
}

// Sent reports whether the page has stored its measurements.
func (v *Session) Sent() bool {
	v.mu.Lock()
	defer v.mu.Unlock()
	return len(v.client) > 0
}

// Has reports whether a request of this kind was captured.
func (v *Session) Has(kind string) bool {
	v.mu.Lock()
	defer v.mu.Unlock()
	return v.reqs[kind] != nil
}

// ByRun finds the visit a launch opened. If the page was loaded more than once, the first visit
// that sent its measurements wins, then the first visit.
func (s *Store) ByRun(run string) *Session {
	s.mu.Lock()
	var found []*Session
	for _, v := range s.sessions {
		v.mu.Lock()
		if v.run == run {
			found = append(found, v)
		}
		v.mu.Unlock()
	}
	s.mu.Unlock()
	var best *Session
	for _, v := range found {
		if best == nil || v.Sent() && !best.Sent() || v.Sent() == best.Sent() && v.Created.Before(best.Created) {
			best = v
		}
	}
	return best
}

// SetClient stores what the page measured, under the profile's own section names.
func (v *Session) SetClient(sections map[string]json.RawMessage) {
	v.mu.Lock()
	defer v.mu.Unlock()
	for k, val := range sections {
		v.client[k] = val
	}
}

// View is the full report for a session.
func (v *Session) View() map[string]any {
	v.mu.Lock()
	defer v.mu.Unlock()
	reqs := map[string]*Capture{}
	for k, c := range v.reqs {
		reqs[k] = c
	}
	client := map[string]json.RawMessage{}
	for k, c := range v.client {
		client[k] = c
	}
	out := map[string]any{"id": v.ID, "requests": reqs, "kinds": requestKinds, "client": client}
	for k, val := range v.base {
		out[k] = val
	}
	return out
}

// Profile assembles a document shaped like cfsolve's profile JSON. Sections the page measured pass
// through; the transport section is built from what the server saw.
func (v *Session) Profile() map[string]any {
	v.mu.Lock()
	defer v.mu.Unlock()
	orders := map[string][]string{}
	weights := map[string]int{}
	identity := map[string]string{}
	for k, c := range v.reqs {
		orders[k] = c.Order
		if c.Priority != nil {
			for _, h := range c.Headers {
				if n, val, ok := strings.Cut(h, ": "); ok && n == "priority" {
					if u, ok := urgency(val); ok {
						weights[u] = c.Priority.Weight
					}
				}
			}
		}
	}
	if nav := v.reqs["navigation"]; nav != nil {
		for _, h := range nav.Headers {
			if n, val, ok := strings.Cut(h, ": "); ok && (n == "user-agent" || strings.HasPrefix(n, "sec-ch-")) {
				if n == "user-agent" {
					n = "User-Agent"
				}
				identity[n] = val
			}
		}
	}
	transport := map[string]any{"headers": identity, "requests": map[string]any{"headers": orders, "weights": weights}}
	if raw, ok := v.client["transport"]; ok {
		var extra map[string]any
		if json.Unmarshal(raw, &extra) == nil {
			for k, val := range extra {
				transport[k] = val
			}
		}
	}
	// cfsolve's profile names its stored answer files here (Option<PathBuf>). This service never
	// produces them, so the keys are present and null, as a profile without answers has them.
	out := map[string]any{"transport": transport, "answers": nil, "challenge_page_answers": nil}
	for k, raw := range v.client {
		if k != "transport" {
			out[k] = raw
		}
	}
	return out
}

// urgency extracts u from an RFC 9218 priority value. Absent u means the default urgency, 3.
func urgency(p string) (string, bool) {
	for _, part := range strings.Split(p, ",") {
		part = strings.TrimSpace(part)
		if strings.HasPrefix(part, "u=") && len(part) == 3 && part[2] >= '0' && part[2] <= '7' {
			return part[2:], true
		}
	}
	return "3", true
}
