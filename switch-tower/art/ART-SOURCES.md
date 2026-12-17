# Switch Tower art sources

These paintings were generated for this repository. They are original artwork for this game, not a third-party license, and they are not copied from Frosted Skies or any other pack.

Trent is the same young man as the prologue: brown wool coat, red scarf, round helmet, brown boots. The yard is a smooth painted cartoon in the same winter palette as Frosted Skies.

No guns, no blood, and no insignia.

## scene.webp

Painted snowy switch yard, opaque. 1280 × 720 px. A wooden tower, pines, lanterns, and one main track through the snow. No text.

The near rail, used to seat the train, sits about here in this picture:

- x 250, y 506
- x 530, y 464
- x 800, y 448
- x 950, y 442

## board.webp

Painted wooden destination board, transparent outside the planks. 960 × 424 px.

Three pictures, left to right: lever thrown left, lever thrown right, lever thrown left. Those are the lever frames below, scaled into the panels. No words.

The game draws the whole board at view x 430, y 16, width 420.

## lever.webp

Two equal frames on a transparent background. The bases share one ground line. No divider between the frames.

- Frame width: 340 px
- Frame height: 663 px
- Sheet: 680 × 663 px
- Frame count: 2
- Order, left to right: thrown left, thrown right
- Base anchor: (150, 653) in every frame. X is the center of the stand. Y is the bottom of the base.
- The game shows one frame at a time. It is not a timed loop.

## train.webp

Side view of a small mail locomotive and tender, facing right, transparent background. 405 × 251 px. A wreath and a red bow, no letters.

- Wheel-bottom anchor: (202, 242). That point sits on the near rail.

## painted-trent-switch-atlas.webp

Original painted artwork made with the built-in image generator, using the Wrapping Line Trent and old switch sprite as references. The prompt called for a right-facing young man in the same olive helmet, red scarf, and winter coat, with three walking poses and four lever-pull poses.

The 1536 × 960 sheet contains eight transparent 384 × 480 frames in four columns and two rows. The sole anchor is (176, 470). The top row contains idle and the three walking poses. The bottom row contains reach, grip, pull, and settle.

## Legacy trent.webp

Horizontal strip of equal frames on a transparent background. The feet share one baseline. No horizontal rules or bars between frames. The frames were keyed and packed separately.

Trent faces right in a brown wool coat, red scarf, round helmet, and brown boots.

- Frame width: 360 px
- Frame height: 527 px
- Sheet: 2160 × 527 px
- Frame count: 6
- Order, left to right: idle, idle, reach, grip, haul, settle
- Foot anchor: (80, 518) in the idle frames. X is the center of the soles. Y is the shared sole baseline. The haul frame steps forward, so that boot sits a little to the right of the idle sole point.
- Milliseconds per frame:
  - idle: 450, looping while he is not pulling
  - pull: 120. The four pull frames divide one 480 ms throw, then idle resumes.


## Painted animation added November 18, 2026

`painted-train-atlas.webp` and `painted-saboteur-atlas.webp` are original 1536 × 1024 transparent atlases generated with the built-in image generation tool. Four equal cells supply wheel, steam, walking and lever-pulling poses. The saboteur is visible in levels 2 and 3.

The train prompt was “A high resolution hand painted 2 by 2 animation sprite atlas for a snowy WWII railway game. Landscape canvas 1536 by 1024, exactly four equal 768 by 512 cells, no gutters, no text or labels. The same entire compact green and black steam locomotive with a short coal tender, locomotive facing right in strict side view in each cell. Warm glowing headlamp at front, snow resting on boiler and roof, polished steel wheels, red wheel coupling rod, detailed aged painted metal. Each train has the same size and horizontal position, entire train including tender fits between local x30 and x738, wheel bottom baseline at local y465 in each cell. Four animation phases show driving wheel spokes and coupling rods rotating, with changing wisps of white steam above the chimney. All four cells aligned and same scale. True transparent background, no tracks, no scenery or ground shadows. Semi realistic richly painted game art.”

The train atlas was then edited with the image generation tool to remove the pale background and grid lines while preserving all four train poses, their positions, wheel phases and steam.

The saboteur prompt was “A hand painted 2 by 2 animation sprite sheet of one fictional railway yard guard character in a grey-green winter coat, plain olive steel helmet, leather gloves and brown boots. Friendly adventure game illustration style with realistic painted fabric and metal texture. Landscape canvas 1536x1024, four equal 768x512 cells, no gutters, no grid lines and no labels. All four full body figures face left, are exactly the same size and have boots aligned to local y480. Cell 1 top left is idle standing, cell 2 top right walking with left leg forward, cell 3 bottom left walking with right leg forward, cell 4 bottom right reaching left with both hands to operate a waist-high mechanism (do not draw the mechanism). The person has a clean plain uniform with no emblems, badges, armbands or insignia. Fully transparent background with alpha zero outside the figures, no rectangular matte, no outside shadows or scenery. Keep the same face, outfit and proportions across all four poses.”

- `painted-rescue-saboteur.webp` is a four-pose original painted atlas for the second saboteur on Level 3, with a shorter slate coat, sheepskin collar, and field cap.

- The driving wheel, tender wheel, coupling rod, and steam sprites are original painted cutouts based on the existing locomotive atlas. Wheel and rod phase is driven by train position.

## Painted Switch Tower scenery

The built-in image generator supplied transparent cutouts for these two assets.

- `painted-inspection-tarp.webp` is a hand-painted olive-gray canvas tarp over an invisible stack of supplies. The prompt called for stitched hems, frost, cold blue shadows, warm lamp highlights, and a loose right edge in a winter railway yard. The left side rests on the crates while the right edge ripples in the wind.
- `painted-yard-trestle.webp` is a hand-painted 1940s railway trestle with exposed rails and sleepers, braced riveted steel, stone footings, packed snow, and an amber lamp in blue twilight. The prompt called for a side view with the rails rising to the right.
