import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const sdk = execFileSync('xcrun', ['--show-sdk-path'], { encoding: 'utf8' }).trim();
const arch = process.arch === 'arm64' ? 'arm64' : 'x86_64';
const out = resolve(root, 'build', 'SafariAISmokeTest');

execFileSync(
  'swiftc',
  [
    '-O',
    '-target', `${arch}-apple-macosx26.0`,
    '-sdk', sdk,
    '-parse-as-library',
    '-framework', 'Foundation',
    '-framework', 'AppKit',
    '-framework', 'Translation',
    '-framework', 'FoundationModels',
    resolve(root, 'safari', 'CLI', 'SmokeTestMain.swift'),
    resolve(root, 'safari', 'Shared', 'LanguageNormalizer.swift'),
    resolve(root, 'safari', 'Shared', 'DynamicSchemaBuilder.swift'),
    resolve(root, 'safari', 'Shared', 'AIBridge.swift'),
    '-o', out
  ],
  { cwd: root, stdio: 'inherit' }
);

const gpuRun = resolve(homedir(), '.local', 'bin', 'gpu-run');
if (existsSync(gpuRun)) {
  execFileSync(gpuRun, [out], { cwd: root, stdio: 'inherit' });
} else {
  execFileSync(out, [], { cwd: root, stdio: 'inherit' });
}
