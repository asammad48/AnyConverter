# Repository and inherited Visual Quality regression

Frozen source baseline `e2feb84ab40b651dbb7bfc38e3588fc0e5b8ec23`. The repository runner includes 58 suites. Creative Studio's first 14 numbered unit suites cover the older technical programme. The separate Visual Quality suite and production evidence are required for the similarly numbered creative phases.

The complete retest passed 54/58. The first run with browser and networking permitted passed 53/58. The six inherited Creative Studio gallery buttons had no static accessible names across English, Spanish, and Danish. Adding their localized labels cleared the affected site audit, 8/8 checks. The exact original failure and passing retest are preserved. [Complete retest](regression/repository-regression-final.log) · [Initial complete runner](regression/repository-regression-escalated.log) · [Original S20 failure](regression/test_s20_a11y_keyboard_aria.js.log) · [S20 passing retest](regression/site-a11y-retest.log)

Three repository checks require the ignored, absent root file `TOOL_INVENTORY_AND_COUNTS.json`. `git ls-tree e2feb84a -- TOOL_INVENTORY_AND_COUNTS.json` confirms the input was already absent at the baseline. The checks expect the canonical inventory and its schema. The differently named tracked `TOOL-INVENTORY.json` does not supply that input. [Sitemap](regression/test_sitemap_integrity.js.log) · [S29](regression/test_s29_internal_links_sitemap.js.log) · [S30](regression/test_s30_retrospective_ship.js.log)

The original visual-regression wrapper hardcodes a Windows npm cache in `NODE_PATH`. Running the cached Playwright CLI with a correctly resolved Linux path advanced all 21 cases to browser launch, where the checked-in `channel: 'chrome'` contract requires branded Google Chrome at `/opt/google/chrome/chrome`. System Chromium 156.0.8078.79 is available and used by Studio, but the 21 branded Chrome screenshot comparisons remain unverified. [Wrapper diagnostic](regression/run_visual_regression.js.log) · [Direct CLI diagnostic](regression/visual-direct.log)

The historical enhanced Phase 06 production remains unavailable. The later-renderer corrected responsive candidate and its editable project are documented under the prior acceptance verification package. Current recovery tests can establish regression coverage with that project. Provenance and owner acceptance of its equivalence remain open. [Prior acceptance verification](../../phase-07/final-acceptance-verification/IMPLEMENTATION_SUMMARY.md)

## Reproduction

Serve the repository on localhost for the Studio browser workflows. Run the repository runner from the root to reproduce its 58-suite result.

```sh
node tests/run_all_tests.js
node tests/test_s20_a11y_keyboard_aria.js
node reports/creative-studio/visual-quality/phase-09/acceptance-recovery/regression/historical-editor-reexport.cjs phase06-9x16
python reports/creative-studio/visual-quality/phase-09/acceptance-recovery/regression/inspect-historical-media.py
```

The last two commands create fresh local files under `/tmp/ac-recovery-production`. They open the pinned editable archive through the editor UI, save, export, edit a shot title, save again, restore offline in a fresh Chromium context and re-export. The decode tool checks timeline accuracy and associated media metadata and records frame comparisons. These checks establish technical reproduction. Audiovisual judgment and independent scoring remain separate.

The configured reference screenshot directory, `tests/visual-snapshots/`, is ignored and has no tracked entries at the frozen SHA. A separate check confirmed zero local reference files. A reachable Chrome download therefore could not establish the historical checks without the original screenshots. The recovery leaves the original test and thresholds intact. [Baseline runner diagnostic](regression/visual-direct.log)

## Round 02 finalization

The portable full run again passed 54/58. Branded Chrome 158.0.8127.107 reached each of the 21 screenshot assertions. Every assertion was blocked on its original reference PNG. Snapshot updates were disabled. The canonical inventory is still absent. No original references were generated or overwritten. The three viewport engines each passed nine localized cases. [Original input search](round02/REGRESSION_INPUTS.md) · [Run log](round02/repository-suite.log) · [27 viewport results](round02/viewports.json)
