// Gives one photo detail from an EXIF model as text to show, and as the value to put in its edit box; null when the photo does not have it.
const num = r => (Array.isArray(r) ? r[0] / (r[1] || 1) : r);
const toDms = v => v && num(v[0]) + num(v[1]) / 60 + num(v[2]) / 3600;

export function readExifField(model, f) {
  if (f.k === 'location') {
    const g = model.gps, lat = toDms(g.get(2)?.value), lon = toDms(g.get(4)?.value);
    if (lat == null || lon == null) return null;
    const s = `${((g.get(1)?.value === 'S' ? -1 : 1) * lat).toFixed(6)}, ${((g.get(3)?.value === 'W' ? -1 : 1) * lon).toFixed(6)}`;
    return { show: s, edit: s };
  }
  if (f.k === 'altitude') {
    const a = model.gps.get(6)?.value; if (!a) return null;
    const m = Math.round(num(a[0]) * ((model.gps.get(5)?.value?.[0] === 1) ? -1 : 1));
    return { show: `${m} m`, edit: String(m) };
  }
  const e = model[f.ifd].get(f.tag); if (!e) return null;
  const v = e.value;
  if (f.k === 'comment') { const s = new TextDecoder().decode(v.slice(8)).replace(/\0+$/, '').trim(); return s ? { show: s, edit: s } : null; }
  if (f.edit === 'date') return { show: v.slice(0, 16).replace(/^(\d{4}):(\d\d):/, '$1-$2-'), edit: v.slice(0, 19).replace(/^(\d{4}):(\d\d):(\d\d) /, '$1-$2-$3T') };
  if (typeof v === 'string') return { show: v, edit: v };
  const n = num(v[0]);
  const show = f.k === 'exposure' ? (n < 1 ? `1/${Math.round(1 / n)} s` : `${n} s`) : f.k === 'aperture' ? `f/${+n.toFixed(1)}` : f.k === 'focal' ? `${+n.toFixed(1)} mm`
    : f.k === 'flash' ? (n & 1 ? 'fired' : 'did not fire') : f.k === 'orientation' ? (['', 'upright', 'mirrored', 'upside down', 'flipped', 'turned and mirrored', 'turned right', 'turned and mirrored', 'turned left'][n] || String(n)) : String(n);
  return { show, edit: show };
}
