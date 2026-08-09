import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(root, 'dist', 'bible-art-scripture-index.sqlite');

const readJsonl = (name) =>
  fs
    .readFileSync(path.join(root, 'data', `${name}.jsonl`), 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data', 'manifest.json'), 'utf8'));
const validation = JSON.parse(
  fs.readFileSync(path.join(root, 'reports', 'validation-results.json'), 'utf8'),
);

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.rmSync(output, { force: true });
const db = new DatabaseSync(output);
db.exec('PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(root, 'schema.sql'), 'utf8'));

const insertRows = (table, rows) => {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const placeholders = columns.map((column) => `:${column}`).join(', ');
  const statement = db.prepare(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
  );
  db.exec('BEGIN');
  try {
    for (const row of rows) {
      statement.run(
        Object.fromEntries(
          columns.map((column) => {
            const value = row[column];
            if (Array.isArray(value)) return [column, JSON.stringify(value)];
            if (typeof value === 'boolean') return [column, value ? 1 : 0];
            if (value && typeof value === 'object') return [column, JSON.stringify(value)];
            return [column, value];
          }),
        ),
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
};

insertRows('artists', readJsonl('artists'));
insertRows('artworks', readJsonl('artworks'));
insertRows('scenes', readJsonl('scenes'));
insertRows('artwork_scenes', readJsonl('artwork-scenes'));
insertRows('reviewed_mappings', readJsonl('reviewed-mappings'));
insertRows('release_summary', [
  {
    dataset_version: manifest.dataset_version,
    generated_at: manifest.generated_at,
    artworks: manifest.counts.artworks,
    reviewed_mappings: manifest.counts.reviewed_mappings,
    verified_mappings: manifest.counts.verified_mappings,
    artworks_with_verified_mappings: manifest.counts.artworks_with_verified_mappings,
    excluded_approved_licensed_artworks: manifest.counts.excluded_approved_licensed_artworks,
    passed_checks: validation.passed_count,
    failed_checks: validation.failed_count,
  },
]);
insertRows(
  'validation_checks',
  validation.checks.map((row) => ({
    gate: row.name,
    evidence: row.evidence,
    status: row.passed ? 'Passed' : 'Failed',
  })),
);
db.exec('VACUUM;');
db.close();

console.log(output);
