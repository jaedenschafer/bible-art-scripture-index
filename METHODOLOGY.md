# Methodology

## Scope

This is a versioned snapshot of artwork metadata and scripture mappings, not a
live API. The release includes only published, human-approved artworks whose
database rights field permits open reuse. Records marked `licensed` are
excluded.

The release does not contain image binaries or application-hosted thumbnails.
Every image link points to the museum, cultural institution, Wikimedia
Commons, or other originating service recorded for that artwork.

## Mapping review

Each candidate mapping was reviewed against the artwork image, title, source
metadata, and proposed Bible chapter. Reviewers assigned:

- a relationship label: `depicts`, `thematic`, or `spurious`;
- a relevance score from 0 to 100; and
- review provenance identifying the review pass.

`data/verified-mappings.*` includes mappings that are not suppressed and meet
one of these thresholds:

- `depicts` with relevance of at least 55; or
- `thematic` with relevance of at least 65.

The broader `data/reviewed-mappings.*` files retain rejected and below-threshold
associations so researchers can audit the decisions. Applications should use
the verified file by default.

## Automated checks

The validator checks required fields, uniqueness, foreign-key coverage,
relationship labels, relevance ranges, verse-range shape, release thresholds,
the bundled verse-count profile, manifest counts, CSV/JSONL agreement,
source-host allowlists, rights fields, and the absence of Supabase URLs and
thumbnail fields.

Automated checks cannot prove an interpretive mapping. The dataset therefore
preserves score, relationship type, review pass, and source URLs and welcomes
evidence-backed corrections.

## Versification

Book names and slugs follow the Learn of Christ catalog. Verse ranges generally
follow the numbering displayed by the cited source and the English Bible data
used during review. Some deuterocanonical books vary across Bible traditions.
Consumers should use `book_slug`, `chapter`, `verse_start`, and `verse_end`
together and consult `reference_note` where present. The exact validation
profile is published at `reference/verse-counts.json`.
