// Lists the output formats the converter can write, with what each one supports (transparency, animation, pages) and its quality default.
const FORMATS = {
  png: { label: 'PNG', mime: 'image/png', ext: 'png', alpha: true },
  jpeg: { label: 'JPG', mime: 'image/jpeg', ext: 'jpg', alpha: false, quality: 85 },
  webp: { label: 'WebP', mime: 'image/webp', ext: 'webp', alpha: true, quality: 80, animated: true },
  avif: { label: 'AVIF', mime: 'image/avif', ext: 'avif', alpha: true, quality: 60 },
  gif: { label: 'GIF', mime: 'image/gif', ext: 'gif', alpha: true, animated: true },
  bmp: { label: 'BMP', mime: 'image/bmp', ext: 'bmp', alpha: false },
  tiff: { label: 'TIFF', mime: 'image/tiff', ext: 'tif', alpha: true, pages: true },
  ico: { label: 'ICO', mime: 'image/x-icon', ext: 'ico', alpha: true },
  svg: { label: 'SVG', mime: 'image/svg+xml', ext: 'svg', alpha: true },
};
export function formatInfo(key) {
  return key ? FORMATS[key] : FORMATS;
}
