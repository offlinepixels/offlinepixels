// Wires Camera to text: the live camera view is read about once a second (no photo taken or kept), the words show at the bottom of the view, and the person keeps, copies, or saves the text they want.
import { readImageText } from '../lib/readImageText.js';
import { growToFit } from '../lib/growToFit.js';
import { downloadLink } from '../lib/downloadLink.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const video = $('video'), frame = document.createElement('canvas');
let stream = null, running = false, paused = false, sharpening = false, facing = 'environment', current = '', keeps = 0, loop = 0, misses = 0;
const fitKept = growToFit($('kept'), 'all');
const say = t => { $('progress').textContent = t; };

// Live reads catch bits of pictures and edges as stray letters: keep only lines that are mostly real words.
function clean(text) {
  return text.split('\n').map(l => l.trim()).filter(l => {
    const letters = (l.match(/[A-Za-z0-9]/g) || []).length;
    return l.length >= 2 && letters / l.length > 0.6 && /[A-Za-z]{3,}/.test(l); // a real word of 3+ letters, so scraps like "pe 73 yr" are dropped
  }).join('\n');
}
// After a few empty looks in a row, the hint says what usually helps instead of only asking to wait.
function show(text) {
  const live = $('live');
  misses = text ? 0 : misses + 1;
  if (text) { live.textContent = text; live.classList.remove('waiting'); return; }
  const hint = misses >= 4 ? 'Nothing readable yet. Hold steady, move a little closer, and add light. Or press Read sharper.' : 'Point at printed text and hold still...';
  live.replaceChildren(Object.assign(document.createElement('span'), { className: 'livehint', textContent: hint })); live.classList.add('waiting');
}
// Lines are compared loosely (case and spacing), so a line read twice is kept once.
const key = l => l.toLowerCase().replace(/\s+/g, ' ').trim();

async function startCamera() {
  stopCamera();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
  } catch (e) {
    say(e.name === 'NotAllowedError' ? 'The camera was not allowed. Allow it in your browser settings for this site, then press Start camera again.'
      : e.name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera could not start. Close other apps using it and try again.');
    return false;
  }
  video.srcObject = stream; await video.play().catch(() => {});
  $('cam').hidden = false; $('camctl').hidden = false; $('go').hidden = true;
  return true;
}
function stopCamera() {
  stream?.getTracks().forEach(t => t.stop()); stream = null;
  video.srcObject = null;
}

// The reading loop: one look at a time, each a fresh copy of the current camera picture, thrown away once read.
async function readLoop() {
  const me = ++loop;
  running = true;
  while (running && me === loop) {
    if (paused || sharpening || document.hidden || !video.videoWidth) { await new Promise(r => setTimeout(r, 250)); continue; }
    const k = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    frame.width = Math.round(video.videoWidth * k); frame.height = Math.round(video.videoHeight * k);
    frame.getContext('2d').drawImage(video, 0, 0, frame.width, frame.height);
    try {
      const got = await readImageText(frame, { enlarge: false, onProgress: (p, what) => { if (what.startsWith('Loading')) say(`Loading the text reader (about 7 MB, first time only)... ${Math.round(p * 100)}%`); } });
      if (me !== loop || paused || sharpening) continue;
      if ($('progress').textContent.startsWith('Loading')) say(''); // only the loading line clears itself; Keep and close-read messages stay
      current = got.confidence >= 40 ? clean(got.text) : '';
      show(current);
    } catch {
      say('The text reader could not load. Check your connection and try again.');
      running = false;
    }
    await new Promise(r => setTimeout(r, 300));
  }
}

$('go').addEventListener('click', async () => {
  say('Starting the camera...'); misses = 0;
  if (!(await startCamera())) return;
  say(''); show(''); paused = false; setPause(false);
  readLoop();
  track('camera_to_text', { action: 'start' });
});
function setPause(on) {
  paused = on; if (!on && !sharpening) say('');
  $('pause').setAttribute('aria-pressed', on); $('pause').textContent = on ? 'Resume' : 'Pause';
  $('live').classList.toggle('held', on);
  if (on) video.pause(); else video.play().catch(() => {});
}
$('pause').addEventListener('click', () => { if (!sharpening) setPause(!paused); });

// Read sharper: holds the view and reads that one picture at full camera size, doubled if small, with no rush.
$('sharp').addEventListener('click', async () => {
  if (sharpening || !video.videoWidth) return;
  sharpening = true; setPause(true);
  const big = document.createElement('canvas');
  big.width = video.videoWidth; big.height = video.videoHeight;
  big.getContext('2d').drawImage(video, 0, 0);
  $('sharp').disabled = true;
  try {
    const got = await readImageText(big, { enlarge: true, onProgress: (p, what) => { if (what === 'Reading the text') say(`Reading this view more closely... ${Math.round(p * 100)}%`); } });
    current = got.confidence >= 25 ? clean(got.text) : '';
    show(current);
    say(current ? 'Close read done. Keep this text, or press Resume to go back to live reading.' : 'Still nothing readable. Move closer, add light, and hold the text straight on.');
  } catch { say('The text reader could not load. Check your connection and try again.'); }
  big.width = big.height = 0;
  sharpening = false; $('sharp').disabled = false;
  track('camera_to_text', { action: 'sharper' });
});
$('flip').addEventListener('click', async () => {
  facing = facing === 'environment' ? 'user' : 'environment';
  if (await startCamera()) { setPause(false); readLoop(); }
});
$('stopcam').addEventListener('click', () => {
  running = false; loop++; stopCamera();
  $('cam').hidden = true; $('camctl').hidden = true; $('go').hidden = false; $('go').textContent = 'Start camera again';
});
// The camera turns off when the page is left, and reading waits while the tab is hidden.
addEventListener('pagehide', () => { running = false; stopCamera(); });

$('keep').addEventListener('click', () => {
  if (!current) { say('No text to keep yet. Hold the camera still on printed text.'); return; }
  const box = $('kept'), have = new Set(box.value.split('\n').map(key));
  const fresh = current.split('\n').filter(l => { const k = key(l); if (!k || have.has(k)) return false; have.add(k); return true; });
  if (!fresh.length) { say('Already kept: every line on screen is in the box below.'); return; }
  box.value = (box.value.trim() ? box.value.trim() + '\n\n' : '') + fresh.join('\n');
  $('keptbox').hidden = false; fitKept(); keeps++;
  const skipped = current.split('\n').length - fresh.length;
  say(`Kept ${fresh.length} new ${fresh.length === 1 ? 'line' : 'lines'}${skipped ? `, skipped ${skipped} already kept` : ''}.`);
  track('camera_to_text', { action: 'keep', count: keeps });
});
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('kept').value); $('copied').textContent = 'Copied.'; }
  catch { $('kept').select(); $('copied').textContent = 'Press Ctrl+C (Cmd+C on a Mac) to copy.'; }
});
$('savetxt').addEventListener('click', () => downloadLink(new Blob([$('kept').value], { type: 'text/plain' }), 'camera-text.txt').click());
$('clearkept').addEventListener('click', () => { $('kept').value = ''; keeps = 0; fitKept(); $('keptbox').hidden = true; });

if (!navigator.mediaDevices?.getUserMedia) { $('go').disabled = true; say('This browser cannot use the camera. Try Chrome, Safari, Edge, or Firefox, or use Image to text with a photo.'); }
