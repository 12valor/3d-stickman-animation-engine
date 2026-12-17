# Office Click production workflow

The skill directs the story and builds the episode. Three.js runs the scene, the timeline coordinates its tracks, and FFmpeg assembles and checks the deliverable.

## Author the production

1. Research the idea and record factual sources. Build and rank five distinct opening candidates with `director.mjs`. Use the profile and shot recommendations as a first pass. Review the suggested hooks for accuracy and use original stories, shots and performances.
2. Time the real narration or the required visual action. Transcribe or import aligned word timestamps. Mark the hook, context, complications, reversal, reveal and payoff at exact frames. Describe what the viewer should see, understand and feel. Put the intended focus, physical consequence and reaction in the production plan.
3. Declare asset IDs and build or reuse the sets, characters and props. Author the scene against the active timeline shot and tracks. Resolve spatial targets to points or bounds in the scene. Use `reactionBeats` and `samplePerformance` in `acting.mjs` for anticipation, contact and reaction. Map their sampled values to the rig, then place hands and feet against the actual objects. Compose every wide/medium set with foreground, midground, and background layers using `/styx/environment.mjs` (gradient sky dome, calibrated daylight/interior lighting, swaying foliage, street furniture, staggered background NPCs, and period-accurate architecture) so no shot sits on an empty plane or blank sky, and verify furniture heights never intersect character faces. Use the original set modules for environment geometry where appropriate.
4. Preload the scene and assets. The episode page exposes `window.DUR`, `window.ready` and `window.frame(seconds)`. Seeking should reproduce the same image regardless of previous frames. There should be a visible subject or action on frame 0. Review where the camera looks at every scene change.
5. Build the aligned mix from sound events and narration. Generate captions from the same timing data. Use phone-safe placement, a white face with dark outline and restrained semantic emphasis. Keep subtitles away from key action and platform controls.
6. Render a complete preview. Review the full animatic with sound, then inspect around cuts and prop contacts. A visual beat can sit inside a long camera move if it introduces new information. A high-energy scene can still slow briefly for a reaction or a readable explanation.
7. Render the final only after the animatic review. Inspect the shot sheet and full playback. Record unresolved issues and label the scores as internal creative assessments.

## Production settings

| Control | Where to set it |
| --- | --- |
| Duration and fps | Plan `duration` in seconds and integer `fps`. There must be exactly `duration × fps` frames. |
| Aspect ratio | Choose even `width` and `height`, such as 1080×1920 for 9:16. |
| Energy | Plan `profile` as `balanced`, `high-energy`, or `hyper-energy`. High energy is the entertainment default. |
| Story mode | Plan `mode` as educational, scientific, historical, comedy, mystery, survival, emotional, unexpected-facts, hypothetical or plot-twist. |
| Environment realism | Describe the target and sources for each environment asset. Build the detail level into its scene implementation and use shared geometry and materials. |
| Camera and VFX | Select shot framing and movement, then author intensity on the cue or pass a project-specific override into the preset. Use softer choices to protect readability. |
| Voiceover | Supply aligned narration in the plan and pass the WAV mix with `--audio`. An episode with no required voice can be exported without narration. |
| Preview and final | `--preview` fits the planned aspect inside a 768-pixel long edge. Omit it for the plan resolution. `--quality draft\|standard\|master` controls compression. |

The plan uses inclusive start frames and exclusive end frames. Use the [timeline schema](../engine/production/SCHEMA.md) and tests in `engine/production`. Human or agent judgment still selects the story, builds bespoke sets, resolves exact hand contact and approves composition.

## Styx performance and set handoff

- Use the native Styx limb and hand cards in every shot, including background performers. For new stickman characters set `bigArms: false`. Set `actor.state.hands` to an object with optional `left` and `right` fields using `relaxed`, `grip`, `open`, `point`, or `thumb`. The engine keeps the pose preset on an unspecified side. Rest the off-hand naturally and reserve raised gestures for a visible action.
- Keep props in the Three.js depth pass. Use `actor.attachProp('rightHand', prop)` with the model origin at the grip, and use its returned detach function at the handoff. Author the reach, contact, shift of weight, and release. Check the fingers, handle, sleeves, and prop from the final camera around those frames.
- Give each actor a consistent height and an explicit support surface for the shot. For grounded shots set `actor.state.staging = {floorY, radius, obstacles}` with X/Z bounds `{minX,maxX,minZ,maxZ}` in world coordinates. For seated shots (chairs, benches, wheelchairs), compute collision-free root coordinates with `seatStyxActor({x, z, seatY}, {scale, clearance, facingYaw})` from `/styx/styx-motion.mjs`, prefer armless/wide-clearance foreground seats, and frame toward the open front of the seat so backrests never intersect character cards.
- Author substantial settings in Blender using real licensed CC0/CC-BY architectural assets and PBR textures (Poly Haven, Kenney, Quaternius, ambientCG), separate wall/door/frame planes cleanly (`>= 0.05 m`) to eliminate Z-fighting, and export self-contained GLBs into the episode's `scene` folder. Track every third-party asset in `<episode>/assets-manifest.json` and run `engine/production/assets-manifest.cjs` to verify commercial licenses and generate `ASSET_SOURCES.md`. Load sets with `loadStyxSet` and standalone props with `loadStyxProp` from `/styx/set-model.mjs`.
- Enable physically lit, shadow-responsive Styx characters with `makeEpisodePost(renderer, scene, camera, {litCharacters: true, vignette: false, bloom: 0.05})`, `configureShadowLight(sun)` and optional `applyHdriEnvironment(renderer, scene, hdrUrl)` from `/styx/lighting.mjs`. Check bright illuminated sides, shadowed opposite sides, cast shadows, and sun-to-shade transitions before the full render.
- Use the supplied narration as the timing reference and cue Foley to visible contacts. Configure audio modes per brief via `engine/production/audio.py` (`--no-music`, `--minimal-sfx`, `--no-sfx`, `--hard-cut-frame <N>`) or `plan.audio`. Keep captions optional (`tracks.captions: []` when no subtitles are requested). Review each preview `.shots.jpg` contact sheet and key frames around grips, seats, furniture, and transitions before final export.

## Commands on Windows

Run these from the repository root after the normal asset and npm setup in the root README. Python audio helpers use NumPy and SciPy.

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$runner = "$engine/production/render-production.cjs"
$episode = node "$engine/production/new-episode.cjs" my-short
$plan = "$episode/scene/plan.json"
$mix = "$episode/mix.wav"
$env:CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

# Report available compute and encoding capabilities.
node $runner --hardware

# After authoring the story and plan in the episode's scene folder:
node "$engine/production/plan.cjs" "$episode/scene/story.json"

# Verify the production timeline and declared assets.
node $runner $plan --validate

# Verify third-party asset licenses and generate ASSET_SOURCES.md.
node "$engine/production/assets-manifest.cjs" "$episode/assets-manifest.json"

# Build a mix using the episode's frame cues and aligned narration.
# Optional flags: --no-music, --minimal-sfx, --no-sfx, --hard-cut-frame <N>
python "$engine/production/audio.py" $plan $mix --voice "$episode/narration-aligned.wav" --no-music --minimal-sfx

# Full running animatic and final (use --prune-cache on final to clean stale frame caches).
node $runner $plan "$episode/renders/preview.mp4" --preview --audio $mix
node $runner $plan "$episode/renders/final.mp4" --audio $mix --prune-cache

# Regenerate just this shot at preview resolution, using its plan ID.
node $runner $plan "$episode/renders/preview.mp4" --preview --shots opening --audio $mix

# Rerun a standalone verification.
node "$engine/production/qa.cjs" $plan "$episode/renders/final.mp4"

# Run all engine unit tests.
node --test "$engine/production/production.test.mjs" "$engine/production/acting.test.mjs" "$engine/production/assets.test.mjs" "$engine/production/render-utils.test.cjs" "$engine/production/workspace.test.cjs" "$engine/styx/styx-motion.test.mjs" "$engine/styx/cast-registry.test.mjs" "$engine/styx/effect-motion.test.mjs" "$engine/styx/environment.test.mjs"
```

For an existing episode, point `$episode` at its folder and skip the creation command. Set `page` in your plan to the HTML file relative to the plan. Keep the entry page and its JS and visual assets in the `scene` folder. Set the import map to load Three.js from `/node_modules/three` and import the shared rig and production modules from `/stickrig.js` and `/production/`. The local renderer mounts the episode source directory under `/__episode__/`. The audio mixer resolves file-backed cues relative to the plan. Use original or licensed recordings and record their provenance. For a silent episode, omit the audio arguments.

Use `woosh`, `ding`, `shine` and `pop` by name in `tracks.audio`. The shared mixer reads the supplied recordings from `engine/production/sounds`, even when the episode lives in a different folder. A custom mixer can load those same FLAC files. These recordings were supplied by the user. Choose cue length, level and placement to fit the action and narration.

```json
{"id":"object-reveal","start":120,"end":142,"layer":"reveal","preset":"shine","gain":0.12}
```

For a fresh narration, run the existing `tools/tts.mjs` helper from a directory containing your episode's `script.json`. It outputs `voice_raw.mp3` and `timing_raw.json`. Set `VOICE`, `LANG_CODE` and `MODEL` for your take. The helper reads the ElevenLabs key from the configured environment or the local user profile. Adjust clip timing and align words before mixing. The scoring command supports a `seed` with `subject`, `action`, `question`, `consequence` and `payoff` when you need its five opening drafts. Put scored options in `hooks` and rerun it to see the ranking.

The workspace defaults to `%USERPROFILE%\Stickman Productions`. Set `STICKMAN_PRODUCTIONS_DIR` to change it. Both locations must be outside the Git checkout. The renderer caches JPEGs in `.frame-cache` under that workspace. An interrupted capture resumes at missing frames. Selecting shots rebuilds only those frame ranges in the matching cache. If other ranges are absent, run the regular command afterward to fill them. Changes to the plan, scene, engine sources, assets or capture resolution select a fresh cache. The runner decodes and validates the completed MP4 and writes a JSON report and a shot contact sheet next to it. Keep one GPU capture active per machine. Chrome renders the scene using WebGL and FFmpeg handles encoding and audio.

## Review rubric

Score each category on a 1–5 internal scale. Give each score a specific observation and, where possible, a timestamp.

| Category | What earns a high score |
| --- | --- |
| Hook and story clarity | The subject and visual question are clear from the start, and new information arrives at each beat. |
| Progression and payoff | Complications build toward a reversal or payoff the opening sets up. |
| Acting and continuity | Character identity, attention, stance, hand contact and reactions read across angles. |
| Camera | Each move gives a better view of the action, and the subject remains easy to find after edits. |
| VFX and visuals | Effects expose a physical consequence, useful comparison or emotional beat. Environments feel grounded and retain their spatial identity. |
| Sound and captions | Narration is intelligible, contact sounds land with the picture, and captions fit the vertical frame. |

Technical checks cover frame dimensions and count, rate, duration, decode errors, declared assets, black intervals, low-motion intervals, and measured audio loudness. Review small overlaps, bad eyelines, object penetration, caption occlusion, inaccurate materials and perceptual synchronization visually and by listening. A low-motion warning may identify an intentional beat rather than a fault.
