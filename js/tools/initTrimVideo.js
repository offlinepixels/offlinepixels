// Wires Trim video: pick the part with start and end (or from where the video is playing), see how big the cut will be and where a fast cut really starts, then cut it with progress and Stop; the cut plays beside the original.
import { videoInfo } from '../lib/videoInfo.js';
import { trimVideo } from '../lib/trimVideo.js';
import { keyFrameBefore } from '../lib/keyFrameBefore.js';
import { partPicker } from '../lib/partPicker.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let file = null, info = null, job = null, srcUrl = null, outUrl = null, keyRun = 0;

const time = s => { s = Math.max(0, s); const m = Math.floor(s / 60), x = s - m * 60; return `${m}:${x.toFixed(1).padStart(4, '0')}`; };

function plan() {
  const start = Math.max(0, +$('start').value || 0), end = Math.min(info.duration, +$('end').value || info.duration);
  const exact = $('cut').value === 'exact', sound = $('sound').value === 'keep';
  const videoBitrate = Math.round(Math.min(info.videoBitrate, 0.1 * info.width * info.height * info.fps));
  return { start, end, length: Math.max(0, end - start), exact, sound, videoBitrate };
}

async function estimate() {
  if (!info) return;
  const p = plan(), run = ++keyRun;
  const soundBytes = p.sound && info.hasAudio ? (info.audioBitrate || 128000) * p.length / 8 : 0;
  let bytes, detail, note = '';
  if (p.exact) {
    bytes = p.videoBitrate * p.length / 8 + soundBytes;
    detail = `Re-encoded so it starts on the exact frame at ${time(p.start)}. Takes a little while for long parts.`;
  } else {
    // A fast cut carries the video from the key frame before the start.
    const key = p.start > 0.05 ? await keyFrameBefore(file, p.start).catch(() => p.start) : 0;
    if (run !== keyRun) return;
    // A copied cut is a slice of the file: its share of the length, less the sound if it is left out.
    bytes = file.size * (p.end - key) / info.duration - (p.sound || !info.hasAudio ? 0 : (info.audioBitrate || 128000) * (p.end - key) / 8);
    detail = 'Copied as it is: ready in seconds, nothing lost.';
    if (p.start - key > 0.05) note = `Plays from ${time(p.start)} on phones, browsers, and video players. A few older apps also show the ${(p.start - key).toFixed(1)} s before it (fast cuts can only begin at a key frame); pick Exact for those.`;
  }
  $('estfrom').textContent = formatBytes(file.size);
  $('estto').textContent = `about ${formatBytes(bytes)}`;
  $('estdetail').textContent = `${time(p.length)} long, from ${time(p.start)} to ${time(p.end)}${p.sound || !info.hasAudio ? '' : ', without sound'}. ${detail}`;
  $('estnote').textContent = note; $('estnote').hidden = !note;
}
for (const id of ['cut', 'sound']) $(id).addEventListener('input', estimate);
const part = partPicker($('srcvideo'), { start: 'start', end: 'end', setstart: 'setstart', setend: 'setend', playpart: 'playpart', cliplen: 'cliplen' }, estimate);

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; info = null; $('out').textContent = '';
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  $('info').textContent = 'Reading the video...';
  try { info = await videoInfo(file); } catch (e) { $('info').textContent = /unsupported|format/i.test(e.message) ? 'This file type cannot be read here. MP4, MOV, WebM, and MKV work.' : e.message; return; }
  $('info').textContent = `${info.width} x ${info.height}, ${Math.round(info.fps)} fps, ${time(info.duration)}, ${formatBytes(file.size)}`;
  $('soundrow').hidden = !info.hasAudio;
  srcUrl = URL.createObjectURL(file); $('srcvideo').src = srcUrl;
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  part.reset(info.duration);
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!info) { out.textContent = file ? $('info').textContent : 'Choose a video first.'; return; }
  const p = plan(), go = $('go'), started = performance.now(), label = $('progress').querySelector('span');
  if (p.length < 0.1) { out.textContent = 'The end has to come after the start.'; return; }
  if (p.exact && !info.canDecode) { out.textContent = 'This browser cannot read this video, so it cannot re-encode it. Pick Fast, or try another browser.'; return; }
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0; label.textContent = 'Starting...';
  try {
    job = trimVideo(file, { start: p.start, end: p.end, exact: p.exact, sound: p.sound, videoBitrate: p.videoBitrate }, share => {
      $('bar').value = share;
      const spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
      label.textContent = `${Math.round(share * 100)}%${left > 1 ? `, about ${Math.round(left)} s left` : ''}`;
    });
    const { blob, ext } = await job.done;
    const name = `${file.name.replace(/\.[^.]+$/, '')}-cut.${ext}`;
    resultItem(out.appendChild(el('li')), blob, name, `${time(p.length)} from ${time(p.start)}, ${p.exact ? 're-encoded' : 'copied, nothing lost'}${p.sound || !info.hasAudio ? '' : ', no sound'}, ${formatBytes(blob.size)}`, { from: file.size });
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outvideo').src = outUrl; $('outbox').hidden = false;
    $('outcap').textContent = `The cut, ${formatBytes(blob.size)}`;
  } catch (e) {
    out.textContent = /cancel|stopp?ed/i.test(e.message || e) ? 'Stopped.' : (e.message || String(e));
  }
  job = null; go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => job?.cancel());
