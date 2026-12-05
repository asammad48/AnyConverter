# Audio and licensed media verification

The six original 45-second productions have silent Opus tracks. Their authored captions and other visual content are available for review. Neither silence nor the presence of an Opus stream earns audio or narration credit. The original Phase 09 scope calls for preserving applicable native audio metadata. VisualRecipe v1 has no audio field and cannot carry arbitrary file-backed audio. Reverse exchange deliberately rejects native timelines that contain audio. Those projects must be saved as native archives.

## Native browser fixture

The test opened the existing Phase 07 `media-feature-16x9.acstudio` fixture and independently hashed the two images it reused. The original converter screenshot has recorded AnyConverter ownership and confirmation. The NASA Earth image has a recorded Public Domain Mark 1.0 and NASA/Apollo 17 crew attribution. The fixture setup rehydrated archived bytes into the existing Asset Factory cache through its registry API. No remote image was fetched. Selection of the first image, compilation, preview, save, reopen, Asset Factory replacement and both exports used browser controls. The original archive contained other assets. The new archive embedded only the image selected by the recipe, preventing unrelated bytes from being carried forward.

The harness added a two-second sample from the existing native Creative Studio soundtrack at timeline second 1. This is a native test fixture, separate from the six films, and it was added through test code because the recipe has no audio-authoring control. Offline reopen recovered the native soundtrack metadata and the existing engine reconstructed 96,000 samples. FFmpeg checked that the clip was audible during its scheduled window and quiet before and after in both exports. This verifies the existing built-in audio path and its timing. Arbitrary user-provided audio embedding, byte-for-byte PCM recovery, and a human audiovisual synchronization assessment remain open.

- [Source IDs, recomputed hashes, rights records and archive result](audit/licensed-media/licensed-media-audit.json)
- [Decoded video and sampled audio](audit/licensed-media/decoded-audio-and-video.txt)
- [Recipe](audit/licensed-media/licensed-media.visualrecipe.json) and [rendered preview](audit/licensed-media/approved-asset-preview.png)
- [Original test film](audit/licensed-media/licensed-media.webm) and [editable archive](audit/licensed-media/licensed-media.acstudio)
- [Offline replacement film](audit/licensed-media/licensed-media-replaced.webm) and [editable archive](audit/licensed-media/licensed-media-replaced.acstudio)
