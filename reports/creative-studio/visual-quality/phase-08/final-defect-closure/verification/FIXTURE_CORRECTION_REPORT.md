# Phase 08 verification-fixture correction

Status: locally verified, unpublished. Production source remains frozen.

## Defect and correction

The old fractional-repeat generator treated `seconds / 50` as an integer loop count. Consequently, the 60-second archive declared 1,800 frames while its shots ended at 3,000, and the 180-second archive declared 5,400 frames while its shots ended at 6,000. These were malformed verification fixtures, not renderer failures.

The corrected generator emits `floor(duration / 50)` complete repetitions and then consumes the exact remaining frame count from the next repetition. The final partial shot duration is clamped to the remaining frames, and all copied shot, action, caption and audio boundaries remain within the project duration.

## Timeline results

| Fixture | Declared | Shots | Final end | Gaps | Result |
|---|---:|---:|---:|---:|---|
| 60 seconds | 1,800 | 8 | 1,800 | 0 | Pass |
| 180 seconds | 5,400 | 22 | 5,400 | 0 | Pass |

The original results remain in [timeline-check.json](timeline-check.json) and are explicitly superseded for timeline-consistency verification. Corrected results are in [timeline-check-corrected.json](timeline-check-corrected.json).

## Export and decode results

Each corrected archive was exported twice. All four WebMs are VP8 WebM at 1280×720, 30/1 fps, with no export failure. Independent ffprobe frame counts are:

- 60-second repeat 1: 1,800 frames; repeat 2: 1,800 frames.
- 180-second repeat 1: 5,400 frames; repeat 2: 5,400 frames.

The two 60-second files are byte-identical (SHA-256 `b7bcb71c60d313271a7e5af8957c12cd4c783a1f902a83f9bee333d5d550bdb9`). The two 180-second files are byte-identical (SHA-256 `60afd3bd01c611b0075565cf214355c89dd0cb2dc40768e8a6eaf0e348d2afbc`). Hashes and raw decode rows are in [sha256.txt](corrected-exports/sha256.txt) and [decode.txt](corrected-exports/decode.txt).

The export runner reported frame-accurate completion for all four runs. The timeline validator found no invalid interval, gap, or overrun. No production renderer change was made.

## Preserved limitations

The original malformed fixtures and their exports are retained as historical evidence only. The previously observed 53.1 MiB same-session RSS increase remains a Cloud-VM observation and is not interpreted as a memory-leak finding. The ten existing acceptance blockers remain open pending their original closure conditions and external review.
