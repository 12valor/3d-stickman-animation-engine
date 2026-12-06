import * as THREE from 'three';

export const fragment = Symbol('Styx fragment');
let active;

export function withCardTree(cache, build) {
  const previous = active;
  active = { groups: 0, meshes: 0, cache };
  try { return build(); } finally { active = previous; }
}

export function node(type, props, ...children) {
  if (type === fragment) return children;
  if (typeof type === 'function') return type(props || {});
  if (type !== 'mesh' && type !== 'group') throw new Error('Unexpected Styx node: ' + type);
  const { cache } = active;
  let object;
  if (type === 'mesh') {
    const index = active.meshes++;
    object = cache.meshes[index] ??= new THREE.Mesh(props.geometry, props.material);
    object.geometry = props.geometry;
    object.material = props.material;
  } else {
    const index = active.groups++;
    object = cache.groups[index] ??= new THREE.Group();
  }
  object.clear();
  object.name=props.name || '';
  object.position.fromArray(props.position || [0,0,0]);
  object.rotation.set(...(props.rotation || [0,0,0]));
  object.scale.fromArray(props.scale || [1,1,1]);
  object.layers.set(props.layers ?? 0);
  for (const child of children.flat(Infinity)) if (child?.isObject3D) object.add(child);
  return object;
}
