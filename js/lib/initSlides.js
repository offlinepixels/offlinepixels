// The home page special: a few big slides, one at a time. A slide's background video is fetched only when that slide is first shown, and never under reduced motion or data saving.
export function initSlides(box) {
  const slides = [...box.querySelectorAll('.jumbo')], nav = box.querySelector('.slidenav'), dots = [...nav.querySelectorAll('.sdot')];
  if (slides.length < 2) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, light = navigator.connection?.saveData;
  let at = 0, timer = 0, auto = !still;
  const play = (s, on) => {
    const v = s.querySelector('video');
    if (!v || still || light) return;
    if (on) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
  };
  function show(n) {
    at = (n + slides.length) % slides.length;
    slides.forEach((s, i) => {
      const on = i === at;
      s.classList.toggle('on', on); s.tabIndex = on ? 0 : -1; s.setAttribute('aria-hidden', String(!on));
      play(s, on);
    });
    dots.forEach((d, i) => i === at ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
  }
  const tick = () => { clearInterval(timer); if (auto) timer = setInterval(() => { if (!box.matches(':hover, :focus-within') && !document.hidden) show(at + 1); }, 8000); };
  nav.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    auto = false; clearInterval(timer);
    show(b.dataset.to ? +b.dataset.to : at + +b.dataset.go);
  });
  nav.hidden = false;
  show(0); tick();
}
