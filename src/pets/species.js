// Every kind of pet. Add one here with its own model and it follows, grows, eats, carries and can be ridden.
// [young, adult] pairs are blended by the pet's growth (0 = newborn, 1 = fully grown).
import { buildArmadillo } from './armadillo.js';
import { buildHornbill } from './hornbill.js';
import { BirdRig } from './birdrig.js';
import { buildDrakelet, DrakeRig } from './drakelet.js';
import { buildCrablet, CrabletRig } from './crablet.js';

/** How grown a pet is when it climbs out of its egg. */
export const NEWBORN = 0.01;

export const SPECIES = {
  armadillo: {
    name: 'Leafback Armadillo', pet: 'Nim', names: ['Nim', 'Bai', 'Fern', 'Moss', 'Tua', 'Kluai'], build: buildArmadillo,
    size: [0.34, 1], speed: [5.5, 12.5], trot: [3.6, 6.4], swim: [1.6, 3.6], carry: [6, 60], health: [30, 160],
    grow: 1 / (3 * 3600), // growth per second of play when well fed: newborn to full size in three hours, sooner with expeditions
    hunger: 100 / (26 * 60), // food lost per second at rest: a full belly lasts about 26 minutes
    likes: 'Mushroom', // favourite food counts half again
    ride: 0.8, // growth needed before it can be ridden
    tread: [0.45, 1.1], // how loud its steps are: 1 is like the hunter's own boots
    can: { swim: true, dive: true, fly: false }, breath: 80, // where it can go. One that cannot swim waits on the bank, one that cannot dive follows at the surface. breath: seconds under water
    weather: { rain: 1.08, heat: 0.92, thunder: true }, // pace in rain and heat; thunder: afraid of it unless the hunter is beside it
    hauls: true, // broad enough to have one big find (an egg, a scale) strapped onto its back. Leave it out for pets that are not
    radius: 0.55, float: 0.62, steep: 1.25, jump: 7.4,
  },
  hornbill: {
    name: 'Lantern Hornbill', pet: 'Tong', names: ['Tong', 'Khom', 'Dao', 'Fai', 'Nok', 'Saeng'], build: buildHornbill, rig: BirdRig,
    size: [0.42, 1], speed: [7.5, 13.5], foot: [4.2, 4.9], trot: [2.2, 3.2], swim: [0.8, 1.4], carry: [2, 14], health: [22, 90],
    grow: 1 / (2 * 3600), hunger: 100 / (22 * 60), likes: 'Fruit',
    ride: 0.5, rides: false, // with rides: false, ride is the growth from which it wears its little bags
    fledge: 0.2, // growth from which it can fly
    tread: [0.16, 0.5], can: { swim: false, dive: false, fly: true }, breath: 20,
    weather: { rain: 0.9, heat: 1, thunder: true },
    limbs: ['left leg', 'right leg', 'left wing', 'right wing'], bulk: [[0.3, 0.2], [0, 0.3], [-0.35, 0.16]],
    radius: 0.3, float: 0.3, steep: 1.25, jump: 5,
  },
  drake: {
    name: 'Hill Drake', pet: 'Suea', names: ['Suea', 'Lai', 'Phu', 'Amber', 'Din', 'Kham'], build: buildDrakelet, rig: DrakeRig,
    size: [0.21, 1.12], speed: [5.4, 11.5], trot: [3.4, 6], swim: [1.4, 3], carry: [6, 70], health: [40, 220],
    grow: 1 / (4 * 3600), hunger: 100 / (20 * 60), likes: 'Fruit',
    ride: 0.85, tread: [0.5, 1.3], can: { swim: true, dive: false, fly: false }, breath: 40,
    weather: { rain: 0.95, heat: 1.05, thunder: false }, hauls: true,
    radius: 0.6, float: 0.72, steep: 1.25, jump: 7,
  },
  crab: {
    name: 'Boulder Crab', pet: 'Hin', names: ['Hin', 'Pu', 'Kruat', 'Pebble', 'Sai', 'Mo'], build: buildCrablet, rig: CrabletRig, clicks: true, // clicks: it has no voice, only claws
    size: [0.16, 0.94], speed: [5.2, 9], trot: [3.2, 5], swim: [1.2, 2.4], carry: [4, 40], health: [50, 260],
    grow: 1 / (3.5 * 3600), hunger: 100 / (34 * 60), likes: 'Flower',
    ride: 0.5, rides: false, tread: [0.25, 0.8], can: { swim: true, dive: true, fly: false }, breath: 240,
    weather: { rain: 1.1, heat: 0.88, thunder: false },
    limbs: ['left hind leg', 'right hind leg', 'left foreleg', 'right foreleg'], bulk: [[0, 0.95], [0.9, 0.4]],
    radius: 0.8, float: 0.6, steep: 1.3, jump: 5,
  },
};
export const STAGES = [[0.3, 'Newborn'], [0.8, 'Young'], [1, 'Adult'], [Infinity, 'Full-grown']];
