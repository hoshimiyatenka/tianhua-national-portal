#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT = path.join(ROOT, 'data', 'warships-source.json');
const OUTPUT = path.join(ROOT, 'assets', 'warships.js');
const OFFICIAL_SOURCE = 'mod-showcase-site/src/data/lore.js';

const sha256 = value => createHash('sha256').update(value).digest('hex');
const stable = value => JSON.stringify(value);

function require(condition, message) {
  if (!condition) throw new Error(message);
}

function recordsDigest(records) {
  return sha256(stable({ navy: records.navy, units: records.units, ships: records.ships }));
}

function validate(records) {
  require(records && records.navy?.id === 'navy-command', 'Snapshot must contain navy-command');
  require(Array.isArray(records.units) && records.units.length === 8, 'Snapshot must contain exactly 8 naval units');
  require(Array.isArray(records.ships) && records.ships.length > 0, 'Snapshot contains no warships');
  require(records.source?.sha256, 'Snapshot is missing its official source digest');

  const unitIds = new Set(records.units.map(unit => unit.id));
  require(unitIds.size === records.units.length, 'Duplicate naval unit ID');
  const shipIds = new Set(records.ships.map(ship => ship.id));
  require(shipIds.size === records.ships.length, 'Duplicate warship ID');
  require(!shipIds.has(records.navy.id) && ![...shipIds].some(id => unitIds.has(id)), 'Warship ID collides with a naval office');

  for (const unit of records.units) {
    require(unit.parent === records.navy.id, `Naval unit is not under navy-command: ${unit.id}`);
  }
  for (const ship of records.ships) {
    require(unitIds.has(ship.parent), `Warship has an unknown naval parent: ${ship.id}`);
    require(ship.category === 'military' && Array.isArray(ship.spec), `Invalid warship record: ${ship.id}`);
  }
  require(records.recordsSha256 === recordsDigest(records), 'Snapshot record digest mismatch');
}

async function extractOfficial(sourcePath) {
  const source = await readFile(sourcePath);
  const { LORE } = await import(pathToFileURL(sourcePath).href);
  require(Array.isArray(LORE), 'Official lore.js does not export a LORE array');
  const byId = new Map(LORE.map(entry => [entry.id, entry]));
  const navy = byId.get('navy-command');
  require(navy, 'Official lore is missing navy-command');
  const units = LORE.filter(entry => entry.parent === navy.id);
  const unitIds = new Set(units.map(entry => entry.id));
  const ships = LORE.filter(entry => unitIds.has(entry.parent));
  const records = {
    source: {
      name: '天工开物官网设定集',
      file: OFFICIAL_SOURCE,
      sha256: sha256(source),
      entries: LORE.length,
    },
    navy,
    units,
    ships,
  };
  records.recordsSha256 = recordsDigest(records);
  validate(records);
  return records;
}

async function main() {
  const fromOfficial = process.argv.indexOf('--from-official');
  let records;
  if (fromOfficial >= 0) {
    const sourcePath = process.argv[fromOfficial + 1];
    require(sourcePath, '--from-official requires a path to lore.js');
    records = await extractOfficial(path.resolve(sourcePath));
    await writeFile(SNAPSHOT, stable(records) + '\n', 'utf8');
  } else {
    records = JSON.parse(await readFile(SNAPSHOT, 'utf8'));
    validate(records);
  }

  const payload = {
    source: records.source,
    recordsSha256: records.recordsSha256,
    navy: records.navy,
    units: records.units,
    ships: records.ships,
  };
  const banner = '/* 由 tools/build_warships.mjs 生成；源记录完整保留官网字段、ID 与 parent 归属。 */\n';
  await writeFile(OUTPUT, banner + 'window.PORTAL_WARSHIPS=' + stable(payload) + ';\n', 'utf8');
  const counts = { units: records.units.length, ships: records.ships.length, bytes: Buffer.byteLength(stable(payload)) };
  console.log(`Warships: generated ${counts.ships} ships under ${counts.units} naval units (${counts.bytes} payload bytes)`);
}

main().catch(error => {
  console.error(`ERROR: ${error.message}`);
  process.exitCode = 1;
});
