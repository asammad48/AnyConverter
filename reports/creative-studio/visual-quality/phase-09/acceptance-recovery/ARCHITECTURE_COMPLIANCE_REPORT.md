# Architecture compliance

The production paths remain static and browser-only. The recovery extends the existing canvas scene evaluator, SVG importer, asset registry, shot controls and WebCodecs adapter. Preview and export continue consuming canonical editable scenes. The diagram check inspects the same canonical route resolver used for drawing. The chart observation table derives its values from the same model as the chart. The local cache adds OPFS for selected bytes while retaining IndexedDB metadata and fallback. Project archives still embed their selected media, independently of the origin cache.

Export queue limits bound pending inputs at eight video and sixteen audio submissions. Closed frames and encoders are handled on error, cancel and completion. The limits govern CPU-memory pressure at queue ingress. Browser-internal buffers and the encoded container still consume memory.

Changes add no backend, paid provider, new dependency or alternate renderer. IndexedDB legacy media and current .acstudio project formats remain supported. [Root cause and implementation](ROOT_CAUSE_AND_IMPLEMENTATION_REGISTER.md)
