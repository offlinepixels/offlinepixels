// Wires video to GIF: pick a part of the video with start and end (or from where the video is playing), see about how big the GIF will be, then make it frame by frame with Stop; the GIF plays beside the video.
import { videoInfo } from '../lib/videoInfo.js';
import { videoFrames } from '../lib/videoFrames.js';
import { gifWriter } from '../lib/gifWriter.js';
import { quantize } from '../vendor/gifenc.esm.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { partPicker } from '../lib/partPicker.js';
import { offerFfmpeg } from '../lib/offerFfmpeg.js';
import { addEngineChoice } from '../lib/addEngineChoice.js';
import { runFfmpeg } from '../lib/runFfmpeg.js';

const $ = id => document.getElementById(id);
const engine = addEngineChoice();
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// How far a pixel may drift before it is drawn again (higher is smaller and a little blotchier), and how many colors.
const QUALITY = { high: { keep: 6, colors: 255 }, balanced: { keep: 18, colors: 255 }, small: { keep: 26, colors: 127 } };
const MAX_FRAMES = 1500;
let file = null, info = null, srcUrl = null, outUrl = null, stopped = false, busy = false, estimateRun = 0, estimateTimer = 0;

const secs = s => `${(Math.round(s * 10) / 10).toFixed(1)} s`;

// What the settings ask for: picture size, which moments of the video become frames, and when each shows.
function plan() {
  const want = +$('width').value || info.width, width = Math.min(info.width, want);
  const height = Math.max(2, Math.round(info.height * width / info.width));
  const start = Math.max(0, Math.min(+$('start').value || 0, info.duration)), end = Math.max(start, Math.min(+$('end').value || info.duration, info.duration));
  const fps = +$('fps').value, speed = +$('speed').value, count = Math.max(1, Math.floor((end - start) / speed * fps));
  const times = Array.from({ length: Math.min(count, MAX_FRAMES) }, (_, i) => start + i * speed / fps);
  return { width, height, start, end, fps, speed, times, count, playMs: count * 1000 / fps, ...QUALITY[$('quality').value], loop: $('loop').value === 'forever' };
}

const pixels = canvas => canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;

// One palette for the whole GIF, taken from frames spread across the chosen part.
async function makePalette(p, picks = 8) {
  const step = Math.max(1, p.times.length / picks), times = [];
  for (let i = 0; i < p.times.length && times.length < picks; i += step) times.push(p.times[Math.floor(i)]);
  const parts = [];
  for await (const { canvas } of videoFrames(file, { width: p.width, height: p.height, times })) parts.push(pixels(canvas).slice());
  const all = new Uint8Array(parts.reduce((n, a) => n + a.length, 0));
  parts.reduce((at, a) => (all.set(a, at), at + a.length), 0);
  return quantize(all, p.colors);
}

// About how big the GIF will be: make a few frames from the middle of the part and scale up.
async function estimate() {
  if (!info || busy) return;
  const run = ++estimateRun, p = plan();
  $('estfrom').textContent = `${secs(p.end - p.start)} of video`;
  $('estdetail').textContent = `${p.width} x ${p.height}, ${p.fps} frames a second, ${p.count} frames${p.speed !== 1 ? `, plays in ${secs(p.playMs / 1000)}` : ''}.`;
  $('estto').textContent = 'working out the size...'; $('estshare').textContent = '';
  let note = p.count > MAX_FRAMES ? `GIFs stop at ${MAX_FRAMES} frames, so only the first ${secs(MAX_FRAMES / p.fps * p.speed)} will be used. Pick a shorter part or fewer frames a second.` : '';
  try {
    const k = Math.min(10, p.times.length), mid = Math.max(0, Math.floor(p.times.length / 2 - k / 2));
    const sample = { ...p, times: p.times.slice(mid, mid + k) };
    const palette = await makePalette(sample, 3);
    if (run !== estimateRun) return;
    const gif = gifWriter({ palette, width: p.width, height: p.height, keep: p.keep });
    let first = 0, i = 0;
    for await (const { canvas } of videoFrames(file, sample)) { gif.add(pixels(canvas), i * 1000 / p.fps); if (++i === 2) first = gif.size; }
    if (run !== estimateRun) return;
    const total = gif.finish(i * 1000 / p.fps).size, frames = Math.min(p.count, MAX_FRAMES);
    const each = i > 1 ? Math.max(0, total - first) / (i - 1) : 0;
    const bytes = i > 1 ? first + each * (frames - 1) : total * frames;
    $('estto').textContent = `about ${formatBytes(bytes)}`;
    if (!note && bytes > 15 * 1024 * 1024) note = 'That is a big GIF. A shorter part, a smaller width, or fewer frames a second makes it much smaller; many chat apps stop at 8 to 25 MB.';
  } catch (e) { if (run === estimateRun) $('estto').textContent = ''; }
  if (run !== estimateRun) return;
  $('estnote').textContent = note; $('estnote').hidden = !note;
}
function settings() { clearTimeout(estimateTimer); estimateTimer = setTimeout(estimate, 300); }
for (const id of ['width', 'fps', 'speed', 'quality', 'loop']) $(id).addEventListener('input', settings);

const part = partPicker($('srcvideo'), { start: 'start', end: 'end', setstart: 'setstart', setend: 'setend', playpart: 'playpart', cliplen: 'cliplen' }, settings);

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; info = null; $('out').textContent = ''; estimateRun++;
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  $('info').textContent = 'Reading the video...';
  const cannot = why => { $('info').textContent = why; useEngine(why); };
  if (!('VideoDecoder' in window)) return cannot('This browser cannot read video frames on its own. Type the start and end in seconds, then use the full engine.');
  try { info = await videoInfo(file); } catch (e) { return cannot(/unsupported|format/i.test(e.message) ? `The browser's own video tools cannot read this file type. Type the start and end in seconds, then use the full engine.` : e.message); }
  if (!info.canDecode) { const codec = { hevc: 'HEVC (H.265)', av1: 'AV1', vp9: 'VP9' }[info.videoCodec] || 'video'; info = null; return cannot(`This browser cannot read the ${codec} inside this file on its own. Type the start and end in seconds, then use the full engine.`); }
  $('info').textContent = `${info.width} x ${info.height}, ${Math.round(info.fps)} fps, ${secs(info.duration)}, ${formatBytes(file.size)}`;
  srcUrl = URL.createObjectURL(file); $('srcvideo').src = srcUrl;
  // Widths bigger than the video are left out of the list.
  for (const o of $('width').options) o.hidden = !!o.value && +o.value >= info.width;
  if ($('width').selectedOptions[0].hidden) $('width').value = [...$('width').options].find(o => !o.hidden).value;
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  part.reset(info.duration, 5);
});

// The browser cannot read this video's frames on its own: offer the full engine with the same width, frames, speed, and colors.
function useEngine(why, auto = false) {
  offerFfmpeg($('out'), why, async opts => {
    const start = Math.max(0, +$('start').value || 0), end = +$('end').value > start ? +$('end').value : 0;
    const fps = +$('fps').value, speed = +$('speed').value, q = QUALITY[$('quality').value], width = +$('width').value || 0;
    const filter = `${speed !== 1 ? `setpts=PTS/${speed},` : ''}fps=${fps}${width ? `,scale='min(iw,${width})':-2:flags=lanczos` : ''},split[a][b];[a]palettegen=max_colors=${q.colors + 1}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
    const args = [...(start ? ['-ss', String(start)] : []), ...(end ? ['-to', String(end)] : []), '-i', 'IN', '-an', '-vf', filter, '-frames:v', String(MAX_FRAMES), '-loop', $('loop').value === 'forever' ? '0' : '-1', 'OUT'];
    const blob = await runFfmpeg(file, args, { ...opts, out: 'out.gif', type: 'image/gif' });
    resultItem($('out').appendChild(el('li')), blob, `${file.name.replace(/\.[^.]+$/, '')}.gif`, `${fps} frames a second, ${formatBytes(blob.size)}, made with the full engine`);
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outgif').src = outUrl; $('outbox').hidden = false; $('vview').hidden = false; $('stagehint').hidden = true;
    $('outsize').textContent = formatBytes(blob.size);
  }, { auto });
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (file && engine() === 'full') return useEngine('Using the full engine, as picked under Engine.', true);
  if (!info) { if (file) useEngine($('info').textContent); else out.textContent = 'Choose a video first.'; return; }
  const p = plan(), go = $('go'), started = performance.now(), label = $('progress').querySelector('span');
  busy = true; stopped = false; estimateRun++; go.disabled = true; $('progress').hidden = false; $('bar').value = 0;
  try {
    label.textContent = 'Picking the colors...';
    const palette = await makePalette(p);
    const gif = gifWriter({ palette, width: p.width, height: p.height, loop: p.loop, keep: p.keep });
    let i = 0;
    for await (const { canvas } of videoFrames(file, p)) {
      if (stopped) throw new Error('stopped');
      gif.add(pixels(canvas), i * 1000 / p.fps); i++;
      const share = i / p.times.length, spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
      $('bar').value = share;
      label.textContent = `Frame ${i} of ${p.times.length}, ${formatBytes(gif.size)} so far${left > 1 ? `, about ${Math.round(left)} s left` : ''}`;
    }
    const blob = gif.finish(i * 1000 / p.fps), name = `${file.name.replace(/\.[^.]+$/, '')}.gif`;
    resultItem(out.appendChild(el('li')), blob, name, `${p.width} x ${p.height}, ${i} frames, ${secs(p.playMs / 1000)}, ${formatBytes(blob.size)}`);
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outgif').src = outUrl; $('outbox').hidden = false;
    $('outsize').textContent = formatBytes(blob.size);
  } catch (e) {
    if (/stopp?ed|cancel/i.test(e.message || e)) out.textContent = 'Stopped.'; else useEngine(e.message || String(e));
  }
  busy = false; go.disabled = false; $('progress').hidden = true;
  settings();
});
$('stop').addEventListener('click', () => { stopped = true; });
