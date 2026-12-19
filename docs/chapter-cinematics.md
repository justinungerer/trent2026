# Campaign films

The 72-second portrait opening plays at normal speed with a synchronized score. The eleven portrait chapter films play at 1.15× with separate campaign music. The 28–43 second timings in the base chapter data describe earlier cuts. Story captions are built into the MP4s. The 120-second widescreen closing film plays at 1.15× with Jingle Bells.

The start screen displays the approved portrait of Trent at 18. The 15-second portrait cast film introduces Trent, Mac, and Buddy. Justin Ungerer's production credits then scroll over the Chimney Road game backdrop in an 84-second repeating cycle; Begin can be tapped at any time to start the opening story film. With reduced motion, the credits are available in a scrollable list. Players can replay the opening story and chapter films from the chapter menu.

## Render and edit

Edit the caption text, caption start frames at 24 fps, and runtimes in `campaign.js`. Shot selections are in `tools/cut_story_films.py`. The cut uses new stills in `assets/story-film-art/` and earlier Blender plates in `assets/chapter-film-art/` and `assets/opening-film-art/`.

Install Blender 4.5, FFmpeg, Node.js, and Python with Pillow. The Blender video sequencer uses the portrait artwork and the caption timings to assemble the cut. For the opening, also install NumPy and use the Georgia fonts in C:/Windows/Fonts. Run the following command from the repository root to build a separate review copy.

```powershell
python -B tools/render_winter_opening.py .\opening-review.mp4
```

The renderer uses paired portrait paintings in `assets/opening-film-art/` alongside the existing camp, orders, and radio artwork. It calls `tools/winter_score.py` to mix synthesized instruments and the game’s sound effects. Keep the opening transcript and frame starts in `film-captions.js` aligned with `campaign.js` for accessibility. The full export also routes the opening through this renderer.

Run the full export from the repository root.

```powershell
python -B tools/cut_story_films.py --blender "C:/path/to/blender.exe" --output .\story-films --font C:/Windows/Fonts/segoeui.ttf
```

Add film IDs to the command to export specific cuts. Add `--levels` to render the minigame films from the scripts in `levels.js`. They default to 24 seconds. Beat the Blackout and The Listening Post run 34 seconds to cover the runway raid and Rudolph’s recapture, respectively. Copy the cast and opening films to `assets/`, chapter files to `assets/intro-video/`, and minigame files to `assets/level-video/`. Update the media cache version when publishing.

### Chapter 1 · Blackout Run

The Chapter 1 opening and its three skiing intros use realistic winter story plates and Blender camera pans and push-ins. The opening uses the established Trent close-ups for continuity. The new plates are in `assets/chapter-one-film-art/`. They were generated with the built-in ImageGen tool from prompts for the radio tent and freight yard, the mountain and lost dispatch, the signal operators and lanterns, and the bomber approach and workshop hangar. The tent departure uses the established Trent portrait as a reference.

```powershell
python -B tools/cut_story_films.py --blender "C:/path/to/blender.exe" --output .\story-films --font C:/Windows/Fonts/segoeui.ttf night
python -B tools/cut_story_films.py --levels --blender "C:/path/to/blender.exe" --output .\story-films --font C:/Windows/Fonts/segoeui.ttf the-broken-dispatch lights-across-the-valley beat-the-blackout
```

### Edit the shipped continuity cuts

For the three Blackout Run level intros and the White Rail chapter opening, edit the `continuity` captions and their start frames in `levels.js` or `campaign.js`. Those entries also supply the reduced-motion captions and screen-reader description. The rendered cuts use centered 37 px Arial, warm white lettering, and a soft dark shadow on 720 × 1280 portrait frames at 24 fps.

```powershell
python -B tools/revise_continuity_films.py --source assets --output .\story-films --font C:/Windows/Fonts/arial.ttf
```

The edit tool takes the expanded MP4s from the input assets directory, renders the specified shots from caption-free plates, and retains the other shots and all cut timings. The original cuts used for these edits are in commit `1eaf8ad`. Verify the outputs before copying the two output directories into `assets/`. For future releases, update the affected films’ media cache version in `campaign.js`.

### Campaign-wide caption pass

The audit covered the opening, cast, ending, and all chapter and level films. Twenty-two repeated captions across fifteen films received new text. The first appearance keeps its original caption. A continuous hold or pan on one illustration counts as a single shot. The opening keeps its boxed Segoe UI captions. The revised chapter and level films keep their warm-white Arial captions and soft shadow.

`film-captions.js` records the shipped caption text and actual shot starts at 24 fps. A third field gives the clean artwork used for a replacement shot. The same text feeds the campaign’s reduced-motion captions and accessible transcript. Regenerate this pass from the pre-pass assets in commit `9848eab`.

```powershell
python -B tools/revise_continuity_films.py --caption-pass --source assets --output .\story-films --font C:/Windows/Fonts/arial.ttf --opening-font C:/Windows/Fonts/segoeui.ttf --blender "C:/path/to/blender.exe" --workers 3
```

When retitling a shot, start with the landmark or action that actually appears in the artwork. Use the following scene for its own reveal. Give short shots one compact thought the player can read at 1.15× speed.

| Cut | Edited scene at source frame |
| --- | --- |
| The Broken Dispatch | 0 shows Trent receiving the responsibility for saving Christmas. 246 carries the original radio and dispatch-pouch message. |
| Lights Across the Valley | 210 shows a blizzard cresting the ridge after the recovered dispatch identifies the workshop. |
| Beat the Blackout | 918 keeps the hangar shot and the line about crossing the runway to meet the raid. |
| White Rail | 282 shows the sleigh under the pines as Trent enters enemy territory. |

Built-in ImageGen created two caption-free plates. [The radio-tent order scene](../assets/chapter-one-film-art/broken-orders.webp) uses `broadcast-d.webp` and `broadcast-a.webp` as references. [The approaching blizzard](../assets/chapter-one-film-art/valley-blizzard.webp) uses `valley-b.webp` as its reference.

**The Broken Dispatch**

> New cinematic still for the first shot of The Broken Dispatch, a December 1944 winter adventure, vertical 9:16 portrait composed for center crop. The first reference establishes adult Trent's exact face, short wavy brown hair, burgundy scarf, worn olive greatcoat. The second establishes this radio tent's props and practical light. New framing inside the nearly black canvas tent. A medium close three-quarter shot of Trent alone at the field radio, looking down at the folded dispatch he has just been entrusted with, grave and resolved. Slightly wet snow on his shoulder and small lamplight on one cheek, a tiny dark crimson seal on the folded paper, old radio and dying amber lamp in the left foreground, moonlit blue snow visible beyond the tent flap. Dense charcoal shadows with readable face and paper, dim amber against cold desaturated navy, realistically textured live action war-film style consistent with references. Stakes feel heavy and personal. Main subject within the middle 70 percent width. Dark unobtrusive textured bottom quarter for later captions. No letters, words, captions, lettering, modern items or other figures.

**Lights Across the Valley**

> New 9:16 portrait cinematic establishing shot for the same realistic December 1944 Alpine ravine at night as the reference, retaining the dark blue palette, rocky crags, pines, and a tiny warm relay lantern far below. Different elevated angle from the near mountainside looking across to the high ridge. An enormous distinct advancing front of wind-driven snow rolls over the far mountain crest like dense billowing surf, engulfing the summit and sweeping diagonally down toward the ravine. A nearer dark rocky shoulder and resinous snow-covered pines partly untouched establish depth, a trace of cold obscured moonlight in upper sky. Heavy snow and movement, readable mountain silhouette and advancing edge, dark moody historical live-action film look, no daytime, no people, no writing, no captions. Main storm centered for vertical crop and keep lower area dark enough for separate captions.

## Story continuity

Normandy establishes why Trent can be trusted with a dispatch under fire. Six months later, Santa has been captured and Trent is tasked with saving Christmas. He loses the December radio signal before the full warning comes through, recovers the scattered pouches, and carries their warning to the Allied relay operators as the blizzard closes in. The warning gets through, but the first bombers still reach the runway. Crossing the ice to the hangar gives Trent a way to take the fight into the air.

Trent saves the workshop in Frosted Skies. Rudolph is still held in the freight yard. White Rail takes Trent from the hidden sleigh to the handcar and the approach to the yard. Rudolph’s information leads to Buddy, and Buddy’s dispatch leads Trent to the outpost. Rudolph is recaptured after the freight-yard escape, so Trent frees him again before reaching Santa. Santa takes over at the holding camp. Once he escapes, the crew saves the gifts and Trent clears the rooftop route to the sleigh.

## Campaign progression

Start begins a new game when the password field is empty and opens the chapter menu with a valid password. How to play opens the rules. The prologue leads to ten scored chapters with ten WWII questions apiece. Each chapter has its own minigame with three progressively more difficult levels. Five correct answers are required to play the minigame. Scores of eight through ten grant a fresh bonus loadout on each level.

Each completion card gives the next chapter’s password and waits for the player to continue. A password opens that chapter and all prior chapters and intros. The completion password also opens the ending. The game remembers the furthest password on the device.
