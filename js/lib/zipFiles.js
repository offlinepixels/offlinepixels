// Packs files into one ZIP with their folder paths, in background workers so the page stays responsive, reporting each finished file and able to stop. Files that are already compressed (photos, video, audio, archives) are stored as they are, since packing them again saves next to nothing.
import { Zip, AsyncZipDeflate, ZipPassThrough } from '../vendor/fflate.js';

export const PACKED = /\.(jpe?g|png|webp|gif|heic|heif|avif|zip|gz|tgz|7z|rar|bz2|xz|mp[34]|m4[av]|mov|mkv|webm|aac|ogg|opus|flac|woff2?|docx|xlsx|pptx|odt|epub)$/i;

// entries: [{ path, file }]. Returns { done: Promise<Blob>, stop() }.
export function zipFiles(entries, level = 6, onFile = () => {}) {
  const chunks = [], used = new Set();
  let zip, stopped = false, fail;
  const done = new Promise(async (ok, no) => {
    fail = no;
    zip = new Zip((err, data, final) => {
      if (err) return no(err);
      chunks.push(data);
      if (final) ok(new Blob(chunks, { type: 'application/zip' }));
    });
    try {
      let count = 0;
      for (const { path, file } of entries) {
        if (stopped) return;
        // Two files with the same path get a number, so nothing is overwritten.
        let name = path, n = 1;
        while (used.has(name.toLowerCase())) name = path.replace(/(\.[^./]*)?$/, ` (${++n})$1`);
        used.add(name.toLowerCase());
        const store = level === 0 || PACKED.test(name) || file.size < 64;
        const f = store ? new ZipPassThrough(name) : new AsyncZipDeflate(name, { level });
        f.mtime = file.lastModified || Date.now();
        zip.add(f);
        // Count a file as done when its last piece is written.
        const write = f.ondata; f.ondata = (e, d, last) => { write(e, d, last); if (last && !e) onFile(++count, file.size); };
        f.push(new Uint8Array(await file.arrayBuffer()), true);
      }
      zip.end();
    } catch (e) { no(e); }
  });
  return { done, stop() { stopped = true; try { zip?.terminate(); } catch { /* already over */ } fail?.(new Error('Stopped')); } };
}
