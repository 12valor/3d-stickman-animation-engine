import * as THREE from 'three';
import {ballisticPoint,windPoint} from './effect-motion.mjs';

function unit(index) {
  const value=Math.sin(index*73.39+17.41)*43758.5453;
  return value-Math.floor(value);
}

export function makeStyxEffects(scene,{count=26}={}) {
  const debris=new THREE.InstancedMesh(new THREE.SphereGeometry(.041,6,5),
    new THREE.MeshBasicMaterial({color:'#ffc078'}),count);
  const vertices=new Float32Array(count*6);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3));
  const wind=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#82e9ef',transparent:true,opacity:.76}));
  debris.frustumCulled=false;
  wind.frustumCulled=false;
  debris.layers.set(3);
  wind.layers.set(3);
  scene.add(debris,wind);
  const mark=new THREE.Object3D();
  return {
    update(frame,{burst,flow}={}) {
      debris.visible=Boolean(burst && frame>=burst.frame && frame<burst.frame+28);
      wind.visible=Boolean(flow && frame>=flow.frame && frame<flow.end);
      if(debris.visible) {
        const t=(frame-burst.frame)/30;
        for(let i=0;i<count;i++) {
          const velocity=[(unit(i+77)-.5)*3,1.15+unit(i+16)*2.2,(unit(i+35)-.5)*2];
          mark.position.fromArray(ballisticPoint(burst.origin,velocity,6.4,t));
          mark.scale.setScalar((.5+unit(i))*(1-t/(28/30)));
          mark.updateMatrix();
          debris.setMatrixAt(i,mark.matrix);
        }
        debris.instanceMatrix.needsUpdate=true;
      }
      if(wind.visible) {
        for(let i=0;i<count;i++) {
          const u=((frame-flow.frame)*.022+i*.237)%1;
          const origin=[flow.origin[0]+(i%5-2)*.14,flow.origin[1]+(i%3-1)*.076,flow.origin[2]];
          vertices.set(windPoint(origin,u,flow.blocked),i*6);
          vertices.set(windPoint(origin,Math.max(0,u-.085),flow.blocked),i*6+3);
        }
        geometry.attributes.position.needsUpdate=true;
      }
    },
    dispose() {
      debris.removeFromParent();
      wind.removeFromParent();
      debris.geometry.dispose();
      debris.material.dispose();
      geometry.dispose();
      wind.material.dispose();
      debris.dispose();
    },
  };
}
