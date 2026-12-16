# AnyConverter Creative Studio — Final Production Readiness, Quality Assurance and Release Certification

## 1. Mission

You are acting as the principal software architect, senior frontend engineer, backend engineer, QA lead, SEO specialist, accessibility specialist, localization engineer, security engineer, audio engineer, visual production specialist and DevOps engineer responsible for the final production readiness of AnyConverter Creative Studio.

This is the final engineering closure before production deployment.

Your responsibility is to independently audit, identify, reproduce, fix, test and verify all remaining defects across Creative Studio and its integration with the existing AnyConverter platform.

Do not merely generate recommendations or an audit report. Implement the necessary corrections and provide independently verifiable evidence.

Do not begin another feature development phase.

Do not deploy, merge into the production branch or publish production changes without explicit owner approval.

---

## 2. Repository and Historical Baseline Verification

Before modifying any code:

- Identify the latest authorized Creative Studio development branch and exact commit.
- Verify the local and remote repository state.
- Review the complete Creative Studio implementation plan, including the Creative Studio Better Implementation folder, if present.
- Review all previous phase requirements, implementation reports, handoff documents, correction reports and outstanding obligations.
- Review all available generated assets and production evidence.
- Identify unresolved defects from previous phases.
- Review previous independent visual quality assessments.
- Identify features that were described as complete but were never independently verified.
- Verify whether previously reported fixes actually exist in the current source code.
- Preserve previously published evidence and historical branches.

Do not assume that a feature is complete simply because an earlier report says it is complete.

Create a consolidated defect register containing:

- Defect ID
- Affected component
- Severity
- Reproduction steps
- Expected behaviour
- Actual behaviour
- Root cause
- Required correction
- Implementation status
- Verification evidence

Classify defects as P0, P1, P2 or P3.

Work through all authorized corrections autonomously without requesting approval after every individual fix. Escalate only genuine blockers involving credentials, destructive actions, paid services, major scope changes or external dependencies.

---

## 3. Complete Code Quality and Architecture Audit

Review all Creative Studio source code and shared platform components affected by its implementation.

Investigate and correct:

- Architectural inconsistencies
- Duplicate code
- Unused code and dead components
- Excessively large components
- Incorrect abstractions
- TypeScript type-safety issues
- Unsafe use of `any`
- Unhandled promises
- Race conditions
- Memory leaks
- Event listener leaks
- Unnecessary re-rendering
- Improper state management
- Incorrect React lifecycle behaviour
- Inconsistent validation
- Improper exception handling
- Hardcoded configuration
- Hardcoded URLs
- Hardcoded user-facing text
- Dependency conflicts
- Deprecated APIs
- Circular dependencies
- Incorrect asynchronous workflows
- Silent failures
- Inconsistent error messages
- Browser compatibility problems
- Resource cleanup issues
- Rendering and export inconsistencies

Review the boundaries between:

- Creative Studio editor
- Storyboard generation
- VisualRecipe compiler
- Timeline engine
- Rendering engine
- Audio engine
- Animation engine
- Asset management
- AI orchestration
- External generation providers
- Project serialization
- Import and export
- Localization
- Existing AnyConverter tools

Avoid unnecessary architectural rewrites. Make targeted, maintainable corrections.

Run all applicable linting, type-checking, unit tests, integration tests and production builds.

There must be no unresolved critical compilation or runtime errors.

---

## 4. Creative Studio UI/UX and Design Audit

Perform a complete visual and functional audit of every Creative Studio screen and interaction.

The application must look and behave like a professional creative production application rather than an experimental engineering interface.

Use actual browser screenshots and real interaction testing.

Review:

### Studio entry experience

- Studio landing page
- Main navigation
- Project creation
- Templates
- Recent projects
- Empty states
- Onboarding
- Loading states
- Error states
- Help and guidance
- Tool discoverability

### Editor experience

- Main canvas
- Timeline
- Storyboard
- Scene management
- Layer management
- Properties inspector
- Asset library
- Audio controls
- Voice controls
- Animation controls
- Export settings
- Preview controls
- Undo and redo
- Save and reopen
- Keyboard shortcuts
- Drag-and-drop behaviour

### Visual consistency

- Typography
- Font weights
- Colour palette
- Spacing
- Borders
- Icons
- Buttons
- Tooltips
- Dropdowns
- Dialogs
- Sidebars
- Scrollbars
- Focus indicators
- Active and inactive states
- Visual hierarchy
- Alignment
- Component consistency
- Light and dark themes, where supported

Identify and correct:

- Overlapping text
- Clipped elements
- Broken layouts
- Excessive whitespace
- Unnecessary interface complexity
- Inconsistent button sizes
- Incorrect alignment
- Missing feedback
- Misleading controls
- Buttons that appear functional but do nothing
- Hidden or inaccessible settings
- Unnecessary horizontal scrolling
- Poorly designed dialogs
- Incorrect canvas scaling
- Timeline overflow

Test at representative viewport widths including:

- 360 px
- 390 px
- 768 px
- 1024 px
- 1280 px
- 1440 px
- 1920 px
- 2560 px

Where a complete mobile editing experience is not technically supported, provide a truthful, usable mobile experience or clearly communicate its limitations.

Verify Chrome, Edge, Firefox and Safari where testing infrastructure permits.

Do not claim browser compatibility for browsers that have not actually been tested.

---

## 5. Generated Visuals, Animation and Video Quality

This section is mandatory.

Previous engineering success does not automatically establish acceptable creative output quality.

Generate new representative videos using the final corrected production pipeline.

Inspect the actual videos, decoded frames, audio tracks and editable project files.

### Visual representation

Verify:

- Visual relevance to the prompt
- Semantic accuracy
- Consistent character appearance
- Consistent object appearance
- Correct scene composition
- Meaningful backgrounds
- Appropriate camera angles
- Visual depth
- Lighting
- Shadows
- Perspective
- Proportions
- Colour consistency
- Readable typography
- Correct scientific representations
- Accurate educational diagrams
- Correct chart values
- Meaningful visual storytelling

Reject outputs that technically render but fail to communicate the requested concept.

### Character motion

Where character animation is supported, inspect:

- Walking cycles
- Running cycles
- Standing poses
- Arm movement
- Leg movement
- Body movement
- Joint deformation
- Foot-ground contact
- Foot sliding
- Floating characters
- Incorrect movement direction
- Character teleportation
- Sudden pose changes
- Unnatural rotation
- Motion continuity
- Facial expressions
- Lip synchronization, where supported
- Interaction with environmental objects

Do not represent a static image moving across the screen as genuine character walking.

### Video production

Verify:

- Scene transitions
- Camera movement
- Animation timing
- Frame consistency
- Visual continuity
- Audio synchronization
- Text synchronization
- Caption timing
- Frame pacing
- Motion smoothness
- Export duration
- Aspect ratio accuracy
- Preview-to-export consistency
- Absence of unintended black frames
- Absence of frozen frames
- Absence of corrupted frames

Test all supported output resolutions, frame rates and aspect ratios.

At minimum, verify supported landscape, portrait and square formats.

### Test categories

Generate representative videos covering:

1. Educational explainer
2. Scientific animation
3. Technical or engineering illustration
4. Business presentation
5. Product advertisement
6. Data-driven infographic
7. Character-based storytelling
8. Character walking and movement
9. Cinematic or suspense scene
10. Social media short
11. Multilingual narrated video
12. 3D object or environment, where genuinely supported

Assess actual visual communication quality, not merely whether a video file exists.

---

## 6. Blender, 3D, AI and External Provider Integration

Review the previously defined end-to-end creative production architecture.

Identify the actual implementation status of:

- Blender
- 3D models
- glTF and GLB
- Character rigging
- Skeletal animation
- 3D cameras
- 3D lighting
- 3D rendering
- Hugging Face integration
- Kaggle notebook integration
- AI image generation
- AI video generation
- Text-to-speech generation
- Image-to-video generation
- Text-to-video generation
- Remotion, if used
- FFmpeg or equivalent media processing
- Native browser rendering
- External compute providers

For every integration, classify its status as:

- Fully implemented and verified
- Implemented but partially verified
- Experimental
- Configured but unavailable
- Not implemented
- Outside the authorized release scope

Verify the complete production workflow wherever it exists:

User prompt → intent analysis → storyboard → visual planning → provider selection → asset generation → asset validation → project assembly → animation → narration → preview → final rendering → export.

Confirm that externally generated assets can be imported, validated, edited, saved and reused.

Review model licenses, attribution requirements, commercial usage rights and provider restrictions.

Do not silently introduce paid API usage.

Do not fabricate provider responses, credentials, generation results or integration evidence.

If Kaggle, Hugging Face or Blender is part of the agreed production scope but cannot be verified, report it as a release blocker or explicitly seek owner approval to exclude it from this release.

Do not expose experimental functionality to production users as a fully working feature.

---

## 7. Complete Technical SEO Audit

Audit Creative Studio and all affected AnyConverter public pages.

Verify the currently applicable official Google Search guidance rather than relying on outdated SEO assumptions.

### On-page SEO

Review and correct:

- Unique page titles
- Meta descriptions
- H1 headings
- Heading hierarchy
- Descriptive content
- Internal linking
- Image alternative text
- Open Graph metadata
- Social sharing metadata
- Semantic HTML
- Descriptive anchor text
- Public feature documentation
- Duplicate content

### Technical SEO

Review:

- Canonical URLs
- XML sitemaps
- Robots.txt
- Indexability
- HTTP status codes
- Redirect behaviour
- Broken links
- Crawlability
- Server-side rendering or prerendering, where applicable
- JavaScript-rendered content accessibility
- Duplicate URLs
- Query parameter handling
- Trailing slash consistency
- HTTPS consistency
- Sitemap references
- Noindex directives

Ensure that:

- Public landing pages and meaningful feature pages are discoverable and indexable where intended.
- Private user projects are not indexed.
- Temporary exports and sensitive generated content are not indexed.
- Internal editor routes are not accidentally exposed to search engines.
- Staging environments are not indexed.
- Production indexing is not accidentally blocked by staging configuration.
- Private content is protected through actual access controls, not merely robots.txt.

### Structured data

Validate relevant structured data, where applicable and supported:

- WebApplication
- SoftwareApplication
- BreadcrumbList
- Organization
- WebSite
- Other genuinely applicable schema types

Do not add fabricated ratings, reviews, pricing, features or misleading structured data.

### Multilingual SEO

Verify English, Spanish and Danish public pages.

Check:

- Correct language codes
- Self-referencing canonical URLs
- Reciprocal hreflang declarations
- Appropriate x-default configuration
- Localized titles
- Localized meta descriptions
- Localized page content
- Language-specific sitemap entries
- Correct language switching
- URL consistency

Do not canonicalize valid translated pages to the English version unnecessarily.

### Performance

Measure representative public landing pages using Lighthouse and other available tools.

Investigate:

- Largest Contentful Paint
- Interaction to Next Paint where measurable
- Cumulative Layout Shift
- JavaScript bundle size
- Unnecessary dependencies
- Render-blocking resources
- Asset optimization
- Image loading
- Font loading
- Lazy loading
- Caching
- Code splitting

Use current official Core Web Vitals thresholds.

Target a Lighthouse SEO score of at least 95 for representative public landing pages, while separately assessing accessibility, performance and actual SEO correctness.

Do not claim that a high Lighthouse SEO score guarantees indexing, rankings or organic traffic.

---

## 8. Complete English, Spanish and Danish Localization

AnyConverter currently requires complete compatibility across:

- English — en
- Spanish — es
- Danish — da

All three languages must receive equal functional support.

Audit every user-facing string throughout Creative Studio.

Include:

- Navigation
- Menus
- Buttons
- Headings
- Forms
- Input placeholders
- Validation messages
- Error messages
- Loading messages
- Success notifications
- Tooltips
- Dialogs
- Templates
- Editor controls
- Timeline controls
- Scene controls
- Animation controls
- Voice settings
- Export settings
- Project management
- AI generation settings
- Help content
- Accessibility labels
- Metadata
- Legal and privacy notices where applicable

### Localization requirements

- No untranslated English strings in Spanish or Danish interfaces except legitimate technical names.
- No visible raw translation keys.
- No missing translation keys.
- No inconsistent terminology.
- No hardcoded user-facing strings unless explicitly justified.
- Correct grammatical structure.
- Correct special characters.
- Correct pluralization.
- Correct number formatting.
- Correct date formatting.
- Correct decimal formatting.
- Correct locale switching.
- Locale persistence after refreshing.
- Locale persistence when opening saved projects, according to defined product behaviour.
- Correct handling of longer translated text.
- No layout overflow caused by translations.

Verify Danish characters such as æ, ø and å.

Verify Spanish accented characters, ñ and inverted punctuation.

Test the complete project creation, editing, saving, reopening, narration and export workflow independently in all three interface languages.

Produce side-by-side screenshots of equivalent workflows.

Create an automated translation-key completeness check to prevent future localization regressions.

Do not translate user-generated project content automatically unless the user requests it.

---

## 9. Universal Multilingual Voice and Narration System

The language of the Creative Studio interface must be independent of the narration language.

A user operating the application in English must be able to generate Urdu narration.

A user operating the application in Danish must be able to generate Spanish narration.

The voice system must not be artificially limited to the three website interface languages.

### Priority voice languages

Verify available voices for:

- English
- Spanish
- Danish
- Urdu

Where supported by configured providers, also verify:

- Hindi
- Arabic
- French
- German
- Portuguese
- Italian
- Turkish
- Persian
- Bengali
- Punjabi
- Chinese
- Japanese
- Korean
- Russian
- Indonesian
- Malay
- Dutch
- Swedish
- Norwegian
- Polish
- Ukrainian
- Vietnamese
- Thai
- Other languages genuinely available through the configured providers

This list is not a hardcoded maximum.

Discover supported languages and voices from actual provider capabilities.

### Voice provider architecture

Review all implemented providers, including browser-native speech synthesis, cloud providers and AI voice services.

Where appropriate, normalize provider capabilities through a maintainable voice registry.

Each voice should expose relevant metadata:

- Provider
- Voice ID
- Display name
- Language
- Locale
- Accent
- Style
- Voice characteristics, where supplied
- Supported audio formats
- Speed support
- Pitch support
- Emotional style support, where available
- Generation availability
- Export compatibility
- Cost or usage limitations, where available

Do not invent provider capabilities.

Do not advertise voices that cannot actually be used.

Clearly distinguish between:

- Browser-dependent preview voices
- Export-compatible voices
- Cloud-generated voices
- Local voices
- AI-generated narration

### Voice selection experience

Implement or correct:

- Language selection
- Voice selection
- Search and filtering
- Voice preview
- Accent selection where supported
- Speed controls
- Pitch controls where supported
- Volume controls
- Voice availability indicators
- Provider error feedback
- Audio regeneration
- Scene-specific narration
- Multiple speakers where already supported
- Audio replacement
- Voice persistence within saved projects

### Urdu and right-to-left compatibility

Urdu requires dedicated verification.

Test:

- Urdu Unicode text
- Right-to-left text direction
- Urdu punctuation
- Appropriate font rendering
- Correct joining of Urdu characters
- Mixed Urdu and English text
- Numbers within Urdu sentences
- Narration pronunciation
- Caption rendering
- Subtitle positioning
- Text clipping
- Exported video typography

Also test applicable right-to-left requirements for Arabic, Persian and other supported RTL languages.

Do not use an English voice to read Urdu text while presenting the result as genuine Urdu narration.

### Narration quality

Listen to actual generated audio samples where supported by the environment.

Verify:

- Natural pronunciation
- Correct language
- Clear speech
- Appropriate pauses
- Sentence rhythm
- Consistent volume
- Absence of clipping
- Absence of distortion
- Absence of unintended silence
- Correct narration duration
- Background music balance
- Audio fade-in and fade-out
- Synchronization with scenes
- Synchronization with subtitles

Test short and long narration, mixed-language text, names, dates, numbers and technical terminology.

Where human listening or pronunciation verification is unavailable, explicitly record that limitation.

### Audio export

A voice preview that plays successfully is not sufficient.

Confirm that narration is included in the final exported video wherever the feature is advertised as export-compatible.

Verify:

- Actual audio track exists
- Correct audio codec
- Correct duration
- Audio-video synchronization
- Saved project persistence
- Reopened project playback
- Offline compatibility where promised
- Repeatable exports

Produce a voice compatibility matrix covering every genuinely available language and provider.

For each language record voice availability, preview success, generation success, export success, pronunciation review and remaining limitations.

Unsupported or unverified languages must be clearly identified.

---

## 10. Prompt-to-Video Generalization Testing

Creative Studio must not work only for the exact demonstration prompts used during previous development phases.

Test unfamiliar prompts that were not used during implementation.

Include prompts in English, Spanish, Danish and Urdu where multilingual input is supported.

Include:

- Simple prompts
- Complex prompts
- Ambiguous prompts
- Long prompts
- Educational prompts
- Technical prompts
- Business prompts
- Scientific prompts
- Character-based prompts
- Multiscene stories
- Different visual styles

Verify that the application generates content according to actual prompt meaning rather than always selecting the same predefined scenes.

Identify hardcoded demonstration-specific logic.

Remove inappropriate prompt-specific assumptions.

Do not imply that a deterministic template engine has unrestricted generative AI capabilities.

If arbitrary prompt-to-video generation is not fully implemented, clearly communicate the actual supported boundaries.

---

## 11. Performance and Resource Management

Audit the complete application lifecycle.

Measure:

- Initial loading time
- Editor initialization
- Project loading
- Timeline responsiveness
- Canvas responsiveness
- Asset import time
- Voice generation time
- Preview generation
- Export duration
- CPU utilization
- GPU utilization where measurable
- Memory consumption
- Network usage
- Large project behaviour
- Repeated exports

Test representative small, medium and large projects.

Verify:

- Object URL cleanup
- Audio buffer cleanup
- Canvas resource cleanup
- Video decoder cleanup
- Worker termination
- Timer cleanup
- Cancellation of long-running operations
- Recovery after generation failures
- Temporary file cleanup
- Browser tab recovery where supported
- Prevention of unlimited retry loops

Ensure that Creative Studio does not unnecessarily increase the initial JavaScript bundle or degrade the performance of existing AnyConverter tools.

Lazy-load heavy studio-specific dependencies where appropriate.

---

## 12. Security, Privacy and Production Safety

Conduct a targeted security audit.

Review:

- Dependency vulnerabilities
- Exposed API keys
- Secrets committed to source control
- Client-side secret leakage
- Authentication and authorization where applicable
- Unsafe file uploads
- File type validation
- File size limits
- Malicious SVG handling
- HTML injection
- Cross-site scripting
- Path traversal
- Unsafe external URLs
- Server-side request forgery
- Archive extraction safety
- Archive size limits
- Resource exhaustion
- Uncontrolled API usage
- Rate limiting
- Provider timeouts
- Retry limits
- Content security policy compatibility
- Temporary file handling
- Sensitive information in logs
- Telemetry privacy
- User-generated project privacy

Ensure that API credentials are not bundled into public frontend code.

Document what user content is processed locally and what content is sent to external services.

Verify that privacy disclosures accurately reflect actual behaviour.

Review all applicable third-party asset licenses and commercial usage restrictions.

Do not silently change authentication, billing or privacy policies without authorization.

---

## 13. Accessibility Verification

Audit public pages and Creative Studio interfaces against applicable WCAG 2.2 AA requirements.

Review:

- Keyboard navigation
- Focus management
- Accessible dialogs
- Accessible buttons
- Screen reader labels
- Form labels
- Contrast
- Reduced-motion preferences
- Error announcements
- Meaningful image alternative text
- Logical heading structure
- Keyboard accessibility of editor controls
- Captions and subtitles
- Accessible audio controls

Run automated accessibility checks and perform manual keyboard testing.

Document any inherently complex canvas interactions that cannot yet provide equivalent accessibility.

Do not claim complete WCAG compliance based solely on an automated score.

---

## 14. Full Regression Testing

Verify every previously implemented Creative Studio capability.

Review and test all phases through the latest authorized development phase.

Include:

- Project creation
- Project serialization
- Existing project compatibility
- Project import
- Project export
- Asset import
- Asset replacement
- Cropping
- Image editing
- Video editing
- Device mockups
- Character poses
- SVG animation
- 3D previews
- Charts
- Semantic diagrams
- Educational primitives
- Storyboard planning
- VisualRecipe compilation
- Scene editing
- Typography
- Audio
- Narration
- Voice switching
- Language switching
- Save and reopen
- Preview
- Final export

Verify backward compatibility with representative existing `.acstudio` files.

Existing projects must not become unusable after the final corrections.

Also run regression tests against existing AnyConverter tools and website functionality affected by shared components, routes, styling, dependencies or build configuration.

Do not modify unrelated tools unless necessary to fix a demonstrated regression.

---

## 15. Production Environment and Deployment Rehearsal

Prepare and test a production-equivalent build without deploying it to live users.

Verify:

- Production build commands
- Environment variables
- Environment validation
- API configuration
- Provider configuration
- Asset paths
- Public URLs
- Base paths
- Routing
- Static assets
- CDN compatibility
- Cache configuration
- Error handling
- Source map policy
- Logging
- Monitoring hooks
- Feature flags
- Rollback procedures

Run the production build locally or in an authorized isolated staging environment.

Perform end-to-end testing against the actual production build rather than relying exclusively on the development server.

Create a deployment runbook containing:

- Pre-deployment checks
- Required environment variables without secret values
- Build instructions
- Deployment instructions
- Database migration requirements, if any
- Post-deployment smoke tests
- SEO verification
- Provider availability verification
- Monitoring requirements
- Rollback instructions
- Known operational limitations

Do not execute production deployment.

---

## 16. Mandatory Verification Evidence

Create a dedicated evidence directory, following the repository's existing conventions, preferably:

`reports/creative-studio/production-readiness/`

Include:

- `FINAL_PRODUCTION_READINESS_REPORT.md`
- `EXECUTIVE_SUMMARY.md`
- `DEFECT_REGISTER.md`
- `CODE_QUALITY_AUDIT.md`
- `UI_UX_AUDIT.md`
- `VISUAL_QUALITY_AUDIT.md`
- `SEO_AUDIT.md`
- `LOCALIZATION_AUDIT.md`
- `VOICE_COMPATIBILITY_MATRIX.md`
- `INTEGRATION_STATUS.md`
- `SECURITY_AUDIT.md`
- `ACCESSIBILITY_AUDIT.md`
- `PERFORMANCE_REPORT.md`
- `REGRESSION_TEST_REPORT.md`
- `BROWSER_COMPATIBILITY_MATRIX.md`
- `DEPLOYMENT_RUNBOOK.md`
- `ROLLBACK_PLAN.md`
- `KNOWN_LIMITATIONS.md`
- `OWNER_ACCEPTANCE_CHECKLIST.md`
- `EVIDENCE_INDEX.md`
- `SHA256SUMS`

Organize supporting evidence into appropriate directories for:

- Before-and-after screenshots
- Browser tests
- Mobile and desktop layouts
- English UI
- Spanish UI
- Danish UI
- Urdu and RTL rendering
- Voice samples
- Generated videos
- Decoded video frames
- Editable projects
- Production build evidence
- SEO reports
- Performance reports
- Test logs

Generate SHA-256 checksums for evidence artifacts.

Verify that all evidence referenced in reports actually exists.

Publish appropriately sized evidence using the authorized repository or artifact storage mechanism. Do not commit credentials, private user information, restricted assets or unnecessarily large binaries.

Separate newly generated evidence from historical evidence.

Do not reuse previous outputs as proof that newly modified code works.

---

## 17. Final Scoring and Release Gates

Evaluate each category out of 100.

| Category | Weight |
|---|---:|
| Code quality and architecture | 12% |
| UI/UX and accessibility | 12% |
| Visual, animation and video quality | 16% |
| Technical SEO | 10% |
| English, Spanish and Danish localization | 10% |
| Multilingual voice and audio | 12% |
| Performance and reliability | 8% |
| Security and privacy | 8% |
| Regression and compatibility | 7% |
| Deployment readiness | 5% |
| Total | 100% |

Calculate scores using documented, reproducible criteria rather than subjective unsupported estimates.

Minimum release requirements:

- Overall weighted score of at least 95/100.
- Every individual category scores at least 90/100.
- Zero unresolved P0 defects.
- Zero unresolved P1 defects.
- Zero unresolved P2 defects unless explicitly accepted by the owner.
- All mandatory production builds pass.
- All mandatory regression tests pass.
- No unresolved critical or high-risk exploitable security vulnerabilities.
- All required interface translation keys are complete.
- English, Spanish and Danish workflows are verified.
- Urdu, English, Spanish and Danish narration and export are verified for the required production voice configuration.
- No misleading claims about unsupported voice languages.
- No unresolved critical visual defects.
- No critical audio synchronization defects.
- No corruption of existing project files.
- No unintended regressions in existing AnyConverter tools.
- Production rollback plan is documented and validated where practicable.

Scores must never override failed mandatory release gates.

If a mandatory feature cannot be verified because of missing credentials, unavailable infrastructure, provider limitations or missing human review, report it as unverified.

Do not assign a passing score to functionality that has not been tested.

---

## 18. Autonomous Execution Protocol

Execute the work in the following sequence:

1. Repository and baseline verification.
2. Full technical and historical audit.
3. Consolidated defect discovery.
4. Root-cause analysis.
5. Code corrections.
6. UI/UX corrections.
7. Visual and animation corrections.
8. SEO corrections.
9. Localization corrections.
10. Voice and audio corrections.
11. Security and performance corrections.
12. Integration verification.
13. New asset and video generation.
14. Full regression testing.
15. Production build verification.
16. Independent evidence validation.
17. Deployment rehearsal.
18. Final release recommendation.

Repeat relevant audit, correction and verification cycles until mandatory requirements pass or genuine blockers are documented.

Do not stop after discovering defects.

Do not hide failures.

Do not lower acceptance criteria to make the release pass.

Do not delete tests to achieve a passing test count.

Do not replace real integrations with mocks and claim production compatibility.

Do not add unrelated features.

If execution limits prevent complete closure, preserve the exact state, completed work, outstanding defects and reproducible next steps. The release must remain blocked.

---

## 19. Git and Delivery Requirements

Work on the latest authorized Creative Studio development branch or an authorized release-candidate branch derived from it.

Preserve previous phase branches and historical evidence.

Do not force-push.

Do not rewrite repository history.

Do not merge into main or another production branch.

Use logical commits with meaningful commit messages.

Separate implementation corrections from final verification evidence where practical.

Publish all authorized source changes and final evidence.

Verify the actual remote branch tip after pushing.

Provide:

- Branch name
- Starting commit
- Final implementation commit
- Final evidence commit
- Final remote commit
- Changed files
- Test results
- Evidence links
- Remaining defects
- Remaining limitations
- Production deployment status

Confirm that no unauthorized production deployment occurred.

---

## 20. Final Owner Report

Your final response must provide a clear executive summary containing:

1. Total defects discovered.
2. Total defects corrected.
3. Remaining defects by severity.
4. Code quality score.
5. UI/UX score.
6. Visual and animation quality score.
7. SEO score.
8. English localization result.
9. Spanish localization result.
10. Danish localization result.
11. Urdu narration result.
12. Voice languages discovered.
13. Voice languages actually tested.
14. Voice languages verified for final export.
15. Browser compatibility results.
16. Blender and 3D implementation status.
17. Hugging Face and Kaggle integration status.
18. Security verification results.
19. Performance results.
20. Regression testing results.
21. Production build status.
22. Evidence locations.
23. Weighted production readiness score.
24. Remaining owner acceptance requirements.

Conclude using exactly one release status:

- **GO — READY FOR OWNER ACCEPTANCE AND AUTHORIZED DEPLOYMENT**
- **NO-GO — PRODUCTION DEPLOYMENT BLOCKED**

A GO recommendation is permitted only when all mandatory engineering release gates have passed.

A GO recommendation is not permission to deploy.

The final deployment decision remains with the owner.

Begin the complete audit and implementation now. Continue through correction, verification and evidence publication within the authorized scope. Deliver a production-ready release candidate, not merely a list of recommendations.