import { MODES, PROFILES } from './director.mjs';
import { CAMERA_MOVEMENTS, FRAMINGS } from './camera.mjs';
import { VFX_PRESETS } from './vfx.mjs';

const ASSET_GROUPS = ['environments', 'characters', 'props'];
export const TRACKS = ['animation', 'camera', 'vfx', 'audio', 'captions'];

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const string = (value) => typeof value === 'string' && value.trim() !== '';
const containsFrame = ({ start, end }, frame) => start <= frame && frame < end;
const frameCount = (plan) => Math.round(plan.duration * plan.fps);

export function getProductionFrame(plan, frame) {
  if (!Number.isSafeInteger(frame) || frame < 0 || frame >= frameCount(plan)) {
    throw new RangeError('Frame is outside the production timeline');
  }
  return {
    shot: plan.shots.find((shot) => containsFrame(shot, frame)),
    beat: plan.beats.find((beat) => containsFrame(beat, frame)),
    tracks: Object.fromEntries(TRACKS.map((track) => [
      track, plan.tracks[track].filter((event) => containsFrame(event, frame)),
    ])),
  };
}

export function validateProduction(plan) {
  const errors = [];
  const warnings = [];
  const error = (path, message) => errors.push({ path, message });
  if (!object(plan)) return { ok: false, errors: [{ path: '', message: 'Expected a production object' }], warnings, totalFrames: 0 };

  if (!Number.isFinite(plan.duration) || plan.duration <= 0) error('duration', 'Expected positive duration in seconds');
  for (const field of ['fps', 'width', 'height']) {
    if (!Number.isSafeInteger(plan[field]) || plan[field] <= 0) error(field, 'Expected a positive integer');
  }
  const totalFrames = frameCount(plan);
  if (!Number.isSafeInteger(totalFrames) || totalFrames <= 0) error('duration', 'Duration and frame rate must yield a positive safe frame count');
  if (!string(plan.page)) error('page', 'Expected a scene page relative to the episode plan');
  if (!Object.hasOwn(PROFILES, plan.profile)) error('profile', 'Unknown production profile');
  if (!MODES.includes(plan.mode)) error('mode', 'Unknown storytelling mode');

  function requireArray(value, path) {
    if (Array.isArray(value)) return value;
    error(path, 'Expected an array');
    return [];
  }

  function rowId(value, path, ids) {
    if (!object(value)) {
      error(path, 'Expected an object');
      return false;
    }
    if (!string(value.id)) error(path + '.id', 'Expected a non-empty ID');
    else if (ids.has(value.id)) error(path + '.id', 'Duplicate ID ' + value.id);
    else ids.add(value.id);
    return true;
  }

  const hasInterval = (value) => Number.isSafeInteger(value.start) && Number.isSafeInteger(value.end) &&
    value.start >= 0 && value.start < value.end && value.end <= totalFrames;

  function interval(value, path) {
    if (!hasInterval(value)) {
      error(path, 'Expected integer frames satisfying 0 <= start < end <= ' + totalFrames);
      return false;
    }
    return true;
  }

  const allAssets = new Set();
  const assetIds = {};
  for (const group of ASSET_GROUPS) {
    const key = 'assets.' + group;
    assetIds[group] = new Set();
    requireArray(plan.assets?.[group], key).forEach((entry, index) => {
      const path = key + '[' + index + ']';
      if (!rowId(entry, path, allAssets)) return;
      if (string(entry.id)) assetIds[group].add(entry.id);
      if (entry.path !== undefined && !string(entry.path)) error(path + '.path', 'Expected an engine-relative asset path');
    });
  }

  function reference(value, path, ids, required = false) {
    if ((value !== undefined || required) && !ids.has(value)) error(path, 'Unknown reference ' + String(value));
  }

  function references(values, path, ids) {
    if (values === undefined) return;
    requireArray(values, path).forEach((value, index) => reference(value, path + '[' + index + ']', ids, true));
  }

  const beatIds = new Set();
  const beats = requireArray(plan.beats, 'beats');
  let previousBeatEnd = 0;
  beats.forEach((beat, index) => {
    const path = 'beats[' + index + ']';
    if (!rowId(beat, path, beatIds)) return;
    if (interval(beat, path)) {
      if (beat.start !== previousBeatEnd) error(path + '.start', 'Visual beat intervals must be ordered and contiguous');
      previousBeatEnd = beat.end;
    }
    reference(beat.target, path + '.target', allAssets);
    reference(beat.attention, path + '.attention', allAssets);
    reference(beat.environment, path + '.environment', assetIds.environments);
    references(beat.props, path + '.props', assetIds.props);
  });
  if (previousBeatEnd !== totalFrames) error('beats', 'Visual beats must cover every frame');

  const shotIds = new Set();
  const shots = requireArray(plan.shots, 'shots');
  let previousEnd = 0;
  shots.forEach((shot, index) => {
    const path = 'shots[' + index + ']';
    if (!rowId(shot, path, shotIds)) return;
    if (interval(shot, path)) {
      if (shot.start !== previousEnd) error(path + '.start', 'Shot intervals must be ordered and contiguous');
      previousEnd = shot.end;
    }
    reference(shot.beat, path + '.beat', beatIds);
    references(shot.beats, path + '.beats', beatIds);
    reference(shot.environment, path + '.environment', assetIds.environments, true);
    references(shot.characters, path + '.characters', assetIds.characters);
    references(shot.props, path + '.props', assetIds.props);
    reference(shot.target, path + '.target', allAssets);
    reference(shot.attention, path + '.attention', allAssets);
    if (shot.framing !== undefined && !FRAMINGS.includes(shot.framing)) error(path + '.framing', 'Unknown camera framing');
    if (shot.movement !== undefined && !CAMERA_MOVEMENTS.includes(shot.movement)) error(path + '.movement', 'Unknown camera movement');
  });
  if (previousEnd !== totalFrames) error('shots', 'Shots must cover every frame');
  beats.forEach((beat, index) => reference(beat?.shot, 'beats[' + index + '].shot', shotIds));

  function validateWords(words, path, cue) {
    let previousEnd = 0;
    requireArray(words, path).forEach((word, index) => {
      const field = path + '[' + index + ']';
      if (!object(word) || !string(word.text)) {
        error(field, 'Expected word text and a frame interval');
        return;
      }
      if (!interval(word, field)) return;
      if (word.start < previousEnd) error(field + '.start', 'Words must be ordered without overlaps');
      if (cue && (word.start < cue.start || word.end > cue.end)) error(field, 'Word must stay within its caption');
      previousEnd = word.end;
    });
  }

  if (!object(plan.narration)) error('narration', 'Expected narration metadata (use words: [] for no narration)');
  else {
    if (plan.narration.words !== undefined) validateWords(plan.narration.words, 'narration.words');
    if (plan.narration.phrases !== undefined) validateWords(plan.narration.phrases, 'narration.phrases');
  }

  const trackIds = new Map();
  const trackRows = new Map();
  for (const track of TRACKS) {
    const rows = requireArray(plan.tracks?.[track], 'tracks.' + track);
    const ids = new Set();
    trackIds.set(track, ids);
    trackRows.set(track, rows);
    for (const [index, event] of rows.entries()) rowId(event, 'tracks.' + track + '[' + index + ']', ids);
  }

  for (const [track, rows] of trackRows) {
    const exclusive = new Map();
    for (const [index, event] of rows.entries()) {
      const path = 'tracks.' + track + '[' + index + ']';
      if (!object(event)) continue;
      const timed = interval(event, path);
      reference(event.shot, path + '.shot', shotIds);
      reference(event.beat, path + '.beat', beatIds);
      reference(event.target, path + '.target', allAssets);
      const shot = shots.find((candidate) => candidate?.id === event.shot && event.shot !== undefined);
      if (timed && shot && (event.start < shot.start || event.end > shot.end)) error(path, 'Event must stay within its assigned shot');

      if (track === 'vfx') {
        if (!Object.hasOwn(VFX_PRESETS, event.preset)) error(path + '.preset', 'Unknown VFX preset');
        reference(event.sound, path + '.sound', trackIds.get('audio'));
        if (event.intensity !== undefined && (!Number.isFinite(event.intensity) || event.intensity < 0 || event.intensity > 1)) {
          error(path + '.intensity', 'Effect intensity must be between 0 and 1');
        }
        for (const key of ['position', 'direction']) {
          const point = event[key];
          if (point === undefined) continue;
          if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) {
            error(path + '.' + key, 'Expected a pair of finite numbers');
          }
        }
        if (event.scale !== undefined && (!Number.isFinite(event.scale) || event.scale <= 0)) {
          error(path + '.scale', 'Effect scale must be a positive number');
        }
        if (!string(event.narrativePurpose)) warnings.push({ path, message: 'Describe what this effect communicates' });
      }
      if (track === 'camera') {
        for (const key of ['movement', 'preset']) {
          if (event[key] !== undefined && !CAMERA_MOVEMENTS.includes(event[key])) {
            error(path + '.' + key, 'Unknown camera movement');
          }
        }
      }
      if (track === 'captions') {
        if (!string(event.text)) error(path + '.text', 'Expected caption text');
        if (event.words !== undefined) validateWords(event.words, path + '.words', event);
        if (event.placement !== undefined && !['upper', 'lower'].includes(event.placement)) error(path + '.placement', 'Use upper or lower caption placement');
      }
      const key = track === 'camera' || track === 'captions' ? track
        : track === 'animation' && event.target && event.channel ? JSON.stringify([event.target, event.channel]) : null;
      if (timed && key) {
        const active = exclusive.get(key) ?? [];
        if (active.some(({ start, end }) => event.start < end && start < event.end)) {
          error(path, 'Overlapping events on an exclusive track or animation channel');
        }
        active.push(event);
        exclusive.set(key, active);
      }
    }
  }
  return { ok: errors.length === 0, errors, warnings, totalFrames };
}
