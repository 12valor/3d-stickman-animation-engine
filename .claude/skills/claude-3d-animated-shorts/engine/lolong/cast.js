import * as T from 'three';
import { makeStickRig } from '../stickrig.js';

const v = (x, y, z) => new T.Vector3(x, y, z);
const up = v(0, 1, 0);
const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b);

function face(surprise) {
  return g => {
    g.fillStyle = g.strokeStyle = '#301f1c';
    g.lineWidth = 18;
    for (const side of [-1, 1]) {
      const x = side * 99;
      g.beginPath();
      g.ellipse(x, -72, surprise ? 34 : 23, surprise ? 49 : 31, 0, 0, 2 * Math.PI);
      g.fill();
      g.beginPath();
      g.moveTo(x - 40, surprise ? -157 : -101);
      g.lineTo(x + 40, surprise ? -154 : -101);
      g.stroke();
    }
    g.beginPath();
    if (surprise) g.ellipse(0, 140, 36, 52, 0, 0, Math.PI * 2);
    else { g.moveTo(-42, 146); g.quadraticCurveTo(0, 130, 42, 148); }
    g.stroke();
  };
}

// A helical stripe stays fixed to each line as the line shortens or turns.
function rope(scene) {
  const group = new T.Group();
  scene.add(group);
  const shell = new T.Mesh(new T.CylinderGeometry(.022, .022, 1, 9),
    new T.MeshStandardMaterial({ color: '#bc975d', roughness: .98 }));
  const points = Array.from({ length: 181 }, (_, i) => {
    const k = i / 180, phase = k * Math.PI * 52;
    return v(.021 * Math.cos(phase), k - .5, .021 * Math.sin(phase));
  });
  group.add(shell, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 180, .0055, 4, false),
    new T.MeshStandardMaterial({ color: '#6e4d29', roughness: 1 })));
  return {
    group,
    span(a, b) {
      const axis = b.clone().sub(a);
      group.position.copy(a).lerp(b, .5);
      group.scale.y = Math.max(.001, axis.length());
      group.quaternion.setFromUnitVectors(up, axis.normalize());
    }
  };
}

export async function makeCast(scene, w = window.innerWidth, h = window.innerHeight) {
  const rig = await makeStickRig(scene, '/assets/rigs/Xbot.glb');
  rig.setInkRes(w, h);
  const neutral = rig.faceTex(face(false), false, true);
  const startled = rig.faceTex(face(true), false, true);
  const base = {
    head: 'ball', headCol: '#ffffff', headR: .30, headShape: 'rround',
    headLift: .78, headFwd: .55, flatHead: true, headInkClean: true, inkPx: 4.5,
    rick: true, bodyW: .82, bodyInk: .02, roundBottom: true, style: 'tunic',
    flatCloth: true, civil: true, limbK: .6, noodle: true, mitten: true, shoe: '#302826',
    sole: '#302826', shoeCol: '#49352c', armCol: '#483329', legCol: '#302e35', face: face(false)
  };
  const villagers = [
    { jacket: '#da7144', jacket2: '#a24d32', pattern: ['plaid', '#b65c39'], hat: 'cap', capBack: true, hatCol: '#bda668', details: ['buttons'] },
    { jacket: '#638c82', jacket2: '#3c645d', hat: 'cap', hatCol: '#713a30', details: ['polo'] },
    { jacket: '#c9a24e', jacket2: '#92743e', pattern: ['pinstripe', '#a98743'], details: ['buttons', 'belt'] }
  ].map(outfit => rig.build({ ...base, ...outfit }));
  for (const c of villagers) {
    rig.reset(c);
    const skullTop = new T.Box3().setFromObject(c.hm, true).max.y;
    c.root.scale.setScalar(1.65 / skullTop);
    c.grips = ['Left', 'Right'].map(side => c.dyn.find(d => d.side === side && d.kind === 'fore').to);
    c.shoes = c.dyn.filter(d => d.kind === 'shin').map(d => d.to.parent.children[0]);
  }
  // 3 segments per villager: croc anchor -> front hand, front hand -> back hand, back hand -> taut tail.
  const lines = villagers.map(() => [rope(scene), rope(scene), rope(scene)]);
  // Staggered fan on the dry bank so all 3 villagers & ropes stay visible without overlapping.
  const stations = [[3.22, 1.40], [3.88, .55], [4.50, -.35]];
  const anchors = [v(2.15, .44, .20), v(1.50, .48, .12), v(.82, .50, -.18)];

  function ground(c) {
    c.root.updateMatrixWorld(true);
    const soleY = Math.min(...c.shoes.map(shoe => new T.Box3().setFromObject(shoe, true).min.y));
    c.root.position.y -= soleY;
    c.root.updateMatrixWorld(true);
  }

  return function update(t, stage, u, crocRoot) {
    villagers.forEach((c, i) => {
      const line = lines[i];
      c.root.visible = stage === 1 || (i === 0 && (stage === 0 || stage === 2));
      line.forEach(piece => piece.group.visible = stage === 1);
      if (stage === 1) {
        const [x, z] = stations[i];
        const anchor = crocRoot.localToWorld(anchors[i].clone());
        const yaw = Math.atan2(anchor.x - x, anchor.z - z);
        c.root.position.set(x, 0, z);
        c.root.rotation.set(0, yaw, 0);
        const end = v(x, .86 + .05 * Math.sin(u * 4.4 + i * .5), z);
        rig.pose(c, 'rope_pull', u, { rope: [anchor, end], lean: 32, period: 1.38, phase: i * .09 });
        c.faceMesh.material.map = neutral;
        ground(c);
        rig.updateLimbs(c);
        const [front, back] = c.grips.map(grip => rig.wp(grip)).sort((a, b) => a.distanceToSquared(anchor) - b.distanceToSquared(anchor));
        const tailDir = back.clone().sub(front).normalize();
        const tailEnd = back.clone().addScaledVector(tailDir, .42).add(v(0, -.16, 0));
        line[0].span(anchor, front);
        line[1].span(front, back);
        line[2].span(back, tailEnd);
        return;
      } else if (c.root.visible) {
        const discovery = stage === 0;
        const turn = smooth(u, .92, 1.48);
        c.root.position.set(discovery ? 3.22 : 3.68, 0, discovery ? 1.35 : -.32);
        // Turn across camera front (+0.55 -> -1.30) so his startled face stays visible before locking onto Lolong.
        const yaw = discovery ? .55 - 1.85 * turn : -.78;
        c.root.rotation.set(0, yaw, 0);
        rig.clipAt(c, 'idle', t * .64);
        ground(c);
        const headPosition = rig.wp(c.hm);
        const eyeTarget = discovery ? crocRoot.localToWorld(v(1.80, .78, 0)) : v(.65, .45, .25);
        if (!discovery) {
          // Glance clearly from Lolong up to the pickup truck and back to Lolong.
          const truckLook = smooth(u, .55, 1.02) * (1 - smooth(u, 1.82, 2.35));
          eyeTarget.lerp(v(.55, 1.55, -2.05), truckLook);
        }
        const wanted = Math.atan2(eyeTarget.x - headPosition.x, eyeTarget.z - headPosition.z);
        const forward = c.hm.getWorldDirection(v(0, 0, 0));
        const earlyGaze = Math.atan2(5.85 - headPosition.x, 4.95 - headPosition.z);
        const rawDelta = Math.atan2(Math.sin(wanted - earlyGaze), Math.cos(wanted - earlyGaze));
        const eyeYaw = discovery ? earlyGaze + turn * rawDelta : wanted;
        const deltaYaw = eyeYaw - Math.atan2(forward.x, forward.z);
        const gaze = Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw));
        rig.rotWorld(c.bone('Head'), up, gaze);
        const pitch = discovery ? turn * .24 : (smooth(u, .55, 1.02) * (1 - smooth(u, 1.82, 2.35)) * -.22 + .18);
        rig.rotWorld(c.bone('Head'), v(Math.cos(eyeYaw), 0, -Math.sin(eyeYaw)), pitch);
        c.faceMesh.material.map = discovery && u > .78 ? startled : neutral;
        for (const side of ['Left', 'Right']) {
          const sign = side === 'Left' ? 1 : -1;
          const lift = discovery ? smooth(u, .80, 1.14) : (side === 'Left' ? .34 : .16);
          const target = c.root.localToWorld(v(sign * (.34 + .06 * lift), .85 + .50 * lift, .16 + .16 * lift));
          rig.limb(c, side + 'Arm', side + 'ForeArm', side + 'Hand', target, v(sign * Math.cos(yaw), -.8, -sign * Math.sin(yaw)));
        }
      }
      rig.updateLimbs(c);
    });
  };
}
