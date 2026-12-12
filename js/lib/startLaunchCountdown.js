// Why: the site is in beta for ten days; this keeps the home page clock and the ten day bar counting down to the full launch.
const START = Date.UTC(2026, 11, 12), LAUNCH = Date.UTC(2026, 11, 22), DAY = 86400000;

export function startLaunchCountdown(clock, dayLabel, dayBar) {
  const two = n => String(n).padStart(2, '0');
  const tick = () => {
    const left = LAUNCH - Date.now();
    if (left <= 0) {
      clock.textContent = 'Launch day';
      dayLabel.textContent = 'Beta complete';
      for (const li of dayBar.children) li.className = 'on';
      return;
    }
    const s = Math.floor(left / 1000);
    clock.innerHTML = `${Math.floor(s / 86400)}<i>d</i> ${two(Math.floor(s / 3600) % 24)}<i>h</i> ${two(Math.floor(s / 60) % 60)}<i>m</i> ${two(s % 60)}<i>s</i>`;
    const day = Math.min(10, Math.max(1, Math.floor((Date.now() - START) / DAY) + 1));
    dayLabel.textContent = `Day ${day} of 10`;
    [...dayBar.children].forEach((li, i) => { li.className = i < day - 1 ? 'on' : i === day - 1 ? 'now' : ''; });
    setTimeout(tick, 1000 - (Date.now() % 1000));
  };
  tick();
}
