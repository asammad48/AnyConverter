# Live production editor journey

The test opens the real `/creative-studio/` page on the localhost static server. It inserts gallery shots and uses visible controls to write the diagram and chart models. It alters labels, order, group assignment, route, anchors, styles, axis, units, dataset source and values. It then authors the six solar scenes, sets duration through the timeline field, enables backing audio and uses the standard save and export buttons at all three aspects.

The earlier screenshot showed the denominator 1,350 because the label was last drawn before the chart shot's duration changed from 150 to 300 frames. The archived model already scheduled 1,500. The corrected scenario checks the denominator immediately after the duration edit without seeking.

[Editor checks](editor/results.json) · [Two-shot duration regression](editor/timeline.json) · [6-shot live timeline screenshot](editor/solar-final-timeline.png) · [Production authoring model](production/solar-authoring-model.json) · [Optional Playwright trace](production/localhost-trace.zip)

The optional trace retains local user actions and local resources. Off-origin network entries and cookie or authorization headers were removed from the review trace. A host/method summary records the normal page-shell font and analytics requests, including two analytics POSTs. The editor media paths in this workflow were local. [Network summary](production/network-summary.json)
