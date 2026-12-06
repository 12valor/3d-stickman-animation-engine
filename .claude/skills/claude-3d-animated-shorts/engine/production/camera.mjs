export const FRAMINGS = Object.freeze([
  'extreme-close-up', 'close-up', 'medium-close-up', 'medium', 'wide', 'extreme-wide',
  'over-the-shoulder', 'point-of-view', 'low-angle', 'high-angle', 'top-down', 'macro',
  'cross-section', 'environmental-reveal', 'reaction',
]);

const smooth = (t) => t * t * (3 - 2 * t);
const sine = (t) => Math.sin(Math.PI * t);
const snap = (t) => smooth(Math.min(1, t * 3.8));

// Tuple order: right, up, away from the target, field of view, roll, normalized focus change.
const MOVEMENTS = {
  static: () => [],
  'dolly-push': (t) => [0, 0, -0.65 * smooth(t)],
  'dolly-pull': (t) => [0, 0, 0.75 * smooth(t)],
  'crash-zoom': (t) => [0, 0, 0, -16 * snap(t)],
  'snap-zoom': (t) => [0, 0, 0, -9 * snap(t)],
  'whip-pan': (t) => [1.2 * smooth(t), 0, 0, 0, 0.05 * sine(t)],
  tracking: (t) => [0.65 * smooth(t), 0, 0],
  orbit: (t) => [0.6 * sine(t / 2), 0.07 * sine(t), -0.15 * smooth(t)],
  crane: (t) => [0.25 * smooth(t), 0.8 * smooth(t), 0.2 * smooth(t)],
  pedestal: (t) => [0, 0.65 * smooth(t), 0],
  handheld: (t) => [0.04 * Math.sin(19 * t), 0.03 * Math.sin(27 * t), 0, 0, 0.012 * Math.sin(13 * t)],
  parallax: (t) => [0.45 * smooth(t), 0, -0.13 * smooth(t)],
  'rack-focus': (t) => [0, 0, 0, 0, 0, smooth(t)],
  follow: (t) => [0, 0.12 * sine(t), -0.15 * smooth(t)],
  reveal: (t) => [0.5 * smooth(t), 0.2 * smooth(t), 0.37 * smooth(t)],
  recoil: (t) => [0, 0.18 * sine(t) ** 2, 1.6 * t * (1 - t) ** 4, 0, 0.05 * sine(t) ** 2],
};

export const CAMERA_MOVEMENTS = Object.freeze(Object.keys(MOVEMENTS));
const clamp = (value) => Math.max(0, Math.min(1, value));

export function sampleCameraMovement(movement, progress, intensity = 1) {
  if (!Object.hasOwn(MOVEMENTS, movement)) throw new RangeError('Unknown camera movement: ' + movement);
  const [x = 0, y = 0, z = 0, fov = 0, roll = 0, focus = 0] = MOVEMENTS[movement](clamp(progress));
  const strength = clamp(intensity);
  return { x: x * strength, y: y * strength, z: z * strength, fov: fov * strength,
    roll: roll * strength, focus: focus * strength };
}

export function frameSubject({ width, height, depth = 0, aspect = 9 / 16, fov = 45, near = 0.05, fill = 0.82, cameraRadius = 0.05 }) {
  const values = [width, height, depth, aspect, fov, near, fill, cameraRadius];
  if (!values.every(Number.isFinite) || width <= 0 || height <= 0 || depth < 0 || aspect <= 0 ||
      fov <= 0 || fov >= 180 || near <= 0 || fill <= 0 || fill > 1 || cameraRadius < 0) {
    throw new RangeError('Invalid camera or subject bounds');
  }
  const verticalTangent = Math.tan(fov * Math.PI / 360);
  const horizontalTangent = verticalTangent * aspect;
  const projectedDistance = Math.max(width / (2 * horizontalTangent), height / (2 * verticalTangent)) / fill;
  return { distance: depth / 2 + Math.max(projectedDistance, near + cameraRadius), fill };
}

// Use a scene adapter's target-to-position obstruction hit distance, when available.
export function constrainCameraDistance(distance, { minimum, obstruction = Infinity, clearance = 0.12 }) {
  if (!Number.isFinite(distance) || !Number.isFinite(minimum) || minimum <= 0 ||
      Number.isNaN(obstruction) || obstruction < 0 || !Number.isFinite(clearance) || clearance < 0) {
    throw new RangeError('Invalid camera collision bounds');
  }
  const maximum = obstruction - clearance;
  if (maximum < minimum) return { distance: minimum, fits: false };
  return { distance: Math.min(maximum, Math.max(minimum, distance)), fits: true };
}
