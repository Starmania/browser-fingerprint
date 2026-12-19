package main

import (
	"encoding/json"
	"net/http"
	"regexp"
	"testing"
)

// Every baseline in the index has a profile with cfsolve's layout, and nothing in it that would
// identify a visit: no report id and no localhost capture.
func TestBaselinesAreComplete(t *testing.T) {
	if len(baselines) == 0 || baselines[0].Name != "safari-26-ios" {
		t.Fatalf("index must start with the cfsolve reference, got %+v", baselines)
	}
	seen := map[string]bool{}
	sid := regexp.MustCompile(`\b[0-9a-f]{32}\b`)
	for _, b := range baselines {
		if seen[b.Name] || b.Label == "" || b.Engine == "" || b.Browser == "" || b.UA == "" {
			t.Errorf("bad or duplicate entry %+v", b)
		}
		seen[b.Name] = true
		raw, err := baselineFS.ReadFile("reference/" + b.Name + ".json")
		if err != nil {
			t.Errorf("%s: %v", b.Name, err)
			continue
		}
		var p map[string]any
		if err := json.Unmarshal(raw, &p); err != nil {
			t.Errorf("%s: %v", b.Name, err)
			continue
		}
		for _, k := range []string{"transport", "browser", "second", "timeline", "challenge_page_timeline", "resource_timing"} {
			if _, ok := p[k]; !ok {
				t.Errorf("%s lacks %s", b.Name, k)
			}
		}
		if sid.Match(raw) || regexp.MustCompile(`localhost|127\.0\.0\.1:8443`).Match(raw) {
			t.Errorf("%s contains a report id or a local capture", b.Name)
		}
	}
}

func TestBaselineEndpoints(t *testing.T) {
	addr, _ := startServer(t)
	c := h2Client()
	var list []Baseline
	r, err := c.Get("https://" + addr + "/api/references")
	if err != nil {
		t.Fatal(err)
	}
	_ = json.NewDecoder(r.Body).Decode(&list)
	r.Body.Close()
	if len(list) != len(baselines) {
		t.Fatalf("listed %d baselines, index has %d", len(list), len(baselines))
	}
	for _, b := range list {
		if p := getJSON(t, c, "https://"+addr+"/api/reference/"+b.Name); p["transport"] == nil {
			t.Errorf("%s served without transport", b.Name)
		}
	}
	for _, bad := range []string{"nope", "index", "..%2Fhandlers.go"} {
		r, err := c.Get("https://" + addr + "/api/reference/" + bad)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		if r.StatusCode != http.StatusNotFound {
			t.Errorf("%s: status %d", bad, r.StatusCode)
		}
	}
}
