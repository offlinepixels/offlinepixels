// Wires the home page: the tool search, and the drop box that suggests tools for a picked file and hands the file over.
import { matchesQuery } from '../lib/matchesQuery.js';
import { playInView } from '../lib/playInView.js';
import { fileKind } from '../lib/fileKind.js';
import { formatBytes } from '../lib/formatBytes.js';
import { stashFiles } from '../lib/stashFiles.js';
import { addTabBar } from '../lib/addTabBar.js';
import { showVersion } from '../lib/showVersion.js';
import { initSlides } from '../lib/initSlides.js';
import { snapNear } from '../lib/snapNear.js';

addTabBar();
showVersion();
// The beta quest is over; clear its old progress from visitors' browsers.
try { localStorage.removeItem('quest'); } catch { /* storage is off */ }

const $ = id => document.getElementById(id);
const q = $('q'), none = $('none'), drop = $('drop'), pick = $('pick'), todo = $('todo');
const groups = [...document.querySelectorAll('.cat')];
const cards = [...document.querySelectorAll('.grid li')].map(li => ({
  li, a: li.querySelector('a'), text: li.querySelector('.txt').textContent + ' ' + (li.dataset.k || ''), kinds: (li.dataset.for || '').split(' '),
}));
let files = [], thumbUrl;

$('n').textContent = cards.length;
q.placeholder = `Search all ${cards.length} tools`;
q.form.hidden = false;
// Search and the category chips work together: a tool shows when it matches the words and sits in the chosen category.
const chips = [...$('chips').children];
// Each section heading counts its own cards, so the number is right when tools are added.
for (const g of groups) { const c = g.querySelector('.count'), n = g.querySelectorAll('.grid li').length; if (c) c.textContent = `${n} ${n === 1 ? 'tool' : 'tools'}`; }
// Each chip shows how many tools its category holds, counted from the cards so the numbers never go stale.
for (const b of chips) { const n = b.querySelector('b'); if (n) n.textContent = b.dataset.cat ? document.querySelectorAll(`#${b.dataset.cat} .grid li`).length : cards.length; }
let cat = '';
function filter() {
  for (const c of cards) c.li.hidden = !matchesQuery(c.text, q.value.trim());
  for (const g of groups) g.hidden = (cat && g.id !== cat) || !g.querySelector('.grid li:not([hidden])');
  none.hidden = groups.some(g => !g.hidden);
}
q.addEventListener('input', filter);
$('chips').hidden = false;
$('chips').addEventListener('click', e => {
  const chip = e.target.closest('button');
  if (!chip) return;
  cat = chip.dataset.cat;
  for (const c of chips) c.setAttribute('aria-pressed', c === chip);
  filter();
});
// Enter opens the first match, and "/" jumps to the search box from anywhere on the page.
q.form.addEventListener('submit', e => {
  e.preventDefault();
  const first = document.querySelector('.grid li:not([hidden]) a');
  if (first && q.value.trim()) location.href = first.href;
});
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); }
});

// One suggestion row: the tool's color, its icon (converters borrow the swap icon), and its name.
function suggestion(card) {
  const li = document.createElement('li'), a = document.createElement('a');
  const icon = card.a.querySelector('.ic')?.cloneNode(true) || $('swap').content.firstElementChild.cloneNode(true);
  a.className = card.a.className; a.href = card.a.href;
  a.append(icon, card.a.querySelector('strong').textContent);
  li.append(a);
  return li;
}

function show(list) {
  files = [...list];
  if (thumbUrl) URL.revokeObjectURL(thumbUrl);
  drop.classList.toggle('has', files.length > 0);
  if (!files.length) return;
  const kinds = new Set(files.map(fileKind)), kind = kinds.size === 1 ? [...kinds][0] : 'mixed';
  $('fname').textContent = files.length > 1 ? `${files.length} files` : files[0].name;
  $('fmeta').textContent = formatBytes(files.reduce((n, f) => n + f.size, 0));
  const badge = Object.assign(document.createElement('span'), { textContent: files.length > 1 ? files.length : (files[0].name.split('.').pop() || 'file').slice(0, 5).toUpperCase() });
  const img = new Image(); img.alt = '';
  img.onerror = () => img.replaceWith(badge);
  $('thumb').replaceChildren(files.length > 1 ? badge : img);
  if (files.length === 1) img.src = thumbUrl = URL.createObjectURL(files[0]);
  const fits = k => cards.filter(c => c.kinds.includes(k));
  todo.replaceChildren(...[...fits(kind), ...fits('any')].map(suggestion));
}

drop.hidden = false;
stashFiles([]).catch(() => {});
pick.addEventListener('change', () => show(pick.files));
$('again').addEventListener('click', () => { pick.value = ''; show([]); });
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); show(e.dataTransfer.files); });
// Park the files in this browser, then open the tool, which takes them from there.
todo.addEventListener('click', async e => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  await Promise.race([stashFiles(files).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  location.href = a.href;
});

playInView();

// The special at the top of the page: slides for the Creators tools.
if (document.getElementById('slides')) initSlides(document.getElementById('slides'));
// The full screen sections at the top settle into place when scrolling stops close to one of them.
snapNear([document.querySelector('header.site'), document.querySelector('.hero.split'), document.querySelector('.tally')].filter(Boolean));
