# Phase 06 defect register

| Severity | Observed defect | Correction and retest |
|---|---|---|
| P1 | An expanded gallery inspector stretched the editor and pushed most of the canvas below the desktop viewport. | Scoped the workspace height and grid sizing to active gallery shots and compacted inspector fields. The production journey asserts the canvas is fully inside the viewport. [Editor still](evidence/production-editor.png) |
| P1 | In the first film, the process asked users to save before reviewing. The brass key also pulled the story away from the JSON key check. | Moved review before saving and replaced the reveal prop with an original `item_id` card through the editor. Regenerated and independently reviewed the full cut. [Revised cut](evidence/product-explainer.webm) |
| P1 | Facial reaction showed a fixed startled pose behind an entrance fade. | Added a timed expression change, recoil and held pose. Attached a separately editable timeline cue where the expression changes. [Reaction strip](evidence/review-reaction-cut.jpg) |
| P2 | Timeline markers shared a fill color with their panels. The big-number background competed with the metric. | Rebuilt the timeline around an axis and reduced the number ornament contrast. [Revised library](evidence/review-library-revisions.jpg) |
| P2 | Dialogue characters looked in the same direction and the shoulder framing read as a medium shot. | Mirrored the reply character and tightened the near shoulder crop. [Revised library](evidence/review-library-revisions.jpg) |
| P2 | Portrait labels and captions looked too small. | Increased portrait type scaling and tested long copy in all 22 patterns across three geometry profiles. [Responsive samples](evidence/review-responsive.jpg) |
| P2 | The backing clip visually covered two shorter sound cues. | Gave gallery cues a distinct style and foreground depth on the audio track. Retested both cue markers and sample-time positions. [Editor timeline](evidence/production-editor.png) |
| QA fixture | An injected missing-media test exhausted the harness heap by serializing decoded PCM samples. | Rebuilt the fixture with the same lightweight cue descriptors as a normally saved archive. The production save path already excludes decoded PCM. [Recovery exercise](REOPEN_EDIT_REEXPORT.md) |

Independent review retained small metric provenance text on portrait, deliberately simple silhouette geometry and several long holds as visual observations within the passing gate. Firefox and WebKit executables were absent in this environment. Physical-device and by-ear testing were outside the measured coverage. [Review](INDEPENDENT_VISUAL_REVIEW.md) · [Browser log](evidence/journey.json)
