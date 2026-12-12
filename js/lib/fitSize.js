// Works out new pixel dimensions from a percent or a max width/height box, keeping aspect ratio.
export function fitSize(w, h, { percent, maxW, maxH }) {
  let s;
  if (percent) s = percent / 100;
  else if (maxW && maxH) s = Math.min(maxW / w, maxH / h);
  else if (maxW) s = maxW / w;
  else if (maxH) s = maxH / h;
  else s = 1;
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
}
