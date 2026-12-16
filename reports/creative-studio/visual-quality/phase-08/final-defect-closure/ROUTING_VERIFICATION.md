# Supported routing and diagnostics

The version-1 diagram contract remains limited to 32 nodes, 48 edges, eight groups and normalized stage geometry. Auto routes compare the original path with 18 fixed candidates across both axes, with a short exit from a named cardinal anchor. Costs combine painted length, object intersections and conflicts with paths already processed in declared order. Group outlines represent memberships and remain traversable. Group labels participate in collision diagnostics.

This is a bounded heuristic. Shared endpoints are allowed while positive-length collinear overlaps, interior crossings and T-intersections are reported. It cannot find every feasible path, prevent every crossing or guarantee dynamic layout through the entire timeline. Explicit orthogonal and direct routing preserve their authored semantics. Intentional scientific intersections are explicitly marked. The editor's localized **Check diagram layout** action checks the settled frame for the active output aspect, reporting conflicting elements or labels that are too small, crowded or overlong. Authors can change routes or anchors, shorten labels, or split the diagram.

The contract exercises horizontal and vertical crossings in three stage shapes, collinear overlap, shared-point joins, group labels, route labels, captions and a 32-node boundary graph with long localized content. The 12 px editor readability warning threshold concerns rendered pixels. It is not a user-device readability verdict.

[Contract log](verification/contracts.log) · [Archive diagnostic samples](verification/scene-diagnostics.json)
