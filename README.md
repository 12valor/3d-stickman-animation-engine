# 3D Stickman Animation Engine

A local Three.js animation engine using Styx camera-facing characters in 3D sets. Office Click is the example production. The bundled preview is a silent 10-second vertical MP4 at 540 × 960 and 24 fps.

## Set up on Windows with Antigravity, Claude Code, or Codex

Use a local session on the PC that will render the video. The same prompts work in all three agents.

### Step 1 — Create a Desktop folder and clone the repo

1. On your Windows Desktop, create a folder named `Animation Projects`.
2. Open Antigravity. Choose **New Project → Add Folder**, select `Animation Projects`, then click **Create**. Use **Local** mode if prompted. In Claude Code or Codex, open the same folder as your workspace.
3. Paste this into the project's agent chat.

```text
Clone the private GitHub repository below into this project's folder.
Create the checkout in a subfolder named 3d-stickman-animation-engine.
https://github.com/12valor/3d-stickman-animation-engine.git

If a local checkout already exists, give me its full path so I can
reuse it. Tell me if I need to sign in to GitHub or install Git for Windows.
```

To clone manually, open PowerShell in `Animation Projects` and run `git clone https://github.com/12valor/3d-stickman-animation-engine.git`. Use a GitHub account with access to the private repository.

### Step 2 — Open the checkout as your local workspace

Open the cloned `3d-stickman-animation-engine` folder in your agent. If you are reusing an existing checkout, open the path the agent reported. The folder you open should contain this README. If the agent prompts for access to the external productions workspace, allow access to `%USERPROFILE%\Stickman Productions` or the external folder you configured.

### Step 3 — Set up the engine and verify your GPU

Paste this into the chat for the open workspace.

```text
Set up the 3D Stickman Animation Engine. Read README.md and
.claude/skills/claude-3d-animated-shorts/SKILL.md directly.
Follow the setup and smoke test commands in the README. Check the
required tools, install the engine dependencies, and fetch any
missing assets. Run the hardware check and starter render. Report
the detected GPU, the full MP4 path, and the ffprobe results.
```

The starter render is silent and requires no API key. Expect a 10-second MP4 with 120 frames at 270 × 480 and 12 fps. Chrome requests the high-performance GPU for WebGL rendering, and FFmpeg encodes the MP4 on the CPU. The production renderer logs the WebGL adapter it actually uses as `Capture GPU`.

<details>
<summary>Setup and smoke test commands</summary>

Install Git for Windows, Node.js with npm, Python 3, Chrome, and FFmpeg with `ffprobe` on PATH. Node.js 22 was used to verify the Windows setup. From the repository root in **Git Bash**, install the Node dependencies and fetch the shared assets.

```bash
skill='.claude/skills/claude-3d-animated-shorts'
npm ci --prefix "$skill/engine" --ignore-scripts
npm run styx:setup --prefix "$skill/engine"
PYTHON=python bash "$skill/scripts/fetch-assets.sh"
```

From the repository root in **PowerShell**, install the production audio and caption dependencies, then run the hardware check and smoke test. Adjust the Chrome path if needed.

```powershell
python -m pip install numpy scipy soundfile Pillow
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$env:CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node "$engine/production/render-production.cjs" --hardware

$env:XQ = '&viewer=1&skit=1'
node "$engine/render.cjs" setup-smoke.mp4 270 480 12
Remove-Item Env:XQ

$productions = if ($env:STICKMAN_PRODUCTIONS_DIR) { $env:STICKMAN_PRODUCTIONS_DIR } else { Join-Path $env:USERPROFILE 'Stickman Productions' }
ffprobe -v error -select_streams v:0 -show_entries 'stream=width,height,r_frame_rate,nb_frames:format=duration' -of compact "$productions/starter/setup-smoke.mp4"
```

</details>

### Step 4 — Give your agent a video brief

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
