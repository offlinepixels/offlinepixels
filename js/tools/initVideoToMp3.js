// Wires MP4 to MP3: read the sound in a video, show the MP3 size for the chosen quality and part, then make the MP3 with song details and an optional cover picture (a frame from the video or a picture of your own).
import { audioInfo } from '../lib/audioInfo.js';
import { extractSound } from '../lib/extractSound.js';
import { videoFrames } from '../lib/videoFrames.js';
import { partPicker } from '../lib/partPicker.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { offerFfmpeg } from '../lib/offerFfmpeg.js';
import { addEngineChoice } from '../lib/addEngineChoice.js';
import { runFfmpeg } from '../lib/runFfmpeg.js';
import { ffAudioArgs } from '../lib/ffAudioArgs.js';

const $ = id => document.getElementById(id);
const engine = addEngineChoice();
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let file = null, info = null, job = null, srcUrl = null, outUrl = null, coverUrl = null;

const time = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const base = () => file.name.replace(/\.[^.]+$/, '');

function plan() {
  const start = +$('start').value || 0, end = Math.min(info.duration, +$('end').value || info.duration);
  const whole = start < 0.05 && end > info.duration - 0.05;
  return { bitrate: +$('bitrate').value, start, end, whole, length: Math.max(0, end - start) };
}

function estimate() {
  if (!info) return;
  const p = plan(), bytes = p.bitrate * p.length / 8 + 2048, share = Math.round((1 - bytes / file.size) * 100);
  $('estfrom').textContent = formatBytes(file.size);
  $('estto').textContent = `about ${formatBytes(bytes)}`;
  $('estshare').textContent = share > 0 ? `${share}% smaller` : '';
  $('estdetail').textContent = `MP3, ${p.bitrate / 1000} kbps, ${time(p.length)}${p.whole ? '' : ' (a part)'}, ${info.channels === 1 ? 'mono' : 'stereo'}${$('cover').value !== 'none' ? ', plus the cover picture' : ''}.`;
  const note = info.bitrate && p.bitrate > 192000 && p.bitrate > info.bitrate * 1.6 ? `The sound in this file is about ${Math.round(info.bitrate / 1000)} kbps, so a higher MP3 quality makes a bigger file but does not sound better.` : '';
  $('estnote').textContent = note; $('estnote').hidden = !note;
}
$('bitrate').addEventListener('input', estimate);
const part = partPicker($('srcmedia'), { start: 'start', end: 'end', setstart: 'setstart', setend: 'setend', playpart: 'playpart', cliplen: 'cliplen' }, estimate);

// The cover: a frame from the video where it is paused, or a picture of your own, as a JPG at most 800 pixels wide.
async function coverPicture() {
  const pick = $('cover').value;
  if (pick === 'none') return null;
  let canvas;
  if (pick === 'frame') {
    if (!info.hasVideo) return null;
    const v = $('srcmedia'), k = Math.min(1, 800 / v.videoWidth), width = Math.round(v.videoWidth * k), height = Math.round(v.videoHeight * k);
    for await (const f of videoFrames(file, { width, height, times: [v.currentTime] })) { canvas = el('canvas', { width, height }); canvas.getContext('2d').drawImage(f.canvas, 0, 0); }
  } else {
    const picked = $('coverfile').files[0];
    if (!picked) return null;
    const bmp = await createImageBitmap(picked), k = Math.min(1, 800 / bmp.width);
    canvas = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  }
  if (!canvas) return null;
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.88));
  return { data: new Uint8Array(await blob.arrayBuffer()), type: 'image/jpeg', blob };
}
function coverRows() {
  $('coverfilerow').hidden = $('cover').value !== 'own';
  $('coverhint').hidden = $('cover').value !== 'frame';
}
$('cover').addEventListener('input', () => { coverRows(); estimate(); });

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; info = null; $('out').textContent = '';
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  $('info').textContent = 'Reading the file...';
  const cannot = why => { $('info').textContent = why; if (!$('title').value) $('title').value = base(); useEngine(why); };
  if (!('AudioDecoder' in window)) return cannot('This browser cannot read sound from videos on its own.');
  try { info = await audioInfo(file); } catch (e) { return cannot(/unsupported|format/i.test(e.message) ? `The browser's own tools cannot read this file type (${formatBytes(file.size)}).` : e.message); }
  if (!info.hasAudio) { $('info').textContent = 'This video has no sound, so there is nothing to make an MP3 from.'; info = null; return; }
  $('info').textContent = `${time(info.duration)}, ${info.codec?.toUpperCase() || 'sound'}${info.bitrate ? ` ${Math.round(info.bitrate / 1000)} kbps` : ''}, ${formatBytes(file.size)}`;
  srcUrl = URL.createObjectURL(file); $('srcmedia').src = srcUrl;
  $('srcmedia').classList.toggle('audioonly', !info.hasVideo);
  $('srccap').textContent = info.hasVideo ? 'Video' : 'Original';
  // Song details start from what the file already says, else from its name.
  $('title').value = info.tags?.title || base(); $('artist').value = info.tags?.artist || ''; $('album').value = info.tags?.album || '';
  for (const o of $('cover').options) if (o.value === 'frame') o.hidden = !info.hasVideo;
  if (!info.hasVideo && $('cover').value === 'frame') $('cover').value = 'none';
  coverRows();
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  part.reset(info.duration);
});

// The browser cannot read this sound on its own: offer the full engine (the whole file, or the part picked, with the song details).
function useEngine(why, auto = false) {
  offerFfmpeg($('out'), why, async opts => {
    const p = info ? plan() : { bitrate: +$('bitrate').value, whole: true };
    const tags = { title: $('title').value.trim(), artist: $('artist').value.trim(), album: $('album').value.trim() };
    const blob = await runFfmpeg(file, ffAudioArgs({ bitrate: p.bitrate, start: p.whole ? 0 : p.start, end: p.whole ? 0 : p.end, tags }), { ...opts, out: 'out.mp3', type: 'audio/mpeg' });
    const name = `${(tags.title || base()).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'sound'}.mp3`;
    resultItem($('out').appendChild(el('li')), blob, name, `MP3, ${p.bitrate / 1000} kbps, ${formatBytes(blob.size)}, made with the full engine (no cover picture)`, { from: file.size });
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outaudio').src = outUrl; $('outbox').hidden = false; $('outcover').hidden = true;
    $('vview').hidden = false; $('stagehint').hidden = true; $('outsize').textContent = formatBytes(blob.size);
  }, { auto });
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (file && engine() === 'full') return useEngine('Using the full engine, as picked under Engine.', true);
  if (!info) { if (file && !/no sound/.test($('info').textContent)) useEngine($('info').textContent); else out.textContent = file ? $('info').textContent : 'Choose a video first.'; return; }
  const p = plan(), go = $('go'), started = performance.now(), label = $('progress').querySelector('span');
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0; label.textContent = 'Starting...';
  try {
    const cover = await coverPicture();
    const tags = { title: $('title').value.trim(), artist: $('artist').value.trim(), album: $('album').value.trim() };
    job = extractSound(file, { bitrate: p.bitrate, start: p.whole ? 0 : p.start, end: p.whole ? undefined : p.end, tags, cover }, share => {
      $('bar').value = share;
      const spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
      label.textContent = `${Math.round(share * 100)}%${left > 1 ? `, about ${time(left)} left` : ''}`;
    });
    const blob = await job.done, name = `${(tags.title || base()).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'sound'}.mp3`;
    resultItem(out.appendChild(el('li')), blob, name, `MP3, ${p.bitrate / 1000} kbps, ${time(p.length)}, ${formatBytes(blob.size)}${cover ? ', with a cover picture' : ''}`, { from: file.size });
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outaudio').src = outUrl; $('outbox').hidden = false;
    $('outsize').textContent = formatBytes(blob.size);
    if (coverUrl) URL.revokeObjectURL(coverUrl);
    $('outcover').hidden = !cover; if (cover) $('outcover').src = coverUrl = URL.createObjectURL(cover.blob);
  } catch (e) {
    if (/cancel|stopp?ed/i.test(e.message || e)) out.textContent = 'Stopped.'; else useEngine(e.message || String(e));
  }
  job = null; go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => job?.cancel());
