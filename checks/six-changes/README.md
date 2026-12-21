# Six changes — implementation review

Website: <https://bio-carbon-mu.vercel.app/>. Review gallery: <https://bio-carbon-mu.vercel.app/checks/six-changes/>. Local preview: <http://localhost:4173/>.

The implementation and verification artifacts are included with this update. Existing images and videos are reused; no dependency was added.

## Website files changed

- `responsive.css`: individual banner/media framing; the Technology principle's three authored lines; the three-card product selector; white homepage product surfaces; the shared Back to top appearance and docking; compact mobile footer rules scoped to 760px and below.
- `script.js`: responsive tab orientation and arrow keys, hash/history restoration, a single Back to top instance, collision avoidance, and a measured footer fallback for enlarged text.
- `pages/products.html`: the heading “Three recovered outputs” and the three selectable thumbnail/name/category cards. All original detail panels, text, facts, videos, animation, IDs, and enquiry links are retained.
- `products/index.html`: rebuilt from the source template.
- `404.html`: includes the existing shared script so it also has the shared control.

The shared footer markup and the desktop footer styles were not modified. The other generated pages have no content changes. The existing unrelated untracked asset was not used or modified.

## Checks performed

- All 9 public page/width cases at 320, 360, 375, 390, 414, 430, 768, 1024, 1366, 1440, and 1920px: **99 cases**. The legacy Impact route still redirects to About through the existing implementation.
- No horizontal overflow or broken images; exactly one shared Back to top control per page; correct control sizes and footer clearance.
- Technology principle: exactly three lines with leading plus signs, with text fitting inside the card at every tested width.
- Product cards: contained thumbnails, preserved IDs, correct categories and tab orientation; equal-height desktop cards; uniformly white homepage card, image, and text areas.
- Direct product hashes, refresh, homepage product links, history Back/Forward, orientation-specific arrow keys, and Back to top preserving the selected product at 390 and 1440px.
- All three product detail videos played, advanced, and retained contained framing on phone and desktop. Playback screenshots are included in `after/`.
- Every standard phone footer retains two columns, aligned yellow headings, a single-line email address, and left-aligned bottom text. At 200% text on all six phone widths, the measured fallback stacks the columns without overflow.
- Additional button checks cover 375 scroll positions across 8 routes at 320, 390, 768, and 1440px. The button does not overlap links, controls, or footer text. Menu hiding and smooth/reduced-motion scrolling are checked.
- Wider footer computed styles and geometry are identical in **40 comparisons** across 8 routes at 768, 1024, 1366, 1440, and 1920px. All 24 desktop footer screenshot pairs were compared. 21 PNG files are byte-identical; the three Products pairs differ by 19–20 tiny tagline edge pixels, within a 0.005% rasterization allowance. Footer typography, colors, spacing, dimensions, and positions are unchanged.
- Build, build freshness, static validation, JavaScript syntax, the existing browser suite, 52 HTTP resource/background checks, and process fixture checks pass. There is no configured lint command or package manager in this static project.

The original footer captures are reproducible using the HEAD version of `responsive.css` stored as `baseline-responsive.css`, with the unchanged shared footer markup. This avoids browser scroll-padding interfering with section screenshots. Other baseline captures were made before implementation.

## Commands

```powershell
.\build.ps1
.\validate.ps1
node --check script.js
node --check checks/six-changes-qa.cjs
.\checks\process-build.ps1
$ProgressPreference='SilentlyContinue'
.\checks\http.ps1
node checks/six-changes-qa.cjs after
node checks/six-changes-qa.cjs supplement
node checks/six-changes-qa.cjs local-final
```

The browser checks need a headless Chromium browser exposing port 9225 and the preview server on port 4173. Rapid browser view transitions are disabled inside the test browser to make automated history operations deterministic; website animations remain intact.

Physical devices, Safari/Firefox, and real device safe-area insets were not verified. Image framing was reviewed in Chromium previews; screenshots and raw measurements are available in this folder.
