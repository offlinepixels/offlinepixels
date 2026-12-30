// Page wiring for the sound speed gun: start and stop, the live loudness picture, the result, and this session's passes.
import { track } from '../lib/track.js';
import { worksOffline } from '../lib/worksOffline.js';
import { resample } from '../sleeprecorder/resample.js';
import { openMic } from '../speedgun/openMic.js';
import { watchStreet } from '../speedgun/watchStreet.js';
import { curvePicture } from '../speedgun/curvePicture.js';
import { UNITS, toUnit, giveOf, toDegrees, toCelsius, missWords, howWords, offWords } from '../speedgun/speedWords.js';

const $ = id => document.getElementById(id.startsWith('spd-') || id === 'go' ? id : 'spd-' + id);
const load = (store, empty) => { try { return JSON.parse(store.getItem('speed-gun')) || empty; } catch { return empty; } };
const save = (store, value) => { try { store.setItem('speed-gun', JSON.stringify(value)); } catch {} };

// Units and temperature stay in this browser; the passes only until the tab is closed
const settings = load(localStorage, { unit: /^en-(US|GB|LR)|^my/.test(navigator.language) ? 'mph' : 'kmh', celsius: null });
let passes = load(sessionStorage, []), shown = null, mic = null, attempt = 0, lock = null, jobs = 0;
if (!UNITS[settings.unit]) settings.unit = 'mph';
if (!Array.isArray(passes)) passes = [];

// ---- Working it out ----
const worker = new Worker(new URL('../speedgun/speedWorker.js', import.meta.url), { type: 'module' });
worker.onmessage = ({ data: { verdict } }) => {
  jobs--;
  const pass = { ...verdict, when: Date.now(), celsius: settings.celsius };
  if (pass.ok) { passes = [pass, ...passes].slice(0, 30); keepPasses(); drawPasses(); }
  showResult(pass);
  if (mic && !jobs) say('Listening for the next one.');
  track('speed_gun', { action: pass.ok ? 'result' : 'could not tell' });
};
worker.onerror = () => { jobs = 0; problem('This browser could not load the part that works out the speed. Reload the page or update your browser.'); };

// ---- Listening ----
async function start() {
  const mine = ++attempt;
  $('go').disabled = true;
  problem('');
  $('live').hidden = false;
  say('Allow the microphone if your browser asks.');
  const street = newStreet();
  let turn;
  try {
    const opened = await openMic({
      wanted: () => mine === attempt,
      onLost: () => stop('The phone stopped the microphone. Tap Start listening to go on.'),
      onSound(part, rate) { turn ||= resample(rate, 16000); turn(part, street.push); }
    });
    if (mine !== attempt) return opened.close();
    mic = opened;
  } catch (err) {
    if (mine === attempt) stop({
      NotAllowedError: 'The microphone is blocked. Allow it for this page in your browser settings, then try again.',
      NotFoundError: 'No microphone was found on this device.'
    }[err.name] || 'The microphone could not be started. Close other apps that use it and try again.');
    return;
  } finally { if (mine === attempt) $('go').disabled = false; }
  trace.length = 0;
  $('go').textContent = 'Stop';
  $('go').classList.add('spd-on');
  say('Listening. Wait for a loud one.');
  holdScreen();
  track('speed_gun', { action: 'listen' });
}
function newStreet() {
  return watchStreet({
    onLevel(level, coming) { trace.push([level, coming]); if (trace.length > 120) trace.shift(); drawLive(); },
    onComing() { say('Heard one coming.', true); },
    onGone() { say('It faded without going by. Listening for the next one.'); },
    onPass(samples) { jobs++; say('It went by. Working it out.'); worker.postMessage({ samples, celsius: settings.celsius }, [samples.buffer]); }
  });
}
function stop(message) {
  attempt++;
  mic?.close(); mic = null;
  lock?.release().catch(() => {}); lock = null;
  $('go').disabled = false;
  $('go').textContent = 'Start listening';
  $('go').classList.remove('spd-on');
  $('live').hidden = true;
  problem(message || '');
}
async function holdScreen() {
  if (!mic || document.hidden || !navigator.wakeLock) return;
  const mine = mic;
  try { const got = await navigator.wakeLock.request('screen'); if (mic === mine) lock = got; else got.release(); } catch {}
}
// A phone cuts the microphone when the page is out of sight, so stop openly instead of hearing half a car
document.addEventListener('visibilitychange', () => { if (document.hidden && mic) stop('Stopped, because the page was out of sight. Tap Start listening to go on.'); });
$('go').addEventListener('click', () => { if (mic) stop(); else start(); });

function say(text, loud = false) { $('state').textContent = text; $('state').classList.toggle('spd-coming', loud); }
function problem(text) { $('problem').textContent = text; $('problem').hidden = !text; }

// ---- The live picture: loudness over the last 12 seconds ----
const trace = [], canvas = $('wave'), pen = canvas.getContext('2d');
function drawLive() {
  if (document.hidden) return;
  const scale = Math.min(3, devicePixelRatio || 1), w = canvas.clientWidth * scale, h = canvas.clientHeight * scale;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  pen.clearRect(0, 0, w, h);
  const quiet = Math.min(-55, ...trace.map(x => x[0])), top = Math.max(quiet + 30, ...trace.map(x => x[0])), bar = w / 120;
  trace.forEach(([level, coming], i) => {
    const tall = Math.max(2 * scale, (level - quiet) / (top - quiet) * h * 0.94);
    pen.fillStyle = coming ? '#ffffff' : '#5fe0e6';
    pen.fillRect(w - (trace.length - i) * bar, h - tall, bar * 0.7, tall);
  });
}

// ---- The result ----
function showResult(pass) {
  shown = pass;
  $('result').hidden = !pass;
  if (!pass) return;
  const unit = settings.unit;
  $('result').classList.toggle('spd-miss', !pass.ok);
  $('title').textContent = pass.ok ? 'It went about' : 'Could not tell. Try a louder one.';
  $('speed').hidden = $('give').hidden = $('check').hidden = !pass.ok;
  $('why').textContent = pass.ok ? howWords(pass, pass.celsius, unit) : missWords(pass.why);
  $('curve').innerHTML = pass.ok ? curvePicture(pass) : '';
  if (!pass.ok) return;
  $('speed').innerHTML = `<b>${toUnit(pass.speed, unit)}</b> ${UNITS[unit]}`;
  $('give').textContent = `give or take ${giveOf(pass.give, unit)}`;
  $('real').value = '';
  $('off').textContent = '';
}
$('real').addEventListener('input', () => {
  const real = $('real').valueAsNumber;
  $('off').textContent = real > 0 && shown?.ok ? offWords(toUnit(shown.speed, settings.unit), giveOf(shown.give, settings.unit), real, settings.unit) : '';
});

// ---- Passes of this session ----
const keepPasses = () => save(sessionStorage, passes);
function drawPasses() {
  $('past').hidden = !passes.length;
  $('list').replaceChildren(...passes.map(pass => {
    const row = document.createElement('li'), text = document.createElement('span'), strong = document.createElement('b'), drop = document.createElement('button');
    const time = new Date(pass.when).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    strong.textContent = `About ${toUnit(pass.speed, settings.unit)} ${UNITS[settings.unit]}`;
    text.append(strong, ` give or take ${giveOf(pass.give, settings.unit)}, at ${time}`);
    drop.type = 'button'; drop.textContent = 'Delete';
    drop.setAttribute('aria-label', `Delete the pass at ${time}`);
    drop.addEventListener('click', () => {
      passes = passes.filter(p => p !== pass); keepPasses(); drawPasses();
      if (shown === pass) showResult(null);
      ($('list').querySelector('button') || $('go')).focus();
    });
    row.append(text, drop);
    return row;
  }));
}
$('clear').addEventListener('click', () => { passes = []; keepPasses(); drawPasses(); showResult(null); $('go').focus(); });

// ---- Units and air ----
function drawUnits() {
  document.querySelectorAll('.spd [data-unit]').forEach(b => b.setAttribute('aria-pressed', b.dataset.unit === settings.unit));
  $('degrees').textContent = settings.unit === 'mph' ? '(°F, if you know)' : '(°C, if you know)';
  $('unit').textContent = `(${UNITS[settings.unit]})`;
  $('temp').value = Number.isFinite(settings.celsius) ? toDegrees(settings.celsius, settings.unit) : '';
}
document.querySelectorAll('.spd [data-unit]').forEach(b => b.addEventListener('click', () => {
  settings.unit = b.dataset.unit;
  save(localStorage, settings);
  drawUnits(); drawPasses(); showResult(shown);
  track('speed_gun', { action: 'units', unit: b.dataset.unit });
}));
$('temp').addEventListener('change', () => {
  const celsius = toCelsius($('temp').valueAsNumber, settings.unit);
  settings.celsius = celsius > -45 && celsius < 60 ? celsius : null;
  save(localStorage, settings);
  drawUnits();
});

drawUnits();
drawPasses();
if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
  $('go').disabled = true;
  problem('This browser cannot listen. Open the page in a current Safari or Chrome.');
}
// The worker's own files load out of the page's sight, so they are named here
worksOffline('/speed-gun/', { also: ['speedgun/speedWorker.js', 'speedgun/measurePass.js', 'speedgun/judgePass.js', 'speedgun/toneMap.js', 'speedgun/lineUp.js', 'speedgun/findPass.js', 'speedgun/fitCurve.js', 'speedgun/passCurve.js', 'speedgun/soundSpeed.js', 'soundrecorder/fft.js', 'soundrecorder/quantile.js'].map(file => '/js/' + file) });
