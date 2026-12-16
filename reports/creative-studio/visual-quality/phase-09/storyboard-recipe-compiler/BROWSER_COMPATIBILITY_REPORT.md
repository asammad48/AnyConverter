# Browser compatibility

Nine localhost editor workflows passed on Debian 13 x86-64. Chromium 156.0.8078.79, Firefox 157.0 and Playwright WebKit 27.2 each exercised English at 1440×900, Spanish at 768×1024 and Danish at 375×812. Checks include localized workspace entry, keyboard focus, reduced motion, six thumbnails, shot reorder, compilation, native editing and restoration. Chromium additionally exported WebM, saved native archives and recovered offline. Firefox and WebKit video export were not independently verified. The recorded listener captures uncaught page errors; comprehensive console and encoding telemetry was not captured across the matrix. No native-language certification or physical device measurements were obtained.

[Exact matrix](logs/browser-matrix.json) · [Chromium journey](logs/chromium-journey.json)

The publication audit reran all nine combinations and they passed. The original and publication results are separate files. Chromium additionally ran the visible-controls, cancellation and licensed-media workflows. [Publication matrix](logs/audit-browser-matrix.json)
