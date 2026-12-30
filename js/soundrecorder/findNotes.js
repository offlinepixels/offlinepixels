// Turns a hummed recording into notes.
import { quantile } from './quantile.js';
import { trackPitch } from './trackPitch.js';

export function findNotes(recording) {
  const { frames, step, lead } = trackPitch(recording);
  const loud = quantile(frames.map(f => f.level), 0.95), hushed = quantile(frames.map(f => f.level), 0.05);
  const gate = Math.max(loud * 0.08, Math.min(hushed * 3, loud * 0.4));
  const voiced = frames.map(f => f.pitch !== null && f.level > gate);
  // A 5-frame median removes single-frame octave slips
  const pitch = frames.map((f, i) => {
    const near = [];
    for (let k = Math.max(0, i - 2); k <= Math.min(frames.length - 1, i + 2); k++) if (voiced[k]) near.push(frames[k].pitch);
    return voiced[i] ? quantile(near, 0.5) : null;
  });
  // People hum between the piano keys: find how far off, and shift the whole tune by it
  let sx = 0, sy = 0;
  pitch.forEach(p => { if (p !== null) { sx += Math.cos(2 * Math.PI * p); sy += Math.sin(2 * Math.PI * p); } });
  const drift = Math.atan2(sy, sx) / (2 * Math.PI);
  const notes = [];
  let from = -1, away = 0, gap = 0, top = 0, dipped = false;
  const close = end => {
    if (from >= 0 && (end - from) * step >= 0.09) {
      const inside = pitch.slice(from, end).filter(p => p !== null);
      notes.push({
        midi: Math.round(quantile(inside, 0.5) - drift), time: from * step + lead, length: (end - from) * step,
        level: Math.min(1, Math.max(...frames.slice(from, end).map(f => f.level)) / loud)
      });
    }
    from = -1; away = gap = top = 0; dipped = false;
  };
  for (let i = 0; i < frames.length; i++) {
    if (pitch[i] === null) { if (from >= 0 && ++gap >= 4) close(i - 3); continue; }
    gap = 0;
    if (from < 0) { from = i; top = frames[i].level; continue; }
    const center = quantile(pitch.slice(from, i).filter(p => p !== null).slice(-30), 0.5);
    away = Math.abs(pitch[i] - center) > 0.65 ? away + 1 : 0;
    if (away >= 5) { const start = i - 4; close(start); from = start; top = frames[i].level; continue; }
    // "mm-mm" on one pitch: the sound dips, then comes back
    const level = frames[i].level;
    if (dipped && level > top * 0.75) { close(i); from = i; top = level; continue; }
    if (level < top * 0.45) dipped = true;
    if (!dipped) top = Math.max(top, level);
  }
  close(frames.length);
  return notes;
}
