// Turns packed bytes into sound: the rising start chirp, then two beeps per byte, high half first.
import { BEEP_SECONDS, BEND, FILLED, PITCHES, QUIET, SWEEP } from './beeps.js';

const EDGE = 0.008, LOUD = 0.9;

// Seconds the sound lasts.
export function chirpSeconds(bytes, beepSeconds = BEEP_SECONDS) {
  return QUIET.before + SWEEP.seconds + SWEEP.rest + bytes.length * 2 * beepSeconds + QUIET.after;
}

export function makeChirp(bytes, rate, beepSeconds = BEEP_SECONDS) {
  const out = new Float32Array(Math.ceil(chirpSeconds(bytes, beepSeconds) * rate));
  // Adds one sound with soft edges, so nothing clicks. turns(t) is how many waves have passed after t seconds.
  const add = (start, seconds, turns) => {
    const last = Math.min(out.length - 1, Math.floor((start + seconds) * rate));
    for (let i = Math.ceil(start * rate); i <= last; i++) {
      const t = i / rate - start, edge = Math.min(1, t / EDGE, (seconds - t) / EDGE);
      out[i] += LOUD * (0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, edge))) * Math.sin(2 * Math.PI * turns(t));
    }
  };
  const climb = (SWEEP.to - SWEEP.from) / SWEEP.seconds / 2;
  add(QUIET.before, SWEEP.seconds, t => (SWEEP.from + climb * t) * t);
  let at = QUIET.before + SWEEP.seconds + SWEEP.rest;
  const sounds = beepSeconds * FILLED;
  for (const byte of bytes) {
    for (const half of [byte >> 4, byte & 15]) {
      add(at, sounds, t => (PITCHES[half] - BEND / 2 + BEND / 2 * t / sounds) * t);
      at += beepSeconds;
    }
  }
  return out;
}
