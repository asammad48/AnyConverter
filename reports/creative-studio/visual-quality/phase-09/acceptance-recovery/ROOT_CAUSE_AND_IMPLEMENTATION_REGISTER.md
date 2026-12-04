# Root cause and implementation register

| Finding | Root cause | Correction and proof |
| --- | --- | --- |
| P07-D002 | Origin cache stored selected bytes in IndexedDB; UI conflated cache availability with eviction protection. | OPFS selected-byte path with IndexedDB fallback, preserved legacy records, and explicit backend display. The browser test covers reload, concurrent access, cleanup, and write failure. |
| SVG definitions | Static SVG validation rejected safe local paint, masking and clipping elements. | Bounded SVG definition and reference validation. Browser import, adversarial rejection, offline reopen and decoded output evidence. |
| P08-D001 | Existing fixed candidate paths missed open gaps and had a static sample that could miss animated conflicts. | Expanded fallback and bounded full-timeline check. Canonical renderer integration, focused tests, and a diagnostic that identifies the first affected frame and item. |
| Chart boundaries | Rounded numeric axis steps collapsed distinct values; zero bars disappeared; missing bars bypassed lane placement. | Distinct representable ticks, visible zero treatments, correct grouped missing placement, and fitted edge labels. Coverage includes signed, decimal, large and missing data. |
| P08-D004 and P08-D012 | Diagram fields and controls lacked localized names or visible focus and reduced-motion state could diverge. | Native names, label text, named options/regions, focus styles and synchronized preview reduction. Browser matrix verifies technical behavior. |
| P08-D006 | The previously authored reach settled at the switch through the shot end. | Last Light now pauses before contact and releases after the light event. A rig test checks the cue, hold, light and release across three aspects. Independent judgement of the film is open. |
| Export queue and cleanup | A single sleep did not cap WebCodecs backlog. A thrown encode operation could bypass resource closure. | Bound video/audio queues; close frame and encoder resources through error, cancel and completion. Deterministic slow-encoder regression exercises all three paths. |
| Historical fixture mutation | The Phase 03 regression overwrote a tracked sample archive during a read-only suite. | Retain in-memory archive assertions and remove the fixture overwrite. Seven tests passed and the sample archive byte diff was empty. |
| P08-D009 | Secondary 2025 value was attributed to a first-party dataset without an exact first-party match. | Use the first-party report dataset for the recovery production and verify the exact plotted values, retaining the historical snapshot separately. |

## Published implementation paths

- `assets/css/creative-studio.css`
- `assets/js/creative-studio/render-adapter.js`
- `assets/js/creative-studio/studio-app.js`
- `assets/js/creative-studio/visual/assets/asset-registry.js`
- `assets/js/creative-studio/visual/assets/asset-tray.js`
- `assets/js/creative-studio/visual/chart-components.js`
- `assets/js/creative-studio/visual/local-media.js`
- `assets/js/creative-studio/visual/motion-editor.js`
- `assets/js/creative-studio/visual/shot-components/scene-actions.js`
- `assets/js/creative-studio/visual/shot-gallery.js`
- `creative-studio/index.html`
- `da/creative-studio/index.html`
- `es/creative-studio/index.html`
