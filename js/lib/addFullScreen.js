// Lets a full page workspace fill the browser page: the site around it is hidden, and one button with a padlock stays in view to lock and unlock it. It never asks for the device's own full screen.
export function addFullScreen(box) {
  const btn = document.createElement('button'), row = document.createElement('div');
  btn.type = 'button'; btn.className = 'fsbtn'; btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="shackle" d="M8 11V7.5a4 4 0 0 1 8 0V11"/><rect x="5" y="11" width="14" height="10" rx="2.5"/><circle cx="12" cy="16" r="1.4"/></svg><span></span>';
  row.className = 'fsrow'; row.append(btn); box.prepend(row);
  const label = btn.querySelector('span');
  // The lock is remembered for this page, so a refresh keeps the tool full screen until it is unlocked.
  const key = 'fullscreen:' + location.pathname;
  let on = false;
  function set(next, quiet = false) {
    on = next;
    try { on ? localStorage.setItem(key, '1') : localStorage.removeItem(key); } catch { /* storage is off */ }
    box.classList.toggle('fullmode', on); document.documentElement.classList.toggle('fs-on', on);
    btn.setAttribute('aria-pressed', String(on));
    label.textContent = on ? 'Full screen locked. Exit' : 'Full screen';
    btn.title = on ? 'Go back to the normal page' : 'Show only the tool, filling the page';
    if (!on && !quiet) box.scrollIntoView({ block: 'start' });
  }
  btn.addEventListener('click', () => set(!on));
  // Escape unlocks it too, unless a panel or dialog of the tool is open and wants Escape for itself.
  document.addEventListener('keydown', e => { if (on && e.key === 'Escape' && !box.querySelector('.panel.open, .panel-wrap:not([hidden]), .confirm-overlay:not([hidden])') && !document.querySelector('.swprompter')) set(false); });
  let saved = false;
  try { saved = localStorage.getItem(key) === '1'; } catch { /* storage is off */ }
  set(saved, true);
}
