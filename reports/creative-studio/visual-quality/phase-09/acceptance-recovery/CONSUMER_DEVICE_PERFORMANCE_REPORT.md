# Cloud VM performance and consumer-device gap

The Cloud VM exposed an AMD EPYC 9V74 host CPU under a two-vCPU cgroup quota and an 8 GiB memory limit. Concurrent export and browser tests caused two observed cgroup OOM kills. After bounding queues, a Phase 06 landscape export reported 7,236 ms and sampled 884,980 KiB peak Chromium process-tree RSS. One isolated solar browser session measured about 27,451 ms landscape, 8,197 ms portrait and 7,764 ms square including the download. Startup, contention and warm browser state affect those numbers.

The automated queue test exercises synthetic encoder delay, rejection, cancellation and reuse. The absolute durations are Cloud VM observations. Physical consumer hardware, end-to-end dropped-frame measurement and complete long-project soak remain open. [Historical recovery measurements](regression/historical-editor-recovery.log) · [Solar timings](regression/browser-authoring.json) · [Dense route timings](performance/dense-diagram-routing.json)
