// Turns a photo into a pencil sketch, a color pencil drawing, a cartoon, or black ink, with plain pixel math (no AI, no canvas filters, which older Safari lacks).
// style: pencil | color | cartoon | ink. lines: 0 to 1, how dark and how many lines. levels: colors per channel for cartoon (3 to 8).
export function sketchImage(data, style, { lines = 0.5, levels = 5 } = {}) {
  const { width: W, height: H, data: px } = data, N = W * H, out = new ImageData(W, H), o = out.data;
  const scale = Math.max(W, H) / 1000; // blur sizes follow the picture size, so a phone photo and a thumbnail look alike
  const gray = new Float32Array(N);
  for (let i = 0; i < N; i++) gray[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];

  if (style === 'pencil' || style === 'color') {
    // Color dodge of the photo with a blurred negative of itself: flat areas go white, edges stay as pencil strokes.
    const inv = new Float32Array(N);
    for (let i = 0; i < N; i++) inv[i] = 255 - gray[i];
    boxBlur(inv, W, H, Math.max(2, Math.round((4 + lines * 10) * scale)));
    const power = 1 + lines * 2.2; // more lines: darker, stronger strokes
    for (let i = 0; i < N; i++) {
      const d = Math.min(255, gray[i] * 255 / Math.max(1, 255 - inv[i]));
      const v = 255 * Math.pow(d / 255, power);
      if (style === 'pencil') { o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = v; }
      else {
        // Pale photo colors under the pencil lines.
        const t = v / 255;
        for (let c = 0; c < 3; c++) o[i * 4 + c] = t * (px[i * 4 + c] * 0.55 + 255 * 0.45);
      }
      o[i * 4 + 3] = px[i * 4 + 3];
    }
    return out;
  }

  // Cartoon and ink: outlines where a slightly blurred copy is darker than a more blurred one (a difference of blurs finds edges and keeps them smooth).
  const r1 = Math.max(1, Math.round(1.2 * scale)), g1 = gray.slice(), g2 = gray.slice();
  boxBlur(g1, W, H, r1); boxBlur(g2, W, H, r1 * 3);
  const cut = 2 + (1 - lines) * 10; // more lines: a lower cut lets fainter edges through
  const ink = new Uint8Array(N);
  for (let i = 0; i < N; i++) ink[i] = g1[i] - g2[i] < -cut ? 1 : 0;
  // Tone steps follow this photo's own light and dark, so a dark photo is not drawn all black.
  const hist = new Uint32Array(256); for (let i = 0; i < N; i++) hist[Math.min(255, g2[i] | 0)]++;
  const at = share => { let n = 0; for (let v = 0; v < 256; v++) { n += hist[v]; if (n >= N * share) return v; } return 255; };
  if (style === 'ink') {
    const black = at(0.18), hatch = at(0.42), gap = Math.max(4, Math.round(5 * scale));
    for (let i = 0; i < N; i++) {
      const x = i % W, y = (i - x) / W, t = g1[i];
      // Shadows go solid black, midtones get diagonal hatching, the rest stays paper white.
      const tone = t <= black ? 0 : t <= hatch && (x + y) % gap === 0 ? 0 : 255;
      const v = ink[i] ? 0 : tone;
      o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = v; o[i * 4 + 3] = px[i * 4 + 3];
    }
    return out;
  }
  // Cartoon: smooth colors, then flatten only the brightness into a few bands, so skin, sky, and clothes keep their own color.
  const ch = [0, 1, 2].map(c => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = px[i * 4 + c]; boxBlur(a, W, H, r1 * 2); return a; });
  const lo = at(0.02), hi = Math.max(lo + 1, at(0.98)), step = 1 / (levels - 1);
  for (let i = 0; i < N; i++) {
    const L = Math.max(1, 0.299 * ch[0][i] + 0.587 * ch[1][i] + 0.114 * ch[2][i]);
    const n = Math.min(1, Math.max(0, (L - lo) / (hi - lo)));
    const band = (Math.round(n * (levels - 1)) * step) * 0.8 + 0.2; // never fully black, so colors stay
    const k = band * 255 / L;
    for (let c = 0; c < 3; c++) {
      const v = ch[c][i] * k, sat = L + (v - L) * 1.25; // a touch more color, like paint
      o[i * 4 + c] = ink[i] ? 25 : Math.min(255, Math.max(0, sat));
    }
    o[i * 4 + 3] = px[i * 4 + 3];
  }
  return out;
}

// Three box blurs in a row look like a Gaussian blur, and each pass costs the same whatever the radius.
function boxBlur(a, W, H, r) {
  const tmp = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) { line(a, tmp, W, H, r, true); line(tmp, a, W, H, r, false); }
}
function line(src, dst, W, H, r, across) {
  const n = across ? W : H, m = across ? H : W, d = 2 * r + 1;
  for (let j = 0; j < m; j++) {
    const at = k => across ? j * W + Math.min(n - 1, Math.max(0, k)) : Math.min(n - 1, Math.max(0, k)) * W + j;
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += src[at(k)];
    for (let k = 0; k < n; k++) {
      dst[at(k)] = sum / d;
      sum += src[at(k + r + 1)] - src[at(k - r)];
    }
  }
}
