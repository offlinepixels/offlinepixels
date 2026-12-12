// Reads a 1 to 100 quality input as the 0 to 1 value canvas.toBlob expects.
export function readQuality(input, fallback = 90) {
  return Math.min(100, Math.max(1, +input.value || fallback)) / 100;
}
