import { execFileSync } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildLocales } from './build-locales.mjs';
import { neutralizeLocales } from './neutralize-locales.mjs';
import { syncVersion } from './sync-version.mjs';

function run(cmd, args, cwd) {
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

function capture(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8' }).trim();
}

await neutralizeLocales();
await buildLocales();
await syncVersion();

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, 'extension');
const extManifest = JSON.parse(await readFile(resolve(root, 'extension', 'manifest.json'), 'utf8'));
const version = extManifest.version;
const safariWebDir = resolve(root, 'dist-safari');
const buildDir = resolve(root, 'build');
const appBundle = resolve(buildDir, 'JIBO.app');
const appContents = resolve(appBundle, 'Contents');
const appMacOS = resolve(appContents, 'MacOS');
const appResources = resolve(appContents, 'Resources');
const appPlugIns = resolve(appContents, 'PlugIns');
const extBundle = resolve(appPlugIns, 'JIBOExtension.appex');
const extContents = resolve(extBundle, 'Contents');
const extMacOS = resolve(extContents, 'MacOS');
const extResources = resolve(extContents, 'Resources');

// 1. Emit dist-safari/ with Safari manifest overrides
await rm(safariWebDir, { recursive: true, force: true });
await mkdir(safariWebDir, { recursive: true });
for (const entry of await readdir(source, { withFileTypes: true })) {
  if (entry.name === '.DS_Store' || entry.name === 'extra_locales') continue;
  await cp(resolve(source, entry.name), resolve(safariWebDir, entry.name), { recursive: true });
}
await cp(resolve(root, 'LICENSE'), resolve(safariWebDir, 'LICENSE'));

const safariRuntimePath = resolve(safariWebDir, 'runtime.js');
const safariRuntimeSrc = await readFile(safariRuntimePath, 'utf8');
await writeFile(safariRuntimePath, 'globalThis.__intertitleSafariBuild = true;\n' + safariRuntimeSrc, 'utf8');

const manifestPath = resolve(safariWebDir, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
delete manifest.minimum_chrome_version;
const perms = new Set(manifest.permissions || []);
perms.add('nativeMessaging');
manifest.permissions = [...perms];
manifest.browser_specific_settings = {
  safari: {
    strict_min_version: '26.0'
  }
};
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

// 2. Build AppIcon.icns from extension/icons/128.png
const iconPng = resolve(source, 'icons', '128.png');
const iconsetDir = resolve(buildDir, 'AppIcon.iconset');
await rm(appBundle, { recursive: true, force: true });
await rm(iconsetDir, { recursive: true, force: true });
await mkdir(appMacOS, { recursive: true });
await mkdir(appResources, { recursive: true });
await mkdir(extMacOS, { recursive: true });
await mkdir(extResources, { recursive: true });
await mkdir(iconsetDir, { recursive: true });

for (const [size, name] of [
  [16, 'icon_16x16.png'],
  [32, 'icon_16x16@2x.png'],
  [32, 'icon_32x32.png'],
  [64, 'icon_32x32@2x.png'],
  [128, 'icon_128x128.png'],
  [256, 'icon_128x128@2x.png'],
  [256, 'icon_256x256.png'],
  [512, 'icon_256x256@2x.png'],
  [512, 'icon_512x512.png']
]) {
  run('sips', ['-z', String(size), String(size), iconPng, '--out', resolve(iconsetDir, name)], root);
}
run('iconutil', ['-c', 'icns', iconsetDir, '-o', resolve(appResources, 'AppIcon.icns')], root);
await rm(iconsetDir, { recursive: true, force: true });

// Populate Xcode asset catalog icon too
const xcAppIconDir = resolve(root, 'safari', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
await mkdir(xcAppIconDir, { recursive: true });
await cp(iconPng, resolve(xcAppIconDir, 'icon_128.png'));
await writeFile(
  resolve(root, 'safari', 'App', 'Assets.xcassets', 'Contents.json'),
  JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2) + '\n',
  'utf8'
);
await writeFile(
  resolve(xcAppIconDir, 'Contents.json'),
  JSON.stringify(
    {
      images: [
        { filename: 'icon_128.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
        { filename: 'icon_128.png', idiom: 'mac', scale: '1x', size: '128x128' }
      ],
      info: { author: 'xcode', version: 1 }
    },
    null,
    2
  ) + '\n',
  'utf8'
);

// 3. Compile Swift binaries with swiftc against MacOSX.sdk
const sdk = capture('xcrun', ['--show-sdk-path']);
const arch = process.arch === 'arm64' ? 'arm64' : 'x86_64';
const target = `${arch}-apple-macosx26.0`;
const sharedSwift = [
  resolve(root, 'safari', 'Shared', 'LanguageNormalizer.swift'),
  resolve(root, 'safari', 'Shared', 'DynamicSchemaBuilder.swift'),
  resolve(root, 'safari', 'Shared', 'AIBridge.swift')
];

run(
  'swiftc',
  [
    '-O',
    '-target', target,
    '-sdk', sdk,
    '-module-name', 'JIBO',
    '-parse-as-library',
    '-framework', 'AppKit',
    '-framework', 'SwiftUI',
    '-framework', 'SafariServices',
    '-framework', 'Translation',
    '-framework', '_Translation_SwiftUI',
    '-framework', 'FoundationModels',
    resolve(root, 'safari', 'App', 'JIBOApp.swift'),
    ...sharedSwift,
    '-o', resolve(appMacOS, 'JIBO')
  ],
  root
);

run(
  'swiftc',
  [
    '-O',
    '-target', target,
    '-sdk', sdk,
    '-application-extension',
    '-module-name', 'JIBOExtension',
    '-Xlinker', '-e',
    '-Xlinker', '_NSExtensionMain',
    '-framework', 'Foundation',
    '-framework', 'AppKit',
    '-framework', 'SafariServices',
    '-framework', 'Translation',
    '-framework', 'FoundationModels',
    resolve(root, 'safari', 'Extension', 'SafariWebExtensionHandler.swift'),
    ...sharedSwift,
    '-o', resolve(extMacOS, 'JIBOExtension')
  ],
  root
);

// 4. Copy Info.plists and Safari Web Extension resources. The plists read $(MARKETING_VERSION),
// which only Xcode expands, so the version is written in here.
const versionName = extManifest.version_name || version;
for (const [srcPlist, dstPlist] of [
  [resolve(root, 'safari', 'App', 'Info-macOS.plist'), resolve(appContents, 'Info.plist')],
  [resolve(root, 'safari', 'Extension', 'Info-macOS.plist'), resolve(extContents, 'Info.plist')]
]) {
  const xml = (await readFile(srcPlist, 'utf8')).replace(
    /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]*(<\/string>)/,
    `$1${versionName}$2`
  );
  await writeFile(dstPlist, xml, 'utf8');
}
for (const entry of await readdir(safariWebDir, { withFileTypes: true })) {
  await cp(resolve(safariWebDir, entry.name), resolve(extResources, entry.name), { recursive: true });
}

// 5. Ad-hoc sign inner .appex first, then outer .app
run('codesign', ['--force', '--sign', '-', '--entitlements', resolve(root, 'safari', 'Extension', 'JIBOExtension.entitlements'), extBundle], root);
run('codesign', ['--force', '--sign', '-', '--entitlements', resolve(root, 'safari', 'App', 'JIBO.entitlements'), appBundle], root);
run('codesign', ['--verify', '--deep', '--strict', appBundle], root);

// 6. Package downloads/JIBO-Safari-${version}.zip
await mkdir(resolve(root, 'downloads'), { recursive: true });
const safariZip = resolve(root, 'downloads', `JIBO-Safari-${version}.zip`);
await rm(safariZip, { force: true });
run('ditto', ['-c', '-k', '--keepParent', appBundle, safariZip], root);

console.log(`Built Safari extension in dist-safari/, build/JIBO.app, and downloads/JIBO-Safari-${version}.zip.`);
