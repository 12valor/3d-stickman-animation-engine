export const PROFILES = Object.freeze({
  balanced: Object.freeze({ camera: 0.5, vfx: 0.45, reaction: 0.6, shotSeconds: [0.9, 3.5] }),
  'high-energy': Object.freeze({ camera: 0.75, vfx: 0.65, reaction: 0.8, shotSeconds: [0.65, 2.8] }),
  'hyper-energy': Object.freeze({ camera: 0.95, vfx: 0.8, reaction: 1, shotSeconds: [0.5, 2.5] }),
});

export const MODES = Object.freeze([
  'educational', 'scientific', 'historical', 'comedy', 'mystery', 'survival', 'emotional',
  'unexpected-facts', 'hypothetical', 'plot-twist',
]);

const MODE_ENERGY = {
  educational: 0.85, scientific: 0.72, historical: 0.85,
  comedy: 0.92, mystery: 0.85, emotional: 0.64,
};

export function getProfile(profile = 'high-energy', mode = 'educational', overrides = {}) {
  if (!Object.hasOwn(PROFILES, profile)) throw new RangeError('Unknown production profile: ' + profile);
  if (!MODES.includes(mode)) throw new RangeError('Unknown storytelling mode: ' + mode);
  const source = PROFILES[profile];
  const factor = MODE_ENERGY[mode] ?? 1;
  const result = { shotSeconds: [...source.shotSeconds] };
  for (const key of ['camera', 'vfx', 'reaction']) {
    const value = overrides[key] ?? source[key] * factor;
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new RangeError(key + ' intensity must be between 0 and 1');
    }
    result[key] = value;
  }
  return result;
}

export function generateHookCandidates({ subject, action, question, consequence, payoff }) {
  for (const [key, value] of Object.entries({ subject, action, question, consequence, payoff })) {
    if (typeof value !== 'string' || !value.trim()) throw new TypeError('Provide hook source ' + key);
  }
  return [
    { approach: 'question', text: question, visual: action },
    { approach: 'action', text: `Watch what happens after ${action}.`, visual: action },
    { approach: 'consequence', text: `The result of ${action}? ${consequence}.`, visual: consequence },
    { approach: 'object', text: `It starts with ${subject}. Watch for ${payoff}.`, visual: subject },
    { approach: 'payoff', text: `How does ${action} lead to ${payoff}?`, visual: payoff },
  ];
}

const HOOK_WEIGHTS = {
  clarity: 0.2, curiosity: 0.2, visualPotential: 0.2,
  emotionalRelevance: 0.1, originality: 0.1, accuracy: 0.2,
};

export function rankHooks(candidates) {
  if (!Array.isArray(candidates) || new Set(candidates.map(({ text }) => text?.trim().toLowerCase()).filter(Boolean)).size < 5) {
    throw new TypeError('Provide at least five distinct hooks');
  }
  return candidates.map((candidate) => {
    const { scores = {}, text } = candidate;
    if (typeof text !== 'string' || !text.trim()) throw new TypeError('Hook text must be non-empty');
    let score = 0;
    for (const [dimension, weight] of Object.entries(HOOK_WEIGHTS)) {
      if (!Number.isFinite(scores[dimension]) || scores[dimension] < 0 || scores[dimension] > 5) {
        throw new RangeError('Hook score ' + dimension + ' must be between 0 and 5');
      }
      score += scores[dimension] * weight;
    }
    return { ...candidate, score, eligible: candidate.supported !== false && scores.accuracy >= 4 };
  }).sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score);
}

function treatment(beat, mode, camera) {
  const { purpose, subject, emotion } = beat;
  if (purpose === 'explain') {
    if (subject === 'internal-structure') return ['cross-section', 'static'];
    if (subject === 'mechanism' || mode === 'scientific') return ['macro', 'static'];
    return ['over-the-shoulder', 'static'];
  }
  if (purpose === 'payoff' || (mode === 'comedy' && purpose === 'reaction')) return ['reaction', 'static'];
  if (purpose === 'reaction' || emotion === 'surprise') return ['reaction', camera > 0.65 ? 'snap-zoom' : 'static'];
  if (subject === 'large-object') return ['low-angle', camera > 0.65 ? 'orbit' : 'reveal'];
  if (purpose === 'impact') return ['medium-close-up', camera > 0.6 ? 'recoil' : 'static'];
  if (purpose === 'chase' || subject === 'moving-subject') return ['medium', 'tracking'];
  if (purpose === 'reveal' || purpose === 'discovery') return ['environmental-reveal', mode === 'mystery' ? 'rack-focus' : 'reveal'];
  if (emotion === 'realization' || mode === 'emotional') return ['close-up', 'dolly-push'];
  if (purpose === 'hook') return subject === 'object' ? ['macro', 'parallax'] : ['close-up', camera > 0.65 ? 'dolly-push' : 'static'];
  if (purpose === 'context') return ['wide', 'static'];
  return ['medium', 'static'];
}

export function recommendShots(beats, { profile, mode = 'educational', overrides } = {}) {
  const { camera } = getProfile(profile, mode, overrides);
  const shots = [];
  for (const beat of beats) {
    const [framing, movement] = treatment(beat, mode, camera);
    const previous = shots.at(-1);
    if (previous && previous.end === beat.start && previous.framing === framing &&
        previous.movement === movement && previous.target === beat.target &&
        previous.environment === beat.environment && previous.purpose === beat.purpose) {
      previous.end = beat.end;
      previous.beats.push(beat.id);
      continue;
    }
    shots.push({
      id: 'shot-' + beat.id, start: beat.start, end: beat.end, beats: [beat.id],
      target: beat.target, purpose: beat.purpose, framing, movement, intensity: camera,
      environment: beat.environment, characters: beat.characters ?? [], props: beat.props ?? [],
      transition: 'hard-cut',
    });
  }
  return shots;
}
