# Minigame upgrade second pass



The requested changes are tracked here when an asset or verification needs another pass.

## Batch workflow

Implement and verify three complete checklist deliverables before pushing. Update this checklist in the same commit, then push once and pause for review. Partial improvements stay open and do not count toward the three-deliverable batch. The physical-phone speaker check was removed from scope at the user's request.

### Landing and skiing batch

- [x] Animate the landing craft and add painted shallow-water wash in Prologue Level 1.
- [x] Add drifting painted masonry dust to the Prologue Level 3 seawall breach.
- [x] Add a separate painted wet-sand plume for Prologue mine hits.
- [x] Add painted snow powder to Chapter 1 bomb impacts.

### Normandy obstacle batch

- [x] Add a painted broken-post barbed-wire variant.
- [x] Add a painted wet shell-crater variant.
- [x] Add a painted rusted hedgehog variant.
- [x] Add a painted split driftwood variant.

### White Rail scenery batch

- [x] Add painted splintered sleepers and broken rail ends at gaps.
- [x] Add painted trackside snowbanks.
- [x] Add painted telegraph posts outside the rails.
- [x] Add a painted lantern that swings from the finish gate.

### Corridor weapon batch

- [x] Add a painted first-person recoil pose to Chapter 7.
- [x] Add a separate painted settling pose.
- [x] Replace the muzzle dot with a painted flash.
- [x] Add a painted casing that spins away after each shot.

### Corridor guard batch

- [x] Add profile walk poses for the olive-coated guard.
- [x] Add profile walk poses for the gray-uniformed guard.
- [x] Add profile walk poses for the armored guard.
- [x] Match the profile to the actual left or right heading from the player’s viewpoint, while preserving front and rear views.

### Chimney climbing batch

- [x] Give Trent a painted two-handed grip as he starts climbing.
- [x] Add alternating painted hand placements and knee lifts along the chimney.
- [x] Switch to a painted pull-up pose as Trent reaches the crown.
- [x] Reverse the pose order during descent, from the crown grip to two-handed release at the base.

### Roof collapse batch

- [x] Add a painted crack at the instant a rooftop bomb hits.
- [x] Add painted roof slabs that separate and fall.
- [x] Add a separate painted layer of falling slate fragments.
- [x] Add an expanding painted snow and masonry cloud that clears away.

### Switch Tower saboteur batch

- [x] Give Switch Tower Level 3’s second saboteur a distinct painted idle silhouette.
- [x] Add his first painted stride pose.
- [x] Add the opposing stride and offset his walk cycle from the other saboteur.
- [x] Give him his own painted lever reach, facing the switch only when he operates it.

### Switch Tower locomotive batch

- [x] Animate painted spoked driving wheels based on train travel.
- [x] Animate smaller painted tender wheels at their own rotation rate.
- [x] Animate painted coupling rods following the driving wheel cranks.
- [x] Replace the locomotive's steam dots with expanding painted puffs.

### Prologue action pose batch

- [x] Add Trent’s planted surf-bracing pose.
- [x] Add a painted recoil pose tied to the shot event.
- [x] Add an off-balance reaction at the start of a stumble.
- [x] Add a kneeling recovery pose before Trent regains control.

### Prologue surf batch

- [x] Add a painted curled crest layer to the existing wave variants.
- [x] Blend the crest into a painted collapsing breaker.
- [x] Spread the breaker into a separate painted wash layer.
- [x] Fade the wash into thin retreating foam before it leaves the beach.

### Prologue audio batch

- [x] Add a quiet recorded wind cue underneath the beach soundtrack.
- [x] Distinguish distant enemy fire from nearby gunfire.
- [x] Play a recorded wet-sand footstep near the surf.
- [x] Play a distinct recorded gravel footstep on the shingle.

### Chapter 1 skier batch

- [x] Add Trent’s painted bridge pose from gliding into a carve.
- [x] Add a painted intermediate braking stance.
- [x] Extend the tumble with a painted off-balance frame.
- [x] Add a planted recovery pose before returning to regular skiing.

### Chapter 1 gunner batch

- [x] Give idle Chapter 1 gunners a painted scanning pose.
- [x] Show the gunner raising the rifle as Trent approaches.
- [x] Add a painted recoil pose keyed to the existing shot cue.
- [x] Return the gunner to a separate painted recovery pose between shots.

### White Rail rider batch

- [x] Add a painted rear-view coasting stance while the handcar rolls.
- [x] Add Trent’s lower painted weight shift under braking.
- [x] Show a painted lurch at the start of a rail hit.
- [x] Add a recovery pose as Trent steadies himself on the cart.

### White Rail machinery batch

- [x] Give the handcar a separately painted handle that follows each pump stroke.
- [x] Add painted rear wheels with distance-driven tread highlights.
- [x] Give the tank a painted retracted barrel pose when it fires.
- [x] Add expanding painted muzzle smoke after the flash.

### Special Delivery reaction batch

- [x] Give Mac painted launch and cornering poses tied to his movement.
- [x] Add Mac’s painted return trot and slowing pose near Trent.
- [x] Give guards painted lookout, alert, and fleeing poses keyed to the existing patrol and chase rules.

### Holding Camp batch

- [x] Complete Holding Camp reaction poses. The regular guard types have dedicated wind-up, contact, and recovery paintings, and Santa visibly recoils using his hit animation.
- [x] Complete Holding Camp attack poses. Santa has separate painted contact poses for punches, uppercuts, club swings, and knuckle punches, with a recorded wood snap when the club breaks.
- [x] Complete Holding Camp recorded fight ambience. Cloth Foley marks misses and two boot layers distinguish Santa’s steps from approaching guards.

### Final batch

- [x] Add full-body painted punch and recovery poses for Trent, with matching recoil poses for his opponent.
- [x] Add painted nose, eye, cheek, and scrape overlays that follow the opponent’s head across the existing damage thresholds.
- [x] Add Shelf Operative guard aiming and recoil frames and Buddy recoil, landing, and hit reactions.
- Physical-phone speaker listening was waived. Automated checks remain part of the project.

## Open deliverables

**0 deliverables remain in scope.**



- **Final fight, Fa and Fb:** The transparent forward glove is integrated, and contact targets now follow recoil without following an evading opponent. Dedicated full-body contact and recoil poses and textured face damage overlays are integrated. The second pass adds a pre-swing weight shift keyed to the incoming punch. The phone campaign smoke test passed.

- **Shared, Sa and Sb:** Priority handling has an automated test and the recorded sound library has source attribution. The physical-phone speaker mix check was waived. A second recorded wind take is integrated on the runway. Padded fight impacts now have priority over ambient clips.

- **Chapter 10, 10a–10c and 10e:** Climb and landing cues, distinct objective sounds, and rolling painted snowballs are implemented. Painted icicles now scatter into non-damaging shards after landing. Objective flags pivot from their bases and the sleigh has a glint. The climb now eases into the existing painted sheet and reverses its cycle on descent. Roof breaks split the painted roof texture into falling pieces across the destroyed span. The climb uses dedicated painted grip, reach, and pull-up poses, with a separate descent sequence. Level 3 roof breaks now use a dedicated painted crack, falling slabs and slate fragments, and a dispersing snow and masonry cloud. Chapter 10 is complete on this checklist.

- **Chapter 9, 9a–9e:** Published changes add a wrap reveal, jam compression and belt motion, a crushed-carton collapse, cargo settling, and sounds for wrapping, loading, damage, and jam clearing. The wrapping reveal now has a moving fold edge and Trent leans into the wrap. The wrap now plays dedicated painted folding and bow-tying frames. Trent now has dedicated reaching, pressing, ribbon pulling, and recovery poses during wrapping. Chapter 9 is complete on this checklist.

- **Chapter 8, 8a–8e:** Published changes add a guard wind-up lean, an opening animation for the cell door, and distinct sounds for misses, attacks, club breakage, and the cell key. Tower lamps now track their aim, with fading tracers and dust. The watchtower and expanding shot-impact dust now use dedicated painted assets. Regular guards now have dedicated wind-up, contact, and recoil sheets. Santa has separate contact poses for his four moves and a distinct recoil. Recorded glove misses, footsteps, and a wooden club snap round out the mix. Chapter 8 is complete on this checklist.

- **Chapter 7, 7a–7e:** Published changes add corridor footsteps and rifle reflections, distinguish key, armor, and ammo pickups from paper and healing, and animate the cell texture opening. Nearby moving guards now have quieter footsteps, and Rudolph is briefly visible leaving the opened cell. Rudolph’s cell now has a recorded snort cue. Each layout now has a distinct painted landmark on wall faces beside objectives and the exit. The rifle now has painted recoil and settling poses, a painted muzzle flash, and an animated casing. All three guards now use painted side views and mirrored strides based on their heading relative to the player. Chapter 7 is complete on this checklist.

- **Chapter 6, 6a–6e:** Published changes add guard and Buddy recoil, landing effects, objective and supply sounds, and stronger radio feedback. All three levels passed the phone campaign smoke test. The second pass adds painted bell swing and shutter travel using the existing assets. Opening shutters now rattle and transmissions use recorded radio tuning. Dedicated rifle aim and recoil, Buddy recoil, landing, and hit frames are integrated. Chapter 6 is complete on this checklist.



- **Chapter 5, 5a–5e:** Published changes add engine steam, a brighter rescue-train lantern, and distinct sabotage and derailment sounds. The second pass adds lever travel for both player and saboteur flips. Movement now drives the train atlas and a recorded locomotive chuff that grows near the junction and fades as it leaves. Wrong routes now layer recorded rail squeal with the existing metal impact. The second Level 3 saboteur now has a distinctly painted coat, idle stance, walk cycle, and switch reach. Painted driver and tender wheels rotate with travel, painted coupling rods follow them, and painted steam drifts from the engine. Chapter 5 is complete on this checklist.



- **Chapter 4, 4a-4e:** Published changes add nearby Mac pawsteps and a return cue, a guard alert whistle, a rotating lamp, an opening stable gate, and separate bone and exit cues. All three levels passed phone campaign smoke tests. The mine now pairs a recorded metal click with its shock cue. Mac now has a recorded pant that plays once as he approaches Trent on the return. Rudolph snorts as the gate opens, using recorded horse Foley. Mac now has painted launch, cornering, and return poses, and guards have painted lookout, alert, and flee poses. Chapter 4 is complete on this checklist.

- **Chapter 3, 3a-3e:** Published changes add pump, brake, lane-change, and distance-based rail-joint cues, plus a braking lean. All three levels passed phone campaign smoke tests. Tank shots now have a recoil effect, muzzle smoke, and their own report. Passing aircraft play the existing engine cue. Painted broken rail ends, trackside snowbanks, telegraph posts, and a swinging gate lantern now use dedicated art. Trent now has dedicated painted coast, brake, hit, and recovery poses. The handcar has its own moving handle and rolling wheel details, and tanks use a painted recoil pose and muzzle smoke. Chapter 3 is complete on this checklist.

- **Chapter 1, 1b-1e:** Published changes add gunner, plane, bomb, and Intel pickup cues. Runway hangar lamps now pulse, dispatch and relay pickups have different cues, and the bomb cue matches the painted release. Level 3 now uses a recorded winter wind. Bomb impacts now throw up expanding painted snow. Trent now has painted bridge poses for carving, braking, tumbling, and standing up. The gunners have painted ready, raised, recoil, and recovery poses. Chapter 1 is complete on this checklist.

- **Prologue, 0a-0f:** Published changes add breaker, surf contact, and ammo cues with existing clips. Surf now sheds foam along the existing crest and Trent leans into it when bracing. The incoming breaker now uses a recorded sea wave. The landing craft moves with shallow-water wash, animated stone dust drifts at the breach, and mine hits throw painted wet sand. Wire, craters, hedgehogs, and logs now alternate between two painted silhouettes. Trent now has dedicated bracing, recoil, stumble, and recovery artwork. All three surf variants now blend through painted crest, collapse, wash, and retreat layers. A quiet recorded wind, distance-based enemy fire, and recorded wet-sand and shingle steps complete the Prologue checklist.
