# Minigame art and sound upgrade shortlist

December 14, 2026 · For selection

I reviewed the drawing routines, asset lists, and sound triggers in the 11 minigames and the final boxing fight at checkout `6a94059`. Each chapter covers all three levels unless a level is specified. Findings come from the game code and local files. Judgments about recording quality need a listening pass on a phone. No game assets were changed during this review.

Pick any IDs below. **A** means painted art or animation. **S** means sound. **AS** means the visual and sound would benefit from being timed together. **★** marks an upgrade likely to be noticeable in ordinary play. Existing painted art is identified so the list can also serve as a do-over checklist.

## 0 · Prologue · Normandy

Trent’s painted walk animation, the surf variants, and the painted ammo art are already present. The game draws smoke, projectile cues, and some hazard effects over the beach.

- **0a · A ★ · Trent’s action poses.** Extend the existing likeness sheet with bracing against a wave, firing recoil, and getting back up after a hit. Keep his feet anchored and reuse the smoother walk for ordinary movement.
- **0b · AS ★ · Surf contact.** Add crest, foam collapse, and retreat frames to the existing three surf variants. Give a nearby breaker a fuller sound and play a short splash when Trent is in it. Keep the painted wave edge aligned with the collision area.
- **0c · A · Landing craft and breach.** Animate the ramp and shallow water at the Level 1 start. Give Level 2’s wall approach and Level 3’s breach painted dust or loose stone layers. Use the ship only where the story already places it.
- **0d · A · Beach obstacles and impacts.** Add a few painted edge variants for wire, shell craters, steel hedgehogs, and long logs wherever canvas effects or repeated silhouettes dominate. Use a separate painted dirt plume for a mine blast.
- **0e · S · Give the beach depth.** Use surf and wind under the music, varied distant fire and near impacts, and separate footsteps on wet sand and shingle. The existing generic blast and hit families can stay available as fallbacks.
- **0f · S · Dispatch and ammo.** Give the dispatch a wet paper flap and the painted ammo pickup a light brass rattle. Let the sound indicate what was collected while the player watches the path.

## 1 · Blackout Run · Skiing

The three courses already have individual scenery. The skier has separate painted poses for carving, braking, tumbling, and recovering. The game loads the shared sound scripts, but its ski gameplay code has no direct sound calls.

- **1a · S ★ · Add the skiing sounds.** Tie quiet glide to speed, add separate powder scrape and ice hiss for the runway, and accent an actual carve or braking transition. Stop loop playback on pause and rotation.
- **1b · AS ★ · Make aircraft and ground fire readable by ear.** Add a distant pass, a distinct falling bomb cue, and a soft report for a visible gunner. Tie each sound to the existing event and rate-limit repeats so they stay intelligible under the soundtrack.
- **1c · A · Smooth the existing skier poses.** Paint bridge frames between upright, carve, and brake, plus an intermediate tumble frame. Use the current rear view and silhouette so Trent stays recognizable.
- **1d · A · Gunners and bomb effects.** Add raised, firing, and settling frames for the existing painted gunner art. Add a small sequence for snow thrown upward by an impact. Keep the target area itself crisp.
- **1e · AS · Objectives and runway.** Animate the relay lantern and pouch strap, with a canvas-and-paper pickup sound or a single relay acknowledgement. On Level 3 animate the hangar lights and use a colder, more open wind ambience.

## 2 · Frosted Skies

The sleigh, aircraft classes, boss craft, weapon pods, and missile explosion already have painted assets. The game already has laser, flame, health, shield, and explosion sounds.

- **2a · A ★ · Sleigh and aircraft banking.** Paint a few true bank angles and a brief recoil or exhaust frame for Trent’s sleigh. Start with the marked targets and bosses, where silhouettes stay visible long enough for new frames to register.
- **2b · AS ★ · Make weapon families distinct.** Preserve the two laser beam lanes. Give flame a short painted loop with a directional plume. Use separate sounds for conventional missile launch, seeker launch, flame, and laser. Keep existing projectile and damage behavior.
- **2c · A · Separate small aircraft damage from boss damage.** Reuse the painted missile explosion for missiles. Add compact smoke or fragments for ordinary aircraft and separate damage layers for a boss shedding pieces or entering its next phase.
- **2d · S · Give enemy fire its own cues.** Separate a nearby burst, a distant engine pass, and a heavy boss warning. Several effects share the existing whistle or blast families. A brief dedicated boss cue makes the entrance easier to hear.
- **2e · AS · Shield feedback.** Paint a short shimmer for activation and a distinct ripple when it absorbs a hit. Give those two events separate sounds and use a quick fade or brittle click when it expires.

## 3 · White Rail

The rear Trent pumping sheet, painted rail art, tanks, and bombers already exist. The audio calls cover some hits and bomb events, with room for persistent cart feedback.

- **3a · S ★ · Make the handcar audible.** Pair pump taps with short lever knocks, add wheel clatter that follows speed, and distinguish braking from changing tracks. Use spaced rail joints and a clean loop so the track feels like it is moving beneath Trent.
- **3b · A ★ · Finish the rear view.** Extend the current painted pump sheet with coasting, braking weight shift, and a jolt pose. Give the handle and wheel assembly separate frames that stay in sync with the rider.
- **3c · A · Rail hazards.** Paint separate broken-rail ends, splintered sleepers, and obstruction silhouettes that read at a distance. Draw the nearer busted rail edge clearly without changing which lanes are safe.
- **3d · AS · Tanks, bombers, and gaps.** Add painted turret recoil and smoke, an aircraft pass layer, and distinct sounds for tank fire, bomb fall, a blocked track, and the cart dropping into a gap. Match the effects to existing shot times on Levels 2 and 3.
- **3e · A · Trackside motion.** Paint foreground snowbanks and telegraph posts as separate layers and add a swinging spur lantern. Use these layers to show speed and depth while keeping all tracks aligned with the vanishing point.

## 4 · Special Delivery

The painted Trent, Mac, and guard stride art, mine, pickup bone, and heart are already present. Existing triggers include a bark, mine zap, and shared paper sound for several collectibles.

- **4a · AS ★ · Give Mac a complete sortie.** Extend his current sheet with launch, cornering, and a return-to-Trent pose. Use a launch bark, brief paw sounds close by, and a distinct returning pant. Tie them to the actual chase and return states.
- **4b · A · Give guards readable reactions.** Add painted look-around, alerted, and flee poses to the current walk cycles. Use a normal patrol silhouette until the game has actually detected Trent.
- **4c · AS ★ · Rudolph at the stable on Level 3.** Paint the gate swinging and Rudolph rising, stepping out, and receding. Pair the sequence with a latch, hooves on snow, and a soft snort.
- **4d · AS · Searchlight and mine hits.** Add a small painted lamp head turning at the base of the clear vision cone. Give the mine a sharp mechanical click and a short shock sound with Trent’s existing hit pose.
- **4e · S · Separate Intel from supply pickups.** Use the current paper sound family for dispatches, a distinct small bone rattle, and a heavier hatch clack when leaving the yard. Add an alert whistle or footstep cadence when a patrol starts chasing.

## 5 · Switch Tower

Trent, the train, and saboteurs already have painted sheets. The board and switches are painted with live states drawn over them. Existing effects include lever, rail, and knock.

- **5a · AS ★ · Sell the approaching train.** Extend the existing train animation with wheel and rod movement, steam bursts, and a visible lantern. Add an engine chuff that grows on approach and fades after passing.
- **5b · AS ★ · Confirm what each switch did.** Add a short lever travel and points movement, plus a sharp lock-in click. Match the motion to the board immediately so an animated lever never obscures the current route.
- **5c · A · Separate the saboteurs on Levels 2 and 3.** Add a distinctive reach-and-flip pose and two coat silhouettes using the existing style. Animate only the saboteur that actually changes the lever.
- **5d · AS · Show a wrong route clearly.** Add a short painted spark and steam burst at the junction. Give a miss its own wheel screech and clank, and a successful train a clean rail pass. Preserve the current timing and miss allowances.
- **5e · A · Identify the rescue train.** Add a small painted identifying detail and a different light pattern to the existing train on Level 3. Keep the board and switch icons readable at the smallest landscape size.

## 6 · Shelf Operative

Buddy already has separate painted movement and ducking art. Rushing guards and objectives have painted assets, and shutters already have painted states. Gunfire, hits, and paper cues are already wired.

- **6a · AS ★ · Ranged guard firing.** Add a painted aim, recoil, and reset pose for each shot height, with a short rifle transient. Keep the upper shot warning and the current high/low bullet geometry readable.
- **6b · A · Finish the guard animation family.** Add transitions into the existing run cycle and painted stagger, ribbon wrap, and defeat frames. Keep each type recognizable and keep respawn rules tied to the current logic.
- **6c · AS · Buddy’s actions.** Add a small painted ribbon recoil, landing, and hit frame using the existing elf sheet. Pair them with ribbon snap, light boot impact, and a short hit cue.
- **6d · AS ★ · Make the depot machinery feel active.** Animate the bell swing, shutter travel, and radio light. Use distinct bell, shutter rattle, and radio tuning sounds at the points where the objective changes state.
- **6e · S · Separate pickups and exits.** Give brass keys, ammo, paper orders, and the drop box their own physical sound. Keep the workshop package as visually hidden as it is now.

## 7 · The Corridor

The walls and floor use chapter-specific tiles. Guards have painted walk art. The map is drawn for clarity. Some first-person gun elements and map markers use canvas shapes.

- **7a · AS ★ · Upgrade the first-person weapon.** Paint a consistent hands-and-weapon overlay with recoil, return, and reload frames. Add a corridor-specific discharge and short indoor reflection so it sounds different from beach fire.
- **7b · A · Directional guard sprites.** Use the painted cycle as the base for front, side, and rear views, plus aim and hit reactions. This will make the patrols feel like they are moving through the space rather than turning like cutouts.
- **7c · AS ★ · Rudolph’s door on Level 3.** Give the special cell wall an opening door layer, with a latch, hinge, and brief hoof cue. Add a painted turn-and-leave pose if he is visible after opening the cell.
- **7d · A · Add variation at maze landmarks.** Paint doorway surrounds, radio-room fixtures, and light pools that can be recognized from a distance. Preserve wall openings and keep fog-of-war symbols simple.
- **7e · S · Make nearby activity audible.** Use subtle guard steps and short room reflections. Give a dispatch, brass key, healing kit, and armor distinct sounds. Existing grunt clips can be kept for variety.

## 8 · The Holding Camp

Santa, both bosses, and the guard classes already have painted walk art. The game has camp-specific punch and hit clips. Treat the painted hearts and other pickups as existing art.

- **8a · A ★ · Extend the attack and reaction sheets.** Add visible wind-up, contact, and recovery for the different guards, plus a separate recoil on Santa. Prioritize silhouettes that stay clear when several enemies occupy the same part of the screen.
- **8b · AS ★ · Give each Santa attack a distinct read.** Make normal punches, uppercuts, club swings, and fast knuckle punches visually and audibly distinct. Keep the punch reach and stamina timing intact. Add a separate wood-break cue for the club’s last hit.
- **8c · AS · Emphasize the gate and key.** Paint a turn in the lock and a gate movement at the existing unlock event. Pair them with a key jingle and chain drag. On Level 1 this reinforces the trip back to the door.
- **8d · A · Animate the painted yard layers.** Add tower lamp movement, dust at crate impacts, and a small puff where boots land. Keep the clear lane and searchlight boundaries easy to see.
- **8e · S · Expand the existing combat mix carefully.** Keep the camp-specific sounds and add a glove miss, blocked impact, boot shuffle, and faint crowd of approaching footsteps. Match the existing effect levels so the louder camp recordings do not dominate.

## 9 · The Wrapping Line

The game already has painted cartons, wrapped gifts, a torn-carton flame sheet, and Trent art. Some transformation and belt effects are drawn in code. The belt uses bell, bow, paper, knock, and miss sounds.

- **9a · AS ★ · Show the wrap happening.** Add a short set of painted paper-fold and ribbon-pull frames at the existing hit moment. Use paper shuffle, ribbon snap, and a soft package thump. Keep the target bow and scoring window visible.
- **9b · AS ★ · Make Level 2 jams mechanical.** Add belt stutter and a visibly pinched package. Pair it with motor strain and a clean restart sound. Give repeated clearing taps a quiet, rate-limited mechanical click.
- **9c · A · Give Trent visible work poses.** Extend the painted Trent figure with reach, pull, and release frames synchronized to successful wrapping. Keep his face and proportions consistent with the existing likeness.
- **9d · AS · Distinguish damaged cartons.** Keep the crushed carton art and existing animated fire on the torn carton. Add a small collapsing cardboard effect for crushed boxes and a short paper crackle or puff for the burning type. Keep their silhouettes distinct as they pass the bow.
- **9e · AS · Make Level 3 loading feel tangible.** Give already-wrapped packages a little ribbon movement while weaving, then show a brief settle in the sleigh load. Use quiet belt rollers and distinct light and heavy parcel thumps.

## 10 · Chimney Road

Trent’s rooftop and climbing sheets, roof surfaces, chimney, lantern, flag, searchlight, bomb, and several hazards already use painted art. The remaining opportunities are mostly motion, damage states, and sound.

- **10a · AS ★ · Connect climbing and landing.** Add grab, pull-over, and feet-settle poses to the existing climb animation. Give a chimney grab a glove scrape, icy roofs a short skid, and hard landings a different sound from snow steps.
- **10b · A · Give obstacles readable motion.** Add turning frames or convincing snow puffs to rolling snowballs. Give the painted icicle separate hanging, cracking, and falling appearances. Keep the harmless state clear after it lands.
- **10c · AS ★ · Make Level 3 roof destruction visible.** Paint a short break sequence and separate debris pieces from the damaged segment, followed by the existing empty hole. Pair the strike with a roof crack, then softer debris impacts. Keep permanent paths and hole edges readable.
- **10d · AS · Make detection clear.** Animate the lamp head matching the searchlight sweep and add a short sound when Trent is spotted. Add a distant report as existing incoming shots begin. Keep the beam and projectile silhouettes unobstructed.
- **10e · AS · Give lanterns, flags, and the sleigh distinct cues.** Add a swinging lantern, fabric flag frames, and a short gleam off the packed sleigh. Pair pickups with metal or fabric sounds while keeping the location arrows clear of controls.

## F · Final boxing fight

The fight uses painted character art, a rooftop background, and layered canvas effects for contact, stun, and damage. Existing audio uses shared punch, block, and body impacts.

- **Fa · A ★ · Paint contact poses for both fighters.** Add straight-on glove poses for left, right, and uppercut, with matching head recoil and return frames. Keep the existing painted likeness and have the pose line up with the hit event.
- **Fb · A · Paint the face states.** Integrate the existing nose, bruise, and late-fight damage stages into matching face frames so the marks move with the head. Keep the current health thresholds.
- **Fc · AS · Make the warning and defense readable.** Preserve the two warning flashes. Add a painted shoulder shift and short cloth sound before the swing. Give a successful block or dodge its own quiet response at the defensive event.
- **Fd · S ★ · Separate glove, body, and uppercut sounds.** Use a padded snap on a normal hit, a heavier layered contact on an uppercut, and glove-on-glove for a block. Add breathing or a boot scuff sparingly. Keep the fight’s music mix.

## Shared upgrades

- **Sa · S ★ · Prevent key cues from getting crowded out.** The shared player caps playback at three simultaneous clips. Give a hit warning, successful block, objective pickup, or game-critical alert priority over routine ambience and repetitive shots. Verify audible differences under the existing soundtrack on a phone speaker.
- **Sb · S · Record short families of related sounds.** Collect or record several takes of snow steps, metal movement, paper, padded impacts, and environmental wind. Match loudness across each family and choose clips that still read at low speaker volume. Track the recording source and license in the repo.
- **Sc · A · Standardize how painted animations are made.** Use the current Trent reference, consistent feet and hand anchors, and independent effects for motion that should not change collisions. Favor compact frame sheets, using extra resolution for close-ups and large sprites. Keep small warnings and targets high contrast.

For a first pass, **1a, 3a, 4a, 6d, 7a, 9b, 10c, and Fa** cover eight distinct opportunities. Test any chosen entry on the chapter’s normal phone route, with music on and in its intended orientation. Check that the new motion or sound matches the event and leaves important visual cues easy to read.
