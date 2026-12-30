// Listens to a stream of sound and gives back every message chirped in it. No page, no microphone: it only gets samples.
import { BEEP_SECONDS, EXTRA_BYTES, SWEEP } from './beeps.js';
import { crc16 } from './crc16.js';
import { findSweep } from './findSweep.js';
import { roomLearner } from './learnRoom.js';
import { joinBeeps, readBeeps } from './readBeeps.js';
import { RATE, resampleTo8k } from './resampleTo8k.js';
import { BLOCKS_PER_SECOND, toneBlocks } from './toneBlocks.js';

const LEAST_MATCH = 0.16;      // how alike a sound must be to the start chirp to be looked at
// How clear the first beeps must be, on average, to say a message has started: less after a good start chirp
const needed = (match, beeps) => match > 0.35 ? (beeps > 4 ? 1.5 : 3) : beeps > 4 ? 3 : 4.5;
const RELIABLE = 4.3, WEAK = 1, WEAK_SHARE = 0.15;   // a message is only given out when its beeps were this clear
const CHECKS = [4, 12, 24, 48, 96, 192];     // after this many beeps the kind and length are read again
const GONE = 10;               // this many beeps missing in a row: the sender stopped
const REMEMBER = 180;          // seconds a message that failed is kept to help its replay
const nothing = () => {};
const loudness = power => Math.min(1, Math.max(0, (10 * Math.log10(power + 1e-12) + 70) / 60));

// push(samples): mono sound, any length. onStart: a message began. onProgress: 0 to 1. Then either onMessage with bytes
// that passed the check, ready for unpackMessage, or onMiss. debug is for tests only.
export function hearChirp({ rate, onStart = nothing, onProgress = nothing, onMessage = nothing, onMiss = nothing, beepSeconds = BEEP_SECONDS, debug = nothing }) {
  const convert = resampleTo8k(rate), beepBlocks = Math.round(beepSeconds * BLOCKS_PER_SECOND), learnRoom = roomLearner(beepBlocks);
  let blocks, sweeps, heard, shown, missed, now = 0, steady = 0, sum = 0, summed = 0;

  function reset() {
    blocks = toneBlocks(); heard = []; shown = null; missed = null;
    sweeps = findSweep({ least: LEAST_MATCH, onSweep });
  }

  // A much weaker likeness while a message is arriving is only a pattern in its beeps
  function onSweep({ at, match }) {
    if (!shown || match > shown.match * 0.6) heard.push({ at, match, room: null, seen: 0, read: 0, need: 0, faint: 0, usual: 0, done: 0, told: false });
  }
  reset();

  const slotAt = (m, beep) => m.at / RATE * BLOCKS_PER_SECOND + (SWEEP.seconds + SWEEP.rest) * BLOCKS_PER_SECOND + beep * beepBlocks;
  const endOf = (m, beeps) => slotAt(m, beeps * 1.0006) + 3;
  const row = new Float32Array(32);

  function drop(m) {
    heard = heard.filter(other => other !== m);
    // A start chirp this clear was a real one, even if nothing could be made of what followed
    if (!m.told && m.match > 0.5 && !shown) show(m);
    if (shown === m) { shown = null; onMiss(); }
  }

  function show(m) {
    // A newer message takes over from an older one, once
    if (m.told) return;
    m.told = true;
    if (shown && shown.at > m.at) return;
    shown = m; onStart(); onProgress(0);
  }

  // Looks at one beep: is anything there?
  function watch(m) {
    blocks.measure(Math.round(slotAt(m, m.seen)), m.room.shapes, row, 0);
    let top = 0, all = 1e-12;
    for (let k = 0; k < 32; k += 2) { const p = row[k] ** 2 + row[k + 1] ** 2; all += p; if (p > top) top = p; }
    m.seen++;
    if (top / all < 0.35 || top < m.usual * 0.02) m.faint++;
    else { m.faint = 0; m.usual += (top - m.usual) / Math.min(m.seen, 10); }
  }

  // Follows one possible message as far as the sound goes.
  function follow(m) {
    while (heard.includes(m) && blocks.count() >= endOf(m, m.seen + 1)) {
      m.room ??= learnRoom(blocks, m.at);
      watch(m);
      if (m.faint >= GONE) return drop(m);
      if (shown === m && m.need) { m.done = Math.max(m.done, Math.min(1, m.seen / m.need)); onProgress(m.done); }
      if (m.seen === CHECKS[m.read]) {
        m.read++;
        const { bytes, sure } = joinBeeps(readBeeps(blocks, m.at, m.seen, beepBlocks, m.room));
        debug('header', { ...m, bytes, sure });
        if (sure > needed(m.match, m.seen)) show(m);
        else if (m.read > 1 && !m.told) return drop(m);
        m.need = (bytes[1] + EXTRA_BYTES) * 2;
      }
      if (m.need && m.seen >= m.need) return finish(m);
    }
  }

  function finish(m) {
    // Only as many beeps as its own length says. If a second look at the length says otherwise, go by that.
    let score;
    for (let turn = 0; ; turn++) {
      score = readBeeps(blocks, m.at, m.need, beepBlocks, m.room);
      const need = (joinBeeps(score).bytes[1] + EXTRA_BYTES) * 2;
      if (need === m.need || turn === 2) break;
      m.need = need;
      if (need > m.seen) return;
    }
    if (accept(m, score)) return;
    // A replay of a message that failed: together the two may be clear enough
    if (missed?.score.length === score.length && m.at - missed.at < REMEMBER * RATE && accept(m, score.map((v, i) => v + missed.score[i]))) return;
    if (shown === m) missed = { score, at: m.at };
    drop(m);
  }

  function accept(m, score) {
    const { bytes, sure, clear } = joinBeeps(score), end = bytes.length - 2;
    const right = bytes[1] + EXTRA_BYTES === bytes.length && crc16(bytes, end) === (bytes[end] << 8 | bytes[end + 1]);
    debug('decoded', { ...m, bytes, sure, clear, right });
    // The check number alone would let one in 65,536 garbled messages through. Garbled ones are also unclear.
    if (!right || sure < RELIABLE || clear.filter(c => c < WEAK).length > clear.length * WEAK_SHARE) return false;
    // Anything else that seemed to start before this message ended was part of it
    const until = slotAt(m, m.need) / BLOCKS_PER_SECOND * RATE;
    heard = heard.filter(other => other !== m && other.at > until - 0.2 * RATE);
    if (!heard.includes(shown)) { if (!shown) onStart(); shown = null; }
    missed = null;
    onProgress(1); onMessage(bytes);
    return true;
  }

  return {
    push(chunk) {
      const samples = convert(chunk);
      for (const v of samples) {
        sum += v * v;
        if (++summed === 400) {
          const power = sum / 400;
          now = Math.max(power, now * 0.6);
          steady = steady ? Math.max(1e-10, steady * (power > steady ? 1.02 : 0.9)) : power;
          sum = summed = 0;
        }
      }
      blocks.add(samples);
      sweeps(samples);
      for (const m of [...heard]) if (heard.includes(m)) follow(m);
    },
    level: () => loudness(now),        // how loud it is now, 0 to 1
    room: () => loudness(steady),      // how loud the room stays between sounds, 0 to 1
    reset,                             // forget anything half heard, for example after sending
  };
}
