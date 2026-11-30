# Production localhost journey

The editor ran at `http://localhost:3000/creative-studio/`. Chromium drove the page and its production controls. The trace covers filter, keyboard navigation, insertion, copy edits, media replacement, reordering, duration, archiving and export. The browser harness uses the timeline input’s normal event path for reproducible frame positions. [Playwright trace](evidence/localhost-trace.zip) · [Step log](evidence/journey.json) · [Reproduction script](localhost-journey.js)

1. Opened Shot Gallery and filtered to **Proof**. Used the arrow keys and Home to move between cards and Escape to close. The opener regained focus. Opened the gallery again and placed Title Hero with Enter. [Gallery still](evidence/gallery-filter.png)
2. Created **From CSV to JSON** and changed the kicker, title and caption. Changed the hero duration from 120 to 150 frames. Added the Feature Stack and changed title and both feature points. Replaced its illustration through the local file control. [Before replacement](evidence/feature-before-replacement.png) · [After replacement](evidence/feature-after-replacement.png)
3. Inserted Process and used the shot move-up button to move it from third to second. Edited the process stages, both transformation labels and the Statistic using separate **Value** (`24`), **Unit** (`inventory records`) and **Source** (`Source: 24-row demonstration file`) controls.
4. Edited the parrot reaction and adjusted character scale. Edited the suspense scene, changed prop position and replaced its prop with the locally authored `item_id` card. Enabled both timed cues and instrumental backing. Edited Final CTA to **Your JSON is ready** and **Download JSON**. [Editor still](evidence/production-editor.png)
5. Saved the archive and exported the movie. Opened the archive in a fresh browser context, edited the statistic, saved a revised archive and re-exported. [Movie](evidence/product-explainer.webm) · [Archive roundtrip](REOPEN_EDIT_REEXPORT.md)

| Start | Shot | Duration |
|---:|---|---:|
| 0 s | Title hero | 5 s |
| 5 s | Process | 6 s |
| 11 s | Feature stack | 6 s |
| 17 s | Before / after | 5 s |
| 22 s | Statistic | 5 s |
| 27 s | Facial reaction | 4 s |
| 31 s | Shadow reveal | 5 s |
| 36 s | Final CTA | 4 s |

The gallery search, insertion and statistic controls were checked on EN, ES and DA routes. A 375 × 812 touch-emulated Chromium viewport verified the stage toolbar entry, insertion, inspector editing and portrait preview. Firefox and WebKit were attempted and had no installed executables in this environment. [Spanish controls](evidence/locale-es.png) · [Danish controls](evidence/locale-da.png) · [Touch-emulated viewport](evidence/mobile-375.png)

The captured network activity includes site shell fonts and analytics, plus static localhost requests. The editor gallery, replacement files, archive and video used local data. The log contains the exact observed methods, response statuses and console events. [Console and request log](evidence/journey.json)

The statistic refers to an original 24-row inventory fixture. The companion reference JSON contains the same 24 records. [Demo CSV](evidence/sample-inventory.csv) · [Reference JSON](evidence/sample-inventory.json)

The final Chromium run logged zero page errors or browser console warnings/errors. It recorded 1,272 successful localhost resource responses. The only POST endpoint observed was the existing Google Analytics collection endpoint, with 28 responses and 28 aborted entries. No editor upload or media processing endpoint was observed. [Console and request log](evidence/journey.json)
