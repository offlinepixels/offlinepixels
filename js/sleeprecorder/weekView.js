// Builds the week view: seven dates with score and snoring, the snore streak, and what the tags show. It only says what was measured and on how many nights, never why.
import { week, streak, compareTags, LITTLE_SNORING, ENOUGH_NIGHTS } from './nightHabits.js';
import { READY_TAGS } from './bedTags.js';

const SAME = 3;   // points: a smaller difference is called about the same
const day = (at, options) => new Date(at).toLocaleDateString('en', options);

function make(name, props = {}, ...inside) {
  const el = Object.assign(document.createElement(name), props);
  el.append(...inside);
  return el;
}

function snoring(minutes) {
  if (minutes === null) return '';
  if (minutes <= 0) return 'No snoring heard';
  if (minutes < 1) return 'Under 1 min of snoring';
  const all = Math.round(minutes), hours = Math.floor(all / 60);
  return `${[hours && `${hours} h`, all % 60 && `${all % 60} min`].filter(Boolean).join(' ')} of snoring`;
}

function row(entry, onOpen) {
  const date = make('span', { className: 'zz-weekday' }, make('b', { textContent: day(entry.at, { weekday: 'short' }) }), ' ', day(entry.at, { month: 'short', day: 'numeric' }));
  if (!entry.night) return make('li', {}, make('div', { className: 'zz-weekrow zz-weeknone' }, date, ' ', make('span', { className: 'zz-weekname', textContent: 'No recording' })));

  const scored = entry.score !== null;
  const cut = entry.night.gaps?.some?.(gap => gap?.why === 'cut');
  // A night too short for a score cannot say that there was no snoring
  const facts = [(scored || entry.snore >= 1) && snoring(entry.snore), cut && 'Cut short', entry.recordings > 1 && `${entry.recordings} recordings`].filter(Boolean).join(', ');
  const bar = make('i', { className: 'zz-weekbar' }, make('i'));
  bar.firstChild.style.width = `${Math.min(100, Math.max(0, entry.score ?? 0))}%`;
  const line = make('button', { type: 'button', className: 'zz-weekrow' }, date,
    make('span', { className: 'zz-weekname', textContent: scored ? entry.name || 'Score' : 'No score' }),
    make('b', { className: 'zz-weekscore', textContent: scored ? Math.round(entry.score) : '' }),
    scored ? bar : '', make('span', { className: 'zz-weekfacts', textContent: facts }));
  const name = scored ? `${entry.name ? `${entry.name}, ` : ''}score ${Math.round(entry.score)} out of 100` : 'No score';
  line.setAttribute('aria-label', `${[day(entry.at, { weekday: 'long', month: 'long', day: 'numeric' }), name, facts].filter(Boolean).join(', ')}. Open this night`);
  line.onclick = () => onOpen(entry.night);
  return make('li', {}, line);
}

function streakWords({ count, best }) {
  const nights = n => (n === 1 ? '1 recorded night' : `${n} recorded nights in a row`);
  const now = count ? `Little snoring heard: ${nights(count)}.` : 'No streak right now.';
  return `${now}${best > count ? ` Longest so far: ${nights(best)}.` : ''}`;
}

function tagWords({ tag, withScore, withoutScore, nightsWith, nightsWithout }) {
  const known = READY_TAGS.find(t => t.toLowerCase() === tag.toLowerCase());
  const name = known ? known.toLowerCase() : `"${tag}"`;
  const finding = Math.abs(withScore - withoutScore) < SAME ? `Nights with and without ${name} scored about the same: ${withScore} against ${withoutScore}.`
    : withScore > withoutScore ? `Nights with ${name} scored higher: ${withScore} against ${withoutScore}.`
      : `Nights without ${name} scored higher: ${withoutScore} against ${withScore}.`;
  return [finding, `${nightsWith} nights with it, ${nightsWithout} without.`];
}

// onOpen gets the night that was tapped. Call weekView again whenever a night was added, deleted or changed.
export function weekView(box, { nights = [], onOpen = () => {} } = {}) {
  const days = week(nights);
  const view = make('section', { className: 'zz-week' });
  view.setAttribute('aria-label', 'Your week');
  box.replaceChildren(view);
  view.append(make('h2', { textContent: 'Your week' }));
  if (!days.length) {
    view.append(make('p', { textContent: 'Your nights show here after the first recording.' }));
    return;
  }

  const short = { month: 'short', day: 'numeric' };
  view.append(
    make('p', { className: 'zz-weeknote', textContent: `${day(days[6].at, short)} to ${day(days[0].at, short)}. Scores go from 0 to 100, higher is quieter. Tap a night to open it.` }),
    make('ol', {}, ...days.map(entry => row(entry, onOpen))),
    make('h3', { textContent: 'Snore streak' }),
    make('p', { textContent: streakWords(streak(nights)) }),
    make('p', { className: 'zz-weeknote', textContent: `Counts nights with under ${LITTLE_SNORING} minutes of snoring. Dates without a recording and very short recordings are skipped.` }),
    make('h3', { textContent: 'Your tags' }));

  const findings = compareTags(nights);
  if (!findings.length) {
    view.append(make('p', { textContent: `Nothing to compare yet. A tag shows here after ${ENOUGH_NIGHTS} scored nights with it and ${ENOUGH_NIGHTS} without it.` }));
    return;
  }
  view.append(
    make('ul', { className: 'zz-weektags' }, ...findings.map(found => {
      const [finding, count] = tagWords(found);
      return make('li', {}, finding, ' ', make('span', { textContent: count }));
    })),
    make('p', { className: 'zz-weeknote', textContent: 'Scores also differ by chance, most of all with few nights. This does not show that a tag made a night better or worse.' }));
}
