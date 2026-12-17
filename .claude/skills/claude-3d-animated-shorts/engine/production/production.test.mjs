import test from 'node:test';
import assert from 'node:assert/strict';
import { getProductionFrame, validateProduction } from './timeline.mjs';
import { rankHooks, generateHookCandidates, recommendShots, getProfile } from './director.mjs';
import { sampleCameraMovement, frameSubject } from './camera.mjs';
import { sampleEffect } from './vfx.mjs';
import { alignWords, buildCaptionCues, drawCaption } from './captions.mjs';

function plan() {
  return {
    duration: 2, fps: 30, width: 1080, height: 1920, page: 'test/index.html',
    profile: 'high-energy', mode: 'educational', narration: { words: [] },
    assets: { environments: [{ id: 'set' }], characters: [{ id: 'student' }], props: [] },
    beats: [{ id: 'question', start: 0, end: 60, purpose: 'hook', target: 'student' }],
    shots: [
      { id: 'first', start: 0, end: 30, environment: 'set', characters: ['student'], props: [] },
      { id: 'second', start: 30, end: 60, environment: 'set', characters: ['student'], props: [] },
    ],
    tracks: { animation: [], camera: [], vfx: [], audio: [], captions: [] },
  };
}

test('resolves the same frame boundaries for shots and all tracks', () => {
  const fixture = plan();
  fixture.tracks.animation.push({ id: 'point', start: 28, end: 31, target: 'student' });
  assert.equal(validateProduction(fixture).ok, true);
  assert.equal(getProductionFrame(fixture, 29).shot.id, 'first');
  assert.equal(getProductionFrame(fixture, 30).shot.id, 'second');
  assert.equal(getProductionFrame(fixture, 30).tracks.animation[0].id, 'point');
  assert.deepEqual(getProductionFrame(fixture, 31).tracks.animation, []);
  assert.throws(() => getProductionFrame(fixture, 60), RangeError);
});

test('rejects shot gaps, broken asset references and out-of-range effects together', () => {
  const fixture = plan();
  fixture.shots[1].start = 31;
  fixture.shots[1].characters = ['missing'];
  fixture.tracks.vfx.push({ id: 'spark', start: 59, end: 61, preset: 'sparks' });
  const result = validateProduction(fixture);
  assert.equal(result.ok, false);
  for (const field of ['shots[1].start', 'shots[1].characters[0]', 'tracks.vfx[0]']) {
    assert.ok(result.errors.some(({ path }) => path === field), field);
  }
});

test('rejects conflicting actions on the same character and channel', () => {
  const fixture = plan();
  fixture.tracks.animation = [
    { id: 'point', start: 5, end: 27, target: 'student', channel: 'arms' },
    { id: 'run', start: 25, end: 39, target: 'student', channel: 'arms' },
    { id: 'shock', start: 24, end: 28, target: 'student', channel: 'face' },
  ];
  const result = validateProduction(fixture);
  assert.deepEqual(result.errors.map(({ path }) => path), ['tracks.animation[1]']);
});

test('ranks five distinct hook drafts and rejects a strong but unsupported promise', () => {
  const candidates = generateHookCandidates({
    subject: 'a campus ID', action: 'one tap', question: 'What does one tap actually do?',
    consequence: 'the entrance logs you in', payoff: 'a successful check-in',
  });
  const reviewed = candidates.map(candidate => ({
    ...candidate, scores: { clarity: 4, curiosity: 4, visualPotential: 4, emotionalRelevance: 4, originality: 4, accuracy: 5 },
  }));
  assert.equal(new Set(reviewed.map(candidate => candidate.text)).size, 5);
  const misleading = { ...reviewed[0], text: 'One tap makes you invisible', supported: false };
  const result = rankHooks([misleading, ...reviewed]);
  assert.notEqual(result[0].text, misleading.text);
  assert.equal(result.at(-1).eligible, false);
});

test('a scientific mechanism and an emotional payoff receive distinct camera treatment', () => {
  const beats = [
    { id: 'why', start: 0, end: 24, purpose: 'explain', subject: 'mechanism', target: 'reader' },
    { id: 'relief', start: 24, end: 60, purpose: 'payoff', emotion: 'relief', target: 'student' },
  ];
  const shots = recommendShots(beats, { mode: 'scientific', profile: 'hyper-energy' });
  assert.deepEqual(shots.map(({ start, end, framing, movement }) => [start, end, framing, movement]), [
    [0, 24, 'macro', 'static'], [24, 60, 'reaction', 'static'],
  ]);
  assert.ok(getProfile('hyper-energy', 'emotional').camera < getProfile('hyper-energy', 'survival').camera);
  assert.equal(getProfile('hyper-energy', 'scientific', { camera: 0.25 }).camera, 0.25);
});

test('camera maintains vertical framing and clamps the near plane', () => {
  const horizontal = frameSubject({ width: 2, height: 1.4, depth: 0.5, aspect: 16 / 9, fov: 45, near: 0.1 });
  const vertical = frameSubject({ width: 2, height: 1.4, depth: 0.5, aspect: 9 / 16, fov: 45, near: 0.1 });
  assert.ok(vertical.distance > horizontal.distance);
  assert.ok(frameSubject({ width: 0.01, height: 0.01, depth: 1, near: 0.4 }).distance > 0.9);
  assert.equal(sampleCameraMovement('static', 0.5).z, 0);
  assert.ok(sampleCameraMovement('dolly-push', 1).z < sampleCameraMovement('dolly-push', 0).z);
  assert.ok(Math.abs(sampleCameraMovement('recoil', 0.25).z) > Math.abs(sampleCameraMovement('recoil', 1).z));
});

test('effects use exclusive endpoints and a stable attachment sample', () => {
  const effect = { id: 'bell', start: 10, end: 16, preset: 'impact', position: [0.2, 0.3], target: 'bell' };
  const options = { resolveTarget: () => [0.7, 0.4] };
  assert.equal(sampleEffect(effect, 9, options), null);
  assert.equal(sampleEffect(effect, 16, options), null);
  assert.deepEqual(sampleEffect(effect, 12, options).position, [0.7, 0.4]);
  assert.deepEqual(sampleEffect(effect, 12), sampleEffect(effect, 12));
});

test('narration timestamps round to frames and phrase captions preserve timing gaps', () => {
  const words = alignWords([
    { text: 'First', start: 0.014 },
    { text: 'tap.', start: 0.205, end: 0.399, emphasis: true },
    { text: 'Next', start: 0.8, end: 0.982 },
  ], { fps: 30, totalFrames: 30 });
  assert.deepEqual(words.map(({ start, end }) => [start, end]), [[0, 6], [6, 12], [24, 29]]);
  const cues = buildCaptionCues(words, { fps: 30 });
  assert.deepEqual(cues.map(({ text, start, end }) => [text, start, end]), [['First tap.', 0, 12], ['Next', 24, 29]]);
  assert.equal(cues[0].words[1].emphasis, true);
});

test('rejects holes in beats, an unknown camera preset and malformed overlay coordinates', () => {
  const fixture = plan();
  fixture.beats[0].end = 59;
  fixture.tracks.camera.push({ id: 'cam', start: 0, end: 30, preset: 'missing' });
  fixture.tracks.vfx.push({ id: 'accent', start: 5, end: 15, preset: 'impact', position: [0.4, 'four'], scale: 0 });
  const result = validateProduction(fixture);
  for (const field of ['beats', 'tracks.camera[0].preset', 'tracks.vfx[0].position', 'tracks.vfx[0].scale']) {
    assert.ok(result.errors.some(({ path }) => path === field), field);
  }
});

test('rejects major overlaps in source narration rather than moving words to a later sentence', () => {
  assert.throws(() => alignWords([
    { text: 'First', start: 0.1, end: 0.8 }, { text: 'second', start: 0.4, end: 0.6 },
  ], { fps: 30, totalFrames: 45 }), RangeError);
});


test('word-outline mode draws a single active word and leaves alignment gaps empty', () => {
  const draws = [];
  const ctx = {
    save() {}, restore() {}, measureText(text) { return { width: 19 * text.length }; },
    strokeText() {}, fillText(text) { draws.push([text, this.fillStyle]); },
  };
  const cue = {
    start: 0, end: 12, text: 'One tap.', words: [{ text: 'One', start: 0, end: 5 },
      { text: 'tap.', start: 7, end: 12, emphasis: true }],
  };
  const options = { width: 1080, height: 1920, style: 'word-outline' };
  drawCaption(ctx, cue, 5, options);
  drawCaption(ctx, cue, 7, options);
  assert.deepEqual(draws, [['tap.', '#ffffff']]);
});

test('fixed bottom captions ignore collision and upper cues and wrap upward', () => {
  const positions = [];
  const ctx = {
    save() {}, restore() {},
    measureText(text) { return { width: text.length * 10 }; },
    strokeText() {},
    fillText(text, x, y, width) { positions.push({ text, x, y, width }); },
  };
  for (const [width, height] of [[288, 512], [360, 640], [1080, 1920]]) {
    const options = { width, height, fixedBottom: true, avoid: { x: 0, y: 0.6, width: 1, height: 0.4 } };
    const cue = { start: 0, end: 5, text: 'One line', placement: 'upper' };
    drawCaption(ctx, cue, 2, options);
    assert.deepEqual(positions.splice(0), [{ text: 'One line', x: width / 2 - 40, y: height * 0.76, width: 80 }]);
    const words = ['W'.repeat(120), 'Last row'].map(text => ({ text, start: 0, end: 5 }));
    drawCaption(ctx, { ...cue, words }, 2, options);
    const [top, bottom] = positions.splice(0);
    assert.ok(top.y < bottom.y);
    assert.equal(top.width, width * 0.75);
    assert.equal(top.x, width * 0.125);
    assert.equal(bottom.x + bottom.width / 2, width / 2);
    assert.equal(bottom.y, height * 0.76);
  }
});
