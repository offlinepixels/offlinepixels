// Re-encodes an image via canvas; JPG gets a white backdrop since it cannot store transparency.
export function imageToBlob(img, type, quality) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(img, 0, 0);
  return new Promise((ok, fail) => c.toBlob(b => b ? ok(b) : fail(new Error('Encode failed')), type, quality));
}
