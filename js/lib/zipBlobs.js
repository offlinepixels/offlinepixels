// Packs named Blobs into one ZIP Blob; duplicate names get a number so nothing is overwritten.
import { zip } from '../vendor/fflate.js';

const PACKED = /\.(jpe?g|png|webp|gif|heic|avif|zip|gz|7z|rar|mp[34]|m4a|mov|woff2?)$/i;

export async function zipBlobs(files, level = 6) {
  const tree = {};
  for (const f of files) {
    let name = f.name, n = 1;
    while (tree[name]) name = f.name.replace(/(\.[^.]*)?$/, ` (${++n})$1`);
    tree[name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: PACKED.test(name) ? 0 : level }];
  }
  return new Promise((ok, fail) => zip(tree, (err, data) => err ? fail(err) : ok(new Blob([data], { type: 'application/zip' }))));
}
