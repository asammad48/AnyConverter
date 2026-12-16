# Preview and export parity

FFmpeg independently decoded all six WebMs to 1,350 video frames at 30 fps. Container duration was 45.000 seconds. Output dimensions were 1280×720 landscape, 720×1280 portrait or 960×960 square. Each has an Opus track that measured silent. Opening and ending frame samples are nonuniform. Eighteen native preview/decoded pairs from the three primary renders at frames 140, 365, 590, 815, 1040 and 1265 passed the existing mean RGB ≤3 and p95 ≤10 limits with full-range BT.709 conversion. The sample tests every shot, plus opening and closing images. It does not exhaustively measure every transition frame or certify caption legibility or audiovisual sync.

[Decode and exact parity metrics](logs/media-verification.json) · [Audio inspection](logs/audio-inspection.txt) · [Reproduction script](logs/verify-media.py)

The publication audit retained the initial six films and their 18 comparisons. It regenerated only the education and business demonstrations after correcting educational fact order and chart headings. The targeted pair independently decoded to 1,350 frames at 30 fps, 1280×720 and 45.000 seconds each. Each of the 12 new preview/decoded pairs passed the same tolerance. [New decoded media and exact metrics](audit/corrected/logs/media-verification.json)
