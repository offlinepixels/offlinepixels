// Writes a count the way labels use it: 1, 001, 000001, A to Z then AA, a, or I II III, so exhibits and Bates numbers read the way courts and offices expect.
export function countLabel(n, style) {
  if (style === 'pad3') return String(n).padStart(3, '0');
  if (style === 'pad6') return String(n).padStart(6, '0');
  if ((style === 'upper' || style === 'lower') && n > 0) {
    let s = '', k = n;
    while (k > 0) { k--; s = String.fromCharCode(65 + (k % 26)) + s; k = Math.floor(k / 26); }
    return style === 'lower' ? s.toLowerCase() : s;
  }
  if (style === 'roman' && n > 0 && n < 4000) {
    const map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '', k = n;
    for (const [v, r] of map) while (k >= v) { s += r; k -= v; }
    return s;
  }
  return String(n);
}
