#!/usr/bin/env node
/**
 * 本地复刻 deploy-pages.yml 的打包步骤，确认白名单产物里确实没有开发目录。
 * 用法：node tools/build_release.mjs [输出目录]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.resolve(ROOT, process.argv[2] || 'release');
const RUNTIME = ['index.html', 'assets', 'downloads'];
const FORBIDDEN = ['docs', 'src', 'tests', 'tools', 'data', '设计稿', '参考Demo', '.github', '.githooks', 'node_modules', 'permission-pilot'];

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const entry of RUNTIME) {
  const from = path.join(ROOT, entry);
  if (!fs.existsSync(from)) fail(`缺少运行入口：${entry}`);
  fs.cpSync(from, path.join(OUT, entry), { recursive: true });
}

for (const name of FORBIDDEN) {
  if (fs.existsSync(path.join(OUT, name))) fail(`发布产物里出现了不该发布的目录：${name}`);
}

const leftovers = [];
(function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full);
    // 站点文档与归档属于开发资料；downloads/ 下的 docx、zip 是正式下载件，必须留下
    else if (item.name.startsWith('~$')) leftovers.push(path.relative(OUT, full));
    else if (/\.md$/.test(item.name) && !full.startsWith(path.join(OUT, 'downloads'))) leftovers.push(path.relative(OUT, full));
  }
})(OUT);
if (leftovers.length) fail(`发布产物里出现开发文档：\n${leftovers.join('\n')}`);

const bytes = dir => {
  let total = 0;
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    total += item.isDirectory() ? bytes(full) : fs.statSync(full).size;
  }
  return total;
};
const total = bytes(OUT);
const assetBytes = bytes(path.join(OUT, 'assets'));
console.log(`发布产物：${path.relative(ROOT, OUT)}/`);
console.log(`  文件数 ${(function count(d) {
  let n = 0;
  for (const item of fs.readdirSync(d, { withFileTypes: true })) n += item.isDirectory() ? count(path.join(d, item.name)) : 1;
  return n;
})(OUT)}`);
console.log(`  总体积 ${(total / 1024 / 1024).toFixed(2)} MB`);
console.log(`  assets ${(assetBytes / 1024 / 1024).toFixed(2)} MB`);
console.log(`  首屏同步 JS ${(function () {
  const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  let sum = 0;
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
    const rel = m[1].split('?')[0];
    const file = path.join(OUT, rel);
    if (fs.existsSync(file)) sum += fs.statSync(file).size;
  }
  return `${(sum / 1024).toFixed(0)} KB`;
})()}`);
console.log('打包校验：通过（无开发目录、无文档类文件）');
