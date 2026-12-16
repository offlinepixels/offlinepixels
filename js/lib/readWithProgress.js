// Reads a whole file into memory in pieces, reporting how far it got, so a big file shows progress instead of a frozen page.
export async function readWithProgress(file, onProgress = () => {}) {
  if (!file.stream) return file.arrayBuffer();
  const out = new Uint8Array(file.size), reader = file.stream().getReader();
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.set(value, at); at += value.length; onProgress(at / (file.size || 1));
  }
  return out.buffer;
}
