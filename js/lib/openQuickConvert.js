// Why: the Convert tab in the bottom bar opens a small sheet that converts images on the spot, so a quick JPG or PNG never needs a trip to another page. A reload keeps it open with the same files.
import { convertFile } from './convertFile.js';
import { formatInfo } from './formatInfo.js';
import { formatBytes } from './formatBytes.js';
import { downloadLink } from './downloadLink.js';
import { addDownloadAll } from './addDownloadAll.js';
import { keepForTab } from './keepForTab.js';
import { sizeChange } from './sizeChange.js';
import { takeKept } from './takeKept.js';

const QUICK = ['jpeg', 'png', 'webp', 'avif'];
const ACCEPT = 'image/*,.heic,.heif,.tif,.tiff,.psd,.psb,.svg,.ico,.bmp,.avif';
const VIEWABLE = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
let dlg;

export function openQuickConvert() {
  dlg ||= build();
  if (!dlg.open) dlg.showModal();
  sessionStorage.setItem('quickOpen', '1');
}

function build() {
  let fmt = localStorage.getItem('quickFormat') || 'jpeg', files = [], run = 0;
  const names = new WeakMap(); // names the visitor typed, kept when switching format
  const d = document.createElement('dialog');
  d.className = 'quick';
  d.setAttribute('aria-label', 'Quick convert');
  d.innerHTML = `<div class="qin">
<div class="qhead"><strong>Quick convert</strong><button type="button" class="qx" aria-label="Close">&times;</button></div>
<div class="qfmts" role="group" aria-label="Convert to"><span>to</span></div>
<label class="qdrop"><input type="file" accept="${ACCEPT}" multiple><b>Choose images</b><small>or drop or paste them here. HEIC, PNG, JPG, WebP, AVIF, GIF, TIFF, SVG.</small></label>
<ul class="qout"></ul>
<div class="send qsend" hidden><button type="button" class="sendbtn"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></svg><span><strong>Send to my phone</strong><small>Like AirDrop, for any phone or computer</small></span></button><div class="sendbox" hidden></div></div>
<p class="qfoot"><a href="/convert-image/">More formats and options</a><span>Nothing is uploaded</span></p>
</div>`;
  const $ = s => d.querySelector(s), input = $('input'), out = $('.qout'), drop = $('.qdrop');
  for (const key of QUICK) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: formatInfo(key).label });
    b.dataset.fmt = key; b.setAttribute('aria-pressed', key === fmt);
    b.onclick = () => {
      fmt = key; localStorage.setItem('quickFormat', key);
      $('.qfmts').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      if (files.length) convert();
    };
    $('.qfmts').append(b);
  }
  const take = list => { files = [...list].filter(f => f.size); if (files.length) { keepForTab('quick', files).catch(() => {}); convert(); } };
  takeKept('quick').then(kept => { if (kept.length && !files.length) { files = kept; convert(); } }, () => {});
  input.onchange = () => take(input.files);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files); };
  d.addEventListener('paste', e => take(e.clipboardData.files));
  // Sharing: sends every converted file straight to another device, with the steps shown inside the sheet.
  const send = $('.qsend');
  send.querySelector('.sendbtn').onclick = async () => {
    const { startSend } = await import('./startSend.js');
    const getFiles = () => Promise.all([...out.querySelectorAll('a.qdl')].map(async a => ({ name: a.download, blob: await (await fetch(a.href)).blob() })));
    startSend(send.querySelector('.sendbox'), getFiles);
  };
  $('.qx').onclick = () => d.close();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { sessionStorage.removeItem('quickOpen'); keepForTab('quick', []).catch(() => {}); });

  async function convert() {
    const me = ++run, info = formatInfo(fmt);
    const s = { quality: (info.quality || 85) / 100, colors: 16, svgMode: 'trace', bg: '#ffffff', same: 'convert', multi: 'first', svgScale: 2, svgWidth: 0 };
    drop.classList.add('small'); send.hidden = true; send.querySelector('.sendbox').hidden = true;
    out.replaceChildren(...files.map(f => {
      const li = document.createElement('li'); li.className = 'qrow';
      li.innerHTML = '<span class="qthumb"></span><span class="qtxt"><b></b><small>Converting...</small></span>';
      li.querySelector('b').textContent = f.name;
      return li;
    }));
    for (const [i, f] of files.entries()) {
      if (me !== run) return;
      const li = out.children[i];
      try {
        const { blob, name } = (await convertFile(f, fmt, s)).outputs[0];
        if (me !== run) return;
        const a = downloadLink(blob, name); a.className = 'qdl'; a.textContent = 'Download';
        if (VIEWABLE.includes(blob.type)) li.querySelector('.qthumb').style.backgroundImage = `url(${a.href})`;
        const ext = name.slice(name.lastIndexOf('.'));
        const box = Object.assign(document.createElement('input'), { type: 'text', className: 'qname', value: names.get(f) || name.slice(0, -ext.length), title: 'Rename this file' });
        box.setAttribute('aria-label', 'File name');
        const rename = () => { const base = box.value.trim() || 'image'; names.set(f, box.value.trim()); a.download = base + ext; };
        box.oninput = rename; rename();
        const row = document.createElement('label'); row.className = 'qnamerow'; row.append(box, ext);
        li.querySelector('b').replaceWith(row);
        li.querySelector('small').textContent = `${formatBytes(f.size)} to ${formatBytes(blob.size)}`;
        li.querySelector('small').append(' ', sizeChange(f.size, blob.size));
        li.append(a);
      } catch (e) {
        li.querySelector('small').textContent = `Could not convert: ${e.message}`;
      }
    }
    addDownloadAll(out, `converted-${info.ext}.zip`);
    send.hidden = !out.querySelector('a.qdl') || !('RTCPeerConnection' in window);
  }
  document.body.append(d);
  return d;
}
