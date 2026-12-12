// Tells PDFs from images in a mixed file list (some systems leave file.type empty).
export function isPdf(file) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}
