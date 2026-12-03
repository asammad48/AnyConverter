# Preview/export parity

The harness reopens each final production archive independently, seeks six canonical frames through the timeline and compares each canvas PNG with the corresponding decoded WebM frame after full-range BT.709 normalization. The configured thresholds are mean absolute channel difference no more than 3 and 95th percentile no more than 10. Numeric results and paired native PNGs are available individually.

[Measurements](parity/results.json) · [Paired images](parity/) · [Run log](verification/parity.log)
