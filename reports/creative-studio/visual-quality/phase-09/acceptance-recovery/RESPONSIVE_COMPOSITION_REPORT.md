# Responsive composition

The solar editor produced independently normalized 16:9, 9:16 and 1:1 renditions. Phase 06 and Phase 07 recovered outputs are identified individually. The viewport check exercises editor widths 1,440, 768 and 375 in EN, ES and DA. The first WebKit sweep found test assertions comparing document width with the Playwright outer width even when the measured document was 6px narrower. The corrected check compares the scrolled width with the root's usable viewport.

[Browser evidence](BROWSER_COMPATIBILITY_REPORT.md) · [Solar sequence sheets](contact-sheets/phase-08/) · [Independent visual assessment](INDEPENDENT_WEIGHTED_SCORECARD.md)
