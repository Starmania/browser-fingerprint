package main

import (
	"crypto/md5"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"sort"
	"strconv"
	"strings"
)

// ClientHello holds the parsed fields of a TLS ClientHello.
type ClientHello struct {
	RecordVersion uint16
	LegacyVersion uint16
	Random        []byte
	SessionID     []byte
	Ciphers       []uint16
	Compression   []byte
	Extensions    []Extension
	Datagram      bool // DTLS, whose version numbers go down
}

// Extension is one ClientHello extension, in wire order.
type Extension struct {
	Type uint16
	Data []byte
}

func isGrease(v uint16) bool { return v&0x0f0f == 0x0a0a && v>>8 == v&0xff }

// helloRecords returns the concatenated handshake bytes of the first ClientHello in a raw TLS
// stream, or ok=false if more bytes are needed. A post-quantum key share often makes the hello span
// several records.
func helloRecords(raw []byte) (hs []byte, recordVersion uint16, ok bool, err error) {
	for p := 0; ; {
		if len(raw) < p+5 {
			return nil, 0, false, nil
		}
		if raw[p] != 22 {
			return nil, 0, false, errors.New("not a handshake record")
		}
		if p == 0 {
			recordVersion = binary.BigEndian.Uint16(raw[1:])
		}
		n := int(binary.BigEndian.Uint16(raw[p+3:]))
		if len(raw) < p+5+n {
			return nil, 0, false, nil
		}
		hs = append(hs, raw[p+5:p+5+n]...)
		p += 5 + n
		if len(hs) >= 4 {
			total := 4 + (int(hs[1])<<16 | int(hs[2])<<8 | int(hs[3]))
			if len(hs) >= total {
				return hs[:total], recordVersion, true, nil
			}
		}
	}
}

type reader struct {
	b   []byte
	err error
}

func (r *reader) bytes(n int) []byte {
	if r.err != nil || n < 0 || len(r.b) < n {
		r.err = errors.New("truncated")
		return nil
	}
	v := r.b[:n]
	r.b = r.b[n:]
	return v
}
func (r *reader) u8() int {
	if v := r.bytes(1); v != nil {
		return int(v[0])
	}
	return 0
}
func (r *reader) u16() int {
	if v := r.bytes(2); v != nil {
		return int(binary.BigEndian.Uint16(v))
	}
	return 0
}
func (r *reader) vec8() []byte  { return r.bytes(r.u8()) }
func (r *reader) vec16() []byte { return r.bytes(r.u16()) }

// ParseClientHello parses the handshake message returned by helloRecords.
func ParseClientHello(hs []byte, recordVersion uint16) (*ClientHello, error) {
	if len(hs) < 4 || hs[0] != 1 {
		return nil, errors.New("not a ClientHello")
	}
	r := &reader{b: hs[4:]}
	h := &ClientHello{RecordVersion: recordVersion}
	h.LegacyVersion = uint16(r.u16())
	h.Random = r.bytes(32)
	h.SessionID = r.vec8()
	cs := &reader{b: r.vec16()}
	for len(cs.b) >= 2 {
		h.Ciphers = append(h.Ciphers, uint16(cs.u16()))
	}
	h.Compression = r.vec8()
	if len(r.b) > 0 {
		ex := &reader{b: r.vec16()}
		for len(ex.b) > 0 && ex.err == nil {
			t := uint16(ex.u16())
			d := ex.vec16()
			h.Extensions = append(h.Extensions, Extension{t, d})
		}
		if ex.err != nil {
			return nil, ex.err
		}
	}
	return h, r.err
}

func (h *ClientHello) ext(t uint16) ([]byte, bool) {
	for _, e := range h.Extensions {
		if e.Type == t {
			return e.Data, true
		}
	}
	return nil, false
}

func u16s(b []byte) []uint16 {
	out := make([]uint16, 0, len(b)/2)
	for i := 0; i+1 < len(b); i += 2 {
		out = append(out, binary.BigEndian.Uint16(b[i:]))
	}
	return out
}

func (h *ClientHello) groups() []uint16 {
	d, _ := h.ext(10)
	if len(d) < 2 {
		return nil
	}
	return u16s(d[2:])
}
func (h *ClientHello) sigAlgs() []uint16 {
	d, _ := h.ext(13)
	if len(d) < 2 {
		return nil
	}
	return u16s(d[2:])
}
func (h *ClientHello) versions() []uint16 {
	d, _ := h.ext(43)
	if len(d) < 1 {
		return nil
	}
	return u16s(d[1:])
}
func (h *ClientHello) pointFormats() []byte {
	d, _ := h.ext(11)
	if len(d) < 1 {
		return nil
	}
	return d[1:]
}
func (h *ClientHello) alpn() []string {
	d, ok := h.ext(16)
	if !ok || len(d) < 2 {
		return nil
	}
	return strList(d[2:])
}
func (h *ClientHello) sni() string {
	d, ok := h.ext(0)
	if !ok || len(d) < 5 {
		return ""
	}
	r := &reader{b: d[2:]}
	r.u8()
	name := r.vec16()
	return string(name)
}
func strList(b []byte) []string {
	r := &reader{b: b}
	var out []string
	for len(r.b) > 0 && r.err == nil {
		if v := r.vec8(); r.err == nil {
			out = append(out, string(v))
		}
	}
	return out
}

func md5hex(s string) string { x := md5.Sum([]byte(s)); return hex.EncodeToString(x[:]) }

func joinInts[T ~uint8 | ~uint16](vals []T, skipGrease bool) string {
	var p []string
	for _, v := range vals {
		if skipGrease && isGrease(uint16(v)) {
			continue
		}
		p = append(p, strconv.Itoa(int(v)))
	}
	return strings.Join(p, "-")
}

// JA3 returns the classic JA3 string, with GREASE removed.
func (h *ClientHello) JA3() string {
	types := make([]uint16, len(h.Extensions))
	for i, e := range h.Extensions {
		types[i] = e.Type
	}
	return fmt.Sprintf("%d,%s,%s,%s,%s", h.LegacyVersion, joinInts(h.Ciphers, true), joinInts(types, true),
		joinInts(h.groups(), true), joinInts(h.pointFormats(), false))
}

func hex4(vals []uint16) string {
	p := make([]string, len(vals))
	for i, v := range vals {
		p[i] = fmt.Sprintf("%04x", v)
	}
	return strings.Join(p, ",")
}
func sha12(s string) string {
	if s == "" {
		return "000000000000"
	}
	x := sha256.Sum256([]byte(s))
	return hex.EncodeToString(x[:])[:12]
}

// JA4 returns the JA4 fingerprint and its unhashed (ja4_r) form.
func (h *ClientHello) JA4() (ja4, raw string) {
	ver := "00"
	var best uint16 = h.LegacyVersion
	if vs := h.versions(); len(vs) > 0 {
		best = 0
		for _, v := range vs {
			// Firefox lists TLS 1.2 in its DTLS hello too.
			if h.Datagram && v>>8 != 0xfe {
				continue
			}
			if !isGrease(v) && (best == 0 || v > best != h.Datagram) {
				best = v
			}
		}
	}
	switch best {
	case 0x0304:
		ver = "13"
	case 0x0303:
		ver = "12"
	case 0x0302:
		ver = "11"
	case 0x0301:
		ver = "10"
	case 0x0300:
		ver = "s3"
	case 0xfefc:
		ver = "d3"
	case 0xfefd:
		ver = "d2"
	case 0xfeff:
		ver = "d1"
	}
	proto := "t"
	if h.Datagram {
		proto = "d"
	}
	sni := "i"
	if h.sni() != "" {
		sni = "d"
	}
	var ciphers, exts, extsForHash []uint16
	for _, c := range h.Ciphers {
		if !isGrease(c) {
			ciphers = append(ciphers, c)
		}
	}
	for _, e := range h.Extensions {
		if isGrease(e.Type) {
			continue
		}
		exts = append(exts, e.Type)
		if e.Type != 0 && e.Type != 16 {
			extsForHash = append(extsForHash, e.Type)
		}
	}
	alpn := "00"
	if a := h.alpn(); len(a) > 0 && len(a[0]) > 0 {
		f := a[0]
		alpn = string(f[0]) + string(f[len(f)-1])
	}
	a := fmt.Sprintf("%s%s%s%02d%02d%s", proto, ver, sni, min(len(ciphers), 99), min(len(exts), 99), alpn)
	sort.Slice(ciphers, func(i, j int) bool { return ciphers[i] < ciphers[j] })
	sort.Slice(extsForHash, func(i, j int) bool { return extsForHash[i] < extsForHash[j] })
	var sigs []uint16
	for _, s := range h.sigAlgs() {
		if !isGrease(s) {
			sigs = append(sigs, s)
		}
	}
	b := hex4(ciphers)
	c := hex4(extsForHash)
	if len(sigs) > 0 {
		c += "_" + hex4(sigs)
	}
	return a + "_" + sha12(b) + "_" + sha12(c), a + "_" + b + "_" + c
}

func greaseJoin(vals []uint16) string {
	p := make([]string, len(vals))
	for i, v := range vals {
		if isGrease(v) {
			p[i] = "GREASE"
		} else {
			p[i] = strconv.Itoa(int(v))
		}
	}
	return strings.Join(p, "-")
}

// PeetPrint returns tls.peet.ws's fingerprint: extension order is removed by sorting, which makes it
// stable across Chrome's per-connection shuffling.
func (h *ClientHello) PeetPrint() string {
	var protos []string
	for _, a := range h.alpn() {
		switch a {
		case "h2":
			protos = append(protos, "2")
		case "http/1.1":
			protos = append(protos, "1.1")
		case "http/1.0":
			protos = append(protos, "1.0")
		case "h3":
			protos = append(protos, "3")
		default:
			protos = append(protos, a)
		}
	}
	// tls.peet.ws prints only the first PSK mode. Doing the same keeps hashes comparable, though WebKit
	// offers two.
	var psk []string
	if d, ok := h.ext(45); ok && len(d) > 1 {
		psk = append(psk, strconv.Itoa(int(d[1])))
	}
	var comp []uint16
	if d, ok := h.ext(27); ok && len(d) > 1 {
		comp = u16s(d[1:])
	}
	var exts []string
	for _, e := range h.Extensions {
		if isGrease(e.Type) {
			exts = append(exts, "GREASE")
		} else {
			exts = append(exts, strconv.Itoa(int(e.Type)))
		}
	}
	sort.Strings(exts)
	return strings.Join([]string{
		greaseJoin(h.versions()), strings.Join(protos, "-"), greaseJoin(h.groups()), greaseJoin(h.sigAlgs()),
		strings.Join(psk, "-"), greaseJoin(comp), greaseJoin(h.Ciphers), strings.Join(exts, "-"),
	}, "|")
}

var cipherNames = map[uint16]string{
	0x1301: "TLS_AES_128_GCM_SHA256", 0x1302: "TLS_AES_256_GCM_SHA384", 0x1303: "TLS_CHACHA20_POLY1305_SHA256",
	0x1304: "TLS_AES_128_CCM_SHA256", 0x1305: "TLS_AES_128_CCM_8_SHA256",
	0xc02b: "TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256", 0xc02f: "TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256",
	0xc02c: "TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384", 0xc030: "TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384",
	0xcca9: "TLS_ECDHE_ECDSA_WITH_CHACHA20_POLY1305_SHA256", 0xcca8: "TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305_SHA256",
	0xccaa: "TLS_DHE_RSA_WITH_CHACHA20_POLY1305_SHA256",
	0xc009: "TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA", 0xc00a: "TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA",
	0xc013: "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA", 0xc014: "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA",
	0xc023: "TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA256", 0xc024: "TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA384",
	0xc027: "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256", 0xc028: "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA384",
	0x009c: "TLS_RSA_WITH_AES_128_GCM_SHA256", 0x009d: "TLS_RSA_WITH_AES_256_GCM_SHA384",
	0x009e: "TLS_DHE_RSA_WITH_AES_128_GCM_SHA256", 0x009f: "TLS_DHE_RSA_WITH_AES_256_GCM_SHA384",
	0x002f: "TLS_RSA_WITH_AES_128_CBC_SHA", 0x0035: "TLS_RSA_WITH_AES_256_CBC_SHA",
	0x0033: "TLS_DHE_RSA_WITH_AES_128_CBC_SHA", 0x0039: "TLS_DHE_RSA_WITH_AES_256_CBC_SHA",
	0x003c: "TLS_RSA_WITH_AES_128_CBC_SHA256", 0x003d: "TLS_RSA_WITH_AES_256_CBC_SHA256",
	0x0067: "TLS_DHE_RSA_WITH_AES_128_CBC_SHA256", 0x006b: "TLS_DHE_RSA_WITH_AES_256_CBC_SHA256",
	0x000a: "TLS_RSA_WITH_3DES_EDE_CBC_SHA", 0xc012: "TLS_ECDHE_RSA_WITH_3DES_EDE_CBC_SHA", 0xc008: "TLS_ECDHE_ECDSA_WITH_3DES_EDE_CBC_SHA",
	0x00ff: "TLS_EMPTY_RENEGOTIATION_INFO_SCSV", 0x5600: "TLS_FALLBACK_SCSV",
}

var groupNames = map[uint16]string{
	4588: "X25519MLKEM768", 4587: "SecP256r1MLKEM768", 4589: "SecP384r1MLKEM1024", 25497: "X25519Kyber768Draft00",
	29: "X25519", 30: "X448", 23: "P-256", 24: "P-384", 25: "P-521",
	256: "ffdhe2048", 257: "ffdhe3072", 258: "ffdhe4096", 259: "ffdhe6144", 260: "ffdhe8192",
}

var sigNames = map[uint16]string{
	0x0401: "rsa_pkcs1_sha256", 0x0501: "rsa_pkcs1_sha384", 0x0601: "rsa_pkcs1_sha512", 0x0201: "rsa_pkcs1_sha1",
	0x0403: "ecdsa_secp256r1_sha256", 0x0503: "ecdsa_secp384r1_sha384", 0x0603: "ecdsa_secp521r1_sha512", 0x0203: "ecdsa_sha1",
	0x0804: "rsa_pss_rsae_sha256", 0x0805: "rsa_pss_rsae_sha384", 0x0806: "rsa_pss_rsae_sha512",
	0x0809: "rsa_pss_pss_sha256", 0x080a: "rsa_pss_pss_sha384", 0x080b: "rsa_pss_pss_sha512",
	0x0807: "ed25519", 0x0808: "ed448",
	0x081a: "ecdsa_brainpoolP256r1tls13_sha256", 0x081b: "ecdsa_brainpoolP384r1tls13_sha384", 0x081c: "ecdsa_brainpoolP512r1tls13_sha512",
	0x0904: "mldsa44", 0x0905: "mldsa65", 0x0906: "mldsa87",
}

var extNames = map[uint16]string{
	0: "server_name", 1: "max_fragment_length", 5: "status_request", 10: "supported_groups", 11: "ec_point_formats",
	13: "signature_algorithms", 14: "use_srtp", 16: "application_layer_protocol_negotiation", 17: "status_request_v2",
	18: "signed_certificate_timestamp", 21: "padding", 22: "encrypt_then_mac", 23: "extended_master_secret",
	27: "compress_certificate", 28: "record_size_limit", 34: "delegated_credentials", 35: "session_ticket",
	41: "pre_shared_key", 42: "early_data", 43: "supported_versions", 44: "cookie", 45: "psk_key_exchange_modes",
	49: "post_handshake_auth", 50: "signature_algorithms_cert", 51: "key_share", 57: "quic_transport_parameters",
	17513: "application_settings_old", 17613: "application_settings", 65037: "extensionEncryptedClientHello (boringssl)",
	65281: "extensionRenegotiationInfo (boringssl)",
}

func named(names map[uint16]string, v uint16) string {
	if isGrease(v) {
		return fmt.Sprintf("TLS_GREASE (0x%04x)", v)
	}
	if n, ok := names[v]; ok {
		return fmt.Sprintf("%s (%d)", n, v)
	}
	return fmt.Sprintf("0x%x (%d)", v, v)
}

func sigName(v uint16) string {
	if n, ok := sigNames[v]; ok {
		return n
	}
	return fmt.Sprintf("0x%x", v)
}

func versionName(v uint16) string {
	if isGrease(v) {
		return fmt.Sprintf("TLS_GREASE (0x%04x)", v)
	}
	switch v {
	case 0xfefc:
		return "DTLS 1.3"
	case 0xfefd:
		return "DTLS 1.2"
	case 0xfeff:
		return "DTLS 1.0"
	case 0x0304:
		return "TLS 1.3"
	case 0x0303:
		return "TLS 1.2"
	case 0x0302:
		return "TLS 1.1"
	case 0x0301:
		return "TLS 1.0"
	}
	return fmt.Sprintf("0x%x", v)
}

// describeExtension renders one extension as tls.peet.ws does.
func describeExtension(e Extension) map[string]any {
	name := fmt.Sprintf("%s (%d)", extNames[e.Type], e.Type)
	if isGrease(e.Type) {
		return map[string]any{"name": fmt.Sprintf("TLS_GREASE (0x%04x)", e.Type)}
	}
	if extNames[e.Type] == "" {
		name = fmt.Sprintf("unknown (%d)", e.Type)
	}
	out := map[string]any{"name": name}
	d := e.Data
	switch e.Type {
	case 0:
		h := &ClientHello{Extensions: []Extension{e}}
		out["server_name"] = h.sni()
	case 5:
		if len(d) >= 5 {
			r := &reader{b: d[1:]}
			ids := r.u16()
			r.bytes(ids)
			exts := r.u16()
			t := "unknown"
			if d[0] == 1 {
				t = "OSCP (1)"
			}
			out["status_request"] = map[string]any{"certificate_status_type": t, "responder_id_list_length": ids, "request_extensions_length": exts}
		}
	case 10:
		h := &ClientHello{Extensions: []Extension{e}}
		out["supported_groups"] = mapNames(h.groups(), func(v uint16) string { return named(groupNames, v) })
	case 11:
		h := &ClientHello{Extensions: []Extension{e}}
		var p []string
		for _, f := range h.pointFormats() {
			p = append(p, fmt.Sprintf("0x%02x", f))
		}
		out["elliptic_curves_point_formats"] = p
	case 13:
		h := &ClientHello{Extensions: []Extension{e}}
		out["signature_algorithms"] = mapNames(h.sigAlgs(), sigName)
	case 50, 34:
		if len(d) >= 2 {
			key := "signature_hash_algorithms"
			if e.Type == 50 {
				key = "signature_algorithms"
			}
			out[key] = mapNames(u16s(d[2:]), sigName)
		}
	case 16, 17513, 17613:
		if len(d) >= 2 {
			out["protocols"] = strList(d[2:])
		}
	case 23:
		out["master_secret_data"], out["extended_master_secret_data"] = "", ""
	case 18, 42:
	case 27:
		if len(d) >= 1 {
			out["algorithms"] = mapNames(u16s(d[1:]), func(v uint16) string {
				switch v {
				case 1:
					return "zlib (1)"
				case 2:
					return "brotli (2)"
				case 3:
					return "zstd (3)"
				}
				return fmt.Sprintf("0x%x (%d)", v, v)
			})
		}
	case 43:
		h := &ClientHello{Extensions: []Extension{e}}
		out["versions"] = mapNames(h.versions(), versionName)
	case 45:
		if len(d) >= 2 {
			m := fmt.Sprintf("unknown (%d)", d[1])
			switch d[1] {
			case 1:
				m = "PSK with (EC)DHE key establishment (psk_dhe_ke) (1)"
			case 0:
				m = "PSK-only key establishment (psk_ke) (0)"
			}
			out["PSK_Key_Exchange_Mode"] = m
		}
	case 51:
		var keys []map[string]string
		if len(d) >= 2 {
			r := &reader{b: d[2:]}
			for len(r.b) > 0 && r.err == nil {
				g := uint16(r.u16())
				k := r.vec16()
				keys = append(keys, map[string]string{named(groupNames, g): hex.EncodeToString(k)})
			}
		}
		out["shared_keys"] = keys
	default:
		out["data"] = hex.EncodeToString(d)
	}
	return out
}

func mapNames(vals []uint16, f func(uint16) string) []string {
	out := make([]string, len(vals))
	for i, v := range vals {
		out[i] = f(v)
	}
	return out
}

// TLSReport is the `tls` object of the API, field-compatible with tls.peet.ws.
type TLSReport struct {
	Ciphers       []string         `json:"ciphers"`
	Extensions    []map[string]any `json:"extensions"`
	RecordVersion string           `json:"tls_version_record"`
	NegotiatedVer string           `json:"tls_version_negotiated"`
	JA3           string           `json:"ja3"`
	JA3Hash       string           `json:"ja3_hash"`
	JA4           string           `json:"ja4"`
	JA4R          string           `json:"ja4_r"`
	PeetPrint     string           `json:"peetprint"`
	PeetPrintHash string           `json:"peetprint_hash"`
	ClientRandom  string           `json:"client_random"`
	SessionID     string           `json:"session_id"`
}

// Report builds the API view of the hello.
func (h *ClientHello) Report(negotiated uint16) *TLSReport {
	ja3, pp := h.JA3(), h.PeetPrint()
	ja4, raw := h.JA4()
	r := &TLSReport{
		RecordVersion: strconv.Itoa(int(h.RecordVersion)), NegotiatedVer: strconv.Itoa(int(negotiated)),
		JA3: ja3, JA3Hash: md5hex(ja3), JA4: ja4, JA4R: raw, PeetPrint: pp, PeetPrintHash: md5hex(pp),
		ClientRandom: hex.EncodeToString(h.Random), SessionID: hex.EncodeToString(h.SessionID),
	}
	for _, c := range h.Ciphers {
		switch {
		case isGrease(c):
			r.Ciphers = append(r.Ciphers, fmt.Sprintf("TLS_GREASE (0x%04X)", c))
		case cipherNames[c] != "":
			r.Ciphers = append(r.Ciphers, cipherNames[c])
		default:
			r.Ciphers = append(r.Ciphers, fmt.Sprintf("0x%04X", c))
		}
	}
	for _, e := range h.Extensions {
		r.Extensions = append(r.Extensions, describeExtension(e))
	}
	return r
}
