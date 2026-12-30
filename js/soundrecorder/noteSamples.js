// Computes the sound of one piano or bass note, so no instrument files are needed.
export const noteHz = midi => 440 * 2 ** ((midi - 69) / 12);

export function noteSamples(instrument, midi, rate) {
  const hz = noteHz(midi), out = new Float32Array(Math.round(rate * 3));
  if (instrument === 'bass') {
    // Plucked string: a burst of noise circling a loop one wave long, losing its brightness each lap
    const period = rate / hz - 0.5, size = Math.floor(period), part = period - size;
    const tune = (1 - part) / (1 + part), loop = new Float32Array(size);
    let soft = 0, before = 0, wasIn = 0, wasOut = 0, top = 0;
    for (let k = 0; k < 2; k++) for (let i = 0; i < size; i++) loop[i] = soft += 0.25 * ((k ? loop[i] : Math.random() * 2 - 1) - soft);
    const mean = loop.reduce((a, b) => a + b, 0) / size;
    for (let i = 0; i < size; i++) loop[i] -= mean;
    for (let i = 0; i < out.length; i++) {
      const k = i % size, now = loop[k], mixed = 0.998 * 0.5 * (now + before);
      before = now;
      out[i] = now;
      wasOut = tune * (mixed - wasOut) + wasIn;   // fine tuning between whole samples
      wasIn = mixed;
      loop[k] = wasOut;
      top = Math.max(top, Math.abs(now));
    }
    return out.map(v => v / top);
  }
  // Piano: overtones slightly sharp of whole multiples, the high ones fading first
  const length = 1.6 * 2 ** ((60 - midi) / 24);
  let top = 0;
  for (let n = 1; n <= 14; n++) {
    const f = hz * n * Math.sqrt(1 + 0.0003 * n * n);
    if (f > rate * 0.4 || f > 9000) break;
    const strength = Math.sin(Math.PI * n / 8.5) ** 2 / n + 0.12 / n, fade = length / (1 + 0.35 * (n - 1)), turn = 2 * Math.PI * f / rate;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      out[i] += strength * Math.sin(turn * i) * (0.75 * Math.exp(-t / (fade * 0.35)) + 0.25 * Math.exp(-t / fade));
    }
  }
  for (let i = 0; i < rate * 0.015; i++) out[i] = out[i] * Math.min(1, i / (rate * 0.002)) + 0.05 * (Math.random() * 2 - 1) * Math.exp(-i / (rate * 0.004));
  for (const v of out) top = Math.max(top, Math.abs(v));
  return out.map(v => v / top);
}
