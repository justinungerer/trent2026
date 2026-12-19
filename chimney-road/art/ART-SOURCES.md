# Chimney Road art sources

These paintings were generated for this repository. They are original artwork for this game, not a third-party license.

## trent.webp

Horizontal strip of equal frames on a transparent background. The feet share one baseline.

- Frame width: 558 px
- Frame height: 578 px
- Frame count: 8
- Order: idle, idle, run contact, run leap, run leap, run leap, jump rising, jump falling.
- Anchor: (210, 568) in every frame, at the feet. X is the center of the lower sole. Y is the shared sole baseline. The game lifts the whole frame when Trent is in the air; the jump poses are not extra height in the strip.
- Milliseconds per frame:
  - idle: 520
  - run: 90, while he is on a roof and moving
  - jump rising: the single rising frame while vertical speed is upward
  - jump falling: the single falling frame while vertical speed is downward

## panorama.webp

Painted night village of snowy roofs, opaque. 1280 × 720 px. Moon, pines, and lit windows. It scrolls slowly behind the platforms. No people and no text.

## roof.webp

One straight snowy roof on a transparent background, 1100 × 192 px. The walk surface is the top edge of the bitmap (the snow cap). Tiles and icicles hang below that line and are not the collision. The game stretches this sprite to each platform.

## crate.webp

A wooden crate with a cap of snow, transparent background, 360 × 232 px. It slides on the long roof. The top edge is the surface Trent can land on.

## sleigh.webp

A small parked wooden sleigh, side view, transparent background, 520 × 331 px. Honey-colored wood, red runners, a brass bell, and a pine sprig. It sits on the last roof. It is not a copy of the Frosted Skies sleigh.


## Tall-chimney climb and searchlight update

Generated using the built-in image generation tool. Outputs inspected and converted to WebP while preserving transparency.

`trent-climbing-painted.webp`: 1536 × 1024, four back-facing climbing poses. Clothing/style reference: existing `trent.webp`.

Prompt:

Create a high resolution painted character animation atlas for the snowy WWII platform game. Use the supplied character sheet as clothing, colour and painted style reference. Trent is an 18 year old slim Allied hero in an olive helmet, long brown winter coat, brown trousers and boots, red scarf. EXACTLY four equal cells arranged 2 columns by 2 rows. Every pose is FULL BACK VIEW, facing AWAY from the viewer, climbing an invisible vertical ladder. Same scale and centered anchor in all four cells, boots near bottom. Frame1 left arm reaching upward and right knee raised; frame2 right arm reaching upward and left knee raised; frame3 left hand high pulling upward with alternate lower foot; frame4 right hand high pulling upward alternate lower foot. Distinct coordinated climbing arm and leg positions. No actual ladder, no wall, no words, no grid lines, no backdrop, no floor shadows. Genuine fully transparent background. Detailed hand painted art matching the reference, full character within each cell and empty margins.

`painted-searchlight.webp`: isolated painted WWII searchlight projector. The moving beam and timers are rendered in canvas.

Prompt:

High resolution realistically hand painted WWII military rooftop searchlight projector prop, single isolated heavy steel searchlight with large circular pale glass lens tilted upward on a dark olive yoke and tripod base. Weathered metal details, cold snowy highlights, three quarter view. No beam painted into image, no text, no insignia, no people. All parts fully within frame with empty margins. Truly transparent background, no haze or shadow.


## Final rooftop boxing encounter

The following original assets were created with the built-in image-generation tool, visually inspected, and converted to WebP with the original alpha preserved. The enemy body and historical face are composed at runtime in `boxing.js`; no likeness generation is used.

### boxing-rooftop.webp

Prompt:

High resolution semi-realistic hand painted landscape game background, wide 16:9 composition of a makeshift boxing ring on a snowy WWII airfield hangar rooftop at night. Ring ropes and posts framing the outer edges, empty flat central ring floor for two fighters, snow and industrial searchlights in the distant background, a Christmas sleigh parked beyond the back ropes at the right. Dramatic cold blue moonlight and warm amber lamps, no people, no words, no symbols. Camera from just behind one fighter's position looking towards far side of ring, low third-person boxing videogame composition, clear uncluttered center. Detailed painted textures.

### trent-boxing-painted.webp

Prompt:

High resolution realistically hand painted four-pose game animation atlas exactly 2 columns by 2 rows equal cells. Trent, an 18 year old slim Allied hero seen ONLY FROM BEHIND facing away from camera, olive helmet, long brown winter coat, red scarf and dark boxing gloves. Full body consistent anchor and scale boots at bottom. Top left boxing guard fists raised, top right left arm punching forward, bottom left right arm punching forward, bottom right crouching defensive block both gloves up covering head. Match a painted WWII snowy adventure game style. No weapons, no text or insignia, no ladder or wall. Each pose isolated fully inside cell with empty margins. Truly transparent alpha zero background, no glow no shadows no grid lines.

### painted-bomb.webp

Prompt:

A hand painted stylized videogame falling-projectile icon: simple olive-green teardrop shaped metal movie prop with four little fins at its top, pointed nose downward. No diagrams or internal components, no text or symbols. Single isolated game object on truly transparent background, all parts within frame. Painted adventure game style, chunky readable silhouette.

### hitler-boxing-painted.webp

Prompt:

High resolution realistically painted character sprite atlas for an arcade sports videogame. An older stern European man with dark side-parted hair wearing a plain grey belted long-sleeve jacket, dark trousers, boots and dark padded sports gloves. Six equal square cells in 3 columns by 2 rows. Full body FRONT view same scale and centered boots near cell bottom. Top row: guard fists up, left shoulder drawn back, right shoulder drawn back. Bottom row: right glove extended toward camera, left glove extended toward camera, seated tired hands down. Same face and clothing in every cell. No emblems or insignia, no lettering, no other people, no blood or injuries. Hand painted fabric and face details, transparent background with no floor shadows, no haze, no grid lines. Every figure isolated within generous cell margins.

### Historical face: hitler-front-historical.jpg

Heinrich Hoffmann, 1938. **Bundesarchiv, Bild 183-H1216-0500-002 / CC-BY-SA 3.0**.

Source: [1938 portrait photograph of Adolf Hitler](https://commons.wikimedia.org/wiki/File:1938_portrait_photograph_of_Adolf_Hitler.jpg). Downloaded the 500-pixel Wikimedia preview. License: [Creative Commons Attribution-ShareAlike 3.0 Germany](https://creativecommons.org/licenses/by-sa/3.0/de/deed.en).

The source photograph is retained unchanged. At runtime, only the head is cropped, oval-masked, lightly tinted, scaled and placed over each painted body pose. The resulting enemy artwork/composite and the contributed body artwork are distributed under the same CC BY-SA 3.0 Germany license. This artwork licensing statement does not relicense the game code or other independent assets. An attribution link is also displayed on the fight introduction/pause/retry card. No endorsement by the photographer or archive is implied.

- `painted-climb-holds.webp` is an original transparent four-pose sheet based on the existing rear-view Trent art. It is aligned to Trent’s feet and used for grip, stride, and crown transitions.

- `painted-roof-break.webp` is an original transparent four-part atlas for the crack, broken roof slab, falling slate, and snow-dust cloud.

- The Trent contact and opponent recoil sheets are original generated paintings based on the existing boxing sprites. The four transparent face-mark sprites are painted overlays on the existing credited portrait.

## Chapter 10 rooftop and film update

The built-in image generator supplied the painted gameplay assets in this directory. The movement and fall sheets use the existing painted Trent as an outfit and identity reference. The street uses the existing panorama as a village reference. The runtime adds the blood and snow effects over the painted art.

- `painted-trent-roof-hd.webp` — Create a high-resolution hand-painted videogame sprite sheet matching the existing Trent outfit in the reference image (visual identity reference only). FULL BODY strict side profile facing RIGHT every time. Slim young adult Trent, olive WWII steel helmet, collar and long brown coat, narrow red scarf, olive trousers and brown boots. Landscape canvas exactly FOUR equal columns and TWO equal rows. Eight fully separated characters centered in their own cells, all about same head-to-boot height and same scale, separated by broad empty margins. Row 1, left to right: neutral idle, breathing idle with slight weight shift, run contact right leg forward, run passing right knee up. Row 2: run contact left leg forward, airborne long running stride, ascending leap both knees bent, descending jump one boot reaching down. Side-on painterly realism, detailed fabric, helmet and facial profile, subtle moonlight on edges. Real transparent background. No grid, text, props, floor, cast shadow, or marks. Avoid limbs or scarf outside assigned cell.
- `painted-trent-fall.webp` — High-resolution painted videogame gravity fall and impact sprite atlas. Use the reference for Trent's exact olive helmet, long brown winter coat, red scarf, boots and adult male identity. Four isolated full-body figures in four equal cells, exactly TWO columns and TWO rows, each centered on its cell and separated by large fully transparent margins. Top left: dramatic rightward side-view uncontrolled fall, arms out, scarf flagging up. Top right: side-view tumble feet above, coat tails blown up. Bottom left: close-to-horizontal hard landing on his side, twisted shoulders and one arm up. Bottom right: still horizontal body in profile, coat and limbs at rest, helmet on head. No visible injuries, no marks, no blood, no ground, no shadow. Detailed realistic brushwork for moonlit WWII winter adventure. Genuine completely transparent background.
- `painted-impact-street.webp` — Landscape 16:9 painted side-view street background for a dark WWII Christmas rooftop platform game. Ground-level view in the same village as the reference, close half-timbered facades and poor shuttered amber shop windows, empty snow-covered cobblestone road. Atmosphere of a long midnight blackout, cold blue moonlight, frosty corners, subtle flurries. Broad uninterrupted street across bottom third, a horizontal readable snowbank baseline across image a little below three quarters down. Game sprites will be composited later. No people, signs, lettering, violence, vehicles, or weapons. High-resolution realistically painted game environment, rich dark texture.

The level films use independent plates in `assets/level-film-art`. The shared prompt asked for a full-bleed 9:16 painted night scene with midnight blue and charcoal shadows, frost, selective amber light, and a quiet dark bottom quarter for captions. Shot directions follow in story order.

- `chimney-eaves-first-sight.webp` — Medium rear view of an elderly white-bearded Santa in dark red wool with frosted trim and young adult courier Trent in olive helmet and red scarf, looking out over a blue-black snowbound town. Across the high roofs a far tiny sleigh lantern is the only clear golden beacon. Mood of foreboding and height.
- `chimney-eaves-lantern-fall.webp` — High angle along an icy eave at the very moment an antique brass lantern slips off the snowy ledge, a few amber sparks falling into a severe dark vertical ravine of half-timbered rooftops. On the ridge above, human scale against stark midnight roofs, a sleigh barely visible.
- `chimney-eaves-lower-roof.webp` — Wide aerial downward view showing three stacked terraces and lower coach-house roof. One tiny dropped amber lantern on the very lowest slate roof, snow falling through steep layers of dark blue and charcoal geometry, deep cold voids between the roof levels. Make the vertical distance unambiguous.
- `chimney-eaves-lantern-glow.webp` — Close detail of a brass lantern half buried in drifting snow on the low eave. A thin flickering gold light cuts through windblown powder. Foreground snow chips, moonlit midnight slates climbing steeply into rear darkness.
- `chimney-eaves-return-route.webp` — Vertigo over Trent's shoulder, his gloved hand testing a frost-covered stone chimney hold as he calculates the long descent and climb back. Snow dances up a gap between roofs, with broken moonlight revealing successive narrow tiers under him.
- `chimney-lanterns-returned.webp` — Tight still life composition of a recovered glowing brass lantern being clipped to the wooden sleigh rail by Trent's gloved hands. Frost, evergreen sprigs, dark red gift parcels under a blanket. Deep blue receding eaves behind it, a quiet handoff in a hostile night.
- `chimney-lanterns-passage.webp` — Wide pass between snow-heavy roofs at night, two small weather-beaten burgundy cloth route flags at distinctly separate points bracketing a vertical alley, thin clouded moonlight and distant dim workshop windows, hazardous windy passage.
- `chimney-lanterns-bell-tower.webp` — Dramatic steep low-angle of a tall stone bell tower from a snowy roof. One tattered red cloth route flag snaps just above the bell opening and black bronze bell against the moon; show a second distant ribbon far lower by the eaves without repeating the previous perspective.
- `chimney-lanterns-junction.webp` — Bird’s-eye view of the upper ridge walk and lower snowbound walkway as both meet at an angular broad roof junction. A lone period courier in an olive winter coat and muted dark red scarf crossing away from camera, roof architecture dominates.
- `chimney-lanterns-far-signal.webp` — A solitary weather-beaten blue pennant waiting on the far junction roof in the foreground, wind tearing at its cloth; a dark church silhouette and night skyline far behind with a fine trail through rime. Trent is a small figure coming up onto the roof from lower dark eaves.
- `chimney-sleigh-raid.webp` — Epic violent winter air raid over the roofline with a broken slate section collapsing into an alley under warm flash and smoke far off. Charred beams and tumbling snow framed by a tattered route flag still on its pole. No people. The only warmth is fire and a distant faint workshop lamp.
- `chimney-sleigh-route-markers.webp` — Medium near-profile view of young adult wartime courier Trent in olive winter coat, worn tan steel helmet and dark red scarf on a snow-covered roof. He has recovered the small brass lantern hanging from a gloved hand; distant burgundy roof route flags mark his road in the night. Grounded confidence and burden.
- `chimney-sleigh-roof-climb.webp` — Wide side-on perspective of scarfed courier clambering across separated snowy pitched roofs, near-black winter architecture far below, layers of roof ridges and one long empty last roof visible ahead, sleigh light through windblown snow. Focus on distance and effort.
- `chimney-sleigh-light-home.webp` — Epic vista from high above a frozen European village at the end of night. A red vintage sleigh with gold runners and wrapped gifts waits on the far snow-covered skyline roof, a warm ring of light in the blue-black night. Small silhouette of courier emerging on the approach. The route home seems close.
- `chimney-sleigh-last-guard.webp` — Tense low view at the approach to an unusually long flat snowy roof. A lone grey-coated antagonist, seen at a distance entirely in cold backlit silhouette with both gloved fists raised, stands ahead of the warm-lit red vintage sleigh. Santa's modest hooded red silhouette stands farther back by wrapped gifts. Trent's olive shoulder/helmet in the far foreground. No real likeness, no logos or insignia, no weapons.

## christmas-bulbs.webp

Original painted four-color glass bulb atlas with transparent sockets and glass silhouettes. The swinging lights use separate glow and timing for each bulb. Roof bombs and aircraft strikes use the four painted ignition, fire and smoke frames from the Frosted Skies missile explosion atlas.
