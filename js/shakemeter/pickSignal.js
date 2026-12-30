// Chooses which of the phone's two readings to use for a stretch of samples: shaking alone if the phone gives it, else shaking plus gravity.
// source: 'plain' or 'gravity'. Either way the slow part, gravity included, is taken out later by flatten.js.
export function pickSignal(samples) {
  const plain = samples.filter(s => s.a), full = samples.filter(s => s.g);
  // Some phones fill the first reading with zeros they never change, while the second one moves
  const dead = plain.length && plain.every(s => !s.a[0] && !s.a[1] && !s.a[2]) &&
    [0, 1, 2].some(i => Math.max(...full.map(s => s.g[i])) - Math.min(...full.map(s => s.g[i])) > 0.5);
  const usePlain = plain.length >= full.length / 2 && plain.length > 0 && !dead;
  const from = usePlain ? plain : full, key = usePlain ? 'a' : 'g';
  return { source: usePlain ? 'plain' : 'gravity', t: from.map(s => s.t), axes: [0, 1, 2].map(i => from.map(s => s[key][i])) };
}
