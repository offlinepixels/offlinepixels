// Builds a side-by-side view of the original and the converted image, with format, size, and file size under each.
export function compareView(before, after) {
  const box = document.createElement('div'); box.className = 'compare';
  for (const [title, src, text] of [['Before', before.src, before.text], ['After', after.src, after.text]]) {
    const fig = document.createElement('figure');
    const media = src instanceof HTMLCanvasElement ? src : Object.assign(new Image(), { src, alt: title });
    fig.append(media, Object.assign(document.createElement('figcaption'), { innerHTML: `<strong>${title}</strong> ` }));
    fig.lastChild.append(text);
    box.append(fig);
  }
  return box;
}
