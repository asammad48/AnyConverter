# Defect register

Branch `release/creative-studio-rc`, from `145b8bb2` plus the checkpoint of uncommitted work `4ded7d48`.
"Simulated" means a stand-in for Kaggle or the relay. Nothing here ran against real Kaggle.

## Corrected

| ID | Sev | Component | What was wrong (reproduce) | Cause | Correction | Verified by |
|---|---|---|---|---|---|---|
| D01 | P1 | Relay | With owner secrets set and no PIN, anyone could call `/kaggle/start`, `/status`, `/output` | Only the topic routes checked | Every route needs the caller's key or the PIN | Unit test |
| D02 | P2 | Relay | Any origin accepted, unbounded body, no timeout, a network failure returned no CORS headers | Missing handling | 403 for foreign origins, 64 KB limit, 60 s API timeout, readable 502 | Unit test (timeout not exercised) |
| D03 | P1 | Recovery | A failed status check was read as "no job running", so a second job could replace a running one | Errors swallowed | Nothing is started without an answer | Simulated 6b |
| D04 | P2 | Recovery | Two tabs could both take the job; the waiting tab could export again | Non-atomic lock in localStorage | Browser Web Lock; waiting tab checks "done" | Simulated 8, 8b |
| D05 | P2 | Recovery | A crash while the job was being submitted left no record | Saved after the request | Saved before; restored on a refusal | Refusal path: simulated 6c. **Crash during the request: not tested** |
| D06 | P2 | Progress | Full bar with no video when automatic making was off | `progress(1)` | Bar hidden | Simulated 1 |
| D07 | P2 | Recovery | A damaged result could leave the page retrying for ever | Load failure treated as "busy" | Reported, restart offered | Simulated 7 (five variants) |
| D08 | P2 | Credentials | No way to remove a kept key | Missing control | "Remove my saved key"; unticking removes it | Simulated 4b |
| D09 | P3 | Memory | Speech of earlier videos and replaced picture URLs were never released | Missing cleanup | Cleared | Code review only; not measured |
| D10 | P1 | Script | With your own pasted text, changed rates or amounts were not caught; decimals were split in two | `odd_figures` read only the figures box, integers only | Text and box are both the source; leftovers shown as warnings | Python unit test. **Not run on Kaggle** |
| D11 | P2 | Chart | 1,610.51 drawn as 1,611; only 4 of 6 columns; "with/without compounding" key with one series | Rounding and a 4-item cap | Cents kept, 6 columns, key only when true | Frame from exported MP4 |
| D12 | P2 | Export | WebM only | Not implemented | H.264/AAC MP4 where the browser can encode it | ffprobe and full decode, Chrome |
| D13 | P1 | Localization | Spanish and Danish pages did not load Topic Video at all | Scripts missing | Loaded and translated (154 phrases) | Key completeness test, browser test at 8 widths. **No native-speaker review** |
| D14 | P1 | Privacy text | English page said "100% client-side, zero uploads" and that credentials stay on the device | Text predates online features | Rewritten; es/da badge and description corrected | Read |
| D15 | P2 | SEO | Titles broke the site format; descriptions 168 and 186 characters | | Fixed, 140-160 | Script assertion |
| D16 | P1 | Deployment | Tests, plans, audit data and `.ai-memory/` would have been published | `.assetsignore` gaps | Excluded: 1,594 files/37 MB to 987 files/19 MB | Local emulation of the ignore rules, not a Wrangler dry run |
| D17 | P3 | Tests | Relay browser test failed before these changes | Test key was not a valid Kaggle key shape | Realistic key | Passes |

## Open

| ID | Sev | Item | Why it is open | Needed to close |
|---|---|---|---|---|
| O01 | P1 | Narration is English only; Spanish, Danish and Urdu are mandatory | No engine chosen; new models and licences need your decision | Provider choice, then real audio and native review |
| O02 | P1 | No real Kaggle run (tests A, B, C) | No credentials here | Your Kaggle credentials, about an hour of GPU per run |
| O03 | P1 | The reasoning-based prompt has never completed on real Kaggle | Same | Same |
| O04 | P1 | Videos made from the web page get no calculated charts: `chart` is only passed by the command line | Feature gap; the relay does not send it | Design how figures become a chart, then verify |
| O05 | P2 | "Fact check" is the same model reviewing itself; numbers written as words are not seen; contradictions in your text are not surfaced | Design limit | Human review before publishing |
| O06 | P2 | Kaggle field names for the older `/kaggle/start` route are unverified against the real API (`isPrivate` added as a precaution) | Needs real Kaggle | One real call |
| O07 | P2 | Animated Short window is English only | Its script planner reads English only | Decide: keep as English-only experiment or remove |
| O08 | P2 | Topic Video is portrait 1080 x 1920 only | Not implemented | Landscape and square layouts |
| O09 | P2 | Studio security policy blocks Google Analytics (was already so) | Privacy decision for you | Decide |
| O10 | P2 | Not audited this session: main editor, accessibility, Lighthouse, Firefox, Safari, Edge, low-memory machines, 3D quality, AI providers | Not done | Test each |
