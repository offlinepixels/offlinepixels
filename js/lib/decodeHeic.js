// Turns a HEIC photo into a JPG blob the browser can display, once per file (the preview and the tool share the result).
import { heicToBlob } from './heicToBlob.js';

const done = new WeakMap();
export function decodeHeic(file) {
  if (!done.has(file)) done.set(file, heicToBlob(file, 'image/jpeg', 0.95));
  return done.get(file);
}
