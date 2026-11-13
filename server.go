package main

import (
	"context"
	"crypto/tls"
	"io"
	"log"
	"net"
	"net/http"
	"sync"
	"sync/atomic"
	"time"

	"golang.org/x/crypto/acme"
	"golang.org/x/net/http2"
)

// ConnInfo is everything captured about one client connection.
type ConnInfo struct {
	ID         uint64
	Remote     string
	Hello      *ClientHello
	Negotiated uint16
	ALPN       string
	SYN        *TCPSyn
	Wire       *wireLog
	H2         *h2Tap
}

type connKey struct{}

// recordConn keeps the bytes read during the TLS handshake, so the ClientHello can be parsed exactly
// as sent, while crypto/tls consumes the same stream.
type recordConn struct {
	net.Conn
	mu  sync.Mutex
	buf []byte
	on  bool
}

const maxHelloBytes = 1 << 18

func (c *recordConn) Read(p []byte) (int, error) {
	n, err := c.Conn.Read(p)
	c.mu.Lock()
	if c.on && len(c.buf)+n <= maxHelloBytes {
		c.buf = append(c.buf, p[:n]...)
	}
	c.mu.Unlock()
	return n, err
}

func (c *recordConn) stop() []byte {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.on = false
	b := c.buf
	c.buf = nil
	return b
}

// tapConn shows decrypted application bytes to a passive parser before the HTTP server reads them.
// It embeds *tls.Conn, so the HTTP/2 server still sees ConnectionState.
type tapConn struct {
	*tls.Conn
	feed func([]byte)
	info *ConnInfo
}

func (c *tapConn) Read(p []byte) (int, error) {
	n, err := c.Conn.Read(p)
	if n > 0 {
		c.feed(p[:n])
	}
	return n, err
}

// chanListener hands already-handshaken HTTP/1.1 connections to an http.Server.
type chanListener struct {
	ch     chan net.Conn
	addr   net.Addr
	closed chan struct{}
	once   sync.Once
}

func (l *chanListener) Accept() (net.Conn, error) {
	select {
	case c := <-l.ch:
		return c, nil
	case <-l.closed:
		return nil, net.ErrClosed
	}
}
func (l *chanListener) Close() error   { l.once.Do(func() { close(l.closed) }); return nil }
func (l *chanListener) Addr() net.Addr { return l.addr }

// Server accepts TLS connections and fingerprints each before serving it.
type Server struct {
	tlsConf  *tls.Config
	handler  http.Handler
	h1       *http.Server
	h1Listen *chanListener
	h2       *http2.Server
	nextID   atomic.Uint64
	sem      chan struct{}

	// ProxyProtocol makes every connection start with a PROXY v2 header from a TCP passthrough
	// proxy. Our own SYN is then the proxy's, so the tcpip section comes only from a SYN the proxy
	// forwarded in TLV 0xE0, and is left out otherwise.
	ProxyProtocol bool
}

const (
	handshakeTimeout = 10 * time.Second
	maxConns         = 4096
)

// NewServer builds a server for handler using tlsConf.
func NewServer(tlsConf *tls.Config, handler http.Handler, addr net.Addr) *Server {
	conf := tlsConf.Clone()
	protos := []string{"h2", "http/1.1"}
	for _, p := range tlsConf.NextProtos {
		if p != "h2" && p != "http/1.1" {
			protos = append(protos, p) // acme-tls/1 when certificates come from ACME
		}
	}
	conf.NextProtos = protos
	// A resumed connection's ClientHello gains pre_shared_key, which would change its fingerprint.
	conf.SessionTicketsDisabled = true
	s := &Server{tlsConf: conf, handler: handler, sem: make(chan struct{}, maxConns)}
	s.h1Listen = &chanListener{ch: make(chan net.Conn), addr: addr, closed: make(chan struct{})}
	s.h1 = &http.Server{
		Handler:           handler,
		ReadHeaderTimeout: 15 * time.Second,
		IdleTimeout:       60 * time.Second,
		ErrorLog:          log.New(io.Discard, "", 0),
		ConnContext: func(ctx context.Context, c net.Conn) context.Context {
			if t, ok := c.(*tapConn); ok {
				return context.WithValue(ctx, connKey{}, t.info)
			}
			return ctx
		},
	}
	s.h2 = &http2.Server{MaxConcurrentStreams: 250, IdleTimeout: 60 * time.Second, MaxUploadBufferPerStream: 1 << 20}
	go s.h1.Serve(s.h1Listen) //nolint:errcheck // ends when the listener closes
	return s
}

// Serve accepts from ln until it fails.
func (s *Server) Serve(ln net.Listener) error {
	for {
		c, err := ln.Accept()
		if err != nil {
			return err
		}
		select {
		case s.sem <- struct{}{}:
			go func() {
				defer func() { <-s.sem }()
				s.serveConn(c)
			}()
		default:
			c.Close()
		}
	}
}

func (s *Server) serveConn(raw net.Conn) {
	if s.ProxyProtocol {
		pc, err := readProxyV2(raw, handshakeTimeout)
		if err != nil {
			raw.Close()
			return
		}
		raw = pc
	}
	info := &ConnInfo{ID: s.nextID.Add(1), Remote: raw.RemoteAddr().String(), Wire: &wireLog{}}
	b := savedSYN(raw)
	if s.ProxyProtocol {
		b = nil // our own SYN came from the proxy; only a forwarded one describes the visitor
		if pc, ok := raw.(*proxyConn); ok {
			b = pc.syn
		}
	}
	if b != nil {
		if syn, err := ParseSYN(b); err == nil {
			info.SYN = syn
		}
	}
	rec := &recordConn{Conn: raw, on: true}
	conn := tls.Server(rec, s.tlsConf)
	ctx, cancel := context.WithTimeout(context.Background(), handshakeTimeout)
	err := conn.HandshakeContext(ctx)
	cancel()
	captured := rec.stop()
	if err != nil {
		conn.Close()
		return
	}
	if hs, rv, ok, err := helloRecords(captured); ok && err == nil {
		if h, err := ParseClientHello(hs, rv); err == nil {
			info.Hello = h
		}
	}
	st := conn.ConnectionState()
	info.Negotiated, info.ALPN = st.Version, st.NegotiatedProtocol
	if info.ALPN == acme.ALPNProto {
		conn.Close() // a TLS-ALPN-01 validation: the handshake itself was the answer
		return
	}
	if info.ALPN == "h2" {
		info.H2 = newH2Tap(info.Wire)
		tap := &tapConn{Conn: conn, feed: info.H2.feed, info: info}
		s.h2.ServeConn(tap, &http2.ServeConnOpts{
			Context: context.WithValue(context.Background(), connKey{}, info),
			Handler: s.handler,
		})
		tap.Close()
		return
	}
	h1 := &h1Tap{log: info.Wire}
	tap := &tapConn{Conn: conn, feed: h1.feed, info: info}
	select {
	case s.h1Listen.ch <- tap:
	case <-s.h1Listen.closed:
		tap.Close()
	}
}

// connOf returns the capture for the request's connection.
func connOf(r *http.Request) *ConnInfo {
	info, _ := r.Context().Value(connKey{}).(*ConnInfo)
	return info
}
