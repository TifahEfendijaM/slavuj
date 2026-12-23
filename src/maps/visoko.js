// Visoko (spring): map module (see visoko-world.js for the town).
import { buildVisokoWorld, TOWN_Y } from './visoko-world.js';
import * as words from './visoko-words.js';
import { townModule } from './townmod.js';
import { createSpringPetals } from '../spring-petals.js';
import { Vector3 } from 'three';
import art from '../../assets/journal-visoko.webp';

const V = (x, y, z) => new Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export default townModule({
  id: 'visoko', name: 'Visoko', art,
  artAlt: 'Visoko in spring: the pyramid-shaped hill of Visočica above the town and the Bosna, cherry trees in blossom, painted in watercolour',
  words, ground: TOWN_Y, bounds: { boundsRadius: 215, ceiling: 112 },
  build: buildVisokoWorld,
  particles: (scene, world) => createSpringPetals(scene, { emitters: world.petalEmitters, groundY: () => TOWN_Y, count: 200 }),
  loops: [['bosna-river', [0, 1, 32], 50, 0.18]],
  calls: [['blackbird', [-20, TOWN_Y + 2, 124], 40, 0.16, 7, 14], ['frog', [-60, 0.5, 41.6], 24, 0.14, 6, 12], ['monastery-bell', [56, TOWN_Y + 17, 97], 90, 0.16, 30, 50]],
  sideOf(f) {
    if (f.z < 20) return 0;
    if (f.x < -80 && f.z > 50 && f.z < 130) return Math.PI / 2;
    return Math.PI;
  },
  swimClamp(pos) {
    if (pos.x < -215) pos.x = -215;
    if (pos.x > 215) pos.x = 215;
    if (pos.z < 20.4) pos.z = 20.4;
    if (pos.z > 43.6) {      // only up the Fojnica
      if (pos.x < 22.4) pos.x = 22.4;
      if (pos.x > 37.6) pos.x = 37.6;
      if (pos.z > 220) pos.z = 220;
    }
  },
  waterDrift: (pos, waterY, life) => (pos.z > 44 ? [0, -0.35 * life] : [0.36 * life, 0]),
  text: {
    firstHint: 'fly to the glowing orb on the footbridge over the Fojnica',
    first: 'New orbs have appeared all over Visoko, from the tunnels to the hill. Find them in any order.',
    last: { id: 'piramida', msg: 'Only one orb is left. It is waiting on the very top of Visočica, the pyramid hill.' },
    fleur: 'Something golden is shining above the top of the pyramid. Fly through it.',
    awake: 'Visoko has woken up in the spring sun. You can now explore it freely.',
  },
  finale: {
    word: 'tajna',
    paints: ['riverbank', 'rijeke', 'posjetioci', 'dvogled', 'iskop', 'town', 'hills', 'props', 'passerby', 'smoke', 'fes', 'coffee', 'photo', 'fish'],
    photo: { from: V(40, 20, 70), to: V(0, 30, -110) },
    P: [[2.5, 6, 86, -112], [5.5, 12, 70, -90], [8.5, 16, 48, -66], [11.5, 20, 26, -40], [14.2, 24, 12, -10], [16.5, 28, 8, 24], [18.8, 24, 10, 52], [21.2, 6, 12, 74], [23.6, -30, 14, 80], [26.5, -60, 16, 84]],
    shots: [
      { t0: 0, t1: 7, from: V(30, 92, -90), to: V(40, 84, -70), lookFrom: V(0, 74, -120), lookTo: V(0, 20, 40) },
      { t0: 7, t1: 13.4, from: V(60, 30, 0), to: V(50, 22, 20), lookFrom: V(0, 40, -100), lookTo: V(24, 2, -50) },
      // the two rivers meet below, the footbridge, the shops, behind them the pyramid and the rainbow; then round to the mosque and the stalls
      { t0: 13.4, t1: 22, from: V(46, 13.5, 82), to: V(41, 14, 98), lookFrom: V(-4, 11, 20), lookTo: V(-24, 6, 80) },
      // at the end the whole of it: the labyrinth, the town, the Bosna, the pyramid and the rainbow
      { t0: 22, t1: 26, from: V(-62, 21, 122), to: V(-76, 26, 116), lookFrom: V(-12, 16, 10), lookTo: V(-8, 24, -40) },
    ],
    cry: 'monastery-bell',
  },
  ambience: {
    water(p) { const d = p.z > 44 ? Math.max(0, Math.min(Math.abs(p.x - 30) - 8, p.z - 44)) : p.z < 20 ? 20 - p.z : 0; return clamp(clamp(1 - d / 40, 0.08, 0.95) * clamp(1 - p.y / 60, 0.2, 1), 0.06, 1); },
    murmur: [[-20, TOWN_Y, 76], [-40, TOWN_Y, -30], [4, TOWN_Y, 54]],
  },
});
