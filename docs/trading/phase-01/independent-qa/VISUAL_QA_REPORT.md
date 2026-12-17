# Visual QA report

## Matrix

`tests/trading/visual_matrix_phase01.js` loads the workspace with the synthetic CSV fixture and the journal fixture, then opens every tab in every combination. The Time machine is checked in assumption mode so its full content renders.

| Dimension | Values |
|---|---|
| Tabs (7) | Indicator matrix, Time machine, News & events, Journal, Risk, Backtest, Data & sources |
| Languages (3) | English `/trading-studio/`, Spanish `/es/trading-studio/`, Danish `/da/trading-studio/` |
| Themes (2) | light, dark (`prefers-color-scheme`) |
| Sizes (3) | desktop 1440 × 1000, tablet 820 × 1180, mobile 390 × 844 |

126 combinations. Each is checked for:

1. No horizontal page overflow (≤ 1 px).
2. No control, note or paragraph sticking out of the tab panel. Tables, which scroll inside their own containers, are excluded.
3. No visible interactive target smaller than 24 × 24 px (WCAG 2.2 2.5.8). File inputs are excluded because they are visually hidden behind a full-size label button.
4. No page errors.

**Result: 126 / 126 pass.** Per-combination results: `evidence/visual/visual-matrix.csv`.

The QA suite adds an axe-core WCAG 2.2 AA scan of every tab in light and dark (211 / 211), plus screenshots at 320, 390, 768, 1280 and 1920 px in `docs/trading/phase-01/evidence/qa/`.

## Screenshots kept

The 49 JPEGs in `evidence/visual/`, named `<lang>-<theme>-<size>-<tab>.jpg`, cover:
- English, all tabs, desktop and mobile, light and dark.
- Spanish and Danish, all tabs, mobile, light.
- Time machine at tablet size in every language and theme.

The other combinations were checked by the script but not stored, to keep the repository small.

Defect-specific screenshots are in `evidence/screenshots/`: `D-01-time-machine-modes.png` and `D-23-rule-builder.png`.

## Findings during this cycle and fixes

| Finding | Fix |
|---|---|
| New export checkboxes were 13 × 13 px (axe `target-size`, light and dark) | Checkboxes in the workspace and import dialog are 24 × 24 px |
| Mode select labels were cut off at form-column width | Shorter labels ("Strict (known availability)", "Assumption (at bar close)") plus an explanatory line under the select |
| As-of date-time field truncated the minutes | Minimum width 15em |
| Spanish/Danish "New paper order · …" header shown in English | Fragment translation added |
| Rule preview (JSON) would be altered by the translation layer | Marked `data-notr`, so it is never translated |

## Manual review

Representative screenshots were inspected by eye:
- English desktop Journal (light)
- English desktop Time machine in assumption mode (dark)
- English mobile Backtest rule builder (dark)
- Spanish mobile Journal (light)

**Mobile rule builder.** Each condition stacks its selects vertically. This is long but readable and keyboard-operable.

**Not verified:** Firefox, Safari/WebKit, physical devices and screen readers (see `TEST_RESULTS.md`).
