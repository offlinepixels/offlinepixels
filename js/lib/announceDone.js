// Why: the receiving phone is often set down while files arrive, so a short vibration and the tab title say when they are ready.
export function announceDone(text) {
  try { navigator.vibrate?.([120, 60, 120]); } catch {}
  const was = document.title; document.title = text;
  addEventListener('focus', () => { document.title = was; }, { once: true });
  setTimeout(() => { document.title = was; }, 15000);
}
