// Runs the microphone for a whole night, starts it again when the phone stops it, and says exactly what was missed.
import { detectLoud } from './detectLoud.js';
import { resample } from './resample.js';

const RATE = 16000;
const WAITS = [0, 1, 2, 4, 8, 15, 30];   // seconds between tries, so a long phone call does not drain the battery

// The audio thread stamps each piece with the clock. A piece that waited while the page was busy still has its
// true time, and a jump in the stamps means the phone really heard nothing.
const TAP = `const resample = ${resample};
registerProcessor('night-tap', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { size } }) {
    super();
    this.size = size;
    this.fresh();
    this.turn = resample(sampleRate, ${RATE});
    this.give = v => {
      this.part[this.filled++] = v;
      if (this.filled < this.size) return;
      this.port.postMessage({ end: Date.now(), part: this.part }, [this.part.buffer]);
      this.fresh();
    };
  }
  fresh() { this.part = new Float32Array(this.size); this.filled = 0; }
  process(inputs) { if (inputs[0][0]) this.turn(inputs[0][0], this.give); return true; }
});`;

const within = (promise, ms) => {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('No answer in time.')), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

// Call from a tap. Rejects if the microphone cannot be opened the first time; after that it never gives up until stop().
// onState: 'starting', 'learning' (the first learnSeconds of sound), 'listening', 'restarting' (once for each outage), 'stopped'.
// onGap's why: 'paused' (page frozen), 'ended', 'muted', 'interrupted', 'silent' (only zeros), 'no-sound'.
// levelEvery: ms between onLevel calls; each gives the loudest since the last. Use about 100 for a meter.
export async function listenAllNight({ onMoment, onLevel, onGap, onState, levelEvery = 60000, learnSeconds = 30 }) {
  if (!navigator.mediaDevices || !window.AudioWorkletNode) {
    throw new Error('open this page over https or on localhost in a current browser.');
  }
  // A mistake in the page's own code must not stop the night
  const tell = async (call, ...args) => { try { await call?.(...args); } catch (err) { console.error(err); } };
  const detector = detectLoud({ rate: RATE, learnSeconds, onMoment: moment => tell(onMoment, moment) });
  const size = levelEvery < 500 ? 1600 : 4000;   // a tenth or a quarter of a second at a time

  let rig = null;              // { ctx, stream, track, source, tap } in use
  let attempt = 0;             // goes up to abandon a try that is still waiting
  let busy = false, stopped = false, said = '';
  let clock = null;            // time up to which pieces came in, silent or not
  let heardUntil = Date.now(); // time up to which sound was really heard
  let arrived = 0, lastTick = 0, goodSince = null, mutedSince = null, zeroSince = null, frozen = false;
  let outage = null;           // { why, tries, next, back }
  let peak = 0, levelDue = 0;

  function say(state) {
    if (state !== said) tell(onState, said = state);
  }

  const dead = () => rig.track.readyState === 'ended' || rig.ctx.state !== 'running';

  function hear(from, { end, part }) {
    if (from !== rig || stopped) return;
    const length = part.length / RATE * 1000, start = end - length;
    arrived = Date.now();
    // Follow the stamps gently, to smooth their jitter. A jump forward means lost sound. A stamp can be late but
    // not early, so go back faster than forward; ten seconds back means someone set the phone's clock.
    const off = clock === null ? 0 : start - clock;
    if (clock === null) clock = Math.max(start, heardUntil);
    else if (off > 1500 || off < -10000) clock = start;
    else if (off < -500) return;   // left over in line from a gap already marked
    else clock += off * (off < 0 ? 0.2 : 0.02);
    const at = clock, out = outage && !outage.back;
    clock += length;
    if (part.some(v => v !== 0)) zeroSince = null; else zeroSince ??= at;
    // So long without a single sound: the microphone was off from the first zero on
    if (zeroSince !== null && at - zeroSince > 10000) heardUntil = Math.min(heardUntil, zeroSince);
    if (rig.track.muted || zeroSince !== null && (out || at - zeroSince > 10000)) return;

    // A piece still in line from before the trouble counts as heard, but not as the sound coming back
    if (at - heardUntil > (out && !dead() ? 200 : 1500)) {
      tell(onGap, { from: Math.round(heardUntil), to: Math.round(at), why: frozen ? 'paused' : outage?.why || 'paused' });
    }
    heardUntil = clock;
    if (!dead()) {
      frozen = false;
      goodSince ??= at;
      if (out) {
        outage.back = true;
        if (busy) { attempt++; busy = false; }   // it came back by itself: drop the restart
      }
      if (at - goodSince > 10000) outage = null;   // steady again, so the next trouble starts with quick tries
    }
    if (zeroSince === null) detector.push(part, at);   // zeros would teach it that the room is dead silent
    if (!outage || outage.back) say(detector.learning() ? 'learning' : 'listening');
    peak = Math.max(peak, detector.level());
    levelDue ||= at + levelEvery;
    if (clock >= levelDue) {
      tell(onLevel, Math.round(clock), peak);
      peak = 0;
      levelDue = clock + levelEvery;
    }
  }

  function close(old) {
    if (!old) return;
    old.track.onended = old.track.onmute = old.track.onunmute = old.ctx.onstatechange = null;
    old.stream.getTracks().forEach(t => t.stop());
    if (old.tap) {
      old.tap.port.onmessage = null;
      old.source.disconnect();
      old.tap.disconnect();
    }
    if (old.ctx.state !== 'closed') old.ctx.close().catch(() => {});
  }

  // ctx is given the first time only: made during the tap, so the browser lets it run
  async function build(mine, ctx) {
    const asked = navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    const current = () => { if (mine !== attempt) throw new Error('A newer try took over.'); };
    let next;
    try {
      const stream = await (ctx ? asked : within(asked, 20000));
      current();
      ctx ||= new AudioContext({ latencyHint: 'playback' });   // larger steps, so the phone wakes less often
      next = { ctx, stream, track: stream.getAudioTracks()[0] };
      await within(ctx.resume(), 4000).catch(() => {});   // Safari sometimes starts without ever answering
      if (ctx.state !== 'running') throw new Error('sound did not start. Tap to try again.');
      const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
      try { await within(ctx.audioWorklet.addModule(url), 10000); } finally { URL.revokeObjectURL(url); }
      current();
      next.source = ctx.createMediaStreamSource(stream);
      next.tap = new AudioWorkletNode(ctx, 'night-tap', {
        channelCount: 1, channelCountMode: 'explicit', processorOptions: { size }
      });
    } catch (err) {
      if (next) close(next);
      else {
        // An answer that comes after we gave up must not leave a second microphone on
        asked.then(stream => stream.getTracks().forEach(t => t.stop()), () => {});
        ctx?.close().catch(() => {});
      }
      throw err;
    }
    next.tap.port.onmessage = ({ data }) => hear(next, data);
    next.source.connect(next.tap);
    next.tap.connect(ctx.destination);   // keeps the node running; its output is silent
    next.track.onended = next.track.onmute = next.track.onunmute = ctx.onstatechange = check;
    // The old one stays until now, in case it had come back by itself
    close(rig);
    rig = next;
    clock = goodSince = mutedSince = zeroSince = null;
    arrived = Date.now();
  }

  function trouble(now) {
    if (!rig.track.muted) mutedSince = null; else mutedSince ??= now;
    if (rig.track.readyState === 'ended') return 'ended';
    if (rig.ctx.state !== 'running') return 'interrupted';
    if (mutedSince !== null && now - mutedSince >= 3000) return 'muted';
    if (zeroSince !== null && clock - zeroSince > 10000) return 'silent';
    if (now - arrived > 4000) return 'no-sound';
    return null;
  }

  function check() {
    if (stopped || !rig) return;
    const now = Date.now();
    // The page itself was stopped. Pieces of sound may be waiting in line, so give them a moment before judging.
    if (now - lastTick > 5000) { arrived = now; frozen = true; }
    lastTick = now;
    const why = trouble(now);
    if (!why || busy) return;
    goodSince = null;
    if (!outage || outage.back) {
      // Back only briefly last time? Then keep the longer waits
      const tries = outage?.tries || 0;
      outage = { why, tries, next: now + WAITS[Math.min(tries, WAITS.length - 1)] * 1000 };
      // A call or an alarm mutes the microphone and gives it back; asking anew in the middle could be refused
      if (why === 'muted') outage.next = now + 12000;
      if (zeroSince !== null) heardUntil = Math.min(heardUntil, zeroSince);   // a stopped microphone may send zeros first
      say('restarting');
    }
    if (now >= outage.next) mend(why);
  }

  async function mend(why) {
    const mine = ++attempt, first = !outage.tries++;
    busy = true;
    try {
      // The gentle way first: often the phone only paused the sound
      if (first && why === 'interrupted') {
        await within(rig.ctx.resume(), 2000).catch(() => {});
        if (mine !== attempt) return;
        if (rig.ctx.state === 'running') { arrived = Date.now(); return; }
      }
      await build(mine);
    } catch {
      // Refused, busy in a call, or no answer: the watchdog tries again later
    } finally {
      if (mine === attempt) {
        busy = false;
        if (outage) outage.next = Date.now() + WAITS[Math.min(outage.tries, WAITS.length - 1)] * 1000;
      }
    }
  }

  // The page is in view again: do not wait for the next try, nor for one that hangs
  function hurry() {
    if (stopped || document.hidden) return;
    if (outage && !outage.back) {
      if (busy) { attempt++; busy = false; }
      outage.next = 0;
    }
    check();
  }
  // Only between tries, since opening the microphone can itself cause this event
  function devices() {
    if (outage && !busy) outage.next = Math.min(outage.next, Date.now() + 1000);
  }

  const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} };
  session('play-and-record');
  say('starting');
  try {
    await build(attempt, new AudioContext({ latencyHint: 'playback' }));
  } catch (err) {
    session('auto');
    throw err;
  }
  heardUntil = lastTick = Date.now();

  const timer = setInterval(check, 1000);
  document.addEventListener('visibilitychange', hurry);
  document.addEventListener('resume', hurry);
  window.addEventListener('pageshow', hurry);
  navigator.mediaDevices.addEventListener?.('devicechange', devices);

  return {
    // The last moment, level and gap are handed over before this returns
    stop() {
      if (stopped) return;
      stopped = true;
      attempt++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', hurry);
      document.removeEventListener('resume', hurry);
      window.removeEventListener('pageshow', hurry);
      navigator.mediaDevices.removeEventListener?.('devicechange', devices);
      detector.flush();
      const now = Date.now();
      if (peak) tell(onLevel, Math.round(heardUntil), peak);
      if (now - heardUntil > 1500) tell(onGap, { from: Math.round(heardUntil), to: now, why: outage?.why || 'no-sound' });
      close(rig);
      session('auto');   // so the morning's playback does not go to the quiet ear speaker
      say('stopped');
    }
  };
}
