// Writes files into a folder the person picks on their device, making subfolders as needed, so a ZIP can be unpacked in one go. Only some browsers allow this (Chrome, Edge); others get null and use downloads instead.
export async function saveToFolder(entries, onFile = () => {}) {
  if (!window.showDirectoryPicker) return null;
  const root = await window.showDirectoryPicker({ mode: 'readwrite' });
  let count = 0;
  for (const { path, file } of entries) {
    const parts = path.split('/').filter(p => p && p !== '.' && p !== '..'), name = parts.pop();
    let dir = root;
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
    const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
    await w.write(file); await w.close();
    onFile(++count);
  }
  return { count, folder: root.name };
}
