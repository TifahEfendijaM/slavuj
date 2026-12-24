// Vrelo Bosne (autumn): map module (see vrelobosne-world.js for the park, the avenue and the river).
import { buildVreloBosneWorld, GY, AZ, surface, FLIGHT, SHOTS } from './vrelobosne-world.js';
import { field, below } from './vrelobosne-water.js';
import * as words from './vrelobosne-words.js';
import { townModule } from './townmod.js';
import { createAutumnLeaves } from '../autumn-leaves.js';
import { tag } from '../paper.js';
import { Vector3 } from 'three';
import art from '../../assets/journal-vrelobosne.webp';

const V = (x, y, z) => new Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _s = new Vector3();
let driver = null, lift = 0;

// Where the fijaker is `s` metres along its round: its back axle and its horse both keep to the line, so it goes round the bends as a cart does
function placeRig(r, s) {
  const u = (x) => (((x / r.len) % 1) + 1) % 1; r.path.getPointAt(u(s - 0.98), _a); r.path.getPointAt(u(s + 3.25), _b);
  _d.subVectors(_b, _a).setY(0).normalize(); r.g.position.set(_a.x + _d.x * 0.98, r.home.y, _a.z + _d.z * 0.98); r.g.rotation.y = Math.atan2(_d.x, _d.z);
}
// the swans glide round their waters, the mist lifts, and the fijaker drives its round with the horse at a trot
function animate(world, dt, time, alive) {
  const r = world.rig;
  if (!r.ready) { r.ready = true; r.path.arcLengthDivisions = 900; r.path.updateArcLengths(); r.len = r.path.getLength(); r.s = 6; r.v = 0; r.stride = 0; }
  if (!alive) return;
  for (const s of world.swans) {
    const sn0 = Math.sin(s.a), cs0 = Math.cos(s.a); s.a += s.dir * s.v * dt / Math.hypot(sn0 * s.rx, cs0 * s.rz);
    const sn = Math.sin(s.a), cs = Math.cos(s.a); s.g.position.set(s.cx + cs * s.rx, s.y + Math.sin(time * 1.3 + s.cx) * 0.012, s.cz + sn * s.rz); s.g.rotation.y = Math.atan2(-sn * s.rx * s.dir, cs * s.rz * s.dir);
  }
  // the carriage: at a trot along the avenue, at a walk round the two ends
  if (!r.awake) { r.awake = true; for (const c of r.blocks) c.userData.wall = true; }      // (once it drives it is a wall for the bird, not a perch)
  const x = r.g.position.x, want = x < 17 || x > 164 ? 1.25 : 2.7; r.v += (want - r.v) * Math.min(1, dt * 0.8); r.s += r.v * dt; placeRig(r, r.s);
  const ry = r.g.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry), p = r.g.position, trot = clamp((r.v - 1.2) / 1.3, 0, 1);
  r.stride += r.v * dt * (Math.PI * 2) / (1.5 + 0.8 * trot);
  r.hLegs.forEach((g, i) => { const ph = r.stride + (i === 0 || i === 3 ? 0 : Math.PI), sw = Math.sin(ph); g.rotation.x = -sw * (0.3 + 0.14 * trot); g.position.y = (0.98 * r.HS) + Math.max(0, Math.cos(ph)) * 0.035 * (i < 2 ? 1 : 0.7); });
  r.hBody.position.y = Math.abs(Math.sin(r.stride)) * (0.012 + 0.024 * trot); r.hNeck.rotation.x = Math.sin(r.stride * 2 + 0.6) * (0.02 + 0.03 * trot) + 0.04 * Math.sin(time * 0.5);
  for (const w of r.wheels) w.g.rotation.x += r.v * dt / w.r;
  const [car, hor] = r.blocks;
  car.matrix.makeRotationY(ry).scale(_s.set(1.5, 2.3, 3.3)).setPosition(p.x, p.y + 1.17, p.z); car.matrixWorld.copy(car.matrix); delete car.userData._ws;
  hor.matrix.makeRotationY(ry).scale(_s.set(0.8, 2.0, 2.5)).setPosition(p.x + fx * 3.3, p.y + 1.02, p.z + fz * 3.3); hor.matrixWorld.copy(hor.matrix); delete hor.userData._ws;
  for (const off of [-0.8, 1.2, 3.4]) world.movers.push({ x: p.x + fx * off, y: p.y, z: p.z + fz * off, fx, fz, r: 1.3, h: 2.6, v: r.v });      // (a bird that stands in its way hops aside)
  if (driver) { driver.root.position.set(p.x + fx * 1.02, p.y + 1.3, p.z + fz * 1.02); driver.root.rotation.y = ry; }
  // the morning mist over the river thins and rises
  const m = tag('magla').mesh;
  if (m && lift < 1) { lift = Math.min(1, lift + dt / 16); const e = ease(lift); m.position.y = 9 * e; m.scale.y = 1 - 0.94 * e; m.visible = lift < 1; }
}

const town = townModule({
  id: 'vrelobosne', name: 'Vrelo Bosne', art,
  artAlt: 'Vrelo Bosne in autumn: swans on the emerald lake under golden trees, a wooden footbridge to the island, Igman behind, painted in watercolour',
  words, ground: GY, bounds: { boundsRadius: 236, ceiling: 96 },
  build: (scene) => { driver = null; lift = 0; return buildVreloBosneWorld(scene); },
  particles: (scene, world) => createAutumnLeaves(scene, { emitters: world.leafEmitters, groundY: surface, count: 300 }),
  loops: [['buna-spring', [-90, 1, -57], 46, 0.2], ['brook', [-40, 0.6, -46], 24, 0.16], ['mill-stream', [-40, 0, 4], 26, 0.16], ['park-fountain', [186, 1.5, AZ], 26, 0.16], ['avenue-birds', [96, 8, AZ], 100, 0.12]],
  calls: [['duck-quack', [-134, 0.4, 0], 46, 0.14, 9, 20], ['horse-neigh', [90, 1.6, AZ], 110, 0.12, 24, 44]],
  animate,
  sideOf: () => 0,
  // (the banks themselves hold the bird: the water ends at them. Below the weir the young river carries it gently along)
  waterDrift: (pos, wy, life) => (below(pos.x, pos.z) && field(pos.x, pos.z) < 0 ? [0.2 * life, pos.x < -10 ? 0.22 * life : 0.05 * life] : [0, 0]),
  text: {
    firstHint: 'fly along the avenue to the glowing orb under the plane trees',
    first: 'New orbs have appeared all over Vrelo Bosne, from the avenue to the springs. Find them in any order.',
    last: { id: 'vrelo', msg: 'Only one orb is left. It is waiting where the water wells up from under the mountain.' },
    fleur: 'Something golden is shining above the lake. Fly through it.',
    awake: 'Vrelo Bosne has woken up in the autumn sun. You can now explore it freely.',
  },
  finale: {
    word: 'izlet',
    paints: ['park', 'hills', 'props', 'passerby', 'town', 'bike', 'kukuruz', 'dzezva', 'coffee', 'fish', 'gitara', 'novine'],
    photo: { from: V(-49, 8, 13), to: V(-88, 3, -16) },
    P: FLIGHT,
    shots: SHOTS.map(([t0, t1, from, to, lookFrom, lookTo]) => ({ t0, t1, from: V(...from), to: V(...to), lookFrom: V(...lookFrom), lookTo: V(...lookTo) })),
    cry: 'horse-neigh',
  },
  ambience: {
    water(p) { const d = Math.max(0, field(p.x, p.z)); return clamp(clamp(1 - d / 40, 0.08, 0.95) * clamp(1 - p.y / 60, 0.2, 1), 0.06, 1); },
    murmur: [[-66, GY, 22], [20, GY, AZ], [186, GY, 40]],
  },
});

const moves = town.update;
town.update = (dt, time, life, ctx) => { if (!driver && ctx.people) driver = ctx.people.list.find((p) => p.o.tag === 'kocijas') || null; moves(dt, time, life, ctx); };

export default town;
