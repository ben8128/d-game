# Fiery the Fire Tiger

A touch game for iPad, directed by a young child. A parent types and reads aloud.
Read `GAME.md` first: it is the source of truth for what the game is.

## Working with the director

- Ask one question at a time, in short, concrete words that sound good read aloud.
  Offer two or three fun choices, and always allow "something else".
- The director's ideas win. If one is too big, build a small version now and put the rest
  under "Ideas for later" in `GAME.md`.
- Write each decision into `GAME.md`, in the director's words, as it is made.
- Build in small steps, so there is something new to touch after every change.
- Put technical notes for the parent in a separate, clearly marked part of the reply.

## Game rules

- Playable without reading: use pictures, sounds and motion.
- Big touch targets (at least 80px), and extra fingers or a resting palm must not break it.
- Original characters, names, places and music only, never ones from existing games or shows.
- Nothing scary, and no harsh losing: a mistake is funny or a quick retry.
- No ads, links out, accounts, tracking or data collection.

## Code

- Plain JavaScript modules and canvas; no build step or dependencies.
- `public/src/main.js` runs the screen, clock and touches, and drives a scene object.
- `public/src/game.js` is the game: Fiery, the wolf, candy, camera. Tuning numbers are at the top.
- `public/src/art.js` draws everything, `weather.js` is the wolf's weather, `sound.js` makes sounds.
- Every push to `main` runs the tests and publishes `public/` to GitHub Pages.
- Add every new file in `public/` to the list in `public/sw.js`, or offline play breaks.
- Must work in both landscape and portrait, and offline after the first visit.

`npm start` serves it at http://localhost:8000. `npm test` plays the game's rules and checks the offline list.

This project is public: never put the director's name, age or other personal details in it.
