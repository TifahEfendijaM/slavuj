// Bijambare (spring): map module (see bijambare-world.js for the plateau and the cave).
import { buildBijambareWorld, TOWN_Y, LAKE, BROOK, POOL, inCave } from './bijambare-world.js';
import * as words from './bijambare-words.js';
import { townModule } from './townmod.js';
import { createSummerMotes } from '../summer-motes.js';
import { Vector3 } from 'three';
import art from '../../assets/journal-bijambare.webp';

const V = (x, y, z) => new Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

const town = townModule({
  id: 'bijambare', name: 'Bijambare', art,
  artAlt: 'Bijambare in spring: the grey limestone cliff with the dark mouth of the cave, the plateau of meadows and spruce, a little lake and grazing horses, painted in watercolour',
  words, ground: TOWN_Y, bounds: { boundsRadius: 220, ceiling: 100 },
  build: buildBijambareWorld,
  particles: (scene) => createSummerMotes(scene, { emitters: [{ x: 0, y: TOWN_Y + 1.5, z: 110, r: 16 }, { x: 28, y: TOWN_Y + 1, z: -24, r: 6 }, { x: LAKE.x, y: TOWN_Y + 1.2, z: LAKE.z, r: 14 }], groundY: () => TOWN_Y, count: 140 }),
  loops: [['brook', [-30, TOWN_Y, BROOK.z], 30, 0.12]],
  calls: [['spring-bird', [20, TOWN_Y + 4, 100], 60, 0.14, 8, 16], ['blackbird', [-60, TOWN_Y + 4, 40], 50, 0.12, 9, 18], ['horse-neigh', [62, TOWN_Y + 1, 88], 60, 0.1, 22, 40]],
  sideOf(f) {
    if (inCave(f.x, f.z)) return f.x < -30 ? Math.PI / 2 : 0;
    return 0;
  },
  swimClamp(pos) {
    if (pos.z < -90) { const cx = (POOL.x0 + POOL.x1) / 2, cz = (POOL.z0 + POOL.z1) / 2, d = Math.hypot((pos.x - cx) / 4.7, (pos.z - cz) / 5.7); if (d > 1) { pos.x = cx + (pos.x - cx) / d; pos.z = cz + (pos.z - cz) / d; } return; }
    const dx = (pos.x - LAKE.x) / LAKE.rx, dz = (pos.z - LAKE.z) / LAKE.rz;
    if (pos.x < LAKE.x - LAKE.rx + 1 && Math.abs(pos.z - BROOK.z) < 4) { pos.x = clamp(pos.x, BROOK.x0 + 0.4, BROOK.x1); pos.z = clamp(pos.z, BROOK.z - BROOK.w / 2 + 0.3, BROOK.z + BROOK.w / 2 - 0.3); return; }
    const d = Math.hypot(dx, dz); if (d > 0.95) { pos.x = LAKE.x + dx / d * 0.95 * LAKE.rx; pos.z = LAKE.z + dz / d * 0.95 * LAKE.rz; }
  },
  waterDrift: (pos, waterY, life) => (pos.x < LAKE.x - LAKE.rx + 1 && Math.abs(pos.z - BROOK.z) < 2 ? [0.3 * life, 0] : [0, 0]),
  text: {
    firstHint: 'fly to the glowing orb over the little lake',
    first: 'New orbs have appeared all over Bijambare, on the plateau and deep inside the cave. Find them in any order.',
    last: { id: 'pecina', msg: 'Only one orb is left. It is waiting in the farthest chamber of the cave, by its little lake.' },
    fleur: 'Something golden is shining above the cliff. Fly through it.',
    awake: 'Bijambare has woken up in the spring sun. You can now explore it freely.',
  },
  finale: {
    word: 'otkrice',
    paints: ['riverbank', 'town', 'hills', 'props', 'passerby', 'smoke', 'fes', 'coffee', 'photo', 'fish', 'uze', 'grupa'],
    photo: { from: V(36, 16, 50), to: V(0, 8, -40) },
    P: [[2.5, 0, 34, -50], [5.5, 0, 22, -36], [8.5, 0, 12, -20], [11.5, 10, 8, 0], [14.2, 24, 6, 18], [16.5, 36, 6, 30], [18.8, 46, 8, 50], [21.2, 50, 10, 74], [23.6, 30, 12, 96], [26.5, 4, 14, 110]],
    shots: [
      { t0: 0, t1: 7, from: V(-30, 30, 10), to: V(-36, 26, 20), lookFrom: V(0, 34, -50), lookTo: V(0, 8, -40) },
      { t0: 7, t1: 13.4, from: V(-20, 10, 20), to: V(-10, 8, 44), lookFrom: V(0, 4, -20), lookTo: V(LAKE.x, 2, LAKE.z) },
      { t0: 13.4, t1: 17.8, from: V(24, 7, 58), to: V(38, 8.5, 61), lookFrom: V(LAKE.x, 2, LAKE.z), lookTo: V(LAKE.x, 2, LAKE.z - 4) },
      { t0: 17.8, t1: 22, from: V(53, 4.6, 74.5), to: V(59, 5.2, 73.5), lookFrom: V(60.5, TOWN_Y + 1.0, 86), lookTo: V(63, TOWN_Y + 1.0, 87) },
      { t0: 22, t1: 26, from: V(20, 16, 140), to: V(10, 18, 150), lookFrom: V(0, 3, 110), lookTo: V(-56, 6, 70) },
    ],
    cry: 'spring-bird',
  },
  ambience: {
    water(p) { if (inCave(p.x, p.z)) return 0.06; const d = Math.min(Math.hypot((p.x - LAKE.x) / LAKE.rx, (p.z - LAKE.z) / LAKE.rz) * 14 - 14, p.x < LAKE.x ? Math.abs(p.z - BROOK.z) : 99); return clamp(clamp(1 - d / 30, 0.06, 0.6) * clamp(1 - p.y / 50, 0.2, 1), 0.05, 0.6); },
    murmur: [[-34, TOWN_Y, 80], [-4, TOWN_Y, -34]],
  },
});

// the guide gets his lantern and the caver the lamp on his helmet as soon as they are there (drawn with the town: bijambare-world.js)
const { update } = town;
town.update = (dt, time, life, ctx) => {
  const { dress } = ctx.world, who = (tag) => ctx.people?.list?.find((p) => p.o.tag === tag), guide = dress && who('vodic'), caver = dress && who('speleolog');
  if (guide && caver) { guide.arms[0].hand.add(dress.lantern); caver.head.add(dress.lamp); ctx.world.dress = null; }
  update(dt, time, life, ctx);
};

export default town;
