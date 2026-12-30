// Decides which pitch each beep was. Works on a whole message at once, so it can first learn how loud each
// pitch comes through this speaker, room, and microphone, how noisy each pitch is, and how long echoes last.
import { MAX_CONTENT, SWEEP } from './beeps.js';
import { relearnRoom } from './learnRoom.js';
import { RATE } from './resampleTo8k.js';
import { BLOCKS_PER_SECOND } from './toneBlocks.js';

const PER_BLOCK = RATE / BLOCKS_PER_SECOND, FIRST = (SWEEP.seconds + SWEEP.rest) * RATE;
const STRAY = 0.004;        // the chance left open for a sound that fits no rule, such as a voice
const LEFT = 0.05;           // the share of an echo that taking it away still leaves
const TRUST = 2;             // the start chirp's word on loudness counts as much as this many beeps
const CLEAR = 2.5;           // a choice this far ahead of the next best is taken as certain
const DRIFTS = [-0.0006, -0.0004, -0.0002, 0, 0.0002, 0.0004, 0.0006], SHIFTS = [-2, -1, 0, 1, 2];

// The first block of a beep, for a clock that runs a little fast or slow (drift) and a start a little off (shift).
const blockOf = (at, slot, beepBlocks, { drift, shift }) => Math.round((at + FIRST) / PER_BLOCK + slot * beepBlocks * (1 + drift) + shift);

// Finds the timing at which the beeps fill their time slots best.
function findTiming(blocks, at, count, beepBlocks, shapes) {
  const row = new Float32Array(32);
  const skip = Math.max(1, Math.floor(count / 130));
  const fit = timing => {
    let sum = 0;
    for (let s = 0; s < count; s += skip) {
      blocks.measure(blockOf(at, s, beepBlocks, timing), shapes, row, 0);
      let top = 0;
      for (let k = 0; k < 32; k += 2) top = Math.max(top, row[k] ** 2 + row[k + 1] ** 2);
      sum += Math.sqrt(top);
    }
    return sum;
  };
  let best = { drift: 0, shift: 0 }, top = fit(best) * 1.002;
  const attempt = timing => { const f = fit(timing); if (f > top) { top = f; best = timing; } };
  if (count > 40) for (const drift of DRIFTS) attempt({ drift, shift: 0 });
  for (const shift of SHIFTS) attempt({ drift: best.drift, shift });
  return best;
}

// The wave of the 16 pitches in every beep, with one extra row in front for the moment before the first.
function measureBeeps(blocks, at, count, beepBlocks, timing, shapes) {
  const waves = new Float32Array((count + 1) * 32);
  for (let s = 0; s <= count; s++) blocks.measure(blockOf(at, s - 1, beepBlocks, timing), shapes, waves, s * 32);
  return waves;
}

// An echo of a beep always follows it in the same way, in step with it. The start chirp gives a first idea of it, and
// every time the pitch is heard makes it better, so the echo in the next two beeps can be worked out and taken away.
// Writes the strength that is left to power, and how much echo may still be in there to echo.
function takeEchoAway(waves, count, pick, tail, noise, room, power, echo) {
  echo.fill(0);
  for (let i = 0; i < power.length; i++) power[i] = waves[i * 2] ** 2 + waves[i * 2 + 1] ** 2;
  for (const back of [1, 2]) {
    for (let k = 0; k < 16; k++) {
      const first = room.loud[k] / room.blur[k], usual = tail ** back + 1e-6;
      let re = first * room.echo[k * 4 + back * 2 - 2], im = first * room.echo[k * 4 + back * 2 - 1], size = first + noise[k] / usual;
      const each = [];
      for (let s = back; s <= count; s++) {
        if (pick[s - back] !== k || (back === 2 && pick[s - 1] === k)) continue;
        const a = (s * 16 + k) * 2, b = a - back * 32, own = pick[s] === k ? 0 : 1;
        const r = own * (waves[a] * waves[b] + waves[a + 1] * waves[b + 1]), i = own * (waves[a + 1] * waves[b] - waves[a] * waves[b + 1]);
        const p = waves[b] ** 2 + waves[b + 1] ** 2;
        each.push([a, b, r, i, own * p, p]);
        re += r; im += i; size += own * p;
      }
      // Each beep's echo is worked out from the other beeps only, or a real beep could be taken for an echo
      for (const [a, b, r, i, own, before] of each) {
        const d = size - own, x = (re - r) / d, y = (im - i) / d;
        const left = waves[a] - x * waves[b] + y * waves[b + 1], right = waves[a + 1] - x * waves[b + 1] - y * waves[b];
        power[a >> 1] = left * left + right * right;
        echo[a >> 1] = before * (noise[k] / d + LEFT * (x * x + y * y));
      }
    }
  }
}

// How well each pitch fits each beep, as a score per pitch: above 0 speaks for it, below 0 against it.
// room is what the start chirp taught (learnRoom.js).
function scoreBeeps(waves, count, room) {
  const score = new Float32Array(count * 16), pick = new Uint8Array(count + 1).fill(255);
  const power = new Float32Array((count + 1) * 16), echo = new Float32Array((count + 1) * 16);
  const loud = new Float64Array(16), noise = new Float64Array(16), rest = new Float64Array(count + 1), strongest = [];
  let tail = 0.05;
  for (let i = 0; i < power.length; i++) power[i] = waves[i * 2] ** 2 + waves[i * 2 + 1] ** 2;
  for (let s = 0; s <= count; s++) {
    // The middle of the other pitches: how noisy this moment is
    const sorted = [...power.subarray(s * 16, s * 16 + 16)].sort((a, b) => a - b);
    rest[s] = (sorted[6] + sorted[7] + sorted[8]) / 3 * 1.4 + 1e-12;
    if (s) strongest.push(sorted[15]);
    for (let k = 0; s && k < 16; k++) echo[s * 16 + k] = tail * power[s * 16 - 16 + k];
  }
  strongest.sort((a, b) => a - b);
  const usual = strongest[strongest.length >> 1] + 1e-12;
  noise.fill([...rest].sort((a, b) => a - b)[count >> 1]);
  // How far the start chirp can be trusted about each pitch depends on the noise
  const first = room.loud.map((l, k) => {
    const sure = l / (room.blur[k] * noise[k]);
    return (sure * Math.log(Math.max(l - room.blur[k] * noise[k], l * 0.1)) + Math.log(usual)) / (sure + 1);
  });
  for (let k = 0; k < 16; k++) loud[k] = Math.exp(first[k]);
  for (let round = 0; round < 5; round++) {
    if (round) {
      const up = new Float64Array(16), ups = new Float64Array(16), down = new Float64Array(16), downs = new Float64Array(16);
      let left = 0.05 * 2, lefts = 2;
      for (let s = 1; s <= count; s++) {
        for (let k = 0; k < 16; k++) {
          const at = s * 16 + k, p = waves[at * 2] ** 2 + waves[at * 2 + 1] ** 2;
          if (pick[s] === k) { up[k] += Math.log(p + 1e-12); ups[k]++; }
          else if (pick[s - 1] === k) { left += Math.min(1, Math.max(0, p - noise[k]) / (waves[at * 2 - 32] ** 2 + waves[at * 2 - 31] ** 2 + 1e-12)); lefts++; }
          else { down[k] += Math.min(power[at], usual); downs[k]++; }
        }
      }
      tail = left / lefts;
      for (let k = 0; k < 16; k++) {
        loud[k] = Math.exp((up[k] + TRUST * first[k]) / (ups[k] + TRUST));
        noise[k] = (down[k] + 2 * noise[k]) / (downs[k] + 2) + 1e-12;
      }
      takeEchoAway(waves, count, pick, tail, noise, room, power, echo);
    }
    for (let s = 1; s <= count; s++) {
      let top = 0;
      for (let k = 0; k < 16; k++) {
        const at = s * 16 + k, off = 0.35 * noise[k] + 0.65 * rest[s] + echo[at] + usual * 1e-4;
        const spread = 0.4 + 2 * off / loud[k] + (round < 2 ? 0.3 : 0), far = Math.log((power[at] + 1e-13) / (loud[k] + off)), u = power[at] / off;
        const on = 0.4 * Math.exp(-far * far / (2 * spread)) / Math.sqrt(spread);
        score[at - 16] = Math.log((on + STRAY) / (u * Math.exp(-u) + STRAY));
        if (score[at - 16] > score[s * 16 - 16 + top]) top = k;
      }
      pick[s] = top;
    }
  }
  return score;
}

// Every message starts with a kind (1 to 4) and a length (1 to 200), which leaves few choices for the first beeps.
const allowed = (slot, k, before) => slot === 0 ? k === 0 : slot === 1 ? k >= 1 && k <= 4
  : slot === 2 ? k <= MAX_CONTENT >> 4 : slot !== 3 || ((before << 4 | k) >= 1 && (before << 4 | k) <= MAX_CONTENT);

// The best pitch of every beep, and how clear the choice was: its score ahead of the next best.
function pickBeeps(score) {
  const pick = new Uint8Array(score.length / 16), clear = new Float32Array(pick.length);
  for (let s = 0; s < pick.length; s++) {
    let top = -1, next = -Infinity;
    for (let k = 0; k < 16; k++) if (allowed(s, k, pick[s - 1]) && (top < 0 || score[s * 16 + k] > score[s * 16 + top])) top = k;
    for (let k = 0; k < 16; k++) if (k !== top) next = Math.max(next, score[s * 16 + k]);
    pick[s] = top; clear[s] = score[s * 16 + top] - next;
  }
  return { pick, clear };
}

// Joins picks into bytes, two beeps each. sure: how clear the picks were on average.
export function joinBeeps(score) {
  const { pick, clear } = pickBeeps(score);
  return { bytes: Uint8Array.from({ length: pick.length >> 1 }, (_, i) => pick[i * 2] << 4 | pick[i * 2 + 1]), sure: clear.reduce((a, b) => a + b, 0) / clear.length, clear };
}

// Reads the first count beeps of a message that began at sample at. The clear ones then teach it more about the
// room, and the unclear ones are judged again.
export function readBeeps(blocks, at, count, beepBlocks, room) {
  const timing = findTiming(blocks, at, count, beepBlocks, room.shapes);
  const score = scoreBeeps(measureBeeps(blocks, at, count, beepBlocks, timing, room.shapes), count, room);
  const firsts = Array.from({ length: count }, (_, s) => blockOf(at, s, beepBlocks, timing));
  for (let round = 0; round < 2; round++) {
    const { pick, clear } = pickBeeps(score), good = clear.map(c => c > CLEAR ? 1 : 0);
    const better = relearnRoom(room, blocks, firsts, pick, good);
    const again = scoreBeeps(measureBeeps(blocks, at, count, beepBlocks, timing, better.shapes), count, better);
    for (let i = 0; i < score.length; i++) if (!good[i >> 4]) score[i] = again[i];
  }
  return score;
}
