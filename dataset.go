package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
)

// Dataset is a directory of genuine captures (-dataset DIR), laid out as the browser-dataset
// repository is: index.json and captures/<id>.json. Both are read on each request, so a capture
// added while the server runs is there at once. A nil Dataset is empty.
type Dataset struct{ root *os.Root }

// captureID is what a capture may be called: no separators, no dots.
var captureID = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,127}$`)

// OpenDataset checks that dir holds a dataset. Nothing outside dir is ever read, not even through a
// symbolic link.
func OpenDataset(dir string) (*Dataset, error) {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, err
	}
	d := &Dataset{root}
	if _, err := d.Index(); err != nil {
		root.Close()
		return nil, err
	}
	return d, nil
}

// Index is index.json: a list of each capture's id and meta.
func (d *Dataset) Index() ([]byte, error) {
	if d == nil {
		return []byte("[]"), nil
	}
	raw, err := d.root.ReadFile("index.json")
	if err != nil {
		return nil, err
	}
	var list []struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(raw, &list); err != nil {
		return nil, fmt.Errorf("index.json: %w", err)
	}
	return raw, nil
}

// Capture is one capture's file.
func (d *Dataset) Capture(id string) ([]byte, error) {
	if d == nil || !captureID.MatchString(id) {
		return nil, errors.New("no such capture")
	}
	return d.root.ReadFile("captures/" + id + ".json")
}
