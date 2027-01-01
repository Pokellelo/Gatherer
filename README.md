# Gatherer

A third-person gathering game for the browser, set in a 4 km x 4 km landscape inspired by Thailand. Built with Three.js and Vite. Terrain, plants, the hunter, animation and sound are all generated in code; there are no model or texture files.

## Run

```
npm install
npm run dev
```

Open the address it prints. `npm run build` writes a static site to `dist/`, and `npm run preview` serves it.

The first load builds the world (roughly 10 to 20 seconds). It is then cached, so later loads are faster.

## Controls

| Action | Keyboard and mouse | Xbox | PlayStation |
| --- | --- | --- | --- |
| Move | WASD | Left stick | Left stick |
| Camera | Mouse or arrow keys | Right stick | Right stick |
| Dash (hold) | Shift | RB, RT or L3 | R1, R2 or L3 |
| Jump | Space | A | Cross |
| Sneak | C | X | Square |
| Crawl flat on the ground | Z, or hold C | Hold X | Hold Square |
| Climb | Push into a steep wall, or jump at it | Same | Same |
| Gather, lift, set down | E | B | Circle |
| Camera behind | Q or middle click | LB | L1 |
| Zoom | Wheel | R3 | R3 |
| Toggle walk | X | Tilt the stick less | Tilt the stick less |
| Pouch | Tab | Y | Triangle |
| Eat (in the pouch) | Enter | A | Cross |
| Call, ride or dismount | G | D-pad up | D-pad up |
| Pet orders (then pick one) | N, or 1 to 4 directly | D-pad down | D-pad down |
| Companion screen | V | D-pad right | D-pad right |
| Craft | B | D-pad left | D-pad left |
| Throw bait (hold to aim, let go to throw, jump to cancel) | T or right mouse | LT | L2 |
| Map | M | View | Create |
| Pause and settings | Esc | Menu | Options |

## The village

Ban Rim Nong sits on the west shore of Nong Kaeo lake, beside the trail from the ridge camp to the bay. The house sign on the minimap always points to it, and "Return to the village" in the pause menu takes you there.

- **Storehouse** (golden mushroom sign): put finds away without limit, including what is in your pet's panniers, and take them out again.
- **Market** (the five striped stalls by the west gate): sell any find, or buy more. Each stall pays a quarter extra for its own trade and keeps it in stock: mushrooms, herbs, berries, vines at the weaver, and rare curiosities at the potter. Two finds are wanted at any time and pay half as much again. Demand and stock change every ten minutes of play. Buying always costs more than selling earns.
- **Guest house** (green roof): rest to heal yourself and your pet.

If you collapse, this is where you wake up.

## Moving about

- **Sneak** is slow and quiet, **crawl** slower still and flat in the grass. Dashing or jumping stands you up.
- **Climb** any rock too steep to walk on, also straight out of the water. Climbing drains stamina, about twice as fast on a sheer face as on a slope you can barely not walk up, and hanging still drains a little. A full bar is worth 15 to 20 m, so plan a route along ledges, where you stand and recover. Dash climbs faster at a higher cost, jump pushes off the wall, sneak lets go. At zero you lose your grip.

## Nests and big finds

Ten giant nests are hidden around the map. Each holds two or three eggs or scales too big for the basket: you carry one in both arms, at about three quarters of your usual speed. You cannot jump, climb, crawl, ride, throw or gather meanwhile, but you can sneak and dash.

| Find | Any stall | Potter |
| --- | --- | --- |
| Speckled Egg | 240 | 300 |
| Giant Scale | 280 | 350 |
| Tiger-stripe Egg | 320 | 400 |
| Ember Egg | 480 | 600 |

Eggs break if you are hurt or land hard; scales only drop. Put a find down anywhere dry and it stays there, marked on the minimap. An emptied place in a nest fills again after about 15 minutes, while you are away. Nests you have found are on the map.

## Food and the basket

The food bar drains over about 14 minutes, and 2.5 times faster while dashing. Below half, the stamina bar shrinks with it, down to half length. Eat anything you have gathered from the pouch screen.

Everything you carry shows up in the basket on the hunter's back, one model per item. It holds 100.

## Health

There is no health bar. Damage shows on the hunter: a red flash and flinch, then dirt and scratches, a hunched limp with a hand on the ribs, and finally collapse and waking in the village. Falls over about 4 m hurt. Rest and food heal. Starving wears you down but never kills.

## Crafting

Open the bench anywhere and perform the recipe as a key combination. Berry Bait takes 3 berries and 2 climbing vines:

1. Toss the berries in: up, up
2. Crush them: down, down
3. Wind the vine: left, right, left, right
4. Tie: press Space (A / Cross) when the ring closes

No slips and a tight knot make 3 baits, a good job 2, a rough one 1. You can carry 12. Stopping halfway uses nothing up. Vines grow on dead stumps nearly everywhere, and the rarest berries are used last.

Thrown bait floats, bounces and keeps its scent for 75 seconds. Nim runs to it and eats it unless full; whistling calls Nim off.

## Companions

Nim, half armadillo and half leaf-sheep sea slug, follows you, swims, and can be ridden (dash to gallop, jump to leap). Pets have health, food, speed and carrying capacity, and their own inventory shown in the panniers. Once your basket is full, finds go to the panniers.

Orders, given on foot without pausing:

- **Follow**: at your heel. Whistling or riding also goes back to this.
- **Stay**: waits where it is, also after you reload.
- **Wander**: roams within about 18 m, and still goes after bait.
- **Lure**: runs ahead the way you are looking and circles there for 40 seconds, calling loudly. This tires it and makes it hungry. Nothing in the world reacts to the noise yet; a creature can read how far it carries from `pet.noise`.

Pets do not climb: Nim waits below and finds its own way up once you stand on top.

Pets grow in two ways, and get bigger, faster and stronger as they do:

- **Time**: about three hours of play from newborn to full-grown, slower when hungry and not at all when starving.
- **Expeditions**: leave the village, explore, come home. Each trip adds up to 6%, for distance, finds and places visited. Collapsing halves it.

Nim starts at 80%, the size at which it can first be ridden.

To add a pet, write a model builder like `src/pets/armadillo.js` and add an entry to `src/pets/species.js`. Each stat is a `[newborn, adult]` pair blended by the pet's `growth` (0 to 1). Only the active pet appears in the world.

## Publish to GitHub Pages

`.github/workflows/deploy.yml` builds and publishes the game on every push to `main`. In the repository, set Settings > Pages > Source to **GitHub Actions** once.

## Where things live

- `src/world/layout.js`: the map. Lakes, rivers, trails, limestone towers, camp, village plan and region names.
- `src/world/worldgen.js`: turns the layout into terrain (runs in workers).
- `src/world/items.js`: every gatherable, its rarity, price, picking time, food value and description.
- `src/world/gatherables.js`: models and habitat tables for those items.
- `src/world/nests.js`: the giant nests, and the eggs and scales in them: where, which, what they are worth.
- `src/player/hunter.js`, `animator.js`, `player.js`, `camera.js`: character model, animation (poses, follow-through springs, planted feet, blinking), movement, camera.
- `src/player/gear.js`, `basket.js`: basket, leg and ankle pouches, and what shows inside the basket.
- `src/core/walker.js`: movement physics shared by the hunter and pets.
- `src/town/`: the village. `buildings.js` holds the houses, temple and stalls, `town.js` places them and handles walls and floors, `villagers.js` the people, `market.js` prices, stock and demand.
- `src/pets/`: species data, the armadillo model, four-legged animation, pet behaviour, expeditions.
- `src/craft/`: `recipes.js` lists recipes and their key combinations, `craft.js` runs them, `bench.js` draws the bench, `throwing.js` handles thrown bait.
- `src/core/input.js`: key and button bindings.

Progress is saved in the browser's local storage.
