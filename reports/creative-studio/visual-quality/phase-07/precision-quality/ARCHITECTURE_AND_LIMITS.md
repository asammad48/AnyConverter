# Architecture and limits

- `StudioPuppet.wingGeometry` produces the start, Bezier control, endpoint and visible endpoint used by the same canvas draw. The scene resolver uses that endpoint for verification. The wing length remains bounded in rig coordinates. There is no physics simulation.
- Scenes with fitted aspect hold their authored stage geometry within the available space. Unfitted scenes preserve their earlier responsive behavior.
- Diagnostics approximate drawn extents with projected bounding boxes and check visible line segments with a stroke margin. They can conservatively flag intentional overlaps or whitespace within a box. The JSON `overlap` flag opts the relevant object or relationship out. The reports do not establish general collision-free layout or perform automatic reflow.
- The renderer preserves the established archive fields, atlas, SVG decoding, raster budgets, generated audio and canonical evaluation. JSON scene authoring remains manual.
- Phone-scale review uses reduced screenshots and crops. This run does not include physical-device assessment or by-ear listening.
