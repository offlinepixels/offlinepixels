// Settles the page on a full screen section, but only when scrolling stops close to its edge (within a tenth of the screen). Stopping in the middle of a section leaves the page where it is.
export function snapNear(targets) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0, mine = false;
  const settle = () => {
    if (mine) { mine = false; return; }
    const reach = Math.min(90, innerHeight * 0.1);
    let best = null;
    for (const el of targets) {
      const d = el.getBoundingClientRect().top;
      if (Math.abs(d) > 2 && Math.abs(d) <= reach && (!best || Math.abs(d) < Math.abs(best))) best = d;
    }
    if (best == null) return;
    mine = true;
    scrollBy({ top: best, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  // scrollend where the browser has it; a short pause after the last scroll event elsewhere (Safari).
  if ('onscrollend' in window) addEventListener('scrollend', settle);
  else addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(settle, 160); }, { passive: true });
}
