# Accessibility verification

The diagram editor now exposes localized names for step textboxes and per-step buttons. Relationship dropdowns show the current step names with positions to distinguish duplicate names. Editing a name updates its relationship choices without removing keyboard focus. Relationship deletion buttons identify the action and its numbered relationship. English, Spanish and Danish app routes supply visible gallery button names before JavaScript changes the page.

Reduced-motion authoring now uses the same preference as the canonical preview. The diagram checkbox initializes from the motion editor, which reads the operating system preference. Either control updates the other before preview redraw. A separate export policy was outside this correction.

The mobile inspector exposes its expanded state. Opening via the toolbar moves focus to the close button. Opening via the shot gallery focuses the editor summary. Closing the inspector or pressing Escape within it returns focus to the toolbar launcher.

## Measurements and evidence

- The static S20 keyboard and ARIA suite passed 8/8. See [static-a11y.log](accessibility/static-a11y.log).
- Chromium 156.0.8078.79 at 375×812 passed localized control names, a visible keyboard focus outline, a long relationship label confined to the viewport, reduced-motion synchronization, and mobile inspector focus restoration. See [quick-mobile.json](accessibility/quick-mobile.json).
- The 2px focus outline uses #3b82f6. Against the editor surface #151d2e and the input surface #1c263c, WCAG relative luminance gives contrast ratios of 4.58:1 and 4.10:1. The editor text token #f8fafc is 16.09:1 against #151d2e, and muted text #94a3b8 is 6.57:1. These are scoped token checks and do not measure every caption, export, state, or theme.

Actual assistive-technology narration, low-vision review of exported dense diagrams and captions, and a qualified accessibility sign-off remain external verification requirements. Browser role queries verify the computed accessible names and roles within the scripted path.

## Round 02 finalization

Round 02 rechecked the three locales and three viewports in Chromium, Firefox and WebKit. The tested editor routes preserved keyboard focus and reduced motion. Chromium also verified localized archive errors and suitability warnings without changing the authored title. Chart observations retain numerical zero and separate missing-value labels. Qualified screen-reader, low-vision and native-language assessments remain open. [Viewport results](round02/viewports.json) · [Editor verification](round02/localization-and-cleanup.json)
