# Local performance benchmarks

Hardware was an Intel Xeon Platinum 8370C Cloud VM. This session had a 2-CPU cgroup quota and 8 GiB memory limit. The sampled peak includes the editor, browser, host processes and concurrent locale checks. It is an environment peak rather than a single-process RSS measurement.

| Workload | Measurement |
| --- | --- |
| Full 16:9 export and download | 34.44 s |
| Full 9:16 export and download | 11.88 s |
| Full 1:1 export and download | 12.43 s |
| Median editor initialization over the 27 engine/locale/viewport cases | 2592 ms |
| Earlier full evidence run peak cgroup memory | 4.08 GiB across 127 two-second samples |
| Final parity samples | 18/18, highest mean 2.302, highest p95 6 |

The solar masters each decode to 1,500 frames at 30 fps. Generalization clips and Last Light each decode to 180 frames. The accompanying occupancy measurements count contrasting subject-region pixels at native resolution for the reviewed and corrected projects. Occupancy is contextual evidence about subject scale and density. It is not a quality threshold.

[Hardware](verification/hardware.txt) · [Export timings](production/browser-authoring.json) · [Memory samples](verification/memory-samples.log) · [Locale and viewport readiness](verification/browser-viewports.json) · [Occupancy](verification/occupancy.json) · [Decoded video and signal measurements](media-measurements.json)

Chromium preview responsiveness was measured over 60 deterministic seeks per aspect after 12 warmup seeks. The measurement includes synchronous editor updates and drawing. It excludes later browser presentation.

| Aspect | Median | 95th percentile |
| --- | ---: | ---: |
| 16x9 | 4.3 ms | 8.3 ms |
| 9x16 | 6.4 ms | 27.4 ms |
| 1x1 | 6.0 ms | 24.0 ms |

All solar masters reached 50.00 s at 1× in Chromium. Concurrent playback reported four dropped presentations per master while complete decoding recovered all 1,500 frames. The result is playback telemetry. Independent audible review is pending.

[Seek benchmark](verification/preview-timing.json) · [Normal-speed playback](verification/playback.json)
