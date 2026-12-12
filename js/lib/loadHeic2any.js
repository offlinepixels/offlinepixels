// Loads the vendored HEIC decoder only when a HEIC photo shows up, so other images do not pay for it.
let ready;
export function loadHeic2any() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  return ready ||= new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = '/js/vendor/heic2any.min.js';
    s.onload = () => ok(window.heic2any); s.onerror = () => fail(new Error('Could not load the HEIC decoder'));
    document.head.append(s);
  });
}
