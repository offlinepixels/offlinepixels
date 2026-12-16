// Why: a HEIC file can hold several images (a burst, a sequence, or edited and original versions). Decodes one of them by number (-1 for the main one) and says how many there are. Results are kept per file, so thumbnails and saving decode each image once.
const cache = new WeakMap();

export function readHeicImage(file, index = -1) {
  if (!cache.has(file)) cache.set(file, new Map());
  const mine = cache.get(file);
  if (!mine.has(index)) {
    mine.set(index, import('../vendor/heic-to.js').then(async ({ heicImage }) => {
      const { imageData, count, primary } = await heicImage(file, index);
      const canvas = document.createElement('canvas');
      canvas.width = imageData.width; canvas.height = imageData.height;
      canvas.getContext('2d').putImageData(imageData, 0, 0);
      return { canvas, count, primary };
    }).catch(e => { mine.delete(index); throw new Error(`Could not read ${file.name} as HEIC: ${typeof e === 'string' ? e : e?.message}`); }));
  }
  return mine.get(index);
}
