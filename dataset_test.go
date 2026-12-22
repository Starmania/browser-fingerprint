package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"
)

type datasetEntry struct {
	ID   string         `json:"id"`
	Meta map[string]any `json:"meta"`
}

func TestWithoutDatasetThereAreNoCaptures(t *testing.T) {
	_, h := NewApp(NewStore(time.Minute, 3), "fp.example", "cross.example", "")
	for path, want := range map[string]struct {
		code int
		body string
	}{"/api/dataset": {200, "[]"}, "/api/dataset/chrome-159-linux-20261219-laptop": {404, "no capture"}, "/dataset": {200, "<html"}} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != want.code || !strings.Contains(w.Body.String(), want.body) {
			t.Errorf("%s: %d %.80s", path, w.Code, w.Body.String())
		}
	}
}

func TestDatasetStaysInsideItsDirectory(t *testing.T) {
	for name, files := range map[string]map[string]string{"no index": {"captures/a.json": "{}"}, "not a list": {"index.json": "{}"}} {
		if _, err := OpenDataset(writeFiles(t, files)); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	dir := writeFiles(t, map[string]string{"set/index.json": "[]", "set/captures/a.json": "{}", "secret.json": "secret"})
	if err := os.Symlink(filepath.Join(dir, "secret.json"), filepath.Join(dir, "set/captures/link.json")); err != nil {
		t.Fatal(err)
	}
	d, err := OpenDataset(filepath.Join(dir, "set"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := d.Capture("a"); err != nil {
		t.Error(err)
	}
	for _, id := range []string{"", "link", "../index", "../../secret", "a.json", "A", "a/../a"} {
		if raw, err := d.Capture(id); err == nil {
			t.Errorf("%q: served %q", id, raw)
		}
	}
	// A capture added while the server runs is listed at once.
	if err := os.WriteFile(filepath.Join(dir, "set/index.json"), []byte(`[{"id":"a"}]`), 0o644); err != nil {
		t.Fatal(err)
	}
	if raw, err := d.Index(); err != nil || !strings.Contains(string(raw), `"a"`) {
		t.Errorf("index %s, %v", raw, err)
	}
}

func TestDatasetEndpoints(t *testing.T) {
	addr, _ := startServer(t)
	c := h2Client()
	base := "https://" + addr
	var index []datasetEntry
	r, err := c.Get(base + "/api/dataset")
	if err != nil {
		t.Fatal(err)
	}
	if err := json.NewDecoder(r.Body).Decode(&index); err != nil {
		t.Fatal(err)
	}
	r.Body.Close()
	if r.Header.Get("Content-Type") != "application/json" || len(index) == 0 {
		t.Fatalf("type %q, %d entries", r.Header.Get("Content-Type"), len(index))
	}
	doc := getJSON(t, c, base+"/api/dataset/"+index[0].ID)
	if doc["id"] != index[0].ID || doc["session"] == nil {
		t.Errorf("served %v for %s", doc["id"], index[0].ID)
	}
	for _, path := range []string{"/api/dataset/nope", "/api/dataset/index", "/api/dataset/..%2Findex", "/api/dataset/..%2F..%2Fhandlers.go",
		"/api/references", "/api/reference/chrome-159-linux", "/dataset/nope"} {
		r, err := c.Get(base + path)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		if r.StatusCode != http.StatusNotFound {
			t.Errorf("%s: status %d", path, r.StatusCode)
		}
	}
}

// The pages open, may run only this site's scripts, and every local link and file they name exists.
func TestPagesAndLinks(t *testing.T) {
	addr, _ := startServer(t)
	c := h2Client()
	base := "https://" + addr
	sid := newSession(t, c, addr)
	link := regexp.MustCompile(`(?:href|src)="(/[^"]*)"`)
	seen := map[string]bool{}
	for _, page := range []string{"/report/" + sid, "/dataset", "/dataset/compare", "/dataset/evolution", "/dataset/browsers"} {
		r, err := c.Get(base + page)
		if err != nil {
			t.Fatal(err)
		}
		body, _ := io.ReadAll(r.Body)
		r.Body.Close()
		if r.StatusCode != http.StatusOK || !strings.Contains(r.Header.Get("Content-Security-Policy"), "script-src 'self'") {
			t.Errorf("%s: status %d, csp %q", page, r.StatusCode, r.Header.Get("Content-Security-Policy"))
		}
		for _, m := range link.FindAllSubmatch(body, -1) {
			seen[string(m[1])] = true
		}
	}
	if !seen["/dataset"] || !seen["/static/compare.js"] {
		t.Errorf("links found: %v", seen)
	}
	for path := range seen {
		r, err := c.Get(base + path)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		if r.StatusCode != http.StatusOK {
			t.Errorf("link %s: status %d", path, r.StatusCode)
		}
	}
}
