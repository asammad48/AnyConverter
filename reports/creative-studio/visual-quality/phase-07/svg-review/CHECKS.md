# Verification

## Decoded SVG comparison

Both 1280 × 720 VP8 captures render the exact same archive at frame 55. Within the icon region `[780,95)–[1170,570)`, the count of decoded pixels with green 80–200 and green exceeding red by over 25 fell from 31,710 to 1,423. This threshold measures the intermediate-color blur band in this specific clip. See the native PNGs in `decoded/`.

Chromium rendered the full 18 seconds at 1280 × 720, 720 × 1280 and 960 × 960. Opening-shot samples rendered at 1920 × 1080 and 3840 × 2160. Firefox and WebKit reopened the archive offline and each rendered a local 60-frame 720p sample. FFprobe identified VP8 video and Opus audio in both files. These are results for the installed browser builds. Phase 07 does not claim broader native encoder support.

Each browser passed fixtures at nominal sizes 16, 24 and 64 with a viewBox and 32 without one, plus three actual Tabler responses. The test checks clear, opaque, and fractional-alpha pixels and the cover, duotone and parallax path. All three browsers rejected scripts, external image references, and XML stylesheet processing instructions. The exact selected asset digest remains `b36b8743b0d4d8b0efa4fd8722c2b44ab95c81454d795ccf839b8364d234da3f`.

## Media film

FFprobe counted 750 frames at 30 fps for each full media export. The English landscape project reopened in a fresh browser context and matched all seven lossless preview samples exactly. Decoded VP8 versus preview mean absolute RGB differences are recorded per frame. The decoded contact sheets include the browser footage and the revised parrot composition. The six-frame motion sheet samples the footage movement and atlas poses. Spanish portrait and Danish square were rendered from the production editor.

FFmpeg detected no near-black frames at the 98% pixel threshold in the full exports in this package. The media-film audio measured −18.8 LUFS integrated and −9.0 dBTP. The exact selected-icon archive has silent audio. No physical devices or by-ear assessments were performed.

Every embedded asset in the three supplied editable archives was independently hashed by the packaging script against its archive filename. The production interaction trace is reduced to method names, timing and correlation identifiers. Request payloads, browser storage, file paths and network details are omitted.

The earlier procedural-only offline password-safety evidence remains at the reviewed revision. The corrected selected-icon movie uses its corresponding five-shot archive. Prior provider assessments and Phase 06 evidence references remain in the reviewed evidence.

## Regression scope

The Phase 05 transition tests, Phase 06 shot registry and version-1 archive compatibility tests, Phase 07 archive-limit tests, Chromium media security and offline cold-restart tests passed. The pinned Phase 05 pixel comparisons and archive recovery were rerun. See `checks/legacy-source-regression.json` and `checks/legacy-reference.txt`.

The separate comprehensive Phase 06 gallery integration runner stopped at dependency setup because the Cloud checkout does not provide the runner's `playwright` and `pngjs` dependencies. The current coverage is recorded above. The dedicated raster import budget runner also requires its large raster fixtures, which were not supplied to that runner.
