//go:build linux

package main

import (
	"net"
	"syscall"
	"unsafe"
)

// Linux keeps a listener's SYN headers for each accepted socket when TCP_SAVE_SYN is set. This
// needs no raw socket or root, unlike packet capture.
const (
	tcpSaveSyn  = 27
	tcpSavedSyn = 28
)

func listenControl(_, _ string, c syscall.RawConn) error {
	var serr error
	if err := c.Control(func(fd uintptr) {
		serr = syscall.SetsockoptInt(int(fd), syscall.IPPROTO_TCP, tcpSaveSyn, 1)
	}); err != nil {
		return err
	}
	return serr
}

func savedSYN(conn net.Conn) []byte {
	tc, ok := conn.(*net.TCPConn)
	if !ok {
		return nil
	}
	rc, err := tc.SyscallConn()
	if err != nil {
		return nil
	}
	buf := make([]byte, 512)
	size := uint32(len(buf))
	var errno syscall.Errno
	_ = rc.Control(func(fd uintptr) {
		_, _, errno = syscall.Syscall6(syscall.SYS_GETSOCKOPT, fd, syscall.IPPROTO_TCP, tcpSavedSyn,
			uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)), 0)
	})
	if errno != 0 {
		return nil
	}
	return buf[:size]
}
