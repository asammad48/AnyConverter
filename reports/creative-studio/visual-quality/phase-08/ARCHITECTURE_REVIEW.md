# Architecture review

`StudioDiagramLayout` and `StudioChartComponents` are pure validation/geometry services. Gallery shots retain the authoritative model. `StudioShotComposition` invokes them inside the existing canonical preview/export frame path. Diagram geometry is converted into existing scene-action objects and links; chart painting occurs inside the same composition canvas and frame clock.

Limits are enforced at 32 nodes, 48 edges, 8 groups, 6 chart series and 60 samples. IDs, references, finite values, ranges, sources, missing values and nonzero bar baselines are validated. Unknown schema versions and keys fail closed. Layout has no unbounded iteration.

No backend, cloud proxy, paid AI, Remotion runtime, arbitrary JavaScript, duplicate renderer, duplicate asset registry or new production dependency was introduced.
