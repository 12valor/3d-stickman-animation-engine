import * as T from 'three';
import {makeExterior} from './exterior.js';
import {makeCast} from './cast.js';
import {buildInteriors} from './interiors.js';

const query=new URLSearchParams(location.search);
const width=Number(query.get('w'))||540, height=Number(query.get('h'))||960;
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setSize(width,height);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,width/height,.05,135);
scene.fog=new T.FogExp2(0xa8c9ce,.025);
const hemi=new T.HemisphereLight(0xe2f4ff,0x8a7469,1.5);scene.add(hemi);
const sun=new T.DirectionalLight(0xffe5ba,2.6);sun.position.set(-4.5,8,7);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-9,right:9,top:8,bottom:-8});
sun.shadow.normalBias=.026;scene.add(sun);
const bounce=new T.DirectionalLight(0xa3c8ff,.92);bounce.position.set(4,3,-4);scene.add(bounce);
const faceFill=new T.DirectionalLight(0xffedda,.55);faceFill.position.set(4,3,8);scene.add(faceFill);
const exterior=await makeExterior();
scene.add(exterior.root);
const interior=buildInteriors(scene), {update: updateCast}=await makeCast(scene,width,height);
const output=document.createElement('canvas');output.width=width;output.height=height;
document.body.appendChild(output);
const ctx=output.getContext('2d');
const captionFont=new FontFace('TupCaption','url(/film/Inter-Black.otf)');
document.fonts.add(await captionFont.load());
const cues=await fetch('./cues.json').then(r=>r.ok?r.json():[]);
const clamp=x=>T.MathUtils.clamp(x,0,1);
const smooth=(start,end,t)=>T.MathUtils.smoothstep(t,start,end);
const outside=new T.Color(0xa7d1df), inside=new T.Color(0x77776f), evening=new T.Color(0x252e4b);
const white=new T.Color(0xffe5ba), moon=new T.Color(0x9eb8f5);

function aim(initial,final,targetStart,targetEnd,k,fov){
  const vector=(a,b)=>a.map((v,i)=>T.MathUtils.lerp(v,b[i],k));
  camera.position.fromArray(vector(initial,final));
  camera.lookAt(...vector(targetStart,targetEnd));
  camera.fov=fov;
  camera.updateProjectionMatrix();
}
function captions(t){
  const cue=cues.find(c=>t>=c.start&&t<c.end);
  if(!cue)return;
  ctx.save();ctx.scale(width/1080,height/1920);
  ctx.font='92px TupCaption';
  ctx.textAlign='center';
  ctx.lineJoin='round';
  ctx.lineWidth=15;
  ctx.strokeStyle='#080808';
  ctx.strokeText(cue.text,540,1550,820);
  ctx.fillStyle='#ffffff';
  ctx.fillText(cue.text,540,1550,820);
  ctx.restore();
}
function shot(t,stage){
  if(stage===0){
    const k=.28*t/3+.72*smooth(.52,2.94,t);
    aim([-.95,2.48,14.4],[3.34,1.95,8.6],[-.25,2,0],[1.10,1.56,2.14],k,T.MathUtils.lerp(71,47,k));
  }else if(stage===1){
    if(t<4.70) aim([1.52,2.42,3.45],[-.18,2.22,2.93],[-1.37,1.99,-2.92],[-1.44,1.88,-2.82],(t-3)/1.7,44);
    else aim([1.03,1.73,3.06],[.43,1.46,2.58],[0,1.30,.13],[0,1.31,.13],(t-4.70)/1.3,42);
  }else if(stage===2){
    aim([2.52,2.60,4.12],[1.22,2.15,3.90],[0,1.32,-.30],[0,1.25,0],(t-6)/3,48);
  }else if(stage===3){
    aim([1.22,2.15,3.90],[.62,1.69,2.57],[0,1.25,0],[0,1.26,.12],(t-9)/3,48);
  }else if(t<13.40){
    const k=smooth(12.12,13.12,t);
    aim([.62,1.69,2.57],[1.24,1.70,1.43],[0,1.26,.12],[1.08,1.68,-.75],k,48-9*k);
  }else{
    const k=clamp((t-13.40)/1.60);
    aim([.83,1.64,2.62],[.50,1.51,2.85],[0,1.32,.16],[0,1.10,.28],k,42+5*k);
  }
}
window.DUR=15;
window.frame=t=>{
  const stage=Math.min(4,Math.floor(t/3)), night=smooth(6.25,8.90,t);
  exterior.root.visible=stage===0;
  if(stage===0) exterior.update(t);
  interior(t,stage);updateCast(t,stage);
  scene.background=(stage===0?outside:inside.clone().lerp(evening,night));
  scene.fog.color.copy(scene.background);
  scene.fog.density=stage===0?.023:.010;
  hemi.intensity=stage===0?1.95:T.MathUtils.lerp(1.65,1.06,night);
  faceFill.intensity=stage===0?.20:T.MathUtils.lerp(.47,.66,night);
  sun.intensity=stage===0?2.45:T.MathUtils.lerp(2.2,.74,night);
  sun.color.copy(white).lerp(moon,night);
  shot(t,stage);
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0);
  captions(t);
  return output.toDataURL('image/jpeg',.94);
};
window.ready=true;
