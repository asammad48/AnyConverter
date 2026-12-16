# Evidence index

| Item | Location |
|---|---|
| Registry (generated, schema 2) | `assets/js/creative-studio/toon/templates.json`, `TEMPLATE_REGISTRY.md` |
| Generators / data | `scripts/build-template-registry.js`, `scripts/template-visuals.js` |
| Asset library | `assets/js/creative-studio/toon/asset-library.json` |
| Unit tests | `tests/creative-studio/unit/test_domain_templates.js`, `test_template_pick.js`, `test_look.js`, `test_template_checks.py`, `test_visual_direction.py`, `test_validation_benchmark.py`, `test_kaggle_topic_proxy.js` |
| Test output | `logs/test-run.txt` |
| Validation benchmark (constructed cases) | `logs/validation-benchmark.json`, `SCRIPT_VALIDATION_REPORT.md` |
| Before/after primitive frames | `frames/before-after.png`, `frames/primitive-*.png` (before), `frames/after-*.png` |
| 48 fixture export reports and contact sheets | `fixtures/<id>.json`, `fixtures/<id>-sheet.png`, summary `ALL_60_TEMPLATE_TEST_RESULTS.md` |
| Fixture videos (WebM, 565 MB, not committed) | `output/template-fixtures/<id>.webm` (git-ignored; owner may request upload to artifact storage) |
| Fixture/export drivers | `tests/creative-studio/template_fixtures.js`, `test_template_fixture_export.js`, `fixture_looks.py` |
| Worker candidate | `WORKER_DEPLOYMENT_CANDIDATE.md` |
| Visual direction (13 reports consolidated) | `VISUAL_DIRECTION_REPORT.md` |
| Research | `REFERENCE_AND_TEMPLATE_RESEARCH.md` |
| Gaps and status | `REMAINING_TEMPLATE_GAPS.md` |

Not produced: real Kaggle runs, real-AI videos, unseen-topic results, MP4 fixture exports, legacy browser regression run,
SDXL before/after, performance on GPU, native-speaker localization review.
