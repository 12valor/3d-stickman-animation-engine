import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { applyStyxHands, placeStyxRoot, poseAngles, seatStyxActor, viewFor, styxExpression } from './styx-motion.mjs';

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

test('selects only native hand silhouettes and preserves unspecified poses', () => {
  const pose = {hL:'open', hR:'thumb'};
  applyStyxHands(pose, {right:'grip'});
  assert.deepEqual(pose, {hL:'open', hR:'fist'});
  applyStyxHands(pose, {left:'point', right:'relaxed'});
  assert.deepEqual(pose, {hL:'point', hR:'fist'});
  assert.throws(() => applyStyxHands(pose, {left:'realistic'}), /Unknown Styx hand gesture/);
});

test('grounds a root and selects a clear position between overlapping bounds', () => {
  const staging = {floorY:.55, radius:.25, obstacles:[
    {minX:-1, maxX:0, minZ:-1, maxZ:1},
    {minX:0, maxX:1, minZ:-1, maxZ:1},
  ]};
  const root = [0, -3, .75];
  assert.deepEqual(placeStyxRoot(root, staging), [0,.55,1.25]);
  assert.deepEqual(placeStyxRoot([2, 1, 0], staging), [2,.55,0]);
  assert.deepEqual(root, [0,-3,.75]);
});

test('computes collision-free seated root aligned to seat height and backrest clearance', () => {
  assert.deepEqual(seatStyxActor({ x: 1.5, z: -1.45, seatY: 0.45 }, { scale: 0.9, clearance: 0.14, facingYaw: Math.PI }), [1.5, 0, -1.59]);
  assert.deepEqual(seatStyxActor({ x: -3.65, z: 0.42, seatY: 0.48 }, { scale: 0.88, clearance: 0.25, facingYaw: 0 }), [-3.65, 0.04, 0.67]);
});
