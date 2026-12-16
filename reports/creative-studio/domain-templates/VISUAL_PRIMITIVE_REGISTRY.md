# Visual primitive registry

Rendered by `StudioToonOverlays.draw` on the existing canvas. All are pure functions of (data, progress, time): the same inputs give the same draw calls (tested). Frames: `frames/primitive-*.png` (real 1080x1920 canvas output, viewed).

| Type | Status | Notes |
|---|---|---|
| flow, cycle, compare, growth | existing | unchanged |
| counter | new | count-up figures. Values are only accepted if in the source or a calculation |
| line | new | left-to-right line, points labelled. Visual defect found and fixed: last label hit the right edge |
| donut | new | shares as a ring; percentages computed in the browser from the values |
| timeline | new | vertical; dates must occur in the source text |
| equation | new | **plain text steps, not typeset**: `x^2` shows as a caret; no fractions or superscripts |

## Requested but NOT implemented
Pie/area/waterfall/bar variants beyond `growth`, financial tables, org charts, network diagrams, coordinate grids/geometry, real map highlights and route animation, code highlighting, magnified/masked views, split-screen, exploded view, source/evidence cards, kinetic typography, parallax. Templates that name these (e.g. 04B grids, 07B exploded, 08B code, 12A maps, 20C source cards) currently fall back to flow/compare/insert scenes.

## Export determinism
Verified only at the draw-call level and by single-frame renders in Chromium. **No video export was run with the new primitives**, so "works in final export" is unproven.
