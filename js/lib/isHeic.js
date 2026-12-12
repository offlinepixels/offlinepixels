// Tells whether a picked file is an iPhone HEIC/HEIF photo, by type or by name (browsers often leave the type blank).
export function isHeic(file) {
  return /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}
