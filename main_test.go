package main

import (
	"flag"
	"testing"
)

func TestFlagsFromEnv(t *testing.T) {
	env := map[string]string{"FP_ACME_DIR": "/data", "FP_PROXY_PROTOCOL": "true", "FP_PRIMARY": "fp.example"}
	lookup := func(k string) (string, bool) { v, ok := env[k]; return v, ok }

	fs := flag.NewFlagSet("t", flag.ContinueOnError)
	acme := fs.String("acme-dir", "", "")
	proxy := fs.Bool("proxy-protocol", false, "")
	primary := fs.String("primary", "localhost:8443", "")
	cross := fs.String("cross", "fp-check.localhost:8443", "")
	if err := flagsFromEnv(fs, lookup); err != nil {
		t.Fatal(err)
	}
	if err := fs.Parse([]string{"-primary=cli.example"}); err != nil {
		t.Fatal(err)
	}
	if *acme != "/data" || !*proxy {
		t.Errorf("env not applied: acme-dir=%q proxy-protocol=%v", *acme, *proxy)
	}
	if *primary != "cli.example" {
		t.Errorf("command line should win over the environment, got primary=%q", *primary)
	}
	if *cross != "fp-check.localhost:8443" {
		t.Errorf("unset variable changed the default: cross=%q", *cross)
	}

	env["FP_PROXY_PROTOCOL"] = "maybe"
	if err := flagsFromEnv(fs, lookup); err == nil {
		t.Error("an invalid boolean should be an error")
	}
}
