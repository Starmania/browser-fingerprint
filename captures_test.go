package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestSavedRunsOpenAsReports(t *testing.T) {
	dir := t.TempDir()
	run := filepath.Join(dir, "2026-01-01-test")
	if err := os.Mkdir(run, 0o755); err != nil {
		t.Fatal(err)
	}
	saved := `{"id":"0123456789abcdef0123456789abcdef","ip":"192.0.2.1","kinds":["navigation"],` +
		`"requests":{"navigation":{"kind":"navigation","http_version":"h2","method":"GET","path":"/","host":"fp.example","order":["user-agent"],"headers":["user-agent: X"],"conn":1,"ja4":"t13d_x"}},` +
		`"client":{"engine":"chromium"}}`
	if err := os.WriteFile(filepath.Join(run, "chrome-session.json"), []byte(saved), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "results.json"), []byte(`{"runs":[]}`), 0o644); err != nil {
		t.Fatal(err)
	}
	app, h := NewApp(NewStore(time.Minute, 10), "fp.example", "cross.example", "")
	get := func(path string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		return w
	}

	if w := get("/runs"); w.Code != http.StatusNotFound {
		t.Fatalf("/runs without -captures: %d", w.Code)
	}
	app.captures = dir
	for _, p := range []string{"/runs", "/runs/2026-01-01-test", "/api/results"} {
		if w := get(p); w.Code != http.StatusOK {
			t.Fatalf("%s: %d", p, w.Code)
		}
	}
	for _, p := range []string{"/runs/..%2F..%2Fetc/passwd", "/runs/2026-01-01-test/..%2Fx", "/runs/2026-01-01-test/missing"} {
		if w := get(p); w.Code != http.StatusNotFound {
			t.Fatalf("%s: %d, want 404", p, w.Code)
		}
	}

	w := get("/runs/2026-01-01-test/chrome")
	if w.Code != http.StatusSeeOther || w.Header().Get("Location") != "/report/0123456789abcdef0123456789abcdef?from=2026-01-01-test&client=chrome" {
		t.Fatalf("open a client: %d %q", w.Code, w.Header().Get("Location"))
	}
	if w := get(w.Header().Get("Location")); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `href="/runs/2026-01-01-test"`) {
		t.Fatalf("report of a saved client: %d, links back: %v", w.Code, strings.Contains(w.Body.String(), "/runs/"))
	}
	var view map[string]any
	if err := json.Unmarshal(get("/api/session/0123456789abcdef0123456789abcdef").Body.Bytes(), &view); err != nil {
		t.Fatal(err)
	}
	nav := view["requests"].(map[string]any)["navigation"].(map[string]any)
	if view["ip"] != "192.0.2.1" || nav["ja4"] != "t13d_x" || view["client"].(map[string]any)["engine"] != "chromium" {
		t.Fatalf("the saved session did not come back as it was: %v", view)
	}
}
