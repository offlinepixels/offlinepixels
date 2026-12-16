// Why: puts the files sent by sendFiles back together on the receiving device, one File at a time. Progress also says which file is coming (name, number, count).
export function receiveFiles(ch, onFile, onProgress) {
  ch.binaryType = 'arraybuffer';
  let total = 0, got = 0, cur = null, parts = [], have = 0, finished = false, count = 0, index = 0;
  const finish = () => { onFile(new File(parts, cur.name || 'file', { type: cur.type || '' })); cur = null; parts = []; have = 0; };
  return new Promise((done, fail) => {
    ch.addEventListener('close', () => { if (!finished) fail(new Error('The other device stopped sending.')); });
    ch.addEventListener('message', ({ data }) => {
      if (typeof data === 'string') {
        const m = JSON.parse(data);
        if (m.done) { finished = true; done(); }
        else if (m.total != null) { total = m.total; count = m.count || 0; }
        else { cur = m; index++; if (!m.size) finish(); }
        return;
      }
      if (!cur) return;
      parts.push(data); have += data.byteLength; got += data.byteLength; onProgress(got, total, cur.name, index, count);
      if (have >= cur.size) finish();
    });
  });
}
