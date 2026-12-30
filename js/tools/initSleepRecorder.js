// Wires the sleep recorder: a check before bed, a black screen that listens all night, and a morning report with a score and a timeline to tap. Nights stay in this browser (js/sleeprecorder/nightStore.js) and nothing is ever sent.
import { track } from '../lib/track.js';
import { askConfirm } from '../lib/askConfirm.js';
import { worksOffline } from '../lib/worksOffline.js';
import { wavFile } from '../soundrecorder/wavFile.js';
import { keepAwake } from '../sleeprecorder/keepAwake.js';
import { listenAllNight } from '../sleeprecorder/listenAllNight.js';
import { sortMoment, learnFrom } from '../sleeprecorder/sortMoment.js';
import { nightScore } from '../sleeprecorder/nightScore.js';
import { keepSound } from '../sleeprecorder/keepSound.js';
import { breathFlag } from '../sleeprecorder/breathFlag.js';
import { loudest, funniestTalk, snoring } from '../sleeprecorder/pickMoments.js';
import * as store from '../sleeprecorder/nightStore.js';
import { bedTags } from '../sleeprecorder/bedTags.js';
import { weekView } from '../sleeprecorder/weekView.js';

const RATE = 16000, BEAT = 30000, HOLD = 1500, HOUR = 3600000, MIN = 60000;
// One lane, one color and one dot shape each, so the kinds can be told apart without color
const KINDS = {
  snore: { name: 'Snoring', shape: (x, y, r = 5) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z` },
  talk: { name: 'Talking', shape: (x, y, r = 5) => `M${x} ${y - 1.3 * r}l${1.3 * r} ${1.3 * r}l${-1.3 * r} ${1.3 * r}l${-1.3 * r} ${-1.3 * r}z` },
  pet: { name: 'Pet or outside', shape: (x, y, r = 5) => `M${x} ${y - 1.2 * r}l${1.2 * r} ${2.2 * r}h${-2.4 * r}z` },
  noise: { name: 'Noise', shape: (x, y, r = 5) => `M${x - .9 * r} ${y - .9 * r}h${1.8 * r}v${1.8 * r}h${-1.8 * r}z` }
};
const $ = id => document.getElementById('zz-' + id);
const go = document.getElementById('go');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const timeFormat = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }), hourFormat = new Intl.DateTimeFormat([], { hour: 'numeric' });
const secondsFormat = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const dayFormat = new Intl.DateTimeFormat([], { weekday: 'short', month: 'short', day: 'numeric' });
const time = at => timeFormat.format(at), day = at => dayFormat.format(at);
const howLong = s => s < 59.5 ? `${Math.max(1, Math.round(s))} s` : s < 3570 ? `${Math.round(s / 60)} min` : `${Math.floor(Math.round(s / 60) / 60)} h ${Math.round(s / 60) % 60} min`;
const icon = kind => `<svg class="zz-${kind}" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="${KINDS[kind].shape(10, 10)}"/></svg>`;
const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
// A clip starts a little before the sound itself: lead is how much, in seconds
const when = m => m.at + (m.lead || 0) * 1000, lasts = m => Math.max(0, m.length - (m.lead || 0));
const kindOf = m => KINDS[m.label] ? m.label : 'noise';
const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

let learned = store.readLearned();
let live = null;      // the night being recorded
let shown = null;     // the night in the morning report: { night, moments, picked, filter }
let playing = null;   // { ctx, button, words, first, id }

function view(name) {
  stopPlaying();
  $('before').hidden = name !== 'before';
  $('morning').hidden = name !== 'morning';
  if (name === 'before') shown = null;
}
function explain(err) {
  if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') return 'The microphone is blocked. Allow it for this site in your browser settings, then try again.';
  if (err?.name === 'NotFoundError') return 'No microphone was found on this device.';
  if (err?.name === 'NotReadableError') return 'Another app is using the microphone. Close it, then try again.';
  if (['DiskFull', 'Shown'].includes(err?.name)) return err.message;
  return 'The recorder could not start in this browser. Reload the page and try again.';
}

// ---- Before bed: tags and the microphone test

let tags = [];
const showTags = () => { tags = []; bedTags($('tags'), { chosen: [], onChange: chosen => { tags = [...chosen]; } }); };

let test = null;
async function startTest() {
  const mine = test = {};
  $('test').textContent = 'Stop the test';
  $('heard').textContent = 'Allow the microphone if your browser asks.';
  try {
    audioMode('play-and-record');
    mine.ctx = new AudioContext();
    mine.stream = await navigator.mediaDevices.getUserMedia({ audio: RAW });
    if (test !== mine) return closeTest(mine);
    await mine.ctx.resume();
    const meter = $('meter'), wave = new Float32Array(2048), ears = mine.ctx.createAnalyser();
    ears.fftSize = 2048;
    mine.ctx.createMediaStreamSource(mine.stream).connect(ears);
    meter.hidden = false;
    $('heard').textContent = 'Lie down and say something in your normal voice.';
    let room = 100, heard = false, tick = 0;
    mine.timer = setInterval(() => {
      ears.getFloatTimeDomainData(wave);
      const db = 10 * Math.log10(wave.reduce((sum, v) => sum + v * v, 0) / wave.length + 1e-10);
      const level = Math.round(Math.min(100, Math.max(0, (db + 75) * 1.6)));
      meter.firstElementChild.style.transform = `scaleX(${level / 100})`;
      if (tick % 5 === 0) meter.setAttribute('aria-valuenow', level);
      if (tick > 3) room = Math.min(room, level);
      if (!heard && tick > 5 && level > room + 18) { heard = true; $('heard').textContent = 'Good, it hears you.'; }
      if (++tick > 200) { stopTest(); if (!heard) $('heard').textContent = 'It heard very little. Move the phone closer and test again.'; }
    }, 100);
  } catch (err) {
    closeTest(mine);
    if (test === mine) { stopTest(); $('heard').textContent = explain(err); }
  }
}
function closeTest(t) {
  clearInterval(t.timer);
  t.stream?.getTracks().forEach(track => track.stop());
  if (t.ctx && t.ctx.state !== 'closed') t.ctx.close();
}
function stopTest() {
  if (test) closeTest(test);
  test = null;
  $('meter').hidden = true;
  $('test').textContent = 'Test the microphone';
}
$('test').onclick = () => { stopPlaying(); if (test) stopTest(); else startTest(); };
$('told').onchange = () => { if ($('told').checked) $('status').textContent = ''; };

// ---- The night

// Only one tab may record. The lock goes away by itself if the tab closes or crashes, which is how a cut off night is told from a running one.
function holdLock() {
  if (!navigator.locks) return Promise.resolve(() => {});
  return new Promise((resolve, reject) => {
    navigator.locks.request('sleep-night', { ifAvailable: true }, lock => {
      if (!lock) { reject(Object.assign(new Error('This page is already listening in another tab.'), { name: 'Shown' })); return; }
      return new Promise(release => resolve(release));
    }).catch(reject);
  });
}

go.onclick = async () => {
  if (live || go.disabled) return;
  if (!$('told').checked) { $('status').textContent = 'First tell anyone else in the room, then tick the box above.'; $('told').focus(); return; }
  go.disabled = true;
  stopTest(); stopPlaying(); $('heard').textContent = '';
  $('status').textContent = 'Allow the microphone if your browser asks.';
  audioMode('play-and-record');
  const awake = keepAwake();
  const mine = { awake, count: 0, keeping: {}, unsaved: [], full: false, state: 'starting', minute: null, gaps: [], levels: [], watch: { restarts: 0, since: null } };
  // Both right at the tap, with nothing waited for before them: phones only allow it then
  awake.start();
  const listening = listenAllNight({
    onMoment: m => { later(mine, () => saveMoment(mine, m)); },
    onLevel: (at, level) => noteLevel(mine, at, level),
    onGap: ({ from, to, why }) => { mine.gaps.push({ from, to, why }); mine.watch.since = null; saveBeat(mine); },
    onState: key => {
      mine.state = key;
      // Saved at once, so a page that is closed during an outage still shows it
      if (key === 'restarting') { mine.watch.restarts++; mine.watch.since = Date.now(); saveBeat(mine); }
      else if (key !== 'stopped') mine.watch.since = null;
      if (live === mine) drawNight();
    }
  });
  const opening = holdLock().then(async release => {
    mine.release = release;
    mine.night = Object.assign(await store.openNight(Date.now(), tags), { gaps: mine.gaps, levels: mine.levels, watch: mine.watch });
  });
  mine.saving = opening.catch(() => {});   // the first save waits for the night to exist
  try {
    [mine.ears] = await Promise.all([listening, opening]);
    mine.night.start = Date.now();
  } catch (err) {
    awake.stop();
    listening.then(ears => ears.stop(), () => {});
    await opening.catch(() => {});
    if (mine.night) await store.deleteNight(mine.night.id).catch(() => {});
    mine.release?.();
    $('status').textContent = explain(err);
    go.disabled = false;
    return;
  }
  live = mine;
  mine.timer = setInterval(() => saveBeat(mine), BEAT);
  mine.clock = setInterval(drawNight, 5000);
  $('status').textContent = '';
  openDark();
  saveBeat(mine);
  track('sleep_recorder', { action: 'start_night', tags: tags.length });
};

// Saves run one after another, and one that fails never stops the ones after it
function later(mine, job) { mine.saving = mine.saving.then(job).catch(() => {}); return mine.saving; }

async function saveMoment(mine, { at, length, lead = 0, level, samples }) {
  let sorted = {}, keep = true;
  try { sorted = sortMoment(samples, RATE, learned); } catch {}
  try { keep = keepSound(mine.keeping, at, length, sorted.label); } catch {}
  const moment = { night: mine.night.id, at, length, lead, level, label: sorted.label || 'noise', fixed: false, starred: false, gasp: !!sorted.gasp, lively: sorted.lively || 0, print: Array.from(sorted.print || []) };
  mine.count++;
  try { if ((await store.addMoment({ ...moment, samples: keep ? samples : null })).full) mine.full = true; }
  catch { mine.full = true; mine.unsaved.push(moment); }   // tried again with every heartbeat, without its sound
  if (live === mine) drawNight();
}

// One loudness point a minute, the loudest of that minute, so a whole night is a few hundred points
function noteLevel(mine, at, level) {
  const minute = Math.floor(at / MIN);
  if (minute !== mine.minute) { mine.minute = minute; mine.levels.push([at, level]); }
  else { const last = mine.levels.at(-1); last[1] = Math.max(last[1], level); }
}
function saveBeat(mine) {
  return later(mine, async () => {
    if (!mine.night) return;
    mine.night.beat = Date.now();
    for (const moment of mine.unsaved.splice(0)) await store.addMoment(moment).catch(() => mine.unsaved.push(moment));
    await store.saveNight(mine.night);
  });
}

const STATES = { starting: 'Starting the microphone', learning: 'Learning the sound of the room for 30 seconds', listening: 'Listening' };
const themeColor = document.querySelector('meta[name=theme-color]');
function openDark() {
  $('night').showModal();
  document.documentElement.classList.add('zz-dark');
  if (themeColor) themeColor.content = '#000000';
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});   // hides the bright bars where the browser allows it
  drawNight();
  light();
}
function closeDark() {
  document.documentElement.classList.remove('zz-dark');
  if (themeColor) themeColor.content = '#0e0e11';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('night').close();
}
// The clock, and once a minute a new place for the words, so nothing burns into the screen
let spot = null;
function drawNight() {
  if (!live || live.ending) return;
  const now = Date.now(), minute = Math.floor(now / MIN), doing = STATES[live.state] || 'Starting the microphone again';
  $('clock').textContent = time(now);
  $('line').textContent = (live.state === 'learning' ? doing : `${doing}. ${live.count ? plural(live.count, 'sound') + ' so far' : 'Nothing loud yet'}`) + '.' + (live.full ? ' No room left for new sounds, only their times are kept.' : '')
    + (now - live.night.start > 4000 && !live.awake.state().screen ? ' This phone will not hold its screen on, and a locked phone stops listening. Set its auto-lock to Never for the night.' : '');
  if (spot === minute) return;
  spot = minute;
  // Small steps along two slow waves of different length: it wanders over the screen without jumping
  $('drift').style.setProperty('--x', Math.sin(minute / 7).toFixed(3));
  $('drift').style.setProperty('--y', Math.sin(minute / 11).toFixed(3));
}
let lit;
function light() {   // a touch makes the words readable for a few seconds
  $('night').classList.add('lit');
  clearTimeout(lit);
  lit = setTimeout(() => $('night').classList.remove('lit'), 8000);
}
$('night').addEventListener('pointerdown', light);
$('night').addEventListener('keydown', light);
$('night').addEventListener('cancel', e => e.preventDefault());
$('night').addEventListener('close', () => { if (live) $('night').showModal(); });

// Hold to stop, so a sleeping hand on the screen does not end the night
let holding = null, usedKey = false;
const hold = () => { if (holding || !live) return; $('stop').classList.add('held'); holding = setTimeout(() => { letGo(); finish(); }, HOLD); };
function letGo() { clearTimeout(holding); holding = null; $('stop').classList.remove('held'); }
$('stop').style.setProperty('--hold', HOLD + 'ms');
$('stop').addEventListener('pointerdown', e => { if (e.button === 0) { try { $('stop').setPointerCapture(e.pointerId); } catch {} hold(); } });
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) $('stop').addEventListener(end, letGo);
$('stop').addEventListener('contextmenu', e => e.preventDefault());
$('stop').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); usedKey = true; if (!e.repeat) hold(); } });
$('stop').addEventListener('keyup', e => { if (e.key === ' ') e.preventDefault(); letGo(); setTimeout(() => { usedKey = false; }); });
// A screen reader's press has no length, so it is asked instead
$('stop').addEventListener('click', async e => { if (e.detail === 0 && live && !usedKey && await askConfirm('Stop listening for tonight?', { yes: 'Stop', no: 'Keep listening', danger: false })) finish(); });

async function finish() {
  const mine = live;
  if (!mine || mine.ending) return;
  mine.ending = true;
  $('line').textContent = 'Saving your night.';
  clearInterval(mine.timer); clearInterval(mine.clock);
  try { await mine.ears.stop(); } catch {}
  mine.awake.stop();
  mine.night.end = Date.now();
  await saveBeat(mine);
  if (mine.unsaved.length) await saveBeat(mine);
  live = null;
  closeDark();
  go.disabled = false;
  $('told').checked = false;
  showTags();
  track('sleep_recorder', { action: 'end_night', sounds: mine.count });
  await openMorning(mine.night, mine.unsaved);
  await store.tidyNights(summarize).catch(() => {});
  mine.release();
}
addEventListener('beforeunload', e => { if (live) e.preventDefault(); });
for (const [target, name] of [[document, 'visibilitychange'], [window, 'pagehide']]) target.addEventListener(name, () => { if (live && !live.ending) saveBeat(live); });

// ---- The morning report

const isShort = score => score === null || score === undefined;
function judge(night, moments) {
  try { return nightScore(night, moments); } catch { return { score: null, name: 'No score', lines: [], minutes: {} }; }
}
function breaths(night, moments) {
  try { return breathFlag(moments, night.gaps); } catch { return { times: [], show: false }; }
}
// The tiny part of a night that stays after its sounds are cleared
function summarize(night, moments) {
  const { score, name, minutes } = judge(night, moments), top = moments.reduce((best, m) => !best || m.level > best.level ? m : best, null);
  return { score: isShort(score) ? null : score, name, minutes, count: moments.length, loudestAt: top ? when(top) : null, flag: !!breaths(night, moments).show };
}

async function openMorning(night, extra = [], still = false) {
  view('morning');
  const moments = [...await store.getMoments(night.id).catch(() => []), ...extra].sort((a, b) => a.at - b.at);
  shown = { night, moments, filter: 'all', picked: null };
  $('when').textContent = `${day(night.start)}, ${time(night.start)} to ${day(night.end) === day(night.start) ? '' : day(night.end) + ', '}${time(night.end)}` + (night.tags?.length ? `. Tags: ${night.tags.join(', ')}` : '');
  $('said').textContent = '';
  $('found').hidden = !!night.tidied;
  $('list').replaceChildren();
  showReport();
  if (!night.tidied) showSounds();
  showLearned();
  $('name').focus({ preventScroll: true });
  if (!still) $('morning').scrollIntoView();
}

async function showReport() {
  const { night, moments } = shown, result = night.tidied ? { lines: [], ...night.summary } : judge(night, moments);
  const sum = night.tidied ? night.summary : summarize(night, moments), none = isShort(result.score);
  $('number').hidden = none;
  $('number').replaceChildren(...none ? [] : [el('strong', { textContent: result.score }), el('span', { textContent: 'out of 100' })]);
  $('name').textContent = result.name || 'No score';
  $('reasons').replaceChildren(...(result.lines || []).map(textContent => el('li', { textContent })));
  const snored = sum.minutes?.snore || 0;
  const facts = [['Loud moments', sum.count.toLocaleString()], ['Loudest at', sum.loudestAt ? time(sum.loudestAt) : 'None'], ['Snoring', snored ? Math.round(snored) ? plural(Math.round(snored), 'minute') : 'Under 1 minute' : 'None heard']];
  $('facts').replaceChildren(...facts.map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value }))));
  showNote();
  showFlag();
  if (!night.tidied && JSON.stringify(night.summary) !== JSON.stringify(sum)) {
    night.summary = sum;
    await store.saveNight(night).catch(() => {});
  }
  const nights = (await store.listNights().catch(() => [])).filter(n => n.end !== null);
  weekView($('week'), { nights, onOpen: n => openMorning(n) });
}

function showNote() {
  const { night } = shown, off = (night.gaps || []).filter(g => g.to - g.from >= 1000), lost = off.reduce((sum, g) => sum + g.to - g.from, 0) / 1000;
  const parts = [];
  if (off.length) parts.push(`The microphone was off for ${howLong(lost)} in all, shown as stripes: ` + off.slice(0, 4).map(g => `${time(g.from)} for ${howLong((g.to - g.from) / 1000)}`).join(', ') + (off.length > 4 ? `, and ${plural(off.length - 4, 'more time')}` : '') + '.');
  if (night.gaps?.some(g => g.why === 'cut')) parts.push(`This night was cut off at ${time(night.end)}: the page was closed or the phone stopped it. Everything saved before that is here.`);
  if (night.tidied) parts.push('Only the last 7 nights keep their sounds, so this one has just its report. Sounds you starred are in your Starred list.');
  $('note').textContent = parts.join(' ');
  $('note').hidden = !parts.length;
}

// The one thing worth telling a doctor. When it is not seen, nothing is said: that would sound like an all clear.
function showFlag() {
  const { night, moments } = shown, { times, show } = night.tidied ? { times: [], show: false } : breaths(night, moments);
  $('flag').hidden = !show;
  if (!show) return;
  $('flag').firstElementChild.textContent = `Loud snoring stopped and started again with a gasp ${plural(times.length, 'time')}. That is worth mentioning to a doctor. This page cannot tell you why.`;
  const first = times.slice(0, 12), minutes = first.map(t => time(t.restarted));
  if (times.length > first.length) $('flag').firstElementChild.textContent += ` Here are the first ${first.length}:`;
  $('flag').lastElementChild.replaceChildren(...first.map(({ restarted, moment }, i) => {
    const m = moments.find(x => x === moment || x.id === (moment?.id ?? moment)) || moments.find(x => when(x) === restarted);
    const name = minutes.filter(t => t === minutes[i]).length > 1 ? secondsFormat.format(restarted) : minutes[i];   // two in one minute get their seconds
    const b = el('button', { type: 'button', textContent: m?.kept ? `Hear ${name}` : `${name}, sound not kept`, disabled: !m?.kept });
    b.dataset.stop = `Stop ${name}`;   // keeps its time while it plays, so the buttons still add up
    b.onclick = () => playShown([m], b);
    return b;
  }));
}

const visible = () => shown.filter === 'all' ? shown.moments : shown.moments.filter(m => kindOf(m) === shown.filter);

function showSounds() {
  const { moments } = shown, count = kind => moments.filter(m => kindOf(m) === kind).length;
  if (shown.filter !== 'all' && !count(shown.filter)) shown.filter = 'all';
  $('filter').replaceChildren(...['all', ...Object.keys(KINDS)].map(kind => {
    const b = el('button', { type: 'button', value: kind });
    b.innerHTML = (KINDS[kind] ? icon(kind) : '') + `<span>${KINDS[kind]?.name || 'All'} ${(kind === 'all' ? moments.length : count(kind)).toLocaleString()}</span>`;
    b.setAttribute('aria-pressed', shown.filter === kind);
    b.disabled = kind !== 'all' && !count(kind);
    return b;
  }));
  if (!visible().includes(shown.picked)) shown.picked = null;
  $('loudest').disabled = !loudestKept();
  $('snores').disabled = !snores().length;
  $('funny').disabled = !funniest();
  drawTimeline();
  showPicked();
  showList();
}
const heard = () => shown.moments.filter(m => m.kept);
const loudestKept = () => loudest(heard()), snores = () => snoring(heard()), funniest = () => funniestTalk(heard().map(of => ({ ...of, of, samples: true })))?.of;   // samples: it only asks if there is a sound to play
$('loudest').onclick = () => playShown([loudestKept()], $('loudest'));
$('snores').onclick = () => playShown(snores(), $('snores'));
$('funny').onclick = () => playShown([funniest()], $('funny'));
$('filter').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  shown.filter = b.value;
  showSounds();
  $('filter').querySelector(`[value=${b.value}]`).focus();
};

// The timeline: a lane of dots for each kind, stripes where the microphone was off, and the loudness of the room at the bottom
const LANE = 32, SIDE = 26, ROOM = 30, AXIS = 22, TOP = 8, box = $('time');
function drawTimeline() {
  const { night, picked } = shown, W = box.clientWidth, kinds = Object.keys(KINDS);
  if (!W || night.tidied) return;
  const base = LANE * kinds.length + ROOM, H = base + AXIS, cut = night.gaps.some(g => g.why === 'cut'), right = W - (cut ? 22 : 8);
  const from = night.start, span = Math.max(1000, night.end - from);
  const x = at => +(SIDE + Math.min(1, Math.max(0, (at - from) / span)) * (right - SIDE)).toFixed(1);
  const lane = m => Math.round(kinds.indexOf(kindOf(m)) * LANE + LANE / 2 + (0.5 - Math.min(1, m.level)) * 20);   // louder sits higher in its lane
  shown.px = x;
  const parts = ['<defs><pattern id="zz-stripes" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" class="zz-off"/><rect width="2.5" height="7" class="zz-stripe"/></pattern></defs>'];
  kinds.forEach((kind, i) => parts.push(`<path class="zz-rule" d="M${SIDE} ${(i + 1) * LANE + .5}H${right}"/><path class="zz-${kind}" d="${KINDS[kind].shape(11, i * LANE + LANE / 2)}"/>`));
  // Hours are counted on from a full local hour, so they stay right over midnight and a clock change
  const steps = [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360, 720, 1440].map(m => m * MIN), wide = W < 500 ? 46 : 64;
  const step = steps.find(s => s / span * (right - SIDE) >= wide) || steps.at(-1);
  for (let t = hourOf(from); t <= night.end; t += step) {
    if (t < from) continue;
    const px = x(t);
    parts.push(`<path class="zz-rule" d="M${px} 0V${base + 4}"/>`);
    if (px > SIDE + 10 && px < W - 20) parts.push(`<text x="${px}" y="${H - 4}" text-anchor="middle">${(step < HOUR ? timeFormat : hourFormat).format(t)}</text>`);
  }
  if (night.levels.length > 1) {
    const points = night.levels.map(([at, level]) => `${x(at)} ${(base - Math.min(1, Math.max(0, level)) * (ROOM - 6)).toFixed(1)}`);
    parts.push(`<path class="zz-room" d="M${x(night.levels[0][0])} ${base}L${points.join('L')}L${x(night.levels.at(-1)[0])} ${base}z"/>`);
  }
  for (const g of night.gaps) if (g.to > g.from) parts.push(`<rect x="${x(g.from)}" y="0" width="${Math.max(3, x(g.to) - x(g.from)).toFixed(1)}" height="${base}" fill="url(#zz-stripes)"/>`);
  if (cut) parts.push(`<rect x="${right}" y="0" width="${W - right}" height="${base}" fill="url(#zz-stripes)"/><path class="zz-pin" d="M${right} 0V${base}"/>`);
  parts.push(`<path class="zz-axis" d="M${SIDE} ${base + .5}H${right}"/>`);
  const dots = Object.fromEntries(kinds.map(kind => [kind, []]));
  for (const m of visible()) dots[kindOf(m)].push(KINDS[kindOf(m)].shape(x(when(m)), lane(m), 3.6));
  for (const kind of kinds) if (dots[kind].length) parts.push(`<path class="zz-${kind}" d="${dots[kind].join('')}"/>`);
  if (picked) parts.push(`<path class="zz-pin" d="M${x(when(picked))} 0V${base}"/><circle class="zz-ring" cx="${x(when(picked))}" cy="${lane(picked)}" r="11"/><path class="zz-${kindOf(picked)}" d="${KINDS[kindOf(picked)].shape(x(when(picked)), lane(picked))}"/>`);
  box.innerHTML = `<svg viewBox="0 ${-TOP} ${W} ${H + TOP}" width="${W}" height="${H + TOP}" aria-hidden="true">${parts.join('')}</svg>`;
}
let resizing;
addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { if (shown) drawTimeline(); }, 150); });

function showPicked() {
  const list = visible(), m = shown.picked, i = list.indexOf(m);
  box.setAttribute('aria-valuemin', 0);
  box.setAttribute('aria-valuemax', list.length);
  box.setAttribute('aria-valuenow', i + 1);
  box.setAttribute('aria-valuetext', m ? `${time(when(m))}, ${KINDS[kindOf(m)].name}, ${howLong(lasts(m))}, ${i + 1} of ${list.length}` : `${plural(list.length, 'sound')}, none picked`);
  $('picked').textContent = m ? `${time(when(m))}: ${KINDS[kindOf(m)].name}, ${howLong(lasts(m))}${m.kept ? '' : '. Only the time was kept, not the sound'}` : list.length ? 'Tap a dot to hear it. Higher dots are louder.' : 'No loud sounds were heard.';
  $('prev').disabled = !list.length || i === 0;
  $('next').disabled = !list.length || i === list.length - 1;
  $('play').disabled = !list.length || !!m && !m.kept;
}
function pick(m) {
  if (!m || m === shown.picked) return;
  if (playing && playing.id !== m.id) stopPlaying();
  shown.picked = m;
  drawTimeline();
  showPicked();
}
function step(by) {
  const list = visible(), i = list.indexOf(shown.picked);
  pick(list[i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + by))]);
}
function nearest(e) {
  const r = box.getBoundingClientRect(), px = e.clientX - r.left, lane = Object.keys(KINDS)[Math.floor((e.clientY - r.top - TOP) / LANE)];
  let best = null, far = Infinity;
  for (const m of visible()) {
    const d = Math.abs(shown.px(when(m)) - px) + (lane && kindOf(m) !== lane ? 16 : 0);   // a finger on a lane means that lane, within reason
    if (d < far) { far = d; best = m; }
  }
  return best;
}
const playPicked = () => { if (!shown.picked) step(1); if (shown.picked) play([shown.picked], $('play')); };
box.addEventListener('pointerdown', e => pick(nearest(e)));
box.addEventListener('pointermove', e => { if (e.buttons) pick(nearest(e)); });
box.addEventListener('click', () => { if (shown.picked && playing?.id !== shown.picked.id) playPicked(); });
box.addEventListener('keydown', e => {
  const moves = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -1e9, End: 1e9 };
  if (e.key in moves) { e.preventDefault(); step(moves[e.key]); }
  else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); playPicked(); }
});
$('play').onclick = playPicked;
$('prev').onclick = () => { step(-1); playPicked(); };
$('next').onclick = () => { step(1); playPicked(); };

// The list, by hour. An hour's rows are only made when it is opened, so a loud night stays quick.
const hourOf = at => { const d = new Date(at); return at - d.getMinutes() * MIN - d.getSeconds() * 1000 - d.getMilliseconds(); };   // by subtraction: the hour a clock change repeats stays two hours
function showList() {
  const hours = new Map(), open = new Set([...$('list').querySelectorAll('details[open]')].map(d => d.dataset.hour));
  for (const m of visible()) { const h = hourOf(when(m)); if (!hours.has(h)) hours.set(h, []); hours.get(h).push(m); }
  $('list').replaceChildren(...[...hours].map(([hour, list]) => {
    const d = el('details'), counts = Object.keys(KINDS).map(k => [list.filter(m => kindOf(m) === k).length, KINDS[k].name.toLowerCase()]).filter(([n]) => n);
    d.dataset.hour = hour;
    d.append(el('summary', {}, el('b', { textContent: `${time(hour)} to ${time(hour + HOUR - MIN)}` }), ' ', el('span', { textContent: counts.map(([n, name]) => `${n} ${name}`).join(', ') })));
    const fill = () => { if (d.open && d.children.length === 1) d.append(el('ul', { className: 'zz-rows' }, ...list.map(m => row(m)))); };
    d.addEventListener('toggle', fill);
    if (open.has(String(hour)) || hours.size === 1) { d.open = true; fill(); }
    return d;
  }));
}
// One sound: in an hour of the night, or in the Starred list, which also says which day
const rows = new WeakMap();
function row(m, dated = false) {
  const name = `at ${time(when(m))}`, li = el('li');
  rows.set(li, m);
  li.dataset.id = m.id;
  const button = (act, text) => { const b = el('button', { type: 'button', textContent: text }); b.dataset.act = act; b.setAttribute('aria-label', `${text} the sound ${name}`); return b; };
  const select = el('select', {}, ...Object.entries(KINDS).map(([k, { name }]) => new Option(name, k, false, k === kindOf(m))));
  select.setAttribute('aria-label', `What the sound ${name} is`);
  const p = button('play', 'Play'), s = button('save', 'Save'), star = button('star', m.starred ? 'Starred' : 'Star');
  star.setAttribute('aria-pressed', !!m.starred);
  star.setAttribute('aria-label', `Star the sound ${name}`);
  p.disabled = s.disabled = !m.kept;
  li.append(p, el('div', { className: 'zz-what' }, el('b', { textContent: (dated ? day(when(m)) + ', ' : '') + time(when(m)) }), el('span', { textContent: howLong(lasts(m)) + (m.kept ? '' : ', time only') })),
    el('span', { className: 'zz-mark', innerHTML: icon(kindOf(m)) }), select, star, s, button('delete', 'Delete'));
  return li;
}
const say = text => { $(shown ? 'said' : 'told-you').textContent = text; };
const again = () => shown ? (showReport(), showSounds()) : showStarred();
for (const list of [$('list'), $('starred')]) {
  list.addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]'), m = b && rows.get(b.closest('li'));
    if (!m) return;
    if (b.dataset.act === 'play') playShown([m], b);
    else if (b.dataset.act === 'save') saveSound(m);
    else if (b.dataset.act === 'star') {
      m.starred = !m.starred;
      try { await store.saveMoment(m); } catch { m.starred = !m.starred; say('That change could not be saved in this browser.'); return; }
      b.textContent = m.starred ? 'Starred' : 'Star';
      b.setAttribute('aria-pressed', m.starred);
      say(m.starred ? 'Starred. It stays until you delete it.' : 'The star is off. This sound now goes when its night does.');
      track('sleep_recorder', { action: 'star', on: m.starred });
    } else if (await askConfirm(`Delete the sound at ${time(when(m))}?`, { detail: 'It is gone for good.' })) {
      try { await store.deleteMoment(m.id); } catch { say('It could not be deleted. Try again.'); return; }
      if (playing?.id === m.id) stopPlaying();
      if (shown) shown.moments = shown.moments.filter(x => x !== m);
      again();
      say('Deleted.');
    }
  });
  // A corrected name is kept, counts in the score, and teaches the page for next time
  list.addEventListener('change', async e => {
    const m = rows.get(e.target.closest('li'));
    if (!m) return;
    m.label = e.target.value; m.fixed = true;
    try { learned = learnFrom(learned, m, m.label); } catch {}
    const kept = store.saveLearned(learned);
    try {
      await store.saveMoment(m);
      say(kept ? `Got it. The page learned that this is: ${KINDS[m.label].name.toLowerCase()}.` : 'Changed. This browser could not save what it learned.');
    } catch { say('That change could not be saved in this browser.'); }
    track('sleep_recorder', { action: 'fix_label', to: m.label });
    await again(); showLearned();
    list.querySelector(`li[data-id="${m.id}"] select`)?.focus();
  });
}
function showLearned() {
  $('learned').hidden = !learned.length;
  $('learned').firstElementChild.textContent = `It has learned from ${plural(learned.length, 'sound')} you named.`;
}
$('forget').onclick = async () => {
  if (!await askConfirm('Forget what it learned from you?', { detail: 'Your nights stay as they are.', yes: 'Forget' })) return;
  learned = []; store.saveLearned(learned); showLearned();
};

// ---- Playing and saving. A sound is only read from storage when it is asked for.

function audioMode(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} }   // iPhones: play even with the silent switch on
function stopPlaying() {
  if (!playing) return;
  const { ctx, button, words } = playing;
  playing = null;
  button.textContent = words;
  ctx.close().catch(() => {});
}
function playShown(list, button) {   // also shows the sound on the timeline
  play(list, button, m => {
    if (!shown?.moments.includes(m)) return;
    if (!visible().includes(m)) { shown.filter = 'all'; showSounds(); }
    shown.picked = m; drawTimeline(); showPicked();
  });
}
// Plays a list of moments one after another. The same button again stops it.
async function play(list, button, onEach = () => {}) {
  const same = playing?.button === button && playing.first === list[0];
  stopPlaying();
  if (same || live || test || go.disabled || !list[0]?.kept) return;   // nothing may sound while the microphone listens
  audioMode('playback');
  const ctx = new AudioContext(), mine = playing = { ctx, button, first: list[0], words: button.textContent };   // made right at the tap, as phones ask
  button.textContent = button.dataset.stop || 'Stop';
  ctx.resume();
  track('sleep_recorder', { action: 'play', sounds: list.length });
  for (const m of list) {
    mine.id = m.id;
    onEach(m);
    let sound = null;
    try { sound = await store.getSound(m.id); } catch {}
    if (playing !== mine) return;
    if (!sound?.length) { say('That sound could not be opened.'); continue; }
    const buffer = ctx.createBuffer(1, sound.length, RATE), source = new AudioBufferSourceNode(ctx);
    buffer.copyToChannel(turnedUp(sound), 0);
    source.buffer = buffer;
    source.connect(ctx.destination);
    await new Promise(done => { source.onended = done; source.start(); });
    if (playing !== mine) return;
  }
  stopPlaying();
}
// Night sounds are recorded quietly: this brings them up to a normal level
function turnedUp(sound) {
  let top = 33;
  for (const v of sound) top = Math.max(top, Math.abs(v));
  const gain = Math.min(40 / 32768, 0.8 / top);
  return Float32Array.from(sound, v => v * gain);
}
async function saveSound(m) {
  try {
    const sound = await store.getSound(m.id);
    if (!sound) throw new Error();
    const d = new Date(when(m)), two = n => String(n).padStart(2, '0');
    const name = `${KINDS[kindOf(m)].name.toLowerCase().replaceAll(' ', '-')}-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.wav`;
    const file = new File([wavFile(turnedUp(sound), RATE)], name, { type: 'audio/wav' });
    track('sleep_recorder', { action: 'save_sound' });
    // Opened from an iPhone's home screen there is no download list, so the share sheet saves the file
    if (navigator.standalone && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    const link = el('a', { href: URL.createObjectURL(file), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch { say('The sound file could not be made.'); }
}

// ---- All nights, and the starred sounds of any night

async function showNights() {
  const nights = (await store.listNights()).filter(night => night.end !== null);
  $('past').hidden = !nights.length;
  $('nights').replaceChildren(...nights.map(night => {
    const { score, name } = night.summary || {};
    const b = el('button', { type: 'button' }, el('b', { textContent: day(night.start) }), el('span', { textContent: `${time(night.start)} to ${time(night.end)}` }),
      el('span', { className: 'zz-result', textContent: name ? name + (isShort(score) ? '' : `, ${score}`) : '' }));
    b.onclick = () => { stopTest(); openMorning(night); };
    return el('li', {}, b);
  }));
  return nights;
}
async function showStarred() {
  const list = await store.listStarred();
  $('stars').hidden = !list.length;
  $('starred').replaceChildren(...list.map(m => row(m, true)));
}
const showAll = async () => { const nights = await showNights(); await showStarred(); return nights; };
$('back').onclick = async () => { view('before'); $('told-you').textContent = ''; await showAll().catch(() => {}); $('before').scrollIntoView(); };
$('drop').onclick = async () => {
  const { night } = shown;
  if (!await askConfirm('Delete this night?', { detail: `${day(night.start)}. Its report and sounds are gone for good. Only starred sounds stay.` })) return;
  try { await store.deleteNight(night.id); } catch { say('The night could not be deleted. Try again.'); return; }
  $('back').click();
};

// Opens on this morning's report if there is one. The lock waits while another tab records, so a running night is never closed from here.
async function openLast() {
  const cut = await store.closeCutNights();
  await store.tidyNights(summarize).catch(() => {});
  const nights = await showAll();
  if (!live && !shown && !test && !go.disabled && nights[0] && Date.now() - nights[0].end < (cut.length ? 18 : 12) * HOUR) await openMorning(nights[0], [], true);
}
showTags();
if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) { go.disabled = $('test').disabled = true; $('status').textContent = 'This browser cannot record sound. Open the page in a current Safari or Chrome.'; }
showAll().catch(() => { $('status').textContent = 'This browser does not let the page save anything, so a night cannot be recorded here. A private window can cause this.'; });
(navigator.locks ? navigator.locks.request('sleep-night', openLast) : openLast()).catch(() => {});

worksOffline('/sleep-recorder/');
