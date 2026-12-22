// Opens a WebRTC connection to this site's server (webrtc.go), which keeps the browser's STUN checks
// and DTLS ClientHello and goes no further. Resolves to how far the browser saw it go.
(() => {
  const LIMIT = 2000;

  // The server's answer to the browser's offer. "passive" makes the browser the one that opens DTLS.
  // The certificate's fingerprint is never checked: the server doesn't answer the ClientHello.
  function answerTo(offer, sid, password, addresses) {
    const mid = /^a=mid:(.*)$/m.exec(offer)?.[1] ?? '0';
    const candidates = addresses.map((a, i) => {
      const [, v6, v4, port] = /^(?:\[(.+)\]|([\d.]+)):(\d+)$/.exec(a);
      return `a=candidate:${i + 1} 1 udp ${2130706431 - i} ${v6 ?? v4} ${port} typ host`;
    });
    return ['v=0', 'o=- 1 1 IN IP4 0.0.0.0', 's=-', 't=0 0', `a=group:BUNDLE ${mid}`, 'a=ice-lite',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', `a=mid:${mid}`,
      `a=ice-ufrag:${sid}`, `a=ice-pwd:${password}`, `a=fingerprint:sha-256 ${Array(32).fill('00').join(':')}`,
      'a=setup:passive', 'a=sctp-port:5000', ...candidates, 'a=end-of-candidates', ''].join('\r\n');
  }

  self.webrtcHello = async (sid, given) => {
    if (!given) return null;
    if (!self.RTCPeerConnection) return { outcome: 'unavailable' };
    const [password, ...addresses] = given.split(' ');
    const started = performance.now();
    const pc = new RTCPeerConnection();
    const took = () => Math.round(performance.now() - started);
    try {
      pc.createDataChannel('');
      await pc.setLocalDescription(await pc.createOffer());
      const reached = new Promise((resolve) => {
        pc.oniceconnectionstatechange = () => {
          if (['connected', 'completed'].includes(pc.iceConnectionState)) resolve('reached');
          if (pc.iceConnectionState === 'failed') resolve('failed');
        };
      });
      await pc.setRemoteDescription({ type: 'answer', sdp: answerTo(pc.localDescription.sdp, sid, password, addresses) });
      const outcome = await Promise.race([reached, new Promise((r) => { setTimeout(r, LIMIT, 'timed out'); })]);
      const ms = took();
      // The ClientHello leaves right after the check succeeds.
      if (outcome === 'reached') await new Promise((r) => { setTimeout(r, 150); });
      return { outcome, ms };
    } catch (e) {
      return { outcome: `threw ${e.name}`, ms: took() };
    } finally { pc.close(); }
  };
})();
