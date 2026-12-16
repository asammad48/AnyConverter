# Chart data and geometry

| Year | World solar electricity generation (TWh) |
| --- | ---: |
| 2021 | 1053.99 |
| 2022 | 1333.12 |
| 2023 | 1664.14 |
| 2024 | 2142.65 |
| 2025 | 2778.64 |

The solar chart uses numeric years with a 0–3000 TWh vertical domain. The contract case at x = 1, 2, 9 checks the one-eighth position of the middle point. Missing points carry null and receive no mark. Line and area segments split at missing observations, and area boundaries close to the baseline at the run's own endpoints. The revenue example places −8 below zero, leaves the Q3 cash-flow observation absent and draws a second, patterned series. A positive-only or negative-only truncated bar range requires a disclosure.

[Pinned five-row dataset](data/solar-world-2021-2025.csv) · [Solar settled numeric chart](native/solar-16x9/frame-1450.png) · [Revenue evidence](native/revenue-expenses/frame-0239.png) · [Exact coordinates](visual-diagnostics.json)

A separate editor journey set x to 0, 1, 4, 6 and 9 with values 5, 24, missing, −8 and 18. Both the line and area views leave a visible gap at x = 4. The two contiguous runs are [0, 1] and [3, 4] by observation index. [Line preview](alternate-styles/line-gaps.png) · [Area preview](alternate-styles/area-gaps.png) · [Editable project](alternate-styles/diagram-styles-area-gaps.acstudio) · [Exact observations and plotted positions](alternate-styles/results.json)
