// Why: there is no server to pass addresses along later, so the description is only shared once the browser has found all of this device's local addresses.
export async function gatherDescription(pc, make) {
  await pc.setLocalDescription(await make());
  if (pc.iceGatheringState !== 'complete') {
    await new Promise(done => {
      const t = setTimeout(done, 4000);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
    });
  }
  return pc.localDescription.sdp;
}
