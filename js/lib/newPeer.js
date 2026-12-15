// Why: one place sets up every direct connection. A Google STUN server tells each browser its public address, so devices on different networks can reach each other. It sees addresses only, never files.
export function newPeer() {
  return new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
}
