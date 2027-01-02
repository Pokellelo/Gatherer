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
| Use the tool in hand: throw it or dig a pit (hold to aim, let go to do it, jump to cancel) | T or right mouse | LT | L2 |
| Next tool | R, or the wheel while aiming | LB, or D-pad left and right, while holding LT | L1, or D-pad left and right, while holding L2 |
| Map and markers | M | View | Create |
| Pause and settings | Esc | Menu | Options |

On the map, move the cursor and confirm to set a marker (up to nine, joined into a route). They show on the minimap and out in the world, and a marker you reach is struck off.

The list beside the map shows everything that grows in the wild. Pick something with the mouse, or step through with Q and R (LB and RB), and the map lights up the areas where it grows, stronger where there is more of it. Choose it again to hide them. At first everything is only a shadow: areas show for what you have gathered at least once, and for what somebody in the village has told you about. Whoever asks for finds on the notice board tells you where they grow when you take the request on, and you keep that knowledge. Buying something does not reveal its areas.

## Who you are

Before you set out for the first time you pick a name and your looks: eight skin tones, six faces, eight eye colours, nine hairstyles in eight colours, and four sets of everyday clothes in seven dyes. Left and right change a row, Q and R (LB and RB) turn you round, F (Y) rolls everything but the name. On a controller the name is written with a letter grid.

Everyday clothes differ in looks only. Special clothes from the wardrobe go over them, and your face and hair stay yours. You can change all of it later at the wardrobe at home.

## Day and night

A day lasts about 23 minutes of play: long daylight, slow dawns and dusks, a shorter night. The small arc beside the minimap shows where the sun or the moon stands. Time stands still while a menu is open.

- **By day** the Blue Lotus is open, the birds sing and the great beast roams.
- **At dusk** bats pour out of a stone tower, the lanterns are lit and the temple gong sounds.
- **At night** fireflies drift over shores and damp woods. Fireflies and Moonflowers can only be found now, and Moon Mussels give twice as much. The beast sleeps long and deeply, and sees only half as far.
- **The lantern** hangs from a bamboo stick over your shoulder and lights about 15 m. It also makes you visible from much farther away. Crawling covers it, swimming puts it out.
- **In the village** people go home in the evening. The stalls hold a night market from about 18:30 to 23:00, when every stall pays its better price for anything, and then stay closed until sunrise.

Resting at home or in the guest house takes you to the evening or to the next morning. The garden, the market and your pets move on with the hours, and you wake up a little hungry.

## Weather

Most days are like any other. Roughly three in ten bring something, for a few hours. The old weather reader beside the village's notice board tells you what today holds, and after 19:00 what tomorrow does. The name of the weather stands beside the time of day.

| Weather | Creatures | You |
| --- | --- | --- |
| Soft rain | Hear and smell a little less | Rock gets slippery |
| Rain | Go back to their nests, hear and smell far less | Climbing costs much more stamina, and it comes back slowly |
| Thunderstorm | Hardly hear or smell you, but thunder may wake a sleeper | As in rain, with wind |
| Strong gale | Hear less; your scent flies far downwind | Slow against the wind, a little faster with it |
| Haze | See half as far | So do you |
| Blazing sun | Doze longer, smell you from farther away | You tire and get hungry sooner |

- **Clothes help**: the Moss Cloak and the Pearl Diver keep off rain, the Wind Runner wind, the Pearl Diver heat. A roof or a campfire helps against rain too.
- **Pets**: Nim likes rain and slows down in the heat. Thunder makes pets cower unless you are right beside them. Birds stay on the ground in a gale or a thunderstorm.
- Rain waters your garden, brings out more mushrooms and shortens the life of a campfire. In rain only the Drake Flint lights one.

## Home

Ban Suan is your own plot between the village and the lake. "Return home" in the pause menu takes you there, and if you collapse this is where you wake up, some hours later.

- **Warehouse**: put finds away without limit, and take them out again. Crafting, sowing and tailoring at home use it directly.
- **Bed**: rest to heal yourself and your pets and to pass the time.
- **Wardrobe**: clothes and baskets, made once from finds and money and then yours. F (Y on a controller) changes your looks.
- **Shelter**: pets you leave at home eat hay, heal quickly and keep growing.
- **Hatchery**: four warm nests for giant eggs. Lay one in and a tiny pet climbs out after a night, or after five and a half minutes of play.
- **Garden**: twelve beds. One find goes in and two to four come out after 7 to 18 minutes, faster in watered soil.

| Clothes | What they do | Needs |
| --- | --- | --- |
| Trail Tunic | Nothing badly | From the start |
| Moss Cloak | Blends into woods and green grass, soft steps, covers part of your scent | 8 Climbing Vine, 4 Lemongrass, 2 Red Reishi, 320 baht |
| Pearl Diver | Swim 40% faster, a breath lasts almost twice as long, hard to see in water | 6 Sea Grapes, 3 Moon Mussel, 4 Climbing Vine, 420 baht |
| Wind Runner | Fast, tireless, a good climber, blends into golden grass, sand and rock, but easy to hear | 2 Wild Orchid, 8 Doi Raspberry, 6 Lemongrass, 480 baht |

| Basket | Holds | Needs |
| --- | --- | --- |
| Light Basket | 60, and makes you quick, quiet and harder to smell | 6 Climbing Vine, 2 Lemongrass, 120 baht |
| Pack Basket | 100 | From the start |
| Great Basket | 150, and weighs you down | 14 Climbing Vine, 3 Torch Ginger, 560 baht |

## The village

Ban Rim Nong sits on the west shore of Nong Kaeo lake, beside the trail from the ridge camp to the bay. The signs for village and home always show at the rim of the minimap.

- **Market** (the five striped stalls by the west gate): sell any find, or buy more. Each stall pays a quarter extra for its own trade and keeps it in stock: mushrooms, herbs and flowers, berries and fruit, vines at the weaver, shells and rare curiosities at the potter. Two finds are wanted at any time and pay half as much again. Demand and stock change every ten minutes of play. Buying always costs more than selling earns.
- **Guest house** (green roof): rest here as you would at home.
- **Notice board** (in the square, left of where you arrive): what the village needs, see below.
- **Cookhouse**: a meal for 40 baht makes you and your pet full, rested and well again. The dish changes every day and leaves something good behind for a while.
- **Weather reader** (beside the notice board): ask what the sky has in store.

### Requests

Five new notices go up every morning. One of them always asks for Wild Rice or Golden Silk, turn about. Two can be taken on at a time, and each has a deadline that starts when you take it. What you have taken on is listed under the bars, with what you carry and the minutes left. Hand things in at the board.

| Request | What to do |
| --- | --- |
| Finds | Bring so many of one kind, from the basket or the panniers. Pays well above the market. |
| A giant egg or scale | Bring it whole, in your arms or on a pet. |
| A place | Go there, look around and report back. It is marked on your map. |
| Watch the drake | Stay within 18 m of a sleeping drake for 30 seconds. If it turns on you, you start again. |
| Trap the drake | Let it fall into a pit once. |

Each one earns one to three stars, and the stars earn you a name: Helping Hand (4, three requests at a time), Trusted Gatherer (10, stalls pay 5% more), Pathfinder (20, requests pay 20% more) and Friend of the Village (36, stalls pay 10% more). Giving a request up or being late costs a star.

## Moving about

- **Sneak** is slow and quiet, **crawl** slower still and flat in the grass. Dashing or jumping stands you up.
- **Climb** rock too steep to walk on, also straight out of the water, and the trunks of palms and great trees. Climbing drains stamina, more on a steeper wall, and hanging still drains a little. A full bar is worth 15 to 20 m, so plan a route along ledges, where you stand and recover. At zero you lose your grip.
- **Stone towers**: some have a route of ledges all the way up, with a nest or rare finds on top. Others are too sheer.
- **Dive** in lakes and the sea. A breath lasts about 40 seconds, and springs of bubbles on the bed fill your lungs again. Plants, fish and shells live down there, and flooded caves hold pearls.

Fruit, orchids and honey hang in the trees. Climb to them, or ride up and pick what is in reach from the saddle.

## Wind, scent and hiding

The wind turns slowly all day. Chevrons at the rim of the minimap show where it comes from and which way it blows, and so do the grass, the trees and the seeds drifting past.

- **Your scent** travels with it: about 20 m in still air, nearly twice as far downwind, and only 5 to 10 m against a good breeze. Near a drake you have met, the yellow patch on the minimap shows how far it reaches right now. Come from the side the wind blows to.
- **Water washes it off.** After a swim nothing smells you at first, and the scent is back after about two minutes.
- **Bait works the same way**: the pink patch shows who can smell it. Throw it where the wind carries it to the drake.
- **Clothes blend into some kinds of land and stand out in others.** In the right place creatures notice you from about half as far. The wardrobe lists both.
- While you sneak, or while an awake drake is near, "Seen from" beside the minimap says from how far away you can be made out. Green means well hidden, orange that your clothes give you away.

## The Hill Drake

Nests with tiger-striped eggs have an owner. It sleeps curled round its nest, wanders and feeds nearby, and cannot be fought.

- **By day its sleep is light.** About twice a minute it stirs: a sigh, and a moment later it lifts its head and looks to both sides. Lie flat behind the nest, or stay behind its back, until the head goes down again.
- **It notices a missing egg**: after about ten seconds in its sleep by day, after about half a minute at night, and at once when it comes home.
- **It smells bait**, by day even in its sleep from up to 30 m, and gets up to eat it. At night only within 14 m. The wind stretches or shrinks that, see above.
- **It smells you** when the wind blows from you to it. Awake it comes to look for you, in its light sleep by day it stirs much sooner. At night it does not notice.
- **It sees** ahead: about 66 m if you stand, 30 m if you sneak, 13 m if you crawl, less in cover. In plain view it takes about a second to make up its mind. Your clothes, darkness and a lit lantern change that.
- **It hears** how loud you are. Dashing, jumping, splashing and galloping carry farthest.
- The eye above it fills as it grows suspicious and turns red when it hunts you.
- A pet told to **lure** draws it away for a while, and so do the tools from the bench.
- **It can go for your pet** as well: one that lures it, strays too close, or is the only one in reach while you sit in a tree. Pets dodge most charges, less surely each time. A red `!` means yours has frozen: whistle, and it jumps aside and comes back.
- It cannot follow up a wall or a tree or into deep water, and gives up far from its nest. It charges in a straight line, so step aside late.
- **It has more than its teeth**, and what it uses depends on where you are, on how tired it is and on how angry you have made it. Each needs some seconds before it can be used again.

| What it does | When | What helps |
| --- | --- | --- |
| Charge | You are within 24 m and straight ahead | Step aside late |
| Fire | You are 22 to 62 m away and in plain view, and it is not pouring | Change direction, or put a tree between you |
| Tail | You are close behind or beside it | Stay out of 8 m |
| Bellow | It is angry and you are close, or up in a tree | It costs a third of your stamina. Rest before you run out, or you lose your hold |
| Second breath | It is furious and nearly exhausted | Hide |

- **It tires.** Running, charging and breathing fire use up its strength, and so does struggling in a trap. Then it slows down, and in the end it has to stand and pant for about five seconds. Nothing on screen tells you, so watch it. Stealing, hurting, teasing and dodging make it angrier, and peace and sleep calm it.
- **You cannot outrun it.** It is faster than your dash and follows you up to 170 m from its nest, farther if you carry its egg. Come prepared: throw your bait, then lie flat until it has taken it, and know which tree, wall or water you will flee to.

## The Boulder Crab

Nests with ember eggs belong to somebody else. By day you see a mossy boulder beside the nest. At night the boulder gets up and walks. It is blind and has no nose: clothes, darkness, smoke and wind make no difference to it. It feels steps through the ground.

- **How you move is all that counts.** "Felt from" beside the minimap and the ring round you on it show how far your last step carried. While it is up, dashing is felt from about 80 m, running from 57 m, walking from 29 m, sneaking from 7 m, and crawling only right beside it. It too is faster than your dash. Buried by day it feels you from half as far or less.
- **Stand still and you do not exist**, unless it bumps into you. It hunts the place where it felt your last step, and the farther away it was, the less exactly it knows. So steal a few metres to the side and freeze.
- **It feels best while it stands still** and poorly while it walks. Move when it moves.
- **It notices a missing egg within seconds**, day or night, and searches round the nest. It does not know where you are.
- **Noise draws it**: a clapper from far away, even out of its sleep, and the thud of anything you throw. Bait it only smells from about 10 m, so throw it close. Lotus works on it as well.
- **It hurls rocks** at a step it has felt 14 to 42 m away, and when it is angry and you are close it **strikes the ground**: jump over the shock. Like the drake it gets tired and angry.
- **Smoke does nothing**, and it digs itself out of a pit in 15 seconds, then 11, then 8.
- Galloping shakes the ground most, and a pet on the move gives itself away. Tell it to stay, or to lure.
- In the dark the caps on its shell and the tips of its feelers glow: blue while it is calm, amber while it listens, red while it hunts.
- Asleep you can crawl over it like over any rock. Do not get up.

### Tools from the bench

These are the effects on the drake; the crab takes some of them differently, see above.

| Tool | What it does |
| --- | --- |
| Berry Bait | Draws whatever has a nose, for 75 seconds. |
| Lotus Bait | Like the berry bait, but the drake that eats it lies down and sleeps like a stone for 75 seconds. Soon after, another one lasts 52, then 36 and 24 seconds. Pets leave it alone. |
| Smoke Ball | Bursts where it lands. For about 15 seconds nothing sees into, out of or through the cloud, and the drake chokes on it for a few seconds. Throw it between you and run. |
| Coconut Clapper | Lies still for 10 seconds, then clatters for 18. The drake goes there and bites it to pieces, sniffs at them for a while, and stays off its nest for a good half minute. Awake it hears it from 72 m, asleep from about 45 m by day and 30 m at night. |
| Pit Trap Kit | Holds it in the ground, see below. |

Smoke balls and clappers are no use once they get wet.

### Pit trap

With a trap kit in hand, aim at open, fairly level ground and let go. Digging, laying bamboo and covering it with leaves take seven rounds, about ten seconds in all; hitting the bright mark on the ring makes each round faster. You can walk away and carry on later.

- You and your pets can walk across the cover. The drake and the crab are too heavy. The drake is stuck for about 30 seconds, long enough to empty its nest. It learns, so further pits soon after hold it for 22, 16 and then 11 seconds.
- A **bait on the cover** brings it there, and so does standing behind the pit while it hunts you.
- Once it has clawed its way out it hunts whoever it can see, or searches the place.
- You can keep three pits at a time. They are marked on both maps and survive a reload. Stand at the edge of a finished one to take the kit up again.
- Not near nests, trees, paths of planks or water, and not in the village, the camp or at home.

### Web trap

Hang it beside a tree, or on its own pole, and get something large to run through it. The drake is tangled up for about 11 seconds, then 8 and less the next times. You and your pets slip through. Three webs can hang at once.

### Prising off a scale

While a giant sleeps, sits in a pit or hangs in a web, stand beside it and prise off a Drake Scale or a piece of crab shell. Hit the bright mark on the ring: a slip is heard, and a sleeper may wake. Better knives are faster and quieter.

What comes off depends on how the giant is held, on the time of day, the weather and your knife. The prompt shows the chance, or what is still missing.

| Giant | Held by | Big piece (carried in both arms) | Needs |
| --- | --- | --- | --- |
| Any | Sleep, lotus bait | None, small scales only | |
| Hill Drake | Pit | Giant Scale, 80% | Let it struggle for 4 seconds first |
| Hill Drake | Web | Giant Scale, 80% | Shell Knife or Scale Knife |
| Boulder Crab | Pit | Giant Shell Plate, 80% | Night or rain, and 2 seconds of struggling |
| Boulder Crab | Web | Giant Shell Plate, 80% | Night or rain, and a Shell Knife or Scale Knife |

Rain raises the chance for a Giant Scale to 95%. If a big piece splinters you get a small one. A big piece takes three rounds of work, about five seconds with the Camp Knife, so it has to be stuck for long enough. Pull at its back or flank: neck and tail thrash about too much. Near the head it bites. Small scales sometimes come off in pairs: the drake's at night, the crab's in the rain, in a trap only.

## Nests and big finds

Fifteen giant nests are hidden around the map, five of them on top of towers. Each holds two or three eggs or scales too big for the basket: you carry one in both arms, at about three quarters of your usual speed. You cannot jump, climb, crawl, ride, throw or gather meanwhile, but you can sneak and dash.

| Find | Any stall | Potter |
| --- | --- | --- |
| Speckled Egg | 240 | 300 |
| Giant Scale | 280 | 350 |
| Tiger-stripe Egg | 320 | 400 |
| Giant Shell Plate (only from a trapped crab) | 360 | 450 |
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

The HUD can be rearranged under Pause, Screen layout: drag a part with the mouse or push it with the stick, hide it, or put everything back. Status stands top left, the minimap top right, the item in hand bottom right, the control hints bottom left. Accepted requests stand below the status bars. `src/ui/layout.js` keeps the places.

The food bar drains over about 14 minutes, and 2.5 times faster while dashing. In the village and at home neither food nor stamina is used up. Below half, the stamina bar shrinks with it, down to half length. Eat anything edible from the pouch screen, or take it in hand like a tool: hold the aim button, let go to eat.

The pouch is a list in two parts, switched with left and right: what you can use (baits, traps and other tools from the bench, then everything edible), and what is only for crafting. A bar at the top shows how full the basket is; tools take no room in it. From here a tool or something to eat can be taken in hand. The bar at the bottom right shows the neighbours of what is in hand, and everything usable while you aim. Beside it stands everything about the find you picked: what it is used for, where it grows, and who in the village has asked you for it. `src/craft/uses.js` collects the uses from the recipes, so a new recipe shows up by itself.

Everything you carry shows up in the basket on the hunter's back, one model per item.

Over the hearth at home or a campfire you can cook dishes from rice, mushrooms, herbs and more. Each fills you and helps in its own way. Rice balls and skewers are eaten while you walk, soup sitting down.

## Leg and ankle pouch

Both are pages of the Kit screen, next to the pouch.

- **Leg pouch**: four small bottles that work at once and three long ones that last for minutes, brewed from mushrooms at the bench. What is in it shows on the leg. It makes you slightly slower and tire sooner, so it can be left at home in the wardrobe.
- **Ankle pouch**: a knife, a spade or axe, and a fire starter, in three makes each with their own look and use. With the fire starter and two herbs you can lay a campfire in the wild: for cooking, for light, and for healing beside it. Its smoke can be seen from far away.

## Health

There is no health bar. Damage shows on the hunter: a red flash and flinch, then dirt and scratches, a hunched limp with a hand on the ribs, and finally collapse. Falls over about 4 m hurt. Coming back to the village or home heals you completely within a moment; out there, rest and food heal. Starving wears you down but never kills.

## Crafting

Open the bench anywhere, pick a recipe with left and right, and perform it as a key combination. The last step is a press of Space (A / Cross) when the ring closes.

| Recipe | Needs | Combination | Rough, good, perfect | You can carry |
| --- | --- | --- | --- | --- |
| Berry Bait | 3 berries, 2 Climbing Vine | Up up, down down, left right left right, tie | 1, 2, 3 | 12 |
| Lotus Bait | 3 berries, 2 Blue Lotus, 1 Climbing Vine | Up up, left down right up, right left right, tie | 1, 1, 2 | 4 |
| Smoke Ball | 3 mushrooms, 1 herb, 1 Climbing Vine | Up up, right down left up, down down, tie | 1, 2, 3 | 6 |
| Coconut Clapper | 1 Young Coconut, 2 Climbing Vine | Up down, left right, up up, right right right, tie | 1, 1, 2 | 4 |
| Pit Trap Kit | 4 Climbing Vine, 3 herbs | Left left up up, down down, right up left, tie | 1, 1, 2 | 3 |

Stopping halfway uses nothing up. Vines grow on dead stumps nearly everywhere, and the rarest berries and herbs are used last.

Thrown bait floats, bounces and keeps its scent for 75 seconds. Nim runs to it and eats it unless full, and so does the drake; whistling calls Nim off. What each tool does to the drake is listed under [The Hill Drake](#the-hill-drake).

## Companions

Nim, half armadillo and half leaf-sheep sea slug, follows you, swims, and can be ridden (dash to gallop, jump to leap). Pets have health, food, speed and carrying capacity, and their own inventory shown in the panniers. Once your basket is full, finds go to the panniers.

- **Silence**: every pet has its own. Size, speed and load make its steps louder, and creatures hear them. Sneak with it at your side and it treads softly, and learns to.
- **Water**: Nim swims and dives with you. A pet that cannot swim waits on the bank, and one that cannot dive follows at the surface.
- **The hatchery** in your yard turns giant eggs into more companions. Carry an egg home whole and lay it in one of the four warm nests. What climbs out is tiny, at 1% of its growth, and stays in the yard until you take it along from the shelter. There is room for ten pets, eggs in the nests included.

| Egg | What hatches | Good at |
| --- | --- | --- |
| Speckled Egg | Leafback Armadillo | Swims, dives, can be ridden |
| Cloud Egg | Lantern Hornbill | Flies |
| Tiger-stripe Egg | Hill Drake | Carries the most and can be ridden, but is loud and cannot dive |
| Ember Egg | Boulder Crab | Tough and quieter than the other big ones, walks under water for minutes, cannot be ridden |

- **The Lantern Hornbill** flies. Once it has grown a little it takes to the air when you run, climb or swim, and hops beside you when you walk. High up nothing can catch it. It carries little and cannot be ridden.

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
- `src/world/clock.js`: the hours, where sun and moon stand, and the colours of the light. `sky.js` draws the sky, `lamps.js` the lantern light, `fireflies.js` and `flyers.js` what is in the air. `wind.js` is the wind, its drifting seeds and how far a smell carries.
- `src/world/items.js`: every gatherable, its rarity, price, picking time, food value and description.
- `src/world/gatherables.js`: models and habitat tables for those items. `hanging.js` has what grows on trees, `underwater.js` the lake beds, fish and caves.
- `src/world/nests.js`, `towers.js`, `trunks.js`: giant nests and big finds, the climbable towers, climbing trees.
- `src/world/pits.js`, `src/player/digging.js`: the pit trap, and the spade, bamboo and leaves in the hunter's hands. `smoke.js` draws the clouds of smoke balls.
- `src/creatures/`: the guardians of the nests. `drake.js` is the Hill Drake's body, `beast.js` what a guardian does and notices. `crab.js` is the Boulder Crab's body and its walking legs, `lurker.js` its own senses on top of `beast.js`. `abilities.js` is the table of what they can do to you, with triggers, cooldowns, and the rules for stamina and anger; `missiles.js` is the fire, the rocks and the shock. `drops.js` is the table of what comes off them, with chances and requirements.
- `src/player/looks.js`: name, skin tones, faces, hair, everyday clothes and dyes to pick from.
- `src/player/hunter.js`, `skin.js`, `head.js`, `clothes.js`, `outfits.js`, `specials.js`: the character and everything it can wear. `wardrobe.js` lists clothes and baskets, what they cost and do, `traces.js` works out how well they blend in and how strongly the hunter smells.
- `src/player/animator.js`, `player.js`, `camera.js`: animation, movement, camera. `gear.js` and `basket.js`: pouches, basket and what shows inside it.
- `src/core/audio.js`: every sound, made in code. `steps.js` makes the footsteps for twelve kinds of ground, `src/world/ground.js` decides which one the hunter stands on.
- `src/core/walker.js`: movement physics shared by the hunter, pets and guardians.
- `src/town/`: village and home. `buildings.js` holds the houses, `town.js` and `home.js` place them, `villagers.js` the people and their hours, `market.js` prices, stock and demand, `requests.js` what hangs on the notice board and the names one earns, `garden.js` the beds, `brood.js` the eggs in the hatchery.
- `src/pets/`: species data, the models (`drakelet.js` and `crablet.js` dress the giants' bodies for small ones), animation, pet behaviour and injuries, expeditions.
- `src/craft/`: `recipes.js` lists recipes and their key combinations, `craft.js` runs them, `bench.js` draws the bench, `net.js` and `nut.js` the making of the trap kit and the clapper, `throwing.js` handles whatever is thrown.
- `src/render/`: shared shader code, mountain shadows, the final picture.
- `src/core/input.js`: key and button bindings.

Progress is saved in the browser's local storage.
