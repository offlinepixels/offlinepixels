// Why: the send flow (show a QR code, scan the reply, stream the files) is shared by the share tool, the quick convert sheet, and the "Send to my phone" panel under every tool's results. The files are collected only once the other device connects, so the code stays valid while results change.
import { drawQr } from './drawQr.js';
import { scanQr } from './scanQr.js';
import { encodeSignal } from './encodeSignal.js';
import { decodeSignal } from './decodeSignal.js';
import { newPeer } from './newPeer.js';
import { gatherDescription } from './gatherDescription.js';
import { waitForOpen } from './waitForOpen.js';
import { sendFiles } from './sendFiles.js';
import { formatBytes } from './formatBytes.js';
import { cameraAllowed } from './cameraAllowed.js';
import { rateText } from './rateText.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let current = null;

export function startSend(box, getFiles, { onClose } = {}) {
  current?.close(true);
  const me = current = { stopped: false }, cam = { stopped: false }; // cam stops the camera loop on its own
  const status = el('p', { className: 'note', textContent: 'Getting the code ready...' });
  const x = el('button', { type: 'button', className: 'sendx', textContent: '×', title: 'Close' });
  x.setAttribute('aria-label', 'Close');
  const top = el('div', { className: 'sendtop' }, el('strong', { textContent: 'Send to another device' }), x);
  const body = el('div', { className: 'sendbody' });
  me.close = quiet => {
    me.stopped = true; cam.stopped = true; me.pc?.close();
    if (current === me) current = null;
    if (!quiet) { box.hidden = true; box.replaceChildren(); onClose?.(); }
  };
  x.onclick = () => me.close();
  box.hidden = false; box.replaceChildren(top, body, status);
  run().catch(e => { if (!me.stopped) status.textContent = e.message; me.pc?.close(); });
  return me;

  async function run() {
    const pc = me.pc = newPeer();
    const ch = pc.createDataChannel('files', { ordered: true });
    const url = `${location.origin}/share-files/#${encodeSignal(await gatherDescription(pc, () => pc.createOffer()))}`;
    if (me.stopped) return;
    const qr = el('div', { className: 'qr' }); drawQr(qr, url);
    const copy = el('button', { type: 'button', textContent: 'Copy link' });
    copy.onclick = () => navigator.clipboard.writeText(url).then(() => { copy.textContent = 'Link copied'; });
    const scan = el('button', { type: 'button', className: 'scanbtn', textContent: 'Scan its code' });
    const camBox = el('div', { className: 'cam', hidden: true });
    const paste = el('input', { type: 'text', className: 'pastecode', placeholder: 'No camera? Paste its code here' });
    paste.setAttribute('aria-label', 'Code from the other device');
    body.replaceChildren(qr, el('ol', { className: 'sendsteps' },
      el('li', {}, 'Point the other device\'s camera at this code and open the link. Tap the code to make it bigger, or ', copy, ' to send it to someone.'),
      el('li', {}, 'It shows a code back. ', scan, camBox, paste)));
    status.textContent = '';
    const answer = await new Promise(done => {
      scan.onclick = () => {
        scan.disabled = true; status.textContent = '';
        scanQr(camBox, cam).then(t => t && done(t), e => { scan.disabled = false; status.textContent = `The camera did not start (${e.message}). Paste the code instead.`; });
      };
      paste.oninput = () => { const v = paste.value.trim(); if (v.startsWith('1~')) done(v); };
      cameraAllowed().then(ok => { if (ok && !me.stopped) scan.click(); });
    });
    cam.stopped = true;
    await pc.setRemoteDescription({ type: 'answer', sdp: decodeSignal(answer) });
    status.textContent = 'Connecting...';
    await waitForOpen(ch);
    const files = await getFiles();
    if (!files.length) throw new Error('There is nothing to send yet.');
    const bar = el('progress', { max: 1, value: 0 });
    body.replaceChildren(bar);
    const ack = new Promise(r => ch.addEventListener('message', r, { once: true }));
    const speed = rateText();
    await sendFiles(ch, files, (s, t, name, i, n) => { bar.value = t ? s / t : 1; status.textContent = `Sending ${n > 1 ? `${name} (${i} of ${n})` : name}: ${formatBytes(s)} of ${formatBytes(t)}. ${speed(s, t)}`; });
    await Promise.race([ack, new Promise(r => setTimeout(r, 60000))]);
    const again = el('button', { type: 'button', textContent: 'Send to another device' });
    again.onclick = () => startSend(box, getFiles, { onClose });
    body.replaceChildren(again);
    status.textContent = `Sent ${files.length} file${files.length > 1 ? 's' : ''}. ${files.length > 1 ? 'They are' : 'It is'} on the other device now.`;
    setTimeout(() => pc.close(), 2000);
  }
}
