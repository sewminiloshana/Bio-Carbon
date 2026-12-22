# Mobile media repair

Mobile closing photos have a dedicated 240px visual area (the existing
partnership photo retains its 200px area), so tall copy does not magnify their
background crop. Landscape renditions now include the full native source width
up to 3840px; the supplied 2172px banners can fill a 3x phone crop clearly.
Source-limited originals are recorded separately by the image tests; delivery
cannot reconstruct details absent from a low-resolution original portrait.

Normal 3G and low downlink estimates now keep responsive image selection for
high-density phones. Explicit Save-Data and genuine 2G retain compact sources;
large closing banners use 768px rather than 480px. The mobile hero uses its
full-detail original on dense screens. The 151px privacy leaf image is replaced
by `assets/privacy-leaves.png` (1536 × 1024), prepared with the built-in imagegen
tool from the original photograph. Other original photos are retained.

The homepage video uses the original drag-only circle and timeline, without
Play/Pause controls or continuous playback. Dragging seeks to a matching frame;
releasing holds that frame. A touch can attach media before a lazy observer fires,
and later media events reapply the latest request. iOS decoder preparation is
limited to the user gesture and immediately returns to a paused selected frame.
Silent fast-start MP4 variants use half-second keyframes and include a 240p option
for slow links. No new image generation is part of this interaction correction.

`tools/check-mobile-media.cjs` tests ordinary 3G on a 3x phone display, image
pixel coverage, real decoded paused frames after forward/reverse dragging,
circle/timestamp alignment, holding after release, an observer that never fires,
iOS decoder preparation, and 2G seeking. Results are in `results.json`. This uses Chromium
mobile emulation; it is not a claim of physical-device Safari verification.

Relevant platform documentation:

- [WebKit video policies](https://webkit.org/blog/6784/new-video-policies-for-ios/)
- [MDN video frame callbacks](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)

## Final imagegen prompt

Use case: precise-object-edit. Edit target: the supplied small photograph of green leaves. Recreate this SAME quiet botanical photograph at high photographic resolution for a website banner, around 2400 by 1600 pixels, landscape 3:2. Preserve the natural light-green palette, softly illuminated translucent leaves, delicate veins, pale cream-green defocused garden background, and the overall organic mood. Keep recognizably the same type of smooth fresh oval pointed leaves on thin stems, with detailed green leaves along the left and lower part and soft airy negative space toward the upper right. Recover crisp believable leaf texture and subtle natural veins without halos, oversharpening or plastic rendering. Match soft morning daylight and the existing pale blue-green website atmosphere. No text, no logos, no watermark, no people, no new subject, no additional visual theme. The only intended change is a usable high-resolution photographic rendition rather than the blurry 151px source.
