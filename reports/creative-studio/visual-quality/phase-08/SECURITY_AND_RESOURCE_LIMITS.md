# Security and resource-limit verification

Phase 08 models accept declarative data only. Validation rejects unknown keys, duplicate IDs, missing targets, unsupported versions/types, nonfinite values, mismatched series lengths, values outside the declared range, undisclosed nonzero bar baselines and excessive nodes/edges/groups/series/samples.

Limits: 32 nodes, 48 edges, 8 groups, 96 characters per node label, 6 chart series and 60 samples per series. Layout traversal is bounded; there is no `eval`, generated script or external procedural request.

Preserved Phase 07 negative tests rejected SVG scripts, event handlers, external references, unsafe markup, oversized raster input, malformed GLB and unsupported codec input. Archive tests rejected traversal, duplicate entry, invalid checksum and decompression-budget cases. Rights tests preserved unknown/NC/ND/share-alike guards.

`test_phase07_import_budget.js` and `test_phase07_video_overlap.js` did not execute because their required external raster/portrait-video fixtures were not supplied in this workspace. This is recorded as a regression-evidence limitation, not a product PASS or product failure. Phase 07’s previously published evidence remains frozen.
