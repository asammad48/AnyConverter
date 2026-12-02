# Final editorial evidence

[Exact source revision](source-revision.txt) · [SHA-256 manifest](SHA256SUMS) · [Implementation summary](IMPLEMENTATION_SUMMARY.md) · [Regression results](CHECKS.md) · [Audiovisual review](AUDIOVISUAL_REVIEW.md) · [Defect register](DEFECT_REGISTER.md) · [Independent review handoff](PHASE_HANDOFF.md)

| Film or variant | Playable film | Editable project | Compact shot sheet |
| --- | --- | --- | --- |
| Password safety, landscape | [WebM](exports/selected-icon-16x9.webm) | [ACStudio](exports/selected-icon-16x9.acstudio) | [JPEG](decoded/selected-icon-16x9-shots.jpg) |
| Password safety, portrait | [WebM](exports/selected-icon-9x16.webm) | [ACStudio](exports/selected-icon-9x16.acstudio) | [JPEG](decoded/selected-icon-9x16-shots.jpg) |
| Password safety, square | [WebM](exports/selected-icon-1x1.webm) | [ACStudio](exports/selected-icon-1x1.acstudio) | [JPEG](decoded/selected-icon-1x1-shots.jpg) |
| Media feature, landscape | [WebM](exports/media-feature-16x9.webm) | [ACStudio](exports/media-feature-16x9.acstudio) | [JPEG](decoded/media-feature-16x9-shots.jpg) |
| Media feature, portrait | [WebM](exports/media-feature-9x16.webm) | [ACStudio](exports/media-feature-9x16.acstudio) | [JPEG](decoded/media-feature-9x16-shots.jpg) |
| Media feature, square | [WebM](exports/media-feature-1x1.webm) | [ACStudio](exports/media-feature-1x1.acstudio) | [JPEG](decoded/media-feature-1x1-shots.jpg) |
| Parrot, square | [WebM](exports/parrot-1x1.webm) | [ACStudio](exports/parrot-1x1.acstudio) | [JPEG](decoded/parrot-1x1-shots.jpg) |
| Library, landscape | [WebM](exports/library-16x9.webm) | [ACStudio](exports/library-16x9.acstudio) | [JPEG](decoded/library-16x9-shots.jpg) |
| Phase 06, landscape | [WebM](phase06/exports/phase06-16x9.webm) | [ACStudio](phase06/exports/phase06-16x9.acstudio) | [JPEG](phase06/decoded/phase06-16x9-shots.jpg) |
| Phase 06, portrait | | [ACStudio](phase06/exports/phase06-16x9-responsive-9x16.acstudio) | [JPEG](phase06/decoded/9x16-responsive.jpg) |
| Phase 06, square | | [ACStudio](phase06/exports/phase06-16x9-responsive-1x1.acstudio) | [JPEG](phase06/decoded/1x1-responsive.jpg) |

- Each master has `-before`, `-shots` and `-chronological` PNG and compact JPEG sheets under `decoded/` or `phase06/decoded/`. The chronological strips sample each second and the final frame. See [film-measurements.json](checks/film-measurements.json) for the zero-based frame indices, exact timeline seconds and per-film payload hashes. Phase 06 before/after sheets compare equivalent positions within retimed shots.
- [Parrot motion](decoded/parrot-1x1-motion.jpg), [library motion](decoded/library-16x9-motion.jpg), [Phase 06 motion](phase06/decoded/phase06-16x9-motion.jpg) and [portrait phone-size control crop](decoded/media-feature-phone-f220.jpg). Parrot native contact frames are under `decoded/parrot-native/`. Full-resolution decoded frames are also preserved in the shot PNGs and parity PNGs.
- Normal-speed Chromium playback data is under `checks/playback/` and sampled images are under `decoded/playback/`. Separate decoded audio tracks are in `audio/`, with [cue and loudness measurements](checks/audio.json).
- Inflation, CSV and sky remain as in the [published precision evidence](https://github.com/asammad48/AnyConverter/tree/16a49cee/reports/creative-studio/visual-quality/phase-07/precision-quality). Productivity remains as in the [published targeted creative evidence](https://github.com/asammad48/AnyConverter/tree/087eca74be78e350ac764d4595cf40481d4f0c5f/reports/creative-studio/visual-quality/phase-07/targeted-creative-actions/exports). The final editorial evidence is published at commit [`707c871f`](https://github.com/asammad48/AnyConverter/tree/707c871f520bad44bc3e323b167f381eb5e5a1ef/reports/creative-studio/visual-quality/phase-07/final-editorial).
