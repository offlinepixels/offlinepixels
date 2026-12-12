// Encodes a canvas to a Blob; fills transparency with white for JPG, which cannot store it.
export function canvasToBlob(c, type, quality) {
  if (type === 'image/jpeg') {
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'source-over';
  }
  const name = type.split('/')[1].toUpperCase();
  return new Promise((ok, fail) => c.toBlob(b => {
    if (!b) fail(new Error('Encode failed (the image may be too large for this device)'));
    else if (b.type !== type) fail(new Error(`This browser cannot save ${name} files. Pick another format.`));
    else ok(b);
  }, type, quality));
}
