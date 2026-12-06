# TOTALLY UNACCOMPANIED ✈️

A Paperboy-style pixel game for JD. Two kids with no grown-ups fly from San Diego to Dallas/Fort Worth sometime in the 1990s.

**Play:** open `index.html`, or visit the Vercel deployment.

## Controls
- Arrows / WASD to move. Up and down change speed.
- Z / X throws left or right. Space throws toward the closer side.
- Space or Enter is START. On a phone, use the on-screen buttons.

## Editing the story
- `story.js` holds every scene, line of dialogue, choice, trivia question and stage. Add inside jokes there.
- `sprites.js` holds the pixel art. Each character is a grid of letters, and the palette is at the top.
- `game.js` is the engine. You shouldn't need to touch it to add content.

No build step. It's a static site, so Vercel deploys it as is.
