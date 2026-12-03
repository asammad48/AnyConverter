# Requirement traceability matrix

Implemented indicates exercised behavior. Partial indicates a functional subset or incomplete evidence. Missing indicates absent behavior. Verification-blocked identifies an external verification dependency.

| # | Requirement | Status | Evidence and limits |
| --- | --- | --- | --- |
| 1 | Flowchart and step process | Implemented | [Solar scene 1](native/solar-16x9/frame-0180.png), [process scene 3](native/solar-16x9/frame-0680.png). |
| 2 | Comparison and timeline | Implemented | [Urban heat](generalisation/urban-heat.webm), [milestones](generalisation/milestones.webm). Comparison uses ordered steps. |
| 3 | Concept map and cycle | Implemented | [Water cycle](generalisation/water-cycle.webm), with explicit collection-to-evaporation edge. |
| 4 | Branch, merge and group layouts | Partial | Solar and supply-chain branches and supply-chain groups are decoded. Shared level layout supports joins. Dedicated merge export is absent. |
| 5 | Deterministic bounded semantic model | Implemented | Contract tests and [archive geometry diagnostics](visual-diagnostics.json). |
| 6 | Direct and orthogonal routes with authored anchors | Implemented | [Route legs and endpoints](visual-diagnostics.json), [routing verification](ROUTING_AND_GROUP_VERIFICATION.md). |
| 7 | Collision-free labels, arrows and captions across representative layouts | Partial | Sampled solar diagnostics report no warnings. The dense focus view clips context, and arbitrary user paths can cross. No exhaustive arrow-to-arrow avoidance. |
| 8 | Group visibility and distinct diagram styles | Implemented | [Supply-chain grouping](native/supply-chain/frame-0239.png), [editor archive](editor/phase08-ui-project.acstudio) and renderer contract. Styles primarily affect cards. |
| 9 | Ordered reveal and comprehension hold | Implemented | [Chronological solar sequence](motion/solar-16x9.jpg), bounded timing assertions. |
| 10 | Current step highlight beyond color | Partial | Directional links and temporal reveal remain visible. A separate persistent noncolor current-step marker is missing. |
| 11 | Dense mobile overview and focus | Implemented | [Decoded supply-chain sequence](motion/supply-chain.jpg), [camera and focus samples](OVERVIEW_FOCUS_VERIFICATION.md). |
| 12 | Bar, line and restrained area | Implemented | Bar has decoded evidence. [Live line and area previews](alternate-styles/) show null-separated runs with irregular x positions. |
| 13 | Real irregular numeric axis and ordered values | Implemented | 1, 2 and 9 proportional spacing contract. Solar archive uses numeric years. |
| 14 | Negative values, missing observations and truthful chart ranges | Implemented | [Revenue native frame](native/revenue-expenses/frame-0239.png), [data checks](CHART_DATA_VALIDATION.md). |
| 15 | Nonzero baseline disclosure | Implemented | Positive and negative truncated domains reject missing rationale. Disclosure is rendered when present. |
| 16 | Chart patterns, markers, legend and reduced motion | Partial | [Patterned bar legend](native/revenue-expenses/frame-0239.png), shared reveal overrides and accessible data text. Independent screen reader and low-vision review remain open. |
| 17 | Safe provenance, exact data, and rights | Partial | [Pinned values and license](DATASET_RIGHTS_REVIEW.md). The current Ember feed differs and the direct report CSV does not exactly corroborate the final 2025 decimal. |
| 18 | Visible five-step editor workflow and EN/ES/DA | Implemented | [Editor assertions](editor/results.json), [localized browser outcomes](browsers/matrix.json). Full translation of option values remains incomplete. |
| 19 | Editable chart values, range, axis, series and reveal | Implemented | [Editor integration](editor/results.json) and [editable chart](generalisation/revenue-expenses.acstudio). |
| 20 | Six original solar teaching compositions | Partial | Six distinct concepts with [frames and film](EVIDENCE_INDEX.md). The middle explanatory scenes still share the same icon-chain grammar. Comprehension requires independent review. |
| 21 | Three masters and exactly 1,500 frames | Implemented | [Media decode measurements](media-measurements.json), [live editor timeline](editor/solar-final-timeline.png). |
| 22 | Editable archive and isolated offline scene-3 edit and full re-export | Implemented | [Offline reopen results](reopen/result.json) and [edited film](reopen/solar-scene3-edited.webm). |
| 23 | SVG suspense poses, light, shadow and keyed audio | Partial | [Chronology](motion/last-light-suspense.jpg) demonstrates the timed response. The shadow is a simple footprint and the pose crossfade shows both silhouettes briefly. |
| 24 | All browser families | Verification-blocked | Chromium and Firefox workflows succeeded. [WebKit host dependencies](browsers/webkit-da.json) prevent launch. |
| 25 | Phase 01–07 regression and historical fixture continuity | Partial | [Regression results](BROWSER_REGRESSION_RESULTS.md). Two Phase 06 images and the portrait input are deterministic substitutes. |
| 26 | Preview/export parity, archive checks and performance | Implemented | [Parity samples](parity/results.json), [media measurements](media-measurements.json), [performance](PERFORMANCE_REPORT.md). |
| 27 | Owner and independent audiovisual review | Verification-blocked | No independent score or continuous perceived audio assessment from this run. [Review status](CREATIVE_SCORECARD.md). |
| 28 | Non-Phase-08 scope remains deferred | Implemented | No Phase 09 recipe compiler, PR, merge or deployment. [Handoff](PHASE_HANDOFF.md). |
| 29 | Project-specific semantic counters and authored callout lanes | Partial | Existing Phase 07 quantity and callout components remain available, with source-linked connectors and captions. A general solver for independently keyed callouts is missing. |
| 30 | Complete formal creative score and zero-major-defect gate | Verification-blocked | Pending independent review of this source and evidence revision. Prior 50/80 visual subtotal and NOT PASSED verdict remain historical. |
