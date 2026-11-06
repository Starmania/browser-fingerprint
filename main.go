// Command browser-fingerprint is a tls.peet.ws-style echo service that also reports what a browser
// does above TLS: header order per request kind, and the browser facts in a cfsolve profile.
package main

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"flag"
	"fmt"
	"log"
	"math/big"
	"net"
	"strings"
	"time"
)

func main() {
	addr := flag.String("addr", ":8443", "HTTPS listen address")
	primary := flag.String("primary", "localhost:8443", "host[:port] of the main site")
	cross := flag.String("cross", "127.0.0.1:8443", "host[:port] of a second site, cross-site to -primary")
	certFile := flag.String("cert", "", "TLS certificate covering both hosts (default: generate a self-signed one)")
	keyFile := flag.String("key", "", "TLS private key")
	stun := flag.String("stun", "", "STUN URL for the WebRTC probe. Empty sends no STUN traffic, so no srflx candidates appear")
	flag.Parse()

	cert, err := loadCert(*certFile, *keyFile, *primary, *cross)
	if err != nil {
		log.Fatal(err)
	}
	lc := net.ListenConfig{Control: listenControl}
	ln, err := lc.Listen(context.Background(), "tcp", *addr)
	if err != nil {
		log.Fatal(err)
	}
	store := NewStore(30*time.Minute, 5000)
	_, handler := NewApp(store, *primary, *cross, *stun)
	srv := NewServer(&tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS10}, handler, ln.Addr())
	log.Printf("listening on %s; open https://%s/", ln.Addr(), *primary)
	log.Fatal(srv.Serve(ln))
}

func loadCert(certFile, keyFile string, hosts ...string) (tls.Certificate, error) {
	if certFile != "" {
		return tls.LoadX509KeyPair(certFile, keyFile)
	}
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return tls.Certificate{}, err
	}
	tmpl := &x509.Certificate{
		SerialNumber: big.NewInt(time.Now().UnixNano()),
		Subject:      pkix.Name{CommonName: "browser-fingerprint dev"},
		NotBefore:    time.Now().Add(-time.Hour),
		NotAfter:     time.Now().Add(30 * 24 * time.Hour),
		KeyUsage:     x509.KeyUsageDigitalSignature,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
	}
	for _, h := range hosts {
		if name, _, err := net.SplitHostPort(h); err == nil {
			h = name
		}
		if ip := net.ParseIP(strings.Trim(h, "[]")); ip != nil {
			tmpl.IPAddresses = append(tmpl.IPAddresses, ip)
		} else {
			tmpl.DNSNames = append(tmpl.DNSNames, h)
		}
	}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	if err != nil {
		return tls.Certificate{}, fmt.Errorf("creating a self-signed certificate: %w", err)
	}
	return tls.Certificate{Certificate: [][]byte{der}, PrivateKey: key}, nil
}
