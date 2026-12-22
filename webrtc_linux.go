package main

import (
	"encoding/binary"
	"net"
	"syscall"
)

const ipv6RecvPktinfo = 49 // IPV6_RECVPKTINFO

// answerFromSameAddress asks the kernel which of this machine's addresses each packet was sent to.
// An answer from another one is ignored by the browser, as Firefox does on a machine with several.
func answerFromSameAddress(conn *net.UDPConn) error {
	raw, err := conn.SyscallConn()
	if err != nil {
		return err
	}
	var failed error
	if err := raw.Control(func(fd uintptr) {
		failed = syscall.SetsockoptInt(int(fd), syscall.IPPROTO_IPV6, ipv6RecvPktinfo, 1)
	}); err != nil {
		return err
	}
	return failed
}

// sameAddress turns the control data of a packet into that of its answer: the same address, with the
// interface left to the routing table.
func sameAddress(oob []byte) []byte {
	const head = syscall.SizeofCmsghdr
	if len(oob) < head+20 {
		return nil
	}
	out := append([]byte(nil), oob...)
	binary.NativeEndian.PutUint32(out[head+16:], 0)
	return out
}
