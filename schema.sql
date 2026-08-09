CREATE TABLE artists (
  artist_slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  birth_year INTEGER,
  death_year INTEGER,
  nationality TEXT,
  wikipedia_url TEXT,
  wikidata_id TEXT
);

CREATE TABLE artworks (
  artwork_slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_slug TEXT REFERENCES artists(artist_slug),
  artist_name TEXT,
  year INTEGER,
  medium TEXT,
  source TEXT NOT NULL,
  source_record_url TEXT NOT NULL,
  image_url TEXT NOT NULL,
  source_host TEXT NOT NULL,
  image_host TEXT NOT NULL,
  external_id TEXT NOT NULL,
  rights_code TEXT NOT NULL,
  rights_uri TEXT NOT NULL,
  rights_note TEXT,
  width INTEGER,
  height INTEGER,
  era TEXT,
  biblical_characters TEXT NOT NULL,
  biblical_themes TEXT NOT NULL,
  tags TEXT NOT NULL,
  scene_slugs TEXT NOT NULL,
  fame_score INTEGER,
  suitable_for_children BOOLEAN NOT NULL,
  content_flags TEXT NOT NULL,
  reviewed_mapping_count INTEGER NOT NULL,
  verified_mapping_count INTEGER NOT NULL,
  UNIQUE (source, external_id)
);

CREATE TABLE scenes (
  scene_slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE artwork_scenes (
  artwork_slug TEXT NOT NULL REFERENCES artworks(artwork_slug),
  scene_slug TEXT NOT NULL REFERENCES scenes(scene_slug),
  PRIMARY KEY (artwork_slug, scene_slug)
);

CREATE TABLE reviewed_mappings (
  mapping_id TEXT PRIMARY KEY,
  artwork_slug TEXT NOT NULL REFERENCES artworks(artwork_slug),
  book TEXT NOT NULL,
  book_slug TEXT NOT NULL,
  chapter INTEGER NOT NULL CHECK (chapter > 0),
  verse_start INTEGER,
  verse_end INTEGER,
  reference TEXT NOT NULL,
  reference_note TEXT,
  relationship_type TEXT NOT NULL
    CHECK (relationship_type IN ('depicts', 'thematic', 'spurious')),
  relevance_score INTEGER NOT NULL
    CHECK (relevance_score BETWEEN 0 AND 100),
  suppressed BOOLEAN NOT NULL,
  review_pass TEXT NOT NULL,
  reviewed_at TEXT,
  verification_status TEXT NOT NULL
    CHECK (verification_status IN ('verified', 'rejected', 'reviewed_below_threshold')),
  CHECK (
    (verse_start IS NULL AND verse_end IS NULL)
    OR
    (verse_start IS NOT NULL AND (verse_end IS NULL OR verse_end >= verse_start))
  )
);

CREATE VIEW verified_mappings AS
SELECT *
FROM reviewed_mappings
WHERE verification_status = 'verified';

CREATE TABLE release_summary (
  dataset_version TEXT PRIMARY KEY,
  generated_at TEXT NOT NULL,
  artworks INTEGER NOT NULL,
  reviewed_mappings INTEGER NOT NULL,
  verified_mappings INTEGER NOT NULL,
  artworks_with_verified_mappings INTEGER NOT NULL,
  excluded_approved_licensed_artworks INTEGER NOT NULL,
  passed_checks INTEGER NOT NULL,
  failed_checks INTEGER NOT NULL
);

CREATE TABLE validation_checks (
  gate TEXT PRIMARY KEY,
  evidence TEXT,
  status TEXT NOT NULL CHECK (status IN ('Passed', 'Failed'))
);

CREATE INDEX idx_artworks_artist ON artworks (artist_slug);
CREATE INDEX idx_artworks_source ON artworks (source);
CREATE INDEX idx_reviewed_mappings_passage
  ON reviewed_mappings (book_slug, chapter, verse_start);
CREATE INDEX idx_reviewed_mappings_artwork
  ON reviewed_mappings (artwork_slug);
