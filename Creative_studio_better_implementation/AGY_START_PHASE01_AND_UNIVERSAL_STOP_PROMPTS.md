# AGY — V2 Browser Creative Production: Copy-Ready Master Instruction

> **Current governance applies.** Follow the [master independent ChatGPT approval policy](00_MASTER_RESEARCH_ARCHITECTURE_AND_STOP_RULES.md#independent-chatgpt-quality-approval) and [review handoff](PHASE_REVIEW_HANDOFF.md). ChatGPT reviews intermediate phases. The owner personally accepts the complete product at final release and separately authorizes publication, PRs, merges, deployment and each subsequent phase. Earlier prompts or status strings in this document are superseded wherever they conflict with that policy.

```text
AGY / ANTIGRAVITY, read the entire updated AnyConverter 16-phase V2 pack. The original 16-phase visual-quality plan is unchanged. Each phase also contains a mandatory V2 addendum applying the actual source Short production stack: Blender-prepared character poses/glTF, Remotion-quality native composition, browser Kokoro if supported, Web Audio sound design, a validated timeline.json, and existing WebCodecs output.

Implement the browser-native equivalents deeply and authentically. DO NOT claim that Blender bpy/Cycles or desktop Remotion CLI run in the frontend; optional offline authoring is allowed but the end-user site must function with browser assets only. No AnyConverter-paid backend, hosted rendering, AI credit, user-content storage or new Remotion license fees. No arbitrary generated JavaScript. Do not change unrelated site tools or break EN/ES/DA routes/SEO.

CURRENT AUTHORIZATION: PHASE 01 ONLY.

For Phase 01, establish a creative-quality baseline and actually produce one polished 20–25 second multi-shot SaaS promo using the editor, plus short parrot-character and SVG-horror look tests. This is the foundational visual direction, not a mandate to implement Kokoro/3D puppet engine/audio mixing before their assigned later phases. Fix the current default engineering-demo frame compositor and make preview/export match.

After implementation: run browser E2E workflows, produce playable real videos and scene contact sheets, archive/reopen/edit/re-export, run regressions, log and FIX ALL defects identified in the current phase, then send one owner-review handoff with actual visual evidence. If owner rejects, fix the same phase and resubmit, not advance. Owner review includes art direction, pacing, typography and the actual audio/character quality where applicable, not just ffprobe counts.

ABSOLUTE GIT GOVERNANCE: DO NOT PUSH, OPEN REMOTE PR, MERGE OR DEPLOY UNTIL THE CURRENT PHASE IS FINISHED, ALL ISSUES FIXED, AND THE OWNER HAS BOTH EXPLICITLY APPROVED THAT PHASE'S FINAL VISUALS AND AUTHORIZED PUSH. Local commits are allowed. An automated 100% PASS DOES NOT AUTHORIZE PUSH. Do not start Phase 02 until separately authorized.

After Phase 01, return precisely: PHASE 01 — AWAITING OWNER VISUAL APPROVAL — NOT PUSHED — NOT MERGED — NOT DEPLOYED — NEXT PHASE NOT STARTED.
```

## Universal owner rejection prompt

```text
PHASE NN: REJECTED. Stay inside this phase. Fix ALL of my issues below by reproducing the actual UI and export failures, finding root causes and revising the production composition—not just test code. Regenerate authentic playable video/stills with before/after evidence, retest preview/export parity and archive reopen, and return a complete defect-resolution table. DO NOT PUSH, OPEN PR, MERGE, DEPLOY OR START THE NEXT PHASE.

OWNER ISSUES:
[PASTE ALL ISSUES]
```

## Phase approval for push (when owner chooses)

```text
PHASE NN: APPROVED FOR PUSH. I have personally reviewed and finalized the current phase. Push ONLY the approved commits to the intended visual-quality feature branch, give me the remote SHA and stop. Do not merge, deploy or start the next phase.
```
