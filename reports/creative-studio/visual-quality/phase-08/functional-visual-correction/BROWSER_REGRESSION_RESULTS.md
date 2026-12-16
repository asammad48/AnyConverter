# Browser and regression results

| Browser and locale | Functional outcome |
| --- | --- |
| Chromium 156, English | Authoring, model validation, offline recovery and frame-accurate WebM VP8 export passed. |
| Chromium 156, Danish | Localized authoring and validation, offline recovery and frame-accurate WebM VP8 export passed. |
| Firefox 157, Spanish | Localized authoring and validation, offline recovery and frame-accurate WebM VP8 export passed with the content sandbox override scoped to the test runner. |
| WebKit 27.2, Danish | Verification-blocked at launch. The runner reports `libgtk-4.so.1`, `libgraphene-1.0.so.0`, `libharfbuzz-icu.so.0`, `libmanette-0.2.so.0`, `libhyphen.so.0` and `libGLESv2.so.2` missing. |

[Browser matrix](browsers/matrix.json) · [Exact WebKit diagnostic](browsers/webkit-da.json)

| Scope | Result and evidence |
| --- | --- |
| Phase 01 viewport and locale | 9/9 EN/ES/DA desktop, tablet and phone viewport checks passed with the installed pinned browser. [Rerun log](regression/phase01-responsive-retry.log). |
| Phase 02 constraints | 44 preset/format combinations passed. [Layout log](regression/phase02-layout.log) |
| Phase 03 typography | 12 identified cases each in Chromium and Firefox, plus motion/raster and compatibility checks. WebKit launch blocked. [Typography diagnostics](regression/phase03-typography.json) |
| Phases 04–05 | Motion and pose, transitions, audio anchor and Opus timing assertions passed. [Contract log](regression/contract.log) |
| Phase 06 registry | 22 shot patterns at three aspects and version-1 archive compatibility passed. [Contract log](regression/contract.log) |
| Phase 06 production gallery | The full Chromium gallery harness exited 0. It exported all three 1,200-frame masters, checked 22 shot patterns, recovered the shot-library archive and measured 66 shot/aspect cases. The dedicated comparison server served pinned Phase 05 revision `96b39ac706a540a3e6842eb08bfa4cd8624d1384`. [Journey and browser outcomes](regression/phase06-gallery/journey.json) · [Trace](regression/phase06-gallery/localhost-trace.zip) · [Run log](regression/phase06-gallery/run.log). |
| Phase 07 archive, mockup and shared scene actions | Archive rejection, mockup bounds, contact, collision and precision checks passed. [Contract log](regression/contract.log) |
| Phase 07 offline asset factory | Passed on retry after long encodes were serialized. The invariant retains the five original parameterized entries and permits additional named symbols. [Run log](regression/phase07-asset-factory-retry.log) · [Offline asset factory journey](regression/asset-factory/journey.json) |
| Original raster fixtures | Published EXIF orientation plus original large PNG fixtures exercised the import path and replacement race. [Import result](regression/raster/import-budget.json) |
| Portrait/landscape overlap | Reverse seek matched the sampled overlap exactly. Both sources evolved independently, and export completed on retry. [Result](regression/overlap/video-overlap.json) · [Film](regression/overlap/two-source-overlap.webm) |
| Phase 08 editor and contracts | 18 editor assertions recorded, 47 diagram/chart contract assertions reported, plus 338 archive-specific observable geometry checks. [Editor](editor/results.json) · [Geometry](visual-diagnostics.json) |

The published Phase 06 `feature-screen.png` and `json-key.png` were reused byte for byte. The original `csv-row.png` and `json-record.png` were unavailable and are represented by deterministic rendered QA fixtures. The original landscape overlap MP4 was retained and the portrait input was generated with FFmpeg `testsrc2`, 288×512, 30 fps, four seconds, H.264. These replacements exercise import and rendering without implying that historical bytes were recovered.

[Gallery fixture copies](regression/phase06-gallery/) · [Replacement portrait clip](fixtures/portrait-replacement.mp4)

The matching Playwright 1.65.1 Noble image also failed to register the layer containing Chromium's `hyphen-data` directory because the Docker filesystem ran out of space. No host libraries were installed. [Container attempt log](browsers/webkit-container-pull.log)

The Phase 07 media security and targeted rights checks passed. [Media security results](regression/phase07-security/media-security.json) · [Rights checks](regression/phase07-security/test_phase07_targeted_rights.log) · [Fixture provenance and SHA-256](fixtures/fixture-provenance.json)

The Phase 06 harness's separate Firefox package expected a different browser revision. Its EN/ES/DA locale assertions were rerun successfully with the installed Firefox and the same scoped sandbox configuration used for Phase 08. [Firefox locale rerun](regression/phase06-gallery/firefox-locale-retry.json)

The original Phase 07 selected-icon archive survived a fresh browser process restart with the offline route cache enabled, and exported successfully. [Offline restart log](regression/phase07-offline/run.log) · [Offline restart film](regression/phase07-offline/offline-restart.webm)

The SVG quality regression exported the original selected-icon archive in landscape, portrait, square and a 1080p sample. [SVG quality results](regression/phase07-svg/after-result.json) · [Phase 06 nominal master measurements](regression/phase06-gallery/media-summary.log)
