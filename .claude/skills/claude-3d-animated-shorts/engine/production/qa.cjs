const { spawnSync } = require('node:child_process');
const { parseArgs } = require('node:util');
const { readFileSync } = require('node:fs');
const { dimensions } = require('./render-utils.cjs');

function run(program, args, options = {}) {
  const result = spawnSync(program, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${program} exited with ${result.status}: ${result.stderr || ''}`);
  return result;
}

function inspectMedia(video, plan, { preview = false, audioExpected = true } = {}) {
  const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', video]).stdout);
  const picture = probe.streams.find(stream => stream.codec_type === 'video');
  const audio = probe.streams.find(stream => stream.codec_type === 'audio');
  const errors = [], warnings = [];
  const [width, height] = dimensions(plan.width, plan.height, preview);
  const expectedFrames = Math.round(plan.duration * plan.fps);
  if (!picture) errors.push('Video stream is missing');
  else {
    const [numerator, denominator] = picture.avg_frame_rate.split('/').map(Number);
    if (picture.width !== width || picture.height !== height) errors.push(`Expected ${width}×${height}`);
    if (Number(picture.nb_read_frames) !== expectedFrames) errors.push(`Expected ${expectedFrames} decoded frames`);
    if (Math.abs(numerator / denominator - plan.fps) > .001) errors.push(`Expected ${plan.fps} fps`);
  }
  if (!Number.isFinite(Number(probe.format.duration)) || Math.abs(Number(probe.format.duration) - plan.duration) > 1 / plan.fps) {
    errors.push(`Expected a ${plan.duration}-second container`);
  }
  if (audioExpected && !audio) errors.push('Audio stream is missing');

  // FFmpeg decodes every frame. A freeze flag is evidence of low motion, so it needs visual review.
  const freezeDuration = { balanced: .55, 'high-energy': .34, 'hyper-energy': .24 }[String(plan.profile).toLowerCase()] || .34;
  const filters = [];
  if (picture) filters.push('-vf', `freezedetect=n=-50dB:d=${freezeDuration},blackdetect=d=.12:pix_th=.05`);
  if (audio) filters.push('-af', 'ebur128=peak=true');
  const scan = run('ffmpeg', ['-hide_banner', '-nostats', '-xerror', '-i', video, ...filters, '-f', 'null', '-']).stderr;
  const freezes = [...scan.matchAll(/freeze_start:\s*([\d.]+)/g)].map(match => {
    const seconds = Number(match[1]);
    const frame = Math.round(seconds * plan.fps);
    const shot = plan.shots.find(range => frame >= range.start && frame < range.end);
    return { seconds, shot: shot?.id, intentional: Boolean(shot?.hold || shot?.intentionalHold) };
  });
  for (const freeze of freezes.filter(freeze => !freeze.intentional)) {
    warnings.push(`Review low motion at ${freeze.seconds}s${freeze.shot ? ' in ' + freeze.shot : ''}`);
  }
  const blackIntervals = [...scan.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)/g)].map(match => match.slice(1).map(Number));
  if (blackIntervals.length) warnings.push('Review detected near-black intervals');
  const summary = scan.split('Summary:').at(-1);
  const loudness = audio ? {
    integratedLufs: Number(summary.match(/I:\s*(-?[\d.]+) LUFS/)?.[1] ?? NaN),
    truePeakDb: Number(summary.match(/Peak:\s*(-?[\d.]+) dBFS/)?.[1] ?? NaN),
  } : null;
  if (loudness?.truePeakDb > -.5) warnings.push('Review the mix for limited true-peak headroom');
  return { ok: errors.length === 0, errors, warnings, width: picture?.width, height: picture?.height, decodedFrames: Number(picture?.nb_read_frames), fps: picture?.avg_frame_rate, duration: Number(probe.format.duration), audio: audio?.codec_name || null, loudness, freezes, blackIntervals };
}

module.exports = { run, inspectMedia };

if (require.main === module) {
  try {
    const { values, positionals } = parseArgs({ options: { preview: { type: 'boolean' }, silent: { type: 'boolean' } }, allowPositionals: true });
    const [plan, video] = positionals;
    if (positionals.length !== 2) throw new Error('Usage: node production/qa.cjs plan.json video.mp4 [--preview] [--silent]');
    const report = inspectMedia(video, JSON.parse(readFileSync(plan, 'utf8')), { preview: values.preview, audioExpected: !values.silent });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
