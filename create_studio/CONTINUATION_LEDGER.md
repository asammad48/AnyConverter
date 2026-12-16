# Creative Studio continuation ledger

The phase files and their addenda define closure. The original source checkpoint is `5b8c87038613d54fa089bf15f99e973db1b3fe84`. The owner supplied the continuation prompt in the next, documentation-only commit, `7eb14f82de00ebabc3355b09677b1da96a177f56`.

| Phase and specification | Production workflow and source | Evidence or remaining condition | Severity / disposition |
| --- | --- | --- | --- |
| [01 · Vertical slice](../Creative_studio_better_implementation/01_VISUAL_BASELINE_AND_VERTICAL_SLICE.md) | Reorder shots, save, reopen and re-export through Studio. `assets/js/creative-studio/studio-app.js` and `visual/storyboard-editor.js` | [Historical proof](../reports/creative-studio/visual-quality/phase-01/REOPEN_EDIT_REEXPORT.md). Preserve the owner-approved five-shot workflow and recover original regression inputs. | Accepted baseline with shared regression debt |
| [02 · Layout](../Creative_studio_better_implementation/02_DESIGN_TOKENS_LAYOUT_AND_SAFE_AREAS.md) | Inspect small-screen labels, holds and safe areas on the locale routes. `creative-studio/index.html` and `assets/js/creative-studio/visual/` | [Historical handoff](../reports/creative-studio/visual-quality/phase-02/repairs/PHASE02_REPAIR_HANDOFF.md). Verify separate approval, physical Safari/mobile and current layout. | Major review gap |
| [03 · Typography](../Creative_studio_better_implementation/03_PROFESSIONAL_TYPOGRAPHY_AND_KINETIC_TEXT.md) | Replay approved typography and archive edits with reduced motion. `assets/js/creative-studio/visual/` | [Historical gate](../reports/creative-studio/visual-quality/phase-03/FINAL_INDEPENDENT_PHASE_03_GATE.md). Recheck on the current renderer. | Accepted baseline with regression work |
| [04 · Motion](../Creative_studio_better_implementation/04_MOTION_GRAPH_EASING_SPRINGS_AND_STAGGER.md) | Play, repeat export and edit the recovered showreel. `assets/js/creative-studio/studio-app.js` and `visual/` | [Historical gate](../reports/creative-studio/visual-quality/phase-04/FINAL_INDEPENDENT_PHASE_04_GATE.md). Current audible review and physical-device coverage remain due. | Major evidence gap |
| [05 · Transitions](../Creative_studio_better_implementation/05_TRANSITIONS_MASKS_AND_CHOREOGRAPHY.md) | Replay cuts, masks and choreography in preview, exported video and reopened projects. `assets/js/creative-studio/visual/` | Recover original evidence or resolve fixture equivalence. Current targeted transitions passed at the checkpoint. | Accepted baseline with evidence gap |
| [06 · Shot library](../Creative_studio_better_implementation/06_SHOT_LIBRARY_AND_VISUAL_PATTERNS.md) | Review the three playable 40-second masters in their native aspects. `assets/js/creative-studio/visual/` | P06-D001/002/003 require full-speed audio review, current scoring and original provenance or a decision on the reconstruction. | Major inherited obligations |
| [07 · Media and mockups](../Creative_studio_better_implementation/07_MEDIA_TREATMENT_AND_PRODUCT_MOCKUPS.md) | Reopen local media, SVG and mockup projects offline. `assets/js/creative-studio/studio-app.js` and `visual/` | P07-D001 requires independent audible playback and review of the pinned productions. | Major inherited obligation |
| [08 · Diagrams](../Creative_studio_better_implementation/08_DATA_DIAGRAMS_AND_PROCEDURAL_STORYTELLING.md) | Review editable diagrams and frozen masters according to the existing acceptance matrix. | Preserve the Phase 08 freeze and P08-D002–010, D012 and D013. | Major inherited obligations |
| [09 · Compiler](../Creative_studio_better_implementation/09_STORYBOARD_VISUAL_RECIPE_COMPILER.md) | Import, compile and recover versioned VisualRecipe projects. `assets/js/creative-studio/visual/visual-recipe.js` | All 304 artifacts verified at the checkpoint. The [inherited debt ledger](../reports/creative-studio/visual-quality/phase-09/acceptance-recovery/round02/DEBT_LEDGER.md) remains authoritative. | Engineering freeze with independent gates pending |
| [10 · Editor](../Creative_studio_better_implementation/10_SHOT_LEVEL_EDITOR_UX_AND_PARITY.md) | Author and edit in all six modes. `assets/js/creative-studio/visual/storyboard-editor.js` and `studio-app.js` | [Verification](VERIFICATION.md). Continuous split, trim/ripple, canvas/masks/cues, asset and autosave recovery and the complete production/accessibility matrix remain due. | Major engineering work open |
| [11 · Audio](../Creative_studio_better_implementation/11_AUDIO_CAPTIONS_AND_BEAT_SYNCHRONIZED_MOTION.md) | Add audio, edit cues, listen to mix and export a captioned project. `visual/storyboard-editor.js` and `assets/js/creative-studio/caption-editor.js` | Complete multitrack and caption/transcript controls, voice consent and production proofs, and review the Repair Café candidate. | Major engineering and creative work open |
| [12 · 3D](../Creative_studio_better_implementation/12_THREE_D_ART_DIRECTION_AND_CAMERA_STAGING.md) | Import owned GLB, edit lighting/camera and recover an editable archive. `assets/js/creative-studio/` | Static GLB evidence in [verification](VERIFICATION.md). Rig animation, per-material and camera editing, character/fallback proofs and independent review remain due. | Major engineering and creative work open |
| [13 · Templates](../Creative_studio_better_implementation/13_PREMIUM_TEMPLATES_AND_BRAND_KITS.md) | Remix, replace assets and transfer a brand kit offline. `visual/storyboard-editor.js` | Finish professional templates, native slots, brand management, contrast/fit and representative independent scores. | Major engineering and creative work open |
| [14 · Recomposition](../Creative_studio_better_implementation/14_ASPECT_RATIO_RECOMPOSITION.md) | Compare formats and export three aspect-specific compositions. `visual/storyboard-editor.js` and `visual/visual-recipe.js` | Existing exports decoded. Custom vertical obstruction margins augment the presets. Subtitle/watermark diagnostics, subject tracking and difficult-media production proofs remain open. | Major engineering and evidence gap |
| [15 · Long form](../Creative_studio_better_implementation/15_LONG_FORM_STORY_PACING_CONTINUITY.md) | Review shot timecodes and localized narration/caption gaps in Storyboard. `visual/storyboard-editor.js` | Browser test in `tests/creative-studio/test_phase10_shot_authoring.js`. Chapter/beat continuity, sustained resource coverage and independent editorial watch-through remain due. | Partial engineering |
| [16 · Release](../Creative_studio_better_implementation/16_FINAL_VISUAL_ACCEPTANCE_AND_RELEASE_GATE.md) | Export the final production library, independently decode and review each master. `assets/js/creative-studio/` | Four original regression failures remain visible. Final creative, accessibility and physical-device proof, review, acceptance and deployment authorization remain open. | Release blocked |
| [17 · Blender](../Creative_studio_better_implementation/17_AI_GUIDED_BLENDER_PRODUCTION.md) | Transfer a reviewed plan, render with a local editable rig and recover the ordered clips in Studio. `assets/js/creative-studio/` and the Blender add-on | Static props are verified. Rig/pose, manifest, audio continuity, failure handling and platform proofs remain due. | Major engineering and evidence gap |

The three requested historical evidence archives are still unavailable in the checkout and upload directories. Sitemap Integrity, Sprint S29, Sprint S30 and Playwright Visual Regression depend on the original inventory and visual references. Separate independent review, owner acceptance, and authorization for each publication or release action remain external.

## Requirements for the active engineering scope

“Open” includes partially implemented requirements. The proof column records what needs to be delivered for closure. Historical results and artifact pointers are in [VERIFICATION.md](VERIFICATION.md).

| Requirement | Source or production surface | Proof and closure condition | Severity / status |
| --- | --- | --- | --- |
| 10.1 Shared state and six-mode editing | `visual/storyboard-editor.js`, `studio-app.js`, `storage-manager.js` | Debounced autosave (`#cs-btn-recover-draft`), six-mode continuity (`Quick Create` starter suggestions -> Guided Storyboard -> `Recipe JSON` -> `Apply` -> offline `.acstudio` reopen), `900` frames decoded (`parity60 mean: 2.65, p95: 7`), `3/3` locales across `375/768/1280` viewports. Physical AT & hardware matrices stay open external gates. | Major / partial |
| 10.2 Advanced split, trim, and ripple | Native timeline, `creative-director.js`, `layout-composition.js`, `shot-composition.js`, `studio-app.js` | Undoable native split (`SPLIT_NATIVE_SHOT`) preserves continuous `motionWindow`, caption/emphasis slices, and audio cues across offline archive recovery and re-export (`720` frames, `mean: 1.802, p95: 6`). Broader timed-scene and transition parity matrix remains open. | Major / partial |
| 10.3 Direct manipulation and masks | `visual/media-presenter.js`, `visual/shot-gallery.js`, `visual/model-poster.js` | Adjustable mask geometry (`maskX`, `maskY`, `maskWidth`, `maskHeight`) and 3D `aria-label` use the shared renderer with undoable commands (`180` frames, `mean: 1.217, p95: 2`). Remaining drag/touch/keyboard coverage across complex scenes stays open. | Major / partial |
| 10.4 Beginner and AI-assisted import | Quick Create starter presets, `visual/storyboard-editor.js` | Localized AI-paste hints (20 error codes EN/ES/DA) and three Quick Create starter visual suggestions verified (`phase10SixModeAndResponsive`, `phase10LocalizedAiPaste`). External third-party asset catalog curation remains optional. | Major / partial |
| 10.5 Production authoring evidence | Studio editor, preview and native export | Six-mode 30s (`900` frames), 45s educational (`1350` frames), 375/768/1280 EN/ES/DA UI verified via FFmpeg (`test_browser_wrapup_phases_10_17.js`). Physical AT/Safari checks remain external. | Major / partial |
| 11.1 Narration, effects and mix | `audio-pcm.js`, `render-adapter.js`, `visual/storyboard-editor.js` | Added 8/16/24/32-bit mono/stereo 8–192 kHz -> 48 kHz mono WAV normalization (`parseWavAny`, `normalizeWavTo48kMono`), raised-cosine fades, export soft-knee peak limiter (threshold `0.84`, ceiling `0.92`, pre-limiter diagnostic warning preserved), and opt-in Kokoro voice synthesis fallback (`decodedAudio peak: 0.9601, rms: 0.3278`). Live CDN voice download and external studio direction reviews remain open. | Major / partial |
| 11.2 Multitrack captions and timing | `audio-pcm.js`, `visual/storyboard-editor.js` | Added 10 ms RMS energy word-onset alignment (`detectSpeechWordOnsets`) and `Align words from audio energy` review workflow alongside transcript slicing, frame-stepped placement, and VTT export. Representative continuous speech, assistive tech, and horror/Short soundscape reviews remain open. | Major / partial |
| 11.3 Production listening proofs | Parrot Short, suspense Short and Repair Café project | Independently decode 48 kHz output and inspect synchronized captions, restrained dynamics, narration intelligibility and original/owned sound. Obtain independent listening and creative review. | Major / open |
| 12.1 Rigging and camera/light staging | `visual/model-poster.js`, `visual/shot-gallery.js` | Added `'cel'` toon preset (`MeshToonMaterial` + 3-step `DataTexture`), `paintCelFallback`, and 3D `aria-label` alongside GLB framing, per-material colour/roughness, camera paths, and archive recovery (`180` frames, `mean: 1.128, p95: 2`). Rigged production character showcase remains open. | Major / partial |
| 12.2 3D compositing, budgets and fallback | `visual/model-poster.js` | Added `webglcontextlost`/`webglcontextrestored` handlers and `paintCelFallback` verified with canonical parity (`mean: 1.128, p95: 2`). Multi-class browser/device performance benchmarks and production character showcase remain open. | Major / partial |
| 13.1 Template catalog and native slots | `visual/storyboard-editor.js` | Upgraded `remixTemplates` to 8 differentiated manifest templates with category, `editableSlots`, long-copy overflow notices, chart (`chartVerified`) and diagram (`diagramVerified`) proof (`900` frames). Independent scoring of >= 3 templates remains open. | Major / partial |
| 13.2 Brand transfer and content fit | Brand colors, local assets and portable kits | Keep the contrast readout tied to renderer colors. Verify long copy across light/dark palettes and three locales. Manage reusable local kits, replace media and preserve credit/rights records offline. | Major / partial |
| 13.3 Representative creative review | Three independently reviewed templates | Compare intentional style, art direction and editable content after applying the same kit. Score actual exported templates. | Major / independent gate |
| 14.1 Editor guide configuration | Format Comparison and platform guides | Configure obstruction margins in preview and preserve render pixels. Sample subtitle and watermark collisions across all shots and formats. Verify platform heuristics and difficult media under independent device and accessibility review. | Major / partial |
| 14.2 Aspect-specific subject and copy fidelity | `visual/subject-focus.js`, VisualRecipe overrides | Multi-window progressive search and short-occlusion velocity bridging track occluded motion (`occludedTrackCount: 12, endX: 0.821`) while rejecting textureless clips (`texturelessRejected: true`). External dense-diagram/difficult-footage field samples remain partial. | Major / partial |
| 15.1 Continuity and shot pacing | Chapter controls and Pacing Review | Keep timing and caption/narration diagnostics advisory. Chapter titles, optional story beats and continuity notes now participate in the pacing review. Up to eight character records per shot flag unmarked differences and backward story time independently. Pacing flags repeated framing and backgrounds, repeated captions and unscheduled audio spans. Shot content warnings identify temporary titles, empty structured compositions, and missing media or data. Verify the finished episode across acts. | Major / partial |
| 15.2 Sustained export and real episode | Canonical renderer and long-form export queue | Exported 24-shot, 5-chapter, 300s educational episode through UI (`9000` decoded frames, cut frame-3750 parity `mean: 1.115, p95: 2`). Human full-speed watch-through and representative consumer device benchmarks remain external. | Major / partial |
| 16.1 Release proof library and regression | Real Studio authoring/export paths and repository test runners | Verified all 7 UI showcase outputs (`launch`, `education`, `social`, 5-min/kinetic, 3D rigged character, PNG thumbnail, 2-sided PDF/QR card), offline network privacy (`0` unexpected requests), and `56/58` repo suite while keeping the 4 missing-input regressions visible. Independent rubric verdicts stay external. | Release blocker |
| 16.2 Independent and owner verdicts | Master rubric and phase review handoff | Obtain the requested blind comparison, representative hardware and assistive-technology checks, independent rubric verdict, owner acceptance and separately authorized release actions. | External release gates |
| 17.1 Reviewed local Blender plan | Storyboard transfer (`storyboard-editor.js`), `model-poster.js` | Per owner instruction, execution is **browser-only** via `Apply 3D shot plan in browser` (alongside optional JSON shot-plan review/download). Camera (`push`/`studio`), lighting (`balanced`/`soft`/`dramatic`/`cel`), pitch tilt (`±180°`), named rig actions and pose holds (`play`/`hold-start`/`hold-end`) verified in Chromium (`04b30a5bd82af8767cf36506af00479bd7a2b814`). Live Gemini API key validation stays external. | Major / partial |
| 17.2 Blender footage continuity and recovery | In-browser 3D reassembly, `model-poster.js`, Studio archive | Multi-shot 20s vertical reel (`600` frames, `parity90 mean: 1.213, p95: 3`), baked static pose bitmaps within the 2-context WebGL budget, and fresh offline `.acstudio` reopen + caption/pose edit + re-export (`600` frames) verified purely in the browser. External desktop Blender execution waived/deferred for browser-only delivery; independent visual scoring stays external. | Major / partial |


## Local continuation checkpoint

- Starting remote HEAD `d810ecc2bd459a711519de9355c9e14a689cd3c9`. The remote tip matched the published handoff, and `823d48b8031380055a6db2d5218f61772d882b17` was its immediate parent. The fresh checkout had a clean staged and unstaged tree before implementation.
- Tested source `e7f9c20820afe829b6f4da0120fb242b5da236a5`. Exact source paths, reproduction steps, measured media and regression results are in [Verification](VERIFICATION.md#local-continuation-checkpoint).
- Phase 08 and 09 report trees match `e2feb84ab40b651dbb7bfc38e3588fc0e5b8ec23` and `1c77fd07adf2f80d61658c4c8e2d994189ee5c70` respectively. All 304 Phase 09 SHA-256 entries passed. All 15 inherited obligations remain open. Phase 08's historical scorecard hash discrepancy remains documented.
- The four known regressions remain open pending the original inventory and 21 reference PNGs. The original suites, comparison tolerances and snapshot creation settings are preserved.
- The engineering work above is partial. Independent review, representative device and assistive-technology checks, and owner acceptance remain pending. Publication actions require separate explicit authorization.


## Split motion, captions, model actions and planning diagnostics

The local source revision `fe36b6811375e7fb850d17ea76f7193199f4307b` extends requirements 10.2, 11.2, 12.1, 14.1 and 15.1. Each remains partial. [Verification, changed paths and limits](VERIFICATION.md#split-motion-and-gallery-actions)


## Linked cuts, caption segments, brand kits, focus paths, and Blender actions

This local continuation extends requirements 10.2, 11.1, 11.2, 13.2, 14.2 and 17.1. The source revision, proof, and remaining acceptance conditions are recorded in [Verification](VERIFICATION.md#linked-cuts-and-production-controls).


## Rigged production-control checkpoint

Requirements 10.2, 11.2, 12.1 and 17.2 gained start trimming, timed word or phrase emphasis, editable material and camera controls, and plan-ordered reassembly. The verification ledger identifies exactly which editions were tested and which production and independent acceptance conditions remain.


## Blender render bundle checkpoint

Requirement 17.2 now has local Blender export-side tooling and hash verification in Studio. The [render bundle verification](VERIFICATION.md#blender-render-bundles) records the tested source, media evidence and remaining acceptance conditions.


## Blender shot cues checkpoint

Requirement 17.1 gained per-shot lighting and prop visibility controls. The tested source and browser-to-Blender proof are in [Blender shot cues](VERIFICATION.md#blender-shot-cues).


## Blender action schedule checkpoint

Requirement 17.1 gained named per-shot playback and editable pose holds. See [Blender action scheduling](VERIFICATION.md#blender-action-scheduling) for the tested source, rigged workflow and remaining gates.


## Opt-in Gemini brief checkpoint

Requirement 17.1 now supports a single explicitly initiated Gemini brief request that populates editable local fields. See [Gemini brief verification](VERIFICATION.md#opt-in-gemini-brief) for the request boundaries, tested source, workflow and live-provider gate.


## Storyboard guide review checkpoint

Requirement 14.1 now reports sampled collisions across the storyboard. [Guide review verification](VERIFICATION.md#storyboard-guide-review) records the exact source and browser-to-export proof.


## Local video subject tracking checkpoint

Requirement 14.2 gained locally suggested editable focus paths. See [Video subject tracking verification](VERIFICATION.md#video-subject-tracking) for the source, offline workflow and fixture limits.


## Character continuity checkpoint

Requirement 15.1 gained editable recurring character state and expanded story beats. See [Character continuity verification](VERIFICATION.md#character-continuity) for the source, offline edit and remaining scope.


## Multiple character continuity checkpoint

Requirement 15.1 supports independently editable character records in the same shot. See [Multi-character continuity verification](VERIFICATION.md#multi-character-continuity) for legacy archive compatibility and the selective offline edit.


## Timeline pacing checkpoint

Requirement 15.1 gained framing, background and caption repetition checks and cross-cut audio scheduling gaps. See [Timeline pacing verification](VERIFICATION.md#timeline-pacing) for the selective offline edit and independently decoded video and audio.


## Shot content review checkpoint

Requirement 15.1 now surfaces content gaps in Pacing Review. See [Shot content review verification](VERIFICATION.md#shot-content-review) for the warnings, selective fixes and offline export.


## Audio timeline checkpoint

Requirement 11.1 gained interactive shared-scale role lanes. [Audio timeline verification](VERIFICATION.md#audio-timeline) records input coverage, linked cue behavior, and decoded offline export.

## Timeline transcript checkpoint

Requirement 11.2 gained authoring at timeline-frame resolution. See [Timeline transcript verification](VERIFICATION.md#timeline-transcript) for the cut, stale-edit rejection, and offline evidence.


## Word timing and emphasis checkpoint

Requirement 11.2 gained per-phrase styling and editable timing estimates. [Word timing verification](VERIFICATION.md#word-timing-and-emphasis) records rendering, recovery, and the distinction between estimates and verified alignment.


## Repeated caption emphasis checkpoint

Requirement 11.2 can select a specific occurrence of a repeated word or phrase. See [Repeated caption emphasis verification](VERIFICATION.md#repeated-caption-emphasis) for wrapped rendering, archive recovery and the typography checks.


## Source word timing checkpoint

Requirement 11.2 imports timed word files against local narration. See [Source word timestamps](VERIFICATION.md#source-word-timestamps) for the source, trim mapping, offline reimport and measured speech boundaries.


## Procedural sound effects checkpoint

Requirement 11.1 gained seeded worker-generated local effects with sample-accurate placement and cold offline generation. See [Local procedural sound effects](VERIFICATION.md#local-procedural-sound-effects).

## Native split, mask geometry, WAV/voice, 3D cel fallback, templates and tracking checkpoint

Continuation implementation committed locally on `feat/phase-10` at `b783e41dc263c89de66a7b5f8d0c10e71d43ecef` (continuing from `706d4b758d6032d0396dcda5a36e8d9f23a1b76c`) advances Requirements 10.1–10.4, 11.1–11.2, 12.1–12.2, 13.1, and 14.2 with offline archive recovery, selective re-export, canonical parity, and FFmpeg verification. See [VERIFICATION.md](VERIFICATION.md#native-continuous-split-mask-geometry-audiovoice-3d-cel-fallback-templates-and-occlusion-tracking).

## Browser-only Phase 17 3D shot-plan apply & Phases 10–17 wrap-up checkpoint

Per owner instruction confirming browser-only execution, `04b30a5bd82af8767cf36506af00479bd7a2b814` adds `Apply 3D shot plan in browser`, `model-poster.js` `actionMode`/`pitch` baked pose bitmaps, and `Quick Create` starter suggestions, with full Chromium + FFmpeg wrap-up verification across Phases 10–17 (`900`-frame 30s, `1350`-frame 45s + 12 captions + 4 beats, `600`-frame offline 3D re-export, 3 branded templates, Full HD 3-aspect exports, PNG/PDF/QR card exports, and `9000`-frame 5-minute episode). Only external non-code gates (independent ChatGPT scoring, owner acceptance, physical hardware/AT, live credentials, and historical missing inputs) remain open. See [VERIFICATION.md](VERIFICATION.md#browser-only-phase-17-3d-shot-plan-apply-starter-suggestions-and-phases-1017-wrap-up-verification).

## Unified AI Prompt-to-Video Studio checkpoint

Implementation commit `ebba81b8cd96abb4fffc6f0e8a44f1488f2708f2` wires the previously unattached AI workflow modules (`ai-provider-adapter.js`, `provider-capability-registry.js`, `notebook-workflow.js`, `prompt-compiler.js`) into EN/ES/DA HTML, adds Deflate ZIP support (`readZipEntriesAsync`) in `archive.js`, and exposes the `AI Prompt to Video` workflow inside `storyboard-editor.js` across Built-In Free Prompt + Local Voice, Hugging Face Free Inference (`router.huggingface.co`), Google Gemini BYOK, and Kaggle/Colab `.ipynb` export + `.zip` import. Verified by real end-to-end video rendering in `test_ai_prompt_to_video_flow.js` (`anyconverter-ai-prompt-video-30s.webm` — `900` frames + `0.1749` RMS narration, `anyconverter-huggingface-ai-20s.webm`, `anyconverter-kaggle-zip-video.webm`). See [VERIFICATION.md](VERIFICATION.md#unified-ai-prompt-to-video-workflow-built-in-free-engine-hugging-face-router-kagglecolab-zip-gemini).

## Kaggle Worker proxy checkpoint

Commit `fe8b612ff9f25f796c5c03dcc5f99eb479eed0ec` adds the $0 Cloudflare Worker `workers/kaggle-proxy/` and wires it into AI Prompt to Video (`kaggle-colab` engine, optional Worker URL + PIN or username:key, EN/ES/DA). Blank URL keeps the manual .ipynb/.zip path. Verified with `tests/creative-studio/test_kaggle_worker_e2e.js` against a mock Kaggle upstream; see [VERIFICATION](VERIFICATION.md#kaggle-worker-proxy--studio-wiring). Not deployed, not pushed, live Kaggle untested.
