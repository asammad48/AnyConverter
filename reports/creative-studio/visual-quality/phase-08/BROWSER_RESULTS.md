# Browser and localization results

| Engine | Route | Author/edit/validate | Offline reopen | Native export |
| --- | --- | --- | --- | --- |
| Chromium 156 | EN | Pass | Pass | VP8 WebM, frame-accurate |
| Firefox 157 | ES | Pass | Pass | VP8 WebM, frame-accurate |
| Chromium 156 | DA | Pass | Pass | VP8 WebM, frame-accurate |
| WebKit 27.2 binary | DA | Blocked before launch | Not tested | Not tested |

WebKit is blocked by missing host libraries (`libgtk-4`, Graphene, HarfBuzz ICU, Manette, Hyphen and GLESv2). The managed environment has no approved system-package helper. This is not reported as successful preview or export. Exact machine output is in `browsers/matrix.json`.
