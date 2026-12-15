import { zipSync } from 'fflate';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const files = {};
async function add(path) {
  for (const entry of await readdir(resolve(dist, path), { withFileTypes: true })) {
    const rel = path + '/' + entry.name;
    if (entry.isDirectory()) await add(rel);
    else if (entry.isFile()) files[rel] = await readFile(resolve(dist, rel));
  }
}
await add('crucible-content');
await writeFile(resolve(dist, 'crucible-content.zip'), zipSync(files, { level: 6 }));
