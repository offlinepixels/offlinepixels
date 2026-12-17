// Writes the creator's name and a copyright notice into a JPG or PNG made on this site (EXIF Artist and Copyright), so the file says who made it; the pixels are not touched.
import { readImageMeta } from './readImageMeta.js';
import { writeImageMeta } from './writeImageMeta.js';

export async function addCreatorMeta(blob, { artist, copyright }) {
  if (!artist && !copyright) return blob;
  const meta = await readImageMeta(blob);
  if (meta.kind !== 'jpeg' && meta.kind !== 'png') return blob;
  const src = meta.exif, model = { ifd0: new Map(src?.ifd0), exif: new Map(src?.exif), gps: new Map(src?.gps) };
  if (artist) model.ifd0.set(0x013B, { type: 2, value: artist });
  if (copyright) model.ifd0.set(0x8298, { type: 2, value: copyright });
  return writeImageMeta({ ...meta, exif: model }, new Set());
}
