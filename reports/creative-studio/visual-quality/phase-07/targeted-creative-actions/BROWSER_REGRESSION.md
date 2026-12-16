# Browser and regression tests

- [Scene-action browser matrix](checks/browsers-actions.json). Chromium, Firefox and WebKit reopened the new parrot archive offline on the English, Spanish and Danish editors respectively. Each recovered the authored cue and exported a short WebM.
- [Cold offline scene recovery](checks/offline-actions.json). A persistent Chromium profile cached the editor, restarted without network, reopened the revised password archive, verified its original SVG hash and exported two seconds.
- [Native-resolution SVG samples](checks/after-result.json) and [vector probes](checks/vector-probes.json). The isolated SVG regression used the original vector fixture and time-boxed native WebM render samples through 2160p after the longer concurrent run timed out.
- [Legacy behavior](checks/legacy-source-regression.json), [typography](checks/typography-regression.json), [Node regressions](checks/node.log), [raster budget](checks/import-budget.json) and [rights pipeline](checks/rights.log). The 34 pinned-source preview samples and five archive recovery frames matched.
- [Reconstructed Phase 06 browser matrix](phase06/checks/browsers-phase06.json). The pinned enhanced renderer reopened its reconstruction offline and exported a short WebM on all three tested engines.

Full closure films were exported in Chromium and decoded for duration, sampled RGB parity, audio and contact evidence. RGB comparison uses the established full-range BT.709 normalization and thresholds of 3 mean and 10 p95. The parrot tap is authored at sample 60800 and the library tap at 297600. The decoded short browser exports place the parrot tap within nine samples of its authored start. The authored password silent track remains silent. No by-ear, physical-device or narration checks were performed.

Parallel full-length tests first hit runner timeout or memory limits. Long-form collection and the focused tests were serialized for the retries.

The comprehensive Phase 06 gallery integration returned success after a serialized retry on the final Phase 07 source. Its Chromium character, archive and six transition checks passed. Chromium, Firefox and WebKit authored and reopened the media fixtures and exported WebM. [Browser matrix](checks/browser-compatibility.json) · [Mixed transitions](checks/mixed-transitions.json) · [Rig recovery](checks/rig-identity.json)

The calibrated RGB tolerance passed on 12 full-film samples, eight fresh-session samples of active scene changes, and eight Phase 06 reconstruction samples. Active-scene samples cover the portrait controls zoom and matched crops, latch attempt/rotation/lift, library tap response, and inflation count draw. [Active-scene parity](checks/action-parity.json) · [Phase 06 parity and stream data](phase06/checks/video.json)
