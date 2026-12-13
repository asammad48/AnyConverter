# Creative Studio: production readiness

## NO-GO — PRODUCTION DEPLOYMENT BLOCKED

Mandatory gates that have not passed:

1. No real Kaggle run of any kind (user text, topic only, unseen topic).
2. Spanish, Danish and Urdu narration do not exist.
3. No independent human review of facts, pronunciation, translations or visual quality.
4. Accessibility, Lighthouse, Firefox, Safari, Edge and low-memory machines were not tested.
5. The live relay does not have the corrections and was not inspected.

No scores are given. The prompts require reproducible criteria and forbid scoring untested work, and several categories are untested. The gates above decide the result.

## This package is shorter than requested

The two prompts list about 40 report files. This folder holds this report, the defect register, the voice matrix, the runbook and the evidence. Topics without a file of their own are covered here or are marked not tested.

## Summary

- Defects recorded: 17 corrected, 10 open items (see `DEFECT_REGISTER.md`).
- Branch `release/creative-studio-rc`. Start: `145b8bb2` with uncommitted work, saved as `4ded7d48`.
- Not pushed, not merged, not deployed.
- `origin/main` is 1 commit ahead and the branch 183+ ahead of it (the "225" figure was against an old local `main`). A trial merge was clean and changed no files.

## Test results

| Test | Status |
|---|---|
| Creative Studio unit suites | PASS: 18 JavaScript suites and 4 Python tests |
| Site regression | PASS: 57/58 by the runner after the sitemap fix (S29 rerun alone), and visual regression 21/21 run separately |
| Relay contract and browser flow | PASS, simulated Kaggle |
| Recovery, 21 cases | PASS, simulated (`test_topic_video_recovery.js`) |
| Narration with real model, CPU and WebGPU | PASS, Chrome on one machine |
| MP4 and WebM export | PASS, ffprobe and full decode |
| Hidden-tab export | PASS for a 36 s video, minimised throughout. A long run logged completion while hidden but its file was not inspected |
| Dependency audit (`npm audit`) | PASS, 0 reported |
| Secrets scan of the diff against `main` | PASS: only dummy values in tests (pattern scan, not exhaustive) |
| Real Kaggle tests A, B, C | BLOCKED: no credentials |
| Spanish, Danish, Urdu narration; RTL captions | NOT TESTED: not implemented |
| `phase08_*` scripts | NOT TESTED: they expect a Linux Chromium path or arguments |
| Sleep/wake, another computer, storage quota, interrupted model download, app update mid-job | NOT TESTED |

## Measured exports (hand-written script, placeholder backgrounds)

| Run | Video | Length | Time to make | Peak browser memory* | Window |
|---|---|---|---|---|---|
| short-cpu | MP4 | 35 s | 3.7 min | 2.7 GB | visible |
| short-gpu | WebM | 36 s | 3.4 min | 3.5 GB | visible |
| short-hidden | MP4 | 36 s | 3.4 min | 3.7 GB | hidden |
| long-hidden | MP4, 220 MB | 4 min 56 s, 8,874 frames | 13 min | 5.2 GB | hidden at first, visible from about 6 min |

\* Sum of the working sets of Chrome's processes, which counts shared memory more than once. Machine: 23.6 GB RAM, Intel UHD graphics.

All four had audio, no decode errors, no black or frozen stretches. **Memory is a release risk:** 4 GB machines are likely to fail and 8 GB machines may struggle. Neither was tried, and the page gives no warning.

The long run is the longest film the player allows (300 s), not the requested 3-minute Test A. These runs say nothing about AI script or picture quality.

## What is still missing from the vision

- Narration beyond English.
- Calculated charts for videos made from the web page (O04).
- Landscape and square Topic Video.
- Real character animation beyond the drawn rig's set gestures; no lip sync beyond mouth shapes from loudness.
- Blender: not implemented (deferred earlier). 3D: GLB preview and camera paths exist; the 3D suite passes; rigged showcase outstanding. AI image/video on Kaggle (SDXL, Stable Video Diffusion): coded, never run on a real GPU. Hugging Face and Gemini providers: not verified. Remotion: gated, not implemented.
- Inherited acceptance obligations from phases 06 to 08 (15, in `create_studio/REMAINING_WORK.md`): untouched.

## Suitability

| Use | Assessment |
|---|---|
| Your own use | Reasonable, with fact review |
| Visitors with their own Kaggle account | Possible as a clearly labelled beta after one real end-to-end run |
| Public beta without accounts, or commercial service | No. It depends on each visitor's free Kaggle quota and a 35 to 50 minute wait |

Kaggle's terms for this use, and the licences of SDXL, Qwen, Stable Video Diffusion, Kokoro and its espeak-based phonemizer, were **not** checked against current sources. Do so before any public or commercial use.

When Kaggle or the relay is unreachable: nothing new is started, a running job keeps running, and the page retries with growing pauses, then asks you to press "Check my job".

## Before deployment

1. Real Kaggle tests A, B and C, then read the scripts and watch the videos.
2. Decide the narration engine, or approve an English-only release in writing.
3. Native-speaker check of the Spanish and Danish windows.
4. Accessibility, Lighthouse, other browsers, an 8 GB machine; add a low-memory warning.
5. Licence and Kaggle terms review.
6. Redeploy relay and site together (`DEPLOYMENT_RUNBOOK.md`).

## What you should look at yourself

`output/topic-video/long-hidden.mp4` (kept locally, not in git; checksum in `evidence/`), the Spanish and Danish screenshots, and the rewritten privacy wording on the three pages.

## Note on test side effects

Several older test scripts write into `reports/`. The first baseline run overwrote committed evidence; it was restored from git. `node_modules` is tracked in this repository, so installing packages changes it; those changes were also reverted (some untracked package folders may remain locally, and are not deployed).
