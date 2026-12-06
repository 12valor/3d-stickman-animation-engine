import * as T from 'three';
import { makeExterior } from './exterior.js';
import { makeCast } from './cast.js';
import { buildInteriors } from './interiors.js';
import { makeUpgradeProps } from './upgrade-props.mjs';
import { getProductionFrame, validateProduction } from '../production/timeline.mjs';
import { constrainCameraDistance, frameSubject, sampleCameraMovement } from '../production/camera.mjs';
import { drawEffects } from '../production/vfx.mjs';
import { drawCaption } from '../production/captions.mjs';
import { samplePerformance } from '../production/acting.mjs';

const response = await fetch(new URL('./upgrade.json', import.meta.url));
if (!response.ok) throw new Error('Unable to load the TUP production timeline');
const plan = await response.json();
const validated = validateProduction(plan);
if (!validated.ok) throw new Error(JSON.stringify(validated.errors));

const params = new URLSearchParams(location.search);
const width = Number(params.get('w')) || 540;
const height = Number(params.get('h')) || 960;
const preview = width <= 540 || params.get('animatic') === '1';
const renderer = new T.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
renderer.setSize(width, height);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(45, width / height, .045, 130);
scene.fog = new T.FogExp2(0xa9cdda, .023);
const sun = new T.DirectionalLight(0xffe3b2, 2.6);
sun.position.set(-4.5, 8, 7);
sun.castShadow = true;
const shadowSize = preview ? 1024 : 2048;
sun.shadow.mapSize.set(shadowSize, shadowSize);
Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 8, bottom: -8});
sun.shadow.normalBias = .025;
const hemi = new T.HemisphereLight(0xe5f5ff, 0x8a746a, 1.5);
const bounce = new T.DirectionalLight(0xa6cbff, .72);
bounce.position.set(4, 3, -4);
const fill = new T.DirectionalLight(0xffeddb, .56);
fill.position.set(4, 3, 8);
const reveal = new T.PointLight(0xffd791, 0, 2.15, 2);
reveal.position.set(.22, 1.68, .71);
scene.add(sun, hemi, bounce, fill, reveal);

const exterior = makeExterior();
scene.add(exterior.root);
const interiors = buildInteriors(scene, {showBoard: false, showCalendar: false, showPapers: false});
const props = makeUpgradeProps(scene, plan);
const cast = await makeCast(scene, width, height);

const output = document.createElement('canvas');
output.width = width;
output.height = height;
output.setAttribute('aria-label', 'TUP-Visayas: Still Monday fictional 3D short');
document.body.appendChild(output);
const ctx = output.getContext('2d');
const font = new FontFace('TupUpgradeCaption', 'url(../film/Inter-Black.otf)', {weight: '800'});
document.fonts.add(await font.load());
const background = {
  campus: new T.Color(0xa8cede),
  classroom: new T.Color(0x929790),
  study: new T.Color(0x303950),
};
const sunlight = new T.Color(0xffdfae);
const evening = new T.Color(0xb0c8ff);
const target = new T.Vector3(), initial = new T.Vector3(), extra = new T.Vector3();
const offset = new T.Vector3(), forward = new T.Vector3(), right = new T.Vector3();
const screen = new T.Vector3();
const worldUp = new T.Vector3(0, 1, 0);

const subjects = {
  'university-gate': [5.0, 2.1, .2],
  freshman: [.62, .72, .13],
  blackboard: [1.11, .60, .03],
  papers: [.69, .54, .14],
  calculator: [.22, .34, .035],
  calendar: [.91, .94, .04],
};

function light(environment, hero, progress) {
  const outdoors = environment === 'campus';
  const study = environment === 'study';
  scene.background = background[environment];
  scene.fog.color.copy(scene.background);
  scene.fog.density = outdoors ? .023 : .009;
  sun.color.copy(study ? evening : sunlight);
  sun.intensity = outdoors ? 2.45 : study ? 1.45 : 2.15;
  hemi.intensity = outdoors ? 1.93 : study ? 1.16 : 1.62;
  fill.intensity = outdoors ? .26 : study ? .67 : .48;
  bounce.intensity = study ? .86 : .74;
  reveal.intensity = hero ? 3.4 * Math.sin(Math.PI * progress) ** 2 : 0;
}

function cameraFor(shot, event, progress) {
  const ease = T.MathUtils.smoothstep(progress, 0, 1);
  const {positions, targets, fov} = event;
  const movement = sampleCameraMovement(event.preset, progress, event.intensity);
  initial.fromArray(positions[0]).lerp(extra.fromArray(positions[1]), ease);
  target.fromArray(targets[0]).lerp(extra.fromArray(targets[1]), ease);
  forward.copy(target).sub(initial).normalize();
  right.crossVectors(forward, worldUp).normalize();
  initial.addScaledVector(right, movement.x)
    .addScaledVector(worldUp, movement.y)
    .addScaledVector(forward, -movement.z);
  camera.fov = fov + movement.fov;
  const [span, tall, deep] = subjects[shot.attention];
  const bounds = frameSubject({
    width: span, height: tall, depth: deep, aspect: camera.aspect,
    near: camera.near, fov: camera.fov, fill: .88,
  });
  offset.copy(initial).sub(target);
  const distance = constrainCameraDistance(offset.length(), {minimum: bounds.distance});
  camera.position.copy(target).add(offset.setLength(distance.distance));
  camera.up.copy(worldUp);
  camera.lookAt(target);
  camera.rotateZ(movement.roll);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

function projectTarget(id) {
  if (id === 'freshman') cast.student.head.getWorldPosition(screen);
  else if (id === 'calendar') props.calendar.getWorldPosition(screen);
  else if (id === 'calculator') cast.calculator.getWorldPosition(screen);
  else if (id === 'pencil') cast.pencil.getWorldPosition(screen);
  else if (id === 'blackboard') props.board.getWorldPosition(screen);
  else screen.set(0, 1.19, .78);
  screen.project(camera);
  return [(screen.x + 1) / 2, (1 - screen.y) / 2];
}

function drawFrame(frame) {
  const {shot, tracks} = getProductionFrame(plan, frame);
  const progress = (frame - shot.start) / Math.max(1, shot.end - shot.start - 1);
  const motion = tracks.animation[0];
  const poseTime = T.MathUtils.lerp(motion.clock[0], motion.clock[1], progress);
  exterior.root.visible = shot.environment === 'campus';
  if (exterior.root.visible) exterior.update(poseTime);
  interiors(poseTime, motion.stage);
  cast.update(poseTime, motion.stage);
  if (motion.preset === 'shield') {
    const reaction = samplePerformance(motion.performance, frame);
    const tension = T.MathUtils.smoothstep(progress, .15, .64);
    const pressure = T.MathUtils.clamp(tension + Math.abs(reaction?.lean ?? 0), 0, 1);
    const reach = T.MathUtils.clamp(.27 + .56 * tension + (reaction?.reach ?? 0), 0, 1);
    cast.shield(frame / plan.fps, pressure, reach);
  }
  props.update(frame, shot, progress);
  light(shot.environment, shot.id === 'calculator', progress);
  cameraFor(shot, tracks.camera[0], progress);
  renderer.render(scene, camera);
  ctx.drawImage(renderer.domElement, 0, 0);
  drawEffects(ctx, tracks.vfx, frame, {width, height, resolveTarget: projectTarget});
  const [x, y] = projectTarget(shot.attention);
  drawCaption(ctx, tracks.captions[0], frame, {
    width, height, font: 'TupUpgradeCaption', style: 'word-outline',
    avoid: {x: x - .19, y: y - .1, width: .38, height: .20},
  });
}

window.DUR = plan.duration;
window.frame = seconds => {
  const frame = T.MathUtils.clamp(Math.round(seconds * plan.fps), 0, validated.totalFrames - 1);
  drawFrame(frame);
  return output.toDataURL('image/jpeg', .94);
};
drawFrame(0);
window.ready = true;
