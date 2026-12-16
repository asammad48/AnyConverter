# Browser verification

| Workflow | Chromium 156 | Firefox 157 | WebKit 27.2 |
| --- | --- | --- | --- |
| Authoring, archive recovery offline, frame-accurate VP8 export | Passed EN and DA | Passed ES | Passed DA |
| Localized gallery and merge option at 1440×1000, 768×1024 and 375×812 | 9/9 | 9/9 | 9/9 |

The 27 viewport cases cover the cross-product of all three languages, viewport sizes and engines. They exercise the browser's real gallery and diagram controls. They do not cover every editor screen or every archive at every combination.

WebKit now runs in the same Cloud session without the large Docker image. The test unpacked the needed Debian packages to a temporary directory and passed that library directory to a local WPE launcher. Host packages were not installed. Firefox settings were scoped to the browser test. The engine's WebM evidence is a short native export. The three production masters were exported in Chromium.

[Native browser workflow matrix](browsers-final/matrix.json) · [Per-viewport results](verification/browser-viewports.json) · [Isolated WebKit runner](WEBKIT_RUNNER.md)
