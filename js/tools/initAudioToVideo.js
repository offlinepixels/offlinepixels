// Wires MP3 to MP4: pick a sound file and a picture (the song's own cover, one of yours, or a plain background), see the frame and the file size, then make an MP4 that video sites and chat apps take.
import { audioInfo } from '../lib/audioInfo.js';
import { audioToVideo } from '../lib/audioToVideo.js';
import { drawStillFrame } from '../lib/drawStillFrame.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { offerFfmpeg } from '../lib/offerFfmpeg.js';
import { addEngineChoice } from '../lib/addEngineChoice.js';
import { runFfmpeg } from '../lib/runFfmpeg.js';

const $ = id => document.getElementById(id);
const engine = addEngineChoice();
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const FRAMES = { wide: [1920, 1080], wide720: [1280, 720], square: [1080, 1080], tall: [1080, 1920] };
const AUDIO = 192000, STILL = 40000; // bits a second: the sound, and about what a still picture costs
let file = null, info = null, job = null, cover = null, own = null, outUrl = null, srcUrl = null;

const time = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

function picture() { return { cover, own, plain: null }[$('picture').value] || null; }

// The frame preview is the real frame: the same canvas is what gets encoded.
function draw() {
  const [w, h] = FRAMES[$('frame').value], canvas = $('frameview');
  canvas.width = w; canvas.height = h;
  const pic = picture(), text = $('showtext').checked || !pic;
  drawStillFrame(canvas, { picture: pic, fit: $('fit').value, background: $('bg').value, title: text ? $('title').value.trim() : '', artist: text ? $('artist').value.trim() : '' });
  $('fitrow').hidden = !pic; $('picfilerow').hidden = $('picture').value !== 'own';
  $('showtextrow').hidden = !pic;
  $('bgrow').hidden = !!pic && $('fit').value !== 'color';
  if (info) estimate();
}
function estimate() {
  const bytes = (AUDIO + STILL) * info.duration / 8 + 60000;
  $('estfrom').textContent = formatBytes(file.size);
  $('estto').textContent = `about ${formatBytes(bytes)}`;
  const [w, h] = FRAMES[$('frame').value];
  $('estdetail').textContent = `MP4, ${w} x ${h}, ${time(info.duration)}, H.264 video and AAC sound at ${AUDIO / 1000} kbps.`;
}
for (const id of ['frame', 'picture', 'fit', 'bg', 'title', 'artist', 'showtext']) $(id).addEventListener('input', draw);
$('picfile').addEventListener('change', async () => {
  const f = $('picfile').files[0]; own = null;
  if (f) try { own = await createImageBitmap(f); } catch { $('picfilerow').querySelector('span').textContent = 'This picture cannot be read here. Try a JPG or PNG.'; }
  draw();
});

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; info = null; cover = null; $('out').textContent = '';
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  $('info').textContent = 'Reading the file...';
  const cannot = why => { $('info').textContent = why; if (!$('title').value) $('title').value = file.name.replace(/\.[^.]+$/, ''); useEngine(why); };
  if (!('AudioDecoder' in window) || !('VideoEncoder' in window)) return cannot('This browser cannot make videos on its own.');
  try { info = await audioInfo(file); } catch (e) { return cannot(/unsupported|format/i.test(e.message) ? `The browser's own tools cannot read this file type (${formatBytes(file.size)}).` : e.message); }
  if (!info.hasAudio) { $('info').textContent = 'There is no sound in this file.'; info = null; return; }
  $('info').textContent = `${time(info.duration)}, ${(info.codec || 'sound').toUpperCase()}${info.bitrate ? ` ${Math.round(info.bitrate / 1000)} kbps` : ''}, ${formatBytes(file.size)}`;
  srcUrl = URL.createObjectURL(file); $('srcaudio').src = srcUrl;
  // The song's own cover picture, if it has one, is the first choice.
  const image = info.tags?.images?.find(i => i.kind === 'coverFront') || info.tags?.images?.[0];
  if (image) try { cover = await createImageBitmap(new Blob([image.data], { type: image.mimeType })); } catch { cover = null; }
  $('picture').querySelector('[value="cover"]').hidden = !cover;
  $('picture').value = cover ? 'cover' : own ? 'own' : 'plain';
  $('title').value = info.tags?.title || file.name.replace(/\.[^.]+$/, ''); $('artist').value = info.tags?.artist || '';
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  draw();
});

// Shows the finished video with its download row.
function show(blob, detail, started) {
  const [w, h] = FRAMES[$('frame').value];
  const name = `${($('title').value.trim() || file.name.replace(/\.[^.]+$/, '')).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'video'}.mp4`;
  resultItem($('out').appendChild(el('li')), blob, name, `MP4, ${w} x ${h}${detail}, ${formatBytes(blob.size)}, made in ${time((performance.now() - started) / 1000)}`);
  if (outUrl) URL.revokeObjectURL(outUrl);
  outUrl = URL.createObjectURL(blob); $('outvideo').src = outUrl; $('outbox').hidden = false;
  $('outcap').textContent = `MP4, ${formatBytes(blob.size)}`;
}

// The browser cannot make this on its own: the full engine joins the same frame (drawn here) with the sound.
function useEngine(why, auto = false) {
  $('stagehint').hidden = true; $('vview').hidden = false; draw();
  offerFfmpeg($('out'), why, async opts => {
    if ($('picture').value === 'own' && !own) throw new Error('Choose your picture first, or pick another background.');
    draw();
    const started = performance.now(), frame = await new Promise(r => $('frameview').toBlob(r, 'image/png'));
    const args = ['-loop', '1', '-framerate', '5', '-i', 'frame.png', '-i', 'IN', '-map', '0:v', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '28', '-pix_fmt', 'yuv420p', '-g', '50', '-c:a', 'aac', '-b:a', String(AUDIO), '-shortest', '-fflags', '+shortest', '-max_interleave_delta', '100M', '-movflags', '+faststart', 'OUT'];
    show(await runFfmpeg(file, args, { ...opts, files: { 'frame.png': frame } }), ', made with the full engine', started);
  }, { auto });
}

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (file && engine() === 'full') return useEngine('Using the full engine, as picked under Engine.', true);
  if (!info) { if (file && !/no sound/.test($('info').textContent)) useEngine($('info').textContent); else out.textContent = file ? $('info').textContent : 'Choose a sound file first.'; return; }
  if ($('picture').value === 'own' && !own) { out.textContent = 'Choose your picture first, or pick another background.'; return; }
  draw();
  const go = $('go'), started = performance.now(), label = $('progress').querySelector('span');
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0; label.textContent = 'Starting...';
  try {
    job = audioToVideo(file, $('frameview'), { audioBitrate: AUDIO }, share => {
      $('bar').value = share;
      const spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
      label.textContent = `${Math.round(share * 100)}%${left > 1 ? `, about ${time(left)} left` : ''}`;
    });
    show(await job.done, `, ${time(info.duration)}`, started);
  } catch (e) {
    if (/cancel|stopp?ed/i.test(e.message || e)) out.textContent = 'Stopped.'; else useEngine(e.message || String(e));
  }
  job = null; go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => job?.cancel());
