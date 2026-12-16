# Architecture review

The reviewed implementation for this evidence is [`6e4eb8c5`](https://github.com/asammad48/AnyConverter/commit/6e4eb8c508c045fea1a479ab19f0154f6a19907a). The canonical path is `StudioShotComposition` → `StudioSceneActions` and `StudioChartComponents` → the existing preview/export canvas. The editor validates declarative JSON and saves it under the shot's gallery data. The project archive carries that same data through offline recovery. The runtime takes no executable scene instructions or new external dependencies.

## Public interfaces and limits

| Module | Interfaces and model |
| --- | --- |
| [Scene actions](../../../../../assets/js/creative-studio/visual/shot-components/scene-actions.js) | `validate(scene, slots, shotFrames)`, `resolve(scene, frame, aspect)`, `stageBox`, `anchor`, `pathFor`, `projection`, `diagnostics`, and `paint(ctx, scene, box, frame, palette, media, reduced)`. Version 1. Up to 60 objects, 60 links, 24 keys per object and eight two-bone rigs. Parent references must point to earlier objects with bounded nesting. Coordinates, scales and animation fields are bounded. |
| [Diagram layout](../../../../../assets/js/creative-studio/visual/diagram-layout.js) | `validation`, `layout(model, aspect)`, and `toScene(model, aspect, durationFrames)`. Up to 32 nodes, 48 edges and eight groups. Validated named references produce shared scene-action objects and links. |
| [Chart components](../../../../../assets/js/creative-studio/visual/chart-components.js) | `validation`, `geometry(model, width, height)`, `fitText`, and `paint`. Up to six series and 60 observations per series. Finite bounded domains, ordered numeric x and explicit nulls. Bar and area charts whose domain excludes zero require a disclosure. |
| [Editor](../../../../../assets/js/creative-studio/visual/shot-gallery.js) and [compositor](../../../../../assets/js/creative-studio/visual/shot-composition.js) | The editor validates and stores authored models. The compositor resolves the current shot and aspect and uses the same scene evaluation for preview and export. Legacy scenes retain their default transform and stage behavior when the optional fields are absent. |

| Primitive | Serialized parameters, validation and rendering | Reuse |
| --- | --- | --- |
| Vector layers | `geometry.points` contains 2–32 bounded normalized points. Optional `fill` closes polygons of at least three points. `weight` is 0.5–4. Parent transforms and keyframes move the resulting stroke or fill. | Solar panel, cell cross-section, induction winding, mechanical assembly |
| Connections and particle flow | Existing endpoint IDs and named anchors, direct/orthogonal/auto routing, optional `arrow`, `foreground`, `weight` and `flow:{count,period}`. Up to 12 particles per link, 12–300 frame period. Particles advance by route length and settle in reduced motion. Auto routing evaluates a bounded candidate set. | Solar circuits, pulmonary and systemic circulation, computer network, induction |
| Waveform | `cycles` 0.25–8, `amplitude` 0–0.5, bounded signed `offset`, integer `start` and `end`. Combined amplitude and offset must fit the plot. The waveform samples a fixed 96 intervals. | Editable inverter DC and AC graphics |
| Lighting and shadows | `light.geometry.falloff` 0.1–1. The renderer paints a local radial gradient. Shadows use authored polygon geometry and ordinary keys. | The Last Light |
| Articulation | Each `rigs` entry supplies distinct `root`, `joint`, `tip` IDs, `upper` and `lower` lengths 0.02–0.8 and `bend` ±1. Adjusted joints/tips are unique. The solver preserves lengths and clamps unreachable targets. | The Last Light |
| Callouts and counters | Callouts reference a non-callout target and carry label text. The resolver checks four lanes and falls back deterministically. Counters use bounded integer `from` and `to`, a frame interval and optional suffix. | Pump gasket leader and parts count |
| Responsive stage and focus | Optional `stageMode:'illustration'`, `responsive.portrait`/ `responsive.square` overrides for `x,y,w,h`, and shared camera targeting with scale 1–2. The actual output aspect selects overrides. | Portrait circuit, inverter and distribution. Camera move in The Last Light. |
| Accessible chart cues | Six distinct noncolor patterns and associated line markers, explicit missing-observation marks and height-preserving opacity transitions. Measured text shortening and legend preserve geometry. | Financial example and pinned solar chart |

## Authored data and review limits

[Scientific compositions](../../../../../tests/creative-studio/phase08-scientific-scenes.js) and [unrelated examples](../../../../../tests/creative-studio/phase08-creative-examples.js) contain the subject-specific coordinates, captions, chart data and timing. The [production driver](../../../../../tests/creative-studio/phase08_creative_examples_production.js) applies them through the existing Scene actions editor or diagram/chart controls. Each film has a separately retrievable editable archive. The core primitive dispatch uses generic kinds such as vector, waveform and light. It has no topic-specific render dispatch for the six examples.

The model bounds limit work per frame. The benchmark records Cloud timings and sampled memory, with no fleet-wide performance claim. The [traceability matrix](REQUIREMENT_TRACEABILITY_MATRIX.md) preserves limitations on routing, collision coverage, scientific validation, responsive design and accessibility. [Benchmarks](PERFORMANCE_BENCHMARKS.md) · [Primitive reuse](PRIMITIVE_REUSE_MATRIX.md)
