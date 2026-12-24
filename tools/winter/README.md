# Winter campaign films

Run from the repository root with Python 3.11+, Pillow, NumPy, ModernGL, FFmpeg and ffprobe. The renders use Windows Georgia and Georgia Italic. Set WINTER_CPU=1 for libx264 instead of NVENC in render.py. The shader still needs OpenGL.

Each cuts.txt section starts with the movie name, chapter and act. Each shot gives a zero-based plates.txt index, a one-letter atmosphere cue, an optional slash and sound cue, and the caption. Keep plate indices stable. The renderer distributes the frame budget from durations.json by reading time at 24 fps.

Act zero films carry their own score. Level films and closings contain only effects so the campaign playlist can run continuously. Run `python tools/winter/render.py level-audio` to rebuild the 33 level audio tracks without re-encoding the picture.

1. Run `python tools/winter/render.py all` to replace the cast, chapter and level films. Substitute one or more movie names for all to preview individual changes.
2. After rendering both cast and night, run `python tools/winter/chapter_one_cut.py` once against those uncut masters. The 86-second cast reel now ends with Santa’s narration. The edit folds the letter and capture into Chapter 1. Run `python tools/winter/publish.py` to update the matching reduced-motion scenes and captions. The opening is preserved. Bump the version in publish.py when changing films.
3. Run `python tools/winter/interludes.py` to publish bridges.txt into chapter-scenes.js and rebuild the 33 audio cues. Lines prefixed with `+seconds` extend the next original shot with a preceding cut. Each original shot still lasts seven seconds.
4. For direct mobile rendering, set WINTER_MOBILE=1 before step 1 to encode the chapter and level films from the plates in a single pass. For higher-bitrate masters, leave it unset and optionally run `python tools/winter/delivery.py ../winter-web` with NVIDIA CUDA and NVENC. This writes a separate mobile set and retains the master wherever SSIM falls below 0.985 or savings are under 10%. Run `python tools/winter/verify.py ../winter-web` before copying its intro-video and level-video files into assets.
5. Run `python tools/winter/verify.py` to check deployed film formats, timing and audio against the campaign.

The opening is a separate 144-second edit. Its captions and 24 fps cue times live in OPENING_FILM in campaign.js and the opening entry in film-captions.js. Keep both in sync with the cuts in tools/render_winter_opening.py. The paired letter and watch paintings contain the child's letter and Buddy's surveillance shots. Run `python tools/render_winter_opening.py --preview` to inspect the full storyboard in preview.jpg, then `python tools/render_winter_opening.py assets/opening.mp4` to render with the score from tools/winter_score.py. Update the opening videoVersion and script versions in index.html when publishing.

The last confrontation is a separate 62-second landscape edit. Run `python tools/winter/last_roof.py` and change the revision in `chimney-road/game.js` when publishing. The hero’s “left wing” call to Mack returns here and in the homecoming. The campaign uses the established portrait of Buddy in both the opening and the depot flashback. Plates 180, 286, 287 and 288 are paired paintings. Cue `w` or `b` selects the right side and other cues select the left in both the renderer and the stills player.

The finale is a separate edit. Run `python tools/winter/homecoming.py path/to/original.mp4 path/to/base.mp4` with the original two-minute assets/ending.mp4 from commit a63cee0 as input. Then run `python tools/winter/legend_ending.py path/to/base.mp4 assets/ending.mp4` to add the new shots, score and signed dedication. The base can also be taken directly from commit 2d4dd0a. Use the unextended base so each shot appears once. The renderer replaces the base audio with the continuous stereo master in `assets/audio/homecoming.m4a`, which runs through the ceremony, credits and signed dedication.

## Trent portrait continuity

The cast portrait in `assets/story-film-art/cast-1.webp` establishes Trent's blond hair. The shared Trent paintings in `plates.txt` use localized ImageGen edits to match it, including his hair beneath helmets and goggles. Keep the camera framing in `render.py` and the wide portrait crops in `campaign.js` aligned. The opening uses the two halves of `assets/opening-film-art/resolve.webp` for the radio and lantern scenes.
