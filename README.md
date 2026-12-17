# UPDATED STEP NA TO GUYS, ONE PROMPT NALANG ANG PI-PASTE NIYO SA MGA AI NIYO, PARA MAS MABILIS NIYO MA INSTALL ON NIYO YUNG ALLOW ALL ACCESS SA MGA AI NIYO PARA HINDI NA NIYA NEED NG PERMISSION NIYO PARA MAG INSTALL NANG MGA TOOLS NA KAILANGAN

# SUNDIN NIYO LANG YUNG TUTORIAL KO SA GIEOTUTORIALS.SITE

# 3D Stickman Animation Engine

Create vertical 3D shorts with Styx characters and Three.js. Watch [Office Click](office-click.mp4), the included silent demo.

## Download and set up with one prompt

Paste this into Codex, Antigravity, Claude Code, or another coding agent with terminal access on Windows.

```text
Download and set up the 3D Stickman Animation Engine in my Windows workspace. Run the steps yourself in PowerShell.

Check for Git, Node.js 22 with npm, Python 3, Google Chrome, and FFmpeg with ffprobe. Use winget to install missing tools when available. If Chrome is in a custom location, set CHROME to its executable path.

Clone the main branch of https://github.com/12valor/3d-stickman-animation-engine.git and open the checkout root. If a checkout already exists, reuse it, preserve local changes, and update it only if it can be fast-forwarded safely.

From the checkout root, build Styx from the included animated-shorts-kit.zip:

$engine = '.claude/skills/claude-3d-animated-shorts/engine'
npm.cmd ci --prefix $engine --ignore-scripts
npm.cmd run styx:setup --prefix $engine -- ./animated-shorts-kit.zip

Create a fresh episode and render a silent preview:

$name = 'setup-smoke-' + (Get-Date -Format 'yyyyMMdd-HHmmssfff')
$episode = node "$engine/production/new-episode.cjs" $name
$video = Join-Path $episode 'renders/setup-smoke.mp4'
node "$engine/production/render-production.cjs" "$episode/scene/plan.json" $video --preview
ffprobe -v error -select_streams v:0 -show_entries 'stream=width,height,r_frame_rate,nb_frames:format=duration' -of compact $video

Check that the preview is 4 seconds at 432 × 768 with 120 frames at 30 fps. Report its full local path and the Capture GPU entry from the render log. Stop and diagnose any failed command before continuing. Ask me to step in only if a permission or setup issue requires my action.
```

## Make your first short

Give your agent the topic, language, length, and aspect ratio. Attach any narration so it can time the scenes, captions, and sound to your recording. Ask it to follow the [production workflow](.claude/skills/claude-3d-animated-shorts/references/production-workflow.md), review a preview, and export the final MP4.

Episode files and renders go in `%USERPROFILE%\Stickman Productions` by default. Set `STICKMAN_PRODUCTIONS_DIR` to use another folder outside the checkout.

See the [engine skill](.claude/skills/claude-3d-animated-shorts/SKILL.md) for production tools and [Antigravity setup notes](ANTIGRAVITY.md) for optional assets and audio dependencies.

## Credits

Based on [thuann-vn/claude-3d-animated-shorts at `f5b4c4a`](https://github.com/thuann-vn/claude-3d-animated-shorts/commit/f5b4c4aebfc5eeb7acc51fac1f29bfef10389ff5). The workflow and audio tools draw on [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts). See the [MIT license](.claude/skills/claude-3d-animated-shorts/LICENSE) and [full asset and style credits](.claude/skills/claude-3d-animated-shorts/README.md#credits).
