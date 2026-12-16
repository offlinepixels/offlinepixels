// Runs the vendored AVIF encoder off the page's main thread, so the page stays smooth while big pictures are packed. Gets raw RGBA pixels, sends back the AVIF bytes.
let mod;
self.onmessage = async ({ data: { id, pixels, w, h, quality, speed } }) => {
  try {
    mod ||= import('../vendor/avif/avif_enc.js').then(m => m.default({ noInitialRun: true }));
    const out = (await mod).encode(new Uint8Array(pixels), w, h, {
      quality: Math.round(quality * 100), qualityAlpha: -1, denoiseLevel: 0, tileColsLog2: 0, tileRowsLog2: 0, speed,
      subsample: 1, chromaDeltaQ: false, sharpness: 0, tune: 0, enableSharpYUV: false, bitDepth: 8, lossless: false,
    });
    if (!out) throw new Error('AVIF encoding failed');
    const bytes = out.slice();
    self.postMessage({ id, bytes }, [bytes.buffer]);
  } catch (e) { self.postMessage({ id, error: e.message }); }
};
