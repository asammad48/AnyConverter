# Phase 08 routing recovery

| Register item | Result |
| --- | --- |
| B-01 · P08-D001 | Geometry and diagnostics corrected. The bounded diagram contract remains 32 nodes, 48 relationships and 8 groups. Dense layouts may still require author intervention. |
| B-02 · dense readability | Editor now reports undersized or squeezed group and relationship labels as well as node labels. Qualified low-vision assessment remains open. |

## Reproduction and correction

The previous auto router considered 18 fixed lanes. Cards blocking all fixed lanes could strand a clear intermediate channel. The added regression positions the clear channel between normalized Y values .277 and .313. It failed on the frozen implementation. The corrected canonical router tests intervals between padded obstacle bounds when its original lanes are blocked. Clearance uses resolved scale, rotation and stroke weight. Obstacle clearance ranks ahead of distance and conflict count. Direct and explicitly orthogonal paths keep their authored geometry. Shared endpoints are allowed and overlapping route interiors are reported.

The old editor inspected the final frame. A moving card can cross a link at frame 3 with the final frame clear. The regression checks the actual per-frame diagnostic iterator, including elimination of equivalent static tail frames. **Check diagram layout** scans the shot, reports the first affected frame for each unique issue, and offers route, anchor, label and decomposition fixes. Intentional overlaps remain exempt under the existing authoring flag. Scan work yields to the browser. The button retains keyboard focus and the localized live status announces completion. The output identifies each parallel relationship by its position in the editor when the endpoints would otherwise be ambiguous.

## Verification and limits

- [Routing and scene contracts](../regression/routing-primitives.log) and [diagram and chart contracts](../regression/diagram-chart-contract.log).
- [Chromium production editor check](../browser-testing/routing/diagram-layout-check.json), from the live editor. The authoring test exercises diagram and chart editing, keyboard activation and focus retention, archive download and fresh-context reopening.
- [Cloud VM dense timings and findings](../performance/dense-diagram-routing.json) with [reproduction script](../regression/measure-routing.cjs). The 32-node, 48-edge adversarial graph was scanned at all 150 frames in landscape, portrait and square. The fixture intentionally has many residual conflicts. The per-frame findings and timings are diagnostic observations, and do not certify dense interactive playback or consumer hardware.

This remains bounded orthogonal candidate search, with conservative rectangular obstacle geometry. A route may require more turns than the available candidates. It does not guarantee planarity, temporal routing continuity or automatic readable decomposition. Inspect the list in the editor and resolve supported conflicts before export. Layout detection concerns the active output aspect. Qualifications for independent accessibility and audiovisual review remain in the consolidated recovery register.
