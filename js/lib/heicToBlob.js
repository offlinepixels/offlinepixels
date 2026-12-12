// Decodes a HEIC/HEIF photo with the vendored heic2any and re-encodes it.
import { loadHeic2any } from './loadHeic2any.js';

export async function heicToBlob(file, type, quality) {
  try {
    const r = await (await loadHeic2any())({ blob: file, toType: type, quality });
    return Array.isArray(r) ? r[0] : r;
  } catch (e) {
    throw new Error(`Could not read ${file.name} as HEIC${e && e.message ? ': ' + e.message : ''}`);
  }
}
