// Peručica (autumn): map module (see perucica-world.js for the valley, the forest and the waterfall).
import { buildPerucicaWorld, TOWN_Y, R0, R1, WY, POOL, STREAM, FALL } from './perucica-world.js';
import * as words from './perucica-words.js';
import { townModule } from './townmod.js';
import { createAutumnLeaves } from '../autumn-leaves.js';
import { Vector3 } from 'three';
import art from '../../assets/journal-perucica.webp';

const V = (x, y, z) => new Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export default townModule({
  id: 'perucica', name: 'Peručica', art,
  artAlt: 'Peručica in autumn: the primeval forest of golden beeches and dark firs, the Skakavac waterfall leaping from its cliff, and Maglić with the first snow, painted in watercolour',
  words, ground: TOWN_Y, bounds: { boundsRadius: 230, ceiling: 110 },
  build: buildPerucicaWorld,
  particles: (scene, world) => createAutumnLeaves(scene, { emitters: world.leafEmitters, groundY: () => TOWN_Y, count: 260 }),
  loops: [['sutjeska', [0, WY, (R0 + R1) / 2], 60, 0.16], ['skakavac', [FALL.x, TOWN_Y + 6, FALL.z], 60, 0.2], ['campfire', [56, TOWN_Y + 0.5, 101], 12, 0.12]],
  calls: [['eagle-cry', [10, 48, -40], 120, 0.12, 14, 28]],
  sideOf(f) {
    if (f.z > R1) return Math.PI;
    return 0;
  },
  swimClamp(pos) {
    if (pos.z < -52) {      // the plunge pool
      const dx = pos.x - POOL.x, dz = pos.z - POOL.z, d = Math.hypot(dx, dz), m = POOL.r * 0.85;
      if (d > m) { pos.x = POOL.x + dx / d * m; pos.z = POOL.z + dz / d * m; }
      return;
    }
    if (pos.z < R0 - 0.6) { pos.x = clamp(pos.x, STREAM.x - STREAM.w / 2 + 0.3, STREAM.x + STREAM.w / 2 - 0.3); return; }      // the stream down the gorge
    if (pos.x < -228) pos.x = -228;
    if (pos.x > 228) pos.x = 228;
    pos.z = clamp(pos.z, R0 + 0.6, R1 - 0.6);
  },
  waterDrift: (pos, waterY, life) => (pos.z < -52 ? [0, 0] : pos.z < R0 - 0.6 ? [0, 0.3 * life] : [0.4 * life, 0]),
  text: {
    firstHint: 'fly to the glowing orb over the Sutjeska',
    first: 'New orbs have appeared all over Peručica, from the river to the waterfall. Find them in any order.',
    last: { id: 'prasuma', msg: 'Only one orb is left. It is waiting deep in the primeval forest, among the giant trees.' },
    fleur: 'Something golden is shining above the giant trees. Fly through it.',
    awake: 'Peručica has woken up in the autumn sun. You can now explore it freely.',
  },
  finale: {
    word: 'divljina',
    paints: ['riverbank', 'town', 'hills', 'props', 'passerby', 'smoke', 'fes', 'coffee', 'fish'],
    photo: { from: V(30, 30, 90), to: V(-20, 10, -30) },
    P: [[2.5, 0, 50, -40], [5.5, -20, 40, -50], [8.5, -50, 34, -56], [11.5, -76, 30, -50], [14.2, -86, 22, -36], [16.5, -80, 16, -10], [18.8, -60, 12, 20], [21.2, -34, 10, 46], [23.6, -10, 10, 70], [26.5, 0, 12, 96]],
    shots: [
      { t0: 0, t1: 7, from: V(30, 40, 10), to: V(20, 36, 20), lookFrom: V(0, 40, -40), lookTo: V(-20, 14, -40) },
      { t0: 7, t1: 13.4, from: V(-60, 30, -20), to: V(-70, 26, -10), lookFrom: V(FALL.x, 30, FALL.z), lookTo: V(FALL.x, 6, POOL.z) },
      { t0: 13.4, t1: 22, from: V(-50, 10, 30), to: V(-10, 10, 40), lookFrom: V(-70, 3, 20), lookTo: V(-30, 2, R0) },
      { t0: 22, t1: 26, from: V(-20, 14, 140), to: V(-30, 16, 150), lookFrom: V(0, 8, 120), lookTo: V(0, 30, -120) },
    ],
    cry: 'eagle-cry',
  },
  ambience: {
    water(p) { const d = p.z > R1 ? p.z - R1 : p.z > R0 ? 0 : Math.min(R0 - p.z, Math.abs(p.x - STREAM.x) + 6); return clamp(clamp(1 - d / 40, 0.08, 0.95) * clamp(1 - p.y / 60, 0.2, 1), 0.06, 1); },
    murmur: [[-26, TOWN_Y, 44], [58, TOWN_Y, 100]],
  },
});
