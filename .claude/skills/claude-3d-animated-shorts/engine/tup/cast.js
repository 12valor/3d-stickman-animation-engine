import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeStickRig } from '../stickrig.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = THREE.MathUtils.lerp;
const clamp = (n) => THREE.MathUtils.clamp(n, 0, 1);
const ease = (start, end, n) => THREE.MathUtils.smoothstep(n, start, end);
const TWO_PI = Math.PI * 2;
const SKIN = '#ba7d52';
const INK = '#291914';

const uniform = {
  rick: true, headR: 0.3, headShape: 'rround', flatHead: true,
  headFwd: 0.42, headLift: 0.72, inkPx: 4.5, headCol: SKIN,
  armCol: SKIN, mitten: SKIN, legCol: '#231f24', shoeCol: '#181719',
  bodyW: 0.82, flatCloth: true, roundBottom: true, limbK: 0.72, noodle: true,
  details: ['polo'], jacket: '#f3efe5', jacket2: '#dedbd3',
  collarCol: '#fff8e9', logoCol: '#8c333c', face: () => {},
};

function capsule(color, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function rounded(w, h, d, radius, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function pencilModel() {
  const pencil = new THREE.Group();
  const cylinder = (r, height, color, y, tipRadius = r) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(tipRadius, r, height, 8), capsule(color));
    mesh.position.y = y;
    mesh.castShadow = true;
    pencil.add(mesh);
  };
  cylinder(0.010, 0.165, '#ffc24e', 0);
  cylinder(0.010, 0.026, '#c58f55', 0.095, 0.002);
  cylinder(0.0038, 0.011, '#332929', 0.111, 0);
  cylinder(0.011, 0.019, '#bbb2a5', -0.090);
  cylinder(0.010, 0.016, '#cf6e65', -0.105);
  return pencil;
}

function makeCalculator() {
  const calculator = new THREE.Group();
  const dark = capsule('#262930');
  const inset = capsule('#41434a');
  const button = capsule('#222329');
  const functionKey = capsule('#5d6064');
  const enter = capsule('#b05b48');
  calculator.add(rounded(0.196, 0.336, 0.035, 0.015, dark));
  calculator.add(rounded(0.175, 0.310, 0.006, 0.011, inset, 0, 0, 0.017));
  calculator.add(rounded(0.151, 0.070, 0.006, 0.005, dark, 0, 0.104, 0.022));
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 150;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.136, 0.057),
    new THREE.MeshBasicMaterial({ map: texture }));
  display.position.set(0, 0.102, 0.027);
  calculator.add(display);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const material = row < 2 ? functionKey : col === 3 && row > 2 ? enter : button;
      calculator.add(rounded(0.030, 0.024, 0.009, 0.004, material,
        -0.059 + col * 0.039, 0.039 - row * 0.034, 0.026));
    }
  }
  const legends = document.createElement('canvas');
  legends.width = 384;
  legends.height = 450;
  const g = legends.getContext('2d');
  g.fillStyle = '#e8e6df';
  g.font = 'bold 25px Arial';
  g.textAlign = 'center';
  const keys = ['sin', 'cos', 'tan', 'AC', 'x²', '√', 'π', '÷', '7', '8', '9', '×',
    '4', '5', '6', '−', '1', '2', '3', '='];
  keys.forEach((key, i) => g.fillText(key, 53 + (i % 4) * 92, 43 + Math.floor(i / 4) * 81));
  const legendTexture = new THREE.CanvasTexture(legends);
  legendTexture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.164, 0.189),
    new THREE.MeshBasicMaterial({ map: legendTexture, transparent: true, depthWrite: false }));
  label.position.set(0, -0.039, 0.032);
  calculator.add(label);
  let shown;
  const readout = (number) => {
    if (number === shown) return;
    shown = number;
    ctx.fillStyle = '#aaba8b';
    ctx.fillRect(0, 0, 384, 150);
    ctx.fillStyle = '#293a31';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('DEG', 15, 29);
    ctx.font = 'bold 76px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(number, 365, 120);
    ctx.textAlign = 'left';
    texture.needsUpdate = true;
  };
  readout('0');
  return { calculator, readout };
}

function addHair(character, color, part) {
  const hair = capsule(color, 0.88);
  const cap = new THREE.SphereGeometry(0.31, 48, 18, 0, TWO_PI, 0, 1.32);
  const position = cap.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const phi = Math.atan2(x, z);
    const front = (1 + Math.cos(phi)) * 0.5;
    const width = 1.63 - 0.69 * Math.pow(front, 2.8) + 0.12 * Math.sin(phi * 3 + part) * front ** 4;
    const a = Math.acos(THREE.MathUtils.clamp(position.getY(i) / 0.31, -1, 1)) * width / 1.32;
    position.setXYZ(i, Math.sin(phi) * Math.sin(a) * 0.329, Math.cos(a) * 0.329,
      Math.cos(phi) * Math.sin(a) * 0.317 - 0.006);
  }
  cap.computeVertexNormals();
  const shell = new THREE.Mesh(cap, hair);
  shell.castShadow = true;
  character.head.add(shell);
  const features = new THREE.Group();
  character.head.add(features);
  const strands = [
    [-0.100, 0.277, 0.131, 0.145, 0.057, 0.122, 0.47],
    [-0.035, 0.295, 0.097, 0.142, 0.054, 0.136, 0.18],
    [0.075, 0.276, 0.115, 0.136, 0.044, 0.130, -0.40],
  ].map(([x, y, z, w, h, d, roll], i) => {
    const strand = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12), hair);
    strand.position.set(x, y, z);
    strand.scale.set(w, h, d);
    strand.rotation.set(-0.42, -0.28, roll);
    strand.castShadow = true;
    features.add(strand);
    return { strand, roll, y, prominence: 0.035 - i * 0.006 };
  });
  return (mess, time) => strands.forEach(({ strand, roll, y, prominence }, i) => {
    strand.position.y = y + prominence * mess;
    strand.rotation.z = roll + (i - 1) * 0.42 * mess + 0.045 * mess * Math.sin(time * 10 + i);
  });
}

function backpack(character, rig) {
  const pack = new THREE.Group();
  const matte = capsule('#262e35');
  const strap = capsule('#343e47');
  const seam = capsule('#151e24');
  const metal = capsule('#c69460', 0.42);
  pack.add(rounded(0.370, 0.448, 0.244, 0.075, matte, 0, 0.244, -0.239));
  pack.add(rounded(0.294, 0.185, 0.072, 0.043, strap, 0, 0.153, -0.360));
  pack.add(rounded(0.253, 0.016, 0.013, 0.003, seam, 0, 0.201, -0.396));
  pack.add(rounded(0.028, 0.014, 0.019, 0.003, metal, -0.094, 0.194, -0.402));
  for (const side of [-1, 1]) {
    const points = [[0.16, 0.42, -0.27], [0.16, 0.47, -0.06], [0.157, 0.421, 0.115],
      [0.148, 0.270, 0.157], [0.182, 0.102, 0.087], [0.158, 0.055, -0.20]]
      .map(([x, y, z]) => V(x * side, y, z));
    const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 22, 0.022, 8), strap);
    pack.add(band);
    pack.add(rounded(0.039, 0.046, 0.022, 0.008, metal, side * 0.15, 0.258, 0.171));
  }
  pack.position.copy(rig.wp(character.bone('Hips')));
  character.bone('Spine1').attach(pack);
  return pack;
}

function face(rig, options) {
  const { smile = 0, look = 0, tilt = 0, open = 0.8, panic = 0, tired = 0, cheeks = false } = options;
  return rig.faceTex((g) => {
    g.translate(0, -38);
    const ellipse = (x, y, rx, ry, color, angle = 0) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, y, rx, ry, angle, 0, TWO_PI);
      g.fill();
    };
    for (const side of [-1, 1]) {
      const x = side * 123;
      const y = side * tilt * 18;
      if (tired) {
        ellipse(x + side * 5, y + 34, 72, 36, 'rgba(82,40,46,0.26)', side * 0.12);
        ellipse(x, y + 31, 57, 23, 'rgba(65,39,52,0.29)');
      }
      ellipse(x, y, 57 + panic * 10, 60 * open, '#fffaf0');
      ellipse(x + look * 24, y + (tired ? -3 : 3), 22 - panic * 6,
        Math.max(4, Math.min(25, 51 * open)), INK);
      if (open > 0.43) ellipse(x + look * 24 - 6, y - 8, 5.5, 5.5, '#fff7ef');
      g.strokeStyle = INK;
      g.lineWidth = 19;
      g.beginPath();
      g.moveTo(x - 48, y - 66 - panic * 33 - side * (tilt * 22 + tired * 9));
      g.quadraticCurveTo(x, y - 89 - panic * 42 + tired * 15,
        x + 48, y - 66 - panic * 33 + side * (tilt * 22 + tired * 9));
      g.stroke();
      if (cheeks) ellipse(x * 1.62, y + 70, 35, 13, 'rgba(152,57,45,0.25)');
    }
    g.strokeStyle = INK;
    g.lineWidth = 16;
    g.beginPath();
    if (panic > 0.4) {
      ellipse(0, 160, 33 + panic * 21, 58 + panic * 20, INK);
      ellipse(1, 192, 28, 10, '#a64d49');
    } else if (smile > 0.5) {
      g.moveTo(-99, 119);
      g.quadraticCurveTo(8, 154, 99, 115);
      g.quadraticCurveTo(58, 221, -20, 199);
      g.quadraticCurveTo(-74, 194, -99, 119);
      g.fillStyle = INK;
      g.fill();
      g.beginPath();
      g.moveTo(-80, 130);
      g.quadraticCurveTo(2, 151, 79, 128);
      g.quadraticCurveTo(26, 174, -69, 154);
      g.closePath();
      g.fillStyle = '#fff6eb';
      g.fill();
    } else {
      g.moveTo(-50, 149 + tilt * 10);
      g.quadraticCurveTo(0, 149 + smile * 57 - tired * 17, 50, 149 - tilt * 10);
      g.stroke();
    }
  });
}

export async function makeCast(scene, w, h) {
  const rig = await makeStickRig(scene, '/assets/rigs/Xbot.glb');
  rig.setInkRes(w, h);
  const student = rig.build(uniform);
  const styleHair = addHair(student, '#201b1b', 0.8);
  const bag = backpack(student, rig);
  const teacher = rig.build({
    ...uniform, jacket: '#82938b', jacket2: '#4c655c', collarCol: '#d9dfcd',
    logoCol: '#68453b', details: ['polo', 'tie'], tieCol: '#604245',
    headCol: '#d59164', armCol: '#d59164', mitten: '#d59164',
  });
  addHair(teacher, '#42362f', -1);
  // Wider-set half-rim glasses are distinct from the freshman's face.
  const glasses = new THREE.MeshBasicMaterial({ color: '#372b25' });
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.007, 8, 32), glasses);
    lens.position.set(side * 0.101, 0.004, 0.286);
    lens.scale.set(1, 0.73, 1);
    lens.rotation.y = side * 0.32;
    teacher.head.add(lens);
  }
  teacher.head.add(rounded(0.095, 0.011, 0.007, 0.003, glasses, 0, 0.009, 0.302));

  const extras = [
    { jacket: '#c0aa82', jacket2: '#9d825c', headCol: '#a46c50', hair: '#372928', x: 2.34, z: 1.91, dir: -1, speed: 0.46, scale: 0.88 },
    { jacket: '#5a6b6b', jacket2: '#415757', headCol: '#d29670', hair: '#232023', x: -3.00, z: 2.13, dir: 1, speed: 0.40, scale: 0.86 },
  ].map((description) => {
    const character = rig.build({ ...uniform, ...description, armCol: description.headCol,
      mitten: description.headCol, details: ['polo'], collarCol: description.jacket2, logoCol: description.jacket2 });
    addHair(character, description.hair, description.dir);
    character.root.scale.setScalar(description.scale);
    return { ...description, character };
  });
  const moods = {
    grin: face(rig, { smile: 1, cheeks: true, open: 0.63 }),
    grinBlink: face(rig, { smile: 1, cheeks: true, open: 0.10 }),
    calm: face(rig, { smile: 0.32, open: 0.60 }),
    confusion: face(rig, { smile: -0.24, tilt: 0.9, look: -0.40 }),
    wide: face(rig, { panic: 0.67, open: 1.20, look: -0.13 }),
    stress: face(rig, { tilt: 0.55, smile: -0.56, open: 0.60 }),
    tired: face(rig, { tired: 1, open: 0.28, smile: -0.30 }),
    tender: face(rig, { tired: 1, open: 0.18, smile: 0.42, cheeks: true }),
    glance: face(rig, { tired: 1, open: 0.64, look: 0.90, smile: -0.21 }),
    horror: face(rig, { tired: 1, panic: 1, open: 1.3 }),
    impact: face(rig, { tired: 1, open: 0.10, smile: -0.35 }),
  };
  const show = (char, mood) => { char.faceMesh.material.map = moods[mood]; };
  show(teacher, 'calm');
  extras.forEach(({ character }) => show(character, 'calm'));
  const pencil = pencilModel();
  const chalk = rounded(0.016, 0.016, 0.076, 0.005, capsule('#f4e7be'));
  const { calculator, readout } = makeCalculator();
  scene.add(pencil, chalk, calculator);
  const hand = (char, side, target, hint = V(side === 'Left' ? 0.7 : -0.7, -0.55, -0.12)) =>
    rig.limb(char, side + 'Arm', side + 'ForeArm', side + 'Hand', target, hint);

  function seated(t, torsoTilt, headTilt, headYaw, headRoll, char = student) {
    rig.reset(char, 'idle', 0.4);
    const hips = char.bone('Hips');
    const breath = 0.006 * Math.sin(t * 4) * (1 - ease(14.1, 14.48, t));
    const hip = char.root.localToWorld(V(0, 0.640 + breath, -0.07));
    hips.position.copy(hips.parent.worldToLocal(hip));
    for (const side of ['Left', 'Right']) {
      const sign = side === 'Left' ? 1 : -1;
      const footTarget = char.root.localToWorld(V(0.13 * sign, 0.094, 0.421 + 0.06 * sign));
      rig.limb(char, side + 'UpLeg', side + 'Leg', side + 'Foot', footTarget, V(sign * 0.08, 0, 1));
      const foot = char.bone(side + 'Foot');
      const toe = char.bone(side + 'ToeBase');
      const ankle = rig.wp(foot);
      rig.aim(foot, toe, ankle.add(V(0, -0.40, 1)));
    }
    rig.rotWorld(char.bone('Spine'), V(1, 0, 0), torsoTilt);
    char.head.rotation.set(headTilt, headYaw, headRoll);
  }

  function positionPencil(wrist, tip) {
    const direction = tip.clone().sub(wrist).normalize();
    pencil.position.copy(tip).addScaledVector(direction, -0.115);
    pencil.quaternion.setFromUnitVectors(V(0, 1, 0), direction);
  }

  function update(t, stage) {
    teacher.root.visible = stage === 1;
    chalk.visible = stage === 1 && t < 4.88;
    calculator.visible = stage >= 2;
    pencil.visible = stage === 1 || stage === 2 || (stage === 4 && t >= 14.3);
    bag.visible = stage === 0;
    styleHair(stage < 2 ? 0 : ease(7.3, 9.55, t), t);
    extras.forEach(({ character, x, z, dir, speed }, i) => {
      character.root.visible = stage === 0 || (stage === 1 && i === 0);
      if (stage === 0) {
        character.root.position.set(x + t * dir * speed, 0, z - 0.18 * t);
        character.root.rotation.y = Math.atan2(dir * speed, -0.18);
        character.head.rotation.y = dir * 0.20;
        rig.clipAt(character, 'walk', t * 0.64 + i * 0.38);
      } else if (character.root.visible) {
        character.root.position.set(1.65, 0, -2.08);
        character.root.rotation.y = -0.12;
        seated(t, 0.20, 0.21, -0.18 + 0.22 * Math.sin(t * 1.9), -0.06, character);
        hand(character, 'Left', V(1.84, 0.86, -1.62));
        hand(character, 'Right', V(1.47, 0.86, -1.61));
      }
      rig.updateLimbs(character);
    });
    if (stage !== 0) {
      student.root.position.set(0, 0, 0);
      student.root.rotation.y = 0;
    }
    if (stage === 0) {
      student.root.position.set(mix(-1.8, 1.4, t / 3), 0, 3);
      student.root.rotation.y = 1.09 + 0.28 * ease(2.15, 3, t);
      rig.clipAt(student, 'walk', 0.10 + t * 1.12);
      student.head.rotation.set(-0.10 + 0.065 * Math.sin(t * 9), -0.49, -0.09 * Math.sin(t * 5));
      const grab = ease(0.60, 0.94, t) * (1 - ease(1.42, 1.78, t));
      const natural = rig.wp(student.bone('RightHand'));
      const strap = student.root.localToWorld(V(-0.15, 1.32 + 0.034 * Math.sin(t * 19), 0.20));
      hand(student, 'Right', natural.lerp(strap, grab), V(-0.6, -0.45, 0.1));
      show(student, t > 1.76 && t < 1.86 ? 'grinBlink' : 'grin');
    } else if (stage === 1) {
      const dread = ease(4.58, 4.95, t);
      seated(t, 0.035 - 0.15 * dread, 0.08 * dread, mix(-0.36, -0.10, dread), -0.06);
      show(student, t < 4.36 ? 'calm' : t < 4.88 ? 'confusion' : 'wide');
      const hold = V(-0.23 - 0.11 * dread, 1.103 + 0.055 * dread, 0.34);
      hand(student, 'Right', hold);
      hand(student, 'Left', V(0.23 + dread * 0.04, 0.942 + 0.17 * dread, 0.43 - 0.10 * dread));
      if (t < 5.04) {
        positionPencil(hold, hold.clone().add(V(0.065, -0.101, 0.087)));
      } else {
        const fall = t - 5.04;
        const impact = 0.255;
        const bounce = Math.max(0, Math.sin(clamp((fall - impact) / 0.15) * Math.PI)) * 0.027;
        pencil.position.set(mix(-0.30, -0.22, ease(0, 0.42, fall)),
          Math.max(0.894, 1.146 - Math.min(fall, impact) ** 2 * 3.9) + bounce,
          mix(0.402, 0.58, ease(0, 0.42, fall)));
        pencil.rotation.set(mix(-0.28, Math.PI / 2, ease(0, 0.32, fall)),
          0, mix(0.63, -0.08, ease(0, 0.38, fall)));
      }

      teacher.root.position.set(-1.8, 0, -3.09);
      teacher.root.rotation.y = mix(2.87, 1.57, ease(4.68, 5.24, t));
      rig.reset(teacher, 'idle', t * 0.65);
      const writing = 1 - ease(4.72, 5.04, t);
      const chalkTip = V(mix(-1.55, -1.23, clamp((t - 3.02) / 1.72))
        + 0.027 * Math.sin((t - 3) * 56), 1.60 + 0.026 * Math.sin((t - 3) * 37), -3.46);
      const boardHand = chalkTip.clone().add(V(-0.018, -0.012, 0.082));
      hand(teacher, 'Right', V(-1.48, 1.2, -2.91).lerp(boardHand, writing), V(0.75, -0.65, 0.22));
      hand(teacher, 'Left', V(-1.93, 0.99, -2.96));
      teacher.head.rotation.set(0.03, mix(0.24, -0.53, ease(4.63, 5.40, t)), -0.07);
      const grip = rig.wp(teacher.bone('RightHand'));
      chalk.position.copy(chalkTip).lerp(grip, 0.5);
      chalk.quaternion.setFromUnitVectors(V(0, 0, 1), grip.sub(chalkTip).normalize());
    } else if (stage === 2) {
      const lean = 0.25 + 0.055 * Math.sin(t * 9);
      seated(t, lean, 0.24 + 0.08 * Math.sin(t * 8), 0.06, 0.065 * Math.sin(t * 9));
      show(student, t < 8.77 ? 'stress' : 'tired');
      const page = ease(7.51, 7.69, t) * (1 - ease(7.77, 8.00, t));
      const buttons = ease(7.86, 8.07, t);
      const press = buttons * Math.pow(0.5 + 0.5 * Math.cos((t - 8.18) * TWO_PI / 0.30), 5);
      const point = V(-0.15 + 0.063 * Math.sin(t * 25), 0.906, 0.62 + 0.026 * Math.sin(t * 16));
      const wrist = point.clone().add(V(-0.043, 0.084, -0.073));
      hand(student, 'Right', wrist.clone().lerp(V(-0.26, 0.99, 0.37), buttons));
      hand(student, 'Left', V(0.22 - 0.17 * page, 0.952 + 0.23 * page, 0.516 + 0.117 * page)
        .lerp(V(0.35, 1.006 - 0.049 * press, 0.515 + 0.075 * press), buttons));
      if (buttons < 0.78) positionPencil(wrist, point);
      else {
        pencil.position.set(-0.25, 0.895, 0.575);
        pencil.rotation.set(Math.PI / 2, 0, -0.27);
      }
      calculator.position.set(0.32, 0.912 - 0.005 * press, 0.56);
      calculator.rotation.set(-Math.PI / 2, 0, -0.14);
      readout(t < 8.14 ? '0' : t < 8.43 ? '3' : t < 8.73 ? '3.0' : '3.00');
    } else {
      const hug = ease(9.40, 10.92, t) * (1 - ease(12.15, 12.89, t));
      const reach = ease(9.05, 9.40, t) * (1 - hug) * (1 - ease(11.98, 12.42, t));
      const glance = ease(12.03, 12.32, t) * (1 - ease(13.15, 13.49, t));
      const freeze = ease(13.45, 13.58, t);
      const fall = ease(14.16, 14.48, t);
      const rebound = Math.max(0, Math.sin((t - 14.48) * 26))
        * Math.exp(-Math.max(0, t - 14.48) * 15);
      const slam = fall * (1 - 0.032 * rebound);
      seated(t, 0.20 - 0.08 * hug - 0.22 * freeze + 0.717 * slam,
        0.32 - hug * 0.19 - 0.40 * glance - 0.24 * freeze + 0.04 * fall,
        1.18 * glance - 0.10 * hug + 0.14 * fall, 0.19 * hug - 0.09 * glance + 0.49 * fall);
      show(student, fall > 0.96 ? 'impact' : freeze > 0.29 ? 'horror'
        : glance > 0.12 ? 'glance' : hug > 0.77 ? 'tender' : 'tired');
      calculator.position.set(mix(0.32, 0.018, hug), 0.912 + hug * 0.248, mix(0.56, 0.34, hug));
      calculator.rotation.set(mix(-Math.PI / 2, 0.10, hug), 0.15 * hug, mix(-0.14, 0.20, hug));
      readout('3.00');
      hand(student, 'Left', V(0.24, 0.939 + 0.11 * freeze, 0.45 + 0.24 * slam)
        .lerp(V(0.405, 0.949, 0.51), reach).lerp(calcGrip(0.092, -0.043, -0.016), hug));
      hand(student, 'Right', V(-0.24, 0.952 + 0.14 * freeze, 0.41 + 0.26 * slam)
        .lerp(V(0.207, 0.945, 0.47), reach * 0.61).lerp(calcGrip(-0.091, -0.061, -0.017), hug));
      pencil.position.set(-0.25 + fall * 0.040, 0.896, 0.575 + fall * 0.07);
      pencil.rotation.set(Math.PI / 2, 0, -0.27 + fall * 0.32);
    }
    rig.updateLimbs(student);
    rig.updateLimbs(teacher);
  }
  const calcGrip = (x, y, z) => V(x, y, z).applyEuler(calculator.rotation).add(calculator.position);

  function shield(t, pressure, hold) {
    seated(t, 0.11 + 0.54 * pressure, -0.15 + 0.28 * pressure,
      0.16 * Math.sin(t * 9), -0.12 - 0.24 * pressure);
    show(student, pressure > 0.66 && Math.sin(t * 11) < -0.2 ? 'impact' : 'horror');
    for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
      const reach = hold * (0.95 + 0.05 * Math.sin(t * 12 + sign));
      hand(student, side, V(sign * (0.24 + 0.06 * reach), 0.98 + 0.48 * reach - 0.13 * pressure,
        0.43 - 0.16 * reach), V(sign * .7, -.12, .09));
    }
    calculator.visible = false;
    pencil.visible = false;
    rig.updateLimbs(student);
  }

  return { update, student, teacher, calculator, pencil, shield };
}
