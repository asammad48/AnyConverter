# Audiovisual verification

## End-to-end browser playback

All nine masters played from beginning to end at 1× in Chromium's HTML video element, with audio enabled and a running Web Audio analyser. Each reached the final frame interval and fired `ended`. No `waiting` events were recorded. Browser counters reported zero dropped frames for five masters, one to three for three masters, and seven for the square parrot during the initial runs. These counters describe playback in this environment. Independent continuous viewing and by-ear review remain outstanding.

[Playback measurements](checks/playback/) include elapsed time, decoded frame counters, presentation gaps and sample timestamps. [Playback stills](decoded/playback/) were captured during playback. Chronological sampled sequences and dense action strips are indexed separately. The checks confirm that each film runs at normal speed and ends, and that audio reaches the browser graph where expected. They provide limited evidence of presentation quality.

## Visual checks from decoded frames

- The parrot follows the latch through its rotation. The panel and hardware slide together after release. The fixed reveal keeps the opening readable. See [parrot motion](decoded/parrot-1x1-motion.jpg) and [native contact frames](decoded/parrot-native/).
- The library moves from the aisle to the door. Around frame 186 the lamp dims and the camera reacts. Frame 295 carries the door framing into the pause. The environment remains stylized. See [library motion](decoded/library-16x9-motion.jpg).
- The portrait media opening and controls precede the revised comparison. At 360 px wide the frame 220 screenshot still presents the selected PNG and the dimension controls. The close gives a separate action after the comparison. See the [phone-size frame](decoded/media-feature-phone-f220.jpg) and [chronological sequence](decoded/media-feature-9x16-chronological.jpg).
- The 40-second master alternates the real result-table shot with larger editorial reconstructions of the values. The screenshot remains dense, especially in the portrait preview. Kea enters the record-verification beat rather than serving as general decoration. See [chronological sequence](phase06/decoded/phase06-16x9-chronological.jpg) and [motion](phase06/decoded/phase06-16x9-motion.jpg).
- Password safety uses written cues throughout. The revised close gives a specific action with its own time on screen. See the [chronological sequence](decoded/selected-icon-16x9-chronological.jpg).

## Decoded audio analysis

| Master | Decoded use | Integrated loudness | True peak | Clipped mono samples |
| --- | --- | ---: | ---: | ---: |
| Parrot | Single tap | −26.5 LUFS | −12.3 dBTP | 0 |
| Library | Single tap | −25.6 LUFS | −12.2 dBTP | 0 |
| Media feature, portrait | Instrumental bed | −18.8 LUFS | −10.6 dBTP | 0 |
| Phase 06 | Instrumental bed with authored tap and reveal | −19.0 LUFS | −7.4 dBTP | 0 |
| Password safety | Intentionally silent in each aspect | — | — | 0 |

At 48 kHz, the isolated parrot tap starts at decoded sample 60809 (1.266854 s), nine samples after the authored sample 60800. The library tap starts at decoded sample 297609 (6.200188 s), nine samples after the authored sample 297600 and at the first authored reaction frame. The Phase 06 tap and reveal are mixed with music. Their timeline positions are retained in the measurements and their individual onsets were not isolated from that mix. There is no narration in these revised films.

Separate decoded FLAC tracks and the precise measurements are under [audio](audio/) and [checks/audio.json](checks/audio.json). Integrated loudness and true peak are measured offline. Actual listening and subjective assessment of rhythm, caption dwell, transitions and cue effectiveness remain part of independent review.
