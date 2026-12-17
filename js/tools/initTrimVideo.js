// Wires Trim video: pick the part with start and end (or from where the video is playing), see how big the cut will be and where a fast cut really starts, then cut it with progress and Stop; the cut plays beside the original.
import { videoInfo } from '../lib/videoInfo.js';
import { trimVideo } from '../lib/trimVideo.js';
import { keyFrameBefore } from '../lib/keyFrameBefore.js';
import { partPicker } from '../lib/partPicker.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { offerFfmpeg } from '../lib/offerFfmpeg.js';
import { addEngineChoice } from '../lib/addEngineChoice.js';
import { runFfmpeg } from '../lib/runFfmpeg.js';
import { ffVideoArgs } from '../lib/ffVideoArgs.js';

const $ = id => document.getElementById(id);
const engine = addEngineChoice();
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
  try { info = await videoInfo(file); } catch (e) {
    const why = /unsupported|format/i.test(e.message) ? `The browser's own video tools cannot read this file type. Type the start and end in seconds, then use the full engine.` : e.message;
    $('info').textContent = why; $('soundrow').hidden = false; return useEngine(why);
  }
  $('info').textContent = `${info.width} x ${info.height}, ${Math.round(info.fps)} fps, ${time(info.duration)}, ${formatBytes(file.size)}`;
  $('soundrow').hidden = !info.hasAudio;
  srcUrl = URL.createObjectURL(file); $('srcvideo').src = srcUrl;
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  part.reset(info.duration);
});

// Shows the cut beside the original, with its download row.
function show(blob, name, detail) {
  resultItem($('out').appendChild(el('li')), blob, name, `${detail}, ${formatBytes(blob.size)}`, { from: file.size });
  if (outUrl) URL.revokeObjectURL(outUrl);
  outUrl = URL.createObjectURL(blob); $('outvideo').src = outUrl; $('outbox').hidden = false; $('vview').hidden = false; $('stagehint').hidden = true;
  $('outcap').textContent = `The cut, ${formatBytes(blob.size)}`;
}

// The browser's own tools cannot cut this one: offer the full engine with the same start, end, and settings.
function useEngine(why, auto = false) {
  offerFfmpeg($('out'), why, async opts => {
    const start = Math.max(0, +$('start').value || 0), end = +$('end').value > start ? +$('end').value : 0;
    const exact = $('cut').value === 'exact', sound = $('sound').value === 'keep' || $('soundrow').hidden;
    const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
    // Fast keeps the file kind and copies; Exact makes an MP4 that plays everywhere.
    const args = exact ? ffVideoArgs({ start, end, crf: 20, audioBitrate: sound ? 160000 : 0 })
      : [...(start ? ['-ss', String(start)] : []), ...(end ? ['-to', String(end)] : []), '-i', 'IN', '-map', '0', ...(sound ? [] : ['-an']), '-c', 'copy', 'OUT'];
    const outExt = exact ? 'mp4' : ext;
    const blob = await runFfmpeg(file, args, { ...opts, out: 'out.' + outExt, type: exact ? 'video/mp4' : file.type || 'video/' + outExt });
    show(blob, `${file.name.replace(/\.[^.]+$/, '')}-cut.${outExt}`, `From ${time(start)}${end ? ` to ${time(end)}` : ' to the end'}, ${exact ? 're-encoded' : 'copied, nothing lost'}${sound ? '' : ', no sound'}, made with the full engine`);
  }, { auto });
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (file && engine() === 'full') return useEngine('Using the full engine, as picked under Engine.', true);
  if (!info) { if (file) useEngine($('info').textContent); else out.textContent = 'Choose a video first.'; return; }
  const p = plan(), go = $('go'), started = performance.now(), label = $('progress').querySelector('span');
  if (p.length < 0.1) { out.textContent = 'The end has to come after the start.'; return; }
  if (p.exact && !info.canDecode) return useEngine('This browser cannot read this video on its own, so it cannot re-encode it. Pick Fast, or use the full engine.');
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0; label.textContent = 'Starting...';
  try {
    job = trimVideo(file, { start: p.start, end: p.end, exact: p.exact, sound: p.sound, videoBitrate: p.videoBitrate }, share => {
      $('bar').value = share;
      const spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
      label.textContent = `${Math.round(share * 100)}%${left > 1 ? `, about ${Math.round(left)} s left` : ''}`;
    });
    const { blob, ext } = await job.done;
    const name = `${file.name.replace(/\.[^.]+$/, '')}-cut.${ext}`;
    show(blob, name, `${time(p.length)} from ${time(p.start)}, ${p.exact ? 're-encoded' : 'copied, nothing lost'}${p.sound || !info.hasAudio ? '' : ', no sound'}`);
  } catch (e) {
    if (/cancel|stopp?ed/i.test(e.message || e)) out.textContent = 'Stopped.'; else useEngine(e.message || String(e));
  }
  job = null; go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => job?.cancel());
