import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inputPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(root, '.build', 'source.json');
const dataDir = path.join(root, 'data');
const reportDir = path.join(root, 'reports');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const verseCounts = JSON.parse(
  fs.readFileSync(path.join(root, 'reference', 'verse-counts.json'), 'utf8'),
);

if (!fs.existsSync(inputPath)) {
  throw new Error(`Source snapshot not found: ${inputPath}`);
}

const source = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const openLicenses = new Set(['public_domain', 'cc0', 'cc_by', 'cc_by_sa']);
const forbiddenHost = /(^|\.)supabase\.(co|in)$/i;

const host = (value) => {
  const parsed = new URL(value);
  if (forbiddenHost.test(parsed.hostname)) {
    throw new Error(`Supabase-hosted URL is not publishable: ${value}`);
  }
  return parsed.hostname.toLowerCase();
};

const normalizeArray = (value) =>
  [...new Set(Array.isArray(value) ? value.filter(Boolean).map(String) : [])].sort();

const rightsFor = (artwork) => {
  if (artwork.license === 'cc0' || artwork.source === 'met_openaccess') {
    return {
      rights_code: 'CC0-1.0',
      rights_uri: 'https://creativecommons.org/publicdomain/zero/1.0/',
    };
  }
  if (artwork.license === 'cc_by') {
    return {
      rights_code: 'CC-BY',
      rights_uri: 'https://creativecommons.org/licenses/by/4.0/',
    };
  }
  if (artwork.license === 'cc_by_sa') {
    return {
      rights_code: 'CC-BY-SA',
      rights_uri: 'https://creativecommons.org/licenses/by-sa/4.0/',
    };
  }
  return {
    rights_code: 'PDM-1.0',
    rights_uri: 'https://creativecommons.org/publicdomain/mark/1.0/',
  };
};

const isVerified = (ref) =>
  !ref.hidden &&
  ((ref.fit === 'depicts' && ref.relevance >= 55) ||
    (ref.fit === 'thematic' && ref.relevance >= 65));

const referenceLabel = (book, ref) => {
  if (ref.verse_start == null) return `${book.name} ${ref.chapter}`;
  if (ref.verse_end == null || ref.verse_end === ref.verse_start) {
    return `${book.name} ${ref.chapter}:${ref.verse_start}`;
  }
  return `${book.name} ${ref.chapter}:${ref.verse_start}-${ref.verse_end}`;
};

const mappingId = (artworkSlug, bookSlug, ref) =>
  [artworkSlug, bookSlug, ref.chapter, ref.verse_start ?? '', ref.verse_end ?? ''].join('|');

const scriptureBounds = (bookSlug, ref) => {
  const chapters = verseCounts.books[bookSlug];
  if (!chapters) return { valid: false, reason: 'book_not_in_reference_profile' };
  const verseCount = chapters[ref.chapter - 1];
  if (!verseCount) return { valid: false, reason: 'chapter_not_in_reference_profile' };
  const lastVerse = ref.verse_end ?? ref.verse_start;
  if (lastVerse != null && lastVerse > verseCount) {
    return { valid: false, reason: `verse_exceeds_profile_max_${verseCount}` };
  }
  return { valid: true, reason: null };
};

const sourceArtworks = source.artworks ?? [];
const sourceRefs = source.artwork_scripture_refs ?? [];
const sourceArtists = source.artists ?? [];
const sourceBooks = source.books ?? [];
const sourceScenes = source.scenes ?? [];
const sourceArtworkScenes = source.artwork_scenes ?? [];

const artworkById = new Map(sourceArtworks.map((row) => [row.id, row]));
const artistById = new Map(sourceArtists.map((row) => [row.id, row]));
const bookById = new Map(sourceBooks.map((row) => [row.id, row]));
const sceneById = new Map(sourceScenes.map((row) => [row.id, row]));

const eligibleSourceArtworks = sourceArtworks.filter(
  (row) =>
    row.status === 'published' &&
    row.moderation_status === 'approved' &&
    openLicenses.has(row.license),
);
const eligibleIds = new Set(eligibleSourceArtworks.map((row) => row.id));
const eligibleRefs = sourceRefs.filter((row) => eligibleIds.has(row.artwork_id));

for (const ref of eligibleRefs) {
  if (!bookById.has(ref.book_id)) throw new Error(`Missing book ${ref.book_id}`);
  if (!Number.isInteger(ref.chapter) || ref.chapter < 1) {
    throw new Error(`Invalid chapter in mapping ${ref.id}`);
  }
  if (ref.verse_start == null && ref.verse_end != null) {
    throw new Error(`Verse end without verse start in mapping ${ref.id}`);
  }
  if (ref.verse_start != null && (!Number.isInteger(ref.verse_start) || ref.verse_start < 1)) {
    throw new Error(`Invalid verse start in mapping ${ref.id}`);
  }
  if (ref.verse_end != null && (!Number.isInteger(ref.verse_end) || ref.verse_end < ref.verse_start)) {
    throw new Error(`Invalid verse range in mapping ${ref.id}`);
  }
  if (!['depicts', 'thematic', 'spurious'].includes(ref.fit)) {
    throw new Error(`Unreviewed relationship in mapping ${ref.id}`);
  }
  if (!Number.isInteger(ref.relevance) || ref.relevance < 0 || ref.relevance > 100) {
    throw new Error(`Invalid relevance in mapping ${ref.id}`);
  }
}

const refsByArtwork = new Map();
for (const ref of eligibleRefs) {
  const list = refsByArtwork.get(ref.artwork_id) ?? [];
  list.push(ref);
  refsByArtwork.set(ref.artwork_id, list);
}

const sceneSlugsByArtwork = new Map();
for (const join of sourceArtworkScenes) {
  if (!eligibleIds.has(join.artwork_id)) continue;
  const scene = sceneById.get(join.scene_id);
  if (!scene) throw new Error(`Missing scene ${join.scene_id}`);
  const list = sceneSlugsByArtwork.get(join.artwork_id) ?? [];
  list.push(scene.slug);
  sceneSlugsByArtwork.set(join.artwork_id, list);
}

const reviewedMappings = eligibleRefs
  .map((ref) => {
    const artwork = artworkById.get(ref.artwork_id);
    const book = bookById.get(ref.book_id);
    const verified = isVerified(ref);
    const bounds = scriptureBounds(book.slug, ref);
    const status = verified
      ? 'verified'
      : ref.hidden || ref.fit === 'spurious'
        ? 'rejected'
        : 'reviewed_below_threshold';
    return {
      mapping_id: mappingId(artwork.slug, book.slug, ref),
      artwork_slug: artwork.slug,
      book: book.name,
      book_slug: book.slug,
      chapter: ref.chapter,
      verse_start: ref.verse_start,
      verse_end: ref.verse_end,
      reference: referenceLabel(book, ref),
      reference_note: !bounds.valid
        ? `Outside the bundled verse-count profile (${bounds.reason}); retained in the reviewed file for provenance.`
        : ['daniel'].includes(book.slug) && ref.chapter > 12
          ? 'Deuterocanonical chapter numbering; versification varies by Bible tradition.'
          : null,
      relationship_type: ref.fit,
      relevance_score: ref.relevance,
      suppressed: Boolean(ref.hidden),
      review_pass: ref.scored_by,
      reviewed_at: ref.scored_at,
      verification_status: status,
    };
  })
  .sort((a, b) =>
    a.book_slug.localeCompare(b.book_slug) ||
    a.chapter - b.chapter ||
    (a.verse_start ?? 0) - (b.verse_start ?? 0) ||
    a.artwork_slug.localeCompare(b.artwork_slug),
  );

const verifiedMappings = reviewedMappings.filter(
  (row) => row.verification_status === 'verified',
);
const reviewedCounts = new Map();
const verifiedCounts = new Map();
for (const row of reviewedMappings) {
  reviewedCounts.set(row.artwork_slug, (reviewedCounts.get(row.artwork_slug) ?? 0) + 1);
}
for (const row of verifiedMappings) {
  verifiedCounts.set(row.artwork_slug, (verifiedCounts.get(row.artwork_slug) ?? 0) + 1);
}

const artworks = eligibleSourceArtworks
  .map((row) => {
    const artist = row.artist_id ? artistById.get(row.artist_id) : null;
    if (row.artist_id && !artist) throw new Error(`Missing artist ${row.artist_id}`);
    if (!row.source_url || !row.image_url) throw new Error(`Missing source URL for ${row.slug}`);
    const rights = rightsFor(row);
    const contentFlags = [];
    if (row.kids_immodest) contentFlags.push('immodest');
    if (row.kids_violence) contentFlags.push('graphic_violence');
    return {
      artwork_slug: row.slug,
      title: row.title,
      artist_slug: artist?.slug ?? null,
      artist_name: artist?.name ?? row.artist_name_cached ?? null,
      year: row.year,
      medium: row.medium,
      source: row.source,
      source_record_url: row.source_url,
      image_url: row.image_url,
      source_host: host(row.source_url),
      image_host: host(row.image_url),
      external_id: row.external_id,
      ...rights,
      rights_note: row.license_note,
      width: row.width,
      height: row.height,
      era: row.era,
      biblical_characters: normalizeArray(row.biblical_character),
      biblical_themes: normalizeArray(row.biblical_theme),
      tags: normalizeArray(row.tags),
      scene_slugs: normalizeArray(sceneSlugsByArtwork.get(row.id)),
      fame_score: row.fame,
      suitable_for_children: Boolean(row.kids_safe),
      content_flags: contentFlags,
      reviewed_mapping_count: reviewedCounts.get(row.slug) ?? 0,
      verified_mapping_count: verifiedCounts.get(row.slug) ?? 0,
    };
  })
  .sort((a, b) => a.artwork_slug.localeCompare(b.artwork_slug));

const referencedArtistSlugs = new Set(artworks.map((row) => row.artist_slug).filter(Boolean));
const artists = sourceArtists
  .filter((row) => referencedArtistSlugs.has(row.slug))
  .map((row) => ({
    artist_slug: row.slug,
    name: row.name,
    birth_year: row.birth_year,
    death_year: row.death_year,
    nationality: row.nationality,
    wikipedia_url: row.wikipedia_url,
    wikidata_id: row.wikidata_id,
  }))
  .sort((a, b) => a.artist_slug.localeCompare(b.artist_slug));

const usedSceneSlugs = new Set(artworks.flatMap((row) => row.scene_slugs));
const scenes = sourceScenes
  .filter((row) => usedSceneSlugs.has(row.slug))
  .map((row) => ({
    scene_slug: row.slug,
    name: row.name,
    description: row.description,
  }))
  .sort((a, b) => a.scene_slug.localeCompare(b.scene_slug));

const artworkScenes = artworks
  .flatMap((artwork) =>
    artwork.scene_slugs.map((sceneSlug) => ({
      artwork_slug: artwork.artwork_slug,
      scene_slug: sceneSlug,
    })),
  )
  .sort((a, b) =>
    a.artwork_slug.localeCompare(b.artwork_slug) || a.scene_slug.localeCompare(b.scene_slug),
  );

const countBy = (rows, key) =>
  Object.fromEntries(
    [...rows.reduce((map, row) => {
      const value = key(row) ?? '(unknown)';
      map.set(value, (map.get(value) ?? 0) + 1);
      return map;
    }, new Map())].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))),
  );

const approvedRows = sourceArtworks.filter(
  (row) => row.status === 'published' && row.moderation_status === 'approved',
);
const manifest = {
  name: 'Bible Art Scripture Index',
  dataset_version: pkg.version,
  generated_at: source.generated_at,
  source_snapshot: 'Learn of Christ art catalog',
  canonical_formats: ['jsonl', 'csv'],
  image_files_included: false,
  application_hosted_thumbnails_included: false,
  counts: {
    artworks: artworks.length,
    artists: artists.length,
    scenes: scenes.length,
    artwork_scene_links: artworkScenes.length,
    reviewed_mappings: reviewedMappings.length,
    verified_mappings: verifiedMappings.length,
    artworks_with_verified_mappings: artworks.filter((row) => row.verified_mapping_count > 0).length,
    excluded_approved_licensed_artworks: approvedRows.filter((row) => !openLicenses.has(row.license)).length,
  },
  mapping_relationships: countBy(reviewedMappings, (row) => row.relationship_type),
  verification_statuses: countBy(reviewedMappings, (row) => row.verification_status),
  sources: countBy(artworks, (row) => row.source),
  source_hosts: countBy(artworks, (row) => row.source_host),
  image_hosts: countBy(artworks, (row) => row.image_host),
  verified_inclusion_rule:
    "not suppressed and either relationship_type='depicts' with relevance>=55 or relationship_type='thematic' with relevance>=65",
  dataset_license: 'CC0-1.0',
  code_license: 'MIT',
};

const qualityReport = {
  generated_at: source.generated_at,
  dataset_version: pkg.version,
  dataset_grain: {
    artworks: 'one row per approved openly reusable artwork',
    reviewed_mappings: 'one row per reviewed artwork-to-scripture association',
    verified_mappings: 'the accepted subset of reviewed mappings',
  },
  checks: {
    required_fields: 'enforced by build and validation scripts',
    uniqueness: 'artwork, artist, scene, mapping, source/external-id, and join keys',
    referential_integrity: 'artworks-to-artists, mappings-to-artworks, and artwork-scenes',
    rights_filter: 'approved records with open rights only; licensed rows excluded',
    url_policy: 'source-service URLs only; Supabase hosts forbidden',
    scripture_shape: 'positive chapters/verses and non-reversed verse ranges',
    scripture_bounds:
      'verified mappings must fall within reference/verse-counts.json; reviewed exceptions carry a reference note',
    semantic_thresholds: manifest.verified_inclusion_rule,
  },
  findings: {
    source_artworks: sourceArtworks.length,
    approved_open_artworks: artworks.length,
    approved_licensed_artworks_excluded: manifest.counts.excluded_approved_licensed_artworks,
    reviewed_mappings: reviewedMappings.length,
    verified_mappings: verifiedMappings.length,
    rejected_or_below_threshold_mappings: reviewedMappings.length - verifiedMappings.length,
    application_hosted_urls_in_release: 0,
  },
  caveats: [
    'Semantic mappings remain open to evidence-backed correction.',
    'Verse numbering can vary across Bible traditions, especially in deuterocanonical books.',
    'External services can move or replace URLs after a release is published.',
    'The dataset license does not change the rights status of an underlying image.',
  ],
};

const csvValue = (value) => {
  if (value == null) return '';
  const normalized = Array.isArray(value)
    ? value.join('|')
    : typeof value === 'boolean'
      ? String(value)
      : String(value).replace(/[\r\n]+/g, ' ');
  return `"${normalized.replaceAll('"', '""')}"`;
};

const writeJsonl = (name, rows) => {
  fs.writeFileSync(
    path.join(dataDir, `${name}.jsonl`),
    `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`,
  );
};

const writeCsv = (name, rows) => {
  const columns = rows.length ? Object.keys(rows[0]) : [];
  const body = [
    columns.join(','),
    ...rows.map((row) => columns.map((column) => csvValue(row[column])).join(',')),
  ];
  fs.writeFileSync(path.join(dataDir, `${name}.csv`), `${body.join('\n')}\n`);
};

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(reportDir, { recursive: true });

for (const [name, rows] of Object.entries({
  artworks,
  artists,
  scenes,
  'artwork-scenes': artworkScenes,
  'reviewed-mappings': reviewedMappings,
  'verified-mappings': verifiedMappings,
})) {
  writeJsonl(name, rows);
  writeCsv(name, rows);
}

fs.writeFileSync(path.join(dataDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
fs.writeFileSync(
  path.join(reportDir, 'quality-report.json'),
  `${JSON.stringify(qualityReport, null, 2)}\n`,
);

console.log(JSON.stringify(manifest, null, 2));
