# Opening scene milestone

## Baseline audit

The `dev` branch had an initial commit with Antigravity’s implementation staged and cleanup edits in the working tree. I reviewed both layers without resetting, staging, or committing them. `HANDOVER.md` was absent from the checkout and local Git history. The revised [architecture](ARCHITECTURE.md), [interaction flow](INTERACTION_FLOW.md), [scene integration](SCENE_INTEGRATION.md), [environment pipeline](ENVIRONMENT_PIPELINE.md), and [character asset notes](CHARACTER_ASSET.md) provided the handover context.

- The opening identity card and navigation were removed. The live route retained Sound, Skip Intro, and a small interaction cue. The portfolio identity first appeared after opening the phone notification during the normal journey.
- The cleanup gated the development routes, shared the orbit rig between labs, removed unused store APIs, and moved portfolio sections toward shared content. Sound unlock now follows the actual Howler context state. The standalone routes and four isolated labs remain available.
- I reviewed the finite state machine, viewport timing, rear tracking and shoulder camera, physical phone attachment and display texture, grounding and shading code, and original environment mesh and texture exports. Blender 5.3 opened the editable character source and reported 91 bones, a 32-frame Walk action, and 120-frame Idle and facial blink actions. The runtime GLB carries the Idle and Walk clips.
- Baseline typecheck, lint, formatting, production build, 26 Vitest tests, and six Playwright tests passed. I independently drove the live `/` through the notification, all four sections, and Return to World in 1440 × 900 and 390 × 844 Chromium viewports. The captures recorded no browser errors.
- The baseline test suite wrote evidence to an absolute Antigravity directory. The same screenshots now go to Playwright’s per-test output directory and are accessible from its report.

## Opening look

The shot now trails from the left, puts the walker right of center, and frames the nearest tree against a lower residential entry. Portrait framing tapers the lateral offset. Blender sets an asymmetrical silhouette with a broken garden wall, a recessed cedar entrance, staggered tree crowns, shorter hedge runs, and a softly receding junction. The real walk corridor and grounded character remain shared with the phone sequence.

Painted asphalt, plaster, brick, and cedar give the geometry scale and surface variation. The bakery window is a painted elevation registered to the physical facade, wood frame, and awning. Upright alpha-cut boughs occupy several angles and depths, with a continuous tapered trunk. Painted sky and the distant neighborhood live on separate background surfaces. The browser still renders real lighting, depth, shadows, animation, and interactions through the existing React Three Fiber stack.

The sun comes across the street at a shallow angle and the shadow map follows the walker. Fabric and hair receive sky fill and a weaker, directional rim before tone mapping, using the same world-space sun direction. No additional runtime dependencies were needed. The files in `artwork/textures/environment/painted/` are the editable raster sources. The environment GLB embeds the local material and window maps, and the two browser-ready panorama files are in `public/textures/environment/`.

Rebuild the packed blend and runtime GLB with `npm run blender:environment`. To regenerate the two panorama WebPs from source, use FFmpeg:

```powershell
ffmpeg -i artwork/textures/environment/painted/sky.png -vf scale=1664:832 -c:v libwebp -quality 88 -frames:v 1 public/textures/environment/sky-painted-morning.webp
ffmpeg -i artwork/textures/environment/painted/horizon.png -vf scale=1824:608,format=rgba -c:v libwebp -quality 88 -frames:v 1 public/textures/environment/painted-distant-horizon.webp
```

## Final browser verification

Typecheck, lint, formatting, production build, 26 Vitest tests, and six Playwright tests passed. I verified the live landing route at 1440 × 900, 390 × 844, and three intermediate sizes. Desktop click and portrait touch opened the physical phone notification, and both journeys reached every portfolio section and returned to the walk. The reduced-motion keyboard skip and the standalone About route with WebGL disabled also worked.

A browser test and a unit test timed out during concurrent verification. I restored the baseline 1024-pixel shadow map with a tighter range around the walker, then ran the complete browser and unit suites in isolation.

## What remains

- The distant matte, painted facade, and layered foliage show where the art direction can go. Several houses still share window rhythms, surface changes are visible in close-up, and the straight road is part of the existing scene layout. The next environment pass should author a few unique architectural compositions and place greater variation in glass, plaster, street edges, and tree species.
- The phone is close to the right edge on portrait screens and the sleeve partly intersects the bottom of the prop. The camera move still uses the existing luminous dissolve. Hidden corner controls also remain in the keyboard tab order when the phone is visible. These fit the later phone, focus, and camera pass.
- The baseline bundle-size warning and Three.js CommonJS deprecation notice remain. Chromium captures used software WebGL, so the phone build still needs frame-pacing and cold-load measurement on physical hardware.
- Supplied résumé, final project descriptions, and contact details remain professional-content work. The film’s example content is excluded.

## Image sources

Generated with the built-in ImageGen tool for this project. The prompts below produced the artwork mapped into the live scene. The square surface sheet was split into four separate maps. The bakery elevation is mapped to the storefront bay, and the sky and skyline are separate layers.

### Surface swatches

> Create an original game texture source sheet for a quiet contemporary Japanese residential street in an illustrated hand-painted anime film background aesthetic, delicate tempera and gouache, natural variation with fine pigment. Exact 2 by 2 grid edge to edge, four equally sized square swatches, no text, no margins, no frame between swatches. Each swatch is strictly an orthographic flat material sample covering the entire quadrant, unlit neutral colors with no directional shadows, no skyline and no perspective. Top left: warm pale ivory aged plaster with very faint patchy grain, rain stains and warm mineral flecks, subtle. Top right: weathered dark honey-brown vertical wood slats with slender grooves, fine woodgrain, traditional Japanese storefront siding. Bottom left: muted warm gray asphalt with natural crushed aggregate flecks and a few fine hairline cracks, uniform scale and no paint. Bottom right: weathered salmon and ocher irregular clay brick and pale mortar, understated variation, straight running bond. Clean straight boundaries at exactly 50% of image width and height. Muted believable daytime colors, intricate hand-painted strokes and small-scale detail, material swatches for mapped 3D geometry.

### Zelkova canopy

> Transparent background PNG sprite for use on crossed 3D foliage cards, original detailed hand-painted Japanese animated-film environment art. A single broad irregular branch of sunlit Japanese zelkova foliage seen obliquely from the side, aged sage and moss green middle tones, scattered pale yellow-green sunlit leaf shapes toward the top, cool muted deep olive shadow masses below, a few very small brown twigs woven into it. Branch silhouette should have multiple uneven lobes, tiny individual serrated leaves along the edges, irregular gaps and openings with real alpha throughout, layered organic depth. Compound clusters flow diagonally from lower left to upper right, soft natural detail, painted matte color in a warm morning, no drop shadow. Fill 90% of the square canvas, centered, none clipped. Entire exterior is fully transparent, no sky, ground, trunk, glow, frame, text or enclosing shape. Single reusable atlas sprite.

### Bakery window

> Create an original illustrated architectural elevation texture for an anime film background, a very wide panoramic (roughly 3:1) facade panel showing the ground floor windows of a small independent Japanese neighborhood bakery from a straight-on, perfectly flat orthographic front view. The window bay extends edge-to-edge in the image, exactly four large shop window panes of equal width with slender weathered cedar divisions, tiny bronze handles, slightly irregular window reflections with restrained desaturated sage and blue sky, and a warm low-contrast interior visible beyond with old glass jars, wicker trays holding bread, shelves and a subtle cream curtain. End panes go right to the outer edges. Thin dark wood borders at the very top and bottom. No deep perspective, no side view, no street, no sky outside, no ground, no doors, no awning, no text, no bright lights, no logos, no people. All key detail survives when rendered small. Matte opaque illustration, delicate cel-animation background brushwork, rich warm neutral detail like a lovingly observed ordinary morning in Japan, painted wood and dusty glass rather than photorealistic. Flat straight-on architectural elevation for UV mapping inside an existing dimensional storefront frame.

### Sky

> A seamless horizontally wrapping hand-painted sky dome texture for an original Japanese animated film background, a 2:1 panoramic equirectangular image of sky alone. Quiet morning after sunrise. Top quarter soft dusty pale blue, gently desaturated, middle blue-gray with wispy soft irregular clouds, bottom quarter smoothly becomes misty pale neutral ivory with a very slight peach tint at the horizon. Subtle, finely painted atmospheric clouds, naturally varied narrow transparent wisps on blue plus only a few low thin warm clouds. Keep the brightest whites muted and localized. The vertical center is the horizon; most visible sky texture should be in the band immediately above center. Left and right edges have the same sky gradient, clear of significant details to aid wrap. No land, buildings, trees, sun disk, light rays, stars, text or borders. A peaceful believable morning sky with restrained color and fine watercolor texture for real-time 3D.

### Distant neighborhood

> Wide panoramic transparent PNG for a distant 2.5D background layer in an original hand-painted Japanese animated film environment. A low, uneven suburban skyline of small layered Japanese tiled roofs and soft distant wooded hills, seen from street level very far away in the cool pale morning haze. Understated watercolor and gouache, delicate values, quiet atmospheric perspective, rooftops and trees in blue gray, sage, and warm stone; soft upper edges and fine varied silhouettes. Scene artwork lives in the bottom 55 percent and goes edge to edge horizontally, with continuous visual ground at the very bottom. The whole upper 45 percent and sky between skyline shapes must be truly transparent alpha. Keep hills low and varied, no extra foreground, no blank bands, no text, no sun, no lake. This is a background cutout that will layer against a separately painted blue sky, so the top visible ridge should look wispy and distance-softened.
