// Why: a faint signature in the corner of the header shows which push this browser is running. If the server already has a newer one, the mark turns red, which means a cached copy is being shown.
import { VERSION } from '../version.js';

export async function showVersion() {
  const header = document.querySelector('header.site');
  if (!header) return;
  const [y, m, d] = VERSION.at.split(' ')[0].split('-');
  const day = `${+d} ${new Date(y, m - 1, d).toLocaleString('en', { month: 'short' })}`;
  const mark = Object.assign(document.createElement('span'), { className: 'ver', textContent: `v${VERSION.n} · ${day}`, title: `Version ${VERSION.n}, published ${VERSION.at}` });
  mark.setAttribute('aria-hidden', 'true');
  header.append(mark);
  try {
    const live = +((await (await fetch('/js/version.js', { cache: 'no-store' })).text()).match(/n: (\d+)/) || [])[1];
    if (live > VERSION.n) {
      mark.classList.add('stale');
      mark.textContent = `v${VERSION.n} · old copy, v${live} is out`;
      mark.title = 'This page is an older cached copy. Reload to get the new version (Shift plus Reload if it stays).';
    }
  } catch {}
}
