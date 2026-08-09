import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const json = (file) => JSON.parse(read(file));
const failures = [];
const checks = [];

const check = (name, condition, evidence = null) => {
  checks.push({ name, passed: Boolean(condition), evidence });
  if (!condition) failures.push({ name, evidence });
};

const manifest = json('data/manifest.json');
const dataset = json('dataset.jsonld');
const dataPackage = json('datapackage.json');
const html = read('docs/index.html');
const llms = read('llms.txt');
const robots = read('docs/robots.txt');
const sitemap = read('docs/sitemap.xml');
const indexNowKey = read('docs/indexnow-key.txt').trim();
const embeddedMatch = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/i);

check('Landing page has one parseable JSON-LD block', Boolean(embeddedMatch));
let embedded = null;
if (embeddedMatch) {
  try {
    embedded = JSON.parse(embeddedMatch[1]);
  } catch (error) {
    failures.push({ name: 'Landing page JSON-LD parses', evidence: error.message });
  }
}

check('Schema.org type is Dataset', dataset['@type'] === 'Dataset');
check('Dataset name is descriptive', dataset.name === 'Bible Art Scripture Index');
check(
  'Dataset description meets Google length guidance',
  dataset.description?.length >= 50 && dataset.description.length <= 5000,
  dataset.description?.length,
);
check('Dataset is explicitly free', dataset.isAccessibleForFree === true);
check('Dataset declares a canonical license URL', dataset.license === 'https://creativecommons.org/publicdomain/zero/1.0/');
check('Dataset version matches the release manifest', dataset.version === manifest.dataset_version);
check(
  'Dataset has downloadable distributions',
  Array.isArray(dataset.distribution) &&
    dataset.distribution.length >= 2 &&
    dataset.distribution.every((row) => /^https:\/\//.test(row.contentUrl) && row.encodingFormat),
);
check(
  'Embedded and standalone Dataset metadata agree',
  embedded?.name === dataset.name &&
    embedded?.version === dataset.version &&
    embedded?.url === dataset.url &&
    embedded?.distribution?.length === dataset.distribution.length,
);
check('Landing page has a matching canonical URL', html.includes(`<link rel="canonical" href="${dataset.url}">`));
check('Landing page has indexable robots metadata', html.includes('name="robots" content="index,follow'));
check(
  'Landing page exposes current headline counts',
  ['artworks', 'reviewed_mappings', 'verified_mappings'].every((key) =>
    html.includes(manifest.counts[key].toLocaleString('en-US')),
  ),
);

check('Frictionless metadata uses the tabular profile', dataPackage.profile === 'tabular-data-package');
check('Frictionless version matches the release manifest', dataPackage.version === manifest.dataset_version);
check('Frictionless metadata identifies the CC0 license', dataPackage.licenses?.some((row) => row.name === 'CC0-1.0'));
for (const resource of dataPackage.resources ?? []) {
  const file = path.join(root, resource.path);
  check(`Data Package resource exists: ${resource.name}`, fs.existsSync(file), resource.path);
  if (fs.existsSync(file) && resource.bytes != null) {
    check(
      `Data Package byte count is current: ${resource.name}`,
      fs.statSync(file).size === resource.bytes,
      { declared: resource.bytes, actual: fs.statSync(file).size },
    );
  }
}

check('LLM guide identifies the verified default', llms.includes('Start with `data/verified-mappings.csv`'));
check('LLM guide explains the join key', llms.includes('artwork_slug'));
check('LLM guide states that no dynamic API is needed', llms.includes('Dynamic API required: no'));
check('Robots file allows crawling', robots.includes('Allow: /'));
check('Robots file declares the sitemap', robots.includes('Sitemap: https://jaedenschafer.github.io/bible-art-scripture-index/sitemap.xml'));
check('Sitemap contains the canonical landing page', sitemap.includes(`<loc>${dataset.url}</loc>`));
check('IndexNow ownership key has the required format', /^[A-Za-z0-9-]{8,128}$/.test(indexNowKey));
check(
  'IndexNow workflow targets the canonical landing page and hosted key',
  read('.github/workflows/notify-indexnow.yml').includes(`url=${dataset.url}`) &&
    read('.github/workflows/notify-indexnow.yml').includes(`${dataset.url}indexnow-key.txt`),
);

const forbiddenHost = /https?:\/\/[^\s"']*supabase\.(?:co|in)/i;
const discoveryFiles = [
  'README.md',
  'dataset.jsonld',
  'datapackage.json',
  'llms.txt',
  'docs/index.html',
  'docs/llms.txt',
  'docs/robots.txt',
  'docs/sitemap.xml',
];
check(
  'Discovery files contain no Supabase-hosted URLs',
  discoveryFiles.every((file) => !forbiddenHost.test(read(file))),
);

const result = {
  status: failures.length ? 'failed' : 'passed',
  check_count: checks.length,
  passed_count: checks.filter((row) => row.passed).length,
  failed_count: failures.length,
  checks,
  failures,
};

console.log(JSON.stringify(result, null, 2));
if (failures.length) process.exit(1);
