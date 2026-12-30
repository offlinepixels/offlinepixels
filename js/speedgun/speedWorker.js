// Works out a pass away from the page, so the live picture never stutters. Gets { samples, celsius }, answers with the verdict.
import { measurePass } from './measurePass.js';
import { judgePass } from './judgePass.js';

onmessage = ({ data: { samples, celsius } }) => {
  try {
    const found = measurePass(samples, 16000, celsius), verdict = judgePass(found);
    if (verdict.ok) {
      const { at, d, base, points } = found.fit;
      Object.assign(verdict, { side: d, c: found.c, points: points.map(p => [p.t - at, p.y - base]) });
    }
    postMessage({ verdict });
  } catch (err) { console.error(err); postMessage({ verdict: { ok: false, why: 'unclear' } }); }
};
