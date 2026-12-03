# Architecture review

`StudioDiagramLayout` emits a bounded scene description. `StudioShotComposition` passes it to `StudioSceneActions`, which paints through the canonical canvas and existing frame clock. Charts calculate coordinates in `StudioChartComponents` and paint into that same composition canvas. Preview and export evaluate the same project model. The native video adapter, archive format and gated media rights path remain intact.

Older charts default to categorical x, and prior scene actions without route metadata use direct links. Named focus uses existing camera geometry. The correction adds no backend, provider, alternate renderer or browser dependency to production.

[Preview/export comparison](PREVIEW_EXPORT_PARITY.md) · [Archive recovery](REOPEN_EDIT_REEXPORT.md)
