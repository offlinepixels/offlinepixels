// Why: fills the beta quest badges on the home page, one per different tool used, each in that tool's color.
export function showBetaQuest(pips, note) {
  let used = {};
  try { used = JSON.parse(localStorage.getItem('quest') || '{}'); } catch { /* storage is off: show an empty quest */ }
  const colors = Object.values(used);
  const goal = pips.children.length;
  [...pips.children].forEach((li, i) => { if (i < colors.length) li.className = `on ${colors[i]}`; });
  const done = Math.min(colors.length, goal);
  note.textContent = done >= goal
    ? `Quest complete. You are a founding tester (${colors.length} tools used).`
    : `${done} of ${goal} done. Your progress is saved in this browser only.`;
  note.classList.toggle('won', done >= goal);
}
