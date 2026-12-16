# Reference and template research

Scope and honesty: this research was done with page fetches only. **No video was watched.** Pages below were
actually read on 2026-12-15; anything not listed was not consulted. Findings are used only where stated.

## Pages read

| Source | What it said (as reported by the fetch) | How it was used |
|---|---|---|
| W3C WCAG 2.2, Understanding SC 1.4.3 Contrast (Minimum) — https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html | Normal text needs at least 4.5:1, large text (18 pt, or 14 pt bold) at least 3:1; ratios are thresholds and are not rounded. | `test_domain_templates.js` checks every domain's ink on background and surface at 4.5:1 and muted text at 3:1. All 60 templates pass. |
| Manim Community quickstart — https://docs.manim.community/en/stable/tutorials/quickstart.html | Page was truncated; the summary names Scene, Mobject, Animation (Create, Transform, FadeOut), `.animate`. | Confirms the idea of building explanations from small reusable objects and animations. The primitives here are Canvas drawing code, not Manim. |
| Cloudflare Workers limits — https://developers.cloudflare.com/workers/platform/limits/ | 64 MiB uncompressed script size on Free and Paid; no compressed limit; the gzip number from a dry run is for reference. Startup time limit 1 s. | The relay bundle with the registry is 413 KiB (69 KiB gzip) by `wrangler deploy --dry-run`, far below the limit. Startup was not measured on Cloudflare. |
| Datawrapper blog index — https://www.datawrapper.de/blog/ | Index page only. It lists posts on colour, dual-axis and waterfall charts; no guidance text was read. | Not used as evidence. Chart rules in `charts.js` (zero baseline for bars, direct labels, consistent decimals) are design decisions of this project, not citations. |

## Not done

- No explainer, documentary or lecture video from any channel was watched, so nothing here claims to match a
  named channel's look.
- Medical, legal, financial, nutrition or engineering reference style guides were not read.
- No review by a domain professional or a native speaker.

## Design decisions made without external citation

Each domain has its own palette, light or dark mode, serif or sans titles and radius (`scripts/template-visuals.js`).
Dark modes: finance, school, science, engineering, computer science, geography, fitness, psychology,
agriculture, marketing, documentary. Light: the rest. These are judgement calls to be reviewed by the owner.
