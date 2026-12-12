// Turns bytes into a hex string, for hashes and file signatures.
export function toHex(bytes, sep = '') {
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(sep);
}
