# Functional verification

The Chromium walkthrough enters a brief in the actual studio, confirms six thumbnails, edits one headline, regenerates one treatment, downloads JSON, rejects a malformed import without timeline mutation, changes a stage style by hand, reapplies the storyboard and checks that native shot style changed. It saves three native archives, exports their films and saves and reopens a landscape archive offline in a fresh context. Another headline change and export exercise the existing native inspector path, and the saved edit is checked on reopen. The real localhost run is recorded in two clips because archive recovery uses a fresh browser context. It samples the preview at each shot. A continuous normal-speed editorial review remains pending.

[Walkthrough part 1](walkthrough/01-brief-through-export.webm) · [Walkthrough part 2](walkthrough/02-offline-reopen-edit-reexport.webm) · [Chromium result](logs/chromium-journey.json) · [Viewport result](logs/browser-matrix.json) · [Independent decode](logs/media-verification.json)

## Final UI audit

A separate Chromium test used actual controls for brief entry, thumbnail inspection, text edit, composition and duration changes, reorder, selective regeneration, recipe download, hostile JSON rejection, a valid manually changed JSON field, timeline replacement, playback, export, archive download, offline file reopen, native headline editing, and re-export. The test harness supplied the file to the native file chooser and populated the valid JSON field. Browser evaluation read project state and measured compilation without replacing UI actions. Cancellation used the adapter API directly. The existing recorded walkthrough documents the earlier six-film workflow, while this separate audit used a 10-second fixture.

[Actual actions, resource metrics and decode](audit/ui-resource-audit.json) · [Editable audit project](audit/audit-ui.acstudio)
