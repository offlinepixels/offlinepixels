// Whether the found spots sit a usual stud spacing apart: returns 16, 24, or 0 when they do not or there are fewer than two.
const NEAR = 1.6;   // inches

export function usualSpacing(places) {
  if (places.length < 2) return 0;
  const gaps = places.slice(1).map((p, i) => p - places[i]);
  return [16, 24].find(size => gaps.every(gap => { const times = Math.round(gap / size); return times >= 1 && times <= 3 && Math.abs(gap - times * size) <= NEAR; })) || 0;
}
