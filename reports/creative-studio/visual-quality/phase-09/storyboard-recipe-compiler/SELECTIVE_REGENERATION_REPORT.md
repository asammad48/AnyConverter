# Selective regeneration and offline edit

The unit test compares unselected compiled native shots. The Chromium walkthrough also compares the complete serialized records for all five unselected storyboard shots. The offline project edit is a separate native headline edit to shot 2. In the decoded sample at frame 365 it changed mean RGB difference by 3.494. The other seven sampled positions differed by less than 0.0001.

[Frame 365 before and after](contact-sheets/landscape-edit-frame365.png) · [Decoded comparison](logs/offline-edit-comparison.json) · [Edited archive](projects/landscape-edited.acstudio)

The collaborative review fixture also changed shot duration through visible controls and reordered shots before regeneration. The six intervals became 50 frames each and all downstream timing shifted accordingly. Regeneration changed only the first selected shot. The other five complete recipe records remained equal, including durations, transitions, captions and asset references. The historical before/after native headline edit was separately verified in decoded frames. The audit did not produce a second dedicated pair of frame-by-frame regeneration films at corresponding local times.

The final browser rerun compared all six canvas thumbnails at corresponding local sample times. The five unrelated canvases were byte-identical, and the selected treatment changed. [Before](audit/regeneration-before.png) · [After](audit/regeneration-after.png)
