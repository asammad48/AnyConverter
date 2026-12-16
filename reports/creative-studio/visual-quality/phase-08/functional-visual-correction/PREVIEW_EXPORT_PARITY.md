# Preview/export parity

The parity runner opens each production archive independently and seeks frames 60, 300, 570, 810, 1050 and 1380 through the real timeline control. It compares the preview PNG with the matching decoded VP8 frame after full-range BT.709 normalization. Tolerances are mean absolute channel error ≤ 3 and per-sample 95th percentile ≤ 10. Every paired image and the exact numeric results are individually inspectable.

[Results and calibration](parity/results.json) · [All matched frame pairs](parity/)

All 18 samples passed. The highest sample mean was 1.713 channel levels and the highest sample 95th percentile was 5.
