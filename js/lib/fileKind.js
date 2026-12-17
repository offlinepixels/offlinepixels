// Why: the home page needs a short label for what a picked file is (jpg, pdf, zip) to suggest the tools that accept it.
export function fileKind(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const kind = { jpeg: 'jpg', jfif: 'jpg', heif: 'heic', tif: 'tiff', m4v: 'mp4', qt: 'mov', oga: 'ogg', opus: 'ogg' }[ext] || ext;
  return ['jpg', 'png', 'webp', 'heic', 'avif', 'svg', 'gif', 'tiff', 'bmp', 'pdf', 'zip', 'mp4', 'mov', 'webm', 'mkv', 'mp3', 'm4a', 'wav', 'ogg', 'flac', 'aac'].includes(kind) ? kind : 'other';
}
