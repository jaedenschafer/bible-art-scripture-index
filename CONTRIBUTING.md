# Contributing

Corrections are welcome, especially corrections to scripture anchors, source
records, artists, dates, and rights statements.

## Before opening a pull request

1. Change the smallest relevant data row.
2. Link to the museum, library, Wikimedia Commons file page, or another
   authoritative source that supports the correction.
3. Run `npm test`.
4. Explain whether the artwork directly depicts the passage, has a thematic
   relationship, or does not belong with the passage.

Do not add image files, Supabase URLs, copyrighted images, private API keys,
personal data, or links to unofficial image mirrors. An image record needs a
stable source page, a direct link supplied by that source, and an explicit
rights statement.

## Relationship labels

- `depicts`: the image portrays a person, scene, event, or specific imagery in
  the cited passage.
- `thematic`: the relationship is strong and traditional but the image does
  not literally portray the cited event.
- `spurious`: the proposed association is incorrect or too weak for use.

Changes to a verified mapping should include enough evidence for a maintainer
to reproduce the decision.
