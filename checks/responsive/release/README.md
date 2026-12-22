# Publication responsive review

The current site passed 189 page/viewport layout checks: nine routes at 21
widths from 320px to 3840px. No horizontal overflow, clipped text, broken images,
header overlap, undersized mobile body text, or page JavaScript errors were found.

Widths: 320, 360, 375, 390, 414, 430, 540, 600, 760, 768, 820, 834, 912,
1024, 1100, 1280, 1366, 1440, 1920, 2560, 3840.

The final interaction run passes product tabs, carousel controls, process chapters,
keyboard process controls, native touch dragging, native touch navigation and
Escape, landscape navigation, contact validation/draft fallback, redirects,
reveal animations, and the existing browser regression suite.

The first combined run's native touch-menu result was captured immediately after
a pointer-captured drag. The final focused run waits for that gesture to finish
before sending an unrelated tap. It also waits for lazy process media to become
ready and brings the test page to the foreground. No application interaction code
was changed to accommodate the test. The detailed final interaction result is
`../release-interactions/results.json`; it supersedes the interaction fields in
the full matrix's `results.json`.

Run `node tools/check-responsive-release.cjs` for the complete matrix and
`node tools/check-responsive-release.cjs --interactions-only` for interactions.
The preview server should be running on port 4174.

The review uses local Chromium/Edge viewport and native input emulation. It does
not constitute physical-device testing across every browser engine.

The earlier image checks also pass: 46 feedstock quality/network checks and 24
conversation banner checks. Their reports are in `checks/feedstock-quality/`
and `checks/banner-update/`.
