# Mobile layout notes for Grok and other contributors

## Do not put these controls back in a bar

The player already placed them. A later layout pass moved them to shrink the
frame, because a taller canvas made some cameras zoom in, and then wrote
that regression down as the rule. The next edit followed the rule and the
player had to ask for the same fix again.

If a taller canvas zooms a game, change that game's camera math. Do not
move the Chapter button or the Chapter 4 title to make the frame shorter.

- `#mission-menu` is fixed 8 pixels under the minigame Pause button, lined
  up with that button's right edge. It overlays the game. It is not a row
  above the iframe.
- The test-mode level selector belongs in the pause card.
- Chapter 4's title, lives, and pause sit on the yard. The header in
  `chapter-2/index.html` stays `position: absolute` with no background bar.
- `chapter-2/game.js` sizes the camera from the area below that title and
  the Chapter button, so the extra canvas shows more yard instead of a
  closer view.

These size changes were intentional and should survive layout fixes.

- Chapter 1 has larger gunners.
- Chapter 3 has a larger rail rider.
- Chapter 4 scales the yard and its actors by 1.5.

## How to check a change

Run `npm test` and `npx playwright test playtests/campaign.spec.js --project=touch`.
Use the campaign's chapter menu to launch levels. Opening a game directly
skips the outer frame and cannot reproduce the menu issue.

Compare these reference measurements with commit `128c3ed`. They apply to
the touch emulator with the Chapter menu visible and zero safe-area insets.
Let the live layout account for actual toolbar and safe-area sizes.

| Phone viewport | Expected game iframe | Extra check |
| --- | --- | --- |
| 390 × 844 | 390 × 844 at y 0 | Chapter button is 8 px under Pause |
| 844 × 390 | 844 × 390 at y 0 | Chapter button is 8 px under Pause |
| 844 × 390 in Chapter 4 | 844 × 390 at y 0 | Yard canvas fills the frame, 844 × 390 |

Check the visible world as well as button bounds. On a 320 × 568 phone,
check Start, credits, and Skip. After rotation, check Pause, Resume, and
Restart with browser controls reducing the available height. Keep films
contained and Skip inside the visual viewport when the browser pans.
