# AnyConverter Creative Studio — Final Engineering Closure, Production Readiness Audit and Release Certification

## 1. Mission and Authority

Act as the principal software architect, AI engineer, senior frontend and backend engineer, QA lead, visual production specialist, audio engineer, SEO specialist, localization engineer, security engineer and DevOps engineer responsible for preparing AnyConverter Creative Studio for production.

This is the final engineering closure before production deployment.

Your responsibilities are to:

- Identify everything that remains incomplete.
- Review all previous development phases and outstanding technical debts.
- Independently identify defects that have not previously been reported.
- Fix existing implementation problems.
- Complete missing mandatory functionality.
- Execute all previously incomplete tests.
- Generate new real-world production assets.
- Verify actual visual, script, animation and audio quality.
- Verify compatibility with the existing AnyConverter platform.
- Deliver a production-ready release candidate with reproducible evidence.

Do not merely produce another audit report.

Implement the required corrections and test them.

Work autonomously within the authorized scope. Do not repeatedly ask for permission for routine engineering corrections.

However:

- Do not merge into main.
- Do not deploy to production.
- Do not modify live infrastructure without authorization.
- Do not introduce paid services without approval.
- Do not expose credentials.
- Do not delete historical evidence.
- Do not declare untested functionality complete.

The final production deployment requires explicit owner approval.

---

## 2. Establish the Complete Current State

Review the complete repository, development history, Creative Studio Better Implementation folder, previous phase documentation and latest uncommitted changes.

The latest implementation report states that:

- The development branch is approximately 225 commits ahead of main.
- Recent implementation changes have not been committed.
- The Cloudflare Kaggle relay is already live.
- Kaggle runs a Qwen 14B model.
- The model takes approximately five minutes to load.
- A reasoning-based master prompt generates scripts and visual instructions.
- The application supports topic-based generation and user-provided text.
- User-provided text supports 200–6,000 characters.
- Video durations include short, two, three and four minutes.
- Three characters can have individual roles, voices and appearances.
- Up to three locations can be selected.
- A figures box can provide numerical information.
- The AI generates visual assets.
- The browser generates narration and assembles the video.
- Current narration uses browser-based Kokoro and is English-only.
- Initial voice model download is approximately 330 MB.
- WebGPU substantially accelerates narration generation.
- CPU fallback exists.
- Export currently uses WebM.
- A three-minute video takes approximately 35–50 minutes, excluding queue time.
- One observed Kaggle queue lasted 33 minutes.
- Five of eight recovery scenarios have passed.
- Three recovery scenarios remain untested.
- Testing was interrupted by insufficient system memory.
- The final reasoning-based pipeline has not completed a real end-to-end Kaggle test.
- Hidden-tab export remains unverified.
- Browsers other than Chrome remain unverified.
- Script quality has improved but remains imperfect.
- The current fact-checking system can miss incorrect facts and logical inconsistencies.
- Previous deployment configuration risked uploading approximately 2.2 GB of unnecessary local files.
- Conflicting security policies previously blocked audio and video functionality.

Treat these statements as reported observations, not independently established facts.

Verify each against the source code and actual execution.

Create a consolidated inventory of:

- Implemented and verified functionality.
- Implemented but unverified functionality.
- Partially implemented functionality.
- Missing functionality.
- Experimental functionality.
- Unsupported functionality.
- Outstanding technical debts.
- Previously reported defects.
- Newly discovered defects.
- Production release blockers.

Do not assume that the latest report contains every remaining issue.

---

## 3. Independent Gap Analysis — What Else Remains?

Before starting corrections, independently answer the following questions:

1. What functionality is still missing from the original Creative Studio vision?
2. What was planned in previous phases but never completed?
3. What was implemented but never tested using real production conditions?
4. What functionality works only with specific demonstration prompts?
5. What functionality depends on the developer's local environment?
6. What will fail when used by ordinary public users?
7. What breaks on low-memory computers?
8. What breaks without WebGPU?
9. What breaks when Kaggle is unavailable?
10. What breaks when users close the browser?
11. What breaks with non-English content?
12. What breaks with longer videos or complex projects?
13. What functionality is being advertised beyond its actual capabilities?
14. What security, privacy, licensing and operational risks remain?
15. What could break when the development branch is integrated with main?
16. What requirements are still outstanding from every previous development phase?
17. What would prevent you from recommending production deployment if you were independently responsible for the release?
18. What important tests or acceptance criteria have I failed to request?

Create `REMAINING_WORK_AND_GAP_ANALYSIS.md`.

For every additional issue you identify, explain:

- Why it matters.
- Whether it blocks production.
- Its root cause.
- Its severity.
- Its required correction.
- Whether it belongs to the agreed release scope.
- The evidence needed to close it.

Do not limit the engineering audit to the defects explicitly mentioned in this prompt.

Fix newly discovered defects within the authorized release scope.

Separate genuinely new feature development from corrections required for the existing release.

---

## 4. Mandatory Real Kaggle End-to-End Tests

You are authorized to execute the previously proposed real Kaggle test using available authorized credentials and compute quotas.

Do not wait for the owner to provide test text. Use the following controlled educational fixture.

### Test A — User-provided text

Topic: Understanding Compound Interest

Source text:

> Compound interest means earning interest on both the original amount and the interest accumulated in previous periods. Imagine Adam deposits 1,000 dollars into a hypothetical account that earns 10 percent interest annually. After the first year, his balance becomes 1,100 dollars. After the second year, it becomes 1,210 dollars. After five years, assuming annual compounding and no additional deposits, withdrawals, fees or taxes, his balance becomes approximately 1,610.51 dollars. Adam has earned approximately 610.51 dollars in total interest. Unlike simple interest, compound interest grows because each year's interest is calculated using the previous year's accumulated balance. This hypothetical example demonstrates the mathematical relationship between time, interest rates and accumulated value. Actual financial returns are not guaranteed.

Use:

- Duration: three minutes.
- Character 1: Adam, a curious child wearing a cap.
- Character 2: Dad, an adult with a moustache.
- Character 3: Teacher, wearing glasses.
- Locations: living room, school classroom and school gate.
- Output: portrait 1080 × 1920.
- Narration: English.
- Three distinguishable character voices where available.

The correct annual balances are:

| Year | Balance |
|---|---:|
| Initial deposit | $1,000.00 |
| Year 1 | $1,100.00 |
| Year 2 | $1,210.00 |
| Year 3 | $1,331.00 |
| Year 4 | $1,464.10 |
| Year 5 | $1,610.51 |

Verify that the generated script, narration, captions and diagrams preserve these figures.

Do not allow the model to silently change the interest rate, deposit amount, duration or mathematical result.

Verify that user-provided text remains the source of truth.

### Test B — Topic-only generation

Generate a video using only the following topic:

"How airplane wings generate lift and why aircraft can stall."

Do not provide a prepared script.

Verify that:

- The AI independently develops a logical explanation.
- Scientific terminology is used correctly.
- The explanation does not rely on the false equal-transit-time explanation of lift.
- Diagrams are scientifically meaningful.
- Airflow is represented appropriately.
- Captions and narration match the diagrams.
- The model does not invent unsupported facts.

### Test C — Generalization

Generate another unrelated video using a topic that was not used in previous development or demonstrations.

Select a subject involving a different visual structure, such as logistics, biology, manufacturing or computer networking.

Verify that Creative Studio produces genuinely relevant content rather than recycling compound-interest scenes.

### For every real Kaggle run

Record:

- Exact source commit or working-tree revision.
- Job identifier.
- Notebook version.
- Model identifier and revision.
- Actual input.
- Generation parameters.
- Queue duration.
- Model loading duration, if observable.
- Script generation duration, if observable.
- Visual generation duration, if observable.
- Artifact download duration.
- Narration generation duration.
- Video assembly duration.
- Export duration.
- Total elapsed time.
- Compute resources.
- Generated script.
- Original visual assets.
- Final audio files.
- Final video.
- Decoded video frames.
- Editable project file, where supported.
- Error logs.
- Peak browser memory usage where measurable.

Execute real tests within available compute quotas and authorized resource limits.

If any required run cannot be executed, identify the exact blocker. Do not replace real tests with mocked tests and claim equivalent verification.

---

## 5. Complete All Eight Session Recovery Scenarios

The previous report confirms five scenarios passed and three remained incomplete.

Rerun all eight scenarios after the final corrections.

### Scenario 1 — Complete stage sequence

Verify the entire workflow:

Submission → queue → writer loading → reasoning and script generation → visual generation → artifact download → narration generation → video assembly and export → completion.

Map this sequence to the application's actual nine-stage checklist.

Verify:

- Correct active stage.
- Correct completed stages.
- No missing stages.
- No impossible backward progress.
- No premature completion.
- Correct elapsed time.
- Honest estimated time remaining.
- Correct error handling.

### Scenario 2 — Browser tab closed

Submit a job, close the tab before Kaggle finishes and reopen the application.

Verify recovery:

- With a remembered key.
- Without a remembered key.
- While the job is queued.
- While the job is running.
- After the Kaggle job has completed.
- During artifact download.
- During narration generation.

Confirm that reopening does not unintentionally submit a duplicate Kaggle job.

### Scenario 3 — Browser crash

Simulate an actual browser or renderer crash rather than an ordinary page refresh.

Verify:

- Job metadata remains recoverable.
- Previously generated Kaggle assets remain available where promised.
- No corruption of stored state.
- No duplicate job submission.
- The user receives a clear recovery message.
- Video generation can restart from the correct supported point.

### Scenario 4 — No saved credentials

Verify recovery when the user chooses not to store credentials.

Ensure credentials are never persisted contrary to user expectations.

### Scenario 5 — Kaggle job failure

Simulate and, where safely practicable, observe genuine failure responses.

Verify accurate error reporting and the ability to restart with the same settings.

### Scenario 6 — Network outage

Disconnect the browser during job execution, reconnect and verify recovery.

Confirm retries use bounded backoff rather than uncontrolled request loops.

### Scenario 7 — Completed job without usable results

Test missing, incomplete, corrupted and invalid output artifacts.

Do not mark the video as successfully generated.

### Scenario 8 — Multiple browser tabs

Verify that only one tab owns the active job-processing workflow.

Test:

- Two tabs open simultaneously.
- Active tab closed.
- Active tab crashed.
- Stale ownership locks.
- New tab taking over.
- Duplicate export prevention.

### Additional recovery scenarios

Also verify:

- Browser refresh.
- Expired credentials.
- Invalid credentials.
- Expired or deleted Kaggle artifacts.
- Interrupted model downloads.
- Interrupted audio generation.
- Interrupted export.
- Storage quota exceeded.
- Computer sleep and wake.
- Recovery from another computer.
- Multiple independent jobs, if supported.
- Recovery after an application version update.

Separate mocked, simulated and genuine external-service recovery results in the final evidence.

---

## 6. Hidden-Tab Export Verification

The existing implementation reportedly removes dependence on a browser timer that can stall when the tab is hidden.

This correction has not yet been verified.

Test actual video export under:

- Active tab.
- Hidden tab.
- Minimized browser.
- Switching between browser tabs.
- Switching to another application.
- CPU throttling.
- Low-memory conditions.
- Extended background execution.

Inspect the final video for:

- Missing frames.
- Frozen frames.
- Black frames.
- Incorrect duration.
- Audio truncation.
- Audio-video synchronization problems.
- Corrupted media containers.
- Unexpected playback-speed changes.

If browser suspension or operating-system restrictions prevent guaranteed background export, implement truthful user guidance and a reliable recovery mechanism.

Do not promise uninterrupted background rendering where browsers cannot guarantee it.

---

## 7. Memory Management and Resource Exhaustion

Previous testing was interrupted because the machine ran low on memory.

Investigate this as a potential production reliability defect.

Measure the memory consumption of:

- Kokoro model loading.
- WebGPU initialization.
- CPU fallback.
- Image decoding.
- Audio buffers.
- Generated visual assets.
- Canvas rendering.
- Video frame buffers.
- Video assembly.
- Export encoding.
- Project reopening.
- Repeated generations.

Test representative systems with:

- 4 GB RAM where practical.
- 8 GB RAM.
- 16 GB RAM.
- 32 GB RAM or higher.
- Integrated graphics.
- Dedicated graphics.
- WebGPU disabled.
- CPU-only operation.

Use available hardware or clearly documented simulations. Do not claim hardware configurations were physically tested when they were not.

Investigate:

- Memory leaks.
- Unreleased GPU resources.
- Unreleased audio buffers.
- Object URL leaks.
- Duplicate asset downloads.
- Oversized canvas buffers.
- Worker lifecycle management.
- Unnecessary asset duplication.
- Unbounded queues.
- Repeated model initialization.

Run consecutive video-generation and export cycles.

Ensure the previous low-memory testing failure is resolved or documented with appropriate minimum system requirements.

Where a device cannot safely complete an operation, provide a clear warning rather than allowing an uncontrolled crash.

---

## 8. AI Script Quality, Reasoning and Factual Accuracy

Audit the master prompt, reasoning workflow, script generator and validation system.

The AI must produce more than a conversation between three characters.

The generated script must demonstrate:

- A meaningful opening.
- Clear learning objectives.
- Logical progression.
- Accurate definitions.
- Natural dialogue.
- Proper examples.
- Correct calculations.
- Meaningful scene changes.
- Appropriate conclusions.
- Limited repetition.
- Age-appropriate explanations where requested.
- Appropriate duration.
- Consistency between narration and visuals.

Test whether the reasoning stage actually improves factual accuracy and logical structure.

Compare:

- Previous script generation.
- Reasoning-based generation.
- Final checked script.

Evaluate the final outputs rather than assuming that a longer reasoning prompt produces better results.

### Fact-checking requirements

Determine what the current checker genuinely verifies.

Distinguish:

- Mathematical validation.
- Logical consistency checking.
- Internal contradiction detection.
- Repetition detection.
- Language normalization.
- External factual verification.

If the system merely asks the same model to review its own answer, do not advertise this as independently verified fact-checking.

Where appropriate, implement deterministic numerical verification and structured validation.

Do not invent citations or external source verification.

Test deliberately difficult examples involving:

- Dates.
- Percentages.
- Compound calculations.
- Scientific definitions.
- Historical facts.
- Currency values.
- Measurement units.
- Technical terminology.
- Contradictory user-provided figures.

If incorrect or conflicting information cannot be safely resolved, surface it for user review.

Preserve user-provided facts unless an explicit correction is necessary and communicated.

Include a clear AI-generated content review step or warning before users publish educational material.

---

## 9. Visual Representation, Character Design and Animation

Inspect the actual generated videos, not only screenshots or the existence of exported files.

Evaluate:

- Character consistency across scenes.
- Facial expressions.
- Clothing consistency.
- Character proportions.
- Relative character sizes.
- Object proportions.
- Environmental consistency.
- Perspective.
- Lighting.
- Shadows.
- Colour balance.
- Composition.
- Typography.
- Captions.
- Diagrams.
- Camera movements.
- Scene transitions.
- Visual relevance to narration.

Verify that Adam remains recognizable throughout the video and that Dad and Teacher maintain their selected appearances.

Character expressions and gestures must correspond to the dialogue.

### Character motion

Where supported, verify:

- Natural walking.
- Natural running.
- Arm and leg coordination.
- Foot-ground contact.
- Movement direction.
- Body rotation.
- Smooth pose transitions.
- Character interaction.
- Facial expressions.
- Lip synchronization, where advertised.

Identify and correct:

- Sliding characters.
- Floating characters.
- Characters moving without walking.
- Unnatural limb movement.
- Teleportation.
- Distorted bodies.
- Repeated static poses.
- Incorrect object interaction.
- Abrupt animation.
- Inconsistent character scale.

Do not describe a static image moving horizontally as actual walking animation.

### Visual storytelling

Ensure the AI visually explains the topic rather than merely displaying characters speaking over backgrounds.

For the compound-interest fixture, verify that the diagrams demonstrate growth using the correct numerical values.

For the aviation fixture, verify that visuals explain relevant airflow and wing behaviour.

Test unfamiliar topics to determine whether visual generation generalizes beyond previous demonstrations.

### Output quality

Verify supported:

- Portrait layouts.
- Landscape layouts.
- Square layouts.
- Resolutions.
- Frame rates.
- Video durations.
- Caption placement.
- Export quality settings.

Treat any missing previously agreed output format or aspect ratio as an outstanding requirement.

Do not claim support for output configurations that have not actually been implemented.

---

## 10. Blender, Hugging Face, Kaggle and 3D Implementation

Review the original Creative Studio Better Implementation plan.

Determine the actual status of:

- Blender integration.
- Blender rendering.
- 3D model generation.
- Character rigging.
- Skeletal animation.
- glTF and GLB support.
- 3D cameras.
- Lighting.
- Materials.
- External 3D asset import.
- Hugging Face model integration.
- Kaggle GPU processing.
- AI image generation.
- Image-to-video generation.
- Text-to-video generation.
- Remotion, if applicable.
- FFmpeg or equivalent rendering.
- External asset generation.
- Browser-native rendering.

For each capability, classify:

- Fully implemented and verified.
- Implemented but unverified.
- Partially implemented.
- Experimental.
- Not implemented.
- Outside the current authorized release scope.

Determine whether the current video pipeline is capable of delivering the visual quality originally envisioned.

If not, identify the architectural or implementation gap.

Distinguish actual AI-generated animation and 3D rendering from deterministic movement of generated 2D images.

Verify that imported assets can be validated, edited, saved, reopened and exported where promised.

Review the licensing and commercial usage rights of models, generated assets and external resources.

Verify current official provider documentation and terms for intended public and commercial usage.

Do not assume that access to a free Kaggle account establishes permission or suitability for operating a public production service.

Any missing capability required by the original agreed release scope must either be completed or reported as a release blocker requiring owner-approved deferral.

---

## 11. Kaggle Performance and Production Scalability

The currently reported processing time is approximately 35–50 minutes for a three-minute video, excluding queue time.

Investigate whether this can be improved without reducing factual accuracy or visual quality.

Produce a measured breakdown of:

- Queue waiting.
- Notebook initialization.
- Model loading.
- Reasoning.
- Script generation.
- Script checking.
- Image generation.
- Visual asset processing.
- Packaging.
- Download.
- Browser narration.
- Browser rendering.
- Export.

Investigate appropriate optimization opportunities, including:

- Model quantization.
- Reusing loaded models where the execution environment permits.
- Avoiding unnecessary model invocations.
- Prompt optimization.
- Batch inference.
- Image-generation efficiency.
- Parallel processing within available resources.
- Avoiding duplicate asset generation.
- Caching.
- Incremental artifact processing.
- Improved download efficiency.

Do not reduce script or visual quality merely to report faster generation.

Evaluate:

- Multiple simultaneous users.
- Per-user compute quotas.
- Queue limitations.
- Job concurrency.
- Failed jobs.
- Notebook execution limits.
- Resource availability.
- Artifact retention.
- External provider outages.
- Operational costs.
- Rate limits.
- Public service feasibility.

Establish whether the product is realistically suitable for:

1. Personal use.
2. Bring-your-own-Kaggle-account use.
3. Public beta.
4. General commercial production.

These are different operating models.

Do not claim the current architecture is suitable for unlimited public users.

Provide a documented performance baseline and realistic optimization recommendations.

---

## 12. Progress Indicator and User Experience During Long Jobs

Review the current nine-step progress checklist.

Verify that estimated progress and actual progress are clearly distinguished.

Estimated Kaggle stages must not be presented as independently confirmed events.

The interface should distinguish:

- Queued.
- Running.
- Estimated generation stage.
- Completed.
- Downloading.
- Generating audio.
- Rendering.
- Exporting.
- Failed.
- Reconnecting.

Investigate whether the Kaggle pipeline can publish safe, actual stage-level telemetry through a supported mechanism.

If actual telemetry is unavailable, retain honest estimated stages.

Verify:

- Time remaining calculations.
- Accuracy after session recovery.
- Handling of unexpectedly long queues.
- Unknown completion times.
- Network failure messaging.
- Cancellation, where genuinely supported.
- Restart options.
- Prevention of duplicate submissions.

A progress indicator must never show 100 percent before a valid final video exists.

Do not falsely imply that cancelling a browser operation cancels the remote Kaggle job.

---

## 13. Complete Multilingual Voice Implementation

The current browser-based Kokoro implementation is reportedly English-only.

This does not satisfy the production voice requirements.

The interface language and narration language must remain independent.

### Mandatory narration languages

- English.
- Spanish.
- Danish.
- Urdu.

These four languages must be independently verified using real generated audio and final video export.

### Additional narration languages

Support all genuinely available languages from the selected and authorized speech-generation engines.

Investigate availability for:

- Hindi.
- Arabic.
- Punjabi.
- Bengali.
- Persian.
- French.
- German.
- Portuguese.
- Italian.
- Turkish.
- Dutch.
- Swedish.
- Norwegian.
- Polish.
- Russian.
- Ukrainian.
- Chinese.
- Japanese.
- Korean.
- Vietnamese.
- Thai.
- Indonesian.
- Malay.
- Other supported languages.

Do not artificially limit narration languages to English, Spanish and Danish.

### Voice provider evaluation

Investigate suitable production-compatible alternatives and complementary providers.

Evaluate candidates such as:

- Existing Kokoro implementation.
- Other compatible Kokoro language variants.
- Piper-compatible voices.
- Multilingual ONNX models.
- Multilingual Hugging Face speech models.
- Kaggle-hosted speech generation.
- Browser-native speech synthesis.
- Other appropriately licensed local or open-source speech engines.
- Optional cloud providers, subject to approval.

For every candidate, verify current official documentation and licensing.

Compare:

- Supported languages.
- Urdu availability.
- Danish availability.
- Spanish availability.
- Voice naturalness.
- Model size.
- Initial download size.
- Browser compatibility.
- CPU performance.
- GPU performance.
- Memory requirements.
- Audio export compatibility.
- Commercial licensing.
- Privacy.
- Operating costs.
- Provider availability.

Select a maintainable architecture that genuinely meets the mandatory requirements.

Do not add every model merely to increase the number of advertised voices.

Do not silently introduce paid APIs.

### Voice registry and selection

Implement or correct a maintainable multilingual voice registry with:

- Language.
- Locale.
- Provider.
- Voice identifier.
- Display name.
- Available accents.
- Voice characteristics.
- Supported controls.
- Preview support.
- Export support.
- Model download requirements.
- Provider availability.

Allow users to select different voices for individual characters where the engine supports it.

Provide truthful fallback behaviour.

Never silently substitute an English voice for Urdu narration.

### Browser-native voices

Browser-native speech playback does not automatically establish downloadable audio or video-export support.

Distinguish between preview-only voices and export-compatible voices.

Do not advertise browser speech synthesis as a complete video narration solution unless actual exported audio has been verified.

---

## 14. Multilingual Narration and Audio Testing

Generate real narration samples in every advertised voice language.

At minimum, perform complete video generation and export tests in:

- English.
- Spanish.
- Danish.
- Urdu.

For other supported languages, verify actual generation and representative video exports, and maintain a detailed compatibility matrix.

Test:

- Short sentences.
- Long paragraphs.
- Numbers.
- Dates.
- Currency.
- Percentages.
- Technical terminology.
- Names.
- Mixed-language sentences.
- Multiple speakers.
- Natural pauses.
- Pronunciation.
- Speech speed.
- Audio clarity.
- Silence.
- Distortion.
- Volume consistency.

### Urdu-specific requirements

Verify:

- Urdu Unicode input.
- Right-to-left text.
- Correct character joining.
- Appropriate fonts.
- Urdu punctuation.
- Mixed Urdu and English.
- Embedded numbers.
- Urdu captions.
- Subtitle alignment.
- Narration pronunciation.
- Exported video text rendering.

Apply equivalent RTL requirements to Arabic, Persian and other relevant languages.

Test language independence using examples such as:

- English interface with Urdu narration.
- Danish interface with Spanish narration.
- Spanish interface with English narration.
- English interface with Danish narration.

### Audio synchronization and mixing

Verify:

- Scene duration matches narration.
- Captions match spoken words.
- Character voices do not overlap unintentionally.
- Background music does not overpower narration.
- Ambient sound is appropriate.
- Audio fades work correctly.
- No clipping occurs.
- No unintended silence occurs.
- The final exported video contains the correct audio track.
- Reopened projects retain voice assignments.

Listen to real generated audio where the environment permits.

If human linguistic review is unavailable, clearly distinguish technical generation success from verified pronunciation quality.

Produce a complete `VOICE_COMPATIBILITY_MATRIX.md`.

Include real audio samples and final video evidence.

---

## 15. MP4, WebM and Export Compatibility

Current export is reportedly limited to WebM.

Investigate production-compatible MP4 export using appropriate available technologies.

Evaluate:

- WebCodecs.
- Compatible MP4 muxing.
- Browser-native encoding.
- FFmpeg-based processing.
- FFmpeg WASM, where appropriate.
- Server-side or external conversion where authorized.

Do not introduce excessive downloads or memory usage without measuring their impact.

Where technically and legally supported, provide MP4 export suitable for common video editing and publishing platforms.

Verify appropriate combinations such as H.264 video and AAC audio where available.

Retain WebM where useful.

Test:

- Video codecs.
- Audio codecs.
- Container compatibility.
- Duration.
- Frame rate.
- Resolution.
- File size.
- Audio-video synchronization.
- Playback compatibility.
- Video editing compatibility.
- Actual upload-format requirements for intended publishing platforms.

Verify the exported files using independent media inspection tools such as ffprobe where available.

Do not rename a WebM file to `.mp4` and describe it as MP4 conversion.

If MP4 cannot be implemented within the authorized release scope, document the limitation, provide a verified alternative and identify it as an owner-acceptance requirement.

---

## 16. Complete Code Quality and Architecture Audit

Review all Creative Studio code and affected shared platform components.

Investigate and correct:

- Duplicate code.
- Dead code.
- Excessively large components.
- Poor abstractions.
- Circular dependencies.
- TypeScript errors.
- Unsafe types.
- Unhandled promises.
- Race conditions.
- Memory leaks.
- Event listener leaks.
- Incorrect React lifecycle management.
- Excessive re-rendering.
- Incorrect state management.
- Hardcoded configuration.
- Hardcoded user-facing strings.
- Deprecated APIs.
- Dependency conflicts.
- Improper error handling.
- Resource cleanup failures.
- Inconsistent validation.
- Misleading success states.

Review the boundaries between the editor, AI orchestration, rendering, narration, asset management, storage, recovery and export systems.

Avoid unnecessary architectural rewrites.

Use maintainable, targeted corrections.

Run all applicable:

- Lint checks.
- Type checks.
- Unit tests.
- Integration tests.
- End-to-end tests.
- Production builds.

Do not disable or weaken existing tests to obtain a passing result.

---

## 17. Complete Creative Studio Design and UI/UX Audit

Review every screen using actual browser interaction and screenshots.

Cover:

- Landing page.
- Project creation.
- Prompt input.
- Custom text input.
- Character selection.
- Location selection.
- Figures input.
- Voice selection.
- AI settings.
- Generation progress.
- Recovery interface.
- Main editor.
- Canvas.
- Timeline.
- Storyboard.
- Asset library.
- Properties inspector.
- Audio controls.
- Animation controls.
- Preview.
- Save and reopen.
- Export settings.
- Error states.
- Loading states.
- Empty states.
- Help and documentation.

Correct:

- Misaligned elements.
- Overlapping components.
- Clipped text.
- Unnecessary whitespace.
- Poor typography.
- Inconsistent spacing.
- Incorrect icon usage.
- Unclear controls.
- Broken buttons.
- Missing feedback.
- Misleading labels.
- Inaccessible settings.
- Poor mobile layouts.
- Incorrect canvas scaling.
- Timeline overflow.
- Unnecessary interface complexity.

Test widths including:

360, 390, 768, 1024, 1280, 1440, 1920 and 2560 pixels.

Verify supported light and dark themes.

If full mobile editing is impractical, provide an appropriate responsive experience and communicate its limitations.

The interface should resemble a professional creative application, not an unfinished engineering demonstration.

Produce before-and-after screenshots.

---

## 18. English, Spanish and Danish Interface Compatibility

Audit every user-facing Creative Studio string in:

- English — en.
- Spanish — es.
- Danish — da.

Cover all pages, menus, dialogs, controls, tooltips, messages, progress indicators, recovery workflows, error messages and export settings.

Verify:

- Translation-key completeness.
- No missing translation keys.
- No raw translation keys displayed.
- No accidental English strings in Spanish or Danish.
- Consistent terminology.
- Natural grammar.
- Correct pluralization.
- Localized dates.
- Localized numbers.
- Correct decimal separators.
- Correct special characters.
- Correct language switching.
- Language persistence.
- No layout overflow.
- Localized accessibility labels.
- Localized SEO metadata.

Test complete workflows independently in all three languages.

Add automated translation completeness and regression checks.

Do not automatically translate user-generated content unless requested.

The website's interface language must remain independent from the project's selected content and narration languages.

---

## 19. Complete SEO Audit

Audit Creative Studio and all affected AnyConverter public routes.

Use current official Google Search documentation.

Verify and correct:

- Page titles.
- Meta descriptions.
- H1 headings.
- Heading hierarchy.
- Semantic HTML.
- Internal links.
- Descriptive URLs.
- Image alternative text.
- Open Graph metadata.
- Social sharing metadata.
- Canonical URLs.
- XML sitemaps.
- Robots.txt.
- Indexability.
- HTTP status codes.
- Redirect chains.
- Broken links.
- Duplicate pages.
- Client-side rendering limitations.
- Prerendering or server-side rendering where applicable.
- Structured data.

Verify appropriate schema types, including SoftwareApplication or WebApplication where genuinely applicable.

Do not fabricate reviews, ratings, pricing or capabilities.

### Multilingual SEO

Verify:

- English, Spanish and Danish URLs.
- Reciprocal hreflang declarations.
- Appropriate x-default.
- Self-referencing canonicals.
- Localized sitemap entries.
- Localized titles and descriptions.
- Correct language attributes.
- Localized content.

Do not canonicalize legitimate translated pages to English.

### Indexing and privacy

Ensure:

- Public Creative Studio pages can be indexed where intended.
- Private projects are not publicly discoverable.
- Temporary exports are not indexed.
- Sensitive user information is not exposed.
- Staging environments are not indexed.
- Production indexing is not accidentally disabled.

Robots.txt and noindex are not substitutes for authorization and access controls.

### Core Web Vitals

Investigate:

- LCP.
- INP.
- CLS.
- Bundle size.
- Heavy AI dependencies.
- Model downloads.
- Lazy loading.
- Render-blocking resources.
- Image optimization.
- Font loading.
- Caching.

Ensure Creative Studio dependencies are not unnecessarily downloaded by ordinary AnyConverter visitors.

Target Lighthouse SEO scores of at least 95 on representative public pages.

Distinguish laboratory measurements from actual field performance.

Do not claim that passing SEO checks guarantees Google rankings or indexing.

---

## 20. Browser and Device Compatibility

Test the production-equivalent build on available versions of:

- Chrome.
- Microsoft Edge.
- Firefox.
- Safari.

Where possible, also test:

- Windows.
- macOS.
- Linux.
- Android.
- iOS.

Verify:

- WebGPU.
- CPU fallback.
- WebAssembly.
- Audio generation.
- Audio playback.
- Web Workers.
- Canvas.
- Media encoding.
- File downloads.
- Local storage.
- IndexedDB.
- Cross-tab coordination.
- Credential persistence.
- Session recovery.
- Language switching.
- Export.

Where a browser lacks a required capability, provide a truthful fallback or compatibility message.

Do not classify Playwright WebKit testing alone as complete verification of real Safari compatibility.

Produce a browser compatibility matrix that distinguishes genuine browser testing from emulation.

---

## 21. Cloudflare Relay, Security and Credential Handling

Audit the existing live Cloudflare Worker:

`anyconverter-kaggle-proxy.asammad48.workers.dev`

The relay reportedly forwards requests without storing the user's Kaggle credentials.

Verify this independently.

Review:

- Authentication flow.
- Credential transmission.
- HTTPS.
- Request logging.
- Cloudflare observability settings.
- Error logging.
- CORS configuration.
- Allowed origins.
- Allowed methods.
- Request validation.
- Destination URL restrictions.
- Request body limits.
- Response size limits.
- Rate limiting.
- Timeouts.
- Abuse prevention.
- Retry behaviour.
- Open-proxy risks.
- Server-side request forgery.
- Secret leakage.
- Credential retention.
- Third-party script access.

Verify that user credentials are not exposed through:

- Console logs.
- Analytics.
- URLs.
- Browser history.
- Error reports.
- Generated project files.
- Source code.
- Repository history.
- Screenshots.
- Test artifacts.

Review the "Keep my key on this device" option.

Document where the key is stored, how long it remains, who can access it and how the user removes it.

Evaluate safer credential-storage alternatives.

Do not describe ordinary browser storage as a secure credential vault.

Provide explicit consent and a clear remove-credentials function.

Verify actual privacy disclosures for information sent to Kaggle, the Cloudflare relay and other external providers.

Test all security-policy interactions, including HTTP CSP headers and applicable HTML policies.

Confirm that production audio, video, workers, models and assets operate without unnecessarily weakening the security policy.

Do not change the live Worker deployment without explicit authorization.

---

## 22. Production Build and Deployment Package

The previous deployment configuration reportedly risked uploading approximately 2.2 GB of unnecessary local files.

Investigate and verify the correction.

Inspect the actual production deployment package.

Exclude unnecessary:

- Local model caches.
- Notebook artifacts.
- Temporary videos.
- Test recordings.
- Development assets.
- Local datasets.
- Debug logs.
- Credentials.
- Unnecessary dependencies.
- Generated evidence archives.
- Unused models.
- Build caches.

Verify required production assets remain available.

Measure:

- Build artifact size.
- Initial website download size.
- Creative Studio initial bundle size.
- Deferred model downloads.
- Deployment package size.

Test model downloads separately from ordinary website loading.

Verify environment configuration, production routing, security headers, caching, CDN behaviour and service-worker compatibility where applicable.

Run end-to-end tests against the actual production build.

A successful development-server test is insufficient.

---

## 23. Integration Risk: Development Branch 225 Commits Ahead

Treat the large development branch as a significant release integration risk.

Before recommending a merge:

- Verify the exact current branch.
- Verify the current main branch.
- Identify divergence.
- Review the complete diff.
- Identify shared components changed.
- Identify deleted files.
- Identify configuration changes.
- Identify routing changes.
- Identify dependency changes.
- Identify package-lock changes.
- Identify security-policy changes.
- Identify deployment changes.
- Identify localization changes.
- Identify SEO changes.

Perform an integration rehearsal in a separate authorized local branch or worktree.

Do not merge into the actual main branch.

Resolve any conflicts in the rehearsal environment.

Build and test the resulting integration candidate.

Run regression tests against existing AnyConverter functionality, including representative:

- Conversion tools.
- PDF tools.
- Image tools.
- Developer tools.
- Data tools.
- Financial calculators.
- Utility tools.
- Text tools.
- Existing navigation.
- Language switching.
- Search.
- Public routes.
- Sitemaps.
- Metadata.
- Shared styling.
- Existing analytics and monitoring integrations.

Verify Creative Studio does not introduce unnecessary AI model downloads or heavy dependencies to unrelated tools.

Do not modify unrelated tools unless required to correct a demonstrated regression.

Provide a documented integration and rollback strategy.

---

## 24. Accessibility and Privacy

Audit applicable WCAG 2.2 AA requirements.

Verify:

- Keyboard navigation.
- Focus management.
- Accessible dialogs.
- Accessible labels.
- Colour contrast.
- Reduced-motion preferences.
- Error announcements.
- Screen-reader compatibility.
- Logical heading structure.
- Accessible voice controls.
- Accessible export controls.
- Captions.

Run automated and manual accessibility checks.

Review privacy implications of:

- User-provided text.
- Generated images.
- Audio.
- Video.
- Credentials.
- Remote processing.
- Local storage.
- Analytics.
- Error reporting.
- External model usage.

Clearly communicate what remains on the user's device and what is transmitted externally.

Review all applicable model, asset, font, audio and software licenses for the intended distribution model.

---

## 25. Previous Phase Technical Debt Closure

Review every previous Creative Studio development phase, especially Phase 06, Phase 07, Phase 08, Phase 09 and subsequent implementation work.

Identify:

- Unresolved defects.
- Deferred requirements.
- Missing tests.
- Unverified evidence.
- Incomplete visual features.
- Outstanding owner-acceptance requirements.
- Previously reported but unverified corrections.

Verify existing `.acstudio` project compatibility.

Test:

- Project creation.
- Saving.
- Reopening.
- Editing.
- Asset import.
- Asset replacement.
- Serialization.
- Storyboard generation.
- VisualRecipe compilation.
- Charts.
- Educational diagrams.
- SVG animation.
- Character poses.
- 3D previews.
- Narration.
- Captions.
- Export.

Preserve historical evidence and previous branches.

Do not silently remove previously promised functionality.

If a previously planned feature is genuinely outside the approved release scope, record it transparently for owner review.

---

## 26. Mandatory Final Testing Matrix

Execute and document the following:

| Test category | Requirement |
|---|---|
| Real Kaggle custom-text generation | Mandatory |
| Real Kaggle topic-only generation | Mandatory |
| Unseen-topic generalization | Mandatory |
| Final reasoning-based master prompt | Mandatory |
| Mathematical accuracy | Mandatory |
| Scientific accuracy | Mandatory |
| Visual representation | Mandatory |
| Character consistency | Mandatory |
| Character motion | Verify supported capabilities |
| All eight recovery scenarios | Mandatory |
| Hidden-tab export | Mandatory |
| Browser crash recovery | Mandatory |
| Closed-tab recovery | Mandatory |
| Network recovery | Mandatory |
| Multiple-tab handling | Mandatory |
| Memory management | Mandatory |
| WebGPU generation | Mandatory where available |
| CPU fallback | Mandatory |
| English narration | Mandatory |
| Spanish narration | Mandatory |
| Danish narration | Mandatory |
| Urdu narration | Mandatory |
| Additional supported languages | Verified compatibility matrix |
| RTL captions and subtitles | Mandatory |
| MP4 export | Investigate, implement if feasible or obtain explicit deferral |
| WebM export | Mandatory |
| English interface | Mandatory |
| Spanish interface | Mandatory |
| Danish interface | Mandatory |
| Browser compatibility | Test and document actual support |
| Mobile responsiveness | Mandatory |
| Technical SEO | Mandatory |
| Relay security | Mandatory |
| Credential privacy | Mandatory |
| Production package verification | Mandatory |
| Main integration rehearsal | Mandatory |
| Existing AnyConverter regression | Mandatory |
| Production build | Mandatory |
| Rollback plan | Mandatory |

Use the statuses:

- PASS — real verification.
- PASS — simulated verification.
- FAIL.
- NOT TESTED.
- BLOCKED.
- NOT APPLICABLE — justified.
- DEFERRED — requires owner approval.

A simulated pass must never be presented as a real external integration pass.

---

## 27. Mandatory Evidence Package

Create:

`reports/creative-studio/production-readiness/`

Include:

- `EXECUTIVE_SUMMARY.md`
- `FINAL_PRODUCTION_READINESS_REPORT.md`
- `REMAINING_WORK_AND_GAP_ANALYSIS.md`
- `DEFECT_REGISTER.md`
- `PREVIOUS_PHASE_DEBT_REGISTER.md`
- `CODE_QUALITY_AUDIT.md`
- `KAGGLE_REAL_RUN_REPORT.md`
- `AI_SCRIPT_QUALITY_REPORT.md`
- `FACTUAL_ACCURACY_REPORT.md`
- `VISUAL_QUALITY_REPORT.md`
- `CHARACTER_ANIMATION_REPORT.md`
- `RECOVERY_TEST_REPORT.md`
- `HIDDEN_TAB_EXPORT_REPORT.md`
- `MEMORY_PERFORMANCE_REPORT.md`
- `VOICE_PROVIDER_COMPARISON.md`
- `VOICE_COMPATIBILITY_MATRIX.md`
- `AUDIO_QUALITY_REPORT.md`
- `EXPORT_COMPATIBILITY_REPORT.md`
- `UI_UX_AUDIT.md`
- `SEO_AUDIT.md`
- `LOCALIZATION_AUDIT.md`
- `BROWSER_COMPATIBILITY_MATRIX.md`
- `BLENDER_3D_INTEGRATION_STATUS.md`
- `SECURITY_AND_PRIVACY_AUDIT.md`
- `KAGGLE_SCALABILITY_REPORT.md`
- `MAIN_BRANCH_INTEGRATION_REPORT.md`
- `REGRESSION_TEST_REPORT.md`
- `DEPLOYMENT_PACKAGE_REPORT.md`
- `DEPLOYMENT_RUNBOOK.md`
- `ROLLBACK_PLAN.md`
- `KNOWN_LIMITATIONS.md`
- `OWNER_ACCEPTANCE_CHECKLIST.md`
- `EVIDENCE_INDEX.md`
- `SHA256SUMS`

Organize supporting artifacts into directories containing:

- Actual generated videos.
- Original scripts.
- Original generated images.
- Actual voice samples.
- English, Spanish, Danish and Urdu narration.
- Multilingual exported videos.
- Decoded frames.
- Editable project files.
- Browser screenshots.
- Before-and-after design comparisons.
- SEO reports.
- Performance measurements.
- Recovery test logs.
- Security verification evidence.
- Production build evidence.

Use SHA-256 checksums.

Verify that referenced files exist and are accessible.

Do not commit credentials or sensitive artifacts.

Avoid unnecessarily large binary files in Git. Use an authorized artifact-storage mechanism where appropriate.

---

## 28. Production Readiness Scoring

Provide a documented assessment using the following weights:

| Category | Weight |
|---|---:|
| Code quality and architecture | 10% |
| Creative Studio design and accessibility | 10% |
| AI script and factual quality | 10% |
| Visual and animation quality | 15% |
| Voice and multilingual audio | 15% |
| Website localization | 8% |
| SEO | 8% |
| Performance and memory management | 7% |
| Recovery and reliability | 5% |
| Security and privacy | 5% |
| Regression and integration compatibility | 4% |
| Deployment readiness | 3% |
| Total | 100% |

Minimum acceptance requirements:

- Overall weighted score of at least 95/100.
- Every category scores at least 90/100.
- Zero unresolved P0 defects.
- Zero unresolved P1 defects.
- Zero unresolved P2 defects unless explicitly accepted by the owner.
- All mandatory real tests pass.
- All eight recovery scenarios pass.
- Mandatory production builds pass.
- Mandatory regression tests pass.
- English, Spanish and Danish interface compatibility passes.
- English, Spanish, Danish and Urdu narration and export pass.
- No misleading claims about unsupported languages or features.
- No unresolved critical security vulnerabilities.
- No unresolved critical visual or audio defects.
- No unacceptable memory-related crashes within supported system requirements.
- Main integration rehearsal passes.
- Deployment package is verified.
- Rollback procedures are documented.

Scores cannot override failed mandatory release gates.

Do not assign passing scores to untested functionality.

Independent human review requirements must remain visible.

---

## 29. Autonomous Correction and Execution Protocol

Execute the work in this order:

1. Establish the exact repository and working-tree baseline.
2. Review previous phases and complete remaining-work analysis.
3. Identify production blockers and technical debts.
4. Audit security and credential handling before live external tests.
5. Correct code and architecture defects.
6. Correct memory-management problems.
7. Complete the multilingual voice implementation.
8. Correct UI/UX and localization defects.
9. Correct SEO defects.
10. Correct script-generation and visual-quality problems.
11. Execute real Kaggle tests.
12. Complete all recovery scenarios.
13. Verify hidden-tab export.
14. Verify supported browsers and devices.
15. Generate new multilingual production assets.
16. Run complete regression testing.
17. Perform the main-branch integration rehearsal.
18. Verify production build and deployment package.
19. Perform final evidence validation.
20. Prepare the final release recommendation.

Run correction and verification cycles until mandatory requirements pass or genuine blockers prevent completion.

Do not stop after identifying defects.

Do not manufacture successful results.

Do not reduce acceptance criteria to obtain a passing score.

If execution or compute limits prevent completion, preserve the exact work state and reproducible remaining steps.

---

## 30. Git and Release Management

Preserve the existing uncommitted work before performing corrections.

Review changes carefully.

Do not discard existing changes.

Use the latest authorized Creative Studio development branch or an appropriately isolated release-candidate branch.

Where existing repository authorization permits, create logical commits and publish the release-candidate branch with appropriate evidence.

Verify the actual remote commit after pushing.

Otherwise, prepare the changes locally and report what authorization is needed.

Do not:

- Merge into main.
- Force-push.
- Rewrite repository history.
- Deploy the website.
- Deploy changes to the live Cloudflare Worker.
- Modify unrelated production infrastructure.

Provide:

- Starting branch and commit.
- Final branch.
- Final implementation commit, if created.
- Final evidence commit, if created.
- Remote branch verification, if pushed.
- Complete changed-file summary.
- Integration rehearsal results.
- Remaining risks.
- Deployment status.

---

## 31. Final Questions Claude Must Answer

Your final report must independently answer:

1. Is the entire original Creative Studio vision implemented?
2. If not, what functionality remains missing?
3. What technical debts remain?
4. What issues did you discover that were not mentioned in this prompt?
5. Which of those issues did you correct?
6. What did the previous implementation incorrectly claim was complete?
7. What is the actual quality of the final generated scripts?
8. What factual errors remain possible?
9. What is the actual visual and animation quality?
10. Can Creative Studio generalize to unfamiliar topics?
11. Can all four mandatory narration languages produce exportable audio?
12. How many languages and voices are genuinely supported?
13. How many were actually tested?
14. Which providers were selected, and why?
15. What are the remaining model licensing limitations?
16. What is the status of MP4 export?
17. What is the real generation duration?
18. What happens when Kaggle is unavailable?
19. Is browser and session recovery reliable?
20. What happens on low-memory devices?
21. Are all three interface languages complete?
22. Is SEO production-ready?
23. Is the Cloudflare relay safe for the intended public use?
24. Is the architecture suitable for public users?
25. What are its scalability limitations?
26. Is Creative Studio ready for integration with main?
27. Could existing AnyConverter tools be affected?
28. What remains to be done before production?
29. What should the owner independently inspect?
30. Would you recommend deploying this application if you were personally responsible for its production reliability?

Answer these using evidence, not optimism.

---

## 32. Final Release Decision

Provide a concise executive summary with:

- Defects discovered.
- Defects corrected.
- Remaining defects by severity.
- Missing functionality.
- All test results.
- Actual production readiness scores.
- Evidence locations.
- Known limitations.
- Remaining owner decisions.
- Explicit production deployment status.

Use exactly one final release recommendation:

**GO — READY FOR INDEPENDENT OWNER ACCEPTANCE AND AUTHORIZED DEPLOYMENT**

or

**NO-GO — PRODUCTION DEPLOYMENT BLOCKED**

A GO recommendation is permitted only when all mandatory engineering gates have passed.

A GO recommendation does not authorize merging or deployment.

Begin the complete audit, correction, implementation and testing process now.

Deliver the final release candidate, actual generated assets, complete verification evidence and an independent assessment of everything that still remains to be done.