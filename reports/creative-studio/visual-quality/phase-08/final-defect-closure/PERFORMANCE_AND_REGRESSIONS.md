# Performance and regression verification

## Cloud VM measurements

Headless Chromium ran on an Intel Xeon Platinum 8370C Cloud VM with a 2-vCPU quota and an 8 GiB memory limit. Other test jobs shared the VM. Initialization includes navigation to Studio ready. Archive reopening includes reading and applying the project. Preview instrumentation samples settled render calls, with 60 samples per aspect.

| Aspect | Initialization | Archive reopen | Median render | P95 render |
| --- | ---: | ---: | ---: | ---: |
| Landscape | 5.49 s | 2.90 s | 6.3 ms | 36.4 ms |
| Portrait | 4.31 s | 2.11 s | 6.2 ms | 28.1 ms |
| Square | 2.52 s | 1.89 s | 6.4 ms | 20.3 ms |

The complete 50-second masters exported in 14.38 s landscape, 13.98 s portrait and 12.74 s square in the original production run. In the separate benchmark, two repeated four-second VP8 exports took 12.91 s and 21.98 s. Aggregate sampled browser-process RSS peaked at 1,077,084 and 1,175,996 KiB, then fell to 741,884 and 736,124 KiB. After browser contexts closed, it was 397,912 KiB. Longer projects, repeated full-length export soak, representative consumer hardware and hardware-accelerated playback stability remain unverified.

Three concurrent muted 1× browser playbacks all reached 50.0 s. Chromium reported 161 landscape, 152 portrait and 152 square dropped frames out of 1,500 each under shared VM load. These are playback drops. Native decoding independently returned exactly 1,500 frames per master. Solar tracks measure −20.5 dB mean and −10.4 dB maximum sample level, using ffmpeg volumedetect. The performance telemetry does not satisfy audible independent review.

A controlled rerun used the same three masters, Chromium 156, 1× playback, 1280×720 viewport and the same Cloud VM. Sequential playback reported 0 dropped frames for all three. Concurrent playback also reported 0 dropped frames for all three. Elapsed playback was approximately 50.1 seconds per master. The earlier 161/152/152 result is therefore non-deterministic VM presentation-load telemetry. It does not indicate encoded-frame loss or a repeatable product defect. [Controlled comparison](verification/release-gate-playback.json)

[Benchmark data](verification/benchmark.json) · [Playback telemetry](verification/playback.json) · [Media measurements](media-measurements.json) · [Live solar authoring and export](production/browser-authoring.json)

## Regression coverage

| Phase | Evidence |
| --- | --- |
| 01 | All nine locale/viewport responsive journeys passed. [Log](verification/phase01-responsive.log) |
| 02 | 44 layout combinations plus geometry, snapping, fallback, and palette checks passed. [Log](verification/phase02-layout.log) |
| 03 | The 12 typography cases per engine and 60-frame VP8 exports are recorded for Chromium, Firefox and WebKit. WebKit used a separate wrapper run. Its results completed before the single-engine harness tripped the original Chromium-only final assertion. [Chromium and Firefox](verification/phase03-typography.json) · [WebKit](verification/phase03-typography-webkit.json) |
| 04–05 | Pose/motion and transition/Opus continuity contracts passed. [Log](verification/contracts.log) |
| 06 | Registry validation and published archive compatibility contracts passed. [Log](verification/contracts.log) |
| 06 | Exported the library and resumed from its saved archive after the first invocation hit its wall limit. Recovery was pixel-identical against the 22 saved previews. All 66 shot/aspect stress cases ran, and gallery search and insertion passed in all nine browser/locale combinations. The stress cases retained 66 timing and 40 outside warnings with zero text overlap pairs, matching the reviewed baseline. [Initial run](verification/phase06-gallery.log) · [Resumed journey](verification/phase06-gallery-resume.json) |
| 07 | Archive limits, mockup bounds, scene actions and precision contracts passed. [Log](verification/contracts.log) |
| 07 | Original raster import-budget fixtures passed. The landscape/portrait overlap passed with the documented portrait substitute, a frame-exact seek return and independent source motion. Media-security checks passed. [Raster](verification/phase07-raster.json) · [Video overlap](verification/phase07-overlap.json) · [Security](verification/phase07-security.json) |
| 07 | Rights and dependency guards, offline route restart, provider-asset archive recovery and re-export passed. [Rights](verification/phase07-rights.log) · [Offline restart](verification/phase07-offline.log) |
| 08 | 47 diagram/chart assertions, 14 creative primitive cases, pinned dataset check and three keyboard/table workflows passed. [Contracts](verification/contracts.log) · [Accessibility](verification/accessibility.json) |
| 08 | All 18 calibrated preview/export samples passed. A fresh offline Chromium context edited scene 3 and re-exported a complete 1,500-frame film. [Parity](parity/results.json) · [Reopen result](reopen/result.json) |
| 08 | 338 checks against the previously published diagram and chart archives passed with the current renderer. [Log](verification/historical-phase08-diagnostics.log) |
| 08 | 18 production-editor integration assertions passed. [Log](verification/phase08-editor.log) |

The current authoring, validation, offline archive recovery and frame-accurate VP8 smoke tests passed in Chromium 156 (English and Danish), Firefox 157 (Spanish) and WebKit 27.2 (Danish). All 27 browser × locale × desktop, tablet or mobile viewport combinations passed the localized diagram-authoring check. Firefox used the scoped content-sandbox setting and WebKit used the local library wrapper documented in the earlier evidence. [Browser matrix](browsers/matrix.json) · [Viewport matrix](verification/viewports.json) · [WebKit runner](../creative-production-correction/WEBKIT_RUNNER.md)

Three additional full 50-second exports from the saved landscape archive completed in fresh browser contexts. Each returned 1,500 frame-accurate VP8 frames, identical 5,309,586-byte output, and successful export metadata. Durations were 18.03 s, 25.58 s and 13.61 s. This supports repeated-export stability for this project on the Cloud VM. It does not establish consumer-device or long-duration soak acceptance. [Repeated exports](verification/long-export-repeats/results.json)

Four representative stress archives were constructed from the existing editable solar archive at 60, 180, 300 and 600 seconds. Each retained the six vector/chart scenes, audio descriptor, reusable scene data and inserted fade transitions. Fresh-context measurements completed for every duration with no console or encoding errors. Initialization was 1.19–2.01 s, archive reopen was 0.80–4.80 s, and sampled seek operations were 45–137 ms. Exports returned 1,800, 5,400, 9,000 and 18,000 frames. Peak Chromium RSS was 859,236, 897,132, 991,804 and 1,193,368 KiB. A second full export pass for every duration also passed with frame-accurate metadata and identical byte sizes. These are Cloud-VM results, not consumer-device measurements. [Stress results](verification/stress-results/results.json) · [Stress repeat results](verification/stress-repeat/results.json) · [Stress fixture metadata](verification/stress-fixtures/)

The three 50-second aspect masters have distinct SHA-256 hashes because their encoded dimensions differ. The three repeated landscape exports are byte-identical. Decoded frame checksums differ across aspect ratios as expected, while decoded audio MD5 is identical across all three masters. [Export integrity](verification/export-integrity.txt)

The gallery used the published `feature-screen.png` and `json-key.png` and the deterministic `csv-row.png` and `json-record.png` substitutes. All four raster-budget fixtures are original publications. The generated portrait test clip exercises the same overlap and seek behavior as the historical fixture but carries different pixels. [Fixture provenance](../functional-visual-correction/fixtures/fixture-provenance.json)

Phase 07 asset-factory and SVG-quality browser reruns reached their download timeouts. Their historical results remain in the existing evidence. [Asset-factory rerun](verification/phase07-asset_factory.log) · [SVG-quality rerun](verification/phase07-svg_quality.log) · [Earlier regression report](../creative-production-correction/REGRESSION_REPORT.md)

The two suites were then run independently in fresh Chromium contexts against a dedicated local server. Asset factory produced `password-safety.acstudio`, `password-safety.webm`, `selected-icon.acstudio`, `selected-icon.webm`, `journey.json` and a trace. SVG quality produced the four aspect exports, archive, probes and `after-result.json`. Both completed with no product console or encoding failure. The root cause of the combined-run timeout was harness interference from shared localhost/browser state and a download wait that outlived the disrupted export context. The isolated runs confirm product functionality. [Asset-factory isolated outputs](verification/isolated-asset-factory/) · [SVG-quality isolated outputs](verification/isolated-svg-quality/)
