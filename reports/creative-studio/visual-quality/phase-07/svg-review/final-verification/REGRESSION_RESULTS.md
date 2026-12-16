# Final technical regression runs

The test host served the production editor on localhost. Playwright 1.64.1 and pngjs 7.0.0 were restored in a temporary prefix. The run reused installed Chromium, Firefox and WebKit engines. Project dependency manifests and dependencies for production were untouched.

- **Laptop bounds.** All painted rectangles and the 16:10 media screen remain within six allocated boxes covering landscape, portrait, square and extreme aspect ratios. [Result](mockup-bounds.txt)
- **Raster budget.** The 120 × 60 orientation-6 JPEG imports as 60 × 120. Metadata removal emits an oriented PNG without EXIF. Two distinct 4,800 × 4,800 imports succeed, and a third would exceed the aggregate 64-million decoded-pixel limit and is rejected. A later SVG replacement wins the concurrent import race. [Result](import-budget.json)
- **Additional source regressions.** [Phase 06 shot registry and version-1 compatibility](phase06-registry.txt) and [Phase 05 transitions](phase05-transitions.txt) passed.

The Phase 06 integration harness uses its existing production-editor flows. The harness confirms explicitly owned test assets before export and uses the gallery's top-level summary to avoid nested summaries introduced since Phase 06. The test configuration supports a local server origin and the installed WebKit wrapper.

The two labeled library fixtures are synthetic book-spine and shelf-marker substitutes. The raster fixtures are synthetic solid-color images with distinct markings. Their bytes are in [fixtures/](fixtures/). The screen fixture is the existing [Phase 06 screenshot](../../../phase-06/evidence/feature-screen.png).

To reproduce, serve the repository root, set `STUDIO_TEST_ORIGIN` and `NODE_PATH` as needed, and run `node tests/creative-studio/test_phase06_gallery_integration.js` with `PHASE06_EVIDENCE` pointing to a writable directory containing the two library fixtures and the Phase 06 screenshot. Set `PLAYWRIGHT_BROWSERS_PATH` and `WEBKIT_PATH` if using the preinstalled browser cache and local wrapper. For the raster run pass `orientation.jpg`, then `large-1.png`, `large-2.png` and `large-3.png` to `tests/creative-studio/test_phase07_import_budget.js`.

The demonstration projects and their previously reviewed exports were retained. The laptop bounds regression exercises the updated geometry directly. The preview/export comparison uses the reviewed export at its pinned evidence revision.

## Comprehensive Phase 06 gallery result

The integration runner exited successfully. Character composition, keyed gaze edits, pixel-identical archive recovery, rejection of an unsupported child property, and export passed. All six mixed transition modes passed and exported. [Character and rig evidence](rig-identity.json) · [Transition assertions](mixed-transitions.json)

Chromium 156, Firefox 157 and WebKit 27.2 each passed media, typography and motion authoring, pixel-identical fresh-session archive recovery, and WebM export. [Browser matrix](browser-compatibility.json) · [Decoded stream codecs and frame counts](browser-export-codecs.txt)
