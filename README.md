# Gatherer

A third-person gathering game for the browser, set in a 4 km x 4 km landscape inspired by Thailand. Built with Three.js and Vite. Terrain, plants, the hunter, animation and sound are all generated in code; there are no model or texture files.

## Run

```
npm install
npm run dev
```

Open the address it prints. `npm run build` writes a static site to `dist/`, and `npm run preview` serves it.

The first load builds the world (about 8 seconds on a 12-thread PC). It is then cached, so later loads are faster.

## Controls

| Action | Keyboard and mouse | Xbox | PlayStation |
| --- | --- | --- | --- |
| Move | WASD | Left stick | Left stick |
| Camera | Mouse or arrow keys | Right stick | Right stick |
| Dash (hold) | Shift | RB, RT or L3 | R1, R2 or L3 |
| Roll | Space | A | Cross |
| Gather | E | B | Circle |
| Camera behind | Q or middle click | LB | L1 |
| Zoom | Wheel | R3 | R3 |
| Toggle walk | C | X | Square |
| Pouch | Tab | Y | Triangle |
| Eat (in the pouch) | Enter | A | Cross |
| Map | M | View | Create |
| Pause and settings | Esc | Menu | Options |

## Food and the basket

The food bar drains over about 14 minutes, and 2.5 times faster while dashing. Below half, the stamina bar shrinks with it, down to half length. Eat anything you have gathered from the pouch screen.

Everything you carry shows up in the basket on the hunter's back, one model per item until it is heaped full.

## Publish to GitHub Pages

`.github/workflows/deploy.yml` builds and publishes the game on every push to `main`. In the repository, set Settings > Pages > Source to **GitHub Actions** once.

## Where things live

- `src/world/layout.js`: the map. Lakes, rivers, trails, limestone towers, camp and region names.
- `src/world/worldgen.js`: turns the layout into terrain (runs in workers).
- `src/world/items.js`: every gatherable, its rarity, picking time, food value and description.
- `src/world/gatherables.js`: models and habitat tables for those items.
- `src/player/hunter.js`, `animator.js`, `player.js`, `camera.js`: character model, animation, movement, camera.
- `src/player/gear.js`, `basket.js`: basket, leg and ankle pouches, and what shows inside the basket.
- `src/core/input.js`: key and button bindings.

Progress is saved in the browser's local storage.
