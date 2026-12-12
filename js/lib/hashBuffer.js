// Hashes bytes with the browser's built-in SubtleCrypto (SHA-1, SHA-256, SHA-384, SHA-512).
import { toHex } from './toHex.js';

export async function hashBuffer(buf, algo) {
  return toHex(await crypto.subtle.digest(algo, buf));
}
