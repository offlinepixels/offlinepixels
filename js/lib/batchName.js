// Builds a batch file name from a pattern: {name} is the original name, {n} a running number (padded to the batch size), {w} and {h} the new size.
export function batchName(pattern, file, n, total, { width, height }, ext) {
  const base = file.name.replace(/\.[^.]+$/, '') || 'image';
  const num = String(n).padStart(String(total).length, '0');
  const made = (pattern || '{name}').replace(/\{name\}/g, base).replace(/\{n\}/g, num).replace(/\{w\}/g, width).replace(/\{h\}/g, height);
  // Characters that file systems refuse become dashes.
  const safe = made.replace(/[\\/:*?"<>|]+/g, '-').trim() || base;
  return `${safe}.${ext}`;
}
