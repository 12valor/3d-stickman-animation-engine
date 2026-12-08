# 3D Stickman Animation Engine

A local Three.js animation engine using Styx camera-facing characters in 3D sets. Office Click is the example production. The bundled preview is a silent 10-second vertical MP4 at 540 × 960 and 24 fps.

## Quick start — paste one prompt

Open a local Windows workspace in Antigravity, Claude Code, Codex, or another coding agent with terminal access. Paste the prompt below and let the agent run setup. If the app asks for permission to run a command or GitHub requires sign-in, follow its prompt.

```text
Set up YouTubeStickman on this Windows PC. Run the setup yourself using your terminal.

Check for Git, Node.js and npm, Python 3, Chrome, and FFmpeg with ffprobe. Install missing tools using the Windows package manager where available.

Clone https://github.com/12valor/3d-stickman-animation-engine.git from main into my workspace. If a checkout already exists, reuse it and update it if safe. Preserve local changes.

Follow the README's Manual setup commands to install dependencies, build Styx from the included ZIP, and render the silent smoke test. Use a new episode name if the test folder already exists. Verify that the MP4 is 4 seconds at 432 × 768 and 30 FPS, with 120 frames.

Finish by giving me the local MP4 path and the GPU shown in the render log. Ask me to act only if sign-in, an approval, or a step you cannot perform blocks setup.
```

<details>
<summary>Manual setup commands</summary>

Use a local session on the computer that will render the video. Install Git for Windows, Node.js with npm, Python 3, Google Chrome, and FFmpeg with `ffprobe` on PATH. Node.js 22 was used to verify the setup.

### 1. Clone or update the repository

Open PowerShell in your projects folder. Use a GitHub account with access to the repository.

```powershell
git clone https://github.com/12valor/3d-stickman-animation-engine.git
cd 3d-stickman-animation-engine
```

If you already have a checkout, open it and run `git switch main` followed by `git pull --ff-only`. Open the checkout root as the workspace in your agent.

### 2. Build Styx from the included kit

Run this from the checkout root in PowerShell.

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'

Test-Path -LiteralPath './animated-shorts-kit.zip'
npm.cmd ci --prefix $engine --ignore-scripts
npm.cmd run styx:setup --prefix $engine
```

The ZIP check should print `True`. Setup uses Python 3 to unpack the [included Styx ZIP](animated-shorts-kit.zip) temporarily and builds the browser runtime at `$engine/styx/local/kit.mjs`. If you see **Styx archive is missing**, check that you opened the latest `main` checkout and that the ZIP is at its root. If an old `STYX_KIT_CODE` setting points to a different location, clear it with `Remove-Item Env:STYX_KIT_CODE` and rerun setup.

### 3. Render a silent smoke test

Use the same PowerShell session. If `setup-smoke` already exists in your productions folder, use a new name in the `new-episode.cjs` command. If Chrome is installed in a custom location, set `$env:CHROME` to its executable path first.

```powershell
node "$engine/production/render-production.cjs" --hardware
$episode = node "$engine/production/new-episode.cjs" setup-smoke
$video = Join-Path $episode 'renders/setup-smoke.mp4'
node "$engine/production/render-production.cjs" "$episode/scene/plan.json" $video --preview
ffprobe -v error -select_streams v:0 -show_entries 'stream=width,height,r_frame_rate,nb_frames:format=duration' -of compact $video
```

Expect a 4-second, 432 × 768 MP4 with 120 frames at 30 FPS. This test uses the bundled Styx runtime and requires no API key or shared asset download. Look for `Capture GPU` in the render log to identify the adapter that Chrome actually used.

### Optional dependencies for Office Click and audio tools

For the Office Click viewer and other scenes that reference the shared assets, run this from the checkout root in **Git Bash**.

```bash
PYTHON=python bash .claude/skills/claude-3d-animated-shorts/scripts/fetch-assets.sh
```

For the Python audio and caption tools, run `python -m pip install numpy scipy soundfile Pillow`.

</details>

## Give your agent a video brief

```text
Read .claude/skills/claude-3d-animated-shorts/SKILL.md and follow
its production workflow. Make a 15-second vertical 3D short about
[topic] in [language], at 1080 × 1920 and 30 fps.

Use my attached narration as the timing master. Keep the acting
continuous, use seamless camera repositioning, and sync captions,
sound effects, and VFX to the action.

Create the episode in the external productions workspace. Render
and inspect a preview, fix any issues, then export the final MP4
and give me its full local path.
```

Attach a narration file or give the agent its local path. To generate narration with ElevenLabs, configure `ELEVENLABS_API_KEY` locally or save the key in `%USERPROFILE%\.config\elevenlabs\key` outside the repository.

## Where episodes live

The local productions workspace defaults to `%USERPROFILE%\Stickman Productions`. Set `STICKMAN_PRODUCTIONS_DIR` to use another location outside the checkout.

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$episode = node "$engine/production/new-episode.cjs" my-short
```

The new-episode command creates a working Styx scene and plan in the episode’s `scene` folder. Keep scene code and the timeline there and write previews, final videos, and QA into its `renders` folder. Keep narration and other private inputs alongside those folders. Both render entry points enforce external output paths.

The production workflow uses a shared frame timeline for spoken beats, camera, action, effects, audio and captions. The renderer supports full animatics, resumable frame caching, selected shot regeneration and final export with a media report. See the [production workflow](.claude/skills/claude-3d-animated-shorts/references/production-workflow.md) and the [reference research and engine audit](.claude/skills/claude-3d-animated-shorts/references/production-research.md).

## Render a narrated episode

Use the supplied voiceover as the timing master. Keep the original audio in the external episode folder, align spoken words to the recording, and map the cuts, captions, effects, and sound cues to the same frame timeline. Mix music and effects beneath the voiceover and pass the resulting audio master to the renderer.

Run these commands from the checkout in PowerShell. Set `$episode` to the folder for your authored episode.

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$runner = "$engine/production/render-production.cjs"
$productions = if ($env:STICKMAN_PRODUCTIONS_DIR) { $env:STICKMAN_PRODUCTIONS_DIR } else { Join-Path $env:USERPROFILE 'Stickman Productions' }
$episode = Join-Path $productions 'my-short'
$plan = Join-Path $episode 'scene/plan.json'
$mix = Join-Path $episode 'mix.wav'

node $runner $plan --validate
node $runner $plan "$episode/renders/preview.mp4" --preview --audio $mix
node $runner $plan "$episode/renders/final.mp4" --audio $mix
```

Review the preview with audio, then inspect the final export and its `.qa.json` and `.shots.jpg` sidecars. The media report checks decoded frame count, frame rate, audio, freezes, and black intervals. If the AAC track ends before the source mix, remux the full mix without re-encoding the picture and check the result again.

```powershell
ffmpeg -i "$episode/renders/final.mp4" -i $mix -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -movflags +faststart "$episode/renders/final-full-audio.mp4"
node "$engine/production/qa.cjs" $plan "$episode/renders/final-full-audio.mp4"
```

### Production example — Why Soldiers Used Fake Human Heads in WW1

This 41.404-second short used an unchanged supplied narration, local word alignment, and a 23-shot timeline. It combines the existing Styx rigs with a procedural trench and workshop, word-timed captions, and an original score and sound effects ducked beneath the voiceover. The verified export is 1080 × 1920 at 30 fps, with 1,242 H.264 video frames and stereo AAC audio.

The editable episode and MP4 live in the external `ww1-fake-heads` production folder on the machine that rendered it.

## Styx production

Run `npm run styx:setup` from the engine directory to build from the complete `animated-shorts-kit.zip` in the checkout root. Setup extracts the ZIP to a temporary folder using Python 3 and builds a local browser bundle from the kit’s Full character, face-light, ink, lens, AO, and color modules. To use a separate copy, pass the extracted kit’s `code` directory or ZIP path after `--`. It uses the same versions of Three.js and postprocessing as the audited kit.

New scenes use `createStyxActor` for pose cues and `makeStyxEffects` for frame-addressable particles and wind. The production runner still accepts the existing plan format. Each new episode gets an editable `scene/cast.json` with its own starter cast. To design a character, call `defineStyxCharacter(id, {base, look, shape})` before creating it. Choose an existing Styx base and adjust the outfit, palette, hair, accessories, and silhouette. Use the returned ID as the actor’s `who`.

The migrated Office Click viewer and the production copies use the same Styx compositor. The existing authored clips and world-space prop anchors remain available as a pose source for migrated scenes. Rendered media and episode source copies stay in the external production workspace.

## Source

Uses [claude-3d-animated-shorts at f5b4c4a](https://github.com/thuann-vn/claude-3d-animated-shorts/commit/f5b4c4aebfc5eeb7acc51fac1f29bfef10389ff5), with its license and asset credits in the skill folder. This local setup binds the render server to localhost.
