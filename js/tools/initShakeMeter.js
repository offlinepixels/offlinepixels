// Wires the shake meter: draws the phone's motion sensor live with one shake number, and in car mode compares engine shake before and after a fix. Measurements stay in this browser.
import { track } from '../lib/track.js';
import { askConfirm } from '../lib/askConfirm.js';
import { worksOffline } from '../lib/worksOffline.js';
import { readMotion } from '../shakemeter/readMotion.js';
import { pickSignal } from '../shakemeter/pickSignal.js';
import { GRAVITY, LOWEST, shakeNumber } from '../shakemeter/shakeNumber.js';
import { shakeWord } from '../shakemeter/shakeWord.js';
import { sensorRate, fastestCount } from '../shakemeter/sensorRate.js';
import { shakeSpectrum } from '../shakemeter/shakeSpectrum.js';
import { wigglesPerSecond } from '../shakemeter/wigglesPerSecond.js';
import { ROUGH_RPM, engineReach, overlaps, nearestIdle } from '../shakemeter/engineReach.js';
import { firingSpeed, highestRpm, engineMultiple } from '../shakemeter/engineShake.js';
import { summarizeRun } from '../shakemeter/summarizeRun.js';
import { compareRuns, shown } from '../shakemeter/compareRuns.js';
import { loadRuns, saveRuns } from '../shakemeter/runStore.js';

const $ = id => document.getElementById('shk-' + id);
const go = document.getElementById('go'), statusEl = $('status'), canvas = $('chart');
const VIEW = 8;                      // seconds on the chart
const LIVE = 1.5;                    // seconds behind the live number
const HANDS_OFF = 5, MEASURE = 10;   // seconds
const SILENCE = 2500;                // ms without readings before giving up
const LANES = ['Side to side', 'Up and down', 'In and out'];   // x, y, z of a phone held upright
const HEIGHTS = [3, 5, 10, 20, 50, 100, 200, 500, 1000];       // chart scale, in shake number units
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HINTS = {
  live: 'Press Start, then shake your phone or lay it on something that shakes.',
  car: `Press Measure, lay the phone down, and take your hand away. You have ${HANDS_OFF} seconds.`
};
const LABELS = { live: 'Start', car: `Measure ${MEASURE} seconds` };

let mode = 'live';
let samples = [], base = null, lastReading = 0;   // base: the resting value under each line, so the chart stays centered
let on = false, asking = false, run = null;       // run: { until, recording } while car mode measures
let knownRate = 0, source = 'plain', most = 0, ticker = 0, frame = 0, lock = null;
let runs = loadRuns(), saved = true;

const say = text => { if (statusEl.textContent !== text) statusEl.textContent = text; };

// Permission. An iPhone only shows its question when this is called straight from a tap.
async function allowed() {
  if (!isSecureContext) return 'This page can only read the motion sensor over a secure address (https). Open https://offlinepixels.com/shake-meter/ instead.';
  if (!('DeviceMotionEvent' in window)) return 'This browser cannot read a motion sensor. Open this page on your phone, in Safari or Chrome.';
  if (typeof DeviceMotionEvent.requestPermission !== 'function') return '';
  try {
    if (await DeviceMotionEvent.requestPermission() === 'granted') return '';
  } catch {}
  return 'The phone did not allow the motion sensor. To be asked again, close Safari fully, open this page again, press the button, and tap Allow.';
}

function onMotion(event) {
  const reading = readMotion(event, performance.now());
  if (!reading) return;
  const last = samples.at(-1);
  lastReading = performance.now();
  if (last && reading.t < last.t) return;
  const pull = last ? 1 - Math.exp(-(reading.t - last.t) / 0.7) : 1;
  if (!last) base = { a: reading.a, g: reading.g };
  for (const key of ['a', 'g']) {
    if (!reading[key]) continue;
    base[key] = (base[key] || reading[key]).map((b, i) => b + pull * (reading[key][i] - b));
    reading[key + 'Line'] = reading[key].map((v, i) => v - base[key][i]);
  }
  samples.push(reading);
  if (!run?.recording) while (samples[0].t < reading.t - VIEW - 1) samples.shift();
}

function listen() {
  samples = []; base = null;
  lastReading = performance.now();
  addEventListener('devicemotion', onMotion);
  ticker = setInterval(tick, 250);
  frame = requestAnimationFrame(draw);
  holdScreen();
}
function mute() {
  removeEventListener('devicemotion', onMotion);
  clearInterval(ticker);
  cancelAnimationFrame(frame);
  lock?.release().catch(() => {});
  lock = null;
}
// Keeps the screen on while measuring; a phone may refuse, for example with a low battery
async function holdScreen() {
  try {
    const got = await navigator.wakeLock.request('screen');
    if (!on || document.hidden || lock) got.release(); else lock = got;
  } catch {}
}

go.addEventListener('click', async () => {
  if (on) return stop(run ? 'Stopped. Nothing was saved.' : 'Stopped. Press Start to go on.');
  if (asking) return;
  if (mode === 'car' && !fieldsOk()) return;
  asking = true;
  const problem = await allowed();
  asking = false;
  if (problem) { samples = []; canvas.hidden = $('now').hidden = true; say(problem); return; }
  on = true;
  run = mode === 'car' ? { until: performance.now() + HANDS_OFF * 1000, recording: false } : null;
  most = 0;
  $('most').textContent = '0';
  go.textContent = 'Stop';
  canvas.hidden = false;
  $('now').hidden = !!run;
  $('count').hidden = !run;
  lockFields(!!run);
  say(run ? 'Lay the phone down and take your hand away.' : 'Reading the motion sensor.');
  listen();
  tick();
  track('shake_meter', { action: run ? 'measure' : 'live' });
  if (run) $('count').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
});

function stop(message) {
  on = false;
  mute();
  run = null;
  go.textContent = LABELS[mode];
  $('count').hidden = true;
  canvas.hidden = mode === 'car' || !samples.length;
  if (!samples.length) $('now').hidden = true;
  lockFields(false);
  if (message) say(message);
}

document.addEventListener('visibilitychange', () => {
  if (!on) return;
  if (document.hidden) { if (run) stop('The page was hidden, so the measurement stopped. Nothing was saved.'); else mute(); }
  else listen();
});

let ticks = 0;
function tick() {
  if (performance.now() - lastReading > SILENCE) {
    return stop(samples.length ? 'The motion sensor stopped answering. Press the button to try again.'
      : 'No motion sensor answered. Most computers have none: open this page on your phone. On Android, also check that this browser allows motion sensors for this site.');
  }
  if (run) return tickRun();
  ticks++;
  if (calm.matches && ticks % 4) return;
  const newest = samples.at(-1)?.t, recent = samples.filter(s => s.t > newest - 2);
  if (recent.length < 20 || newest - recent[0].t < 0.8) return;
  const signal = pickSignal(recent), rate = noteRate(signal.t);
  const from = signal.t.findIndex(t => t > newest - LIVE), number = shakeNumber({ t: signal.t.slice(from), axes: signal.axes.map(v => v.slice(from)) });
  source = signal.source;
  const wiggles = number < LOWEST ? null : wigglesPerSecond(shakeSpectrum(signal, fastestCount(rate), 0.125));
  most = Math.max(most, number);
  $('number').textContent = asText(number);
  $('word').textContent = shakeWord(number);
  $('most').textContent = asText(most);
  $('wiggles').textContent = wiggles === null ? (number < LOWEST ? 'none' : 'mixed') : wiggles.toFixed(1);
}
const asText = number => number < LOWEST ? '0' : number < 100 ? number.toFixed(1) : String(Math.round(number));

function noteRate(times) {
  knownRate = sensorRate(times);
  $('limit').textContent = `This phone gives ${Math.round(knownRate)} readings a second, so it can count up to ${Math.round(fastestCount(knownRate))} wiggles a second. Faster shaking shows a false, slower count.`;
  return knownRate;
}

// Car mode: a few seconds to take the hand away, then one timed measurement
const fields = ['rpm', 'cylinders', 'gear', 'car', 'spot'].map($);
const rpm = () => Number($('rpm').value), cylinders = () => Number($('cylinders').value);
const reach = rate => engineReach(rpm(), cylinders(), rate);
const ROUGH = 'The fastest shake of this engine is too quick for this phone to count, so the number is a rough guide.';
// Why this RPM cannot be measured with this phone, or nothing when it can
function refusal(rate) {
  const kind = reach(rate);
  return kind === 'high' ? tooHighText(rate) : kind === 'lost' ? lostText(rate) : '';
}
function lostText(rate) {
  const other = nearestIdle(rpm(), cylinders(), rate);
  return `At ${rpm()} RPM with ${cylinders()} cylinders the shake falls in step with this phone's readings and can disappear from them. Try a slightly different idle${other ? `, about ${other} RPM` : ''}, or another phone.`;
}
function tooHighText(rate) {
  if (cylinders() > 4) return `${rpm()} RPM is too high for this phone to measure with ${cylinders()} cylinders. Let the engine warm up and measure at idle, at ${ROUGH_RPM} RPM or less.`;
  return `${rpm()} RPM is too high for this phone to measure. With ${cylinders()} cylinders the engine shakes about ${Math.round(firingSpeed(rpm(), cylinders()))} times a second, and this phone can count up to ${Math.round(fastestCount(rate))}. ` +
    `The highest that works is about ${highestRpm(fastestCount(rate), cylinders())} RPM, so let the engine warm up and measure at idle.`;
}
function fieldsOk() {
  if (rpm() >= 300 && rpm() <= 8000) return true;
  say('Type the RPM from the dash first, a number from 300 to 8000.');
  $('rpm').focus();
  return false;
}
function lockFields(locked) {
  for (const field of fields) field.disabled = locked;
  $('tolive').disabled = $('tocar').disabled = locked;
}
function warnRpm() {
  const text = knownRate && rpm() >= 300 ? refusal(knownRate) || (reach(knownRate) === 'rough' ? ROUGH : '') : '';
  $('rpmnote').hidden = !text;
  $('rpmnote').textContent = text;
}
$('rpm').addEventListener('input', warnRpm);
$('cylinders').addEventListener('change', warnRpm);

function tickRun() {
  const left = Math.ceil((run.until - performance.now()) / 1000);
  if (left > 0) {
    $('count').querySelector('strong').textContent = left;
    $('count').querySelector('span').textContent = run.recording ? 'Measuring. Do not touch the phone.' : 'Hands off the phone.';
    return;
  }
  if (!run.recording) {
    if (samples.length < 20) return stop('The motion sensor sent too few readings. Press Measure to try again.');
    noteRate(pickSignal(samples).t);
    if (refusal(knownRate)) { warnRpm(); return stop(refusal(knownRate) + ' Nothing was saved.'); }
    samples = samples.slice(-1);
    run = { recording: true, until: performance.now() + MEASURE * 1000 };
    say('Measuring.');
    return tickRun();
  }
  finishRun();
}

function finishRun() {
  const result = summarizeRun(samples, MEASURE);
  noteRate(pickSignal(samples).t);
  if (!result.enough) return stop('Too many readings were missing, so nothing was saved. Close other apps and try again.');
  if (refusal(result.rate)) return stop(refusal(result.rate) + ' Nothing was saved.');
  const { parts, enough, fastest, ...kept } = result;
  const at = Date.now(), rough = reach(result.rate) === 'rough';
  if (rough) kept.wiggles = null;   // it would be the false, slower one
  runs.push({ id: at, at, car: $('car').value.trim(), spot: $('spot').value.trim(), gear: $('gear').value, rpm: rpm(), cylinders: cylinders(), ...kept, rough, overlap: rough && overlaps(rpm(), cylinders(), result.rate) });
  saved = saveRuns(runs);
  stop(`Done. Shake number: ${shown(runs.at(-1))}.` + (rough ? ' ' + ROUGH : '') + (saved ? '' : ' This browser could not save it, so it will be gone when you close the page.'));
  showRuns(true);
  (runs.length > 1 ? $('compare') : $('results')).scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
}

const when = r => new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const setup = r => [r.car || 'Car', r.rpm + ' RPM', r.gear, r.cylinders + ' cylinders', r.spot].filter(Boolean).join(', ');
function notes(r) {
  const times = r.wiggles && engineMultiple(r.wiggles, r.rpm);
  return [
    r.wiggles && `Strongest at ${r.wiggles.toFixed(1)} wiggles a second` + (times ? `, which is ${times} for each engine turn.` : `, which does not line up with ${r.rpm} RPM. Check that you typed the right RPM.`),
    r.rough && 'Rough guide: the fastest shake of this engine is too quick for this phone to count.',
    !r.steady && 'Not steady: the shake went up and down during the 10 seconds. Measure again when the idle is calm.',
    r.bump && 'There was a bump. It does not decide the number, but another try is safer.',
    r.moved && 'The phone moved while measuring, so this one cannot be compared.'
  ].filter(Boolean);
}
const element = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

// fresh: a new measurement becomes the after, and the before stays as picked
function showRuns(fresh) {
  $('none').hidden = runs.length > 0;
  $('list').replaceChildren(...runs.toReversed().map(r => {
    const li = element('li'), text = element('div'), drop = element('button', 'Delete');
    drop.type = 'button';
    drop.setAttribute('aria-label', `Delete the measurement from ${when(r)}`);
    drop.addEventListener('click', async () => {
      if (!await askConfirm('Delete this measurement?', { detail: `${setup(r)}, ${when(r)}` })) return;
      runs = runs.filter(x => x !== r);
      saveRuns(runs);
      showRuns();
    });
    text.append(element('b', `${shown(r)}, ${shakeWord(r.number).toLowerCase()}`), element('span', setup(r)), element('span', when(r)), ...notes(r).map(n => element('span', n)));
    li.append(text, drop);
    return li;
  }));
  $('compare').hidden = runs.length < 2;
  if (runs.length < 2) return;
  const picked = ['before', 'after'].map(id => runs.find(r => String(r.id) === $(id).value));
  const after = !fresh && picked[1] || runs.at(-1), earlier = runs.filter(r => r.at < after.at);
  const fair = r => !compareRuns(r, after).problems.length;
  const before = picked[0] && picked[0] !== after && (!fresh || fair(picked[0])) ? picked[0] : earlier.find(fair) || earlier.at(-1) || runs.find(r => r !== after);
  [[before, 'before'], [after, 'after']].forEach(([pick, id]) => {
    $(id).replaceChildren(...runs.toReversed().map(r => new Option(`${shown(r)}: ${r.car || 'Car'}, ${r.rpm} RPM, ${when(r)}`, r.id)));
    $(id).value = pick.id;
  });
  showCompare();
}

function showCompare() {
  const pair = ['before', 'after'].map(id => runs.find(r => String(r.id) === $(id).value));
  const top = Math.max(...pair.map(r => r.number), LOWEST);
  $('compare').querySelectorAll('.shkrun').forEach((box, i) => {
    const r = pair[i], bar = element('i'), fill = element('i');
    bar.className = 'shkbar';
    fill.style.width = (r.number < LOWEST ? 0 : r.number / top * 100) + '%';
    bar.append(fill);
    box.replaceChildren(element('strong', shown(r)), element('b', shakeWord(r.number)), bar, element('span', `${r.rpm} RPM, ${r.gear}, ${r.spot || 'position not noted'}`), element('span', when(r)), ...(r.rough ? [element('span', 'Rough guide')] : []), ...(r.steady ? [] : [element('span', 'Not steady: the shake went up and down.')]));
  });
  const { problems, change, listing, noListing } = compareRuns(...pair);
  $('unfair').hidden = !problems.length;
  $('unfair').querySelector('ul').replaceChildren(...problems.map(p => element('li', p)));
  $('change').textContent = change === 'about the same' ? 'About the same shake' : change && `${change[0].toUpperCase()}${change.slice(1)} shake`;
  $('change').hidden = !change;
  $('nolisting').hidden = !noListing;
  $('nolisting').textContent = noListing;
  $('sell').hidden = !listing;
  $('line').textContent = listing;
}
for (const id of ['before', 'after']) $(id).addEventListener('change', showCompare);

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('line').textContent);
    $('copy').textContent = 'Copied';
  } catch {
    getSelection().selectAllChildren($('line'));
    $('copy').textContent = 'Selected, now copy it';
  }
  setTimeout(() => { $('copy').textContent = 'Copy text'; }, 2000);
  track('shake_meter', { action: 'copy_listing' });
});

function setMode(next) {
  if (on) stop();
  mode = next;
  $('tolive').setAttribute('aria-pressed', next === 'live');
  $('tocar').setAttribute('aria-pressed', next === 'car');
  $('form').hidden = $('results').hidden = next !== 'car';
  $('now').hidden = canvas.hidden = true;
  go.textContent = LABELS[next];
  say(HINTS[next]);
  if (next === 'car') { warnRpm(); showRuns(); }
}
$('tolive').addEventListener('click', () => setMode('live'));
$('tocar').addEventListener('click', () => setMode('car'));

// The chart: the last seconds, one line for each direction, all three on one scale
let drawn = 0;
function draw(now) {
  frame = requestAnimationFrame(draw);
  if (calm.matches && now - drawn < 1000) return;   // reduced motion: a new still picture each second, no rolling
  drawn = now;
  const ratio = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
  const g = canvas.getContext('2d'), end = performance.now() / 1000, key = source === 'plain' ? 'aLine' : 'gLine', other = key === 'aLine' ? 'gLine' : 'aLine';
  const view = samples.filter(s => s.t > end - VIEW), line = s => s[key] || s[other];
  let peak = 0;
  for (const s of view) for (const v of line(s)) peak = Math.max(peak, Math.abs(v));
  peak *= 100 / GRAVITY;
  const height = HEIGHTS.find(x => x >= peak) || peak, lane = h / 3, reach = lane * 0.36;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.fillStyle = '#0e0e11';
  g.fillRect(0, 0, w, h);
  g.font = '12px system-ui, sans-serif';
  LANES.forEach((name, i) => {
    const middle = lane * (i + 0.58);
    g.strokeStyle = '#3a3a44'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, middle); g.lineTo(w, middle); g.stroke();
    g.strokeStyle = '#f0a068'; g.lineWidth = 1.75; g.lineJoin = 'round';
    g.beginPath();
    view.forEach((s, k) => {
      const x = w - (end - s.t) / VIEW * w, y = middle - Math.max(-1, Math.min(1, line(s)[i] * 100 / GRAVITY / height)) * reach;
      if (k && s.t - view[k - 1].t < 0.25) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.stroke();
    g.fillStyle = '#c9c9d2'; g.textAlign = 'left';
    g.fillText(name, 8, lane * i + 15);
  });
  g.textAlign = 'right';
  g.fillText(`Top of a line: ${height < 10 ? height : Math.round(height)}`, w - 8, 15);
}

// The last car's details, so the second measurement starts from the same ones
const last = runs.at(-1);
if (last) for (const id of ['rpm', 'cylinders', 'gear', 'car', 'spot']) $(id).value = last[id];
worksOffline('/shake-meter/');
