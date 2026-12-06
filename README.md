# Office Click

A local Claude Code starter project for the upstream 10-second office skit. The preview is a silent vertical MP4 at 540 × 960 and 24 fps.

## Open the project

Open this folder in Claude Code, or run `claude` from it. The project skill is `.claude/skills/claude-3d-animated-shorts/SKILL.md` relative to this folder. Ask Claude to use the skill to change the skit's camera moves, cast, or poses. The skit and its shot timeline live in `engine/main.js` inside the skill folder. Search for `DOLLY ZOOM` to find the end of the timeline.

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
node "$engine/render.cjs" out/office-click.mp4 540 960 24
```

The new render is written to `engine/out/office-click.mp4` inside the skill folder. The copy in the project root is the supplied preview. The included skit uses no voice service or API key.

The Windows renderer launches headless Chrome with the high-performance GPU preference for WebGL. On this laptop, Chrome uses the NVIDIA RTX 3050 Laptop GPU for the 3D scene. FFmpeg encodes the MP4 on the CPU with `libx264`.

## Produce a new short

The production workflow uses a shared frame timeline for spoken beats, camera, action, effects, audio and captions. The renderer supports full animatics, resumable frame caching, selected shot regeneration and final export with a media report. See the [production workflow](.claude/skills/claude-3d-animated-shorts/references/production-workflow.md) and the [reference research and engine audit](.claude/skills/claude-3d-animated-shorts/references/production-research.md).

## Source

Uses [claude-3d-animated-shorts at f5b4c4a](https://github.com/thuann-vn/claude-3d-animated-shorts/commit/f5b4c4aebfc5eeb7acc51fac1f29bfef10389ff5), with its license and asset credits in the skill folder. This local setup binds the render server to localhost.
