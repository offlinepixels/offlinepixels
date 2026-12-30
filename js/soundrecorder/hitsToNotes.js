// For drum-like sounds played on an instrument: a hummed one keeps its pitch, the others get a low note each, so the rhythm turns into a riff.
const NOTES = { kick: 40, bass: 40, huh: 47, snare: 52, click: 55, hat: 59, open: 64 };   // E minor, fits a guitar

export function hitsToNotes(hits) {
  const used = hits.filter(h => h.drum !== 'none');
  return used.map((h, i) => ({
    midi: h.drum === 'bass' && h.midi ? h.midi : NOTES[h.drum], time: h.time, level: h.level,
    length: Math.max(0.1, Math.min(h.length || 0.4, (used[i + 1]?.time ?? Infinity) - h.time))
  }));
}
