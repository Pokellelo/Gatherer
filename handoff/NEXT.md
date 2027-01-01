# Gatherer: what is left to do

Handover of 1 January 2027, for the agent that continues this work. It assumes you know nothing about the earlier session. Read it to the end before you change anything, then carry on with task 1.

Gatherer is a browser game in `d:\DEVELOP4Fun\Gatherer` (Three.js 0.188, Vite 8, all art and sound made in code). Third person, keyboard and mouse or controller. The player lives among enormous creatures that are too strong to hunt, so the game is about planning, sneaking, luring, trapping, gathering and getting home again.

## Rules from the user

- **Never commit or push.** In their words: "leave the commits on me". Everything since commit `110bdb5` is uncommitted on purpose.
- **Do not edit `src` in the project while you build.** The user plays on the project's dev server (http://localhost:5173) and every saved file reloads their game. Work in a copy, test there, then bring over one whole tested step (see "Set-up").
- The user plays with a controller. Every new action needs a pad button, a key and a hint on screen.
- Tell the user in a line or two when a playable step is live, and give short progress notes during long work.
- Personal details of the user never go to outside services.

## Where things stand

Live in the project, tested, not committed: the Hill Drake and its nest, climbable stone towers with nests on top, tree climbing, hanging fruit, diving with oxygen, underwater plants, caves and fish, the new character, the second press on the ring to pick faster, map markers, the home plot with warehouse, garden, pets and wardrobe (outfits and baskets).

Not live: **day and night**. It is partly built, and only in the archive `handoff/gatherer-work.tar.gz`.

## Tasks, in this order

### 1. Finish day and night

The user: "also add a day and night cicle, at night and day different stuff happens, lets put some fireflyes at night"

Built in the copy and checked in pictures:

- `src/world/clock.js`: a whole day takes about 23 minutes of play and a new game starts at 8:30. The time is saved.
- Sun and moon that move, sky colours for every hour, stars, Milky Way (`sky.js`), mountain shadows that turn with the light (`src/render/shade.js`).
- Lanterns that light the village, the home and the camp, and windows that glow (`src/world/lamps.js`, `kit.js`).

Written last and **never run**:

- `Torch` in `src/world/lamps.js`: the hunter's own lantern on a bamboo stick from the basket. Nothing creates it yet.
- `src/world/fireflies.js` (`Fireflies`: `.mesh`, `.update(clock)`) and `src/world/flyers.js` (`Flyers(world)`: `.group`, `.update(dt, clock, p)`; bats leaving a stone tower at dusk, egrets by day). Neither is connected yet.
- `src/core/input.js`: key L and pad L3 send the action `lamp`. L3 no longer sprints. `main.js` does not handle `lamp` yet.
- Corrections to look at in pictures: one on/off value per window and less white glow, stronger camp fire light, two more lanterns at home, a dimmer Milky Way, the moon's disc.

Still to build:

- [ ] Connect the lantern: switch it with L / L3, off under water, a message at the first dusk, a hint only when it is dark. A lit lantern makes the hunter visible from farther away.
- [ ] Connect fireflies and flyers in `src/world/index.js`.
- [ ] Night finds: two new items at the end of `ITEMS` (fireflies to catch, a white night flower), only at night. The Blue Lotus (`bua`) is closed at night. The Moon Mussel (`hoi`) gives one more at night.
- [ ] The drake sleeps long and deeply at night beside its nest (hearing about ×0.45) and roams by day. It sees worse in the dark (×0.55), better if the lantern is lit (×1.45, cover counts half).
- [ ] Villagers go home around 20:30 and come back in the morning. Stall keepers hold a night market from about 18:30 to 23:00 that pays about 15% more, then the stalls are closed until 6 and say so.
- [ ] Rest at home and at the inn: "Rest until evening" by day, "Sleep until morning" at night (`clock.skip`). The skipped time also counts for garden, market and pets, and costs a little hunger. Fainting passes a few hours.
- [ ] Sounds: crickets, frogs near water and an owl at night; birds and a rooster at dawn; a temple gong at 6 and 18.
- [ ] A small sun and moon dial at the minimap, and the time of day in the pause screen.

Check before it goes live: sunset (could be more orange), brightness just after dusk, menus, portraits and icons at night, under water at night, forest and ravine at night, save and reload of the time, old and damaged saves, Low quality, frame rate, a long unattended run, production build.

### 2. Creatures attack the pet

The user: "the creatures can attack the pet, and injury it too"

- [ ] The drake can go for the pet, above all when the pet is luring it. The pet loses health, shows the wound, limps, and cannot be ridden while badly hurt.
- [ ] It recovers with rest and care at home. Nothing breaks when it goes down far from home.
- Useful: `src/pets/pet.js` already has `hurt(n)`, `hit`, `down` and `damage.uHurt/uHit`. `src/creatures/beast.js` already hurts the pet while it is ridden (`strike`, 34 points).

### 3. Pit trap

The user: "add a pit tramp that takes time to set up pit trap, and if a creature falls under it will get trapped in the ground for a while"

- [ ] Craft a kit at the bench (planned: 4 climbing vines and 3 herbs). The craft screen only knows `RECIPES[0]`, so it needs a choice of recipes.
- [ ] Setting up takes about 7 seconds in three steps (dig, frame, cover), with the ring and its timing mark. It can be interrupted and continued, and it makes some noise. Reuse `toil` and `work` in `main.js`.
- [ ] A real hole in the ground with a cover. Only on dry, fairly level ground, away from village, home, camp, nest and trees. At most two at a time.
- [ ] A creature that steps on it falls in, struggles for about 20 seconds (less each time) without doing harm, then climbs out angry. The pit is used up.

### 4. Big finds on the pet

The user: "make that you can put the big items such as the egg or scale on top of the pet, but just on some, not all the pets to have that in mind, add a wrap around it when it's on top so it makes sense that it's secure on top of the pet, and the player cannot mount the pet like that"

- [ ] A flag per species in `src/pets/species.js`, and the pet must be grown enough.
- [ ] Strap the egg or scale on with cloth and ropes around it, and take it off again. No riding while loaded, and the game says why.
- [ ] Saved, can be sold from the pet, and behaves sensibly when the pet faints or swims.

### 5. Desert map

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

### 6. Smaller things

- [ ] Look at the finds on top of the stone towers in pictures.
- [ ] README: new controls (climbing trees, diving, timing mark, markers, lantern, trap, loading the pet), the creature (replace "Nothing in the world reacts to the noise yet"), towers and nests, underwater, home, outfits and baskets, day and night, the desert, and the list of files.
- [ ] Never tested so far: a real controller, and the real frame rate with the new character.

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
- `python sheet.py out.jpg 3 620 pictures…` puts pictures on one sheet.
- `bash save.sh` renews this archive.

## Facts that save time

- x points east, z south. Yaw 0 faces +z. The character's left is +x. `input.move.y = +1` is forward.
- The world is generated once per browser and cached. Any change to `layout.js`, `worldgen.js`, the path code or the noise code makes every player wait 10 to 25 seconds once, so bundle such changes.
- New entries in `ITEMS` and in the list of nests go at the end, because saves store their index.
- The save is in localStorage under `gatherer-save-v1`.
- Lines in `src` are very long. Search with `ctx.py` instead of reading whole files.
- Materials are changed with `patch()` in `src/render/shared.js`, shared shader values are in `U`, and haze is `aerial()`.
