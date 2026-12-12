// Turns "1-3, 5, 8-" (or "5-1" for reverse) into zero-based page indexes, so users can type pages the way they read them.
export function parsePageRanges(text, count) {
  const out = [];
  for (const part of text.split(',').map(s => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$|^(\d+)$/);
    if (!m) throw new Error(`Cannot read "${part}". Use page numbers like 1-3, 5`);
    const a = +(m[3] || m[1] || 1), b = +(m[3] || m[2] || count);
    if (Math.min(a, b) < 1 || Math.max(a, b) > count) throw new Error(`"${part}" is outside pages 1 to ${count}`);
    for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) out.push(i - 1);
  }
  return out;
}
