import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const jsonAssignment = (file, name) => {
  const text = read(file).split(`window.${name}`)[1];
  assert(text, `Missing ${name} in ${file}`);
  return JSON.parse(text.slice(text.indexOf('=') + 1).trim().replace(/;$/, ''));
};
const directory = jsonAssignment('assets/directory.js', 'PORTAL_DIRECTORY');
const overview = jsonAssignment('assets/overview.js', 'PORTAL_OVERVIEW');
const curated = jsonAssignment('assets/data.js', 'PORTAL_DATA');
const presentation = jsonAssignment('assets/presentation.js', 'PORTAL_PRESENTATION');
const ids = new Set(directory.map(org => org.id));
assert.equal(overview.total, directory.length, 'Overview total must match the directory');
const branchCount = key => directory.filter(org => org.branch === key).length;
for (const item of overview.branches) assert.equal(item.count, branchCount(item.key), `Overview branch count: ${item.key}`);
assert.equal(overview.branches.reduce((sum, item) => sum + item.count, 0), overview.total, 'Overview branches must sum to the total');
assert.equal(overview.depths.reduce((sum, item) => sum + item.count, 0), overview.total, 'Overview depths must sum to the total');
assert.equal(overview.direct.length, directory.filter(org => org.depth === 1).length, 'Overview direct-organ count mismatch');
assert.equal(overview.government_sectors.reduce((sum, item) => sum + item.count, 0), branchCount('government'), 'Overview government sectors must cover the government branch');

const curatedConfig = JSON.parse(fs.readFileSync(path.join(root, 'data/curated.json'), 'utf8'));
assert.equal(curatedConfig.items.length, curated.length, 'data.js must match the curated configuration');
assert.deepEqual(curated.map(item => item.id), curatedConfig.items.map(item => item.id), 'Curated order must follow data/curated.json');

const presentationConfig = JSON.parse(fs.readFileSync(path.join(root, 'data/presentation.json'), 'utf8'));
assert(['pending-owner', 'signed'].includes(presentation.review), `Invalid review state: ${presentation.review}`);
assert.equal(presentation.review, presentationConfig.review, 'Review state must match data/presentation.json');
if (presentation.review === 'signed') {
  assert(/^\d{4}-\d{2}-\d{2}$/.test(presentation.reviewed?.date || ''), 'A signed review needs a date');
  assert(presentation.reviewed?.by, 'A signed review needs an author');
}
const firstBatch = new Set([...curated.map(item => item.id), ...directory.filter(org => org.depth === 1).map(org => org.id)]);
const presented = Object.entries(presentation.items);
assert.equal(presented.length, firstBatch.size, `Presentation must cover the first batch: ${presented.length} / ${firstBatch.size}`);
assert.equal(
  presented.filter(([, item]) => item.source === 'editorial').length,
  Object.keys(presentationConfig.items).length,
  'Editorial summaries must match data/presentation.json'
);
for (const [id, item] of presented) {
  assert(ids.has(id), `Presentation references an unknown institution: ${id}`);
  assert(firstBatch.has(id), `Presentation includes an institution outside the first batch: ${id}`);
  assert(typeof item.summary === 'string' && item.summary.trim(), `Missing summary: ${id}`);
  assert(item.summary.length >= 16 && item.summary.length <= 120, `Summary length out of range: ${id} (${item.summary.length})`);
  assert(!/尚未|待定|未定|待明确/.test(item.summary), `Summary leaks pending wording: ${id}`);
  assert(['editorial', 'excerpt'].includes(item.source), `Invalid summary source: ${id}`);
  for (const note of item.notes || []) assert(note.text && note.status, `Invalid editorial note: ${id}`);
}
const context = vm.createContext({ window: {} });
for (const file of ['assets/themes.js', 'assets/content.js']) {
  vm.runInContext(read(file), context, { filename: file, timeout: 1000 });
}
const themes = context.window.PORTAL_THEMES;
assert.equal(themes.length, 4, 'Keep the four approved themes');
assert.deepEqual(Array.from(themes, t => t.id), ['01-navy', '02-plum', '03-burgundy', '05-graphite']);
function green(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), delta = hi - lo;
  if (delta === 0 || hi === 0 || delta / hi <= .12) return false;
  let h = hi === r ? ((g - b) / delta) % 6 : hi === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  h = (h * 60 + 360) % 360;
  return h >= 70 && h <= 180;
}
for (const theme of themes) {
  for (const key of ['brand', 'action', 'paper', 'surface', 'ink', 'muted', 'line', 'soft']) {
    assert.match(theme[key], /^#[0-9a-f]{6}$/i, `${theme.id}.${key}`);
  }
  for (const [key, value] of Object.entries(theme)) {
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) {
      assert(!green(value), `Green/teal theme color: ${theme.id}.${key}`);
    }
  }
}
const docs = context.window.PORTAL_DOCS;
assert(docs?.governance && Array.isArray(docs.topics), 'Missing reading content');
const topicSlugs = new Set();
for (const topic of docs.topics) {
  assert(topic.slug && !topicSlugs.has(topic.slug), 'Missing or duplicate topic slug');
  assert(/^\d{2}$/.test(topic.no || ''), `Missing topic number: ${topic.slug}`);
  topicSlugs.add(topic.slug);
}
assert.deepEqual(Array.from(docs.topics, topic => topic.slug), [
  'three-bodies', 'leader', 'party-system', 'parliament-system', 'administration', 'agencies',
  'military', 'judiciary', 'fiscal', 'finance-trade', 'rites', 'statistics', 'livelihood'
], 'Topic addresses must stay stable');
assert.deepEqual(Array.from(docs.governance.chapters, chapter => chapter.anchor), [
  'general', 'leader', 'party', 'parliament', 'administration', 'direct', 'military'
], 'Governance chapter anchors must stay stable');
for (const topic of docs.topics) {
  if (topic.related === undefined) continue;
  assert(Array.isArray(topic.related), `related must be an array: ${topic.slug}`);
  assert(topic.related.length >= 2 && topic.related.length <= 3, `related should list 2-3 topics: ${topic.slug}`);
  assert.equal(new Set(topic.related).size, topic.related.length, `related has duplicates: ${topic.slug}`);
  for (const slug of topic.related) {
    assert(slug !== topic.slug, `related must not point to itself: ${topic.slug}`);
    assert(topicSlugs.has(slug), `related points to an unknown topic: ${slug} (${topic.slug})`);
  }
}

const byId = new Map(directory.map(org => [org.id, org]));
const bare = text => text.replace(/[\s\u3000。]/g, '');
let references = 0;
const referenced = new Set();
function visitItem(item, where) {
  const record = byId.get(item.org);
  assert(record, `Unknown inline institution ID: ${item.org} (${where})`);
  assert(['dutyRef', 'author'].includes(item.source), `Invalid duty source: ${item.org} (${where})`);
  assert(item.name && item.duty, `Incomplete entry: ${item.org} (${where})`);
  if (item.source === 'dutyRef') {
    assert(bare(record.duty).includes(bare(item.duty)), `Duty text drifts from the source record: ${item.org} (${where})`);
  }
  assert(record.name.endsWith(item.name), `Entry name contradicts the record: ${item.org} (${where})`);
  for (const child of item.children || []) visitItem(child, `${where}.children`);
}
function visit(value, where) {
  if (!value || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value)) {
    if (key === 'orgs') {
      assert(Array.isArray(item), 'orgs must be an array');
      for (const id of item) {
        assert(ids.has(id), `Unknown topic institution ID: ${id}`);
        references++;
        referenced.add(id);
      }
    } else if (key === 'org' && typeof item === 'string') {
      assert(ids.has(item), `Unknown inline institution ID: ${item}`);
      references++;
      referenced.add(item);
    } else if (key === 'items' && Array.isArray(item)) {
      for (const entry of item) visitItem(entry, where);
      visit(item, where);
    } else visit(item, `${where}.${key}`);
  }
}
visit(docs, 'docs');
assert(references >= 225, `Institution references dropped below the first-round baseline: ${references}`);
assert(referenced.size >= 79, `Distinct referenced institutions dropped below the baseline: ${referenced.size}`);
for (const org of directory.filter(item => item.depth === 1)) {
  assert(referenced.has(org.id), `Direct-level institution lost its reading entry: ${org.name} (${org.id})`);
}

const colorConfig = JSON.parse(fs.readFileSync(path.join(root, 'data/colors.json'), 'utf8'));
const colorRegistry = jsonAssignment('assets/colors-data.js', 'PORTAL_COLORS_DATA');
assert.deepEqual(colorRegistry, colorConfig, 'Color registry must match data/colors.json');
const familyIds = new Set(colorConfig.families.map(item => item.id));
const colorIds = new Set();
for (const color of colorConfig.colors) {
  assert(color.id && !colorIds.has(color.id), `Missing or duplicate color ID: ${color.id}`);
  assert(color.name && color.pinyin, `Incomplete color record: ${color.id}`);
  assert(/^#[0-9a-f]{6}$/i.test(color.hex), `Invalid color HEX: ${color.id}`);
  assert(familyIds.has(color.family), `Unknown color family: ${color.id}`);
  colorIds.add(color.id);
}
const colorBundle = read('assets/colors-react.js');
assert.match(colorBundle, /window\.PORTAL_COLORS\s*=/, 'React color bundle must expose the portal bridge');
assert(!colorBundle.includes('process.env.NODE_ENV'), 'React color bundle must not leak unresolved process.env reads');
assert(!colorBundle.includes('WebGLRenderer'), 'Color lab must remain a 2D experience without a WebGL renderer');
assert.match(read('index.html'), /assets\/colors-react\.css\?v=/, 'Color lab stylesheet must be loaded by the portal shell');
assert(!read('index.html').includes('assets/colors.js'), 'Retired native color implementation must stay unlinked');

const accountBundle = read('assets/account-react.js');
const accountStyles = read('assets/account-react.css');
const portalApp = read('assets/app.js');
assert.match(accountBundle, /window\.PORTAL_ACCOUNT_REACT\s*=/, 'React account bundle must expose the portal bridge');
assert(!accountBundle.includes('process.env.NODE_ENV'), 'React account bundle must not leak unresolved process.env reads');
assert(!accountStyles.includes('@tailwind'), 'Account Tailwind directives must be compiled into the formal stylesheet');
assert.match(accountStyles, /\.grid\{display:grid\}/, 'Account stylesheet must include compiled Tailwind layout utilities');
assert.match(portalApp, /assets\/account-react\.js\?v=/, 'Account module must be lazy-loaded by the portal router');
assert.match(portalApp, /assets\/account-react\.css\?v=/, 'Account stylesheet must be lazy-loaded by the portal router');
assert(!read('index.html').includes('assets/account-react.js'), 'React account bundle must not load on unrelated routes');

/* ---------------- 首屏体积：两份大表必须按需加载 ---------------- */
// 首屏同步脚本清单以 index.html 为准，法典与代号不得出现在其中，
// 否则首屏会重新背上 1.56 MB；它们的加载入口只能由 app.js 的 ensure*() 提供。
const shell = read('index.html');
assert(!/assets\/laws-data\.js/.test(shell), 'laws-data.js must not be loaded by the first-screen shell');
assert(!/assets\/standards-codes\.js/.test(shell), 'standards-codes.js must not be loaded by the first-screen shell');
assert.match(portalApp, /function ensureLawsData\(/, 'app.js must expose ensureLawsData() for lazy loading');
assert.match(portalApp, /function ensureCodesData\(/, 'app.js must expose ensureCodesData() for lazy loading');
assert.match(portalApp, /assets\/laws-data\.js\?v=/, 'ensureLawsData() must keep the laws-data version query');
assert.match(portalApp, /assets\/standards-codes\.js\?v=/, 'ensureCodesData() must keep the standards-codes version query');
const firstScreenBytes = (() => {
  let sum = 0;
  for (const [, src] of shell.matchAll(/<script[^>]+src="([^"]+)"/g)) {
    const rel = src.split('?')[0];
    const file = path.join(root, rel);
    assert(fs.existsSync(file), `First-screen script is missing: ${src}`);
    sum += fs.statSync(file).size;
  }
  return sum;
})();
assert(firstScreenBytes < 700 * 1024, `First-screen JS must stay under 700 KB, got ${(firstScreenBytes / 1024).toFixed(0)} KB`);

/* ---------------- 安全基线：CSP 与发布卫生 ---------------- */
const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(shell);
assert(csp, 'index.html must declare a Content-Security-Policy meta tag');
const policy = csp[1];
for (const directive of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "img-src 'self' data: blob:", "font-src 'self' data:"]) {
  assert(policy.includes(directive), `CSP is missing ${directive}`);
}
assert(!policy.includes('unsafe-eval'), 'CSP must not allow unsafe-eval');
assert(/script-src 'self';/.test(policy), 'script-src must be exactly self, without extra sources');
assert(!/<script[^>]*>\s*[^<\s]/.test(shell.replace(/<script[^>]*src=[^>]*><\/script>/g, '')), 'index.html must not carry inline script bodies');
assert(!/\son[a-z]+\s*=\s*"/i.test(shell), 'index.html must not use inline event handlers');

// 发布卫生：QA 截图归档进 docs/preview，assets/ 只留线上运行所需
assert(fs.existsSync(path.join(root, 'docs/preview')), 'QA screenshots must be archived under docs/preview');
assert(!fs.existsSync(path.join(root, 'assets/preview')), 'assets/preview must no longer exist');
for (const dir of ['assets', 'assets/portraits', 'assets/specimens', 'assets/specimens/thumb']) {
  assert(fs.existsSync(path.join(root, dir)), `Missing runtime asset directory: ${dir}`);
}
const qaInAssets = [];
(function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full);
    else if (/^QA-|^账号-/.test(item.name) || item.name === 'overview.png') qaInAssets.push(path.relative(root, full));
  }
})(path.join(root, 'assets'));
assert.equal(qaInAssets.length, 0, `QA screenshots must not live under assets/: ${qaInAssets.join(', ')}`);
assert.match(read('assets/standards.js'), /assets\/specimens\/thumb\/01\.png/, 'Specimen gallery must read from assets/specimens');
assert(!read('assets/standards.js').includes('assets/preview'), 'Specimen gallery must not reference the retired assets/preview');
assert(fs.existsSync(path.join(root, '.github/workflows/deploy-pages.yml')), 'A static deployment workflow must exist');
console.log(`Themes/content/colors/account: passed (${themes.length} themes, ${docs.topics.length} topics, ${references} institution references over ${referenced.size} institutions, overview ${overview.total} records, ${presented.length} summaries, ${colorConfig.colors.length} colors, React account island ${(accountBundle.length / 1024).toFixed(1)} KiB)`);
