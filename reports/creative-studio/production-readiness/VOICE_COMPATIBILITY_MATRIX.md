# Voice compatibility

Topic Video has one engine: Kokoro 82M, run in the browser. The app exposes six English voices.

| Language | Voices offered | Generated here | Exported into video | Pronunciation reviewed |
|---|---|---|---|---|
| English (US) | af_heart, af_bella, am_michael, am_puck | af_heart, am_michael, am_puck | Yes: WebM/Opus and MP4/AAC | **No. Nobody has listened** |
| English (GB) | bf_emma, bm_george | Not tested | Not tested | No |
| Spanish | none | - | - | - |
| Danish | none | - | - | - |
| Urdu | none | - | - | - |
| All others | none | - | - | - |

Audio was checked only by measurement: a track exists, mean -18 dB, peaks below -1.5 dB, no silence of 3 s or more.

## The decision needed for Spanish, Danish and Urdu

These are candidates from background knowledge. **None was checked against current documentation in this session**, so verify licences and voices before choosing.

| Candidate | Spanish | Danish | Urdu | Concern |
|---|---|---|---|---|
| Piper (ONNX, in browser) | yes | yes | doubtful | Phonemizer is espeak-ng (GPL); per-voice licences differ |
| Meta MMS-TTS | yes | likely | yes | Non-commercial licence (CC BY-NC) |
| Cloud speech service | yes | yes | yes | Paid, and text leaves the device |
| Browser speech synthesis | preview | preview | varies | Cannot be captured into the exported video |

Urdu captions, right-to-left layout and fonts in Topic Video are also not implemented or tested.
