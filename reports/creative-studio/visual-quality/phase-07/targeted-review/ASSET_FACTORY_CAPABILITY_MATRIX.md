# Asset Factory capability matrix

| Supply tier | Finding and insertion | Archive and offline behavior |
| --- | --- | --- |
| Procedural | 25 versioned visuals across five subject categories. The editor has editable geometry for workflow steps, organization branches, orbit satellites, firewall rows and table columns. | Declarative references render through the gallery layer evaluator. No file or provider request is required for a procedural visual. |
| Curated | Two 640 × 400 original backgrounds. The tray fetches the chosen source from the app origin and checks its SHA-256 before import. | Selected bytes become ordinary project media. An uncached curated file requires access to the app origin. |
| External | Iconify Tabler collection. Search sends a query only. Pagination is requested by the user and safe preview downloads the selected icon only. Import needs explicit rights review. | Validated SVG bytes are embedded and can be drawn from the archive without a provider request. |
| Local | PNG, JPEG, WebP, a restricted SVG subset, MP4, WebM, and static self-contained untextured glTF/GLB posters. | Eligible source bytes are checked at import and recovery. Optional metadata removal saves a separate metadata-free PNG instead of embedding the original. |

Raster and video compatibility varies with the installed browser's native formats and codecs. [Media codecs](MEDIA_CODEC_COMPATIBILITY.md) · [Procedural suggestions](VISUAL_ASSET_HINTS.md) · [Storage](STORAGE_OFFLINE_ROUNDTRIP.md)
