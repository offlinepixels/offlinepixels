// Why: picked files come back after a refresh, so the settings typed or chosen for them must too. Kept for this tab only (sessionStorage); locked fields are left to addLocks, and secrets (data-nokeep, like a Wi-Fi password) are never kept.
export function keepFields() {
  const key = `fields:${location.pathname}`;
  const all = () => [...document.querySelectorAll('main.tool input[id], main.tool select[id], main.tool textarea[id]')]
    .filter(el => (el.type !== 'hidden' || el.dataset.keep !== undefined) && !['file', 'password', 'button', 'submit'].includes(el.type) && !el.readOnly && el.dataset.nokeep === undefined && !el.closest('#out, .rlist, .tickall, .recent, dialog, .send, .metafile'));
  const read = el => el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value;
  const write = (el, v) => { if (el.type === 'checkbox' || el.type === 'radio') el.checked = v; else el.value = v; };
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(key)) || {}; } catch {}
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
  // Put values back in page order and let the tool react; a second pass puts back any value that a change on an earlier field reset.
  for (const pass of [1, 2]) for (const el of all()) {
    if (!(el.id in saved) || el.dataset.locked || read(el) === saved[el.id]) continue;
    write(el, saved[el.id]);
    fire(el, 'input'); if (pass === 1) fire(el, 'change');
  }
  const save = e => {
    const el = e.target; if (!all().includes(el)) return;
    saved[el.id] = read(el);
    try { sessionStorage.setItem(key, JSON.stringify(saved)); } catch {}
  };
  document.addEventListener('input', save); document.addEventListener('change', save);
}
