// How much two rows of drum names are the same sounds in the same order: 1 for identical, 0 for nothing in common.
export function sameOrder(a, b) {
  let row = new Array(b.length + 1).fill(0);
  for (const name of a) {
    const next = [0];
    for (let j = 1; j <= b.length; j++) next[j] = b[j - 1] === name ? row[j - 1] + 1 : Math.max(row[j], next[j - 1]);
    row = next;
  }
  return row[b.length] / Math.max(1, a.length, b.length);
}
