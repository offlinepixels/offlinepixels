// Wires Image to text: pictures, pasted screenshots, and scanned PDFs are read one after another (OCR); each picture or page shows beside its own text to check and edit, and all the text can be copied or saved at once.
import { readImageText } from '../lib/readImageText.js';
import { loadImage } from '../lib/loadImage.js';
import { openPdfJs } from '../lib/openPdfJs.js';
import { renderPdfPage } from '../lib/renderPdfPage.js';
import { isPdf } from '../lib/isPdf.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { formatBytes } from '../lib/formatBytes.js';
import { downloadLink } from '../lib/downloadLink.js';
import { growToFit } from '../lib/growToFit.js';
import { previewPicks } from '../lib/previewPicks.js';
import { track } from '../lib/track.js';

const $ = id => document.getElementById(id);
const input = $('files');
previewPicks(input);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// One row per picture or PDF page: the picture as read, beside its text. Text boxes grow with their text, so only the page scrolls.
function addPair(source, title, text) {
  const W = source.naturalWidth || source.width, H = source.naturalHeight || source.height, k = Math.min(1, 1400 / W);
  const pic = el('canvas', { width: Math.round(W * k), height: Math.round(H * k) });
  pic.getContext('2d').drawImage(source, 0, 0, pic.width, pic.height);
  pic.setAttribute('aria-label', `Picture: ${title}`);
  const box = el('textarea', { value: text, spellcheck: true, rows: 3 });
  box.setAttribute('aria-label', `Text read from ${title}`);
  const copy = el('button', { type: 'button', textContent: 'Copy' });
  copy.addEventListener('click', () => copyText(box.value, copy));
  const li = el('li', { className: 'ocrpair' }, el('figure', {}, pic, el('figcaption', { textContent: title })), el('div', { className: 'ocrtext' }, box, copy));
  li.dataset.title = title;
  $('pairs').append(li); $('textout').hidden = false;
  growToFit(box, 'all')();
}
const allText = () => [...document.querySelectorAll('.ocrpair')].map(li => {
  const t = li.querySelector('textarea').value.trim();
  return document.querySelectorAll('.ocrpair').length > 1 ? `[${li.dataset.title}]\n${t || '(no text found)'}` : t;
}).join('\n\n').trim();
async function copyText(text, button) {
  try { await navigator.clipboard.writeText(text); const was = button.textContent; button.textContent = 'Copied'; setTimeout(() => { button.textContent = was; }, 1500); }
  catch { $('copied').textContent = 'This browser would not copy. Select the text and press Ctrl+C (Cmd+C on a Mac).'; }
}
let stopped = false, again = false;
const say = t => { $('progress').textContent = t; };

input.addEventListener('change', () => {
  const f = [...input.files];
  $('info').textContent = f.length ? `${f.length} ${f.length === 1 ? 'file' : 'files'}, ${formatBytes(f.reduce((s, x) => s + x.size, 0))}` : '';
  $('out').textContent = '';
  // Picking or pasting is the whole job, so reading starts at once; a new pick during a read stops it and starts over.
  if (!f.length) return;
  if ($('go').disabled) { stopped = true; again = true; } else $('go').click();
});
// Paste a screenshot anywhere on the page.
document.addEventListener('paste', e => {
  if (e.target.closest('textarea, input[type=text]')) return;
  const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
  if (!item) return;
  e.preventDefault();
  const blob = item.getAsFile();
  setInputFiles(input, [new File([blob], `screenshot.${blob.type.split('/')[1] || 'png'}`, { type: blob.type })]);
});
$('stop').addEventListener('click', () => { stopped = true; say('Stopping after this page...'); });

$('go').addEventListener('click', async () => {
  const files = [...input.files];
  if (!files.length) { say('Choose or paste a picture first.'); return; }
  if ($('go').disabled) return;
  stopped = false; $('go').disabled = true; $('stop').hidden = false;
  $('pairs').textContent = ''; $('textout').hidden = true; $('copied').textContent = '';
  let pages = 0, low = 0;
  try {
    for (const [i, file] of files.entries()) {
      if (stopped) break;
      const label = files.length > 1 ? `${file.name} (${i + 1} of ${files.length})` : file.name;
      if (isPdf(file)) {
        const pdf = await openPdfJs(file);
        for (let n = 1; n <= pdf.numPages && !stopped; n++) {
          say(`${label}: page ${n} of ${pdf.numPages}...`);
          // 200 DPI is about what text reading needs; more is slower without reading better.
          const c = await renderPdfPage(await pdf.getPage(n), 200);
          const got = await readImageText(c, { onProgress: (p, what) => say(`${label}, page ${n} of ${pdf.numPages}: ${what}, ${Math.round(p * 100)}%`) });
          addPair(c, pdf.numPages > 1 ? `${file.name}, page ${n}` : file.name, got.text);
          pages++; if (got.confidence < 55) low++;
          c.width = c.height = 0;
        }
      } else {
        const img = await loadImage(file);
        const got = await readImageText(img, { onProgress: (p, what) => say(`${label}: ${what}, ${Math.round(p * 100)}%`) });
        addPair(img, file.name, got.text); pages++; if (got.confidence < 55) low++;
      }
    }
    const words = [...document.querySelectorAll('.ocrpair textarea')].reduce((n, t) => n + (t.value.trim() ? t.value.trim().split(/\s+/).length : 0), 0);
    say(stopped ? `Stopped. ${words} words so far.` : !words ? 'No text was found. Try a sharper picture, cropped to the text.'
      : `${words} words read${low ? `. Some of it was hard to read (blurry, small, or handwritten), so check it.` : '.'}`);
    track('image_to_text', { files: files.length, pages, words: Math.min(words, 100000) });
  } catch (e) {
    say(/fetch|load|network|import/i.test(e.message) ? 'The text reader could not load. Check your connection and try again.' : e.message);
  }
  $('go').disabled = false; $('stop').hidden = true;
  if (again) { again = false; $('go').click(); }
});

$('copy').addEventListener('click', async () => {
  await copyText(allText(), $('copy'));
});
$('savetxt').addEventListener('click', () => {
  const name = (input.files[0]?.name.replace(/\.[^.]+$/, '') || 'text') + '.txt';
  const a = downloadLink(new Blob([allText()], { type: 'text/plain' }), name);
  a.click();
});
