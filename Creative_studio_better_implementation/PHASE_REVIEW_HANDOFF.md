# Independent phase review handoff

Use this procedure for every open and future Creative Studio phase. The master policy controls thresholds, approval and owner authorization. [Master policy](00_MASTER_RESEARCH_ARCHITECTURE_AND_STOP_RULES.md#independent-chatgpt-quality-approval)

## Prepare the package

- Identify the phase, exact implementation SHA and base SHA. Include the complete source diff and changed paths.
- Include a gate report, defect register, regression results, browser compatibility, actual production workflow evidence and integration checks against previously accepted phases.
- Include playable media, editable project archives, contact sheets, preview/export measurements, archive reopen/edit/re-export proof and asset provenance.
- Document technical debt, future integration requirements, unverified cases and exact reasons for blocked checks. Index every artifact by filename, location and purpose.
- Inspect archives and sanitize traces and diagnostics before sharing. Make evidence available through a sanitized review archive or explicitly authorized GitHub publication. Confirm the reviewer can open the source, reports, archives and playable media. Local paths alone are insufficient.

## Record the decision

Record the reviewer, date, audited implementation SHA, evidence revision or archive digest, verdict, category scores, rationale, remaining limitations and any defects. The independent ChatGPT reviewer assigns PASS, CONDITIONAL PASS, REJECT or BLOCKED under the master policy. An AGY scorecard, automated result or preliminary visual review does not establish independent approval.

Return **AWAITING INDEPENDENT CHATGPT REVIEW** until that decision is recorded. Repair REJECT findings within the current phase and regenerate affected evidence. Resolve BLOCKED verification or state the precise blocker. A conditional decision must identify every accepted limitation and still satisfy the mandatory gates.

Record each owner authorization separately. Independent approval does not authorize Git publication, a PR, a merge, deployment or the next phase. Final production release additionally requires personal owner acceptance.
