// The rules both phones share: which pitches, how long each beep lasts, and the rising start chirp.

// 16 pitches from 1,062.5 to 2,937.5 Hz. They sit so that the overtones a small speaker adds
// (twice and three times the pitch) always fall halfway between two pitches, never on one.
export const PITCHES = Array.from({ length: 16 }, (_, i) => 1062.5 + 125 * i);

// One beep every 0.1 seconds. Both phones must use the same number.
export const BEEP_SECONDS = 0.1;
export const FILLED = 0.9;     // the share of that time that sounds; the rest is a gap

// How far each beep bends upward around its pitch, in Hz. In a room, echoes can cancel one exact pitch almost
// completely at the spot where the phone lies. A beep that bends a little never disappears whole.
export const BEND = 80;

// The start chirp: a smooth climb no voice, tune, or beep makes. Then a short rest so its echo dies down.
export const SWEEP = { from: 900, to: 3200, seconds: 0.5, rest: 0.1 };

// Quiet before the start chirp (speakers often swallow the first moment) and after the last beep.
export const QUIET = { before: 0.1, after: 0.15 };

export const MAX_CONTENT = 200;                              // bytes of text in one message
export const EXTRA_BYTES = 4;                                // kind, length, and the two check bytes
export const KINDS = ['text', 'wifi', 'contact', 'link'];    // sent as 1, 2, 3, 4
