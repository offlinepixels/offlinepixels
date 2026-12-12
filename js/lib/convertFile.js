// Converts one picked file with the converter's settings; returns the output files (several when frames, pages, or layers are split).
import { sniffImageType } from './sniffImageType.js';
import { decodeImageFile } from './decodeImageFile.js';
import { formatInfo } from './formatInfo.js';
import { encodeCanvas } from './encodeCanvas.js';
import { encodeGif } from './encodeGif.js';
import { encodeAnimatedWebp } from './encodeAnimatedWebp.js';
import { encodeTiff } from './encodeTiff.js';
import { canvasToBlob } from './canvasToBlob.js';

export async function convertFile(file, fmt, s) {
  const info = formatInfo(fmt), base = file.name.replace(/\.[^.]+$/, '') + (s.suffix || '');
  const src = sniffImageType(new Uint8Array(await file.slice(0, 1024).arrayBuffer()), file.name);
  if (src === fmt && s.same !== 'convert' && !(fmt === 'svg')) {
    if (s.same === 'skip') return { skipped: `Already ${info.label}, skipped` };
    return { src, outputs: [{ blob: file, name: base + file.name.slice(file.name.replace(/\.[^.]+$/, '').length), note: `already ${info.label}, copied unchanged`, copied: true, preview: file }] };
  }
  const wantAll = s.multi === 'all', keep = s.multi === 'keep' && (info.animated || info.pages);
  const dec = await decodeImageFile(file, { limit: wantAll || keep ? Infinity : 1, layers: wantAll, svgScale: s.svgScale, svgWidth: s.svgWidth });
  const { frames } = dec, first = frames[0].canvas, many = dec.total > 1;
  const preview = async c => (fmt === 'tiff' || fmt === 'ico' ? canvasToBlob(c, 'image/png') : null);
  const out = (blob, name, note, c) => ({ blob, name, note, canvas: c });
  const outputs = [];
  if (keep && dec.kind === 'animation' && frames.length > 1 && info.animated) {
    const blob = fmt === 'gif' ? encodeGif(frames) : await encodeAnimatedWebp(frames, s.quality);
    outputs.push(out(blob, `${base}.${info.ext}`, `animated, ${frames.length} frames`, first));
  } else if (keep && dec.kind === 'pages' && frames.length > 1 && info.pages) {
    outputs.push(out(await encodeTiff(frames.map(f => f.canvas)), `${base}.${info.ext}`, `${frames.length} pages`, first));
  } else if (wantAll && frames.length > 1) {
    for (const [i, f] of frames.entries()) {
      const tag = (f.label || `${dec.kind === 'pages' ? 'page' : 'frame'}${i + 1}`).replace(/[^\w.-]+/g, '_');
      outputs.push(out(await encodeCanvas(f.canvas, fmt, s), `${base}-${tag}.${info.ext}`, f.hidden ? 'hidden layer' : '', f.canvas));
    }
  } else {
    let note = '';
    if (many && dec.kind === 'animation') note = info.animated ? (dec.partial ? 'this browser can only read the first frame' : 'first frame only') : `${info.label} cannot animate, first frame saved`;
    if (many && dec.kind === 'pages') note = `page 1 of ${dec.total}`;
    if (dec.kind === 'layers') note = `merged image of ${dec.total} layers`;
    outputs.push(out(await encodeCanvas(first, fmt, s), `${base}.${info.ext}`, note, first));
  }
  for (const o of outputs) o.preview = (await preview(o.canvas)) || o.blob;
  return { src, width: first.width, height: first.height, outputs, dec };
}
