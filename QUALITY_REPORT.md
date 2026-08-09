# Bible Art Scripture Index v1.0.0 — quality report

## Executive summary

- **Publication-ready:** all 40 automated release checks passed with no
  exceptions.
- **No Learn of Christ bandwidth dependency:** the release contains no image
  binaries, Supabase URLs, Learn of Christ-hosted thumbnails, private keys, or
  API credentials. Image and record links go directly to the recorded source
  services.
- **A conservative default:** 3,142 of 6,025 reviewed associations are in the
  verified tier. Rejected and below-threshold candidates remain available in a
  separate audit table and are not silently discarded.

## Release coverage

| Measure | Count |
|---|---:|
| Approved openly reusable artworks | 5,911 |
| Artworks with at least one verified mapping | 3,056 |
| Reviewed artwork-to-Scripture associations | 6,025 |
| Verified associations | 3,142 |
| Rejected associations | 2,047 |
| Reviewed associations below the verified threshold | 836 |
| Approved licensed artworks excluded from publication | 82 |

Most included artworks come from the Metropolitan Museum of Art Open Access
catalog (4,692), followed by Wikimedia Commons-linked records (1,119) and
Rijksmuseum records (95). Five explicitly public-domain records link to
ChurchofJesusChrist.org. Counts come from `data/manifest.json`.

## What was checked

The release validator checked required values; unique artwork, mapping, artist,
scene, and join identifiers; source/external-ID uniqueness; all relevant
foreign keys; relationship and status vocabularies; relevance-score bounds;
non-reversed Scripture ranges; verse counts for every verified mapping; notes
on reviewed verse-profile exceptions; exact reconstruction of the verified
subset; source and image host allowlists; HTTPS rights links; rights filtering;
CSV/JSONL row-count agreement; manifest consistency; and the absence of
Supabase, credential, localhost, and application-thumbnail references.

Result: **40 passed, 0 failed**. The machine-readable record is
`reports/validation-results.json`.

## Material finding and correction

The second structural pass found one reversed source range for James Tissot's
*Jonah* (`Jonah 1:17–2`). It was corrected to `Jonah 1:17`, the live source row
was updated, and a database constraint migration was added to prevent a future
verse end from preceding its start.

One reviewed, below-threshold association (`Judith 8:9–36`) exceeds the bundled
verse-count profile for Judith 8. It is retained in the reviewed audit file
with an explicit note and does not appear in the verified tier.

## Recommended use

Use `data/verified-mappings.*` for a public-facing chapter or verse experience,
then join it to `data/artworks.*` using `artwork_slug`. Treat
`data/reviewed-mappings.*` as review evidence, not as a recommendation list.
Pin a release version for reproducible applications and periodically check
origin links because external services can move resources.

## Caveats

Automated validation can prove structural consistency but cannot make every
art-historical or interpretive judgment certain. Relevance thresholds are a
transparent release policy, not a claim of scholarly consensus. Verse numbering
can vary among Bible editions, particularly in deuterocanonical material. The
CC0 dedication for this compilation does not alter rights in underlying images.
Evidence-backed corrections should be submitted through GitHub Issues or pull
requests.
