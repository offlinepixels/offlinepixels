// Swaps a filename's extension so downloads are named for their new format.
export function renameExt(name, ext) {
  return name.replace(/\.[^.]+$/, '') + '.' + ext;
}
