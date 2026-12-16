# Localization report

- All 60 template names and descriptions and all 20 domain names exist in English, Spanish and Danish in the registry (test asserts non-empty; Spanish name differs from English).
- 14 interface strings added to `strings.js`; `test_toon_strings.js` passes (182 phrases complete in es and da).
- Browser check (Playwright, Chromium): the selector loads 20 groups / 62 options and shows localized labels and notes on `/`, `/es/` and `/da/` with no console errors.
- Spanish and Danish text was written by me and has **not been reviewed by a native speaker**.
- Per-template tooltips and per-template error messages are not separate; the generic notes apply. Videos themselves stay English (Kokoro English only; unchanged).
- The "preview" is a sample frame of the template's main animation with sample data, drawn by the real renderer. It is not a generated video of that template.
