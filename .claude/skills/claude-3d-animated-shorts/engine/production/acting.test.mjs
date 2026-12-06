import assert from 'node:assert/strict';
import test from 'node:test';
import { reactionBeats, samplePerformance } from './acting.mjs';

test('reaction envelope leads into contact and returns to rest', () => {
  const cue = { preset: 'shock', start: 10, contact: 14, end: 24, intensity: .8 };
  assert.equal(samplePerformance(cue, 9), null);
  assert.ok(samplePerformance(cue, 13).anticipation > 0);
  assert.ok(samplePerformance(cue, 14).expression > .7);
  assert.equal(samplePerformance(cue, 24), null);
  assert.throws(() => samplePerformance({ ...cue, contact: 25 }, 14));
});

test('reaction sequences reserve anticipation and consequence while respecting episode bounds', () => {
  const cues = reactionBeats({ start: 2, at: 8, end: 20, delay: 3, reaction: 'disbelief' }, 24);
  assert.deepEqual(cues.map(cue => cue.role), ['anticipation', 'action', 'consequence', 'reaction']);
  assert.equal(cues.at(-1).start, 11);
  assert.throws(() => reactionBeats({ start: 2, at: 8, end: 20, delay: 12, reaction: 'disbelief' }, 24));
});
