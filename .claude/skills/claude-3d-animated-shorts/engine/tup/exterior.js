import * as T from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const typefaceUrl = new URL('../node_modules/three/examples/fonts/helvetiker_bold.typeface.json', import.meta.url);
const font = await new FontLoader().loadAsync(typefaceUrl.href);
const v = (x, y, z) => new T.Vector3(x, y, z);
const material = (color, options) =>
  new T.MeshStandardMaterial({ color, roughness: .83, ...options });

function mesh(parent, geometry, surface, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, surface);
  object.position.set(x, y, z);
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}

function box(parent, surface, x, y, z, width, height, depth) {
  return mesh(parent, new T.BoxGeometry(width, height, depth), surface, x, y, z);
}

function rod(parent, surface, start, end, radius, tip = radius, segments = 8) {
  const direction = end.clone().sub(start);
  const middle = start.clone().lerp(end, .5);
  const object = mesh(parent, new T.CylinderGeometry(tip, radius, direction.length(), segments),
    surface, middle.x, middle.y, middle.z);
  object.quaternion.setFromUnitVectors(v(0, 1, 0), direction.normalize());
  return object;
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function stoneTexture(random, isTile) {
  const side = 512, cell = 128;
  const texture = canvasTexture(side, side, (ctx) => {
    const colors = isTile
      ? ['#7c3b37', '#88433e', '#8e4540', '#9b4a43', '#7e3b39', '#974943']
      : ['#aaa89c', '#a5a59b', '#aaa99d', '#aaa8a0'];
    for (let y = 0; y < side; y += cell) {
      for (let x = 0; x < side; x += cell) {
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.fillRect(x, y, cell, cell);
      }
    }
    for (let n = 0; n < 500; n++) {
      const x = random() * side, y = random() * side, size = 3 + random() * 41;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
      const shade = isTile
        ? (n % 3 ? '197,122,95' : '62,23,32')
        : (n % 3 ? '238,223,192' : '67,81,70');
      gradient.addColorStop(0, `rgba(${shade},${.06 + random() * .11})`);
      gradient.addColorStop(1, `rgba(${shade},0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }
    for (let n = 0; n < 6800; n++) {
      ctx.fillStyle = n % 2 ? '#fff3d80c' : '#291b161a';
      ctx.fillRect(random() * side, random() * side, 1 + random(), 1 + random());
    }
    if (isTile) {
      for (let p = 0; p < side; p += cell) {
        ctx.fillStyle = '#ad8173';
        ctx.fillRect(p, 0, 2, side);
        ctx.fillRect(0, p, side, 2);
        ctx.fillStyle = '#4d302558';
        ctx.fillRect(p + 2, 0, 1, side);
        ctx.fillRect(0, p + 2, side, 1);
      }
    }
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}

// The same projected tile scale continues across the wall, its sides and the planter.
function masonry(parent, geometry, surface) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = new T.Vector3().fromBufferAttribute(position, i);
    const side = Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i));
    const top = Math.abs(normal.getY(i)) > .75;
    uv.setXY(i, (side ? z : x) / 2.75 + .49, (top ? z : y) / 2.05 + .10);
  }
  return mesh(parent, geometry, surface);
}

function extrudeWall(parent, points, depth, back, surface) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  const geometry = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.translate(0, 0, back);
  return masonry(parent, geometry, surface);
}

function signage(parent) {
  const metal = material('#c9c9ae', { roughness: .38, metalness: .36 });
  const edges = material('#6d7470', { roughness: .47, metalness: .38 });
  const text = [
    ['TECHNOLOGICAL', 2.92, 3.15, .315],
    ['UNIVERSITY OF THE PHILIPPINES', 2.45, 6.18, .365],
    ['VISAYAS', 1.99, 1.64, .345],
    ['CITY OF TALISAY, NEGROS OCCIDENTAL', 1.55, 5.23, .228],
    ['www.tupvisayas.edu.ph', 1.22, 3.08, .205],
  ];
  for (const [line, y, width, height] of text) {
    const geo = new TextGeometry(line, {
      font, size: 1, depth: .061, curveSegments: 5,
      bevelEnabled: true, bevelThickness: .004, bevelSize: .008, bevelSegments: 1,
    });
    geo.computeBoundingBox();
    const bounds = geo.boundingBox;
    const center = bounds.getCenter(v(0, 0, 0));
    const size = bounds.getSize(v(0, 0, 0));
    geo.translate(-center.x, -center.y, 0);
    geo.scale(width / size.x, height / size.y, 1);
    mesh(parent, geo, [metal, edges], .09, y, .277).name = line;
  }
}

function universitySeal(parent) {
  const center = v(.32, 3.66, .319);
  const gear = new T.Shape();
  for (let i = 0; i < 16; i++) {
    for (const [offset, radius] of [[0, .348], [.16, .376], [.64, .376], [.79, .348]]) {
      const angle = (i + offset) * Math.PI / 8;
      const x = radius * Math.cos(angle), y = radius * Math.sin(angle);
      if (i || offset) gear.lineTo(x, y);
      else gear.moveTo(x, y);
    }
  }
  const gearGeo = new T.ExtrudeGeometry(gear, {
    depth: .046, bevelEnabled: true, bevelThickness: .005, bevelSize: .009, bevelSegments: 1,
  });
  mesh(parent, gearGeo, material('#d4cec0', { metalness: .34 }), center.x, center.y, center.z);
  const gearFace = gearGeo.clone();
  gearFace.scale(.947, .947, .18);
  mesh(parent, gearFace, material('#781f2b'), center.x, center.y, center.z + .045);
  const badgeMap = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#e8e3ce';
    ctx.fillRect(0, 0, 512, 512);
    ctx.translate(256, 256);
    ctx.strokeStyle = '#684c48';
    for (const radius of [167, 238]) {
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#553834';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = 'TECHNOLOGICAL UNIVERSITY OF THE PHILIPPINES';
    for (const [index, char] of [...words].entries()) {
      const angle = -2.11 + index * 4.22 / (words.length - 1);
      ctx.save();
      ctx.rotate(angle);
      ctx.fillText(char, 0, -203);
      ctx.restore();
    }
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText('VISAYAS', 0, 197);
    const center = [0, 5];
    const corners = [[-116, -64], [0, -128], [116, -64], [116, 69], [0, 132], [-116, 69]];
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    ctx.lineWidth = 4;
    for (let face = 0; face < 3; face++) {
      const left = corners[(face * 2 + 2) % 6];
      const tip = corners[(face * 2 + 1) % 6];
      const right = corners[(face * 2) % 6];
      for (let n = 0; n <= 6; n++) {
        const t = n / 6;
        ctx.beginPath();
        ctx.moveTo(...lerp(center, left, t));
        ctx.lineTo(...lerp(right, tip, t));
        ctx.moveTo(...lerp(center, right, t));
        ctx.lineTo(...lerp(left, tip, t));
        ctx.stroke();
      }
    }
  });
  mesh(parent, new T.CircleGeometry(.282, 64), material('#ffffff', { map: badgeMap }),
    center.x, center.y, center.z + .062);
}

function monument(parent, tiles, foliage) {
  const wallWidth = 7.05;
  const edge = wallWidth / 2;
  const crestTop = 4.12;
  const steps = [[-edge, 0], [edge, 0], [edge, crestTop - .83]];
  for (let n = 0; n < 16; n++) {
    const x = edge - n * wallWidth / 16;
    const pitch = wallWidth / 16;
    steps.push([x - pitch * .55, crestTop - .83], [x - pitch * .64, crestTop - 1.01],
      [x - pitch * .92, crestTop - 1.01], [x - pitch, crestTop - .83]);
  }
  extrudeWall(parent, steps, .55, -.288, tiles).name = 'Maroon tiled entrance monument';
  const crest = [
    [-.35, 3.10], [.92, 3.10], [.74, 3.50], [.73, 3.75], [.9, 3.91], [.9, 4.12],
    [.65, 4.12], [.59, 4.02], [.44, 4.02], [.38, 4.12], [.15, 4.12], [.11, 4.02],
    [-.03, 4.02], [-.08, 4.12], [-.34, 4.12], [-.34, 3.91], [-.18, 3.75], [-.19, 3.50],
  ];
  extrudeWall(parent, crest, .635, -.318, tiles);
  signage(parent);
  universitySeal(parent);

  const planterTop = new T.Shape();
  planterTop.moveTo(-edge, -.15);
  planterTop.lineTo(edge, -.15);
  planterTop.lineTo(edge, -.59);
  planterTop.quadraticCurveTo(edge * .91, -1.06, 0, -.99);
  planterTop.quadraticCurveTo(-edge * .88, -1.05, -edge, -.75);
  const soilGeo = new T.ShapeGeometry(planterTop, 20);
  soilGeo.rotateX(-Math.PI / 2);
  mesh(parent, soilGeo, material('#473930'), 0, .51);
  const curbGeo = new T.ExtrudeGeometry(planterTop, { depth: .485, bevelEnabled: false, curveSegments: 20 });
  curbGeo.rotateX(-Math.PI / 2);
  masonry(parent, curbGeo, tiles);
  for (let n = 0; n < 14; n++) {
    const x = -3.36 + n * .515;
    const z = .96 - .16 * Math.pow(Math.abs(x / 3.35), 4) - Math.max(0, x - 2.8) * .12;
    const tooth = new T.BoxGeometry(.29, .15, .12);
    tooth.translate(x, .55, z);
    masonry(parent, tooth, tiles);
  }
  foliage(parent, 32, 13, (i, rand) => [
    -3.34 + i * .211, .52 + rand() * .08, .46 + rand() * .38, .11 + rand() * .12,
  ], ['#2f5942', '#3c6349', '#51815a', '#597653', '#497b6a']);
}

function gate(parent, concrete) {
  const painted = material('#954540');
  const red = material('#963f36', { metalness: .2 });
  const redDark = material('#6c3029', { metalness: .1 });
  const panel = material('#8d413a', { roughness: .65 });
  const dark = material('#263635', { metalness: .46 });
  for (const [x, h] of [[-7.14, 2.59], [-5.33, 2.56], [-3.76, 2.28]]) {
    box(parent, painted, x, h / 2, .064, .32, h, .43);
    box(parent, concrete, x, .35, .061, .332, .7, .448);
    box(parent, concrete, x, .72, .064, .342, .065, .453);
    box(parent, concrete, x, h - .02, .064, .37, .095, .49);
    if (x === -5.33) {
      mesh(parent, new T.CylinderGeometry(.105, .23, .18, 4), concrete, x, h + .10, .064)
        .rotation.y = Math.PI * .25;
      const lantern = mesh(parent, new T.CylinderGeometry(.137, .095, .25, 4), dark, x, h + .29, .064);
      lantern.rotation.set(.19, .65, .28);
      const glass = material('#d5bf8d', { emissive: '#66534a', emissiveIntensity: .25 });
      box(lantern, glass, 0, -.02, .092, .13, .117, .026);
      box(lantern, dark, 0, .135, 0, .24, .046, .24);
    }
  }
  for (const [x, width, rotation] of [[-6.25, 1.45, -.11], [-4.09, .78, -.57]]) {
    const leaf = new T.Group();
    parent.add(leaf);
    leaf.position.set(x, 0, .09);
    leaf.rotation.y = rotation;
    box(leaf, panel, 0, .345, 0, width, .66, .065);
    box(leaf, redDark, 0, .669, 0, width, .065, .081);
    box(leaf, red, 0, 2.00, 0, width, .057, .076);
    const bars = Math.round(width / .144);
    for (let i = 0; i <= bars; i++) {
      const at = -.5 * width + i * width / bars;
      box(leaf, red, at, 1.43, 0, .029, 1.67, .042);
    }
    for (const side of [-1, 1]) box(leaf, redDark, side * width * .5, 1.03, .012, .055, 2.04, .091);
  }
  rod(parent, dark, v(-5.17, 2.51, .17), v(-4.71, 2.77, .42), .025);
  const lamp = box(parent, dark, -4.58, 2.82, .43, .28, .074, .20);
  lamp.rotation.z = .21;
  box(lamp, material('#cbc7a5'), 0, -.04, 0, .22, .022, .142);
}

function canopy(parent, concrete) {
  const center = 4.64, width = 1.03, spring = 2.62, rise = .96;
  const roof = material('#655d53', { metalness: .36, side: T.DoubleSide });
  const steel = material('#9b9d99', { metalness: .42 });
  const blue = material('#35556d', { metalness: .29 });
  const posts = [1.03, -.52, -2.07, -3.62, -5.17, -6.72, -8.27, -9.82];
  const point = (z, u) => v(center + Math.cos(u) * width, spring + Math.sin(u) * rise, z);
  const zLength = posts[0] - posts.at(-1) + .35;
  const surfaces = [];
  const roofIndices = [];
  for (let strip = 0; strip <= 160; strip++) {
    const z = posts[0] + .21 - strip * zLength / 160;
    for (let span = 0; span <= 18; span++) {
      const p = point(z, Math.PI * span / 18);
      p.y += .027 + (strip % 2) * .012;
      surfaces.push(...p);
      if (strip && span) {
        const index = strip * 19 + span;
        roofIndices.push(index, index - 1, index - 19, index - 19, index - 1, index - 20);
      }
    }
  }
  const roofGeo = new T.BufferGeometry();
  roofGeo.setAttribute('position', new T.Float32BufferAttribute(surfaces, 3));
  roofGeo.setIndex(roofIndices);
  roofGeo.computeVertexNormals();
  mesh(parent, roofGeo, roof).name = 'Curved covered pedestrian walkway';
  for (const [i, z] of posts.entries()) {
    for (const sign of [-1, 1]) {
      const x = center + sign * width;
      rod(parent, steel, v(x, .46, z), v(x, spring, z), .052, .045, 10);
      box(parent, blue, x, .245, z, .138, .49, .138);
    }
    const arch = new T.CatmullRomCurve3(Array.from({ length: 19 }, (_, n) => point(z, n * Math.PI / 18)));
    mesh(parent, new T.TubeGeometry(arch, 32, i ? .028 : .051, 8, false), i ? steel : blue);
  }
  const liner = box(parent, concrete, center, -.027, -4.45, 2.13, .07, 11.9);
  liner.castShadow = false;
  for (const angle of [.15, .76, 1.57, 2.38, 2.99]) {
    rod(parent, blue, point(posts[0] + .12, angle), point(posts.at(-1), angle), .023);
  }
}

function makeFoliage(random, wind) {
  const leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, 0, -.19, .29, .48, 0, .42, .57, .19, .29, .48,
    -.16, .37, 1.00, 0, .50, 1.03, .16, .37, 1.00, 0, .46, 1.65,
  ], 3));
  leaf.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4, 2, 3, 6, 2, 6, 5, 4, 5, 7, 5, 6, 7]);
  leaf.computeVertexNormals();
  const green = material('#ffffff', { side: T.DoubleSide });
  return (parent, count, density, place, colors) => {
    const bunch = new T.InstancedMesh(leaf, green, count * density);
    const pose = new T.Object3D();
    bunch.receiveShadow = bunch.castShadow = true;
    for (let i = 0; i < count; i++) {
      const [x, y, z, size] = place(i, random);
      const angle = random() * Math.PI * 2;
      for (let j = 0; j < density; j++) {
        const s = size * (.56 + random() * .96);
        pose.position.set(x + (random() - .5) * size, y + (random() - .5) * size,
          z + (random() - .5) * size);
        pose.rotation.set((random() - .29) * 1.45, angle + j * 2.4, (random() - .5) * .61, 'YXZ');
        pose.scale.set(s, s, s);
        pose.updateMatrix();
        const index = i * density + j;
        bunch.setMatrixAt(index, pose.matrix);
        bunch.setColorAt(index, new T.Color(colors[Math.floor(random() * colors.length)]));
      }
    }
    parent.add(bunch);
    wind.push({ bunch, phase: random() * Math.PI * 2 });
    return bunch;
  };
}

function trees(parent, random, foliage) {
  const bark = material('#57483b', { flatShading: true });
  const barkSeam = material('#3c3b30', { flatShading: true });
  const crowns = new T.IcosahedronGeometry(1, 2);
  const palette = ['#254536', '#315640', '#3c613b', '#45683f', '#51713f', '#638445'];
  const canopyMats = palette.map(color => material(color, { flatShading: true }));
  const leaves = ['#33553b', '#466a45', '#557448', '#73914c', '#839954'];

  for (const [x, z, height, size, tilt] of [
    [-5.89, -2.8, 5.63, 1.00, -.38], [1.77, -2.39, 6.1, 1.26, -.46],
    [5.85, -5.52, 5.22, .88, .34], [9.14, -11.7, 5.12, 1.21, .15],
    [-2.33, -9.44, 5.34, 1.08, .18], [2.89, -13.18, 5.11, 1, .13],
    [-9.12, -9.75, 4.92, 1.11, -.31],
  ]) {
    const fork = v(x + tilt * height * .35, height * .55, z - .36);
    const shoulder = v(x + tilt * height * .57, height * .73, z - .41);
    rod(parent, bark, v(x, 0, z), fork, .24 * size, .17 * size, 10);
    rod(parent, bark, fork, shoulder, .174 * size, .125 * size, 9);
    for (let j = 0; j < 9; j++) {
      const angle = j * 2.39;
      const root = v(x + Math.sin(angle) * .46 * size, .035, z + Math.cos(angle) * .46 * size);
      rod(parent, bark, v(x, .29 * size, z), root, .115 * size, .019 * size, 5);
      const grooveX = Math.sin(angle) * .179 * size, grooveZ = Math.cos(angle) * .179 * size;
      rod(parent, barkSeam,
        v(x + grooveX, .34, z + grooveZ),
        v(fork.x + grooveX * .89, fork.y - random() * .3, fork.z + grooveZ * .89),
        .013 * size, .005 * size, 5);
    }
    const limbs = [];
    for (let j = 0; j < 5; j++) {
      const angle = j * 2.4 + random() * .48;
      const span = (1.18 + random() * .90) * size;
      const crown = v(shoulder.x + Math.cos(angle) * span, height * (.81 + random() * .16),
        shoulder.z + Math.sin(angle) * span * .73);
      const middle = fork.clone().lerp(crown, .55);
      middle.y -= .19;
      rod(parent, bark, j % 2 ? fork : shoulder, middle, .105 * size, .072 * size, 7);
      rod(parent, bark, middle, crown, .073 * size, .025 * size, 7);
      limbs.push(crown);
      for (let puff = 0; puff < 6; puff++) {
        const p = mesh(parent, crowns, canopyMats[(puff + j) % palette.length],
          crown.x + (random() - .5) * 1.96 * size,
          crown.y + (random() - .5) * 1.21 * size,
          crown.z + (random() - .5) * 1.67 * size);
        p.scale.set((.62 + random() * .66) * size, (.34 + random() * .47) * size,
          (.61 + random() * .61) * size);
        p.rotation.y = random() * 6.28;
      }
    }
    foliage(parent, 80, 6, (i, rand) => {
      const crown = limbs[i % limbs.length];
      return [
        crown.x + (rand() - .5) * 3.15 * size, crown.y + (rand() - .5) * 1.67 * size,
        crown.z + (rand() - .38) * 2.93 * size, (.11 + rand() * .14) * size,
      ];
    }, leaves);
  }

  const shrubs = ['#3b6042', '#4d7142', '#688046', '#6f8e55'];
  foliage(parent, 160, 7, (i, rand) => {
    const right = i < 96;
    return [right ? 6 + rand() * 8 : -5.8 - rand() * 6, rand() * .37, -1.10 - rand() * 14, .2 + rand() * .19];
  }, shrubs);
}

function roadside(parent, concrete, random) {
  const asphalt = material('#6d6a62');
  box(parent, material('#64694a'), 0, -.19, -4, 90, .2, 70);
  const apron = new T.PlaneGeometry(48, 12, 8, 4);
  apron.rotateX(-Math.PI / 2);
  const uv = apron.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 3);
  mesh(parent, apron, concrete, 0, 0, 4.90).castShadow = false;
  box(parent, asphalt, 0, -.08, 15.15, 72, .13, 8.70);
  box(parent, asphalt, 8.42, -.07, -1, 4.65, .12, 26);
  const dirt = material('#787351');
  box(parent, dirt, 5.88, -.062, -3.25, .31, .125, 9.3);
  const crack = material('#75756a');
  for (const z of [1.39, 3.78, 6.43, 8.88]) {
    const segment = box(parent, crack, 0, -.001, z, 21, .005, .015);
    segment.castShadow = false;
    segment.rotation.y = (random() - .5) * .019;
  }
  for (const x of [-6.25, -3.01, .34, 3.54, 6.49]) {
    const joint = box(parent, crack, x, -.002, 5.13, .011, .005, 8.98);
    joint.castShadow = false;
    joint.rotation.y = (random() - .5) * .035;
  }
  const debris = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), material('#7b7152'), 84);
  const pose = new T.Object3D();
  for (let i = 0; i < debris.count; i++) {
    pose.position.set((random() - .5) * 16.8, .002, 1.04 + Math.pow(random(), 2.3) * 6.6);
    pose.scale.set(.013 + random() * .026, .005 + random() * .017, .027 + random() * .021);
    pose.rotation.y = random() * Math.PI;
    pose.updateMatrix();
    debris.setMatrixAt(i, pose.matrix);
    debris.setColorAt(i, new T.Color(i % 3 ? '#c1a978' : '#826346'));
  }
  parent.add(debris);

  const utility = material('#898d8c');
  const cable = material('#514e46');
  for (const [x, z, h] of [[-8.36, .52, 5.1], [7.44, -6.7, 4.9], [10.04, -13, 5.36]]) {
    rod(parent, utility, v(x, 0, z), v(x, h, z), .112, .083, 9);
    box(parent, utility, x, h - .27, z, .53, .08, .087);
  }
  for (const a of [-.19, .19]) {
    const path = new T.CatmullRomCurve3([
      v(-8.36 + a, 4.83, .52), v(-.4 + a, 4.69, -3.29),
      v(7.44 + a, 4.67, -6.7), v(8.65 + a, 4.77, -9.83), v(10.04 + a, 5.11, -13),
    ]);
    mesh(parent, new T.TubeGeometry(path, 36, .009, 5, false), cable);
  }
  const quarters = [
    [-6.18, -3.81, 3.17, '#c5c8a9'],
    [7.86, -9.42, 2.48, '#bc9e79'],
    [11.96, -7.52, 3.45, '#c9af93'],
  ];
  for (const [x, z, width, tint] of quarters) {
    box(parent, material(tint), x, .96, z, width, 1.95, 1.85);
    const tin = material('#843d35', { metalness: .14 });
    const roof = box(parent, tin, x, 2.01, z, width + .38, .10, 2.13);
    roof.rotation.x = -.14;
    const recess = material('#49514a');
    const casing = material('#ddd8bf');
    for (const offset of [-.83, .72]) {
      box(parent, recess, x + offset, 1.26, z + .935, .67, .73, .035);
      for (const shift of [-.32, 0, .32]) box(parent, casing, x + offset + shift, 1.26, z + .96, .028, .76, .03);
      box(parent, casing, x + offset, 1.26, z + .96, .71, .028, .03);
    }
  }
  const umbrella = new T.Group();
  umbrella.position.set(7.58, 0, -4.91);
  parent.add(umbrella);
  const umbrellaPalette = ['#d78f66', '#c75353', '#e4d899', '#5d8f85'];
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const next = angle + Math.PI / 4;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute([
      0, 1.97, 0,
      Math.cos(angle) * .78, 1.69, Math.sin(angle) * .78,
      Math.cos(next) * .78, 1.69, Math.sin(next) * .78,
    ], 3));
    geometry.computeVertexNormals();
    mesh(umbrella, geometry, material(umbrellaPalette[i % 4], { side: T.DoubleSide }));
  }
  rod(umbrella, utility, v(0, 0, 0), v(0, 1.97, 0), .019);
  box(umbrella, material('#77634f'), 0, .79, 0, .98, .10, .66);
  for (const x of [-.39, .39]) {
    box(umbrella, material('#534d42'), x, .37, 0, .065, .76, .52);
  }
}

function tricycle(parent) {
  const vehicle = new T.Group();
  vehicle.name = 'Parked Philippine tricycle';
  vehicle.position.set(6.29, 0, 1.61);
  vehicle.rotation.y = -.17;
  parent.add(vehicle);
  const tire = material('#282b2a');
  const metal = material('#abb0a5', { metalness: .59, roughness: .42 });
  const red = material('#8c392e', { metalness: .25, roughness: .49 });
  const blue = material('#2d5291', { roughness: .62 });
  for (const [x, z, size] of [[-.43, .54, .27], [-.43, -.63, .27], [.63, -.17, .243]]) {
    mesh(vehicle, new T.TorusGeometry(size, .042, 8, 20), tire, x, size + .034, z).rotation.y = Math.PI / 2;
    mesh(vehicle, new T.CylinderGeometry(size * .83, size * .83, .031, 16), metal, x, size + .034, z)
      .rotation.z = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI * i / 4;
      rod(vehicle, tire, v(x + .022, size + .034, z),
        v(x + .022, size + .034 + Math.cos(angle) * size * .82, z + Math.sin(angle) * size * .82), .009);
    }
  }
  box(vehicle, red, .18, .25, -.13, .82, .14, 1.27);
  box(vehicle, red, .20, .39, -.66, .79, .30, .07);
  box(vehicle, blue, .20, .47, -.39, .66, .11, .49);
  box(vehicle, blue, .20, .67, -.60, .68, .32, .085).rotation.x = -.17;
  box(vehicle, red, -.43, .60, -.08, .2, .30, .47).rotation.x = -.54;
  box(vehicle, tire, -.43, .76, -.42, .21, .09, .35);
  rod(vehicle, metal, v(-.43, .32, .54), v(-.43, .85, .28), .03);
  rod(vehicle, metal, v(-.67, .91, .29), v(-.18, .91, .29), .018);
  const headlight = mesh(vehicle, new T.CylinderGeometry(.073, .073, .046, 16),
    material('#f7e0ac', { metalness: .10 }), -.43, .77, .41);
  headlight.rotation.x = Math.PI / 2;
  for (const x of [-.23, .6]) {
    rod(vehicle, red, v(x, .25, -.69), v(x, 1.51, -.69), .024);
    rod(vehicle, red, v(x, .25, .52), v(x, 1.37, .48), .024);
    rod(vehicle, red, v(x, 1.51, -.69), v(x, 1.37, .48), .025);
    rod(vehicle, red, v(x, .43, -.69), v(x, .43, .52), .023);
  }
  box(vehicle, material('#d1c9b3'), .17, 1.46, -.09, .93, .045, 1.24).rotation.x = -.12;
  box(vehicle, red, .17, 1.38, .48, .88, .055, .045);
  const plate = canvasTexture(256, 144, (ctx) => {
    ctx.fillStyle = '#e6ded1';
    ctx.fillRect(0, 0, 256, 144);
    ctx.fillStyle = '#8b302f';
    ctx.font = 'bold 82px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('T295', 128, 98);
  });
  mesh(vehicle, new T.PlaneGeometry(.23, .127), material('#ffffff', { map: plate }), .17, .288, .53);
}

export function makeExterior() {
  let state = 3174;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const root = new T.Group();
  root.name = 'TUP-Visayas · Talisay roadside entrance';
  const wind = [];
  const foliage = makeFoliage(random, wind);
  const tileMap = stoneTexture(random, true);
  const tiles = material('#ffffff', { map: tileMap, bumpMap: tileMap, bumpScale: .019, roughness: .73 });
  const pavementMap = stoneTexture(random, false);
  const concrete = material('#eeeade', { map: pavementMap, bumpMap: pavementMap, bumpScale: .013 });

  roadside(root, concrete, random);
  trees(root, random, foliage);
  monument(root, tiles, foliage);
  gate(root, concrete);
  canopy(root, concrete);
  tricycle(root);
  return {
    root,
    update(t) {
      for (const { bunch, phase } of wind) {
        bunch.position.x = .024 * Math.sin(t * 1.81 + phase);
        bunch.position.z = .016 * Math.sin(t * 2.31 + phase * 1.68);
      }
    },
  };
}
