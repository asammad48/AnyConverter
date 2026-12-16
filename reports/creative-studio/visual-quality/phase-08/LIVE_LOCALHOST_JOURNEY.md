# Live localhost production journey

The real editor at `/creative-studio/` was operated with Playwright against localhost. Visible controls created a five-step process, edited every label, added and removed a step, reordered reveal timing, changed a relationship, selected flowchart/vertical/technical presentation, and created a chart with title, categories, negative values, units, range, source and classification.

The same visible controls authored six solar shots. The editor exported three complete 50-second films and saved matching `.acstudio` projects. Captions are stored in gallery shot data. The instrumental track is stored in the project audio timeline.

Evidence:

- `production/solar-16x9-editor.png`
- `production/solar-9x16-editor.png`
- `production/solar-1x1-editor.png`
- `production/browser-authoring.json`
- `browsers/matrix.json`
- `tests/creative-studio/test_phase08_editor_integration.js`

The editor integration test reports 17 assertions and zero page errors.
