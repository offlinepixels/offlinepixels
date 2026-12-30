// Says what a saved moment sounds like: snoring, talking, a pet or outside, or other noise. Learns from labels fixed by hand.
// The first guess is a small fixed sum over the description from momentPrint.js; a close enough learned sound beats it.
import { momentPrint } from './momentPrint.js';
import { MEAN, SCALE, PARTS, VOTES } from './soundWeights.js';

export const LABELS = Object.keys(VOTES);   // snore, talk, noise, pet
const KEPT = 30;            // learned sounds per label, newest first
const SAME_SOUND = 0.5;     // average difference below which two descriptions count as the same sound

const weigh = (row, values) => values.reduce((sum, v, i) => sum + v * row[i], row[values.length]);

// samples: the whole clip, with the quiet before it. Returns { label, print, gasp, lively }.
export function sortMoment(samples, rate, learned = []) {
  const heard = momentPrint(samples, rate);
  if (!heard) return { label: 'noise', print: [], gasp: false, lively: 0 };
  const print = heard.raw.map((v, i) => Math.round(Math.max(-3, Math.min(3, (v - MEAN[i]) / SCALE[i])) * 100) / 100);
  const parts = PARTS.map(row => Math.tanh(weigh(row, print)));
  let label = LABELS.reduce((best, l) => weigh(VOTES[l], parts) > weigh(VOTES[best], parts) ? l : best);
  let nearest = SAME_SOUND;
  for (const sound of learned) {
    if (sound.print?.length !== print.length) continue;   // made by an older version of this page
    const apart = Math.sqrt(print.reduce((sum, v, i) => sum + (v - sound.print[i]) ** 2, 0) / print.length);
    if (apart < nearest) { nearest = apart; label = sound.label; }
  }
  return { label, print, gasp: startsWithGasp(heard), lively: liveliness(heard) };
}

// Remembers a moment whose label was set by hand. Descriptions from an older version teach nothing and are dropped.
// Fixing the same moment again replaces what it taught.
export function learnFrom(learned, moment, label) {
  const from = `${moment.night} ${moment.at}`, list = learned.filter(sound => sound.from !== from && sound.print?.length === MEAN.length);
  if (moment.print?.length === MEAN.length && LABELS.includes(label)) list.unshift({ label, print: moment.print, from });
  return list.filter((sound, i) => list.slice(0, i).filter(s => s.label === sound.label).length < KEPT);
}

// A sudden sharp intake after quiet, and then snoring: at half its loudness within a tenth of a second, over within 0.8 s,
// and clearly breathier than the snores after it in the same clip, because some people's plain snores start just as sharply.
// On real recordings this marks about a third of gasps. A cough or sneeze often passes too, so breathFlag.js needs many.
function startsWithGasp({ sounds, power, bands, step }) {
  const loudest = Math.max(...power), second = Math.round(1 / step);
  const smooth = f => ((power[f - 1] || 0) + power[f] + (power[f + 1] || 0)) / 3;
  const bursts = sounds.map(({ from, to }) => {
    let top = 0, all = 0, hiss = 0;
    for (let f = from; f < to; f++) {
      top = Math.max(top, smooth(f));
      all += power[f];
      for (let b = 11; b < bands.length; b++) hiss += bands[b][f];   // above about 900 hertz
    }
    return { from, to, top, all, hiss };
  });
  const n = bursts.findIndex(s => s.top > loudest * 0.15 && (s.to - s.from) * step >= 0.1);   // skips a rustle before it
  if (n < 0) return false;
  const { from, to, top, all, hiss } = bursts[n], later = bursts.slice(n + 1).filter(s => (s.from - to) * step > 0.2 && s.top > loudest * 0.1);
  const laterAll = later.reduce((sum, s) => sum + s.all, 0), laterHiss = later.reduce((sum, s) => sum + s.hiss, 0);
  if (!laterAll || from < second || (to - from) * step > 0.8 || hiss < all * 0.05 || hiss / all < 1.5 * (laterHiss / laterAll + 0.005)) return false;
  let loud = 0, rise = from;
  for (let f = from - second; f < from; f++) if (power[f] >= loudest * 0.05) loud++;
  while (smooth(rise) < top * 0.5) rise++;
  return loud < second * 0.05 && (rise - from) * step <= 0.1;
}

// How lively talking is, 0 to 1: a voice that goes up and down, moves fast, and has many syllables
function liveliness({ range, moves, sounds, step }) {
  const part = (v, most) => Math.min(1, v / most), seconds = Math.max(1, (sounds.at(-1).to - sounds[0].from) * step);
  return Math.round((0.45 * part(range, 14) + 0.25 * part(moves, 0.8) + 0.3 * part(sounds.length / seconds, 3)) * 100) / 100;
}
