// Wires Camera to text: the live camera view is read about once a second (no photo taken or kept), the words show at the bottom of the view, and the person keeps, copies, or saves the text they want.
import { readImageText } from '../lib/readImageText.js';
import { growToFit } from '../lib/growToFit.js';
import { downloadLink } from '../lib/downloadLink.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const video = $('video'), frame = document.createElement('canvas');
let stream = null, running = false, paused = false, facing = 'environment', current = '', keeps = 0, loop = 0;
const fitKept = growToFit($('kept'), 'all');
const say = t => { $('progress').textContent = t; };

// Live reads catch bits of pictures and edges as stray letters: keep only lines that are mostly real words.
function clean(text) {
  return text.split('\n').map(l => l.trim()).filter(l => {
    const letters = (l.match(/[A-Za-z0-9]/g) || []).length;
    return l.length >= 2 && letters / l.length > 0.6 && /[A-Za-z]{2,}/.test(l);
  }).join('\n');
}
function show(text) {
  const live = $('live');
  if (text) { live.textContent = text; live.classList.remove('waiting'); }
  else { live.replaceChildren(Object.assign(document.createElement('span'), { className: 'livehint', textContent: 'Point at printed text and hold still...' })); live.classList.add('waiting'); }
}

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
    if (paused || document.hidden || !video.videoWidth) { await new Promise(r => setTimeout(r, 250)); continue; }
    const k = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    frame.width = Math.round(video.videoWidth * k); frame.height = Math.round(video.videoHeight * k);
    frame.getContext('2d').drawImage(video, 0, 0, frame.width, frame.height);
    try {
      const got = await readImageText(frame, { enlarge: false, onProgress: (p, what) => { if (what.startsWith('Loading')) say(`Loading the text reader (about 7 MB, first time only)... ${Math.round(p * 100)}%`); } });
      if (me !== loop || paused) continue;
      say('');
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
  say('Starting the camera...');
  if (!(await startCamera())) return;
  say(''); show(''); paused = false; setPause(false);
  readLoop();
  track('camera_to_text', { action: 'start' });
});
function setPause(on) {
  paused = on;
  $('pause').setAttribute('aria-pressed', on); $('pause').textContent = on ? 'Resume' : 'Pause';
  $('live').classList.toggle('held', on);
  if (on) video.pause(); else video.play().catch(() => {});
}
$('pause').addEventListener('click', () => setPause(!paused));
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
  const box = $('kept');
  box.value = (box.value.trim() ? box.value.trim() + '\n\n' : '') + current;
  $('keptbox').hidden = false; fitKept(); keeps++;
  say(`Kept. ${keeps} ${keeps === 1 ? 'piece' : 'pieces'} of text so far.`);
  track('camera_to_text', { action: 'keep', count: keeps });
});
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('kept').value); $('copied').textContent = 'Copied.'; }
  catch { $('kept').select(); $('copied').textContent = 'Press Ctrl+C (Cmd+C on a Mac) to copy.'; }
});
$('savetxt').addEventListener('click', () => downloadLink(new Blob([$('kept').value], { type: 'text/plain' }), 'camera-text.txt').click());
$('clearkept').addEventListener('click', () => { $('kept').value = ''; keeps = 0; fitKept(); $('keptbox').hidden = true; });

if (!navigator.mediaDevices?.getUserMedia) { $('go').disabled = true; say('This browser cannot use the camera. Try Chrome, Safari, Edge, or Firefox, or use Image to text with a photo.'); }
