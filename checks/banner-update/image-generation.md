# Conversation banner update

Generated with the built-in `image_gen` tool. Final asset:
`assets/products-conversation-banner.png` (2172 × 724).

The two supplied photographs are used unchanged:

- Projects / “A local opportunity worth exploring?”:
  `assets/Sri Lankan Resource Recovery Partnership.png`
- Partnerships / “A few details. A useful starting point.”:
  `assets/Sri Lankan partners discuss recovered materials.png`

All three images have AVIF and WebP renditions at 128, 256, 480, 768, 1280,
and 1920px, recorded in `content/media-manifest.json`. Slow connections use
the compact 768px rendition; normal connections use native responsive selection.
The original images and the other page imagery are preserved.

## Final generation prompt

Use case: photorealistic-natural. Asset type: a full-bleed panoramic 3:1 closing call-to-action website banner for BCF Lanka, a Sri Lankan resource recovery business. Generate a NEW distinct image that matches the natural sunny photography and light blue/teal atmosphere of the reference banners. Reference image 1 (products hero) gives the industrial subject and recovered outputs; reference image 2 (office phone banner) gives the exact panoramic composition, realistic sunlight, softly defocused green industrial landscape and empty left side that this new banner should match. Scene: an airy sunlit materials testing desk beside a large window overlooking a modern resource recovery facility with tropical palms and distant lush hills in Sri Lanka. On the RIGHT 45 percent of the wide composition: a realistically proportioned amber/brown recovered-oil glass flask, a small closed stainless steel sample vessel with a pressure gauge, and a low glass dish holding black recovered char pieces, placed naturally on one continuous pale worktop. Crisp tactile photographic detail, realistic glass, brushed metal, matte rough char; sophisticated corporate editorial photography rather than a white studio catalog cutout. The LEFT 45 percent is uncluttered airy pale blue-white negative space, a gradual translucent mist blending seamlessly into the scene, leaving generous space for website text added later. Subjects should occupy the right half and remain comfortably inside frame, with visible tops and bases. Soft warm daylight, restrained greens, pale blue sky tones, natural shadows. Keep the visual easy to read even at small image sizes, with clear silhouettes and a simple backdrop. Output a very wide 3:1 high-resolution panorama. No people, no typography, no labels, no logos, no watermark, no collage, no hard cutout edges. Do not reproduce or modify either reference itself; create a new matching photograph.

References:

- `assets/products-hero-scene.png`
- `assets/Sunlit charcoal office phone still life.png`

## Verification

Run `node tools/check-conversation-banners.cjs` against the preview server on
port 4174. Results and desktop/mobile screenshots are saved in this directory.
