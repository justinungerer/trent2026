# Mobile layout notes for Grok and other contributors

## Why the game looked zoomed in on December 13, 2026

Moving the Chapter menu out of the flex layout and positioning it over the
game gave the iframe an extra 44 CSS pixels in landscape and 64 in portrait.
Several games calculate camera scale from canvas height. The controls still
passed visibility checks while the player could see less of the level ahead.
Chapter 4 compounded the problem by moving its own 67-pixel header over
the yard. Its canvas grew from 279 to 390 pixels tall on the reference phone.

Keep the Chapter menu in the layout when visible. Keep the Special Delivery
header in the flex column in `chapter-2/index.html` (the folder name predates
the chapter numbering). The test-mode level selector belongs in the pause
card. Check both CSS and JavaScript for positioning overrides.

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
| 844 × 390 in Chapter 4 | 844 × 346 | Yard canvas is 844 × 279 |

Check the visible world as well as button bounds. On a 320 × 568 phone,
check Start, credits, and Skip. After rotation, check Pause, Resume, and
Restart with browser controls reducing the available height. Keep films
contained and Skip inside the visual viewport when the browser pans.
