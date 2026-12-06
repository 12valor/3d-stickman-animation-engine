const assert = require('node:assert/strict');
const { test } = require('node:test');
const { frameSelection, dimensions } = require('./render-utils.cjs');
const { inspectMedia, run } = require('./qa.cjs');
const { mkdtempSync, rmSync, rmdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

test('shot selections preserve frame numbering and resume missing frames', () => {
  const shots = [{id: 'hook', start: 0, end: 10}, {id: 'payoff', start: 10, end: 15}];
  assert.deepEqual(frameSelection(shots, ['payoff']), [[10, 15]]);
  assert.deepEqual(frameSelection(shots, []), []);
  assert.throws(() => frameSelection(shots, ['missing']), /Unknown shot/);
});

test('preview dimensions retain the planned aspect ratio at encoder-safe sizes', () => {
  assert.deepEqual(dimensions(1080, 1920, true), [432, 768]);
  assert.deepEqual(dimensions(1920, 1080, true), [768, 432]);
  assert.deepEqual(dimensions(800, 800, false), [800, 800]);
});

test('encoded QA checks frames, rate and audio instead of trusting the filename', () => {
  const temporary = mkdtempSync(join(tmpdir(), 'office-click-qa-'));
  try {
    const video = join(temporary, 'sample.mp4');
    run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=64x96:rate=20:duration=0.5', '-c:v', 'libx264', video]);
    const plan = { width: 64, height: 96, fps: 20, duration: .5, shots: [{ id: 'hook', start: 0, end: 10 }] };
    const silent = inspectMedia(video, plan, { audioExpected: false });
    assert.equal(silent.ok, true);
    assert.equal(silent.decodedFrames, 10);
    assert.match(inspectMedia(video, plan).errors.join(), /Audio stream is missing/);
    assert.match(inspectMedia(video, { ...plan, fps: 30 }, { audioExpected: false }).errors.join(), /Expected 15 decoded frames/);
  } finally {
    rmSync(join(temporary, 'sample.mp4'), { force: true });
    rmdirSync(temporary);
  }
});
