// Peručica (autumn): Sutjeska National Park. The Sutjeska runs through the valley (east, +x); south of it the meadow
// of Tjentište with the great monument of 1943 and a campsite; north of it the primeval forest of golden beeches and
// dark firs, with its giants (the huge fir with its roots, the old beech with its bark and a dormouse in its hollow, a
// fallen giant), mushrooms, a bear and her cub, a stag, a wolf, a hedgehog; in the north-west the Skakavac waterfall
// leaps from a cliff into its pool and runs down a gorge to the river; a chamois on the cliff, an eagle overhead,
// fog in the valley, and far to the north-east Maglić with the first snow on its peak.
import { town, THREE, PAT, V, G, PAL, dynMesh, gableRoofGeo } from './townkit.js';

export const TOWN_Y = 2.0;
export const R0 = 54, R1 = 66;                  // the Sutjeska between these z
export const WY = TOWN_Y - 0.7;                 // its water
const CL = { x0: -124, x1: -56, z0: -112, z1: -70, top: TOWN_Y + 44 };      // the cliff block of the waterfall
export const FALL = { x: -90, z: -69.2 };
export const POOL = { x: -90, z: -62, r: 6 };
export const STREAM = { x: -90, z0: -57, z1: R0, w: 2.4 };
const BEECH = [['#e8b438', '#b07818'], ['#d8802c', '#9a4c14'], ['#c8642a', '#8a3a14'], ['#e6c45a', '#a88a22']];
const FIR = ['#2f5a3c', '#1c3a26'];

export function buildPerucicaWorld(scene) {
  const k = town(scene, {
    seed: 1962, sun: [0.42, 0.5, 0.75], water: [1, 0],
    light: { glow: [1.0, 0.86, 0.6], tint: [1.06, 0.98, 0.88], shadow: [0.54, 0.5, 0.6] }, sky: ['#a8cce4', '#e8d2a8'],
  });
  const { A, box, rr, R, orb, people, tree, b } = k;
  const { WOOD_D, WOOD_W } = PAL;
  const animals = [], leafEmitters = [];
  k.bigTags('prasuma', 'bukva', 'jela', 'planina', 'rijeka', 'magla');
  k.lateTags('lisce', 'vrganj', 'lisicarka', 'lisaj', 'markacija', 'snijeg', 'puh', 'jez');
  const FLOOR = { tag: 'hills', col: '#a89a5a', bleed: '#7c6c34', pat: PAT.grass, ink: false };
  const MEADOW = { tag: 'hills', col: '#a4b058', bleed: '#788434', pat: PAT.grass, ink: false };
  const STONE = { tag: 'hills', col: '#b4ae9e', bleed: '#868070' };

  // ==================== THE GROUND AND THE SUTJESKA ====================
  box(600, 6, 300 + R0, 0, TOWN_Y - 3, R0 - (300 + R0) / 2, FLOOR);
  box(600, 6, 300 - R1, 0, TOWN_Y - 3, R1 + (300 - R1) / 2, MEADOW);
  box(600, 2, R1 - R0 + 0.4, 0, TOWN_Y - 2.8, (R0 + R1) / 2, { tag: 'riverbank', col: '#4a6a58', bleed: '#2e4a3a', ink: false });
  box(600, 0.12, R1 - R0 + 0.2, 0, WY - 0.06, (R0 + R1) / 2, { tag: 'rijeka', col: '#4aa6a0', bleed: '#2a7a74', pat: PAT.water, hatch: 0, water: true, ink: false });
  b.object(() => {      // the stony banks
    for (let x = -296; x < 296; x += rr(2.2, 4.4)) for (const z of [R0 + 0.3, R1 - 0.3]) A(G.ICO, x, TOWN_Y - 0.55, z + rr(-0.3, 0.3), { tag: 'riverbank', col: '#c0b8a6', bleed: '#8e8674', hull: true }, rr(0, 3), 0, 0, [rr(0.7, 1.3), 0.6, rr(0.6, 1.0)]);
  });
  // a trout ('pastrmka') at the surface, circling in a slow pool
  {
    const g = new THREE.Group(); g.position.set(20, WY - 0.04, 60); scene.add(g);
    dynMesh(G.SPHERE, 'pastrmka', '#8a8a6a', '#5a5a42', g, 0, 0, 0, [0.12, 0.1, 0.42], 1.0);
    dynMesh(G.SPHERE, 'pastrmka', '#e89a8a', '#b86a5a', g, 0, -0.02, 0, [0.1, 0.06, 0.34], 0);
    dynMesh(G.CONE4, 'pastrmka', '#7a7a5a', '#4a4a32', g, 0, 0, -0.46, [0.12, 0.2, 0.03], 0).rotation.x = -Math.PI / 2;
    k.fish.push({ g, home: V(20, WY - 0.04, 60), rx: 1.6, rz: 1.0, speed: 0.35, phase: 0 });
  }
  // the wooden footbridge ('most')
  b.object(() => {
    const MO = { tag: 'most', col: '#8a6238', bleed: '#5e4020' };
    box(3, 0.3, R1 - R0 + 5, -30, TOWN_Y + 0.15, (R0 + R1) / 2, { ...MO, pat: PAT.planks, ps: 3 });
    for (const sx of [-1.4, 1.4]) {
      box(0.1, 0.1, R1 - R0 + 5, -30 + sx, TOWN_Y + 1.2, (R0 + R1) / 2, { ...MO, wall: true });
      for (let z = R0 - 2.4; z <= R1 + 2.41; z += 2.4) box(0.12, 1.0, 0.12, -30 + sx, TOWN_Y + 0.75, z, { ...MO, wall: true });
    }
    for (const z of [R0 + 3, R1 - 3]) box(0.5, 2, 0.5, -30, TOWN_Y - 1, z, MO);
  });

  // ==================== TJENTIŠTE: THE MONUMENT AND THE CAMP ====================
  // the monument ('spomenik'): two great grey wings of concrete facing each other across a narrow pass
  b.object(() => {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(7.4, 0); s.lineTo(9.2, 5.6); s.lineTo(8.4, 12.6); s.lineTo(6.0, 18.6); s.lineTo(3.4, 19.4); s.lineTo(1.6, 15.0); s.lineTo(0, 9.0); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 4.2, bevelEnabled: false }); geo.translate(0, 0, -2.1);
    const SP = { tag: 'spomenik', col: '#c4c0b6', bleed: '#94908a', pat: PAT.blocks, ps: 0.25 };
    A(geo, 3.2, TOWN_Y, 120, SP, 0);
    A(geo, -3.2, TOWN_Y, 120, SP, Math.PI);
    box(26, 0.2, 14, 0, TOWN_Y + 0.1, 120, { tag: 'town', col: '#d2cdc0', bleed: '#a6a194', pat: PAT.cobble, ps: 0.5, solid: false });
  });
  box(4, 0.08, 50, 0, TOWN_Y + 0.04, 92, { tag: 'town', col: '#cfc4a8', bleed: '#a89c7e', pat: PAT.cobble, ps: 0.4, solid: false });
  // the campsite: the tent ('sator'), the campfire ('vatra') in its ring of stones, the pot ('lonac') over it
  b.object(() => {
    A(gableRoofGeo(3.4, 2.8, 1.8), 60, TOWN_Y, 96, { tag: 'sator', col: '#e8782a', bleed: '#b04c12' }, 0.4);
    box(0.06, 1.4, 0.06, 60 - Math.cos(0.4) * 1.75, TOWN_Y + 0.7, 96 + Math.sin(0.4) * 1.75, { tag: 'sator', col: '#5a5e64', bleed: '#383b40' });
    A(G.CONE4, 60 + Math.cos(0.4) * 1.72, TOWN_Y + 0.6, 96 - Math.sin(0.4) * 1.72, { tag: 'sator', col: '#3a2a20', bleed: '#201610', solid: false }, Math.PI / 4 + 0.4, 0, 0, [0.7, 1.2, 0.06]);
  });
  b.object(() => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; A(G.ICO0, 56 + Math.cos(a) * 0.8, TOWN_Y + 0.12, 101 + Math.sin(a) * 0.8, { tag: 'props', col: '#b4ae9e', bleed: '#868070' }, a, 0, 0, [0.24, 0.16, 0.2]); } });
  b.object(() => {
    for (const a of [0.3, 1.9, 3.6]) A(G.CYL, 56 + Math.cos(a) * 0.2, TOWN_Y + 0.16, 101 + Math.sin(a) * 0.2, { tag: 'vatra', col: '#6a4a2a', bleed: '#46301a' }, a, 0, Math.PI / 2 - 0.3, [0.06, 0.8, 0.06]);
    A(G.CONE8, 56, TOWN_Y + 0.45, 101, { tag: 'vatra', col: '#f2a62a', bleed: '#e05a1a', solid: false, ink: false, sway: 0.2 }, 0, 0, 0, [0.32, 0.7, 0.32]);
    A(G.CONE8, 56.05, TOWN_Y + 0.4, 101.05, { tag: 'vatra', col: '#ffe08a', bleed: '#f2a62a', solid: false, ink: false, sway: 0.25 }, 0, 0, 0, [0.16, 0.45, 0.16]);
  });
  b.object(() => {
    for (const a of [0, 2.1, 4.2]) A(G.CYL, 56 + Math.cos(a) * 0.55, TOWN_Y + 0.75, 101 + Math.sin(a) * 0.55, { tag: 'props', col: '#6a5a4a', bleed: '#463a2e' }, -a, 0, 0.36, [0.04, 1.6, 0.04]);
    A(G.CYL16, 56, TOWN_Y + 0.98, 101, { tag: 'lonac', col: '#2a2a2c', bleed: '#141416' }, 0, 0, 0, [0.26, 0.3, 0.26]);
    box(0.02, 0.4, 0.02, 56, TOWN_Y + 1.32, 101, { tag: 'lonac', col: '#5a5e64', solid: false });
  });
  k.smoke.push(V(56, TOWN_Y + 1.6, 101));
  people.push({ kind: 'chat', x: 58.6, y: TOWN_Y + 0.04, z: 102.6, ry: -2.2, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#3a6a9a', top: '#8a4a3a' });

  // ==================== THE TRAIL, THE RANGER AND THE HIKER ====================
  box(3, 0.08, 64, -30, TOWN_Y + 0.04, 18, { tag: 'town', col: '#b8a47e', bleed: '#8c7a56', pat: PAT.cobble, ps: 0.4, solid: false });
  // the signpost ('putokaz') at the north end of the bridge, the walking stick ('stap') leaning on it
  b.object(() => {
    const PU = { tag: 'putokaz', col: '#9a6c3e', bleed: '#6b4826' };
    box(0.2, 2.8, 0.2, -26.4, TOWN_Y + 1.4, 46, PU);
    box(1.8, 0.36, 0.08, -25.6, TOWN_Y + 2.4, 46, { ...PU, col: '#e8d8a8', bleed: '#c4b484' }, 0.3);
    box(1.6, 0.36, 0.08, -27.2, TOWN_Y + 1.9, 46, { ...PU, col: '#e8d8a8', bleed: '#c4b484' }, -0.4);
    A(G.CONE4, -24.7, TOWN_Y + 2.4, 46.3, { ...PU, col: '#e8d8a8', bleed: '#c4b484' }, 0.3, 0, -Math.PI / 2, [0.2, 0.3, 0.05]);
  });
  b.object(() => { A(G.CYL, -26.1, TOWN_Y + 0.68, 46.5, { tag: 'stap', col: '#7a5432', bleed: '#523418' }, 0, 0.2, 0.12, [0.04, 1.4, 0.04]); });
  people.push({ kind: 'chat', x: -25.4, y: TOWN_Y + 0.04, z: 43.6, ry: 2.8, tag: 'cuvar', beanie: true, hatCol: '#3a4a2a', top: '#4a6a3a' });
  people.push({ kind: 'walk', x: -30.6, y: TOWN_Y + 0.08, z: 36, to: [-30.6, 4], speed: 0.7, tag: 'planinar', top: '#c8452c', beanie: true, hatCol: '#e8b830' });
  // the trail marker ('markacija'): a red and white ring painted round a beech by the trail
  const MK = [-35.4, 26];
  tree(MK[0], TOWN_Y, MK[1], 1.3, 'round', 'bukva', ...BEECH[0]);
  b.object(() => {
    for (const [y, c] of [[2.0, '#c8302a'], [2.16, '#f4f2ea'], [2.32, '#c8302a']]) A(G.CYL16, MK[0], TOWN_Y + y, MK[1], { tag: 'markacija', col: c, bleed: c, solid: false, ink: false }, 0, 0, 0, [0.385, 0.16, 0.385]);
  });

  // ==================== THE PRIMEVAL FOREST ====================
  // the great fir: its trunk ('deblo') wider than a car, its roots ('korijen') gripping the ground
  const GF = [-12, -24];
  b.object(() => {
    A(G.CYL12, GF[0], TOWN_Y + 14, GF[1], { tag: 'deblo', col: '#6a5040', bleed: '#46342a', pat: PAT.planks, ps: 6 }, 0, 0, 0, [1.9, 28, 1.9]);
    A(G.CONE8, GF[0], TOWN_Y + 1.2, GF[1], { tag: 'deblo', col: '#6a5040', bleed: '#46342a' }, 0, 0, 0, [2.6, 2.4, 2.6]);
  });
  b.object(() => { for (const [ty, r, hh] of [[16, 7, 8], [22, 5.6, 7], [27, 4.2, 6], [31.5, 2.6, 5], [35, 1.2, 3]]) A(G.CONE8, GF[0], TOWN_Y + ty, GF[1], { tag: 'jela', col: FIR[0], bleed: FIR[1], hull: true, sway: 0.03 }, 0, 0, 0, [r, hh, r]); });
  b.object(() => {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + 0.3, l = rr(2.6, 3.6);
      A(G.CYL, GF[0] + Math.cos(a) * (1.7 + l / 2 * 0.9), TOWN_Y + 0.3, GF[1] + Math.sin(a) * (1.7 + l / 2 * 0.9), { tag: 'korijen', col: '#5e4636', bleed: '#3e2e24' }, -a, 0, Math.PI / 2 - 0.22, [0.34, l, 0.3]);
    }
  });
  // the old beech: its furrowed bark ('kora'), a dormouse ('puh') looking out of a hollow
  const OB = [16, -8];
  b.object(() => {
    A(G.CYL12, OB[0], TOWN_Y + 9, OB[1], { tag: 'kora', col: '#9a968c', bleed: '#6a665e' }, 0, 0, 0, [1.4, 18, 1.4]);
    for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), y = rr(0.6, 12); A(G.BOX, OB[0] + Math.cos(a) * 1.38, TOWN_Y + y, OB[1] + Math.sin(a) * 1.38, { tag: 'kora', col: '#86827a', bleed: '#5a5650', solid: false }, -a, 0, 0, [0.08, rr(0.8, 2.2), 0.2]); }
  });
  b.object(() => { for (const [ox, oy, oz, s] of [[0, 21, 0, 7.4], [-4, 18.4, 2, 4.6], [4, 18.6, -2, 4.4], [1, 24.6, 1, 4.2]]) A(G.ICO, OB[0] + ox, TOWN_Y + oy, OB[1] + oz, { tag: 'bukva', col: BEECH[1][0], bleed: BEECH[1][1], hull: true, sway: 0.08 }, 0, 0, 0, [s, s * 0.7, s]); });
  leafEmitters.push({ x: OB[0], y: TOWN_Y + 16, z: OB[1], r: 6 });
  b.object(() => {
    A(G.SPHERE, OB[0], TOWN_Y + 3.2, OB[1] + 1.38, { tag: 'puh', col: '#2a2420', bleed: '#16120f', solid: false }, 0, 0, 0, [0.42, 0.56, 0.08]);
    A(G.SPHERE, OB[0], TOWN_Y + 3.14, OB[1] + 1.46, { tag: 'puh', col: '#9a948a', bleed: '#6a645a', hull: true }, 0, 0, 0, [0.16, 0.13, 0.15]);
    for (const s of [-1, 1]) A(G.SPHERE, OB[0] + s * 0.1, TOWN_Y + 3.27, OB[1] + 1.5, { tag: 'puh', col: '#9a948a', bleed: '#6a645a' }, 0, 0, 0, [0.05, 0.05, 0.03]);
    for (const s of [-1, 1]) A(G.SPHERE, OB[0] + s * 0.06, TOWN_Y + 3.17, OB[1] + 1.6, { tag: 'puh', col: '#16120f', solid: false }, 0, 0, 0, 0.025);
  });
  // the fallen giant ('trupac') with its torn-up root plate
  b.object(() => {
    const TR = { tag: 'trupac', col: '#7a6450', bleed: '#4e3e30', pat: PAT.planks, ps: 5 };
    A(G.CYL12, 0, TOWN_Y + 1.0, 22, TR, 0, 0, Math.PI / 2, [1.0, 20, 1.0]);
    A(G.CYL16, -10.2, TOWN_Y + 2.0, 22, { ...TR, col: '#6a5440', pat: PAT.none }, 0, 0, Math.PI / 2, [2.6, 0.6, 2.6]);
    for (let i = 0; i < 6; i++) A(G.ICO, rr(-8, 8), TOWN_Y + 1.9, 22 + rr(-0.3, 0.3), { tag: 'trupac', col: '#6a8a3a', bleed: '#4a6a22', solid: false }, 0, 0, 0, [rr(0.8, 1.6), 0.16, 0.6]);
  });
  // porcini ('vrganj') by the log, chanterelles ('lisicarka') among the great fir's roots
  b.object(() => {
    for (const [ox, oz, s] of [[0, 0, 1], [0.6, 0.4, 0.75], [-0.4, 0.5, 0.6]]) {
      A(G.CYL12, 4 + ox, TOWN_Y + 0.15 * s, 24.4 + oz, { tag: 'vrganj', col: '#efe4c8', bleed: '#c4b894' }, 0, 0, 0, [0.14 * s, 0.3 * s, 0.14 * s]);
      A(G.HEMI, 4 + ox, TOWN_Y + 0.28 * s, 24.4 + oz, { tag: 'vrganj', col: '#8a5a32', bleed: '#5e3a1e', hull: true }, 0, 0, 0, [0.28 * s, 0.18 * s, 0.28 * s]);
    }
  });
  b.object(() => {
    for (const [ox, oz] of [[0, 0], [0.3, 0.2], [-0.25, 0.3], [0.1, -0.3], [0.45, -0.1]]) A(G.CONE8, GF[0] + 4.6 + ox, TOWN_Y + 0.1, GF[1] + 2.2 + oz, { tag: 'lisicarka', col: '#f2b02a', bleed: '#c47a0e' }, 0, Math.PI, 0, [0.12, 0.2, 0.12]);
  });
  // the fallen leaves ('lisce') thick on the floor, a hedgehog ('jez') rustling in them
  b.object(() => {
    A(G.CYL16, 26, TOWN_Y + 0.04, 8, { tag: 'lisce', col: '#d08a30', bleed: '#9a5a18', pat: PAT.fall, solid: false, ink: false }, 0, 0, 0, [6, 0.06, 5]);
    for (let i = 0; i < 40; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 5.4; A(G.CYL, 26 + Math.cos(a) * r, TOWN_Y + 0.09, 8 + Math.sin(a) * r * 0.85, { tag: 'lisce', col: BEECH[i % 4][0], bleed: BEECH[i % 4][1], solid: false, ink: false }, rr(0, 3), 0, 0, [0.16, 0.02, 0.1]); }
  });
  b.object(() => {
    A(G.SPHERE, 27, TOWN_Y + 0.2, 9, { tag: 'jez', col: '#6a5644', bleed: '#46382a', hull: true }, 0.6, 0, 0, [0.26, 0.2, 0.32]);
    for (let i = 0; i < 18; i++) { const a = rr(0, 6.28), e = rr(0.2, 1.2); A(G.CONE4, 27 + Math.cos(a) * 0.2 * Math.cos(e), TOWN_Y + 0.22 + Math.sin(e) * 0.14, 9 + Math.sin(a) * 0.24 * Math.cos(e), { tag: 'jez', col: '#3e3226', bleed: '#2a2018', solid: false }, a, 0, e - Math.PI / 2, [0.03, 0.16, 0.03]); }
    A(G.CONE8, 27 + Math.sin(0.6) * 0.32, TOWN_Y + 0.17, 9 + Math.cos(0.6) * 0.32, { tag: 'jez', col: '#c8a888', bleed: '#9a7a5a' }, 0, Math.PI / 2, 0.6, [0.08, 0.2, 0.08]);
  });
  // lichen ('lisaj') hanging from an old fir's low branch
  const LF = [-40, 4];
  b.object(() => {
    A(G.CYL, LF[0], TOWN_Y + 7, LF[1], { tag: 'jela', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.42, 14, 0.42]);
    for (const [ty, r, hh] of [[10, 3.2, 4], [13, 2.4, 3.4], [15.6, 1.6, 2.8], [17.6, 0.8, 2]]) A(G.CONE8, LF[0], TOWN_Y + ty, LF[1], { tag: 'jela', col: FIR[0], bleed: FIR[1], hull: true, sway: 0.04 }, 0, 0, 0, [r, hh, r]);
    A(G.CYL, LF[0] + 1.9, TOWN_Y + 3.5, LF[1], { tag: 'jela', col: '#6a5a4a', bleed: '#463a2e' }, 0, 0, Math.PI / 2 - 0.1, [0.08, 3.4, 0.08]);
  });
  b.object(() => { for (let i = 0; i < 9; i++) A(G.CONE4, LF[0] + 0.8 + i * 0.3, TOWN_Y + 3.05 + i * 0.03, LF[1] + rr(-0.12, 0.12), { tag: 'lisaj', col: '#c8d0b0', bleed: '#98a080', solid: false, sway: 0.05 }, rr(0, 3), Math.PI, 0, [0.07, rr(0.5, 0.8), 0.07]); });
  // the bear ('medvjed') and her cub ('mladunce'), ambling along the edge of the clearing once the forest wakes
  const bear = (tagName, s, a, bb, ph) => {
    const g = new THREE.Group(); g.position.copy(a); scene.add(g);
    const C = ['#6a4a30', '#46301c'];
    dynMesh(G.SPHERE, tagName, C[0], C[1], g, 0, 0.9 * s, 0, [0.55 * s, 0.55 * s, 0.95 * s], 1.0);
    dynMesh(G.SPHERE, tagName, C[0], C[1], g, 0, 1.12 * s, 0.82 * s, [0.36 * s, 0.34 * s, 0.38 * s], 1.0);
    dynMesh(G.SPHERE, tagName, '#8a6a4a', '#5e4630', g, 0, 1.02 * s, 1.16 * s, [0.16 * s, 0.14 * s, 0.18 * s], 0);
    for (const sx of [-1, 1]) dynMesh(G.SPHERE, tagName, C[0], C[1], g, sx * 0.22 * s, 1.42 * s, 0.76 * s, 0.1 * s, 0);
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) dynMesh(G.CYL, tagName, C[1], '#2e1e10', g, sx * 0.3 * s, 0.32 * s, sz * 0.55 * s, [0.17 * s, 0.64 * s, 0.17 * s], 0);
    const ryAB = Math.atan2(bb.x - a.x, bb.z - a.z); g.rotation.y = ryAB;
    k.walkers.push({ g, a, b: bb, speed: 0.06, ph, ryAB });
    return g;
  };
  bear('medvjed', 1.45, V(52, TOWN_Y, -22), V(66, TOWN_Y, -6), 0);
  bear('mladunce', 0.6, V(54.6, TOWN_Y, -24.4), V(68.6, TOWN_Y, -8.4), -0.25);
  // the stag ('jelen') in the clearing
  animals.push({ kind: 'deer', tag: 'jelen', x: 78, y: TOWN_Y, z: 18, ry: -2.2, roam: 4 });
  // the wolf ('vuk') watching from the trees
  b.object(() => {
    const VU = { tag: 'vuk', col: '#8a8680', bleed: '#5e5a54' };
    A(G.SPHERE, -54, TOWN_Y + 0.72, -30, { ...VU, hull: true }, 0.7, 0, 0, [0.32, 0.34, 0.7]);
    A(G.SPHERE, -54 + Math.sin(0.7) * 0.72, TOWN_Y + 1.0, -30 + Math.cos(0.7) * 0.72, { ...VU, hull: true }, 0.7, 0, 0, [0.22, 0.22, 0.26]);
    A(G.CONE8, -54 + Math.sin(0.7) * 1.0, TOWN_Y + 0.94, -30 + Math.cos(0.7) * 1.0, VU, 0.7, Math.PI / 2, 0, [0.1, 0.3, 0.1]);
    for (const sx of [-1, 1]) A(G.CONE4, -54 + Math.sin(0.7) * 0.66 + Math.cos(0.7) * sx * 0.11, TOWN_Y + 1.26, -30 + Math.cos(0.7) * 0.66 - Math.sin(0.7) * sx * 0.11, VU, 0.7, 0, 0, [0.06, 0.16, 0.04]);
    for (const [fx, fz] of [[-0.16, 0.4], [0.16, 0.4], [-0.16, -0.4], [0.16, -0.4]]) A(G.CYL, -54 + Math.sin(0.7) * fz + Math.cos(0.7) * fx, TOWN_Y + 0.25, -30 + Math.cos(0.7) * fz - Math.sin(0.7) * fx, VU, 0, 0, 0, [0.07, 0.5, 0.07]);
    A(G.CYL, -54 - Math.sin(0.7) * 0.86, TOWN_Y + 0.56, -30 - Math.cos(0.7) * 0.86, VU, 0.7, -0.8, 0, [0.08, 0.6, 0.08]);
  });
  // the giants of the primeval forest ('prasuma'), and the forest floor under them
  const giants = [[-30, -50], [6, -48], [30, -34], [-36, -14], [40, -60], [-6, -70], [24, -78], [-42, -58]];
  for (const [x, z] of giants) tree(x, TOWN_Y, z, rr(2.8, 3.4), 'spruce', 'prasuma', '#2c5638', '#1a3624');
  b.object(() => { A(G.CYL16, 0, TOWN_Y + 0.03, -46, { tag: 'prasuma', col: '#8a8a48', bleed: '#5e5e2c', pat: PAT.grass, solid: false, ink: false }, 0, 0, 0, [56, 0.04, 38]); });

  // ==================== SKAKAVAC: THE CLIFF, THE WATERFALL, THE POOL AND THE GORGE ====================
  b.object(() => { box(CL.x1 - CL.x0, CL.top + 2, CL.z1 - CL.z0, (CL.x0 + CL.x1) / 2, (CL.top - 2) / 2, (CL.z0 + CL.z1) / 2, { tag: 'hills', col: '#a8a294', bleed: '#7c7668' }); box(CL.x1 - CL.x0, 0.2, CL.z1 - CL.z0, (CL.x0 + CL.x1) / 2, CL.top + 0.1, (CL.z0 + CL.z1) / 2, { tag: 'hills', col: '#8a9a4a', bleed: '#5e6e2c', pat: PAT.grass }); });
  b.object(() => {      // the cliff face ('litica'): rock masses heaped up the wall, the fall's notch left clear
    const LI = { tag: 'litica', col: '#bab4a6', bleed: '#8a8476', hull: true };
    for (let y0 = TOWN_Y + 4; y0 < CL.top - 1; y0 += 6.4) {
      let x = CL.x0 + rr(2, 5);
      while (x < CL.x1 - 2) { const sx = rr(4.4, 7), y = y0 + rr(-1, 1); if (Math.abs(x - FALL.x) > sx + 2.4) A(G.ICO, x, y, CL.z1 + 0.5, LI, rr(-0.3, 0.3), 0, rr(-0.25, 0.25), [sx, rr(3.0, 3.8), rr(1.3, 2.0)]); x += sx * rr(1.25, 1.6); }
    }
  });
  b.object(() => {      // the cliff's flanks: the same rock masses down its sides, so it reads as a crag, not a block
    const LI = { tag: 'litica', col: '#bab4a6', bleed: '#8a8476', hull: true };
    for (const [x, sx] of [[CL.x1 + 0.5, 1], [CL.x0 - 0.5, -1]]) for (let y0 = TOWN_Y + 4; y0 < CL.top - 1; y0 += 6.4) {
      let z = CL.z0 + rr(2, 5);
      while (z < CL.z1 - 1) { const sz = rr(4.4, 7); A(G.ICO, x, y0 + rr(-1, 1), z, LI, rr(-0.3, 0.3), 0, rr(-0.25, 0.25), [rr(1.3, 2.0), rr(3.0, 3.8), sz]); z += sz * rr(1.25, 1.6); }
    }
  });
  A(G.HEMI, (CL.x0 + CL.x1) / 2, CL.top, (CL.z0 + CL.z1) / 2 - 2, { tag: 'hills', col: '#8a9a4a', bleed: '#5e6e2c', pat: PAT.grass, hull: true }, 0, 0, 0, [30, 9, 17]);
  for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 0.8, x = (CL.x0 + CL.x1) / 2 + Math.cos(a) * r * 30, z = (CL.z0 + CL.z1) / 2 - 2 + Math.sin(a) * r * 17, y = CL.top + 9 * Math.sqrt(Math.max(0, 1 - r * r)) - 0.6; if (R() < 0.5) tree(x, y, z, rr(1.1, 1.4), 'spruce', 'jela', ...FIR, { solid: false }); else { const c = BEECH[Math.floor(R() * 4)]; tree(x, y, z, rr(1.1, 1.4), 'round', 'bukva', c[0], c[1], { solid: false }); } }
  b.object(() => {      // the waterfall ('slap'): a white ribbon from the top into the pool
    const SL = { tag: 'slap', col: '#e8f4f8', bleed: '#9ccad8', pat: PAT.water, hatch: 0, solid: false, ink: false };
    box(3.2, CL.top - TOWN_Y - 0.6, 0.3, FALL.x, (CL.top + TOWN_Y) / 2 + 0.3, FALL.z, { ...SL, sway: 10.04 });
    box(2.2, CL.top - TOWN_Y - 0.6, 0.2, FALL.x + 0.3, (CL.top + TOWN_Y) / 2 + 0.3, FALL.z + 0.3, { ...SL, col: '#ffffff', sway: 10.06 });
    for (let i = 0; i < 6; i++) A(G.ICO, FALL.x + rr(-2, 2), TOWN_Y + 0.4, FALL.z + 1.6 + rr(0, 2), { ...SL, col: '#ffffff', sway: 10.08 }, 0, 0, 0, [rr(1.0, 1.6), 0.6, rr(0.8, 1.2)]);
  });
  b.object(() => {      // the plunge pool ('vir')
    A(new THREE.CylinderGeometry(1, 1, 1, 28), POOL.x, TOWN_Y + 0.03, POOL.z, { tag: 'vir', col: '#3e8e94', bleed: '#226468', pat: PAT.water, hatch: 0, water: true, ink: false }, 0, 0, 0, [POOL.r, 0.1, POOL.r * 0.9]);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; A(G.ICO, POOL.x + Math.cos(a) * (POOL.r + 0.3), TOWN_Y + 0.2, POOL.z + Math.sin(a) * (POOL.r * 0.9 + 0.3), { tag: 'vir', col: '#b0aa9c', bleed: '#827c6e', hull: true, solid: false }, a, 0, 0, [rr(0.6, 1.0), 0.4, rr(0.5, 0.8)]); }
  });
  // the stream down the gorge to the river
  box(STREAM.w, 0.08, STREAM.z1 - STREAM.z0 + 2, STREAM.x, TOWN_Y + 0.03, (STREAM.z0 + STREAM.z1) / 2, { tag: 'kanjon', col: '#5aa8b0', bleed: '#2e7a84', pat: PAT.water, hatch: 0, water: true, ink: false });
  b.object(() => {      // the gorge's walls ('kanjon') on both sides of the stream below the pool
    for (const sx of [-1, 1]) for (let z = POOL.z + 7; z < -20; z += rr(3.6, 5.2)) A(G.ICO, STREAM.x + sx * rr(5.2, 6.4), TOWN_Y + rr(2.4, 4.4), z, { tag: 'kanjon', col: '#b0aa9c', bleed: '#827c6e', hull: true }, rr(0, 3), 0, 0, [rr(2.4, 3.4), rr(3.4, 5.2), rr(2.4, 3.2)]);
  });
  // the fire salamander ('dazdevnjak') on a wet stone by the pool
  b.object(() => {
    A(G.ICO, -82.6, TOWN_Y + 0.25, -60, { tag: 'props', col: '#a8a294', bleed: '#7c7668', hull: true }, 0, 0, 0, [1.0, 0.4, 0.8]);
    const DZ = { tag: 'dazdevnjak', col: '#1e1c1a', bleed: '#0e0d0c' };
    A(G.SPHERE, -82.6, TOWN_Y + 0.68, -60, { ...DZ, hull: true }, 0.4, 0, 0, [0.07, 0.05, 0.26]);
    A(G.SPHERE, -82.6 + Math.sin(0.4) * 0.26, TOWN_Y + 0.68, -60 + Math.cos(0.4) * 0.26, DZ, 0.4, 0, 0, [0.06, 0.045, 0.08]);
    A(G.CONE4, -82.6 - Math.sin(0.4) * 0.34, TOWN_Y + 0.66, -60 - Math.cos(0.4) * 0.34, DZ, 0.4, -Math.PI / 2, 0, [0.04, 0.24, 0.03]);
    for (const [ox, oz] of [[0.02, 0.12], [-0.03, 0], [0.03, -0.1], [0, 0.2]]) A(G.SPHERE, -82.6 + ox, TOWN_Y + 0.72, -60 + oz, { tag: 'dazdevnjak', col: '#f2c41a', bleed: '#c4920a', solid: false }, 0, 0, 0, [0.035, 0.02, 0.05]);
  });
  // the chamois ('divokoza') on the cliff top beside the fall
  b.object(() => {
    const DK = { tag: 'divokoza', col: '#8a6a4a', bleed: '#5e4630' }, X = -84.6, Y = CL.top, Z = -72;
    A(G.SPHERE, X, Y + 0.75, Z, { ...DK, hull: true }, 0, 0, 0, [0.24, 0.26, 0.48]);
    A(G.SPHERE, X, Y + 1.12, Z + 0.46, { ...DK, col: '#e8dcc4', bleed: '#b8ac94', hull: true }, 0, 0, 0, [0.13, 0.15, 0.17]);
    for (const sx of [-1, 1]) A(G.CYL, X + sx * 0.06, Y + 1.32, Z + 0.42, { tag: 'divokoza', col: '#2a2420', bleed: '#16120f' }, 0, -0.4, 0, [0.02, 0.2, 0.02]);
    for (const [fx, fz] of [[-0.12, 0.28], [0.12, 0.28], [-0.12, -0.28], [0.12, -0.28]]) A(G.CYL, X + fx, Y + 0.25, Z + fz, DK, 0, 0, 0, [0.045, 0.5, 0.045]);
  });

  // ==================== THE MOUNTAIN, THE FOG AND THE EAGLE ====================
  // Maglić ('planina') far to the north-east, the first snow ('snijeg') on its peak
  b.object(() => {
    A(G.CONE8, 150, TOWN_Y + 73, -290, { tag: 'planina', col: '#9a968a', bleed: '#6e6a5e', solid: false }, 0.2, 0, 0, [120, 150, 100]);
    A(G.CONE8, 70, TOWN_Y + 46, -270, { tag: 'planina', col: '#8e8a7e', bleed: '#646054', solid: false }, 0.6, 0, 0, [80, 96, 70]);
  });
  b.object(() => { A(G.CONE8, 150, TOWN_Y + 148 - 20.5, -290, { tag: 'snijeg', col: '#f7f9fc', bleed: '#c8d4e4', solid: false }, 0.2, 0, 0, [33.6, 41, 28]); A(G.CONE8, 70, TOWN_Y + 94 - 12.5, -270, { tag: 'snijeg', col: '#f7f9fc', bleed: '#c8d4e4', solid: false }, 0.6, 0, 0, [21.4, 25.6, 18.7]); });
  // fog ('magla') lying low along the valley to the east
  b.object(() => { for (const [x, z, s] of [[110, 40, 1.4], [140, 70, 1.6], [170, 30, 1.3], [96, 80, 1.1], [190, 64, 1.5]]) for (const [ox, oz, r] of [[-3, 0, 4], [0, 1, 5], [3.4, -0.6, 4.4], [6, 0.6, 3.4]]) A(G.ICO, x + ox * s, TOWN_Y + 2.4, z + oz * s, { tag: 'magla', col: '#f8f6f0', bleed: '#dedad0', hatch: 0.2, solid: false, hull: true, sway: -18 }, 0, 0, 0, [r * s, 1.1 * s, r * 0.8 * s]); });
  // the eagle ('orao') circling high over the forest
  {
    const g = new THREE.Group(); scene.add(g);
    dynMesh(G.SPHERE, 'orao', '#5a4030', '#3a281c', g, 0, 0, 0, [0.3, 0.26, 0.8], 1.0);
    dynMesh(G.SPHERE, 'orao', '#e8dcc4', '#b8ac94', g, 0, 0.12, 0.7, 0.2, 1.0);
    dynMesh(G.CONE4, 'orao', '#e8b830', '#b08418', g, 0, 0.08, 0.92, [0.06, 0.18, 0.05], 0).rotation.x = Math.PI / 2;
    const wings = [-1, 1].map((s) => { const w = new THREE.Group(); g.add(w); dynMesh(G.BOX, 'orao', '#4a3424', '#2e2016', w, s * 1.2, 0, 0, [2.2, 0.06, 0.7], 0); return w; });
    k.flyers.push({ g, wings, c: V(10, 48, -40), rx: 30, rz: 24, ry: 2, speed: 0.12, phase: 0.6, flap: 1.2 });
  }

  // ==================== THE FOREST AND THE HILLS AROUND ====================
  {
    const keep = [[CL.x0 - 4, CL.x1 + 4, CL.z0 - 4, CL.z1 + 10], [STREAM.x - 8, STREAM.x + 8, -60, R0], [STREAM.x - 13, STREAM.x + 13, -60, -16], [-34, -24, -10, R0], [44, 92, -30, 34], [GF[0] - 7, GF[0] + 9, GF[1] - 6, GF[1] + 7], [OB[0] - 6, OB[0] + 6, OB[1] - 6, OB[1] + 6],
      [-12, 12, 18, 34], [18, 34, 0, 16], [LF[0] - 5, LF[0] + 7, LF[1] - 4, LF[1] + 7], [-24, 0, -44, -28], [-58, -50, -34, -26], [-38, -26, 20, 50], [-6, 6, -32, -20]];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 2 && x < x1 + 2 && z > z0 - 2 && z < z1 + 2) && giants.every(([gx, gz]) => Math.hypot(gx - x, gz - z) > 9);
    for (let i = 0; i < 420; i++) {
      const x = rr(-210, 210), z = rr(-170, R0 - 4);
      if (!free(x, z)) continue;
      if (R() < 0.55) { const c = BEECH[Math.floor(R() * 4)]; tree(x, TOWN_Y, z, rr(1.2, 1.7), 'round', 'bukva', c[0], c[1]); if (R() < 0.25) leafEmitters.push({ x, y: TOWN_Y + 6, z, r: 2.6 }); }
      else tree(x, TOWN_Y, z, rr(1.1, 1.6), 'spruce', 'jela', ...FIR);
    }
    for (const [x, z] of [[-60, 40], [-70, 30], [36, 44], [100, 44]]) tree(x, TOWN_Y, z, 1.3, 'round', 'javor', '#d83a24', '#9a1e12');
    for (let i = 0; i < 70; i++) { const x = rr(-220, 220), z = rr(R1 + 8, 220); if (Math.abs(x) < 90 && z < 160) continue; const c = BEECH[Math.floor(R() * 4)]; if (R() < 0.6) tree(x, TOWN_Y, z, rr(1.1, 1.5), 'round', 'hills', c[0], c[1]); else tree(x, TOWN_Y, z, rr(1.1, 1.5), 'spruce', 'hills', ...FIR); }
  }
  k.hills([[-260, -60, 90, 60, 120], [260, 120, 90, 50, 120], [0, 300, 200, 40, 60], [-250, 200, 80, 40, 80]], ['#9a8a4a', '#6e5e2a']);

  // ==================== THE ORBS ====================
  // the first: the Sutjeska by the bridge
  orb('rijeka', [-10, WY, (R0 + R1) / 2], 30, 'combo', TOWN_Y, {
    stage: 0, at: V(-18, WY + 2.4, (R0 + R1) / 2), swim: { p: [-18, WY, (R0 + R1) / 2], r: 3.0 },
    view: { from: [-30, 8, R1 + 22], to: [10, 8, R1 + 22], look: [-10, WY, (R0 + R1) / 2] },
    wideView: { from: [-50, 18, R1 + 40], to: [30, 18, R1 + 40], look: [-10, 2, R0], lookTo: [-10, 2, R0] },
  });
  orb('most', [-30, TOWN_Y + 0.6, (R0 + R1) / 2], 10, 'close', TOWN_Y + 2.6, { at: V(-30, TOWN_Y + 2.6, (R0 + R1) / 2), near: { p: [-30, TOWN_Y + 0.3, (R0 + R1) / 2], r: 1.0 }, view: { from: [-42, 5, R1 + 8], to: [-20, 5, R1 + 8], look: [-30, TOWN_Y, (R0 + R1) / 2] } });
  orb('pastrmka', [20, WY, 60], 3, 'close', WY + 0.6, { at: V(20, WY + 2.2, 63.4), swim: { p: [20, WY, 63.4], r: 1.4 }, view: { from: [17, WY + 2.6, 64.6], to: [23, WY + 2.6, 64.6], look: [20, WY, 60] } });
  orb('spomenik', [0, TOWN_Y + 9, 120], 24, 'combo', TOWN_Y + 21, { at: V(0, TOWN_Y + 2.4, 108), near: { p: [0, TOWN_Y, 108], r: 1.2 }, view: { from: [-20, 9, 94], to: [20, 9, 94], look: [0, TOWN_Y + 8, 120] }, wideView: { from: [-30, 20, 84], to: [30, 20, 84], look: [0, 8, 122], lookTo: [0, 8, 122] } });
  orb('sator', [60, TOWN_Y + 0.9, 96], 4, 'close', TOWN_Y + 2.6, { at: V(62.6, TOWN_Y + 2.2, 98.4), near: { p: [62.6, TOWN_Y, 98.4], r: 0.9 }, view: { from: [64, TOWN_Y + 2.4, 101], to: [57, TOWN_Y + 2.4, 101.4], look: [60, TOWN_Y + 0.9, 96] } });
  orb('vatra', [56, TOWN_Y + 0.4, 101], 2, 'close', TOWN_Y + 2.2, { at: V(54, TOWN_Y + 2.2, 102.4), near: { p: [54, TOWN_Y, 102.4], r: 0.8 }, view: { from: [53.4, TOWN_Y + 1.8, 104], to: [55.6, TOWN_Y + 1.8, 104.4], look: [56, TOWN_Y + 0.5, 101] } });
  orb('lonac', [56, TOWN_Y + 1.0, 101], 1.6, 'close', TOWN_Y + 2.4, { at: V(56, TOWN_Y + 2.2, 98.6), near: { p: [56, TOWN_Y, 98.6], r: 0.8 }, view: { from: [54.4, TOWN_Y + 2.0, 98.2], to: [57.4, TOWN_Y + 2.0, 98.0], look: [56, TOWN_Y + 1.0, 101] } });
  orb('putokaz', [-26, TOWN_Y + 2.1, 46], 3, 'close', TOWN_Y + 3.4, { at: V(-28.4, TOWN_Y + 2.2, 47.8), near: { p: [-28.4, TOWN_Y, 47.8], r: 0.8 }, view: { from: [-29, TOWN_Y + 2.6, 49.6], to: [-23.6, TOWN_Y + 2.6, 49.6], look: [-26, TOWN_Y + 2.1, 46] } });
  orb('stap', [-26.1, TOWN_Y + 0.7, 46.5], 1.6, 'close', TOWN_Y + 1.6, { at: V(-27.4, TOWN_Y + 2.0, 48.0), near: { p: [-27.4, TOWN_Y, 48.0], r: 0.7 }, view: { from: [-27.8, TOWN_Y + 1.4, 48.4], to: [-24.6, TOWN_Y + 1.4, 48.4], look: [-26.1, TOWN_Y + 0.7, 46.5] } });
  orb('cuvar', [-25.4, TOWN_Y + 1.0, 43.6], 2.4, 'close', TOWN_Y + 2.4, { at: V(-27.6, TOWN_Y + 2.2, 41.6), near: { p: [-27.6, TOWN_Y, 41.6], r: 0.8 } });
  orb('planinar', [-30.6, TOWN_Y + 1.0, 36], 2.4, 'close', TOWN_Y + 2.4, { at: V(-32.6, TOWN_Y + 2.2, 37.6), near: { p: [-32.6, TOWN_Y, 37.6], r: 0.8 } });
  orb('markacija', [MK[0], TOWN_Y + 2.16, MK[1]], 1.4, 'close', TOWN_Y + 2.8, { at: V(MK[0] + 2.4, TOWN_Y + 2.2, MK[1] + 1.0), near: { p: [MK[0] + 2.4, TOWN_Y, MK[1] + 1.0], r: 0.8 }, view: { from: [MK[0] + 2.6, TOWN_Y + 2.4, MK[1] + 2.4], to: [MK[0] + 2.8, TOWN_Y + 2.4, MK[1] - 0.6], look: [MK[0], TOWN_Y + 2.16, MK[1]] } });
  orb('bukva', [OB[0] + 10, TOWN_Y + 8, OB[1] + 18], 30, 'combo', TOWN_Y + 14, { at: V(30, TOWN_Y + 2.4, 18), near: { p: [30, TOWN_Y, 18], r: 1.2 }, view: { from: [26, 14, 46], to: [46, 14, 46], look: [24, TOWN_Y + 6, 10] }, wideView: { from: [0, 26, 50], to: [50, 26, 50], look: [20, 6, -10], lookTo: [20, 6, -10] } });
  orb('jela', [LF[0], TOWN_Y + 11, LF[1]], 14, 'close', TOWN_Y + 20, { at: V(LF[0] + 3.4, TOWN_Y + 2.2, LF[1] + 3.4), near: { p: [LF[0] + 3.4, TOWN_Y, LF[1] + 3.4], r: 0.9 }, view: { from: [LF[0] + 5, TOWN_Y + 8, LF[1] + 6.4], to: [LF[0] - 3, TOWN_Y + 8, LF[1] + 6.4], look: [LF[0], TOWN_Y + 10, LF[1]] } });
  orb('javor', [36, TOWN_Y + 4.6, 44], 6, 'close', TOWN_Y + 8, { view: { from: [32, TOWN_Y + 4, R0 - 1], to: [40, TOWN_Y + 4, R0 - 1], look: [36, TOWN_Y + 4.4, 44] } });
  orb('deblo', [GF[0], TOWN_Y + 4, GF[1]], 8, 'close', TOWN_Y + 7, { at: V(GF[0] + 4, TOWN_Y + 2.4, GF[1] + 5), near: { p: [GF[0] + 4, TOWN_Y, GF[1] + 5], r: 0.9 }, view: { from: [GF[0] + 5, TOWN_Y + 3, GF[1] + 8], to: [GF[0] - 3, TOWN_Y + 3, GF[1] + 8.4], look: [GF[0], TOWN_Y + 4, GF[1]] } });
  orb('korijen', [GF[0], TOWN_Y + 0.4, GF[1]], 7, 'close', TOWN_Y + 1.6, { at: V(GF[0] - 3.4, TOWN_Y + 2.2, GF[1] + 5.0), near: { p: [GF[0] - 3.4, TOWN_Y, GF[1] + 5.0], r: 0.9 }, view: { from: [GF[0] - 5, TOWN_Y + 2.4, GF[1] + 6.6], to: [GF[0] + 1, TOWN_Y + 2.4, GF[1] + 6.8], look: [GF[0], TOWN_Y + 0.4, GF[1] + 1] } });
  orb('lisicarka', [GF[0] + 4.7, TOWN_Y + 0.1, GF[1] + 2.2], 1.2, 'close', TOWN_Y + 0.8, { at: V(GF[0] + 5.6, TOWN_Y + 1.8, GF[1] + 4.0), near: { p: [GF[0] + 5.6, TOWN_Y, GF[1] + 4.0], r: 0.7 }, view: { from: [GF[0] + 6.2, TOWN_Y + 1.0, GF[1] + 4.0], to: [GF[0] + 4.0, TOWN_Y + 1.0, GF[1] + 4.4], look: [GF[0] + 4.7, TOWN_Y + 0.1, GF[1] + 2.2] } });
  orb('kora', [OB[0], TOWN_Y + 3, OB[1] + 1.4], 4, 'close', TOWN_Y + 5, { at: V(OB[0] - 2.4, TOWN_Y + 2.2, OB[1] + 3.0), near: { p: [OB[0] - 2.4, TOWN_Y, OB[1] + 3.0], r: 0.8 }, view: { from: [OB[0] - 2.6, TOWN_Y + 2.6, OB[1] + 4.4], to: [OB[0] + 2.6, TOWN_Y + 2.6, OB[1] + 4.4], look: [OB[0], TOWN_Y + 3, OB[1] + 1.2] } });
  orb('puh', [OB[0], TOWN_Y + 3.2, OB[1] + 1.46], 1.0, 'close', TOWN_Y + 3.8, { at: V(OB[0] + 1.8, TOWN_Y + 2.2, OB[1] + 3.0), near: { p: [OB[0] + 1.8, TOWN_Y, OB[1] + 3.0], r: 0.7 }, view: { from: [OB[0] + 0.6, TOWN_Y + 3.4, OB[1] + 3.6], to: [OB[0] - 0.6, TOWN_Y + 3.4, OB[1] + 3.6], look: [OB[0], TOWN_Y + 3.2, OB[1] + 1.46] } });
  orb('trupac', [0, TOWN_Y + 1, 22], 20, 'close', TOWN_Y + 3.4, { at: V(2, TOWN_Y + 2.6, 22), near: { p: [2, TOWN_Y + 2.0, 22], r: 0.8 }, view: { from: [-6, 5, 32], to: [6, 5, 32], look: [0, TOWN_Y + 1, 22] } });
  orb('vrganj', [4.2, TOWN_Y + 0.3, 24.6], 1.4, 'close', TOWN_Y + 1.0, { at: V(5.8, TOWN_Y + 1.8, 25.6), near: { p: [5.8, TOWN_Y, 25.6], r: 0.7 }, view: { from: [5.4, TOWN_Y + 1.0, 26.6], to: [3.0, TOWN_Y + 1.0, 26.6], look: [4.2, TOWN_Y + 0.25, 24.6] } });
  orb('lisce', [26, TOWN_Y + 0.1, 8], 12, 'close', TOWN_Y + 0.8, { at: V(26, TOWN_Y + 2.2, 4.4), near: { p: [26, TOWN_Y, 4.4], r: 1.0 }, view: { from: [21, TOWN_Y + 4, 15], to: [31, TOWN_Y + 4, 15], look: [26, TOWN_Y, 8] } });
  orb('jez', [27, TOWN_Y + 0.22, 9], 1.0, 'close', TOWN_Y + 0.8, { at: V(28.6, TOWN_Y + 1.8, 10.4), near: { p: [28.6, TOWN_Y, 10.4], r: 0.6 }, view: { from: [28.4, TOWN_Y + 0.9, 10.8], to: [26.0, TOWN_Y + 0.9, 11.0], look: [27, TOWN_Y + 0.22, 9] } });
  orb('lisaj', [LF[0] + 2.0, TOWN_Y + 3.0, LF[1]], 3, 'close', TOWN_Y + 4.0, { at: V(LF[0] + 4.2, TOWN_Y + 2.2, LF[1] + 2.2), near: { p: [LF[0] + 4.2, TOWN_Y, LF[1] + 2.2], r: 0.7 }, view: { from: [LF[0] + 4.2, TOWN_Y + 3.0, LF[1] + 3.4], to: [LF[0] + 1.2, TOWN_Y + 3.0, LF[1] + 3.8], look: [LF[0] + 2.0, TOWN_Y + 3.0, LF[1]] } });
  orb('medvjed', [52, TOWN_Y + 1, -22], 4, 'close', TOWN_Y + 2.8, { at: V(56, TOWN_Y + 2.4, -16), near: { p: [56, TOWN_Y, -16], r: 0.9 }, view: { from: [58, TOWN_Y + 2.6, -14], to: [50, TOWN_Y + 2.6, -13.4], look: [53, TOWN_Y + 0.9, -23] } });
  orb('mladunce', [54.6, TOWN_Y + 0.5, -24.4], 2, 'close', TOWN_Y + 1.6, { at: V(57.6, TOWN_Y + 2.0, -22.4), near: { p: [57.6, TOWN_Y, -22.4], r: 0.8 }, view: { from: [58.0, TOWN_Y + 1.4, -21.0], to: [57.6, TOWN_Y + 1.4, -25.6], look: [54.6, TOWN_Y + 0.5, -24.4] } });
  orb('jelen', [78, TOWN_Y + 1.4, 18], 4, 'close', TOWN_Y + 3.2, { at: V(72, TOWN_Y + 2.4, 22), near: { p: [72, TOWN_Y, 22], r: 0.9 }, view: { from: [70, TOWN_Y + 2.4, 24], to: [72, TOWN_Y + 2.4, 27], look: [78, TOWN_Y + 1.2, 18] } });
  orb('vuk', [-54, TOWN_Y + 0.8, -30], 2.4, 'close', TOWN_Y + 2.0, { at: V(-50.6, TOWN_Y + 2.2, -28.0), near: { p: [-50.6, TOWN_Y, -28.0], r: 0.8 }, view: { from: [-50.4, TOWN_Y + 1.6, -26.6], to: [-51.6, TOWN_Y + 1.6, -25.8], look: [-54, TOWN_Y + 0.8, -30] } });

  orb('litica', [FALL.x, TOWN_Y + 22, CL.z1], 50, 'combo', CL.top + 2, { at: V(-70, TOWN_Y + 2.4, -56), near: { p: [-70, TOWN_Y, -56], r: 1.2 }, view: { from: [-110, 24, -20], to: [-70, 24, -16], look: [FALL.x, TOWN_Y + 20, CL.z1] }, wideView: { from: [-130, 40, 10], to: [-50, 40, 14], look: [FALL.x, 22, -80], lookTo: [FALL.x, 22, -80] } });
  orb('slap', [FALL.x, TOWN_Y + 22, FALL.z], 44, 'combo', TOWN_Y + 6, { at: V(-82.6, TOWN_Y + 2.6, -64), near: { p: [-82.6, TOWN_Y, -64], r: 1.0 }, view: { from: [FALL.x - 18, 16, -36], to: [FALL.x + 18, 16, -36], look: [FALL.x, TOWN_Y + 20, FALL.z] }, wideView: { from: [FALL.x - 26, 26, -24], to: [FALL.x + 26, 26, -24], look: [FALL.x, 22, FALL.z], lookTo: [FALL.x, 22, FALL.z] } });
  orb('vir', [POOL.x, TOWN_Y + 0.1, POOL.z], 12, 'close', TOWN_Y + 1, { at: V(POOL.x - 2.4, TOWN_Y + 2.4, POOL.z + 1.6), swim: { p: [POOL.x - 2.4, TOWN_Y + 0.08, POOL.z + 1.6], r: 1.6 }, view: { from: [POOL.x - 0.6, TOWN_Y + 13, POOL.z + 16], to: [POOL.x + 0.6, TOWN_Y + 13, POOL.z + 16], look: [POOL.x, TOWN_Y, POOL.z] } });
  orb('kanjon', [STREAM.x, TOWN_Y + 3, -36], 30, 'combo', TOWN_Y + 8, { at: V(STREAM.x, TOWN_Y + 2.4, -12), swim: { p: [STREAM.x, TOWN_Y + 0.07, -12], r: 1.0 }, view: { from: [STREAM.x - 0.4, 18, 4], to: [STREAM.x + 0.4, 18, 2], look: [STREAM.x, TOWN_Y + 3, -44] }, wideView: { from: [STREAM.x - 20, 26, 22], to: [STREAM.x + 20, 26, 24], look: [STREAM.x, 4, -40], lookTo: [STREAM.x, 4, -40] } });
  orb('dazdevnjak', [-82.6, TOWN_Y + 0.7, -60], 1.0, 'close', TOWN_Y + 1.2, { at: V(-81.0, TOWN_Y + 1.8, -58.4), near: { p: [-81.0, TOWN_Y, -58.4], r: 0.6 }, view: { from: [-80.4, TOWN_Y + 1.3, -61.8], to: [-80.6, TOWN_Y + 1.3, -59.4], look: [-82.6, TOWN_Y + 0.7, -60] } });
  orb('divokoza', [-84.6, CL.top + 0.9, -72], 2, 'close', CL.top + 1.8, { at: V(-82.2, CL.top + 2.0, -73.8), near: { p: [-82.2, CL.top + 0.2, -73.8], r: 0.8 }, view: { from: [-86.6, CL.top + 1.5, -69.2], to: [-85.0, CL.top + 1.5, -68.9], look: [-84.6, CL.top + 0.9, -72] } });
  orb('planina', [150, 80, -290], 200, 'wide', 40, { at: V(70, TOWN_Y + 2.4, 30), near: { p: [70, TOWN_Y, 30], r: 1.4 }, wideView: { from: [40, 20, 60], to: [80, 26, 60], look: [130, 70, -280], lookTo: [130, 70, -280] } });
  orb('snijeg', [150, TOWN_Y + 132, -290], 60, 'wide', 40, { at: V(86, TOWN_Y + 2.4, 40), near: { p: [86, TOWN_Y, 40], r: 1.4 }, wideView: { from: [60, 30, 30], to: [90, 34, 30], look: [150, TOWN_Y + 130, -290], lookTo: [150, TOWN_Y + 130, -290] } });
  orb('magla', [140, TOWN_Y + 3, 56], 80, 'wide', TOWN_Y + 6, { at: V(96, TOWN_Y + 2.4, 60), swim: { p: [96, WY, 60], r: 2.0 }, wideView: { from: [60, 14, 90], to: [76, 16, 96], look: [150, 3, 50], lookTo: [150, 3, 50] } });
  orb('orao', [10 + 30 * Math.cos(0.6), 48, -40 + 24 * Math.sin(0.6)], 6, 'close', 48, { at: V(-6, TOWN_Y + 2.4, -36), near: { p: [-6, TOWN_Y, -36], r: 0.9 }, view: { from: [10, 40, -4], to: [26, 40, -4], look: [10 + 30 * Math.cos(0.6), 48, -40 + 24 * Math.sin(0.6)] } });
  // the last: the primeval forest itself, among its giants
  orb('prasuma', [0, TOWN_Y + 10, -50], 70, 'combo', TOWN_Y + 3.2, {
    stage: 2, at: V(-12, TOWN_Y + 3.2, -40), near: { p: [-12, TOWN_Y, -40], r: 1.2 },
    view: { from: [-20, TOWN_Y + 4, -32], to: [-4, TOWN_Y + 6, -32], look: [0, TOWN_Y + 12, -60] },
    wideView: { from: [-40, 50, 30], to: [40, 50, 30], look: [0, 10, -50], lookTo: [0, 10, -50] },
  });

  return k.finish({ start: V(-30, TOWN_Y + 0.02, 76), fleur: V(0, 54, -40), animals, leafEmitters });
}
