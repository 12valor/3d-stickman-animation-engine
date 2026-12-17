# 3D Stickman Animation Engine — Shared Production Standards

This document is the platform-independent source of truth for **Claude Code**, **Antigravity**, **Codex**, **OpenCode**, and all compatible AI coding agents working in this repository.

All episode files, downloaded third-party assets, source narration, caches, and renders MUST live in the external episode workspace returned by `engine/production/new-episode.cjs` (`%USERPROFILE%\Stickman Productions` on Windows, or `STICKMAN_PRODUCTIONS_DIR`). Never commit episode media, private recordings, credentials, or third-party assets into this Git repository.

---

## 1. Browser Research & Licensed 3D Asset Pipeline

- **Real architectural & environmental research:** Before modeling sets, use browser research to inspect real-world architectural proportions, colors, lighting, signage, furniture, and spatial layout matching the story's setting and era.
- **Acquire real 3D assets:** Search and download commercially usable 3D models (`.glb`, `.gltf`, `.fbx`, `.obj`, `.blend`), HDRIs (`.hdr`), and PBR texture sets from open-license platforms such as **Poly Haven** (CC0), **Kenney** (CC0), **Quaternius** (CC0), **ambientCG** (CC0), **OpenGameArt** (CC0/CC-BY), or downloadable **Sketchfab** CC0/CC-BY assets. Never bypass logins, download restrictions, or paywalls.
- **Track provenance & verify licenses:** Record every external asset in `<episode>/assets-manifest.json` and run:
  ```powershell
  node .claude/skills/claude-3d-animated-shorts/engine/production/assets-manifest.cjs "<episode>/assets-manifest.json"
  ```
  This validates commercial licensing (and enforces author attribution for CC-BY) and generates `<episode>/ASSET_SOURCES.md`.
- **No flat backgrounds or broken geometry:** Assemble multi-layer 3D environments (foreground parallax, midground action, background architecture/foliage) in Blender and export self-contained GLBs into `<episode>/scene/sets/` and `<episode>/scene/props/`. Separate wall layers, door frames, trim, and decals cleanly (`>= 0.05 m`) to eliminate Z-fighting. Load sets with `loadStyxSet` and props with `loadStyxProp` from `/styx/set-model.mjs`.

## 2. Physically Believable 3D Lighting & Character Shading

- **Lit Styx characters by default:** `makeEpisodePost(renderer, scene, camera, { litCharacters: true, vignette: false, bloom: 0.05 })` upgrades Styx heads (spherical 3D normal curvature) and bodies/clothing/limbs (cylindrical 3D normal curvature) to shadow-casting and shadow-receiving `MeshStandardMaterial` shaders while preserving the pure white stickman face base color and silhouette. Legacy scenes can opt out with `{ litCharacters: false }`.
- **HDRI & calibrated directional shadows:** Use `applyHdriEnvironment(renderer, scene, url)` and `configureShadowLight(sun, { mapSize: 2048, extent: 12 })` from `/styx/lighting.mjs`. Calibrate key-to-fill ratios so the illuminated side of every character is clearly brighter than the shadowed side and characters darken dynamically when moving from sunlight into roof, window, or tree shadows.
- **No artificial washout:** Avoid heavy bloom, crushed shadows, or unwanted vignette unless requested by the brief.

## 3. Expressive Performance, Collision Prevention & Natural Sitting

- **Native Styx proportions:** Set `bigArms: false` for standard stickman characters and clear anachronistic hats (`hat: null`) unless the story requires them. Use `talk: true` strictly synchronized to spoken dialogue intervals, dynamic `gaze` targets, and varied staggered animations for background crowds.
- **Prop handoffs:** Attach interactive 3D props in the Three.js depth pass via `actor.attachProp('rightHand' | 'leftHand', prop)` (`characters.mjs` keeps left/right anchors distinct across every act, including `proud`).
- **Collision-free sitting & furniture contact:**
  - Use `seatStyxActor({ x, z, seatY }, { scale, clearance, facingYaw })` from `/styx/styx-motion.mjs` so seated hips align flush to the seat height and the Styx card plane stays cleanly forward of backrests.
  - Prefer armless chairs (e.g., Poly Haven `SchoolChair_01`) or wide-clearance wheelchairs for seated foreground characters, and orient cameras toward the open front/3-quarter of seats so backrests never slice through characters.
  - Use `actor.state.staging = { floorY, radius, obstacles }` for grounded walking clearance and verify corridor pillars/props never obstruct the camera lane.

## 4. Continuous Cinematic Camera Movement

- Keep the camera dynamically motivated with real 3D dolly, tracking, crane, orbit, OTS, whip-pan, rack-focus, and foreground parallax moves rather than flat 2D zooms.
- Open on an unmistakable, legible Frame 0 hook in motion. Introduce meaningful visual changes every 1–3 seconds while honoring dramatic dialogue pauses.
- Calibrate depth-of-field `post.bokeh.uniforms.focus` to actual camera-to-subject distance and keep vertical 9:16 two-shots wide enough that both faces and key props remain fully inside the frame.

## 5. Configurable Audio, Minimal-SFX Mode & Optional Subtitles

All audio and subtitle layers are configurable per brief — never force music or captions when the brief forbids them:
- **Narration as timing master:** Align beats, shots, lip-sync, and Foley directly to measured speech segment timestamps from supplied or generated voiceover.
- **Audio mixer flags (`engine/production/audio.py`):**
  - `--no-music` (or `plan.audio.music: false`) — omits the `music` layer.
  - `--minimal-sfx` (or `plan.audio.sfxMode: "minimal"`) — strips repetitive ambience, crowd chatter, applause, and footstep clutter while retaining meaningful story cues (paper, chair scrapes, camera shutters, key impacts, and cues marked `"essential": true`).
  - `--no-sfx` (or `plan.audio.sfx: false`) — voiceover only.
  - `--hard-cut-frame <N>` (or `plan.audio.hardCutFrame`) — guarantees clean digital silence after a dramatic cliffhanger cut.
- **Captions / subtitles:** Optional. Use `tracks.captions: []` and render zero text overlays when the user requests no subtitles or no end-card text. When captions are requested, keep them phone-safe, outlined, and unobstructed (`fixedBottom: true` supported in `captions.mjs`).

## 6. Preview Visual QA, Cache Hygiene & Final Verification

1. Validate `plan.json` (`--validate`) and `assets-manifest.json` (`assets-manifest.cjs`).
2. Render a preview animatic (`--preview`) and inspect both the generated `.shots.jpg` contact sheet and extracted key frames by eye for lighting, shadows, sitting/prop contact, framing, and Z-fighting.
3. Fix every visual or audio defect before rendering the full-resolution final MP4 (`1080×1920`, 30 fps by default).
4. Pass `--prune-cache` on final export (or run `render-production.cjs --prune-cache`) to remove stale `.frame-cache` folders without deleting episode assets.
5. Verify the final MP4 with `.qa.json` and `ffprobe` before handoff.
