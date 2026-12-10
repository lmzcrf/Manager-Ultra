# Football Manager Ultimate

Football Manager Ultimate is a dependency-free, mobile-first football management game that runs as a static website. It is designed for GitHub Pages and can be installed as a PWA.

## Play locally

Serve this directory over HTTP (ES modules and service workers do not work from `file://`):

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. Career slots use IndexedDB, with a local-storage fallback if IndexedDB is unavailable. Local storage also remembers the active slot. Use the export/import controls in **Clube** to back up a career as JSON.

Run the gameplay and season integration tests with `npm test`.

## What is playable

- Start an independent career with a preset or custom club, role and difficulty.
- Manage a generated league, roster, lineup, formation and match approach.
- Play scheduled fixtures in a Canvas 2D match simulation with shot quality, expected goals (xG), goalkeeper ratings, possession, tactics, fouls, cards, offsides, corners and substitutions. Rival fixtures use the same engine; results update standings and player match statistics.
- Buy and sell players with affordability and squad ownership checks.
- Train players, review club finances and follow season news.
- Handle post-match press conferences, player morale conversations, contract renewals with signing costs, and board objectives with season-end bonuses or confidence penalties.
- Save automatically, create multiple career slots, export/import saves, and continue after reload.
- Installable/offline-capable PWA shell.

The world and player database are generated locally; the game does not use external APIs or licensed club/player data.

## Project layout

`index.html` and `styles.css` provide the mobile interface. Gameplay systems are isolated in ES modules (`players.js`, `clubs.js`, `career.js`, `competitions.js`, `match-engine.js`, `transfers.js`, `finance.js`, `training.js`, `artificial-intelligence.js`, `tactics.js`, `database.js`, `save-system.js`, and `interface.js`).

## Publish on GitHub Pages

In repository settings, choose **Pages → Build and deployment → GitHub Actions**. The included workflow publishes the root directory on pushes to `main` or when manually triggered.
