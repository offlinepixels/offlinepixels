// Wires the screen recorder: pick the sound and quality, share a screen, window, or tab in the browser's own dialog, watch it record with the time and file size growing, pause or stop, then play it back and save it, or hand it to Trim or Compress.
import { recordScreen } from '../lib/recordScreen.js';
import { stashFiles } from '../lib/stashFiles.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { offerFfmpeg } from '../lib/offerFfmpeg.js';
import { runFfmpeg } from '../lib/runFfmpeg.js';
import { ffVideoArgs } from '../lib/ffVideoArgs.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const time = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
let rec = null, tick = 0, outUrl = null, lastFile = null;

// Phones and some browsers cannot share the screen with a web page.
// Apps with a built-in browser (VS Code, Instagram, Facebook...) have the call but always refuse it.
if (!navigator.mediaDevices?.getDisplayMedia || /Electron|\bCode\/|Instagram|FBAN|FBAV|TikTok|Snapchat|Line\//.test(navigator.userAgent)) {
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
    // This browser could only make WebM: offer an MP4, which phones and editors take more readily.
    if (ext === 'webm') offerFfmpeg(out, 'This browser recorded a WebM. Most browsers and VLC play it; for iPhones, Windows apps, and editors, make it an MP4.', async opts => {
      const mp4 = await runFfmpeg(lastFile, ffVideoArgs({ crf: 23, audioBitrate: hasSound ? 128000 : 0 }), opts);
      lastFile = new File([mp4], `${name}.mp4`, { type: 'video/mp4' });
      resultItem(out.appendChild(el('li')), mp4, `${name}.mp4`, `MP4 (H.264), ${formatBytes(mp4.size)}, made with the full engine`);
      URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(mp4); $('outvideo').src = outUrl;
    }, { label: 'Make it an MP4', add: true });
    if (error) out.prepend(el('p', { className: 'estnote', textContent: `The recording stopped early (${error.message || error}); what was recorded is saved.` }));
  } catch (e) { out.textContent = `The recording could not be saved: ${e.message || e}`; }
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  try {
    rec = await recordScreen({ fps: +$('fps').value, tabSound: $('tabsound').checked, mic: $('mic').checked, quality: $('quality').value }, e => finish(e));
  } catch (e) {
    rec = null;
    out.textContent = e.name === 'NotAllowedError' ? 'Nothing is recorded until you pick a screen, window, or tab and press Share. On a Mac, if no picker showed, allow your browser in System Settings, Privacy and Security, Screen and System Audio Recording, then restart the browser.'
      : e.name === 'NotSupportedError' ? `This browser does not let pages record the screen. Built-in browsers inside apps (like VS Code, Instagram, or Facebook) cannot; open offlinepixels.com/screen-recorder/ in Chrome, Edge, Firefox, or Safari on a computer.`
      : (e.message || String(e));
    return;
  }
  $('livevideo').srcObject = rec.stream; $('outbox').hidden = true;
  $('soundstate').textContent = rec.hasSound ? '' : ' (no sound: the shared screen gave none, and no microphone)';
  showLive(true); $('pause').textContent = 'Pause';
  tick = setInterval(() => {
    if (!rec) return;
    const s = rec.seconds(), size = rec.size();
    $('rectime').textContent = time(s);
    // The built-in recorder some browsers fall back to may hand over nothing until the end.
    $('recsize').textContent = size ? `${formatBytes(size)}${s > 10 ? `, about ${formatBytes(size / s * 60)} a minute` : ''}` : '';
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
