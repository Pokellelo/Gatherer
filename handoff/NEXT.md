# Gatherer: what is left to do

Handover of 1 January 2027, for the agent that continues this work. It assumes you know nothing about the earlier session. Read it to the end before you change anything. Carry on with the first open box of task 2b. The desert map (task 3) is paused: do not start it unless the user asks.

Gatherer is a browser game in `d:\DEVELOP4Fun\Gatherer` (Three.js 0.188, Vite 8, all art and sound made in code). Third person, keyboard and mouse or controller. The player lives among enormous creatures that are too strong to hunt, so the game is about planning, sneaking, luring, trapping, gathering and getting home again.

## Rules from the user

- **Never commit or push.** In their words: "leave the commits on me". Whatever shows up in `git status` is uncommitted on purpose.
- **Do not edit `src` in the project while you build.** The user plays on the project's dev server (http://localhost:5173) and every saved file reloads their game. Work in a copy, test there, then bring over one whole tested step (see "Set-up").
- The user plays with a controller. Every new action needs a pad button, a key and a hint on screen.
- Tell the user in a line or two when a playable step is live, and give short progress notes during long work.
- Personal details of the user never go to outside services.

## Where things stand

Live, tested and committed by the user (latest commit when the work was paused: `f209e8d pre changes 2`): everything up to eggs and scales strapped onto a pet, and the pit trap.

Everything else in the README is finished and live. What is left is below.

## Tasks, in this order

### 1. Pit trap: done

Live in the project, tested and committed. Code: `src/world/pits.js`, `src/player/digging.js`, `src/craft/trap.js`, `src/craft/net.js`, the states `trapped` and `scramble` in `src/creatures/beast.js`. The README describes it.

### 2. Game mechanics (current)

The user, on 1 January 2027: "pause the desert map, maybe for later, right now i want to focus on the mechanics of the game". They did not name any. The list below comes from comparing the game with the vision they wrote earlier: plan a trip, sneak, lure, trap, gather, get home, with equipment for each kind of land.

- [x] **More to prepare at the bench: live, not committed yet.** Lotus Bait, Smoke Ball and Coconut Clapper, and the drake's light sleep by day: it stirs about twice a minute, notices a missing egg and smells bait in its sleep. Without that, an egg could be taken empty-handed beside the sleeping drake and no tool was needed. The README describes all of it. Nobody has heard the new sounds, they were only checked in code.
- [x] **Camouflage and scent: live, not committed yet.** `src/world/wind.js` (direction, strength, drifting seeds, `stretch` and `carry` for smells), `src/player/traces.js` (how well the clothes blend in, scent, washing it off), `smell()` and `range()` in `beast.js`, patches and chevrons on the minimap. `world.wind.fix = { a, s }` holds the wind still for tests. After biting a clapper the drake now stays with the pieces for 17 seconds.
- [x] **Requests in the village: live, not committed yet.** `src/town/requests.js` (six kinds, stars, names), the board in `town.js` (`square()`), `boardAct`, `thanks` and `errands` in `main.js`, `drawBoard` and `quests` in `hud.js`. Saved as `asked`. A notice is rebuilt from its day and slot, so changing `make()` changes what is asked in open requests.
- [x] **A second dangerous creature: live, not committed yet.** The Boulder Crab at the three ground nests with ember eggs: blind, feels steps, buried by day. `src/creatures/crab.js` (body, `CrabRig` with six legs that find their own footing, lights coloured by temper), `src/creatures/lurker.js` (`extends Beast`, overrides the senses, `pose`, `floor` and `block`), species data `DRAKE` and `CRAB` (speeds, seconds in a pit, noses). `main.js` has `guards = [drake, crab]` and `beast` is whichever is near the hunter: their nests are at least 780 m apart, so only one is ever awake. A third species needs its own data object, body and, for other senses, a subclass. Sounds: `voice(id)` in `audio.js`, never heard by anybody, only checked in code.

- [x] **Asked for by the user: live, not committed yet.** Footsteps that match the ground (`src/core/steps.js`, `src/world/ground.js`, `tread` in `landmarks.js`), for paws and landings too. In the village and at home (`HAVEN` in `main.js`, `player.haven`) stamina and food are not used up, and coming back heals the hunter. Nobody has heard the new steps, they were measured: about 7 dB louder than the old ones.

### 2b. The user's list of nine (current, in any order that makes sense)

The user's own words, 1 January 2027. Tick a box when it is live in the project.

- [x] 1. **Live, not committed yet** (`src/world/webs.js`, `src/craft/loom.js`, `snare.js`, states `tangled` in `beast.js`). "add another other trap, like kind of a spider like trap that can be put next to a there [tree], that also inmobilices the monster for a moment" (four photos of orb webs: dew on the threads, one made of tape between tree trunks, one lit at night, one with its spider)
- [x] 2. **Live, not committed yet** (`src/creatures/plates.js`, `src/world/spoils.js`, `loose`/`part`/`mend` in `beast.js`, `prise` in `main.js`). "when the monster is a sleep of trap you can try removing a part of them in the case of the dragon you could take one of their scales off"
- [x] 3. **Live, not committed yet** (`tread`, `loud`, `hush` in `src/pets/pet.js`, `treads` in `main.js`). "when the pet have their own stats such as silence, so if the pet is following you and have a high noise value could alert the creatures faster"
- [x] 4. **Live, not committed yet** (`src/town/kitchen.js`, cook and guest in `villagers.js`, `src/player/eating.js`, `src/player/boons.js`, `src/world/fires.js`, `dine`/`mealtime`/`suit` in `main.js`). 40 baht, dish of the day, everything full, and a boon for some minutes. Point 5 reuses `eating`, `fires` and `boons`. "add a place in town, where you can eat food, you pay a little of money for it, it fully restore eveything"
- [x] 5. **Live, not committed yet** (`src/craft/dishes.js` recipes and `SERVE`, `plate.js` models, `stove.js` scene, `serve`/`aftertaste` in `main.js`, hearth in `home.js`, wild rice `khao`). Six dishes, cooked at the hearth at home or the camp fire; `Craft.open(true)` opens the cooking book. "add some food crafting, and have an animation when eating it depending of the food, if its a onigiri (example), well you can eat it while walking"
- [x] 6. **Live, not committed yet** (`src/player/flasks.js` bottles, `Belt`, models; `src/craft/still.js` brewing scene, recipes `small` and `long` with `pick`; `carry()` in `hunter.js`; `LEGS` in `wardrobe.js`; `quaff`, `kitAct`, `showLeg` in `main.js`; `drawKit` in `hud.js`; `motes.js`). Mushroom decides colour and effect, spare bottles stand on the shelf at home. "have an alternative inventory for the leg pocket, where you can put small bottles, this bottles will be cratable with the mushrooms, so depending on which bottles you have if you have 3 yellos bottles equip, they show on the pocket, the same for the long ones, so it's 4 small bottles 3 big bottles, this can be unequiped, becase it reduces a little bit of endurance and speed"
- [x] 7. **Live, not committed yet** (`src/player/ankle.js` makes, effects and `Ankle`; `blades.js` hand models; `buildAnkleTools` in `gear.js`, `strap()` in `hunter.js`; `src/world/campfire.js`; `strapOn`, `kindle`, `light`, `firelight` in `main.js`; `drawAnkle` in `hud.js`). Kit screen, second page, sel 15 to 23. The rain rules of the fire starters (`rain` in `does`) wait for point 9. "for the ankle poket also anohter inventory, where you equip a knife, an small shovel/axe and a fire starter, (you chan change the models, also this will have their own skins based on the type of knife you have or shovel/axe or fire starter"
- [x] 8. **Live, not committed yet.** Swimming, diving (also under a rider) and waiting on the bank by `can` in `src/pets/species.js`. Flying: the Lantern Hornbill Tong (`hornbill.js` model, `birdrig.js` movement, `bird.js` flight, `petOf` picks the class); it hatches from a Cloud Egg laid in the shelter's straw (`src/town/brood.js`, one night), flies from growth 0.2. "some pets may be able to dive, swim, fly, others don't, so if they cannot swim they be automaticly change into stay when you enter in water, if they cannot dive they will just follow around at the surface area, if they can fly, well they be following flying some times and sometimes just walking, right now for nim he can dive and swim"
- [x] 9. **Live, not committed yet.** `src/world/weather.js` (kinds and odds in `SORTS`, clothes in `SHIELD`, light in `veil`, rain and lightning); `skies`, `foretell`, `shelter` in `main.js`; creatures through `hush`, `smell`, `clear`, `idles`, `startle` in `beast.js`; pets `weather` in `species.js`; the forecaster is the `seer` in `villagers.js`. For a test: `__game.weather.forced = { kind: "storm", from: 8, to: 20 }`. "make environment event, such as rain, strong gale, sunny, haze, soft rain, thunder storm, have a npc that tells you for the day if one of these events will hapen on the day, this are somewhat rare, so make them have a low probablility, the day usually is normal, so no events, this events will affect behavior, for monsters and pets, they could also affect player, but the outfits could regulate this affects for the player."

- [x] 10. **Live, not committed yet.** Drop table with requirements: `src/creatures/drops.js` (rows `big` or `item`, `chance`, `odds`, `needs`: how it is held, seconds struggled, knife, body part, hour, sky, `any`; a new kind of need is one line in `TESTS`). Asleep only small scales, in a pit or web 80% for a Giant Scale or Giant Shell Plate (`BIG.shell` in `nests.js`). `prise`, `spoil`, `stake` in `main.js`; animation `heave` in `animator.js`, state `wrest` in `player.js`, `loosen` in `plates.js`, `tugged` in `beast.js`. Tests `dr1`, `dr3`, `dr5`, `dr7`, `dr8` (run with `gp.sh`). Sounds are reused, not new. "for sleep you can only get small scales ... for the trapped monster you can get also big scales ... a drop table and requirements such as different traps, status on the monster, day and night, environment state"

- [x] 11. **Live, not committed yet.** Character creation, asked for on 1 January 2027: "add a character creation, where you can pick hair style, face, normal clothes, skin tone, name". `src/player/looks.js` (all choices, `cleanLook` for saves), `FACE` and `CUTS` in `head.js`, `EVERYDAY` and `partsOf` in `outfits.js`, `restyle()` in `hunter.js`, `openLook`, `looking`, `posing`, `doneLook` in `main.js`, `drawLook` in `hud.js`. Saved as `look`; a save without it gets the screen once. It is staged at the wardrobe at home, `stage` keeps the real position meanwhile. Tests: `mk1` (mouse, keys, reload) and `mk2` (controller, wardrobe) with `NEW=1`, `mk4` with a save in `SEED`, `mk5` light; `st.mjs` with `lk4`, `lk5`, `mk3` for models. `play2.mjs` starts other tests with the looks already picked.

- [x] 12. **Live, not committed yet.** Hatchery, asked for on 1 January 2027: "add a hatchery for eggs, that will result in small pets 1% growth". Four nests beside the shelter (`HATCHERY` in `home.js`, `warm()` for its walls), `src/town/brood.js` (`YOUNG` egg to species, `ROOM` = 10 pets with eggs, saved as `brood.eggs`; the old single egg is taken over). Newborns start at `NEWBORN` in `species.js`. Speckled: armadillo, cloud: hornbill, tiger: Hill Drake (`src/pets/drakelet.js`, rig `DrakeRig`), ember: Boulder Crab (`crablet.js`, rig `CrabletRig` runs the giant's rig at the giant's size). The egg no longer goes into the shelter's straw. Pets other than the active one are hidden beyond 130 m. Nobody has heard the crab's `chitter` in `audio.js`. There is no way to let a pet go yet. Tests: `ha1` (a views, b1 b2 models, c the whole flow), `ha2`, `ha3`, `ha4` (saves), `ha5`; `hb3` parts n, s, d and `hb4` a still use the old straw and need `brood.slots`.
- [x] 13. **Live, not committed yet.** Fiercer guardians, asked for on 1 January 2027: "make the aggressive creatures more aggressive, fast and have more sight, this way makes more sense to go prepare before passing by their nests". `LEASH`, `SIGHT`, `DRAKE` speeds and the timings in `think()` in `beast.js`, `FEEL` and `CRAB` in `lurker.js`. Both now run faster than the hunter's dash (7.3). Checked: lotus bait (lie flat after the throw) and clapper still get an egg home by day; creeping about in the drake's view does not. Older test scripts throw a bottle instead of a bench tool, because bottles are in hand first: press `swap` until `player.aiming === true`.
- [x] 14. **Live, not committed yet.** Abilities, stamina and anger of the giants, asked for on 1 January 2027: "make the creatures have multiple abilitys with cooldown, and that get trigger in certain conditions ... also add a system for the creature to have stamina, and anger levels, they don't really display". `src/creatures/abilities.js` (the table `ABILITIES`, one line per kind of condition in `TESTS`, `Drive` for stamina, anger and cooldowns), `src/creatures/missiles.js` (fire, rocks, shock), states `cast` and `winded`, `act()` and `cast()` in `beast.js`, `hurl` and `pound` in `lurker.js`, `volley` and `learn` in `main.js`. A new ability is a row and the method it names in `does`. Charges are rows too, `spring` is gone from the species data. Nobody has heard the new sounds. Tests (run with `gp.sh`): `ab1` (a drake, b crab, c1 c2 whole chases, d unattended, e tail, bellow, rock), `ab2` (a trunk stops fire). In `j8` a hunter who simply runs off with the egg loses it, before this change as well.
- [x] 15. **Live, not committed yet.** Growing areas on the field map, asked for on 1 January 2027: "in the map add the areas where certain items grow". `src/ui/growth.js` (`GROWS`, density of the real nodes, `paintGrowth`), `drawGrows` in `hud.js`, `sought` and `seek` in `main.js`, saved as `sought`. Tests (run with `gp.sh`): `gr1` (keys, mouse, sizes), `gr2` (controller), `gr3` (damaged save), `gr4` (every item paints; its seed needs all items in `mapped` now). Areas stay hidden until the item was picked once or a villager told of it (user: "or if a npc tell you about it, example a mission can reveal the location"): the set `mapped` in `main.js`, saved; taking on a `fetch` request adds its item in `boardAct`, buying does not. Another villager or mission reveals one with `mapped.add(id)`. Tests `gr5` (whole flow), `gr6` (saves), `gr7` (notice text). Wild Rice and Golden Silk take turns on a fifth notice a day (`LATER`, slot 4 in `requests.js`), so the first four of every day stay as they were; `days.mjs` (copy it into `work` to run, compares with a copy of the old `src` in `old/`) and `gr8` check it.
- [x] 16. **Live, not committed yet.** Pouch as a list, asked for on 2 January 2027: two parts (usable, for crafting only), name and number on the left, picture, uses and requests on the right. `usesOf` and `usable` in `src/craft/uses.js`, `drawPouch` in `hud.js`, `part`, `inPart`, `turnPart` in `main.js`. Tests (run with `gp.sh`): `po9` (needs a `SEED` with every item in `inv`), `po10` to `po12` (few or no items), `po13` (window sizes).
- [x] 17. **Live, not committed yet.** HUD that can be rearranged, asked for on 2 January 2027: status top left, minimap top right, item in hand bottom right, hints bottom left by default; requests are a part of their own below the status bars. `src/ui/layout.js` (`WIDGETS`, `Layout`), `arrange`, `frames`, `drawLayout` in `hud.js`, menu `layout` with `arranging`, `layAct`, `placed` in `main.js`. Saved as `opt.hud`; `opt.hints` is gone. Tests (run with `gp.sh`): `la1` (mouse, reload), `la2` (controller), `la3` (damaged save, needs its `SEED`), `la4` (window sizes), `la5` (requests).
- [x] 18. **Live, not committed yet.** Asked for on 2 January 2027: tools in the usable part of the pouch, a bar for how full the basket is, and everything edible in the item bar at the bottom right. `HANDS`, `sip`, `taste`, `pouchAct`, `inPart` (tools count on from the end of `ITEMS`) in `main.js`, `HANDLING` in `uses.js`, `tool` and `drawPouch` in `hud.js`. Tests (run with `gp.sh`, `SEED="$(node seed.mjs)"`): `po20` (a pouch, b eating from the hand, c nothing carried, d throwing, e 1080p), `po21` (controller).
- Known, older than the hatchery: `dr1` logs "computeBoundingSphere: Computed radius is NaN" once after prising; not looked into.

#### Designs already decided for the open boxes

- **Ankle pouch (7):** knife (faster prising), spade or axe (faster pits), fire starter (a small fire in the field with `Fires`). Several models each, better ones from drake scales and crab shell, changed in the wardrobe at home.
- **Flying pet (8):** a big hornbill that flies sometimes and walks sometimes and cannot swim.
- **Weather (9):** rare. A villager tells at the start of the day whether something is coming. Clothes regulate the effect on the player (multiply in `suit()`).

#### Ideas for the next one

- **More creatures:** something that watches the five nests on the stone towers (nobody guards them), and a herd that flees.

### 3. Desert map (paused by the user, "maybe for later")

The user: "make another map which you can only travel to it from they port, the place won't have a town but an small camp, and the look alike will be a big dessert"

- [ ] Reached only by boat from the village pier (`TOWN.pier`), and back only by boat. Make the pier look like a small port. Decide what "Return home" does over there.
- [ ] A small camp with the basics, no town.
- [ ] The look, from the user's ten pictures: forests of tall cacti, red rock mountains with one snowy peak behind, straight sandy dirt roads, yuccas, Joshua trees and thorn trees, an oasis with fan palms between pale boulders, a deep round turquoise spring to dive in, brown cliffs above a long beach with green sea, bighorn sheep on the rocks, orange sunsets.
- [ ] Its own finds, nests, creature and map screen. Possibly a desert outfit and heat.
- Idea: one world at a time. Travelling fades out, saves and reloads with another map id (`save.map`). `src/world/layout.js` picks its constants by that id, in the page from localStorage and in the worker from its name.
- The pictures are in `C:\Users\pokel\.claude\projects\d--DEVELOP4Fun-Gatherer\ec9bf7f0-47fc-483f-9eb7-d0c2e87ce9a9\tool-results\`:
  - `image-4aa1c730…png`: tall cacti before red rock mountains, green bushes, red soil
  - `image-116f6320…png`: red mesa in the evening, cacti with many arms, pale grass
  - `image-6ec59ea7…png`: straight sandy dirt road through cacti and bushes, grey-brown mountains
  - `image-d2a45588…png`: forest of cacti, snowy peak under a lens-shaped cloud, round barrel cacti
  - `image-fd75627b…png`: bighorn sheep on boulders at an orange sunset, red ocotillo flowers, sea and islands
  - `image-c528ce30…png`: oasis, still pool between pale boulders, fan palms with dead skirts, reeds
  - `image-25957d5c…png`: deep round turquoise spring in yellow grassland, a swimmer
  - `image-32b9fde2…png`: brown sand cliffs along a beach, green sea
  - `image-5d3b1c1f…png`: orange sandstone cliff with yuccas
  - `image-b4e3e43e…png`: cliff top with Joshua trees, thorn trees and dry grass

Design worked out before the pause, no code written:

- `world/layout.js` becomes a switch between a valley file and a desert file with the same exports. The page reads `save.map`, the worker gets the id through its name. Town and home do not exist over there: give them a place far outside the map and empty lists, so that distance checks simply fail.
- `core/cache.js` empties the whole store on every write. Keep one world per map, or every trip costs 10 to 25 seconds again.
- A second generator class with the interface of `WorldGen`. The four channels of the land map mean: cactus and bush density, dry grass, pale sand, roads.
- Sea in the west, so that the sun sets over it. Camp and jetty on that coast, cactus plain inland, red mesas in the east, snowy peak in the north, grassland with the round spring in the south-east, cliffs with Joshua trees in the south.
- Ground, rock, water, grass tint and the colours of the clock need a desert variant each. The plant sheet has 16 tiles, all used: paint a second sheet with the same numbers.
- The desert keeps its own nests, markers, pits and position in one branch of the save. The valley's fields stay as they are, so old saves keep working.
- The drake's behaviour can be reused with another body. Bighorn sheep are a small herd that flees.

### 4. Final pass

- [x] Full test run, frame times, old and damaged saves, production build, README: done after the Boulder Crab. Repeat after every larger step.
- [x] Finds on top of the stone towers: all five nests look right in pictures.
- [ ] Never tested so far: a real controller.

## Set-up

`handoff/gatherer-work.tar.gz` holds the working copy (`work/`), the test tools (`t/`) and the helper scripts. If the earlier scratch folder still exists (`C:\Users\pokel\AppData\Local\Temp\claude\s\245941595707\scratchpad`), use that one: it is the same or newer.

1. Unpack it into your scratch folder. Link or copy the project's `node_modules` to `work/node_modules`.
2. In `sync.py` change `W` to the new path of `work`.
3. Serve the copy on its own port: `node node_modules/vite/bin/vite.js --port 5174 --strictPort` in `work`. Leave the user's server on 5173 alone. If it is not running, `npm run dev` in the project starts it.

Scripts, all run from the scratch folder:

- `python sync.py check` says whether the user changed the project since the last sync. `python sync.py push` copies the changed files from `work` into the project, and refuses if the user changed something (then merge by hand).
- `python ctx.py "regex" 80 200` lists every match in `work/src` with that many characters around it.
- `subst.py`: `sub('src/x.js', [(old, new), …])` replaces text that must occur exactly once. Run it from inside `work`.
- `cd t && bash gw.sh d2 "1:moon,home" "2:camp"` runs the test script `d2.js` in up to four browser profiles at once. Pictures go to `s/d2/`, logs to `t/d2_1.log`. Helpers inside test scripts: `__look(ex,ey,ez,tx,ty,tz,fov)`, `__in(frames,x,y,{sprint,low,rise,hit})`, `pic(name)`, `ev(code)`, `log(…)`. `d1` shows one place at several hours, `d2` shows named views at night, `ns77` is the long unattended run, `u3` measures the gait.
- `bash gp.sh j3 "1:a" "2:b"` is the same with helpers for pits and throwing (`__do`, `__flat`). `j2` plays the new recipes, `j3` tries the tools on the drake, `j4` takes close-ups, `j5` covers controller, saves, frame times and special cases, `j6` throws at trees, `j8` plays the theft of an egg in four ways, `j9` checks the sleeping drake.
- `python sheet.py out.jpg 3 620 pictures…` puts pictures on one sheet.
- `bash save.sh` renews this archive.

## Facts that save time

- x points east, z south. Yaw 0 faces +z. The character's left is +x. `input.move.y = +1` is forward.
- The world is generated once per browser and cached. Any change to `layout.js`, `worldgen.js`, the path code or the noise code makes every player wait 10 to 25 seconds once, so bundle such changes.
- New entries in `ITEMS` and in the list of nests go at the end, because saves store their index.
- The save is in localStorage under `gatherer-save-v1`.
- Lines in `src` are very long. Search with `ctx.py` instead of reading whole files.
- Materials are changed with `patch()` in `src/render/shared.js`, shared shader values are in `U`, and haze is `aerial()`.
