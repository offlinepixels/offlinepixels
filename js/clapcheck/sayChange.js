// Writes the before and after of one room in plain words. It says what the visitor changed, never that the change did it.
import { compareBand } from './compareChecks.js';
import { sayTime } from './sayTime.js';

export function sayChange(before, after) {
  const title = after.change ? `After: ${after.change}` : 'Before and after';
  if (before.mic !== after.mic || before.processed !== after.processed) return { title, main: 'These two checks used different microphones or settings, so they cannot be compared. Check again with the same phone.', parts: [] };
  const { percent, way } = compareBand(before.middle, after.middle);
  const main = way === 'same' ? `About the same. Ring time was ${sayTime(before.middle.time)} before and is ${sayTime(after.middle.time)} now. That is too close to call a change.`
    : `Ring time ${way} ${percent}%, from ${sayTime(before.middle.time).replace(' seconds', '')} to ${sayTime(after.middle.time)}.`;
  const parts = [['Low', before.low, after.low], ['High', before.high, after.high]].map(([name, a, b]) => {
    const c = compareBand(a, b, name === 'Low' ? 0.25 : 0.1);
    return `${name} sounds: ${!c ? 'not enough to compare' : c.way === 'same' ? 'about the same' : `${c.way} ${c.percent}%`}.`;
  });
  return { title, main, way, percent, parts };
}
