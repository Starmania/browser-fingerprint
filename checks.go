package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path"
	"strings"
	"time"
)

// Checks are extra scripts the test page runs beside its own (-checks DIR). DIR/checks.json names
// every file they need:
//
//	{
//	  "page":   scripts the top page loads, in order, before its own web/run.js,
//	  "frame":  scripts the widget frame loads once its own checks are done,
//	  "files":  what those load themselves, from /checks/<path>,
//	  "assets": files the frame reaches as assets/<base name>, relative to its own address
//	}
//
// A script registers each check as self.fpChecks.<name> = { start, read }: start, optional, runs
// first and is waited for; read returns what the session keeps as vendors.<name>. The named files are
// read once, when the server starts, and a request can only pick one of them by its exact name.
type Checks struct {
	Page  []string
	Frame []string

	files  map[string][]byte
	assets map[string][]byte
}

// LoadChecks reads the files dir/checks.json names. Nothing outside dir can be named, not even by a
// symbolic link.
func LoadChecks(dir string) (*Checks, error) {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	raw, err := root.ReadFile("checks.json")
	if err != nil {
		return nil, err
	}
	var list struct{ Page, Frame, Files, Assets []string }
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&list); err != nil {
		return nil, fmt.Errorf("checks.json: %w", err)
	}
	c := &Checks{Page: list.Page, Frame: list.Frame, files: map[string][]byte{}, assets: map[string][]byte{}}
	read := func(into map[string][]byte, names []string, key func(string) string) error {
		for _, name := range names {
			if !fs.ValidPath(name) {
				return fmt.Errorf("checks.json: %q is not a path inside the directory", name)
			}
			b, err := root.ReadFile(name)
			if err != nil {
				return err
			}
			into[key(name)] = b
		}
		return nil
	}
	same := func(name string) string { return name }
	for _, names := range [][]string{list.Page, list.Frame, list.Files} {
		if err := read(c.files, names, same); err != nil {
			return nil, err
		}
	}
	return c, read(c.assets, list.Assets, path.Base)
}

// FrameList is Frame as the page's data-checks attribute holds it.
func (c *Checks) FrameList() string { return strings.Join(c.Frame, " ") }

// checkFile serves /checks/{file...} and /c/{sid}/assets/{asset}. Without -checks both are 404.
func (a *App) checkFile(w http.ResponseWriter, r *http.Request) {
	if a.checks == nil {
		http.NotFound(w, r)
		return
	}
	name, from := r.PathValue("file"), a.checks.files
	if asset := r.PathValue("asset"); asset != "" {
		name, from = asset, a.checks.assets
	}
	b, ok := from[name]
	if !ok {
		http.NotFound(w, r)
		return
	}
	http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(b))
}
