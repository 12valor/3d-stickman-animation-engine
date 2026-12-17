/** Asset provenance tracking, commercial license verification, and attribution generation. */

const ALLOWED_COMMERCIAL_LICENSES = [
  'CC0',
  'CC0 1.0',
  'PUBLIC DOMAIN',
  'MIT',
  'CC-BY',
  'CC BY',
  'CC-BY 4.0',
  'CC BY 4.0',
  'CC-BY-4.0',
  'APACHE-2.0',
  'ORIGINAL',
  'ROYALTY-FREE',
];

const DISALLOWED_PATTERNS = [/\bNC\b/i, /NON-?COMMERCIAL/i, /UNKNOWN/i, /UNVERIFIED/i, /PROPRIETARY/i];

const isNonEmpty = value => typeof value === 'string' && value.trim().length > 0;

export function isCommercialLicense(license) {
  if (!isNonEmpty(license)) return false;
  const normalized = license.trim();
  if (DISALLOWED_PATTERNS.some(pattern => pattern.test(normalized))) return false;
  const upper = normalized.toUpperCase();
  return ALLOWED_COMMERCIAL_LICENSES.some(allowed => upper === allowed || upper.startsWith(allowed + ' ') || upper.startsWith(allowed + '-'));
}

export function validateAssetManifest(manifest, { commercialOnly = true } = {}) {
  const errors = [];
  const warnings = [];
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.assets)) {
    return { ok: false, errors: ['Expected manifest object with an assets array'], warnings };
  }
  const seen = new Set();
  for (const [index, asset] of manifest.assets.entries()) {
    const label = `assets[${index}]`;
    if (!asset || typeof asset !== 'object') {
      errors.push(`${label}: expected an asset object`);
      continue;
    }
    if (!isNonEmpty(asset.id)) errors.push(`${label}.id: required non-empty ID`);
    else if (seen.has(asset.id)) errors.push(`${label}.id: duplicate asset ID ${asset.id}`);
    else seen.add(asset.id);
    if (!isNonEmpty(asset.name)) errors.push(`${label}.name: required asset name`);
    if (!isNonEmpty(asset.source)) errors.push(`${label}.source: required source platform or origin`);
    if (!isNonEmpty(asset.license)) errors.push(`${label}.license: required license string`);
    else if (commercialOnly && !isCommercialLicense(asset.license)) {
      errors.push(`${label}.license: "${asset.license}" is not approved for commercial use`);
    }
    if (!isNonEmpty(asset.url) && asset.source.toLowerCase() !== 'original') {
      warnings.push(`${label}.url: add a source URL for provenance`);
    }
    if (/cc[- ]?by/i.test(asset.license || '') && !isNonEmpty(asset.author)) {
      errors.push(`${label}.author: CC-BY licenses require author attribution`);
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

export function renderAttributionMarkdown(manifest, title = manifest?.episode || 'Episode Asset Sources') {
  const rows = (manifest?.assets || []).map(asset => {
    const sourceLink = isNonEmpty(asset.url) ? `[${asset.source}](${asset.url})` : asset.source;
    const author = isNonEmpty(asset.author) ? asset.author : '—';
    const usage = isNonEmpty(asset.usage) ? asset.usage : '—';
    return `| \`${asset.id}\` | ${asset.name} | ${asset.type || 'model'} | ${sourceLink} | ${author} | ${asset.license} | ${usage} |`;
  });
  const lines = [
    `# Asset Sources & Licensing — ${title}`,
    '',
    'Generated from `assets-manifest.json`. Verify all third-party licenses before redistribution or commercial release.',
    '',
    '| ID | Asset | Type | Source | Author | License | Usage |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...(rows.length ? rows : ['| — | No external third-party assets recorded yet | — | — | — | — | — |']),
    '',
  ];
  return lines.join('\n');
}
