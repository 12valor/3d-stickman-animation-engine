import * as T from 'three';
const cache = new Map();
function material(color) {
  if (!cache.has(color)) cache.set(color, new T.MeshStandardMaterial({color, roughness:.84}));
  return cache.get(color);
}
function shape(parent, geometry, color, x, y, z) {
  const mesh = new T.Mesh(geometry, material(color));
  mesh.position.set(x,y,z); mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
const box = (p,x,y,z,w,h,d,c) => shape(p,new T.BoxGeometry(w,h,d),c,x,y,z);
const cylinder = (p,x,y,z,r,h,c) => shape(p,new T.CylinderGeometry(r,r,h,24),c,x,y,z);

function graphic(parent, x,y,z,w,h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width=1024; canvas.height=Math.round(1024*h/w);
  const context=canvas.getContext('2d');
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}));
  plane.position.set(x,y,z);parent.add(plane);
  return (...args) => { draw(context,canvas.width,canvas.height,...args);texture.needsUpdate=true; };
}
function desk(parent,x,z,w=1.55,d=.72) {
  box(parent,x,.855,z,w,.05,d,0xa36c43);
  for(const dx of [-w/2+.08,w/2-.08]) for(const dz of [-d/2+.08,d/2-.08]) box(parent,x+dx,.41,z+dz,.065,.82,.065,0x313e41);
  box(parent,x,.68,z-d/2+.05,w-.08,.14,.07,0x72553e);
}
function chair(parent,x,z) {
  for(const dx of [-.21,.21]) for(const dz of [-.20,.20]) box(parent,x+dx,.22,z+dz,.047,.44,.047,0x344449);
  box(parent,x,.45,z,.49,.055,.48,0x926248);
  box(parent,x,.72,z-.21,.49,.34,.058,0x926248);
}
function shell(root,wall,floor) {
  box(root,0,-.06,0,16,.12,16,floor);
  box(root,0,2.1,-3.65,15,4.2,.14,wall);
  box(root,-4.5,2.1,-.40,.15,4.2,6.4,wall);
  box(root,0,.15,-3.53,14,.24,.08,0x57605a);
}
export function buildInteriors(scene, {showBoard = true, showCalendar = true, showPapers = true} = {}) {
  const room=new T.Group(), study=new T.Group();scene.add(room,study);
  shell(room,0xc1c6a3,0x8b9180);
  const chalkboard=showBoard && graphic(room,-.85,2.22,-3.47,5.75,1.98,(ctx,w,h,t)=>{
    ctx.fillStyle='#234841';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#b58858';ctx.lineWidth=17;ctx.strokeRect(8,8,w-16,h-16);
    ctx.fillStyle='#b8d2ab';ctx.font='22px monospace';ctx.fillText('ENGINEERING MATHEMATICS  •  LECTURE 01',40,54);
    ctx.fillStyle='#e4e6cb';ctx.font='42px Georgia';
    ctx.fillText('ΣF = ma                 ∫ sin x dx = −cos x + C',48,127);
    ctx.fillText('τ = r × F                 ẍ + 2ζωₙẋ + ωₙ²x = 0',48,200);
    const equation='  ∂u/∂t + u·∇u = −∇p/ρ + ν∇²u';
    ctx.fillText(equation.slice(0,Math.floor(Math.max(0,Math.min(1,(t-3.17)/1.22))*equation.length)),48,274);
  });
  box(room,-.85,1.24,-3.39,5.75,.045,.18,0x866442);
  desk(room,0,.65);chair(room,0,-.16);
  for(const [x,z] of [[-1.65,.7],[1.65,.7],[-1.65,-1.42],[1.6,-1.42]]) { desk(room,x,z,1.28,.58);chair(room,x,z-.66); }
  for(let i=0;i<7;i++) box(room,2.7,1.4+.20*i,-3.50,1.3,.035,.06,0x667871);

  shell(study,0xa7a493,0x68645d); desk(study,0,.65,2.25,.94);chair(study,0,-.18);
  box(study,-1.25,2.25,-3.48,1.54,1.88,.18,0x443e43);
  const windowSky=box(study,-1.25,2.25,-3.36,1.39,1.69,.036,0x85b8c2);
  windowSky.material=windowSky.material.clone(); windowSky.material.emissive=new T.Color(0x5895ad);windowSky.material.emissiveIntensity=.35;
  for(const z of [-.11,.86]) box(study,-1.25,2.25+z,-3.31,1.46,.042,.055,0x534a47);
  box(study,-1.25,2.25,-3.31,.045,1.73,.06,0x534a47);
  box(study,-1.25,1.38,-3.23,1.66,.085,.35,0x5e5549);
  const stars=new T.Group();study.add(stars);
  for(const [i,x,y] of [[0,-1.72,2.91],[1,-.89,2.77],[2,-1.52,2.43],[3,-.78,2.97],[4,-1.14,2.59]]){
    const star=new T.Mesh(new T.CircleGeometry(.016+(i%2)*.009,8),new T.MeshBasicMaterial({color:0xdbe5d3,transparent:true}));
    star.position.set(x,y,-3.333);stars.add(star);
  }
  const clock=cylinder(study,-.08,2.64,-3.47,.30,.080,0x5a473e);clock.rotation.x=Math.PI/2;
  const clockFace=cylinder(study,-.08,2.64,-3.419,.265,.026,0xece3c8);clockFace.rotation.x=Math.PI/2;
  const hands=[];
  for(const [len,width] of [[.22,.019],[.145,.028]]) {
    const hub=new T.Group();hub.position.set(-.08,2.64,-3.39);study.add(hub);
    box(hub,0,len*.48,0,width,len,.012,0x533c32);hands.push(hub);
  }
  const calendar = new T.Group(); calendar.position.set(1.08, 1.68, -.75);study.add(calendar);
  calendar.visible=showCalendar;
  box(calendar,0,0,-.025,.91,.97,.05,0x534344);
  graphic(calendar,0,0,.004,.87,.93,(ctx,w,h)=>{
    ctx.fillStyle='#f3e6cc';ctx.fillRect(0,0,w,h);ctx.fillStyle='#9d403d';ctx.fillRect(0,0,w,220);
    ctx.fillStyle='#fff4dd';ctx.font='bold 83px sans-serif';ctx.textAlign='center';ctx.fillText('SEMESTER 1',w/2,146);
    ctx.fillStyle='#513333';ctx.font='bold 170px sans-serif';ctx.fillText('WEEK 1',w/2,555);
    ctx.fillStyle='#82574e';ctx.font='bold 100px sans-serif';ctx.fillText('M  T  W  T  F',w/2,834);
  })();
  const lamp=cylinder(study,.92,.9,.83,.14,.045,0x354653);
  box(study,.92,1.17,.88,.042,.52,.045,0x354653);
  const shade=shape(study,new T.ConeGeometry(.18,.19,24),0x355161,.92,1.43,.77);shade.rotation.z=-.48;
  const lampLight=new T.PointLight(0xffb272,0,3.7,2);lampLight.position.set(.84,1.39,.74);study.add(lampLight);
  const books=[], paper=[];
  box(study,-.08,.888,.75,.48,.016,.38,0x6e8b87);
  box(study,-.08,.899,.754,.44,.010,.34,0xf3e9d3);
  for(let i=0;i<6;i++) box(study,-.10,.905,.633+i*.046,.325,.0014,.003,0xa3ac9e);
  for(let i=0;i<13;i++) {
    const side=i%2===0?-1:1, level=Math.floor(i/2);
    const group=new T.Group(), x=side*(.78+.04*Math.sin(i)), z=.54+.08*Math.cos(i*2.3);
    study.add(group);
    box(group,0,0,0,.40,.047,.30,[0x944840,0x3a6870,0x697858,0xb28c59][i%4]);
    box(group,0,0,.024,.374,.027,.269,0xeee1c7);
    books.push({group,x,z,y:.904+level*.05,angle:.20*Math.sin(i*5.21)});
  }
  for(let i=0;i<6;i++) {
    const p=box(study,0,0,0,.29,.004,.36,0xf1e8cf);paper.push(p);
  }
  return function update(t,stage) {
    room.visible=stage===1;study.visible=stage>=2;
    if(stage===1 && chalkboard) chalkboard(t);
    if(stage<2) return;
    const dark=T.MathUtils.smoothstep(t,6.5,8.75);
    lampLight.intensity=dark*11.0;
    windowSky.material.color.set(0x85b8c2).lerp(new T.Color(0x24354e),dark);
    stars.children.forEach((star,i)=>{star.material.opacity=dark*(.63+.19*Math.sin(t*1.15+i));});
    hands[0].rotation.z=-.7-7.4*Math.min(3,t-6);
    hands[1].rotation.z=-1.0-1.9*Math.min(3,t-6);
    for(let i=0;i<books.length;i++) {
      const {group,x,y,z,angle}=books[i], p=(t-6.1-i*.188)*4.8, settle=T.MathUtils.clamp(p,0,1);
      group.visible=showPapers&&p>=0;group.position.set(x,y+.54*(1-settle)**2,z);
      group.rotation.set(.23*(1-settle),angle+.7*(1-settle),.3*(1-settle));
    }
    for(let i=0;i<paper.length;i++) {
      const p=paper[i], age=t-6.55-i*.27, k=T.MathUtils.clamp(age*2.8,0,1);
      p.visible=showPapers&&age>=0;p.position.set(-.24+i*.055,.889+i*.008+(1-k)**2*.31,.65);
      p.rotation.set(Math.sin(k*Math.PI)*1.2,i*.14,0);
    }
  };
}
