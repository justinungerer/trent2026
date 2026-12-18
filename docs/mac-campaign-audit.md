# Mac and campaign gameplay audit

This checklist covers 23 Mac requests and 24 gameplay requests. M21 and M29 are separate selections. The changes use the existing chapter films.

## Mac

| Request | Where to check | Expected behavior |
| --- | --- | --- |
| M1 | Chapter 3, Loading Spur | Distant bark within the last 88 m |
| M2 | Final platform | A line of paw prints leads toward the freight wagon |
| M3 | Last 43 m | Eyes blink in shadow under the wagon |
| M4 | Chapter 4 | Mac follows on foot between commands |
| M5 | Stop near an available dispatch | Mac lowers his nose and points toward it |
| M6 | Offscreen patrol | A growl and directional cue warn of an approaching guard |
| M8 | Send Mac toward a nearby guard | He can catch the guard by the trousers and hold him briefly |
| M9 | Loading bay while a lorry is parked | Mac crosses underneath and emerges beyond the wheels |
| M10 | Stand still away from objectives after eight seconds | Mac digs up a collectible heart when hurt or a bone when healthy |
| M11 | Guard contact on the last heart | One rescue, with the spent rescue preserved at the checkpoint |
| M12 | Leave Mac idle | Scratch, roll, shake and sleep cycle |
| M13 | Free Rudolph, then head to the gate | Mac rushes nearby pursuers and exits with Rudolph |
| M14 | Finish a delivery | Mac jumps against Trent before the result or escape |
| M15 | Chapter 5, safe board | Mac rests beside the switch bank |
| M16 | Freight reaches the upper four rows | He wakes and barks, including after sabotage |
| M17 | Let a guard's warning expire | Mac stops the first missed guard in a level with saboteurs |
| M18 | Land a bone brick | The Mac control becomes available |
| M19 | Tap Mac or press M | He tugs the lever and clears the bottom two rows, including on a dispatch |
| M20 | Release a train | He runs alongside it and comes back to the switch bank |
| M21 | Clear multiple lines or cause a cascade | Mac barks and leaps, including during departures |
| M29 | Chapter 7, approach an occupied office | A directional growl precedes the hatch lift |
| M47 | Chapter 9, damaged package reaches the belt end | Mac tears the rejected wrapping into scraps. Existing missed-discard penalties still apply |
| M52 | Complete loading | He runs to the sleigh, climbs in and settles among the gifts |

## Action and scenery

| Request | Where to check | Expected behavior |
| --- | --- | --- |
| A3 | Beach and outdoor camp | Mines ignite adjacent mines and break cover. A barrel blast sends a lorry through a fence |
| A7 | Beach | The optional rescue restores one stumble and grants four rounds |
| A11 | Landing craft | Trent steps over the ramp, then wades through shallow water |
| A12 | Wounded soldier | Hold Brace and move right to drag him to the marked log |
| A15 | Chapter 2, mountain pass | Follow the bends and fly under the bridge between the lights for a shield |
| A21 | Chapter 5, levels 2 and 3 | A line or power hit breaks the strapped pallet into loose cargo |
| A28 | Chapter 8 | Strike crates, fences or barrels to use them against nearby guards |
| A31 | Chapter 10, final rooftop run | Ride the sloped roof through its collapse, evade the guard and reach the attic ladder |
| A33 | Boxing round boundaries | Trent returns to his corner while the fight pauses and the next combination is explained |
| A35 | Knockout | A second ringside view replays the hit before the existing ending. Reduced motion skips replay |
| A37 | Outdoor camp brazier | Sentries smoke, converse, warm their hands and check equipment |
| A38 | Chapter 6 rail yard and Chapter 10 air raid | Shots scatter birds from outdoor roofs |
| A39 | Chapter 4 and snowy camp | Footprints and paw prints persist and fade |
| A40 | Stand still in the yard or on a roof | Snow collects and clears on movement |
| A41 | Pass a roof window | Panes illuminate near Trent |
| A42 | Beach horizon | Distant tracers, flashes and smoke |
| A43 | Clear railway stretches | Painted foreground branches pass across the handcar |
| A44 | Beach, depot and camp | Nearby movement disturbs smoke, steam and powder |
| A45 | Yard, camp and rooftops | Visible breath in the cold |
| A46 | Fire on the beach | Brass ejects and impact marks remain |
| A47 | Craft, depot, attic and switches | Character motion follows the ramp, doors, pickups, ladder and lever |
| A48 | Depot and rooftops | Door walks and the roof collapse connect playable areas |
| A49 | Camp brazier | Sentries flinch when snow falls onto the fire |
| A50 | Railway, yard, outdoor camp and rooftops | Wind and snowfall vary during play |

## Verification

The [campaign tests](../playtests/campaign.spec.js) include scripted gameplay scenarios in mobile WebKit. The [freight tests](../rescue-junction/yard.test.js) exercise the board rules independently. The tables describe the implementation and where to inspect it. Individual animation poses and sound quality still require visual and listening checks on target devices.
