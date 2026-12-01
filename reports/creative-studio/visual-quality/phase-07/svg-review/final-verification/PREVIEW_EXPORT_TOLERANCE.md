# Preview–export comparison tolerance

The comparison used FFmpeg 7.1.5. The reviewed 1280 × 720 VP8 WebM signals full range (pc), BT.709 matrix and primaries, and sRGB transfer at stream level. FFprobe reports limited range (tv) and BT.601-family matrix (bt470bg) on the first decoded VP8 frame. FFmpeg's default RGB conversion matched the forced limited-range BT.601 run at every sampled frame. The discrepancy is primarily a range and matrix mismatch in the comparison path.

Decode the same indexed frame from the same export at its native size. For this tagged file, apply its container range and matrix explicitly:

```sh
ffmpeg -v error -i exports/media-feature.webm \
  -vf 'select=eq(n\,70),scale=in_range=full:in_color_matrix=bt709,format=rgb24' \
  -frames:v 1 frame-70.png
```

Compare the result with `decoded/film-preview-70.png` as 8-bit RGB. Repeat for frames 226, 320, 365, 454, 540 and 675. The mean is over all absolute channel deltas per frame. The 95th percentile is over the same channel deltas.

| Method | Mean absolute error across sampled frames |
|---|---:|
| FFmpeg defaults | 7.617–12.628 |
| Full range, BT.709 | 1.234–2.116 |
| Full range, BT.601 | 1.528–2.915 |
| Limited range, BT.709 | 9.874–14.527 |

For this fixture and encoder path, use **mean absolute error ≤ 3.0** and **95th-percentile absolute error ≤ 10** per frame after color normalization. The observed 95th percentiles were 2–8. The tolerance is a regression check for RGB drift on this fixture. Check exact frame index, output size, crop, overlays and timing independently. Keep the separate lossless save/reopen comparison pixel-exact. For other encoders and color tags, validate the correct color conversion and calibrate a separate threshold.

The residual is consistent with lossy VP8 compression and 4:2:0 chroma sampling. No encoder or renderer changes were made for this measurement. The seven measured samples come from the previously reviewed film, whose bytes are unchanged. See [per-frame results](rgb-comparison.json).
