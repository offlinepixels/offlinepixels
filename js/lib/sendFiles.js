// Why: streams finished files over a direct browser to browser channel in small pieces, waiting when the channel is full so large files do not run out of memory. Progress also says which file is going (name, number, count).
const CHUNK = 16 * 1024;

export async function sendFiles(ch, files, onProgress) {
  const total = files.reduce((n, f) => n + f.blob.size, 0);
  let sent = 0;
  ch.bufferedAmountLowThreshold = 256 * 1024;
  const room = () => ch.bufferedAmount < 1024 * 1024 ? null : new Promise(r => ch.addEventListener('bufferedamountlow', r, { once: true }));
  ch.send(JSON.stringify({ count: files.length, total }));
  for (const [i, f] of files.entries()) {
    ch.send(JSON.stringify({ name: f.name, type: f.blob.type, size: f.blob.size }));
    for (let at = 0; at < f.blob.size; at += CHUNK) {
      await room();
      const part = await f.blob.slice(at, at + CHUNK).arrayBuffer();
      ch.send(part); sent += part.byteLength; onProgress(sent, total, f.name, i + 1, files.length);
    }
  }
  ch.send(JSON.stringify({ done: true }));
}
