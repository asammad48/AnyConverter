# Precision quality evidence

Source revision is recorded in [source-revision.txt](source-revision.txt). The files are individually retrievable from the published GitHub revision. [SHA256SUMS](SHA256SUMS) verifies the full inventory.

| Item | Files |
|---|---|
| Primary long-form edits | `exports/selected-icon-{16x9,9x16,1x1}.webm` and `exports/media-feature-{16x9,9x16,1x1}.webm`, with corresponding editable `.acstudio` projects |
| Other precision edits | Parrot, sky, inflation, CSV and library WebM and editable project pairs in `exports/` |
| Phase 06 | `phase06/exports/phase06-16x9.webm` and editable archive. [Candidate comparison](phase06/ACCEPTANCE_CANDIDATE.md) |
| Before and after | Native `*-before.png` and `*-shots.png` plus compact JPEGs and the phone-scale crop sheet |
| Motion | `*-chronological` sheets and `*-motion` strips. The frame indices and timestamps are recorded in [film measurements](checks/film-measurements.json). The parrot's individual native frames are in `decoded/parrot-native/`. |
| Contact and layout measurements | [Authored-frame math](checks/contact-math.json), [native-decoded contact check](checks/contact-pixels.json), and [browser tests](checks/browsers-actions.json) |
| Audio | [Cue timing and loudness](AUDIO_REVIEW.md), detailed [measurements](checks/audio.json), and isolated decoded FLAC review files in `audio/` |
| Defects and handoff | [Implementation summary](IMPLEMENTATION_SUMMARY.md), [architecture and limits](ARCHITECTURE_AND_LIMITS.md), [defect-to-evidence map](DEFECT_REGISTER.md), [asset provenance](ASSET_MANIFEST.md), [verification record](CHECKS.md) and [review handoff](PHASE_HANDOFF.md) |

The visual evidence was published at commit `16a49cee`. The older productivity film remains in the prior published review and was outside this precision edit.

[Published precision evidence](https://github.com/asammad48/AnyConverter/tree/16a49cee44bb28c7a393e845d9cc5c758141e55b/reports/creative-studio/visual-quality/phase-07/precision-quality)
