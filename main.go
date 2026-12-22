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
	cross := flag.String("cross", "fp-check.localhost:8443", "host[:port] of a second site, cross-site to -primary. Browsers resolve every .localhost name to this machine; an IP address works too, but connections to one carry no SNI")
	certFile := flag.String("cert", "", "TLS certificates, comma-separated, one for each host (default: generate a self-signed one for each). One certificate covering both hosts lets browsers send the cross-site requests over the main site's connection")
	keyFile := flag.String("key", "", "TLS private keys, in the order of -cert")
	acmeDir := flag.String("acme-dir", "", "get certificates for -primary and -cross from Let's Encrypt over TLS-ALPN-01 (needs :443 reachable), caching them in this directory")
	acmeEmail := flag.String("acme-email", "", "contact address for the ACME account (optional)")
	proxyProto := flag.Bool("proxy-protocol", false, "expect a PROXY v2 header on every connection (TCP passthrough proxy in front)")
	captures := flag.String("captures", "", "a directory of saved runs: /runs/<run>/<client> opens <dir>/<run>/<client>-session.json as a report")
	dataset := flag.String("dataset", "", "a directory of genuine captures to compare visits with, such as a checkout of browser-dataset. Empty compares with none")
	checks := flag.String("checks", "", "a directory of extra scripts to run on the test page, listed in its checks.json (see checks.go), such as automation-lab's vendors. Empty runs none")
	stun := flag.String("stun", "", "STUN URL for the WebRTC probe. Empty sends no STUN traffic, so no srflx candidates appear")
	webrtc := flag.String("webrtc", "", "HOST:PORT where browsers reach this server over UDP, to record how they open WebRTC. It listens on PORT. Empty turns that off")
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
		certs, err := loadCerts(*certFile, *keyFile, *primary, *cross)
		if err != nil {
			log.Fatal(err)
		}
		// Not Certificates: with those set, Go answers a client without SNI with the first one.
		tlsConf.GetCertificate = pickCert(certs)
	}
	lc := net.ListenConfig{Control: listenControl}
	ln, err := lc.Listen(context.Background(), "tcp", *addr)
	if err != nil {
		log.Fatal(err)
	}
	store := NewStore(30*time.Minute, 5000)
	app, handler := NewApp(store, *primary, *cross, *stun)
	app.captures = *captures
	if *dataset != "" {
		if app.captureSet, err = OpenDataset(*dataset); err != nil {
			log.Fatalf("-dataset: %v", err)
		}
	} else {
		log.Print("no -dataset: reports have nothing to compare with")
	}
	if *checks != "" {
		if app.checks, err = LoadChecks(*checks); err != nil {
			log.Fatalf("-checks: %v", err)
		}
	}
	if *webrtc != "" {
		rtc, conn, err := NewWebRTC(store, *webrtc)
		if err != nil {
			log.Fatalf("-webrtc: %v", err)
		}
		app.webrtc = rtc
		go func() { log.Fatalf("webrtc: %v", rtc.Serve(conn)) }()
		log.Printf("webrtc on udp port %d, reached as %s", rtc.port, *webrtc)
	}
	srv := NewServer(tlsConf, handler, ln.Addr())
	srv.ProxyProtocol = *proxyProto
	log.Printf("listening on %s; open https://%s/", ln.Addr(), *primary)
	if *captures != "" {
		log.Printf("saved runs from %s at https://%s/runs/<run>/<client>", *captures, *primary)
	}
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

// loadCerts reads one certificate and key per comma-separated file name, or generates a self-signed
// certificate for each host. Each host gets its own certificate on purpose: when one certificate
// covers both hosts and both resolve to the same address, browsers reuse the main site's HTTP/2
// connection for the cross-site requests, so those never show a connection of their own.
func loadCerts(certFiles, keyFiles string, hosts ...string) ([]tls.Certificate, error) {
	var certs []tls.Certificate
	if certFiles != "" {
		cf, kf := strings.Split(certFiles, ","), strings.Split(keyFiles, ",")
		if len(cf) != len(kf) {
			return nil, fmt.Errorf("%d certificates but %d keys", len(cf), len(kf))
		}
		for i := range cf {
			c, err := tls.LoadX509KeyPair(cf[i], kf[i])
			if err != nil {
				return nil, err
			}
			certs = append(certs, c)
		}
		return certs, nil
	}
	seen := map[string]bool{}
	for _, h := range hosts {
		if name, _, err := net.SplitHostPort(h); err == nil {
			h = name
		}
		if seen[h] {
			continue
		}
		seen[h] = true
		c, err := selfSigned(h)
		if err != nil {
			return nil, err
		}
		certs = append(certs, c)
	}
	return certs, nil
}

// pickCert serves the certificate for the name the client asked for. A client connecting to an IP
// address sends no name, so it gets a certificate for an IP address.
func pickCert(certs []tls.Certificate) func(*tls.ClientHelloInfo) (*tls.Certificate, error) {
	for i := range certs {
		if certs[i].Leaf == nil && len(certs[i].Certificate) > 0 {
			certs[i].Leaf, _ = x509.ParseCertificate(certs[i].Certificate[0])
		}
	}
	return func(hello *tls.ClientHelloInfo) (*tls.Certificate, error) {
		for i := range certs {
			leaf := certs[i].Leaf
			if leaf == nil {
				continue
			}
			if hello.ServerName == "" && len(leaf.IPAddresses) > 0 || hello.ServerName != "" && leaf.VerifyHostname(hello.ServerName) == nil {
				return &certs[i], nil
			}
		}
		return &certs[0], nil
	}
}

func selfSigned(host string) (tls.Certificate, error) {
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
	if ip := net.ParseIP(strings.Trim(host, "[]")); ip != nil {
		tmpl.IPAddresses = []net.IP{ip}
	} else {
		tmpl.DNSNames = []string{host}
	}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	if err != nil {
		return tls.Certificate{}, fmt.Errorf("creating a self-signed certificate: %w", err)
	}
	return tls.Certificate{Certificate: [][]byte{der}, PrivateKey: key}, nil
}
