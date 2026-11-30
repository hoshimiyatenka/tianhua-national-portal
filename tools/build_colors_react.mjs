import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vite = resolve(root, 'node_modules/vite/bin/vite.js');
const output = resolve(root, 'dist/colors');
const assets = resolve(root, 'assets');

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run([resolve(root, 'node_modules/typescript/bin/tsc'), '--noEmit']);
run([vite, 'build']);

mkdirSync(assets, { recursive: true });
for (const [source, destination] of [
  ['bundle.js', 'colors-react.js'],
  ['bundle.css', 'colors-react.css'],
]) {
  copyFileSync(resolve(output, source), resolve(assets, destination));
  const size = statSync(resolve(assets, destination)).size;
  console.log(`${destination}: ${(size / 1024).toFixed(1)} KiB`);
}
