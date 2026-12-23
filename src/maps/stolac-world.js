// Stolac (summer): the little Bregava running through the town (flowing east, +x) down stepped cascades, with a
// stone mill and its chute, a weir, a deep pool and a little arched bridge; the old town on the north bank (the
// Emperor's Mosque, the čaršija's stone shops with wooden shutters, the walled Begovina, stone stairs, a fountain,
// a garden); painters on the south bank; olive terraces and the long fortress of Vidoški grad on the hill to the
// south; the Illyrian walls of Daorson on a hill to the east; and the stećci of Radimlja on the plain to the west.
import { town, THREE, PAT, V, G, PAL, mat4, hipRoofGeo, gableRoofGeo, archBayGeo } from './townkit.js';
import * as small from './small.js';
import { rng, tag } from '../paper.js';
import { beast, moving } from '../fauna.js';

export const TOWN_Y = 2.0;
const R0 = -10, R1 = 2;                  // the Bregava between these z
const SEG = [[-160, -40, 1.2], [-40, 0, 0.8], [0, 40, -0.2], [40, 160, -0.6]];      // its stepped reaches: x from, x to, water level (the step at the mill is the high one: a waterfall must look like one)
export const waterAt = (x) => (SEG.find(([a, c]) => x >= a && x < c) || SEG[3])[2];
const HC = [0, 110], HR = [100, 42, 56];      // Vidoški grad's hill: centre (x, z) and radii (x, height, z)
export const hillY = (x, z) => -2.5 + HR[1] * Math.sqrt(Math.max(0, 1 - ((x - HC[0]) / HR[0]) ** 2 - ((z - HC[1]) / HR[2]) ** 2));
export const gy = (x, z) => Math.max(TOWN_Y, hillY(x, z));      // the ground or the hill, whichever is higher
const DC = [150, -60], DR = [45, 30, 40];     // Daorson's hill
const HEMI_HI = new THREE.SphereGeometry(1, 56, 28, 0, Math.PI * 2, 0, Math.PI / 2);      // (fine enough that hillY() matches the surface)
const SLABROOF = { col: PAL.SLAB[0], bleed: PAL.SLAB[1], pat: PAT.roof, ps: 1.5 };
// a thin round stick from p to q (a leg, a feeler, a handle)
const stick = (p, q, r) => { const a = V(...p), d = V(...q).sub(a), L = d.length(); return new THREE.Matrix4().compose(a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)), V(r, L, r)); };
// a lizard on its four bent legs, in metres (its head towards +z, its long tail winding behind it): one piece, because it moves
// carved figures of a stećak, drawn as (to the right, up) with their feet at 0
const carve = (list, ry) => { const s = new THREE.Shape(); list.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).rotateY(ry); };
const STAG = [[-0.46, 0], [-0.39, 0], [-0.39, 0.27], [-0.32, 0.42], [-0.26, 0.25], [-0.31, 0.02], [-0.24, 0.0], [-0.18, 0.26], [-0.16, 0.46], [0.12, 0.45], [0.13, 0.24], [0.09, 0], [0.16, 0], [0.2, 0.25], [0.24, 0.44], [0.33, 0.36], [0.27, 0.16], [0.33, 0.12], [0.42, 0.36], [0.36, 0.54], [0.45, 0.76], [0.52, 0.9], [0.68, 0.86], [0.71, 0.93], [0.56, 1.03], [0.55, 1.12], [0.68, 1.2], [0.76, 1.36], [0.69, 1.34], [0.63, 1.24], [0.6, 1.42], [0.54, 1.42], [0.54, 1.22], [0.45, 1.42], [0.39, 1.4], [0.46, 1.2], [0.46, 1.08], [0.34, 1.1], [0.42, 1.0], [0.32, 0.82], [0.2, 0.71], [-0.3, 0.73], [-0.45, 0.68], [-0.55, 0.62], [-0.49, 0.54], [-0.45, 0.32]];
const KNIGHT = [[-0.26, 0], [-0.06, 0], [-0.05, 0.44], [0.05, 0.44], [0.06, 0], [0.26, 0], [0.18, 0.06], [0.17, 0.44], [0.25, 0.46], [0.17, 0.82], [0.18, 1.0], [0.3, 0.9], [0.4, 0.8], [0.46, 0.86], [0.4, 1.02], [0.24, 1.18], [0.08, 1.21], [0.07, 1.27], [0.14, 1.34], [0.15, 1.44], [0.21, 1.44], [0.2, 1.5], [0.15, 1.52], [0.1, 1.68], [0, 1.82], [-0.1, 1.68], [-0.15, 1.52], [-0.2, 1.5], [-0.21, 1.44], [-0.15, 1.44], [-0.14, 1.34], [-0.07, 1.27], [-0.08, 1.21], [-0.2, 1.2], [-0.34, 1.38], [-0.33, 1.52], [-0.22, 1.66], [-0.27, 1.7], [-0.33, 1.64], [-0.29, 1.86], [-0.35, 1.88], [-0.39, 1.69], [-0.41, 1.9], [-0.47, 1.9], [-0.46, 1.69], [-0.53, 1.86], [-0.59, 1.83], [-0.52, 1.6], [-0.46, 1.5], [-0.46, 1.33], [-0.17, 0.98], [-0.17, 0.82], [-0.25, 0.46], [-0.17, 0.44], [-0.18, 0.06]];

export function buildStolacWorld(scene) {
  const k = town(scene, {
    seed: 1444, sun: [-0.3, 0.72, 0.6], water: [1, 0],
    light: { glow: [1.0, 0.92, 0.7], tint: [1.06, 1.0, 0.9] }, sky: ['#a8d4ee', '#62a8d4'],
  });
  const { A, box, rr, R, orb, people, smoke, house, tree, b } = k;
  const { WHITE, STONE, WOOD_D, WOOD_W } = PAL;
  const SW = ['#d8d0bd', '#a9a08b'];      // the pale Herzegovinian stone
  const BANK_M = { tag: 'riverbank', col: '#a8a868', bleed: '#7c7c44', pat: PAT.grass };
  const EMB_M = { tag: 'riverbank', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.65 };
  k.bigTags('carsija', 'utvrda', 'nekropola', 'gradina', 'stecak', 'maslina', 'kamen');
  k.lateTags('kapci', 'puskarnica', 'reljef', 'kupina');
  for (const t of ['gradina', 'stecak', 'maslina']) tag(t).holdRest = 0;      // (their first picture shows all of it: nothing to wait for)
  const animals = [];

  // ==================== TERRAIN AND THE BREGAVA ====================
  box(1500, 4, 1500, 0, -4.2, 0, { tag: 'hills', col: '#a8a46c', bleed: '#7c7846', pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)
  box(440, 6, 200, 0, TOWN_Y - 3, R0 - 100, BANK_M);
  box(440, 6, 200, 0, TOWN_Y - 3, R1 + 100, BANK_M);
  b.object(() => { for (const z of [R0 - 0.45, R1 + 0.45]) box(440, TOWN_Y + 1.6, 0.9, 0, TOWN_Y / 2 - 0.8, z, EMB_M); });
  for (const [x0, x1, wy] of SEG) {
    box(x1 - x0, 2, R1 - R0 + 1, (x0 + x1) / 2, wy - 1.4, (R0 + R1) / 2, { tag: 'riverbank', col: '#3f6a5c', bleed: '#2a4a3e', ink: false });
    if (x0 === 0) {      // the deep pool ('vir') under the main waterfall
      box(10, 0.12, R1 - R0 + 0.4, 5, wy - 0.06, (R0 + R1) / 2, { tag: 'vir', col: '#1f8a7a', bleed: '#11605a', pat: PAT.water, hatch: 0, water: true, ink: false });
      box(30, 0.12, R1 - R0 + 0.4, 25, wy - 0.06, (R0 + R1) / 2, { tag: 'riverbank', col: '#3fa894', bleed: '#25786a', pat: PAT.water, hatch: 0, water: true, ink: false });
    } else box(x1 - x0, 0.12, R1 - R0 + 0.4, (x0 + x1) / 2, wy - 0.06, (R0 + R1) / 2, { tag: 'riverbank', col: '#3fa894', bleed: '#25786a', pat: PAT.water, hatch: 0, water: true, ink: false });
  }
  // the weir ('brana') at the first step, the waterfalls ('slap') at the next two
  b.object(() => {
    box(1.4, 1.8, R1 - R0, -40, 1.25 - 0.9, (R0 + R1) / 2, { tag: 'brana', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.9 });
    for (let i = 0; i < 6; i++) A(G.ICO0, -38.4, 0.85, R0 + 1 + i * 2, { tag: 'brana', col: '#bdb5a2', bleed: '#8f8775' }, rr(0, 6), 0, 0, [0.7, 0.4, 0.8]);
  });
  b.object(() => {
    for (const [sx, top, low] of [[0, 0.8, -0.2], [40, -0.2, -0.6]]) {
      box(0.5, top - low + 0.1, R1 - R0, sx, (top + low) / 2, (R0 + R1) / 2, { tag: 'slap', col: '#e6f4f2', bleed: '#9ed0c8', pat: PAT.fall, hatch: 0, ink: false, solid: false });
      for (let i = 0; i < 7; i++) A(G.ICO, sx + 1.0, low + 0.01, R0 + 0.8 + i * 1.75, { tag: 'slap', col: '#fbfbf6', bleed: '#d9e4e2', hatch: 0.2, solid: false, sway: 10.06 }, rr(0, 3), 0, 0, [rr(0.9, 1.4) * 0.6, 0.09, rr(0.7, 1.1)]);
      box(0.7, top + 1.6, R1 - R0, sx - 0.4, (top + 1.6) / 2 - 1.57, (R0 + R1) / 2, { tag: 'riverbank', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.9 });
    }
  });
  // the mill ('mlinica') standing in the river above the falls, its chute ('zlijeb') bringing it water
  b.object(() => {
    const ML = { tag: 'mlinica', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.7 };
    for (const [px, pz] of [[-9.6, -9.4], [-4.4, -9.4], [-9.6, -5.2], [-4.4, -5.2]]) box(0.8, 1.6, 0.8, px, 0.0, pz, ML);
    box(6.2, 0.4, 5.2, -7, 0.95, -7.2, ML);
    box(5.6, 2.8, 4.6, -7, 2.55, -7.2, ML);
    A(hipRoofGeo(6.6, 5.6, 1.8), -7, 3.95, -7.2, { tag: 'mlinica', ...SLABROOF });
    box(3.0, 0.4, 1.9, -11.2, 1.8, -9.35, ML);      // a little stone walk from the bank to its door
    box(0.16, 1.62, 0.9, -9.84, 2.82, -8.85, { tag: 'mlinica', col: '#4a3120', bleed: '#2e1d12', pat: PAT.planks, ps: 4, solid: false });
    box(0.2, 0.18, 1.2, -9.86, 3.7, -8.85, { tag: 'mlinica', col: '#e3dccb', bleed: '#bbb29e', solid: false });
    for (const [x, z, w, d] of [[-5.9, -9.54, 0.8, 0.14], [-8.1, -9.54, 0.8, 0.14], [-4.16, -8.2, 0.14, 0.8], [-4.16, -6.2, 0.14, 0.8]]) {      // small windows, a stone sill under each
      box(w, 0.9, d, x, 2.95, z, { tag: 'mlinica', col: '#3a3029', bleed: '#231c17', solid: false });
      box(w + (w > d ? 0.3 : 0.1), 0.12, d + (d > w ? 0.3 : 0.1), x, 2.44, z, { tag: 'mlinica', col: '#e3dccb', bleed: '#bbb29e', solid: false });
    }
    for (const [x, z, h, s] of [[-4.6, -11.9, 0.1, 1], [-4.5, -11.8, 0.28, 0.86]]) { A(G.CYL16, x, TOWN_Y + h, z, { tag: 'mlinica', col: '#cfc6b0', bleed: '#988f7a' }, 0.3, 0, 0, [0.72 * s, 0.17, 0.72 * s]); A(G.CYL, x, TOWN_Y + h + 0.09, z, { tag: 'mlinica', col: '#5a5348', solid: false }, 0, 0, 0, [0.12, 0.02, 0.12]); }
  });
  b.object(() => {
    const ZL = { tag: 'zlijeb', col: '#8a6238', bleed: '#5e4020' };
    box(10.4, 0.14, 1.0, -15, 1.05, -6.2, ZL);
    for (const s of [-1, 1]) box(10.4, 0.4, 0.1, -15, 1.25, -6.2 + s * 0.45, ZL);
    box(10.4, 0.04, 0.8, -15, 1.15, -6.2, { tag: 'zlijeb', col: '#7ad0c4', bleed: '#4aa094', solid: false, ink: false });
    for (const x of [-19, -15, -11]) box(0.16, 1.0, 0.16, x, 0.6, -6.2, ZL);
  });
  // a little arched footbridge ('mostic') over the lower reach
  b.object(() => {
    const MO = { tag: 'mostic', col: '#ddd4c0', bleed: '#b5aa92', pat: PAT.blocks, ps: 0.65 };
    A(archBayGeo(R1 - R0 + 2.4, TOWN_Y + 0.7, R1 - R0 - 1, 0.3, TOWN_Y - 0.2, 2.6, 0.92), 24, 0, (R0 + R1) / 2, MO, Math.PI / 2);
    for (const ox of [-1.2, 1.2]) box(0.25, 0.6, R1 - R0 + 2.4, 24 + ox, TOWN_Y + 1.0, (R0 + R1) / 2, { ...MO, wall: true });
    for (const z of [R0 + 0.2, R1 - 0.2]) box(3.0, 1.2, 0.8, 24, -0.5, z, MO);      // (its feet stand in the water)
  });
  // the bank by the falls, where the bird wakes: a path of flat stones along the river and up to the street, boulders at the water, bushes
  b.object(() => {
    const flat = { tag: 'riverbank', col: '#d6ccb6', bleed: '#a59a80', solid: false }, rock = { tag: 'riverbank', col: '#c3baa4', bleed: '#8f8775', hull: true };
    for (const [x, z, s, a] of [[16.4, -12.6, 0.8, 0.3], [14.6, -13.1, 0.66, 1.4], [12.9, -12.5, 0.78, 2.2], [11.1, -13.2, 0.7, 0.8], [6.6, -13.4, 0.74, 1.9], [4.9, -12.9, 0.66, 0.2], [0.2, -12.7, 0.8, 1.1], [-1.6, -12.3, 0.68, 2.6], [-6.6, -12.6, 0.7, 0.5], [-8.6, -12.2, 0.76, 1.7], [5.6, -15.2, 0.7, 0.9], [6.3, -17, 0.78, 2.4], [5.5, -18.8, 0.68, 0.1], [6.1, -20.6, 0.74, 1.3], [5.4, -22.2, 0.7, 2.1]]) A(G.CYL, x, TOWN_Y + 0.03, z, flat, a, 0, 0, [s, 0.06, s * 0.76]);
    for (const [x, y, z, s] of [[2.6, 0.5, 1.2, 0.9], [4.2, 0.4, 1.5, 0.6], [2.4, 0.5, -9.2, 0.8], [10.6, 0.42, 1.3, 0.75], [15.6, 0.4, 1.2, 0.9], [17.2, 0.36, 1.5, 0.55]]) A(G.ICO0, x, y - 0.6, z, rock, x * 1.7, 0.2, 0, [s * 1.2, s * 0.62, s]);
    for (const [x, z, s] of [[-23.6, -12.5, 0.9], [-24.9, -13.0, 0.7], [18.6, -13.6, 0.8], [19.8, -13, 0.6], [-1.6, 4.0, 0.9], [-0.2, 4.4, 0.66], [12.6, 4.2, 0.8]]) A(G.ICO, x, TOWN_Y + s * 0.5, z, { tag: 'riverbank', col: '#7d9a48', bleed: '#566f2c', hull: true, sway: 0.1 }, x, 0, 0, [s * 1.1, s * 0.86, s]);
  });
  // a child swimming in the deep pool; crayfish ('rak') on a stone in the shallows
  people.push({ kind: 'swimmer', x: 4, y: waterAt(4) - 0.08, z: -6.4, to: [4, -2.2], speed: 0.6, trunks: true, tag: 'passerby', sc: 0.75 });
  b.object(() => {
    A(new THREE.CylinderGeometry(0.76, 1, 1, 9), 60, -0.62, -2, { tag: 'riverbank', col: '#bdb5a2', bleed: '#8f8775' }, 0.4, 0, 0, [1.0, 0.5, 0.86]);
    A(beast('crayfish'), 60, -0.37, -2, { tag: 'rak', orb: 'rak', hull: true }, 2.2, 0, 0, 1.15);      // (its head towards the bank, where the bird swims)
  });

  // ==================== THE OLD TOWN (NORTH BANK) ====================
  box(90, 0.1, 6, -20, TOWN_Y + 0.05, -26, { tag: 'carsija', col: '#d6ccb6', bleed: '#ada28a', pat: PAT.cobble, ps: 0.7 });
  const ducan = (x, t) => b.object(() => {
    box(5, 3, 4, x, TOWN_Y + 1.5, -32, { tag: t, col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.6 });
    A(hipRoofGeo(6, 5, 1.6), x, TOWN_Y + 3, -32, { tag: t, ...SLABROOF });
    box(3.4, 2.0, 0.1, x, TOWN_Y + 1.2, -29.96, { tag: t, col: '#3a3029', solid: false });
    box(3.6, 0.1, 1.0, x, TOWN_Y + 2.45, -29.4, { tag: 'kapci', col: '#7a5232', bleed: '#523418', pat: PAT.planks, ps: 3 }, 0, 0.35, 0);
    box(3.6, 0.1, 0.9, x, TOWN_Y + 0.9, -29.5, { tag: 'kapci', col: '#7a5232', bleed: '#523418', pat: PAT.planks, ps: 3 });
    for (const ox of [-1.2, 0, 1.2]) A(G.SPHERE, x + ox, TOWN_Y + 1.06, -29.5, { tag: t, col: ['#d8573a', '#8ab03a', '#e8b830'][Math.abs(ox * 10) % 3 | 0], bleed: '#6a4a2a' }, 0, 0, 0, [0.22, 0.14, 0.22]);
  });
  for (const x of [-56, -48, -40, -32, -12, -4, 4]) ducan(x, 'shops');      // (no word names them, but the picture of the street needs them: a tag of their own)
  ducan(-20, 'ducan');
  // the Emperor's Mosque ('dzamija') and its minaret ('munara')
  b.object(() => {
    const DZ = { tag: 'dzamija', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.5 };
    box(12, 7, 12, -40, TOWN_Y + 3.5, -52, DZ);
    A(hipRoofGeo(13.6, 13.6, 4), -40, TOWN_Y + 7, -52, { tag: 'dzamija', ...SLABROOF });
    for (const ox of [-3.5, 3.5]) box(0.24, 3.4, 0.24, -40 + ox, TOWN_Y + 1.7, -44.6, { tag: 'dzamija', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(9, 0.2, 2.6, -40, TOWN_Y + 3.5, -45, { tag: 'dzamija', ...SLABROOF }, 0, 0.18, 0);
    box(1.6, 2.8, 0.2, -40, TOWN_Y + 1.4, -45.95, { tag: 'dzamija', col: '#4a3120', solid: false });
  });
  b.object(() => {
    const MU = { tag: 'munara', col: '#e3dccb', bleed: '#bbb29e', pat: PAT.blocks, ps: 0.8 };
    A(G.CYL12, -32, TOWN_Y + 11, -45.4, MU, 0, 0, 0, [1.1, 22, 1.1]);
    A(G.CYL12, -32, TOWN_Y + 17, -45.4, MU, 0, 0, 0, [1.6, 0.35, 1.6]);
    A(G.CONE8, -32, TOWN_Y + 24.2, -45.4, { tag: 'munara', col: '#7d8790', bleed: '#58616a' }, 0, 0, 0, [1.15, 4.4, 1.15]);
  });
  // the fountain ('cesma') by the street
  b.object(() => {
    const CE = { tag: 'cesma', col: '#e5dcc8', bleed: '#bdb29b', pat: PAT.blocks, ps: 1.1 };
    box(2.4, 2.0, 0.6, -26, TOWN_Y + 1.0, -29.6, CE);
    A(G.HEMI, -26, TOWN_Y + 2.0, -29.6, CE, 0, 0, 0, [1.2, 0.5, 0.3]);
    box(2.2, 0.5, 1.0, -26, TOWN_Y + 0.25, -28.9, CE);
    box(2.0, 0.06, 0.8, -26, TOWN_Y + 0.5, -28.9, { tag: 'cesma', col: '#5ab3b0', bleed: '#2f8784', solid: false, ink: false });
    A(G.CYL, -26, TOWN_Y + 1.25, -29.1, { tag: 'cesma', col: '#c9a54a', bleed: '#94761f' }, 0, Math.PI / 2, 0, [0.05, 0.4, 0.05]);
  });
  // the stone stairs ('stepenice') up to a terrace of houses
  b.object(() => {
    for (let i = 0; i < 10; i++) box(3, 0.3 * (i + 1), 1.0, 10, TOWN_Y + 0.15 * (i + 1), -30 - i, { tag: 'stepenice', col: '#d6ccb6', bleed: '#ada28a', pat: PAT.blocks, ps: 1 });
    box(26, 3, 16, 10, TOWN_Y + 1.5, -48, { tag: 'town', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.5 });
  });
  house({ x: 4, y: TOWN_Y + 3, z: -50, w: 7, d: 5.6, h: 3, roof: 'slab', walls: SW });
  house({ x: 16, y: TOWN_Y + 3, z: -50, w: 7, d: 5.6, h: 3, roof: 'slab', walls: SW, floors: 2 });
  // the Begovina ('begovina'): the walled mansion of the begs
  b.object(() => {
    const BG = { tag: 'begovina', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.55 };
    for (const [x, z, w, d] of [[40, -66, 24, 0.8], [28, -56, 0.8, 20], [52, -56, 0.8, 20], [33, -46, 10, 0.8], [47, -46, 10, 0.8]]) box(w, 3.4, d, x, TOWN_Y + 1.7, z, { ...BG, wall: true });
    box(10, 3.2, 7, 40, TOWN_Y + 1.6, -60, BG);
    box(11, 3.0, 8, 40, TOWN_Y + 4.7, -60, { tag: 'begovina', col: WHITE[0], bleed: WHITE[1] });
    for (const ox of [-3.6, -1.2, 1.2, 3.6]) box(1.0, 1.3, 0.2, 40 + ox, TOWN_Y + 4.8, -55.9, { tag: 'begovina', col: '#4a3525', solid: false });
    A(hipRoofGeo(12.6, 9.6, 3), 40, TOWN_Y + 6.2, -60, { tag: 'begovina', ...SLABROOF });
    for (const s of [-1, 1]) box(1.0, 3.8, 1.0, 40 + s * 2.4, TOWN_Y + 1.9, -46, BG);
    box(5.8, 0.8, 1.6, 40, TOWN_Y + 4.1, -46, { tag: 'begovina', ...SLABROOF });
  });
  // the garden ('basta'), the fig ('smokva'), a blackberry bush ('kupina'), watermelons ('lubenica'), a lizard ('guster') on the wall
  b.object(() => {
    for (const [x, z, w, d] of [[64, -36, 20, 0.6], [64, -18, 20, 0.6], [54, -27, 0.6, 18], [74, -27, 0.6, 18]]) box(w, 1.1, d, x, TOWN_Y + 0.55, z, { tag: 'props', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 1 });
    box(18.6, 0.12, 16.6, 64, TOWN_Y + 0.06, -27, { tag: 'basta', col: '#8a6a48', bleed: '#5e462c', pat: PAT.planks, ps: 8 });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) A(G.SPHERE, 57 + i * 1.6, TOWN_Y + 0.3, -33 + r * 1.8, { tag: 'basta', col: '#6aa040', bleed: '#467028', solid: false }, 0, 0, 0, [0.4, 0.26, 0.4]);
  });
  tree(70, TOWN_Y, -22, 1.1, 'round', 'smokva', '#6f9640', '#4a6b26');
  b.object(() => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const e = -0.42 + rr(-0.3, 0.3); A(G.SPHERE, 70 + Math.cos(a) * Math.cos(e) * 2.24, TOWN_Y + 5.06 + Math.sin(e) * 1.9, -22 + Math.sin(a) * Math.cos(e) * 2.24, { tag: 'smokva', col: '#6a3a5c', bleed: '#43213a', solid: false, sway: 0.12 }, 0, 0, 0, [0.14, 0.18, 0.14]); } });      // (on its crown, where one sees them)
  b.object(() => {
    for (let i = 0; i < 4; i++) A(G.ICO, 57 + i * 1.3, TOWN_Y + 0.7, -20.0, { tag: 'kupina', col: '#4f7a34', bleed: '#34561e', hull: true }, rr(0, 3), 0, 0, [0.8, 0.7, 0.6]);
    for (let i = 0; i < 14; i++) { const a = rr(-1.2, 1.2), e = rr(-0.1, 0.9), r = rr(0.07, 0.09); for (const s of [1, -1]) A(G.ICO, 57 + (i % 4) * 1.3 + Math.sin(a) * Math.cos(e) * 0.78, TOWN_Y + 0.7 + Math.sin(e) * 0.68, -20.0 + s * Math.cos(a) * Math.cos(e) * 0.58, { tag: 'kupina', col: i % 5 ? '#33203a' : '#9a2f3c', bleed: '#160c18', solid: false }, 0, 0, 0, r); }      // (on both sides; a few are not ripe yet)
  });
  b.object(() => {
    for (const [x, z] of [[66, -30], [67.6, -30.8], [65.2, -31.6]]) A(G.SPHERE, x, TOWN_Y + 0.4, z, { tag: 'lubenica', col: '#3f7a34', bleed: '#2a5622', hull: true, pat: PAT.planks, ps: 6 }, 0.4, 0, 0, [0.5, 0.42, 0.66]);
    b.push(mat4(68.5, TOWN_Y + 0.52, -29.3, -0.2, 0.95));      // one cut in half, its red side to the light
    A(G.HEMI, 0, 0, 0, { tag: 'lubenica', col: '#3f7a34', bleed: '#2a5622', hull: true }, 0, Math.PI, 0, [0.5, 0.46, 0.5]);
    A(G.CYL16, 0, 0.01, 0, { tag: 'lubenica', col: '#e6edc8', bleed: '#b9c68e', solid: false }, 0, 0, 0, [0.49, 0.03, 0.49]);
    A(G.CYL16, 0, 0.035, 0, { tag: 'lubenica', col: '#e8423a', bleed: '#b8261f', solid: false, ink: false }, 0, 0, 0, [0.42, 0.03, 0.42]);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.11; A(G.ICO0, Math.cos(a) * r, 0.055, Math.sin(a) * r, { tag: 'lubenica', col: '#2a1712', solid: false, ink: false }, -a, 0, 0, [0.034, 0.012, 0.02]); }
    b.pop();
  });
  {
    const g = new THREE.Group(); g.position.set(54, TOWN_Y + 1.1, -24); scene.add(g);
    moving('lizard', {}, 'guster', g, 0.85, 1.1);
    k.birds.push({ g, ry: 0.05, phase: 1.1 });
  }
  // a pile of cut building stone ('kamen')
  b.object(() => { for (let i = 0; i < 8; i++) box(1.2, 0.6, 0.7, -66 + (i % 3) * 1.25, TOWN_Y + 0.3 + Math.floor(i / 3) * 0.6, -30 + (i % 2) * 0.1, { tag: 'kamen', col: '#e3dccb', bleed: '#bbb29e', pat: PAT.blocks, ps: 1.4 }, rr(-0.1, 0.1)); });

  // ==================== THE PAINTERS (SOUTH BANK) ====================
  b.object(() => {
    const SF = { tag: 'stafelaj', col: '#9a6c3e', bleed: '#6b4826' };
    for (const [ox, oz, rx, rz] of [[-0.37, -0.235, -0.12, -0.25], [0.37, -0.235, -0.12, 0.25], [0, -0.8, 0.3, 0]]) box(0.07, 2.5, 0.07, -56 + ox, TOWN_Y + 1.2, 9 + oz, SF, 0, rx, rz);      // (its three legs meet at the top, behind the canvas)
    box(1.1, 0.07, 0.14, -56, TOWN_Y + 1.01, 8.86, SF);
    b.push(mat4(-56, TOWN_Y + 1.5, 8.82, 0, -0.12));      // the canvas, and what he paints on it: the hill, the river and the little bridge
    const PL = (col, bleed, ink = false) => ({ tag: 'platno', col, bleed, ink, solid: false, shadow: false });
    box(1.2, 0.9, 0.06, 0, 0, 0, { tag: 'platno', col: '#f8f4ea', bleed: '#cfc6ae' });
    box(1.06, 0.76, 0.035, 0, 0, 0.0325, PL('#a9d2e4', '#6fa9c6'));
    A(G.CYL16, 0.2, -0.1, 0.045, PL('#9aa85a', '#6c7a34'), 0, Math.PI / 2, 0, [0.32, 0.04, 0.26]); A(G.CYL16, -0.3, -0.12, 0.06, PL('#b0a865', '#7f7a3e'), 0, Math.PI / 2, 0, [0.22, 0.04, 0.16]);      // (each layer 15 mm before the last, with less they flickered from afar)
    box(1.06, 0.26, 0.08, 0, -0.25, 0.055, PL('#3fa894', '#25786a'));      // (sky and river reach back into the canvas: from the side the river stood before it like a stick)
    A(archBayGeo(0.8, 0.27, 0.5, 0.03, 0.18, 0.03), 0, -0.3, 0.1, PL('#e8dfc8', '#b5aa92', true));
    b.pop();
  });
  people.push({ kind: 'sarPaint', x: -56.35, y: TOWN_Y + 0.04, z: 10.0, ry: Math.PI, tag: 'slikar', top: '#e8e0cc' });
  b.object(() => {
    for (const [x, t] of [[-53.6, 'props'], [-58.4, 'props']]) { box(0.6, 0.06, 0.6, x, TOWN_Y + 0.62, 9.6, { tag: t, col: WOOD_W[0], bleed: WOOD_W[1] }); for (const [ox, oz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) box(0.05, 0.6, 0.05, x + ox, TOWN_Y + 0.3, 9.6 + oz, { tag: t, col: WOOD_W[0], bleed: WOOD_W[1] }); }
    A(G.CYL16, -53.66, TOWN_Y + 0.67, 9.54, { tag: 'paleta', col: '#c89a62', bleed: '#9a6c3e' }, 0.3, 0, 0, [0.28, 0.03, 0.2]);
    for (const [ox, oz, c] of [[-0.1, 0.05, '#d8382c'], [0.06, -0.06, '#2f7fc8'], [0.14, 0.06, '#f2c230'], [-0.02, -0.1, '#3a9a4a']]) A(G.SPHERE, -53.66 + ox, TOWN_Y + 0.7, 9.54 + oz, { tag: 'paleta', col: c, bleed: c, solid: false, ink: false, hull: true }, 0, 0, 0, [0.04, 0.02, 0.04]);
    A(G.CYL12, -53.39, TOWN_Y + 0.75, 9.8, { tag: 'props', col: '#c8d8e0', bleed: '#9ab0bc' }, 0, 0, 0, [0.085, 0.2, 0.085]);
    for (const [az, lean, l, c1, c2] of [[2.6, 0.3, 0.36, '#d8382c', '#8e1d1a'], [-0.7, 0.24, 0.44, '#2f7fc8', '#1c4a74'], [0.9, 0.34, 0.33, '#f2c230', '#b08418']]) {      // brushes: a handle, a band of tin, the bristles still full of paint
      b.push(mat4(-53.39, TOWN_Y + 0.72, 9.8, az, lean - Math.PI / 2));
      A(G.CYL, 0, 0, l / 2, { tag: 'kist', col: '#a8743f', bleed: '#7a5126', ink: false, hull: true }, 0, Math.PI / 2, 0, [0.016, l, 0.016]);
      A(G.CYL, 0, 0, l + 0.03, { tag: 'kist', col: '#b9c0c6', bleed: '#7f878e', ink: false, hull: true }, 0, Math.PI / 2, 0, [0.024, 0.07, 0.024]);
      A(small.BRISTLES, 0, 0, l + 0.115, { tag: 'kist', col: '#e6d3a4', bleed: '#a88a54', ink: false, hull: true }, 0, 0, 0, [0.062, 0.036, 0.1]); A(small.BRISTLES, 0, 0, l + 0.18, { tag: 'kist', col: c1, bleed: c2, ink: false, hull: true }, 0, 0, 0, [0.058, 0.034, 0.07]);
      b.pop();
    }
    A(G.HEMI, -58.4, TOWN_Y + 0.65, 9.6, { tag: 'sesir', col: '#e8cf86', bleed: '#c4a85c', hull: true }, 0, 0, 0, [0.18, 0.12, 0.18]);
    A(G.CYL16, -58.4, TOWN_Y + 0.66, 9.6, { tag: 'sesir', col: '#e8cf86', bleed: '#c4a85c' }, 0, 0, 0, [0.36, 0.02, 0.36]);
  });

  // ==================== OLIVE TERRACES, THE CICADA ====================
  for (const [x, z] of [[18, 22], [28, 26], [38, 22], [48, 28], [24, 34], [36, 36], [46, 38]]) {
    b.object(() => {
      A(G.CYL, x, TOWN_Y + 1.0, z, { tag: 'maslina', col: '#7a6a58', bleed: '#544638' }, 0, 0.1, rr(-0.2, 0.2), [0.3, 2.0, 0.3]);
      A(G.ICO, x, TOWN_Y + 2.6, z, { tag: 'maslina', col: '#9aa88a', bleed: '#6e7c60', hull: true, sway: 0.08 }, rr(0, 3), 0, 0, [1.7, 1.2, 1.7]);
    });
  }
  A(beast('cicada'), 28, TOWN_Y + 1.2, 25.71, { tag: 'cvrcak', orb: 'cvrcak', hull: true, solid: false }, 0, 0.1 - Math.PI / 2, 0, 0.8);      // (on the bark, its head up, its back towards who looks)

  // ==================== VIDOŠKI GRAD ON THE HILL ====================
  A(HEMI_HI, HC[0], -2.5, HC[1], { tag: 'hills', col: '#a8a46c', bleed: '#7c7846', pat: PAT.grass, hull: true }, 0, 0, 0, HR);
  const ring = [[-40, 104], [-14, 94], [16, 94], [40, 102], [36, 122], [0, 128], [-34, 122]];
  b.object(() => {
    const UT = { tag: 'utvrda', col: '#d6ccb4', bleed: '#ada188', pat: PAT.blocks, ps: 0.55, pool: 0.85 };
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length], len = Math.hypot(x1 - x0, z1 - z0);
      if (i === 1) continue;      // (the north rampart is 'bedem', below)
      const base = Math.min(hillY(x0, z0), hillY(x1, z1)) - 3, top = Math.max(hillY(x0, z0), hillY(x1, z1)) + 6;
      box(len + 2, top - base, 2.2, (x0 + x1) / 2, (top + base) / 2, (z0 + z1) / 2, UT, -Math.atan2(z1 - z0, x1 - x0));
      const ty = hillY(x0, z0);
      box(4.4, 13, 4.4, x0, ty + 3.5, z0, UT);
    }
  });
  const BW = { x0: -14, z0: 94, x1: 16, z1: 94 };      // the rampart walk ('bedem'), facing the town
  const bTop = Math.max(hillY(BW.x0, BW.z0), hillY(BW.x1, BW.z1)) + 6;
  b.object(() => {
    const BD = { tag: 'bedem', col: '#d8ceb6', bleed: '#aea28a', pat: PAT.blocks, ps: 0.55 };
    const base = Math.min(hillY(BW.x0, BW.z0), hillY(BW.x1, BW.z1)) - 3;
    box(32, bTop - base, 3.0, 1, (bTop + base) / 2, 94, BD);
    for (let x = -13; x <= 15; x += 2.4) box(1.2, 1.0, 0.6, x, bTop + 0.5, 92.8, BD);
  });
  b.object(() => { for (let x = -10; x <= 12; x += 4.4) box(0.3, 1.4, 0.1, x, bTop - 2.4, 92.46, { tag: 'puskarnica', col: '#2a2420', bleed: '#16120f', solid: false }); });
  const KX = 6, KZ = 112, KY = hillY(KX, KZ);
  b.object(() => {      // the keep ('kula')
    const KU = { tag: 'kula', col: '#d0c6ae', bleed: '#a69a80', pat: PAT.blocks, ps: 0.55 };
    box(7, 16, 7, KX, KY + 6, KZ, KU);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(1.2, 1.2, 1.2, KX + Math.cos(a) * 3.0, KY + 14.6, KZ + Math.sin(a) * 3.0, KU); }
    box(1.2, 2.0, 0.2, KX, KY + 1.2, KZ - 3.55, { tag: 'kula', col: '#2a2420', solid: false });
  });
  const TPX = 12.2, TPZ = 94.6, TPY = bTop;      // (between two merlons: at 11.4 its barrel went into one)
  const BARREL = new THREE.LatheGeometry([[0, -1.06], [0.08, -1.05], [0.05, -0.92], [0.16, -0.9], [0.27, -0.86], [0.27, -0.74], [0.235, -0.7], [0.215, -0.08], [0.175, 0.8], [0.23, 0.87], [0.23, 0.97], [0.12, 0.97], [0.12, 0.72], [0, 0.72]].map(([u, v]) => new THREE.Vector2(u, v)), 10);
  b.object(() => {      // the cannon ('top') on the rampart walk, aimed out over the town
    const IR = { tag: 'top', col: '#4b5058', bleed: '#23262b', hull: true }, WO = { tag: 'top', col: '#8a5f3a', bleed: '#54371f' };      // (barrel with a muzzle and a knob on its pins, two cheeks down to the ground, spoked wheels)
    b.push(mat4(TPX, TPY, TPZ - 0.35)); A(BARREL, 0, 0.86, -0.5, IR, 0, -Math.PI / 2 + 0.07); b.add(G.CYL, stick([-0.4, 0.84, -0.42], [0.4, 0.84, -0.42], 0.055), IR); b.add(G.CYL, stick([-0.5, 0.46, -0.45], [0.5, 0.46, -0.45], 0.05), IR); box(0.54, 0.1, 0.3, 0, 0.32, 0.5, WO);
    for (const s of [-1, 1]) {
      A(G.BOX, s * 0.31, 0.46, 0.18, WO, 0, 0.34, 0, [0.1, 0.34, 1.75]); A(new THREE.TorusGeometry(0.4, 0.06, 5, 14), s * 0.53, 0.46, -0.45, { ...WO, hull: true }, Math.PI / 2); b.add(G.CYL, stick([s * 0.42, 0.46, -0.45], [s * 0.64, 0.46, -0.45], 0.1), IR);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; box(0.05, 0.4, 0.055, s * 0.53, 0.46 + Math.cos(a) * 0.2, -0.45 + Math.sin(a) * 0.2, { ...WO, solid: false, ink: false }, 0, a); }
    }
    b.pop();
    for (const [x, y, z] of [[0, 0.13, 0], [0.27, 0.13, 0], [0.135, 0.13, 0.234], [0.135, 0.35, 0.078]]) A(G.ICO, TPX - 1.3 + x, TPY + y, TPZ - 0.9 + z, { tag: 'props', col: '#565c65', bleed: '#2b2f35', hull: true }, 0, 0, 0, 0.135);      // (its balls)
  });
  // the great oak ('hrast') on the slope; sheep ('ovca') and their shepherd ('pastir')
  const OX = -52, OZ = 78;
  b.object(() => {      // (a thick trunk with roots and boughs, a crown of clumps, acorns on it)
    const WD = { tag: 'hrast', col: '#7d6248', bleed: '#4a3626', hull: true }, C = [[0, 6.5, 0, 2.7], [2.5, 5.9, 0.7, 1.9], [-2.4, 6.0, -0.5, 2.0], [0.5, 5.7, 2.4, 1.8], [-0.4, 5.9, -2.4, 1.9], [1.5, 7.5, -1.1, 1.7], [-1.2, 7.8, 0.8, 1.7]];
    b.push(mat4(OX, gy(OX, OZ), OZ)); A(new THREE.CylinderGeometry(0.62, 1, 1, 8), 0, 1.75, 0, WD, 0, 0, 0, [0.8, 4.1, 0.8]);
    for (const a of [0.3, 1.6, 2.9, 4.1, 5.4]) b.add(G.CONE4, stick([Math.cos(a) * 0.45, 0.5, Math.sin(a) * 0.45], [Math.cos(a) * 1.6, -0.15, Math.sin(a) * 1.6], 0.26), WD);
    for (const [i, [x, y, z, r]] of C.entries()) { if (i && i < 5) b.add(G.CYL, stick([0, 3.2, 0], [x * 0.8, y - 0.7, z * 0.8], 0.22), WD); A(G.ICO, x, y, z, { tag: 'hrast', col: ['#5f8a3a', '#70993f', '#527c33'][i % 3], bleed: '#3b5e22', hull: true, sway: 0.06 }, i, 0, 0, [r, r * 0.82, r]); }
    for (let i = 0; i < 15; i++) { const [x, y, z, r] = C[1 + i % 6], a = Math.atan2(z, x) + ((i % 5) - 2) * 0.42, e = -0.3 + (i % 4) * 0.2, q = r * 0.95, X = x + Math.cos(a) * Math.cos(e) * q, Y = y + Math.sin(e) * q * 0.82, Z = z + Math.sin(a) * Math.cos(e) * q; A(G.ICO0, X, Y - 0.13, Z, { tag: 'hrast', col: '#d09a4c', bleed: '#8f6020', solid: false, ink: false }, a, 0, 0, [0.15, 0.24, 0.15]); A(G.ICO0, X, Y + 0.05, Z, { tag: 'hrast', col: '#70502e', bleed: '#46301a', solid: false, ink: false }, a, 0, 0, [0.18, 0.12, 0.18]); }
    b.pop();
  });
  for (const [x, z, ry] of [[-64, 62, 0.4], [-60, 60, -1.0], [-69, 64, 2.0], [-56, 58, 0.9], [-66, 57, -2.2]]) animals.push({ tag: 'ovca', x, y: gy(x, z), z, ry });
  people.push({ kind: 'trvShepherd', x: -72, y: gy(-72, 68) + 0.04, z: 68, ry: Math.PI / 2, tag: 'pastir' });

  // ==================== DAORSON: THE HILLFORT AND ITS GIANT WALLS ====================
  A(HEMI_HI, DC[0], -2.5, DC[1], { tag: 'hills', col: '#a8a46c', bleed: '#7c7846', pat: PAT.grass, hull: true }, 0, 0, 0, DR);
  const DT = -2.5 + DR[1];
  box(22, 3, 18, DC[0], DT - 1.2, DC[1], { tag: 'gradina', col: '#b8b48a', bleed: '#8c8862', pat: PAT.grass });
  b.object(() => {
    [[5, -7.5, 1.1, 1.6], [4, -6.1, 2.66, 1.5], [3, -4.8, 4.04, 1.24]].forEach(([n, z0, y, h]) => { for (let i = 0; i < n; i++) box(rr(1.7, 2.1), h, rr(2.6, 2.72), DC[0] - 9.6, DT + y, DC[1] + z0 + i * 2.75, { tag: 'zidine', col: (i + n) % 2 ? '#cfc6b0' : '#d9d0ba', bleed: '#a29a84' }, rr(-0.05, 0.05)); });      // (each course set back on the one below)
  });
  b.object(() => {
    for (const [x, z, w, d, h] of [[1, 4.6, 8.6, 0.8, 1.0], [-2.9, 2.6, 0.8, 3.2, 0.7], [5, 6.4, 0.8, 2.8, 0.8], [3.4, -6.2, 7, 0.8, 0.8], [6.6, -4.6, 0.8, 2.4, 1.1], [0.3, -4.9, 0.8, 1.8, 0.6]]) box(w, h, d, DC[0] + x, DT + 0.2 + h / 2, DC[1] + z, { tag: 'gradina', col: '#cbc3a8', bleed: '#978f72', pat: PAT.blocks, ps: 0.8 });
  });
  b.object(() => {
    box(3.4, 3.6, 3.0, DC[0] - 9.0, DT + 2.06, DC[1] + 7.1, { tag: 'gromada', col: '#d8cfb8', bleed: '#aba28a' }, 0.2, 0, 0.03);
    box(1.3, 0.8, 1.0, DC[0] - 6.4, DT + 0.66, DC[1] + 7.6, { tag: 'gromada', col: '#d8cfb8', bleed: '#aba28a' }, 0.8, 0.1, 0);
  });

  // ==================== RADIMLJA: THE STEĆCI ====================
  box(46, 0.12, 40, -130, TOWN_Y + 0.06, -50, { tag: 'nekropola', col: '#c4bc9c', bleed: '#988f70', pat: PAT.cobble, ps: 0.4 });
  const ST = { tag: 'stecak', col: '#d6cfbc', bleed: '#a9a18c', pat: PAT.blocks, ps: 0.25 };
  b.object(() => {
    for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) {
      if (r === 2 && i === 2) continue;      // (the place of the great stećak)
      const x = -146 + i * 6.4 + rr(-0.6, 0.6), z = -64 + r * 6.6 + rr(-0.6, 0.6), ry = rr(-0.12, 0.12), gable = R() < 0.45, w = rr(1.0, 1.4), l = rr(2.0, 2.6), h = rr(0.9, 1.4);
      box(w, h, l, x, TOWN_Y + h / 2, z, ST, ry);
      if (gable) A(gableRoofGeo(l, w + 0.1, 0.7), x, TOWN_Y + h, z, ST, ry + Math.PI / 2);
    }
  });
  const GX = -133.2, GZ = -50.8;      // the great stećak with its reliefs
  b.object(() => {
    box(2.2, 2.2, 4.0, GX, TOWN_Y + 1.1, GZ, ST);
    A(gableRoofGeo(4.0, 2.4, 1.2), GX, TOWN_Y + 2.2, GZ, ST, Math.PI / 2);
  });
  b.object(() => {      // the relief panel ('reljef'): a raised border of carved rope and rosettes on its east face
    const RL = { tag: 'reljef', col: '#c8bfa8', bleed: '#9a917a' };
    for (const [y, h] of [[0.3, 0.12], [2.0, 0.12]]) box(0.1, h, 3.6, GX + 1.12, TOWN_Y + y, GZ, RL);
    for (const z of [-1.75, 1.75]) box(0.1, 1.8, 0.12, GX + 1.12, TOWN_Y + 1.15, GZ + z, RL);
    for (const z of [-1.2, 1.2]) A(G.CYL12, GX + 1.13, TOWN_Y + 1.6, GZ + z, RL, 0, 0, Math.PI / 2, [0.24, 0.06, 0.24]);
  });
  b.object(() => {      // the knight ('vitez') with his right hand raised
    const VI = { tag: 'vitez', col: '#bdb39a', bleed: '#8e8570' };
    A(carve(KNIGHT, Math.PI / 2), GX + 1.08, TOWN_Y + 0.36, GZ, VI, 0, 0, 0, [1.2, 0.82, 0.82]);
    for (const [list, col, d] of [[[[0.22, 1.12], [0.78, 1.12], [0.78, 0.74], [0.5, 0.3], [0.22, 0.74]], '#a39876', 1.5], [[[0.46, 0.44], [0.54, 0.44], [0.54, 0.82], [0.72, 0.82], [0.72, 0.9], [0.54, 0.9], [0.54, 1.06], [0.46, 1.06], [0.46, 0.9], [0.28, 0.9], [0.28, 0.82], [0.46, 0.82]], '#d6ccb2', 1.8], [[[-0.5, 0.04], [-0.17, 0.67], [-0.29, 0.71], [-0.27, 0.77], [-0.15, 0.73], [-0.1, 0.87], [-0.04, 0.84], [-0.1, 0.7], [0.02, 0.65], [0, 0.59], [-0.11, 0.63], [-0.45, 0.02]], '#978c6c', 1.45]]) A(carve(list, Math.PI / 2), GX + 1.08, TOWN_Y + 0.36, GZ, { ...VI, col }, 0, 0, 0, [d, 0.82, 0.82]);      // (his shield with its cross, his sword)
  });
  b.object(() => {      // the stag ('jelen') of the hunting scene on the west face
    const JE = { tag: 'jelen', col: '#bdb39a', bleed: '#8e8570' };
    A(carve(STAG, -Math.PI / 2), GX - 1.08, TOWN_Y + 0.42, GZ + 0.4, JE, 0, 0, 0, [1.2, 1.12, 1.12]);
  });

  // ==================== HOUSES, TREES, PEOPLE ====================
  // a house of the town, no two alike: stone or warm plaster, a roof of slabs or of old tiles, coloured shutters, a chimney, on some a bay over the street (its small parts without ink, so that a whole town of them stays light)
  const PLATE = new THREE.PlaneGeometry(1, 1), frac = (v) => v - Math.floor(v), yards = [], HILL = (x, z) => gy(x, z);
  const hut = ({ x, y, z, w, d, h, ry, floors = 1 }) => {
    const n = frac(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453), m = frac(n * 97.31), o = frac(n * 31.7), near = Math.hypot(x, z + 16) < 48, H = 1.2 + h * floors;
    const WC = [SW, ['#e6d9bb', '#b39c70'], ['#dcc29a', '#a98654'], ['#e8dfcf', '#b2a58c']][Math.floor(n * 4)], tiles = m < 0.36, RC = tiles ? [['#b9683f', '#7a3a1d'], ['#a9583a', '#6e2f1a']][m < 0.18 ? 0 : 1] : PAL.SLAB, SC = [['#4d7a59', '#2c4a35'], ['#7c5534', '#4b2f1a'], ['#4b7192', '#2b465e'], ['#8d4430', '#582413']][Math.floor(o * 4)], T = { tag: 'town', solid: false, ink: false };
    yards.push([x, z]); b.push(mat4(x, y, z, ry));
    b.object(() => {
      box(w + 0.3, H, d + 0.3, 0, H / 2, 0, { tag: 'town', col: WC[0], bleed: WC[1] });
      box(w + 0.42, 0.9, d + 0.42, 0, 0.45, 0, { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.7, solid: false, ink: near });
      A(hipRoofGeo(w + 1.2, d + 1.2, 2.6), 0, H, 0, { tag: 'town', col: RC[0], bleed: RC[1], pat: PAT.roof, ps: tiles ? 1 : 1.5 });
      box(0.6, 1.5, 0.6, w * (o < 0.5 ? 0.22 : -0.22), H + 1.75, -0.5, { tag: 'town', col: WC[0], bleed: WC[1], ink: near }); box(0.8, 0.16, 0.8, w * (o < 0.5 ? 0.22 : -0.22), H + 2.55, -0.5, { ...T, col: PAL.SLAB[0], bleed: PAL.SLAB[1] });
      const bay = floors > 1 && o > 0.42;      // (the upper room built out over the door)
      if (bay) { box(w * 0.5, h * 0.92, 1.1, 0, 1.2 + h * 1.5, d / 2 + 0.6, { tag: 'town', col: WC[0], bleed: WC[1], ink: near }); for (const s of [-1, 1]) A(G.BOX, s * w * 0.2, 1.2 + h * 0.93, d / 2 + 0.5, { ...T, col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0.7, 0, [0.14, 0.14, 1.1]); }
      for (let f = 0; f < floors; f++) for (const [ox, oz, a] of [[-w * 0.27, d / 2 + 0.15, 0], [w * 0.27, d / 2 + 0.15, 0], [-w * 0.27, -d / 2 - 0.15, Math.PI], [w * 0.27, -d / 2 - 0.15, Math.PI], [w / 2 + 0.15, 0, Math.PI / 2], [-w / 2 - 0.15, 0, -Math.PI / 2]]) {
        const out = bay && f && !a ? 1.0 : 0, X = out ? ox * 0.62 : ox, Y = 1.2 + h * f + h * 0.55;
        const G1 = { ...T, col: '#4a3828', bleed: '#2c1f15', ink: near && !a }, S1 = { ...T, col: SC[0], bleed: SC[1] }; b.push(mat4(X, Y, oz + out, a));
        if (near && Math.abs(oz) > 0.1) { box(0.86, 1.1, 0.16, 0, 0, 0.02, G1); for (const s of [-1, 1]) box(0.4, 1.16, 0.08, s * 0.64, 0, 0.07, S1); } else { A(PLATE, 0, 0, 0.04, G1, 0, 0, 0, [0.86, 1.1, 1]); for (const s of [-1, 1]) A(PLATE, s * 0.64, 0, 0.075, S1, 0, 0, 0, [0.4, 1.16, 1]); }
        b.pop();
      }
      if (!near) A(PLATE, 0, 1.0, d / 2 + 0.26, { ...T, col: SC[0], bleed: SC[1] }, 0, 0, 0, [1.15, 2.0, 1]); else box(1.15, 2.0, 0.2, 0, 1.0, d / 2 + 0.2, { ...T, col: SC[0], bleed: SC[1] }); if (near) box(1.7, 0.16, 0.7, 0, 0.08, d / 2 + 0.55, { ...T, col: STONE[0], bleed: STONE[1] });
    });
    b.pop();
  };
  {
    const keep = [[-62, 10, -36, -22], [-48, -26, -60, -42], [-4, 24, -58, -26], [26, 54, -68, -44], [52, 76, -38, -16], [-70, -62, -32, -28], [-158, -104, -72, -28], [-62, -50, 4, 14]];
    const placed = [];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5) && placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 10);
    for (let x = -100; x <= 110; x += 12) for (let z = -100; z <= -18; z += 11) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (!free(hx, hz) || R() < 0.22) continue; placed.push([hx, hz]);
      hut({ x: hx, y: TOWN_Y, z: hz, w: rr(6.2, 7.6), d: rr(5.0, 6.0), h: rr(2.8, 3.2), ry: rr(-0.1, 0.1), floors: R() < 0.45 ? 2 : 1, roof: 'slab', walls: SW });
    }
    for (let x = -100; x <= 100; x += 13) for (let z = 14; z <= 44; z += 12) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (hx > 10 && hx < 56) continue;      // (the olive terraces)
      if (!free(hx, hz) || R() < 0.35) continue; placed.push([hx, hz]);
      hut({ x: hx, y: TOWN_Y, z: hz, w: rr(6.2, 7.4), d: rr(5.0, 5.8), h: rr(2.8, 3.1), ry: Math.PI + rr(-0.1, 0.1), roof: 'slab', walls: SW });
    }
  }
  for (const [x, z, kind, c1, c2] of [[-70, 6, 'cypress', '#2f5a36', '#1c3b22'], [70, 8, 'cypress', '#2f5a36', '#1c3b22'], [-90, -14, 'round', '#6f9640', '#4a6b26'], [90, -14, 'round', '#6f9640', '#4a6b26'], [-20, 8, 'willow', '#8fb050', '#64822f'], [60, 8, 'willow', '#8fb050', '#64822f'], [-96, -14, 'cypress', '#2f5a36', '#1c3b22']]) tree(x, TOWN_Y, z, 1.1, kind, 'riverbank', c1, c2);
  k.hills([[-200, 60, 60, 40, 90], [200, 60, 60, 40, 90], [0, -220, 160, 40, 50], [-210, -120, 60, 40, 60]], ['#a8a46c', '#7c7846']);
  people.push({ kind: 'walk', x: -50, y: TOWN_Y + 0.1, z: -25.4, to: [8, -25.4], speed: 0.8, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  people.push({ kind: 'walk', x: 4, y: TOWN_Y + 0.1, z: -26.8, to: [-56, -26.8], speed: 0.9, tag: 'passerby' });
  people.push({ kind: 'chat', x: -22.4, y: TOWN_Y + 0.1, z: -27.0, ry: 0.4, tag: 'passerby' });
  people.push({ kind: 'sell', x: -17.5, y: TOWN_Y + 0.04, z: -29.2, ry: 0.2, tag: 'passerby' });

  // ==================== THE ORBS ====================
  orb('slap', [0.5, 0.6, -4], 10, 'combo', 1.6, {
    stage: 0, at: V(2.6, TOWN_Y + 2.4, -12.4), near: { p: [2.6, TOWN_Y, -12.4], r: 1.6 },
    view: { from: [12, 4.6, -18], to: [12, 4.6, 6], look: [0.5, 0.6, -4] },
    wideView: { from: [15, 7.4, -20], to: [15, 7.4, 8], look: [0, 0.6, -4], lookTo: [0, 0.6, -4] },
  });
  orb('mlinica', [-7, 2.6, -7.2], 7, 'close', 5.6, { also: ['zlijeb'] });
  orb('zlijeb', [-15.2, 1.2, -6.2], 6, 'close', 2.2, { at: V(-15.2, TOWN_Y + 2.2, -12.2), near: { p: [-15.2, TOWN_Y, -12.2], r: 1.0 }, view: { from: [-20, 4.6, -16], to: [-10, 4.6, -16], look: [-15.2, 1.2, -6.2] } });
  orb('brana', [-40, 1.2, -4], 10, 'close', 2.2, { at: V(-40, TOWN_Y + 2.2, -12.2), near: { p: [-40, TOWN_Y, -12.2], r: 1.0 }, view: { from: [-30, 4.6, -18], to: [-50, 4.6, -18], look: [-40, 1.0, -4] } });
  orb('vir', [5, -0.2, -4], 8, 'close', 0.4, { also: ['slap'], at: V(7, 2.0, -2.4), swim: { p: [7, -0.2, -2.4], r: 2.2 } });
  orb('mostic', [24, TOWN_Y + 0.6, -4], 12, 'close', TOWN_Y + 1.6, { at: V(24, TOWN_Y + 2.8, -4), near: { p: [24, TOWN_Y + 0.7, -4], r: 1.4 } });
  orb('rak', [60.0, -0.3, -2.0], 1.4, 'close', 0.2, { at: V(60, 1.6, -5.4), swim: { p: [60, -0.6, -5.4], r: 1.6 }, view: { from: [57.4, 2.3, -4.2], to: [58.7, 1.02, -3.3], look: [60.05, -0.4, -1.95] } });

  orb('carsija', [-20, TOWN_Y, -26], 30, 'combo', TOWN_Y + 0.4, { also: ['shops', 'ducan', 'kapci'], at: V(-62, TOWN_Y + 2.4, -26), near: { p: [-62, TOWN_Y, -26], r: 1.4 }, view: { from: [-60, 8, -14], to: [20, 8, -14], look: [-20, TOWN_Y + 1, -28] } });
  orb('ducan', [-20, TOWN_Y + 2, -32], 6, 'close', TOWN_Y + 4.8);
  orb('kapci', [-32, TOWN_Y + 2.4, -29.4], 4, 'close', TOWN_Y + 3.0, { at: V(-33.4, TOWN_Y + 2.2, -27.0), near: { p: [-33.4, TOWN_Y + 0.1, -27.0], r: 0.9 } });
  orb('dzamija', [-40, TOWN_Y + 4, -52], 13, 'close', TOWN_Y + 11.4, { also: ['munara'] });
  orb('munara', [-32, TOWN_Y + 12, -45.4], 6, 'close', TOWN_Y + 27, { at: V(-30.2, TOWN_Y + 19, -45.4), near: { p: [-30.7, TOWN_Y + 17.175, -45.4], r: 0.6 }, view: { from: [-9.6, 15.5, -5.8], to: [-2, 16.5, -12.4], look: [-32, TOWN_Y + 14.1, -45.4] } });
  orb('begovina', [40, TOWN_Y + 4, -58], 20, 'combo', TOWN_Y + 9.4, { view: { from: [26, 14, -34], to: [54, 14, -34], look: [40, TOWN_Y + 3, -58] } });
  orb('stepenice', [10, TOWN_Y + 1.5, -34.5], 6, 'close', TOWN_Y + 3.4, { at: V(10, TOWN_Y + 2.4, -28.8), near: { p: [10, TOWN_Y + 0.1, -28.8], r: 1.0 } });
  orb('cesma', [-26, TOWN_Y + 1.2, -29.4], 2.6, 'close', TOWN_Y + 2.6, { at: V(-26, TOWN_Y + 2.2, -27.4), near: { p: [-26, TOWN_Y + 0.1, -27.4], r: 0.9 } });
  orb('basta', [64, TOWN_Y + 0.2, -27], 18, 'combo', TOWN_Y + 0.6, { also: ['smokva', 'lubenica', 'kupina'], at: V(58.4, TOWN_Y + 2.2, -34.0), near: { p: [58.4, TOWN_Y + 0.12, -34.0], r: 1.0 }, view: { from: [49, 10, -14], to: [43.5, 11, -26], look: [63, TOWN_Y, -28] } });
  orb('kamen', [-64.8, TOWN_Y + 0.8, -30], 4, 'close', TOWN_Y + 1.6, { at: V(-64.8, TOWN_Y + 2.2, -27.6), near: { p: [-64.8, TOWN_Y, -27.6], r: 0.9 } });

  orb('utvrda', [0, 34, 112], 50, 'combo', 42, { also: ['bedem', 'kula'], at: V(-20, hillY(-20, 112) + 2.4, 112), near: { p: [-20, hillY(-20, 112), 112], r: 2.0 }, view: { from: [-40, 50, 50], to: [40, 50, 50], look: [0, 34, 112] }, wideView: { from: [-60, 60, 20], to: [60, 60, 20], look: [0, 30, 112], lookTo: [0, 30, 112] } });
  orb('bedem', [1, bTop - 2, 94], 16, 'close', bTop + 0.4, { at: V(1, bTop + 2.2, 95.4), near: { p: [1, bTop, 95.4], r: 1.0 } });
  orb('puskarnica', [1, bTop - 2.4, 92.4], 6, 'close', bTop - 1.4, { at: V(-1.2, bTop + 2.2, 95.4), near: { p: [-1.2, bTop, 95.4], r: 0.9 }, also: ['bedem'], view: { from: [-4, bTop - 1.6, 86], to: [6, bTop - 1.6, 86], look: [1, bTop - 2.4, 92.4] } });
  orb('kula', [KX, KY + 8, KZ], 10, 'close', KY + 15.6);
  orb('top', [TPX, TPY + 0.8, TPZ - 0.5], 2.6, 'close', TPY + 1.8, { at: V(TPX - 2.6, TPY + 2.2, TPZ + 0.4), near: { p: [TPX - 2.6, TPY, TPZ + 0.4], r: 0.9 }, view: { from: [TPX - 1.7, TPY + 2.0, TPZ + 3.5], to: [TPX + 1.4, TPY + 1.9, TPZ + 3.1], look: [TPX - 0.1, TPY + 0.62, TPZ - 0.6] } });
  orb('hrast', [OX, gy(OX, OZ) + 5.0, OZ], 5.6, 'close', gy(OX, OZ) + 9.6);
  orb('ovca', [-62, TOWN_Y + 0.6, 60], 6, 'close', TOWN_Y + 1.6, { crowd: 2, at: V(-60.6, TOWN_Y + 2.2, 64.4), near: { p: [-60.6, TOWN_Y, 64.4], r: 1.2 }, view: { from: [-54.5, TOWN_Y + 3.4, 52.5], to: [-58.5, TOWN_Y + 3.0, 51.5], look: [-62, TOWN_Y + 0.8, 60] } });
  orb('pastir', [-72, gy(-72, 68) + 1, 68], 2.6, 'close', gy(-72, 68) + 2.4, { also: ['stap', 'ovca'], view: { from: [-67.2, gy(-67.2, 70.2) + 2.0, 70.2], to: [-67.4, gy(-67.4, 66.6) + 1.9, 66.6], look: [-72, gy(-72, 68) + 1, 68] }, at: V(-74, gy(-74, 70.6) + 2.2, 70.6), near: { p: [-74, gy(-74, 70.6), 70.6], r: 0.9 } });

  orb('gradina', [DC[0], DT, DC[1]], 20, 'combo', DT + 0.6, { also: ['zidine', 'gromada'], at: V(DC[0] + 6, DT + 2.4, DC[1]), near: { p: [DC[0] + 6, DT + 0.3, DC[1]], r: 1.6 }, view: { from: [110, 40, -20], to: [130, 44, -16], look: [DC[0], DT, DC[1]] }, wideView: { from: [110, 50, 10], to: [170, 50, 10], look: [DC[0], DT, DC[1]], lookTo: [DC[0], DT, DC[1]] } });
  orb('zidine', [DC[0] - 9.6, DT + 1.6, DC[1]], 14, 'close', DT + 3.4, { at: V(DC[0] - 6.2, DT + 2.4, DC[1] - 4), near: { p: [DC[0] - 6.2, DT + 0.3, DC[1] - 4], r: 1.0 }, view: { from: [DC[0] + 2, DT + 6, DC[1] + 10], to: [DC[0] + 2, DT + 6, DC[1] - 10], look: [DC[0] - 9.6, DT + 1.6, DC[1]] } });
  orb('gromada', [DC[0] - 9.0, DT + 2, DC[1] + 7.1], 5, 'close', DT + 4.4);

  orb('slikar', [-56.35, TOWN_Y + 1, 10.0], 2.4, 'close', TOWN_Y + 2.2, { also: ['stafelaj', 'platno'], at: V(-57.8, TOWN_Y + 2.2, 11.8), near: { p: [-57.8, TOWN_Y, 11.8], r: 0.8 } });
  orb('stafelaj', [-56, TOWN_Y + 1.0, 9.0], 2.4, 'close', TOWN_Y + 2.4, { at: V(-56, TOWN_Y + 2.2, 7.2), near: { p: [-56, TOWN_Y, 7.2], r: 0.8 }, view: { from: [-59.7, TOWN_Y + 2.2, 4.1], to: [-52.5, TOWN_Y + 2.2, 4.1], look: [-56, TOWN_Y + 1.25, 8.6] } });
  orb('platno', [-56, TOWN_Y + 1.5, 8.82], 1.6, 'close', TOWN_Y + 2.4, { at: V(-55.6, TOWN_Y + 2.6, 13.0), near: { p: [-55.4, TOWN_Y, 13.2], r: 0.8 }, view: { from: [-53.7, TOWN_Y + 2.1, 12.1], to: [-54.5, TOWN_Y + 1.75, 11.0], look: [-56, TOWN_Y + 1.46, 8.8] } });
  orb('kist', [-53.39, TOWN_Y + 1.06, 9.8], 1.0, 'close', TOWN_Y + 1.6, { at: V(-52.4, TOWN_Y + 1.8, 9.85), near: { p: [-52.4, TOWN_Y, 9.85], r: 0.6 } });
  orb('paleta', [-53.66, TOWN_Y + 0.68, 9.54], 1.0, 'close', TOWN_Y + 1.2, { at: V(-53.6, TOWN_Y + 1.8, 7.8), near: { p: [-53.6, TOWN_Y, 7.8], r: 0.6 } });
  orb('sesir', [-58.4, TOWN_Y + 0.7, 9.6], 1.0, 'close', TOWN_Y + 1.2, { at: V(-59.8, TOWN_Y + 1.8, 9.6), near: { p: [-59.8, TOWN_Y, 9.6], r: 0.6 } });

  orb('lubenica', [66.6, TOWN_Y + 0.4, -30.4], 2.6, 'close', TOWN_Y + 1.2, { at: V(66.6, TOWN_Y + 2.0, -28.2), near: { p: [66.6, TOWN_Y + 0.12, -28.2], r: 0.8 } });
  orb('smokva', [70, TOWN_Y + 4, -22], 6, 'close', TOWN_Y + 6.6);
  orb('maslina', [32, TOWN_Y + 2.4, 30], 24, 'combo', TOWN_Y + 4.2, { at: V(32, TOWN_Y + 2.2, 17.6), near: { p: [32, TOWN_Y, 17.6], r: 1.2 }, view: { from: [20, 8, 6], to: [44, 8, 6], look: [32, TOWN_Y + 2, 30] } });
  orb('kupina', [58.6, TOWN_Y + 0.9, -20], 3, 'close', TOWN_Y + 1.8, { at: V(58.6, TOWN_Y + 2.0, -22.2), near: { p: [58.6, TOWN_Y + 0.12, -22.2], r: 0.8 } });
  orb('cvrcak', [28, TOWN_Y + 1.2, 25.7], 1.0, 'close', TOWN_Y + 1.6, { at: V(28, TOWN_Y + 1.8, 24.0), near: { p: [28, TOWN_Y, 24.0], r: 0.6 }, view: { from: [26.4, TOWN_Y + 1.6, 23.4], to: [29.6, TOWN_Y + 1.6, 23.4], look: [28, TOWN_Y + 1.2, 25.7] } });
  orb('guster', [54, TOWN_Y + 1.16, -24], 1.0, 'close', TOWN_Y + 1.8, { at: V(54, TOWN_Y + 2.6, -25.4), near: { p: [54, TOWN_Y + 1.1, -25.6], r: 0.5 } });
  // the last: the stećci of Radimlja
  orb('nekropola', [-130, TOWN_Y, -50], 30, 'combo', TOWN_Y + 0.4, { also: ['stecak'], at: V(-150, TOWN_Y + 2.4, -50), near: { p: [-150, TOWN_Y + 0.12, -50], r: 1.4 }, view: { from: [-160, 12, -12], to: [-100, 12, -12], look: [-130, TOWN_Y, -50] }, wideView: { from: [-170, 26, -4], to: [-90, 26, -4], look: [-130, 2, -50], lookTo: [-130, 2, -50] } });
  orb('reljef', [GX + 1.15, TOWN_Y + 1.2, GZ], 3.6, 'close', TOWN_Y + 3.4, { also: ['vitez'], at: V(GX + 2.6, TOWN_Y + 2.4, GZ + 1.6), near: { p: [GX + 2.6, TOWN_Y + 0.12, GZ + 1.6], r: 0.8 }, view: { from: [GX + 4.6, TOWN_Y + 1.6, GZ - 2.2], to: [GX + 4.6, TOWN_Y + 1.6, GZ + 2.2], look: [GX + 1.1, TOWN_Y + 1.2, GZ] } });
  orb('vitez', [GX + 1.15, TOWN_Y + 1.4, GZ], 1.4, 'close', TOWN_Y + 3.4, { at: V(GX + 2.6, TOWN_Y + 2.4, GZ - 1.6), near: { p: [GX + 2.6, TOWN_Y + 0.12, GZ - 1.6], r: 0.8 }, view: { from: [GX + 4.2, TOWN_Y + 1.5, GZ - 1.0], to: [GX + 4.0, TOWN_Y + 1.5, GZ + 1.0], look: [GX + 1.1, TOWN_Y + 1.08, GZ] } });
  orb('jelen', [GX - 1.15, TOWN_Y + 1.2, GZ + 0.5], 1.4, 'close', TOWN_Y + 3.4, { at: V(GX - 2.6, TOWN_Y + 2.4, GZ + 1.4), near: { p: [GX - 2.6, TOWN_Y + 0.12, GZ + 1.4], r: 0.8 }, view: { from: [GX - 4.4, TOWN_Y + 1.5, GZ - 0.6], to: [GX - 4.2, TOWN_Y + 1.5, GZ + 1.6], look: [GX - 1.1, TOWN_Y + 1.26, GZ + 0.5] } });
  orb('stecak', [-130, TOWN_Y + 1.2, -50], 28, 'combo', TOWN_Y + 3.6, {
    stage: 2, at: V(GX, TOWN_Y + 5.2, GZ), view: { from: [-120, 8, -30], to: [-140, 8, -30], look: [-130, TOWN_Y + 1, -50] },
    wideView: { from: [-150, 22, -10], to: [-108, 22, -10], look: [-130, TOWN_Y, -50], lookTo: [-130, TOWN_Y, -50] },
  });

  // ==================== YARDS, STONE WALLS AND GREEN ====================
  // cypresses, figs, pomegranates and mulberries among the houses, dry stone walls round the plots, bushes, poppies and lavender in the grass; all of it clear of the landing places and of the cameras' way to the words
  {
    const Q = rng(414), q = (lo, hi) => lo + Q() * (hi - lo), pick = (l) => l[Math.floor(Q() * l.length)], lanes = [[-62, -26, 14, -26, 4.4], [-62, -32, 14, -32, 5.5], [-220, -4, 220, -4, 8.4], [9, -12, 0, -8, 4], [9, -12, 9, -30, 4], [-7, -7, -7, -18, 7]];
    for (const o of k.orbs) {
      const f = o.focus, n = o.near?.p; lanes.push([f.x, f.z, f.x, f.z, o.view ? Math.min(o.size, 6) * 0.5 : Math.min(o.size * 1.3, 15)]); if (n) lanes.push([n[0], n[2], ...(o.size < 5 ? [f.x, f.z] : [n[0], n[2]]), 1.9]);
      if (o.view) for (const u of [0, 0.25, 0.5, 0.75, 1]) lanes.push([o.view.from[0] + (o.view.to[0] - o.view.from[0]) * u, o.view.from[2] + (o.view.to[2] - o.view.from[2]) * u, o.view.look[0], o.view.look[2], 1.5]);
    }
    const no = [[-50, -24, -64, -40], [-6, 26, -60, -44], [26, 54, -72, -42], [50, 78, -40, -14], [-162, -100, -76, -24], [8, 58, 12, 52], [-64, -48, 2, 16], [105, 200, -110, -10]];
    const clear = (x, z, m) => z < 50 - m && !no.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m) && yards.every(([X, Z]) => Math.max(Math.abs(X - x) - 4.4, Math.abs(Z - z) - 3.7) > m) && lanes.every(([ax, az, bx, bz, w]) => { const dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u) > w + m; });
    const LUMP = new THREE.SphereGeometry(1, 7, 5), CLOD = new THREE.SphereGeometry(1, 5, 3), TALL = new THREE.SphereGeometry(1, 7, 6), STEM = new THREE.CylinderGeometry(0.7, 1, 1, 6, 1, true), used = [];
    const at = (x, z) => HILL(x, z), GL = [['#6f9640', '#46662a'], ['#86a34c', '#5a7530'], ['#5f8a48', '#3a5c2c'], ['#93a75a', '#647638']];
    const cypress = (x, z, s) => { const y = at(x, z); A(STEM, x, y + 0.5 * s, z, { tag: 'town', col: WOOD_D[0], bleed: WOOD_D[1], hull: true }, 0, 0, 0, [0.2 * s, 1.1 * s, 0.2 * s]); A(TALL, x, y + 4.7 * s, z, { tag: 'town', col: pick(['#2f5a3a', '#39663c', '#2c5344']), bleed: '#1a3824', hull: true, sway: 0.05 }, q(0, 3), 0, q(-0.02, 0.02), [0.95 * s, 4.3 * s, 0.95 * s]); };
    const crown = (x, z, s, fruit) => { const y = at(x, z), c = pick(GL), a = q(0, 6.28), L = [[0, 0.1, 3.7, 1.5], [0.4, 1.15, 3.2, 1.05], [2.5, 1.2, 3.35, 1.1], [4.5, 1.05, 3.0, 1.0]].slice(0, Math.hypot(x, z + 16) < 44 ? 4 : 3); A(STEM, x, y + 1.4 * s, z, { tag: 'town', col: '#7a5f45', bleed: '#4c3927', hull: true }, 0, 0, q(-0.05, 0.05), [0.27 * s, 2.9 * s, 0.27 * s]); for (const [u, r, h, k0] of L) A(LUMP, x + Math.cos(a + u) * r * s, y + h * s, z + Math.sin(a + u) * r * s, { tag: 'town', col: h > 3.3 ? c[0] : c[1] === GL[0][1] ? '#5f8436' : c[0], bleed: c[1], hull: true, sway: 0.1 }, a + u, 0, 0, [k0 * s, k0 * 0.86 * s, k0 * s]);
      if (fruit) for (let i = 0; i < 9; i++) { const [u, r, h, k0] = L[1 + i % (L.length - 1)], e = a + u + (i % 5 - 2) * 0.42, t = -0.45 + (i % 4) * 0.26; A(G.ICO0, x + (Math.cos(a + u) * r + Math.cos(e) * Math.cos(t) * k0 * 0.95) * s, y + (h + Math.sin(t) * k0 * 0.82) * s, z + (Math.sin(a + u) * r + Math.sin(e) * Math.cos(t) * k0 * 0.95) * s, { tag: 'town', col: fruit, bleed: '#7e1f14', solid: false, ink: false }, 0, 0, 0, 0.17 * s); } };
    const bush = (x, z, s) => { const y = at(x, z), c = pick(GL), a = q(0, 6.28); for (const [u, r, k0] of [[0, 0, 0.75], [0.6, 0.62, 0.52], [3.4, 0.6, 0.56]]) A(r ? CLOD : LUMP, x + Math.cos(a + u) * r * s, y + k0 * 0.55 * s, z + Math.sin(a + u) * r * s, { tag: 'town', col: c[0], bleed: c[1], hull: true, sway: 0.05 }, a, 0, 0, [k0 * s, k0 * 0.8 * s, k0 * s]); };
    const flowers = (x, z, lav) => { const y = at(x, z); if (lav) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.28 * Math.sqrt(i); A(G.CONE4, x + Math.cos(a) * r, y + 0.26, z + Math.sin(a) * r, { tag: 'town', col: i % 3 ? '#8f78c4' : '#a78fd6', bleed: '#574187', solid: false, ink: false, sway: 0.05 }, a, Math.cos(a) * 0.2, Math.sin(a) * 0.2, [0.1, 0.55, 0.1]); }
      else for (let i = 0; i < 8; i++) { const a = i * 2.4, r = 0.42 * Math.sqrt(i + 0.4), h = q(0.32, 0.5); A(STEM, x + Math.cos(a) * r, y + h / 2, z + Math.sin(a) * r, { tag: 'town', col: '#6f8f3c', bleed: '#4a6424', solid: false, ink: false }, 0, 0, 0, [0.012, h, 0.012]); A(G.CONE8, x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, { tag: 'town', col: i % 3 ? '#e0402a' : '#f0603a', bleed: '#97200f', solid: false, ink: false, sway: 0.05 }, a, Math.PI + 0.15, 0, [0.12, 0.13, 0.12]); } };
    const wall = (x, z, l, ry) => { const y = at(x, z); b.push(mat4(x, y, z, ry)); box(l, 0.85, 0.5, 0, 0.42, 0, { tag: 'town', col: '#cfc6b1', bleed: '#978d76', pat: PAT.blocks, ps: 1.1 }); box(l + 0.1, 0.14, 0.64, 0, 0.9, 0, { tag: 'town', col: '#bdb39c', bleed: '#877d66', solid: false, ink: false }); b.pop(); };
    const spread = (n, x0, x1, z0, z1, gap, m, f) => { let made = 0; for (let i = 0; i < n * 14 && made < n; i++) { const x = q(x0, x1), z = q(z0, z1); if (!clear(x, z, m) || used.some(([X, Z, g]) => Math.hypot(X - x, Z - z) < Math.max(g, gap))) continue; used.push([x, z, gap]); made++; b.object(() => f(x, z)); } };
    for (const [x, z] of yards) if (Math.hypot(x, z + 16) < 78) {      // (a tree or two in every yard, a wall along it)
      const s = z > 0 ? 1 : -1; for (const [ox, oz] of [[5.7, 1.6 * s], [-5.8, -1.4 * s]]) { const X = x + ox, Z = z + oz; if (Q() < 0.62 && clear(X, Z, 0.9) && !used.some(([a, c, g]) => Math.hypot(a - X, c - Z) < g)) { used.push([X, Z, 2.6]); b.object(() => { const p = Q(); if (p < 0.34) cypress(X, Z, q(0.8, 1.15)); else crown(X, Z, q(0.8, 1.1), p > 0.78 ? '#d8402c' : null); }); } }
    }
    spread(16, -100, 100, 7, 48, 6, 2.6, (x, z) => { const l = q(4, 8), ry = pick([0, 0, Math.PI / 2]); if (clear(x + (ry ? 0 : l / 2), z + (ry ? l / 2 : 0), 0.5) && clear(x - (ry ? 0 : l / 2), z - (ry ? l / 2 : 0), 0.5)) wall(x, z, l, ry); });
    spread(12, -100, 104, -100, -40, 6, 2.6, (x, z) => { const l = q(4, 7); if (clear(x + l / 2, z, 0.5) && clear(x - l / 2, z, 0.5)) wall(x, z, l, 0); });
    spread(16, -110, 108, -21.5, -13.5, 7, 1.2, (x, z) => (Q() < 0.5 ? crown(x, z, q(0.75, 1), null) : bush(x, z, q(0.9, 1.3))));      // (the river meadow)
    spread(16, -110, 108, 5.5, 12, 7, 1.2, (x, z) => (Q() < 0.4 ? crown(x, z, q(0.8, 1.05), null) : bush(x, z, q(0.9, 1.3))));
    spread(26, -90, 90, -96, 48, 3, 1.2, (x, z) => bush(x, z, q(0.8, 1.2)));
    spread(34, -80, 90, -40, 30, 2.4, 0.9, (x, z) => flowers(x, z, Q() < 0.35));
  }

  // the olives on the olive trees, dark drops round the crown (last of all and without a random number: so nothing else in the town moves)
  b.object(() => { for (const [x, z] of [[18, 22], [28, 26], [38, 22], [48, 28], [24, 34], [36, 36], [46, 38]]) for (let i = 0; i < 16; i++) { const a = i * 2.4 + x, e = -0.5 + (i % 5) * 0.27; A(G.ICO0, x + Math.cos(a) * Math.cos(e) * 1.68, TOWN_Y + 2.6 + Math.sin(e) * 1.19, z + Math.sin(a) * Math.cos(e) * 1.68, { tag: 'maslina', col: i % 3 ? '#4a4660' : '#6d7a35', bleed: '#2a2638', solid: false, ink: false, sway: 0.08 }, a, 0, 0, [0.09, 0.14, 0.09]); } });
  // the figs on the fig tree ('smokva'), ripe and still green, all round its crown
  b.object(() => { const FIG = new THREE.LatheGeometry([[0, -0.17], [0.12, -0.145], [0.173, -0.05], [0.153, 0.05], [0.077, 0.145], [0.03, 0.21], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 9); for (let i = 0; i < 30; i++) { const a = i * 2.39996, e = -0.6 + (i % 8) * 0.19; A(FIG, 70 + Math.cos(a) * Math.cos(e) * 2.26, TOWN_Y + 5.06 + Math.sin(e) * 1.95, -22 + Math.sin(a) * Math.cos(e) * 2.26, { tag: 'smokva', col: i % 5 === 2 ? '#a3b45a' : i % 2 ? '#7a3f6e' : '#663060', bleed: '#43213a', hull: true, solid: false, sway: 0.12 }, a); } });
  // the two falls: the water bends over the edge in a round lip, and foam boils where it lands
  const BEND = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true, 0, Math.PI / 2).rotateX(-Math.PI / 2);
  for (const [sx, top, low] of [[0, 0.8, -0.2], [40, -0.2, -0.6]]) b.object(() => {
    A(BEND, sx - 0.35, low - 0.08, (R0 + R1) / 2, { tag: 'slap', col: '#dff1f2', bleed: '#8fc6d2', pat: PAT.fall, hatch: 0, ink: false, solid: false }, 0, 0, 0, [0.85, top - low + 0.14, R1 - R0]);
    for (let i = 0; i < 44; i++) A(G.ICO, sx + 0.5 + (i * 0.37) % 0.34, low + 0.02, -9.75 + i * 0.262, { tag: 'slap', col: '#ffffff', bleed: '#cfe6e2', hatch: 0.2, ink: false, hull: true, solid: false, sway: 10.08 }, i, 0, 0, 0.12 + (i * 0.618) % 0.13);
  });

  // what makes a mill of the little stone house ('mlinica'): a worn millstone leaning by the door on a landing of its own, and two sacks of flour, one tied, one open
  b.object(() => {
    const ST = { tag: 'mlinica', col: '#d9d0bd', bleed: '#9b917c' }, CUT = { tag: 'mlinica', col: '#7d735f', bleed: '#544c3d', solid: false, ink: false }, DISC = new THREE.CylinderGeometry(1, 1, 1, 26), r = 0.72, t = 0.2, lean = 0.2;
    box(1.75, 0.38, 1.64, -10.76, 0.93, -7.55, { tag: 'mlinica', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.7 }); box(0.7, 1.5, 0.7, -11.15, -0.02, -7.55, { tag: 'mlinica', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.7 });
    b.push(mat4(-9.83 - r * Math.sin(lean) - (t / 2) * Math.cos(lean), 1.125 + r * Math.cos(lean) + (t / 2) * Math.sin(lean), -7.55, 0, 0, Math.PI / 2 - lean));      // (its own +y looks out from the wall)
    A(DISC, 0, 0, 0, { ...ST, edge: 40, hull: false }, 0, 0, 0, [r, t, r]);
    A(DISC, 0, t / 2 + 0.012, 0, { ...CUT, col: '#2f2a24', bleed: '#1c1814' }, 0, 0, 0, [0.125, 0.02, 0.125]);      // the eye the grain falls through
    for (let i = 0; i < 8; i++) for (const [off, a, c] of [[0.02, 0.19, 0.66], [0.17, 0.3, 0.63]]) { const h = i * Math.PI / 4, m = (a + c) / 2; box(c - a, 0.02, 0.036, Math.cos(h) * m + Math.sin(h) * off, t / 2 + 0.01, -Math.sin(h) * m + Math.cos(h) * off, CUT, h); }      // the furrows that grind
    b.pop();
  });
  b.object(() => {      // (a sack sits broad and square on its bottom. Its rings: [how high, half its width, half its depth, how deep the folds are]; an ear of wheat is printed on its front)
    const SK = { tag: 'mlinica', col: '#f3ead4', bleed: '#ab9770', hull: true }, FL = { tag: 'mlinica', col: '#ffffff', bleed: '#cfd6de', hull: true, solid: false }, EAR = { tag: 'mlinica', col: '#9a5f1c', bleed: '#6b3f10', solid: false, ink: false }, y = 2.0;
    const bag = (R, n = 32) => {
      const v = [], i = []; for (const [h, w, d, f = 0] of R) for (let j = 0; j < n; j++) { const t = j / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), q = (Math.abs(c) ** 3.6 + Math.abs(s) ** 3.6) ** (-1 / 3.6) * (1 + f * Math.cos(t * 8)); v.push(w * c * q, h, d * s * q); }
      for (let r = 0; r < R.length - 1; r++) for (let j = 0; j < n; j++) { const a = r * n + j, c = r * n + (j + 1) % n; i.push(a, a + n, c, c, a + n, c + n); }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(i); g.computeVertexNormals(); return g;
    };
    const ear = (z, lean) => { b.push(mat4(0, 0, z, 0, lean)); box(0.018, 0.17, 0.012, 0, 0.165, 0, EAR); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) A(G.ICO0, s * 0.04, 0.245 + i * 0.056, 0, EAR, 0, 0, -s * 0.5, [0.023, 0.045, 0.014]); A(G.ICO0, 0, 0.485, 0, EAR, 0, 0, 0, [0.022, 0.048, 0.014]); b.pop(); };
    b.push(mat4(-10.36, y, -9.82, -0.7, 0, 0.03));
    A(bag([[0, 0.25, 0.17], [0.035, 0.32, 0.23], [0.16, 0.365, 0.27], [0.36, 0.36, 0.26], [0.55, 0.32, 0.225], [0.67, 0.225, 0.16, 0.05], [0.745, 0.105, 0.085, 0.14], [0.785, 0.082, 0.07, 0.16], [0.83, 0.11, 0.09, 0.2], [0.91, 0.18, 0.14, 0.22], [0.965, 0.205, 0.16, 0.24], [0.93, 0.1, 0.08, 0.2], [0.86, 0.01, 0.01]]), 0, 0, 0, SK);
    A(G.CYL12, 0, 0.785, 0, { ...EAR, col: '#8a4a24', bleed: '#5a2c12' }, 0, 0, 0, [0.1, 0.045, 0.088]); ear(0.306, -0.095); b.pop();
    b.push(mat4(-11.5, y, -9.72, -0.86));      // the other one is open: its edge is rolled down, the flour is heaped in it
    A(bag([[0, 0.26, 0.19], [0.035, 0.33, 0.245], [0.16, 0.37, 0.285], [0.38, 0.355, 0.275], [0.5, 0.345, 0.265], [0.505, 0.385, 0.305], [0.545, 0.405, 0.32], [0.6, 0.39, 0.31], [0.62, 0.35, 0.27], [0.58, 0.32, 0.245], [0.5, 0.31, 0.24]]), 0, 0, 0, SK);
    A(bag([[0.5, 0.33, 0.255], [0.595, 0.3, 0.23], [0.68, 0.2, 0.155], [0.735, 0.09, 0.07], [0.75, 0.005, 0.005]], 20), 0, 0, 0, FL); ear(0.3, -0.05); b.pop();
    A(G.CYL12, -11.85, y + 0.012, -9.08, { ...FL, hull: false, ink: false }, 0.3, 0, 0, [0.36, 0.03, 0.22]);      // and some of it is spilt
  });

  // these cameras are set only now: the planting above keeps clear of every camera's way, so with them it would come out differently in the whole town
  for (const [id, from, to, look] of [
    ['brana', [-30.4, 5.4, 1.4], [-30.0, 4.4, -7.4], [-39.4, 0.9, -4]],      // (from over the river below it: a sill from bank to bank)
    ['kamen', [-68.6, TOWN_Y + 2.6, -25.6], [-66.6, TOWN_Y + 2.3, -25.0], [-64.8, TOWN_Y + 0.85, -30]],
    ['sesir', [-57.7, TOWN_Y + 1.35, 7.8], [-57.1, TOWN_Y + 1.25, 8.1], [-58.4, TOWN_Y + 0.7, 9.6]],      // (from the side: a crown on a brim, the bird whole beside it)
    ['slap', [5.6, 1.35, 0.9], [5.0, 1.1, 0.6], [0.2, 0.35, -4.6]],      // (low, along the whole fall, the swimmer out of the way)
    ['vir', [13.5, 3.6, -8.4], [12.4, 3.2, -7.2], [3.4, 0.5, -3.6]],
    ['zlijeb', [-21.5, 5.6, -1.0], [-20.5, 5.2, -0.4], [-14.2, 1.3, -6.4]],      // (from above: the water running in it, down to the mill)
    ['mlinica', [-20.5, 5.4, 0.2], [-19.0, 5.0, 1.2], [-9.4, 2.4, -6.8]],
    ['mostic', [45.3, 5, 2.9], [44, 4.5, -3.4], [24, 1.9, -4]],
    ['carsija', [-67, 7.2, -21.6], [-62, 6.4, -22.4], [-30, 2.8, -28.6]],
    ['dzamija', [-9.8, 19.8, 27.6], [-18.8, 21.2, 30.6], [-37.5, 14.6, -49]],      // (its minaret whole beside it: without that it is a house)
    ['utvrda', [-44, 66, 18], [-30, 70, 12], [0, 35, 108]],
    ['maslina', [21.7, 5.2, 17], [22.9, 4.9, 16.2], [29.6, 4.2, 26.8]],      // (one near enough to see its olives, the others behind it)
    ['gradina', [119, 41, -25], [128, 42.5, -22], [DC[0], DT, DC[1]]],
    ['pastir', [-64.8, TOWN_Y + 2.3, 61.6], [-65.8, TOWN_Y + 1.9, 62.4], [-71.2, TOWN_Y + 1.0, 67.0]],
    ['slikar', [-52.4, TOWN_Y + 2.3, 11.9], [-53.0, TOWN_Y + 2.0, 11.4], [-56.2, TOWN_Y + 1.2, 9.5]],
    ['stecak', [-124.5, 5.6, -43.4], [-126.5, 5.0, -43.0], [-132.6, TOWN_Y + 1.2, -51.2]],
    ['smokva', [63.2, TOWN_Y + 3.7, -14.2], [64.2, TOWN_Y + 3.6, -13.6], [70, TOWN_Y + 4.4, -22]],      // (near enough to see the figs)
    ['stepenice', [16.6, TOWN_Y + 2.3, -23.4], [15.6, TOWN_Y + 2.1, -22.6], [10, TOWN_Y + 1.5, -33]],      // (from the side: from in front they were a ladder)
    ['puskarnica', [-7.5, bTop - 1.3, 85.0], [-6.5, bTop - 1.4, 84.6], [0.5, bTop - 2.0, 92.4]],      // (along the wall they are in)
  ]) k.orbs.find((o) => o.id === id).view = { from, to, look };

  return k.finish({ start: V(14, TOWN_Y + 0.02, -11.4), fleur: V(GX, TOWN_Y + 20, GZ), leap: V(13, waterAt(13), -2.5), animals });
}
