// Turns a night into a score out of 100, a name and a few plain reasons.
// The rule in one sentence, for the page to show:
export const SCORE_RULE = 'A silent night is 100, and every 1% of the night with snoring, talking or other sounds takes off 2 points.';

const HOUR = 3600000, MINUTE = 60000;
const NAMES = [[90, 'Very quiet night'], [75, 'Quiet night'], [55, 'Fairly quiet night'], [30, 'Noisy night'], [0, 'Very noisy night']];
const KINDS = [['snore', 'Snoring'], ['talk', 'Talking'], ['pet', 'Pets or outside sounds'], ['noise', 'Other sounds']];

export function nightScore(night, moments) {
  const start = night.start, end = Math.max(start, night.end ?? night.beat ?? start);
  const gaps = join((night.gaps || []).map(g => [g.from, g.to]), start, end), missed = total(gaps), heard = end - start - missed;
  const spans = label => moments.filter(m => !label || m.label === label).map(m => [m.at + (m.lead || 0) * 1000, m.at + m.length * 1000]);
  const kinds = KINDS.map(([label, word]) => ({ label, word, spans: join(spans(label), start, end) }));
  const minutes = Object.fromEntries([...kinds.map(k => [k.label, total(k.spans) / MINUTE]), ['heard', heard / MINUTE], ['missed', missed / MINUTE]]);

  const lines = [];
  for (const { label, word, spans } of kinds) {
    if (spans.length) lines.push(`${word} for ${duration(total(spans))}${when(spans, start, end)}`);
    else if (label === 'snore' && heard >= HOUR) lines.push('No snoring was heard');
  }
  if (missed >= MINUTE) lines.push(`The microphone was off for ${duration(missed)}, and that time is not counted`);
  if (heard < HOUR) {
    lines.push('Less than an hour was heard, so there is no score');
    return { score: null, name: 'Too short to score', lines, minutes };
  }
  const score = Math.round(Math.max(0, 100 - 200 * Math.min(1, total(join(spans(), start, end)) / heard)));
  return { score, name: NAMES.find(([from]) => score >= from)[1], lines, minutes };
}

// Overlapping stretches become one, cut to the night
function join(spans, start, end) {
  const out = [];
  for (const [a, b] of spans.map(([a, b]) => [Math.max(a, start), Math.min(b, end)]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0])) {
    if (out.length && a <= out.at(-1)[1]) out.at(-1)[1] = Math.max(out.at(-1)[1], b); else out.push([a, b]);
  }
  return out;
}
const total = spans => spans.reduce((sum, [a, b]) => sum + b - a, 0);

function duration(ms) {
  const all = Math.round(ms / MINUTE), h = Math.floor(all / 60), m = all % 60, some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (!all) return 'under a minute';
  return [h && some(h, 'hour'), m && some(m, 'minute')].filter(Boolean).join(' ');
}

// ", mostly after 3 AM" when at least 70% of it fell in less than half of the night
function when(spans, start, end) {
  const all = total(spans), after = t => total(join(spans, t, end)) / all, hours = [];
  if (all < MINUTE || spans.length < 3) return '';
  for (let t = new Date(start).setMinutes(0, 0, 0) + HOUR; t < end; t += HOUR) hours.push(t);
  const late = hours.filter(t => end - t < (end - start) / 2 && after(t) >= 0.7).at(-1);
  if (late) return `, mostly after ${clock(late)}`;
  const early = hours.find(t => t - start < (end - start) / 2 && 1 - after(t) >= 0.7);
  return early ? `, mostly before ${clock(early)}` : '';
}
function clock(t) {
  const h = new Date(t).getHours();
  return h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'AM' : 'PM'}`;
}
