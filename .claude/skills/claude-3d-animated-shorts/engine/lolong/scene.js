import * as T from 'three';
import { makeCroc } from './croc.js';
import { makeCast } from './cast.js';
import { buildWorld } from './world.js';

const params = new URLSearchParams(location.search), w = +params.get('w') || 540, h = +params.get('h') || 960;
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setSize(w, h);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new T.Scene();
scene.background = new T.Color(0xffcf9f);
scene.fog = new T.FogExp2(0x95b5a1, .024);
scene.add(new T.HemisphereLight(0xffe9c7, 0x788d82, 1.3));
const sun = new T.DirectionalLight(0xffdda3, 2.35);
sun.position.set(-5, 9, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.normalBias = .024;
scene.add(sun);
const rim = new T.DirectionalLight(0xc9ead8, 1.6);
rim.position.set(2, 4, -5);
scene.add(rim);

const world = buildWorld(scene), croc = makeCroc();
scene.add(croc.root);
const cast = await makeCast(scene, w, h);
const camera = new T.PerspectiveCamera(37, w / h, .05, 150);

const output = document.createElement('canvas');
output.width = w; output.height = h;
document.body.appendChild(output);
const ctx = output.getContext('2d');
const outgoing = document.createElement('canvas');
outgoing.width = w;
outgoing.height = h;
const outgoingContext = outgoing.getContext('2d');

for (const [name, file] of [['Title', 'Anton.ttf'], ['Words', 'Inter-Black.otf']]) {
  const font = new FontFace(name, 'url(/film/' + file + ')');
  await font.load();
  document.fonts.add(font);
}
const cues = await fetch('./cues.json').then(r => r.ok ? r.json() : []);
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;
const vec = (a, b, u) => a.map((v, i) => mix(v, b[i], u));

function cameraPose(t, shot) {
  const u = t - shot * 3;
  const progress = u / 3;
  const push = .25 * progress + .75 * ease((u - .65) / 2.05);
  const tracks = [
    [[5.85, 1.65, 4.95], [2.65, .72, 1.65], [2.05, .82, .55], [.82, .10, 0], push, mix(44, 40, push)],
    [[5.15, 2.95, 11.4], [4.45, 2.60, 10.65], [2.65, .78, .35], [2.58, .72, .25], progress, 48],
    [[4.6, 5.4, 11.4], [.55, 6.7, 13.7], [.55, .60, -.75], [.35, .52, -.75], .55 * progress + .45 * ease(u / 1.65), 48],
    [[.35, 6.3, 12.9], [-2.8, 8.05, 12.15], [.30, .45, 0], [-.24, .35, .05], progress, 47],
    [[6.45, 1.05, 5.2], [5.6, .85, 4.35], [1.95, .95, 0], [2.05, .90, 0], progress, 45],
  ];
  const [start, end, aimStart, aimEnd, amount, fov] = tracks[shot];
  return { position: vec(start, end, amount), aim: vec(aimStart, aimEnd, amount), fov };
}
function line(x, y, str, size, font, color = 'white', align = 'left', stroke = null, strokeW = 0) {
  ctx.font = size + 'px ' + font;
  ctx.textAlign = align;
  if (stroke && strokeW) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function shade(top, height, alpha, down) {
  const g = ctx.createLinearGradient(0, top, 0, top + height);
  g.addColorStop(down ? 0 : 1, 'rgba(9,26,24,' + alpha + ')');
  g.addColorStop(down ? 1 : 0, 'rgba(9,26,24,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, 1080, height);
}
function project(x, y, z) {
  const p = new T.Vector3(x, y, z).project(camera);
  return [(p.x + 1) * 540, (1 - p.y) * 960];
}

// Extend measuring tape from tail tip (-3.085) to snout tip (+3.085) with witness guides.
function tape(u) {
  const p = clamp((u - 1.02) / .86);
  if (!p) return;
  const tailTip = project(-3.085, .18, 0);
  const snoutTip = project(3.085, .535, 0);
  const a = project(-3.085, .03, 1.04);
  const b = project(mix(-3.085, 3.085, p), .03, 1.04);

  // Witness lines connecting exact tail & snout endpoints to the tape.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,222,118,.92)';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(...tailTip); ctx.lineTo(...a); ctx.stroke();
  if (p > .92) {
    ctx.globalAlpha = clamp((p - .92) / .08);
    ctx.beginPath(); ctx.moveTo(...snoutTip); ctx.lineTo(...b); ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(...a);
  ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  ctx.fillStyle = '#242923';
  ctx.fillRect(-3, -10, length + 6, 22);
  ctx.fillStyle = '#f5ca5c';
  ctx.fillRect(0, -8, length, 18);
  ctx.fillStyle = '#3b3325';
  for (let i = 0; i < length; i += 10) ctx.fillRect(i, -8, 2.5, i % 50 === 0 ? 13 : 6);
  // Crisp end-caps at tail start and moving tape tip.
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(-3, -13, 6, 28);
  ctx.fillRect(length - 3, -13, 6, 28);
  ctx.restore();
}

function overlay(t, s, u) {
  ctx.save();
  ctx.scale(w / 1080, h / 1920);
  // Draw scrims BEFORE all text so the animated-reconstruction label stays crisp on Shot 4.
  if (s === 4) {
    const a = ease(u / .32);
    shade(0, 960, .65 + .25 * a, true);
  } else {
    shade(0, 440, .65, true);
  }
  shade(1330, 590, .68, false);

  ctx.fillStyle = '#efc968';
  ctx.fillRect(64, 101, 54, 7);
  line(64, 158, 'BUNAWAN  /  PHILIPPINES', 32, 'Words', '#fff3dc', 'left', 'rgba(9,26,24,.75)', 4);
  line(64, 198, '2011     ·     ANIMATED RECONSTRUCTION', 22, 'Words', '#efe8cf', 'left', 'rgba(9,26,24,.75)', 4);

  if (s === 3) {
    tape(u);
    const showLen = u >= 1.68;
    ctx.fillStyle = 'rgba(13,38,35,.94)';
    ctx.strokeStyle = 'rgba(239,201,104,.45)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(170, 296, 740, 294, 22); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efc968';
    ctx.fillRect(512, 336, 56, 5);
    line(540, 396, showLen ? 'TOTAL LENGTH' : 'WEIGHBRIDGE', 36, 'Words', '#fff1d9', 'center');
    line(540, 542, showLen ? '6.17 METERS' : '1,075 KG', 118, 'Title', '#ffda76', 'center');
  }
  if (s === 4) {
    ctx.globalAlpha = ease(u / .32);
    ctx.translate(0, 22 * Math.exp(-Math.max(0, u) * 5));
    ctx.shadowColor = 'rgba(8,22,18,.9)';
    ctx.shadowBlur = 18;
    line(540, 476, 'LOLONG', 198, 'Title', '#fff2ce', 'center', 'rgba(11,29,25,.9)', 12);
    line(540, 550, "WORLD'S LARGEST CROCODILE", 48, 'Words', '#ffffff', 'center', 'rgba(11,29,25,.9)', 8);
    line(540, 612, 'EVER IN CAPTIVITY', 48, 'Words', '#ffe07d', 'center', 'rgba(11,29,25,.9)', 8);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.translate(0, -22 * Math.exp(-Math.max(0, u) * 5));
  }

  const cap = cues.find(c => t >= c.start && t < c.end);
  if (cap) {
    ctx.font = '55px Words';
    const words = cap.text.split(/\s+/);
    const rows = [''];
    for (const word of words) {
      const i = rows.length - 1, n = (rows[i] + ' ' + word).trim();
      if (rows[i] && ctx.measureText(n).width > 840) rows.push(word);
      else rows[i] = n;
    }
    const y = 1510;
    for (let i = 0; i < rows.length; i++) {
      const txt = rows[i], ww = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(14,31,30,.88)';
      ctx.beginPath(); ctx.roundRect((1080 - ww) / 2 - 23, y + i * 70 - 54, ww + 46, 69, 15); ctx.fill();
      line(540, y + i * 70, txt, 55, 'Words', '#fff9e9', 'center');
    }
  }
  ctx.restore();
}

function renderShot(t, s, animal) {
  const u = t - s * 3;
  world(t, s, u);
  croc.root.position.set(animal.x, animal.y, 0);
  croc.animate(t, animal.energy);
  croc.root.updateMatrixWorld(true);
  cast(t, s, u, croc.root);
  renderer.render(scene, camera);
}

window.DUR = 15;
window.frame = t => {
  const shot = Math.min(4, Math.floor(t / 3));
  const nearestCut = Math.round(t / 3);
  const cutOffset = t - nearestCut * 3;
  const cameraTravel = nearestCut === 4 ? 1.10 : .90;
  const betweenShots = nearestCut > 0 && nearestCut < 5;
  if (betweenShots && Math.abs(cutOffset) < cameraTravel) {
    const from = cameraPose(t, nearestCut - 1), to = cameraPose(t, nearestCut);
    const blend = ease((cutOffset + cameraTravel) / (2 * cameraTravel));
    camera.position.fromArray(vec(from.position, to.position, blend));
    camera.lookAt(...vec(from.aim, to.aim, blend));
    camera.fov = mix(from.fov, to.fov, blend);
  } else {
    const pose = cameraPose(t, shot);
    camera.position.fromArray(pose.position);
    camera.lookAt(...pose.aim);
    camera.fov = pose.fov;
  }
  camera.updateProjectionMatrix();

  const haul = ease((t - 2.85) / 3.15);
  const animal = {
    x: -1.35 + 1.35 * haul + .12 * ease(t / 3) * (1 - haul),
    y: mix(-.96 + .23 * ease((t - .22) / 1.15), 0, haul),
    energy: mix(.22, .88, ease((t - 2.7) / .9) * (1 - ease((t - 5.4) / .8))),
  };
  const setOverlap = .16;
  if (betweenShots && Math.abs(cutOffset) < setOverlap) {
    // Keep the camera and crocodile aligned while changing the set dressing.
    const blend = ease((cutOffset + setOverlap) / (2 * setOverlap));
    renderShot(t, nearestCut - 1, animal);
    outgoingContext.drawImage(renderer.domElement, 0, 0);
    renderShot(t, nearestCut, animal);
    ctx.drawImage(outgoing, 0, 0);
    ctx.save();
    ctx.globalAlpha = blend;
    ctx.drawImage(renderer.domElement, 0, 0);
    ctx.restore();
  } else {
    renderShot(t, shot, animal);
    ctx.drawImage(renderer.domElement, 0, 0);
  }
  overlay(t, shot, t - shot * 3);
  return output.toDataURL('image/jpeg', .94);
};
window.ready = true;
