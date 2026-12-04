# Browser compatibility

On the managed Linux Cloud VM, Chromium 156.0.8078.79 English and WebKit 27.2 Danish downloaded their test films after offline archive reopening. Firefox 157.0 Spanish and Chromium Danish reached offline reopening but timed out while waiting for downloads under concurrently running browser work. Those cases remain unverified. Desktop, tablet and mobile authoring checks use separate results. The first 27-case sweep had 20 successes and seven WebKit viewport assertion failures.

[Download and offline results](browser-testing/export-matrix.json) · [Initial viewport sweep](browser-testing/viewport-matrix.json) · [Corrected 27/27 viewport sweep](browser-testing/viewport-matrix-retest.json)

The corrected viewport run passed all 27 combinations. The isolated four-case export retest verified frame-accurate exports in Chromium EN and DA, Firefox ES, and WebKit DA after reopening each archive offline. All four runs reported zero page errors. These are browser-engine and locale spot checks on the Linux Cloud VM. [Corrected viewport results](browser-testing/viewport-matrix-retest.json) · [Completed export retest](browser-testing/export-matrix-retest.json)
