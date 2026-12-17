// Wires Extract audio: read the sound in a video, offer it as it is (copied, nothing lost), as MP3, or as WAV, whole or a part, with the size first; the sound plays when it is done.
import { audioInfo } from '../lib/audioInfo.js';
import { copyAudio } from '../lib/copyAudio.js';
import { extractSound } from '../lib/extractSound.js';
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
// The sound-only file each codec is copied into, as shown on the page.
const HOMES = { aac: ['M4A', 'AAC'], mp3: ['MP3', 'MP3'], opus: ['OGG', 'Opus'], vorbis: ['OGG', 'Vorbis'], flac: ['FLAC', 'FLAC'], 'pcm-s16': ['WAV', 'PCM'], 'pcm-s24': ['WAV', 'PCM'], 'pcm-f32': ['WAV', 'PCM'], 'pcm-u8': ['WAV', 'PCM'] };
let file = null, info = null, job = null, srcUrl = null, outUrl = null;

const time = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

function plan() {
  const start = +$('start').value || 0, end = Math.min(info.duration, +$('end').value || info.duration);
  const whole = start < 0.05 && end > info.duration - 0.05, length = Math.max(0, end - start), as = $('as').value;
  const rate = as === 'original' ? info.bitrate || 128000 : as === 'mp3' ? +$('bitrate').value : (info.sampleRate || 48000) * Math.min(2, info.channels || 2) * 16;
  return { as, whole, start, end, length, bytes: rate * length / 8 + 1024 };
}

function estimate() {
  if (!info) return;
  const p = plan(), home = HOMES[info.codec];
  $('bitraterow').hidden = p.as !== 'mp3';
  $('estfrom').textContent = formatBytes(file.size);
  $('estto').textContent = `about ${formatBytes(p.bytes)}`;
  $('estdetail').textContent = {
    original: `${home?.[0]} with the ${home?.[1]} sound exactly as it is in the video: nothing lost, ready in a second.`,
    mp3: `MP3 at ${+$('bitrate').value / 1000} kbps, which plays everywhere.`,
    wav: 'WAV, uncompressed: big, but best for editing in audio apps.',
  }[p.as] + ` ${time(p.length)}${p.whole ? '' : ' (a part)'}.`;
}
for (const id of ['as', 'bitrate']) $(id).addEventListener('input', estimate);
const part = partPicker($('srcmedia'), { start: 'start', end: 'end', setstart: 'setstart', setend: 'setend', playpart: 'playpart', cliplen: 'cliplen' }, estimate);

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; info = null; $('out').textContent = '';
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  $('info').textContent = 'Reading the file...';
  try { info = await audioInfo(file); } catch (e) {
    const why = /unsupported|format/i.test(e.message) ? `The browser's own tools cannot read this file type (${formatBytes(file.size)}).` : e.message;
    $('info').textContent = why; return useEngine(why);
  }
  if (!info.hasAudio) { $('info').textContent = 'This video has no sound, so there is nothing to take out.'; info = null; return; }
  const home = HOMES[info.codec];
  $('info').textContent = `${time(info.duration)}, ${home ? home[1] : (info.codec || 'sound').toUpperCase()} sound${info.bitrate ? ` ${Math.round(info.bitrate / 1000)} kbps` : ''}, ${formatBytes(file.size)}`;
  // As it is: offered when the sound has a sound-only file to go in.
  const original = $('as').querySelector('[value="original"]');
  original.hidden = !home; original.textContent = home ? `${home[0]}, as it is (nothing lost)` : 'As it is';
  if (!home && $('as').value === 'original') $('as').value = 'mp3';
  srcUrl = URL.createObjectURL(file); $('srcmedia').src = srcUrl;
  $('srcmedia').classList.toggle('audioonly', !info.hasVideo);
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  part.reset(info.duration);
});

// The browser cannot read this sound on its own: offer the full engine, as MP3 or WAV (As it is becomes MP3).
function useEngine(why, auto = false) {
  offerFfmpeg($('out'), why, async opts => {
    const p = info ? plan() : { as: $('as').value, whole: true };
    const as = p.as === 'wav' ? 'wav' : 'mp3', bitrate = +$('bitrate').value;
    const blob = await runFfmpeg(file, ffAudioArgs({ as, bitrate, start: p.whole ? 0 : p.start, end: p.whole ? 0 : p.end }), { ...opts, out: 'out.' + as, type: as === 'wav' ? 'audio/wav' : 'audio/mpeg' });
    resultItem($('out').appendChild(el('li')), blob, `${file.name.replace(/\.[^.]+$/, '')}.${as}`, `${as === 'mp3' ? `MP3, ${bitrate / 1000} kbps` : 'WAV, uncompressed'}, ${formatBytes(blob.size)}, made with the full engine`, { from: file.size });
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outaudio').src = outUrl; $('outbox').hidden = false; $('vview').hidden = false; $('stagehint').hidden = true;
    $('outcap').textContent = `${as.toUpperCase()}, ${formatBytes(blob.size)}`;
  }, { auto });
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (file && engine() === 'full') return useEngine('Using the full engine, as picked under Engine.', true);
  if (!info) { if (file && !/no sound/.test($('info').textContent)) useEngine($('info').textContent); else out.textContent = file ? $('info').textContent : 'Choose a video first.'; return; }
  const p = plan(), go = $('go'), started = performance.now(), label = $('progress').querySelector('span');
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0; label.textContent = 'Starting...';
  const progress = share => {
    $('bar').value = share;
    const spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
    label.textContent = `${Math.round(share * 100)}%${left > 1 ? `, about ${time(left)} left` : ''}`;
  };
  const span = p.whole ? {} : { start: p.start, end: p.end };
  try {
    let blob, ext, detail;
    if (p.as === 'original') {
      job = copyAudio(file, span, progress);
      const r = await job.done;
      if (r) ({ blob, ext } = r), detail = `${HOMES[info.codec][1]} sound, copied as it is`;
    }
    // Not copied (or cannot be): made into MP3 or WAV.
    if (!blob) {
      const as = p.as === 'original' ? 'wav' : p.as;
      job = extractSound(file, { as, bitrate: +$('bitrate').value, ...span }, progress);
      blob = await job.done; ext = as;
      detail = as === 'mp3' ? `MP3, ${+$('bitrate').value / 1000} kbps` : 'WAV, uncompressed';
    }
    const name = `${file.name.replace(/\.[^.]+$/, '')}.${ext}`;
    resultItem(out.appendChild(el('li')), blob, name, `${detail}, ${time(p.length)}, ${formatBytes(blob.size)}`, { from: file.size });
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outaudio').src = outUrl; $('outbox').hidden = false;
    $('outcap').textContent = `${ext.toUpperCase()}, ${formatBytes(blob.size)}`;
  } catch (e) {
    if (/cancel|stopp?ed/i.test(e.message || e)) out.textContent = 'Stopped.'; else useEngine(e.message || String(e));
  }
  job = null; go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => job?.cancel());
