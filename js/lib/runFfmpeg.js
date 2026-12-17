// Why: runs one ffmpeg job on a file in the browser (the file is copied into ffmpeg's in-memory folder, never sent anywhere) and hands back the result, with progress and a way to stop.
import { openFfmpeg } from './openFfmpeg.js';

// args is the ffmpeg command line without the program name; use "IN" and "OUT" for the two files.
// files: more inputs by name (like a picture), for jobs that need them.
export async function runFfmpeg(file, args, { out = 'out.mp4', type = 'video/mp4', files = {}, onProgress = () => {}, onDownload, signal } = {}) {
  const ffmpeg = await openFfmpeg(onDownload);
  const inName = 'in.' + (file.name?.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const tell = ({ progress }) => onProgress(Math.max(0, Math.min(1, progress)));
  ffmpeg.on('progress', tell);
  const stop = () => ffmpeg.terminate();
  signal?.addEventListener('abort', stop);
  try {
    await ffmpeg.writeFile(inName, new Uint8Array(await file.arrayBuffer()));
    for (const [n, b] of Object.entries(files)) await ffmpeg.writeFile(n, new Uint8Array(await b.arrayBuffer()));
    const code = await ffmpeg.exec(args.map(a => a === 'IN' ? inName : a === 'OUT' ? out : a));
    if (code !== 0) throw new Error('The video engine could not make this file.');
    const data = await ffmpeg.readFile(out);
    return new Blob([data], { type });
  } catch (e) {
    if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
    throw e;
  } finally {
    signal?.removeEventListener('abort', stop);
    ffmpeg.off('progress', tell);
    if (!signal?.aborted) for (const n of [inName, out, ...Object.keys(files)]) await ffmpeg.deleteFile(n).catch(() => {});
  }
}
