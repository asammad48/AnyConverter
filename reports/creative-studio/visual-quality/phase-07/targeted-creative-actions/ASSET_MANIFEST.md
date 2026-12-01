# Assets and provenance

- Original reviewed project payloads came from [the creative-closure archives](../creative-closure/ASSET_MANIFEST.md). The inventory in `checks/film-measurements.json` contains original and prepared asset hashes. Original assets present both before and after are compared byte for byte.
- The imported `assets/earth-comparison.png` contains the same coordinates from an original NASA photo and an enlarged crop decoded from `assets/earth-192.jpg`. Downsampling used Lanczos at 192 × 192, and the JPEG was encoded at quality 42. Both panels use the same region and exhibit genuine resolution and compression changes.
- `assets/inventory.csv`, `assets/csv-query-result.json` and `assets/csv-query-results.png` come from the earlier actual CSV Query workflow. Two rows, exact field names, and string quantities are preserved.
- The parrot uses the original local application rig and its original sprites. Library objects, credential paths, particles, bars and markers are procedural scene entities.
- The parrot and library taps use the app's local synthesis. Media feature backing uses the original local theme. No paid audio API, stock recording or external AI media was used.
