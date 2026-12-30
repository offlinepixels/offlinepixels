// Turns a message into the bytes that are chirped, and back. Bytes: kind, length, text as UTF-8, check number.
import { EXTRA_BYTES, KINDS, MAX_CONTENT } from './beeps.js';
import { crc16 } from './crc16.js';

// kind is 'text', 'wifi', 'contact' or 'link'. Gives null for an unknown kind, no text, or more than 200 bytes.
export function packMessage({ kind = 'text', text = '' } = {}) {
  const content = new TextEncoder().encode(String(text)), code = KINDS.indexOf(kind) + 1;
  if (!code || !content.length || content.length > MAX_CONTENT) return null;
  const bytes = new Uint8Array(content.length + EXTRA_BYTES);
  bytes[0] = code; bytes[1] = content.length;
  bytes.set(content, 2);
  const check = crc16(bytes, content.length + 2);
  bytes[content.length + 2] = check >> 8; bytes[content.length + 3] = check & 255;
  return bytes;
}

// Gives { kind, text }, or null unless every byte checks out.
export function unpackMessage(bytes) {
  if (!bytes || bytes.length <= EXTRA_BYTES || !KINDS[bytes[0] - 1] || bytes[1] > MAX_CONTENT) return null;
  const end = bytes[1] + 2;
  if (bytes.length !== end + 2 || crc16(bytes, end) !== (bytes[end] << 8 | bytes[end + 1])) return null;
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(2, end));
    return { kind: KINDS[bytes[0] - 1], text };
  } catch { return null; }
}
