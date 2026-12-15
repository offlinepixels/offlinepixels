// Keeps an ordered list of picked files with Up, Down, and Remove buttons, for tools where order matters.
import { formatBytes } from './formatBytes.js';
import { keepForTab } from './keepForTab.js';

export function fileListEditor(ol, onChange) {
  const list = [], urls = new WeakMap();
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
      li.append(thumb(f), `${f.name} (${formatBytes(f.size)})`);
      const acts = [['Up', () => i > 0 && list.splice(i - 1, 2, list[i], list[i - 1])],
        ['Down', () => i < list.length - 1 && list.splice(i, 2, list[i + 1], list[i])],
        ['Remove', () => list.splice(i, 1)]];
      for (const [label, fn] of acts) {
        const b = document.createElement('button'); b.textContent = label;
        b.addEventListener('click', () => { fn(); render(); }); li.append(' ', b);
      }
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
