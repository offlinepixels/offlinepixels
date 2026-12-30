// Follows how loud the microphone is while it records, so the page can show that it hears you.
// add(part) takes each piece of sound; level is 0 to 1 for a bar on screen; heard counts seconds that stood out from the background.
export function micLevel(rate) {
  const block = Math.round(rate * 0.02);
  let sum = 0, n = 0, background = Infinity;
  const me = { level: 0, heard: 0, total: 0, add(part) {
    for (const v of part) {
      sum += v * v;
      if (++n < block) continue;
      const loud = Math.sqrt(sum / n);
      sum = n = 0;
      background = Math.min(background * 1.002 + 1e-9, loud);
      me.total += 0.02;
      if (loud > Math.max(background * 4, 0.0008)) me.heard += 0.02;
      // -65 dB is an empty bar, -10 dB a full one
      const now = Math.min(1, Math.max(0, (20 * Math.log10(loud + 1e-9) + 65) / 55));
      me.level = Math.max(now, me.level * 0.88);
    }
  } };
  return me;
}
