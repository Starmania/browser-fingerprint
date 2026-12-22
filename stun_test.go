package main

import "testing"

// The frame gets the visitor's address only to compare it with STUN's, so only a public one, and only
// with -stun.
func TestSeenAddress(t *testing.T) {
	for remote, want := range map[string]string{
		"203.0.113.7:51000": "203.0.113.7", "[2001:db8::7]:51000": "2001:db8::7", "[::ffff:203.0.113.7]:1": "203.0.113.7",
		"127.0.0.1:1": "", "[::1]:1": "", "10.1.2.3:1": "", "192.168.1.2:1": "", "[fd00::1]:1": "", "[fe80::1%eth0]:1": "", "nonsense": "",
	} {
		if got := (&App{stun: "stun:x"}).seenAddress(&ConnInfo{Remote: remote}); got != want {
			t.Errorf("%s: %q, want %q", remote, got, want)
		}
		if got := (&App{}).seenAddress(&ConnInfo{Remote: remote}); got != "" {
			t.Errorf("%s without -stun: %q", remote, got)
		}
	}
}
