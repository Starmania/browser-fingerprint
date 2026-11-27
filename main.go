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
	"os"
	"strings"
	"time"

	"golang.org/x/crypto/acme"
	"golang.org/x/crypto/acme/autocert"
)

func main() {
	addr := flag.String("addr", ":8443", "HTTPS listen address")
	primary := flag.String("primary", "localhost:8443", "host[:port] of the main site")
	cross := flag.String("cross", "127.0.0.1:8443", "host[:port] of a second site, cross-site to -primary")
	certFile := flag.String("cert", "", "TLS certificate covering both hosts (default: generate a self-signed one)")
	keyFile := flag.String("key", "", "TLS private key")
	acmeDir := flag.String("acme-dir", "", "get certificates for -primary and -cross from Let's Encrypt over TLS-ALPN-01 (needs :443 reachable), caching them in this directory")
	acmeEmail := flag.String("acme-email", "", "contact address for the ACME account (optional)")
	proxyProto := flag.Bool("proxy-protocol", false, "expect a PROXY v2 header on every connection (TCP passthrough proxy in front)")
	stun := flag.String("stun", "", "STUN URL for the WebRTC probe. Empty sends no STUN traffic, so no srflx candidates appear")
	if err := flagsFromEnv(flag.CommandLine, os.LookupEnv); err != nil {
		log.Fatal(err)
	}
	flag.Parse()

	tlsConf := &tls.Config{MinVersion: tls.VersionTLS10}
	if *acmeDir != "" {
		m := &autocert.Manager{
			Prompt:     autocert.AcceptTOS,
			Cache:      autocert.DirCache(*acmeDir),
			HostPolicy: autocert.HostWhitelist(hostOnly(*primary), hostOnly(*cross)),
			Email:      *acmeEmail,
		}
		tlsConf.GetCertificate = m.GetCertificate
		tlsConf.NextProtos = []string{acme.ALPNProto}
	} else {
		cert, err := loadCert(*certFile, *keyFile, *primary, *cross)
		if err != nil {
			log.Fatal(err)
		}
		tlsConf.Certificates = []tls.Certificate{cert}
	}
	lc := net.ListenConfig{Control: listenControl}
	ln, err := lc.Listen(context.Background(), "tcp", *addr)
	if err != nil {
		log.Fatal(err)
	}
	store := NewStore(30*time.Minute, 5000)
	_, handler := NewApp(store, *primary, *cross, *stun)
	srv := NewServer(tlsConf, handler, ln.Addr())
	srv.ProxyProtocol = *proxyProto
	log.Printf("listening on %s; open https://%s/", ln.Addr(), *primary)
	log.Fatal(srv.Serve(ln))
}

// envName is the environment variable that sets a flag: -acme-dir is FP_ACME_DIR.
func envName(flagName string) string {
	return "FP_" + strings.ToUpper(strings.ReplaceAll(flagName, "-", "_"))
}

// flagsFromEnv sets each flag in fs from its FP_ variable, if set. It runs before fs.Parse, so a
// flag given on the command line still wins.
func flagsFromEnv(fs *flag.FlagSet, lookup func(string) (string, bool)) error {
	var err error
	fs.VisitAll(func(f *flag.Flag) {
		name := envName(f.Name)
		if v, ok := lookup(name); ok && err == nil {
			if e := f.Value.Set(v); e != nil {
				err = fmt.Errorf("%s=%q: %w", name, v, e)
			}
		}
	})
	return err
}

// hostOnly strips a port from host[:port].
func hostOnly(h string) string {
	if name, _, err := net.SplitHostPort(h); err == nil {
		return name
	}
	return h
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
