# Christmas playlist soundtrack

Background music in Trent Saves Christmas uses the 17 MP3s in `assets/audio/christmas-metal/playlist-songs/`. Campaign levels draw from all 17 tracks in random order. The browser saves the remaining songs between visits when local storage is available. The next rotation starts with a different song from the one that finished the last rotation.

## Playback

The cast film and scrolling credits share Jingle Bells. When the player starts the story, the playlist pauses and the opening film plays its own score. Its sound follows the music toggle and volume setting. Finishing or skipping the film releases the video audio and returns control to the playlist.

Each level starts its song with the introductory film. The same recording continues through instructions, gameplay, retries, results, and the closing scene. Starting a new run draws another song. Chapter movies retain their own scores, and quizzes use separate selections that leave the level rotation intact.

Songs loop when they finish. Hiding the tab or toggling music preserves playback position. The final boxing match temporarily switches to Enter Sandman and restores the level song at its previous position afterward. The ending movie uses its own score.

## Integration

`playlist.js` owns the 17 filenames, resolves URLs from the script location, and loops the selected track. `music.js` owns one persistent campaign audio element and identifies chapter/level/opening/ending segments. Repeated requests for the same segment do not reload audio. `campaign.js` explicitly marks chapter and level boundaries.

Embedded minigames reuse the parent campaign player through `TrentMusic.sync`, so their films and gameplay share one continuous audio element. Standalone minigame pages use their own looping player and preserve it across retries. The shared music toggle controls campaign and embedded gameplay. Level films and closing scenes play their effects separately from the music. Playback follows browser interaction requirements.

Short gameplay sound effects use the existing WAV files and their separate players.

## Songs

- `01-jingle-bells.mp3`
- `02-christ-was-born-on-christmas.mp3`
- `03-deck-the-halls.mp3`
- `04-little-drummer-boy.mp3`
- `05-emmanuel.mp3`
- `06-frosty-the-snowman.mp3`
- `07-grandma-got-run-over-by-a-reindeer.mp3`
- `09-the-twelve-days-of-christmas.mp3`
- `10-jingle-bell-rock.mp3`
- `11-jolly-old-saint-nicholas.mp3`
- `12-let-it-snow.mp3`
- `13-o-little-town-of-bethlehem.mp3`
- `14-its-the-most-wonderful-time-of-the-year.mp3`
- `15-santa-claus-is-coming-to-town.mp3`
- `16-rockin-around-the-christmas-tree.mp3`
- `17-rudolph-the-red-nosed-reindeer.mp3`
- `18-silent-night.mp3`

## Validation

Mobile WebKit tests check the 17 unique selections, advancing playback time for every track, saved rotation across a reload, continuous playback through level transitions, and restoration after the final fight.
