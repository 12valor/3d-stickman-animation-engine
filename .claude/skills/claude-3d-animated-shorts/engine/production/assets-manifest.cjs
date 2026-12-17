#!/usr/bin/env node
/** Validate an episode's assets-manifest.json and generate ASSET_SOURCES.md. */
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { outsideRepository } = require('./workspace.cjs');

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      'allow-noncommercial': { type: 'boolean' },
    },
  });
  const [manifestPath] = positionals.map(value => outsideRepository(value));
  if (!manifestPath) {
    throw new Error('Usage: node production/assets-manifest.cjs <episode/assets-manifest.json> [--out ASSET_SOURCES.md] [--allow-noncommercial]');
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
  const { validateAssetManifest, renderAttributionMarkdown } = await import('./assets.mjs');
  const result = validateAssetManifest(manifest, { commercialOnly: !values['allow-noncommercial'] });
  for (const warning of result.warnings) console.warn('WARN:', warning);
  if (!result.ok) {
    throw new Error(result.errors.join('\n'));
  }
  const outPath = outsideRepository(values.out || path.join(path.dirname(manifestPath), 'ASSET_SOURCES.md'));
  fs.writeFileSync(outPath, renderAttributionMarkdown(manifest), 'utf8');
  console.log(`Verified ${manifest.assets.length} asset(s) -> ${outPath}`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
