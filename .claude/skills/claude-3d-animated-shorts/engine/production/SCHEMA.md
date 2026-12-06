# Production timeline schema

Plans live with the episode scene in the external productions workspace. Plan times use frames except for `duration` and any raw alignment input. Every range is half-open `[start, end)`. At 30 FPS a 15-second plan ends at boundary 450, and frame 449 is the last frame rendered.

| Field | Contract |
| --- | --- |
| `duration`, `fps`, `width`, `height` | Duration in seconds with integer FPS and pixel dimensions. The frame count is `Math.round(duration * fps)`. |
| `page` | Episode HTML entry point, relative to the plan file. For example, `index.html` next to `plan.json`. |
| `profile`, `mode` | Select values from `PROFILES` and `MODES` in `director.mjs`. |
| `narration` | Text, optional source and provider metadata, and `words` and/or `phrases` with `text`, `start`, and `end`. An optional `emphasis` boolean marks a caption word for highlighting. |
| `assets` | Arrays of `environments`, `characters`, and `props`, each with a globally unique `id` and an optional file `path`. Paths are checked relative to the plan or shared engine. Scene-built assets can use an ID alone. |
| `beats` | Ordered, contiguous `{id,start,end}` rows covering the film. Describe narrative purpose, emotion, attention target, visible action, expression, prop interaction, environment state, continuity, and motivated transition. Optional `shot` links to a shot ID. |
| `shots` | Ordered, contiguous `{id,start,end,environment}` rows covering the film. Optional `beat` or `beats` links to visual beats. `characters`, `props`, `target` and `attention` refer to asset IDs. `framing`, `movement`, and `transition` describe the treatment. |
| `tracks` | Arrays `animation`, `camera`, `vfx`, `audio`, and `captions`. Every event has an `id`, `start`, `end` and can explicitly reference `shot`, `beat`, and `target`. A shot-linked event must fit inside that shot. |

IDs are unique per collection and across asset groups. A named animation `channel` is exclusive per target. Camera and caption tracks are exclusive for the whole frame. Audio and VFX tracks can intentionally layer. Shot and beat lists can have different cut points. A track event can bridge a cut when it has no `shot` reference.

## Planning and scene adapters

- Use `getProfile(profile, mode, {camera, vfx, reaction})` to scale treatment intensity. `balanced`, `high-energy` and `hyper-energy` supply creative defaults. Scientific and emotional modes attenuate those defaults. Overrides take numbers from zero to one.
- Use `generateHookCandidates` with an authored subject, action, question, consequence, and payoff. After checking the factual and narrative basis of the drafts, add `scores` from zero to five for `clarity`, `curiosity`, `visualPotential`, `emotionalRelevance`, `originality`, and `accuracy`. Use `supported: false` for a draft the story cannot substantiate. `rankHooks` returns ranked drafts with `eligible` and `score`; choose the highest eligible draft after reviewing the wording.
- Use `recommendShots` to get framing and movement from beat `purpose`, `subject`, `emotion`, and mode. For example, `explain` with `mechanism` suggests a static macro shot, and a payoff suggests a reaction hold. Adjacent beats with the same target, environment, purpose and camera treatment can hold in one shot. Do a visual pass to confirm the composition and screen direction.
- Camera events can declare `preset` or `movement` from `CAMERA_MOVEMENTS`. `sampleCameraMovement` returns additive right, up and away offsets, a FOV delta in degrees, roll in radians, and normalized focus change. `frameSubject` estimates a minimum camera distance from physical bounds, aspect, FOV and near plane. `constrainCameraDistance` also accepts a distance to an obstruction from your scene raycast, and reports `fits: false` when safe framing and collision clearance are incompatible.
- VFX events use a `preset` from `VFX_PRESETS` and should describe `narrativePurpose`. Provide `target`, fallback normalized 2D `position`, `direction`, `scale`, `intensity` from zero to one, and a `trigger` when appropriate. Optional `sound` is an audio event ID. `drawEffects` displays deterministic screen overlays. Its optional target resolver projects an asset ID to a normalized 2D point at the current frame.
- Captions use `text`, optional timed `words`, and optional `placement` of `upper` or `lower`. Convert supplied seconds with `alignWords` and group phrases with `buildCaptionCues`. `drawCaption` highlights marked words and takes an optional normalized subject box so it can pick an unobstructed caption position. The optional style value word-outline displays only the current timed word in white with a dark outline.

Use `validateProduction` before rendering. It returns `{ok, totalFrames, errors, warnings}`, with `path` and `message` fields on each diagnostic. In a scene adapter, call `getProductionFrame(plan, frame)` for the active `shot`, `beat` and events grouped by track. Run `node --test production/production.test.mjs` from the engine directory for the shared core tests.

The planning helpers are deterministic and rely on the author to gather evidence, assess accuracy, and supply story and timing details. Camera placement, asset creation, collision raycasts, physically simulated effects, and actual hand or prop constraints are responsibilities of the 3D scene adapter. Canvas presets provide screen-level accents and infographic primitives. Three.js surfaces, cutaways, physical fluids and volumetric lighting require authored scene geometry or renderer passes.
