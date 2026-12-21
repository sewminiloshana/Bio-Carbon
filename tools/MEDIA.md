Media delivery maintenance
==========================

The website remains prebuilt static HTML with no runtime dependencies. The
original media in assets/ is preserved. Generated AVIF/WebP/MP4 files and their
dimensions/quality ladder are recorded in content/media-manifest.json.

Normal build: powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
Freshness/links: powershell -NoProfile -ExecutionPolicy Bypass -File validate.ps1
Preview with gzip, AVIF MIME and MP4 byte ranges: node tools/preview-server.cjs 4174

To regenerate media after changing an original, install sharp, ffmpeg-static and
ffprobe-static in a separate temporary tools directory. Set BCF_MEDIA_TOOLS to
that directory's node_modules, then run node tools/optimize-assets.cjs and build.
The default tools directory is %TEMP%/bcf-performance-tools/node_modules.
Do not overwrite the source images/videos. If encoder settings change, version
the generated filename suffix before publishing: immutable URLs must never be
reused for different encodings. The regular build needs only Node and PowerShell.

The performance scripts require a headless Chromium/Edge remote debugging port.
Network tests use four isolated browsers at 9225–9228; layout tests use 9229 and
delivery fallbacks use 9230. QA_ORIGIN selects the preview. Save the original
HTML/CSS/JS in a separate snapshot and serve it on 4180 for fair comparisons.
Lighthouse uses the temporary tools directory; its launcher requires permission
to start Edge. Raw reports and measured results are in checks/performance/.

Run performance-check.cjs, layout-media-check.cjs, lighthouse-check.cjs with
before/after arguments, then verify-delivery.cjs and build-performance-report.cjs.
Report network bytes cover a fixed 12-second top-of-page window, not every media
asset a visitor might eventually request. LCP/CLS/TBT are lab measurements;
real-user INP cannot be derived from these tests.
