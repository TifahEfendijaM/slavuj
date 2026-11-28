// Stolac (summer): map module (see stolac-world.js for the town).
import { buildStolacWorld, TOWN_Y } from './stolac-world.js';
import * as words from './stolac-words.js';
import { townModule } from './townmod.js';
import { createSummerSparkles } from '../summer-sparkles.js';
import { Vector3 } from 'three';
import art from '../../assets/journal-stolac.webp';

const V = (x, y, z) => new Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export default townModule({
  id: 'stolac', name: 'Stolac', art,
  artAlt: 'Stolac in summer: the Bregava cascading past a stone mill, the old stone town, and the fortress walls of Vidoški grad on the hill, painted in watercolour',
  words, ground: TOWN_Y, bounds: { boundsRadius: 200, ceiling: 100 },
  build: buildStolacWorld,
  particles: (scene) => createSummerSparkles(scene, { count: 120, xSpan: 12, zMin: -10, zMax: 2, waterY: 0.5 }),
  loops: [['bregava-falls', [0, 1, -4], 34, 0.22], ['mill-stream', [-7, 1, -7], 18, 0.14], ['cicadas', [32, TOWN_Y + 2, 30], 50, 0.16]],
  calls: [['sheep-bell', [-64, 20, 68], 50, 0.14, 7, 14]],
  sideOf(f) {
    if (f.z > 60) return Math.PI;
    if (f.z < -10) return 0;
    return Math.PI;
  },
  swimClamp(pos) {
    if (pos.x < -158) pos.x = -158;
    if (pos.x > 158) pos.x = 158;
    if (pos.z < -9.6) pos.z = -9.6;
    if (pos.z > 1.6) pos.z = 1.6;
  },
  waterDrift: (pos, waterY, life) => [0.4 * life, 0],
  text: {
    firstHint: 'fly to the glowing orb beside the waterfall on the Bregava',
    first: 'New orbs have appeared all over Stolac, from the river to the hills. Find them in any order.',
    last: { id: 'stecak', msg: 'Only one orb is left. It is waiting over the great stećak at Radimlja, on the plain to the west.' },
    fleur: 'Something golden is shining above the stećci of Radimlja. Fly through it.',
    awake: 'Stolac has woken up in the summer sun. You can now explore it freely.',
  },
  finale: {
    word: 'vjecnost',
    paints: ['riverbank', 'town', 'hills', 'props', 'passerby', 'smoke', 'fes', 'coffee', 'stap', 'fish'],
    photo: { from: V(20, 10, -22), to: V(-4, 2, 2) },
    P: [[2.5, -122, 18, -46], [5.5, -100, 16, -36], [8.5, -70, 12, -24], [11.5, -40, 8, -14], [14.2, -14, 6, -10], [16.5, 6, 6, -10], [18.8, 20, 10, 10], [21.2, 10, 20, 40], [23.6, 4, 34, 70], [26.5, 2, 46, 90]],
    shots: [
      { t0: 0, t1: 7, from: V(-110, 14, -20), to: V(-118, 12, -28), lookFrom: V(-130, 2, -50), lookTo: V(-100, 4, -30) },
      { t0: 7, t1: 13.4, from: V(-40, 10, -30), to: V(-10, 10, -32), lookFrom: V(-40, 4, -52), lookTo: V(-20, 2, -26) },
      { t0: 13.4, t1: 22, from: V(16, 5, -18), to: V(30, 6, 10), lookFrom: V(0, 1, -4), lookTo: V(-7, 2, -7) },
      { t0: 22, t1: 26, from: V(40, 30, 50), to: V(50, 40, 60), lookFrom: V(0, 34, 110), lookTo: V(0, 34, 112) },
    ],
    cry: 'sheep-bell',
  },
  ambience: {
    water(p) { const d = p.z < -10 ? -10 - p.z : p.z > 2 ? p.z - 2 : 0; return clamp(clamp(1 - d / 30, 0.08, 0.95) * clamp(1 - p.y / 50, 0.2, 1), 0.06, 1); },
    murmur: [[-20, TOWN_Y, -26], [-56, TOWN_Y, 9], [40, TOWN_Y, -50]],
  },
});
