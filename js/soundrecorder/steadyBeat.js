// Finds the beat somebody keeps repeating and what every round of it has in common, so it can be played back the same each time.
// People drift, rush, and miss a sound now and then; the rounds vote on what belongs in the beat.
// Returns { size, rounds, bpm, hits: [{ step, drum, level, time, ... }] }, steps being sixteenths, or null when nothing repeats.
const SIZES = [8, 16, 32, 12, 24, 64, 48], SURE = 0.65;

export function steadyBeat(hits, bpm) {
  if (hits.length < 6) return null;
  const { steps, tempo } = follow(hits, 15 / bpm), placed = hits.map((hit, i) => ({ hit, step: steps[i] }));
  const last = steps.at(-1);
  let best = null;
  for (const size of SIZES) {
    if (last + 1 < size * 1.75) continue;
    const found = agree(placed, size, last);
    // A longer beat has to explain clearly more: two different halves, not just chance
    if (found.score >= SURE && (!best || (found.score > best.score + 0.02 && 1 - found.score < 0.82 * (1 - best.score)))) best = { ...found, size };
  }
  if (!best || !best.hits.length) return null;
  // Whole bars, so a loop and a layer line up
  let rounds = best.rounds;
  while (rounds * best.size % 16) rounds++;
  return { size: best.size, rounds, bpm: tempo, hits: best.hits };
}

// Sixteenth position of every hit, going along with small changes of speed
function follow(hits, sixteenth) {
  let at = hits[0].time, step = 0, length = sixteenth;
  const steps = hits.map(({ time }, i) => {
    if (!i) return 0;
    const raw = (time - at) / length, cost = k => (raw - k) ** 2 + ((step + k) % 2 ? 0.06 : 0);   // off-beat sixteenths are rarer
    let k = Math.max(0, Math.floor(raw));
    if (cost(k + 1) < cost(k)) k++;
    const off = time - (at + k * length);
    at += k * length + off * 0.5;
    if (k) length = Math.min(sixteenth * 1.08, Math.max(sixteenth * 0.92, length + 0.08 * off / k));
    return step += k;
  });
  const n = hits.length, ms = steps.reduce((a, b) => a + b) / n, mt = hits.reduce((a, h) => a + h.time, 0) / n;
  const spread = steps.reduce((a, k) => a + (k - ms) ** 2, 0);
  const slope = spread ? steps.reduce((a, k, i) => a + (k - ms) * (hits[i].time - mt), 0) / spread : sixteenth;
  return { steps, tempo: Math.round(150 / slope) / 10 };
}

// Lays the rounds over each other. A round may start a step or two early or late, when somebody took a breath.
function agree(placed, size, last) {
  const round = start => placed.filter(p => p.step >= start && p.step < start + size).map(p => ({ ...p, slot: p.step - start }));
  const alike = (a, b, reach = size) => {
    const x = a.filter(p => p.slot < reach), y = b.filter(p => p.slot < reach);
    if (!x.length || !y.length) return 0;
    let same = 0;
    for (const p of x) { const q = y.filter(v => v.slot === p.slot); if (q.length) same += q.some(v => v.hit.drum === p.hit.drum) ? 1 : 0.6; }
    return 2 * same / (x.length + y.length);
  };
  // How much the rounds are like each other. Not like the vote, which always looks a bit like everyone
  const match = rounds => {
    let sum = 0, pairs = 0;
    rounds.forEach((a, i) => rounds.slice(i + 1).forEach(b => { sum += alike(a.hits, b.hits, Math.min(a.reach, b.reach)); pairs++; }));
    return pairs ? sum / pairs : 0;
  };
  const lay = model => {
    const rounds = [];
    for (let start = 0; start <= last;) {
      const reach = Math.min(size, last - start + 1);
      let pick = { score: -1 };
      for (const move of [0, -1, 1, -2, 2]) {
        if (start + move < 0) continue;
        const hits = round(start + move), score = alike(hits, model, reach) - 0.05 * Math.abs(move);
        if (score > pick.score) pick = { score, hits, start: start + move, reach };
      }
      rounds.push(pick);
      start = pick.start + size;
    }
    return rounds;
  };
  // The most typical round is a first guess; after voting, everything is laid out again over the result
  const starts = Array.from({ length: Math.max(1, Math.floor((last + 1) / size)) }, (_, i) => round(i * size));
  const typical = a => starts.reduce((sum, b) => sum + alike(a, b), 0);
  let model = starts.reduce((a, b) => typical(b) > typical(a) ? b : a), rounds, hits;
  for (let turn = 0; turn < 3; turn++) {
    rounds = lay(model);
    hits = vote(rounds, size);
    model = hits.map(h => ({ slot: h.step, hit: h }));
  }
  // Starts where the person started, not in a gap
  const begin = -rounds[0].start, first = hits.length ? Math.min(...hits.map(h => (h.step - begin + size) % size)) + begin : 0;
  hits = hits.map(h => ({ ...h, step: (h.step - first + 2 * size) % size })).sort((a, b) => a.step - b.step);
  const whole = rounds.filter(r => r.reach >= size * 0.6);
  return { hits, rounds: Math.max(1, Math.round((last + 1) / size)), score: match(whole) };
}

function vote(rounds, size) {
  const result = [];
  for (let step = 0; step < size; step++) {
    const covering = rounds.filter(r => r.reach > step).length, here = rounds.flatMap(r => r.reach > step ? r.hits.filter(p => p.slot === step).slice(0, 1) : []);
    const fixed = here.filter(p => p.hit.fixed);
    if (!here.length || (!fixed.length && here.length < covering * 0.5)) continue;
    // A name given by hand counts more than any number of guesses
    const count = {};
    for (const { hit } of fixed.length ? fixed : here) count[hit.drum] = (count[hit.drum] || 0) + 1;
    const drum = Object.keys(count).reduce((a, b) => count[b] > count[a] ? b : a);
    const said = here.filter(p => p.hit.drum === drum).map(p => p.hit).sort((a, b) => a.level - b.level);
    if (drum !== 'none') result.push({ ...said[said.length >> 1], step });   // one typical sound stands for all of them
  }
  return result;
}
