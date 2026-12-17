// Wires Video to text: check that this browser can write speech down on the device, pick a video or sound file and its language, then play it through Chrome's on-device recognizer. The script fills in as it plays, can be edited, and saves as PDF or TXT.
import { transcribeMedia } from '../lib/transcribeMedia.js';
import { textToPdf } from '../lib/textToPdf.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const Recognition = window.SpeechRecognition;
// Only a browser that can promise to keep the sound on the device is used; there is no fallback to a speech server.
const canLocal = !!(Recognition?.available && Recognition?.install && 'processLocally' in Recognition.prototype);
let file = null, srcUrl = null, job = null, lines = [];

const time = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const base = () => file ? file.name.replace(/\.[^.]+$/, '') : 'script';

// The recognizer gives words without punctuation: each phrase becomes a sentence.
const sentence = t => { t = t.charAt(0).toUpperCase() + t.slice(1); return /[.!?,;:]$/.test(t) ? t : `${t}.`; };
function scriptText() { return lines.map(l => $('stamps').checked ? `[${time(l.at)}] ${l.text}` : l.text).join('\n'); }
function showScript() { $('script').value = scriptText(); $('script').scrollTop = $('script').scrollHeight; }

// Says whether the chosen language is ready, needs Chrome's speech pack first, or cannot be done here.
async function checkLanguage() {
  if (!canLocal) return;
  const state = await Recognition.available({ langs: [$('lang').value], processLocally: true }).catch(() => 'unavailable');
  $('langnote').textContent = {
    available: 'Ready on this device.',
    downloadable: 'Chrome gets its speech pack for this language once when you start (from Google, like a browser update). Your sound is not sent.',
    downloading: 'Chrome is getting its speech pack for this language.',
    unavailable: 'Chrome cannot write this language down on this device. Pick another one.',
  }[state] || '';
  $('langnote').dataset.state = state;
  return state;
}
$('lang').addEventListener('input', checkLanguage);
$('stamps').addEventListener('input', () => { if (lines.length) showScript(); });

if (!canLocal) {
  $('needchrome').hidden = false; $('go').disabled = true;
} else checkLanguage();

$('files').addEventListener('change', () => {
  file = $('files').files[0]; $('out').textContent = '';
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  srcUrl = URL.createObjectURL(file);
  const media = $('srcmedia'); media.src = srcUrl;
  media.onloadedmetadata = () => {
    const video = media.videoWidth > 0;
    media.classList.toggle('audioonly', !video);
    $('info').textContent = `${time(media.duration)}, ${video ? `${media.videoWidth} x ${media.videoHeight}` : 'sound only'}, ${formatBytes(file.size)}`;
    $('estdetail').textContent = `Press Write the script: the ${video ? 'video' : 'recording'} plays from the start, and the words appear in the box below as it plays. It takes as long as the ${video ? 'video' : 'recording'}, about ${time(media.duration)}; keep this tab open.`;
  };
  media.onerror = () => { $('info').textContent = 'This browser cannot play this file. MP4, MOV, WebM, MP3, M4A, and WAV usually work.'; };
  $('stagehint').hidden = true; $('vview').hidden = false;
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!file) { out.textContent = 'Choose a video or sound file first.'; return; }
  const media = $('srcmedia'), go = $('go'), label = $('progress').querySelector('span');
  // Getting the speech pack has to start from this click.
  if ($('langnote').dataset.state === 'downloadable') {
    label.textContent = 'Getting Chrome\'s speech pack for this language (once)...'; $('progress').hidden = false;
    const ok = await Recognition.install({ langs: [$('lang').value], processLocally: true }).catch(() => false);
    if (!ok || (await checkLanguage()) !== 'available') { $('progress').hidden = true; out.textContent = 'Chrome could not get the speech pack for this language. Check the connection and try again.'; return; }
  }
  lines = []; showScript(); $('heard').textContent = '';
  $('script').placeholder = 'The words appear here as it plays...';
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0; $('saves').hidden = true;
  media.currentTime = 0;
  const tick = setInterval(() => {
    $('bar').value = media.duration ? media.currentTime / media.duration : 0;
    label.textContent = `${time(media.currentTime)} of ${time(media.duration)}, ${lines.length} line${lines.length === 1 ? '' : 's'} so far`;
  }, 500);
  try {
    job = transcribeMedia(media, { lang: $('lang').value, listen: $('listen').checked },
      (text, at) => { lines.push({ text: sentence(text), at }); showScript(); },
      words => { $('heard').textContent = words; });
    await job.done;
    if (!lines.length) out.textContent = 'No speech was heard. Check the language, or that the file has talking in it.';
  } catch (e) { out.textContent = e.message || String(e); }
  clearInterval(tick); job = null; go.disabled = false; $('progress').hidden = true; $('heard').textContent = '';
  $('saves').hidden = !lines.length;
});
$('stop').addEventListener('click', () => job?.stop());
// Playing the video by hand only plays it: point to the button that writes the words down.
$('srcmedia').addEventListener('play', () => {
  if (job) return;
  $('heard').textContent = 'This only plays it. To write the words down, press Write the script.';
});

// Saves what is in the box, edits included.
async function save(kind) {
  const text = $('script').value.trim(), out = $('out');
  if (!text) return;
  const title = $('doctitle').value.trim() || base();
  const blob = kind === 'pdf' ? await textToPdf(title, text) : new Blob([`${title}\n\n${text}\n`], { type: 'text/plain' });
  out.textContent = '';
  resultItem(out.appendChild(el('li')), blob, `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'script'}.${kind}`, `${kind === 'pdf' ? 'PDF' : 'Text file'}, ${text.split('\n').length} lines, ${formatBytes(blob.size)}`);
}
$('savepdf').addEventListener('click', () => save('pdf'));
$('savetxt').addEventListener('click', () => save('txt'));
$('files').addEventListener('change', () => { $('doctitle').value = base(); });
