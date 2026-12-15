// Why: a direct connection either opens within a few seconds or not at all, so the visitor gets a clear message instead of waiting forever.
export function waitForOpen(ch, ms = 25000) {
  if (ch.readyState === 'open') return Promise.resolve();
  return new Promise((done, fail) => {
    const t = setTimeout(() => fail(new Error('Could not reach the other device. Some mobile and office networks block direct connections. Put both devices on the same Wi-Fi and try again.')), ms);
    ch.addEventListener('open', () => { clearTimeout(t); done(); }, { once: true });
  });
}
