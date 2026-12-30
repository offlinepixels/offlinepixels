// Takes the resting value and any slow lean out of one axis (the best straight line through it), so gravity and a slow tilt do not count as shaking.
export function flatten(t, v) {
  const n = v.length;
  if (n < 3) return v.map(() => 0);
  const mt = t.reduce((a, b) => a + b, 0) / n, mv = v.reduce((a, b) => a + b, 0) / n;
  let top = 0, bottom = 0;
  for (let i = 0; i < n; i++) { top += (t[i] - mt) * (v[i] - mv); bottom += (t[i] - mt) ** 2; }
  const slope = bottom ? top / bottom : 0;
  return v.map((x, i) => x - mv - slope * (t[i] - mt));
}
