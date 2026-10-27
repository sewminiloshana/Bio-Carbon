# BCF LANKA

Current status: original-copy verification is blocked. Read `content-audit/report.html` before treating this working copy as client-approved. All eight original URLs are inaccessible from this environment. Existing page copy is not a verified restoration. The unapproved standalone Impact page has been removed from navigation; its old URL redirects to About. The four generated process stages have been removed rather than presented as the original five stages. Contact behaviour is unchanged.

The circular component lives in `circular-process.js`, `circular-process.css` and `partials/circular-process.html`, immediately after Technology and before Products. The homepage currently renders six illustrative states and supplied process photos; this sequence is not verified against the original five-stage Technology page. Its centered `.wide` section uses an 80-segment, full 360-degree green ring around one circular photo viewer. `content/original-process.json` remains unverified and the original wording is still required. `build.ps1 -Release` rejects the current unverified copy state; normal `build.ps1` continues to support local development. Netlify serves prebuilt HTML and does not run this optional local release gate automatically.

`checks/circular.html` is a clearly labelled QA fixture using synthetic labels and local photos. `checks/circular.html?test=1` runs synthetic pointer/keyboard/geometry tests with a deterministic frame clock. `checks/circular-runner.html?width=390` exercises an exact iframe viewport. Native physical gestures, native capture and compositor performance remain manual checks. The headless Edge launch failed during GPU initialization in this environment, so visual browser review remains outstanding. Never use fixture labels as company copy.

The existing static landing page and eight original-site routes, with a legacy Impact redirect. Original company wording remains unverified. No package manager, framework or external runtime dependencies are required to serve it.

## Edit and build

- `pages/home.html` preserves the homepage section structure, imagery and icons.
- `pages/*.html` contains the inner-page content.
- `partials/header.html` and `partials/footer.html` are shared templates.
- `build.ps1` defines routes, navigation and page-specific SEO metadata.
- `styles.css` retains the approved homepage styling and hover animations.
- `inner.css` adds reusable inner-page components and responsive rules.
- `script.js` handles the mobile menu, impact reveal and email enquiry form.

Run `powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1` after editing content or templates. The generated `index.html` and eight route directories are committed/deployed alongside source. Use `-Check` to check freshness. `validate.ps1` currently reports an existing missing homepage reference to `assets/project.png`; it was left unchanged while this task was limited to the circular section.

## Preview

Use `powershell -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1` and open `http://localhost:4173`. Generated pages use document-relative CSS, JavaScript, logo and image paths: `./` on the homepage and `../` in route folders. You may also open `index.html` or an inner page's `index.html` directly; the script adapts directory navigation to `index.html` for `file://` previews. The local server redirects `/about` to `/about/`, preserving query parameters, so relative assets resolve correctly on direct visits and refresh. Unknown routes return a real 404. The loopback TCP server is intended only for local preview.

Open `/checks/browser.html` in a browser for the executable checks at 390px, 834px and 1440px. They exercise all eight pages, overflow, mobile menu, native navigation/history, form validation and the long-enquiry copy fallback. No email handler is opened. The browser checks passed in headless Chrome at all three widths, including loaded/parsed stylesheets, approved font, layout, navigation/history, mobile menus and enquiry validation. Direct file previews of the homepage and nested About page were also visually inspected. Run `powershell -NoProfile -ExecutionPolicy Bypass -File .\checks\http.ps1` while the preview is running to check direct visits, refreshes, directory redirects, resource MIME types and CSS background images.

## Netlify

Deploy this existing directory, with publish directory `.` and no build command. All pages are already generated. `netlify.toml` records the configuration. Native directory-index routing provides clean URLs and refresh support; there is no SPA catch-all. An unknown URL uses `404.html`.

The production domain is not configured in this checkout. Add canonical URLs, a domain-specific sitemap and absolute Open Graph image URLs after the intended production origin is confirmed.

## Contact workflow

The existing `info@bcflanka.com` email address is preserved. The form validates required fields and prepares a `mailto:` draft. It does not send messages or claim delivery. Long messages and unavailable email handlers have a visible copy fallback. No enquiry data is sent to a form service or saved to browser storage. A website form backend is not configured.

## Content provenance and outstanding verification

The requested reference, https://bcf-lanka.netlify.app/, could not be fetched by either the web reader or local HTTP client during implementation. No live About, leadership, contact or project-development text could be verified. Company-specific content therefore comes from the existing project and user brief. Names, phone numbers, postal addresses, investment details, technical capacities and completion claims have not been invented.

- Company leadership names/biographies and official contact details need confirmation against company material.
- Lindel project stage, capacity, approvals and operating status are deliberately not asserted. Imagery remains illustrative.
- Impact content distinguishes goals and potential benefits from verified outcomes; no quantitative savings or achievements are claimed.
- Product descriptions are qualitative. Specifications, applications and availability require confirmation.
- General pyrolysis explanation was cross-checked against the US Department of Energy: https://www.energy.gov/cmei/fuels/thermochemical-conversion-processes and EIA: https://www.eia.gov/tools/glossary/index.php?id=Pyrolysis. These explain the general process, not BCF LANKA's equipment or performance.
- The privacy notice describes this website's implementation. Company-wide data handling and retention need confirmation by the company before publication.

Original assets are retained in `assets/` and `LOGO/`; no screenshot is rendered as a whole webpage.
# Bio-Carbon
