//go:build !linux

package main

import (
	"net"
	"syscall"
)

func listenControl(_, _ string, _ syscall.RawConn) error { return nil }
func savedSYN(net.Conn) []byte                           { return nil }
