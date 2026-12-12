// Encodes a canvas as AVIF with the vendored libavif WebAssembly build (no browser can save AVIF from canvas yet); loaded on first use.
let mod;
export async function encodeAvif(canvas, quality) {
  mod ||= import('../vendor/avif/avif_enc.js').then(m => m.default({ noInitialRun: true }));
  const m = await mod, { width: w, height: h } = canvas, d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = m.encode(new Uint8Array(d.buffer), w, h, {
    quality: Math.round(quality * 100), qualityAlpha: -1, denoiseLevel: 0, tileColsLog2: 0, tileRowsLog2: 0, speed: 6,
    subsample: 1, chromaDeltaQ: false, sharpness: 0, tune: 0, enableSharpYUV: false, bitDepth: 8, lossless: false,
  });
  if (!out) throw new Error('AVIF encoding failed');
  return new Blob([out], { type: 'image/avif' });
}
