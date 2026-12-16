# Generalisation workflow audit

| Workflow | Input supplied | Editor role | Limit |
|---|---|---|---|
| Manually constructed projects | Existing editable timelines, reviewed assets and authored scene contracts for the eight projects | Validates the contract, evaluates motion, computes group transforms and outputs the result | A human supplied story and trajectories. |
| Procedural scene starter | The Load example control with no custom scene data | Creates two objects with a timed relationship and a fade | The starter illustrates the contract. It does not infer a story. |
| Data-driven scene on an unused topic | Three rainwater-tank readings and a common capacity of 100 L. Labels and layout were authored. | Computes each visible bar from its value and bound; interpolates opacity | The editor does not source or independently validate the measurements. |
| Keyword-based recommendations | An unfamiliar neighborhood seed-swap schedule and a separate centipede brief | Uses the existing local term matcher to recommend procedural asset types or show no match | It cannot reason about an unrelated natural-history concept. Author manually or import relevant artwork. |
| Automatically planned storyboard | Outside the exercised workflow | No claim of automatic planning | This evidence does not establish prompt-to-video support. |
| Optional external AI-assisted generation | No provider or credentials supplied | None used | Independent from the offline scene-action route. |

The browser-driven production flow and exact test inputs are recorded in [generalisation.json](checks/generalisation.json). The rainwater film and project are in [exports/](exports/).
