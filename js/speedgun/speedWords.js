// Every number and sentence the page says about a pass, in whole numbers and plain words.
const FACTOR = { mph: 2.23694, kmh: 3.6 };
export const UNITS = { mph: 'mph', kmh: 'km/h' };
export const toUnit = (speed, unit) => Math.round(speed * FACTOR[unit]);
export const giveOf = (give, unit) => Math.max(unit === 'mph' ? 2 : 3, Math.ceil(give * FACTOR[unit]));
export const toDegrees = (celsius, unit) => Math.round(unit === 'mph' ? celsius * 1.8 + 32 : celsius);
export const toCelsius = (degrees, unit) => unit === 'mph' ? (degrees - 32) / 1.8 : degrees;

const WHY = {
  quiet: 'It was too quiet to follow. Motorcycles and trucks are the easiest.',
  short: 'It went by too soon after you started. Wait for the next one.',
  unclear: 'There was no clear note to follow, only hiss or noise. Many quiet cars sound like that. Motorcycles and trucks are the easiest.',
  halfway: 'It never quite went by, so there was no full drop to measure.',
  mixed: 'Something else got in the way, like a second car, or wind on the microphone.',
  unsteady: 'The pitch did not drop the way it does at one steady speed. The driver may have changed gear, sped up, or slowed down, or two cars went by.'
};
export const missWords = why => WHY[why] || WHY.unclear;

export function howWords({ drop, speed, alone }, celsius, unit) {
  const air = Number.isFinite(celsius) ? `In air at ${toDegrees(celsius, unit)} degrees` : 'In mild air';
  return `Its pitch fell by about ${Math.round(drop * 100)} percent as it went by. ${air}, a car has to go about ${toUnit(speed, unit)} ${UNITS[unit]} to do that. ` +
    (alone ? 'Only one clear note was heard, so the give or take is wider.' : 'Low and high notes agreed, and it was loudest at the right moment.');
}

export function offWords(shown, give, real, unit) {
  const off = shown - real, size = Math.abs(Math.round(off));
  if (!size) return 'Spot on.';
  return `The page was ${size} ${UNITS[unit]} too ${off > 0 ? 'high' : 'low'}, about ${Math.max(1, Math.round(Math.abs(off) / real * 100))} percent. That is ${size <= give ? 'inside' : 'outside'} its give or take.`;
}
