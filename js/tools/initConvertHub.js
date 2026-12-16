// Wires the convert-image page: a queue of mixed images with per-file format choices, nine output formats, and before/after compare.
import { formatInfo } from '../lib/formatInfo.js';
import { probeImage } from '../lib/probeImage.js';
import { convertFile } from '../lib/convertFile.js';
import { readQuality } from '../lib/readQuality.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { compareView } from '../lib/compareView.js';
import { addDownloadAll } from '../lib/addDownloadAll.js';
import { liveSize } from '../lib/liveSize.js';

const $ = id => document.getElementById(id), F = formatInfo(), el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const VIEWABLE = ['png', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'svg', 'avif'];
const label = t => F[t]?.label || (t || 'file').toUpperCase();
const overrides = new WeakMap(), probes = new Map();
let files = [], run = 0;

// Queue of picked files, right under the file box
const input = $('files'), queue = el('ul', { className: 'picks queue' });
input.closest('label').after(queue);
const over = on => () => input.classList.toggle('over', on);
input.addEventListener('dragenter', over(true));
for (const e of ['dragleave', 'drop']) input.addEventListener(e, over(false));
input.addEventListener('change', () => { files = [...input.files]; probes.clear(); renderQueue(); });

const target = f => overrides.get(f) || $('format').value;

function describe(p) {
  const bits = [label(p.type), `${p.width}x${p.height}`];
  if (p.alpha) bits.push('see-through');
  if (p.kind === 'animation' && p.total > 1) bits.push(`animated, ${p.total} frames`);
  if (p.kind === 'pages' && p.total > 1) bits.push(`${p.total} pages`);
  if (p.kind === 'layers') bits.push(`${p.total} layers`);
  return bits.join(', ');
}

function renderQueue() {
  queue.replaceChildren(...files.map(file => {
    const li = el('li'), ph = el('span', { className: 'badge', textContent: '...' });
    const info = el('span', { className: 'info', textContent: formatBytes(file.size) });
    const pick = el('select', { className: 'override', title: 'Format for this file' });
    pick.append(el('option', { value: '', textContent: 'Format: as below' }), ...Object.entries(F).map(([k, f]) => el('option', { value: k, textContent: `Only this: ${f.label}` })));
    pick.value = overrides.get(file) || '';
    pick.addEventListener('change', () => { if (pick.value) overrides.set(file, pick.value); else overrides.delete(file); updateOptions(); });
    li.append(ph, el('span', { className: 'name', textContent: file.name, title: file.name }), info, pick);
    probeImage(file).then(p => {
      probes.set(file, p); ph.replaceWith(p.thumb);
      info.textContent = `${describe(p)}, ${formatBytes(file.size)}`; updateOptions();
    }, e => { ph.textContent = '?'; info.textContent = e.message; li.classList.add('bad'); });
    return li;
  }));
  updateOptions();
}

function updateOptions() {
  const fmt = $('format').value, targets = new Set(files.map(target).concat(files.length ? [] : [fmt]));
  const ps = files.map(f => [f, probes.get(f)]).filter(([, p]) => p);
  const any = keys => [...targets].some(t => keys.includes(t));
  $('qualityRow').hidden = !any(['jpeg', 'webp', 'avif']);
  $('svgModeRow').hidden = !targets.has('svg');
  $('colorsRow').hidden = !targets.has('svg') || $('svgMode').value !== 'trace';
  $('bgRow').hidden = !ps.some(([f, p]) => p.alpha && !F[target(f)].alpha);
  $('sameRow').hidden = !ps.some(([f, p]) => p.type === target(f));
  $('multiRow').hidden = !ps.some(([, p]) => p.total > 1 || p.kind === 'layers');
  $('svgScaleRow').hidden = !ps.some(([, p]) => p.type === 'svg');
  const hints = [];
  if (ps.length && ps.every(([, p]) => p.type === 'heic')) hints.push('Only iPhone photos? <a href="/heic-to-jpg/">HEIC to JPG</a> is set up for exactly that.');
  if (any(['jpeg', 'webp', 'avif'])) hints.push('Need them smaller too? <a href="/compress-image/">Compress image</a> can also shrink their dimensions.');
  if (targets.has('ico')) hints.push('Making a site icon? <a href="/favicon-generator/">Favicon generator</a> also makes the Apple and Android icons.');
  $('hints').innerHTML = hints.join(' '); $('hints').hidden = !hints.length || !files.length;
}

$('format').addEventListener('change', () => {
  const q = F[$('format').value].quality;
  if (q && !$('quality').dataset.locked) { $('quality').value = q; $('qv').value = q; } // a locked quality is kept
  updateOptions();
});
$('quality').addEventListener('input', () => { $('qv').value = $('quality').value; });
$('colors').addEventListener('input', () => { $('cv').value = $('colors').value; });
$('svgMode').addEventListener('change', updateOptions);
$('svgScale').addEventListener('change', () => { $('svgWidth').hidden = $('svgScale').value !== 'w'; });

function settings() {
  const bg = document.querySelector('input[name=bg]:checked').value, sc = $('svgScale').value;
  return {
    quality: readQuality($('quality'), 80), colors: +$('colors').value, svgMode: $('svgMode').value,
    bg: bg === 'custom' ? $('bgColor').value : bg, same: $('same').value, multi: $('multi').value,
    svgScale: sc === 'w' ? 1 : +sc, svgWidth: sc === 'w' ? +$('svgWidth').value || 0 : 0,
  };
}

async function beforeSrc(file, type) {
  return VIEWABLE.includes(type) ? URL.createObjectURL(file) : (await probeImage(file)).thumb.toDataURL();
}

// Live file size of the first image, above the main button.
liveSize(async file => (await convertFile(file, target(file), settings())).outputs[0]?.blob || null);

$('go').addEventListener('click', async () => {
  const s = settings(), out = $('out'), me = ++run;
  out.textContent = '';
  if (!files.length) { $('status').textContent = 'Choose some images first.'; return; }
  for (const [k, file] of files.entries()) {
    if (me !== run) return;
    $('status').textContent = `Converting ${k + 1} of ${files.length}: ${file.name}`;
    const fmt = target(file);
    let li = el('li'); out.append(li);
    try {
      const r = await convertFile(file, fmt, s);
      if (r.skipped) { li.className = 'skipped'; li.textContent = `${file.name}: ${r.skipped}`; continue; }
      for (const [i, o] of r.outputs.entries()) {
        if (i) { li = el('li'); out.append(li); }
        const dims = o.canvas ? `${o.canvas.width}x${o.canvas.height}, ` : '';
        const detail = `${label(r.src)} to ${F[fmt].label}, ${dims}${r.outputs.length > 1 ? '' : formatBytes(file.size) + ' to '}${formatBytes(o.blob.size)}${o.note ? `, ${o.note}` : ''}`;
        const { a, meta, input: nameBox } = resultItem(li, o.blob, o.name, detail, { preview: o.preview, from: r.outputs.length > 1 ? 0 : file.size });
        const acts = el('span', { className: 'acts' }), cmp = el('button', { type: 'button', textContent: 'Compare' });
        li.append(acts); acts.append(cmp, a);
        cmp.addEventListener('click', async () => {
          const open = li.querySelector('.compare');
          if (open) { open.remove(); cmp.textContent = 'Compare'; return; }
          const p = probes.get(file) || await probeImage(file);
          li.append(compareView(
            { src: await beforeSrc(file, r.src), text: `${label(r.src)}, ${p.width}x${p.height}, ${formatBytes(file.size)}` },
            { src: URL.createObjectURL(o.preview), text: `${F[fmt].label}, ${dims}${formatBytes(o.blob.size)}` }));
          cmp.textContent = 'Close compare';
        });
        if (r.outputs.length === 1 && !o.copied && o.blob.size > file.size) {
          const warn = el('span', { className: 'warn', textContent: `Bigger than the original (+${formatBytes(o.blob.size - file.size)}). ` });
          const keep = el('button', { type: 'button', textContent: 'Keep original instead' });
          keep.addEventListener('click', () => {
            a.href = URL.createObjectURL(file); a.download = file.name; nameBox.value = file.name.replace(/\.[^.]+$/, '');
            nameBox.nextSibling.textContent = file.name.slice(nameBox.value.length);
            warn.textContent = 'Keeping the original file. '; keep.remove();
          });
          warn.append(keep); meta.append(el('br'), warn);
        }
      }
    } catch (e) { li.className = 'bad'; li.textContent = `${file.name}: ${e.message}`; }
  }
  $('status').textContent = `Done: ${files.length} file${files.length > 1 ? 's' : ''}.`;
  addDownloadAll(out, 'converted-images.zip');
});
