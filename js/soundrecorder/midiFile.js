// Writes notes into a standard MIDI file that any music app opens.
// One track per part, so a music app keeps drums and bass apart
export function midiFile(bpm, parts) {
  const PPQ = 480, ticks = seconds => Math.round(seconds * bpm / 60 * PPQ);
  const number = (value, bytes) => Array.from({ length: bytes }, (_, i) => (value >>> 8 * (bytes - 1 - i)) & 255);
  const delta = value => {
    const out = [value & 127];
    while (value >>= 7) out.unshift((value & 127) | 128);
    return out;
  };
  const tracks = parts.map(({ channel, program, notes }, part) => {
    const events = [], track = part ? [] : [0, 0xff, 0x51, 3, ...number(Math.round(6e7 / bpm), 3), 0, 0xff, 0x58, 4, 4, 2, 24, 8];
    for (const n of notes) {
      const start = ticks(n.time), end = Math.max(start + 10, ticks(n.time + n.length));
      events.push([start, 1, [0x90 | channel, n.note, Math.round(50 + 77 * n.level)]], [end, 0, [0x80 | channel, n.note, 0]]);
    }
    events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (program !== undefined) track.push(0, 0xc0 | channel, program);
    let now = 0;
    for (const [tick, , bytes] of events) { track.push(...delta(tick - now), ...bytes); now = tick; }
    track.push(0, 0xff, 0x2f, 0);
    return [0x4d, 0x54, 0x72, 0x6b, ...number(track.length, 4), ...track];
  });
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, ...number(6, 4), ...number(tracks.length > 1 ? 1 : 0, 2),
    ...number(tracks.length, 2), ...number(PPQ, 2), ...tracks.flat()]);
}
