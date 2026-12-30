// Decides whether a measured pass is good enough to show a number. Every check must agree; saying nothing beats being wrong.
// Gives { ok, speed, give (both in meters per second), drop (share), why } where why names the first thing that did not fit.
export function judgePass(m) {
  const no = why => ({ ok: false, why });
  if (m.reason === 'short') return no('short');
  if (m.reason === 'quiet') return no('quiet');
  if (!m.fit) return no('unclear');
  const { fit, drifting, rough, loud, bands, c } = m, v = fit.v, turn = fit.d / v;   // turn: seconds to cover the side distance

  // Clear tones that dropped, far beyond what chance and steady sounds give
  if (rough.score < 8 || rough.score < 1.5 * rough.chance && !(rough.score > 18 && rough.score > 1.25 * rough.chance)) return no('unclear');
  if (fit.noise > Math.min(0.006, 0.13 * v / c) || 2 * fit.error > 0.12 * v) return no('unclear');
  if (v < 4.5 || v > 45 || fit.d < 0.7 || fit.d > 45) return no('unclear');

  // It came, went by, and left
  if (fit.first < 0.88 || fit.last > -0.88) return no('halfway');

  // One car at a steady speed: no second peak or extra loudness, no stretch that went its own way, no climbing engine
  if (loud.second > 0.35 || m.extra > 0.11) return no('mixed');
  const climb = Math.abs(drifting.v - v) / v;
  if (fit.share < 0.7 || fit.astray > 0.7 || climb > 0.16) return no('unsteady');

  // The loudness must tell the same story: loudest as it goes by, and louder for longer when it is slow or far
  const width = loud.width / Math.hypot(turn, 0.2);
  if (Math.abs(fit.at - loud.at) > 0.2 + 0.5 * turn || width < 0.75 || width > 1.9) return no('mixed');

  // Low and high tones must give the same speed. With only one clear band, everything else has to fit closely.
  const good = bands.filter(b => b.noise < 0.005 && b.share > 0.65 && b.match > 0.55);
  const apart = good.length > 1 ? Math.max(...good.map(b => Math.abs(b.v - v))) / v : 0;
  if (apart > 0.13) return no('unsteady');
  const alone = good.length < 2;
  if (alone && (climb > 0.1 || width < 0.85 || width > 1.6 || fit.share < 0.75 || fit.match < 0.5)) return no('unclear');

  const give = Math.max(0.9, (alone ? 0.1 : 0.07) * v, 2 * fit.error, apart * v * 0.6, climb * v * 0.5);
  return { ok: true, speed: v, give, drop: 1 - (1 - v / c) / (1 + v / c), alone };
}
