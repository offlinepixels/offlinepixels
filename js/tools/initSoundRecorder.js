// Wires the sound recorder: record any sound and see it on a chart, turn beatboxing into drums and MIDI, humming into notes, or rap over a beat. Recordings stay in this browser (IndexedDB sound-recorder). Only speech to text, off until ticked, may send audio out.
import { track } from '../lib/track.js';
import { worksOffline } from '../lib/worksOffline.js';
import { fft } from '../soundrecorder/fft.js';
import { quantile } from '../soundrecorder/quantile.js';
import { findHits } from '../soundrecorder/findHits.js';
import { findTempo, gridSteps } from '../soundrecorder/findTempo.js';
import { findNotes } from '../soundrecorder/findNotes.js';
import { hitsToNotes } from '../soundrecorder/hitsToNotes.js';
import { notesToHits } from '../soundrecorder/notesToHits.js';
import { soundGap } from '../soundrecorder/soundGap.js';
import { alikeSounds } from '../soundrecorder/alikeSounds.js';
import { openMic } from '../clapcheck/openMic.js';
import { steadyBeat } from '../soundrecorder/steadyBeat.js';
import { sameOrder } from '../soundrecorder/sameOrder.js';
import { micLevel } from '../soundrecorder/micLevel.js';
import { noteHz, noteSamples } from '../soundrecorder/noteSamples.js';
import { midiFile } from '../soundrecorder/midiFile.js';
import { wavFile } from '../soundrecorder/wavFile.js';
import { TIPS, STEPS } from '../soundrecorder/help.js';

const app = document.getElementById('sr');
const lasts = recording => recording.samples.length / recording.rate;   // seconds
const LONG_SLICE = 16384;       // long enough to separate engine multiples at idle; about 340 ms of sound per slice at 48 kHz
const LOW_END = { min: 5, max: 300, ticks: [50, 100, 150, 200, 250, 300] };   // even steps, so engine multiples are evenly spaced
const FULL = { min: 10, max: 16000, log: true, ticks: [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000] };
const BEAT = { min: 40, max: 16000, log: true, ticks: [50, 100, 200, 500, 1000, 2000, 5000, 10000] };
const HUM = { min: 60, max: 4500, log: true, ticks: [100, 200, 500, 1000, 2000, 4000] };
const RANGE_DB = 70;            // darkest color = this far below the loudest point
const MULTIPLES = 8;            // engine speed lines: 1x to 8x
const PAD = { left: 64, right: 34, top: 30, bottom: 46 };
const HINT = 'Point at the chart to read time, pitch and loudness.';
// One hue, dark to light: quiet to loud
const RAMP = [[13,13,13], [13,54,107], [37,97,176], [85,152,231], [158,197,244], [240,247,255]];

const $ = id => document.getElementById('sr-' + id);
const button = document.getElementById('go'), statusEl = $('status'), list = $('list');
const cards = [];
const mode = () => $('mode').value;                       // car, beat, hum or lyrics
const kindOf = recording => recording.kind || 'car';
const madeIn = recording => recording.madeIn || kindOf(recording);   // a hum turned into drums still belongs to Hum mode
const chosenBeat = () => cards.map(c => c.recording).find(rec => kindOf(rec) === 'beat' && String(rec.at) === $('backing').value);
const idleLabel = () => mode() === 'lyrics' ? `Record${Number($('bars').value) ? ` ${$('bars').value} bars` : ''}` : 'Record';

let lastTake = null;   // { card } after a recording, { recording } once undone

let stopTake = null;   // while recording: ends the take, keeping what was recorded
let pressed = null;    // how much was recorded when the press began, so the tap itself is not on the take
const pressing = () => { pressed = stopTake?.recorded() ?? null; };
button.addEventListener('pointerdown', pressing);
button.addEventListener('keydown', e => { if (!e.repeat) pressing(); });
button.addEventListener('click', () => { if (stopTake) stopTake(pressed); else if (!lastingTake) take(); });
let lastingTake = false;

// base: the beat to layer a new take onto, if any
async function take(base) {
  button.disabled = lastingTake = true;
  lockPlayback(true);
  statusEl.textContent = 'Allow the microphone if your browser asks.';
  try {
    const musical = mode() !== 'car', layer = base;
    if (mode() === 'hum' || mode() === 'lyrics') base = chosenBeat();
    if (mode() === 'lyrics' && !base) throw new Error('make a beat in Beat mode first, then pick it here.');
    if (base) await Promise.all(setsFor(base).map(loadSounds));
    const count = base ? base.bpm : musical ? Number($('count').value) : 0;
    if (count && (count < 40 || count > 240)) throw new Error('the count-in must be between 40 and 240 BPM, or empty.');
    const metronome = musical && $('metronome').checked;
    if (metronome && !count) throw new Error('set a count-in tempo to use the click.');
    const typing = mode() === 'lyrics' && $('typing').checked && Speech;
    const recording = await record({
      count, metronome, base, listen: typing ? listen : null,
      seconds: mode() === 'lyrics' && Number($('bars').value) ? Number($('bars').value) * 240 / count + 0.5 : Infinity
    });
    recording.at = Date.now();
    if (musical) {
      statusEl.textContent = 'Sorting your sounds…';
      await new Promise(resolve => setTimeout(resolve, 30));   // lets the words show before the work starts
    }
    if (mode() === 'hum') {
      const notes = findNotes(recording), bpm = count || findTempo(notes.map(n => n.time)) || 120;
      Object.assign(recording, { kind: 'hum', notes, bpm, snap: true, backing: base?.at, withBeat: !!base });
    } else if (mode() === 'lyrics') {
      Object.assign(recording, { kind: 'lyrics', bpm: count, bars: Math.max(1, Math.ceil((lasts(recording) - 0.5 - (recording.downbeat || 0)) * count / 240)), backing: base.at, words: recording.words || [] });
    } else if (mode() === 'beat') {
      Object.assign(recording, { kind: 'beat' }, findBeat(recording, count, { ...TUNING, ...lockedTuning() }));
      // Played to a click or another take: the tempo is known exactly
      if (metronome || layer) Object.assign(recording, { bpm: count, bpmSet: true, tempoFound: true, snap: true });
      // No clear repeat: your own timing, not a guess at where the beat falls
      else if (!metronome && !repeating(recording)) recording.snap = false;
      if (layer) Object.assign(recording, { layerOf: layer.at, on: true, shift: 0 });
    }
    else Object.assign(recording, {
      car: $('car').value.trim(), spot: $('spot').value.trim(), rpm: $('rpm').value, gear: $('gear').value
    });
    if ((mode() === 'beat' && !layer) || mode() === 'hum') {
      // A new beat starts as drums or your own sound, even if the last one was turned into a guitar
      const last = usualTurn(mode()), usual = mode() === 'beat' && TURNS[last]?.kind === 'hum' ? null : last;
      if (usual || recording.notes?.some(n => n.whistle)) applyTurn(recording, usual || 'whistle');
    }
    track('sound_recorder', { action: 'record', mode: mode() });
    // The next take counts in at this tempo, so a second beat fits the first
    if (kindOf(recording) === 'beat' && recording.tempoFound && !layer) $('count').value = recording.bpm;
    let saved = true;
    try { recording.id = await store('readwrite', s => s.add(recording)); } catch { saved = false; }
    setLastTake({ card: addCard(recording) });
    fillCompare(false);
    statusEl.textContent = (musical && recording.unheard ? 'I did not hear you in this one. Get closer to the microphone, end any call, and record again.'
      : recording.samples.every(v => Math.abs(v) < 0.0005)
      ? 'Done, but the sound was very quiet. Move closer to the sound and try again.'
      : layer ? 'Done. The new layer is added to your beat.'
      : mode() === 'lyrics' ? recording.speechProblem || (recording.words.length ? 'Done. Fix any wrong words in the lines below.' : typing ? 'Done. No words were heard, so write them in below.' : 'Done. Write your words in the lines below.')
      : mode() === 'beat' ? 'Done. Press Play my recording first, to check that it heard you.' : 'Done. Brighter means louder.') +
      (musical && recording.phoneQuality ? ' Your microphone is sending phone-call sound, which loses the sharp parts. End any call, or switch off a Bluetooth headset, and it will work better.' : '') +
      (recording.cutShort ? ' The microphone stopped early, so this is what was recorded until then.' : '') +
      (saved ? '' : ' This browser could not save it, so it will be gone when you close the page.');
  } catch (err) {
    statusEl.textContent = explain(err);
  }
  button.disabled = lastingTake = false;
  lockPlayback(false);
  button.textContent = idleLabel();
}

function setLastTake(value) {
  lastTake = value;
  $('undo').hidden = !value;
  $('undo').textContent = value?.recording ? 'Bring take back' : 'Undo last take';
}
$('undo').addEventListener('click', async () => {
  const { card, recording } = lastTake;
  try {
    if (card) {
      await removeCard(card);
      setLastTake({ recording: card.recording });
    } else {
      if (recording.id !== undefined) await store('readwrite', s => s.put(recording));
      setLastTake({ card: addCard(recording) });
      fillCompare(false);
    }
  } catch { statusEl.textContent = 'That could not be undone in this browser.'; }
});

async function removeCard(card) {
  if (card.recording.id !== undefined) await store('readwrite', s => s.delete(card.recording.id));
  stopPlaying();
  cards.splice(cards.indexOf(card), 1);
  card.el.remove();
  if (lastTake?.card === card) setLastTake(null);
  baseCard(card.recording)?.show();
  cards.filter(c => c.recording.backing === card.recording.at).forEach(c => c.show());
  cards.filter(c => c.recording.layerOf === card.recording.at).forEach(c => c.show());
  fillCompare();
}

// Recordings stay in this browser (IndexedDB). Nothing is uploaded.
function store(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('sound-recorder', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('recordings', { keyPath: 'id', autoIncrement: true });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('recordings', mode);
      const request = action(tx.objectStore('recordings'));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

const describe = rec => rec.kind ? { beat: 'Beat', hum: 'Hum', lyrics: 'Lyrics' }[rec.kind] : [rec.car || 'Sound', rec.spot && 'phone at ' + rec.spot,
  rec.rpm && Number(rec.rpm).toLocaleString('en-US') + ' RPM', rec.gear].filter(Boolean).join(' · ');
const when = rec => new Date(rec.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

// iPhones: play even with the silent switch on, and let the mic and speaker work together
function soundFor(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {}
}

// One recording plays at a time
let playing = null;
function stopPlaying() {
  if (!playing) return;
  playing.button.textContent = playing.label;
  playing.ctx.close();
  playing = null;
}
// schedule(ctx, start, after) books the sounds later than after and returns the source that ends last.
// timing() gives the tempo and, for a loop, its bars. With it, an edit is heard while the sound plays.
function play(playButton, schedule, timing) {
  const again = playing?.button === playButton;
  stopPlaying();
  if (again) return;
  soundFor('playback');
  const ctx = new AudioContext();
  ctx.booked = [];
  playing = { ctx, button: playButton, label: playButton.textContent, schedule, timing, start: ctx.currentTime + 0.1, ...timing?.() };
  playButton.textContent = 'Stop';
  bookSounds(0);
}
function bookSounds(after) {
  const { ctx, schedule, start } = playing, last = schedule(ctx, start, after);
  if (!last) return stopPlaying();
  last.onended = () => { if (playing?.ctx === ctx) stopPlaying(); };
}
// Every sound starts through here, so the ones still to come can be swapped after an edit
function startSound(node, at, ...rest) {
  node.start(...rest.length ? rest : [at]);
  node.context.booked?.push({ node, at });
}
// After an edit: sounds already ringing ring on, the rest is booked again from the same place in the music
function refreshPlaying() {
  if (!playing?.timing) return;
  const { ctx, bpm, bars, start } = playing, cut = ctx.currentTime + 0.02;
  for (const { node, at } of ctx.booked) {
    node.onended = null;
    if (at > cut) node.disconnect();
  }
  ctx.booked = ctx.booked.filter(({ at }) => at <= cut && at > cut - 5);
  Object.assign(playing, playing.timing());
  let place = (cut - start) * bpm / 240;   // in bars
  if (bars && place > 0) place = place % bars % playing.bars;
  playing.start = cut - place * 240 / playing.bpm;
  bookSounds(cut);
}
// The mic records quietly, since its automatic volume is off. This brings a recording up to a normal level.
const loudness = samples => Math.min(100, 0.8 / samples.reduce((top, v) => Math.max(top, Math.abs(v)), 0.001));
function playRecording(ctx, recording, at = ctx.currentTime, from = 0) {
  const buffer = ctx.createBuffer(1, recording.samples.length, recording.rate);
  buffer.copyToChannel(recording.samples, 0);
  const source = new AudioBufferSourceNode(ctx, { buffer });
  source.connect(new GainNode(ctx, { gain: loudness(recording.samples) })).connect(ctx.destination);
  source.start(at, from);
  return source;
}
// The mic would pick up playback, so nothing plays while recording
function lockPlayback(locked) {
  if (locked) stopPlaying();
  $('mode').disabled = $('undo').disabled = locked;
  app.querySelectorAll('.play, .add-layer').forEach(b => { b.disabled = locked; });
}

function watchPointer(chart) {
  chart.canvas.addEventListener('pointermove', e => readPoint(chart, e));
  chart.canvas.addEventListener('pointerdown', e => readPoint(chart, e));
  chart.canvas.addEventListener('pointerleave', () => { chart.readout.textContent = HINT; });
}

// Before and after: two recordings on one loudness scale
const carRecordings = () => cards.map(c => c.recording).filter(rec => !rec.kind);
const pickers = [$('before'), $('after')];
const sides = pickers.map(select => {
  const box = select.closest('div');
  const side = { canvas: box.querySelector('canvas'), readout: box.querySelector('.readout'), rpmNote: box.querySelector('.rpm-note'), recording: null, view: null };
  watchPointer(side);
  select.addEventListener('change', drawCompare);
  return side;
});

// Starts with the newest recording and the last earlier one of the same car.
// keep: hold on to the current picks where they still exist.
function fillCompare(keep = true) {
  const old = sides.map(side => side.recording);
  const recs = carRecordings();
  fillBeats();
  // Open for newcomers, folded once there is something to look at
  if ($('help').dataset.mode !== mode()) {
    $('help').dataset.mode = mode();
    $('help').open = !cards.some(c => madeIn(c.recording) === mode());
    showHelp();
  }
  $('empty').hidden = cards.some(c => madeIn(c.recording) === mode());
  $('empty').textContent = {
    car: 'Make a recording. Its chart, Play button, RPM lines and pitch range will appear here. With two recordings you also get before and after.',
    beat: 'Record a beat with your mouth. Its drum pattern, tempo, Play beat and Save MIDI will appear here.',
    hum: 'Hum a tune. Its notes, Play as notes and Save MIDI will appear here.',
    lyrics: 'Pick a beat, put on headphones and rap over it. Your words will appear here, bar by bar.'
  }[mode()];
  $('range-row').hidden = mode() !== 'car' || !recs.length;
  $('compare').hidden = mode() !== 'car' || recs.length < 2;
  if (recs.length < 2) { sides.forEach(side => { side.recording = side.view = null; }); return; }
  const after = recs.at(-1), earlier = recs.slice(0, -1);
  const sameCar = rec => rec.car.toLowerCase() === after.car.toLowerCase();
  const first = [earlier.findLast(sameCar) || earlier.at(-1), after];
  let picks = first.map((rec, i) => keep && recs.includes(old[i]) ? old[i] : rec);
  if (picks[0] === picks[1]) picks = first;
  pickers.forEach((select, i) => {
    select.replaceChildren(...recs.map((rec, n) => new Option(when(rec) + ' · ' + describe(rec), n)).reverse());
    select.value = recs.indexOf(picks[i]);
  });
  drawCompare();
}

function drawCompare() {
  sides.forEach((side, i) => {
    side.recording = carRecordings()[pickers[i].value];
    side.canvas.setAttribute('aria-label', `Spectrogram, ${i ? 'after' : 'before'}: ` + describe(side.recording));
  });
  const [a, b] = sides.map(side => side.recording);
  const scale = pitchScale(a, b);
  sides.forEach(side => measure(side, scale));
  if (sides.some(side => !side.view)) return;
  const loudest = Math.max(...sides.map(side => side.view.peakDb));
  sides.forEach(side => paint(side, loudest, 'the loudest point of the two'));
  const differ = [['car', 'What it is'], ['spot', 'Phone position'], ['rpm', 'RPM'], ['gear', 'Gear']]
    .filter(([key]) => a[key].toLowerCase() !== b[key].toLowerCase()).map(([, name]) => name);
  $('mismatch').textContent = a === b ? 'Both sides show the same recording.'
    : differ.length ? `Different between the two: ${differ.join(', ')}. That can change the sound too.` : '';
}

// Newest first, each with its own notes
function addCard(recording) {
  const el = document.createElement('section');
  el.className = 'card';
  el.innerHTML = `<header><div><h2></h2><p class="when"></p></div><div class="actions"><button type="button" class="play">Play my recording</button><button type="button" class="save-sound">Save sound</button><button type="button" class="delete">Delete</button></div></header>
    <p class="words"></p><canvas role="img"></canvas><p class="readout"></p><p class="rpm-note"></p>
    <div class="turn"></div><div class="beat"></div><label class="fix">What fixed it <input type="text" maxlength="200" autocomplete="off" placeholder="Fill in once it is fixed"><span role="status"></span></label>`;
  const notes = describe(recording);
  el.querySelector('h2').textContent = notes;
  el.querySelector('.when').textContent = when(recording);
  const card = { el, recording, canvas: el.querySelector('canvas'), readout: el.querySelector('.readout'), rpmNote: el.querySelector('.rpm-note'), view: null };
  card.canvas.setAttribute('aria-label', 'Spectrogram, ' + notes + '. Time across, pitch going up, brighter means louder.');
  watchPointer(card);
  const playButton = el.querySelector('.play');
  playButton.addEventListener('click', () => play(playButton, ctx => playRecording(ctx, recording)));
  el.querySelector('.save-sound').addEventListener('click', () => {
    const gain = loudness(recording.samples), day = new Date(recording.at).toLocaleDateString('en-CA');
    download(wavFile(recording.samples.map(v => v * gain), recording.rate), 'audio/wav', `sound-${day}.wav`);
    track('sound_recorder', { action: 'save_sound', mode: mode() });
  });
  el.querySelector('.delete').addEventListener('click', async () => {
    if (!confirm('Delete this recording?')) return;
    clearTimeout(fixTimer);
    try {
      await removeCard(card);
    } catch { statusEl.textContent = 'That recording could not be deleted.'; }
  });
  // The fix is the label for this sound; it is filled in later and saved as it is typed
  const fix = el.querySelector('.fix input'), fixStatus = el.querySelector('.fix span');
  fix.value = recording.fix || '';
  let fixTimer;
  const saveFix = async () => {
    clearTimeout(fixTimer);
    if (fix.value.trim() === (recording.fix || '')) return;
    recording.fix = fix.value.trim();
    try {
      if (recording.id === undefined) throw new Error('not stored');
      await store('readwrite', s => s.put(recording));
      fixStatus.textContent = 'Saved';
    } catch { fixStatus.textContent = 'Could not be saved in this browser'; }
  };
  fix.addEventListener('input', () => {
    fixStatus.textContent = '';
    clearTimeout(fixTimer);
    fixTimer = setTimeout(saveFix, 500);
  });
  fix.addEventListener('change', saveFix);
  const kind = kindOf(recording);
  el.querySelector('.fix').classList.toggle('hidden', kind !== 'car');
  el.classList.toggle('hidden', madeIn(recording) !== mode());
  if (kind === 'lyrics') for (const q of ['canvas', '.readout', '.rpm-note']) el.querySelector(q).classList.add('hidden');
  if (kind === 'beat' || kind === 'hum') buildTurn(card);
  if (kind !== 'car') ({ beat: buildBeat, hum: buildHum, lyrics: buildLyrics })[kind](card);
  list.prepend(el);
  cards.push(card);
  baseCard(recording)?.show();
  draw(card);
  return card;
}

function explain(err) {
  if (err.name === 'NotAllowedError') return 'The microphone is blocked. Allow it in your browser settings, then try again.';
  if (err.name === 'Stopped') return 'Stopped before anything was recorded.';
  if (err.name === 'NotFoundError') return 'No microphone was found.';
  return 'Recording failed: ' + err.message;
}

// The bar under the Record button: moves with your voice, and says so when nothing comes in
const NOT_HEARD = 'I cannot hear you yet. Get closer to the microphone. If you are on a call, end it first, because a call can take the microphone.';
function showLevel(level, name) {
  $('level').hidden = !level;
  if (!level) return;
  $('level').querySelector('i').style.width = `${Math.round(level.level * 100)}%`;
  const text = name ? `Listening with: ${name}` : '';
  if ($('mic').textContent !== text) $('mic').textContent = text;
}

// Collects raw samples, so nothing is lost to audio compression.
// countBpm: play four clicks at this tempo first; 0 for none
// metronome: keep clicking while recording. base: a beat to play along with.
// listen: starts speech to text and returns a function that ends it with the timed words.
async function record({ count: countBpm, metronome, base, listen, seconds }) {
  if (!navigator.mediaDevices || !window.AudioWorkletNode) {
    throw new Error('open this page over https or on localhost in a current browser.');
  }
  soundFor('play-and-record');
  const ctx = new AudioContext();
  let stream, timer, listening, awake;
  try {
    // Voice clean-up would erase the steady hums and rattles we want to see.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    await ctx.resume();
    const code = `registerProcessor('tap', class extends AudioWorkletProcessor {
      process(inputs) { if (inputs[0][0]) this.port.postMessage({ time: currentTime, part: inputs[0][0].slice() }); return true; }
    });`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }

    const parts = [], most = seconds * ctx.sampleRate;
    let filled = 0, heardAt = performance.now();
    navigator.wakeLock?.request('screen').then(lock => { awake = lock; if (ctx.state === 'closed') lock.release(); }).catch(() => {});
    const tap = new AudioWorkletNode(ctx, 'tap', { channelCount: 1, channelCountMode: 'explicit' });
    // Recording opens just before beat one, after the last click has died away
    const beat = countBpm ? 60 / countBpm : 0, firstClick = ctx.currentTime + 0.2;
    const startAt = countBpm ? firstClick + 4 * beat - 0.06 : 0;
    // Booked a little ahead, since nobody knows how long the take will be
    let clicked = 0;
    const bookClicks = () => { for (; countBpm && (metronome || clicked < 4) && firstClick + clicked * beat < ctx.currentTime + 2; clicked++) {
      const i = clicked;
      const at = firstClick + i * beat, gain = new GainNode(ctx, { gain: 0 });
      const click = new OscillatorNode(ctx, { frequency: i % 4 ? 1000 : 1500 });
      gain.gain.setValueAtTime(0.4, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
      click.connect(gain).connect(ctx.destination);
      click.start(at); click.stop(at + 0.05);
    } };
    if (base) playDrums(ctx, base, true, firstClick + 4 * beat);
    let told = !countBpm;
    const label = text => { if (button.textContent !== text) button.textContent = text; };
    const heardBy = stream.getAudioTracks()[0], level = micLevel(ctx.sampleRate);
    let warned = false;
    const showTime = () => {
      bookClicks();
      showLevel(level, heardBy.label);
      if (ctx.currentTime < startAt) return label(`Count ${Math.min(4, Math.max(1, 1 + Math.floor((ctx.currentTime - firstClick) / beat)))}`);
      if (!told) {
        told = true;
        statusEl.textContent = 'Recording. Tap Stop when you are done.';
      }
      const deaf = mode() !== 'car' && level.heard < 0.04;
      if (deaf !== warned && (!deaf || level.total > 3)) {
        warned = deaf;
        statusEl.textContent = deaf ? NOT_HEARD : 'I hear you. Tap Stop when you are done.';
      }
      const now = Math.floor(filled / ctx.sampleRate);
      label(`Stop  ${Math.floor(now / 60)}:${String(now % 60).padStart(2, '0')}`);
    };
    statusEl.textContent = {
      car: 'Listening. Hold still near the sound, and tap Stop when you have it.',
      beat: countBpm ? 'Start your beat right after four clicks.' : 'Go. Make your beat, and tap Stop when you are done.',
      hum: countBpm ? 'Start humming right after four clicks.' : 'Go. Hum or whistle your tune, and tap Stop when you are done.',
      lyrics: 'Start right after four clicks.'
    }[mode()];
    listening = listen?.(() => ctx.currentTime - startAt, stream.getAudioTracks()[0]);
    showTime();
    let cut = Infinity, cutShort = false;
    await new Promise((resolve, reject) => {
      // A lost microphone or a locked phone ends the take, but what was recorded is kept
      const lost = problem => { if (filled > ctx.sampleRate) { cutShort = true; resolve(); } else reject(new Error(problem)); };
      timer = setInterval(() => {
        showTime();
        if (performance.now() - heardAt > 6000) lost('the microphone stopped sending sound.');
      }, 50);
      stream.getAudioTracks()[0].onended = () => lost('the microphone was disconnected.');
      stopTake = at => { cut = (at ?? filled) - Math.round(0.04 * ctx.sampleRate); resolve(); };
      stopTake.recorded = () => filled;
      button.disabled = false;
      tap.port.onmessage = ({ data }) => {
        heardAt = performance.now();
        if (data.time < startAt || filled >= most) return;
        parts.push(data.part);
        level.add(data.part);
        filled += data.part.length;
        if (filled >= most) resolve();
      };
      ctx.createMediaStreamSource(stream).connect(tap);
      tap.connect(ctx.destination);   // keeps the node running; its output is silent
    });
    stopTake = null;
    clearInterval(timer);
    button.disabled = true;
    label('One moment…');
    const samples = new Float32Array(Math.max(0, Math.min(filled, most, cut)));
    let at = 0;
    for (const part of parts) { if (at >= samples.length) break; samples.set(part.subarray(0, samples.length - at), at); at += part.length; }
    if (samples.length < 0.3 * ctx.sampleRate) throw Object.assign(new Error(), { name: 'Stopped' });
    if (samples.every(v => v === 0)) throw new Error('the microphone sent only silence. Check that it is not muted.');
    const recording = { samples, rate: ctx.sampleRate };
    Object.defineProperty(recording, 'cutShort', { value: cutShort });   // not stored
    Object.defineProperty(recording, 'unheard', { value: level.heard < 0.04 });
    // Calls and many Bluetooth headsets send only the lower half of the sound, so hats and snares go missing
    Object.defineProperty(recording, 'phoneQuality', { value: Math.min(ctx.sampleRate, heardBy.getSettings().sampleRate || Infinity) <= 24000 });
    // Where beat one falls in the recording, allowing for the delay out to the ears and in from the mic
    if (countBpm) recording.downbeat = 0.06 + (ctx.outputLatency || ctx.baseLatency || 0) +
      (stream.getAudioTracks()[0].getSettings().latency || 0);
    if (listening) {
      button.textContent = 'Writing your words…';
      Object.assign(recording, await listening.finish());
    }
    return recording;
  } finally {
    clearInterval(timer);
    showLevel(null);
    stopTake = null;
    awake?.release().catch(() => {});
    listening?.stop();
    if (stream) stream.getTracks().forEach(t => t.stop());
    ctx.close();
  }
}

// Loudness in dB for every pixel: columns are time, rows are pitch (log scale)
function analyse({ samples, rate, kind }, cols, rows, scale) {
  const FFT_SIZE = { beat: 2048, hum: 4096 }[kind] || LONG_SLICE;   // short slices keep drum hits sharp
  const db = new Float32Array(cols * rows);
  const win = Float64Array.from({ length: FFT_SIZE }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FFT_SIZE));
  const re = new Float64Array(FFT_SIZE), im = new Float64Array(FFT_SIZE), mag = new Float64Array(FFT_SIZE / 2 + 1);
  const edge = y => scale.at(1 - y / rows) * FFT_SIZE / rate;
  const offset = samples.reduce((sum, v) => sum + v, 0) / samples.length;   // a mic's constant offset is not sound
  // In a long take one column covers more time than one slice: look at several and keep the loudest
  const slices = Math.min(8, Math.max(1, Math.round(samples.length / cols / FFT_SIZE)));
  let peakDb = -Infinity;
  for (let x = 0; x < cols; x++) {
    mag.fill(0);
    for (let k = 0; k < slices; k++) {
      const start = Math.round((x + (k + 0.5) / slices) / cols * samples.length) - FFT_SIZE / 2;
      for (let i = 0; i < FFT_SIZE; i++) { re[i] = ((samples[start + i] ?? offset) - offset) * win[i]; im[i] = 0; }
      fft(re, im);
      for (let i = 0; i < mag.length; i++) mag[i] = Math.max(mag[i], Math.hypot(re[i], im[i]) * 4 / FFT_SIZE);
    }
    for (let y = 0; y < rows; y++) {
      const mid = edge(y + 0.5), i = Math.min(Math.floor(mid), mag.length - 2);
      let m = mag[i] + (mag[i + 1] - mag[i]) * (mid - i);
      // High up, one pixel covers several FFT bins: keep the loudest
      for (let b = Math.ceil(edge(y + 1)); b < edge(y) && b < mag.length; b++) m = Math.max(m, mag[b]);
      const level = 20 * Math.log10(m + 1e-9);
      db[y * cols + x] = level;
      if (level > peakDb) peakDb = level;
    }
  }
  return { db, peakDb };
}

function color(t) {
  const p = Math.max(0, Math.min(1, t)) * (RAMP.length - 1), i = Math.min(Math.floor(p), RAMP.length - 2);
  return RAMP[i].map((v, k) => v + (RAMP[i + 1][k] - v) * (p - i));
}

// Pitch axis: at() turns height (0 bottom, 1 top) into Hz, height() goes back
function pitchScale(...recordings) {
  const range = recordings[0].kind === 'beat' ? BEAT : recordings[0].kind === 'hum' ? HUM : $('range').value === 'low' ? LOW_END : FULL, { min, log } = range;
  const max = Math.min(range.max, ...recordings.map(rec => rec.rate / 2));
  return {
    min, max, ticks: range.ticks,
    at: f => log ? min * (max / min) ** f : min + (max - min) * f,
    height: hz => log ? Math.log(hz / min) / Math.log(max / min) : (hz - min) / (max - min)
  };
}

function draw(card) {
  measure(card, pitchScale(card.recording));
  if (card.view) paint(card, card.view.peakDb, 'the loudest point');
}

function measure(chart, scale) {
  const W = chart.canvas.clientWidth, H = chart.canvas.clientHeight;
  const w = Math.floor(W - PAD.left - PAD.right), h = H - PAD.top - PAD.bottom;
  chart.view = w < 1 ? null : { ...analyse(chart.recording, w, h, scale), w, h, W, H, scale };
}

// loudest: the level drawn brightest; loudestName: what the readout calls it
function paint(chart, loudest, loudestName) {
  const { canvas, readout, view, recording } = chart;
  const { db, w, h, W, H, scale } = view, dpr = window.devicePixelRatio || 1;
  Object.assign(view, { loudest, loudestName });
  const img = new ImageData(w, h);
  for (let i = 0; i < db.length; i++) {
    const [r, g, b] = color(1 + (db[i] - loudest) / RANGE_DB);
    img.data.set([r, g, b, 255], i * 4);
  }
  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  tmp.getContext('2d').putImageData(img, 0, 0);

  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  g.drawImage(tmp, PAD.left, PAD.top, w, h);
  g.strokeStyle = '#383835';
  g.strokeRect(PAD.left - 0.5, PAD.top - 0.5, w + 1, h + 1);

  g.font = '13px system-ui, sans-serif';
  g.fillStyle = '#c3c2b7';
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const hz of scale.ticks) {
    if (hz > scale.max) continue;
    const y = PAD.top + h * (1 - scale.height(hz));
    g.fillText(hz.toLocaleString('en-US'), PAD.left - 10, y);
    g.fillRect(PAD.left - 6, Math.round(y), 5, 1);
  }
  g.textAlign = 'center'; g.textBaseline = 'top';
  const long = lasts(recording), every = [0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200].find(s => long / s <= Math.max(3, w / 48)) || 3600;
  for (let s = 0; s <= long + 0.01; s += every) {
    const x = PAD.left + w * s / long;
    g.fillRect(Math.round(x), PAD.top + h + 1, 1, 5);
    g.fillText(s, x, PAD.top + h + 9);
  }
  g.fillText('Time (seconds)', PAD.left + w / 2, PAD.top + h + 27);
  g.textAlign = 'left';
  g.fillText('Pitch (Hz)', 0, 6);

  // Engine speed lines: RPM / 60 is turns per second, then its multiples
  const turns = Number(recording.rpm) / 60;
  if (turns > 0) {
    g.save();
    g.strokeStyle = 'rgba(255, 176, 32, 0.75)';
    g.lineWidth = 1;
    g.setLineDash([3, 5]);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    let labelY = Infinity;
    for (let n = 1; n <= MULTIPLES; n++) {
      const hz = turns * n;
      if (hz < scale.min || hz > scale.max) continue;
      const y = Math.round(PAD.top + h * (1 - scale.height(hz))) + 0.5;
      g.beginPath(); g.moveTo(PAD.left, y); g.lineTo(PAD.left + w, y); g.stroke();
      if ([1, 2, 4, 8].includes(n) && labelY - y >= 14) { g.fillText(n + '×', PAD.left + w + 6, y); labelY = y; }
    }
    g.restore();
  }
  // Beat hits: a tick and letter at the top of the plot
  g.fillStyle = '#ffb020';
  for (const hit of recording.kind === 'beat' ? recording.hits : []) {
    if (hit.drum === 'none') continue;
    const x = Math.round(PAD.left + w * hit.time / long);
    g.fillRect(x, PAD.top, 1, 10);
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText(DRUMS[heardAs(recording, hit)].letter, x, PAD.top + 12);
  }

  // Hummed notes: a line at the pitch each one was heard as
  for (const n of recording.kind === 'hum' ? recording.notes : []) {
    const y = PAD.top + h * (1 - scale.height(noteHz(n.midi)));
    if (y < PAD.top || y > PAD.top + h) continue;
    g.fillRect(PAD.left + w * n.time / long, y - 1.5, w * n.length / long, 3);
  }

  chart.rpmNote.textContent = turns > 0
    ? `Dashed lines: engine speed, ${+turns.toFixed(1)} turns per second, and its multiples up to ${MULTIPLES}×.` : '';

  // Color key
  g.textBaseline = 'top';
  g.textAlign = 'left';
  const kw = 90, kx = PAD.left + w - kw - 36;
  for (let i = 0; i < kw; i++) {
    g.fillStyle = `rgb(${color(i / (kw - 1)).map(Math.round)})`;
    g.fillRect(kx + i, 8, 1.5, 10);
  }
  g.fillStyle = '#c3c2b7';
  g.fillText('Loud', kx + kw + 6, 6);
  g.textAlign = 'right';
  g.fillText('Quiet', kx - 6, 6);
  readout.textContent = HINT;
}

function readPoint({ canvas, view, readout, recording }, e) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor(e.clientX - box.left - PAD.left), y = Math.floor(e.clientY - box.top - PAD.top);
  if (!view || x < 0 || y < 0 || x >= view.w || y >= view.h) { readout.textContent = HINT; return; }
  const hz = view.scale.at(1 - (y + 0.5) / view.h);
  const below = Math.round(view.loudest - view.db[y * view.w + x]);
  readout.textContent = `${((x + 0.5) / view.w * lasts(recording)).toFixed(1)} s · ${hz < 100 ? hz.toFixed(1) : Math.round(hz).toLocaleString('en-US')} Hz · ` +
    (below ? `${below} dB below ${view.loudestName}` : view.loudestName);
}

// ---- Beat mode ----
const DRUMS = {
  kick:  { name: 'Kick',  letter: 'B', note: 36 },
  snare: { name: 'Snare', letter: 'K', note: 38 },
  hat:   { name: 'Closed hat', letter: 't', note: 42 },
  open:  { name: 'Open hat', letter: 'o', note: 46 },
  bass:  { name: 'Bass',  letter: 'M' },              // a hummed note, on its own MIDI track
  huh:   { name: 'Huh',   letter: 'H', note: 39 },
  click: { name: 'Click', letter: 'C', note: 37 },    // a tongue click
  none:  { name: 'Skip',  letter: '.' }
};

// sensitivity 1 to 10; gate in % of the loudest hits; kickTop and hatFrom are the cutoffs in Hz
const drumsOnly = recording => recording.kit === '808' || recording.kit === 'real';
// With drums alone, a low "mmm" is played, shown and saved as a kick
const heardAs = (recording, { drum }) => drum === 'bass' && drumsOnly(recording) ? 'kick' : drum;
const TUNING = { sensitivity: 5, gate: 16, kickTop: 300, hatFrom: 3500 };
// Locked settings are used for every new take; otherwise each take starts from the defaults
function lockedTuning() {
  try {
    const locked = JSON.parse(localStorage.getItem('sound-beat-lock'));
    return locked && { ...TUNING, ...locked };
  } catch { return null; }
}
function setLock(tuning) {
  try {
    if (tuning) localStorage.setItem('sound-beat-lock', JSON.stringify(tuning)); else localStorage.removeItem('sound-beat-lock');
  } catch { statusEl.textContent = 'This browser could not save the lock.'; }
  cards.filter(c => kindOf(c.recording) === 'beat').forEach(c => c.show());
}

// ---- Learned sounds: each hit you fix by hand teaches what that sound is like in your voice ----
const SOUNDS_KEPT = 30;     // per drum, newest first
const SAME_SOUND = 9, TAUGHT_SOUND = 14;   // once somebody has taught their sounds, those are trusted further
                            //       // average difference in dB below which two prints count as the same sound
let learned = [];           // { drum, print, from }
let taught = false;         // false until this browser has ever saved any
try { const saved = JSON.parse(localStorage.getItem('sound-learned')); if (Array.isArray(saved)) { learned = saved; taught = true; } } catch {}
function saveLearned() {
  taught = true;
  try { localStorage.setItem('sound-learned', JSON.stringify(learned)); }
  catch { statusEl.textContent = 'This browser could not save what it learned.'; }
}
// Skip teaches nothing: a real kick may be skipped just because it does not fit the beat
function learn(recording, hit) {
  const print = hit.print || findHits(recording, recording.tuning).find(h => Math.abs(h.time - hit.time) < 0.035)?.print;
  const from = `${recording.at} ${hit.time.toFixed(2)}`;
  learned = learned.filter(sound => sound.from !== from);
  if (print && hit.drum !== 'none') learned.unshift({ drum: hit.drum, print, from });
  learned = learned.filter((sound, i) => learned.slice(0, i).filter(s => s.drum === sound.drum).length < SOUNDS_KEPT);
}
// The closest sound you taught wins, if it is close enough. Otherwise the general rules stand.
function useLearned(hits) {
  const known = new Set(learned.filter(s => s.from.startsWith('teach')).map(s => s.drum)).size > 1;
  for (const hit of hits) {
    let nearest = known ? TAUGHT_SOUND : SAME_SOUND;
    for (const { drum, print } of learned) {
      const apart = soundGap(print, hit.print);
      if (apart < nearest) { nearest = apart; hit.drum = drum; }
    }
  }
  return hits;
}
function learnedText() {
  const counts = Object.entries(DRUMS).map(([key, { name }]) => [learned.filter(s => s.drum === key).length, name.toLowerCase()]).filter(([n]) => n);
  return counts.length ? `Learned from your fixes: ${counts.map(([n, name]) => `${n} ${name}`).join(', ')}. New takes are sorted with these.`
    : 'A sound got the wrong name? Tap it and pick the right one. The page remembers how you make it and uses that on your next takes.';
}

// A whistled take has no drum sounds in it, so its notes become the drums
const whistles = new WeakMap();
function whistledNotes(recording) {
  if (!whistles.has(recording.samples)) whistles.set(recording.samples, findNotes(recording).filter(n => n.whistle));
  return whistles.get(recording.samples);
}
function findBeat(recording, countBpm, tuning = TUNING) {
  const whistled = whistledNotes(recording);
  const hits = whistled.length > 2 ? notesToHits(whistled) : useLearned(findHits(recording, tuning)), bpm = findTempo(hits.map(h => h.time), countBpm);
  const heardBpm = bpm || countBpm || 120, repeat = bpm && steadyBeat(hits, heardBpm);
  let kept = repeat ? repeat.bpm : heardBpm;
  // Close to the count-in: that is the tempo that was meant, so every take at one count-in fits the others
  if (countBpm && Math.abs(kept / countBpm - 1) < 0.08) kept = countBpm;
  return { hits, bpm: kept, heardBpm, tempoFound: !!bpm, snap: !!bpm, countBpm, tuning };
}

// Finds the hits again after a tuning change. Labels and tempo set by hand are kept.
function retune(recording) {
  const found = findBeat(recording, recording.countBpm, recording.tuning);
  for (const hit of found.hits) {
    const mine = recording.fixes?.find(f => Math.abs(f.time - hit.time) < 0.035);
    if (mine) hit.drum = mine.drum;
  }
  recording.hits = found.hits;
  recording.heardBpm = found.heardBpm;
  if (!recording.bpmSet) Object.assign(recording, { bpm: found.bpm, tempoFound: found.tempoFound });
}

// Bass notes sit between about 41 and 131 Hz, whatever octave they were hummed in
function bassMidi({ midi = 36 }) {
  while (midi > 48) midi -= 12;
  while (midi < 28) midi += 12;
  return midi;
}

const AS_MADE = 0.9;
// The beat that keeps coming back in a take, or null. Layers keep their own shape, since they have to fit the beat under them.
function repeating(recording) {
  if (recording.steady === false || recording.layerOf !== undefined) return null;
  const fixes = recording.fixes || [];
  const hits = recording.hits.map(h => ({ ...h, drum: heardAs(recording, h), fixed: fixes.some(f => Math.abs(f.time - h.time) < 0.035) }));
  const same = steadyBeat(hits, recording.heardBpm || recording.bpm);
  if (!same || recording.steady) return same;
  // Unasked, only when it keeps the sounds you made in the order you made them. Otherwise it is offered, and you hear what you did
  const made = hits.filter(h => h.drum !== 'none').map(h => h.drum);
  const played = Array.from({ length: same.rounds }, () => same.hits.map(h => h.drum)).flat().slice(0, made.length);   // the last round may be cut short
  return sameOrder(made, played) >= AS_MADE ? same : null;
}

// The hits as played back and saved: seconds from the first hit, snapped to sixteenths if asked
function pattern(recording) {
  const { hits, bpm, snap, kit } = recording, same = repeating(recording);
  if (same) {
    return Array.from({ length: same.rounds }, (_, round) => same.hits.map(h => {
      const step = h.step + round * same.size;
      return { ...h, heardAt: h.time, step, time: step * 15 / bpm };
    })).flat();
  }
  const used = hits.filter(h => h.drum !== 'none').map(h => ({ ...h, drum: heardAs({ kit }, h) })), beat = 60 / bpm;
  const steps = gridSteps(used.map(h => h.time), beat);
  return used.map((h, i) => ({ ...h, heardAt: h.time, step: steps[i], time: snap ? steps[i] * beat / 4 : h.time - used[0].time }));
}

const baseCard = recording => cards.find(c => recording.layerOf !== undefined && c.recording.at === recording.layerOf);
const layersOf = recording => cards.map(c => c.recording).filter(rec => rec.layerOf === recording.at);

// What is played, looped and saved: the take plus its switched-on layers.
// A layer keeps its place against beat one; the take under it repeats if the layer is longer.
function arrangement(recording) {
  const same = repeating(recording), own = pattern(recording), ownBars = same ? same.rounds * same.size / 16 : loopBars(own), sixteenth = 15 / recording.bpm;
  const layers = layersOf(recording).filter(rec => rec.on).map(rec => {
    const used = rec.hits.filter(h => h.drum !== 'none');
    if (!used.length) return [];
    const first = Math.round((used[0].time - (rec.downbeat || 0)) * rec.bpm / 15) + (rec.shift || 0);
    return pattern({ ...rec, snap: recording.snap, kit: recording.kit }).map(h =>
      ({ ...h, source: rec, step: h.step + first, time: h.time * rec.bpm / recording.bpm + first * sixteenth }));
  }).filter(hits => hits.length);
  if (!layers.length) return { hits: own, bars: ownBars, layered: false };
  const bars = Math.max(ownBars, ...layers.map(loopBars)), steps = bars * 16, hits = [];
  for (let bar = 0; bar < bars; bar += ownBars) {
    for (const h of own) if (h.step < ownBars * 16) hits.push({ ...h, step: h.step + bar * 16, time: h.time + bar * 16 * sixteenth });
  }
  for (const h of layers.flat()) {
    const wrap = h.step < 0 ? steps : 0;
    hits.push({ ...h, step: h.step + wrap, time: h.time + wrap * sixteenth });
  }
  const seen = new Set();   // the same drum twice on one step is one hit
  const kept = hits.filter(h => {
    const key = h.drum + h.step;
    return h.step < steps && !seen.has(key) && seen.add(key);
  }).map(h => ({ ...h, time: Math.max(0, h.time) })).sort((a, b) => a.time - b.time);
  return { hits: kept, bars, layered: true };
}

// One row per drum, for beats where drums sound together
function lanesText({ hits, bars }) {
  return ['click', 'huh', 'open', 'hat', 'snare', 'kick', 'bass'].filter(drum => hits.some(h => h.drum === drum)).map(drum => {
    const on = new Set(hits.filter(h => h.drum === drum).map(h => h.step));
    const cells = Array.from({ length: bars * 16 }, (_, k) =>
      (on.has(k) ? DRUMS[drum].letter : '.') + (k % 16 === 15 ? '  | ' : k % 4 === 3 ? '  ' : ' '));
    return DRUMS[drum].name.padEnd(12) + cells.join('');
  }).join('\n');
}

function patternText(recording) {
  // Every round is the same, so one is enough to show
  const cells = [], same = repeating(recording), shown = same ? Math.ceil(same.size / 16) * 16 : Infinity;
  for (const h of pattern({ ...recording, snap: true })) if (h.step < shown) cells[h.step] = DRUMS[h.drum].letter;
  const bars = [];
  for (let i = 0; i < cells.length; i += 16) {
    const bar = Array.from({ length: 16 }, (_, k) => cells[i + k] || '.');
    bars.push([0, 4, 8, 12].map(k => bar.slice(k, k + 4).join(' ')).join('  '));
  }
  return bars.join('\n');
}

// Whole bars only, so the repeat lands on the beat; a short leftover at the end is dropped
function loopBars(hits) {
  const last = hits.at(-1)?.step ?? 0;
  return Math.max(1, Math.floor((last + 1) / 16 + 0.25));
}

// Cuts sounds out of a recording: returns clip(source, from, seconds, at, rate, volume) for this playback
const CLIP_LEAD = 0.012;   // keep a little before each sound, so its attack is not cut off
function voiceClips(ctx) {
  const loaded = new Map();
  const load = source => {
    // By time, since a beat may be passed around as a copy
    if (!loaded.has(source.at)) {
      const buffer = ctx.createBuffer(1, source.samples.length, source.rate);
      buffer.copyToChannel(source.samples, 0);
      loaded.set(source.at, { buffer, boost: loudness(source.samples) });
    }
    return loaded.get(source.at);
  };
  return (source, from, seconds, at, rate = 1, volume = 1) => {
    const { buffer, boost } = load(source), start = Math.max(0, from - CLIP_LEAD), lead = (from - start) / rate;
    const begin = Math.max(ctx.currentTime, at - lead), late = begin - (at - lead), ramp = late > 0 ? 0.001 : 0.004;
    const end = at + Math.max(0.03, seconds / rate);
    const node = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate }), gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, begin);
    gain.gain.linearRampToValueAtTime(boost * volume, begin + ramp);
    gain.gain.setValueAtTime(boost * volume, Math.max(begin + ramp, end - 0.015));
    gain.gain.linearRampToValueAtTime(0, end);
    node.connect(gain).connect(ctx.destination);
    startSound(node, at, begin, start + late * rate);
    node.stop(end);
    return node;
  };
}
// How long a hit sounds: until it has died away into the room noise, the next hit, or a limit
const roomNoise = new Map();
function hitLength(source, heardAt) {
  const { samples, rate, hits } = source, size = Math.round(rate / 100);
  const level = at => {
    const from = Math.max(0, Math.round(at * rate));
    let sum = 0;
    for (let i = from; i < from + size && i < samples.length; i++) sum += samples[i] ** 2;
    return Math.sqrt(sum / size);
  };
  if (!roomNoise.has(source.at)) {
    roomNoise.set(source.at, quantile(Array.from({ length: Math.floor(samples.length / size) }, (_, i) => level(i / 100)), 0.1));
  }
  const next = hits.find(h => h.time > heardAt + 0.001);
  const longest = hits.find(h => Math.abs(h.time - heardAt) < 0.001)?.drum === 'bass' ? 1.5 : 0.6;
  const most = Math.min(longest, (next ? next.time : samples.length / rate) - heardAt - CLIP_LEAD);
  let top = 0, calm = 0;
  for (let t = 0; t < most; t += 0.01) {
    const now = level(heardAt + t);
    top = Math.max(top, now);
    calm = now < Math.max(top * 0.05, roomNoise.get(source.at) * 1.5) ? calm + 1 : 0;
    if (calm === 3 && t > 0.03) return t;
  }
  return most;
}

// Recorded drums and guitar, all public domain (see the README.md in each folder)
// A raw 808 kick sits near 50 Hz, which laptop and phone speakers barely play. Driving it like an
// overloaded amp adds higher tones, so it can be heard anywhere. ring: seconds before it fades.
const KITS = {
  808: { folder: 'kit808', name: '808', drums: {
    kick: { drive: 7, ring: 0.28, volume: 0.85 }, snare: { drive: 4, ring: 0.15, volume: 0.75 }, hat: { drive: 2, ring: 1, volume: 0.45 },
    open: { drive: 2, ring: 1, volume: 0.45 }, huh: { file: 'clap', drive: 2.5, ring: 0.5, volume: 0.8 }, click: { drive: 1.5, ring: 1, volume: 0.6 }
  } },
  real: { folder: 'kitreal', name: 'drum kit', drums: {
    kick: { drive: 2.5, ring: 1, volume: 0.9 }, snare: { drive: 1.2, ring: 1, volume: 0.75 }, hat: { drive: 1, ring: 1, volume: 0.4 },
    open: { drive: 1, ring: 1, volume: 0.4 }, huh: { file: 'tom', drive: 1.5, ring: 1, volume: 0.8 }, click: { drive: 1, ring: 1, volume: 0.6 }
  } }
};
const GUITAR = [40, 45, 50, 55, 59, 64, 69, 74];   // the recorded notes; the others are the nearest one, sped up or slowed down
const loaded = { 808: {}, real: {}, guitar: {} }, loading = {};
async function soundFile(path) {
  const file = await fetch('/sound-recorder/' + path);
  if (!file.ok) throw new Error(path);
  return new OfflineAudioContext(1, 1, 44100).decodeAudioData(await file.arrayBuffer());
}
// Fetches one set of sounds, once. A set that is not used is never downloaded.
function loadSounds(set) {
  return loading[set] ??= (set === 'guitar' ? Promise.all(GUITAR.map(async midi => { loaded.guitar[midi] = await soundFile(`guitar/${midi}.wav`); }))
    : Promise.all(Object.entries(KITS[set].drums).map(async ([drum, { file = drum, drive, ring, volume }]) => {
      const buffer = await soundFile(`${KITS[set].folder}/${file}.wav`);
      const data = buffer.getChannelData(0), top = () => data.reduce((most, v) => Math.max(most, Math.abs(v)), 0.001), before = top();
      data.forEach((v, i) => {
        const x = v / before;
        data[i] = Math.tanh(drive * x + 0.25 * drive * x * x * (set === '808')) * Math.exp(-i / buffer.sampleRate / ring);
      });
      loaded[set][drum] = { buffer, volume: volume / top() };
    }))).then(() => { loading[set].done = true; }).catch(() => {
      delete loading[set];
      statusEl.textContent = `The ${set === 'guitar' ? 'guitar' : KITS[set].name} sounds could not be loaded, so simple sounds are used. Connect to the internet and try again.`;
    });
}
const setsFor = recording => {
  const backing = (kindOf(recording) === 'lyrics' || (recording.withBeat && kindOf(recording) === 'hum')) && beatAt(recording.backing);
  const own = kindOf(recording) === 'hum' ? recording.instrument === 'guitar' && 'guitar' : { 808: '808', drums: '808', real: 'real' }[recording.kit];
  return [own, ...(backing ? setsFor(backing) : [])].filter(Boolean);
};
// Runs at once when the sounds are there, so phones still count it as part of the tap
function withSounds(recording, then) {
  const missing = setsFor(recording).filter(set => !loading[set]?.done);
  if (!missing.length) return then();
  statusEl.textContent = 'Loading the sounds…';
  return Promise.all(missing.map(loadSounds)).then(() => { if (statusEl.textContent.startsWith('Loading')) statusEl.textContent = ''; return then(); });
}
const kitReady = loadSounds('808');

// after: leave out what comes earlier, for picking up in the middle
function playDrums(ctx, recording, loop, startAt = ctx.currentTime + 0.1, after = -1) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
  let last;
  const voice = (source, at, length, volume, filter) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    (filter ? source.connect(filter) : source).connect(gain).connect(ctx.destination);
    startSound(source, at); source.stop(at + length);
    return source;
  };
  const hiss = (at, length, volume, type, frequency) => {
    const source = new AudioBufferSourceNode(ctx, { buffer: noise });
    return voice(source, at, length, volume, new BiquadFilterNode(ctx, { type, frequency }));
  };
  const clip = voiceClips(ctx), mine = (recording.kit || 'voice') === 'voice', kit = loaded[recording.kit === 'real' ? 'real' : '808'];
  const pass = (start, hits) => hits.forEach(hit => {
    const { time, drum, level, heardAt, source = recording } = hit;
    if (start + time <= after) return;
    if (drum === 'bass' && !mine) {
      const at = start + time, end = at + (hit.length || 0.3);
      const gain = new GainNode(ctx, { gain: 0.35 + 0.3 * level });
      gain.gain.setValueAtTime(0.35 + 0.3 * level, end);
      gain.gain.linearRampToValueAtTime(0, end + 0.05);
      last = new AudioBufferSourceNode(ctx, { buffer: noteBuffer('bass', bassMidi(hit)) });
      last.connect(gain).connect(ctx.destination);
      startSound(last, at); last.stop(end + 0.05);
      return;
    }
    if (mine) { last = clip(source, heardAt, hitLength(source, heardAt), start + time); return; }
    if (kit[drum]) {
      last = new AudioBufferSourceNode(ctx, { buffer: kit[drum].buffer });
      last.connect(new GainNode(ctx, { gain: kit[drum].volume * (0.65 + 0.35 * level) })).connect(ctx.destination);
      startSound(last, start + time);
      return;
    }
    const at = start + time, volume = 0.3 + 0.5 * level;   // computed drums, if the files are missing
    if (drum === 'kick' || drum === 'click') {
      const deep = drum === 'kick' ? 1 : 8;
      const tone = new OscillatorNode(ctx, { frequency: 150 * deep });
      tone.frequency.setValueAtTime(150 * deep, at);
      tone.frequency.exponentialRampToValueAtTime(45 * deep, at + 0.12);
      last = voice(tone, at, 0.3 / deep, volume);
    } else if (drum === 'snare') {
      voice(new OscillatorNode(ctx, { frequency: 190 }), at, 0.1, volume * 0.5);
      last = hiss(at, 0.2, volume * 0.7, 'highpass', 1200);
    } else last = hiss(at, drum === 'open' ? 0.4 : 0.06, volume * 0.6, 'highpass', 7000);
  });
  const { hits: all, bars } = arrangement(recording), length = bars * 240 / recording.bpm;
  let start = startAt;
  if (!loop) { pass(start, all); return last; }
  const turn = ctx.turn = (ctx.turn || 0) + 1;   // an edit starts a new turn and ends this one
  const hits = all.filter(h => h.step < bars * 16);
  const ahead = () => {
    if (ctx.state === 'closed' || ctx.turn !== turn) return;
    const file = ctx instanceof OfflineAudioContext, until = file ? ctx.length / ctx.sampleRate : ctx.currentTime + 2.5;
    for (; start < until; start += length) pass(start, hits);
    if (!file) setTimeout(ahead, 500);
  };
  ahead();
  return {};   // plays until stopped
}

// Drums go on channel 10 with General MIDI drum notes, bass on channel 2, melodies on channel 1
function drumMidi(recording) {
  const { bpm } = recording, { hits } = arrangement(recording), parts = [];
  const drums = hits.filter(h => h.drum !== 'bass'), basses = hits.filter(h => h.drum === 'bass');
  if (drums.length) parts.push({ channel: 9, notes: drums.map(h => ({ time: h.time, length: 7.5 / bpm, note: DRUMS[h.drum].note, level: h.level })) });
  if (basses.length) parts.push({ channel: 1, program: 33, notes: basses.map(h => ({ time: h.time, length: h.length || 0.3, note: bassMidi(h), level: h.level })) });
  return midiFile(bpm, parts);
}
const melodyMidi = recording => midiFile(recording.bpm, [{
  channel: 0, program: INSTRUMENTS[recording.instrument].program,
  notes: arrangedMelody(recording).map(n => ({ time: n.time, length: n.length, note: n.midi, level: n.level }))
}]);

async function download(data, type, name) {
  // Opened from an iPhone's home screen there is no download list, so the share sheet saves the file
  const file = new File([data], name, { type });
  if (navigator.standalone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
// Renders the same thing the play button plays into a WAV file, in whole bars from beat one
async function saveAudio(button, name, bpm, bars, schedule) {
  const label = button.textContent, rate = 44100;
  button.disabled = true;
  button.textContent = 'Saving…';
  try {
    const ctx = new OfflineAudioContext(1, Math.round(bars * 240 / bpm * rate), rate);
    schedule(ctx);
    const data = (await ctx.startRendering()).getChannelData(0);
    const file = wavFile(data, rate);
    download(file, 'audio/wav', `${name}-${bpm}bpm.wav`);
    track('sound_recorder', { action: 'save_audio', mode: mode() });
  } catch { statusEl.textContent = 'The audio file could not be made.'; }
  button.textContent = label;
  button.disabled = false;
}
const barsNeeded = (seconds, bpm) => Math.max(1, Math.ceil(seconds * bpm / 240 - 0.01));

async function keep(recording) {
  if (recording.id === undefined) return;
  try { await store('readwrite', s => s.put(recording)); }
  catch { statusEl.textContent = 'That change could not be saved in this browser.'; }
}

// Plain words only: what is going wrong, and which way to slide
const SLIDERS = [
  { name: 'sensitivity', min: 1, max: 10, step: 1, label: 'Catch more hits',
    hint: 'Missing some hits? Slide right. Seeing hits you did not make? Slide left.' },
  { name: 'gate', min: 0, max: 60, step: 2, label: 'Ignore quiet noises',
    hint: 'Breaths or mouth clicks showing up as hits? Slide right. Soft hits disappearing? Slide left.' },
  { name: 'kickTop', min: 100, max: 800, step: 20, label: 'Kick or snare',
    hint: 'Kicks showing up as snares? Slide right. Snares showing up as kicks? Slide left.' },
  { name: 'hatFrom', min: 1000, max: 8000, step: 100, label: 'Snare or hat',
    hint: 'Snares showing up as hats? Slide right. Hats showing up as snares? Slide left.' }
];
function buildBeat(card) {
  const { recording, el } = card, box = el.querySelector('.beat');
  // Beats from before the noise gate keep their hits until a setting is touched
  recording.tuning = { ...TUNING, gate: 0, ...recording.tuning };
  box.innerHTML = `<p class="tempo-note"></p>
    <div class="hits"></div>
    <div class="learned"><p></p><button type="button" class="forget">Forget my sounds</button></div>
    <div class="tuning">
      ${SLIDERS.map(({ name, min, max, step, hint }) => `<label><span></span>
        <span class="slide"><input type="range" name="${name}" min="${min}" max="${max}" step="${step}"><span class="defmark">default</span></span>
        <small>${hint}</small></label>`).join('')}
    </div>
    <div class="beat-tools">
      <button type="button" class="lock"></button>
      <button type="button" class="reset">Reset to defaults</button>
    </div>
    <p class="lock-note"></p>
    <p class="steady-note"></p>
    <p class="pattern" tabindex="0" aria-label="Beat as text"></p>
    <div class="beat-tools main">
      <label>Tempo (BPM) <input type="number" min="40" max="240" step="0.1"></label>
      <label class="snap"><input type="checkbox"> Snap to the beat</label>
      <label class="snap steady"><input type="checkbox"> Keep one steady beat</label>
      <button type="button" class="play">Play beat</button>
      <button type="button" class="play loop"></button>
      <button type="button" class="wav">Save audio</button>
      <button type="button" class="midi">Save MIDI</button>
      <button type="button" class="add-layer">Record a layer (headphones)</button>
    </div>
    <div class="layers"></div>`;
  const find = q => box.querySelector(q), tempo = find('[type=number]'), snap = find('.snap:not(.steady) input'), steady = find('.steady input');
  const sliders = [...box.querySelectorAll('[type=range]')];
  const nameSlider = slider => {
    const { label } = SLIDERS.find(x => x.name === slider.name), same = Number(slider.value) === TUNING[slider.name];
    slider.closest('label').querySelector('span').textContent = label;
    slider.setAttribute('aria-valuetext', same ? 'default' : slider.value > TUNING[slider.name] ? 'right of default' : 'left of default');
  };
  for (const slider of sliders) {
    // The thumb is 16px wide, so its middle travels a little less than the full width
    const part = (TUNING[slider.name] - slider.min) / (slider.max - slider.min);
    slider.nextElementSibling.style.left = `calc(8px + (100% - 16px) * ${part})`;
  }
  snap.checked = recording.snap;
  recording.kit ??= 'voice';

  const chip = hit => {
    const pick = document.createElement('select');
    pick.append(...Object.entries(DRUMS).filter(([key]) => key !== 'bass' || !drumsOnly(recording)).map(([key, { name }]) => new Option(name, key)));
    pick.value = heardAs(recording, hit);
    pick.setAttribute('aria-label', `Hit at ${hit.time.toFixed(1)} seconds`);
    pick.classList.toggle('none', hit.drum === 'none');
    pick.addEventListener('change', () => {
      hit.drum = pick.value;
      // Kept apart from the hits, so it survives a hit coming and going with the sliders
      recording.fixes = [...(recording.fixes || []).filter(f => Math.abs(f.time - hit.time) >= 0.035), { time: hit.time, drum: hit.drum }];
      pick.classList.toggle('none', hit.drum === 'none');
      learn(recording, hit);
      saveLearned();
      changed();
      cards.forEach(c => c.showLearned?.());
    });
    return pick;
  };
  const showHits = () => find('.hits').replaceChildren(...recording.hits.map(chip));
  const showLayers = () => {
    find('.layers').replaceChildren(...layersOf(recording).map((layer, n) => {
      const row = document.createElement('div');
      row.className = 'layer';
      row.innerHTML = '<label><input type="checkbox"><span></span></label><button type="button">Earlier</button><button type="button">Later</button>';
      const [earlier, later] = row.querySelectorAll('button'), on = row.querySelector('input');
      row.querySelector('span').textContent = `Layer ${n + 1}`;
      on.checked = layer.on;
      const edit = async change => {
        Object.assign(layer, change);
        refreshPlaying();
        show();
        if (layer.id === undefined) return;
        try { await store('readwrite', s => s.put(layer)); }
        catch { statusEl.textContent = 'That change could not be saved in this browser.'; }
      };
      on.addEventListener('change', () => edit({ on: on.checked }));
      earlier.addEventListener('click', () => edit({ shift: (layer.shift || 0) - 1 }));
      later.addEventListener('click', () => edit({ shift: (layer.shift || 0) + 1 }));
      return row;
    }));
  };
  const showLearned = card.showLearned = () => {
    find('.learned p').textContent = learnedText();
    find('.forget').classList.toggle('hidden', !learned.length);
  };
  find('.forget').addEventListener('click', () => {
    if (!confirm('Forget every sound it learned from you? Your beats stay as they are.')) return;
    learned = [];
    saveLearned();
    cards.forEach(c => c.showLearned?.());
  });
  showLearned();
  const show = card.show = () => {
    const base = baseCard(recording), arranged = arrangement(recording), { bars } = arranged;
    const used = recording.hits.filter(h => h.drum !== 'none'), any = used.length > 0, name = base ? 'Layer' : 'Beat';
    showLayers();
    find('.add-layer').classList.toggle('hidden', !!base);
    // Tempo and the beat in words, above the chart
    el.querySelector('h2').textContent = !any ? name : recording.tempoFound
      ? `${name} · ${recording.bpm} BPM` : `${name} · no steady tempo found`;
    el.querySelector('.words').textContent = used.map(h => DRUMS[heardAs(recording, h)].name.toLowerCase()).join(', ');
    find('.tempo-note').textContent = !recording.hits.length
      ? 'No hits found. Slide Catch more hits to the right, or get closer to the mic and make each sound short and sharp.'
      : (recording.tempoFound ? '' : `Could not find a steady tempo, so it is set to ${recording.bpm}. `) +
        `B is kick, K is snare, t is closed hat, o is open hat, ${drumsOnly(recording) ? '' : 'M is bass, '}H is huh, C is a tongue click. Tap a hit to change it.`;
    const same = any && repeating(recording), canRepeat = same || (any && repeating({ ...recording, steady: true }));
    steady.checked = !!same;
    find('.steady').classList.toggle('hidden', !canRepeat);
    snap.closest('label').classList.toggle('hidden', !!same);
    find('.steady-note').textContent = base || !any ? '' : same ? `You repeated ${same.size === 8 ? 'half a bar' : same.size % 16 ? `${same.size} steps` : same.size === 16 ? 'one bar' : `${same.size / 16} bars`}, so every round plays the same way, at one tempo.`
      : canRepeat ? 'Playing every sound you made. Tick Keep one steady beat to make every round the same.' : 'No beat that repeats was found, so everything plays in the order you made it. For a steady beat, repeat the same bar three times or more.';
    find('.pattern').textContent = !any ? '' : arranged.layered ? lanesText(arranged) : patternText(recording);
    find('.pattern').classList.toggle('hidden', !any);
    // Stays in reach while playing, even if a slider leaves no hits for a moment
    find('.main').classList.toggle('hidden', !any && !find('.main').contains(playing?.button));
    const loopLabel = `Loop ${bars} ${bars === 1 ? 'bar' : 'bars'}`;
    if (playing?.button === find('.loop')) playing.label = loopLabel; else find('.loop').textContent = loopLabel;
    tempo.value = recording.bpm;
    const locked = lockedTuning();
    find('.lock').textContent = locked ? 'Unlock settings' : 'Lock settings';
    find('.lock').setAttribute('aria-pressed', !!locked);
    find('.lock-note').textContent = locked
      ? 'Locked. Every new take uses these settings.'
      : 'Not locked. Each new take starts from the defaults.';
    for (const slider of sliders) {
      slider.disabled = !!locked;
      slider.value = recording.tuning[slider.name];
      nameSlider(slider);
    }
    if (card.view) paint(card, card.view.peakDb, 'the loudest point');
  };
  const changed = async () => {
    refreshPlaying();
    show();
    baseCard(recording)?.show();
    if (recording.id === undefined || !cards.includes(card)) return;
    try { await store('readwrite', s => s.put(recording)); }
    catch { statusEl.textContent = 'That change could not be saved in this browser.'; }
  };

  let tuneTimer;
  const applyTuning = () => {
    if (kindOf(recording) !== 'beat') return;   // turned into an instrument meanwhile
    retune(recording);
    showHits();
    changed();
  };
  find('.lock').addEventListener('click', () => setLock(lockedTuning() ? null : recording.tuning));
  find('.reset').addEventListener('click', () => {
    clearTimeout(tuneTimer);
    recording.tuning = { ...TUNING };
    applyTuning();
    setLock(null);
  });
  for (const slider of sliders) {
    slider.addEventListener('input', () => {
      recording.tuning = { ...recording.tuning, [slider.name]: Number(slider.value) };
      nameSlider(slider);
      clearTimeout(tuneTimer);
      tuneTimer = setTimeout(() => {
        applyTuning();
      }, 200);
    });
  }
  tempo.addEventListener('change', () => {
    const bpm = Number(tempo.value);
    if (bpm >= 40 && bpm <= 240) {
      Object.assign(recording, { bpm, bpmSet: true, tempoFound: true });
      changed();
    } else tempo.value = recording.bpm;
  });
  snap.addEventListener('change', () => { recording.snap = snap.checked; changed(); });
  steady.addEventListener('change', () => { recording.steady = steady.checked; changed(); });
  find('.play').addEventListener('click', () => withSounds(recording, () => play(find('.play'),
    (ctx, start, after) => playDrums(ctx, recording, false, start, after), () => ({ bpm: recording.bpm }))));
  find('.loop').addEventListener('click', () => withSounds(recording, () => play(find('.loop'),
    (ctx, start, after) => playDrums(ctx, recording, true, start, after), () => ({ bpm: recording.bpm, bars: arrangement(recording).bars }))));
  find('.wav').addEventListener('click', () => {
    const { hits, bars } = arrangement(recording);
    withSounds(recording, () => saveAudio(find('.wav'), 'beat', recording.bpm, Math.max(bars, barsNeeded(hits.at(-1).time + 0.05, recording.bpm)), ctx => playDrums(ctx, recording, false, 0)));
  });
  find('.add-layer').addEventListener('click', () => take(recording));
  find('.midi').addEventListener('click', () => {
    download(drumMidi(recording), 'audio/midi', `beat-${recording.bpm}bpm.mid`);
    track('sound_recorder', { action: 'save_midi', mode: mode() });
  });
  showHits();
  show();
}

// ---- Turn it into: any beat, hum or whistle can become drums or an instrument ----
const TURNS = {
  real:    { name: 'Drums', kind: 'beat', kit: 'real' },
  808:     { name: '808 drums', kind: 'beat', kit: '808' },
  drums:   { name: '808 drums and bass', kind: 'beat', kit: 'drums' },
  guitar:  { name: 'Guitar', kind: 'hum' },
  piano:   { name: 'Piano', kind: 'hum' },
  bass:    { name: 'Bass', kind: 'hum' },
  whistle: { name: 'Whistle', kind: 'hum' },
  synth:   { name: 'Synth', kind: 'hum' },
  voice:   { name: 'My own sound', kit: 'voice' }
};
const ORDER = ['real', '808', 'drums', 'guitar', 'piano', 'bass', 'whistle', 'synth', 'voice'];
const turnOf = recording => kindOf(recording) === 'beat' ? recording.kit || 'voice' : recording.instrument || 'piano';
// The last choice in each mode is used for the next take
function usualTurn(from) {
  try { const turn = localStorage.getItem('sound-turn-' + from); return Object.hasOwn(TURNS, turn || '') ? turn : null; } catch { return null; }
}
function applyTurn(recording, turn) {
  const { kind = madeIn(recording), kit } = TURNS[turn];
  if (kind !== kindOf(recording)) recording.madeIn ??= kindOf(recording);
  if (kind === 'beat') {
    if (!recording.hits) {
      const { hits, bpm, tuning, tempoFound } = findBeat(recording, recording.countBpm, { ...TUNING, ...lockedTuning() });
      Object.assign(recording, { hits, tuning, tempoFound: true }, tempoFound && recording.bpm === 120 && { bpm });
    }
    recording.kit = kit;
  } else {
    if (!recording.notes) {
      const notes = findNotes(recording), hits = recording.hits.filter(h => h.drum !== 'none');
      recording.fromHits = notes.length < hits.length * 0.6;
      recording.notes = recording.fromHits ? hitsToNotes(hits) : notes;
    }
    recording.instrument = turn;
  }
  recording.kind = kind;
}
function buildTurn(card) {
  const { recording, el } = card, box = el.querySelector('.turn'), now = turnOf(recording);
  // A layer plays inside its beat, so it can only be drums
  const choices = ORDER.map(turn => [turn, TURNS[turn]]).filter(([, { kind }]) => recording.layerOf === undefined || kind !== 'hum');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Turn it into');
  box.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Turn it into' }), ...choices.map(([turn, { name }]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
    b.dataset.turn = turn;
    b.setAttribute('aria-pressed', turn === now);
    b.addEventListener('click', () => turnInto(card, turn));
    return b;
  }));
}
function turnInto(card, turn) {
  const { recording, el } = card, was = playing && el.querySelector('.beat').contains(playing.button) && (playing.button.classList.contains('loop') ? '.loop' : '.play');
  stopPlaying();
  applyTurn(recording, turn);
  if (recording.layerOf === undefined) try { localStorage.setItem('sound-turn-' + madeIn(recording), turn); } catch {}
  card.showLearned = null;
  buildTurn(card);
  (kindOf(recording) === 'beat' ? buildBeat : buildHum)(card);
  draw(card);
  fillBeats();
  cards.filter(c => c.recording.backing === recording.at).forEach(c => c.show());
  keep(recording);
  el.querySelector(`[data-turn="${turn}"]`).focus({ preventScroll: true });
  track('sound_recorder', { action: 'turn_into', turn, mode: mode() });
  const again = was && (el.querySelector('.beat ' + was) || el.querySelector('.beat .play'));
  if (again) again.click(); else setsFor(recording).forEach(loadSounds);
}

// ---- Teach it my sounds: pick one, make it three times, hear it back, so new takes are sorted by this voice ----
const LESSONS = [
  ['kick', 'Kick', 'the deep one, like boom'], ['snare', 'Snare', 'the sharp one, like kah'], ['hat', 'Closed hat', 'a short ts'],
  ['open', 'Open hat', 'a long tsss'], ['click', 'Tongue click', 'click your tongue'], ['huh', 'Huh', 'a short huh or hey'], ['bass', 'Bass', 'hold an mmm for half a second']
];
const EXAMPLES = 3;
let teaching = null;
function lessonText(title, text) { $('teach-title').textContent = title; $('teach-text').textContent = text; }
function lessonButtons(list) {
  $('teach-buttons').replaceChildren(...list.map(([textContent, act]) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent }); b.addEventListener('click', act); return b; }));
}
function dots(done) { $('teach-dots').replaceChildren(...Array.from({ length: done < 0 ? 0 : EXAMPLES }, (_, i) => Object.assign(document.createElement('i'), { className: i < done ? 'on' : '' }))); }
function endTeaching() {
  if (teaching) { clearInterval(teaching.timer); teaching.mic?.close(); teaching.out?.close(); teaching = null; }
  $('teach-level').hidden = true;
  button.disabled = lastingTake = false;
  lockPlayback(false);
  $('teach').disabled = false;
}
async function teach() {
  if (lastingTake) return;
  const me = teaching = { lesson: null, got: [] };
  button.disabled = lastingTake = true;
  lockPlayback(true);
  $('teach').disabled = true;
  $('teach-box').hidden = false;
  dots(-1);
  const close = () => { endTeaching(); $('teach-box').hidden = true; };
  lessonText('Teach it your sounds', 'Allow the microphone if your browser asks.');
  lessonButtons([['Cancel', close]]);
  $('teach-box').scrollIntoView({ block: 'center' });
  const failed = text => { endTeaching(); dots(-1); lessonText('That did not work', text); lessonButtons([['Close', () => { $('teach-box').hidden = true; }]]); };
  try {
    if (!navigator.mediaDevices || !window.AudioWorkletNode) throw new Error('open this page over https in a current browser.');
    soundFor('play-and-record');
    me.out = new AudioContext();
    me.mic = await openMic(part => me.hear(part), () => teaching === me && failed('The microphone stopped. Try again when it is free.'));
    if (teaching !== me) return me.mic.close();
  } catch (err) { if (teaching === me) failed(explain(err)); return; }
  const { rate } = me.mic;
  let parts = [], length = 0, checked = 0, wait = 0, level = micLevel(rate);
  me.hear = part => {
    if (!me.lesson) return;
    if (wait > 0) { wait -= part.length; return; }   // the tap on the button is not a sound
    level.add(part);
    parts.push(part);
    length += part.length;
  };
  const knows = drum => learned.some(s => s.drum === drum && s.from.startsWith('teach'));
  const finish = () => {
    close();
    if (!me.got.length) return;
    const card = cards.filter(c => kindOf(c.recording) === 'beat').at(-1);
    if (card) { retune(card.recording); buildBeat(card); keep(card.recording); }
    statusEl.textContent = 'It knows your sounds now. Press Record and make a beat.';
    track('sound_recorder', { action: 'teach', sounds: me.got.length });
  };
  const choose = said => {
    me.lesson = null;
    $('teach-level').hidden = true;
    dots(-1);
    lessonText('Pick a sound to teach', said || `Tap one, then make it ${EXAMPLES} times. Only teach the ones you use. Two or three is plenty.`);
    lessonButtons([...LESSONS.map(lesson => [`${knows(lesson[0]) ? '✓ ' : ''}${lesson[1]}`, () => listenFor(lesson)]), [me.got.length ? 'Done' : 'Close', finish]]);
  };
  const listenFor = lesson => {
    me.lesson = lesson;
    parts = []; length = checked = 0; wait = rate * 0.5; level = micLevel(rate);
    dots(0);
    $('teach-level').hidden = false;
    lessonText(lesson[1], `Go: ${lesson[2]}. Make it ${EXAMPLES} times, slowly.`);
    lessonButtons([['Back', () => choose()]]);
  };
  const playBack = heard => {
    me.sound?.stop();
    me.out.resume();
    me.sound = playRecording(me.out, heard);
  };
  const review = (lesson, hits, samples) => {
    const [drum, title] = lesson, from = Math.max(0, Math.floor((hits[0].time - 0.1) * rate)), to = Math.ceil((hits.at(-1).time + 0.6) * rate);
    const heard = { samples: samples.slice(from, to), rate };
    me.lesson = null;
    $('teach-level').hidden = true;
    lessonText(`Is this your ${title.toLowerCase()}?`, 'Playing back what I heard.');
    lessonButtons([['Yes, keep it', () => {
      me.sound?.stop();
      // New examples replace the ones taught before; fixes made by hand stay
      learned = [...hits.map((h, i) => ({ drum, print: h.print, from: `teach ${drum} ${i}` })), ...learned.filter(s => !(s.from.startsWith('teach') && s.drum === drum))];
      learned = learned.filter((sound, i) => learned.slice(0, i).filter(s => s.drum === sound.drum).length < SOUNDS_KEPT);
      saveLearned();
      if (!me.got.includes(drum)) me.got.push(drum);
      cards.forEach(c => c.showLearned?.());
      const mixed = alikeSounds(learned.filter(s => s.from.startsWith('teach'))).find(p => p.a === drum || p.b === drum), name = d => DRUMS[d].name.toLowerCase();
      choose(mixed ? `Your ${name(mixed.a)} and ${name(mixed.b)} sound a lot alike to me, so I may mix them up. Teach one again, and make it more different.`
        : `Got your ${title.toLowerCase()}. Pick another, or press Done.`);
    }], ['Play it again', () => playBack(heard)], ['No, try again', () => { me.sound?.stop(); listenFor(lesson); }]]);
    playBack(heard);
  };
  me.timer = setInterval(() => {
    if (!me.lesson) return;
    $('teach-level').querySelector('i').style.width = `${Math.round(level.level * 100)}%`;
    if (length - checked < rate * 0.3 || length < rate) return;
    checked = length;
    const samples = new Float32Array(length);
    let at = 0;
    for (const part of parts) { samples.set(part, at); at += part.length; }
    const hits = findHits({ samples, rate }, { ...TUNING, gate: 25 }).filter(h => h.print && h.time < length / rate - 0.7);   // only sounds that are over
    dots(Math.min(EXAMPLES, hits.length));
    if (hits.length >= EXAMPLES) return review(me.lesson, hits.slice(0, EXAMPLES), samples);
    if (!hits.length && level.total > 4) $('teach-text').textContent = level.heard < 0.04 ? NOT_HEARD : `I hear something, but no clear sound yet. Make it short and strong: ${me.lesson[2]}.`;
    // A long wait before the first sound is dropped, so checking stays quick
    if (!hits.length && length > rate * 6) { while (length > rate * 2) length -= parts.shift().length; checked = length; }
  }, 100);
  choose();
}
$('teach').addEventListener('click', teach);
document.addEventListener('visibilitychange', () => { if (document.hidden && teaching) { endTeaching(); $('teach-box').hidden = true; } });

// ---- Hum mode ----
const noteName = midi => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][midi % 12] + (Math.floor(midi / 12) - 1);

// The tune as played and saved: seconds from beat one, snapped to sixteenths if asked
function melody({ notes, bpm, snap, downbeat }) {
  if (!notes.length) return [];
  const zero = downbeat ?? notes[0].time, sixteenth = 15 / bpm;
  const out = notes.map(note => {
    const n = { ...note, heardAt: note.time, heardLength: note.length }, time = Math.max(0, n.time - zero);
    if (!snap) return { ...n, time };
    return { ...n, time: Math.round(time / sixteenth) * sixteenth, length: Math.max(1, Math.round(n.length / sixteenth)) * sixteenth };
  });
  // One voice: a note ends where the next begins
  return out.map((n, i) => i + 1 < out.length ? { ...n, length: Math.min(n.length, out[i + 1].time - n.time) } : n)
    .filter(n => n.length > 0.01);
}

// The guitar is recorded; the others are computed, so they need no sound files.
// program: the General MIDI instrument a music app should pick
const INSTRUMENTS = {
  piano: { name: 'Piano', program: 0 },
  guitar: { name: 'Guitar', program: 24 },
  whistle: { name: 'Whistle', program: 78 },
  bass:  { name: 'Bass',  program: 33 },
  synth: { name: 'Synth', program: 80 },
  voice: { name: 'My voice', program: 53 }
};

// The melody for its instrument, moved whole octaves to where that instrument sounds like itself.
// A whistled tune comes down for the others, since few instruments go that high.
function arrangedMelody(recording) {
  const notes = melody(recording), { instrument } = recording;
  if (!notes.length) return notes;
  const middle = quantile(notes.map(n => n.midi), 0.5), octaves = to => 12 * Math.round((to - middle) / 12);
  const move = { bass: Math.min(0, octaves(40)), guitar: octaves(57), whistle: octaves(84), piano: middle > 82 ? octaves(72) : 0, synth: middle > 82 ? octaves(72) : 0 }[instrument] || 0;
  return notes.map(n => ({ ...n, midi: n.midi + move }));
}

// Computed notes are kept, so playing and editing never wait for them twice
const noteBuffers = new Map();
function noteBuffer(instrument, midi) {
  const key = instrument + midi, rate = 44100;
  if (!noteBuffers.has(key)) {
    const buffer = new AudioBuffer({ length: rate * 3, sampleRate: rate });
    buffer.copyToChannel(noteSamples(instrument, midi, rate), 0);
    noteBuffers.set(key, buffer);
  }
  return noteBuffers.get(key);
}
const isComputed = instrument => ['piano', 'bass', 'whistle'].includes(instrument);
// Before the clock starts, so the first notes are not late
const prepareNotes = recording => { if (isComputed(recording.instrument)) arrangedMelody(recording).forEach(n => noteBuffer(recording.instrument, n.midi)); };

function playMelody(ctx, recording, startAt = ctx.currentTime + 0.15, after = -1) {
  const notes = arrangedMelody(recording), { instrument } = recording;
  const backing = recording.withBeat && beatAt(recording.backing);
  if (backing) playDrums(ctx, { ...backing, bpm: recording.bpm }, true, startAt, after);
  else ctx.turn = (ctx.turn || 0) + 1;
  const clip = voiceClips(ctx);
  let last;
  for (const { midi, time, length, level, heardAt, heardLength, heardMidi } of notes) {
    if (startAt + time <= after) continue;
    // Your own note, sped up or slowed down only if you moved it to another pitch
    if (instrument === 'voice') {
      const rate = 2 ** ((midi - (heardMidi ?? midi)) / 12);
      last = clip(recording, heardAt, Math.min(heardLength, length * rate), startAt + time, rate);
      continue;
    }
    const at = startAt + time, end = at + length, volume = 0.2 + 0.3 * level, gain = new GainNode(ctx, { gain: 0 });
    const string = instrument === 'guitar' && GUITAR.reduce((best, n) => Math.abs(n - midi) < Math.abs(best - midi) ? n : best);
    const source = string ? new AudioBufferSourceNode(ctx, loaded.guitar[string]
      ? { buffer: loaded.guitar[string], playbackRate: 2 ** ((midi - string) / 12) } : { buffer: noteBuffer('bass', midi) })   // a computed string if the files are missing
      : isComputed(instrument) ? new AudioBufferSourceNode(ctx, { buffer: noteBuffer(instrument, midi) })
      : new OscillatorNode(ctx, { type: 'triangle', frequency: noteHz(midi) });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.003);
    gain.gain.setTargetAtTime(0, end, 0.05);
    source.connect(gain).connect(ctx.destination);
    startSound(source, at); source.stop(end + 0.3);
    last = source;
  }
  return last;
}

const beatAt = at => cards.map(c => c.recording).find(rec => (kindOf(rec) === 'beat' || madeIn(rec) === 'beat') && rec.at === at);

function buildHum(card) {
  const { recording, el } = card, box = el.querySelector('.beat');
  box.innerHTML = `<p class="hint"></p><div class="hits"></div>
    <div class="beat-tools edit"><button type="button" class="up">Note up</button><button type="button" class="down">Note down</button><button type="button" class="remove">Remove note</button></div>
    <div class="beat-tools main">
      <label>Tempo (BPM) <input type="number" min="40" max="240" step="0.1"></label>
      <label class="snap"><input type="checkbox" class="snapped"> Snap to the beat</label>
      <label class="snap with"><input type="checkbox" class="with-beat"> With the beat</label>
      <button type="button" class="play">Play as notes</button>
      <button type="button" class="wav">Save audio</button>
      <button type="button" class="midi">Save MIDI</button>
    </div>`;
  const find = q => box.querySelector(q), tempo = find('[type=number]');
  let picked = null;
  recording.instrument ??= 'piano';
  find('.play').textContent = recording.instrument === 'voice' ? 'Play tune' : `Play ${INSTRUMENTS[recording.instrument].name.toLowerCase()}`;
  const show = card.show = () => {
    const { notes } = recording, any = notes.length > 0;
    const name = notes.some(n => n.whistle) ? 'Whistle' : madeIn(recording) === 'beat' ? 'Tune' : 'Hum';
    el.querySelector('h2').textContent = any ? `${name} · ${recording.bpm} BPM` : name;
    el.querySelector('.words').textContent = notes.map(n => noteName(n.midi)).join(', ');
    find('.hint').textContent = any ? (recording.fromHits ? 'These sounds had no clear tune, so each kind of drum sound plays its own note. ' : '') + 'Tap a note to pick it, then move it up or down.' : 'No notes found. Get closer to the mic and hum steadily.';
    find('.main').classList.toggle('hidden', !any);
    find('.edit').classList.toggle('hidden', !picked);
    find('.with').classList.toggle('hidden', !beatAt(recording.backing));
    find('.snapped').checked = recording.snap;
    find('.with-beat').checked = recording.withBeat;
    tempo.value = recording.bpm;
    find('.hits').replaceChildren(...notes.map(n => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = noteName(n.midi);
      b.setAttribute('aria-pressed', n === picked);
      b.addEventListener('click', () => { picked = n === picked ? null : n; show(); });
      return b;
    }));
    if (card.view) paint(card, card.view.peakDb, 'the loudest point');
  };
  const changed = () => { prepareNotes(recording); refreshPlaying(); show(); keep(recording); };
  const move = by => { picked.heardMidi ??= picked.midi; picked.midi = Math.min(108, Math.max(24, picked.midi + by)); changed(); };
  find('.up').addEventListener('click', () => move(1));
  find('.down').addEventListener('click', () => move(-1));
  find('.remove').addEventListener('click', () => { recording.notes = recording.notes.filter(n => n !== picked); picked = null; changed(); });
  tempo.addEventListener('change', () => {
    const bpm = Number(tempo.value);
    if (bpm >= 40 && bpm <= 240) { recording.bpm = bpm; changed(); } else tempo.value = recording.bpm;
  });
  find('.snapped').addEventListener('change', e => { recording.snap = e.target.checked; changed(); });
  find('.with-beat').addEventListener('change', e => { recording.withBeat = e.target.checked; changed(); });
  find('.play').addEventListener('click', () => {
    prepareNotes(recording);
    withSounds(recording, () => play(find('.play'), (ctx, start, after) => playMelody(ctx, recording, start, after), () => ({ bpm: recording.bpm })));
  });
  find('.wav').addEventListener('click', () => {
    const last = arrangedMelody(recording).at(-1);
    withSounds(recording, () => saveAudio(find('.wav'), 'hum', recording.bpm, barsNeeded(last.time + last.length, recording.bpm), ctx => playMelody(ctx, recording, 0)));
  });
  find('.midi').addEventListener('click', () => {
    download(melodyMidi(recording), 'audio/midi', `hum-${recording.bpm}bpm.mid`);
    track('sound_recorder', { action: 'save_midi', mode: mode() });
  });
  show();
}

// ---- Lyrics mode ----
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const SPEECH_LANG = navigator.language || 'en-US';
const SPEECH_DELAY = 0.55;   // seconds between saying a word and the browser reporting it
let speechLocal = false;    // true when this browser can do it without sending audio out

async function checkSpeech() {
  const note = $('speech-note'), install = $('speech-local');
  install.hidden = true;
  if (!Speech) {
    $('typing').checked = false;
    $('typing').disabled = true;
    note.textContent = 'This browser has no speech to text. You can still record and type your lyrics.';
    return;
  }
  let state = 'unavailable';
  try { state = await Speech.available({ langs: [SPEECH_LANG], processLocally: true }); } catch {}
  speechLocal = state === 'available';
  install.hidden = !['downloadable', 'downloading'].includes(state);
  const chrome = navigator.userAgentData?.brands.some(b => b.brand === 'Google Chrome');
  note.textContent = speechLocal ? 'Your words are typed out on this computer. Nothing is sent anywhere.'
    : `Your words get sent to ${chrome ? 'Google' : "your browser's speech service"} to type them out. Leave this off to type them yourself.`;
  // Off until chosen, unless nothing leaves the computer. The choice is remembered.
  let choice = null;
  try { choice = localStorage.getItem('sound-typing'); } catch {}
  $('typing').checked = choice ? choice === 'yes' : speechLocal;
}
$('typing').addEventListener('change', () => { try { localStorage.setItem('sound-typing', $('typing').checked ? 'yes' : 'no'); } catch {} });
$('speech-local').addEventListener('click', async () => {
  $('speech-local').disabled = true;
  $('speech-note').textContent += ' Downloading the speech pack for this computer. It can take a few minutes…';
  let ok = false;
  try { ok = await Speech.install({ langs: [SPEECH_LANG], processLocally: true }); } catch {}
  await checkSpeech();
  $('speech-local').disabled = false;
  if (!ok) $('speech-note').textContent += ' The speech pack could not be downloaded.';
});

// Speech to text gives words but no times, so each word is timed by when it first shows up
// track: the mic feed already open; left to open its own, Chrome can end up hearing nothing
function listen(now, track) {
  const speech = new Speech(), seen = [];
  let done = [], heard = [], over = false, problem = '', ended;
  const finished = new Promise(resolve => { ended = resolve; });
  speech.lang = SPEECH_LANG;
  speech.continuous = speech.interimResults = true;
  if (speechLocal) speech.processLocally = true;
  speech.onresult = ({ results }) => {
    heard = [...results].flatMap(result => result[0].transcript.trim().split(/\s+/).filter(Boolean));
    for (let i = seen.length; i < done.length + heard.length; i++) seen[i] = now() - SPEECH_DELAY;
    if (!over) statusEl.textContent = '… ' + [...done, ...heard].slice(-10).join(' ');
  };
  speech.onerror = ({ error }) => {
    if (error === 'no-speech' || error === 'aborted') return;
    problem = {
      network: 'The speech service could not be reached',
      'not-allowed': 'Speech to text is blocked in this browser',
      'service-not-allowed': 'Speech to text is blocked in this browser',
      'language-not-supported': 'Speech to text does not support this language here'
    }[error] || 'Speech to text stopped working';
    problem += ', so type any missing words below.';
  };
  speech.onend = () => {
    done = done.concat(heard);
    heard = [];
    // Browsers end a session after a pause; carry on until the take is over
    if (over || problem) return ended();
    try { speech.start(track); } catch { ended(); }
  };
  try { speech.start(track); } catch { problem = 'Speech to text could not start, so type your words below.'; ended(); }
  return {
    stop() { if (!over) { over = true; try { speech.abort(); } catch {} } },
    async finish() {
      over = true;
      try { speech.stop(); } catch { ended(); }
      await Promise.race([finished, new Promise(resolve => setTimeout(resolve, 4000))]);
      let last = 0;
      // Anything said during the count-in is not part of the take
      const words = [...done, ...heard].map((text, i) => ({ text, at: seen[i] })).filter(w => w.at > -0.4)
        .map(({ text, at }) => ({ text, time: last = Math.max(last, at) }));
      return { words, speechProblem: problem };
    }
  };
}

const barOf = (recording, word) =>
  Math.min(recording.bars - 1, Math.max(0, Math.floor((word.time - (recording.downbeat || 0)) * recording.bpm / 240)));

// Voice and drums together, lined up on beat one
function playLyrics(ctx, recording, startAt = ctx.currentTime + 0.1) {
  const backing = beatAt(recording.backing);
  if (backing) playDrums(ctx, { ...backing, bpm: recording.bpm }, true, startAt);
  return playRecording(ctx, recording, startAt, recording.downbeat || 0);
}

function buildLyrics(card) {
  const { recording, el } = card, box = el.querySelector('.beat');
  box.innerHTML = `<div class="lines"></div>
    <div class="beat-tools">
      <button type="button" class="play with-drums">Play with the beat</button>
      <button type="button" class="wav">Save audio</button>
      <button type="button" class="earlier">Words earlier</button>
      <button type="button" class="later">Words later</button>
      <button type="button" class="copy">Copy lyrics</button>
    </div>`;
  const find = q => box.querySelector(q);
  const line = bar => recording.words.filter(w => barOf(recording, w) === bar).map(w => w.text).join(' ');
  el.querySelector('h2').textContent = `Lyrics · ${recording.bpm} BPM`;
  const show = card.show = () => {
    find('.with-drums').classList.toggle('hidden', !beatAt(recording.backing));
    find('.lines').replaceChildren(...Array.from({ length: recording.bars }, (_, bar) => {
      const row = document.createElement('label');
      row.className = 'bar';
      row.innerHTML = '<span></span><input type="text" autocomplete="off">';
      row.querySelector('span').textContent = bar + 1;
      const input = row.querySelector('input');
      input.value = line(bar);
      input.setAttribute('aria-label', `Bar ${bar + 1}`);
      input.addEventListener('change', () => {
        // Typed words are spread evenly over their bar
        const typed = input.value.trim().split(/\s+/).filter(Boolean), length = 240 / recording.bpm;
        recording.words = recording.words.filter(w => barOf(recording, w) !== bar)
          .concat(typed.map((text, i) => ({ text, time: (recording.downbeat || 0) + (bar + (i + 0.5) / typed.length) * length })))
          .sort((a, b) => a.time - b.time);
        keep(recording);
      });
      return row;
    }));
  };
  // Half a beat at a time, for when words land in the wrong bar
  const shift = by => {
    recording.words = recording.words.map(w => ({ ...w, time: w.time + by * 30 / recording.bpm }));
    show();
    keep(recording);
  };
  find('.earlier').addEventListener('click', () => shift(-1));
  find('.later').addEventListener('click', () => shift(1));
  find('.with-drums').addEventListener('click', () => withSounds(recording, () => play(find('.with-drums'), ctx => playLyrics(ctx, recording))));
  find('.wav').addEventListener('click', () => withSounds(recording, () => saveAudio(find('.wav'), 'lyrics', recording.bpm, recording.bars, ctx => playLyrics(ctx, recording, 0))));
  find('.copy').addEventListener('click', async () => {
    const text = Array.from({ length: recording.bars }, (_, bar) => line(bar)).join('\n').trim();
    try { await navigator.clipboard.writeText(text); statusEl.textContent = 'Lyrics copied.'; }
    catch { statusEl.textContent = 'The browser blocked copying.'; }
  });
  show();
}

let pickedBeat = null;
// ---- Help: one list feeds the tooltips and the "What the buttons do" section ----
function showHelp() {
  $('steps').replaceChildren(...STEPS[mode()].map(text => Object.assign(document.createElement('li'), { textContent: text })));
  $('button-list').replaceChildren(...TIPS.filter(([modes]) => modes.split(' ').includes(mode())).flatMap(([, , name, text]) =>
    [Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: text })]));
}

const tip = Object.assign(document.createElement('div'), { id: 'sr-tip', role: 'tooltip', hidden: true });
document.body.append(tip);
let tipTimer, tipFor = null;
function hideTip() {
  clearTimeout(tipTimer);
  tip.hidden = true;
  tipFor?.removeAttribute('aria-describedby');
  tipFor = null;
}
function showTip(target, wait) {
  let found;
  for (const [modes, selector, , text] of TIPS) {
    const el = modes.split(' ').includes(mode()) && target.closest?.(selector);
    if (el) { found = { el, text }; break; }
  }
  if (found && found.el === tipFor) return;
  hideTip();
  if (!found) return;
  tipFor = found.el;
  tipTimer = setTimeout(() => {
    tip.textContent = found.text;
    tip.hidden = false;
    const box = found.el.getBoundingClientRect(), above = box.top > tip.offsetHeight + 16;
    tip.style.left = scrollX + Math.max(8, Math.min(box.left, document.documentElement.clientWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = scrollY + (above ? box.top - tip.offsetHeight - 8 : box.bottom + 8) + 'px';
    found.el.setAttribute('aria-describedby', 'sr-tip');
  }, wait);
}
// Touch has no hover: there, the "What the buttons do" list gives the same text
document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') showTip(e.target, 400); });
document.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) showTip(e.target, 400); });
document.addEventListener('focusout', hideTip);
document.addEventListener('pointerdown', hideTip);
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });

function fillBeats() {
  const beats = cards.map(c => c.recording).filter(rec => kindOf(rec) === 'beat' && rec.layerOf === undefined).reverse();
  $('backing').replaceChildren(
    ...beats.map(rec => new Option(`${rec.bpm} BPM · ${when(rec)}`, rec.at)),
    new Option(beats.length ? 'No beat' : 'No beats yet', ''));
  // The newest beat, unless another was picked by hand
  if ([...$('backing').options].some(o => o.value === pickedBeat)) $('backing').value = pickedBeat;
  showControls();
}
function showControls() {
  app.querySelectorAll('[data-for]').forEach(el => el.classList.toggle('off', !el.dataset.for.split(' ').includes(mode())));
  if (mode() === 'hum' && $('backing').value) $('count-row').classList.add('off');   // the beat sets the tempo
  if (!lastingTake) button.textContent = idleLabel();
}
$('backing').addEventListener('change', () => { pickedBeat = $('backing').value; showControls(); });
$('bars').addEventListener('change', showControls);
checkSpeech();

$('mode').addEventListener('change', () => {
  stopPlaying();
  setLastTake(null);
  try { localStorage.setItem('sound-mode', mode()); } catch {}
  showControls();
  for (const card of cards) {
    card.el.classList.toggle('hidden', madeIn(card.recording) !== mode());
    if (!card.view) draw(card);
  }
  statusEl.textContent = '';
  fillCompare();
});
$('range').addEventListener('change', () => {
  cards.forEach(draw);
  if (!$('compare').hidden) drawCompare();
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    for (const card of cards) if (card.canvas.clientWidth !== card.view?.W) draw(card);
    if (!$('compare').hidden && sides.some(side => side.canvas.clientWidth !== side.view?.W)) drawCompare();
  }, 150);
});

// Reopen in the mode last used
try {
  const last = localStorage.getItem('sound-mode');
  if ([...$('mode').options].some(o => o.value === last)) $('mode').value = last;
} catch {}
showControls();

button.disabled = true;   // until saved recordings are back, so the order stays right
store('readonly', s => s.getAll())
  .then(saved => {
    // Fixes made before the page could learn count too
    if (!taught) {
      for (const rec of saved) for (const fix of rec.fixes || []) learn(rec, fix);
      if (learned.length) saveLearned();
    }
    saved.forEach(addCard);
    fillCompare();
  })
  .catch(() => { statusEl.textContent = 'Saved recordings could not be opened in this browser.'; })
  .finally(() => { button.disabled = false; });

worksOffline('/sound-recorder/', { ready: kitReady });
