// Reads a ZIP the user picked and returns its files (folders skipped) as { path, data } entries.
import { unzip } from '../vendor/fflate.js';

export async function unzipFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const tree = await new Promise((ok, fail) => unzip(bytes, (err, t) => err ? fail(err) : ok(t)));
  return Object.entries(tree).filter(([path]) => !path.endsWith('/')).map(([path, data]) => ({ path, data }));
}
