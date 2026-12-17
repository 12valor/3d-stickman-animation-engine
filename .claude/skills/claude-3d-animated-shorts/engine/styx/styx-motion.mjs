const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const direction = (a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return Math.hypot(dx, dy) < 1e-7 ? 0 : Math.atan2(dx, -dy);
};

export function poseAngles(start, joint, end, sign) {
  const upper = direction(start, joint);
  return [upper * sign || 0, wrap(direction(joint, end) - upper) * sign || 0];
}

export function viewFor(yaw, cameraYaw) {
  const angle = wrap(yaw - cameraYaw);
  if (Math.abs(angle) < Math.PI / 3) return { view: 'front', dir: 1 };
  if (Math.abs(angle) > Math.PI * 2 / 3) return { view: 'back', dir: 1 };
  return { view: 'side', dir: Math.sign(angle) || 1 };
}

const expressions = {
  calm: 'neutral', neutral: 'neutral', angry: 'angry', mad: 'angry', wide: 'surprised',
  shocked: 'surprised', shock: 'surprised', scared: 'worried', startled: 'surprised',
  nervous: 'worried', worried: 'worried', pale: 'worried', sad: 'sad', unhappy: 'sad',
  smile: 'happy', happy: 'happy', grin: 'happy', proud: 'proud', smug: 'smug',
  smirk: 'smirk', tired: 'tired', asleep: 'closed', closed: 'closed', wink: 'wink', stress: 'worried', confusion: 'worried',
};

export function styxExpression(mood) {
  return expressions[mood] ?? 'neutral';
}

const handShapes = { relaxed: 'fist', grip: 'fist', fist: 'fist', open: 'open', point: 'point', thumb: 'thumb' };

export function applyStyxHands(pose, hands) {
  for (const [side, field] of [['left', 'hL'], ['right', 'hR']]) {
    const shape = hands?.[side];
    if (shape === undefined) continue;
    if (!Object.hasOwn(handShapes, shape)) throw new RangeError('Unknown Styx hand gesture: ' + shape);
    pose[field] = handShapes[shape];
  }
}

/** Place the actor root on a support plane and clear the supplied X/Z bounds. */
export function placeStyxRoot([x, y, z], { floorY = y, radius = 0, obstacles = [] } = {}) {
  const bounds = obstacles.map(({ minX, maxX, minZ, maxZ }) => [
    minX - radius, maxX + radius, minZ - radius, maxZ + radius,
  ]);
  const clear = (px, pz) => bounds.every(([left, right, back, front]) =>
    px <= left || px >= right || pz <= back || pz >= front);
  if (clear(x, z)) return [x, floorY, z];
  const xs = [x, ...bounds.flatMap(([left, right]) => [left, right])];
  const zs = [z, ...bounds.flatMap(([, , back, front]) => [back, front])];
  let best;
  let bestDistance = Infinity;
  for (const px of xs) {
    for (const pz of zs) {
      const distance = (px - x) ** 2 + (pz - z) ** 2;
      if (distance >= bestDistance || !clear(px, pz)) continue;
      best = [px, floorY, pz];
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Compute a collision-free seated root [x, y, z] for a Styx character on a chair, bench, or wheelchair.
 * Aligns the seated hip plane (seatHip * scale) to seat.seatY and shifts the card plane forward
 * along facingYaw by `clearance` meters so backrests do not slice through the torso.
 */
export function seatStyxActor(seat, {
  scale = 1,
  clearance = 0.14,
  seatHip = 0.5,
  facingYaw = 0,
} = {}) {
  const x = (seat?.x ?? 0) + Math.sin(facingYaw) * clearance;
  const z = (seat?.z ?? 0) + Math.cos(facingYaw) * clearance;
  const seatY = seat?.seatY ?? 0.45;
  const y = Number((seatY - seatHip * scale).toFixed(4));
  return [Number(x.toFixed(4)), y, Number(z.toFixed(4))];
}
