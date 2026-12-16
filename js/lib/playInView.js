// Plays a tool card's little animation while the card is on screen, so phones (which have no hover) see what each tool does too. Each card starts at a random point and runs at a slightly different speed, so cards never move in step.
let seen;
export function playInView(root = document) {
  if (!('IntersectionObserver' in window)) return;
  seen ||= new IntersectionObserver(list => { for (const e of list) e.target.classList.toggle('play', e.isIntersecting); }, { threshold: 0.6 });
  for (const a of root.querySelectorAll('.grid a')) {
    a.style.setProperty('--off', `${-(Math.random() * 6).toFixed(2)}s`);
    a.style.setProperty('--dur', `${(5.2 + Math.random() * 1.8).toFixed(2)}s`);
    seen.observe(a);
  }
}
