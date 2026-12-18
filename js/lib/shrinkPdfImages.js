// Makes a PDF smaller without touching its text: every JPEG photo inside it (scans, camera pictures) is scaled down and saved again at a lower quality, and the rest is packed tighter.
import { PDFDocument, PDFName, PDFRawStream, PDFNumber } from '../vendor/pdf-lib.esm.min.js';

// maxSide: longest side a photo may keep, in pixels. quality: JPEG quality 0 to 1. gray: also turn photos black and white.
// Returns the new PDF bytes and how many photos were made smaller.
export async function shrinkPdfImages(bytes, { maxSide = 1600, quality = 0.7, gray = false } = {}) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  let shrunk = 0;
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict, get = k => d.get(PDFName.of(k));
    if (get('Subtype') !== PDFName.of('Image') || get('Filter') !== PDFName.of('DCTDecode')) continue;
    // Only plain RGB and gray photos: CMYK, special color spaces, and Decode arrays would come out with the wrong colors.
    const cs = get('ColorSpace');
    if (get('Decode') || (cs !== PDFName.of('DeviceRGB') && cs !== PDFName.of('DeviceGray'))) continue;
    const old = obj.contents;
    let bmp;
    try { bmp = await createImageBitmap(new Blob([old], { type: 'image/jpeg' })); } catch { continue; }
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = new OffscreenCanvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h); bmp.close();
    if (gray || cs === PDFName.of('DeviceGray')) {
      // Pixel by pixel, since older Safari ignores canvas filters.
      const px = ctx.getImageData(0, 0, w, h), p = px.data;
      for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      ctx.putImageData(px, 0, 0);
    }
    const blob = await c.convertToBlob({ type: 'image/jpeg', quality });
    const next = new Uint8Array(await blob.arrayBuffer());
    if (next.length >= old.length) continue; // never make a photo bigger
    // Same dictionary (so masks and other links stay), with the new size; browsers save JPEGs in color, so the color space says RGB.
    const dict = d.clone(doc.context);
    dict.set(PDFName.of('Width'), PDFNumber.of(w)); dict.set(PDFName.of('Height'), PDFNumber.of(h));
    dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB')); dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
    dict.delete(PDFName.of('DecodeParms'));
    doc.context.assign(ref, PDFRawStream.of(dict, next));
    shrunk++;
  }
  return { bytes: await doc.save({ useObjectStreams: true }), shrunk };
}
