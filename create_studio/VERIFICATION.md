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

## Local continuation checkpoint

Source tested at `e7f9c20820afe829b6f4da0120fb242b5da236a5` on local `feat/phase-10`, based on the fetched `origin/feat/phase-10` at `d810ecc2bd459a711519de9355c9e14a689cd3c9`. The handoff tip's immediate parent is the previously tested `823d48b8031380055a6db2d5218f61772d882b17`. This ledger update records the source revision separately from its evidence documentation.

### Changed paths

- `assets/js/creative-studio/visual/storyboard-editor.js`
- `assets/js/creative-studio/visual/media-presenter.js` and `assets/js/creative-studio/visual/shot-gallery.js`
- `creative-studio/index.html`, `es/creative-studio/index.html` and `da/creative-studio/index.html`
- `packages/anyconverter-blender/README.md`
- `tests/creative-studio/test_phase10_shot_authoring.js` and `tests/creative-studio/test_storyboard_ripple.js`
- `create_studio/CONTINUATION_LEDGER.md`, `create_studio/REMAINING_WORK.md`, this verification ledger and the corresponding `.ai-memory` state, handoff and decisions

### Browser and Blender workflows

Serve the checkout on port 3000. Run `STUDIO_RIPPLE_OUTPUT=/path/to/evidence node tests/creative-studio/test_storyboard_ripple.js` with the locked Playwright dependency and Chromium. The proof authors two shots and an original WAV through Studio, rejects an unsafe trim atomically, trims a caption, moves a linked cue by an exact sample delta and verifies undo/redo. It saves the native archive, opens it with a fresh browser context taken offline after loading the Studio shell, edits it and re-exports. It also uses the production gallery to author an elliptical media mask, checks preview pixels through undo/redo, reopens its native archive offline and removes the mask for a second export.

The manual Blender plan was reviewed through Studio, invalidated by a camera edit, then reviewed and approved again. Blender 4.3.2 on Cloud Linux imported the 600-frame plan. Camera markers landed at Blender frames 1 and 301. An edited camera and title were saved to the editable `.blend` file, and Blender rendered PNGs at frames 250 and 350 at 320 × 180. The malformed-duration and missing-prop controls failed before creating a scene. The local Cycles build lacked OpenImageDenoise, so the samples used four CPU samples with denoising disabled. This proof covers the typography plan and two editable camera shots. The character rig, named poses, continuous render and Studio reassembly remain open.

Local evidence is under `/workspace/anyconverter-e7f9c20-evidence/`. It contains the Playwright trace, editable archives, WebM files, preview PNGs, approved Blender plan, `.blend` file, sampled Blender frames, verification scripts and raw logs. The waveform and solid-color SVG in the browser evidence are original synthetic engineering fixtures. The media comparison uses FFmpeg full-range BT.709 with the existing mean RGB ≤3 and p95 ≤10 thresholds.

### Independent media decoding and regression checks

| Browser export | Independently decoded video | Sampled frames | Worst mean RGB / p95 |
| --- | --- | --- | --- |
| Storyboard after trim | 540 frames · 18 s | 239 and 240 | 1.295 / 3 |
| Storyboard after offline extension | 570 frames · 19 s | 269 and 270 | 1.150 / 3 |
| Elliptical gallery mask | 180 frames · 6 s | 179 | 1.297 / 2 |
| Rectangular mask edited offline | 180 frames · 6 s | 179 | 1.347 / 2 |

Each WebM independently decoded as 1280 × 720 VP8 at 30 fps. The storyboard exports contained 48 kHz stereo Opus. The cue moved from 9.005 s to 10.005 s when a second was added offline. Decoded mono PCM RMS was 0 before the cue, 3404.635 during it and 0.732 after the decay window in both exports. The browser asserted the exact native archive values as well as the decoded window check. All six sampled frames met the existing parity limits.

The new controls passed localized browser checks of the ripple layout at seven viewport sizes in EN, ES and DA. The focused keyboard and offline inspector checks ran in Chromium. The historical typography, motion/pose, transitions and recipe generalization checks passed. Firefox and WebKit binaries were unavailable for the typography rerun. The historical EN/ES/DA authoring and layout-history workflows also passed during this continuation before the final Blender review and gallery-mask test additions.

The full repository runner reported **54/58** at the tested SHA. Sitemap Integrity & Reciprocal Alternates, Sprint S29, Sprint S30 and Playwright Visual Regression failed. The managed screenshot server stopped responding during the repository run. A follow-up with a persistent local server reported 18 missing reference PNGs and three CSV to SQL setup timeouts. The Chromium runner was limited to local resources, which excluded that page’s CDN-hosted PapaParse dependency. The original 21 references remain absent.

### Freeze and outstanding verification

The frozen Phase 08 and Phase 09 report trees match their published commits. The Phase 09 manifest passed all 304 checksums. Its 15 inherited obligations remain open, with the existing Phase 08 scorecard hash discrepancy carried forward. No tracked original inventory or reference PNGs were located in the fetched branch and available workspace inputs. The four known failures retain their existing status, and snapshot creation remains disabled.

Representative devices, independent creative and accessibility review, and owner acceptance are separate pending gates. See the [requirement ledger](CONTINUATION_LEDGER.md) and [phase-by-phase remaining work](REMAINING_WORK.md) for open engineering scope.


## Split motion and gallery actions

The tested source is `fe36b6811375e7fb850d17ea76f7193199f4307b`, based on local continuation checkpoint `20022e2a47086bce33a6d2229c906545872deccb`. Production files match `ccac49d4018bfda6f6f0c6a9c52927ff97e1e1aa`, used for the split export. The difference is a browser test fixture correction.

- Phase 10.2 adds a bounded source motion range for unlinked storyboard cuts. The authored positions and caption windows stay on the shot timeline. A nine-frame Chromium comparison returned pixel-identical renderer output before and after the cut. The original and offline-edited 90-frame exports independently decoded at 1280 × 720 and 30 fps. FFmpeg reported a worst mean RGB error of 1.269 and p95 of 3 across three sampled frames, within the existing limits of mean ≤3 and p95 ≤10.
- Phase 11.2 adds caption appearance presets using the canonical renderer. A fresh browser recovered the patterned preset and cut timing offline, edited the second caption, saved a second editable archive and re-exported. Word timing and a full transcript editor remain open.
- Phase 12.1 adds named actions for locally embedded untextured GLB/glTF models. Chromium scrubbed the existing fixture's SpinWave action in both directions, saved and recovered the selected action offline, and exported a VP8 file independently decoded to 180 frames at 30 fps. That fixture exercises a transform action. Skinned character acceptance, per-material editing and camera choreography remain open.
- Phase 14.1 compares rendered text bounds against on-screen safe, subtitle, and watermark zones. It samples the midpoint of an explicit caption window or 75% of the shot. Warnings are editor-only. The browser test opens the localized controls and checks a known collision and identical canvas pixels before and after the guide changes.
- Phase 15.1 adds optional shot-level story beats and continuity notes. Pacing review shows the notes and flags a payoff before an annotated setup in the current chapter. The annotations survive the native recipe round trip. Automated recurring subject state and sustained production verification remain open.

Changed source paths are in `studio-next-evidence/changed-paths.txt`. The archive, playable exports, preview PNGs, independent decoding scripts and test logs are in `/workspace/studio-next-evidence/`. The existing Phase 08 and 09 report trees match their published freezes. All 304 Phase 09 freeze checksums passed and all 15 inherited obligations remain open. Independent review, physical-device acceptance and owner sign-off remain pending.

The recipe suite passed 30 checks. EN, ES and DA passed the browser authoring and static locale checks. The integrated repository run at production-equivalent `ccac49d` again reported 54/58. Sitemap Integrity & Reciprocal Alternates, Sprint S29, Sprint S30 and Playwright Visual Regression remain open. The original inventory and 21 reference PNGs are still missing. Snapshot creation and existing tolerances are preserved.


## Linked cuts and production controls

The linked cuts and production controls were tested at `9a7aac5aecece08fed3c554d5ed9bb9cbf1f069a`, based on local checkpoint `f4b146e`. The local narration recorder was then tested at `22ceebafe9bd1ac2985d389601ddb863c36fc2a8`. Production changes and affected paths are recorded in `/workspace/studio-gap-evidence/changed-paths.txt`.

- **10.2 and 11.2.** Both split segments retain the original motion range and cue, with one unchanged audio clip. Chromium compared eight renderer frames around the reveal and cut with pixel-identical results. Caption segments rebased across the split and exported to WebVTT. The editable three-shot archive reopened offline and accepted a ripple extension. FFmpeg decoded both 1280 × 720, 30 fps exports and confirmed the 48 kHz cue shifted from 9.005 to 10.005 seconds. Preview samples met the existing mean RGB and p95 tolerances. Word timing, advanced native timeline editing and full multitrack authoring remain open.
- **11.1.** Local narration can be recorded after a user click and the publishing-rights confirmation. Capture and conversion stay in the browser. Chromium’s synthetic microphone verified that discard ends the capture stream, keeping a recording creates a selectable narration asset, and a fresh offline session recovers the nonzero 48 kHz PCM. FFmpeg decoded the offline export to 90 video frames at 30 fps and stereo 48 kHz Opus, with audible-window RMS 2043.57 and silent-tail RMS 0. This is a simulated microphone input for engineering verification. Optional local text-to-speech and representative real-device checks remain open.
- **13.2.** The local IndexedDB library stores complete archive-format kits and reuses existing PNG and rights validation. A Chromium test saved an imported kit offline, applied it in a new offline tab in the same browser profile, and removed it. Kit reuse across devices requires the existing archive transfer.
- **14.2.** Per-aspect, manually authored focus paths interpolate a cover crop. Chromium verified left-to-right swatch changes and pixel-identical fresh offline archive recovery. Automatic tracking and the difficult-media production matrix remain open.
- **17.1.** Studio reviewed and approved a v5 plan and downloaded its hash-named GLB. Blender 4.3.2 imported the named SpinWave action into editable NLA tracks, retained a camera edit and rendered two sample frames. A missing action was rejected before creating a scene. This proof uses a transform-action fixture. The skinned rig production round trip, per-shot cues, manifest and audio continuity remain open.

Tests, editable archives, playable WebMs, the VTT, the Blender project, sampled PNGs and raw verification logs are under `/workspace/studio-gap-evidence/`. Earlier authoring and ripple runs tested the same affected features before the final focus-fixture correction. Phase 08 and 09 freeze files, existing tolerances and disabled snapshot creation are preserved. Independent review, physical-device acceptance and owner sign-off remain separate external gates.

The integrated repository runner reported 54/58 at `9a7aac5`. The same four failures remain visible. The original inventory and 21 visual references are still unavailable. The recipe suite passed 32 checks and the three static locales passed again at `22ceeba`.


## Material direction, start trims, and rigged reassembly

- **12.1.** At `3a039d5`, a gallery material can retain its asset colour or override colour and roughness. Artists can author ambient, key and fill intensities, and camera angle and distance paths. Chromium changed the material and camera, compared the resulting pixels, saved the native editable archive and recovered the same frame offline. The original skinned fixture below also verifies a roughness edit. Creative review of a production character remains due.
- **10.2 and 11.2.** At `75f08c9` the start-trim control removes frames from the original motion range, rebases captions, shifts later audio and rejects clips that cross the removed interval. A fresh offline edit removed 20 frames and moved the linked cue by exactly 32,000 samples. Independent decoding counted 550 frames at 30 fps. The localized control layout passed at seven viewports in English, Spanish and Danish at `ce1269f`. Frame-timed caption emphasis is implemented and covered by compiler round-trip and invalid-input checks in `584f07c`.
- **17.1–17.2.** An original Blender script generated an untextured two-bone GLB. Studio played its named action, supported material and camera edits, recovered the project offline and exported a reviewed v5 plan. Blender 4.3.2 imported the editable armature and changing pose matrices. It rendered two shots to a 600-frame H.264 file. The sample renders are 320 × 180 CPU engineering evidence.
- **17.2.** The plan reassembly workflow was verified at `d0b1f0a`. It rejected a mismatched filename without changing the draft, accepted two H.264 clips selected in reverse order and matched them by shot ID. It carried staged caption text and the original cue across a fresh offline archive edit and re-export. FFmpeg counted 600 VP8 frames at 1280 × 720/30 fps plus 48 kHz stereo Opus. Decoded RMS before, during and after the cue was 0, 3108.78 and 0. The original test tone is a technical fixture. Automated per-shot Blender render/manifest generation, per-shot pose and light cues, production art direction and independent review remain due.

Exact SHAs, per-run logs, changed source paths, editable archives, frame samples, and the local browser/Blender evidence scripts are in the continuation evidence bundle. Reassembly automatically matches files to the approved plan. Preparing the two rendered clip files from the Blender render was done locally with FFmpeg.


At `b3b79e2b7c35cf7f29bc1f901ed5e23eea8ac866`, gallery media positioning is available from the inspector. Dragging and arrow-key nudges record undoable native position changes. Escape exits the canvas interaction. The underlying gallery positioning values remain in the existing project model. Phase 08 and Phase 09 freeze trees remain unchanged, all 304 Phase 09 checksums pass, and all 15 inherited obligations remain open.

The repository-wide rerun at `d0b1f0a` passed 54 of 58 suites. Sitemap Integrity & Reciprocal Alternates, Sprint S29, Sprint S30 and Playwright Visual Regression remain visible. The original inventory and 21 reference PNGs are unavailable. Snapshot creation and comparison tolerances are unchanged.

At the delivered source revision, the EN/ES/DA authoring workflow and the full trim and gallery scenario passed. The gallery test dragged media seven percentage points, nudged it one point with the keyboard, then restored the original pixels through undo. The offline start-trim export independently decoded to 550 frames at 30 fps, with its cue beginning at 9.338333 seconds in the saved project. The evidence bundle includes source and ledger SHAs, changed paths, reproducible scripts, logs, editable media, and a verified SHA-256 manifest.


## Blender render bundles

Tested source `462518be8d4d662b9761344d145a37717d8f5c41`. The changed paths are `packages/anyconverter-blender/anyconverter_shot_plan.py`, its sibling `README.md`, `assets/js/creative-studio/visual/storyboard-editor.js` and the English, Danish and Spanish Studio entry pages.

Blender 4.3.2 rendered two shots from the original two-bone GLB plan at 320 × 180 for the CPU verification run. Independent decoding counted 300 H.264 frames in each clip. The generated manifest matched both file sizes and SHA-256 hashes. An invalid camera marker left the output directory untouched. A controlled cancellation at the second shot removed the partial bundle, preserved the earlier output and restored scene settings.

Chromium rejected a one-byte alteration without changing the storyboard. The original clips staged in plan order after reverse-order selection. The storyboard retained both captions and the original audio cue. In a fresh offline browser context the editable archive recovered both clips. Editing the second caption, saving the archive again and re-exporting succeeded. FFmpeg decoded 600 VP8 frames at 1280 × 720 and 30 fps and a 48 kHz stereo Opus track. The recipe suite passed 32 checks and static locale checks passed. Both frozen report trees are unchanged, all 304 Phase 09 checksums passed and all 15 inherited obligations remain open. The previously recorded four regression failures remain open.

Proof files are in `/workspace/studio-render-bundle-proof`, including the Blender and browser scripts, bundle, editable archives, decoded export and verification logs. Per-shot pose, action, prop and light cues, the optional provider, production art direction, independent review and owner acceptance remain open.


## Blender shot cues

Tested source `8f6c396d6a31728e99111a0e73c696adc99cd872`. Changed paths include the Blender add-on and README, the Studio storyboard editor and the three localized Studio entry pages. The proof directory lists the exact paths.

Chromium opened the existing rigged archive, selected the named action, set soft and dramatic lighting on separate shots, and hid the prop on the second shot. Editing a cue invalidated approval. A newly reviewed download imported through Blender 4.3.2's native operator. A 600-frame fixture verified that light energies and mesh visibility switched at frame 301, held through the last frame and restored when seeking backward. Invalid cue names, types and non-boolean visibility were rejected. The recipe suite passed 32 checks. Both freeze trees and all 304 Phase 09 entries verified.

The editable scene, exact paths, downloaded JSON, fixtures, scripts and logs are in `/workspace/studio-shot-cues-proof`. Cues are authoring-session settings and persist in the exported plan. The named GLB action still applies globally. Per-shot skeletal poses and action scheduling, production art direction, independent review and owner acceptance remain open. The four known regressions and 15 inherited obligations retain their previous status.


## Blender action scheduling

Tested source `d76d7b2cd5b46e7ab98f821152a61ab9df907ca3`. Changed paths are the Studio storyboard editor, the three localized entry pages, the Blender add-on and its README. The evidence directory contains the exact path list.

Chromium opened the rigged archive, selected an explicit shot action and held pose, and downloaded a reviewed version 7 plan. Blender 4.3.2 imported the browser download. A separate 20-second GLB fixture derived from the original two-bone asset verified two distinct named actions, first and last pose holds, evaluated transforms at the cut and on backward seeks, and editable NLA tracks. An unknown action, malformed cues and a missing GLB were rejected.

Blender rendered two 300-frame H.264 clips at 320 × 180 for CPU verification and wrote a hash-verified manifest. Chromium rejected a modified clip without changing the draft, staged the originals in shot order, retained both captions and the audio cue, and recovered the editable archive in a fresh offline browser context. Editing the second caption and re-exporting succeeded. FFmpeg independently decoded 600 VP8 frames at 1280 × 720 and 30 fps with 48 kHz stereo Opus. The 32 recipe checks, both report freeze comparisons and all 304 Phase 09 checksums passed. All 15 inherited obligations and the four known regressions remain visible.

Scripts, plans, the editable Blender scene, renders, editable Studio archives, and proof logs are in `/workspace/studio-shot-action-proof`. Pose holds use action endpoints from the app-selected GLB. Optional provider integration, independent production art review, supported desktop acceptance and owner acceptance remain open.


## Opt-in Gemini brief

Tested source `9a1a05bd3d8c2a9014b647f7daee36286f24663c`. Changed paths are the Studio storyboard editor and the English, Spanish and Danish Studio entry pages.

With Chromium intercepting the Gemini endpoint, verified explicit single-request opt-in, no request without a key, the fixed recipient, a key in the request header only, and a body containing the user-entered text and interface language alongside static instructions. A successful response populated the existing brief fields without staging a storyboard. The UI preserved user edits made while a request was pending and recovered from cancellation, rate limiting, a key echoed by the endpoint, and malformed brief data. The three routes exposed the localized option.

The local planner generated six shots for a 20-second portrait reel. It then accepted a manual brief edit offline. The editable archive reopened in a fresh offline browser context, accepted a caption edit and exported successfully. Independent FFmpeg decoding counted 600 VP8 frames at 720 × 1280 and 30 fps. Inspection of the archive entries found neither the test key nor the raw provider prompt. The 32 recipe checks and 304 Phase 09 checksums passed. Both freeze trees remain intact and the 15 inherited obligations and four known regressions remain visible.

The proof script, archive, video, decode output and logs are in `/workspace/studio-provider-proof`. No live Gemini credential was used. Live endpoint availability, CORS and account billing remain unverified. Independent review and owner acceptance remain separate.


## Storyboard guide review

Tested source `1db08d14989cf676b59cd44085e1d25816e39715`. Changed paths are the Studio storyboard editor and the English, Spanish and Danish Studio entry pages.

Chromium checked a two-shot portrait draft across all three formats using a custom vertical guide. The review flagged the second shot's heading at the watermark at 10 seconds and a two-frame caption at the subtitle area at 11.57 seconds. Selecting the result opened the correct shot, and changing the guide cleared the old findings. A fresh offline context recovered the editable archive at 390 px, ran the review by keyboard, edited a caption and re-exported. The exported archive had no review settings or warning labels. FFmpeg decoded 600 VP8 frames at 720 × 1280 and 30 fps.

The 32 recipe checks and all 304 Phase 09 checksums passed. Both freeze trees are intact. The four known regressions and 15 inherited obligations remain visible. The script, exact changed paths, geometry, timestamped warnings, archive and export are in `/workspace/studio-guide-review-proof`.

Review samples isolated shot frames and authored caption and emphasis windows. Platform guide positions are approximate. Dense-diagram and difficult-media review, automatic subject tracking, broader device validation and independent acceptance remain open.


## Video subject tracking

Tested source `79156f726d0f11ac6d8f89233272c21374b94497`. Changed paths include the Studio storyboard editor, the local subject focus script and the English, Spanish and Danish Studio entry pages. The proof directory lists exact paths.

Chromium staged an original moving-subject clip and a textureless control. Starting at a user-set focus near 30% of frame width, Studio proposed 12 source-frame points ending near 73%. The draft changed only after applying the suggestion. The textureless clip kept the manual focus path available. A fresh offline context at 390 px recovered the editable archive, edited the last point by keyboard, saved the archive again and re-exported. FFmpeg independently decoded 600 VP8 frames at 720 × 1280 and 30 fps. Four sampled frames placed the independently detected subject between 44.45% and 49.97% of the decoded frame width.

The 32 recipe checks and all 304 Phase 09 checksums passed. Both freezes are intact and the four known regressions and 15 inherited obligations remain visible. Fixtures, scripts, generated points, editable archives, decoded measurements and media are in `/workspace/studio-subject-focus-proof`.

Tracking uses local visual matching on one video and needs an initial focus on a textured region. Occlusions, rapid movement, ambiguous textures, complex production footage and independent device acceptance require further testing.


## Character continuity

Tested source `1590223c52c6dc297a51fd0f4313dbde0a913a3b`. Changed paths are the Studio storyboard editor, VisualRecipe compiler and schema, the three localized entry pages and the recipe regression suite.

Chromium used a two-shot local-footage archive to record the same character across shots, flag changes in role, pose, voice, costume, props, gaze, linked footage and backward story time, and verify the chapter-local reversal advisory. Explicitly marking the changes intentional cleared the character warning. In a fresh offline session at 390 px, editing the prop in the second shot cleared that field from the warning and left the first shot and chapter record equal to the recovered originals. The updated archive saved and FFmpeg independently decoded its re-export to 600 VP8 frames at 720 × 1280 and 30 fps.

All 33 recipe checks and 304 Phase 09 checksums passed. Both freezes are unchanged and the four known regressions and 15 inherited obligations remain visible. The exact changed paths, browser script, warnings, archives and decode results are in `/workspace/studio-continuity-proof`.

The current editor records one character per shot. It compares authored state and linked asset IDs, so it can flag a recorded pose change or source replacement. It does not infer identity or pose from pixels. Multi-character scenes, a full five-minute editorial review and separate device, independent and owner acceptance remain open.


## Multi-character continuity

Tested source `a152a430138ffb898f16d2451f76e7d333fc86f6`. Changed paths are the Studio storyboard editor, VisualRecipe compiler and schema, the three localized Studio entry pages and the recipe regression suite.

Chromium opened a prior single-character archive and added a second recurring character to both shots. The review flagged the second character's prop and gaze changes independently of the first character. At 390 px in a fresh offline context, the test changed only the second character's prop, verified the first character and earlier shot were unchanged, then removed the second record and restored it with Undo shot edit. The edited archive saved and FFmpeg independently decoded its re-export to 600 VP8 frames at 720 × 1280 and 30 fps.

All 34 recipe checks and 304 Phase 09 checksums passed. Both freezes are intact and the 15 inherited obligations and four known regressions remain visible. The script, warnings, archives, video and exact changed paths are in `/workspace/studio-multi-character-proof`.

The editor supports up to eight named records per shot. Matching uses authored names, state and asset links. The full five-minute editorial review and independent device and owner acceptance remain open.


## Timeline pacing

Tested source `814e0e308a0144c1cb986b4db0626b099e17b7fe`. The changed paths are the Studio storyboard editor and the English, Spanish and Danish Studio entry pages.

Chromium authored and staged four shots with alternating framing, a repeated background and adjacent caption segments. Two scheduled clips and one muted clip verified unscheduled spans at 3–12 seconds, crossing a cut, and 13–40 seconds. Selecting the warning navigated to the fourth shot. A fresh offline context opened the editable archive at 390 px. Changing only the final shot's framing cleared the framing warning and retained the background warning, earlier shots and audio.

FFmpeg decoded the offline re-export to 1,200 VP8 frames at 720 × 1280 and 30 fps plus 48 kHz stereo Opus. Decoded mono RMS was 3108.78 and 3111.36 for the original tone fixtures and zero in both sampled gaps. All 34 recipe checks and 304 Phase 09 checksums passed. Both freezes remain intact and the 15 inherited obligations and four known regressions remain visible.

The scripts, warning text, editable archives, decoded measurements and video are in `/workspace/studio-pacing-proof`. The audio diagnostic reads clip placement and volume settings. The fixture verifies the measured result separately. Empty-content heuristics, production audio and full five-minute editorial review remain open.


## Shot content review

Tested source `7265810a24dce118ed8c99805ff635d0d8f2a462`. Changed paths are the Studio storyboard editor, VisualRecipe compiler, recipe tests and the English, Spanish and Danish Studio entry pages.

Chromium staged a four-shot draft with a temporary headline, a structured shot with no authored body and an unavailable product visual. The shot cards and Pacing Review showed compiler warnings. Selecting a timed warning focused its headline. Authoring the headline and caption cleared only their warnings. A fresh offline context at 390 px recovered the archive, attached an existing owned visual from the archive to the product shot and cleared the visual warning. The earlier three shots were unchanged. The edited archive saved and FFmpeg independently decoded its re-export to 1,200 VP8 frames at 720 × 1280 and 30 fps.

All 35 recipe checks and 304 Phase 09 checksums passed. Both freezes remain intact and the 15 inherited obligations and four known regressions remain visible. The scripts, exact paths, warning text, archives and decoded export are in `/workspace/studio-content-review-proof`. The warnings use authored fields and resource availability. Production meaning and full five-minute editorial acceptance remain open.


## Audio timeline

Tested source `7293c288bb47f14ee4f451ca74a325c76aee25b0`. Changed paths are the storyboard editor, Studio stylesheet and three localized Studio entry pages.

Chromium moved a clip by mouse from 2 to 6 seconds, verified separate rows for overlapping clips, nudged it by one frame with the keyboard, then undid the nudge. A cancelled drag left placement intact. Moving the clip beyond its linked shot was rejected without changing its cue or sample position. In a fresh offline context at 390 px, touch moved the same clip to sample 384000, exactly 8 seconds. The cue ID and other clips were unchanged.

The editable archive saved and FFmpeg decoded the 40-second export to 1,200 portrait VP8 frames at 720 × 1280 and 30 fps plus 48 kHz stereo Opus. Sampled decoded audio contained the moved effect near 8 seconds and retained music near 12 seconds. Sampled unscheduled spans were silent. All 35 recipe checks and 304 Phase 09 checksums passed. Both freezes, the 15 inherited obligations and four known regressions remain intact.

Scripts, exact paths, archives, export and decoded measurements are in `/workspace/studio-audio-lanes-proof`. The timeline uses the existing four-clip project limit. Touch was verified in Chromium emulation. Physical devices, assistive technology, transcript authoring and speech-aligned timing remain open.


## Timeline transcript

Tested source `85d359f3e494bd1da6368a587b717200823ba99d`. The changed paths are the storyboard editor and the three localized Studio entry pages.

Chromium loaded existing captions into a timeline-frame transcript, rejected overlapping lines without changing the draft, and divided a cue spanning frames 285–330 at the cut on frame 300. Existing compatible emphasis survived. Plain text and WebVTT downloads contained the split cue. A separate run verified that pending transcript text stays available when the storyboard changes and cannot overwrite the newer draft until reloaded.

A fresh offline context at 390 px recovered the archive, changed only the second shot's caption using the transcript, and saved and re-exported. FFmpeg decoded all 600 VP8 frames at 720 × 1280 and 30 fps. All 35 recipe checks and 304 Phase 09 checksums passed. Both report freezes are intact, and the 15 inherited obligations and four known regressions remain visible.

The scripts, exact paths, text and WebVTT files, archives and decoded export are in `/workspace/studio-transcript-proof`. The transcript is manually timed, with ordered non-overlapping cues. Speech alignment, device and assistive-technology verification remain open.


## Word timing and emphasis

Tested source `738f64dbfda378faf44f9e6f20c168b49e897eb9`. Changed paths include the storyboard editor, canonical shot composition, VisualRecipe validation and schema, the recipe regression suite and the three localized Studio entry pages.

Chromium reopened a captioned archive, estimated durations for unique words, kept the draft unchanged until Apply, rejected an invalid style and recorded highlight and bold on separate ranges. A repeated-word test verified that ambiguous occurrences were skipped. A fresh offline context at 390 px recovered both styles, moved one emphasis start to frame 12 and left the second shot equal to its original. Comparing the canonical renderer at frame 20 with and without the active highlight changed 2,199 pixels.

The edited archive saved and FFmpeg decoded the re-export to 600 VP8 frames at 720 × 1280 and 30 fps. All 36 recipe checks and 304 Phase 09 checksums passed. Both freezes, the 15 inherited obligations and four known regressions remain visible. The browser script, path list, estimates, archives, video and decode results are in `/workspace/studio-word-style-proof`.

Timing estimates divide the caption display window among words. Verified speech alignment and selecting a single occurrence of a repeated word remain open.


## Repeated caption emphasis

Tested source `6f9fcfcf9b9c68e12c52d18ac6cd566ad9bea63a`. The exact changed paths are in the proof directory. They cover storyboard authoring, VisualRecipe validation and schema, canonical composition and text layout, the localized entry pages and recipe tests.

Chromium estimated separate timings for both occurrences of a repeated word, rejected an out-of-range occurrence and emphasized only the second instance on the next portrait line. The layout test also verified that the selected phrase retained its style through multiple line breaks, including a wrap within a word. A fresh offline context at 390 px recovered the occurrence and changed its start by keyboard, then saved the edit and re-exported. FFmpeg independently decoded 600 VP8 frames at 720 × 1280 and 30 fps.

The Chromium typography regression passed, including motion, font fallback, archive recovery and export. Firefox and WebKit executables were unavailable in the test environment. All 37 recipe checks and 304 Phase 09 checksums passed. Both freezes are intact and the 15 inherited obligations and four known regressions remain visible. The scripts, layout evidence, archives and video are in `/workspace/studio-word-occurrence-proof`. Verified speech alignment and representative device and assistive-technology acceptance remain open.


## Source word timestamps

Tested source `762b33347196755feb52bcd8be936e9b85c5dce5`. Changed paths are the Studio storyboard editor and the English, Spanish and Danish entry pages.

Chromium imported a local JSON word timing file against a 48 kHz narration WAV trimmed by two seconds and placed at 2.5 seconds. It ignored the leading trimmed word, rejected a mismatched transcript without staging changes, and mapped the three spoken words to editable frame ranges. A fresh offline browser context at 390 px recovered the archive, imported the timing file again, applied it and re-exported.

FFmpeg decoded 600 VP8 frames at 720 × 1280 and 30 fps plus 48 kHz stereo Opus. The controlled original fixture uses FFmpeg Flite synthesis and independently measured PCM energy boundaries for separately synthesized words. All six decoded speech boundaries were within 15.125 ms of their caption frames, and the trimmed pre-roll was silent. All 37 recipe checks and 304 Phase 09 checksums passed. Both freezes are intact and the four known regressions and 15 inherited obligations remain visible.

The scripts, exact changed paths, timing JSON, WAV, editable archives, WebM and decoded timings are in `/workspace/studio-word-import-proof`. The import uses timestamps supplied by the user. Applied emphasis is frame-based. Automatic speech alignment, continuous narration on production material and independent device and accessibility acceptance remain open.


## Local procedural sound effects

Tested source `cd5f689be4f476e07dee92e9e5190086b162d29d`. Exact changed paths, verification scripts, WAV digests, archives, WebM and decode measurements are in `/workspace/studio-sound-fx-proof`.

The isolated worker check verified seeded regeneration, differing seeds, bounded levels, zero-valued endpoints and 48 kHz PCM headers for chirp, pop, chime, noise sweep and low rumble. Chromium placed a chirp at sample 102000 and a chime at sample 258000. After preparing the editor for offline use and closing the page, a fresh offline page at 390 px recovered both clips and generated and placed a rumble at sample 582000. It saved the editable archive and re-exported.

FFmpeg decoded all 600 VP8 frames at 720 × 1280 and 30 fps and 48 kHz stereo Opus. Sampled RMS was 10226.59, 3783.62 and 4314.76 in the three effects and zero in four sampled gaps. All 37 recipe checks and all 304 Phase 09 checksums passed. Both freezes are intact. The four known regressions and 15 inherited obligations remain visible. Production Short and horror soundscape reviews, opt-in speech synthesis and automatic alignment remain open.

## Native continuous split, mask geometry, audio/voice, 3D cel fallback, templates and occlusion tracking

Tested source `b783e41dc263c89de66a7b5f8d0c10e71d43ecef` on `feat/phase-10`, continuing from verified remote tip `706d4b758d6032d0396dcda5a36e8d9f23a1b76c`.

Changed paths in `b783e41dc263c89de66a7b5f8d0c10e71d43ecef` (16 files):
`assets/js/creative-studio/audio-pcm.js`, `assets/js/creative-studio/render-adapter.js`, `assets/js/creative-studio/storage-manager.js`, `assets/js/creative-studio/studio-app.js`, `assets/js/creative-studio/visual/creative-director.js`, `assets/js/creative-studio/visual/layout-composition.js`, `assets/js/creative-studio/visual/media-presenter.js`, `assets/js/creative-studio/visual/model-poster.js`, `assets/js/creative-studio/visual/shot-composition.js`, `assets/js/creative-studio/visual/shot-gallery.js`, `assets/js/creative-studio/visual/storyboard-editor.js`, `assets/js/creative-studio/visual/subject-focus.js`, `creative-studio/index.html`, `da/creative-studio/index.html`, `es/creative-studio/index.html`, and `tests/creative-studio/test_continuation_phases_10_17.js`.

Proof and test results run directly on `b783e41dc263c89de66a7b5f8d0c10e71d43ecef`:
- `tests/creative-studio/test_continuation_phases_10_17.js` passed (`errors: []`, artifacts saved in session scratch `continuation-proof` directory):
  - Native continuous split (`phase10NativeSplit`): split at active clip preserved `motionWindow` and `continuousSplit` across cuts, recovered cleanly in a fresh offline draft with selective edit and re-export, decoded `720` frames via FFmpeg with frame-60 preview/export parity `mean: 1.802`, `p95: 6`.
  - Adjustable mask geometry (`phase10MaskGeometry`): `maskX`, `maskY`, `maskWidth`, `maskHeight` undoable `CHANGE_MEDIA_TREATMENT` controls and 3D `aria-label` rendered through the shared canonical renderer; decoded `180` frames with frame-90 preview/export parity `mean: 1.217`, `p95: 2`.
  - Localized AI-paste fallback (`phase10LocalizedAiPaste`): verified across `["en", "es", "da"]` locales (`verified: true`).
  - WAV normalization, soft-knee peak limiter & opt-in local voice alignment (`phase11AudioAndVoice`): `preLimiterNotice: "Mix peak 123.8%. Lower overlapping clip volumes to avoid clipping."`; FFmpeg decoded export audio (`peak: 0.9601`, `rms: 0.3278`, `samples: 480648`) verifying peak bounding without destroying dynamic mix headroom.
  - 3D cel shading & WebGL context loss fallback (`phase12ThreeD`): decoded `180` frames with frame-90 preview/export parity `mean: 1.128`, `p95: 2`.
  - Differentiated template catalog & chart/diagram slots (`phase13Templates`): `8` distinct templates verified (`chartVerified: true`, `diagramVerified: true`, `exportFrames: 900`).
  - Multi-window & short-occlusion subject tracking (`phase14SubjectTracking`): tracked occluded sequence (`occludedTrackCount: 12`, `endX: 0.821`) and still rejected textureless clip (`texturelessRejected: true`).
- `tests/creative-studio/test_visual_recipe.js`: `37/37` passed.
- `tests/test_multilingual_creative_studio_ui.js`: `3/3` locales (`en`, `es`, `da`) passed.
- `tests/creative-studio/test_phase06_shot_registry.js` (22 shot patterns), `tests/creative-studio/test_phase05_transitions.js`, and `tests/creative-studio/test_visual_recipe_generalization.js` (12 audit + 3 regression briefs): passed.
- `tests/run_all_tests.js`: `56/58` passed (`Sprint S29 Internal Links & Sitemap Suite` failed on Check 7 `sitemap.xml` drift; `Playwright Visual Regression Suite (21/21 Baselines)` failed missing `@playwright/test/cli` and 21 reference PNGs; Sitemap Integrity and Sprint S30 exited 0 locally, while all four historical regressions remain open until original `TOOL_INVENTORY_AND_COUNTS.json` and 21 visual references are recovered).
- Phase 08 tree `d9534dc24d470ab25f00d40419904ec9d1e877fd`, Phase 09 tree `358095d72bb7691bd9ef5b3cea012fdcf1a5838f`, and all `304/304` Phase 09 `SHA256SUMS` (`exact: 212, lfNormalized: 92, fail: 0`) remain intact.

Limitations and open closure conditions: Blender `4.3.2` is not installed on this Windows host (Phase 17 headless Blender rigged character/failure matrix remains open); live Kokoro ONNX network download, live Gemini credentials, physical iOS Safari & representative consumer hardware matrices, assistive technology coverage, full creative watch-through/editorial productions (30s/45s Shorts, parrot/horror workflows, 5-minute 24-shot showcase, Repair Café audio direction review), all 15 inherited obligations, independent ChatGPT rubric reviews (Phases 09–17), and owner acceptance remain open.

## Browser-only Phase 17 3D shot-plan apply, starter suggestions and Phases 10–17 wrap-up verification

Tested source `04b30a5bd82af8767cf36506af00479bd7a2b814` on `feat/phase-10` (following owner instruction confirming Phase 17 execution is browser-only).

Changed paths in `04b30a5bd82af8767cf36506af00479bd7a2b814` (3 files):
`assets/js/creative-studio/visual/model-poster.js`, `assets/js/creative-studio/visual/storyboard-editor.js`, and `tests/creative-studio/test_browser_wrapup_phases_10_17.js`.

Proof and test results run directly on source matching `04b30a5bd82af8767cf36506af00479bd7a2b814`:
- `tests/creative-studio/test_browser_wrapup_phases_10_17.js` passed (`exit 0`, zero page/console errors, zero unexpected external network requests; proof outputs saved in session scratch `continuation-wrapup` directory):
  - `phase10SixModeAndResponsive`: verified EN/ES/DA responsive layouts across `375`, `768`, `1280` viewports; exercised `Quick Create` starter suggestions -> Guided Storyboard -> `Recipe JSON` -> `Apply` -> offline `.acstudio` recovery; FFmpeg decoded `900` frames at 30 fps with frame-60 preview/export parity `mean: 2.65`, `p95: 7`.
  - `phase11Repair45s`: verified 45-second Repair Café workflow with `12` caption segments, `4` audio beat links (`beatClipId`), ducked music, and `1350` decoded frames (`decodedAudio samples: 2160648`, `peak: 0.7334`, `rms: 0.254`).
  - `phase12And17BrowserOnly3D`: verified 3-action rigged GLB (`Wave`, `Nod`, `Point`), `'cel'` light option, `actionMode` pose holds (`hold-start` / `hold-end` baked into zero-context `ImageBitmap`s so multi-shot storyboards honor the 2-live-`modelMotion` budget cleanly), `Review Blender shot plan` -> `Apply 3D shot plan in browser` (`modelStage: "push"`, `pitch: 12`), exported `600` frames at 30 fps (`parity90 mean: 1.213, p95: 3`), reopened `.acstudio` offline, edited caption & pose hold, and re-exported `600` frames cleanly.
  - `phase13_14_16`: exported three distinct branded templates (`launch`, `education`, `social`: `450` frames each), thumbnail PNG (`p16-thumbnail.png`), two-sided business card PNGs, PDF & QR SVG, all three Full-HD aspect ratios (`1920x1080`, `1080x1920`, `1080x1080`: `450` frames each), and verified portrait `titleOffset: 8` isolation leaving landscape `null`.
  - `phase15FiveMinuteEpisode`: authored 24-shot, 5-chapter, 300-second episode in the Studio UI, decoded `9000` frames via `ffprobe`/`ffmpeg`, and measured chapter-cut frame-3750 parity `mean: 1.115`, `p95: 2`.
- `tests/creative-studio/test_continuation_phases_10_17.js` re-run and passed (`exit 0`; `phase10NativeSplit`, `phase10MaskGeometry`, `phase10LocalizedAiPaste`, `phase11AudioAndVoice`, `phase12ThreeD`, `phase13Templates`, `phase14SubjectTracking`).
- `tests/creative-studio/test_visual_recipe.js` (`37/37`), `tests/test_multilingual_creative_studio_ui.js` (`3/3` locales), `tests/creative-studio/test_phase06_shot_registry.js`, `tests/creative-studio/test_phase05_transitions.js`, and `tests/creative-studio/test_visual_recipe_generalization.js` passed.
- `tests/run_all_tests.js`: `56/58` passed (`Sprint S29 Internal Links & Sitemap Suite` failed on Check 7 `sitemap.xml` drift; `Playwright Visual Regression Suite (21/21 Baselines)` failed missing `@playwright/test/cli` and 21 reference PNGs; all four historical regressions remain open until original `TOOL_INVENTORY_AND_COUNTS.json` and 21 visual references are recovered).
- Phase 08 git tree `d9534dc24d470ab25f00d40419904ec9d1e877fd`, Phase 09 git tree `358095d72bb7691bd9ef5b3cea012fdcf1a5838f`, and `520/520` Phase 09 SHA-256 entries across `storyboard-recipe-compiler/SHA256SUMS` (`210`) + `acceptance-recovery/SHA256SUMS` (`310`) passed (`fail: 0`).

Remaining external and non-code closure conditions: external independent ChatGPT rubric reviews and scoring across Phases 09–17 (including >= 3 templates at 90/100, blind side-by-side comparison >= 95/100, Repair Café creative audio review, and full-speed 5-minute human editorial watch-through), physical iOS Safari & representative hardware / assistive-technology checks, live Kokoro CDN / live Gemini credential runs, all 15 inherited obligations, original historical `TOOL_INVENTORY_AND_COUNTS.json` + 21 PNG baselines, and owner personal acceptance / separate release authorizations remain open. Optional desktop Blender execution (`anyconverter_shot_plan.py`) is deferred per owner instruction specifying browser-only workflow.

## Unified AI Prompt-to-Video workflow (Built-In Free Engine, Hugging Face Router, Kaggle/Colab ZIP, Gemini)

Tested source `ebba81b8cd96abb4fffc6f0e8a44f1488f2708f2` on `feat/phase-10`.

Changed paths in `ebba81b8cd96abb4fffc6f0e8a44f1488f2708f2` (8 files):
`assets/js/creative-studio/ai-provider-adapter.js`, `assets/js/creative-studio/archive.js`, `assets/js/creative-studio/prompt-compiler.js`, `assets/js/creative-studio/visual/storyboard-editor.js`, `creative-studio/index.html`, `da/creative-studio/index.html`, `es/creative-studio/index.html`, and `tests/creative-studio/test_ai_prompt_to_video_flow.js`.

Proof and test results run directly on `ebba81b8cd96abb4fffc6f0e8a44f1488f2708f2`:
- `tests/creative-studio/test_ai_prompt_to_video_flow.js` passed (`exit 0`, deliverables written to gitignored `output/ai-prompt-video-demo/`):
  - Flow 1 (`freeLocalPromptToVideo`): user entered a raw natural-language prompt -> AnyConverter compiled `VisualRecipe` via `PromptCompiler.buildBriefFromPrompt()`, synthesized local 48 kHz narration WAV via `StudioPcmAudio.synthesizeLocalSpeechWav`, applied to timeline, and rendered `output/ai-prompt-video-demo/anyconverter-ai-prompt-video-30s.webm` (`900` frames at 30 fps, `1280x720`, `audioStats samples: 1440648, peak: 0.5, rms: 0.1749`, frame-120 preview/export parity `mean: 2.005, p95: 5`); reopened `anyconverter-ai-prompt-project.acstudio` offline, edited shot 1 headline, and re-exported `900` frames cleanly.
  - Flow 2 (`huggingFaceFreeInference`): verified `HuggingFaceProviderAdapter` `Authorization: Bearer hf_...` header to `router.huggingface.co`, fallback safety, recorded PNG provenance (`hasAiPng: true`), and AnyConverter 9:16 export (`600` frames, `anyconverter-huggingface-ai-20s.webm`).
  - Flow 3 (`kaggleColabNotebookZip`): downloaded `anyconverter-ai-video-kaggle-colab.ipynb` (`nbformat 4` with user prompt), unpacked compressed deflate (`method 8`) `kaggle-sample-output.zip` cleanly via `AcStudioArchive.readZipEntriesAsync` (Web `DecompressionStream('deflate-raw')`), bound visual clip + provenance, and exported `anyconverter-kaggle-zip-video.webm` (`900` frames).
- Re-ran core suites on current source: `tests/creative-studio/test_visual_recipe.js` (`37/37`), `tests/test_multilingual_creative_studio_ui.js` (`3/3` locales), `tests/creative-studio/unit/test_phase09_provider_adapters_and_notebooks.js` (`7/7`), `tests/creative-studio/test_phase06_shot_registry.js`, `tests/creative-studio/test_phase05_transitions.js`, and `tests/run_all_tests.js` (`56/58` with the 4 documented historical missing-input regressions visible).

Note: Flow 2 used a Playwright-intercepted `router.huggingface.co` route (since no user `hf_` token was provided locally); live Hugging Face Inference Router and Google Gemini network runs remain external credential-gated checks.

## Kaggle Worker proxy + Studio wiring

Implementation commit `fe8b612ff9f25f796c5c03dcc5f99eb479eed0ec` (local on `feat/phase-10`, unpushed). Changed: `workers/kaggle-proxy/**` (stateless CORS proxy), `assets/js/creative-studio/visual/storyboard-editor.js` (Worker URL + PIN/username:key fields, `runKaggleWorkerJob`, `attachLocalNarration`, `importAiNotebookPackage(blob, opts)`), EN/ES/DA cache-bust `?v=20261209kw`, `tests/creative-studio/test_kaggle_worker_e2e.js`.

Results observed on `fe8b612ff9f25f796c5c03dcc5f99eb479eed0ec` (all `exit 0`):
- `tests/creative-studio/test_kaggle_worker_e2e.js`: Worker contract (OPTIONS CORS, `/health`, 401 PIN/credential guards with zero upstream calls, `/kaggle/start` Basic auth + GPU script, status `queued,running,complete`, `/kaggle/output` byte-identical DEFLATE ZIP) and Chromium flow (start -> 3 status polls -> output -> ZIP import -> narration WAV + captions -> Export Video 900 frames 1280x720, audio RMS 0.1713 -> .acstudio -> offline reopen re-export 900 frames). PIN absent from upstream traffic, .acstudio, web storage and error UI; PIN field cleared on submit; blank Worker URL makes no Worker calls.
- `test_ai_prompt_to_video_flow.js`: 3 flows pass. `test_visual_recipe.js`, `test_multilingual_creative_studio_ui.js` (3/3 locales), `unit/test_phase09_provider_adapters_and_notebooks.js` (7/7) pass.

Limits: the upstream was a local mock; a live Kaggle run (real kernel, GPU quota, and the Python script's pinned package versions) and Cloudflare deployment are not verified. Nothing deployed or pushed.

### Kaggle GPU quality update (`2bf66719f9479d50b479bdafb0a6dd045e4418df`)

Script now generates one SDXL-Turbo keyframe + one SVD-XT clip per scene (2-5 scenes from duration; scenes come from user-written prompt clauses, blank slots get shot-type variety), fixed seeds, `motion_bucket_id=110`, `noise_aug_strength=0.02`, 12 fps playback, VP9 WebM transcode (MP4/PNG fallback per shot), correct 1024x576 / 576x1024 / 768x768 sizing (1:1 was wrong before). Re-verified `exit 0`: `test_kaggle_worker_e2e.js` (mock ZIP now contains real VP9 WebM clips; export 900 frames, offline re-export 900 frames), `test_ai_prompt_to_video_flow.js`, `test_visual_recipe.js`, `test_multilingual_creative_studio_ui.js`, Phase 09 unit test. Still unverified on live Kaggle: pinned package versions, SVD-XT memory on the free GPU, runtime per clip, and visual quality of real output. `CLAUDE.md` now records the Worker as a narrow exception.
