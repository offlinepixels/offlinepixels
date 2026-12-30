// Compares nights with each other: the last week, snore streaks, and how nights with a tag scored next to nights without it. Kept apart from the page so it can be tested in Node.
export const LITTLE_SNORING = 10;   // minutes: a night under this counts as one with little snoring
export const ENOUGH_HEARD = 180;    // minutes: a shorter recording cannot say that a night had little snoring
export const ENOUGH_NIGHTS = 3;     // scored nights needed both with and without a tag

const pad = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isNumber = n => typeof n === 'number' && Number.isFinite(n);

// The date a night belongs to, as 2026-12-28. Before 5 in the morning is still the evening before.
export function nightDate(at) {
  const d = new Date(at);
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 5 ? 1 : 0), 12));
}

// One entry per date, newest first. Two recordings in one night (stopped at 2 and started again) count as one night:
// the longest one with a score gives the score, while snoring, heard time and tags are taken together. A night still running is left out.
function byDate(nights) {
  const dates = new Map();
  for (const night of nights || []) {
    if (!night || !isNumber(night.start) || !isNumber(night.end)) continue;
    const date = nightDate(night.start);
    if (!dates.has(date)) dates.set(date, []);
    dates.get(date).push(night);
  }
  return [...dates].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([date, all]) => {
    const minutes = (night, name) => (isNumber(night.summary?.minutes?.[name]) ? night.summary.minutes[name] : null);
    const total = name => all.reduce((sum, night) => (minutes(night, name) === null ? sum : (sum || 0) + minutes(night, name)), null);
    const long = night => minutes(night, 'heard') ?? (night.end - night.start) / 60000;
    const night = [...all].sort((a, b) => isNumber(b.summary?.score) - isNumber(a.summary?.score) || long(b) - long(a) || b.start - a.start)[0];
    const asked = all.filter(n => Array.isArray(n.tags));
    return {
      date, night, recordings: all.length,
      score: isNumber(night.summary?.score) ? night.summary.score : null,
      snore: total('snore'), heard: total('heard'),
      tags: asked.length ? asked.flatMap(n => n.tags).filter(t => typeof t === 'string' && t.trim()).map(t => t.trim()) : null,
    };
  });
}

// Recorded nights in a row with little snoring: { count, best }. count runs up to the newest night, best is the longest ever.
// Dates without a recording, and recordings too short to tell, neither add to a streak nor end it.
export function streak(nights) {
  let run = 0, best = 0, count = null;
  for (const { snore, heard } of byDate(nights)) {
    if (snore === null) continue;
    if (Math.round(snore) >= LITTLE_SNORING) { count ??= run; run = 0; }
    else if (heard !== null && heard >= ENOUGH_HEARD) best = Math.max(best, ++run);
  }
  return { count: count ?? run, best };
}

// [{ tag, withScore, withoutScore, nightsWith, nightsWithout }], the biggest difference first. Only tags with enough scored nights on both sides.
// Upper and lower case are the same tag. Nights saved without a tag list were never asked, so they count on neither side.
export function compareTags(nights) {
  const scored = byDate(nights).filter(n => n.score !== null && n.tags);
  const names = new Map();
  for (const { tags } of scored) for (const tag of tags) if (!names.has(tag.toLowerCase())) names.set(tag.toLowerCase(), tag);
  const mean = list => Math.round(list.reduce((sum, n) => sum + n.score, 0) / list.length);
  const found = [];
  for (const [key, tag] of names) {
    const has = n => n.tags.some(t => t.toLowerCase() === key);
    const on = scored.filter(has), off = scored.filter(n => !has(n));
    if (on.length < ENOUGH_NIGHTS || off.length < ENOUGH_NIGHTS) continue;
    found.push({ tag, withScore: mean(on), withoutScore: mean(off), nightsWith: on.length, nightsWithout: off.length });
  }
  const gap = f => Math.abs(f.withScore - f.withoutScore), least = f => Math.min(f.nightsWith, f.nightsWithout);
  return found.sort((a, b) => gap(b) - gap(a) || least(b) - least(a) || a.tag.localeCompare(b.tag));
}

// Seven dates in a row ending with the newest recorded night, newest first; [] when there is no finished night.
// Each is { date, at (noon that day, for writing the date), night (null when nothing was recorded), score, name, snore, recordings }.
export function week(nights) {
  const dates = byDate(nights);
  if (!dates.length) return [];
  const [y, m, d] = dates[0].date.split('-').map(Number);
  return Array.from({ length: 7 }, (_, i) => {
    const noon = new Date(y, m - 1, d - i, 12), date = dayKey(noon);   // by calendar day, since a day with a clock change is not 24 hours
    const found = dates.find(n => n.date === date);
    return {
      date, at: noon.getTime(), night: found?.night || null, score: found?.score ?? null,
      name: found?.score == null ? '' : found.night.summary.name || '', snore: found?.snore ?? null, recordings: found?.recordings || 0,
    };
  });
}
