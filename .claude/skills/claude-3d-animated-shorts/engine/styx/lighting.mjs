import * as THREE from 'three';
import {LOOK_LIGHT} from './local/kit.mjs';

const faceKeys = new WeakMap();

export function setStyxFaceKey(scene, light) {
  faceKeys.set(scene, light);
}

export function getStyxFaceKey(scene) {
  const light = faceKeys.get(scene);
  if (!light?.visible) return;
  const direction = light.getWorldPosition(new THREE.Vector3())
    .sub(light.target.getWorldPosition(new THREE.Vector3()));
  return direction.lengthSq() > 0 ? direction : undefined;
}

/** Configure directional shadow map defaults tuned for lit Styx cards and 3D Blender sets. */
export function configureShadowLight(light, {
  mapSize = 2048,
  extent = 12,
  near = 0.5,
  far = 45,
  bias = -0.0011,
  normalBias = 0.042,
  radius = 2.6,
} = {}) {
  light.castShadow = true;
  light.shadow.mapSize.set(mapSize, mapSize);
  light.shadow.camera.near = near;
  light.shadow.camera.far = far;
  light.shadow.camera.left = -extent;
  light.shadow.camera.right = extent;
  light.shadow.camera.top = extent;
  light.shadow.camera.bottom = -extent;
  light.shadow.bias = bias;
  light.shadow.normalBias = normalBias;
  light.shadow.radius = radius;
  return light;
}

/** Load an equirectangular .hdr environment map into scene.environment via PMREMGenerator. */
export async function applyHdriEnvironment(renderer, scene, url, { intensity = 0.60 } = {}) {
  const { RGBELoader } = await import('../node_modules/three/examples/jsm/loaders/RGBELoader.js');
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const texture = await new RGBELoader().loadAsync(String(url));
  const env = pmrem.fromEquirectangular(texture).texture;
  texture.dispose();
  pmrem.dispose();
  scene.environment = env;
  if ('environmentIntensity' in scene) scene.environmentIntensity = intensity;
  return env;
}

/** Apply the installed Styx lighting preset to a new scene. */
export function addStyxLighting(scene, tod = 'day', { shadows = false } = {}) {
  const look = LOOK_LIGHT[tod];
  if (!look) throw new Error('Unknown Styx light preset: '+tod);
  const sun = new THREE.DirectionalLight(look.sun,look.sunI);
  sun.position.fromArray(look.sunOff);
  if (shadows) configureShadowLight(sun);
  const sky = new THREE.HemisphereLight(look.skyFill,look.groundFill,look.hemiI);
  const ambient = new THREE.AmbientLight(look.amb,look.ambI);
  const rim = new THREE.DirectionalLight('#d2e7ff',look.rimI);
  rim.position.set(-4,4,-7);
  scene.add(sun,sun.target,sky,ambient,rim);
  setStyxFaceKey(scene,sun);
  return {sun,sky,ambient,rim};
}
