// Why: the home page needs a short label for what a picked file is (jpg, pdf, zip) to suggest the tools that accept it.
export function fileKind(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const kind = { jpeg: 'jpg', jfif: 'jpg', heif: 'heic', tif: 'tiff' }[ext] || ext;
  return ['jpg', 'png', 'webp', 'heic', 'avif', 'svg', 'gif', 'tiff', 'bmp', 'pdf', 'zip'].includes(kind) ? kind : 'other';
}
