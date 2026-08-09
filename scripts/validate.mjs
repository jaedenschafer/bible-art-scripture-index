import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');
const reportFlag = process.argv.indexOf('--report');
const reportPath = reportFlag >= 0 ? path.resolve(process.argv[reportFlag + 1]) : null;

const readJsonl = (name) =>
  fs
    .readFileSync(path.join(dataDir, `${name}.jsonl`), 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, 'manifest.json'), 'utf8'));
const verseCounts = JSON.parse(
  fs.readFileSync(path.join(root, 'reference', 'verse-counts.json'), 'utf8'),
);
const artworks = readJsonl('artworks');
const artists = readJsonl('artists');
const scenes = readJsonl('scenes');
const artworkScenes = readJsonl('artwork-scenes');
const reviewed = readJsonl('reviewed-mappings');
const verified = readJsonl('verified-mappings');
const failures = [];
const checks = [];

const check = (name, condition, evidence = null) => {
  checks.push({ name, passed: Boolean(condition), evidence });
  if (!condition) failures.push({ name, evidence });
};

const unique = (rows, key, label) => {
  const seen = new Set();
  const duplicates = [];
  for (const row of rows) {
    const value = key(row);
    if (seen.has(value)) duplicates.push(value);
    seen.add(value);
  }
  check(`${label} are unique`, duplicates.length === 0, duplicates.slice(0, 10));
};

const required = (rows, fields, label) => {
  const missing = [];
  for (const row of rows) {
    for (const field of fields) {
      if (row[field] == null || row[field] === '') missing.push(`${row.artwork_slug ?? row.mapping_id ?? row.artist_slug ?? row.scene_slug}:${field}`);
    }
  }
  check(`${label} required fields are populated`, missing.length === 0, missing.slice(0, 10));
};

unique(artworks, (row) => row.artwork_slug, 'Artwork slugs');
unique(artworks, (row) => `${row.source}|${row.external_id}`, 'Source/external-id pairs');
unique(artists, (row) => row.artist_slug, 'Artist slugs');
unique(scenes, (row) => row.scene_slug, 'Scene slugs');
unique(artworkScenes, (row) => `${row.artwork_slug}|${row.scene_slug}`, 'Artwork-scene joins');
unique(reviewed, (row) => row.mapping_id, 'Reviewed mapping IDs');
unique(verified, (row) => row.mapping_id, 'Verified mapping IDs');

required(
  artworks,
  ['artwork_slug', 'title', 'source', 'source_record_url', 'image_url', 'external_id', 'rights_code', 'rights_uri'],
  'Artwork',
);
required(
  reviewed,
  ['mapping_id', 'artwork_slug', 'book', 'book_slug', 'chapter', 'reference', 'relationship_type', 'relevance_score', 'review_pass', 'verification_status'],
  'Mapping',
);

const artworkIds = new Set(artworks.map((row) => row.artwork_slug));
const artistIds = new Set(artists.map((row) => row.artist_slug));
const sceneIds = new Set(scenes.map((row) => row.scene_slug));
check(
  'Artwork artist foreign keys resolve',
  artworks.every((row) => row.artist_slug == null || artistIds.has(row.artist_slug)),
);
check('Reviewed mapping artwork foreign keys resolve', reviewed.every((row) => artworkIds.has(row.artwork_slug)));
check('Verified mapping artwork foreign keys resolve', verified.every((row) => artworkIds.has(row.artwork_slug)));
check(
  'Artwork-scene foreign keys resolve',
  artworkScenes.every((row) => artworkIds.has(row.artwork_slug) && sceneIds.has(row.scene_slug)),
);

const relationshipValues = new Set(['depicts', 'thematic', 'spurious']);
const statusValues = new Set(['verified', 'rejected', 'reviewed_below_threshold']);
check('Relationship labels are valid', reviewed.every((row) => relationshipValues.has(row.relationship_type)));
check('Verification statuses are valid', reviewed.every((row) => statusValues.has(row.verification_status)));
check(
  'Relevance scores are valid',
  reviewed.every((row) => Number.isInteger(row.relevance_score) && row.relevance_score >= 0 && row.relevance_score <= 100),
);
check(
  'Scripture ranges are structurally valid',
  reviewed.every(
    (row) =>
      Number.isInteger(row.chapter) &&
      row.chapter > 0 &&
      !((row.verse_start == null) !== (row.verse_end == null) && row.verse_start == null) &&
      (row.verse_start == null || (Number.isInteger(row.verse_start) && row.verse_start > 0)) &&
      (row.verse_end == null || (Number.isInteger(row.verse_end) && row.verse_end >= row.verse_start)),
  ),
);

const withinReferenceProfile = (row) => {
  const chapters = verseCounts.books[row.book_slug];
  const verseCount = chapters?.[row.chapter - 1];
  if (!verseCount) return false;
  const lastVerse = row.verse_end ?? row.verse_start;
  return lastVerse == null || lastVerse <= verseCount;
};
check(
  'Verified mappings fall within the bundled verse-count profile',
  verified.every(withinReferenceProfile),
  verified.filter((row) => !withinReferenceProfile(row)).slice(0, 10),
);
check(
  'Reviewed reference-profile exceptions are explicitly noted',
  reviewed.every((row) => withinReferenceProfile(row) || Boolean(row.reference_note)),
  reviewed
    .filter((row) => !withinReferenceProfile(row) && !row.reference_note)
    .slice(0, 10),
);

const shouldVerify = (row) =>
  !row.suppressed &&
  ((row.relationship_type === 'depicts' && row.relevance_score >= 55) ||
    (row.relationship_type === 'thematic' && row.relevance_score >= 65));
check(
  'Verified mappings meet the published threshold',
  verified.every(shouldVerify),
);
const expectedVerified = reviewed.filter(shouldVerify).map((row) => row.mapping_id).sort();
const actualVerified = verified.map((row) => row.mapping_id).sort();
check(
  'Verified file exactly matches the accepted reviewed subset',
  JSON.stringify(actualVerified) === JSON.stringify(expectedVerified),
);

const allowedSourceHosts = new Set([
  'www.metmuseum.org',
  'commons.wikimedia.org',
  'www.rijksmuseum.nl',
  'iiif.micr.io',
  'www.churchofjesuschrist.org',
]);
const allowedImageHosts = new Set([
  'images.metmuseum.org',
  'commons.wikimedia.org',
  'iiif.micr.io',
  'www.churchofjesuschrist.org',
]);
check('Source hosts are on the release allowlist', artworks.every((row) => allowedSourceHosts.has(row.source_host)));
check('Image hosts are on the release allowlist', artworks.every((row) => allowedImageHosts.has(row.image_host)));
check('No application thumbnail fields are published', artworks.every((row) => !Object.keys(row).some((key) => key.includes('thumbnail'))));
check('No licensed records are published', artworks.every((row) => row.rights_code !== 'licensed'));
check('Rights URIs use HTTPS', artworks.every((row) => /^https:\/\//.test(row.rights_uri)));

const publishableFiles = fs
  .readdirSync(dataDir)
  .filter((name) => /\.(json|jsonl|csv)$/.test(name));
const forbiddenPatterns = [
  /https?:\/\/[^\s"']*supabase\.(?:co|in)/i,
  /NEXT_PUBLIC_SUPABASE/i,
  /SUPABASE_SERVICE_ROLE_KEY/i,
  /localhost/i,
  /127\.0\.0\.1/,
];
const leakedFiles = [];
for (const name of publishableFiles) {
  const body = fs.readFileSync(path.join(dataDir, name), 'utf8');
  if (forbiddenPatterns.some((pattern) => pattern.test(body))) leakedFiles.push(name);
}
check('Published data contains no Supabase, credential, or local-service references', leakedFiles.length === 0, leakedFiles);

const csvRows = (name) =>
  fs.readFileSync(path.join(dataDir, `${name}.csv`), 'utf8').trim().split('\n').length - 1;
for (const [name, rows] of Object.entries({
  artworks,
  artists,
  scenes,
  'artwork-scenes': artworkScenes,
  'reviewed-mappings': reviewed,
  'verified-mappings': verified,
})) {
  check(`${name} CSV and JSONL row counts agree`, csvRows(name) === rows.length, {
    csv: csvRows(name),
    jsonl: rows.length,
  });
}

const expectedCounts = {
  artworks: artworks.length,
  artists: artists.length,
  scenes: scenes.length,
  artwork_scene_links: artworkScenes.length,
  reviewed_mappings: reviewed.length,
  verified_mappings: verified.length,
  artworks_with_verified_mappings: artworks.filter((row) => row.verified_mapping_count > 0).length,
};
for (const [key, value] of Object.entries(expectedCounts)) {
  check(`Manifest count ${key} is current`, manifest.counts[key] === value, {
    manifest: manifest.counts[key],
    actual: value,
  });
}

const result = {
  dataset_version: manifest.dataset_version,
  validated_at: new Date().toISOString(),
  status: failures.length ? 'failed' : 'passed',
  check_count: checks.length,
  passed_count: checks.filter((row) => row.passed).length,
  failed_count: failures.length,
  counts: expectedCounts,
  checks,
  failures,
};

if (reportPath) {
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, `${JSON.stringify(result, null, 2)}\n`);
}

console.log(JSON.stringify(result, null, 2));
if (failures.length) process.exit(1);
