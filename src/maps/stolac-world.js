// Stolac (summer): the little Bregava running through the town (flowing east, +x) down stepped cascades, with a
// stone mill and its chute, a weir, a deep pool and a little arched bridge; the old town on the north bank (the
// Emperor's Mosque, the čaršija's stone shops with wooden shutters, the walled Begovina, stone stairs, a fountain,
// a garden); painters on the south bank; olive terraces and the long fortress of Vidoški grad on the hill to the
// south; the Illyrian walls of Daorson on a hill to the east; and the stećci of Radimlja on the plain to the west.
import { town, THREE, PAT, V, G, PAL, dynMesh, hipRoofGeo, gableRoofGeo, archBayGeo } from './townkit.js';

export const TOWN_Y = 2.0;
const R0 = -10, R1 = 2;                  // the Bregava between these z
const SEG = [[-160, -40, 1.2], [-40, 0, 0.8], [0, 40, 0.4], [40, 160, 0.0]];      // its stepped reaches: x from, x to, water level
export const waterAt = (x) => (SEG.find(([a, c]) => x >= a && x < c) || SEG[3])[2];
const HC = [0, 110], HR = [100, 42, 56];      // Vidoški grad's hill: centre (x, z) and radii (x, height, z)
export const hillY = (x, z) => -2.5 + HR[1] * Math.sqrt(Math.max(0, 1 - ((x - HC[0]) / HR[0]) ** 2 - ((z - HC[1]) / HR[2]) ** 2));
export const gy = (x, z) => Math.max(TOWN_Y, hillY(x, z));      // the ground or the hill, whichever is higher
const DC = [150, -60], DR = [45, 30, 40];     // Daorson's hill
const HEMI_HI = new THREE.SphereGeometry(1, 56, 28, 0, Math.PI * 2, 0, Math.PI / 2);      // (fine enough that hillY() matches the surface)
const SLABROOF = { col: PAL.SLAB[0], bleed: PAL.SLAB[1], pat: PAT.roof, ps: 1.5 };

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
  const animals = [];

  // ==================== TERRAIN AND THE BREGAVA ====================
  box(520, 4, 520, 0, -4.2, 0, { tag: 'hills', col: '#a8a46c', bleed: '#7c7846', pat: PAT.grass, ink: false });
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
    for (const [sx, top, low] of [[0, 0.8, 0.4], [40, 0.4, 0.0]]) {
      box(0.5, top - low + 0.1, R1 - R0, sx, (top + low) / 2, (R0 + R1) / 2, { tag: 'slap', col: '#e6f4f2', bleed: '#9ed0c8', pat: PAT.fall, hatch: 0, ink: false, solid: false });
      for (let i = 0; i < 7; i++) A(G.ICO, sx + 1.2, low + 0.03, R0 + 0.8 + i * 1.75, { tag: 'slap', col: '#fbfbf6', bleed: '#d9e4e2', hatch: 0.2, solid: false, sway: 10.12 }, rr(0, 3), 0, 0, [rr(0.9, 1.4), 0.16, rr(0.7, 1.1)]);
      box(0.7, top + 0.6, R1 - R0, sx - 0.4, (top + 0.6) / 2 - 0.6, (R0 + R1) / 2, { tag: 'riverbank', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.9 });
    }
  });
  // the mill ('mlinica') standing in the river above the falls, its chute ('zlijeb') bringing it water
  b.object(() => {
    const ML = { tag: 'mlinica', col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.7 };
    for (const [px, pz] of [[-9.6, -9.4], [-4.4, -9.4], [-9.6, -5.2], [-4.4, -5.2]]) box(0.8, 1.6, 0.8, px, 0.0, pz, ML);
    box(6.2, 0.4, 5.2, -7, 0.95, -7.2, ML);
    box(5.6, 2.8, 4.6, -7, 2.55, -7.2, ML);
    A(hipRoofGeo(6.6, 5.6, 1.8), -7, 3.95, -7.2, { tag: 'mlinica', ...SLABROOF });
    box(0.2, 1.8, 1.0, -7, 2.1, -4.85, { tag: 'mlinica', col: '#4a3120', solid: false });
    box(3.0, 0.4, 0.9, -11.4, 1.8, -9.9, ML);      // a little stone walk from the bank to its door
  });
  b.object(() => {
    const ZL = { tag: 'zlijeb', col: '#8a6238', bleed: '#5e4020' };
    box(10, 0.14, 1.0, -15.2, 1.05, -6.2, ZL);
    for (const s of [-1, 1]) box(10, 0.4, 0.1, -15.2, 1.25, -6.2 + s * 0.45, ZL);
    box(10, 0.04, 0.8, -15.2, 1.15, -6.2, { tag: 'zlijeb', col: '#7ad0c4', bleed: '#4aa094', solid: false, ink: false });
    for (const x of [-19, -15, -11]) box(0.16, 1.0, 0.16, x, 0.6, -6.2, ZL);
  });
  // a little arched footbridge ('mostic') over the lower reach
  b.object(() => {
    const MO = { tag: 'mostic', col: '#ddd4c0', bleed: '#b5aa92', pat: PAT.blocks, ps: 0.65 };
    A(archBayGeo(R1 - R0 + 2.4, TOWN_Y + 0.7, R1 - R0 - 1, 0.3, TOWN_Y - 0.2, 2.6, 0.92), 24, 0, (R0 + R1) / 2, MO, Math.PI / 2);
    for (const ox of [-1.2, 1.2]) box(0.25, 0.6, R1 - R0 + 2.4, 24 + ox, TOWN_Y + 1.0, (R0 + R1) / 2, { ...MO, wall: true });
  });
  // a child swimming in the deep pool; crayfish ('rak') on a stone in the shallows
  people.push({ kind: 'swimmer', x: 4, y: 0.4 - 0.08, z: -6, to: [4, -1], speed: 0.6, trunks: true, tag: 'passerby', sc: 0.75 });
  b.object(() => {
    A(G.ICO0, 60, -0.1, -2, { tag: 'riverbank', col: '#bdb5a2', bleed: '#8f8775' }, 0.4, 0, 0, [0.9, 0.35, 0.8]);
    const RK = { tag: 'rak', col: '#7a4a2a', bleed: '#523018', hull: true };
    A(G.SPHERE, 60, 0.32, -2, RK, 0.5, 0, 0, [0.12, 0.07, 0.24]);
    for (const s of [-1, 1]) A(G.SPHERE, 60 + s * 0.14 + 0.1, 0.32, -2 + 0.22, RK, 0.5 + s * 0.4, 0, 0, [0.06, 0.04, 0.11]);
  });

  // ==================== THE OLD TOWN (NORTH BANK) ====================
  box(90, 0.1, 6, -20, TOWN_Y + 0.05, -26, { tag: 'carsija', col: '#d6ccb6', bleed: '#ada28a', pat: PAT.cobble, ps: 0.7 });
  const ducan = (x, t) => b.object(() => {
    box(5, 3, 4, x, TOWN_Y + 1.5, -32, { tag: t, col: SW[0], bleed: SW[1], pat: PAT.blocks, ps: 0.6 });
    A(hipRoofGeo(6, 5, 1.6), x, TOWN_Y + 3, -32, { tag: t, ...SLABROOF });
    box(3.4, 2.0, 0.1, x, TOWN_Y + 1.2, -29.96, { tag: t, col: '#3a3029', solid: false });
    box(3.6, 0.1, 1.0, x, TOWN_Y + 2.45, -29.4, { tag: 'kapci', col: '#7a5232', bleed: '#523418', pat: PAT.planks, ps: 3 }, 0, 0.35, 0);
    box(3.6, 0.1, 0.9, x, TOWN_Y + 0.9, -29.5, { tag: 'kapci', col: '#7a5232', bleed: '#523418', pat: PAT.planks, ps: 3 });
    for (const ox of [-1.2, 0, 1.2]) A(G.SPHERE, x + ox, TOWN_Y + 1.06, -29.5, { tag: t === 'ducan' ? 'ducan' : 'props', col: ['#d8573a', '#8ab03a', '#e8b830'][Math.abs(ox * 10) % 3 | 0], bleed: '#6a4a2a' }, 0, 0, 0, [0.22, 0.14, 0.22]);
  });
  for (const x of [-56, -48, -40, -32, -12, -4, 4]) ducan(x, 'town');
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
  b.object(() => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; A(G.SPHERE, 70 + Math.cos(a) * 1.8, TOWN_Y + 4.4 + rr(-0.5, 0.5), -22 + Math.sin(a) * 1.8, { tag: 'smokva', col: '#6a3a5c', bleed: '#43213a', solid: false }, 0, 0, 0, 0.13); } });
  b.object(() => {
    for (let i = 0; i < 4; i++) A(G.ICO, 57 + i * 1.3, TOWN_Y + 0.7, -20.0, { tag: 'kupina', col: '#4f7a34', bleed: '#34561e', hull: true }, rr(0, 3), 0, 0, [0.8, 0.7, 0.6]);
    for (let i = 0; i < 14; i++) A(G.SPHERE, 56.6 + rr(0, 4.4), TOWN_Y + rr(0.4, 1.3), -19.5 + rr(-0.2, 0.2), { tag: 'kupina', col: '#2a1a2e', bleed: '#160c18', solid: false }, 0, 0, 0, 0.07);
  });
  b.object(() => {
    for (const [x, z] of [[66, -30], [67.6, -30.8], [65.2, -31.6]]) A(G.SPHERE, x, TOWN_Y + 0.4, z, { tag: 'lubenica', col: '#3f7a34', bleed: '#2a5622', hull: true, pat: PAT.planks, ps: 6 }, 0.4, 0, 0, [0.5, 0.42, 0.66]);
    A(G.HEMI, 68.8, TOWN_Y + 0.12, -29.4, { tag: 'lubenica', col: '#e8423a', bleed: '#3f7a34' }, 0, Math.PI / 2, 0, [0.5, 0.2, 0.5]);
  });
  {
    const g = new THREE.Group(); g.position.set(54, TOWN_Y + 1.1, -24); scene.add(g);
    dynMesh(G.SPHERE, 'guster', '#6aa040', '#467028', g, 0, 0.06, 0, [0.07, 0.05, 0.22], 1.0);
    dynMesh(G.CONE4, 'guster', '#5a8a34', '#3a6020', g, 0, 0.06, -0.32, [0.03, 0.26, 0.03], 0).rotation.x = -Math.PI / 2;
    for (const [lx, lz] of [[-0.08, 0.1], [0.08, 0.1], [-0.08, -0.1], [0.08, -0.1]]) dynMesh(G.SPHERE, 'guster', '#5a8a34', '#3a6020', g, lx, 0.03, lz, [0.04, 0.02, 0.04], 0);
    k.birds.push({ g, ry: 0.4, phase: 1.1 });
  }
  // a pile of cut building stone ('kamen')
  b.object(() => { for (let i = 0; i < 8; i++) box(1.2, 0.6, 0.7, -66 + (i % 3) * 1.25, TOWN_Y + 0.3 + Math.floor(i / 3) * 0.6, -30 + (i % 2) * 0.1, { tag: 'kamen', col: '#e3dccb', bleed: '#bbb29e', pat: PAT.blocks, ps: 1.4 }, rr(-0.1, 0.1)); });

  // ==================== THE PAINTERS (SOUTH BANK) ====================
  b.object(() => {
    const SF = { tag: 'stafelaj', col: '#9a6c3e', bleed: '#6b4826' };
    for (const [ox, oz, rx, rz] of [[-0.45, 0, -0.12, 0.2], [0.45, 0, -0.12, -0.2], [0, 0.5, 0.35, 0]]) box(0.07, 2.1, 0.07, -56 + ox, TOWN_Y + 1.0, 9 + oz, SF, 0, rx, rz);
    box(1.1, 0.07, 0.12, -56, TOWN_Y + 0.95, 8.85, SF);
    box(1.2, 0.9, 0.06, -56, TOWN_Y + 1.5, 8.82, { tag: 'platno', col: '#f8f4ea', bleed: '#7ab0c8', pat: PAT.kilim, ps: 2 }, 0, -0.12, 0);
  });
  people.push({ kind: 'chat', x: -56, y: TOWN_Y + 0.04, z: 10.6, ry: Math.PI, tag: 'slikar', top: '#e8e0cc' });
  b.object(() => {
    for (const [x, t] of [[-53.6, 'props'], [-58.4, 'props']]) { box(0.6, 0.06, 0.6, x, TOWN_Y + 0.62, 9.6, { tag: t, col: WOOD_W[0], bleed: WOOD_W[1] }); for (const [ox, oz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) box(0.05, 0.6, 0.05, x + ox, TOWN_Y + 0.3, 9.6 + oz, { tag: t, col: WOOD_W[0], bleed: WOOD_W[1] }); }
    A(G.CYL16, -53.6, TOWN_Y + 0.67, 9.6, { tag: 'paleta', col: '#c89a62', bleed: '#9a6c3e' }, 0.3, 0, 0, [0.28, 0.03, 0.2]);
    for (const [ox, oz, c] of [[-0.1, 0.05, '#d8382c'], [0.06, -0.06, '#2f7fc8'], [0.14, 0.06, '#f2c230'], [-0.02, -0.1, '#3a9a4a']]) A(G.SPHERE, -53.6 + ox, TOWN_Y + 0.7, 9.6 + oz, { tag: 'paleta', col: c, bleed: c, solid: false }, 0, 0, 0, [0.04, 0.02, 0.04]);
    A(G.CYL12, -53.35, TOWN_Y + 0.78, 9.85, { tag: 'props', col: '#c8d8e0', bleed: '#9ab0bc' }, 0, 0, 0, [0.07, 0.2, 0.07]);
    for (const a of [-0.2, 0.15]) A(G.CYL, -53.35 + a * 0.2, TOWN_Y + 1.0, 9.85, { tag: 'kist', col: '#a8743f', bleed: '#7a5126' }, 0, 0, a, [0.015, 0.4, 0.015]);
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
  {
    const g = new THREE.Group(); g.position.set(28, TOWN_Y + 1.2, 25.68); scene.add(g);
    dynMesh(G.SPHERE, 'cvrcak', '#5a5a3a', '#3a3a22', g, 0, 0, 0, [0.06, 0.12, 0.04], 1.0);
    for (const s of [-1, 1]) dynMesh(G.BOX, 'cvrcak', '#c8d8d0', '#9ab0a8', g, s * 0.05, -0.02, -0.02, [0.06, 0.16, 0.01], 0);
  }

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
  const TPX = 11.4, TPZ = 94.6, TPY = bTop;
  b.object(() => {      // the cannon ('top') on the rampart walk, aimed out over the town
    A(G.CYL12, TPX, TPY + 0.85, TPZ - 0.7, { tag: 'top', col: '#3a3d42', bleed: '#202226' }, 0, Math.PI / 2 - 0.12, 0, [0.24, 2.0, 0.24]);
    for (const s of [-1, 1]) A(G.CYL16, TPX + s * 0.45, TPY + 0.36, TPZ - 0.1, { tag: 'top', col: '#6a4a2a', bleed: '#4a3018' }, 0, 0, Math.PI / 2, [0.34, 0.1, 0.34]);
    box(0.7, 0.36, 1.1, TPX, TPY + 0.42, TPZ + 0.15, { tag: 'top', col: '#7a5a3a', bleed: '#523a22' });
  });
  // the great oak ('hrast') on the slope; sheep ('ovca') and their shepherd ('pastir')
  const OX = -52, OZ = 78; tree(OX, gy(OX, OZ), OZ, 1.5, 'round', 'hrast', '#5f8a3a', '#3f6224');
  for (const [x, z, ry] of [[-64, 66, 0.4], [-60, 70, -1.0], [-68, 72, 2.0], [-56, 64, 0.9], [-66, 61, -2.2]]) animals.push({ tag: 'ovca', x, y: gy(x, z), z, ry });
  people.push({ kind: 'trvShepherd', x: -72, y: gy(-72, 68) + 0.04, z: 68, ry: Math.PI / 2, tag: 'pastir' });

  // ==================== DAORSON: THE HILLFORT AND ITS GIANT WALLS ====================
  A(HEMI_HI, DC[0], -2.5, DC[1], { tag: 'hills', col: '#a8a46c', bleed: '#7c7846', pat: PAT.grass, hull: true }, 0, 0, 0, DR);
  const DT = -2.5 + DR[1];
  box(22, 3, 18, DC[0], DT - 1.2, DC[1], { tag: 'gradina', col: '#b8b48a', bleed: '#8c8862', pat: PAT.grass });
  b.object(() => {
    for (let i = 0; i < 9; i++) A(G.ICO0, DC[0] - 9.6, DT + 0.9 + (i % 2) * 1.6, DC[1] - 7 + Math.floor(i / 2) * 3.4, { tag: 'zidine', col: '#cfc6b0', bleed: '#a29a84', hull: true }, rr(0, 6), 0, 0, [rr(1.4, 1.9), rr(1.0, 1.3), rr(1.4, 1.8)]);
  });
  A(G.ICO0, DC[0] - 9.4, DT + 2.0, DC[1] + 8, { tag: 'gromada', col: '#d8cfb8', bleed: '#aba28a', hull: true }, 0.6, 0, 0, [2.6, 2.2, 2.4]);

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
    box(0.1, 0.8, 0.36, GX + 1.15, TOWN_Y + 1.0, GZ, VI);
    A(G.SPHERE, GX + 1.16, TOWN_Y + 1.55, GZ, VI, 0, 0, 0, [0.06, 0.15, 0.13]);
    box(0.1, 0.64, 0.1, GX + 1.15, TOWN_Y + 1.6, GZ - 0.32, VI, 0, -0.25, 0);
    box(0.1, 0.12, 0.26, GX + 1.15, TOWN_Y + 1.98, GZ - 0.4, VI);
    box(0.1, 0.7, 0.07, GX + 1.15, TOWN_Y + 0.8, GZ + 0.3, VI, 0, 0.35, 0);
  });
  b.object(() => {      // the stag ('jelen') of the hunting scene on the west face
    const JE = { tag: 'jelen', col: '#bdb39a', bleed: '#8e8570' };
    box(0.1, 0.32, 0.8, GX - 1.15, TOWN_Y + 1.1, GZ + 0.4, JE);
    for (const z of [0.1, 0.7]) box(0.1, 0.4, 0.07, GX - 1.15, TOWN_Y + 0.75, GZ + z, JE);
    box(0.1, 0.36, 0.12, GX - 1.15, TOWN_Y + 1.35, GZ + 0.85, JE, 0, -0.4, 0);
    for (const dz of [-0.12, 0.12]) box(0.1, 0.4, 0.04, GX - 1.15, TOWN_Y + 1.7, GZ + 0.95 + dz, JE, 0, dz * 3, 0);
  });

  // ==================== HOUSES, TREES, PEOPLE ====================
  {
    const keep = [[-62, 10, -36, -22], [-48, -26, -60, -42], [-4, 24, -58, -26], [26, 54, -68, -44], [52, 76, -38, -16], [-70, -62, -32, -28], [-158, -104, -72, -28], [-62, -50, 4, 14]];
    const placed = [];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5) && placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 10);
    for (let x = -100; x <= 110; x += 12) for (let z = -100; z <= -18; z += 11) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (!free(hx, hz) || R() < 0.22) continue; placed.push([hx, hz]);
      house({ x: hx, y: TOWN_Y, z: hz, w: rr(6.2, 7.6), d: rr(5.0, 6.0), h: rr(2.8, 3.2), ry: rr(-0.1, 0.1), floors: R() < 0.45 ? 2 : 1, roof: 'slab', walls: SW });
    }
    for (let x = -100; x <= 100; x += 13) for (let z = 14; z <= 44; z += 12) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (hx > 10 && hx < 56) continue;      // (the olive terraces)
      if (!free(hx, hz) || R() < 0.35) continue; placed.push([hx, hz]);
      house({ x: hx, y: TOWN_Y, z: hz, w: rr(6.2, 7.4), d: rr(5.0, 5.8), h: rr(2.8, 3.1), ry: Math.PI + rr(-0.1, 0.1), roof: 'slab', walls: SW });
    }
  }
  for (const [x, z, kind, c1, c2] of [[-70, 6, 'cypress', '#2f5a36', '#1c3b22'], [70, 8, 'cypress', '#2f5a36', '#1c3b22'], [-90, -14, 'round', '#6f9640', '#4a6b26'], [90, -14, 'round', '#6f9640', '#4a6b26'], [-20, 8, 'willow', '#8fb050', '#64822f'], [60, 8, 'willow', '#8fb050', '#64822f'], [-96, -14, 'cypress', '#2f5a36', '#1c3b22']]) tree(x, TOWN_Y, z, 1.1, kind, 'riverbank', c1, c2);
  k.hills([[-200, 60, 60, 40, 90], [200, 60, 60, 40, 90], [0, -220, 160, 40, 50], [-210, -120, 60, 40, 60]], ['#a8a46c', '#7c7846']);
  people.push({ kind: 'walk', x: -50, y: TOWN_Y + 0.1, z: -25.4, to: [8, -25.4], speed: 0.8, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  people.push({ kind: 'walk', x: 4, y: TOWN_Y + 0.1, z: -26.8, to: [-56, -26.8], speed: 0.9, tag: 'passerby' });
  people.push({ kind: 'chat', x: -22.4, y: TOWN_Y + 0.1, z: -27.0, ry: 0.4, tag: 'passerby' });
  people.push({ kind: 'sell', x: -20, y: TOWN_Y + 0.04, z: -31.0, ry: 0, tag: 'passerby' });

  // ==================== THE ORBS ====================
  orb('slap', [0.5, 0.6, -4], 10, 'combo', 1.6, {
    stage: 0, at: V(2.6, TOWN_Y + 2.4, -12.4), near: { p: [2.6, TOWN_Y, -12.4], r: 1.6 },
    view: { from: [12, 4.6, -18], to: [12, 4.6, 6], look: [0.5, 0.6, -4] },
    wideView: { from: [24, 12, -26], to: [24, 12, 14], look: [0, 0.6, -4], lookTo: [0, 0.6, -4] },
  });
  orb('mlinica', [-7, 2.6, -7.2], 7, 'close', 5.6);
  orb('zlijeb', [-15.2, 1.2, -6.2], 6, 'close', 2.2, { at: V(-15.2, TOWN_Y + 2.2, -12.2), near: { p: [-15.2, TOWN_Y, -12.2], r: 1.0 }, view: { from: [-20, 4.6, -16], to: [-10, 4.6, -16], look: [-15.2, 1.2, -6.2] } });
  orb('brana', [-40, 1.2, -4], 10, 'close', 2.2, { at: V(-40, TOWN_Y + 2.2, -12.2), near: { p: [-40, TOWN_Y, -12.2], r: 1.0 }, view: { from: [-30, 4.6, -18], to: [-50, 4.6, -18], look: [-40, 1.0, -4] } });
  orb('vir', [5, 0.4, -4], 8, 'close', 1.0, { at: V(7, 2.6, -2.4), swim: { p: [7, 0.4, -2.4], r: 2.2 } });
  orb('mostic', [24, TOWN_Y + 0.6, -4], 12, 'close', TOWN_Y + 1.6, { at: V(24, TOWN_Y + 2.8, -4), near: { p: [24, TOWN_Y + 0.7, -4], r: 1.4 } });
  orb('rak', [60.1, 0.32, -1.9], 1.4, 'close', 0.8, { at: V(60, 2.2, -5.4), swim: { p: [60, 0, -5.4], r: 1.6 } });

  orb('carsija', [-20, TOWN_Y, -26], 30, 'combo', TOWN_Y + 0.4, { at: V(-62, TOWN_Y + 2.4, -26), near: { p: [-62, TOWN_Y, -26], r: 1.4 }, view: { from: [-60, 8, -14], to: [20, 8, -14], look: [-20, TOWN_Y + 1, -28] } });
  orb('ducan', [-20, TOWN_Y + 2, -32], 6, 'close', TOWN_Y + 4.8);
  orb('kapci', [-32, TOWN_Y + 2.4, -29.4], 4, 'close', TOWN_Y + 3.0, { at: V(-33.4, TOWN_Y + 2.2, -27.0), near: { p: [-33.4, TOWN_Y + 0.1, -27.0], r: 0.9 } });
  orb('dzamija', [-40, TOWN_Y + 4, -52], 13, 'close', TOWN_Y + 11.4);
  orb('munara', [-32, TOWN_Y + 12, -45.4], 6, 'close', TOWN_Y + 27, { at: V(-30.2, TOWN_Y + 19, -45.4), near: { p: [-30.7, TOWN_Y + 17.175, -45.4], r: 0.6 } });
  orb('begovina', [40, TOWN_Y + 4, -58], 20, 'combo', TOWN_Y + 9.4, { view: { from: [26, 14, -34], to: [54, 14, -34], look: [40, TOWN_Y + 3, -58] } });
  orb('stepenice', [10, TOWN_Y + 1.5, -34.5], 6, 'close', TOWN_Y + 3.4, { at: V(10, TOWN_Y + 2.4, -28.8), near: { p: [10, TOWN_Y + 0.1, -28.8], r: 1.0 } });
  orb('cesma', [-26, TOWN_Y + 1.2, -29.4], 2.6, 'close', TOWN_Y + 2.6, { at: V(-26, TOWN_Y + 2.2, -27.4), near: { p: [-26, TOWN_Y + 0.1, -27.4], r: 0.9 } });
  orb('basta', [64, TOWN_Y + 0.2, -27], 18, 'combo', TOWN_Y + 0.6, { at: V(58.4, TOWN_Y + 2.2, -34.0), near: { p: [58.4, TOWN_Y + 0.12, -34.0], r: 1.0 }, view: { from: [50, 10, -13], to: [78, 10, -12], look: [64, TOWN_Y, -27] } });
  orb('kamen', [-64.8, TOWN_Y + 0.8, -30], 4, 'close', TOWN_Y + 1.6, { at: V(-64.8, TOWN_Y + 2.2, -27.6), near: { p: [-64.8, TOWN_Y, -27.6], r: 0.9 } });

  orb('utvrda', [0, 34, 112], 50, 'combo', 42, { at: V(-20, hillY(-20, 112) + 2.4, 112), near: { p: [-20, hillY(-20, 112), 112], r: 2.0 }, view: { from: [-40, 50, 50], to: [40, 50, 50], look: [0, 34, 112] }, wideView: { from: [-60, 60, 20], to: [60, 60, 20], look: [0, 30, 112], lookTo: [0, 30, 112] } });
  orb('bedem', [1, bTop - 2, 94], 16, 'close', bTop + 0.4, { at: V(1, bTop + 2.2, 95.4), near: { p: [1, bTop, 95.4], r: 1.0 } });
  orb('puskarnica', [1, bTop - 2.4, 92.4], 6, 'close', bTop - 1.4, { at: V(-1.2, bTop + 2.2, 95.4), near: { p: [-1.2, bTop, 95.4], r: 0.9 }, view: { from: [-4, bTop - 1.6, 86], to: [6, bTop - 1.6, 86], look: [1, bTop - 2.4, 92.4] } });
  orb('kula', [KX, KY + 8, KZ], 10, 'close', KY + 15.6);
  orb('top', [TPX, TPY + 0.8, TPZ - 0.5], 2.6, 'close', TPY + 1.8, { at: V(TPX - 2.6, TPY + 2.2, TPZ + 0.4), near: { p: [TPX - 2.6, TPY, TPZ + 0.4], r: 0.9 }, view: { from: [TPX - 3, TPY + 2.2, TPZ + 5], to: [TPX + 3, TPY + 2.2, TPZ + 5], look: [TPX, TPY + 0.8, TPZ - 0.4] } });
  orb('hrast', [OX, gy(OX, OZ) + 6, OZ], 9, 'close', gy(OX, OZ) + 9.6);
  orb('ovca', [-63, gy(-63, 67) + 0.7, 67], 8, 'close', gy(-63, 67) + 1.6, { at: V(-58, gy(-58, 74) + 2.2, 74), near: { p: [-58, gy(-58, 74), 74], r: 1.2 } });
  orb('pastir', [-72, gy(-72, 68) + 1, 68], 2.6, 'close', gy(-72, 68) + 2.4, { view: { from: [-82, gy(-82, 58) + 3.2, 58], to: [-64, gy(-64, 56) + 3.2, 56], look: [-72, gy(-72, 68) + 1, 68] }, at: V(-74, gy(-74, 70.6) + 2.2, 70.6), near: { p: [-74, gy(-74, 70.6), 70.6], r: 0.9 } });

  orb('gradina', [DC[0], DT, DC[1]], 20, 'combo', DT + 0.6, { at: V(DC[0] + 6, DT + 2.4, DC[1]), near: { p: [DC[0] + 6, DT + 0.3, DC[1]], r: 1.6 }, view: { from: [110, 40, -20], to: [130, 44, -16], look: [DC[0], DT, DC[1]] }, wideView: { from: [110, 50, 10], to: [170, 50, 10], look: [DC[0], DT, DC[1]], lookTo: [DC[0], DT, DC[1]] } });
  orb('zidine', [DC[0] - 9.6, DT + 1.6, DC[1]], 14, 'close', DT + 3.4, { at: V(DC[0] - 6.2, DT + 2.4, DC[1] - 4), near: { p: [DC[0] - 6.2, DT + 0.3, DC[1] - 4], r: 1.0 }, view: { from: [DC[0] + 2, DT + 6, DC[1] + 10], to: [DC[0] + 2, DT + 6, DC[1] - 10], look: [DC[0] - 9.6, DT + 1.6, DC[1]] } });
  orb('gromada', [DC[0] - 9.4, DT + 2, DC[1] + 8], 5, 'close', DT + 4.4);

  orb('slikar', [-56, TOWN_Y + 1, 10.6], 2.4, 'close', TOWN_Y + 2.2, { at: V(-57.8, TOWN_Y + 2.2, 11.8), near: { p: [-57.8, TOWN_Y, 11.8], r: 0.8 } });
  orb('stafelaj', [-56, TOWN_Y + 1.0, 9.0], 2.4, 'close', TOWN_Y + 2.4, { at: V(-56, TOWN_Y + 2.2, 7.2), near: { p: [-56, TOWN_Y, 7.2], r: 0.8 }, view: { from: [-59, TOWN_Y + 2.0, 5.6], to: [-53, TOWN_Y + 2.0, 5.6], look: [-56, TOWN_Y + 1.2, 9] } });
  orb('platno', [-56, TOWN_Y + 1.5, 8.82], 1.6, 'close', TOWN_Y + 2.4, { at: V(-55.6, TOWN_Y + 2.6, 13.0), near: { p: [-55.4, TOWN_Y, 13.2], r: 0.8 }, view: { from: [-57.6, TOWN_Y + 1.9, 12.4], to: [-54.4, TOWN_Y + 1.9, 12.4], look: [-56, TOWN_Y + 1.5, 8.8] } });
  orb('kist', [-53.35, TOWN_Y + 1.0, 9.85], 1.0, 'close', TOWN_Y + 1.6, { at: V(-52.4, TOWN_Y + 1.8, 9.85), near: { p: [-52.4, TOWN_Y, 9.85], r: 0.6 } });
  orb('paleta', [-53.6, TOWN_Y + 0.68, 9.6], 1.0, 'close', TOWN_Y + 1.2, { at: V(-53.6, TOWN_Y + 1.8, 7.8), near: { p: [-53.6, TOWN_Y, 7.8], r: 0.6 } });
  orb('sesir', [-58.4, TOWN_Y + 0.7, 9.6], 1.0, 'close', TOWN_Y + 1.2, { at: V(-59.8, TOWN_Y + 1.8, 9.6), near: { p: [-59.8, TOWN_Y, 9.6], r: 0.6 } });

  orb('lubenica', [66.6, TOWN_Y + 0.4, -30.4], 2.6, 'close', TOWN_Y + 1.2, { at: V(66.6, TOWN_Y + 2.0, -28.2), near: { p: [66.6, TOWN_Y + 0.12, -28.2], r: 0.8 } });
  orb('smokva', [70, TOWN_Y + 4, -22], 6, 'close', TOWN_Y + 6.6);
  orb('maslina', [32, TOWN_Y + 2.4, 30], 24, 'combo', TOWN_Y + 4.2, { at: V(32, TOWN_Y + 2.2, 17.6), near: { p: [32, TOWN_Y, 17.6], r: 1.2 }, view: { from: [20, 8, 6], to: [44, 8, 6], look: [32, TOWN_Y + 2, 30] } });
  orb('kupina', [58.6, TOWN_Y + 0.9, -20], 3, 'close', TOWN_Y + 1.8, { at: V(58.6, TOWN_Y + 2.0, -22.2), near: { p: [58.6, TOWN_Y + 0.12, -22.2], r: 0.8 } });
  orb('cvrcak', [28, TOWN_Y + 1.2, 25.7], 1.0, 'close', TOWN_Y + 1.6, { at: V(28, TOWN_Y + 1.8, 24.0), near: { p: [28, TOWN_Y, 24.0], r: 0.6 }, view: { from: [26.4, TOWN_Y + 1.6, 23.4], to: [29.6, TOWN_Y + 1.6, 23.4], look: [28, TOWN_Y + 1.2, 25.7] } });
  orb('guster', [54, TOWN_Y + 1.16, -24], 1.0, 'close', TOWN_Y + 1.8, { at: V(54, TOWN_Y + 2.6, -25.4), near: { p: [54, TOWN_Y + 1.1, -25.6], r: 0.5 } });
  // the last: the stećci of Radimlja
  orb('nekropola', [-130, TOWN_Y, -50], 30, 'combo', TOWN_Y + 0.4, { at: V(-150, TOWN_Y + 2.4, -50), near: { p: [-150, TOWN_Y + 0.12, -50], r: 1.4 }, view: { from: [-160, 12, -12], to: [-100, 12, -12], look: [-130, TOWN_Y, -50] }, wideView: { from: [-170, 26, -4], to: [-90, 26, -4], look: [-130, 2, -50], lookTo: [-130, 2, -50] } });
  orb('reljef', [GX + 1.15, TOWN_Y + 1.2, GZ], 3.6, 'close', TOWN_Y + 3.4, { at: V(GX + 2.6, TOWN_Y + 2.4, GZ + 1.6), near: { p: [GX + 2.6, TOWN_Y + 0.12, GZ + 1.6], r: 0.8 }, view: { from: [GX + 4.6, TOWN_Y + 1.6, GZ - 2.2], to: [GX + 4.6, TOWN_Y + 1.6, GZ + 2.2], look: [GX + 1.1, TOWN_Y + 1.2, GZ] } });
  orb('vitez', [GX + 1.15, TOWN_Y + 1.4, GZ], 1.4, 'close', TOWN_Y + 3.4, { at: V(GX + 2.6, TOWN_Y + 2.4, GZ - 1.6), near: { p: [GX + 2.6, TOWN_Y + 0.12, GZ - 1.6], r: 0.8 }, view: { from: [GX + 3.4, TOWN_Y + 1.5, GZ - 1.0], to: [GX + 3.4, TOWN_Y + 1.5, GZ + 1.0], look: [GX + 1.1, TOWN_Y + 1.4, GZ] } });
  orb('jelen', [GX - 1.15, TOWN_Y + 1.2, GZ + 0.5], 1.4, 'close', TOWN_Y + 3.4, { at: V(GX - 2.6, TOWN_Y + 2.4, GZ + 1.4), near: { p: [GX - 2.6, TOWN_Y + 0.12, GZ + 1.4], r: 0.8 }, view: { from: [GX - 3.4, TOWN_Y + 1.4, GZ - 0.6], to: [GX - 3.4, TOWN_Y + 1.4, GZ + 1.6], look: [GX - 1.1, TOWN_Y + 1.2, GZ + 0.5] } });
  orb('stecak', [-130, TOWN_Y + 1.2, -50], 28, 'combo', TOWN_Y + 3.6, {
    stage: 2, at: V(GX, TOWN_Y + 5.2, GZ), view: { from: [-120, 8, -30], to: [-140, 8, -30], look: [-130, TOWN_Y + 1, -50] },
    wideView: { from: [-150, 22, -10], to: [-108, 22, -10], look: [-130, TOWN_Y, -50], lookTo: [-130, TOWN_Y, -50] },
  });

  return k.finish({ start: V(6, TOWN_Y + 0.02, -14), fleur: V(GX, TOWN_Y + 20, GZ), animals });
}
