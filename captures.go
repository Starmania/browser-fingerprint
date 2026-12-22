package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"time"
)

// Saved sessions (-captures DIR) opened as live reports: DIR/<run>/<client>-session.json.

// captureName is what a run directory or a client may be called: no separators, no dot-dot.
var captureName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`)

// captureReport serves /runs/{run}/{client}: it loads the saved session into the store, under its own
// id, and sends the browser to that session's report.
func (a *App) captureReport(w http.ResponseWriter, r *http.Request) {
	if a.captures == "" {
		http.Error(w, "this server was started without -captures", http.StatusNotFound)
		return
	}
	run, client := r.PathValue("run"), r.PathValue("client")
	if !captureName.MatchString(run) || !captureName.MatchString(client) {
		http.NotFound(w, r)
		return
	}
	b, err := os.ReadFile(filepath.Join(a.captures, run, client+"-session.json"))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	v, err := a.store.Load(b)
	if err != nil {
		http.Error(w, "unreadable session: "+err.Error(), http.StatusInternalServerError)
		return
	}
	http.Redirect(w, r, "/report/"+v.ID, http.StatusSeeOther)
}

// Load puts a saved session (what /api/session served) back in the store under its own id, or
// returns the copy already there. Its age restarts, so it expires like a fresh one.
func (s *Store) Load(saved []byte) (*Session, error) {
	var doc map[string]json.RawMessage
	if err := json.Unmarshal(saved, &doc); err != nil {
		return nil, err
	}
	var id string
	if err := json.Unmarshal(doc["id"], &id); err != nil || id == "" {
		return nil, errNoID
	}
	if v := s.Get(id); v != nil {
		return v, nil
	}
	v := &Session{ID: id, Created: time.Now(), base: map[string]any{}, reqs: map[string]*Capture{}, client: map[string]json.RawMessage{}}
	if raw, ok := doc["requests"]; ok {
		if err := json.Unmarshal(raw, &v.reqs); err != nil {
			return nil, err
		}
	}
	if raw, ok := doc["client"]; ok {
		if err := json.Unmarshal(raw, &v.client); err != nil {
			return nil, err
		}
	}
	for k, raw := range doc {
		if k == "id" || k == "requests" || k == "client" || k == "kinds" {
			continue
		}
		var val any
		if err := json.Unmarshal(raw, &val); err == nil {
			v.base[k] = val
		}
	}
	s.put(v)
	return v, nil
}

type loadError string

func (e loadError) Error() string { return string(e) }

const errNoID = loadError("no session id")

// put adds a session, evicting the oldest when full, as New does.
func (s *Store) put(v *Session) {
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
}
