# Regression and recovery results

- The application runtime and test source trees are byte-identical to `a928de016e0b12791e3af6c9fa89cbd88dd723fe`.
- Scene-action precision tests passed drawn character contact in all three aspects, unreachable-contact rejection and collision fixtures.
- Archive-limit tests passed credits round trips and four rejection cases.
- Chromium 156 reopened the landscape archive offline in English and exported a two-second WebM.
- Firefox 157 reopened the portrait archive offline in Spanish and exported a two-second WebM.
- WebKit 27.2 reopened the square archive offline in Danish and exported a two-second WebM. WebKit reported WebCodecs support and no MediaRecorder.
- Each complete film is exactly 40 seconds. The three preview/export samples passed the established RGB tolerance.
- All three complete films reached the end at 1× in Chromium with audio enabled, no waiting events and no browser-reported dropped frames. This is an automated playback result rather than a subjective viewing or listening assessment.
- The three decoded audio streams are byte-identical at 48 kHz. Each measures −19.0 LUFS integrated with a −7.4 dBFS true peak.
- All three archives retain four embedded assets with valid content-addressed hashes. The actual result screenshot hash is unchanged.

The native SVG, raster budget, Phase 07 audio synchronization, Phase 07 offline recovery and wider cross-browser results remain in the published evidence at `707c871f520bad44bc3e323b167f381eb5e5a1ef`. They were not regenerated because the frozen renderer and application sources did not change.
