// Why: a QR code a phone can read across a room must be small, so only the parts of a WebRTC description that matter are kept: ICE login, certificate fingerprint, role, and addresses (local, and public when known).
export function encodeSignal(sdp) {
  const get = re => (sdp.match(re) || [])[1] || '';
  const fp = get(/a=fingerprint:sha-256 ([0-9A-F:]+)/i).split(':').map(h => String.fromCharCode(parseInt(h, 16))).join('');
  const role = { actpass: 'p', active: 'a', passive: 's' }[get(/a=setup:(\w+)/)] || 'p';
  const cands = [...sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gi)].map(m => `${m[1]},${m[2]}${m[3] === 'srflx' ? ',s' : ''}`);
  const fp64 = btoa(fp).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return ['1', get(/a=ice-ufrag:(\S+)/), get(/a=ice-pwd:(\S+)/), fp64, role, ...new Set(cands)].join('~');
}
