// Maps an output MIME type to the file extension used for its download name.
export function extForType(type) {
  return { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif' }[type];
}
