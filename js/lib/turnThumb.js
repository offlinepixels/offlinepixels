// Turns and flips one thumbnail (img or canvas) to show a rotate setting, scaled so the turned picture still fits its spot; it always turns the short way round.
export function turnThumb(el, deg, flipH, flipV) {
  const was = +(el.dataset.angle || 0), d = ((deg - (was % 360)) % 360 + 540) % 360 - 180, angle = was + d;
  el.dataset.angle = angle;
  const iw = el.naturalWidth || el.width, ih = el.naturalHeight || el.height, W = el.clientWidth, H = el.clientHeight;
  const s = iw && W ? Math.min(W / iw, H / ih) : 1;
  const k = deg % 180 !== 0 && iw && W ? Math.min(1, W / (ih * s), H / (iw * s)) : 1;
  el.style.transform = `rotate(${angle}deg) scale(${k}) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`;
}
