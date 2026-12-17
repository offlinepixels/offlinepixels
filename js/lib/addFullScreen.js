// Lets a full page workspace take over the whole screen: the page around it is hidden, and one button with a padlock stays in view to lock and unlock it.
export function addFullScreen(box) {
  const btn = document.createElement('button'), row = document.createElement('div');
  btn.type = 'button'; btn.className = 'fsbtn'; btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="shackle" d="M8 11V7.5a4 4 0 0 1 8 0V11"/><rect x="5" y="11" width="14" height="10" rx="2.5"/><circle cx="12" cy="16" r="1.4"/></svg><span></span>';
  row.className = 'fsrow'; row.append(btn); box.prepend(row);
  const label = btn.querySelector('span');
  let on = false, real = false;
  function set(next) {
    on = next;
    box.classList.toggle('fullmode', on); document.documentElement.classList.toggle('fs-on', on);
    btn.setAttribute('aria-pressed', String(on));
    label.textContent = on ? 'Full screen locked. Exit' : 'Full screen';
    btn.title = on ? 'Go back to the normal page' : 'Show only the tool, on the whole screen';
    if (!on) box.scrollIntoView({ block: 'start' });
  }
  btn.addEventListener('click', async () => {
    if (!on) {
      set(true);
      // Where the browser can, also hide its own bars. The tool still fills the page where it cannot (iPhone).
      try { await document.documentElement.requestFullscreen?.(); real = !!document.fullscreenElement; } catch { real = false; }
    } else {
      set(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      real = false;
    }
  });
  // Leaving the browser's full screen with Escape also unlocks the tool.
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && on && real) { real = false; set(false); } });
  set(false);
}
