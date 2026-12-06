import * as T from 'three';

const clamp = x => T.MathUtils.clamp(x, 0, 1);
const lerp = T.MathUtils.lerp;

function graphic(width, height, pixels, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = Math.round(pixels * height / width);
  const ctx = canvas.getContext('2d');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({
    map, side: T.FrontSide, toneMapped: false,
  }));
  const update = value => {
    draw(ctx, canvas.width, canvas.height, value);
    map.needsUpdate = true;
  };
  update();
  return { mesh, update };
}

function drawBoard(ctx, w, h, count = 1) {
  const slate = ctx.createLinearGradient(0, 0, w, h);
  slate.addColorStop(0, '#314f46');
  slate.addColorStop(1, '#263a34');
  ctx.fillStyle = slate;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ac805b';
  ctx.lineWidth = 19;
  ctx.strokeRect(9, 9, w - 18, h - 18);
  ctx.font = 'bold 23px sans-serif';
  ctx.fillStyle = '#d5dabe';
  ctx.textAlign = 'center';
  ctx.fillText('ENGINEERING MATHEMATICS', w / 2, 50);
  ctx.font = 'bold 41px monospace';
  ctx.fillStyle = '#ffdb7e';
  ctx.fillText(`${String(count).padStart(2, '0')} / 50`, w / 2, 107);
  ctx.strokeStyle = '#587567';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 198, 119);
  ctx.lineTo(w / 2 + 198, 119);
  ctx.stroke();
  ctx.textAlign = 'center';
  if (count < 3) {
    ctx.fillStyle = '#f8eccb';
    ctx.font = 'bold 82px Georgia';
    ctx.fillText('2x + 4 = 12', w * .40, h * .58);
    ctx.font = 'italic 30px Georgia';
    ctx.fillText('Solve for x.', w * .40, h * .77);
  } else {
    ctx.font = 'bold 16px monospace';
    for (let i = 0; i < count; i++) {
      const x = w / 2 + (i % 5 - 2) * 80;
      const y = 150 + Math.floor(i / 5) * 29;
      ctx.fillStyle = i === count - 1 ? '#ffdc84' : '#efeccb';
      const a = 2 + i % 8, b = 4 + i % 7, solution = 4 + i % 14;
      ctx.fillText(`${a}x+${b}=${a * solution + b}`, x, y);
    }
  }
  ctx.textAlign = 'left';
}

function drawAssignment(ctx, w, h) {
  ctx.fillStyle = '#f6eacc';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#9e4b44';
  ctx.fillRect(24, 30, w - 48, 4);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('ASSIGNMENT', 24, 76);
  ctx.fillStyle = '#66695e';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ENGINEERING MATHEMATICS', 24, 102);
  ctx.fillStyle = '#a09680';
  for (let i = 0; i < 11; i++) ctx.fillRect(24, 128 + i * 16, w - 48 - i % 4 * 18, 1);
  ctx.fillStyle = '#a0453e';
  ctx.fillRect(24, h - 29, 54, 4);
}

function drawCalendar(ctx, w, h) {
  ctx.fillStyle = '#fbebce';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#933c3b';
  ctx.fillRect(0, 0, w, h * .24);
  ctx.textAlign = 'center';
  ctx.font = 'bold 60px sans-serif';
  ctx.fillStyle = '#fff1d8';
  ctx.fillText('SEMESTER 1', w / 2, h * .16);
  ctx.font = 'bold 108px sans-serif';
  ctx.fillStyle = '#592f30';
  ctx.fillText('MONDAY', w / 2, h * .61);
  ctx.font = 'bold 44px sans-serif';
  ctx.fillStyle = '#735144';
  ctx.fillText('WEEK 1', w / 2, h * .80);
}

export function makeUpgradeProps(scene, plan) {
  const timings = Object.fromEntries(plan.tracks.audio.map(cue => [cue.id, cue.start]));
  const board = graphic(5.75, 1.98, 1360, drawBoard);
  board.mesh.position.set(-.85, 2.22, -3.462);
  const calendar = new T.Group();
  calendar.position.set(1.08, 1.68, -.75);
  const card = graphic(.90, .93, 768, drawCalendar);
  const backing = new T.Mesh(new T.BoxGeometry(.93, .97, .035),
    new T.MeshStandardMaterial({color: 0x653b36, roughness: .7}));
  backing.position.z = -.021;
  calendar.add(backing, card.mesh);
  const paper = graphic(.50, .66, 250, drawAssignment);
  paper.mesh.position.y = .006;
  paper.mesh.rotation.x = -Math.PI / 2;
  const paperGeometry = new T.BoxGeometry(.50, .008, .66);
  const paperColors = [0xf5e9d1, 0xece0b9, 0xf3ead7, 0xf4dec0, 0xebd8bb];
  const surfaces = paperColors.map(color => new T.MeshStandardMaterial({color, roughness: .86}));
  const papers = new T.Group();
  const assignment = graphic(.37, .49, 300, drawAssignment).mesh;
  papers.add(assignment);
  const sheets = Array.from({length: 31}, (_, i) => {
    const group = new T.Group();
    const block = new T.Mesh(paperGeometry, surfaces[i % surfaces.length]);
    block.castShadow = true;
    block.receiveShadow = true;
    if (i > 25) block.scale.y = 1.5;
    group.add(block, paper.mesh.clone());
    papers.add(group);
    const layer = Math.floor(i / 3);
    const lane = i % 3;
    const x = [-.78, .79, -.05][lane] + .15 * Math.sin(4.19 * i);
    const y = .882 + layer * (lane === 2 ? .0105 : .052);
    const z = (lane === 2 ? .86 : .56) + .08 * Math.cos(i * 2.46);
    const angle = (.31 + lane * .08) * Math.sin(i * 4.61);
    const row = Math.max(0, layer - 1);
    const stagger = (i % 5) * (i > 17 ? 1 : 2);
    return {group, x, y, z, angle, row, stagger};
  });
  const majorStack = new T.Group();
  papers.add(majorStack);
  const bundle = new T.Mesh(new T.BoxGeometry(.55, .22, .52), surfaces[3]);
  bundle.position.y = .105;
  bundle.castShadow = bundle.receiveShadow = true;
  const binding = new T.Mesh(new T.BoxGeometry(.56, .036, .53),
    new T.MeshStandardMaterial({color: 0xa4463e, roughness: .78}));
  binding.position.y = .216;
  majorStack.add(bundle, binding);
  for (let i = 0; i < 5; i++) {
    const stratum = new T.Mesh(new T.BoxGeometry(.552, .005, .522), surfaces[i]);
    stratum.position.y = .025 + i * .034;
    majorStack.add(stratum);
  }
  scene.add(board.mesh, calendar, papers);
  let equationCount;
  return {
    calendar,
    board: board.mesh,
    update(frame, shot, fraction) {
      board.mesh.visible = shot.environment === 'classroom';
      if (board.mesh.visible) {
        const count = shot.id === 'one-equation' ? 1 :
          shot.id === 'equations-multiply' ? 1 + Math.min(49, Math.floor(50 * fraction ** .58)) : 50;
        if (count !== equationCount) {
          board.update(count);
          equationCount = count;
        }
      }
      calendar.visible = shot.environment === 'study' && shot.id !== 'paper-hook';
      calendar.rotation.y = -.075 + (shot.id === 'monday' ? .075 * (1 - fraction) : 0);
      papers.visible = shot.environment === 'study';
      if (!papers.visible) return;
      const hook = shot.id === 'paper-hook';
      assignment.visible = hook;
      if (hook) {
        assignment.position.set(.33 + .025 * fraction, 1.72 - .75 * fraction ** 1.7, .57 + .12 * fraction);
        assignment.rotation.set(-.17 - .53 * fraction, -.07, -.17 + .37 * fraction);
      }
      sheets.forEach(({group, x, y, z, angle, row, stagger}, i) => {
        const launch = hook ? timings['hook-hit'] - 5 - (i % 9) :
          timings['incoming-paper'] + row * 4 + stagger;
        const life = hook ? 19 + i % 8 : 13 + i % 12;
        const progress = clamp((frame - launch) / life);
        const flight = 1 - progress;
        const drop = (1 - progress ** 2.1) * (hook ? .5 + i % 5 * .14 : .8 + i % 6 * .14);
        const recoil = shot.id === 'payoff' && frame >= timings['last-impact'] ?
          Math.sin((frame - timings['last-impact']) * .62) * Math.exp(-(frame - timings['last-impact']) * .22) : 0;
        group.visible = hook ? i < 15 && i % 3 !== 2 : frame >= launch;
        group.scale.setScalar(hook ? .60 : 1);
        const sideway = hook ? Math.sign(x) * .06 : 0;
        group.position.set(x + sideway + .22 * flight * Math.sin(i * 2.2) + recoil * .09 * Math.sin(i),
          y + drop + Math.abs(recoil) * .09,
          z + .42 * flight);
        group.rotation.set(flight * (.70 + i % 6 * .15) * Math.sin(i * 2.1),
          angle + flight * Math.sin(i * 5.27), flight * .48 * Math.cos(i));
      });
      const impactAt = hook ? timings['hook-hit'] : timings['paper-impact'];
      const drift = frame - impactAt;
      const descent = clamp(drift / 22 + 1);
      const bounce = drift > 0 ? Math.abs(Math.sin(drift * .54)) * Math.exp(-drift * .35) : 0;
      const settled = !hook && shot.id !== 'paper-deluge' && shot.id !== 'burial';
      majorStack.visible = hook || descent > 0;
      majorStack.scale.setScalar(hook ? .76 : 1);
      majorStack.position.set(settled ? -.66 : hook ? -.54 : -.61, .883 + (1 - descent ** 2) * (hook ? .96 : 1.74) + bounce * .04,
        hook ? .87 : .57);
      majorStack.rotation.set((1 - descent) * .13, -.24 + (1 - descent) * .7, (1 - descent) * .28);
    },
  };
}
