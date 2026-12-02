# Creative Studio permanent acceptance-debt register

This register preserves unresolved Phase 06 and Phase 07 acceptance obligations while the technical foundations remain frozen. A sequencing exception permits planning for Phase 08 only. It does not mark any item as passed.

## Phase 08 sequencing authorization

On 2026-12-02 the owner explicitly authorized conditional progression to Phase 08, creation of `feat/create-studio-phase-08`, implementation, testing, and publication of source and individual evidence files to that feature branch. This is a sequencing exception only. Every debt item below remains open, no score is changed, and no Phase 06 or Phase 07 acceptance is implied.

## Pinned review state

| Item | Pinned result | Evidence |
| --- | --- | --- |
| Phase 06 provisional visual subtotal | 69/80 | [`765af9bf` acceptance verification](https://github.com/asammad48/AnyConverter/tree/765af9bfbcb9cdb3bc933dd47f723a48c1e573d6/reports/creative-studio/visual-quality/phase-07/final-acceptance-verification) |
| Phase 07 provisional visual subtotal | 72/80 | [`707c871f` final editorial evidence](https://github.com/asammad48/AnyConverter/tree/707c871f520bad44bc3e323b167f381eb5e5a1ef/reports/creative-studio/visual-quality/phase-07/final-editorial) |
| Phase 06 portrait result-table crop | Independently verified corrected | [Native frames and responsive exports](https://github.com/asammad48/AnyConverter/tree/765af9bfbcb9cdb3bc933dd47f723a48c1e573d6/reports/creative-studio/visual-quality/phase-07/final-acceptance-verification/phase06) |
| Phase 07 technical foundation | Accepted as recorded | [Phase 07 evidence history](https://github.com/asammad48/AnyConverter/tree/765af9bfbcb9cdb3bc933dd47f723a48c1e573d6/reports/creative-studio/visual-quality/phase-07) |
| Formal Phase 06 creative acceptance | Outstanding | No independent PASS or CONDITIONAL PASS recorded |
| Formal Phase 07 creative acceptance | Outstanding | No independent PASS or CONDITIONAL PASS recorded |

All seven assessed visual categories currently meet their individual 80% floors. This does not establish the overall 90/100 gate or the unassessed audiovisual categories.

## Outstanding debt

| ID | Phase | Classification | Outstanding criterion | Current evidence and limitation | Final resolution requirement |
| --- | --- | --- | --- | --- | --- |
| AD-06-01 | 06 | Unverified criterion | Independent motion and pacing assessment out of 15 | Complete 16:9, 9:16 and 1:1 films and automated 1× playback exist. No capable reviewer has continuously watched them. | A reviewer with normal-speed playback must inspect the exact pinned masters, report timestamped findings and assign a defensible score of at least 12/15. |
| AD-06-02 | 06 | Unverified criterion | Independent audio and caption assessment out of 5 | Decoded audio, loudness, cue timing and separate FLAC evidence exist. No capable reviewer has listened. | A reviewer with audible output must assess suitability, balance, synchronization, caption timing and intentional silence, and assign at least 4/5. |
| AD-06-03 | 06 | Creative quality requirement | Overall independent score of at least 90/100 | The provisional visual subtotal is 69/80. Even a perfect remaining 20/20 reaches 89/100. | Independently re-review the corrected candidate and obtain at least one additional evidence-backed visual point while retaining every category floor, then satisfy AD-06-01 and AD-06-02. No score may be adjusted administratively. |
| AD-06-04 | 06 | Artistic limitation | Remaining composition, motion, typography and pacing quality beyond the corrected crop | The latest correction is independently confirmed only for the portrait result-table defect. Broader creative acceptance was not issued. | Independent review of the complete corrected three-aspect candidate must identify any remaining aesthetic weakness. Repair only specific evidence-backed defects and repeat affected review. |
| AD-06-05 | 06 | Historical evidence limitation | Missing historical enhanced Phase 06 evidence | The later-renderer candidate is a new candidate reconstructed from available source. It is not the missing historical edition. | Preserve this distinction permanently. Acceptance may use the new candidate after full review. Never relabel it as recovered historical evidence. |
| AD-07-01 | 07 | Unverified criterion | Independent motion and pacing assessment out of 15 | Automated 1× playback, decoded strips and motion evidence cannot establish continuous viewing quality. | A capable reviewer must watch the exact `707c871f` masters and assign at least 12/15 with timestamped findings. |
| AD-07-02 | 07 | Unverified criterion | Independent audio and caption assessment out of 5 | Signal, loudness, clipping and cue measurements cannot establish perceived quality. | A capable reviewer must listen to the exact masters and assign at least 4/5 with findings on music, effects, balance, sync, captions and silent formats. |
| AD-07-03 | 07 | Creative quality requirement | Overall independent score of at least 90/100 | The provisional visual subtotal is 72/80. At least 18 of the remaining 20 points are required. | Resolve AD-07-01 and AD-07-02 with a combined score of at least 18/20, retain all visual category floors and record an independent verdict. |
| AD-X-01 | 06/07 | Reviewer capability limitation | No available automated or model reviewer can genuinely watch continuous playback and hear audio in the current environment | The independent reviewer explicitly declined to fabricate observations or scores. | Arrange a reviewer with real audiovisual perception and access to the individual GitHub media. Record reviewer identity/type, date, exact SHA, findings, scores and verdict. |
| AD-X-02 | 06/07 | Governance requirement | Final production acceptance | Intermediate debt may remain during a separately authorized Phase 08 sequencing exception. | Resolve every debt item before final production acceptance. Final release additionally requires at least 95/100 and personal owner acceptance. |

## Confirmed defects

No unresolved critical functional, major functional or major architectural defect is confirmed at the pinned baseline. The Phase 06 portrait result-table cropping defect is closed. New defect status requires reproducible evidence against the pinned revisions.

## Artistic limitations

The provisional visual scores show remaining creative headroom. Artistic limitations are not automatically functional defects. They become actionable when an independent review identifies a specific observable weakness, affected timestamps or frames, and its impact on a quality category.

## Resolution record requirements

Closing any debt item requires all of the following:

1. exact implementation and evidence revisions;
2. reviewer capability appropriate to the criterion;
3. independently inspectable media and editable project;
4. timestamped or frame-specific findings;
5. category score and rationale where scoring applies;
6. confirmation that the 90/100 phase gate, 80% category floors and zero-major-defect gates remain satisfied;
7. an updated register entry that retains the historical result and records the closure date and evidence.

Implementation self-assessment, automated playback telemetry, parsed media metadata and local-only files cannot close subjective audiovisual debt.
