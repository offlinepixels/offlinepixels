// Why: the beta quest on the home page counts the different tools a visitor has used. The list is kept in this browser only.
export function countToolUse() {
  const go = document.getElementById('go');
  const tool = location.pathname.split('/').filter(Boolean).pop();
  if (!go || !tool) return;
  go.addEventListener('click', () => {
    try {
      const used = JSON.parse(localStorage.getItem('quest') || '{}');
      // Remember the tool's color class (w1 to w20) so its quest badge shows in that color.
      used[tool] = (document.querySelector('main').className.match(/\bw\d+\b/) || [''])[0];
      localStorage.setItem('quest', JSON.stringify(used));
    } catch { /* storage is off (private mode): the quest just does not count */ }
  });
}
