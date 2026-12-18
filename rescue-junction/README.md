# Chapter X · Midnight Freight

Open the master Test Mode menu and choose Midnight Freight. The train selector starts any stage. Normal play advances from one train to the next without changing campaign saves.

Trent operates the five levers under the wagon. Tap the levers or buttons, or use Left and Right, Up to rotate, S to swap with the next load and Space to drop. Hold either direction to repeat. Complete nine-crate rows. The train departs when its counter reaches the target. A blocked spawn or overflow ends the current attempt.

| Train | Crates | Seconds per step | Swaps | Extra challenge |
| --- | ---: | ---: | ---: | --- |
| Parcel Local | 144 | 0.54 | 3 | Empty wagon |
| Frost Freight | 189 | 0.38 | 2 | Three partial rows of ice |
| Rescue Express | 243 | 0.28 | 1 | A new ice row every 14 loads |

Every fifth load carries one special crate. Blast clears a 3 by 3 area. Freeze doubles the fall interval for 12 seconds. Bolt clears one column. Cargo settles after blasts and bolts, then any newly completed rows clear.

The seeded simulation in yard.test.js uses a three-second placement cadence to check the 7–10 minute target. Faster drops, mistakes, retries and waiting for gravity change the actual time.

## Artwork

Midnight Freight reuses the campaign’s painted Switch Tower engine, running gear, lever and Trent frames, White Rail freight wagon and lantern, Shelf Escape parcel crate, and Chimney Road snow-covered crate. The game caches cargo faces, scenery and the wagon at the current display resolution. Reduced motion disables falling snow, steam, sparks, rotation tweening and the departure pan.## Three levels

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
