# Verification and evidence map

The latest implementation covered here is `4fc128eb6b0d728795d02911811c1da2c01e922b`. The source and handoff are published together. The local QA media bundle is delivered separately in the originating chat as **AnyConverter-Creative-Studio-Evidence.zip**. Keep the ZIP with this handoff or attach it in the next chat. Extract it at the repository root to restore the relative evidence paths below. Phase 09 historical evidence is already tracked in Git.

| Verified workflow | Evidence path within the ZIP |
|---|---|
| Earlier Phase 10 editor evidence, 30-second exports, offline edit, EN/ES/DA and Quick Create | `reports/creative-studio/visual-quality/phase-10/EVIDENCE_INDEX.md` and `phase-10/quick-create/README.md` |
| Initial batch across Phases 10–17, including three aspect exports, static 3D, first five-minute episode and Blender footage round trip | `reports/creative-studio/visual-quality/phase-10-17-batch/EVIDENCE_INDEX.md` |
| Later editor handoffs, brand variants, audio-onset title reveal, shot-local caption and 25 long-form parity samples | `reports/creative-studio/visual-quality/phase-10-17-batch/follow-up/VERIFICATION.md` |
| Latest original GLB orbit, branded exports, 75% ducking verification, edited 300-second re-export, thumbnail, print PDF/QR and verified Blender GLB prop | `reports/creative-studio/visual-quality/phase-10-17-batch/follow-up/PRODUCTION_EVIDENCE.md` |

Use the latest production evidence as the current index. Its `integration/` contains individually retrievable media, native archives, the Blender plan and scene, the original GLB, independently decoded files/results, logs, source patch and exact implementation SHA. The evidence shows technical results for these candidates. It does not assign independent creative scores.

## Last measured results

- Targeted VisualRecipe suite passed 28 checks. Also passed the transition, shot-registry, graphics/print, generalization, three-locale static parity and browser authoring checks. The last full integrated repository run passed **54/58**, with the four original missing-input failures listed in [Remaining work](REMAINING_WORK.md). The Blender prop addition had separate targeted UI and Blender render verification.
- The animated bell export is 450 frames at 30 fps and 15.000 seconds. Three decoded preview comparisons passed mean RGB ≤3 and p95 ≤10. Offline model pixels reproduced and reduced-motion preview held the camera still.
- The edited episode is 9,000 frames at 30 fps and 300.000 seconds. Twenty-five samples of the original episode matched within tolerance, including both sides of interior chapter cuts.
- The original print card is a two-page vector PDF, 85 × 55 mm trim with 3 mm bleed. Independent QR decoding recovered the fictional authored contact. The thumbnail is an independently inspected 1280 × 720 PNG. Both native archives reopened offline.
- Phase 09’s 304 manifest entries were rechecked from the verified baseline checkout. The recorded Phase 08 reference and 15 inherited obligations remain in effect. [Published Phase 09 evidence and manifest](../reports/creative-studio/visual-quality/phase-09/storyboard-recipe-compiler/engineering-freeze/EVIDENCE_INDEX.md)

## Reproduce technical checks

From the repository root run `node tests/creative-studio/test_visual_recipe.js`. Run the generalization, transition and shot-registry tests in `tests/creative-studio/` and the static locale check at `tests/test_multilingual_creative_studio_ui.js`. Start the local application on port 3000 for `tests/creative-studio/test_phase10_shot_authoring.js`. The Chromium test defaults to `/usr/bin/chromium` in Cloud. Provide `PHASE10_OUTPUT` to capture real export and offline reopen evidence. Use `node tests/run_all_tests.js` with the declared Playwright runner and existing reference files for the full suite. The historical visual runner disables snapshot creation.

Use `sha256sum -c SHA256SUMS` within each evidence directory for its manifest. For inherited verification, run `sha256sum -c engineering-freeze/SHA256SUMS` from the Phase 09 storyboard compiler directory. Preserve historical files and report the exact revision each time. Cloud measurements apply to the tested environment.


## Follow-up engineering checkpoint

Implementation `331be85cc5da262788a7476c7508c4f7ccd75845` derives directly from `b2fd0396ad8db11367c02057373f0eed0b10e73f`. It is a local checkpoint. Phase 10–17 engineering and acceptance remain open.

| Change | Production evidence | Limitation |
|---|---|---|
| 10 · Storyboard split | Chromium split a 300-frame shot at frame 120. The new halves had caption windows ending at 120 and spanning 0–60, with stable IDs across undo and redo. Existing browser coverage exercised EN, ES and DA plus a fresh offline edit and re-export. | Composed shots have a fresh entrance after the cut. Timed scene actions, continuous-motion splitting, and other advanced edits remain open. |
| 11 · WAV replacement | The UI rejected a shorter source and kept the original recipe. A valid replacement kept the clip and beat link through an offline reopen. FFmpeg recovered 660 Hz and the fade in both Opus exports. | The original tones are technical fixtures. Narration, music and the required caption production candidate still need proof. |
| 12 · Camera push | Original untextured enamel pendant GLB, rights recorded in Studio. A 450-frame 15-second file decoded with three sampled parity passes, and the native archive reproduced the sampled frame offline. Reduced motion held the model camera still across the shot. | This stages a static mesh with a moving camera. Rig import, named motions, and cross-device quality remain open. |
| 13 · Template preview | EN, ES and DA tested eight draft choices, a two-result use-case filter and a changing first-shot canvas preview. | The required art-directed template collection and independent scoring remain open. |
| 14 · Recomposition | Three 900-frame, 30-second VP8 exports at 1920 × 1080, 1080 × 1920 and 1080 × 1080, eight parity samples each. All three archives reopened offline. A portrait-only offset changed only portrait pixels, while a shared title edit changed all three. The edited portrait re-exported offline. Guide selection left preview canvas pixels identical. | Guides estimate platform overlays. Difficult subject and diagram cases and the randomized parity matrix remain open. |
| 15 · Pacing | Chapter and long-hold notices displayed timecodes and focused the corresponding shot controls in EN, ES and DA. | These are advisory checks. The production long-form watch-through and complete diagnostics remain open. |
| 16 · Regression and release | The repository suite reproduced 54/58 with the original inventory and visual reference failures. All 304 Phase 09 manifest checks passed and the Phase 09 artifact tree matches the frozen revision. | Preserve all 15 inherited obligations. Independent Phase 09 and batch creative verdicts, required physical-device/accessibility coverage, final owner acceptance and deployment authorization remain pending. |
| 17 · Blender dimensions | Blender 4.3.2 imported Studio's 1080 × 1920 download as editable cameras and text with markers at Blender frames 1, 301 and 601. It saved the scene and rendered frame 450. | The plan carries camera and caption timing. Rig handoff, audio continuity, shot reassembly, and multi-platform review remain open. |

The local review package includes this checkpoint’s patch, browser logs, FFmpeg measurements using the repository’s full-range BT.709 procedure, playable media, native archives, asset provenance and checksums. The remaining-work ledger records the release blockers. Status is **AWAITING INDEPENDENT CHATGPT REVIEW**. Current evidence supports technical review of the sampled workflows. Independent phase approval requires the remaining mandatory engineering proofs.


## Audio, brand and lighting continuation

Local implementation `da0aa0c7252d180c2d0900c753f83950c9eb55ba` includes the audio and brand work from `a48f215d51617fe1a2527f6f2370f48212c640ce`.

- Chromium exercised audio source replacement, sample-bounded edits, rejection of a broken cue link, waveform feedback, playback and stop. An offline draft imported a palette, font and embedded PNG with its rights record from another Studio project. The Danish mobile-sized browser exercised touch reorder controls.
- The Repair Café project ran 45 seconds with 12 exported caption cues and four audio-linked title reveals. Both WebM outputs decoded to 1,350 frames at 30 fps. Across the two outputs, 16 preview comparisons passed the existing mean and p95 RGB limits. Each narration onset matched the source within one decoded sample in the inspected windows. Peak decoded amplitude was 0.7485. The three narration files contain locally synthesized original text, and the music was composed procedurally for this candidate. The creative and listening review remains open.
- The original pendant reopened offline with its independent soft light setting and camera push intact. The motion was held under reduced-motion preview. The exporter retained the selected light and camera.
- The current missing-input blockers remain the original tool inventory and 21 visual snapshots. Preserve the Phase 08 and 09 freezes and the 15 inherited obligations.


## Native motion and Blender footage proof

Local implementation `0247c018ede1f2922ba33836e13358c8ff695ce8` adds a bounded prop pitch adjustment to the Blender handoff. Blender accepted versions 1 through 4 and rejected mistyped, missing and out-of-range pitch fields. Its 20-second pendant sequence used three Studio-authored shots, an owned embedded GLB, editable Blender cameras and timed captions. Blender rendered 600 frames. The Studio gallery imported the result with its rights record, reopened it offline and rendered a second 600-frame output. Independent FFmpeg decode verified frame counts and sampled frame parity within each rendering stage.

In the native motion editor, Chromium attached the title to a group, authored a group transform and moved the second key from frame 60 to frame 59 with the keyboard. A fresh offline session recovered the exact motion graph. The full repository rerun retained the four known failures and the Phase 09 check retained 304 verified artifacts.

## Motion, footage, and recovery verification

Implementation `20234853cd7dd30cd49ebd87af71dc625963b969` passed the EN, ES and DA Studio browser workflow. The checks exercised motion graph undo and redo, an undoable 200-frame footage slip with an unchanged 300-frame shot, an offline material roughness override, standalone brand kit transfer, and detection of overlapping clips that exceed full scale.

A 24-shot, 9,000-frame stress project cancelled before download, reopened in a fresh offline session and exported a 300-second retry. FFmpeg checked its frame count and sampled frames around cuts. The repository suite at this revision passed 54/58. The original inventory and 21 visual references continue to block four checks. All 304 Phase 09 manifest checks passed.

The five-minute project is a technical recovery fixture. The backlog documents the outstanding engineering, creative and acceptance requirements.
