# Data dictionary

JSONL is the canonical machine-readable format. CSV mirrors are provided for
spreadsheets. Array values in CSV use `|` as the separator.

## `artworks`

One row per openly reusable, approved artwork.

| Field | Meaning |
|---|---|
| `artwork_slug` | Stable dataset identifier. |
| `title` | Artwork title from the catalog/source. |
| `artist_slug`, `artist_name` | Normalized artist identifier and display name. |
| `year`, `medium` | Creation year and medium when known. |
| `source` | Source collection code. |
| `source_record_url` | Human-readable record at the originating service. |
| `image_url` | Direct image link at the originating service; never Supabase. |
| `source_host`, `image_host` | Hosts extracted from the two URLs. |
| `external_id` | Identifier assigned by the source. |
| `rights_code`, `rights_uri`, `rights_note` | Record-level rights information. |
| `width`, `height` | Pixel dimensions when known. |
| `era` | Broad art-historical era tag. |
| `biblical_characters`, `biblical_themes`, `tags`, `scene_slugs` | Normalized tags. |
| `fame_score` | Catalog prominence score from 0 to 100. |
| `suitable_for_children` | Strict child-safety flag. |
| `content_flags` | Known `immodest` or `graphic_violence` flags. |
| `reviewed_mapping_count` | Number of reviewed scripture associations. |
| `verified_mapping_count` | Number that met the public verified threshold. |

## `reviewed-mappings`

One row per reviewed artwork-to-passage association, including rejected rows.

| Field | Meaning |
|---|---|
| `mapping_id` | Deterministic composite mapping identifier. |
| `artwork_slug` | Parent artwork identifier. |
| `book`, `book_slug`, `chapter`, `verse_start`, `verse_end` | Scripture anchor. |
| `reference` | Human-readable citation. |
| `reference_note` | Versification or reference-profile note when applicable. |
| `relationship_type` | `depicts`, `thematic`, or `spurious`. |
| `relevance_score` | Mapping relevance from 0 to 100. |
| `suppressed` | Maintainer suppression flag. |
| `review_pass`, `reviewed_at` | Review provenance. |
| `verification_status` | `verified`, `rejected`, or `reviewed_below_threshold`. |

## `verified-mappings`

The verified subset of `reviewed-mappings`. Use this file by default when
placing art alongside Bible passages.

## `artists`, `scenes`, and `artwork-scenes`

Normalized supporting tables. Artist biographies and other long-form editorial
text are intentionally not included in the first public release.

## SQLite-only release tables

The release database also contains `release_summary` and `validation_checks`
so consumers can query version, row counts, and the complete validation result
without opening separate JSON files.
