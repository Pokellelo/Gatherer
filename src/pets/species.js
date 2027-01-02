// Every kind of pet. Add one here with its own model and it follows, grows, eats, carries and can be ridden.
// [young, adult] pairs are blended by the pet's growth (0 = newborn, 1 = fully grown).
import { buildArmadillo } from './armadillo.js';
import { buildHornbill } from './hornbill.js';
import { BirdRig } from './birdrig.js';

export const SPECIES = {
  armadillo: {
    name: 'Leafback Armadillo', pet: 'Nim', build: buildArmadillo,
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
    name: 'Lantern Hornbill', pet: 'Tong', build: buildHornbill, rig: BirdRig, hatch: 0.04,
    size: [0.42, 1], speed: [7.5, 13.5], foot: [4.2, 4.9], trot: [2.2, 3.2], swim: [0.8, 1.4], carry: [2, 14], health: [22, 90],
    grow: 1 / (2 * 3600), hunger: 100 / (22 * 60), likes: 'Fruit',
    ride: 0.5, rides: false, // with rides: false, ride is the growth from which it wears its little bags
    fledge: 0.2, // growth from which it can fly
    tread: [0.16, 0.5], can: { swim: false, dive: false, fly: true }, breath: 20,
    weather: { rain: 0.9, heat: 1, thunder: true },
    limbs: ['left leg', 'right leg', 'left wing', 'right wing'], bulk: [[0.3, 0.2], [0, 0.3], [-0.35, 0.16]],
    radius: 0.3, float: 0.3, steep: 1.25, jump: 5,
  },
};
export const STAGES = [[0.3, 'Newborn'], [0.8, 'Young'], [1, 'Adult'], [Infinity, 'Full-grown']];
