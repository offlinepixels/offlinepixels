// Wires the share page: a Send or Receive choice at the top; on Send, picked files gather in a list with thumbnails, sizes, and Remove, plus an optional note; on Receive, files appear as they arrive, with the file name, speed, and time left. Files go straight from one browser to the other.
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
import { keepForTab } from '../lib/keepForTab.js';
import { rateText } from '../lib/rateText.js';
import { addFilePreview, PICTURE, typeFor } from '../lib/addFilePreview.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const status = $('status'), input = $('files');
let picked = [];
const urls = new Map(), urlFor = f => { if (!urls.has(f)) urls.set(f, URL.createObjectURL(f.type ? f : new Blob([f], { type: typeFor(f.name) }))); return urls.get(f); };
const preview = addFilePreview($('picks'));

// Send or Receive: one part shows at a time, so the page stays short.
function mode(m) {
  $('sendpart').hidden = m !== 'send'; $('getpart').hidden = m !== 'get';
  for (const b of document.querySelectorAll('#sharemode button')) b.setAttribute('aria-pressed', String(b.dataset.mode === m));
}
for (const b of document.querySelectorAll('#sharemode button')) b.addEventListener('click', () => mode(b.dataset.mode));

// Sending: picks add up (picking again adds more), each with a thumbnail, its size, and Remove.
function drawPicks() {
  const list = $('picks'); list.textContent = '';
  const now = new Set(picked);
  for (const [f, u] of urls) if (!now.has(f)) { URL.revokeObjectURL(u); urls.delete(f); }
  picked.forEach((f, i) => {
    const thumb = PICTURE.test(f.name) ? el('img', { className: 'mini', alt: '', loading: 'lazy', src: urlFor(f) }) : el('span', { className: 'mini badge', textContent: (f.name.includes('.') ? f.name.split('.').pop() : 'file').slice(0, 4).toUpperCase() });
    const open = el('button', { type: 'button', className: 'zopen', ariaLabel: `Preview ${f.name}` }, thumb, el('span', { className: 'finfo' }, el('b', { textContent: f.name }), el('small', { textContent: formatBytes(f.size) })));
    open.onclick = () => preview.show(f);
    const rm = el('button', { type: 'button', textContent: 'Remove', ariaLabel: `Remove ${f.name}` });
    rm.onclick = () => { picked.splice(i, 1); changed(); };
    list.append(el('li', { className: 'zfile' }, open, rm));
  });
  const total = picked.reduce((s, f) => s + f.size, 0), note = $('note').value.trim();
  $('clearpicks').hidden = picked.length < 2;
  $('picksum').textContent = picked.length || note ? `Ready to send: ${[picked.length && `${plural(picked.length, 'file')}, ${formatBytes(total)}`, note && 'a note'].filter(Boolean).join(' and ')}.` : 'Nothing picked yet.';
}
function changed() { keepForTab('page', picked).catch(() => {}); drawPicks(); }
input.addEventListener('change', () => { picked.push(...input.files); input.value = ''; changed(); });
$('clearpicks').addEventListener('click', () => { picked = []; preview.close(); changed(); });
$('note').addEventListener('input', drawPicks);
$('go').addEventListener('click', () => {
  // The list is read when the other device connects, so files can still be added or removed while the code shows.
  const collect = async () => {
    const files = picked.map(f => ({ name: f.name, blob: f }));
    const text = $('note').value.trim();
    if (text) files.push({ name: 'note.txt', blob: new Blob([text], { type: 'text/plain' }) });
    return files;
  };
  const has = picked.length || $('note').value.trim();
  $('sendstatus').textContent = has ? '' : 'Choose some files or write a note first.';
  if (has) { startSend($('sendbox'), collect); $('sendbox').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
});
drawPicks();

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

mode(window.transferCode ? 'get' : 'send');
if (window.transferCode) { $('sharemode').hidden = true; receive(window.transferCode); }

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
    const out = $('out'), bar = $('bar'), speed = rateText();
    out.textContent = ''; bar.hidden = false;
    let n = 0;
    await receiveFiles(ch, file => { showFile(file); n++; },
      (got, total, name, i, count) => { bar.value = total ? got / total : 1; status.textContent = `Receiving ${count > 1 ? `${name} (${i} of ${count})` : name}: ${formatBytes(got)} of ${formatBytes(total)}. ${speed(got, total)}`; });
    ch.send('got');
    bar.hidden = true;
    addDownloadAll(out, 'shared-files.zip');
    status.textContent = `Received ${plural(n, 'file')}. Download ${n === 1 ? 'it' : 'them'} below.`;
    announceDone(`Received ${plural(n, 'file')}`);
    setTimeout(() => pc.close(), 3000);
  } catch (e) {
    status.textContent = e.message;
    $('start').hidden = false; $('scan').disabled = false;
  }
}
