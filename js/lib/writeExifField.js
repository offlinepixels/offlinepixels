// Sets one photo detail in an EXIF model from what was typed in its box, or removes it when text is null. Throws a plain message when the text cannot be used.
const rat = (x, den = 10000) => [Math.round(x * den), den];
const dms = x => { const d = Math.floor(x), m = Math.floor((x - d) * 60), s = ((x - d) * 60 - m) * 60; return [[d, 1], [m, 1], rat(s, 100)]; };

export function writeExifField(model, f, text) {
  if (f.k === 'location') {
    for (const t of [0, 1, 2, 3, 4]) model.gps.delete(t);
    if (text == null) return;
    const m = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) throw new Error('Type the location as latitude, longitude, for example 48.8584, 2.2945');
    const lat = +m[1], lon = +m[2];
    model.gps.set(0, { type: 1, value: Uint8Array.of(2, 3, 0, 0) });
    model.gps.set(1, { type: 2, value: lat < 0 ? 'S' : 'N' }); model.gps.set(2, { type: 5, value: dms(Math.abs(lat)) });
    model.gps.set(3, { type: 2, value: lon < 0 ? 'W' : 'E' }); model.gps.set(4, { type: 5, value: dms(Math.abs(lon)) });
    return;
  }
  if (f.k === 'altitude') {
    model.gps.delete(5); model.gps.delete(6);
    if (text == null) return;
    const a = +text; if (!Number.isFinite(a)) throw new Error('Type the altitude in meters, for example 35');
    model.gps.set(5, { type: 1, value: Uint8Array.of(a < 0 ? 1 : 0) }); model.gps.set(6, { type: 5, value: [rat(Math.abs(a), 100)] });
    return;
  }
  const m = model[f.ifd];
  if (text == null) { m.delete(f.tag); return; }
  if (f.k === 'comment') { const t = new TextEncoder().encode(text); const b = new Uint8Array(8 + t.length); b.set([65, 83, 67, 73, 73, 0, 0, 0]); b.set(t, 8); m.set(f.tag, { type: 7, value: b }); return; }
  if (f.edit === 'date') {
    const d = text.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?/);
    if (!d) throw new Error('Pick a date and time');
    m.set(f.tag, { type: 2, value: `${d[1]}:${d[2]}:${d[3]} ${d[4]}:${d[5]}:${d[6] || '00'}` });
    return;
  }
  m.set(f.tag, { type: 2, value: text });
}
