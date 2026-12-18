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

Midnight Freight reuses the campaign’s painted Switch Tower engine, running gear, lever and Trent frames, White Rail freight wagon and lantern, Shelf Escape parcel crate, and Chimney Road snow-covered crate. The game caches cargo faces, scenery and the wagon at the current display resolution. Reduced motion disables falling snow, steam, sparks, rotation tweening and the departure pan.
