// Wires the QR code page: make a code for a link, Wi-Fi, a contact, an email, a call, or a text, styled and checked to scan, saved as PNG or SVG; or read one from a picture, a pasted screenshot, or the camera, shown in plain words before anything opens.
import { qrMatrix } from '../lib/qrMatrix.js';
import { qrPayload } from '../lib/qrPayload.js';
import { drawQrCode } from '../lib/drawQrCode.js';
import { qrSvg } from '../lib/qrSvg.js';
import { readQrImage } from '../lib/readQrImage.js';
import { describeQr } from '../lib/describeQr.js';
import { scanQr } from '../lib/scanQr.js';
import { loadImage } from '../lib/loadImage.js';
import { fileToDataURL } from '../lib/fileToDataURL.js';
import { canvasToBlob } from '../lib/canvasToBlob.js';
import { newCanvas } from '../lib/newCanvas.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const PREVIEW = 720;
let logo = null, logoHref = '', timer = 0, run = 0, cam = null;
const kind = () => $('kind').value;
const mode = () => document.querySelector('input[name=mode]:checked').value;

// What the code will hold, from the fields of the chosen kind.
function payload() {
  const v = id => $(id).value;
  return qrPayload(kind(), {
    text: v('text'), ssid: v('ssid'), password: v('password'), security: v('security'), hidden: $('hidden').checked,
    name: v('name'), phone: v('cphone'), email: v('cemail'), org: v('org'), title: v('jobtitle'), web: v('web'),
    to: v('to'), subject: v('subject'), body: v('body'), number: v('number'), message: v('message'),
  });
}
// A kind is ready when its main field is filled in.
function ready() {
  const need = { link: 'text', wifi: 'ssid', contact: 'name', email: 'to', phone: 'number', sms: 'number' }[kind()];
  return !!$(need).value.trim();
}
const look = () => ({ dark: $('dark').value, background: $('clear').checked ? '' : $('light').value, style: $('style').value, logo });

// Relative brightness, to warn when the code is not darker than its background (most phones need that).
const lum = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

async function render() {
  const me = ++run, canvas = $('qr');
  if (!ready()) {
    canvas.hidden = true; $('check').textContent = ''; $('check').className = 'qrcheck';
    $('holds').textContent = { link: 'Type a link or some text and the code appears here.', wifi: 'Type the network name and password.', contact: 'Type at least a name.', email: 'Type the email address.', phone: 'Type the phone number.', sms: 'Type the phone number.' }[kind()];
    return;
  }
  const text = payload();
  let m;
  try { m = qrMatrix(text, $('level').value); } catch { canvas.hidden = true; $('holds').textContent = 'That is too much for one QR code. Make it shorter.'; return; }
  canvas.hidden = false;
  drawQrCode(canvas, m, { px: PREVIEW, ...look() });
  $('holds').textContent = `${m.size} x ${m.size} squares. It holds: ${text.length > 160 ? text.slice(0, 160) + '...' : text}`;
  // Read it back the way a phone does (on white, as it would be printed) and say whether it scans.
  const check = $('check');
  check.textContent = 'Checking that it scans...'; check.className = 'qrcheck';
  const onWhite = newCanvas(PREVIEW, PREVIEW); const g = onWhite.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PREVIEW, PREVIEW); g.drawImage(canvas, 0, 0);
  const got = await readQrImage(onWhite).catch(() => null);
  if (me !== run) return;
  const bg = $('clear').checked ? '#ffffff' : $('light').value, ratio = (Math.max(lum(bg), lum($('dark').value)) + 0.05) / (Math.min(lum(bg), lum($('dark').value)) + 0.05);
  if (got === text && lum($('dark').value) < lum(bg) && ratio >= 3) { check.textContent = 'Checked: it scans.'; check.className = 'qrcheck ok'; }
  else if (got === text) { check.textContent = lum($('dark').value) >= lum(bg) ? 'It scans here, but some phones cannot read a light code on a dark background. Make the code darker than the background.' : 'It scans here, but the colors are close. More contrast makes it scan faster and from farther away.'; check.className = 'qrcheck warn'; }
  else { check.textContent = logo ? 'Phones may not read this. Make the logo smaller by picking Highest under Damage it can take, or use more contrast.' : 'Phones may not read this. Use a darker code color or a lighter background.'; check.className = 'qrcheck bad'; }
}
function changed() { clearTimeout(timer); timer = setTimeout(render, 150); }

function showKind() {
  for (const box of document.querySelectorAll('[data-kind]')) box.hidden = !box.dataset.kind.split(' ').includes(kind());
  changed();
}
$('kind').addEventListener('input', showKind);
for (const n of document.querySelectorAll('#makepanel input:not([type=file]), #makepanel textarea, #makepanel select')) if (n.id !== 'kind') n.addEventListener('input', changed);
$('logo').addEventListener('change', async () => {
  const f = $('logo').files[0];
  logo = null; logoHref = '';
  if (f) try {
    logo = await loadImage(f); logoHref = await fileToDataURL(f);
    // A logo covers part of the code, so it needs the strongest repair.
    $('level').value = 'H';
  } catch { $('check').textContent = 'That logo cannot be read here. Try a PNG or JPG.'; }
  $('nologo').hidden = !logo;
  changed();
});
$('nologo').addEventListener('click', () => { $('logo').value = ''; $('logo').dispatchEvent(new Event('change')); });

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!ready()) { out.textContent = $('holds').textContent; return; }
  const text = payload(), m = qrMatrix(text, $('level').value), px = +$('size').value, fmt = $('format').value, name = `qr-${kind()}`;
  if (fmt !== 'svg') {
    const png = await canvasToBlob(drawQrCode(newCanvas(px, px), m, { px, ...look() }), 'image/png');
    resultItem(out.appendChild(el('li')), png, `${name}.png`, `PNG, ${px} x ${px}, ${formatBytes(png.size)}`);
  }
  if (fmt !== 'png') {
    const svg = new Blob([qrSvg(m, { ...look(), logo: logo && { href: logoHref, width: logo.naturalWidth, height: logo.naturalHeight }, px })], { type: 'image/svg+xml' });
    resultItem(out.appendChild(el('li')), svg, `${name}.svg`, `SVG, sharp at any size, ${formatBytes(svg.size)}`);
  }
  addDownloadAll(out, 'qr-codes.zip');
  track('qr_made', { kind: kind(), style: $('style').value, logo: !!logo });
});

// Reading: what the code holds is shown in plain words, with a Copy button; web links open only when pressed.
function showFound(text, from) {
  const box = $('found'); $('readhint').hidden = true; box.hidden = false;
  if (!text) { box.replaceChildren(el('p', { className: 'qrcheck bad', textContent: `No QR code found in ${from}. Try a sharper or closer picture, with the whole code in view.` })); return; }
  const d = describeQr(text), table = el('dl', { className: 'qrfound' });
  for (const [k, v] of d.rows) table.append(el('dt', { textContent: k }), el('dd', { textContent: v }));
  const copy = el('button', { type: 'button', textContent: 'Copy the text' });
  copy.onclick = async () => { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; setTimeout(() => copy.textContent = 'Copy the text', 1500); };
  const actions = el('div', { className: 'bulkrow' }, copy);
  const pass = d.kind === 'Wi-Fi network' && d.rows[1][1] !== '(none)' ? d.rows[1][1] : '';
  if (pass) { const b = el('button', { type: 'button', textContent: 'Copy the password' }); b.onclick = async () => { await navigator.clipboard.writeText(pass); b.textContent = 'Copied'; }; actions.append(' ', b); }
  if (d.link) actions.append(' ', el('a', { href: d.link, target: '_blank', rel: 'noopener noreferrer', className: 'btnlink', textContent: `Open ${new URL(d.link).hostname}` }));
  box.replaceChildren(el('h2', { className: 'qrkind', textContent: d.kind }), table, actions,
    d.link ? el('p', { className: 'foldnote', textContent: 'Check the address before you open it: a QR code can point anywhere.' }) : '');
  track('qr_read', { kind: d.kind.split(' ')[0].toLowerCase(), from });
}
async function readPicture(file, from) {
  $('info').textContent = 'Looking for a QR code...';
  try { const img = await loadImage(file); showFound(await readQrImage(img), from); $('info').textContent = ''; }
  catch (e) { $('info').textContent = e.message; }
}
$('files').addEventListener('change', () => {
  const f = $('files').files[0]; if (!f) return;
  setMode('read'); readPicture(f, 'this picture');
});
// A screenshot pasted anywhere on the page is read straight away.
addEventListener('paste', e => {
  const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/'));
  if (!f || e.target.closest?.('input, textarea')) return;
  e.preventDefault(); setMode('read'); readPicture(f, 'the pasted picture');
});
$('camera').addEventListener('click', async () => {
  cam = { stopped: false }; $('camera').hidden = true; $('camstop').hidden = false; $('found').hidden = true; $('readhint').hidden = true;
  try { const text = await scanQr($('cambox'), cam); if (!cam.stopped) showFound(text, 'camera'); }
  catch (e) { $('found').hidden = false; $('found').replaceChildren(el('p', { className: 'qrcheck bad', textContent: e.name === 'NotAllowedError' ? 'The camera was not allowed. Allow it in the browser, or choose a picture instead.' : 'No camera could be opened. Choose a picture instead.' })); }
  $('camera').hidden = false; $('camstop').hidden = true;
});
$('camstop').addEventListener('click', () => { if (cam) cam.stopped = true; });

function setMode(m) {
  document.querySelector(`input[name=mode][value=${m}]`).checked = true;
  $('makepanel').hidden = $('makeview').hidden = m !== 'make';
  $('readpanel').hidden = $('readview').hidden = m !== 'read';
  if (m !== 'read' && cam) cam.stopped = true;
}
for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('change', () => setMode(mode()));
showKind();
