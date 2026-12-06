const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { outsideRepository, fileWithin, resolveRenderRequest, repository } = require('./workspace.cjs');

test('production sources and outputs must live outside the engine checkout', () => {
  assert.throws(() => outsideRepository(path.join(repository, 'new-film', 'final.mp4')), /outside/);
  assert.equal(outsideRepository(path.join(os.tmpdir(), 'new-film', 'final.mp4')), path.join(os.tmpdir(), 'new-film', 'final.mp4'));
});

test('the episode mount serves its own files and keeps shared engine imports available', t => {
  const episode = fs.mkdtempSync(path.join(os.tmpdir(), 'stickman-route-'));
  t.after(() => {
    fs.unlinkSync(path.join(episode, 'index.html'));
    fs.rmdirSync(episode);
  });
  fs.writeFileSync(path.join(episode, 'index.html'), '<!doctype html>');
  assert.equal(resolveRenderRequest('/__episode__/index.html?test=1', episode), fileWithin(episode, 'index.html'));
  assert.match(resolveRenderRequest('/production/timeline.mjs', episode), /timeline\.mjs$/);
  assert.equal(resolveRenderRequest('/__episode__/%2e%2e/index.html', episode), null);
  assert.equal(resolveRenderRequest('/__episode__/../index.html', episode), null);
  assert.equal(resolveRenderRequest('/__episode__/%', episode), null);
});
