# Accessibility verification

## Automated tests: PASS (machine checks only)

| Check | Result | Evidence |
|---|---|---|
| axe-core WCAG 2.2 AA, every tab, light and dark | 0 violations in the workspace | `qa_trading_studio.js` 211/211, `evidence/logs/qa_trading_studio.log` |
| Target size ≥ 24 × 24 px, controls inside the panel, no horizontal overflow | 126/126 combinations | `visual_matrix_phase01.js` |
| Keyboard: tab order, arrow keys on tabs and chart, Home and End on chart | pass | QA suite, `e2e_trading_studio.js` |
| Accessible names, live regions, chart accessible name | pass | QA suite |
| Site S20 A11y suite (all site pages) | 8/8 | `run_all_tests-branch.log` |

## Manual acceptance: NOT DONE (BLOCKED)

No person has used the workspace with:
- a screen reader (NVDA or JAWS on Windows, VoiceOver on macOS and iOS, TalkBack on Android);
- screen magnification or voice control.

This headless environment has no assistive technology. Automated checks cannot establish that reading order, announcements, tables and the rule builder make sense when heard.

### Manual screen-reader workflow (to run and record)

1. **Land on the page:** the heading, the disclaimer and the empty state ("Live market data is switched off…") are announced.
2. **Import a CSV:** the dialog announces its title; every field has a label; errors are announced (`role=alert`).
3. **Chart:** focus it; arrow keys announce date, OHLC and volume in the live region.
4. **Tabs:** arrow keys move between tabs; each panel's first heading is reachable.
5. **Backtest:** the rule builder's selects announce their purpose ("Left value type", "Indicator", "Comparison"); results are announced; tables have headers.
6. **Time machine:** "Nothing to verify…" or the check result is announced; mode select labelled.
7. **Journal:** key entry, rate entry and reconcile results are announced.
8. **Spanish and Danish pages:** the language is announced correctly (`lang` attribute).

**Record:** the assistive technology and version, the browser, pass or fail per step, and quotes of what was announced.
