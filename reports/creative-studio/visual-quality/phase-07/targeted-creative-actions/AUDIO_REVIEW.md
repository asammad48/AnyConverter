# Audio review measurements

| Film | Authored intent | Export measurement |
|---|---|---|
| Password safety | Silent edition, explicitly identified in its first caption | No active decoded audio samples above the test threshold |
| Parrot | Short local tap at frame 38 during the unsuccessful reach | Authored sample 60800, decoded activity at sample 60809, approximately −9.25 dBFS peak |
| Empty library | Short local tap at frame 37 of shot two, followed by a light dim and then a camera push | Authored sample 297600, decoded activity at 297609, approximately −9.23 dBFS peak |
| Media demonstration | Local backing music during the walkthrough | Approximately −7.60 dBFS peak. The inherited reaction chirp was removed from the replaced comparison shot. |
| Phase 06 reconstruction | Existing backing, chirp and reveal cue | 40-second video, 40.0135 seconds of decoded audio, approximately −5.74 dBFS peak |

The Chromium, Firefox and WebKit parrot samples agree within one decoded sample at the 0.004 absolute-amplitude threshold used by the check. Decoded mono peaks stayed below clipping. The browser sample files can contain slight codec padding. There is no narration in the eight revised films. Listening quality still needs independent assessment. [Film timings and levels](checks/film-measurements.json) · [Browser audio](checks/browser-audio.json)
