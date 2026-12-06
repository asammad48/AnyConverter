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
