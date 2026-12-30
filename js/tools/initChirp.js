// Wires the chirp messenger: sends a message, a Wi-Fi password, a contact, or a link as beeps, listens for them, and makes and shows chirping business cards. Nothing typed or received is stored or sent anywhere.
import { track } from '../lib/track.js';
import { worksOffline } from '../lib/worksOffline.js';
import { qrMatrix } from '../lib/qrMatrix.js';
import { drawQrCode } from '../lib/drawQrCode.js';
import { MAX_CONTENT } from '../chirp/beeps.js';
import { packMessage, unpackMessage } from '../chirp/packMessage.js';
import { makeChirp, chirpSeconds } from '../chirp/makeChirp.js';
import { hearChirp } from '../chirp/hearChirp.js';
import { packContact, unpackContact, toLink, fromHash, toVcard } from '../chirp/contact.js';

const $ = id => document.getElementById('ch-' + id), app = document.getElementById('ch'), root = document.documentElement;
// Everything received goes in as plain text, never as HTML
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const FIELDS = [
  ['name', 'Name', 'name', 'text'], ['phone', 'Phone', 'tel', 'tel'], ['email', 'Email', 'email', 'email'],
  ['company', 'Company', 'organization', 'text'], ['site', 'Website', 'url', 'url']
];
const MISS = "Didn't catch that. Play it again.";
const LOUD_ROOM = 0.45;
let hearing = null;    // { ctx, stream, lock, timer, ear } while the microphone is on
let attempt = 0;       // a newer Start or Stop makes an older, slower one give up

const soundFor = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} };   // iPhones: play even with the silent switch on
const inWords = s => { const n = Math.ceil(s); return n < 60 ? `${n} seconds` : `${Math.floor(n / 60)} min ${n % 60} s`; };

// ---- Sending ----
let out = null, playing = null;

function player(name) {
  const box = app.querySelector(`[data-player=${name}]`), bar = box.querySelector('progress'), say = box.querySelector('[role=status]');
  const stopButton = box.querySelector('.ch-stop'), replay = box.querySelector('.ch-replay');
  let last = null;

  async function play(bytes) {
    stopSound(); stopTest('The test stopped so this phone can chirp.');
    stopListening('Listening stopped so this phone can chirp.');
    last = bytes;
    const mine = playing = { stop: finish };
    soundFor('playback');
    say.textContent = 'Chirping...';
    stopButton.hidden = bar.hidden = false; replay.hidden = true; bar.value = 0;
    try {
      if (!out || out.state === 'closed') out = new AudioContext();
      if (out.state !== 'running') await Promise.race([out.resume(), new Promise(r => setTimeout(r, 3000))]);
      if (playing !== mine) return;
      if (out.state !== 'running') throw new Error('blocked');
      const samples = makeChirp(bytes, out.sampleRate), buffer = out.createBuffer(1, samples.length, out.sampleRate);
      buffer.copyToChannel(samples, 0);
      const source = mine.source = new AudioBufferSourceNode(out, { buffer });
      source.connect(out.destination);
      const from = out.currentTime + 0.05;
      source.onended = () => { if (playing === mine) finish('Sent. If the other phone missed it, press Replay.'); };
      source.start(from);
      let at = -1, still = 0;
      mine.timer = setInterval(() => {
        // A call or an alarm can freeze the sound without ending it
        still = out.currentTime === at ? still + 1 : 0; at = out.currentTime;
        if (still > 20) { finish('The sound was interrupted. Press Replay.'); return; }
        bar.value = Math.min(1, Math.max(0, (at - from) / buffer.duration));
      }, 100);
    } catch { if (playing === mine) finish('This browser did not let the page play sound. Press Replay to try again.'); }
  }
  function finish(message) {
    const old = playing; playing = null;
    clearInterval(old?.timer);
    if (old?.source) { old.source.onended = null; try { old.source.stop(); } catch {} old.source.disconnect(); }
    const focused = document.activeElement === stopButton;
    stopButton.hidden = bar.hidden = true; replay.hidden = false;
    if (focused) replay.focus();
    say.textContent = message;
  }
  stopButton.addEventListener('click', () => { stopSound(); track('chirp', { action: 'stop' }); });
  replay.addEventListener('click', () => { if (last) { play(last); stopButton.focus(); track('chirp', { action: 'replay' }); } });
  return { play, say: text => { say.textContent = text; }, forget() { last = null; replay.hidden = true; say.textContent = ''; } };
}
const stopSound = () => playing?.stop('Stopped.');
const sender = player('send'), cardPlayer = player('card');

const kind = () => app.querySelector('[data-kind][aria-pressed=true]').dataset.kind;

function webLink(value) {
  const typed = value.trim();
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[^/?#]+\.[^/?#]*:\d/.test(typed) ? typed : 'https://' + typed);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') && !/\s/.test(typed) ? url.href : null;
  } catch { return null; }
}
const LONG = `Too long for one chirp. Make it shorter.`;
const tooLong = text => new TextEncoder().encode(text).length > MAX_CONTENT;

// A contact from a set of fields: { text } ready to send, or { problem, field }
function readContact(box) {
  const contact = Object.fromEntries(FIELDS.map(([id]) => [id, box.querySelector(`[name=${id}]`).value]));
  const at = id => box.querySelector(`[name=${id}]`);
  if (!contact.name.trim()) return { problem: 'Type at least a name.', field: at('name') };
  if (contact.site.trim()) {
    const site = webLink(contact.site);
    if (!site) return { problem: 'Check the website. It should look like example.com.', field: at('site') };
    contact.site = site;
  }
  const text = packContact(contact);
  if (!text || !unpackContact(text)) return { problem: LONG, field: at('name') };
  return { text, contact };
}

// What the fields hold now: { text }, or { problem, field } in plain words
function readMessage() {
  const k = kind();
  if (k === 'contact') return readContact($('contact'));
  let field, text;
  if (k === 'text') {
    field = $('text'); text = field.value.trim();
    if (!text) return { problem: 'Type a message first.', field };
  } else if (k === 'link') {
    field = $('link');
    if (!field.value.trim()) return { problem: 'Type or paste a link first.', field };
    text = webLink(field.value);
    if (!text) return { problem: 'Only web links can be sent, the kind that starts with http or https.', field };
  } else {
    field = $('ssid');
    if (!field.value.trim()) return { problem: 'Type the network name first.', field };
    text = field.value + '\n' + $('password').value;   // spaces may be part of a password
  }
  return tooLong(text) ? { problem: LONG, field } : { text };
}

function showSize() {
  const { text, problem } = readMessage();
  $('size').textContent = text ? `Takes about ${inWords(chirpSeconds(packMessage({ kind: kind(), text })))} to send.` : problem === LONG ? problem : 'A short message takes a few seconds.';
  $('size').classList.toggle('ch-warn', problem === LONG);
  $('heard').textContent = kind() === 'wifi' ? 'Anyone near enough to hear this can read the password. Send it only among people you trust.' : 'Anyone near enough to hear this can read it.';
}

function buildFields(box) {
  for (const [id, label, fill, type] of FIELDS) {
    const input = el('input', { type, name: id, autocomplete: fill, spellcheck: false });
    if (type === 'url') { input.type = 'text'; input.inputMode = 'url'; input.autocapitalize = 'none'; }
    input.dataset.nokeep = '';
    box.append(el('label', {}, id === 'name' ? label : `${label} (optional)`, input));
  }
}
buildFields($('contact'));
buildFields($('mine'));

for (const b of app.querySelectorAll('[data-kind]')) b.addEventListener('click', () => {
  for (const other of app.querySelectorAll('[data-kind]')) other.setAttribute('aria-pressed', other === b);
  for (const part of app.querySelectorAll('[data-for]')) part.hidden = part.dataset.for !== b.dataset.kind;
  stopSound(); sender.forget(); showSize();
});
$('send').addEventListener('input', showSize);
document.getElementById('go').addEventListener('click', () => {
  const { text, problem, field } = readMessage();
  if (problem) { stopSound(); sender.say(problem); field.focus(); return; }
  sender.play(packMessage({ kind: kind(), text }));
  track('chirp', { action: 'send', kind: kind() });
});

// ---- Listening ----
const TAP = `registerProcessor('chirp-tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.part = new Float32Array(2048); this.at = 0; }
  process(inputs) {
    const heard = inputs[0][0];
    if (heard) for (const v of heard) { this.part[this.at++] = v; if (this.at === 2048) { this.port.postMessage(this.part); this.at = 0; } }
    return true;
  }
});`;

// Opens the microphone and hands its sound to a listener. wanted() turns false when the visitor has moved on meanwhile.
async function openEar(events, wanted) {
  let ctx, stream;
  try {
    soundFor('play-and-record');
    ctx = new AudioContext();   // made during the tap, so the browser lets it run
    // Voice clean-up would treat the beeps as noise, and echo removal would take out the phone's own
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (!wanted()) throw new Error('stopped');
    await ctx.resume();
    const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    if (!wanted()) throw new Error('stopped');
    const ear = hearChirp({ rate: ctx.sampleRate, ...events });
    const source = ctx.createMediaStreamSource(stream), tap = new AudioWorkletNode(ctx, 'chirp-tap', { channelCount: 1, channelCountMode: 'explicit' });
    const mic = { ctx, stream, ear, lastSound: performance.now(), close() {
      tap.port.onmessage = null;
      stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
      ctx.close().catch(() => {});
    } };
    tap.port.onmessage = ({ data }) => { if (data.some(v => v)) mic.lastSound = performance.now(); ear.push(data); };
    source.connect(tap); tap.connect(ctx.destination);   // keeps it running; its output is silent
    return mic;
  } catch (err) {
    stream?.getTracks().forEach(t => t.stop());
    ctx?.close().catch(() => {});
    throw err;
  }
}
const micProblem = err => ({
  NotAllowedError: 'The microphone is blocked. Allow it for this page in your browser settings, then try again.',
  NotFoundError: 'No microphone was found on this device.'
}[err.name] || 'The microphone could not be started. Close other apps that use it and try again.');

async function startListening() {
  stopSound(); stopTest('Stopped. The microphone is off.');
  const mine = ++attempt;
  $('start').disabled = true;
  $('status').textContent = 'Allow the microphone if your browser asks.';
  try {
    const mic = hearing = await openEar({
      onStart() { $('incoming').hidden = false; $('bar').value = 0; $('status').textContent = 'Hearing a chirp. Keep still.'; },
      onProgress(part) { $('bar').value = part; },
      onMessage(bytes) { const message = unpackMessage(bytes); if (message) received(message); else missed(); },
      onMiss: missed
    }, () => mine === attempt);
    const lost = () => { if (hearing === mic) stopListening('The microphone stopped. Press Start listening again.'); };
    mic.stream.getAudioTracks()[0].onended = lost;
    mic.timer = setInterval(() => {
      if (mic.ctx.state !== 'running') return lost();
      showLevel(mic.ear, performance.now() - mic.lastSound > 4000);
    }, 100);
    holdScreen();
    $('ear').hidden = false;
    $('start').textContent = 'Stop listening';
    $('status').textContent = 'Listening. Now press Send on the other phone.';
    track('chirp', { action: 'listen' });
  } catch (err) {
    if (mine === attempt) $('status').textContent = micProblem(err);
  } finally { if (mine === attempt) $('start').disabled = false; }
}

function stopListening(message) {
  attempt++;
  $('start').disabled = false;
  if (!hearing) return;
  const old = hearing; hearing = null;
  clearInterval(old.timer);
  old.close();
  old.lock?.release().catch(() => {});
  $('ear').hidden = $('incoming').hidden = true;
  $('start').textContent = 'Start listening';
  $('status').textContent = message;
}

// The screen going dark would end the listening
async function holdScreen() {
  const mine = hearing;
  if (!mine || document.hidden || !navigator.wakeLock) return;
  try { const lock = await navigator.wakeLock.request('screen'); if (hearing === mine) mine.lock = lock; else lock.release(); } catch {}
}
document.addEventListener('visibilitychange', holdScreen);

// ---- Test on this phone: plays one fixed message and listens to it at the same time. Nothing typed is used, and nothing shows in Listen ----
const TEST = 'Chirp test';
let testing = null;

async function startTest() {
  stopSound(); stopListening('Listening stopped for the test.');
  const mine = testing = { mic: null, started: false, missed: false, played: false };
  const settle = () => {   // the check failed, and the chirp is over: no better answer will come
    if (testing === mine && mine.missed && mine.played) endTest(MISS, 'miss');
  };
  $('test').textContent = 'Stop the test';
  $('tested').textContent = 'Allow the microphone if your browser asks.';
  try {
    const mic = await openEar({
      onStart() { mine.started = true; },
      onMessage(bytes) {
        const message = unpackMessage(bytes);
        if (testing === mine && message?.kind === 'text' && message.text === TEST) endTest('It works. This phone heard its own chirp.', 'yes');
      },
      onMiss() { mine.missed = true; settle(); }
    }, () => testing === mine);
    mine.mic = mic;
    const broken = () => { if (testing === mine) endTest('The test was interrupted. Try it again.', 'interrupted'); };
    mic.stream.getAudioTracks()[0].onended = mic.ctx.onstatechange = broken;
    const { ctx } = mic, samples = makeChirp(packMessage({ kind: 'text', text: TEST }), ctx.sampleRate), buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = new AudioBufferSourceNode(ctx, { buffer });
    source.connect(ctx.destination);
    source.onended = () => { mine.played = true; settle(); };
    source.start(ctx.currentTime + 0.4);   // the microphone needs a moment to settle
    $('tested').textContent = 'Chirping and listening...';
    // Counted from the start, so a sound that never plays ends the test too
    mine.timer = setTimeout(() => {
      if (mine.started || mine.missed) endTest(MISS, 'miss');
      else endTest('This phone heard nothing. Turn the volume up, switch silent mode off, disconnect any headphones or Bluetooth speaker, and check that this page may use the microphone.', 'nothing');
    }, (0.4 + buffer.duration + 3) * 1000);
  } catch (err) { if (testing === mine) endTest(micProblem(err), 'no_microphone'); }
}
function endTest(message, result) {
  const old = testing; testing = null;
  clearTimeout(old.timer);
  if (old.mic) { old.mic.ctx.onstatechange = null; old.mic.close(); }   // closing it ends the sound as well
  $('test').textContent = 'Test on this phone';
  $('tested').textContent = message;
  track('chirp', { action: 'self_test', result });
}
function stopTest(message) { if (testing) endTest(message, 'stopped'); }
$('test').addEventListener('click', () => { if (testing) stopTest('Stopped. The microphone is off.'); else startTest(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopTest('The test stopped because the page was hidden. The microphone is off.'); });

function showLevel(ear, silent) {
  const level = Math.round(100 * Math.min(1, ear.level())), loud = ear.room() > LOUD_ROOM, room = $('room');
  $('meter').firstElementChild.style.width = level + '%';
  $('meter').setAttribute('aria-valuenow', level);
  $('meter').classList.toggle('loud', loud);
  const words = silent ? 'No sound is coming from the microphone. Check that nothing covers it or blocks it.'
    : loud ? 'The room is loud. Bring the phones close together, or turn the noise down.' : 'The room is quiet enough.';
  if (room.textContent !== words) room.textContent = words;
}

function missed() { $('incoming').hidden = true; $('status').textContent = MISS; track('chirp', { action: 'miss' }); }

function copyButton(label, text) {
  const b = el('button', { type: 'button', textContent: label });
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Press and hold the text to copy'; }
    setTimeout(() => { b.textContent = label; }, 1800);
  });
  return b;
}
// Not a link on the page: a link here could be reported by the visit statistics
function saveContact(contact) {
  const url = URL.createObjectURL(new Blob([toVcard(contact)], { type: 'text/vcard' }));
  el('a', { href: url, download: 'contact.vcf' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const rows = pairs => pairs.filter(([, value]) => value).flatMap(([name, value]) => [el('dt', { textContent: name }), el('dd', { textContent: value, dir: 'auto' })]);
const contactRows = c => rows(FIELDS.map(([id, label]) => [label, c[id]]));

function received({ kind: k, text }) {
  $('incoming').hidden = true;
  const parts = [], buttons = [];
  let title;
  if (k === 'text') {
    title = 'Message';
    parts.push(el('p', { className: 'ch-words', textContent: text, dir: 'auto' })); buttons.push(copyButton('Copy', text));
  } else if (k === 'wifi') {
    title = 'Wi-Fi password';
    const cut = text.indexOf('\n'), name = cut < 0 ? text : text.slice(0, cut), password = cut < 0 ? '' : text.slice(cut + 1);
    parts.push(el('dl', { className: 'ch-details' }, ...rows([['Network', name], ['Password', password || 'No password']])));
    if (password) buttons.push(copyButton('Copy password', password));
    buttons.push(copyButton('Copy network name', name));
    parts.push(el('p', { className: 'ch-small', textContent: 'A web page cannot join a network for you. Open your Wi-Fi settings, pick this network, and paste the password.' }));
  } else if (k === 'contact') {
    const contact = unpackContact(text);
    if (!contact) { missed(); return; }
    title = 'Contact';
    parts.push(el('dl', { className: 'ch-details' }, ...contactRows(contact)));
    const save = el('button', { type: 'button', textContent: 'Save contact' });
    save.addEventListener('click', () => { saveContact(contact); track('chirp', { action: 'save_contact' }); });
    buttons.push(save);
  } else {
    title = 'Link';
    let url = null;
    try { url = new URL(text); } catch {}
    const web = url && /^https?:$/.test(url.protocol);
    // The browser's own spelling of the address, so look-alike letters show
    parts.push(el('p', { className: 'ch-words', textContent: web ? url.href : text }));
    if (web) {
      parts.push(el('p', { className: 'ch-small', textContent: `It opens ${url.host}. Open it only if you know who sent it.` }));
      const open = el('button', { type: 'button', textContent: 'Open' });
      open.addEventListener('click', () => { window.open(url.href, '_blank', 'noopener,noreferrer'); track('chirp', { action: 'open_link' }); });
      buttons.push(open, copyButton('Copy', url.href));
    } else parts.push(el('p', { className: 'ch-small', textContent: 'This is not a web link, so it cannot be opened from here.' }));
  }
  const list = $('results'), key = k + '\n' + text;
  // A replay of something already here moves it to the top instead of showing it twice
  for (const old of list.children) if (old.message === key) { old.remove(); break; }
  const item = el('li', { message: key }, el('h2', { textContent: title }), ...parts, el('div', { className: 'ch-row' }, ...buttons));
  list.prepend(item);
  while (list.children.length > 20) list.lastElementChild.remove();
  $('status').textContent = `Got it: ${{ text: 'a message', wifi: 'a Wi-Fi password', contact: 'a contact', link: 'a link' }[k]}. Still listening for more.`;
  track('chirp', { action: 'received', kind: k });
}
$('start').addEventListener('click', () => { if (hearing) stopListening('Stopped. The microphone is off.'); else startListening(); });

// ---- Tabs ----
const TABS = { send: $('send'), listen: $('listen'), card: $('make') };
for (const b of app.querySelectorAll('[data-tab]')) b.addEventListener('click', () => {
  for (const other of app.querySelectorAll('[data-tab]')) other.setAttribute('aria-pressed', other === b);
  for (const [name, part] of Object.entries(TABS)) part.hidden = name !== b.dataset.tab;
  if (b.dataset.tab !== 'listen') stopListening('Listening stopped when you left this tab.');
  if (b.dataset.tab !== 'send') { stopSound(); stopTest('The test stopped when you left this tab. The microphone is off.'); }
});

// ---- Making a card. Its details never go into this page's own address ----
$('makecard').addEventListener('click', () => {
  const { problem, field, contact } = readContact($('mine'));
  $('made').hidden = !!problem;
  $('madestatus').textContent = problem || 'Your card is ready.';
  if (problem) { field.focus(); return; }
  const link = location.origin + toLink(contact);
  $('cardlink').value = link;
  const canvas = $('qr');
  try { drawQrCode(canvas, qrMatrix(link, 'M'), { px: 720 }); canvas.hidden = false; } catch { canvas.hidden = true; }
  $('qrnote').textContent = canvas.hidden ? 'This card holds too much for a QR code. The link still works.' : 'Point a phone camera at the code to open the card there.';
  track('chirp', { action: 'make_card' });
});
$('mine').addEventListener('input', () => { $('made').hidden = true; $('madestatus').textContent = ''; });
$('copylink').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText($('cardlink').value); $('madestatus').textContent = 'Link copied.'; } catch { $('cardlink').select(); $('madestatus').textContent = 'Press and hold the link to copy it.'; }
});
$('opencard').addEventListener('click', () => window.open($('cardlink').value, '_blank', 'noopener'));

// ---- A card, opened from its link ----
function showCard(contact) {
  const name = contact.name || contact.company || 'Contact card';
  document.title = name;
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = name;
  // Without the manifest, a home screen icon keeps this card's own link
  document.querySelector('link[rel=manifest]')?.remove();
  $('title').textContent = name;
  $('sub').textContent = name === contact.company ? '' : contact.company;
  $('details').append(...contactRows({ ...contact, name: '', company: '' }));
  $('details').hidden = !$('details').children.length;
  $('tool').hidden = true; $('card').hidden = false;
  const bytes = packMessage({ kind: 'contact', text: packContact(contact) });
  $('cardsize').textContent = `Takes about ${inWords(chirpSeconds(bytes))}. Phones nearby that are listening get this contact.`;
  $('chirpcard').addEventListener('click', () => { cardPlayer.play(bytes); track('chirp', { action: 'chirp_card' }); });
  $('savecard').addEventListener('click', () => saveContact(contact));
}
if (root.classList.contains('ch-iscard')) {
  const contact = fromHash(location.hash.replace(/^#c%3D/i, '#c='));
  if (contact) showCard(contact);
  else {
    root.classList.remove('ch-iscard');
    $('badcard').textContent = 'This card link is damaged or cut short. Ask for the link again.';
    $('badcard').hidden = false;
  }
}

if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) { $('start').disabled = $('test').disabled = true; $('status').textContent = 'This browser cannot listen. Open the page in a current Safari or Chrome.'; }
showSize();
worksOffline('/chirp/');
