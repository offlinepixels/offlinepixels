// Wires the screen recorder: pick the sound and quality, share a screen, window, or tab in the browser's own dialog, watch it record with the time and file size growing, pause or stop, then play it back and save it, or hand it to Trim or Compress.
import { recordScreen } from '../lib/recordScreen.js';
import { stashFiles } from '../lib/stashFiles.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const time = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
let rec = null, tick = 0, outUrl = null, lastFile = null;

// Phones and some browsers cannot share the screen with a web page.
if (!navigator.mediaDevices?.getDisplayMedia) {
  $('cannot').hidden = false; $('go').disabled = true;
}

function showLive(on) {
  $('stagehint').hidden = on || !!lastFile; $('live').hidden = !on;
  $('go').hidden = on; $('recbar').hidden = !on;
  for (const id of ['tabsound', 'mic', 'fps', 'quality']) $(id).disabled = on;
}

async function finish(error) {
  if (!rec) return;
  const r = rec; rec = null; clearInterval(tick);
  $('livevideo').srcObject = null; showLive(false);
  const out = $('out');
  try {
    const { blob, ext, hasSound } = await r.stop();
    const stamp = new Date(), pad = n => String(n).padStart(2, '0');
    const name = `Screen recording ${stamp.getFullYear()}-${pad(stamp.getMonth() + 1)}-${pad(stamp.getDate())} at ${pad(stamp.getHours())}.${pad(stamp.getMinutes())}`;
    lastFile = new File([blob], `${name}.${ext}`, { type: blob.type });
    out.textContent = '';
    resultItem(out.appendChild(el('li')), blob, name + '.' + ext, `${r.width} x ${r.height}, ${time(r.seconds())}, ${hasSound ? 'with sound' : 'no sound'}, ${formatBytes(blob.size)}`);
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outvideo').src = outUrl; $('outbox').hidden = false; $('stagehint').hidden = true;
    $('outcap').textContent = `Your recording, ${formatBytes(blob.size)}`;
    if (error) out.prepend(el('p', { className: 'estnote', textContent: `The recording stopped early (${error.message || error}); what was recorded is saved.` }));
  } catch (e) { out.textContent = `The recording could not be saved: ${e.message || e}`; }
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  try {
    rec = await recordScreen({ fps: +$('fps').value, tabSound: $('tabsound').checked, mic: $('mic').checked, quality: $('quality').value }, e => finish(e));
  } catch (e) {
    rec = null;
    out.textContent = e.name === 'NotAllowedError' ? 'Nothing is recorded until you pick a screen, window, or tab and press Share.' : (e.message || String(e));
    return;
  }
  $('livevideo').srcObject = rec.stream; $('outbox').hidden = true;
  $('soundstate').textContent = rec.hasSound ? '' : ' (no sound: the shared screen gave none, and no microphone)';
  showLive(true); $('pause').textContent = 'Pause';
  tick = setInterval(() => {
    if (!rec) return;
    const s = rec.seconds(), size = rec.size();
    $('rectime').textContent = time(s);
    $('recsize').textContent = `${formatBytes(size)}${s > 10 ? `, about ${formatBytes(size / s * 60)} a minute` : ''}`;
    $('recdot').classList.toggle('off', rec.paused);
  }, 500);
});
$('pause').addEventListener('click', () => {
  if (!rec) return;
  rec.paused ? rec.resume() : rec.pause();
  $('pause').textContent = rec.paused ? 'Resume' : 'Pause';
});
$('stoprec').addEventListener('click', () => finish());
// Leaving the page loses a recording in progress, so ask first.
addEventListener('beforeunload', e => { if (rec) e.preventDefault(); });

// Hand the recording straight to another video tool on this device.
for (const [id, path] of [['totrim', '/trim-video/'], ['tocompress', '/compress-video/']]) $(id).addEventListener('click', async () => {
  if (!lastFile) return;
  await stashFiles([lastFile]).catch(() => {});
  location.href = path;
});
