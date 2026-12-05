import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Each section specifies x, center height, half-width and half-height.
export function makeCroc() {
  const root = new T.Group();
  const pieces = [];
  const olive = '#657044', shell = '#485437', ochre = '#aa9d70';
  const vec = (x,y,z) => new T.Vector3(x,y,z);
  function part(geom, color, pos, scale, quat) {
    geom = geom.index ? geom.toNonIndexed() : geom;
    if (scale) geom.scale(...scale);
    if (quat) geom.applyQuaternion(quat);
    if (pos) geom.translate(...pos);
    const rgb = new T.Color(color), colors = [];
    for (let i=0; i<geom.attributes.position.count; i++) colors.push(rgb.r,rgb.g,rgb.b);
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geom.deleteAttribute('uv');
    pieces.push(geom);
  }
  function oval(p,s,c) { part(new T.SphereGeometry(1,12,8),c,p,s); }
  function link(a,b,r1,r2,c) {
    const start=vec(...a), end=vec(...b), axis=end.clone().sub(start);
    const rot=new T.Quaternion().setFromUnitVectors(vec(0,1,0),axis.clone().normalize());
    part(new T.CylinderGeometry(r2,r1,axis.length(),9),c,start.lerp(end,.5).toArray(),null,rot);
  }
  function loft(rows, color, power=.8) {
    const points=[], indices=[], n=24;
    for (const [x,y,w,h] of rows) {
      for (let j=0;j<n;j++) {
        const a=j*2*Math.PI/n, round=v=>Math.sign(v)*Math.pow(Math.abs(v),power);
        points.push(x,y+h*round(Math.cos(a)),w*round(Math.sin(a)));
      }
    }
    for(let i=0;i<rows.length-1;i++) for(let j=0;j<n;j++) {
      const a=i*n+j,b=i*n+(j+1)%n;
      indices.push(a,b,a+n,b,b+n,a+n);
    }
    for(let j=1;j<n-1;j++) indices.push(0,j+1,j,(rows.length-1)*n,(rows.length-1)*n+j,(rows.length-1)*n+j+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setIndex(indices); g.computeVertexNormals(); part(g,color);
  }
  const trunk=[[-3.085,.18,.004,.006],[-2.9,.21,.045,.07],[-2.55,.25,.092,.135],[-2.1,.31,.14,.19],[-1.65,.36,.21,.24],[-1.2,.4,.31,.27],[-.85,.43,.445,.32],[-.42,.46,.55,.36],[.15,.47,.57,.38],[.62,.47,.50,.34],[1.02,.5,.4,.29],[1.4,.55,.35,.25],[1.67,.57,.31,.19]];
  loft(trunk,olive);
  const skull=[[1.27,.58,.29,.18],[1.48,.62,.38,.205],[1.76,.64,.37,.17],[1.96,.605,.315,.135],[2.2,.58,.23,.105],[2.48,.565,.183,.093],[2.72,.56,.157,.085],[2.89,.58,.177,.105],[3.015,.57,.155,.085],[3.085,.535,.05,.031]];
  loft(skull,'#748056',.62);
  const jaw=skull.map(([x,y,w,h])=>[x-.014,y-h-.041,w*.978,.053]);
  loft(jaw,ochre,.65);
  const seam=skull.map(([x,y,w,h])=>[x-.007,y-h+.012,w*.995,.023]);
  loft(seam,'#3a3929',.56);
  function sample(rows,x) {
    const i=rows.findIndex(r=>r[0]>=x);
    if(i<=0) return rows[i===0?0:rows.length-1];
    const u=(x-rows[i-1][0])/(rows[i][0]-rows[i-1][0]);
    return rows[i].map((v,k)=>T.MathUtils.lerp(rows[i-1][k],v,u));
  }
  // Sloping osteoderms grow in pairs along the tail and four rows across the saddle.
  for(let i=0;i<30;i++) {
    const x=-2.86+i*.147,[,y,w,h]=sample(trunk,x);
    for(const f of (x< -1.22?[-.37,.37]:[-.67,-.25,.25,.67])) {
      const z=w*f, top=y+h*Math.sqrt(1-f*f);
      const size=Math.min(1,w*3.1);
      oval([x,top-.017*size,z],[.104*size,.041*size,.072*size],shell);
      link([x+.027*size,top,z],[x-.073*size,top+.075*size,z],.056*size,.007*size,'#596644');
    }
  }
  for(const side of [-1,1]) {
    for(let i=0;i<16;i++) {
      const x=1.98+i*.064,[,y,w,h]=sample(skull,x);
      const len=i===4||i===11?.061:.034;
      link([x,y-h+.024,side*w*.96],[x+.005,y-h+.024-len,side*w*.98],.016,.002,'#eee3b6');
      if(i%2===1) link([x+.018,y-h-.037,side*w*.98],[x+.021,y-h+.004,side*w],.011,.001,'#d3c69d');
    }
    oval([1.74,.739,side*.244],[.225,.127,.148],shell);
    oval([1.77,.78,side*.294],[.091,.076,.094],'#dbab45');
    oval([1.8,.782,side*.379],[.015,.052,.009],'#231e14');
    oval([1.813,.807,side*.384],[.012,.013,.007],'#fff2b8');
    link([1.62,.82,side*.289],[1.87,.825,side*.293],.055,.039,'#667450');
    link([1.85,.80,side*.255],[2.17,.659,side*.177],.068,.025,olive);
    oval([2.945,.651,side*.087],[.065,.032,.049],shell);
    oval([2.96,.676,side*.087],[.029,.009,.02],'#292e22');
    for(let j=0;j<12;j++) {
      const x=1.9+j*.091,[,y,w,h]=sample(skull,x);
      oval([x,y+.013,side*w*.995],[.016,.011,.007],'#4d573a');
    }
    for(let row=0;row<3;row++) for(let i=0;i<23;i++) {
      const x=-1.67+i*.132+row*.026,[,y,w,h]=sample(trunk,x);
      const f=.17+row*.235;
      oval([x,y+h*f,side*w*Math.pow(1-Math.pow(f,2/.8),.4)],[.067,.022,.014],(i+row)%4===0?'#888959':'#737e52');
    }
    for(const [hip,knee,heel] of [
      [[.89,.45,.33],[.69,.257,.665],[.94,.083,.739]],
      [[-.70,.44,.37],[-.46,.255,.68],[-.856,.097,.776]]
    ]) {
      const mirror=p=>[p[0],p[1],side*p[2]];
      const a=mirror(hip),b=mirror(knee),c=mirror(heel);
      link(a,b,.153,.103,olive); oval(b,[.103,.102,.103],olive);
      link(b,c,.104,.065,olive);
      oval(c,[.131,.064,.092],shell);
      for(let j=0;j<(hip[0]>0?5:4);j++) {
        const ang=-.62+j*.39, end=mirror([heel[0]+.19*Math.cos(ang),.018,heel[2]+.22*Math.sin(ang)]);
        link(c,end,.033,.013,shell);
        link(end,[end[0]+.047,end[1]-.014,end[2]+side*.022*Math.sin(ang)],.014,.001,ochre);
      }
    }
  }
  const geo=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.81}));
  mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  const positions=geo.attributes.position,normals=geo.attributes.normal;
  const base=positions.array.slice(), restNormals=normals.array.slice();
  const moving=[];
  for(let i=0;i<positions.count;i++) if(base[i*3]<-.92) moving.push(i);
  geo.computeBoundingSphere();geo.boundingSphere.radius+=.45;
  return {root,animate(t,energy=.45) {
    const amp=.028+.19*T.MathUtils.clamp(energy,0,1);
    for(const i of moving) {
      const j=i*3,x=base[j],z=base[j+2],u=(-.92-x)/2.165;
      const phase=t*1.65-2.7*u, angle=amp*u*u*Math.sin(phase);
      const c=Math.cos(angle),s=Math.sin(angle),dx=x+.92;
      positions.array[j]=-.92+c*dx-s*z;positions.array[j+2]=s*dx+c*z;
      normals.array[j]=c*restNormals[j]-s*restNormals[j+2];normals.array[j+2]=s*restNormals[j]+c*restNormals[j+2];
    }
    positions.needsUpdate=true;normals.needsUpdate=true;
  }};
}
