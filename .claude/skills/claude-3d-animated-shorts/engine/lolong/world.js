import * as T from 'three';

const mat = (c, flat = false) => new T.MeshStandardMaterial({ color: c, roughness: .78, flatShading: flat });
const mats = new Map();
function mesh(parent, geo, col, x, y, z) {
  if (!mats.has(col)) mats.set(col, mat(col));
  const m = new T.Mesh(geo, mats.get(col));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (p, x, y, z, w, h, d, c) => mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
const oval = (p, x, y, z, w, h, d, c) => {
  const m = mesh(p, new T.IcosahedronGeometry(1, 1), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
};
function rod(p, a, b, r1, r2, col) {
  const d = b.clone().sub(a);
  const m = mesh(p, new T.CylinderGeometry(r2, r1, d.length(), 7), col, 0, 0, 0);
  m.position.copy(a).lerp(b, .5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return m;
}
const V = (x, y, z) => new T.Vector3(x, y, z);
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Organic curving swamp shoreline x(z); water sits to the left, dry mud bank to the right.
export function shoreX(z) {
  return 1.75 + .55 * Math.sin(z * .48 + .6) + .30 * Math.cos(z * 1.15 - .4) + .14 * Math.sin(z * 2.1);
}

function makeTerrain(isSwamp) {
  const geo = new T.PlaneGeometry(96, 96, 110, 110);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const wetMud = new T.Color(0x524a36);
  const dryMud = new T.Color(0xa68e5e);
  const warmSand = new T.Color(0xb39b69);
  const moss = new T.Color(0x5c7747);
  const tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = .5 + .5 * Math.sin(x * .65 + z * .45) * Math.cos(z * .75 - x * .35);
    const r = Math.hypot(x, z);
    let y = 0;
    if (isSwamp) {
      const d = x - shoreX(z);
      const bankSlope = smooth(-1.25, .72, d);
      y = -.85 * (1 - bankSlope);
      const farRise = smooth(7.5, 16, r) * smooth(-.2, 1.5, d) * (.45 + .55 * n);
      y += farRise;
      const wetK = smooth(-.28, .0, y);
      const grassK = smooth(6.5, 13.5, r) * smooth(.5, 2.2, d);
      tmp.copy(wetMud).lerp(dryMud, wetK).lerp(warmSand, .22 * n * wetK).lerp(moss, grassK * .82);
    } else {
      const farRise = smooth(7.2, 16, r) * (.35 + .55 * n);
      y = farRise;
      const grassK = smooth(5.8, 12.5, r);
      tmp.copy(dryMud).lerp(warmSand, .24 * n).lerp(moss, grassK * .85);
    }
    pos.setY(i, y);
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 }));
  m.receiveShadow = true;
  return m;
}

export function buildWorld(scene) {
  let seed = 519;
  function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

  const swampBank = makeTerrain(true);
  const clearingBank = makeTerrain(false);
  scene.add(swampBank, clearingBank);

  // Water sits under the bank so its outer boundary never shows as a straight line.
  const waterGeo = new T.PlaneGeometry(70, 70, 120, 120);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new T.MeshStandardMaterial({ color: 0x358279, metalness: .2, roughness: .32, flatShading: true });
  const water = new T.Mesh(waterGeo, waterMat);
  water.position.set(-18, -.08, 0);
  water.receiveShadow = true;
  scene.add(water);
  const coords = waterGeo.attributes.position, baseline = coords.array.slice();

  const swampProps = new T.Group();
  scene.add(swampProps);
  // Floating lily pads in open swamp water (clear of Lolong's rising head at x~0.45, z~0).
  const padMat = mat(0x477d49, true);
  for (const [x, z, r] of [
    [-1.4, 2.2, .28], [-2.1, 1.5, .22], [-.6, 2.8, .25], [-2.6, -.9, .30],
    [-1.7, -1.8, .24], [-.4, -2.3, .27], [-3.2, .6, .26], [.6, 2.5, .21],
    [-3.5, 2.3, .29], [.2, -1.7, .22], [-2.2, 3.3, .25], [-4.2, -1.5, .31]
  ]) {
    const pad = new T.Mesh(new T.CylinderGeometry(r, r, .015, 11, 1, false, 0, Math.PI * 1.82), padMat);
    pad.position.set(x, -.068, z);
    pad.rotation.y = rand() * 6.28;
    pad.receiveShadow = true;
    swampProps.add(pad);
  }

  // Swamp reed tufts along the back & far shoreline, kept clear of foreground cameras.
  const reeds = [];
  const reedMat = mat(0x487646, true);
  const cattailMat = mat(0x5b3f2b, true);
  function reedCluster(x, z, count) {
    const g = new T.Group();
    g.position.set(x, -.06, z);
    for (let i = 0; i < count; i++) {
      const h = .55 + rand() * .65;
      const blade = new T.Mesh(new T.ConeGeometry(.024, h, 4), reedMat);
      blade.position.set((rand() - .5) * .35, h * .5, (rand() - .5) * .35);
      blade.rotation.set((rand() - .5) * .32, rand() * 3, (rand() - .5) * .32);
      g.add(blade);
      if (i === 0 && rand() > .4) {
        const tip = new T.Mesh(new T.CylinderGeometry(.028, .028, .16, 6), cattailMat);
        tip.position.set(blade.position.x, h * .82, blade.position.z);
        g.add(tip);
      }
    }
    swampProps.add(g);
    reeds.push([g, rand() * 6.28]);
  }
  for (const z of [-6.5, -5.2, -4.0, -2.9, -2.1, 3.8, 5.2, 6.6]) {
    reedCluster(shoreX(z) + .25, z, 6);
    reedCluster(shoreX(z) + .65, z + .35, 5);
  }

  const leaves = [], colors = [0x3b7957, 0x55945b, 0x6f9b53, 0x295e47, 0x87a356];
  function leaf(p, len, width, col, az, up) {
    const vs = [], ix = [];
    for (let j = 0; j <= 10; j++) {
      const t = j / 10, span = width * Math.pow(Math.sin(Math.PI * t), .7);
      vs.push(-span, up * t - len * .37 * t * t, len * t, 0, up * t - len * .37 * t * t + span * .25, len * t, span, up * t - len * .37 * t * t, len * t);
      if (j) { let n = j * 3; ix.push(n - 3, n, n - 2, n - 2, n, n + 1, n - 2, n + 1, n - 1, n - 1, n + 1, n + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vs, 3));
    g.setIndex(ix); g.computeVertexNormals();
    const material = mat(col, true); material.side = T.DoubleSide;
    const m = new T.Mesh(g, material); m.rotation.y = az; p.add(m);
    leaves.push([m, rand() * 6]);
  }
  function palm(x, z, h) {
    const g = new T.Group(); g.position.set(x, -.05, z); scene.add(g);
    const bend = (rand() - .5) * 1.4;
    let last = V(0, 0, 0);
    for (let i = 1; i <= 7; i++) {
      const q = i / 7, tip = V(bend * q * q, h * q, .35 * q * q);
      rod(g, last, tip, .18 * (1 - q * .3), .16 * (1 - q * .35), i % 2 ? 0x8a7750 : 0x98865d);
      last = tip;
    }
    const crown = new T.Group(); crown.position.copy(last); g.add(crown);
    for (let i = 0; i < 10; i++) leaf(crown, h * (.48 + rand() * .18), h * .065, colors[i % 5], i * 2.2, .35 + rand() * 1.8);
  }
  // Keep foreground camera wedge completely open so vegetation never occludes action.
  const inCamCorridor = (x, z) => x > -3.5 && z > 1.8 && Math.hypot(x, z) < 20;

  for (let i = 0; i < 52; i++) {
    const theta = rand() * Math.PI * 2, dist = 11.5 + rand() * 15;
    const x = Math.cos(theta) * dist, z = Math.sin(theta) * dist;
    if (inCamCorridor(x, z)) continue;
    palm(x, z, 3.8 + rand() * 4.8);
  }
  for (let i = 0; i < 160; i++) {
    const a = rand() * 6.283, r = 9.8 + rand() * 23;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inCamCorridor(x, z)) continue;
    const g = new T.Group(); g.position.set(x, .15, z); scene.add(g);
    const baseCol = colors[i % 5];
    const s = .75 + rand() * 1.1;
    oval(g, 0, s * .55, 0, s * 1.1, s * .8, s * 1.0, baseCol);
    oval(g, s * .65, s * .4, s * .35, s * .75, s * .6, s * .7, colors[(i + 1) % 5]);
    oval(g, -s * .6, s * .42, -s * .3, s * .72, s * .58, s * .75, colors[(i + 2) % 5]);
  }
  for (let i = 0; i < 48; i++) {
    const a = rand() * 6.28, r = 33 + rand() * 15;
    oval(scene, Math.cos(a) * r, 1.4, Math.sin(a) * r, 8.5, 3 + rand() * 4, 8.5, 0x739383);
  }

  // Pickup truck (5.00 m long, 1.74 m wide, 1.62 m tall) grounded flush at y = 0.
  const truck = new T.Group(); scene.add(truck); truck.position.set(0, 0, -1.85);
  const body = 0x4c7473, trim = 0xd9c28c, glass = 0x263c40, tire = 0x242c2a, dark = 0x202a29;
  box(truck, 0, .58, 0, 4.94, .44, 1.72, body);            // main lower chassis
  box(truck, 1.62, .91, 0, 1.66, .24, 1.66, body);        // engine hood
  box(truck, .22, 1.24, 0, 1.56, .66, 1.54, glass);       // cab glass core
  box(truck, .16, 1.60, 0, 1.52, .10, 1.60, trim);        // cab roof
  for (const z of [-.78, .78]) {
    box(truck, -.54, 1.24, z, .09, .66, .08, body);       // rear cab pillar
    box(truck, .20, 1.24, z, .07, .64, .06, body);        // B-pillar
    const aPillar = box(truck, .92, 1.25, z, .07, .70, .07, body);
    aPillar.rotation.z = .24;                              // sloped windshield pillar
    box(truck, -1.52, .92, z, 1.84, .28, .10, body);      // cargo bed side wall
    box(truck, -.12, .91, z * 1.10, .18, .04, .035, trim);// door handle
    box(truck, .96, 1.12, z * 1.14, .07, .12, .14, dark); // side mirror
  }
  box(truck, -2.41, .92, 0, .10, .32, 1.66, body);        // tailgate
  box(truck, -1.52, .81, 0, 1.72, .05, 1.46, 0x304542);   // cargo bed floor
  box(truck, 2.48, .74, 0, .05, .26, 1.06, dark);         // front grille
  for (const z of [-.66, .66]) {
    box(truck, 2.48, .82, z, .05, .14, .24, 0xffdf9a);    // headlights
    box(truck, -2.47, .82, z, .05, .18, .18, 0xb83a2d);   // taillights
  }
  box(truck, 2.50, .48, 0, .10, .12, 1.80, 0xb2bdb1);     // front bumper
  box(truck, -2.49, .48, 0, .09, .11, 1.78, 0xb2bdb1);    // rear bumper
  for (const x of [-1.52, 1.52]) for (const z of [-.84, .84]) {
    const wheel = mesh(truck, new T.CylinderGeometry(.40, .40, .22, 20), tire, x, .40, z);
    wheel.rotation.x = Math.PI / 2;
    const hub = mesh(truck, new T.CylinderGeometry(.20, .20, .24, 12), trim, x, .40, z);
    hub.rotation.x = Math.PI / 2;
  }

  // Industrial weighbridge platform (6.95 m x 1.85 m) flush at y = 0.
  const scale = new T.Group(); scene.add(scale);
  box(scale, 0, -.045, 0, 6.95, .11, 1.85, 0x485751);
  for (const z of [-.90, .90]) box(scale, 0, .022, z, 6.92, .026, .055, 0xe6a941);
  for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) box(scale, x, .012, 0, .05, .008, 1.72, 0x394641);
  for (const sx of [-1, 1]) {
    const ramp = box(scale, sx * 3.68, -.03, 0, .46, .06, 1.82, 0x5c6a64);
    ramp.rotation.z = sx * -.16;
  }
  // Small weighbridge readout bollard tucked back-right, clear of snout silhouette.
  box(scale, 3.28, .42, -1.55, .10, .84, .10, 0x3e4b46);
  box(scale, 3.28, .88, -1.52, .46, .26, .14, 0x263432);
  box(scale, 3.28, .88, -1.44, .36, .16, .02, 0xe6b84c);

  // Dynamic splash droplets and expanding surface rings.
  const splash = new T.Group(); scene.add(splash);
  const drops = [];
  for (let i = 0; i < 56; i++) {
    const a = rand() * 6.28, d = .35 + rand() * 1.15;
    const m = oval(splash, 0, 0, 0, .024, .036, .024, 0xb8e6db);
    drops.push({ m, a, d, phase: rand() });
  }
  const splashTimes = [.44, 3.08, 4.65, 5.17];
  const rings = [];
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(new T.RingGeometry(.95, 1, 64), new T.MeshBasicMaterial({ color: 0xaad8bc, transparent: true, depthWrite: false, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    rings.push(m);
  }

  return function update(t, s, u) {
    const isSwamp = s < 2 || s === 4;
    swampBank.visible = isSwamp;
    clearingBank.visible = !isSwamp;
    swampProps.visible = isSwamp;
    water.visible = isSwamp;
    // In Shot 4 shift shoreline slightly left so Lolong sits dry beside shimmering swamp water.
    const shiftX = s === 4 ? -1.45 : 0;
    swampBank.position.x = shiftX;
    swampProps.position.x = shiftX;
    water.position.set(-18 + shiftX, -.08, 0);

    for (let i = 0; i < coords.count; i++) {
      const x = baseline[i * 3], z = baseline[i * 3 + 2];
      coords.setY(i, .018 * Math.sin(x * 2.2 + z * 1.5 + t * 2.0) + .011 * Math.cos(z * 2.8 - x * 1.6 - t * 1.6));
    }
    coords.needsUpdate = true;
    waterGeo.computeVertexNormals();

    truck.visible = s === 2;
    scale.visible = s === 3;

    for (const [m, phase] of leaves) m.rotation.z = .026 * Math.sin(t * 1.3 + phase);
    for (const [g, phase] of reeds) g.rotation.z = .045 * Math.sin(t * 1.8 + phase);

    for (let i = 0; i < rings.length; i++) {
      const p = (t * .65 + i / 6) % 1, m = rings[i];
      m.visible = s < 2;
      m.position.set(s === 0 ? .55 : 1.15, -.05, s === 0 ? 0 : .10);
      m.scale.setScalar(.32 + p * 1.75);
      m.material.opacity = (s === 0 ? .42 : .36) * (1 - p);
    }

    // Each droplet has a ballistic arc whose launch is tied to the Foley cue.
    const event = splashTimes.findLastIndex(at => t >= at);
    const age = t - splashTimes[event];
    splash.visible = isSwamp && age < .78;
    const strength = [.22, .57, 1, .53][event] ?? 0;
    const cx = event === 0 ? .55 : 1.35;
    for (const { m, a, d, phase } of drops) {
      const flight = age - phase * .13;
      const height = flight * (1.25 + d * 2.7) * strength - 4.9 * flight * flight;
      m.visible = flight >= 0 && height > 0;
      const spread = flight * d * strength * 2.5;
      m.position.set(cx + Math.cos(a) * spread, -.06 + height, Math.sin(a) * (.22 + spread));
      const sz = .011 + .008 * d * strength;
      m.scale.set(sz, sz * (1.45 + Math.abs(height)), sz);
      m.rotation.z = Math.cos(a) * flight;
    }
  };
}
