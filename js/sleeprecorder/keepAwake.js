// Keeps the phone from sleeping while it listens: holds the screen on, and loops a silent sound so the page counts as playing.
// Neither is a promise on an iPhone; listenAllNight's watchdog is there for when they fail.
export function keepAwake() {
  let on = false, lock = null, asking = false, sound = null, address = null, timer = 0;

  // The browser drops the lock whenever the page is hidden, and may refuse it in low power mode, so keep asking
  async function hold() {
    if (!on || lock || asking || document.hidden || !navigator.wakeLock) return;
    asking = true;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (!on) { got.release().catch(() => {}); return; }
      if (got.released) return;
      lock = got;
      got.addEventListener('release', () => { if (lock === got) lock = null; });
    } catch {} finally { asking = false; }
  }
  function hum() { if (on && sound.paused) sound.play().catch(() => {}); }   // a call or an alarm pauses it
  function check() { hold(); hum(); }

  return {
    // Call this from a tap, or the sound may not be allowed to play
    start() {
      if (on) return;
      on = true;
      address = URL.createObjectURL(silence());
      sound = new Audio(address);
      sound.loop = true;
      check();
      document.addEventListener('visibilitychange', check);
      window.addEventListener('pageshow', check);
      timer = setInterval(check, 15000);
    },
    stop() {
      if (!on) return;
      on = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
      lock?.release().catch(() => {});
      lock = null;
      sound.pause();
      sound.removeAttribute('src');
      sound.load();   // lets go of the player, so the lock screen shows nothing
      URL.revokeObjectURL(address);
      sound = null;
    },
    // screen: held on right now. sound: silent loop playing. canHoldScreen: this browser knows how
    state: () => ({ on, screen: !!lock, sound: !!sound && !sound.paused, canHoldScreen: 'wakeLock' in navigator })
  };
}

// Thirty seconds of silence, long so the loop seldom has to start over
function silence() {
  const rate = 8000, bytes = 2 * 30 * rate, view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (at, s) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + bytes, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, 2 * rate, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, bytes, true);
  return new Blob([view], { type: 'audio/wav' });
}
