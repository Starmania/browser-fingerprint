//go:build !linux

package main

import "net"

func answerFromSameAddress(*net.UDPConn) error { return nil }
func sameAddress([]byte) []byte                { return nil }
