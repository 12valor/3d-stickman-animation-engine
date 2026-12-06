# 3D Stickman Animation Engine

A local three.js animation engine with Office Click as its starter scene. The bundled preview is a silent 10-second vertical MP4 at 540 × 960 and 24 fps.

## Open the project

**Antigravity** · Open the repository root and follow the [Windows setup guide](ANTIGRAVITY.md). The workspace skill is included at `.agents/skills/3d-stickman-animation-engine/SKILL.md`.

Open this folder in Claude Code, or run `claude` from it. The project skill is `.claude/skills/claude-3d-animated-shorts/SKILL.md` relative to this folder. Ask Claude to use the skill to change the skit's camera moves, cast, or poses. The skit and its shot timeline live in `engine/main.js` inside the skill folder. Search for `DOLLY ZOOM` to find the end of the timeline.

## Where episodes live

The Git repository holds the reusable engine, shared assets, skills and project guides. Create each episode in the local productions workspace, which defaults to `%USERPROFILE%\Stickman Productions` on Windows. Set `STICKMAN_PRODUCTIONS_DIR` to use another location outside the checkout.

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$episode = node "$engine/production/new-episode.cjs" my-short
```

Put the scene code and timeline in that episode’s `scene` folder and write exports and QA into its `renders` folder. Keep narration and private inputs alongside those folders. Both render entry points enforce external output paths.

## Render the starter scene on Windows

After cloning, install Node.js, FFmpeg, Chrome, Python 3, and Git for Windows. From the repository root, run the one-time setup in Git Bash.

```bash
skill='.claude/skills/claude-3d-animated-shorts'
PYTHON=python bash "$skill/scripts/fetch-assets.sh"
npm ci --prefix "$skill/engine"
```

Run the following in PowerShell from the repository root. If your Chrome installation is elsewhere, replace its path.

```powershell
$engine = '.claude/skills/claude-3d-animated-shorts/engine'
$env:CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:XQ = '&viewer=1&skit=1'
node "$engine/render.cjs" office-click.mp4 540 960 24
```

The new render defaults to `%USERPROFILE%\Stickman Productions\starter\office-click.mp4`. The bundled skit is silent and needs no voice service or API key.

The Windows renderer launches headless Chrome with the high-performance GPU preference for WebGL. On this laptop, Chrome uses the NVIDIA RTX 3050 Laptop GPU for the 3D scene. FFmpeg encodes the MP4 on the CPU with `libx264`.

## Produce a new short

The production workflow uses a shared frame timeline for spoken beats, camera, action, effects, audio and captions. The renderer supports full animatics, resumable frame caching, selected shot regeneration and final export with a media report. See the [production workflow](.claude/skills/claude-3d-animated-shorts/references/production-workflow.md) and the [reference research and engine audit](.claude/skills/claude-3d-animated-shorts/references/production-research.md).

## Source

Uses [claude-3d-animated-shorts at f5b4c4a](https://github.com/thuann-vn/claude-3d-animated-shorts/commit/f5b4c4aebfc5eeb7acc51fac1f29bfef10389ff5), with its license and asset credits in the skill folder. This local setup binds the render server to localhost.
