// The start chirp passes through all 16 pitches, so it shows how each one arrives through this speaker, room, and
// microphone, echoes included, before the first beep is even heard. From that it works out what every beep will
// look like here, how loud it will be, and what echo it will leave in the next two.
import { BEND, FILLED, PITCHES, SWEEP } from './beeps.js';
import { RATE } from './resampleTo8k.js';
import { BLOCKS_PER_SECOND } from './toneBlocks.js';

const PER_BLOCK = RATE / BLOCKS_PER_SECOND, BEFORE = 8, STEP = 2.5, REACH = 60, JUST_BEFORE = 80, WIDE = 60 + BEND / 2;
const LONG = Math.round((SWEEP.seconds + SWEEP.rest) * BLOCKS_PER_SECOND) + BEFORE;
// The part of a beep's time that counts: the very start, where the last beep still echoes most, does not.
const CLEAN = [0.1, 1];
const FIRST_IDEA = 0.2;        // what the start chirp showed counts as much as this share of one clear beep
const climb = (SWEEP.to - SWEEP.from) / SWEEP.seconds;

// A sound in blocks, seen from one pitch. turns(t) is how many waves have passed after t seconds.
function inBlocks(blockCount, seconds, turns, pitch) {
  const out = new Float64Array(blockCount * 2);
  for (let n = 0; n < seconds * RATE; n++) {
    const t = n / RATE, turn = 2 * Math.PI * (turns(t) - pitch * t), b = Math.floor(n / PER_BLOCK);
    out[b * 2] += Math.sin(turn) / 2; out[b * 2 + 1] -= Math.cos(turn) / 2;
  }
  return out;
}

// For every pitch, the sums that turn the blocks around the start chirp into the blocks of a beep and its echo.
function makeMap(pitch, beepBlocks) {
  const span = beepBlocks * 3, pass = Math.round((pitch - SWEEP.from) / climb * BLOCKS_PER_SECOND);
  const first = Math.max(0, pass + BEFORE - 9 - Math.round(BEND / 2 / climb * BLOCKS_PER_SECOND)), last = Math.min(LONG, first + REACH), used = last - first;
  const chirp = inBlocks(LONG, SWEEP.seconds, t => (SWEEP.from + climb / 2 * t) * t, pitch);
  const seconds = beepBlocks / BLOCKS_PER_SECOND * FILLED;
  const beep = inBlocks(beepBlocks, seconds, t => (pitch - BEND / 2 + BEND / 2 * t / seconds) * t, pitch);
  const map = new Float32Array(span * used * 2);
  for (let off = -WIDE; off <= WIDE; off += STEP) {
    const at = (list, from, to, shift) => {
      let re = 0, im = 0;
      for (let b = from; b < to; b++) {
        const turn = 2 * Math.PI * off * (b - shift + 0.5) / BLOCKS_PER_SECOND, c = Math.cos(turn), s = Math.sin(turn);
        re += list[b * 2] * c + list[b * 2 + 1] * s; im += list[b * 2 + 1] * c - list[b * 2] * s;
      }
      return [re, im];
    };
    const [sRe, sIm] = at(chirp, Math.max(0, first - BEFORE), last - BEFORE, 0), [bRe, bIm] = at(beep, 0, beepBlocks, 0);
    // Soft ends of the band, so nothing rings
    const soft = Math.min(1, (WIDE - Math.abs(off) + STEP) / 20) * STEP / BLOCKS_PER_SECOND / (sRe * sRe + sIm * sIm);
    const qRe = (bRe * sRe + bIm * sIm) * soft, qIm = (bIm * sRe - bRe * sIm) * soft;
    // The turn only depends on how far apart the two blocks are
    const apart = first - BEFORE + used - 1, cos = new Float64Array(span + used), sin = new Float64Array(span + used);
    for (let d = 0; d < span + used; d++) { const turn = 2 * Math.PI * off * (d - apart) / BLOCKS_PER_SECOND; cos[d] = Math.cos(turn); sin[d] = Math.sin(turn); }
    for (let t = 0; t < span; t++) {
      for (let b = 0; b < used; b++) {
        const c = cos[t - b + used - 1], s = sin[t - b + used - 1];
        map[(t * used + b) * 2] += qRe * c - qIm * s; map[(t * used + b) * 2 + 1] += qRe * s + qIm * c;
      }
    }
  }
  return { first, used, map, beep };
}

// Fills in one pitch of a room from its beep with echoes (beeps) and the cleaned up look of the beep (looks).
function fit({ shapes, loud, echo, beeps, looks: all }, k) {
  const beep = beeps[k], looks = all[k], beepBlocks = looks.length / 2;
  let size = 1e-20;
  const from = beepBlocks * CLEAN[0], to = beepBlocks * CLEAN[1];
  for (let t = 0; t < beepBlocks; t++) {
    const soft = Math.max(0, Math.min(1, (t + 0.5 - from) / (beepBlocks * 0.15), (to - t - 0.5) / (beepBlocks * 0.1)));
    shapes[(t * 16 + k) * 2] = looks[t * 2] * soft; shapes[(t * 16 + k) * 2 + 1] = -looks[t * 2 + 1] * soft;
    size += (looks[t * 2] ** 2 + looks[t * 2 + 1] ** 2) * soft * soft;
  }
  const seen = [0, 0, 0, 0, 0, 0];
  for (let t = 0; t < beepBlocks; t++) {
    const at = (t * 16 + k) * 2, x = shapes[at] /= Math.sqrt(size), y = shapes[at + 1] /= Math.sqrt(size);
    for (let slot = 0; slot < 3; slot++) {
      const re = beep[(t + slot * beepBlocks) * 2], im = beep[(t + slot * beepBlocks) * 2 + 1];
      seen[slot * 2] += x * re - y * im; seen[slot * 2 + 1] += x * im + y * re;
    }
  }
  loud[k] = seen[0] ** 2 + seen[1] ** 2 + 1e-12;
  for (const i of [0, 2]) {
    echo[k * 4 + i] = (seen[i + 2] * seen[0] + seen[i + 3] * seen[1]) / loud[k];
    echo[k * 4 + i + 1] = (seen[i + 3] * seen[0] - seen[i + 2] * seen[1]) / loud[k];
  }
}

const mapsFor = {};     // worked out once

// Gives learnRoom(blocks, at): { shapes, loud, echo, blur }. shapes: per pitch, the weights that pick out its beep.
// loud: expected strength per pitch. echo: per pitch, the next slot's wave divided by the own slot's, for one and two
// slots later. blur: how much noise there is in these compared to a beep.
export function roomLearner(beepBlocks) {
  const maps = mapsFor[beepBlocks] ??= PITCHES.map(pitch => makeMap(pitch, beepBlocks)), span = beepBlocks * 3;
  const blur = maps.map(({ used, map, beep }) => {
    let noise = 0, size = 0;
    for (const v of beep) size += v * v;
    for (let b = 0; b < used; b++) {
      let re = 0, im = 0;
      for (let t = 0; t < beepBlocks; t++) {
        const x = map[(t * used + b) * 2], y = map[(t * used + b) * 2 + 1];
        re += beep[t * 2] * x + beep[t * 2 + 1] * y; im += beep[t * 2] * y - beep[t * 2 + 1] * x;
      }
      noise += re * re + im * im;
    }
    return noise / size;
  });
  // How much of the noise in the start chirp's blocks ends up in the blocks of a beep
  const spread = maps.map(({ used, map }) => map.subarray(0, beepBlocks * used * 2).reduce((a, v) => a + v * v, 0));
  return (blocks, at) => {
    const heard = blocks.pieces(Math.round(at / PER_BLOCK) - BEFORE, LONG), before = blocks.pieces(Math.round(at / PER_BLOCK) - JUST_BEFORE - 2, JUST_BEFORE);
    const room = { shapes: new Float32Array(beepBlocks * 32), loud: new Float64Array(16), echo: new Float64Array(64), blur: Float64Array.from(blur), beeps: [], looks: [] };
    for (let k = 0; k < 16; k++) {
      const { first, used, map } = maps[k], beep = new Float64Array(span * 2);
      for (let t = 0; t < span; t++) {
        let re = 0, im = 0;
        for (let b = 0; b < used; b++) {
          const x = heard[((first + b) * 16 + k) * 2], y = heard[((first + b) * 16 + k) * 2 + 1], mx = map[(t * used + b) * 2], my = map[(t * used + b) * 2 + 1];
          re += x * mx - y * my; im += x * my + y * mx;
        }
        beep[t * 2] = re; beep[t * 2 + 1] = im;
      }
      // In noise the finer details are not to be trusted: they are pulled towards a plain beep, as far as the noise asks
      const plain = maps[k].beep, quiet = [];
      for (let b = 0; b < JUST_BEFORE; b++) quiet.push(before[(b * 16 + k) * 2] ** 2 + before[(b * 16 + k) * 2 + 1] ** 2);
      quiet.sort((a, b) => a - b);
      const noise = quiet[JUST_BEFORE >> 1] / 0.693 * spread[k];
      let aRe = 0, aIm = 0, whole = 0, left = 1e-20;
      for (let t = 0; t < beepBlocks; t++) {
        const x = plain[t * 2], y = plain[t * 2 + 1];
        aRe += beep[t * 2] * x + beep[t * 2 + 1] * y; aIm += beep[t * 2 + 1] * x - beep[t * 2] * y; whole += x * x + y * y;
      }
      aRe /= whole; aIm /= whole;
      for (let t = 0; t < beepBlocks; t++) left += (beep[t * 2] - aRe * plain[t * 2] + aIm * plain[t * 2 + 1]) ** 2 + (beep[t * 2 + 1] - aRe * plain[t * 2 + 1] - aIm * plain[t * 2]) ** 2;
      const keep = Math.max(0, 1 - noise / left);
      const looks = new Float64Array(beepBlocks * 2);
      for (let t = 0; t < beepBlocks; t++) {
        const x = aRe * plain[t * 2] - aIm * plain[t * 2 + 1], y = aRe * plain[t * 2 + 1] + aIm * plain[t * 2];
        looks[t * 2] = x + keep * (beep[t * 2] - x); looks[t * 2 + 1] = y + keep * (beep[t * 2 + 1] - y);
      }
      room.beeps[k] = beep; room.looks[k] = looks;
      fit(room, k);
    }
    return room;
  };
}

// Beeps heard clearly show the room better than the start chirp did. Gives a new room in which every pitch looks like
// the average of its good beeps. firsts: the first block of every beep; pick: its pitch; good: 1 when it was clear.
export function relearnRoom(room, blocks, firsts, pick, good) {
  const beepBlocks = room.shapes.length / 32;
  const next = { ...room, shapes: new Float32Array(room.shapes.length), loud: new Float64Array(16), echo: new Float64Array(64), looks: [] };
  for (let k = 0; k < 16; k++) {
    const old = room.looks[k], sum = old.map(v => v * FIRST_IDEA), size = old.reduce((a, v) => a + v * v, 1e-20);
    let weight = FIRST_IDEA;
    firsts.forEach((first, s) => {
      if (pick[s] !== k || !good[s]) return;
      const piece = blocks.pieces(first, beepBlocks);
      let re = 0, im = 0;
      for (let t = 0; t < beepBlocks; t++) {
        const x = piece[(t * 16 + k) * 2], y = piece[(t * 16 + k) * 2 + 1];
        re += x * old[t * 2] + y * old[t * 2 + 1]; im += y * old[t * 2] - x * old[t * 2 + 1];
      }
      // Turned into step with the others before adding
      const long = Math.hypot(re, im) + 1e-20;
      re /= long; im /= long;
      for (let t = 0; t < beepBlocks; t++) {
        const x = piece[(t * 16 + k) * 2], y = piece[(t * 16 + k) * 2 + 1];
        sum[t * 2] += x * re + y * im; sum[t * 2 + 1] += y * re - x * im;
      }
      weight++;
    });
    next.looks[k] = sum.map(v => v / weight);
    fit(next, k);
  }
  return next;
}
