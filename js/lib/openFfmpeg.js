// Why: the second video engine (ffmpeg.wasm, about 10 MB to download once, then cached by the browser) for the jobs the browser's own video chips cannot do; loaded only when a page needs it, from this site, never a CDN.
const base = new URL('../vendor/ffmpeg/', import.meta.url);
let wasm = null, engine = null;

// Fetch the engine ourselves so the page can show how much is left to download.
async function download(onDownload) {
  const res = await fetch(new URL('ffmpeg-core.wasm', base));
  if (!res.ok) throw new Error('The video engine could not be loaded. Check the connection and try again.');
  // A compressed download reports its packed size, so the total is only shown when it is the real one.
  const packed = res.headers.get('content-encoding'), total = packed ? 0 : +res.headers.get('content-length') || 0, parts = [];
  let got = 0;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; onDownload(got, total);
  }
  return URL.createObjectURL(new Blob(parts, { type: 'application/wasm' }));
}

export async function openFfmpeg(onDownload = () => {}) {
  // A stopped job ends the engine; the downloaded bytes are kept, so starting again is quick.
  if (engine && !(await engine.catch(() => null))?.loaded) engine = null;
  engine ??= (async () => {
    wasm ??= download(onDownload);
    wasm.catch(() => { wasm = null; });
    const { FFmpeg } = await import('../vendor/ffmpeg/index.js');
    const ffmpeg = new FFmpeg();
    await ffmpeg.load({ coreURL: new URL('ffmpeg-core.js', base).href, wasmURL: await wasm });
    return ffmpeg;
  })();
  return engine;
}
