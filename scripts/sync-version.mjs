// The version is set once, in extension/manifest.json. Everything else that names it follows:
// the download links and file names on the product page and in the README, and the Xcode project.
// (The Info.plists read $(MARKETING_VERSION); build-safari.mjs fills it in for the swiftc build.)
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

export async function syncVersion({ check = false } = {}) {
  const { version } = JSON.parse(await readFile(resolve(root, 'extension', 'manifest.json'), 'utf8'));
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Unexpected manifest version: ' + version);
  const zip = [/(JIBO-(?:Chrome|Safari)-)\d+\.\d+\.\d+(\.zip)/g, `$1${version}$2`];
  const locales = (await readdir(resolve(root, 'site', 'locales')))
    .filter((name) => name.endsWith('.js'))
    .map((name) => ['site/locales/' + name, [zip]]);
  const files = [
    ['index.html', [zip]],
    ['site/features.js', [zip]],
    ['README.md', [zip, [/(For what’s new in \*\*)\d+\.\d+\.\d+(\*\*)/g, `$1${version}$2`]]],
    ['safari/JIBO.xcodeproj/project.pbxproj', [[/(MARKETING_VERSION = )[^;]+(;)/g, `$1${version}$2`]]],
    ...locales
  ];
  const stale = [];
  for (const [file, rules] of files) {
    const path = resolve(root, file);
    const before = await readFile(path, 'utf8');
    const after = rules.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), before);
    if (after === before) continue;
    stale.push(file);
    if (!check) await writeFile(path, after, 'utf8');
  }
  return { version, stale };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const check = process.argv.includes('--check');
  const { version, stale } = await syncVersion({ check });
  if (check && stale.length) {
    console.error(`Not at version ${version}: ${stale.join(', ')}. Run node scripts/sync-version.mjs.`);
    process.exit(1);
  }
  console.log(stale.length ? `Set version ${version} in ${stale.length} files.` : `Everything is at version ${version}.`);
}
