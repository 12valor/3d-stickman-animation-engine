import {GLTFLoader} from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';

/** Load a Blender or CC0 GLB/GLTF environment into the same Three.js scene as the Styx cast. */
export async function loadStyxSet(parent, url, loader = new GLTFLoader()) {
  const {scene, animations} = await loader.loadAsync(String(url));
  scene.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  parent.add(scene);
  return {root:scene, animations};
}

/** Load a standalone 3D prop GLB marked with userData.styxProp so it stays untouched by character material passes. */
export async function loadStyxProp(parent, url, { visible = false, loader = new GLTFLoader() } = {}) {
  const {root, animations} = await loadStyxSet(parent, url, loader);
  root.userData.styxProp = true;
  root.visible = visible;
  return {root, animations};
}
