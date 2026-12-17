import {GLTFLoader} from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';

/** Load a Blender GLB into the same Three.js scene as the Styx cast. */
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
