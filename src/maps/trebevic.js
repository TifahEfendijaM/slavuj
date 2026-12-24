// Trebević (winter): map module (see trebevic-world.js for the mountain, the cable car, the track and the city below).
import { buildTrebevicWorld, trackWay, TOWN_Y, VAL_Y, RIVER } from './trebevic-world.js';
import * as words from './trebevic-words.js';
import { townModule } from './townmod.js';
import { createTrebevicSnow } from '../trebevic-snow.js';
import { Vector3 } from 'three';
import art from '../../assets/journal-trebevic.webp';

const V = (x, y, z) => new Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// The cabins of the cable car travel round their loop once the mountain is alive: up the west side, round the great wheel in the upper station,
// down the east side, round the wheel at Bistrik. What the bird feels of each (its body and the arm it hangs by) travels with it; this runs after
// Flight.update, where colliders may move (CLAUDE.md, "Colliders move only outside Flight.update").
function cabins(world, dt, time, alive) {
  const c = world.cable; if (!alive || !c) return;
  c.clock += dt;
  for (const k of c.cabins) {
    const a = c.at(k.d0 + c.v * c.clock);
    k.g.position.set(a.x, a.y, a.z); k.g.rotation.y = a.ry;
    k.body.matrix.makeRotationY(a.ry).scale(V(1.96, 2.24, 2.16)).setPosition(a.x, a.y - 2.57, a.z); k.body.matrixWorld.copy(k.body.matrix); delete k.body.userData._ws;
    k.arm.matrix.makeRotationY(a.ry).scale(V(0.22, 1.5, 0.6)).setPosition(a.x, a.y - 0.75, a.z); k.arm.matrixWorld.copy(k.arm.matrix); delete k.arm.userData._ws;
    world.movers.push({ x: a.x, y: a.y - 3.9, z: a.z, fx: Math.sin(a.ry), fz: Math.cos(a.ry), r: 1.6, h: 3.9, v: c.v });      // (whoever stands in its way hops aside)
  }
}

// The finale's flight: from the lily down into the bobsleigh track and along inside it to the finish, round over the brow past the upper station,
// down beside the cable car to the river, and to the City Hall
const TW = trackWay(), T_END = 13.4, L = TW[TW.length - 1][3];
const P = [
  ...TW.map(([x, y, z, s]) => [2.5 + (T_END - 2.5) * s / L, x, y + 1.55, z]),
  [14.6, -106, 5.4, -15], [15.9, -86, 9.5, -40], [17.3, -46, 11, -55], [18.6, -8, 9.5, -57], [19.9, 12, 1, -84], [21.6, 11, -24, -121], [23.2, 10, -45, -160],
  [24.6, 12, -55, -198], [25.7, 22, -55, -236], [26.5, 36, -51, -250],
];

let snowfall = null;

const town = townModule({
  id: 'trebevic', name: 'Trebević', art,
  artAlt: 'Trebević in winter: the Olympic bobsleigh track winding down through the snowy firs, the cable car, and Sarajevo far below in its valley, painted in watercolour',
  words, ground: TOWN_Y, bounds: { boundsRadius: 280, ceiling: 112 },
  build: buildTrebevicWorld,
  snow: ['hills', 'snow', 'suma', 'jela', 'bor', 'iglu', 'snjegovic', 'grudva'],
  particles: (scene) => { snowfall = createTrebevicSnow(scene); return { show: () => snowfall.show(), update() {} }; },      // (it begins to snow when the mountain wakes; the flakes follow the camera: see update below)
  loops: [['winter-wind', [0, 30, 0], 300, 0.1], ['hearth-fire', [50, 10, 37], 15, 0.12], ['cable-hum', [0, 5, -24], 24, 0.08], ['cable-hum', [0, VAL_Y + 5, -212], 24, 0.07]],
  calls: [['owl-hoot', [-150, 13, 60], 70, 0.14, 12, 22]],
  animate: cabins,
  sideOf(f) { return f.z < -30 ? Math.PI : 0; },      // (what stands on the brow or down in the city is looked at from the mountain's side; the rest from the valley's)
  swimClamp(pos) { pos.z = clamp(pos.z, RIVER.z0 + 1.1, RIVER.z1 - 1.1); pos.x = clamp(pos.x, -236, 236); },
  waterDrift: (pos, waterY, life) => [-0.3 * life, 0],
  text: {
    firstHint: 'fly to the glowing orb beside the cable car station',
    first: 'New orbs have appeared all over Trebević, and down in the city too. Find them in any order.',
    last: { id: 'staza', msg: 'Only one orb is left. It is waiting in the old Olympic bobsleigh track, where it winds through the forest.' },
    fleur: 'Something golden is shining above the bobsleigh track. Fly through it.',
    awake: 'Trebević has woken up: the cabins are running, and it has begun to snow. You can now explore the mountain freely.',
  },
  finale: {
    word: 'olimpijada',
    paints: ['hills', 'snow', 'suma', 'town', 'props', 'passerby', 'smoke', 'pigeon'],
    photo: { from: V(-34, 92, 226), to: V(-66, 0, 66) },
    P,
    shots: [
      { t0: 0, t1: 7.4, from: V(-30, 44, 128), to: V(-36, 30, 96), lookFrom: V(-92, 17, 96), lookTo: V(-112, 12, 62) },      // down into the track, and along it round the great bend
      { t0: 7.4, t1: 13.6, from: V(-12, 27, 62), to: V(-8, 17, 26), lookFrom: V(-66, 11, 44), lookTo: V(-44, 3, 0) },      // its last bends, down to the finish
      { t0: 13.6, t1: 18.8, from: V(-60, 9, -4), to: V(-34, 12, -8), lookFrom: V(-70, 9, -44), lookTo: V(0, 5, -44) },      // out over the brow: the valley opens, the station and its cabins
      { t0: 18.8, t1: 23.4, from: V(34, 8, -52), to: V(40, -24, -118), lookFrom: V(4, -2, -84), lookTo: V(2, -52, -176) },      // down beside the cable car
      { t0: 23.4, t1: 26.5, from: V(-44, -40, -196), to: V(-30, -44, -214), lookFrom: V(14, -56, -246), lookTo: V(34, -54, -262) },      // the river, the bridge and the City Hall
    ],
    cry: 'owl-hoot',
  },
  ambience: { water(p) { return p.y < VAL_Y + 30 && p.z < -200 ? clamp(1 - Math.abs(p.z + 243) / 40, 0.05, 0.6) : 0.04; }, murmur: [[18, 0.4, -28], [50, 9, 44], [50, 20, 100], [0, VAL_Y, -232], [40, VAL_Y, -254]] },
});

// (the snow falls round whoever looks: it needs to know where the camera is, which a town's particles are not told)
const moves = town.update;
town.update = (dt, time, life, ctx) => { moves(dt, time, life, ctx); snowfall?.update(dt, ctx.camera); };

export default town;
