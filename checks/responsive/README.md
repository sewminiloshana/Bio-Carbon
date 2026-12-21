# Responsive review

Open `/checks/responsive/` in the running website for a before-and-after mobile screenshot gallery and the full viewport matrix.

Preview: run `powershell -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1`, then open `http://localhost:4173/`.

Verified result: **90/90 page and viewport checks pass**, with no horizontal overflow, clipped text, broken images, undersized mobile body text or labels, or JavaScript runtime errors. Native touch/keyboard controls and the existing browser suite pass. All five videos load and fit the mobile viewport. Build freshness, static validation, 52 HTTP asset/background checks, and process configuration fixtures pass.

## Changed website files

- `responsive.css`: scoped phone and tablet typography, 20–24px gutters, media scaling, readable overlays and captions, larger touch targets, mobile navigation, process cards, forms, footer, and the Contact hero width correction. The desktop composition stays in the existing stylesheets.
- `pages/home.html`: replace the three joined feature headings with real word spaces.
- `pages/*.html`, `partials/footer.html`, and the CTA in `build.ps1`: insert whitespace after presentation line breaks so hiding a break never joins words.
- `script.js`: synchronize the menu breakpoint, expanded state, visibility for assistive technology, and keyboard access when resizing.
- `build.ps1`: load the responsive stylesheet after the existing styles. Regenerated the homepage and all seven inner pages.
- `404.html`: load the same responsive typography and spacing refinements.
- `serve.ps1`: serve JPEG and MP4 files with the correct media types in the working preview.

Company copy, brand fonts and colors, original assets, section order, animations, and existing page functionality are retained.

## Verification

`responsive-qa.cjs` captures real browser rendering at 320, 360, 375, 390, 414, 430, 768, 1024, 1440, and 1920px. It covers Home, About, Technology, Products, Projects, Partnerships, Contact, Privacy, and the 404 page, plus the legacy Impact redirect.

The checks inspect horizontal overflow at its source, image loading, text clipping, header overlaps, body/label sizes, touch targets, exact feature heading text, menus and Escape, product tabs, carousel controls, process chapters, contact validation and the long-message draft fallback. They also execute the existing browser suite. Reports and screenshots are saved in `before/` and `after/`.

Desktop screenshots are retained locally at 1440px and 1920px. Mobile screenshots are included in the gallery. These are Chromium responsive previews; physical devices and other browser engines were not used.

Existing checks were updated to match the current website: one active header link, decorative image alternatives, JPEG resources, and the configurable process interaction with its local video fixture.

Validation files changed: `validate.ps1`, `checks/browser.js`, `checks/http.ps1`, `checks/process-build.ps1`, and the new `checks/responsive-qa.cjs`. `checks/.gitignore` excludes the larger desktop screenshot files from publication. `checks/responsive/` contains the review page, reports, comparison image, and mobile screenshots.

At 1440px and 1920px all section geometry matches the original, except the Contact hero at 1440px where its overflowing width is corrected. The site has no configured lint command; JavaScript syntax and stylesheet structure checks pass.

Run:

```powershell
.\build.ps1
.\validate.ps1
.\checks\http.ps1
.\checks\process-build.ps1
node --check script.js
node --check circular-process.js
node --check checks/responsive-qa.cjs
```

To repeat browser captures, run a headless Chromium browser with remote debugging on port 9225, start the preview server, and run `node checks/responsive-qa.cjs after`.

This static website has no package manager, configured lint command, or external build dependency.
