// Turns a whistled tune into drums: its low notes are the kick, the middle ones the snare, the high ones the closed hat.
export function notesToHits(notes) {
  if (!notes.length) return [];
  const pitches = notes.map(n => n.midi), low = Math.min(...pitches), spread = Math.max(...pitches) - low;
  return notes.map(({ time, level, length, midi }) => {
    const height = spread < 2 ? 0 : (midi - low) / spread;   // one single pitch is all kick
    return { time, level, length, midi, drum: height < 0.34 ? 'kick' : height < 0.67 ? 'snare' : 'hat' };
  });
}
