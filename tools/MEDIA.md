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

Wide banners use their full rendered width when selecting responsive images;
mobile cover images reserve enough source pixels for their taller crop. Meeting
photos receive landscape renditions through their source resolution. Query strings
do not prevent an image from receiving responsive renditions.

media-bootstrap.js runs inline before the parser discovers images. Ordinary 3G
estimates and low reported downlinks retain native responsive image selection;
they no longer force a 480px image on a high-density phone. Save-Data and genuine
2G select compact images: up to 480px for small images, 768px for large content
photos and closing banners. Dense mobile screens also receive the full-detail
hero background unless data saving is active. Native lazy loading and reserved image
dimensions remain in place. Failed AVIFs try WebP, a compact WebP, then the original;
failed images retry the compact version when the browser returns online. The page
content and calls to action remain usable while imagery is loading.
When connection information improves, native image srcsets are restored so the
browser can load a sharper rendition. Explicit Save-Data keeps compact images.

The homepage process video is controlled only by the original draggable marker,
stage links and keyboard. It has no Play button and never continues playing after
a drag. The marker, selected frame and timestamp use the same progress value.
Requests are coalesced while a previous seek is pending, and metadata/data/seek
events retry the latest requested frame. A first touch attaches media immediately
even when the lazy observer has not fired. iOS prepares its decoder within that
gesture, immediately pauses, and reapplies the selected frame.

The `seek-v2` MP4 renditions contain no audio, use fast-start metadata and keyframes
every half second, and are published at new immutable URLs. The homepage has 240p,
360p, and 480p versions; the 240p version is selected for Save-Data/2G. Playback
streams with byte ranges and does not need to download the complete video first.
Run `node tools/check-mobile-media.cjs` to check 3x imagery, decoded paused frames
after forward/reverse touch dragging, timestamp alignment, release-to-hold,
observer fallback, iOS decoder preparation and throttled 2G frame seeking.

Images are sized by their role, not by a filename shared between unrelated
layouts. The cause photo, circular technology thumbnails, and Technology process
photos have separate sizes rules that allow for cover cropping and display density.
Run `node tools/check-feedstock-quality.cjs` for pixel coverage checks at 1x/2x,
before/after screenshots, and throttled 2G plus connection-recovery checks.

Focused closing-section and delivery regression checks:
node tools/check-home-refresh.cjs
Screenshots and results: checks/home-refresh/. Requires the temporary Puppeteer
tools and a local Edge installation; runs against port 4174 by default.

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
