# Chapter 10 — The Chimney Road

The three rooftop routes are 9,220, 13,854 and 20,060 world pixels wide. The Eaves adds four changes of elevation, Above the Lanterns adds six, and The Chimney Road adds eight. Follow the gold chevrons up the chimneys, jump back across the gap at the top and look down before dropping to the next ledge. The chevrons point back if Trent passes a missing collectible.

The route test follows the lantern or the flags in order and then reaches the last roof. It measures the elevation change between successive roofs, excluding jump arcs. Each level targets twice its previous ascent and descent. The obstacle budget uses placed hazards per 1,000 horizontal world pixels. Run `node tools/test-chimney-expansion.cjs` to check density, traverse the crossings both ways and test the route with the bombable sections gone.

Some roofs are dead ends. The way on is back the way you came. A double jump, pressed again near the top of a jump, reaches the higher roofs. Hazards knock Trent off a roof if they touch him. Each one can be dodged: jump the rolling snowball, step out from under a falling icicle, time the swinging lantern, move aside from chimney smoke, and jump or wait out the sliding crate. A fall shows Trent hit the street before returning to the checkpoint or showing Game Over.

The pictures are original generated paintings in `art/`: a night rooftop panorama, roof platforms, Trent, a crate, and a small parked sleigh. The sleigh is its own painting. There are no third-party assets, no downloaded images, and no build step.

## Open it

Serve the repository root (the folder that contains `chimney-road/`), then open the chimney-road path. Links are relative, so the same files work on GitHub Pages under a repository subpath.

```bash
python -m http.server 8080
```

Open `http://localhost:8080/chimney-road/`.

On GitHub Pages that is the site's `/chimney-road/` path, for example `https://<user>.github.io/<repo>/chimney-road/`.

Landscape is the intended orientation. A portrait visit shows a short "turn sideways" note with a Dismiss button.

## Controls

Touch first. Nothing you need is hover-only.

- Left and right run. Jump hops, and a second jump near the top of the first one climbs higher.
- Jump into a chimney while moving toward it to grab the wall. Up climbs, down descends, and moving away or jumping releases the grip.
- A running jump clears a gap. Jump near the edge. The crate can be landed on, and it will push Trent if it meets him. The snowball, icicles, lantern, smoke, and brush each cost a fall when they hit.
- Tap Pause to take a break. Pause also opens when the page is hidden. Resume continues the same roofs. Give up returns to the start and does not reach the sleigh.

Left, right, and Jump are at least 76 pixels tall.

If the device asks for reduced motion, a fall does not shake the view. Running holds one running pose, and the jump still shows rising or falling.

## Win and lose

Missing a roof, or being knocked off by a hazard, is a fall. Trent returns to his last stable checkpoint. The switchback ledges are permanent so a slip does not cost the whole climb. Each level allows three checkpoint retries. The fourth fall opens Game Over with a button to restart the level.

In Level 1, the lantern has landed three tiers below the coach house. Recover it and climb back to the sleigh. Level 2 follows three route flags to the junction. Level 3 ends with a clear double-length roof leading to the guard and sleigh. There is no time limit.

## Victory event

On a win the page shows a short card and dispatches a `CustomEvent` named `chimney-road:complete` on `window` once. The detail is `{ seconds }`: whole seconds on the roofs, not counting time spent paused.

A fall does not dispatch the event. Give up does not dispatch the event. Run the roofs again starts from the first roof and allows the event again on the next win.
