# Cross-browser test results

| Browser / device | Status | Evidence |
|---|---|---|
| Chromium 158 desktop | **PASS** | every suite in `evidence/logs/` |
| Chromium emulation: tablet 820 × 1180, mobile 390 × 844, plus QA widths 320, 768, 1280, 1920 | **PASS** (emulation only) | visual matrix 126/126 (7 tabs × EN/ES/DA × light/dark × desktop/tablet/mobile), `evidence/visual/`; QA suite 211/211 |
| Firefox desktop | **BLOCKED** | `BROWSER=firefox` gives `Executable doesn't exist at /opt/pw-browsers/firefox-1543/firefox/firefox`. This environment ships only Chromium and its rules forbid installing other Playwright browsers. |
| WebKit / Safari desktop | **BLOCKED** | `Executable doesn't exist at /opt/pw-browsers/webkit-2359/pw_run.sh` |
| Physical iOS and Android devices | **BLOCKED** | no device attached. Emulation is **not** physical-device verification. |

## Reproducible instructions for the blocked browsers

**Automated, on any machine with Node 18+ and the repository.** Install the browsers:

```bash
npx playwright install firefox webkit
```

Start a static server and leave it running:

```bash
python3 -m http.server 8765
```

In a second terminal, run every browser suite in Firefox:

```bash
for f in e2e_trading_studio e2e_trading_studio_locales e2e_trading_studio_reliability e2e_adversarial_phase01 e2e_qa2_phase01 e2e_twelvedata e2e_live_off_default e2e_gold_xauusd; do BROWSER=firefox BASE_URL=http://127.0.0.1:8765 node tests/trading/$f.js; done
```

Then run the same loop with `BROWSER=webkit`.

Notes:
- `qa_trading_studio.js` and `visual_matrix_phase01.js` launch Chromium; edit `pw.chromium` to `pw.firefox` or `pw.webkit` to run them in another engine.
- Record pass and fail counts per suite in this file.

**Manual, on physical phones (iPhone with Safari, Android with Chrome):**
1. Open `/trading-studio/` and confirm the empty state says live data is switched off.
2. Import `tests/trading/fixtures/synthetic_test_1h.csv` (symbol TESTCSV, currency USD) and confirm the chart and inspector appear.
3. Visit each of the 7 tabs. Check that nothing overflows horizontally and that every control is reachable and at least 24 px.
4. Chart: drag and tap to read values; confirm the readout shows UTC time and OHLC.
5. Backtest: fill fee 10, slippage 5, capital 10000, size 100. Choose Assumption and run; confirm "Ledger reconciles".
6. Data tab: export, erase, then restore the file; confirm the TESTCSV watchlist entry returns.
7. Repeat steps 1–3 on `/es/trading-studio/` and `/da/trading-studio/`, and in dark mode.
8. Record the device, OS, browser version, pass or fail per step, and screenshots.
