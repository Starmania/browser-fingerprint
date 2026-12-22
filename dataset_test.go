package main

import (
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strings"
	"testing"
)

type datasetEntry struct {
	ID   string         `json:"id"`
	Meta map[string]any `json:"meta"`
}

// Every capture the index lists is built in, under its own id, and no other is.
func TestDatasetIsComplete(t *testing.T) {
	var index []datasetEntry
	if err := json.Unmarshal(datasetIndex, &index); err != nil {
		t.Fatal(err)
	}
	if len(index) == 0 {
		t.Fatal("no captures")
	}
	files, err := captureFS.ReadDir("dataset/captures")
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != len(index) {
		t.Errorf("%d capture files, %d in the index", len(files), len(index))
	}
	for _, e := range index {
		raw, err := captureFS.ReadFile("dataset/captures/" + e.ID + ".json")
		if err != nil {
			t.Errorf("%s: %v", e.ID, err)
			continue
		}
		var doc struct {
			datasetEntry
			Session map[string]any `json:"session"`
		}
		if err := json.Unmarshal(raw, &doc); err != nil || doc.ID != e.ID || doc.Meta == nil || doc.Session["requests"] == nil {
			t.Errorf("%s: err %v, id %q", e.ID, err, doc.ID)
		}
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
