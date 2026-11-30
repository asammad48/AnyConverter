# Preview and export parity

Canvas preview and WebCodecs render pass through `CreativeDirector.renderShot`. The source PNGs were captured from the production editor by seeking on the timeline. VP8 frames were decoded at matching frame indices and converted to RGB using the WebM track’s full-range BT.709 descriptor. FFmpeg’s default VP8 RGB conversion treated the test stream as limited range and darkened its output. The explicit conversion is documented in the reproduction script. [Measurement source](measure-evidence.py) · [Machine-readable measurements](evidence/media-measurements.json)

All 18 videos decoded successfully. The 25 frame pairs had a maximum average absolute RGB error of **1.565/255**. The edit in the reopened project appears in its decoded statistic frame. The independently reviewed cut and the final equivalent regeneration have full-film video SSIM 0.999957 over 1,200 decoded frames and matching decoded Opus PCM SHA-256. [Storyboard](evidence/SHOT_STORYBOARD.png) · [Independent review](INDEPENDENT_VISUAL_REVIEW.md)

| Output | Pixels | Codec | Frames | Duration | Export to download |
|---|---:|---|---:|---:|---:|
| [product-explainer-reopened.webm](evidence/product-explainer-reopened.webm) | 1280 × 720 | VP8 / Opus | 1200 | 40.00 s | 6.03 s |
| [product-explainer.webm](evidence/product-explainer.webm) | 1280 × 720 | VP8 / Opus | 1200 | 40.00 s | 8.38 s |
| [ratio-1x1.webm](evidence/ratio-1x1.webm) | 960 × 960 | VP8 / Opus | 60 | 2.00 s | 0.45 s |
| [ratio-9x16.webm](evidence/ratio-9x16.webm) | 720 × 1280 | VP8 / Opus | 60 | 2.00 s | 0.66 s |
| [shot-before.webm](evidence/shot-before.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.51 s |
| [shot-comparison.webm](evidence/shot-comparison.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.51 s |
| [shot-cta.webm](evidence/shot-cta.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.60 s |
| [shot-diagram.webm](evidence/shot-diagram.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.48 s |
| [shot-feature.webm](evidence/shot-feature.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.41 s |
| [shot-hero.webm](evidence/shot-hero.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.51 s |
| [shot-process.webm](evidence/shot-process.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.46 s |
| [shot-product.webm](evidence/shot-product.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.58 s |
| [shot-quote.webm](evidence/shot-quote.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.43 s |
| [shot-reaction.webm](evidence/shot-reaction.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.63 s |
| [shot-shadow.webm](evidence/shot-shadow.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.85 s |
| [shot-statistic.webm](evidence/shot-statistic.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.58 s |
| [shot-testimonial.webm](evidence/shot-testimonial.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.57 s |
| [shot-timeline.webm](evidence/shot-timeline.webm) | 1280 × 720 | VP8 / Opus | 60 | 2.00 s | 0.44 s |

All videos are WebM at 30 fps. Both masters carry stereo Opus at 48 kHz and measured −19.10 LUFS integrated with −8.75 dBTP. Preview clips carry silent Opus because their shot projects have no enabled audio cues. Measured audio coverage comprises decoding, timing and level.

| Master sample | Frame | Time | Mean absolute RGB error | Comparison |
|---|---:|---:|---:|---|
| master-hero | 75 | 2.500 s | 0.952/255 | [Preview](evidence/master-hero.png) · [Decoded](evidence/decoded-master-hero.png) |
| master-process | 240 | 8.000 s | 1.188/255 | [Preview](evidence/master-process.png) · [Decoded](evidence/decoded-master-process.png) |
| master-feature | 420 | 14.000 s | 1.156/255 | [Preview](evidence/master-feature.png) · [Decoded](evidence/decoded-master-feature.png) |
| master-before | 585 | 19.500 s | 1.054/255 | [Preview](evidence/master-before.png) · [Decoded](evidence/decoded-master-before.png) |
| master-statistic | 735 | 24.500 s | 0.569/255 | [Preview](evidence/master-statistic.png) · [Decoded](evidence/decoded-master-statistic.png) |
| master-reaction | 870 | 29.000 s | 1.257/255 | [Preview](evidence/master-reaction.png) · [Decoded](evidence/decoded-master-reaction.png) |
| master-shadow | 1005 | 33.500 s | 1.565/255 | [Preview](evidence/master-shadow.png) · [Decoded](evidence/decoded-master-shadow.png) |
| master-cta | 1140 | 38.000 s | 1.558/255 | [Preview](evidence/master-cta.png) · [Decoded](evidence/decoded-master-cta.png) |
| reopened-statistic-edit | 735 | 24.500 s | 0.573/255 | [Preview](evidence/reopened-statistic-edit.png) · [Decoded](evidence/decoded-reopened-statistic-edit.png) |

[Production browser playback](evidence/production-playback.json) · [Fresh archive visually identical checks](REOPEN_EDIT_REEXPORT.md)

Chromium played the full 40-second master at 2× with 1,200 total video frames and zero reported drops. The browser-decoded hero background sampled RGB (16, 38, 31) against the preview’s (16, 38, 34). [Playback record](evidence/production-playback.json) · [Reproduction script](production-playback.js)
