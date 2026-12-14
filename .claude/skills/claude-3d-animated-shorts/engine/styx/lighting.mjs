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

/** Apply the installed Styx lighting preset to a new scene. */
export function addStyxLighting(scene, tod = 'day') {
  const look = LOOK_LIGHT[tod];
  if (!look) throw new Error('Unknown Styx light preset: '+tod);
  const sun = new THREE.DirectionalLight(look.sun,look.sunI);
  sun.position.fromArray(look.sunOff);
  const sky = new THREE.HemisphereLight(look.skyFill,look.groundFill,look.hemiI);
  const ambient = new THREE.AmbientLight(look.amb,look.ambI);
  const rim = new THREE.DirectionalLight('#d2e7ff',look.rimI);
  rim.position.set(-4,4,-7);
  scene.add(sun,sky,ambient,rim);
  setStyxFaceKey(scene,sun);
  return {sun,sky,ambient,rim};
}
