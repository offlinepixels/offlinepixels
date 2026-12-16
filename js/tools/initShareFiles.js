// Wires the share page: sends picked files and a note to another device, or receives them from one, over a direct browser to browser connection.
import { startSend } from '../lib/startSend.js';
import { drawQr } from '../lib/drawQr.js';
import { scanQr } from '../lib/scanQr.js';
import { encodeSignal } from '../lib/encodeSignal.js';
import { decodeSignal } from '../lib/decodeSignal.js';
import { newPeer } from '../lib/newPeer.js';
import { gatherDescription } from '../lib/gatherDescription.js';
import { waitForOpen } from '../lib/waitForOpen.js';
import { receiveFiles } from '../lib/receiveFiles.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { formatBytes } from '../lib/formatBytes.js';
import { announceDone } from '../lib/announceDone.js';

const $ = id => document.getElementById(id);
const status = $('status'), input = $('files');

// Sending
input.addEventListener('change', () => {
  $('picks').replaceChildren(...[...input.files].map(f => Object.assign(document.createElement('li'), { textContent: `${f.name} (${formatBytes(f.size)})` })));
});
$('go').addEventListener('click', () => {
  const files = [...input.files].map(f => ({ name: f.name, blob: f }));
  const text = $('note').value.trim();
  if (text) files.push({ name: 'note.txt', blob: new Blob([text], { type: 'text/plain' }) });
  $('sendstatus').textContent = files.length ? '' : 'Choose some files or write a note first.';
  if (files.length) startSend($('sendbox'), async () => files);
});

// Receiving
$('scan').addEventListener('click', async () => {
  $('scan').disabled = true; status.textContent = '';
  try {
    const text = await scanQr($('cam'), {});
    receive(text.slice(text.indexOf('#') + 1));
  } catch (e) {
    $('scan').disabled = false;
    status.textContent = `The camera did not start (${e.message}). Open the link from the other device on this one instead.`;
  }
});
$('copy').addEventListener('click', () => navigator.clipboard.writeText($('code').value).then(() => { $('copy').textContent = 'Code copied'; }));

if (window.transferCode) { $('sendpart').hidden = true; receive(window.transferCode); }

function showFile(file) {
  const li = document.createElement('li');
  const { meta } = resultItem(li, file, file.name, formatBytes(file.size));
  $('out').append(li);
  if (file.type.startsWith('text/plain') && file.size < 200000) {
    file.text().then(t => {
      const pre = Object.assign(document.createElement('pre'), { className: 'notetext', textContent: t });
      const copy = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Copy text' });
      copy.onclick = () => navigator.clipboard.writeText(t).then(() => { copy.textContent = 'Copied'; });
      meta.append(pre, copy);
    });
  }
}

async function receive(code) {
  $('start').hidden = true;
  $('getpart').scrollIntoView({ block: 'start' });
  try {
    const pc = newPeer();
    const channel = new Promise(r => pc.addEventListener('datachannel', e => r(e.channel), { once: true }));
    await pc.setRemoteDescription({ type: 'offer', sdp: decodeSignal(code) });
    const reply = encodeSignal(await gatherDescription(pc, () => pc.createAnswer()));
    drawQr($('qr'), reply); $('code').value = reply; $('reply').hidden = false;
    $('reply').scrollIntoView({ block: 'center' });
    status.textContent = 'Waiting for the other device to scan this code...';
    const ch = await channel;
    await waitForOpen(ch);
    $('reply').hidden = true;
    const out = $('out'), bar = $('bar');
    out.textContent = ''; bar.hidden = false;
    let n = 0;
    await receiveFiles(ch, file => { showFile(file); n++; },
      (got, total) => { bar.value = total ? got / total : 1; status.textContent = `Receiving ${formatBytes(got)} of ${formatBytes(total)}...`; });
    ch.send('got');
    bar.hidden = true;
    addDownloadAll(out, 'shared-files.zip');
    status.textContent = `Received ${n} file${n === 1 ? '' : 's'}. Download ${n === 1 ? 'it' : 'them'} below.`;
    announceDone(`Received ${n} file${n === 1 ? '' : 's'}`);
    setTimeout(() => pc.close(), 3000);
  } catch (e) {
    status.textContent = e.message;
    $('start').hidden = false; $('scan').disabled = false;
  }
}
