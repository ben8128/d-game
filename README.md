# Fiery the Fire Tiger

An iPad game directed by a young child. The design lives in [GAME.md](GAME.md).

## Play it on a computer

    npm start

Then open http://localhost:8000. It needs Node (for `npm`) and Python 3, with nothing to install.

## Put it on the iPad

1. In the repo settings, under Pages, set Source to "GitHub Actions" (once only).
   Every push to `main` then publishes `public/` to https://ben8128.github.io/d-game/.
2. Open that address in Safari on the iPad.
3. Tap Share, then Add to Home Screen.

It then opens full screen from its icon and works offline.
