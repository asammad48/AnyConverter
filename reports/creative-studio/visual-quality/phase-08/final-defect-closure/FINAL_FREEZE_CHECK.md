# Phase 08 engineering-freeze verification

This is a local verification update. No production source was changed, and no commit or publication was made for this update.

## Fractional-repeat timeline consistency

The 60-second and 180-second stress fixtures are inconsistent. Their declared totals are 1,800 and 5,400 frames, but their duplicated shot timelines end at 3,000 and 6,000 frames. Their internal shot gaps are zero, so the defect is an overlong duplicated timeline caused by treating 60/50 and 180/50 as repeat counts and iterating an integer number of complete 50-second sequences. The 300-second and 600-second fixtures are consistent at 9,000 and 18,000 frames.

This is a verification-fixture defect. It does not change production source or the existing 50-second masters. The existing stress exports were produced from these inconsistent 60-second and 180-second archives and therefore remain evidence of encoder output counts, but they are not valid evidence of correctly bounded fractional project timelines. [Timeline check](verification/timeline-check.json)

## Independent decode of all eight stress exports

All eight WebMs independently decoded at 30 fps and matched their declared durations. The results were 1,800 frames for both 60-second files, 5,400 for both 180-second files, 9,000 for both 300-second files, and 18,000 for both 600-second files. This confirms encoded frame counts while leaving the 60/180 archive timeline defect open. [Decode output](verification/stress-decode.txt)

## Persisted long-project edit

The 600-second archive was reopened, the first shot title was changed to `Light strikes the panel — persisted edit`, saved, reopened again, and the edited title was recovered. The project remained 18,000 frames and recorded no console errors. [Edit recovery](verification/long-edit-recovery/result.json)

## Same-session versus fresh-context repeats

Two 60-second exports were run in one browser context and two in separate fresh contexts. Same-session runs completed in 14.81 s and 14.56 s. Fresh-context runs completed in 14.05 s and 14.70 s. Every run returned 1,800 frame-accurate frames, 6,555,493 bytes, and an empty console-error list. Same-session RSS rose from 711,324 to 750,032 KiB and then 765,680 KiB. Fresh-context RSS readings ranged from 708,704 to 769,444 KiB. These are Cloud-VM observations and do not establish consumer-device stability. [Context repeat results](verification/repeat-contexts-corrected/results.json)

## Fixture-correction update (local, unpublished)

The verification-fixture generator was corrected without changing production source. It now emits complete 50-second repetitions followed by a bounded partial repetition. The original malformed fixtures and exports remain preserved as historical evidence and are superseded for timeline-consistency claims.

The corrected 60-second fixture has 1,800 declared frames, 8 contiguous shots, and a final shot end at frame 1,800. The corrected 180-second fixture has 5,400 declared frames, 22 contiguous shots, and a final shot end at frame 5,400. Both have zero gaps and no shot beyond the declared duration. The 300- and 600-second checks remain consistent. See [corrected timeline results](verification/timeline-check-corrected.json) and [fixture correction report](verification/FIXTURE_CORRECTION_REPORT.md).

Each corrected fixture was exported twice. Independent ffprobe decoding found 1,800 frames for both 60-second exports and 5,400 frames for both 180-second exports, at 1280×720 and 30/1 fps. The paired exports are byte-identical within each duration, and all four are frame-accurate according to the export runner. See [decode results](verification/corrected-exports/decode.txt), [export results](verification/corrected-exports/60s/results.json), and [export results](verification/corrected-exports/180s/results.json).

The prior same-session memory observation remains 53.1 MiB (711,324 KiB before the first run to 765,680 KiB after the second run). This is recorded as a Cloud-VM observation only; it is not evidence of a confirmed leak or unlimited stability. Prior long-project, persisted-edit, fresh-context-repeat, and console-error results are retained without rerunning them.

## Closure status

The fractional-repeat verification-fixture defect is corrected locally and the replacement exports pass the bounded timeline and decode checks. This closes the fixture-specific verification action, but does not close any of the ten independent acceptance blockers. No production-engine defect was found or changed. No commit or publication was made.
