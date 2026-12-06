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
