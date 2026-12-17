# Changelog

All notable engine-wide improvements to the 3D Stickman Animation Engine are documented here.

## [2.0.0] — 2026-12-17

### Added
- **Physically Lit 3D Styx Character Shading (`styx/characters.mjs`, `post.js`):** Added `applyLitStyxShaders` and `litCharacters` option (enabled by default in `makeEpisodePost`, opt-out via `{ litCharacters: false }`). Upgrades Styx heads (spherical 3D normal curvature) and bodies/clothing/limbs (cylindrical 3D normal curvature) to shadow-casting and shadow-receiving `MeshStandardMaterial` shaders while preserving pure white facial base colors and the stickman aesthetic.
- **HDRI & Calibrated Shadow Helpers (`styx/lighting.mjs`, `styx/set-model.mjs`):** Added `applyHdriEnvironment`, `configureShadowLight`, `addStyxLighting(..., { shadows: true })`, and `loadStyxProp` for standalone GLB props.
- **Collision-Free Sitting Helper (`styx/styx-motion.mjs`):** Added `seatStyxActor` to align seated Styx hips flush to chair/bench/wheelchair heights with forward backrest clearance.
- **Asset Source Tracking & License Verification (`production/assets.mjs`, `production/assets-manifest.cjs`):** Added commercial license validation (CC0, MIT, CC-BY with required author attribution; rejects non-commercial/unknown entries) and automatic `ASSET_SOURCES.md` generation. `new-episode.cjs` now scaffolds `assets/` and `assets-manifest.json` automatically.
- **Configurable Audio Modes (`production/audio.py`):** Added `--minimal-sfx`, `--no-sfx`, `--hard-cut-frame`, and `plan.audio` config support (`music`, `sfx`, `sfxMode`, `hardCutFrame`) alongside existing `--no-music`.
- **Optional Post & Caption Controls (`post.js`, `production/captions.mjs`):** Added configurable `{ vignette, grain, bloom, litCharacters }` in `makePost` / `makeEpisodePost`, and `fixedBottom` wrapping option in `drawCaption` while keeping captions fully optional (`tracks.captions: []`).
- **Frame Cache Pruning & Extended Asset MIME Support (`production/render-production.cjs`, `render.cjs`):** Added `--prune-cache` / `--keep-caches` CLI flags and `.hdr`, `.gltf`, `.bin`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.wasm` MIME types.
- **Cross-Agent Standards & Discovery (`PRODUCTION_STANDARDS.md`, `AGENTS.md`, `CLAUDE.md`, `.agents/skills.json`):** Unified production standards and skill entry points across Claude Code, Antigravity, Codex, OpenCode, and compatible AI coding agents.
- **Upgraded Starter Episode Template (`styx/template/`):** Updated default `scene.mjs` and `index.html` to include `three/examples/jsm/` import map, lit shadow-casting Styx characters, calibrated PCF shadows, and collision-free seated bench placement.
- **Unit Tests (`production/assets.test.mjs`, `production/production.test.mjs`, `styx/styx-motion.test.mjs`):** Added tests for commercial license verification, attribution markdown generation, fixed-bottom captions, and `seatStyxActor`.

### Fixed
- **Right-hand prop attachment crash during `proud` act (`styx/characters.mjs`):** Cloned shared limb pose array references (`pose.aL === pose.aR`) so `rightHand` and `leftHand` anchors remain valid across every Styx act.
- **Headless Chrome favicon 404 console noise (`styx/template/index.html`):** Added inline empty favicon link.
