// Wires the video compressor: read the video, show the file size the chosen settings will give before any work starts, then re-encode it with the browser's own encoder, with progress, time left, and Stop; the result plays beside the original.
import { videoInfo } from '../lib/videoInfo.js';
import { compressVideo } from '../lib/compressVideo.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { offerFfmpeg } from '../lib/offerFfmpeg.js';
import { addEngineChoice } from '../lib/addEngineChoice.js';
import { runFfmpeg } from '../lib/runFfmpeg.js';
import { ffVideoArgs } from '../lib/ffVideoArgs.js';

const $ = id => document.getElementById(id);
const engine = addEngineChoice();
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const MB = 1024 * 1024;
// Bits for each pixel of each frame: enough for H.264 to look good, fine, or just acceptable.
const BPP = { high: 0.09, balanced: 0.055, small: 0.03 };
// The same three qualities for the full engine (ffmpeg's x264, lower is sharper).
const CRF = { high: 23, balanced: 27, small: 31 };
let file = null, info = null, job = null, srcUrl = null, outUrl = null;

const time = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const even = n => Math.max(2, Math.round(n / 2) * 2);

// The plan for the chosen settings: picture size, frame rate, bitrates, and the file size they give.
function plan() {
  const short = Math.min(info.width, info.height), cap = +$('res').value || short, k = Math.min(1, cap / short);
  const width = even(info.width * k), height = even(info.height * k);
  const fps = $('fps').value ? Math.min(info.fps, +$('fps').value) : info.fps;
  const audioBitrate = !info.hasAudio ? 0 : { keep: 128000, small: 64000, none: 0 }[$('audio').value];
  let videoBitrate, note = '';
  if ($('aim').value === 'size') {
    const target = Math.max(0.2, +$('target').value || 10) * MB;
    videoBitrate = (target * 8 * 0.93) / info.duration - audioBitrate;
    const bpp = videoBitrate / (width * height * fps);
    if (videoBitrate < 60000 || bpp < 0.012) note = 'That is very small for this video, so it will look blocky. A smaller picture size (like 480p) keeps it sharper.';
    videoBitrate = Math.max(60000, videoBitrate);
  } else videoBitrate = BPP[$('quality').value] * width * height * fps;
  // Never ask for more than the video already uses: that only makes the file bigger.
  videoBitrate = Math.round(Math.min(videoBitrate, info.videoBitrate * 0.92));
  const bytes = (videoBitrate + audioBitrate) * info.duration / 8 * 1.02;
  if (bytes > file.size * 0.95) note = 'This video is already about as small as these settings make it. Pick a lower quality or a smaller picture size.';
  return { width, height, fps: fps < info.fps ? fps : 0, videoBitrate, audioBitrate, bytes, note };
}

function estimate() {
  if (!info) return;
  const p = plan(), share = Math.round((1 - p.bytes / file.size) * 100);
  $('estfrom').textContent = formatBytes(file.size);
  $('estto').textContent = `about ${formatBytes(p.bytes)}`;
  $('estshare').textContent = share > 0 ? `${share}% smaller` : 'not smaller';
  $('estdetail').textContent = `${p.width} x ${p.height}, ${Math.round(p.fps || info.fps)} fps, video ${(p.videoBitrate / 1e6).toFixed(2)} Mbps${p.audioBitrate ? `, sound ${p.audioBitrate / 1000} kbps` : ', no sound'}.`;
  $('estnote').textContent = p.note; $('estnote').hidden = !p.note;
}

function settings() {
  $('qualityrow').hidden = $('aim').value !== 'quality';
  $('targetrow').hidden = $('aim').value !== 'size';
  estimate();
}
for (const id of ['aim', 'quality', 'target', 'res', 'fps', 'audio']) $(id).addEventListener('input', settings);
$('targets').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('target').value = b.dataset.mb; $('aim').value = 'size'; settings(); });

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; info = null; $('out').textContent = '';
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  $('info').textContent = 'Reading the video...';
  srcUrl = URL.createObjectURL(file); $('srcvideo').src = srcUrl;
  const cannot = why => { $('info').textContent = why; useEngine(why); };
  if (!('VideoEncoder' in window)) return cannot('This browser cannot make video files on its own.');
  try { info = await videoInfo(file); } catch (e) { return cannot(/unsupported|format/i.test(e.message) ? `The browser's own video tools cannot read this file type (${formatBytes(file.size)}).` : e.message); }
  if (!info.canDecode) { const codec = { hevc: 'HEVC (H.265)', av1: 'AV1', vp9: 'VP9' }[info.videoCodec] || 'video'; info = null; return cannot(`This browser cannot read the ${codec} inside this file on its own.`); }
  $('info').textContent = `${info.width} x ${info.height}, ${Math.round(info.fps)} fps, ${time(info.duration)}, ${formatBytes(file.size)}`;
  // Sizes bigger than the video are left out of the list.
  const short = Math.min(info.width, info.height);
  for (const o of $('res').options) o.hidden = !!o.value && +o.value >= short;
  if ($('res').selectedOptions[0].hidden) $('res').value = '';
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  settings();
});

// Shows the finished video beside the original, with its download row.
function show(blob, name, detail, started) {
  resultItem($('out').appendChild(el('li')), blob, name, `${detail}, ${formatBytes(blob.size)}, made in ${time((performance.now() - started) / 1000)}`, { from: file.size });
  if (outUrl) URL.revokeObjectURL(outUrl);
  outUrl = URL.createObjectURL(blob); $('outvideo').src = outUrl; $('outbox').hidden = false; $('vview').hidden = false; $('stagehint').hidden = true;
  $('outsize').textContent = formatBytes(blob.size);
}

// The browser's own encoder cannot do this one: offer the full engine with the same settings.
function useEngine(why, auto = false) {
  offerFfmpeg($('out'), why, async opts => {
    const started = performance.now(), dur = info?.duration || $('srcvideo').duration;
    const audioBitrate = { keep: 128000, small: 64000, none: 0 }[$('audio').value];
    const bySize = $('aim').value === 'size' && dur > 0 && isFinite(dur);
    const videoBitrate = bySize ? Math.max(60000, Math.max(0.2, +$('target').value || 10) * MB * 8 * 0.93 / dur - audioBitrate) : 0;
    const blob = await runFfmpeg(file, ffVideoArgs({ short: +$('res').value || 0, fps: +$('fps').value || 0, crf: CRF[$('quality').value], videoBitrate, audioBitrate }), opts);
    const odd = $('aim').value === 'size' && !bySize ? ', at Balanced quality (this browser cannot read the length the size aim needs)' : '';
    show(blob, `${file.name.replace(/\.[^.]+$/, '')}-small.mp4`, `MP4 (H.264), made with the full engine${odd}`, started);
  }, { auto });
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (file && engine() === 'full') return useEngine('Using the full engine, as picked under Engine.', true);
  if (!info) { if (file) useEngine($('info').textContent); else out.textContent = 'Choose a video first.'; return; }
  const p = plan(), go = $('go'), started = performance.now();
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0;
  const label = $('progress').querySelector('span');
  const run = async (size, bitrate) => {
    job = compressVideo(file, { ...p, ...size, videoBitrate: bitrate }, share => {
      $('bar').value = share;
      const spent = (performance.now() - started) / 1000, left = share > 0.03 ? spent / share - spent : 0;
      label.textContent = `${Math.round(share * 100)}%${left ? `, about ${time(left)} left` : ''}`;
    });
    return job.done;
  };
  try {
    label.textContent = 'Starting...';
    let size = { width: p.width, height: p.height }, bitrate = p.videoBitrate, blob = await run(size, bitrate), shrunk = false;
    // Aiming for a file size: the encoder can overshoot, and some will not go below a certain bitrate for a picture size. Go lower, then make the picture smaller, until it fits (the sound's share stays the same).
    const target = +$('target').value * MB, sound = p.audioBitrate * info.duration / 8;
    for (let tries = 0; $('aim').value === 'size' && blob.size > target && tries < 6; tries++) {
      const lower = Math.max(30000, Math.round(bitrate * (target * 0.96 - sound) / Math.max(1, blob.size - sound)));
      if (tries % 2 === 1 && Math.min(size.width, size.height) > 240) { size = { width: even(size.width * 0.75), height: even(size.height * 0.75) }; shrunk = true; }
      else bitrate = lower;
      label.textContent = `${formatBytes(blob.size)} is a little over, making it again${shrunk ? ` at ${size.width} x ${size.height}` : ''}...`;
      blob = await run(size, bitrate);
    }
    if ($('aim').value === 'size' && blob.size > target) throw new Error(`The smallest this video got is ${formatBytes(blob.size)}. Remove the sound or pick a larger size, and try again.`);
    p.width = size.width; p.height = size.height;
    if (shrunk) $('out').dataset.note = `To fit ${formatBytes(target)}, the picture was made smaller: ${size.width} x ${size.height}.`; else delete $('out').dataset.note;
    const ext = blob.type === 'video/webm' ? 'webm' : 'mp4', name = `${file.name.replace(/\.[^.]+$/, '')}-small.${ext}`;
    show(blob, name, `${p.width} x ${p.height}, ${time(info.duration)}${out.dataset.note ? `. ${out.dataset.note}` : ''}`, started);
  } catch (e) {
    if (/cancel|stopp?ed/i.test(e.message || e)) out.textContent = 'Stopped.'; else useEngine(e.message || String(e));
  }
  job = null; go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => job?.cancel());
