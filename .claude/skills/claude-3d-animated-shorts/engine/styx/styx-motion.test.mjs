import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { poseAngles, viewFor, styxExpression } from './styx-motion.mjs';

test('projected limb angles match right, mirrored left, and folded bone directions', () => {
  const a = poseAngles([0, 1], [1, 1], [1, 0], 1);
  assert.ok(Math.abs(a[0] - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(a[1] + Math.PI / 2) < 1e-9);
  assert.deepEqual(poseAngles([0, 1], [0, 0], [0, -1], -1), [0, 0]);
  assert.ok(poseAngles([0, 1], [0, 1], [0, 1], 1).every(Number.isFinite));
});

test('frontal, side, and rear views honor world orientation', () => {
  assert.deepEqual(viewFor(0, 0), { view: 'front', dir: 1 });
  assert.deepEqual(viewFor(Math.PI / 2, 0), { view: 'side', dir: 1 });
  assert.deepEqual(viewFor(-Math.PI / 2, 0), { view: 'side', dir: -1 });
  assert.deepEqual(viewFor(Math.PI, 0), { view: 'back', dir: 1 });
});

test('maps old expressions to original Styx face presets', () => {
  assert.equal(styxExpression('wide'), 'surprised');
  assert.equal(styxExpression('pale'), 'worried');
  assert.equal(styxExpression('smug'), 'smug');
  assert.equal(styxExpression('unknown'), 'neutral');
});
