import * as THREE from 'three';
import {Character, LOOKS, SHAPES, LOOK_LIGHT, setFaceLight, withCardTree} from './local/kit.mjs';
import {applyStyxHands, placeStyxRoot, poseAngles, styxExpression, viewFor} from './styx-motion.mjs';
import {getStyxFaceKey} from './lighting.mjs';

import {registerCharacter} from './cast-registry.mjs';

export const defineStyxCharacter = (id, design) => registerCharacter(LOOKS,SHAPES,id,design);

const cast = new WeakMap();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const SKELETAL_ONLY_LAYER = 30;
const ATTACHMENT_ANCHORS = new Set(['head', 'leftHand', 'rightHand', 'leftFoot', 'rightFoot']);
const propBindings = new WeakMap();

function registry(scene) {
  if (!cast.has(scene)) cast.set(scene, new Set());
  return cast.get(scene);
}

function record(scene, options) {
  const slot = new THREE.Group();
  slot.name = 'Styx character';
  scene.add(slot);
  const actor = {slot, cache: {groups: [], meshes: []}, ...options};
  registry(scene).add(actor);
  return actor;
}

export function createStyxActor(scene, person) {
  if (!Object.hasOwn(LOOKS,person.who)) throw new Error('Unknown Styx character: '+person.who);
  const actor = record(scene,{person,attachments:new Map()});
  return {
    state: person,
    get object() { return actor.slot; },
    getAnchor(name,target=new THREE.Vector3()) {
      const anchor=actor.slot.getObjectByName(name);
      if (!anchor) throw new Error('Styx anchor unavailable: '+name);
      return anchor.getWorldPosition(target);
    },
    attachProp(name, prop) {
      if (!ATTACHMENT_ANCHORS.has(name)) throw new RangeError('Unknown Styx attachment anchor: '+name);
      if (!prop?.isObject3D) throw new TypeError('Styx props must be Three.js objects');
      propBindings.get(prop)?.();
      const detach = () => {
        if (propBindings.get(prop)!==detach) return;
        propBindings.delete(prop);
        actor.attachments.delete(prop);
        prop.removeFromParent();
      };
      actor.attachments.set(prop,name);
      propBindings.set(prop,detach);
      return detach;
    },
    dispose() {
      for (const prop of actor.attachments.keys()) propBindings.get(prop)();
      actor.slot.removeFromParent();
      registry(scene).delete(actor);
    },
  };
}

function castLook(opts) {
  if (Object.hasOwn(LOOKS,opts.styxWho)) return opts.styxWho;
  if (opts.details?.includes('polo')) return 'mechanic';
  if (opts.details?.includes('hoodie')) return 'youngman';
  if (opts.hat === 'nonla') return opts.moust ? 'magee' : 'rancher';
  if (opts.moust) return 'banker';
  if (opts.glasses) return 'goldman';
  if (opts.hat === 'cap') return 'paperboy';
  if (opts.details?.includes('tie')) return 'preacher';
  return 'man';
}

function hideMesh(object) {
  if (object.isMesh) {
    for(let parent=object;parent;parent=parent.parent) if(parent.userData.styxProp) return;
    object.visible=false;
    object.layers.set(SKELETAL_ONLY_LAYER);
    object.castShadow = false;
  }
}

export function bindStyxVisual(scene, legacy) {
  legacy.root.traverse(hideMesh);
  for (const item of legacy.dyn) item.mesh?.traverse(hideMesh);
  record(scene,{legacy,person:{who:castLook(legacy.opts),p:[0,0,0]}});
  return legacy;
}

function projectBones(legacy, pose, {view,dir,yaw,S}) {
  const right = new THREE.Vector3(Math.cos(yaw)*dir, 0, -Math.sin(yaw)*dir);
  const coord = name => {
    const bone = legacy.bone(name);
    if (!bone) return null;
    const p = bone.getWorldPosition(new THREE.Vector3());
    return [p.dot(right),p.dot(WORLD_UP)];
  };
  const hips = coord('Hips'), neck = coord('Neck');
  if (hips && neck) {
    const lean = Math.atan2(neck[0]-hips[0],neck[1]-hips[1]);
    pose.lean = Math.max(-1.35,Math.min(1.35,lean));
    pose.tilt = 0;
  }
  pose.hd = THREE.MathUtils.clamp(-legacy.head.rotation.z, -.55,.55);
  pose.turn = THREE.MathUtils.clamp(legacy.head.rotation.y, -.85,.85);
  const leftScreenSign = view === 'side' ? 1 : -1;
  for (const [side, suffix, sign] of [['Left','L',leftScreenSign],['Right','R',1]]) {
    const upper=coord(side+'Arm'), elbow=coord(side+'ForeArm'), hand=coord(side+'Hand');
    if (upper && elbow && hand) {
      const [a,b]=poseAngles(upper,elbow,hand,sign);
      pose['a'+suffix]=[a+pose.lean*sign,b,0];
      const distance=Math.hypot(hand[0]-upper[0],hand[1]-upper[1]);
      pose['st'+suffix]=Math.min(1.13,Math.max(.75,distance/(.415*S)));
      pose['h'+suffix]=Math.abs(a) > 1.1 ? 'open' : 'fist';
    }
    const thigh=coord(side+'UpLeg'), knee=coord(side+'Leg'), ankle=coord(side+'Foot');
    if (thigh && knee && ankle) {
      const [a,b]=poseAngles(thigh,knee,ankle,sign);
      pose['l'+suffix]=[a,b,0,0];
    }
  }
}

export function updateStyxCharacters(scene, camera, seconds, tod='day', mood=0) {
  const actors=cast.get(scene);
  if (!actors?.size) return;
  camera.layers.enable(3);
  setFaceLight(tod,mood,getStyxFaceKey(scene) ?? new THREE.Vector3(...LOOK_LIGHT[tod].sunOff));
  const frame=Math.round(seconds*30), cameraPosition=camera.getWorldPosition(new THREE.Vector3());
  const diagnostics = new URLSearchParams(globalThis.location?.search).has("styxdebug") ? [] : null;
  for (const actor of actors) {
    let scale=1, overridePose;
    const {legacy, person, slot, cache}=actor;
    let renderPerson=person;
    if (legacy) {
      legacy.root.traverse(hideMesh);
      slot.visible=legacy.root.visible;
      if (!slot.visible) continue;
      legacy.root.updateMatrixWorld(true);
      const position=legacy.root.getWorldPosition(new THREE.Vector3());
      const rootScale=legacy.root.getWorldScale(new THREE.Vector3());
      const facing=legacy.root.getWorldDirection(new THREE.Vector3());
      person.p=position.toArray();
      const cameraYaw=Math.atan2(cameraPosition.x-position.x,cameraPosition.z-position.z);
      Object.assign(person,viewFor(Math.atan2(facing.x,facing.z),cameraYaw));
      person.expr=styxExpression(legacy.styxMood ?? legacy.faceMesh?.material.map?.userData?.styxMood);
      person.act='idle';
      scale=rootScale.x*1.21;
      overridePose=(pose, view)=>projectBones(legacy,pose,view);
    } else {
      if (person.staging) renderPerson={...person,p:placeStyxRoot(person.p,person.staging)};
      if (person.hands) overridePose=pose=>applyStyxHands(pose,person.hands);
    }
    if (!slot.parent) scene.add(slot);
    let poseSnapshot;
    const poseInput=diagnostics ? (pose,view)=>{
      overridePose?.(pose,view);
      poseSnapshot={view,pose};
    } : overridePose;
    const visual=withCardTree(cache,()=>Character({c:renderPerson,f:frame,cam:cameraPosition,vel:actor.velocity,overridePose:poseInput,scale}));
    if (diagnostics) diagnostics.push({who:person.who,p:person.p,meshes:cache.meshes.length,inView:slot.visible,pose:poseSnapshot});
    if (visual.parent!==slot) {
      slot.clear();
      slot.add(visual);
    }
    for (const [prop,name] of actor.attachments ?? []) {
      visual.getObjectByName(name).add(prop);
    }
  }
  if (diagnostics) console.info("Styx cast",JSON.stringify(diagnostics));
}
