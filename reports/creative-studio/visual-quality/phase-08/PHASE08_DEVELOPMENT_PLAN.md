# Phase 08 development plan — Animated Charts, Diagrams and Visual Explanations

## Status and authority

This planning document is based on the original approved roadmap and the complete mandatory V2 addendum. On 2026-12-02 the owner explicitly authorized Phase 08 implementation, testing, creation of `feat/create-studio-phase-08`, and publication of implementation plus individual evidence files to that branch. The authorization does not permit a pull request, merge, deployment, independent acceptance declaration, or Phase 09 work.

Conditional progression is a sequencing exception while Phase 06/07 acceptance debt remains open. It does not reduce the 90/100 intermediate target, the 80% per-category floor, the 95/100 final target or the zero-major-defect gates.

## Original roadmap objective

Give educational and business videos genuine explanatory imagery through animated charts, diagrams and visual explanations. The required production output is a 45–60 second educational explainer, **How Solar Panels Generate Electricity**, containing six distinct diagram-led scenes and a real data chart.

The original scope requires:

- flowchart, step-process, comparison, concept-map, timeline, bar-chart and line-chart capabilities;
- semantic nodes, edges and groups with deterministic layout, routing, labels and reveal order;
- a chart model containing `series`, `units`, `range` and `source`;
- truthful data geometry, readable ticks and visible provenance;
- noncolor accessibility cues, strong contrast and reduced-motion alternatives;
- a real editor workflow for changing labels, values, units, reveal order and style;
- archive reopen, isolated edit of scene 3 and re-export;
- EN/ES/DA controls and three-aspect consideration;
- a short parallel SVG suspense shot with two poses and animated light/shadow under the V2 addendum.

## Frozen dependencies

Phase 08 starts from governance revision `0d8cc81eda28d2bf8b2d19e6109f5bb5a463747f`, which contains evidence revision `765af9bfbcb9cdb3bc933dd47f723a48c1e573d6` in its ancestry. It must reuse:

- `visual/shot-components/scene-actions.js` for validated editable objects, relationships, anchors, reveal timing, collision diagnostics and canonical painting;
- `visual/shot-composition.js` for shared preview/export composition;
- `visual/layout-solver.js` and Phase 02 safe-area constraints;
- Phase 03 typography and text measurement;
- Phase 04 motion graph and reduced-motion behavior;
- Phase 05 transitions and masks;
- `visual/shot-registry.js` and `visual/shot-gallery.js` for production insertion and editing;
- Phase 07 procedural registry, Asset Tray, rights/provenance, SVG safety, archive storage and offline recovery.

Phase 08 must not duplicate the Asset Factory, renderer, scene-action architecture or Phase 09 VisualRecipe compiler. Formal general-purpose storyboard planning and external recipe compilation remain Phase 09. Broad shot-level editor redesign remains Phase 10. Audio-reactive motion and TTS remain Phase 11.

## Proposed implementation

### 1. Semantic diagram layout

Add `assets/js/creative-studio/visual/diagram-layout.js` as a pure deterministic service used by the existing scene-action evaluator. Its bounded versioned contract will contain nodes, edges, groups, layout direction, reveal order, semantic role and optional routing constraints.

The service will provide:

- constrained row, column, split, merge, timeline, comparison and concept-map layouts;
- orthogonal or restrained curved routing with stable anchors;
- label bounds and routing lanes that respect caption-safe regions;
- collision diagnostics covering nodes, labels, arrows, media and captions;
- explicit intentional-overlap flags;
- deterministic results for identical input, aspect and frame;
- mobile overview-and-focus staging when a diagram cannot remain legible at full extent.

It will return declarative geometry to `StudioSceneActions.paint`. It will not own a canvas, export frames or create a second renderer.

### 2. Truthful chart components

Add `assets/js/creative-studio/visual/chart-components.js` as a validated chart-model and geometry service. Supported Phase 08 forms will be bar, line and restrained area charts.

Validation will cover:

- finite numeric series and explicit units;
- ordered categories or x values;
- honest min/max range, zero-baseline rules and disclosed nonzero baselines;
- negative values, missing values and outliers;
- readable tick generation and label density;
- source label, retrieval date and whether values are documented facts or labeled examples;
- faithful interpolation from the declared values without decorative random numbers.

The service will calculate plot geometry and semantic accessibility descriptions. Drawing remains in the canonical scene evaluator.

### 3. Procedural educational illustrations

Add a narrow `assets/js/creative-studio/visual/procedural-illustrations/` family for solar cell, sunlight, electron flow, inverter, home/grid and atmospheric vector primitives. Each component will use stable IDs, parameters and localized descriptions and will register through the existing Phase 07 procedural registry.

The family will also contain a safe SVG stick-figure suspense component with two authored poses and editable light/shadow parameters. It will reuse the validated SVG path and archive rules. It will not add arbitrary SVG, scripts, remote resources or a new asset catalog architecture.

### 4. Focused production-editor controls

Extend the existing gallery editor with Phase 08 controls for:

- node and step labels;
- add/remove/reorder within a bounded step count;
- reveal sequence ordering;
- diagram style while retaining semantic content;
- chart values, units, range and source label;
- fact/example classification;
- reduced-motion preview.

These controls will write the same versioned project data read by preview and export. JSON may remain an advanced diagnostic/editor surface, but every mandatory acceptance journey must work through user-visible controls. The work will stay within the focused Phase 08 editor surface and will not attempt Phase 10’s complete scene-level UX.

### 5. Six-scene solar explainer

Target duration is 50 seconds at 30 fps. The storyboard remains editable and may be refined during implementation.

| Scene | Approximate duration | Visual teaching purpose |
| --- | ---: | --- |
| 1. Sunlight reaches the panel | 7s | Establish incoming energy with wavelength-neutral photon arrows and panel orientation |
| 2. The photovoltaic cell separates charge | 9s | Show a simplified labeled cell cross-section and electron movement without claiming full semiconductor simulation |
| 3. Cells combine into DC output | 8s | Progressively connect cells and show direction of direct current |
| 4. The inverter changes DC to AC | 8s | Use a before/after waveform comparison and keyed callout |
| 5. Electricity serves the home or grid | 8s | Route power through a clear branching flow with current path highlighted |
| 6. Real generation data | 10s | Plot a documented dataset with units, source and truthful scale, then state the takeaway |

A public or original redistributable dataset will be selected during implementation. Its URL, publisher, license/usage basis, retrieval date, units and exact embedded bytes must be recorded. If a documented dataset cannot be redistributed, use a clearly labeled example dataset and do not call it measured real-world data.

Motion follows the V2 timing grammar of setup, demonstration, highlight and takeaway. Every animation must explain a relationship, state change or causal step.

### 6. Parallel suspense proof

Produce a short editable vector shot showing an SVG figure, a second pose, a light change and a shadow response. This proves the same paths, anchors, opacity and timing system can support narrative meaning. It is supplementary evidence and must not displace the six-scene solar explainer.

## Production workflow acceptance tests

### User workflow

1. Insert a five-step process in the real localhost editor.
2. Edit all five labels through visible controls.
3. Change chart values, units, range and source.
4. Reorder the reveal sequence.
5. Switch diagram style without changing semantic content.
6. Build the six-scene solar project and author captions plus any permitted audio cues on the real timeline.
7. Export the complete film.
8. Save `.acstudio`, reopen it in a fresh offline session, edit scene 3 only and re-export.
9. Verify that scenes 1, 2 and 4–6 remain byte/semantic equivalent where their data did not change.

### Unit and contract tests

- schema rejection for unknown keys, invalid IDs, unsafe values and excessive node counts;
- deterministic layout and routing across repeated evaluation;
- no unintended label, arrow, node, media or caption collisions at sampled and transition frames;
- faithful chart geometry for positive, negative, missing and outlier fixtures;
- tick, range, unit and source-label validation;
- reveal-order reordering and edit isolation;
- reduced-motion state with the same final information;
- noncolor current-step markers and localized semantic descriptions;
- archive compatibility with Phase 06/07 projects.

### Browser and responsive tests

- Chromium, Firefox and WebKit authoring, recovery and supported native export;
- EN, ES and DA labels and validation messages;
- independent 16:9, 9:16 and 1:1 checks at native output size;
- phone-width legibility and overview/focus behavior for complex diagrams;
- offline reopen with all procedural and data assets available;
- no extra media upload or provider request for procedural creation;
- explicit encoder limitation reporting.

### Regression protection

Rerun applicable Phase 01–07 suites for preview/export parity, layout, typography, motion, transitions, gallery, media treatment, SVG resolution, raster budgets, archive integrity, offline recovery, rights metadata, character contact and collision diagnostics. Reopen representative older archives without rewriting them.

## Architectural implications

- The only rendering path remains `StudioShotComposition` → `StudioSceneActions` → canonical canvas → WebCodecs/muxer.
- New services calculate validated semantic geometry. They do not render independently or claim export success.
- The Phase 08 diagram/chart contract is versioned and deliberately narrower than Phase 09 VisualRecipe.
- Existing projects without Phase 08 fields retain current behavior.
- Assets and datasets remain hash-addressed, portable and rights-documented in `.acstudio`.
- Procedural creation performs zero external requests.
- No backend, paid AI, cloud proxy, Remotion runtime, arbitrary JavaScript or confidential credential is introduced.
- Performance budgets must cap nodes, edges, labels, samples and decoded memory. Large diagrams use a visible overview/focus fallback.

## Evidence requirements

Create fresh evidence under `reports/creative-studio/visual-quality/phase-08/` from the real production editor:

- `IMPLEMENTATION_SUMMARY.md` with exact source SHA, ancestry and changed paths;
- `VISUAL_BEFORE_AFTER.md`;
- actual playable solar explainer and suspense proof;
- editable `.acstudio` projects;
- `SHOT_STORYBOARD.png` and full chronological contact sheets;
- native-resolution frames for all six scenes and each tested aspect;
- `PREVIEW_EXPORT_PARITY.md` with exact frames, timestamps and calibrated differences;
- `LIVE_LOCALHOST_JOURNEY.md` plus sanitized browser trace;
- `REOPEN_EDIT_REEXPORT.md` showing isolated scene-3 editing;
- `V2_SHORTS_INTEGRATION_EVIDENCE.md`;
- chart data, source, units, license/usage basis and SHA-256 manifest;
- collision/routing, numerical-accuracy and reduced-motion results;
- Chromium, Firefox and WebKit results;
- EN/ES/DA and responsive results;
- `DEFECT_REGISTER.md`, `CREATIVE_SCORECARD.md`, `ARCHITECTURE_REVIEW.md`, `PHASE_HANDOFF.md` and exact `EVIDENCE_INDEX.md`;
- full SHA-256 manifest for every review artifact.

Evidence must distinguish automated checks, decoded-frame inspection, genuine audiovisual review and owner acceptance. A self-score cannot grant independent acceptance.

## Acceptance gate

- Independent creative quality at least 90/100.
- At least 80% in every applicable category.
- Zero unresolved critical or major functional defects.
- Zero unresolved major architectural defects.
- Viewer can state the causal solar process after watching.
- Six distinct explanatory scenes and one real data chart.
- Every plotted value matches source data and geometry.
- No unreadable text or unintended relationship collision in tested layouts.
- Scene 3 remains independently editable.
- Reduced-motion and noncolor alternatives preserve meaning.
- Formal independent review of exact source and evidence revisions.

The final production target remains at least 95/100 and requires resolution of every item in the Phase 06/07 acceptance-debt register plus personal owner acceptance.

## Explicit exclusions

Phase 08 will not implement unrestricted prompt-to-video planning, formal VisualRecipe import, a second renderer, a broad editor rewrite, sound-reactive animation, TTS, Blender execution, 3D rigging, template expansion, a backend or mandatory external providers.

## Stop conditions

The required owner authorization was issued on 2026-12-02. Implementation and evidence publication are permitted only on `feat/create-studio-phase-08`. Do not open a PR, merge, deploy, declare independent acceptance or start Phase 09.

If the diagram model cannot preserve readability or truthful geometry within the shared renderer, record the precise blocker and stop before introducing a parallel architecture.
