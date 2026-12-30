// Page wiring for the knock stud finder: listens to the quiet room, takes three knocks at each mark along the wall, and shows which marks sound solid.
import { openMic } from '../clapcheck/openMic.js';
import { roomNoise } from '../clapcheck/roomNoise.js';
import { knockFinder } from '../studfinder/knockFinder.js';
import { bandPower } from '../studfinder/bandPower.js';
import { measureKnock } from '../studfinder/measureKnock.js';
import { findStuds } from '../studfinder/findStuds.js';
import { usualSpacing } from '../studfinder/usualSpacing.js';
import { track } from '../lib/track.js';
import { worksOffline } from '../lib/worksOffline.js';

const $ = id => document.getElementById('stf-' + id), go = document.getElementById('go');
const make = (tag, text = '', cls = '') => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; return el; };
const EACH = 3, FEWEST = 8, MOST = 80, SETTLE = 0.5, QUIET = 2, MOVE = 0.7;   // MOVE: seconds to take the hand to the next mark
const STEPS = {
  '2in': { inches: 2, size: 2, unit: 'inch', units: 'inches' }, '1in': { inches: 1, size: 1, unit: 'inch', units: 'inches' },
  '5cm': { inches: 5 / 2.54, size: 5, unit: 'centimeter', units: 'centimeters' }, '3cm': { inches: 3 / 2.54, size: 3, unit: 'centimeter', units: 'centimeters' }
};
const TRY_AGAIN = {
  soft: 'That was too soft to read. Knock a little harder, or bring the phone closer.',
  notknock: 'That did not sound like a knock. Stay quiet and knock once with a knuckle.',
  clipped: 'That was too loud for the microphone. Knock softer, or hold the phone a little farther away.'
};
let run = null, marks = [], tooLoud = 0, awake = null;

const step = () => STEPS[$('step').value];
const say = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function stage(title, text, warn = false) {
  $('stage-title').textContent = title; $('stage-text').textContent = text; $('stage').classList.toggle('warn', warn);
}
function buttons(list) {
  $('stage-buttons').replaceChildren(...list.map(([text, act, off]) => { const b = make('button', text); b.type = 'button'; b.disabled = !!off; b.onclick = act; return b; }));
}
function show(name) { for (const id of ['start', 'stage', 'result']) $(id).hidden = id !== name; }

function stop() {
  if (!run) return;
  clearInterval(run.watch); run.mic?.close(); run = null;
  awake?.release().catch(() => {}); awake = null;
}
// The marks already done stay, so a phone call or a locked screen does not cost the whole wall
const whole = () => marks.filter(m => m.length === EACH);
function pause(title, text) {
  stop(); show('stage'); $('level').hidden = true; $('dots').replaceChildren();
  marks = whole();
  stage(title, text, true);
  $('count').textContent = marks.length ? `${say(marks.length, 'mark', 'marks')} done so far.` : '';
  const list = [[marks.length ? `Carry on at mark ${marks.length + 1}` : 'Try again', () => start()]];
  if (marks.length >= FEWEST) list.push(['Show the result', finish]);
  buttons([...list, ['Start over', reset]]);
  $('stage-title').focus({ preventScroll: true });
}
function reset() { stop(); marks = []; tooLoud = 0; show('start'); $('start').scrollIntoView({ block: 'nearest' }); }

const micTrouble = err => err?.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this page in your browser settings, then try again.'
  : err?.name === 'NotFoundError' ? 'No microphone was found on this device.'
  : err?.name === 'NotReadableError' ? 'Another app is using the microphone. Close it, then try again.' : 'The microphone did not start. Close other apps that use it, then try again.';

async function start(anyway = false) {
  if (run) return;
  const me = run = {};
  show('stage'); $('level').hidden = false; $('dots').replaceChildren(); $('count').textContent = '';
  stage('Opening the microphone', 'Allow it if your browser asks. The sound stays on this device.');
  buttons([['Cancel', reset]]);
  $('stage').scrollIntoView({ block: 'center' });
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) return pause('This browser cannot do it', 'Open this page in a current version of Safari, Chrome, Edge, or Firefox.');
  navigator.wakeLock?.request('screen').then(lock => { if (run === me) awake = lock; else lock.release(); }).catch(() => {});
  try {
    const early = [];
    me.mic = await openMic(part => me.on ? me.on(part) : early.push(part), () => run === me && pause('The microphone stopped', 'Another app or a call may have taken it.'));
    if (run !== me) return me.mic.close();
    listen(me, anyway); early.forEach(part => me.on?.(part));
  } catch (err) { if (run === me) pause('No microphone', micTrouble(err)); }
}

function listen(me, anyway) {
  const { rate } = me.mic, quiet = new Float32Array(Math.round(rate * QUIET));
  let skip = Math.round(rate * SETTLE), filled = 0, finder, room, rest = 0, last = performance.now();
  stage('Stay quiet', 'Hold the phone on the wall and listen to the room for 2 seconds.');
  me.watch = setInterval(() => { if (performance.now() - last > 4000) pause('The microphone went silent', 'The browser stopped sending sound. Keep this page open.'); }, 500);

  const ask = (text, warn) => {
    if (!marks.length || marks[marks.length - 1].length === EACH) marks.push([]);
    const now = marks[marks.length - 1], done = marks.length - 1;
    stage(`Mark ${marks.length}`, text || (now.length ? 'Again, on the same mark.' : done ? 'Move your hand and the phone here, then knock three times.' : 'Knock three times, about one knock a second.'), warn);
    $('dots').replaceChildren(...Array.from({ length: EACH }, (_, i) => make('i', '', i < now.length ? 'on' : i === now.length ? 'next' : '')));
    $('count').textContent = done < FEWEST ? `${say(done, 'mark', 'marks')} done. You need at least ${FEWEST}, and 12 or more is better.` : `${say(done, 'mark', 'marks')} done. Press Done any time.`;
    buttons([['Done', finish, done < FEWEST], [now.length ? 'Redo this mark' : 'Redo the last mark', () => { if (!now.length) marks.pop(); if (marks.length) marks[marks.length - 1] = []; rest = rate * MOVE; finder.reset(); ask(); }, !done && !now.length], ['Stop', () => pause('Stopped', 'Carry on when you are ready.')]]);
  };
  me.on = part => {
    if (run !== me) return;
    last = performance.now();
    let top = 0; for (const v of part) top = Math.max(top, Math.abs(v));
    $('level').firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 + 20 * Math.log10(top + 1e-6) / 70)).toFixed(3)})`;
    if (skip > 0) { skip -= part.length; return; }
    if (!finder) {
      quiet.set(part.subarray(0, quiet.length - filled), filled); filled += Math.min(part.length, quiet.length - filled);
      if (filled < quiet.length) return;
      const noise = roomNoise(quiet, rate);
      track('stud_room', { noise: noise.state });
      if (noise.state === 'dead') return pause('No sound at all', 'The microphone is sending only silence. Check that it is not muted, or unplug headphones and try again.');
      if (noise.state === 'noisy' && !anyway) { pause('Too noisy to hear knocks', 'Turn off the fan or the TV and ask people to be quiet. Then try again.'); $('stage-buttons').append(Object.assign(make('button', 'Try anyway'), { type: 'button', onclick: () => start(true) })); return; }
      room = bandPower(quiet, rate); finder = knockFinder(rate, quiet);
      return ask();
    }
    if (rest > 0) { rest -= part.length; if (rest <= 0) finder.reset(); return; }
    for (const sound of finder.feed(part)) {
      const knock = measureKnock(sound, rate, room);
      // Some phones overload on any knock, so after three warnings it counts anyway
      if (!knock.problem && knock.clipped && ++tooLoud <= 3) knock.problem = 'clipped';
      if (knock.problem) { ask(TRY_AGAIN[knock.problem], true); continue; }
      marks[marks.length - 1].push(knock.tone);
      if (marks[marks.length - 1].length === EACH) {
        if (marks.length >= MOST) return finish();
        rest = rate * MOVE; ask(); return;
      }
      ask();
    }
  };
}

/* The result: a bar for every mark, and the spots in words */
function finish() {
  marks = whole(); stop();
  const { inches, size, unit, units } = step(), { state, lifts, need, studs } = findStuds(marks, inches);
  const place = at => Math.round(at * size * 2) / 2, near = at => { const a = Math.floor(at + 0.25), b = Math.ceil(at - 0.25); return a === b || b < a ? `Mark ${Math.round(at) + 1}` : `Between marks ${a + 1} and ${b + 1}`; };
  const narrow = studs.filter(s => !s.wide);
  show('result');
  $('title').textContent = state === 'uneven' ? 'The knocks were too different' : !studs.length ? 'No clear stud here'
    : narrow.length ? `${say(narrow.length, 'spot sounds', 'spots sound')} like a stud` : 'One wide part sounds solid';
  if (!narrow.length && studs.length > 1) $('title').textContent = `${studs.length} wide parts sound solid`;
  $('say').textContent = state === 'uneven' ? 'Knocks on the same mark did not sound alike, so I cannot tell. Use one knuckle, the same strength, and keep the phone the same distance away.'
    : !studs.length ? 'No mark sounded clearly more solid than the others. Cover a longer piece of wall, or try again with firmer, even knocks. On plaster, brick, or tile this does not work.'
    : 'Check these spots first. This is a guess from sound, not proof.';
  const most = Math.max(need * 1.6, ...lifts), in_ = i => studs.find(s => i >= s.from && i <= s.to);
  $('chart').replaceChildren(...lifts.map((lift, i) => {
    const bar = make('span', '', in_(i) ? in_(i).sure ? 'sure' : 'maybe' : ''), fill = make('i');
    fill.style.height = Math.max(4, 100 * Math.max(0, lift) / most) + '%';
    bar.append(fill, make('b', lifts.length <= 24 || i % 5 === 4 || !i ? i + 1 : '')); return bar;
  }));
  $('chart').setAttribute('aria-label', `${say(lifts.length, 'mark', 'marks')} along the wall. ${studs.length ? 'Most solid: ' + studs.map(s => near(s.at).toLowerCase()).join(', ') : 'None stands out'}.`);
  $('key').hidden = state === 'uneven';
  $('spots').replaceChildren(...studs.map(s => {
    const li = make('li'), far = place(s.at);
    li.append(make('strong', s.wide ? `Marks ${s.from + 1} to ${s.to + 1}` : near(s.at)), make('span', s.wide ? 'Wider than one stud. It could be a door or window frame, a corner, or something else behind the wall.'
      : `${s.sure ? 'Likely a stud' : 'Maybe a stud'}, ${far ? `about ${say(far, unit, units)} from mark 1` : 'right at mark 1'}.`));
    return li;
  }));
  const spacing = usualSpacing(narrow.map(s => s.at * inches));
  $('spacing').hidden = !spacing;
  $('spacing').textContent = spacing ? `The spots sit about ${size === inches ? `${spacing} inches` : `${spacing === 16 ? 40 : 60} centimeters`} apart, or a multiple of that. That is a common stud spacing, which is a good sign.` : '';
  $('check').hidden = !studs.length;
  track('stud_result', { marks: marks.length, found: studs.length, state });
  $('title').focus({ preventScroll: true });
  $('result').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

go.onclick = () => { marks = []; tooLoud = 0; start(); };
$('again').onclick = reset;
$('step').onchange = () => { const { size, unit, units } = step(); $('everytext').textContent = say(size, unit, units); };
$('step').onchange();
document.addEventListener('visibilitychange', () => { if (document.hidden && run) pause('Paused', 'The page has to stay open while it listens.'); });
worksOffline('/stud-finder/');
