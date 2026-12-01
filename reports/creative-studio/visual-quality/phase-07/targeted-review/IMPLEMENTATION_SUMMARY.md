# Implementation summary

Phase 07 adds a six-tab Assets tray, a 25-component offline catalog, two checked first-party backgrounds, one curated Iconify provider adapter and private local upload. Stable, declarative procedural bindings stay inside the existing scene nodes. The renderer shares the gallery geometry, motion, captions and timing for preview and export.

Selected bytes are verified, decoded and stored by SHA-256. The IndexedDB cache has an in-memory fallback, a measured usage display, reduced thumbnails and explicit cleanup. Rights decisions, source attribution and credit export travel with the portable project. Timing, focal crop and treatment survive a successful media replacement.

The source candidate is a local commit on the published Phase 07 implementation. [Source diff](source.diff) · [Capability matrix](ASSET_FACTORY_CAPABILITY_MATRIX.md)

The offline setup control is opt-in and scoped to the current studio locale. It caches the editor shell and bundled resources. Third-party requests and project media stay outside this shell cache.

The targeted publication, asset compatibility, localization and offline-update fixes are summarized with fresh evidence. [Targeted corrections](TARGETED_CORRECTIONS.md) · [Diff from reviewed remote](targeted-source.diff)
