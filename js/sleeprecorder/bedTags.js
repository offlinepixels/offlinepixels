// Builds the tag picker shown before bed: five ready tags and the visitor's own, which are kept in localStorage sleep-tags so the same tag can be compared over many nights.
export const READY_TAGS = ['Late dinner', 'Alcohol', 'Late coffee', 'Stuffy nose', 'Exercise'];
const KEY = 'sleep-tags', LONGEST = 24, MOST = 12;

const clean = text => String(text ?? '').replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, LONGEST).trim();
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const unique = list => list.map(clean).filter((tag, i, all) => tag && all.findIndex(t => same(t, tag)) === i);

function readOwn() {
  try { const saved = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(saved) ? unique(saved).slice(0, MOST) : []; } catch { return []; }
}
function saveOwn(own) {
  try { localStorage.setItem(KEY, JSON.stringify(own)); } catch { /* the tags still work for tonight */ }
}
function make(name, props = {}, ...inside) {
  const el = Object.assign(document.createElement(name), props);
  el.append(...inside);
  return el;
}

// onChange gets the list of chosen tags, as plain text, after every change.
export function bedTags(box, { chosen = [], onChange = () => {} } = {}) {
  const ready = tag => READY_TAGS.find(t => same(t, tag));
  let picked = unique(chosen).map(tag => ready(tag) || tag);
  let own = unique([...readOwn(), ...picked]).filter(tag => !ready(tag));

  const list = make('ul');
  const input = make('input', { type: 'text', maxLength: LONGEST, autocomplete: 'off', enterKeyHint: 'done' });
  input.dataset.nokeep = '';
  const add = make('button', { type: 'button', textContent: 'Add' });
  add.setAttribute('aria-label', 'Add your own tag');
  const said = make('p');
  said.setAttribute('role', 'status');

  const isOn = tag => picked.some(t => same(t, tag));
  const tell = () => onChange([...picked]);

  function draw() {
    list.replaceChildren(...[...READY_TAGS, ...own].map(tag => {
      const pick = make('button', { type: 'button', textContent: tag });
      pick.setAttribute('aria-pressed', isOn(tag));
      pick.onclick = () => {
        picked = isOn(tag) ? picked.filter(t => !same(t, tag)) : [...picked, tag];
        pick.setAttribute('aria-pressed', isOn(tag));
        said.textContent = '';
        tell();
      };
      const item = make('li', {}, pick);
      if (!ready(tag)) {
        const drop = make('button', { type: 'button', className: 'zz-tagdrop' });
        drop.setAttribute('aria-label', `Remove the tag ${tag}`);
        drop.onclick = () => {
          const wasOn = isOn(tag);
          own = own.filter(t => t !== tag);
          picked = picked.filter(t => !same(t, tag));
          saveOwn(own);
          draw();
          said.textContent = `Removed ${tag}. Nights you tagged with it before keep it.`;
          input.focus({ preventScroll: true });   // the button that had the focus is gone
          if (wasOn) tell();
        };
        item.append(drop);
      }
      return item;
    }));
  }

  function addOwn() {
    const typed = clean(input.value);
    if (!typed) { said.textContent = 'Type a tag first.'; input.focus(); return; }
    const known = [...READY_TAGS, ...own].find(t => same(t, typed));
    if (!known && own.length >= MOST) { said.textContent = `You have ${own.length} tags of your own. Remove one to add another.`; return; }
    const tag = known || typed;
    if (!known) { own.push(tag); saveOwn(own); }
    input.value = '';
    said.textContent = `${tag} is picked for tonight.`;
    if (!isOn(tag)) { picked = [...picked, tag]; draw(); tell(); }
  }
  add.onclick = addOwn;
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addOwn(); } };

  const group = make('fieldset', { className: 'zz-tags' },
    make('legend', { textContent: 'Anything different today?' }),
    make('p', { textContent: 'Tap what fits, or skip this. After some nights you see how nights with a tag scored next to nights without it.' }),
    list,
    make('div', { className: 'zz-tagadd' }, make('label', {}, make('span', { textContent: 'Your own tag' }), input), add),
    said);
  draw();
  box.replaceChildren(group);
}
