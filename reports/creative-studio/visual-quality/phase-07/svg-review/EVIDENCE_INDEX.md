# Evidence index

- `PHASE_HANDOFF.md` describes the corrected evidence and acceptance state.
- `source-revision.txt`, `source.diff` and `ancestry.txt` pin the locally tested code and its ancestry.
- `exports/selected-icon.acstudio` is the exact editable input for both the previous-renderer replay and the corrected demo. The matching film is `exports/selected-icon.webm`. Portrait and square are full-length renders. 1080p and 2160p are opening-shot samples.
- `exports/media-feature.acstudio` and `exports/media-feature-reopened.acstudio` are the authored and fresh-session archives. The matching films are in `exports/`.
- `decoded/` contains native-resolution frames and contact sheets, a six-frame media motion sequence, FFprobe stream results, and FFmpeg audio and black-frame diagnostics. Single empty tile positions in five-shot sheets are padding.
- `checks/` contains project identity, browser observations, vector and sanitizer probes, and regression output.
- `assets/` provides the media inputs and specific Iconify samples. See `ASSET_MANIFEST.md`.
- `SHA256SUMS` enumerates and hashes all packaged files apart from the manifest itself.

## Final technical verification

- [Defect register and acceptance status](DEFECT_REGISTER.md) records closure of the major SVG issue and distinguishes technical foundation acceptance from the formal creative gate.
- [Regression results](final-verification/REGRESSION_RESULTS.md) records the laptop bounds, Phase 06 gallery, and raster-budget checks.
- [Preview/export tolerance](final-verification/PREVIEW_EXPORT_TOLERANCE.md) and [RGB measurements](final-verification/rgb-comparison.json) explain the earlier unnormalized diagnostics. These use the reviewed movie and preview images at the original evidence revision.
