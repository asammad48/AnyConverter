# Preview and export parity

The evidence includes seven corresponding re-opened preview frames plus the planned timeline and actual codec measurements. The 25-second master uses the existing canvas evaluator and native browser encoder. Full-frame SSIM compares exact decoded export indices to the corresponding original previews. [Samples and measurements](checks/) · [Decoded contact sheet](stills/media-feature-contact.jpg)

The final landscape export contained 750 decoded frames and no detected black range. The seven reopened previews were pixel-identical before video encoding. Exact-frame decoded SSIM ranged from 0.972787 to 0.988808. The archived source bytes all matched their checksums. The pinned Phase 05 regression matched 34 original previews and five reopened archive frames. [SSIM samples](checks/preview-export-ssim.txt) · [Black frame check](checks/black-frames.txt) · [Legacy regression](checks/legacy-source-regression.json)
