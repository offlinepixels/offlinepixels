// Listens to the street all the time, notices a car coming and going by loudness alone, and cuts out that piece of sound.
// It keeps the last 16 seconds and nothing more. Expects sound at 16000 a second.
const RATE = 16000, KEEP = 16 * RATE, STEP = RATE / 10;
const BEFORE = 7, SMOOTH = 5;   // seconds of sound taken before the loudest moment; tenths of a second averaged

// onLevel(decibels, coming) ten times a second; onComing() once per car; onPass(samples) when it has gone; onGone() if it came to nothing
export function watchStreet({ onLevel, onComing, onPass, onGone }) {
  const ring = new Float32Array(KEEP), levels = [];
  let total = 0, sum = 0, count = 0, a = 0, b = 0, last = 0, held = 0;
  let coming = false, start = 0, top = -120, topAt = 0, calm = 0, low = 0;

  function tick() {
    const now = total / RATE;
    levels.push(10 * Math.log10(sum / STEP + 1e-12));
    if (levels.length > 300) levels.shift();
    sum = count = 0;
    const recent = levels.slice(-SMOOTH), level = recent.reduce((s, x) => s + x, 0) / recent.length;
    const floor = levels.slice().sort((x, y) => x - y)[Math.floor(levels.length * 0.15)];
    onLevel(level, coming);
    if (levels.length < 15) return;
    if (!coming) {
      low = Math.min(low + 0.05, level);   // creeps up, so a street that got louder does not count as a car for ever
      if (level > floor + 6 && level > low + 4) { coming = true; start = now; top = level; topAt = now; calm = 0; onComing(); }
      return;
    }
    if (level > top) { top = level; topAt = now; }
    calm = level < floor + 4 ? calm + 1 : 0;
    const since = now - topAt;
    if (calm > 6 && since > 1.5 || level < top - 14 && since > 2.5 || level < top - 6 && since > 6) {
      coming = false; low = level;
      if (top < floor + 8 && top < floor + 6 + (now - start)) return onGone();
      onPass(cut(topAt - BEFORE));
    } else if (now - start > 25 || since > 9) { coming = false; low = level; onGone(); }
  }

  function cut(from) {
    const first = Math.max(0, total - KEEP, Math.round(from * RATE)), out = new Float32Array(total - first);
    for (let i = 0; i < out.length; i++) out[i] = ring[(first + i) % KEEP];
    return out;
  }

  return {
    push(sample) {
      ring[total++ % KEEP] = sample;
      // Wind and rumble below the car's voice do not count: two gentle filters at about 250 hertz
      a = 0.906 * (a + sample - last); last = sample;
      b = 0.906 * (b + a - held); held = a;
      sum += b * b;
      if (++count === STEP) tick();
    }
  };
}
