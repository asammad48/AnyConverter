# Visual direction and image generation report (consolidated)

One file covers the thirteen image-generation reports asked for. Status of each is stated plainly: what is built and tested,
what is measured, and what is not.

## 1. Audit of the previous image generation (`scripts/toon-kaggle.py`)
Before this work: one fixed style string and one negative prompt for every job, SDXL at 20 steps, guidance 6.5, 768x1344,
DPM++ Karras scheduler, seed = job seed + story*10000 + line*10, identical-prompt lines share one picture, one retry with
another seed for a failed picture, no mood, no grading, no image checks. With no template this is still exactly what runs.

## 2. Domain visual identity (DOMAIN_VISUAL_IDENTITY_REGISTRY)
`scripts/template-visuals.js` -> `templates.json` (schema 2): per domain a `design` (browser palette, light/dark, serif/sans
titles, radius) and a `look` (illustration style, lighting, colour temperature, saturation, contrast, realism, composition,
allowed moods, default mood, generation profile, base grade, `protect` flag). 20 domains differ. Text contrast of all tokens
passes WCAG 2.2 AA in `test_domain_templates.js`.

## 3. Template image style (TEMPLATE_IMAGE_STYLE_MATRIX)
Each of the 60 templates has its own `templateStyle` sentence; the three templates of a domain differ (e.g. 02A abstract
financial objects, 02B everyday people in a home, 02C a near-empty desk). Test: scene prompts of 02A/02B/02C are all different.
Whether SDXL actually renders these differently was **not observed** (no GPU run).

## 4. Scene mood direction (SCENE_MOOD_DIRECTION)
Qwen is asked, per line, for `mood` (from the template's allowed list), `shot`, `space` (where captions/charts cover the picture).
Answers are validated against fixed lists; invalid or missing ones fall back to the template default; every line always gets a
look (also when the director call fails). 17 moods exist in the registry with lighting/colour/composition words and a grade.
Tested with a stubbed model reply. Real Qwen output quality: **not measured**.

## 5. Generation profiles (SDXL_GENERATION_PROFILE, SDXL_PARAMETER_BENCHMARK)
Profiles draft 12/5.5/512x896, balanced 20/6.5/768x1344 (= previous settings), high 28/6.5/832x1472, clamped to hard limits
(steps 8-40, guidance 4-9, size 512-896 x 896-1536, multiples of 64). Unknown quality words fall back to balanced.
**Benchmark not run**: draft and high are unbenchmarked candidates; nothing is claimed about their speed or quality, and
balanced remains the default.

## 6. Image quality validation (IMAGE_QUALITY_VALIDATION)
`check_pictures`: missing/corrupt file, aspect ratio, too dark/bright, flat contrast, highlight/shadow clipping, oversaturation,
blur (edge variance), near-duplicate neighbouring backgrounds. Failing pictures are repainted once with another seed and a plainer
prompt, then re-checked; results go into the bundle (`imageChecks`). Unit-tested on synthetic images. These are technical checks
only; they cannot tell whether a picture shows the right thing. Thresholds were set by hand and **not calibrated on real SDXL output**.

## 7. Composition (IMAGE_COMPOSITION)
The prompt asks for empty space in the director's chosen region and forbids text, numbers, formulas and chart labels in the
picture (negative prompt). Not verified on real images.

## 8. Continuity (CHARACTER_AND_ASSET_CONTINUITY)
Unchanged from before (shared setting text, seeds). Seed alone does not guarantee identity; no new continuity mechanism was built.

## 9. Browser colour grading and parity (BROWSER_COLOR_GRADING, PREVIEW_EXPORT_VISUAL_PARITY)
`look.js`: per-pixel brightness, contrast, saturation, temperature (LUT) and a vignette; bounded by hard limits; neutral grade
does nothing; eased between lines over the first 0.5 s; applied to the picture and characters only, never to charts or captions.
The server clamps grades more tightly for domains whose colours carry meaning (`protect`). Unit tests cover bounds, direction,
determinism. The graded fixture frames were exported to real WebM (all fixtures carry grades from the Python code,
`tests/creative-studio/fixture_looks.py`). Fixture backgrounds are flat colours, so the effect of grading on real pictures was
**not inspected**, and a pixel-for-pixel preview vs export comparison was **not run** (both call the same `renderFrame`).
Cost of grading per frame was not measured.

## 10. UI controls
Image quality, scene mood (automatic/off), mood strength; shown only when a style is chosen; sent as validated words;
en/es/da strings (197 phrases pass the completeness test). Not reviewed by native speakers.

## 11. Performance (IMAGE_GENERATION_PERFORMANCE)
Not measured on GPU. Script-side checks (`validate_story`) take ~1 ms per case; image metrics on a 192x336 downscale are cheap
but untimed on real images.

## 12. Before/after image quality (BEFORE_AFTER_IMAGE_QUALITY)
The four-stage SDXL comparison (fixed style, template, scene, graded) **could not be produced** without a GPU run. What exists:
before/after frames of the five primitives (`frames/before-after.png`) and 48 exported fixture videos.

## 13. Remaining visual generation gaps (REMAINING_VISUAL_GENERATION_GAPS)
- No real SDXL image was generated with any new prompt, mood, profile or check.
- Profiles, thresholds and moods untuned; no seed-continuity work; no upscaler review.
- Several charts use the top ~60% of the frame and leave empty space below; the legacy flow/cycle/compare scenes keep the
  original yellow, heavy-stroke look; the line chart's "$2,000.00" end label still touches the simple line.
- Medical/financial colour protection is a bound on grading, not a proof that SDXL draws such colours correctly.
