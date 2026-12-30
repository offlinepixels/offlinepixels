// Before against after: whether the two may be compared, the change in percent, and one honest line for a listing.
import { LOWEST } from './shakeNumber.js';
const plain = text => (text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const RPM_APART = 50, SAME = 10;               // idle wanders a little; under 10 percent apart is called the same
const ROUGH_RPM_APART = 20, ROUGH_SAME = 20;   // where fast shake lands in the readings depends on the exact RPM
export const shown = run => run.number < LOWEST ? 'under ' + LOWEST : run.number.toFixed(1);

export function compareRuns(before, after) {
  const problems = [], rough = !!before.rough;
  if (before.id === after.id) problems.push('Pick two different measurements.');
  else if (before.at > after.at) problems.push('The one picked as before was made later than the one picked as after. Swap them.');
  if (plain(before.car) !== plain(after.car)) problems.push('The car names are different.');
  if (rough !== !!after.rough) problems.push('One is a rough guide and the other is a normal measurement. Those are measured too differently to compare.');
  else if (rough && (before.overlap || after.overlap)) problems.push('At this RPM two shakes of the engine mix in the readings, so the number can change by chance. Measure both again at a slightly different idle.');
  if (Math.abs(before.rpm - after.rpm) > (rough ? ROUGH_RPM_APART : RPM_APART)) problems.push(`The RPM is different: ${before.rpm} before, ${after.rpm} after. An engine shakes differently at another speed.`);
  if (before.gear !== after.gear) problems.push(`The gear is different: ${before.gear} before, ${after.gear} after.`);
  if (plain(before.spot) !== plain(after.spot)) problems.push(`The phone was in another place: ${before.spot || 'not noted'} before, ${after.spot || 'not noted'} after.`);
  if (before.cylinders !== after.cylinders) problems.push('The number of cylinders is different.');
  if (before.source !== after.source || Math.abs(before.rate / after.rate - 1) > 0.2) problems.push('The motion sensor worked in another way in the two measurements. Measure both again.');
  for (const [run, name] of [[before, 'before'], [after, 'after']]) if (run.moved) problems.push(`The phone moved during the ${name} measurement. Measure again.`);
  const weak = [before, after].map(run => run.number < LOWEST);
  if (weak[0] && weak[1]) problems.push('Both are too weak for this phone to measure, so there is no change to show.');
  if (problems.length) return { problems, change: '', listing: '', noListing: '' };

  // Worked out from the numbers as shown, so anyone can check it
  const [b, a] = [before, after].map((run, i) => weak[i] ? LOWEST : Number(run.number.toFixed(1)));
  const percent = (a - b) / b * 100, size = Math.abs(percent);
  const least = weak[0] || weak[1];
  const change = !least && size < (rough ? ROUGH_SAME : SAME) ? 'about the same'
    : least && size < 1 ? (weak[1] ? 'less' : 'more')
    : `${rough ? 'roughly ' : ''}${least ? 'at least ' : ''}${least ? Math.floor(size) : Math.round(size)}% ${percent < 0 ? 'less' : 'more'}`;
  if (rough) return { problems, change, listing: '', noListing: 'There is no listing text, because this engine shakes faster than the phone can count and the number is only a rough guide.' };
  const rpm = before.rpm === after.rpm ? before.rpm : `${Math.min(before.rpm, after.rpm)} to ${Math.max(before.rpm, after.rpm)}`;
  const uneven = [!before.steady && 'before', !after.steady && 'after'].filter(Boolean);
  return {
    problems, change, noListing: '',
    listing: `Engine shake at ${rpm} RPM in ${before.gear}, measured with the same phone in the same spot: ${shown(before)} before, ${shown(after)} after (${change}).` +
      (uneven.length ? ` The shake went up and down during the ${uneven.join(' and ')} measurement.` : '')
  };
}
