# Local storage and offline round trip

The selected-asset cache uses IndexedDB when it opens successfully, with a bounded 64 MiB session-memory fallback. SHA-256 keys deduplicate identical selected bytes. A reduced PNG thumbnail accompanies cached source bytes. The Licenses tab shows cache usage and quota, offers persistence where supported and exposes cleanup. Cleanup is explicit and protects asset records in the current project. Portable project bytes live independently of this cache.

The offline authoring journey inserted five procedural references and reopened its archive with networking disabled. The discovery journey imported a selected Iconify SVG, disabled networking, then saved, exported and reopened the resulting archive. Browser storage can be cleared or quota-limited. Keep an editable project as a backup. [Browser journey](checks/asset-factory.json) · [Offline archive](exports/password-safety.acstudio) · [Selected icon archive](exports/selected-icon.acstudio)

The selected Tabler icon had cached source bytes and a generated thumbnail in IndexedDB before offline save and reopen. The curated smoke check matched the selected background's pinned SHA-256. The archived provider credits include the complete upstream MIT notice. [Cache and curated results](checks/asset-factory.json) · [Archived credits](checks/selected-icon-credits.txt)

The toolbar now offers **Prepare offline editor**. After an online visit, it caches the current locale’s editor scripts and styles, its local fonts, and its bundled visual sources. A route-scoped service worker supplies those resources offline. Projects and imported media continue to use project archives and the selected-asset cache. Site-wide cache cleanup preserves the Studio cache.

The Chromium test closed the browser process after setup, restarted with the same profile and networking disabled, then opened the editor route, recovered the Tabler asset from its archive, and exported the 18-second project using the real Export control. [Offline export](exports/offline-restart.webm) · [Codec check](checks/offline-restart-codecs.json)

The targeted update test started with the reviewed remote HTML and its corresponding scripts, cached the old editor, reloaded it offline and opened the portable project. The test server then switched to the corrected source. The editor refreshed its prepared resources, restarted Chromium in offline mode, opened the same archive and re-exported. The test checked both script version markers. [Update regression](checks/offline-update.log) · [Offline export](exports/offline-restart.webm)
