# Chapter 5 · The Switch Tower — Midnight Freight

The campaign supplies the level number and plays the existing films before and after each level. Opening rescue-junction directly offers standalone practice. The previous game remains in switch-tower and shares artwork with this game. Quiz scores of 8–10 give two extra swaps per level, with half pressure at 9 and full pressure at 10.

## Three levels

| Level | Objectives | Starting swaps |
| --- | --- | ---: |
| Clear the Points | Send four inspection trains at 27, 63, 99 and 144 crates. The stack carries over. | 3 |
| The Switch Tower | Send seven trains at 27, 54, 81, 108, 144, 174 and 210 crates. Coal, steel, frozen freight, express speed and a guard change the run. | 2 |
| Rescue Express | Clear the spur at 72, set the departure track at 162 and reach 225. Pull to release the single marked locomotive. | 1 |

Controls work in portrait. Drag to move, tap to rotate and swipe down to drop, or use the six levers and buttons. The keyboard uses Left, Right, Up to rotate, Space to drop, S to swap and E for steam or the final pull. Escape pauses. The pause card lists the special crates.

Full rows unload. Ice and steel crack first on single clears. Multiple rows and direct hits break armor immediately. Unsupported blocks fall after clears and can complete further rows. Blast clears a 3 by 3 area, Bolt clears a column, Frost slows gravity for 12 seconds, Coal adds 30% pressure, Thaw removes ice and drills downward, Flare clears a row and Gear grants a swap.

Tap guards or press Q on the left and W on the right. An interruption earns 75 points and 5% pressure. A missed guard queues three steel crates for the next landing. Steam cancels sabotage, drives guards back and clears two bottom rows, or three rows plus ice in Rescue Express. At full pressure, a blocked spawn triggers an automatic release.

Run `node --test rescue-junction/yard.test.js` to check transitions, powers, guards, overflow, cascades and pacing. The seeded simulation uses about three seconds per load plus departure pauses. Real times vary with drop speed and retries.

## Artwork

Midnight Freight reuses the campaign’s painted Switch Tower engine, running gear, lever and Trent frames, White Rail freight wagon and lantern, Shelf Escape parcel crate, and Chimney Road snow-covered crate. The game caches cargo faces, scenery and the wagon at the current display resolution. Reduced motion disables falling snow, steam, sparks, rotation tweening and the departure pan.
