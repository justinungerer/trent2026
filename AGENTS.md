# Mobile layout notes for Grok and other contributors

## Why the game looked zoomed in on December 13, 2026

Moving the Chapter menu out of the flex layout and positioning it over the
game gave the iframe an extra 44 CSS pixels in landscape and 64 in portrait.
Several games calculate camera scale from canvas height. The controls still
passed visibility checks while the player could see less of the level ahead.
Keep the Chapter menu in the layout when visible. The test-mode level
selector belongs in the pause card. Check both CSS and JavaScript for
positioning overrides.

The Special Delivery title, lives, and pause button sit on the yard. A
separate banner above the canvas shrinks the play area. The camera in
`chapter-2/game.js` uses the height below that title, so the taller canvas
shows more of the yard instead of zooming in.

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
| 390 × 844 | 390 × 780 | Portrait games start 64 px below the top |
| 844 × 390 | 844 × 346 | Landscape games start 44 px below the top |
| 844 × 390 in Chapter 4 | 844 × 346 | Yard canvas fills the frame, 844 × 346 |

Check the visible world as well as button bounds. On a 320 × 568 phone,
check Start, credits, and Skip. After rotation, check Pause, Resume, and
Restart with browser controls reducing the available height. Keep films
contained and Skip inside the visual viewport when the browser pans.
