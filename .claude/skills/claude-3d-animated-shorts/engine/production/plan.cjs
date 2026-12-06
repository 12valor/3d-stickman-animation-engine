const { readFileSync } = require('node:fs');

async function main() {
  const [path] = process.argv.slice(2);
  if (!path) throw new Error('Usage: node production/plan.cjs story.json');
  const story = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  const { generateHookCandidates, rankHooks, getProfile, recommendShots } = await import('./director.mjs');
  const settings = { profile: story.profile || 'high-energy', mode: story.mode || 'educational', overrides: story.intensity };
  const candidates = story.hooks || generateHookCandidates(story.seed);
  const ranked = story.hooks ? rankHooks(candidates) : null;
  const selectedHook = ranked?.find(candidate => candidate.eligible) || null;
  const shots = recommendShots(story.beats || [], settings);
  console.log(JSON.stringify({
    settings, profile: getProfile(settings.profile, settings.mode, settings.overrides),
    candidates: ranked || candidates, selectedHook, shots,
  }, null, 2));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
