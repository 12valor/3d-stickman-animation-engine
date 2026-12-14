---
name: 3d-stickman-animation-engine
description: Create, revise, preview, and render local 3D animated shorts with the Styx character and effects pipeline, including narration, captions, character animation, camera, and sound.
---

# 3D Stickman Animation Engine

Work from the repository root. For a new or revised animation, read the [Office Click production skill](../../../.claude/skills/claude-3d-animated-shorts/SKILL.md) and follow its timeline, preview, and export workflow. The [production guide](../../../.claude/skills/claude-3d-animated-shorts/references/production-workflow.md) gives exact render commands.

- For installation and the first render in Antigravity, follow the [Windows setup guide](../../../ANTIGRAVITY.md).
- For an existing episode, locate its scene entry page, production plan, and narration or mix before editing. Preserve the user's source recording and prior exports.
- For a new short, create an external workspace with `engine/production/new-episode.cjs` and use its Styx scene and plan. Keep episode code, narration, caches and renders outside the Git checkout. Keep acting, camera, effects, captions, and sound on the same frame timeline. Render a preview and verify the final MP4 before handing it over.
- Follow the [Styx performance and set handoff](../../../.claude/skills/claude-3d-animated-shorts/references/production-workflow.md#styx-performance-and-set-handoff) for native hands in every scene, supported infant staging, height continuity, real prop contacts, Blender sets, and narration with Foley.
