# Operation Ribbonfall

The depot is a landscape, side-scrolling mission in three gated yards:

1. Recover two pages of transport orders and disable the freight alarm.
2. Find the switchyard key, set two marked rail switches in sequence, and
   disable the switchyard alarm.
3. Find the cipher, start the generator, install the fuse, and disable the
   signal-yard alarm. Connect the marked aerial, return to the radio to
   transmit, shoot two locks on the mail train, then collect the exit key and reach the mail hatch.

## Chapter 6 story continuity

Trent routes the rescue train to the depot at the end of Chapter 5. Inside,
Buddy is the playable character and an Allied operative. His orders point to
Santa’s holding camp. The dispatch he sends here gives Trent the lead he
follows into Chapter 7. In the opening, sentries intercept Buddy at the mail
hatch before he can deliver the warning. They confiscate the dispatch and lock
him in the depot cell, leaving his ribbon kit on the bench outside. That is
where Level 1 begins.

- **Out of the Cell.** Buddy retrieves the secret package from the workshop,
  finds the far-end key, and returns to the door near his starting cell.
- **The Shelf Operative.** Buddy recovers the orders scattered through the
  three yards and radios the Allies before taking the mail hatch out.
- **The Last Dispatch.** Buddy gets the route papers through the sorting
  bays, connects the radio, and leaves the physical messages in the Allied
  drop box. The exit key is just to its left in the same bay. With the key,
  Buddy returns three screen widths to the left to the lit door in the annex wall.

Use the adult Buddy from the chapter opening for film art. He has a dark
burgundy wool cap and scarf, dark curly hair, pointed ears, an olive wool coat,
and a worn leather strap. Keep the depot in cold blue shadow with isolated
amber lamps. The opening’s second shot alone mentions the rescue whistle.
The other opening shots establish the handoff from Trent and the race to find
Santa. The final two plates use the same adult Buddy and amber-and-blue depot
lighting. The built-in image generator used the original opening as the
character reference and Level 1 as the cell reference.

- `assets/chapter-film-art/shelf-intercepted.webp` shows plain-coated sentries
  blocking the mail alley while Buddy still holds the dispatch.
- `assets/chapter-film-art/shelf-locked-in.webp` shows Buddy behind the bars,
  with his confiscated ribbon kit on the workshop bench in the foreground.

The built-in image generator supplied the portrait level plates under
`assets/level-film-art/`. Each caption has a separate shot listed in
`film-captions.js`. The art briefs follow these beats in caption order.

1. Bars and the bench outside Buddy’s cell, a close view of the ribbon kit,
   then the two shadowed rooms that lead onto the depot floor.
2. Buddy holding his recovered ribbon launcher alongside the freight cars,
   his hand gathering the scattered orders, then the radio’s far amber dial.
3. Buddy folding the route into his coat, the handoff through the drop-box
   slot, then Buddy carrying the key back through the sorting bays to the lit exit. Each long shot now has a second image for the connective story beat.

The painted warehouse props under `art/props/` use frost-edged glass, a
riveted gantry, copper pipes, sorting racks, steel rollers, and a weathered
olive drop box and full-size oak exit door. The freight-yard plate omits the moon
so the scrolling repeat does not duplicate it. The ribbon-wrapped sentry silhouette is distinct from the
open ribbon ammunition box. Hearts reuse the painted Special Delivery pickup.

Collecting each yard's objective triggers an alarm reinforcement while its
relay is active. Defeated guards return only after their patrol and defeat
positions have both scrolled out of view. Crates block low rifle shots. Pull down
to duck under high shots, or pull down behind a crate to hide from ranged targeting.
Guard contact costs one life, and each defeated guard leaves two rounds.
Moving or firing exposes Buddy. Follow the arrow and soft glow to the current objective;
relays require a brief interaction by standing next to them.

Serve the repository root over HTTP and open `shelf-escape/`, or play from the
quiz at the root. The game uses Canvas 2D and the included sprites;
there is no build step or external runtime dependency. Keep the `art/`
directory alongside the game.
Relative paths support GitHub Pages subpaths.

The backdrop and cover use painted artwork composited on the canvas. Adjacent backdrop panels mirror their shared edge so the ground scrolls continuously.
Interactive props (alarm bell, key, order page, cipher book, rail switch, generator, fuse, ribbon ammo box, gift, aerial, radio, padlock, mail hatch, and crate) are original painted WebP files in `art/props/`. Provenance is in `art/ART-SOURCES.md`.
Snow, steam, lights and parallax animate; reduced-motion preference freezes
snow and character idle cycling and disables moving steam. Characters use
actual animation frames. To replace the elf's original bow, the animation is
cropped at render time and an original ribbon launcher is drawn facing the same direction as Buddy. Guard fire uses
the gun attack animation and a damaging projectile. A defeated guard folds into a painted parcel using the current guard artwork.

### Third-party character art

- **Elf 2D Game Sprite**, by CraftPix.net:
  <https://opengameart.org/content/elf-2d-game-sprite>, OGA-BY 3.0.
  Five-frame idle, walk, attack, hurt and defeat sequences from the separately
  licensed OpenGameArt release were resized and assembled into sheets; the
  attack sheet was cropped to omit the original arrow; render-time cropping
  removes most of the bow and an original launcher is overlaid. The storefront's
  separate terms do not govern this OpenGameArt release.
- **2D Soldier Guy Character**, by Segel:
  <https://opengameart.org/content/2d-soldier-guy-character>, OGA-BY 3.0
  (also offered under CC BY 3.0). Ten-frame idle, run, shot, hurt and defeat
  sequences were resized and assembled into sheets.
- The full [OGA-BY 3.0 license](art/animated/OGA-BY-3.0.txt) ships with the
  assets; [OpenGameArt's FAQ](https://opengameart.org/content/oga-by-30-faq)
  explains the terms. The sprite sheets total approximately 0.97 MB.

On a landscape phone, use the left stick to move. Tap Jump to clear crates, reach the workshop package, or reach an alarm bell. A relay counts when Buddy touches the bell at the top of his jump. Tap Fire to shoot straight in the direction Buddy faces. Pull the left stick down when a guard displays DUCK, or use it to hide behind a crate. Green supply boxes add two shots and can restore one heart. They disappear after collection. Painted hearts restore one life or grant two shots if Buddy is already at full health. Pause with
the pause button; switching tabs or losing focus also pauses. A
retry restores health, the mission objectives, and the earned equipment.
Physical iPhone Safari and Android testing is still needed.

Simulation advances in steps of at most 1/60 second, catching up to 250 ms
per rendered frame. Longer stalls are capped rather than applied as unsafe
large jumps; tab or focus loss pauses the mission.

This remains a prototype, not a validated three-to-five-minute mission.
Real-time state-guided automated routes on the current mission took about
143 seconds using simulated simultaneous touch.
Further substantive level design and human playtesting are needed to establish
the desired pacing.

Run the deterministic mission and messaging checks with
`node --test shelf-escape\game.test.js` from the repository root.

## Campaign integration

The quiz passes equipment via query parameters: `charges=2` selects 12 shots
(otherwise 24), `reload=slow` selects a 570 ms cadence (otherwise 270 ms), and
`ribbon=plain` makes guards take two hits (otherwise one). These values also
apply after resupply. Standalone defaults are 24 shots, fast reload, and
enchanted ribbon. A `weapon=locked` debug parameter disables ammunition and is
not a reachable quiz loadout.

For an iframe, provide `parentOrigin` as the exact campaign origin. HTTPS is
required except for HTTP loopback development origins (`localhost`, `127.0.0.1`,
or `[::1]`). The mission sends `{type:'trent:ready', version:1,
mission:'shelf-escape'}`. The host checks the origin and iframe source, then
replies with `{type:'trent:init', version:1, runId}` to that exact origin. On
victory, choosing Continue sends `{type:'trent:complete', version:1,
mission:'shelf-escape', runId, seconds, chargesUsed}`. `chargesUsed` counts
all shots fired, including those after resupply, and can exceed the initial
magazine. The host must validate
the origin, iframe source, and active run ID, and process completion only once.
