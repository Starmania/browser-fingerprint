package main

import (
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"net"
	"strings"
)

// TCPSyn is the parsed SYN that opened a connection.
type TCPSyn struct {
	IPVersion   int      `json:"ip_version"`
	SrcIP       string   `json:"src_ip"`
	DstIP       string   `json:"dst_ip"`
	SrcPort     int      `json:"src_port"`
	DstPort     int      `json:"dst_port"`
	TTL         int      `json:"ttl"`
	IPID        int      `json:"ip_id"`
	DF          bool     `json:"df"`
	ECN         bool     `json:"ecn"`
	Window      int      `json:"window"`
	MSS         int      `json:"mss"`
	WindowScale int      `json:"window_scale"`
	SackOK      bool     `json:"sack_permitted"`
	Timestamps  bool     `json:"timestamps"`
	Options     []string `json:"options"`
	OptionsRaw  string   `json:"options_raw"`
	OptionOrder string   `json:"option_order"`
	PacketLen   int      `json:"packet_len"`
}

// ParseSYN parses IP and TCP headers as returned by getsockopt(TCP_SAVED_SYN).
func ParseSYN(b []byte) (*TCPSyn, error) {
	if len(b) < 20 {
		return nil, fmt.Errorf("short SYN: %d bytes", len(b))
	}
	s := &TCPSyn{IPVersion: int(b[0] >> 4), WindowScale: -1, PacketLen: len(b)}
	var tcp []byte
	switch s.IPVersion {
	case 4:
		ihl := int(b[0]&0xf) * 4
		if ihl < 20 || len(b) < ihl+20 {
			return nil, fmt.Errorf("bad IPv4 header")
		}
		s.ECN = b[1]&3 != 0
		s.IPID = int(binary.BigEndian.Uint16(b[4:]))
		s.DF = b[6]&0x40 != 0
		s.TTL = int(b[8])
		s.SrcIP, s.DstIP = net.IP(b[12:16]).String(), net.IP(b[16:20]).String()
		tcp = b[ihl:]
	case 6:
		if len(b) < 60 {
			return nil, fmt.Errorf("bad IPv6 header")
		}
		s.ECN = (b[1]>>4)&3 != 0
		s.TTL = int(b[7])
		s.SrcIP, s.DstIP = net.IP(b[8:24]).String(), net.IP(b[24:40]).String()
		tcp = b[40:]
	default:
		return nil, fmt.Errorf("unknown IP version %d", s.IPVersion)
	}
	s.SrcPort = int(binary.BigEndian.Uint16(tcp))
	s.DstPort = int(binary.BigEndian.Uint16(tcp[2:]))
	s.Window = int(binary.BigEndian.Uint16(tcp[14:]))
	off := int(tcp[12]>>4) * 4
	if off < 20 || len(tcp) < off {
		return nil, fmt.Errorf("bad TCP header")
	}
	opts := tcp[20:off]
	s.OptionsRaw = hex.EncodeToString(opts)
	s.Options = []string{}
	for i := 0; i < len(opts); {
		kind := opts[i]
		if kind == 0 {
			s.Options = append(s.Options, "eol")
			break
		}
		if kind == 1 {
			s.Options = append(s.Options, "nop")
			i++
			continue
		}
		if i+1 >= len(opts) || int(opts[i+1]) < 2 || i+int(opts[i+1]) > len(opts) {
			break
		}
		l := int(opts[i+1])
		d := opts[i+2 : i+l]
		switch {
		case kind == 2 && l == 4:
			s.MSS = int(binary.BigEndian.Uint16(d))
			s.Options = append(s.Options, "mss")
		case kind == 3 && l == 3:
			s.WindowScale = int(d[0])
			s.Options = append(s.Options, "wscale")
		case kind == 4:
			s.SackOK = true
			s.Options = append(s.Options, "sackOK")
		case kind == 8:
			s.Timestamps = true
			s.Options = append(s.Options, "timestamp")
		default:
			s.Options = append(s.Options, fmt.Sprintf("opt%d", kind))
		}
		i += l
	}
	var order []string
	for _, o := range s.Options {
		order = append(order, o)
	}
	s.OptionOrder = strings.Join(order, ",")
	return s, nil
}

// P0f renders the SYN as a p0f v3 signature: ver:ttl:olen:mss:wsize,scale:olayout:quirks:pclass.
func (s *TCPSyn) P0f() string {
	var layout []string
	for _, o := range s.Options {
		switch o {
		case "sackOK":
			layout = append(layout, "sok")
		case "timestamp":
			layout = append(layout, "ts")
		case "wscale":
			layout = append(layout, "ws")
		default:
			layout = append(layout, o)
		}
	}
	var quirks []string
	if s.IPVersion == 4 {
		if s.DF {
			quirks = append(quirks, "df")
			if s.IPID != 0 {
				quirks = append(quirks, "id+")
			}
		} else if s.IPID == 0 {
			quirks = append(quirks, "id-")
		}
	}
	if s.ECN {
		quirks = append(quirks, "ecn")
	}
	scale := max(s.WindowScale, 0)
	return fmt.Sprintf("%d:%d+?:0:%d:%d,%d:%s:%s:0", s.IPVersion, s.TTL, s.MSS, s.Window, scale,
		strings.Join(layout, ","), strings.Join(quirks, ","))
}
