// Finds the drum-like hits in a recording and says which drum each one sounds like.
import { fft } from './fft.js';
import { quantile } from './quantile.js';
import { trackPitch } from './trackPitch.js';
import { inPieces } from './inPieces.js';

const OPEN_HAT_SECONDS = 0.13;

// A hit is a sudden rise across the spectrum. Each is labelled by where its energy sits.
export const findHits = (recording, tuning) => inPieces(recording, piece => hitsIn(piece, tuning));

function hitsIn({ samples, rate }, { sensitivity, gate = 0, kickTop, hatFrom }) {
  const strict = 2 ** ((5 - sensitivity) / 2);   // 1 in the middle, higher ignores more
  const size = 1024, hop = 256, bins = size / 2, count = Math.floor((samples.length - size) / hop);
  const re = new Float64Array(size), im = new Float64Array(size), frames = [], power = [];
  if (count < 3) return [];
  let top = 1e-9;
  for (let f = 0; f < count; f++) {
    for (let i = 0; i < size; i++) {
      re[i] = samples[f * hop + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)); im[i] = 0;
    }
    fft(re, im);
    const mag = new Float32Array(bins);
    let sum = 0;
    for (let i = 1; i < bins; i++) { mag[i] = Math.hypot(re[i], im[i]); sum += mag[i] ** 2; if (mag[i] > top) top = mag[i]; }
    frames.push(mag); power.push(sum);
  }
  // Steady background (fans, hum) per pitch, so it does not sway the labels
  const floor = new Float64Array(bins);
  for (let i = 1; i < bins; i++) floor[i] = quantile(frames.filter((_, f) => f % 8 === 0).map(m => m[i] ** 2), 0.2);
  const rise = frames.map((mag, f) => {
    if (f < 2) return 0;
    let sum = 0;
    for (let i = 1; i < bins; i++) {
      // Low pitches span few FFT bins, so they get more weight; otherwise hiss drowns out kicks
      sum += Math.max(0, Math.log1p(100 * mag[i] / top) - Math.log1p(100 * frames[f - 2][i] / top)) / (i + 4);
    }
    return sum;
  });
  const middle = quantile(rise, 0.5), limit = middle + 0.2 * strict * (quantile(rise, 0.99) - middle);
  const quiet = quantile(power, 0.1), loudest = power.reduce((a, b) => Math.max(a, b));
  const near = Math.round(0.035 * rate / hop), hold = Math.round(0.05 * rate / hop);
  let hits = [];
  for (let f = 2; f < count; f++) {
    if (rise[f] < limit || rise.slice(Math.max(0, f - near), f + near + 1).some(v => v > rise[f])) continue;
    const time = (f * hop + size * 0.6) / rate;
    if (hits.length && time - hits.at(-1).time < 0.07) continue;
    const peak = Math.max(...power.slice(f, f + hold));
    if (peak < quiet * 10 * strict || peak < loudest * 3e-4 * strict ** 2) continue;
    let low = 0, mid = 0, all = 1e-12;
    for (const mag of frames.slice(f, f + hold)) {
      for (let i = 1; i < bins; i++) {
        const e = Math.max(0, mag[i] ** 2 - 2 * floor[i]), hz = i * rate / size;
        all += e;
        if (hz < kickTop) low += e;
        else if (hz < hatFrom) mid += e;
      }
    }
    // Low thump: kick. Crack with a body in the middle: snare. Only hiss: hat.
    const drum = low / all > 0.5 ? 'kick' : (low + mid) / all > 0.2 ? 'snare' : 'hat';
    hits.push({ time, frame: f, drum, low: low / all, level: Math.sqrt(peak / loudest) });
  }
  // Energy of one frame between two pitches
  const band = (f, from, to) => {
    let sum = 0;
    for (let i = Math.max(1, Math.ceil(from * size / rate)); i < Math.min(bins, to * size / rate); i++) sum += frames[f][i] ** 2;
    return sum;
  };
  const range = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i).filter(f => f >= 0 && f < count);
  // A voice wobbles while it sounds, which can look like new hits. A real one follows a dip,
  // gets much louder, or brings new hiss.
  const joined = [];
  for (const hit of hits) {
    const last = joined.at(-1), f = hit.frame, before = range(f - near, f - 1), after = range(f, f + near);
    if (last) {
      const low = Math.min(...before.map(k => power[k])), high = Math.max(...after.map(k => power[k]));
      const hissBefore = Math.min(...before.map(k => band(k, hatFrom, 20000))), hissAfter = Math.max(...after.map(k => band(k, hatFrom, 20000)));
      const hiss = hissAfter > 4 * hissBefore && hissAfter > high * 0.05;
      const growing = hit.time - last.time < 0.13 && low > Math.max(quiet * 10, high * 0.01);
      if (!hiss && (high < 2.5 * low || growing)) { last.level = Math.max(last.level, hit.level); continue; }
    }
    joined.push(hit);
  }
  hits = joined;
  // Noise gate: breaths and mouth clicks are far weaker than the real hits.
  // Compared with the loudest hits, so a crowd of clicks does not lower the bar.
  if (hits.length) {
    const loud = quantile(hits.map(h => h.level), 0.95);
    hits = hits.filter(h => h.level >= loud * gate / 100);
  }
  // Voice: a closed-mouth "mmm" stays low all through and is a bass note; "huh" opens up after its start.
  // A sound that starts with a deep thump, like "bam", stays a kick.
  // A tongue click: one hollow knock in the middle pitches, gone within about 40 ms, with hardly any hiss or thump
  const isClick = f => {
    const body = range(f, f + Math.round(0.03 * rate / hop)), top = Math.max(...body.map(k => power[k])), peak = body.find(k => power[k] === top);
    const later = Math.max(...range(peak + Math.round(0.045 * rate / hop), peak + Math.round(0.07 * rate / hop)).map(k => power[k]), 0);
    const all = band(peak, 0, 20000) + 1e-12;
    return later < top * 0.02 && band(peak, 500, 3500) > all * 0.75 && band(peak, hatFrom, 20000) < all * 0.15;
  };
  hits.forEach((hit, n) => {
    const { low, frame } = hit;
    delete hit.low;
    if (isClick(frame)) hit.drum = 'click';
    hit.print = soundPrint(k => k < Math.min(count, hits[n + 1]?.frame ?? count) ? frames[k] : null, frame, floor, rate / size, rate / hop);
    const until = Math.min(hits[n + 1]?.time ?? Infinity, hit.time + 1.5);
    const voice = heldVoice({ samples, rate }, hit.time, until);
    if (!voice) return;
    Object.assign(hit, { midi: voice.midi, length: voice.length });
    const body = range(frame + hold, Math.min(count, frame + Math.max(hold + 1, Math.round(voice.length * rate / hop))));
    const total = body.reduce((sum, f) => sum + power[f], 1e-12);
    const share = (from, to) => body.reduce((sum, f) => sum + band(f, from, to), 0) / total;
    // A throat kick is low and voiced too, but it dies away at once; a hummed note is held
    if (voice.length >= 0.16 && voice.held > 0.5 && share(0, 600) > 0.93) hit.drum = 'bass';
    else if (voice.length >= 0.09 && low < 0.8 && share(300, 3500) > 0.55 && share(hatFrom, 20000) < 0.2) hit.drum = 'huh';
    else if (voice.length >= 0.16 && share(0, 600) > 0.93) hit.drum = 'kick';
  });
  // A hiss that rings on is an open hat. Its length counts only up to the next hit.
  hits.forEach((hit, n) => {
    const { frame } = hit;
    delete hit.frame;
    if (hit.drum !== 'hat') return;
    const end = Math.min(count, n + 1 < hits.length ? hits[n + 1].frame ?? count : count);
    const top = Math.max(...power.slice(frame, frame + hold));
    let f = frame;
    while (f < end && (f < frame + hold / 2 || power[f] > Math.max(top * 0.1, quiet * 3))) f++;
    if ((f - frame) * hop / rate > OPEN_HAT_SECONDS) hit.drum = 'open';
  });
  return hits;
}

// What a hit sounds like, as a short list of numbers: loudness in 14 pitch bands during four moments,
// in dB below its own loudest one, so a loud and a soft "huh" look the same.
const PRINT_MOMENTS = [0, 0.04, 0.09, 0.16, 0.26], PRINT_BANDS = 14, PRINT_FLOOR = -36;

function soundPrint(frameAt, from, floor, binHz, frameRate) {
  const edges = Array.from({ length: PRINT_BANDS + 1 }, (_, i) => 60 * (12000 / 60) ** (i / PRINT_BANDS) / binHz);
  const levels = [];
  for (let m = 0; m < PRINT_MOMENTS.length - 1; m++) {
    const first = from + Math.round(PRINT_MOMENTS[m] * frameRate), last = from + Math.round(PRINT_MOMENTS[m + 1] * frameRate);
    for (let b = 0; b < PRINT_BANDS; b++) {
      let sum = 0;
      const low = Math.round(edges[b]), high = Math.max(low + 1, Math.round(edges[b + 1]));
      for (let f = first; f < last; f++) {
        const mag = frameAt(f);
        for (let i = low; mag && i < high; i++) sum += Math.max(0, mag[i] ** 2 - 2 * floor[i]);
      }
      levels.push(sum / (last - first));
    }
  }
  const top = Math.max(...levels, 1e-12);
  return levels.map(v => Math.round(Math.max(PRINT_FLOOR, 10 * Math.log10(v / top + 1e-12))));
}

// The pitch and length of a voiced sound, or null when it is not one
function heldVoice({ samples, rate }, from, until) {
  const start = Math.round((from + 0.01) * rate), end = Math.round((until + 0.05) * rate);
  const { frames, step } = trackPitch({ samples: samples.subarray(start, end), rate });
  const most = Math.max(1, Math.floor((until - from - 0.01) / step)), used = frames.slice(0, most);
  const top = Math.max(...used.map(f => f.level), 0);
  let n = used.findIndex((f, i) => i > 4 && f.level < top * 0.25);
  if (n < 0) n = used.length;
  const pitches = used.slice(0, n).map(f => f.pitch).filter(p => p !== null);
  if (n < 5 || pitches.length < n * 0.6) return null;
  const middle = used.slice(Math.floor(n / 3), Math.ceil(n * 2 / 3)).map(f => f.level);
  return { midi: Math.round(quantile(pitches, 0.5)), length: n * step, held: quantile(middle, 0.5) / top };
}
