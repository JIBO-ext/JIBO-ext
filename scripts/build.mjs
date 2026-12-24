import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildLocales } from './build-locales.mjs';
import { neutralizeLocales } from './neutralize-locales.mjs';
import { syncVersion } from './sync-version.mjs';

await neutralizeLocales();
await buildLocales();
await syncVersion();

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, 'extension');
const output = resolve(root, 'dist');

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of await readdir(source, { withFileTypes: true })) {
  if (entry.name === '.DS_Store' || entry.name === 'extra_locales') continue;
  await cp(resolve(source, entry.name), resolve(output, entry.name), { recursive: true });
}

await cp(resolve(root, 'LICENSE'), resolve(output, 'LICENSE'));

console.log('Built unpacked Chrome extension in dist/.');
