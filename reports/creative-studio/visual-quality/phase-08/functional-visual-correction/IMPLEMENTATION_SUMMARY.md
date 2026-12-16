# Phase 08 functional and visual correction

Implementation revision `03f7ad4613bf8278aed1c36c7b8d3447f5c356ab` descends from reviewed evidence `dd657d415c3baa8140370f139d2a274c016e5141`, original implementation `d3405fed6357d84c0a21e5832b6a08d27ee2b44b` and governance baseline `0d8cc81eda28d2bf8b2d19e6109f5bb5a463747f`.

Work resumed in a separate clean checkout of the published feature branch. The earlier Cloud working tree and its uncommitted Phase 07 and 08 files were unavailable. The correction was reconstructed from the reviewed source. No historical evidence or memory files were edited.

| Source path | Behavior |
| --- | --- |
| `assets/js/creative-studio/visual/diagram-layout.js` | Validates malformed models, cross-namespace IDs, named anchors, route modes and complete reveal order. Computes responsive, bounded level and cyclic geometry, group bounds, reveal holds and focus beats. |
| `assets/js/creative-studio/visual/shot-components/scene-actions.js` | Draws routes and arrowheads from authored anchors, uses the longest leg for labels, paints group outlines and card styles, drives focus through existing camera projection, supplies registered parameter defaults and uses high-contrast icon ink. |
| `assets/js/creative-studio/visual/chart-components.js` | Calculates numeric and categorical coordinates, validates baseline disclosure, divides null-separated segments, and draws series-specific bars, marks, legend labels, and visible provenance. |
| `assets/js/creative-studio/visual/shot-gallery.js` | Provides group, route, anchor, overview, axis, series, baseline and reveal controls, with live status, localized labels and text for assistive technology. |
| `assets/js/creative-studio/studio-app.js` | Updates the timeline frame label when transition scheduling changes project duration. |
| `tests/creative-studio/` | Tests geometry and archives, drives real editor journeys, and decodes native media evidence with FFmpeg. |

[Requirement traceability](REQUIREMENT_TRACEABILITY_MATRIX.md) · [Defects and residual limitations](DEFECT_REGISTER.md) · [Evidence index](EVIDENCE_INDEX.md)
