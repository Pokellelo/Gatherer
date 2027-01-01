# Gatherer: what is left to do

Handover of 1 January 2027, for the agent that continues this work. It assumes you know nothing about the earlier session. Read it to the end before you change anything. Every box of task 2 is ticked: ask the user what comes next, or offer the ideas listed there. The desert map (task 3) is paused: do not start it unless the user asks.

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

#### Ideas for the next one

- **More creatures:** something that watches the five nests on the stone towers (nobody guards them), and a herd that flees.
- Not told to the user yet: prise a loose scale off the drake's back while it sleeps, is drugged or trapped.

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
