# Phase 08 creative composition correction

Status **NOT PASSED**. This local correction starts from reviewed implementation `03f7ad4613bf8278aed1c36c7b8d3447f5c356ab` and evidence `959b65a04af4a69c5df54546531e78c2b597d5c3`. The published revisions and Phase 06/07 acceptance debt remain the review baseline.

`assets/js/creative-studio/visual/shot-components/scene-actions.js` extends the shared scene contract with bounded polygon geometry, waveform parameters, two-bone articulation, flow particles, foreground paths, localized lighting, anchored callouts and counters. Responsive overrides are explicit data. Scene actions can be edited and saved through the existing editor, including through its JSON control. The same canonical scene evaluator drives preview and WebCodecs export.

`visual/diagram-layout.js` enables settled-step chevrons for generated diagrams. The shared scene renderer chooses from bounded obstacle-aware routing lanes for automatic links. `visual/chart-components.js` reveals complete-height bars by opacity, keeps settled line/area segments stable, makes missing samples visible and assigns six distinct noncolor encodings. `visual/shot-gallery.js` translates applicable options while retaining stable option values. `visual/shot-composition.js` limits default heading size for illustration-stage scenes.

Authored content lives under `tests/creative-studio/phase08-scientific-scenes.js` and `tests/creative-studio/phase08-creative-examples.js`. The production drivers apply the authored JSON and chart/diagram controls in the normal localhost editor. Solar concepts are absent from the new core primitive contracts. No network service, paid AI, or paid renderer is required.

[Primitive reuse](PRIMITIVE_REUSE_MATRIX.md) · [Evidence index](EVIDENCE_INDEX.md)
