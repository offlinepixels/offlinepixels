// Lets a preview be zoomed and moved around: pinch (two fingers also move it) and drag on phones, double tap or double click to zoom on a spot, Ctrl or Cmd with the scroll wheel (or a trackpad pinch), scrolling to move around once zoomed, and + / - / Fit buttons.
// Options: onDetail(scale) runs when the zoom settles, so the page can redraw the preview sharper. owns(event) says a one finger drag belongs to the page (moving a crop box or a watermark), so it does not move the picture.
import { track } from './track.js';

export function addZoom(target, { onDetail = () => {}, owns = () => false, max = 8 } = {}) {
  const box = document.createElement('div'); box.className = 'zoombox';
  const inner = document.createElement('div'); inner.className = 'zoominner';
  target.before(box); inner.append(target); box.append(inner);
  const bar = document.createElement('div'); bar.className = 'zoombar';
  bar.innerHTML = '<button type="button" data-z="out" aria-label="Zoom out">&minus;</button><span class="zoomlevel" aria-live="polite">100%</span><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="fit">Fit</button>';
  box.append(bar);
  let s = 1, x = 0, y = 0, timer;
  // Keep the picture covering the box: no empty space shows when zoomed in.
  const clamp = () => { const w = inner.offsetWidth, h = inner.offsetHeight; x = Math.min(0, Math.max(w - w * s, x)); y = Math.min(0, Math.max(h - h * s, y)); };
  const apply = () => {
    clamp();
    inner.style.transform = s === 1 ? '' : `translate(${x}px, ${y}px) scale(${s})`;
    box.classList.toggle('zoomed', s > 1);
    bar.querySelector('.zoomlevel').textContent = `${Math.round(s * 100)}%`;
    clearTimeout(timer); timer = setTimeout(() => onDetail(s), 250);
  };
  // Zoom to a new scale, keeping the point (px, py) inside the box still.
  const zoomAt = (next, px, py) => {
    next = Math.min(max, Math.max(1, next));
    x = px - (px - x) * next / s; y = py - (py - y) * next / s; s = next;
    apply();
  };
  const local = (cx, cy) => { const r = box.getBoundingClientRect(); return [cx - r.left, cy - r.top]; };
  const mid = () => [inner.offsetWidth / 2, inner.offsetHeight / 2];
  bar.addEventListener('click', e => {
    const z = e.target.closest('button')?.dataset.z; if (!z) return;
    if (z === 'fit') { s = 1; x = y = 0; apply(); } else zoomAt(z === 'in' ? s * 1.6 : s / 1.6, ...mid());
    track('preview_zoom', { how: 'button' });
  });
  box.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(s * Math.exp(-e.deltaY / 200), ...local(e.clientX, e.clientY)); return; }
    if (s === 1) return; // at normal size a plain scroll still scrolls the page
    e.preventDefault(); x -= e.deltaX; y -= e.deltaY; apply();
  }, { passive: false });
  box.addEventListener('dblclick', e => {
    if (e.target.closest('.zoombar') || owns(e)) return;
    zoomAt(s > 1.05 ? 1 : 2.5, ...local(e.clientX, e.clientY)); track('preview_zoom', { how: 'double' });
  });

  // Every finger is followed so two can pinch; one finger moves a zoomed picture unless the page owns that drag.
  const pts = new Map(); let pinch = null, panning = false, lastTap = 0;
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoombar')) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      panning = false;
    } else if (!owns(e)) {
      panning = true; box.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch') {
        if (e.timeStamp - lastTap < 300) { zoomAt(s > 1.05 ? 1 : 2.5, ...local(e.clientX, e.clientY)); lastTap = 0; track('preview_zoom', { how: 'double' }); }
        else lastTap = e.timeStamp;
      }
    }
  });
  box.addEventListener('pointermove', e => {
    const was = pts.get(e.pointerId); if (!was) return;
    const now = [e.clientX, e.clientY]; pts.set(e.pointerId, now);
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      x += m[0] - pinch.m[0]; y += m[1] - pinch.m[1]; pinch.m = m; // two fingers moving together move the picture
      zoomAt(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, ...local(...m));
    } else if (pts.size === 1 && panning && s > 1) { x += now[0] - was[0]; y += now[1] - was[1]; apply(); }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) panning = false; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  return { reset: () => { s = 1; x = y = 0; apply(); }, scale: () => s, pinching: () => pts.size > 1, box };
}
