// Why: the send flow (show a QR code, scan the reply, stream the files) is shared by the share tool and the "Send to my phone" button under every tool's results.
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

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let current = null;

export async function startSend(box, files) {
  if (current) { current.stopped = true; current.pc?.close(); }
  const me = current = { stopped: false };
  const status = el('p', { className: 'note', textContent: 'Getting ready...' });
  box.hidden = false; box.replaceChildren(status);
  try {
    const pc = me.pc = newPeer();
    const ch = pc.createDataChannel('files', { ordered: true });
    const url = `${location.origin}/share-files/#${encodeSignal(await gatherDescription(pc, () => pc.createOffer()))}`;
    const qr = el('div', { className: 'qr' }); drawQr(qr, url);
    const copy = el('button', { type: 'button', textContent: 'Copy link instead' });
    copy.onclick = () => navigator.clipboard.writeText(url).then(() => { copy.textContent = 'Link copied'; });
    const scan = el('button', { type: 'button', className: 'scanbtn', textContent: 'Scan the code on the other device' });
    const cam = el('div', { className: 'cam', hidden: true });
    const paste = el('input', { type: 'text', className: 'pastecode', placeholder: 'No camera? Paste its code here' });
    paste.setAttribute('aria-label', 'Code from the other device');
    const total = files.reduce((n, f) => n + f.blob.size, 0);
    status.textContent = '';
    box.replaceChildren(
      el('p', {}, el('strong', { textContent: `Send ${files.length} file${files.length > 1 ? 's' : ''} (${formatBytes(total)})` }), '. The files go straight from this browser to the other one, on any network. To send to someone else, copy the link and send it to them.'),
      el('ol', { className: 'sendsteps' },
        el('li', {}, 'On the other device, point the camera at this code and open the link. Tap the code to make it bigger.', qr, copy),
        el('li', {}, 'That device then shows a code of its own. Scan it here:', el('p', {}, scan), cam, paste)),
      status);
    const answer = await new Promise(done => {
      scan.onclick = () => {
        scan.disabled = true; status.textContent = '';
        scanQr(cam, me).then(t => t && done(t), e => { scan.disabled = false; status.textContent = `The camera did not start (${e.message}). Paste the code instead.`; });
      };
      paste.oninput = () => { const v = paste.value.trim(); if (v.startsWith('1~')) done(v); };
      cameraAllowed().then(ok => { if (ok && !me.stopped) scan.click(); });
    });
    me.stopped = true;
    await pc.setRemoteDescription({ type: 'answer', sdp: decodeSignal(answer) });
    status.textContent = 'Connecting...';
    await waitForOpen(ch);
    const bar = el('progress', { max: 1, value: 0 });
    box.replaceChildren(status, bar);
    const ack = new Promise(r => ch.addEventListener('message', r, { once: true }));
    await sendFiles(ch, files, (s, t) => { bar.value = t ? s / t : 1; status.textContent = `Sending ${formatBytes(s)} of ${formatBytes(t)}...`; });
    await Promise.race([ack, new Promise(r => setTimeout(r, 60000))]);
    bar.remove();
    status.textContent = `Sent ${files.length} file${files.length > 1 ? 's' : ''}. ${files.length > 1 ? 'They are' : 'It is'} on the other device now.`;
    setTimeout(() => pc.close(), 2000);
  } catch (e) {
    if (current === me) status.textContent = e.message;
    me.pc?.close();
  }
}
