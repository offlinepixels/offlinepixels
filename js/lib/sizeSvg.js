// Sets an SVG's pixel size (keeping its viewBox) so the browser draws it sharp at that size instead of stretching a small bitmap.
export function sizeSvg(text, width, scale = 1) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), svg = doc.documentElement;
  if (svg.nodeName !== 'svg' || doc.querySelector('parsererror')) throw new Error('This is not a valid SVG file');
  const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const px = a => { const v = parseFloat(svg.getAttribute(a)); return /%/.test(svg.getAttribute(a) || '') ? NaN : v; };
  let w = px('width'), h = px('height');
  if (!(w > 0 && h > 0) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
    if (w > 0) h = w * vb[3] / vb[2]; else if (h > 0) w = h * vb[2] / vb[3]; else [w, h] = [vb[2], vb[3]];
  }
  if (!(w > 0 && h > 0)) [w, h] = [300, 150];
  if (vb.length !== 4 || !(vb[2] > 0)) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const outW = Math.max(1, Math.round(width || w * scale)), outH = Math.max(1, Math.round(outW * h / w));
  svg.setAttribute('width', outW); svg.setAttribute('height', outH);
  svg.setAttribute('preserveAspectRatio', svg.getAttribute('preserveAspectRatio') || 'xMidYMid meet');
  const blob = new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' });
  return { blob, width: outW, height: outH };
}
