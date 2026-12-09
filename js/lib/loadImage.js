// Decodes a user-picked File into an <img> so canvas can redraw it in any format.
export function loadImage(file) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error(`Could not read ${file.name}`)); };
    img.src = url;
  });
}
