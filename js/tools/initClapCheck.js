// Page wiring for the clap check: listens to the quiet room, collects the claps, and shows the reading, the fixes, the before and after, and the list of rooms.
import { openMic } from '../clapcheck/openMic.js';
import { roomNoise } from '../clapcheck/roomNoise.js';
import { clapFinder } from '../clapcheck/clapFinder.js';
import { measureClap } from '../clapcheck/measureClap.js';
import { combineClaps } from '../clapcheck/combineClaps.js';
import { WORDS, roomWord } from '../clapcheck/roomWord.js';
import { fixList } from '../clapcheck/fixList.js';
import { sayChange } from '../clapcheck/sayChange.js';
import { sayTime } from '../clapcheck/sayTime.js';
import { rankRooms } from '../clapcheck/rankRooms.js';
import { loadRooms, saveRooms, findRoom, addCheck } from '../clapcheck/roomStore.js';
import { askConfirm } from '../lib/askConfirm.js';
import { track } from '../lib/track.js';
import { worksOffline } from '../lib/worksOffline.js';

const $ = id => document.getElementById('clp-' + id), go = document.getElementById('go');
const make = (tag, text = '', cls = '') => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; return el; };
const SETTLE = 0.5, QUIET = 2, PATIENCE = 25, TRIES = 10;
const TRY_AGAIN = {
  soft: 'That clap was too soft to read. Clap harder, or put the phone a step closer.',
  talk: 'That sounded more like talking. Stay quiet and clap once.',
  twice: 'I heard two sounds close together. Clap just once, then wait.',
  slam: 'That was more of a thump than a clap. Clap once with your hands.',
  uneven: 'That one did not fade evenly. Stay still and clap once more.',
  clipped: 'That was too loud for the microphone. Take a step back from the phone and clap again.'
};
let rooms = loadRooms(), run = null;

/* Before the check: the room name, and what changed when the room is already in the list */
function refreshForm() {
  const known = findRoom(rooms, $('name').value);
  $('change-row').hidden = !known;
  $('names').replaceChildren(...rooms.map(room => {
    const b = make('button', room.name); b.type = 'button'; b.setAttribute('aria-pressed', room === known);
    b.onclick = () => { $('name').value = room === known ? '' : room.name; $('change').value = ''; refreshForm(); };
    return b;
  }));
  $('names').hidden = !rooms.length;
}
function freeName() {
  const typed = $('name').value.trim();
  if (typed) return typed;
  let n = 1; while (findRoom(rooms, 'Room ' + n)) n++;
  return 'Room ' + n;
}

/* The check itself */
function stage(title, text, { warn = false } = {}) {
  $('stage-title').textContent = title; $('stage-text').textContent = text;
  $('stage').classList.toggle('warn', warn);
}
function dots(done, all) {
  $('dots').replaceChildren(...Array.from({ length: all }, (_, i) => make('i', '', i < done ? 'on' : i === done ? 'next' : '')));
}
function stop() {
  if (!run) return;
  clearInterval(run.watch); run.mic?.close(); run = null;
  document.querySelector('.clp').classList.remove('live');
}
function endWith(title, text, buttons = []) {
  stop();
  $('start').hidden = true; $('stage').hidden = false; $('level').hidden = true; $('dots').replaceChildren();
  stage(title, text, { warn: true });
  showButtons([...buttons, ['Back', () => showStart()]]);
  $('stage-title').focus({ preventScroll: true }); $('stage').scrollIntoView({ block: 'center' });
}
function showButtons(list) {
  $('stage-buttons').replaceChildren(...list.map(([text, act]) => { const b = make('button', text); b.type = 'button'; b.onclick = act; return b; }));
}
function showStart() {
  stop(); $('stage').hidden = true; $('start').hidden = false; refreshForm();
}
const micTrouble = err => err?.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this page in your browser settings, then try again.'
  : err?.name === 'NotFoundError' ? 'No microphone was found on this device.'
  : err?.name === 'NotReadableError' ? 'Another app is using the microphone. Close it, then try again.' : 'The microphone did not start. Close other apps that use it, then try again.';

async function start(anyway = false) {
  if (run) return;
  const me = run = { claps: [], tries: 0, tooLoud: 0, heard: performance.now() };
  $('start').hidden = true; $('result').hidden = true; $('stage').hidden = false; $('level').hidden = false;
  document.querySelector('.clp').classList.add('live');
  dots(0, 3); stage('Opening the microphone', 'Allow it if your browser asks. The sound stays on this device.');
  showButtons([['Cancel', () => showStart()]]);
  $('stage').scrollIntoView({ block: 'center' });
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) return endWith('This browser cannot do it', 'Open this page in a current version of Safari, Chrome, Edge, or Firefox.');
    const early = [];
    me.mic = await openMic(part => me.on ? me.on(part) : early.push(part), () => run === me && endWith('The microphone stopped', 'Another app or a call may have taken it. Try again when it is free.'));
    if (run !== me) return me.mic.close();
    listen(me, anyway); early.forEach(part => me.on?.(part));
  } catch (err) { if (run === me) endWith('No microphone', micTrouble(err)); }
}

function listen(me, anyway) {
  const { rate } = me.mic, quiet = new Float32Array(Math.round(rate * QUIET));
  let skip = Math.round(rate * SETTLE), filled = 0, finder, lastPart = performance.now(), waitFrom = 0;
  stage('Stay quiet', 'Listening to the empty room for 2 seconds.');
  me.watch = setInterval(() => {
    if (performance.now() - lastPart > 4000) endWith('The microphone went silent', 'The browser stopped sending sound. Try again and keep this page open.');
    else if (finder && waitFrom && performance.now() - waitFrom > PATIENCE * 1000) endWith('No clap heard', 'Put the phone about two steps away from you and clap once, hard.', [['Try again', () => start()]]);
  }, 500);

  const clapping = () => {
    waitFrom = performance.now();
    const n = me.claps.length, extra = n >= 3;
    dots(n, extra ? n + 1 : 3);
    return extra ? 'One more clap' : `Clap ${n + 1} of 3`;
  };
  me.on = part => {
    if (run !== me) return;
    lastPart = performance.now();
    let top = 0; for (const v of part) top = Math.max(top, Math.abs(v));
    $('level').firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 + 20 * Math.log10(top + 1e-6) / 70)).toFixed(3)})`;
    if (skip > 0) { skip -= part.length; return; }
    if (!finder) {
      quiet.set(part.subarray(0, quiet.length - filled), filled); filled += Math.min(part.length, quiet.length - filled);
      if (filled < quiet.length) return;
      me.noise = roomNoise(quiet, rate);
      track('clap_room', { noise: me.noise.state });
      if (me.noise.state === 'dead') return endWith('No sound at all', 'The microphone is sending only silence. Check that it is not muted, or unplug headphones and try again.', [['Try again', () => start()]]);
      if (me.noise.state === 'noisy' && !anyway) return endWith('Too noisy to check', 'Turn off the fan, the air conditioning, or the TV. Close the window and the door, and ask people to be quiet. Then listen again.', [['Listen again', () => start()], ['Try anyway', () => start(true)]]);
      finder = clapFinder(rate, me.noise.power, quiet);
      stage(clapping(), me.noise.state === 'quiet' ? 'The room is quiet enough. Clap once, hard, then stay still.' : 'There is some noise, so clap as hard as you can, once. Then stay still.');
      return;
    }
    const found = finder.feed(part);
    if (found === 'heard') { waitFrom = 0; stage('Let it ring', 'Stay still until it has faded.'); }
    else if (found) {
      const clap = measureClap(found.samples, rate, me.noise.power, found.near);
      me.tries++;
      // Some phones overload on any clap, so after two warnings the clap counts and the reading gets a note
      if (!clap.problem && clap.clipped && ++me.tooLoud <= 2) clap.problem = 'clipped';
      if (!clap.problem) me.claps.push(clap);
      const all = combineClaps(me.claps);
      if (!clap.problem && !all.more) return finish(me, all);
      if (me.tries >= TRIES) return endWith('Could not get a steady reading', 'I need three clear claps that agree. Put the phone on something soft about two steps away, stay in one spot, and clap hard. A quieter room helps too.', [['Try again', () => start()]]);
      finder.reset();
      stage(clapping(), clap.problem ? TRY_AGAIN[clap.problem] : me.claps.length >= 3 ? 'The claps did not agree yet. Same spot, same kind of clap.' : 'Got it. Now the next one, from the same spot.', { warn: !!clap.problem });
    }
  };
}

function finish(me, all) {
  const check = {
    at: Date.now(), low: all.low, middle: all.middle, high: all.high, claps: all.claps,
    noisy: me.noise.state !== 'quiet', unsure: !all.agree, clipped: all.clipped, processed: me.mic.processed, mic: me.mic.mic, change: ''
  };
  stop();
  const name = freeName();
  if (findRoom(rooms, name)) check.change = $('change').value.trim();
  const room = addCheck(rooms, name, check);
  $('saved').textContent = saveRooms(rooms) ? '' : 'This browser would not store the reading, so it is gone when you close the page.';
  $('name').value = ''; $('change').value = '';
  track('clap_result', { word: WORDS[roomWord(check.middle.time)].word, claps: all.claps });
  $('stage').hidden = true; $('start').hidden = false;
  refreshForm(); showRank(); showResult(room);
}

/* The reading of one room */
function showResult(room) {
  const check = room.checks[room.checks.length - 1], place = roomWord(check.middle.time), { word, say } = WORDS[place];
  $('result').hidden = false; $('result').dataset.room = room.name;
  $('room').textContent = room.name; $('word').textContent = word; $('say').textContent = say;
  $('scale').replaceChildren(...WORDS.map((_, i) => make('i', '', i === place ? 'on' : '')));
  $('scale').setAttribute('aria-label', `Step ${place + 1} of ${WORDS.length}, from Studio dry to Cave`);
  $('time').textContent = sayTime(check.middle.time);
  $('meaning').textContent = `After a clap, the sound takes ${check.middle.time < 0.12 ? '' : 'about '}${sayTime(check.middle.time)} to fade away to almost nothing.`;
  $('bands').replaceChildren(...[['low', 'Low', 'bass and rumble'], ['middle', 'Middle', 'voices'], ['high', 'High', 'hiss and sparkle']].map(([key, name, what]) => {
    const row = make('div'), head = make('dt', name + ' '), band = check[key], value = make('dd');
    head.append(make('small', what));
    if (band.time) {
      const bar = make('i'); bar.style.width = Math.max(4, Math.min(100, 100 * Math.log(band.time / 0.08) / Math.log(4 / 0.08))) + '%';
      value.append(make('b', sayTime(band.time)), bar);
    } else value.append(make('span', band.why === 'uneven' ? 'The claps did not agree here, so no number.' : `Not enough ${key} sound to tell.${key === 'low' ? ' Cup your hands for a deeper clap.' : ''}`));
    row.append(head, value); return row;
  }));

  const notes = [];
  if (check.processed) notes.push('Your browser kept its own sound clean-up on. It removes echo, so this room may ring longer than shown.');
  if (check.unsure) notes.push('The claps did not agree well. Take this as a rough reading, or check again.');
  if (check.clipped) notes.push('The claps were too loud for the microphone, so the reading is less exact.');
  if (check.noisy) notes.push('There was some noise in the room, so the reading is less exact.');
  $('notes').replaceChildren(...notes.map(n => make('li', n))); $('notes').hidden = !notes.length;

  const before = room.checks[room.checks.length - 2];
  $('compare').hidden = !before;
  if (before) {
    const said = sayChange(before, check), first = room.checks[0];
    $('compare-title').textContent = said.title; $('compare-main').textContent = said.main;
    const parts = [...said.parts];
    if (room.checks.length > 2) { const all = sayChange(first, check); if (all.percent !== undefined) parts.push(`Since the first check of this room: ${all.way === 'same' ? 'about the same' : `${all.way} ${all.percent}%`}.`); }
    $('compare-parts').replaceChildren(...parts.map(p => make('li', p)));
  }
  $('fixes').replaceChildren(...fixList(check).map(f => make('li', f)));
  $('room').focus({ preventScroll: true });
  $('result').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function prepare(name) {
  $('result').hidden = true; $('name').value = name; $('change').value = ''; refreshForm();
  (name ? $('change') : $('name')).focus();
  $('start').scrollIntoView({ block: 'nearest' });
}

/* All rooms, best for a voice first */
function showRank() {
  $('rank').hidden = !rooms.length;
  $('rooms').replaceChildren(...rankRooms(rooms).map(({ room, check, notes }) => {
    const li = make('li'), open = make('button', '', 'clp-open'), row = make('div', '', 'clp-row');
    open.type = 'button';
    open.append(make('strong', room.name), make('span', `${WORDS[roomWord(check.middle.time)].word}, ${sayTime(check.middle.time)}`));
    open.onclick = () => showResult(room);
    const rename = make('button', 'Rename'), drop = make('button', 'Delete');
    rename.type = drop.type = 'button';
    rename.setAttribute('aria-label', 'Rename ' + room.name); drop.setAttribute('aria-label', 'Delete ' + room.name);
    rename.onclick = () => renameRow(li, row, room);
    drop.onclick = async () => {
      if (!await askConfirm(`Delete ${room.name}?`, { detail: 'All its readings go too. This cannot be undone.' })) return;
      rooms = rooms.filter(r => r !== room); saveRooms(rooms);
      if ($('result').dataset.room === room.name) $('result').hidden = true;
      refreshForm(); showRank();
    };
    row.append(rename, drop);
    li.append(open, ...notes.map(n => make('p', n, 'clp-small')), row);
    return li;
  }));
}
function renameRow(li, row, room) {
  const form = make('form', '', 'clp-row'), input = make('input'), save = make('button', 'Save'), said = make('p', '', 'clp-small');
  input.type = 'text'; input.maxLength = 40; input.value = room.name; input.setAttribute('aria-label', 'New name'); said.setAttribute('role', 'status');
  form.append(input, save, said); row.replaceWith(form); input.focus(); input.select();
  form.onsubmit = e => {
    e.preventDefault();
    const name = input.value.trim(), other = findRoom(rooms, name);
    if (!name) return void (said.textContent = 'Type a name first.');
    if (other && other !== room) return void (said.textContent = 'You already have a room with that name.');
    if ($('result').dataset.room === room.name) { $('result').dataset.room = name; $('room').textContent = name; }
    room.name = name; saveRooms(rooms); refreshForm(); showRank();
  };
}

go.onclick = () => start();
$('name').oninput = refreshForm;
$('again').onclick = () => prepare($('result').dataset.room);
$('other').onclick = () => prepare('');
document.addEventListener('visibilitychange', () => { if (document.hidden && run) endWith('The check stopped', 'The page has to stay open while it listens. Start again when you are ready.', [['Try again', () => start()]]); });
refreshForm(); showRank();
worksOffline('/clap-check/');
