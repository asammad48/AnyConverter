# Browser verification (WP F7, F8, F10)

| Target | Status | Evidence or exact blocker |
|---|---|---|
| Chromium 158 desktop (1440, 1280, 1920) | **PASS** | All suites in `ADVERSARIAL_TEST_RESULTS.md`; live Coinbase 23/23 |
| Chromium mobile and tablet emulation (320, 390, 768, 820) | **PASS** | Visual matrix 126/126; QA suite responsive checks |
| Firefox desktop | **NOT_TESTED: BLOCKED_ENVIRONMENT** | `BROWSER=firefox` fails: `Executable doesn't exist at /opt/pw-browsers/firefox-1543/firefox/firefox` (`evidence/logs/browsers-firefox-webkit-attempt.log`). The environment provides only Chromium, and its rules forbid installing other Playwright browsers here. **Needed:** a machine or environment with Playwright Firefox 1543 (for example `npx playwright install firefox` in a setup script, with `cdn.playwright.dev` allowed). Then run: `BROWSER=firefox BASE_URL=… node tests/trading/e2e_qa2_phase01.js`, and the same for the other suites. |
| WebKit / Safari | **NOT_TESTED: BLOCKED_ENVIRONMENT** | `Executable doesn't exist at /opt/pw-browsers/webkit-2359/pw_run.sh`. Same remedy with `webkit`. Physical Safari needs Apple hardware. |
| Physical iOS and Android devices | **NOT_TESTED** | No devices attached to this session |
| Screen readers (NVDA, JAWS, VoiceOver, TalkBack) | **NOT_TESTED** | No assistive technology available in a headless container |

## Accessibility: automated tests vs manual acceptance (F10)

**Automated tests: PASS.** These are machine checks only:
- axe-core WCAG 2.2 AA scans of every tab, in light and dark themes (QA suite 211/211, 0 not tested);
- a 24 × 24 px minimum target size check in the visual matrix;
- keyboard tab order and arrow-key chart navigation;
- presence of accessible names and `aria-live` regions.

**Manual accessibility acceptance: NOT DONE.** No person has used the workspace with a screen reader, magnifier, voice control or switch access. Axe does not establish that the reading order, live announcements, data tables and the rule builder make sense when heard. That acceptance remains a release prerequisite and is listed in `PRODUCTION_RELEASE_GATE.md`.

## Visual review

Screenshots in `evidence/visual/` (49 JPEGs) and `evidence/screenshots/` were inspected. During this cycle the backtest selects were shortened so their labels fit the form column; the explanations moved to the text below them.
