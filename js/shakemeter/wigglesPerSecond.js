// The strongest back and forth speed in a spectrum, or null when no speed stands out.
const STANDS_OUT = 0.25;   // share of all the shaking that one speed must hold

export function wigglesPerSecond({ speeds, shares }) {
  let best = 0;
  shares.forEach((s, i) => { if (s > shares[best]) best = i; });
  if (!shares.length || shares[best] < STANDS_OUT) return null;
  const [a, b, c] = [shares[best - 1], shares[best], shares[best + 1]];
  if (a === undefined || c === undefined) return speeds[best];
  const bend = a - 2 * b + c;
  return speeds[best] + (bend ? 0.5 * (a - c) / bend : 0) * (speeds[1] - speeds[0]);   // between two steps of the list
}
