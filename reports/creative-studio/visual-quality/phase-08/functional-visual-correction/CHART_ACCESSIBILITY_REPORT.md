# Chart accessibility

The exported chart draws units and source, puts signed bars on the correct side of the zero axis, and retains legend labels and series-specific cues. Striped and dotted bars, line dashes and point shapes supplement the color palette. Adaptive category spacing skips labels when the next measured label would overlap. The authoring panel exposes a text description containing observations, units and explicit missing values. Reduced motion presents settled values.

The accessible text is available inside the chart editor. An exported WebM does not expose table semantics to a screen reader. Dense chart labels, pattern discrimination at reduced display sizes, and contrast under every brand palette still require independent testing.

[Patterned chart at native resolution](native/revenue-expenses/frame-0239.png) · [Numeric chart at native portrait resolution](native/solar-9x16/frame-1450.png) · [Accessibility text and coordinates](visual-diagnostics.json)

The early-frame canvas differs when reduced motion is enabled. The reduced view matches the settled area view byte for byte. [Animated early frame](alternate-styles/area-early-motion.png) · [Reduced early frame](alternate-styles/area-early-reduced.png)
