# Gatherer

A third-person gathering and survival game for the browser, set in a 4 km x 4 km landscape inspired by Thailand. You live among creatures far too strong to hunt, so you plan, sneak, lure, gather and get home again. Built with Three.js and Vite. Terrain, plants, the hunter, animation and sound are all generated in code; there are no model or texture files.

## Run

```
npm install
npm run dev
```

Open the address it prints. `npm run build` writes a static site to `dist/`, and `npm run preview` serves it.

The first load builds the world (roughly 10 to 25 seconds). It is then cached, so later loads are faster.

## Controls

| Action | Keyboard and mouse | Xbox | PlayStation |
| --- | --- | --- | --- |
| Move | WASD | Left stick | Left stick |
| Camera | Mouse or arrow keys | Right stick | Right stick |
| Dash, climb or swim fast (hold) | Shift | RB or RT | R1 or R2 |
| Jump, leap off a wall, come up while diving | Space | A | Cross |
| Sneak, let go of a wall, dive while swimming (hold) | C | X | Square |
| Crawl flat on the ground | Z, or hold C | Hold X | Hold Square |
| Climb rock or a tree | Push into it, or jump at it | Same | Same |
| Gather, lift, set down, use | E | B | Circle |
| Pick faster | E again while the ring passes the bright mark | B | Circle |
| Lantern | L | L3 | L3 |
| Camera behind | Q or middle click | LB | L1 |
| Zoom | Wheel | R3 | R3 |
| Toggle walk | X | Tilt the stick less | Tilt the stick less |
| Pouch | Tab | Y | Triangle |
| Call, ride or dismount | G | D-pad up | D-pad up |
| Pet orders (then pick one) | N, or 1 to 4 directly | D-pad down | D-pad down |
| Companion screen | V | D-pad right | D-pad right |
| Craft | B | D-pad left | D-pad left |
| Use the tool in hand: throw a bait or dig a pit (hold to aim, let go to do it, jump to cancel) | T or right mouse | LT | L2 |
| Switch between bait and trap kit | R | LB while holding LT | L1 while holding L2 |
| Map and markers | M | View | Create |
| Pause and settings | Esc | Menu | Options |

On the map, move the cursor and confirm to set a marker (up to nine, joined into a route). They show on the minimap and out in the world, and a marker you reach is struck off.

## Day and night

A day lasts about 23 minutes of play: long daylight, slow dawns and dusks, a shorter night. The small arc beside the minimap shows where the sun or the moon stands. Time stands still while a menu is open.

- **By day** the Blue Lotus is open, the birds sing and the great beast roams.
- **At dusk** bats pour out of a stone tower, the lanterns are lit and the temple gong sounds.
- **At night** fireflies drift over shores and damp woods. Fireflies and Moonflowers can only be found now, and Moon Mussels give twice as much. The beast sleeps long and deeply, and sees only half as far.
- **The lantern** hangs from a bamboo stick over your shoulder and lights about 15 m. It also makes you visible from much farther away. Crawling covers it, swimming puts it out.
- **In the village** people go home in the evening. The stalls hold a night market from about 18:30 to 23:00, when every stall pays its better price for anything, and then stay closed until sunrise.

Resting at home or in the guest house takes you to the evening or to the next morning. The garden, the market and your pets move on with the hours, and you wake up a little hungry.

## Home

Ban Suan is your own plot between the village and the lake. "Return home" in the pause menu takes you there, and if you collapse this is where you wake up, some hours later.

- **Warehouse**: put finds away without limit, and take them out again. Crafting, sowing and tailoring at home use it directly.
- **Bed**: rest to heal yourself and your pets and to pass the time.
- **Wardrobe**: clothes and baskets, made once from finds and money and then yours.
- **Shelter**: pets you leave at home eat hay, heal quickly and keep growing.
- **Garden**: twelve beds. One find goes in and two to four come out after 7 to 18 minutes, faster in watered soil.

| Clothes | What they do | Needs |
| --- | --- | --- |
| Trail Tunic | Nothing badly | From the start |
| Moss Cloak | Creatures notice you from little more than half the distance, soft steps | 8 Climbing Vine, 4 Lemongrass, 2 Red Reishi, 320 baht |
| Pearl Diver | Swim 40% faster, a breath lasts almost twice as long | 6 Sea Grapes, 3 Moon Mussel, 4 Climbing Vine, 420 baht |
| Wind Runner | Fast, tireless, a good climber, but easy to see and hear | 2 Wild Orchid, 8 Doi Raspberry, 6 Lemongrass, 480 baht |

| Basket | Holds | Needs |
| --- | --- | --- |
| Light Basket | 60, and makes you quick and quiet | 6 Climbing Vine, 2 Lemongrass, 120 baht |
| Pack Basket | 100 | From the start |
| Great Basket | 150, and weighs you down | 14 Climbing Vine, 3 Torch Ginger, 560 baht |

## The village

Ban Rim Nong sits on the west shore of Nong Kaeo lake, beside the trail from the ridge camp to the bay. The signs for village and home always show at the rim of the minimap.

- **Market** (the five striped stalls by the west gate): sell any find, or buy more. Each stall pays a quarter extra for its own trade and keeps it in stock: mushrooms, herbs and flowers, berries and fruit, vines at the weaver, shells and rare curiosities at the potter. Two finds are wanted at any time and pay half as much again. Demand and stock change every ten minutes of play. Buying always costs more than selling earns.
- **Guest house** (green roof): rest here as you would at home.

## Moving about

- **Sneak** is slow and quiet, **crawl** slower still and flat in the grass. Dashing or jumping stands you up.
- **Climb** rock too steep to walk on, also straight out of the water, and the trunks of palms and great trees. Climbing drains stamina, more on a steeper wall, and hanging still drains a little. A full bar is worth 15 to 20 m, so plan a route along ledges, where you stand and recover. At zero you lose your grip.
- **Stone towers**: some have a route of ledges all the way up, with a nest or rare finds on top. Others are too sheer.
- **Dive** in lakes and the sea. A breath lasts about 40 seconds, and springs of bubbles on the bed fill your lungs again. Plants, fish and shells live down there, and flooded caves hold pearls.

Fruit, orchids and honey hang in the trees. Climb to them, or ride up and pick what is in reach from the saddle.

## The Hill Drake

Nests with tiger-striped eggs have an owner. It sleeps curled round its nest, wanders and feeds nearby, and cannot be fought.

- **It sees** ahead: about 44 m if you stand, 25 m if you sneak, 11 m if you crawl, less in cover. Your clothes, darkness and a lit lantern change that.
- **It hears** how loud you are. Dashing, jumping, splashing and galloping carry farthest.
- The eye above it fills as it grows suspicious and turns red when it hunts you.
- **Bait** and a pet told to **lure** draw it away for a while. A missing egg enrages it.
- **It can go for your pet** as well: one that lures it, strays too close, or is the only one in reach while you sit in a tree. Pets dodge most charges, less surely each time. A red `!` means yours has frozen: whistle, and it jumps aside and comes back.
- It cannot follow up a wall or a tree or into deep water, and gives up far from its nest. It charges in a straight line, so step aside late.

### Pit trap

With a trap kit in hand, aim at open, fairly level ground and let go. Digging, laying bamboo and covering it with leaves take seven rounds, about ten seconds in all; hitting the bright mark on the ring makes each round faster. You can walk away and carry on later.

- You and your pets can walk across the cover. The drake is too heavy: it falls in and is stuck for about 30 seconds, long enough to empty its nest. It learns, so further pits soon after hold it for 22, 16 and then 11 seconds.
- A **bait on the cover** brings it there, and so does standing behind the pit while it hunts you.
- Once it has clawed its way out it hunts whoever it can see, or searches the place.
- You can keep three pits at a time. They are marked on both maps and survive a reload. Stand at the edge of a finished one to take the kit up again.
- Not near nests, trees, paths of planks or water, and not in the village, the camp or at home.

## Nests and big finds

Fifteen giant nests are hidden around the map, five of them on top of towers. Each holds two or three eggs or scales too big for the basket: you carry one in both arms, at about three quarters of your usual speed. You cannot jump, climb, crawl, ride, throw or gather meanwhile, but you can sneak and dash.

| Find | Any stall | Potter |
| --- | --- | --- |
| Speckled Egg | 240 | 300 |
| Giant Scale | 280 | 350 |
| Tiger-stripe Egg | 320 | 400 |
| Ember Egg | 480 | 600 |
| Cloud Egg | 560 | 700 |

Eggs break if you are hurt or land hard; scales only drop. Put a find down anywhere dry and it stays there, marked on the minimap. An emptied place in a nest fills again after about 15 minutes, while you are away. Nests you have found are on the map.

A pet can carry one for you, if its kind is broad enough and it has grown big enough for a saddle. Stand at its side with the find in your arms and press the gather button: it is laid on a cloth on the saddle and tied down with a sash and ropes. The same button takes it down again.

- The pet is slower meanwhile, and you cannot ride it or send it to lure. It can swim with the load, which you cannot.
- If it is knocked over, an egg breaks. A scale stays tied.
- The owner of a nest notices a pet with an egg from farther away, and goes for it first.
- A stall buys the find straight from the pet's back.
- Travelling from the pause menu leaves it behind, like one you carry yourself.

Whether a kind of pet can do this is the `hauls` line in `src/pets/species.js`.

## Food and the basket

The food bar drains over about 14 minutes, and 2.5 times faster while dashing. Below half, the stamina bar shrinks with it, down to half length. Eat anything edible from the pouch screen.

Everything you carry shows up in the basket on the hunter's back, one model per item.

## Health

There is no health bar. Damage shows on the hunter: a red flash and flinch, then dirt and scratches, a hunched limp with a hand on the ribs, and finally collapse. Falls over about 4 m hurt. Rest and food heal. Starving wears you down but never kills.

## Crafting

Open the bench anywhere, pick a recipe with left and right, and perform it as a key combination. The last step is a press of Space (A / Cross) when the ring closes.

| Recipe | Needs | Combination | Rough, good, perfect | You can carry |
| --- | --- | --- | --- | --- |
| Berry Bait | 3 berries, 2 Climbing Vine | Up up, down down, left right left right, tie | 1, 2, 3 | 12 |
| Pit Trap Kit | 4 Climbing Vine, 3 herbs | Left left up up, down down, right up left, tie | 1, 1, 2 | 3 |

Stopping halfway uses nothing up. Vines grow on dead stumps nearly everywhere, and the rarest berries and herbs are used last.

Thrown bait floats, bounces and keeps its scent for 75 seconds. Nim runs to it and eats it unless full, and so does the drake; whistling calls Nim off.

## Companions

Nim, half armadillo and half leaf-sheep sea slug, follows you, swims, and can be ridden (dash to gallop, jump to leap). Pets have health, food, speed and carrying capacity, and their own inventory shown in the panniers. Once your basket is full, finds go to the panniers.

Orders, given on foot without pausing:

- **Follow**: at your heel. Whistling or riding also goes back to this.
- **Stay**: waits where it is, also after you reload.
- **Wander**: roams within about 18 m, and still goes after bait.
- **Lure**: runs ahead the way you are looking and circles there for 40 seconds, calling loudly. This draws the drake, tires the pet and makes it hungry.

**Injuries.** A hit leaves a wound. The pet limps, is slower, gets only part of its health back, and cannot carry you while it is badly hurt. Stand beside it with 2 herbs and 1 climbing vine to dress the wound, which then heals in a few minutes, or rest at home. A pet that was knocked out lies still for about half a minute, or until you help it up the same way.

Pets do not climb: Nim waits below and finds its own way up once you stand on top.

Pets grow in two ways, and get bigger, faster and stronger as they do:

- **Time**: about three hours of play from newborn to full-grown, slower when hungry and not at all when starving.
- **Expeditions**: leave home, explore, come back. Each trip adds up to 6%, for distance, finds and places visited. Collapsing halves it.

Nim starts at 80%, the size at which it can first be ridden.

To add a pet, write a model builder like `src/pets/armadillo.js` and add an entry to `src/pets/species.js`. Each stat is a `[newborn, adult]` pair blended by the pet's `growth` (0 to 1).

## Publish to GitHub Pages

`.github/workflows/deploy.yml` builds and publishes the game on every push to `main`. In the repository, set Settings > Pages > Source to **GitHub Actions** once.

## Where things live

- `src/main.js`: puts everything together, menus, prompts, saving, the frame loop.
- `src/world/layout.js`: the map. Lakes, rivers, trails, limestone towers, camp, village and home plan, region names.
- `src/world/worldgen.js`: turns the layout into terrain (runs in workers).
- `src/world/clock.js`: the hours, where sun and moon stand, and the colours of the light. `sky.js` draws the sky, `lamps.js` the lantern light, `fireflies.js` and `flyers.js` what is in the air.
- `src/world/items.js`: every gatherable, its rarity, price, picking time, food value and description.
- `src/world/gatherables.js`: models and habitat tables for those items. `hanging.js` has what grows on trees, `underwater.js` the lake beds, fish and caves.
- `src/world/nests.js`, `towers.js`, `trunks.js`: giant nests and big finds, the climbable towers, climbing trees.
- `src/world/pits.js`, `src/player/digging.js`: the pit trap, and the spade, bamboo and leaves in the hunter's hands.
- `src/creatures/`: the Hill Drake. `drake.js` is its body, `beast.js` what it does and notices.
- `src/player/hunter.js`, `skin.js`, `head.js`, `clothes.js`, `outfits.js`, `specials.js`: the character and everything it can wear. `wardrobe.js` lists clothes and baskets, what they cost and do.
- `src/player/animator.js`, `player.js`, `camera.js`: animation, movement, camera. `gear.js` and `basket.js`: pouches, basket and what shows inside it.
- `src/core/walker.js`: movement physics shared by the hunter, pets and the drake.
- `src/town/`: village and home. `buildings.js` holds the houses, `town.js` and `home.js` place them, `villagers.js` the people and their hours, `market.js` prices, stock and demand, `garden.js` the beds.
- `src/pets/`: species data, the armadillo model, four-legged animation, pet behaviour and injuries, expeditions.
- `src/craft/`: `recipes.js` lists recipes and their key combinations, `craft.js` runs them, `bench.js` draws the bench, `net.js` the making of the trap kit, `throwing.js` handles thrown bait.
- `src/render/`: shared shader code, mountain shadows, the final picture.
- `src/core/input.js`: key and button bindings.

Progress is saved in the browser's local storage.
