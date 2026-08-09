# Bible Art Scripture Index

Open data connecting biblical artworks with the Scripture passages they depict.
The dataset is free to download, copy, adapt, and use in websites, study tools,
research projects, and visualizations.

Version 1.0.0 contains:

- **5,911** approved, openly reusable artwork records;
- **6,025** reviewed artwork-to-Scripture associations;
- **3,142** higher-confidence verified mappings covering **3,056** artworks;
- normalized artist and biblical-scene tables; and
- source-record and image links that point only to the originating services.

No image files, image proxy, API, Supabase URL, or Learn of Christ-hosted
thumbnail is included. Using this repository or downloading a release does not
consume Learn of Christ's Supabase bandwidth.

## Start here

Most projects should use these two files:

- [`data/verified-mappings.csv`](data/verified-mappings.csv) — the default
  artwork-to-passage mapping table;
- [`data/artworks.csv`](data/artworks.csv) — artwork metadata and original
  source links.

Join them on `artwork_slug`. JSONL equivalents are provided for programs and
data pipelines. A ready-to-query SQLite database and a ZIP containing all data
files are attached to each [GitHub release](https://github.com/jaedenschafer/bible-art-scripture-index/releases).

```sql
SELECT
  m.reference,
  a.title,
  a.artist_name,
  a.source_record_url,
  a.image_url
FROM verified_mappings AS m
JOIN artworks AS a USING (artwork_slug)
WHERE m.book_slug = 'genesis' AND m.chapter = 1
ORDER BY m.relevance_score DESC;
```

The broader `data/reviewed-mappings.*` table includes rejected and
below-threshold candidates. It is useful for auditing and research, but it
should not be presented as a list of valid associations.

## What “verified” means

Every candidate has a relationship label, relevance score, and review-pass
provenance. The default verified file contains non-suppressed mappings labeled:

- `depicts` with a relevance score of at least 55; or
- `thematic` with a relevance score of at least 65.

Automated validation checks structure, Scripture ranges, duplicate keys,
referential integrity, rights eligibility, source hosts, file consistency, and
the absence of application-hosted URLs and secrets. These checks passed **40 of
40** for version 1.0.0. Interpretive decisions can still be improved, so
evidence-backed corrections are welcome.

See [METHODOLOGY.md](METHODOLOGY.md), [QUALITY_REPORT.md](QUALITY_REPORT.md),
and [reports/validation-results.json](reports/validation-results.json) for the
full audit trail.

## Files

| File | Purpose |
|---|---|
| `data/artworks.*` | Artwork metadata, rights fields, and original-service URLs. |
| `data/verified-mappings.*` | Recommended artwork-to-Scripture associations. |
| `data/reviewed-mappings.*` | All scored candidates, including rejected rows. |
| `data/artists.*` | Normalized artist records. |
| `data/scenes.*` | Normalized biblical-scene vocabulary. |
| `data/artwork-scenes.*` | Many-to-many artwork/scene links. |
| `data/manifest.json` | Version, row counts, source counts, and release rules. |
| `reference/verse-counts.json` | Verse-count profile used by validation. |
| `schema.sql` | SQLite schema. |

See [DATA_DICTIONARY.md](DATA_DICTIONARY.md) for every field and
[SOURCES.md](SOURCES.md) for source and image-reuse guidance.

## Licensing

The dataset compilation and Learn of Christ mapping work are dedicated to the
public domain under [CC0 1.0](LICENSE). Validation and packaging code is
available under the [MIT License](LICENSE-CODE).

The dataset license does **not** change the copyright status of an underlying
artwork or image. Each artwork row includes `rights_code`, `rights_uri`, and a
link to the source record. Check those fields and the applicable law before
redistributing an image.

## Contributing and citation

Corrections and additions are welcome. Please read
[CONTRIBUTING.md](CONTRIBUTING.md) and include an authoritative museum,
library, or file-page source for a factual correction.

If you use the dataset, cite the versioned release using
[`CITATION.cff`](CITATION.cff). The project was assembled for the free
[Learn of Christ](https://learnofchrist.com/art) Bible study site.
