# White Rail art sources

These paintings were generated for this repository. They are original artwork for this game, not a third-party license.

## rails.webp

Painted snowy rail bed, opaque, 1600 × 900 px. Dark rails, snow banks, and winter trees in the distance. No text. The right edge is feathered into the left edge so the picture can scroll as a horizontal repeat.

- Sky source: rows 0–668. Sky, distant trees, and the snow field.
- Rail bed source: rows 640–860 (height 220). The rail center is 37% of the way down that band, which is where each lane is anchored.

## handcar.webp

Side view of a pump handcar, transparent background. 774 × 431 px.

- Wheel-bottom anchor: (386, 426). That point sits on the lane.
- Deck top: y 214. Trent's boots rest on that line.

## trent.webp

Horizontal strip of equal frames on a transparent background. The feet share one baseline. Trent faces right in a brown wool coat, red scarf, round helmet, and brown boots, with both hands on the pump handle.

- Frame width: 459 px
- Frame height: 512 px
- Frame count: 6
- Order, left to right: high, down, forward, low, rising, high
- Foot anchor: (168, 495) in every frame. X is the center of the soles. Y is the shared sole baseline.
- Milliseconds per frame: about 53. One pump stroke moves the animation from 0 to 1 in 320 ms, and the six frames play in that order across the stroke. A new tap starts another stroke when the pump cooldown allows. When the stroke is finished, frame 0 holds.


## Painted tank and track additions

Generated with the built-in image generation tool on November 18, 2026.

`painted-tank.webp` is a 1024 × 936 transparent tank sprite used beside the tracks in levels 2 and 3.

The tank prompt was “A single WWII German heavy tank as a high resolution painted game sprite, semi realistic hand painted texture matching a snowy Christmas WWII action game. Front three quarter view seen slightly from above, tank facing the viewer with its long cannon pointing toward the bottom of the image, olive grey battered armor, snow resting on turret and tracks, dark steel treads, tiny warm headlamp, closed hatch and no people. Full tank silhouette including gun and tracks inside the frame. True transparent background, no ground plane, no floor shadow, no scenery, no text, no insignia. Detailed metal panels and snow accents, easy to recognize at small game sizes.”

`painted-track.webp` is a 1024 × 1536 overhead rail painting. The game projects its texture from fixed world positions, including breaks in the rail.

The track prompt was “High resolution painted game texture, one straight railway track viewed perfectly from directly overhead, flat orthographic top down view. Portrait canvas. Exactly two straight parallel steel rails running vertically from top edge to bottom edge, evenly spaced weathered wooden sleepers between and beyond the rails, iron bolts and rail clips, gravel ballast with soft powder snow along the sides and on the wood, dark steel and brown timber with cold winter blue snow. The rails and sleeper pattern must be parallel throughout with no perspective or vanishing point. Seamless continuous vertical repeating texture so the top and bottom edges join. One track centered with generous ballast edges. No train, no tank, no characters, no text, no buildings, no horizon, no shadows cast from objects outside the texture. Semi realistic rich hand painted game art, crisp detailed wood grain and metal texture.”
`painted-rail-ends.webp`, `painted-snowbank.webp`, `painted-telegraph.webp`, and `painted-spur-lantern.webp` are original generated cutouts for White Rail.

- `painted-trent-ride.webp` is an original transparent rear-view pose sheet derived from the existing Trent pump art. Four poses show coasting, braking, a jolt, and recovery.

- The painted handle, cart wheel, recoiling tank, and smoke sprites are original generated cutouts based on the existing White Rail handcar and tank art.

## Trackside scenery and ravine

Built-in ImageGen produced nine trackside cutouts from one atlas, using `painted-hut.webp` as a style reference. Each silhouette was cropped and saved as a separate WebP with the `painted-rail-` prefix. The filenames end in `firs`, `granite`, `signal-house`, `timber`, `water-tower`, `freight-wagon`, `cliff`, `freight-stack`, and `semaphore`. Siding Signals favors woodland and small railway structures, the cutting adds cliffs and granite, and the freight approaches use wagons, supplies, and water towers.

> Original high-resolution semi-realistic painted 1940s Alpine winter railway game sprite atlas. Precisely 3 columns by 3 rows of equal square cells, generous true transparent gutters. Nine separate full silhouettes, each sitting low in its own cell but with clean transparent margins on every edge, never touching neighbors, shallow three-quarter view as seen from rails. Top row in order: cluster of two tall snow-heavy dark firs; squat granite boulders with snow and icy needles; narrow timber signal cabin with an amber window. Middle row: low pile of chopped timber under frosted tarp; ornate rusted railway water tower on timber legs; short dark maroon parked freight wagon on NO track. Bottom row: rugged snowy cliff outcrop with hanging icicles; stacks of freight barrels and canvas-covered crates on snow; tall vintage railway semaphore with a warm lantern. Match muted slate-blue snow, brown timber and warm existing painting. No printed markings, rails, typography or grid lines. No solid backdrop. Isolated readable cutouts.

Built-in ImageGen used `painted-track.webp` as a reference for `painted-rail-ravine.webp`. The 2172 × 724 texture fades into the snow at its upper and lower edges. The game projects the bridge deck and its steel rails over the ravine in Siding Signals.

> Wide landscape hand-painted game terrain texture, viewed perfectly from directly overhead, for a snowy 1940s Alpine railway level. A dark turquoise icy mountain river flows horizontally from the left edge to the right edge across the center, with cold froth, black rocks, and broad layered snow-crusted ravine banks above and below. The river reaches both side edges and dominates the middle two thirds. Seamless in the horizontal direction if possible. Detailed slate-blue rock, powder snow and cold shadow, matching the painterly railway texture. Ground texture only. No bridge, rails, people, text, sky, perspective or man-made objects.

Built-in ImageGen created the transparent, head-on winter steam locomotive in `painted-express-front.webp`. The game projects the engine onto its track and animates smoke and headlight glow separately.

Built-in ImageGen created `painted-tunnel.webp` for White Rail. The vaulted stone interior leaves an open ballast floor for the three playable tracks.
