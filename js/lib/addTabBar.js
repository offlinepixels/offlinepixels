// Why: a bar fixed to the bottom of every page, like the tab bar of a phone app, puts the most used tools and "open a file" one tap away.
import { track } from './track.js';
const icons = {
  tools: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  convert: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  open: '<path d="M12 5v14M5 12h14"/>',
  compress: '<path d="M4 4l6 6M10 5v5H5M20 20l-6-6M14 19v-5h5"/>',
  pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5"/>',
  files: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
};
const tabs = [
  ['tools', 'Tools', '/'],
  ['convert', 'Convert', '/convert-image/'],
  ['open', 'Open file', ''],
  ['compress', 'Compress', '/compress-image/'],
  ['pdf', 'Merge PDF', '/merge-pdf/'],
];

export function addTabBar() {
  const input = document.querySelector('#pick, input[type=file]');
  const nav = document.createElement('nav');
  nav.className = 'tabbar';
  nav.setAttribute('aria-label', 'Quick tools');
  // The tabs sit in a strip that scrolls sideways on narrow phones, so they keep their size instead of shrinking.
  const strip = document.createElement('div');
  strip.className = 'tabstrip';
  nav.append(strip);
  for (const [icon, label, href] of tabs) {
    const tab = document.createElement(href ? 'a' : 'button');
    tab.addEventListener('click', () => track('tab_bar', { tab: icon }));
    if (href) {
      tab.href = href;
      if (location.pathname === href) tab.setAttribute('aria-current', 'page');
      // Convert opens a small sheet on top of the page (loaded only when tapped); the link still works without it.
      else if (icon === 'convert' && window.HTMLDialogElement) {
        tab.onclick = e => { e.preventDefault(); import('./openQuickConvert.js').then(m => m.openQuickConvert()); };
      }
    } else {
      tab.type = 'button';
      tab.className = 'open';
      // The picker belongs to the page: the home drop box or this tool's own file input. Pages without one send you home.
      tab.onclick = () => {
        if (!input) { location.href = '/'; return; }
        input.scrollIntoView({ block: 'center' });
        input.click();
      };
    }
    tab.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[icon]}</svg>`;
    tab.append(label);
    strip.append(tab);
  }
  // My files: only when this browser holds converted files. Opens a sheet, so there is no page to index.
  const mine = document.createElement('button');
  mine.type = 'button'; mine.className = 'mine'; mine.hidden = true;
  mine.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons.files}</svg>`;
  const badge = Object.assign(document.createElement('b'), { className: 'count' });
  mine.append(badge, 'My files');
  mine.addEventListener('click', () => track('tab_bar', { tab: 'my_files' }));
  mine.onclick = () => import('./openMyFiles.js').then(m => m.openMyFiles());
  const recount = () => import('./countRecent.js').then(m => m.countRecent()).then(n => { mine.hidden = !n; badge.textContent = n > 99 ? '99+' : n; }, () => {});
  addEventListener('recentchange', recount);
  recount();
  strip.append(mine);
  document.body.append(nav);
  // The quick convert sheet was open before a reload: open it again.
  if (sessionStorage.getItem('quickOpen') && location.pathname !== '/convert-image/' && window.HTMLDialogElement) import('./openQuickConvert.js').then(m => m.openQuickConvert());
}
