import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const dist = path.join(root, 'dist');
const sqliteName = `bible-art-scripture-index-v${pkg.version}.sqlite`;
const zipName = `bible-art-scripture-index-v${pkg.version}.zip`;

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const node = spawnSync(
  process.execPath,
  [path.join(root, 'scripts', 'build-sqlite.mjs'), path.join(dist, sqliteName)],
  { cwd: root, stdio: 'inherit' },
);
if (node.status !== 0) process.exit(node.status ?? 1);

const zip = spawnSync(
  'zip',
  [
    '-q',
    '-r',
    path.join(dist, zipName),
    'data',
    'reports',
    'reference',
    'README.md',
    'QUALITY_REPORT.md',
    'DATA_DICTIONARY.md',
    'METHODOLOGY.md',
    'SOURCES.md',
    'CITATION.cff',
    'schema.sql',
    'LICENSE',
    'LICENSE-CODE',
  ],
  { cwd: root, stdio: 'inherit' },
);
if (zip.status !== 0) process.exit(zip.status ?? 1);

const assets = [sqliteName, zipName];
const sums = assets.map((name) => {
  const digest = crypto
    .createHash('sha256')
    .update(fs.readFileSync(path.join(dist, name)))
    .digest('hex');
  return `${digest}  ${name}`;
});
fs.writeFileSync(path.join(dist, 'SHA256SUMS.txt'), `${sums.join('\n')}\n`);

console.log(JSON.stringify({ version: pkg.version, assets: [...assets, 'SHA256SUMS.txt'] }, null, 2));
