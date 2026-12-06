// Signed offsets are normalized so the scene's adapter can scale them to its own rig.
const poses = {
  realization: [0, .1, .2, .45, .65],
  shock: [-.5, .35, .65, .8, 1],
  fear: [-.55, -.35, .55, .85, .95],
  confusion: [0, -.15, .28, .35, .55],
  excitement: [.2, .38, .7, .75, .88],
  frustration: [.5, -.3, .57, .72, .78],
  disbelief: [-.22, .1, .37, .48, .9],
  point: [.25, -.04, 1, .23, .45],
  run: [.65, .2, .72, .6, .32],
  jump: [.05, 1, .85, .65, .65],
  fall: [.9, -.9, .75, .75, .74],
  reach: [.55, 0, .85, .25, .28],
  grab: [.38, -.10, 1, .33, .5],
  turn: [0, 0, .2, .9, .3],
  look: [0, .09, 0, 1, .32],
  impact: [-.55, -.2, .7, .65, .83],
  interact: [.28, .04, .65, .45, .45],
};

export const ACTION_PRESETS = Object.freeze(Object.keys(poses));
const smooth = t => t * t * (3 - 2 * t);

export function samplePerformance(cue, frame) {
  const { preset, start, contact, end, intensity = 1 } = cue;
  if (!Object.hasOwn(poses, preset)) throw new RangeError('Unknown action preset ' + preset);
  if (!Number.isInteger(start) || !Number.isInteger(contact) || !Number.isInteger(end) ||
      start > contact || contact >= end || !Number.isFinite(intensity) || intensity < 0 || intensity > 1) {
    throw new RangeError('Invalid action timing or intensity');
  }
  if (frame < start || frame >= end) return null;
  const anticipation = frame < contact ? smooth((frame - start) / (contact - start)) : 0;
  const settle = frame < contact ? 0 : (frame - contact) / (end - contact);
  const amount = intensity * (frame < contact ? -.30 * anticipation : (1 - smooth(settle)));
  const followThrough = Math.sin(Math.PI * settle) * (1 - settle) * intensity;
  const [lean, lift, reach, gaze, expression] = poses[preset];
  return {
    anticipation: anticipation * intensity, followThrough,
    lean: lean * amount, lift: lift * amount, reach: reach * amount,
    gaze: gaze * amount, expression: expression * Math.max(0, amount),
  };
}

export function reactionBeats({ start, at, end, delay = 1, reaction = 'shock' }, totalFrames) {
  if (![start, at, end, delay, totalFrames].every(Number.isInteger) ||
      start < 0 || at - start < 2 || delay < 1 || at + delay >= end ||
      end > totalFrames || !Object.hasOwn(poses, reaction)) {
    throw new RangeError('Reaction sequence needs anticipation, contact, and recovery inside the episode');
  }
  const launch = start + Math.floor((at - start) / 2);
  return [
    { role: 'anticipation', start, end: launch },
    { role: 'action', start: launch, end: at },
    { role: 'consequence', start: at, end: at + delay },
    { role: 'reaction', preset: reaction, start: at + delay, contact: at + delay, end },
  ];
}
