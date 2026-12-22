package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// writeFiles makes a directory holding these files.
func writeFiles(t *testing.T, files map[string]string) string {
	t.Helper()
	dir := t.TempDir()
	for name, body := range files {
		p := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return dir
}

func TestChecksAreOptIn(t *testing.T) {
	app, h := NewApp(NewStore(time.Minute, 10), "fp.example", "cross.example", "")
	get := func(path string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		return w
	}
	if body := get("/").Body.String(); strings.Contains(body, "/checks/") || strings.Contains(body, "data-checks") {
		t.Fatalf("the plain page loads extra checks:\n%s", body)
	}
	for _, p := range []string{"/checks/a.js", "/checks/checks.json", "/c/x/assets/t.pdf"} {
		if w := get(p); w.Code != http.StatusNotFound {
			t.Fatalf("%s without -checks: %d", p, w.Code)
		}
	}

	dir := writeFiles(t, map[string]string{
		"checks.json": `{"page":["a.js","b.js"],"frame":["sub/f.js"],"files":["sub/lib.js"],"assets":["sub/t.pdf"]}`,
		"a.js":        "a", "b.js": "b", "sub/f.js": "f", "sub/lib.js": "lib", "sub/t.pdf": "%PDF-", "unlisted.js": "no",
	})
	var err error
	if app.checks, err = LoadChecks(dir); err != nil {
		t.Fatal(err)
	}
	body := get("/").Body.String()
	a, b, run := strings.Index(body, `src="/checks/a.js"`), strings.Index(body, `src="/checks/b.js"`), strings.Index(body, `src="/static/run.js"`)
	if a < 0 || b < a || run < b || !strings.Contains(body, `data-checks="sub/f.js"`) {
		t.Fatalf("the page doesn't load its checks in order before run.js:\n%s", body)
	}
	for p, want := range map[string][2]string{
		"/checks/a.js": {"a", "text/javascript"}, "/checks/sub/f.js": {"f", "text/javascript"},
		"/checks/sub/lib.js": {"lib", "text/javascript"}, "/c/x/assets/t.pdf": {"%PDF-", "application/pdf"},
	} {
		w := get(p)
		if w.Code != http.StatusOK || w.Body.String() != want[0] || !strings.HasPrefix(w.Header().Get("Content-Type"), want[1]) {
			t.Fatalf("%s: %d %q %q", p, w.Code, w.Body.String(), w.Header().Get("Content-Type"))
		}
	}
	for _, p := range []string{
		"/checks/", "/checks/sub", "/checks/sub/", "/checks/checks.json", "/checks/unlisted.js", "/checks/t.pdf",
		"/checks/..%2f..%2fmain.go", "/checks/%2e%2e/main.go", "/checks/sub%2f..%2funlisted.js", "/checks/%2fetc%2fpasswd",
		"/c/x/assets/..%2fa.js", "/c/x/assets/sub%2ft.pdf", "/c/x/assets/a.js",
	} {
		if w := get(p); w.Code == http.StatusOK {
			t.Fatalf("%s is served: %q", p, w.Body.String())
		}
	}
}

func TestChecksStayInsideTheirDirectory(t *testing.T) {
	outside := writeFiles(t, map[string]string{"secret.js": "secret"})
	for _, name := range []string{"../secret.js", "/etc/passwd", "sub/../a.js", "", "missing.js", "link.js", "sub"} {
		dir := writeFiles(t, map[string]string{"a.js": "a", "sub/x.js": "x", "checks.json": `{"files":["` + name + `"]}`})
		if err := os.Symlink(filepath.Join(outside, "secret.js"), filepath.Join(dir, "link.js")); err != nil {
			t.Fatal(err)
		}
		if _, err := LoadChecks(dir); err == nil {
			t.Fatalf("checks.json may name %q", name)
		}
	}
	if _, err := LoadChecks(writeFiles(t, map[string]string{"checks.json": `{"pages":[]}`})); err == nil {
		t.Fatal("a misspelt key passes")
	}
}
