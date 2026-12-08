import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import * as THREE from 'three';
import {
  ENVIRONMENT_LIGHTING,
  applyEnvironmentLighting,
  createDecorativeFence,
  createFlowerpot,
  createParkBench,
  createSkyDome,
  createSteamWisps,
  createSwayingTree,
  createVintageBicycle,
  staggeredActivity,
} from './environment.mjs';

test('staggeredActivity is deterministic and desynchronizes distinct seeds', () => {
  const a1 = staggeredActivity(2.5, 1, 1.4);
  const a2 = staggeredActivity(2.5, 1, 1.4);
  const b = staggeredActivity(2.5, 2, 1.4);
  assert.deepEqual(a1, a2);
  assert.notEqual(a1.cycle, b.cycle);
  assert.ok(a1.cycle >= 0 && a1.cycle < 1);
});

test('applyEnvironmentLighting configures scene fog, lights, and sky dome deterministically', () => {
  const scene = new THREE.Scene();
  const lights = {
    sun: new THREE.DirectionalLight(),
    sky: new THREE.HemisphereLight(),
    ambient: new THREE.AmbientLight(),
    rim: new THREE.DirectionalLight(),
  };
  const dome = createSkyDome(scene, { cloudCount: 4, birdCount: 2 });
  const preset = applyEnvironmentLighting(scene, lights, 'daylight', dome);
  assert.equal(preset, ENVIRONMENT_LIGHTING.daylight);
  assert.ok(scene.fog instanceof THREE.FogExp2);
  assert.equal(lights.sun.intensity, ENVIRONMENT_LIGHTING.daylight.sunIntensity);
  dome.update(3.2, true);
  assert.equal(dome.root.visible, true);
  assert.throws(() => applyEnvironmentLighting(scene, lights, 'nonexistent'), /Unknown environment lighting preset/);
});

test('reusable environment props build and animate without throwing', () => {
  const root = new THREE.Group();
  const tree = createSwayingTree(root, 1, -2, { seed: 3 });
  const pot = createFlowerpot(root, -1, 1, { seed: 2 });
  const bench = createParkBench(root, 0, -3, 0.2);
  const fence = createDecorativeFence(root, 0, -4, 4.0, 0);
  const bike = createVintageBicycle(root, 2, 1, 0.5);
  const steam = createSteamWisps(root, 0, 1, 0, 1);

  tree.update(1.2);
  pot.update(1.2);
  steam.update(1.2);

  assert.equal(root.children.length, 6);
  assert.ok(bench.children.length > 0);
  assert.ok(fence.children.length > 4);
  assert.ok(bike.children.length > 4);
});
