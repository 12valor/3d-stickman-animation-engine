import test from 'node:test';
import assert from 'node:assert/strict';
import { isCommercialLicense, validateAssetManifest, renderAttributionMarkdown } from './assets.mjs';

test('recognizes commercially usable licenses and rejects non-commercial or unknown entries', () => {
  assert.equal(isCommercialLicense('CC0 1.0'), true);
  assert.equal(isCommercialLicense('CC-BY 4.0'), true);
  assert.equal(isCommercialLicense('MIT'), true);
  assert.equal(isCommercialLicense('Original'), true);
  assert.equal(isCommercialLicense('CC-BY-NC 4.0'), false);
  assert.equal(isCommercialLicense('Non-Commercial'), false);
  assert.equal(isCommercialLicense('Unknown'), false);
  assert.equal(isCommercialLicense(''), false);
});

test('validates asset manifests and enforces CC-BY author attribution', () => {
  const valid = validateAssetManifest({
    episode: 'sample-short',
    assets: [
      { id: 'chair', name: 'Monobloc Chair', type: 'model', source: 'Poly Haven', url: 'https://polyhaven.com/a/plastic_monobloc_chair_01', license: 'CC0 1.0', usage: 'Audience seating' },
      { id: 'lamp', name: 'Street Lamp', type: 'model', source: 'Sketchfab', url: 'https://sketchfab.com/example', author: 'Creator', license: 'CC-BY 4.0', usage: 'Street' },
    ],
  });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.errors, []);

  const invalid = validateAssetManifest({
    assets: [
      { id: 'dup', name: 'Bad Chair', source: 'Site', license: 'CC-BY-NC 4.0' },
      { id: 'dup', name: 'No Author', source: 'Site', license: 'CC-BY 4.0' },
    ],
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.some(e => e.includes('not approved for commercial use')));
  assert.ok(invalid.errors.some(e => e.includes('duplicate asset ID')));
  assert.ok(invalid.errors.some(e => e.includes('require author attribution')));
});

test('generates readable markdown attribution table', () => {
  const md = renderAttributionMarkdown({
    episode: 'school-story',
    assets: [
      { id: 'bench', name: 'Wooden Bench', type: 'model', source: 'Poly Haven', url: 'https://polyhaven.com/a/painted_wooden_bench', license: 'CC0 1.0', usage: 'Corridor' },
    ],
  });
  assert.match(md, /# Asset Sources & Licensing — school-story/);
  assert.match(md, /\| `bench` \| Wooden Bench \| model \| \[Poly Haven\]\(https:\/\/polyhaven\.com\/a\/painted_wooden_bench\) \| — \| CC0 1\.0 \| Corridor \|/);
});
