// Why: rebuilds a full WebRTC description from the short code made by encodeSignal, so the browser accepts it.
export function decodeSignal(code) {
  const [ver, ufrag, pwd, fp64, role, ...cands] = code.trim().split('~');
  if (ver !== '1' || !ufrag || !pwd || !fp64) throw new Error('This is not an OfflinePixels transfer code.');
  const raw = atob(fp64.replace(/-/g, '+').replace(/_/g, '/'));
  const fp = [...raw].map(c => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');
  return [
    'v=0', `o=- ${Date.now()} 2 IN IP4 127.0.0.1`, 's=-', 't=0 0', 'a=group:BUNDLE 0',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    ...cands.map((c, i) => {
      const [addr, port, kind] = c.split(',');
      return kind === 's' ? `a=candidate:${i + 1} 1 udp ${1686052607 - i} ${addr} ${port} typ srflx raddr 0.0.0.0 rport 0` : `a=candidate:${i + 1} 1 udp ${2122260223 - i} ${addr} ${port} typ host`;
    }),
    `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fp}`,
    `a=setup:${{ p: 'actpass', a: 'active', s: 'passive' }[role] || 'actpass'}`,
    'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
  ].join('\r\n');
}
