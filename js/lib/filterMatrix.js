// Why: every filter step is a 3x4 color matrix (as in the CSS filter spec), so a whole look collapses into one matrix and one pass over the pixels. Strength blends it with the original.
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const diag = (r, g, b, o = [0, 0, 0]) => [r, 0, 0, o[0], 0, g, 0, o[1], 0, 0, b, o[2]];
const L = [0.2126, 0.7152, 0.0722];

const step = {
  grayscale: a => mix(I, [...L, 0, ...L, 0, ...L, 0], a),
  sepia: a => mix(I, [0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0], a),
  saturate: s => [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0],
  contrast: c => diag(c, c, c, Array(3).fill(127.5 * (1 - c))),
  brightness: b => diag(b, b, b),
  invert: a => diag(1 - 2 * a, 1 - 2 * a, 1 - 2 * a, Array(3).fill(255 * a)),
  tint: ([r, g, b]) => diag(r, g, b),
};

// Applies a first, then b.
function then(a, b) {
  const m = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let v = c === 3 ? b[r * 4 + 3] : 0;
      for (let k = 0; k < 3; k++) v += b[r * 4 + k] * a[k * 4 + c];
      m.push(v);
    }
  }
  return m;
}

export function filterMatrix(steps, strength = 1) {
  return mix(I, steps.reduce((m, [name, v]) => then(m, step[name](v)), I), strength);
}
