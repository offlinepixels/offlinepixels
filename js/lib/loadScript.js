// Loads a vendored classic (non-module) script once and returns the global it defines, so big decoders load only when needed.
const pending = {};
export function loadScript(src, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  return pending[src] ||= new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = src;
    s.onload = () => (window[globalName] ? ok(window[globalName]) : fail(new Error(`Could not start ${globalName}`)));
    s.onerror = () => fail(new Error(`Could not load ${src}`));
    document.head.append(s);
  });
}
