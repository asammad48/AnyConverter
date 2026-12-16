# Preview/export parity

Eighteen native-size samples cover six exact frames in each of 16:9, 9:16 and 1:1: frames 60, 300, 570, 810, 1050 and 1380 (2, 10, 19, 27, 35 and 46 seconds).

The established VP8 procedure explicitly decodes full-range BT.709 before comparison. Thresholds remain mean absolute RGB error ≤3 and p95 ≤10. No threshold was relaxed.

- Result: 18/18 pass
- Worst mean error: 1.702
- Worst p95 error: 5
- Exact results and paired PNGs: `parity/results.json` and `parity/*-preview.png` / `*-decoded.png`

The first diagnostic run using FFmpeg defaults failed with a global range/matrix shift. It was discarded after applying the already-approved Phase 07 normalization procedure; renderer and encoder bytes were not changed to hide the discrepancy.
