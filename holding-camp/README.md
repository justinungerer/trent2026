# Chapter 8 — The Holding Camp

Santa walks out of a snowy cartoon yard. Night guards in knit caps and winter coats step in from either side. He moves along the lane and toward the fence or the foreground, jabs with a fast punch, and throws a slower uppercut. The four painted poses in `art/santa-dropkick.webp` show Santa crouching, jumping, striking and landing. Blood marks the point of contact and the landing.

The fight art is original painted strips in `art/brawl-*.webp`. `art/scene.webp`, `art/trent.webp`, and `art/santa.webp` stay as they were for the campaign intro.

## Story continuity

Chapter 7 ends after Trent frees Rudolph and reaches the corridor exit.
Buddy and Rudolph wait beyond the camp fence while Trent reaches the barred
window. Trent can slip Santa the cell key, but the building's outer door
stays locked. Level 1 starts after the first lock opens. Santa takes the
building key from the Key Warden and returns to the outer door. Level 2
clears the gatehouse yard, and Level 3 takes Santa across the last yard to
his friends.

The opening's new film plate, `assets/chapter-film-art/camp-cell-key.webp`,
shows the handoff about to happen at the locked building. The Level 1 plate
`assets/level-film-art/camp-warden-key.webp` shows the separate building key
on the warden's belt. Both use the opening's icy blue and amber lighting.
The built-in image generator also painted the grounded crates, recessed
doors, continuous painted corridor, and the two block poses for each guard. The exit bays are painted into their surrounding stonework and blended along the edges of the scrolling background. The watchtower burst reuses
the Corridor's painted rifle flash.

## Open it

Serve the repository root (the folder that contains `holding-camp/`), then open the holding-camp path. Links are relative, so the same files work on GitHub Pages under a repository subpath.

```bash
python -m http.server 8080
```

Open `http://localhost:8080/holding-camp/`.

On GitHub Pages that is the site's `/holding-camp/` path, for example `https://<user>.github.io/<repo>/holding-camp/`.

Landscape is the intended orientation. A portrait visit shows a "turn sideways" note and pauses the fight until the phone is landscape.

## Controls

Touch first. Nothing you need is hover-only.

- Left thumb: a four-way pad. Up, down, left, and right each are 56 pixels.
- Right thumb controls Punch, Upper and Dropkick. Punch is at least 64 pixels tall. Upper is at least 72.
- Tap Dropkick above Punch or press L. It requires full stamina and costs 7.5 of 10 stamina, deals 4 damage and launches the guard. Each guard struck in flight takes 2 damage once. Santa keeps his weapon charges.
- Punch is fast and deals 1 hit point. Uppercut is slower and deals 3.
- Step up or down, off a guard's line, while he winds up.
- Tap Pause to take a break. Pause also opens when the page is hidden. Resume continues the same walk. Give up returns to the how-to-play card and does not open the gate.

The how-to-play card is the card shown before the walk.

If the device asks for reduced motion, a hit does not shake the yard, the snow holds still, and a beaten guard fades out instead of strobing. Poses still change with the action.

## The walk

Santa starts with 5 hit points. The lane he can walk up and down is three quarters of the screen height. The yard ahead is five times the old one-screen walk from Santa's start to the gate.

The three regular guard types block 15% of strikes. The Key Warden and Yard Enforcer block 30%. Bare-handed strikes deal no damage through a block. The club and brass knuckles deal their normal damage through it.

Painted hearts restore 1 hit point, up to Santa’s current maximum. A heart stays put until Santa needs it.

Santa cannot pass a group until that group has vanished. In Level 3, continuous contact with a searchlight triggers one shot, even where two lights overlap. Leaving the light briefly readies the next shot. When the yard is clear he walks through the wreath gate. There is no time limit. If his hit points run out he sits, and the walk starts over. That sit-down does not open the gate.

## Victory event

On a win the page shows a short card and dispatches a `CustomEvent` named `holding-camp:complete` on `window` once. The detail is `{ seconds }`: whole seconds on the walk, not counting time spent paused.

When the page is inside another frame, it also `postMessage`s `{ type: 'holding-camp:complete', detail: { seconds }, runId }` to the parent. `runId` is copied from the page query string.

A sit-down does not dispatch the event. Give up does not dispatch the event. Walking it again starts from the first step and allows the event again on the next win.
