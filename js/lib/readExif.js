// Reads the useful EXIF fields (camera, settings, dates, owner, GPS) from a TIFF-format block, the way photos store them, into label/value rows.
const IFD0 = { 0x010F: 'Camera maker', 0x0110: 'Camera model', 0x0131: 'Software', 0x0132: 'Last changed', 0x013B: 'Artist', 0x8298: 'Copyright', 0x010E: 'Description', 0x0112: 'Orientation' };
const EXIF = { 0x9003: 'Taken on', 0x9004: 'Saved on', 0x9010: 'Time zone', 0x829A: 'Exposure', 0x829D: 'Aperture', 0x8827: 'ISO', 0x920A: 'Focal length', 0xA433: 'Lens maker', 0xA434: 'Lens', 0xA430: 'Camera owner', 0xA431: 'Camera serial number', 0xA435: 'Lens serial number', 0xA420: 'Unique image ID', 0x9286: 'Comment', 0x9209: 'Flash' };
const RISK = { 'Camera owner': 'high', 'Camera serial number': 'high', 'Lens serial number': 'high', 'Unique image ID': 'medium', 'Taken on': 'medium', 'Saved on': 'medium', 'Last changed': 'medium', 'Artist': 'high', 'Time zone': 'medium', 'Software': 'low' };
const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

export function readExif(view, base) {
  const le = view.getUint16(base) === 0x4949, u16 = o => view.getUint16(base + o, le), u32 = o => view.getUint32(base + o, le);
  const value = (type, count, at) => {
    const out = [];
    for (let i = 0; i < Math.min(count, type === 2 || type === 7 ? count : 8); i++) {
      const o = at + i * SIZE[type];
      if (type === 2 || type === 1 || type === 7) out.push(view.getUint8(base + o));
      else if (type === 3) out.push(u16(o));
      else if (type === 4) out.push(u32(o));
      else if (type === 9) out.push(view.getInt32(base + o, le));
      else if (type === 5) out.push(u32(o) / (u32(o + 4) || 1));
      else if (type === 10) out.push(view.getInt32(base + o, le) / (view.getInt32(base + o + 4, le) || 1));
    }
    if (type === 2) return String.fromCharCode(...out).replace(/\0+$/, '').trim();
    if (type === 7) return String.fromCharCode(...out.filter(c => c >= 32 && c < 127)).replace(/^(ASCII|UNICODE)\s*/, '').trim();
    return out;
  };
  const ifd = at => {
    const tags = {}, n = u16(at);
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12, tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      if (!SIZE[type]) continue;
      tags[tag] = value(type, count, count * SIZE[type] > 4 ? u32(e + 8) : e + 8);
    }
    return tags;
  };
  const rows = [], add = (label, v, risk = RISK[label] || '') => { if (v !== '' && v != null && !(Array.isArray(v) && !v.length)) rows.push({ label, value: String(v), risk }); };
  const fmt = (label, v) => {
    const n = Array.isArray(v) ? v[0] : v;
    if (label === 'Exposure') return n < 1 ? `1/${Math.round(1 / n)} s` : `${n} s`;
    if (label === 'Aperture') return `f/${+n.toFixed(1)}`;
    if (label === 'Focal length') return `${+n.toFixed(1)} mm`;
    if (label === 'Orientation') return ['', 'upright', 'mirrored', 'upside down', 'flipped', 'turned and mirrored', 'turned right', 'turned and mirrored', 'turned left'][n] || n;
    if (label === 'Flash') return n & 1 ? 'fired' : 'did not fire';
    // Cameras write dates as 2026:12:10 14:32:05; show them as 2026-12-10 14:32.
    if (typeof v === 'string' && /^\d{4}:\d\d:\d\d \d\d:\d\d/.test(v)) return v.slice(0, 16).replace(/^(\d{4}):(\d\d):/, '$1-$2-');
    return Array.isArray(v) ? v.join(', ') : v;
  };
  const t0 = ifd(u32(4));
  for (const [k, label] of Object.entries(IFD0)) if (t0[k] != null) add(label, fmt(label, t0[k]));
  if (t0[0x8769]) { const te = ifd(t0[0x8769][0]); for (const [k, label] of Object.entries(EXIF)) if (te[k] != null) add(label, fmt(label, te[k])); }
  if (t0[0x8825]) {
    const g = ifd(t0[0x8825][0]), deg = d => d && d[0] + d[1] / 60 + d[2] / 3600;
    const lat = deg(g[2]), lon = deg(g[4]);
    if (lat != null && lon != null && (lat || lon)) add('Location', `${((g[1] === 'S' ? -1 : 1) * lat).toFixed(5)}, ${((g[3] === 'W' ? -1 : 1) * lon).toFixed(5)}`, 'high');
    if (g[6]) add('Altitude', `${Math.round(g[6][0])} m${g[5] && g[5][0] === 1 ? ' below sea level' : ''}`, 'high');
    if (g[29]) add('GPS date', g[29], 'medium');
    if (g[17]) add('Facing', `${Math.round(g[17][0])} degrees`, 'medium');
  }
  return rows;
}
