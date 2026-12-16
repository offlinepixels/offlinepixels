// Keeps an ordered list of picked files with Up, Down, and Remove buttons, for tools where order matters. Each row shows the file's size; describe(file), if given, adds more (like a page count) when it is ready.
import { formatBytes } from './formatBytes.js';
import { keepForTab } from './keepForTab.js';

export function fileListEditor(ol, onChange, describe) {
  const list = [], urls = new WeakMap(), notes = new WeakMap();
  const thumb = f => {
    if (!urls.has(f)) urls.set(f, URL.createObjectURL(f));
    const img = new Image(); img.alt = ''; img.className = 'mini'; img.src = urls.get(f);
    img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { className: 'mini badge', textContent: (f.name.split('.').pop() || '').slice(0, 4).toUpperCase() }));
    return img;
  };
  const render = () => {
    ol.textContent = '';
    list.forEach((f, i) => {
      const li = document.createElement('li');
      const detail = document.createElement('small');
      detail.textContent = formatBytes(f.size);
      if (describe) {
        if (!notes.has(f)) notes.set(f, describe(f).catch(e => e.message));
        notes.get(f).then(text => { detail.textContent = `${text}, ${formatBytes(f.size)}`; });
      }
      const info = document.createElement('span'); info.className = 'finfo';
      info.append(Object.assign(document.createElement('b'), { textContent: f.name }), detail);
      li.append(thumb(f), info);
      const acts = [['Up', () => i > 0 && list.splice(i - 1, 2, list[i], list[i - 1])],
        ['Down', () => i < list.length - 1 && list.splice(i, 2, list[i + 1], list[i])],
        ['Remove', () => list.splice(i, 1)]];
      const btns = document.createElement('span'); btns.className = 'fbtns';
      for (const [label, fn] of acts) {
        const b = document.createElement('button'); b.textContent = label;
        b.addEventListener('click', () => { fn(); render(); }); btns.append(b);
      }
      li.append(btns);
      ol.append(li);
    });
    keepForTab('page', list).catch(() => {});
    onChange(list);
  };
  return {
    list,
    add(files) { list.push(...files); render(); },
    sortByName() { list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); render(); },
    clear() { list.length = 0; render(); },
  };
}
