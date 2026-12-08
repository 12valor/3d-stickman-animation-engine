import * as THREE from 'three';

/**
 * Calibrated environment lighting presets (natural daylight, warm interior, railway hall).
 * Replaces flat oversaturated cyan skies with balanced atmospheric palettes.
 */
export const ENVIRONMENT_LIGHTING = {
  daylight: {
    skyTop: '#4e93cc',
    skyMid: '#8ec4e8',
    skyHorizon: '#e5f1f8',
    fog: '#d8eaf5',
    fogDensity: 0.0062,
    sunColor: '#fff0d2',
    sunIntensity: 2.75,
    sunPos: [14, 20, 14],
    hemiSky: '#d4ecff',
    hemiGround: '#8c8375',
    hemiIntensity: 1.55,
    ambientIntensity: 0.58,
    rimColor: '#fff3d6',
    rimIntensity: 0.95,
  },
  'golden-dream': {
    skyTop: '#d89a42',
    skyMid: '#f2c46d',
    skyHorizon: '#fce8b8',
    fog: '#f7dca0',
    fogDensity: 0.0065,
    sunColor: '#ffe09e',
    sunIntensity: 3.0,
    sunPos: [10, 16, 12],
    hemiSky: '#fff0c8',
    hemiGround: '#9c7c52',
    hemiIntensity: 1.6,
    ambientIntensity: 0.65,
    rimColor: '#ffeaad',
    rimIntensity: 1.1,
  },
  'grand-interior': {
    skyTop: '#3e2719',
    skyMid: '#4f3320',
    skyHorizon: '#634128',
    fog: '#4a2f1d',
    fogDensity: 0.0065,
    sunColor: '#ffe4b5',
    sunIntensity: 2.35,
    sunPos: [4, 9, 6],
    hemiSky: '#ffebd0',
    hemiGround: '#6b4932',
    hemiIntensity: 1.45,
    ambientIntensity: 0.78,
    rimColor: '#ffe6bd',
    rimIntensity: 0.9,
  },
  'station-hall': {
    skyTop: '#649cc7',
    skyMid: '#9fc5de',
    skyHorizon: '#e2edf3',
    fog: '#d5e4ed',
    fogDensity: 0.0068,
    sunColor: '#ffefd4',
    sunIntensity: 2.65,
    sunPos: [12, 16, 12],
    hemiSky: '#d8ecf8',
    hemiGround: '#7e7971',
    hemiIntensity: 1.55,
    ambientIntensity: 0.62,
    rimColor: '#fff0d6',
    rimIntensity: 0.95,
  },
};

/** Apply a calibrated lighting & atmospheric fog preset to a Three.js scene. */
export function applyEnvironmentLighting(scene, lights, presetName = 'daylight', skyDome = null) {
  const p = ENVIRONMENT_LIGHTING[presetName];
  if (!p) throw new Error('Unknown environment lighting preset: ' + presetName);
  scene.background = new THREE.Color(p.skyMid);
  if (scene.fog) {
    scene.fog.color.set(p.fog);
    scene.fog.density = p.fogDensity;
  } else {
    scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);
  }
  if (lights?.sun) {
    lights.sun.color.set(p.sunColor);
    lights.sun.intensity = p.sunIntensity;
    lights.sun.position.set(...p.sunPos);
  }
  if (lights?.sky) {
    lights.sky.color.set(p.hemiSky);
    lights.sky.groundColor.set(p.hemiGround);
    lights.sky.intensity = p.hemiIntensity;
  }
  if (lights?.ambient) lights.ambient.intensity = p.ambientIntensity;
  if (lights?.rim) {
    lights.rim.color.set(p.rimColor);
    lights.rim.intensity = p.rimIntensity;
  }
  if (skyDome) skyDome.setColors(p.skyTop, p.skyMid, p.skyHorizon);
  return p;
}

/**
 * Deterministic staggered activity phase helper so background crowds, foliage,
 * clouds, and birds never animate in robotic unison.
 */
export function staggeredActivity(t, seed = 0, speed = 1) {
  const phase = t * speed + seed * 2.399963229728653; // golden-angle offset
  const cycle = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
  return {
    phase,
    cycle,
    wave: Math.sin(phase),
    bob: Math.abs(Math.sin(phase)),
  };
}

/**
 * Natural stylized sky dome with smooth zenith-to-horizon atmospheric gradient,
 * drifting soft clouds, and subtle distant flying birds.
 */
export function createSkyDome(scene, { radius = 115, cloudCount = 12, birdCount = 6 } = {}) {
  const root = new THREE.Group();
  root.name = 'EnvironmentSkyDome';
  scene.add(root);

  const geo = new THREE.SphereGeometry(radius, 24, 16);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const domeMesh = new THREE.Mesh(geo, domeMat);
  root.add(domeMesh);

  function setColors(topHex, midHex, horizonHex) {
    const cTop = new THREE.Color(topHex);
    const cMid = new THREE.Color(midHex);
    const cHor = new THREE.Color(horizonHex);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const ny = THREE.MathUtils.clamp(pos.getY(i) / radius, 0, 1);
      if (ny < 0.28) tmp.lerpColors(cHor, cMid, ny / 0.28);
      else tmp.lerpColors(cMid, cTop, (ny - 0.28) / 0.72);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.attributes.color.needsUpdate = true;
  }
  setColors(
    ENVIRONMENT_LIGHTING.daylight.skyTop,
    ENVIRONMENT_LIGHTING.daylight.skyMid,
    ENVIRONMENT_LIGHTING.daylight.skyHorizon
  );

  // Soft stylized layered clouds drifting slowly across the sky
  const cloudGeo = new THREE.SphereGeometry(1, 12, 10);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.96,
    metalness: 0,
    emissive: '#f5f8fc',
    emissiveIntensity: 0.35,
    fog: false,
  });
  const clouds = [];
  for (let i = 0; i < cloudCount; i++) {
    const cg = new THREE.Group();
    const angle = (i / cloudCount) * Math.PI * 2 + (i % 3) * 0.17;
    const dist = 48 + (i % 4) * 10;
    const y = 17 + (i % 5) * 3.8;
    const s = 2.0 + (i % 3) * 0.9;
    const puffs = [
      [0, 0, 0, s * 1.45, s * 0.68, s * 0.85],
      [s * 0.95, -0.15, 0.2, s * 1.05, s * 0.56, s * 0.75],
      [-s * 0.92, -0.18, -0.15, s * 1.0, s * 0.54, s * 0.7],
      [s * 0.35, 0.38, -0.1, s * 0.88, s * 0.52, s * 0.72],
    ];
    for (const [px, py, pz, sx, sy, sz] of puffs) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      cg.add(m);
    }
    root.add(cg);
    clouds.push({ g: cg, angle, dist, y, speed: 0.008 + (i % 4) * 0.0025 });
  }

  // Subtle distant flying birds (simple V-wing silhouettes)
  const wingGeo = new THREE.BoxGeometry(0.42, 0.035, 0.14);
  const birdMat = new THREE.MeshBasicMaterial({ color: '#334155', fog: false });
  const birds = [];
  for (let i = 0; i < birdCount; i++) {
    const bg = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, birdMat);
    wL.position.x = -0.19;
    const wR = new THREE.Mesh(wingGeo, birdMat);
    wR.position.x = 0.19;
    bg.add(wL, wR);
    root.add(bg);
    birds.push({
      g: bg,
      wL,
      wR,
      seed: i + 1,
      baseX: -22 + i * 8,
      baseY: 12.5 + (i % 3) * 2.8,
      baseZ: -26 - (i % 4) * 6,
      speed: 1.55 + (i % 3) * 0.4,
    });
  }

  function update(t, visible = true) {
    root.visible = visible;
    if (!visible) return;
    for (const c of clouds) {
      const a = c.angle + t * c.speed;
      c.g.position.set(Math.sin(a) * c.dist, c.y, Math.cos(a) * c.dist);
      c.g.lookAt(0, c.y, 0);
    }
    for (const b of birds) {
      const st = staggeredActivity(t, b.seed, 5.2);
      const x = ((b.baseX + t * b.speed + 35) % 70) - 35;
      b.g.position.set(x, b.baseY + Math.sin(t * 0.9 + b.seed) * 0.65, b.baseZ);
      const flap = st.wave * 0.42;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    }
  }

  return { root, setColors, update };
}

// Shared primitive geometries for instanced/repeated environment props
const SHARED = {
  trunkGeo: new THREE.CylinderGeometry(0.14, 0.22, 1.9, 10),
  leafGeo: new THREE.SphereGeometry(1, 12, 10),
  potGeo: new THREE.CylinderGeometry(0.28, 0.2, 0.36, 12),
  boxGeo: new THREE.BoxGeometry(1, 1, 1),
  wheelGeo: new THREE.TorusGeometry(0.32, 0.028, 8, 18),
};

/** Stylized Parisian boulevard tree with wind-animated foliage canopy. */
export function createSwayingTree(parent, x, z, { scale = 1, seed = 0, foliageHex = '#4b8644', accentHex = '#5fa154' } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  parent.add(g);

  const bark = new THREE.MeshStandardMaterial({ color: '#6b472d', roughness: 0.9 });
  const leafA = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.85 });
  const leafB = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.82 });
  const grate = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.72, metalness: 0.35 });

  // Parisian iron tree grate at base
  const gr = new THREE.Mesh(SHARED.boxGeo, grate);
  gr.scale.set(1.05, 0.04, 1.05);
  gr.position.y = 0.02;
  gr.receiveShadow = true;
  g.add(gr);

  const trunk = new THREE.Mesh(SHARED.trunkGeo, bark);
  trunk.position.y = 0.95;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const canopy = new THREE.Group();
  canopy.position.y = 1.95;
  g.add(canopy);
  const clusters = [
    [0, 0.55, 0, 1.05, 0.92, 1.05, leafA],
    [-0.58, 0.22, 0.32, 0.75, 0.68, 0.75, leafB],
    [0.56, 0.28, -0.22, 0.78, 0.7, 0.78, leafA],
    [0.12, 1.05, 0.14, 0.72, 0.66, 0.72, leafB],
    [-0.22, 0.18, -0.52, 0.68, 0.62, 0.68, leafA],
  ];
  for (const [cx, cy, cz, sx, sy, sz, mat] of clusters) {
    const m = new THREE.Mesh(SHARED.leafGeo, mat);
    m.position.set(cx, cy, cz);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    canopy.add(m);
  }

  return {
    group: g,
    update(t) {
      const st = staggeredActivity(t, seed, 1.35);
      canopy.rotation.z = st.wave * 0.045;
      canopy.rotation.x = Math.cos(st.phase * 0.7) * 0.025;
    },
  };
}

/** Decorative terracotta flowerpot with lush greenery and colorful blooms. */
export function createFlowerpot(parent, x, z, { scale = 1, flowerHex = '#e11d48', seed = 0 } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  parent.add(g);

  const potMat = new THREE.MeshStandardMaterial({ color: '#b45a3c', roughness: 0.8 });
  const bushMat = new THREE.MeshStandardMaterial({ color: '#3f7d3a', roughness: 0.85 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: flowerHex, roughness: 0.65 });

  const pot = new THREE.Mesh(SHARED.potGeo, potMat);
  pot.position.y = 0.18;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const top = new THREE.Group();
  top.position.y = 0.42;
  g.add(top);
  const bush = new THREE.Mesh(SHARED.leafGeo, bushMat);
  bush.scale.set(0.32, 0.28, 0.32);
  bush.castShadow = true;
  top.add(bush);
  for (const [fx, fy, fz] of [[-0.14, 0.18, 0.12], [0.14, 0.16, 0.1], [0.0, 0.24, -0.08], [-0.05, 0.14, 0.22], [0.16, 0.12, -0.14]]) {
    const fl = new THREE.Mesh(SHARED.leafGeo, flowerMat);
    fl.position.set(fx, fy, fz);
    fl.scale.setScalar(0.075);
    top.add(fl);
  }
  return {
    group: g,
    update(t) {
      top.rotation.z = staggeredActivity(t, seed, 1.8).wave * 0.04;
    },
  };
}

/** Classic Parisian wood-and-wrought-iron park bench. */
export function createParkBench(parent, x, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);

  const wood = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.78 });
  const iron = new THREE.MeshStandardMaterial({ color: '#1b3a2e', roughness: 0.48, metalness: 0.58 });

  // Seat & backrest wooden slats
  for (const [sy, sz, rx] of [[0.44, 0.12, 0], [0.44, -0.06, 0], [0.72, -0.22, -0.18], [0.9, -0.26, -0.18]]) {
    const slat = new THREE.Mesh(SHARED.boxGeo, wood);
    slat.scale.set(1.65, 0.06, 0.15);
    slat.position.set(0, sy, sz);
    slat.rotation.x = rx;
    slat.castShadow = true;
    slat.receiveShadow = true;
    g.add(slat);
  }
  // Iron side frames & legs
  for (const lx of [-0.72, 0.72]) {
    const legF = new THREE.Mesh(SHARED.boxGeo, iron);
    legF.scale.set(0.06, 0.52, 0.06);
    legF.position.set(lx, 0.26, 0.16);
    legF.castShadow = true;
    const legB = new THREE.Mesh(SHARED.boxGeo, iron);
    legB.scale.set(0.06, 0.92, 0.06);
    legB.position.set(lx, 0.46, -0.2);
    legB.castShadow = true;
    const arm = new THREE.Mesh(SHARED.boxGeo, iron);
    arm.scale.set(0.06, 0.05, 0.44);
    arm.position.set(lx, 0.58, -0.02);
    g.add(legF, legB, arm);
  }
  return g;
}

/** Decorative wrought-iron Parisian park railing/fence segment. */
export function createDecorativeFence(parent, x, z, length = 4.0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);

  const stone = new THREE.MeshStandardMaterial({ color: '#cfc5b4', roughness: 0.86 });
  const iron = new THREE.MeshStandardMaterial({ color: '#1b3a2e', roughness: 0.48, metalness: 0.62 });
  const gold = new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.32, metalness: 0.75 });

  const plinth = new THREE.Mesh(SHARED.boxGeo, stone);
  plinth.scale.set(length, 0.18, 0.22);
  plinth.position.y = 0.09;
  plinth.receiveShadow = true;
  g.add(plinth);

  const topRail = new THREE.Mesh(SHARED.boxGeo, iron);
  topRail.scale.set(length, 0.045, 0.05);
  topRail.position.y = 0.92;
  const botRail = new THREE.Mesh(SHARED.boxGeo, iron);
  botRail.scale.set(length, 0.04, 0.05);
  botRail.position.y = 0.26;
  g.add(topRail, botRail);

  const count = Math.max(3, Math.floor(length / 0.28));
  for (let i = 0; i <= count; i++) {
    const px = -length * 0.5 + (i / count) * length;
    const bar = new THREE.Mesh(SHARED.boxGeo, iron);
    bar.scale.set(0.032, 0.78, 0.032);
    bar.position.set(px, 0.58, 0);
    bar.castShadow = true;
    g.add(bar);
    if (i % 2 === 0) {
      const tip = new THREE.Mesh(SHARED.leafGeo, gold);
      tip.scale.set(0.03, 0.055, 0.03);
      tip.position.set(px, 0.98, 0);
      g.add(tip);
    }
  }
  return g;
}

/** 1920s vintage bicycle prop for sidewalks and café curb parking. */
export function createVintageBicycle(parent, x, z, ry = 0, frameHex = '#1d4ed8') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);

  const tire = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 });
  const frame = new THREE.MeshStandardMaterial({ color: frameHex, roughness: 0.4, metalness: 0.45 });
  const leather = new THREE.MeshStandardMaterial({ color: '#6b3a19', roughness: 0.7 });

  for (const wx of [-0.46, 0.46]) {
    const w = new THREE.Mesh(SHARED.wheelGeo, tire);
    w.position.set(wx, 0.34, 0);
    w.castShadow = true;
    g.add(w);
  }
  const barTop = new THREE.Mesh(SHARED.boxGeo, frame);
  barTop.scale.set(0.56, 0.04, 0.04);
  barTop.position.set(0.02, 0.64, 0);
  const barSeat = new THREE.Mesh(SHARED.boxGeo, frame);
  barSeat.scale.set(0.04, 0.46, 0.04);
  barSeat.position.set(-0.22, 0.55, 0);
  barSeat.rotation.z = 0.25;
  const fork = new THREE.Mesh(SHARED.boxGeo, frame);
  fork.scale.set(0.04, 0.58, 0.04);
  fork.position.set(0.36, 0.58, 0);
  fork.rotation.z = 0.22;
  const handle = new THREE.Mesh(SHARED.boxGeo, frame);
  handle.scale.set(0.05, 0.04, 0.42);
  handle.position.set(0.28, 0.86, 0);
  const seat = new THREE.Mesh(SHARED.boxGeo, leather);
  seat.scale.set(0.18, 0.06, 0.11);
  seat.position.set(-0.28, 0.78, 0);
  g.add(barTop, barSeat, fork, handle, seat);
  return g;
}

/** Gentle rising steam wisps above hot coffee/tea cups. */
export function createSteamWisps(parent, x, y, z, seed = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 });
    const m = new THREE.Mesh(SHARED.leafGeo, mat);
    g.add(m);
    puffs.push({ m, mat, i });
  }
  return {
    group: g,
    update(t) {
      for (const { m, mat, i } of puffs) {
        const ph = (t * 0.55 + seed * 0.37 + i / 3) % 1;
        m.position.set(Math.sin(ph * 5 + i) * 0.022, ph * 0.26, Math.cos(ph * 4) * 0.015);
        const sc = 0.02 + ph * 0.032;
        m.scale.set(sc, sc * 1.25, sc);
        mat.opacity = Math.sin(ph * Math.PI) * 0.45;
      }
    },
  };
}
