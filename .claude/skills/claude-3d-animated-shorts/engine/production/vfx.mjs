const PRESETS = {
  dust: ['physical', 'particles', '#d5bc99'],
  debris: ['physical', 'particles', '#9e7052'],
  sparks: ['physical', 'particles', '#ffdc87'],
  smoke: ['physical', 'cloud', '#a9a9a3'],
  'water-splash': ['physical', 'particles', '#c5eeff'],
  rain: ['physical', 'trails', '#a0bfce'],
  fire: ['physical', 'cloud', '#ff9458'],
  steam: ['physical', 'cloud', '#e4eff0'],
  fragments: ['physical', 'particles', '#b69b81'],
  impact: ['physical', 'ring', '#fff3d0'],
  shockwave: ['physical', 'ring', '#e2e7e9'],
  'surface-disturbance': ['physical', 'ring', '#a2d6f1'],
  'directional-trail': ['motion', 'trails', '#f3f7fa'],
  'speed-lines': ['motion', 'trails', '#fff5de'],
  'impact-frame': ['motion', 'ring', '#fff2c2'],
  'subject-emphasis': ['motion', 'brackets', '#ffe2a6'],
  focus: ['cinematic', 'spotlight', '#161517'],
  haze: ['cinematic', 'cloud', '#bbc7c7'],
  'light-flash': ['cinematic', 'glow', '#fff4c9'],
  'exposure-accent': ['cinematic', 'glow', '#fff7ea'],
  'animated-arrow': ['educational', 'arrow', '#fff0a5'],
  measurement: ['educational', 'measure', '#f2f6fc'],
  comparison: ['educational', 'measure', '#f2f6fc'],
  highlight: ['educational', 'brackets', '#fff0a5'],
  magnification: ['educational', 'ring', '#fff0a5'],
  spotlight: ['comedy', 'spotlight', '#15121b'],
};

export const VFX_PRESETS = Object.freeze(Object.fromEntries(
  Object.entries(PRESETS).map(([name, [category, shape, color]]) => [
    name, Object.freeze({ category, shape, color }),
  ]),
));

export function sampleEffect(event, frame, { resolveTarget } = {}) {
  const preset = Object.hasOwn(VFX_PRESETS, event.preset) ? VFX_PRESETS[event.preset] : null;
  if (!preset || frame < event.start || frame >= event.end) return null;
  const progress = (frame - event.start) / (event.end - event.start);
  const impact = preset.shape === 'ring' || event.preset === 'light-flash';
  const envelope = impact ? (1 - progress) ** 1.6 : Math.min(1, 0.35 + progress * 4, (1 - progress) * 3);
  const position = (event.target && resolveTarget?.(event.target)) ?? event.position ?? [0.5, 0.5];
  return { ...preset, progress, opacity: Math.min(0.65, (event.intensity ?? 0.45) * envelope),
    position, direction: event.direction ?? [0, -1], scale: event.scale ?? 1, label: event.label };
}

function particle(ctx, index, progress, rng, size, cloud) {
  const spread = (rng(index * 3) - 0.5) * size * 3;
  const distance = (0.3 + rng(index * 3 + 1)) * size * progress * 3;
  const radius = size * (cloud ? 0.1 : 0.02) * (0.5 + rng(index * 3 + 2));
  ctx.beginPath();
  ctx.arc(distance, spread * (0.24 + progress), radius, 0, 2 * Math.PI);
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawEffects(ctx, effects, frame, { width, height, resolveTarget }) {
  for (const event of effects) {
    const sample = sampleEffect(event, frame, { resolveTarget });
    if (!sample || sample.opacity <= 0) continue;
    const { shape, color, opacity, position, direction, progress, scale, label } = sample;
    const x = position[0] * width;
    const y = position[1] * height;
    const size = Math.min(width, height) * 0.16 * scale;
    const seed = [...event.id].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) | 0, 0);
    const rng = (index) => {
      const value = Math.sin(seed * 0.011 + index * 12.9898) * 43758.5453;
      return value - Math.floor(value);
    };
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, size * 0.018);
    ctx.lineCap = 'round';
    if (shape === 'spotlight' || shape === 'glow') {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, size * (shape === 'glow' ? 2.5 : 4.2));
      gradient.addColorStop(0, shape === 'glow' ? color : 'transparent');
      gradient.addColorStop(shape === 'glow' ? 1 : 0.35, 'transparent');
      if (shape === 'spotlight') gradient.addColorStop(1, color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.translate(x, y);
      if (['cloud', 'particles', 'trails', 'arrow', 'measure'].includes(shape)) {
        ctx.rotate(Math.atan2(direction[1], direction[0]));
      }
      if (shape === 'ring') {
        ctx.beginPath();
        ctx.ellipse(0, 0, size * (0.2 + progress), size * (0.13 + progress * 0.75), 0, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (shape === 'cloud' || shape === 'particles') {
        for (let i = 0; i < 18; i++) particle(ctx, i, progress, rng, size, shape === 'cloud');
      } else if (shape === 'trails') {
        for (let i = 0; i < 7; i++) {
          const offset = (rng(i * 3) - 0.5) * size * 2.8;
          const lead = (rng(i * 3 + 1) + progress) * size * 2;
          line(ctx, lead - size * (0.3 + rng(i * 3 + 2)), offset, lead, offset);
        }
      } else if (shape === 'brackets') {
        for (const horizontal of [-1, 1]) {
          for (const vertical of [-1, 1]) {
            line(ctx, horizontal * size, vertical * size, horizontal * size * 0.73, vertical * size);
            line(ctx, horizontal * size, vertical * size, horizontal * size, vertical * size * 0.73);
          }
        }
      } else if (shape === 'arrow' || shape === 'measure') {
        const tip = size * (0.35 + Math.min(1, progress * 3));
        line(ctx, -size, 0, tip, 0);
        if (shape === 'arrow') {
          line(ctx, tip, 0, tip - size * 0.23, size * 0.14);
          line(ctx, tip, 0, tip - size * 0.23, -size * 0.14);
        } else {
          line(ctx, -size, -size * 0.13, -size, size * 0.13);
          line(ctx, tip, -size * 0.13, tip, size * 0.13);
        }
      }
    }
    if (label) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = '700 ' + Math.round(size * 0.24) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - size * 0.32, width * 0.7);
    }
    ctx.restore();
  }
}
