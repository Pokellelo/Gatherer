// Every kind of pet. Add one here with its own model and it follows, grows, eats, carries and can be ridden.
// [young, adult] pairs are blended by the pet's growth (0 = newborn, 1 = fully grown).
import { buildArmadillo } from './armadillo.js';

export const SPECIES = {
  armadillo: {
    name: 'Leafback Armadillo', pet: 'Nim', build: buildArmadillo,
    size: [0.34, 1], speed: [5.5, 12.5], trot: [3.6, 6.4], swim: [1.6, 3.6], carry: [6, 60], health: [30, 160],
    grow: 1 / (3 * 3600), // growth per second of play when well fed: newborn to full size in three hours, sooner with expeditions
    hunger: 100 / (26 * 60), // food lost per second at rest: a full belly lasts about 26 minutes
    likes: 'Mushroom', // favourite food counts half again
    ride: 0.8, // growth needed before it can be ridden
    hauls: true, // broad enough to have one big find (an egg, a scale) strapped onto its back. Leave it out for pets that are not
    radius: 0.55, float: 0.62, steep: 1.25, jump: 7.4,
  },
};
export const STAGES = [[0.3, 'Newborn'], [0.8, 'Young'], [1, 'Adult'], [Infinity, 'Full-grown']];
