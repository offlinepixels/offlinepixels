// Loads the vendored Mediabunny video library only on the pages that work with video, and only once; it reads and writes MP4, MOV, and WebM with the browser's own video encoder (WebCodecs).
let loading;
export function openMediabunny() {
  loading ||= import(new URL('../vendor/mediabunny.min.mjs', import.meta.url).href);
  return loading;
}
