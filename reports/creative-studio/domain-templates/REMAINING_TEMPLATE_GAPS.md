# Remaining gaps and final recommendation

## Verified in this work
- 60 templates / 20 domains in a versioned registry (schema 2) with design tokens, look, required primitives, status.
- 48 templates are `implemented`; each has a real exported fixture video (WebM 1080x1920, narrated, decoded without errors, frame
  progression, caption cues, required scene types drawn). 12 are `blocked` and not offered. See ALL_60_TEMPLATE_TEST_RESULTS.md.
- Redesigned primitives (counter, growth, line, area, bars, donut, waterfall, table, dashboard, money flow, split, timeline, source
  cards, typeset equation, plot, code, array, network, title) with before/after frames for the five first named.
- Finance fixture computed in code ($1,000, 10%: simple 5y 1,500, compound 5y 1,610.51, simple 10y 2,000, compound 10y 2,593.74)
  exported for 02A, 02B, 02C (distinct scene sets: 02A counter/growth/table/line, 02B split/growth/table/compare, 02C dashboard/waterfall/table/area).
- Script validation: arithmetic, repeats, contradictions, year order, share totals, rate/money unit mix, missing assumptions, claim ledger,
  symbolic equation check (sympy), binary-search replay; 15-case constructed benchmark 0 false positives / 0 false negatives
  (constructed by the same author: a regression guard, not an accuracy estimate). Critical findings trigger up to 2 rewrite rounds and
  then stop the job before any picture is painted.
- Relay: id-only templates, blocked refused, look controls clamped, `/health` capability report, page refuses an incompatible relay
  before starting. Deployment candidate prepared, **not deployed**.
- Unit tests: all listed in `logs/test-run.txt` pass.

## Not done (each blocks a GO)
1. **No real Kaggle run** (0 of 20 domains, 0 unseen-topic runs). Qwen scene direction, SDXL prompts, profiles, mood grading on real
   pictures and the validation-controls-generation path are untested on real models. I did not start Kaggle jobs on the owner's
   account: this needs the owner's go-ahead on GPU quota and the account to use.
2. 12 templates blocked for lack of assets: anatomy (01A, 01B, 01C, 03B, 13A), cutaway/exploded views (07A, 07B), map data
   (10C, 11B, 12A, 12C), exercise poses (13B). Authoritative, licensed, reviewed assets must be supplied.
3. Fixture videos use placeholder backgrounds and made-up scripts; MP4 export and the hidden-window case were not re-run for the 48.
4. Not run: full legacy regression in a real browser (generic cartoon, characters, places, saved projects, other tools), multi-tab
   recovery, WebGPU path. Only unit tests and the fixture path ran.
5. Reference research limited to four page fetches; no video watched.
6. Localization: strings exist for en/es/da; chart labels in fixtures are English; currency/date/decimal localisation and long-label
   fit were not tested; no native-speaker review.
7. Design gaps: dead space below several charts; legacy flow/cycle/compare keep the old heavy look; line end label touches the line;
   code highlighting is not executed (`verified: not executed`).
8. Image-generation extras unmeasured: no SDXL benchmark, no calibrated image-quality thresholds, no continuity work.
9. The Worker is not deployed; deployed behaviour is untested.
10. Exports must run one at a time: three Chrome instances in parallel stalled. Under memory pressure one page crashed (04A) and
    04C and 15B needed a retry or a rerun; the final results are all passes. A real bug found by this: the style-preview canvas crashed on
    new chart types (fixed).

## One consolidated request to the owner
Approve (a) using free Kaggle GPU quota on your account for about 8 priority runs (finance, medical, nutrition, math, home, science,
engineering, CS) and then the other 12 domains, and (b) supplying or approving licensed anatomy, map, cutaway and pose assets.
Without these, the template work cannot go beyond fixture verification.

## Final status
NO-GO — SPECIALIZED TEMPLATE IMPLEMENTATION INCOMPLETE OR UNVERIFIED
