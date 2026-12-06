import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {ballisticPoint, windPoint} from './effect-motion.mjs';

test('particles return to the ground and seek deterministically', () => {
  const origin=[0,0,0], velocity=[1,2,0];
  assert.deepEqual(ballisticPoint(origin,velocity,4,1),[1,0,0]);
  const before=ballisticPoint(origin,velocity,4,.5);
  ballisticPoint(origin,velocity,4,2);
  assert.deepEqual(ballisticPoint(origin,velocity,4,.5),before);
});

test('wind trails cross a chosen opening or turn back at a solid panel', () => {
  const opening=[0,.56,1.3];
  assert.deepEqual(windPoint(opening,.5),opening);
  assert.ok(windPoint(opening,1).at(2)<opening[2]);
  assert.ok(windPoint(opening,1,true).at(2)>opening[2]);
});
