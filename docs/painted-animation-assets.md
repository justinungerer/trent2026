# Painted animation assets

The built-in image generation tool produced the original artwork below. The game uses WebP exports. Transparent sprite sheets retain their alpha channel. Frame bounds for the effects and props live in [winter.js](../winter.js). The freight renderer selects special tile faces in [rescue-junction/game.js](../rescue-junction/game.js).

## [winter-effects](../assets/winter-effects.webp)

```text
A high resolution square transparent PNG sprite atlas for a painterly winter WWII action adventure game, EXACT GRID of FOUR columns by FOUR rows with NO gridlines, 16 isolated sprites all on transparent background. Each sprite perfectly centered in its own equal square cell, generous empty gutters clear of neighbors, no cropping. Detailed realistic gouache with fine oil brush textures and dramatic highlights. Each row is four successive frames of an animation, read left to right. Row one: four successive stages of a fiery orange explosion from small ignition flash to bright fireball, then smoky orange fireball, then billowing dark smoke with embers. Row two: four different flickering flame shapes rising from the SAME short iron cylindrical brazier, glowing coals and little sparks, consistent scale and metal base in all four. Row three: four poses of a single flying dark gray alpine crow, side profile facing RIGHT, wings raised, outstretched, down, folded on upstroke, same bird each frame. Row four: four stages of blue-white snow powder kicked up off the ground, from a small splat to a curling mist to scattered snowflakes. No scenery, ground, shadows outside the sprites, people, labels, frames, letters or text anywhere. Absolutely transparent canvas.
```

## [winter-props](../assets/winter-props.webp)

```text
Square high-resolution sprite sheet of exactly SIX isolated hand-painted winter adventure game props in TWO equal horizontal rows of THREE equally wide columns on true transparent background. Each object fully contained within its own rectangular cell with big clear margins and separated from all other props. Detailed 1940s gouache illustration, cinematic rim light, visible brushwork, natural colors. Row 1 left: ONLY a single tall full length tapered steel lattice radio transmission tower with little red light beacon and snow, front view. Row 1 center: one olive-green oval vintage metal grenade with ring, upright, isolated. Row 1 right: one upright vintage wooden oak fuel barrel with dark iron hoops, red horizontal stripe. Row 2 left: a wide squat wooden industrial scrap bin seen slightly from above, large black open rectangular opening across the top, reinforced bronze corners, blank flat front for later lettering. Row 2 center: single simple long upright wooden plank for an alpine bridge with metal bolts, snowy top edge, viewed from above as a completely flat rectangle. Row 2 right: red ribbon spool viewed straight on from the end as a circle with wooden sides and shiny red ribbon on a brass hub. No characters, no floor shadows, NO typography, labels, captions or gridlines, no scenery. Use actual alpha transparency.
```

## [special-freight](../rescue-junction/art/special-freight.webp)

```text
Square full bleed opaque game texture atlas EXACT 3 by 3 regular grid nine different square freight crate FRONT FACES. No surrounding background, no gaps, no angles, no perspective. Orthographic square-on. Each square fills its exact third of the image. All nine same beveled dark stained wooden edges with bronze corner reinforcements and tiny rivets. High resolution painterly gouache, subtly weathered 1940s wooden railway luggage, cinematic rim lighting, readable bold oversized symbols for tiny mobile tiles. Each emblem is tactile painted relief filling most of the box face. Row one from left to right: red wooden crate bearing huge yellow explosion starburst; rich deep blue crate with huge ivory snowflake; purple crate with huge bright gold lightning bolt. Row two: ochre box with big black coal lump, green crate with huge orange flame, red crate with thick ivory double headed horizontal left-right arrow. Row three: dark teal crate with huge ivory cogwheel; warm amber dark brown dog food crate with large diagonal cream dog bone; wooden crate tightly strapped with two wide golden brass bands and square buckle centered, no other symbol. No text, no numbers. All nine tiles edge to edge aligned in perfect grid.
```

## [painted-yard-snow](../chapter-2/art/painted-yard-snow.webp)

```text
A seamless repeating 2D game ground texture tile, square, directly overhead orthographic snow-covered rail yard ground in a historical winter adventure. Absolutely flat top down ground only, soft blue-gray muted afternoon light. Richly detailed realistic hand-painted gouache on canvas. Cool silvery compacted snow, subtle irregular patches of icy granular powder, sparse tan gravel and wind scours, faint intermittent compressed snow wheel impressions crossing left to right. Even distribution of fine delicate detail with a little worn earth showing. Light medium value. No large landmarks. No footprints, objects, shadows, animals, characters, rails, text, horizon, buildings, borders, vignette or lighting gradient. Tileable texture identical seamless edges.
```

## Rendering checks

- The prologue and railway share blast frames. The railway and flying chapter use the existing painted bomb.
- The ski and camp scenes use powder frames. The camp brazier and outdoor birds use four-frame cycles.
- The flight terrain cache preserves game-space scrolling distances at higher resolution.
- The inspection yard mirrors the new snow grain across the field and uses the painted tarp on freight.
- The train board uses nine painted special faces. The depot prioritizes Buddy and guard atlases over fallback art.
- The corridor keeps wall occlusion at ray-casting resolution and draws sprites at display resolution.
- The workshop animates the painted belt surface independently of the housing. The rooftops use the shared effects alongside the existing painted break and climb sequences.

The interface, directional warnings, lights and particle accents remain drawn in code. This pass covers the active campaign. Story videos and retired prototypes are unchanged.
