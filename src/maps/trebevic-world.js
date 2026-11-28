// Trebević (winter): the snowy plateau of the mountain above Sarajevo; to the north its forested slope drops to the
// valley where the city lies far below, and the cable car runs from the city up to the top station. On the plateau:
// the lookout at the edge, the ruined observatory, a mountain hut with firewood and icicles, a snowy meadow with a
// snowman and sleds, the forest and its animals, and the Olympic bobsleigh track of 1984 winding on its concrete
// pillars, covered in graffiti.
import { town, THREE, PAT, V, G, PAL, dynMesh, hipRoofGeo, gableRoofGeo } from './townkit.js';

export const TOWN_Y = 2.0;               // the plateau
export const VAL_Y = -60;                // the valley floor (Sarajevo)
const EDGE = -60, FOOT = -140;           // the slope from the plateau's edge (z) down to the valley
export const slopeY = (z) => (z >= EDGE ? TOWN_Y : z <= FOOT ? VAL_Y : TOWN_Y + (TOWN_Y - VAL_Y) * (z - EDGE) / (EDGE - FOOT));
const CX = 30, TOPZ = -48, BOTZ = -158;  // the cable line: x, and z at the top and bottom stations
const cableY = (z) => VAL_Y + 6.5 + (TOWN_Y - VAL_Y) * (z - BOTZ) / (TOPZ - BOTZ);
const SNOW = ['#f5f7fb', '#d4dce8'];

export function buildTrebevicWorld(scene) {
  const k = town(scene, {
    seed: 1984, sun: [-0.5, 0.36, 0.78], water: [1, 0],
    light: { shadow: [0.62, 0.66, 0.8], glow: [1.0, 0.9, 0.78], tint: [1.0, 1.0, 1.04], skyGlow: [0.96, 0.92, 0.9] },
    sky: ['#c8dcec', '#90b4d0'], cloudCol: '#f4f6fa',
    clouds: [[-160, 70, -200, 9], [140, 76, -210, 10], [180, 64, 60, 8], [-180, 62, 90, 8], [40, 80, 200, 9]],
  });
  const { A, box, rr, R, orb, people, smoke, house, tree, b } = k;
  const { STONE, WOOD_D, WOOD_W } = PAL;
  const SNOW_M = { tag: 'hills', col: SNOW[0], bleed: SNOW[1], pat: PAT.grass };
  k.bigTags('staza', 'grad', 'dolina', 'krovovi', 'zicara', 'sajla', 'jela', 'smreka');
  k.lateTags('grafit', 'beton', 'ledenica', 'tragovi', 'grudva');

  // a snowy conifer
  const fir = (x, y, z, s, t = 'hills', c1 = '#2f5a3e', c2 = '#1c3b28', extra = {}) => b.object(() => {
    A(G.CYL, x, y + 1.4 * s, z, { tag: t, col: WOOD_D[0], bleed: WOOD_D[1], ...extra }, 0, 0, 0, [0.22 * s, 2.8 * s, 0.22 * s]);
    for (const [ty, r, hh] of [[2.4, 2.3, 3.0], [4.2, 1.8, 2.6], [5.9, 1.3, 2.2], [7.4, 0.8, 1.7]]) {
      A(G.CONE8, x, y + ty * s, z, { tag: t, col: c1, bleed: c2, hull: true, sway: 0.04, ...extra }, 0, 0, 0, [r * s, hh * s, r * s]);
      A(G.CONE8, x, y + (ty + hh * 0.22) * s, z, { tag: t, col: SNOW[0], bleed: SNOW[1], solid: false, ...extra }, 0, 0, 0, [r * 0.82 * s, hh * 0.6 * s, r * 0.82 * s]);
    }
  });

  // ==================== THE MOUNTAIN AND THE VALLEY ====================
  box(560, 4, 560, 0, VAL_Y - 4.2, 0, { tag: 'hills', col: '#e8ecf2', bleed: '#c4ccd8', ink: false });
  box(440, 6, 280, 0, TOWN_Y - 3, EDGE + 140, SNOW_M);
  box(440, 6, 120, 0, VAL_Y - 3, FOOT - 60, { tag: 'dolina', col: '#e6eaf0', bleed: '#c2cad6', pat: PAT.grass });
  {
    const L = Math.hypot(EDGE - FOOT, TOWN_Y - VAL_Y), th = 40, a = -Math.atan2(TOWN_Y - VAL_Y, EDGE - FOOT), zm = (EDGE + FOOT) / 2, ym = (TOWN_Y + VAL_Y) / 2;
    box(440, th, L, 0, ym - (th / 2) * Math.cos(a), zm - (th / 2) * Math.sin(a), SNOW_M, 0, a, 0);
  }
  // the forest on the slope
  for (let i = 0; i < 46; i++) { const x = rr(-200, 200), z = rr(FOOT + 6, EDGE - 4); if (Math.abs(x - CX) < 8) continue; fir(x, slopeY(z), z, rr(0.9, 1.3)); }
  // the far mountains round the valley
  k.hills([[-220, -200, 80, 70, 70, -62], [220, -200, 80, 66, 70, -62], [0, -320, 220, 80, 60, -62], [-240, 60, 60, 40, 120], [240, 60, 60, 40, 120]], ['#e6eaf2', '#b8c4d4']);

  // ==================== SARAJEVO IN THE VALLEY ====================
  box(440, 0.1, 8, 0, VAL_Y + 0.06, -190, { tag: 'dolina', col: '#6a8a9a', bleed: '#4a6a7a', pat: PAT.water, hatch: 0, ink: false, solid: false });
  {
    let n = 0;
    for (let x = -190; x <= 190; x += 13) for (let z = -244; z <= -150; z += 12) {
      const hx = x + rr(-3, 3), hz = z + rr(-3, 3);
      if (Math.abs(hz + 190) < 7 || (Math.abs(hx - CX) < 9 && hz > -170) || R() < 0.2) continue;
      house({ x: hx, y: VAL_Y, z: hz, w: rr(6.4, 9), d: rr(5.4, 7), h: rr(3, 3.4), ry: rr(-0.1, 0.1), floors: R() < 0.5 ? 2 : 1, roof: 'tile', tag: 'grad', extraTagRoof: 'krovovi', door: false });
      n++;
    }
    for (const [x, z] of [[-60, -204], [40, -222], [-120, -176], [110, -214]]) b.object(() => {
      A(G.CYL12, x, VAL_Y + 9, z, { tag: 'grad', col: '#f2eee4', bleed: '#cfc8b8' }, 0, 0, 0, [0.8, 18, 0.8]);
      A(G.CONE8, x, VAL_Y + 19.8, z, { tag: 'grad', col: '#7d8790', bleed: '#58616a' }, 0, 0, 0, [0.85, 3.6, 0.85]);
    });
  }
  // the cable car's bottom station
  b.object(() => { box(8, 6, 8, CX, VAL_Y + 3, BOTZ - 2, { tag: 'props', col: '#e8e4da', bleed: '#c0baa8' }); box(9, 0.4, 9, CX, VAL_Y + 6.2, BOTZ - 2, { tag: 'props', col: '#7d8790', bleed: '#58616a' }); });

  // ==================== THE CABLE CAR ====================
  b.object(() => {      // the top station ('zicara')
    const ZI = { tag: 'zicara', col: '#d8d6d0', bleed: '#aeaca4' };
    box(10, 1.0, 10, CX, TOWN_Y + 0.5, -42, ZI);
    for (const [ox, oz] of [[-4.6, -46.6], [4.6, -46.6], [-4.6, -37.4], [4.6, -37.4]]) box(0.5, 8, 0.5, CX + ox, TOWN_Y + 5, oz, ZI);
    box(11, 0.6, 11, CX, TOWN_Y + 9.2, -42, { tag: 'zicara', col: '#c8302a', bleed: '#8e1d1a' });
    box(10, 3.2, 0.2, CX, TOWN_Y + 2.6, -37.3, { tag: 'zicara', col: '#bfe0f0', bleed: '#8ab8d0', solid: false });
    for (const s of [-1, 1]) box(0.2, 3.2, 9, CX + s * 4.7, TOWN_Y + 2.6, -42, { tag: 'zicara', col: '#bfe0f0', bleed: '#8ab8d0', solid: false });
  });
  A(G.CYL16, CX, TOWN_Y + 6.6, -47, { tag: 'kotac', col: '#4a4e55', bleed: '#2c2f33', hull: true }, 0, 0, 0, [2.0, 0.3, 2.0]);
  b.object(() => {      // the cables ('sajla')
    for (const ox of [-1.4, 1.4]) {
      const z0 = TOPZ, z1 = BOTZ, y0 = cableY(z0), y1 = cableY(z1), L = Math.hypot(z1 - z0, y1 - y0);
      box(0.08, 0.08, L, CX + ox, (y0 + y1) / 2, (z0 + z1) / 2, { tag: 'sajla', col: '#3a3d42', bleed: '#202226', solid: false }, 0, -Math.atan2(y0 - y1, z0 - z1), 0);
    }
  });
  b.object(() => {      // the pylons ('stub')
    for (const z of [-80, -105, -128]) {
      const base = slopeY(z), top = cableY(z) + 0.6;
      A(new THREE.CylinderGeometry(0.35, 0.8, 1, 4), CX, (base + top) / 2, z, { tag: 'stub', col: '#8a9098', bleed: '#5e646c' }, Math.PI / 4, 0, 0, [1, top - base, 1]);
      box(4.2, 0.4, 0.5, CX, top, z, { tag: 'stub', col: '#8a9098', bleed: '#5e646c' });
    }
  });
  const cabin = (z, ox, t) => b.object(() => {
    const y = cableY(z) - 2.6;
    box(0.08, 2.0, 0.08, CX + ox, y + 1.9, z, { tag: t, col: '#3a3d42', solid: false });
    box(1.8, 2.0, 1.8, CX + ox, y, z, { tag: t, col: '#d8382c', bleed: '#9a2116' });
    for (const s of [-1, 1]) box(1.82, 0.8, 0.06, CX + ox, y + 0.3, z + s * 0.9, { tag: t, col: '#bfe0f0', bleed: '#8ab8d0', solid: false });
  });
  cabin(-70, -1.4, 'kabina'); cabin(-116, 1.4, 'kabina'); cabin(-96, -1.4, 'kabina');

  // ==================== THE LOOKOUT AND THE OBSERVATORY ====================
  b.object(() => {
    const VI = { tag: 'vidikovac', col: '#9a6c3e', bleed: '#6b4826' };
    box(8, 0.3, 6, -10, TOWN_Y + 0.15, EDGE + 1, { ...VI, pat: PAT.planks, ps: 3 });
    box(8, 0.1, 0.1, -10, TOWN_Y + 1.15, EDGE - 1.9, { ...VI, wall: true });
    for (let x = -14; x <= -6.01; x += 2) box(0.12, 1.0, 0.12, x, TOWN_Y + 0.65, EDGE - 1.9, { ...VI, wall: true });
    for (const s of [-1, 1]) box(0.1, 0.1, 5.8, -10 + s * 3.95, TOWN_Y + 1.15, EDGE + 1, { ...VI, wall: true });
  });
  b.object(() => {
    A(G.CYL, -7.6, TOWN_Y + 0.7, EDGE - 0.6, { tag: 'props', col: '#4a4e55', bleed: '#2c2f33' }, 0, 0, 0, [0.08, 1.1, 0.08]);
    for (const s of [-1, 1]) A(G.CYL12, -7.6 + s * 0.14, TOWN_Y + 1.42, EDGE - 0.7, { tag: 'dvogled', col: '#2f6fa8', bleed: '#1c4a74' }, 0, Math.PI / 2 - 0.3, 0, [0.1, 0.4, 0.1]);
    box(0.4, 0.22, 0.24, -7.6, TOWN_Y + 1.36, EDGE - 0.5, { tag: 'dvogled', col: '#2f6fa8', bleed: '#1c4a74' });
  });
  const OX = -80, OZ = -16;
  b.object(() => {      // the ruined observatory ('zvjezdarnica')
    for (let i = 0; i < 16; i++) {
      if (i === 3 || i === 4 || i === 11) continue;      // (broken gaps; one is the doorway)
      const a = i / 16 * Math.PI * 2, h = [4.2, 3.6, 4.4, 0, 0, 2.6, 4.0, 4.2, 3.4, 4.4, 2.2, 0, 3.8, 4.2, 4.0, 3.2][i];
      box(2.4, h, 0.6, OX + Math.cos(a) * 6, TOWN_Y + h / 2, OZ + Math.sin(a) * 6, { tag: 'zvjezdarnica', col: '#d8d2c4', bleed: '#ada796', pat: PAT.blocks, ps: 0.7 }, -a + Math.PI / 2);
    }
  });
  b.object(() => { for (let i = 0; i < 4; i++) A(new THREE.TorusGeometry(6, 0.14, 5, 20, Math.PI), OX, TOWN_Y + 4.2, OZ, { tag: 'kupola', col: '#7a8088', bleed: '#555b62', solid: false }, i * Math.PI / 4); });
  b.object(() => {
    A(G.CYL12, OX, TOWN_Y + 0.6, OZ, { tag: 'props', col: '#b8b4ac', bleed: '#8c8880' }, 0, 0, 0, [0.6, 1.2, 0.6]);
    A(G.CYL12, OX, TOWN_Y + 2.0, OZ + 0.4, { tag: 'teleskop', col: '#f2f0ea', bleed: '#c8c4b8' }, 0, -0.7, 0, [0.28, 2.6, 0.28]);
  });

  // ==================== THE MOUNTAIN HUT ====================
  const HX = 60, HZ = 40;
  b.object(() => {
    const KO = { tag: 'koliba', col: '#8a5a32', bleed: '#5e3b1d', pat: PAT.planks, ps: 2.4 };
    box(9, 3.4, 6.4, HX, TOWN_Y + 1.7, HZ, KO);
    box(1.2, 2.2, 0.2, HX, TOWN_Y + 1.1, HZ + 3.25, { tag: 'koliba', col: '#4a3120', solid: false });
    for (const ox of [-2.8, 2.8]) box(1.2, 1.0, 0.2, HX + ox, TOWN_Y + 2.0, HZ + 3.25, { tag: 'koliba', col: '#f2d88a', bleed: '#c8a850', solid: false });
    box(9, 0.3, 2.4, HX, TOWN_Y + 0.15, HZ + 4.4, { ...KO, pat: PAT.planks });
    box(9, 0.12, 0.12, HX, TOWN_Y + 1.15, HZ + 5.55, { ...KO, wall: true });
    for (let x = HX - 4.4; x <= HX + 4.41; x += 2.2) box(0.14, 1.0, 0.14, x, TOWN_Y + 0.65, HZ + 5.55, { ...KO, wall: true });
    box(1.0, 2.6, 1.0, HX + 2.6, TOWN_Y + 6.2, HZ - 1.0, { tag: 'koliba', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 1 });
  });
  A(gableRoofGeo(10.6, 9.0, 3.6), HX, TOWN_Y + 3.4, HZ, { tag: 'krov', col: '#eef2f8', bleed: '#c8d2de', pat: PAT.roof, ps: 1.2 });
  b.object(() => { for (const [y, r] of [[8.2, 0.5], [8.9, 0.62], [9.7, 0.74]]) A(G.ICO, HX + 2.6 + (y - 8) * 0.5, TOWN_Y + y, HZ - 1.0, { tag: 'dim', col: '#d8dce0', bleed: '#a8aeb4', hull: true, solid: false, sway: 0.1 }, 0, 0, 0, r); });
  smoke.push(V(HX + 2.6, TOWN_Y + 7.6, HZ - 1.0));
  b.object(() => { for (let i = 0; i < 12; i++) A(G.CONE4, HX - 4.8 + i * 0.85, TOWN_Y + 3.0, HZ + 4.45, { tag: 'ledenica', col: '#e2f2fa', bleed: '#a8d0e4', solid: false }, rr(0, 1.5), Math.PI, 0, [0.07, rr(0.4, 0.9), 0.07]); });
  b.object(() => {      // the firewood ('drva') against the east wall
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) A(G.CYL, HX + 5.0, TOWN_Y + 0.18 + r * 0.34, HZ - 2.4 + i * 0.36, { tag: 'drva', col: '#a07848', bleed: '#70502a' }, 0, 0, Math.PI / 2, [0.16, 1.0, 0.16]);
  });
  b.object(() => {      // the chopping block and the axe ('sjekira')
    A(G.CYL12, HX + 6.2, TOWN_Y + 0.35, HZ + 2.8, { tag: 'props', col: '#8a6238', bleed: '#5e4020' }, 0, 0, 0, [0.42, 0.7, 0.42]);
    box(0.06, 0.8, 0.06, HX + 6.2, TOWN_Y + 1.05, HZ + 2.8, { tag: 'sjekira', col: '#9a6c3e', bleed: '#6b4826' }, 0, 0, 0.5);
    box(0.32, 0.22, 0.05, HX + 6.0, TOWN_Y + 0.8, HZ + 2.8, { tag: 'sjekira', col: '#5a5e64', bleed: '#383b40' }, 0, 0, 0.5);
  });
  b.object(() => {      // a mug ('solja') of tea ('caj') on the porch rail
    A(G.CYL12, HX + 1.4, TOWN_Y + 1.36, HZ + 5.55, { tag: 'solja', col: '#d8382c', bleed: '#9a2116' }, 0, 0, 0, [0.1, 0.2, 0.1]);
    A(new THREE.TorusGeometry(0.06, 0.018, 5, 8), HX + 1.52, TOWN_Y + 1.36, HZ + 5.55, { tag: 'solja', col: '#d8382c', bleed: '#9a2116', solid: false });
    A(G.CYL12, HX + 1.4, TOWN_Y + 1.45, HZ + 5.55, { tag: 'caj', col: '#b8742a', bleed: '#8a4e14', solid: false }, 0, 0, 0, [0.085, 0.02, 0.085]);
    A(G.ICO, HX + 1.4, TOWN_Y + 1.75, HZ + 5.55, { tag: 'caj', col: '#f4f6f8', bleed: '#d0d6dc', solid: false, sway: 0.06 }, 0, 0, 0, [0.08, 0.16, 0.08]);
  });
  b.object(() => {      // skis ('skije') leaning on the west wall
    for (const oz of [-0.2, 0.2]) box(0.1, 1.8, 0.04, HX - 4.75, TOWN_Y + 0.95, HZ + 1.6 + oz, { tag: 'skije', col: '#d8382c', bleed: '#9a2116' }, 0, 0, -0.18);
  });

  // ==================== THE SNOWY MEADOW ====================
  const SX = 30, SZ = 90;
  b.object(() => {      // the snowman ('snjegovic')
    for (const [y, r] of [[0.9, 1.0], [2.35, 0.72], [3.45, 0.5]]) A(G.SPHERE, SX, TOWN_Y + y, SZ, { tag: 'snjegovic', col: '#fbfcfe', bleed: '#d8e0ea', hull: true }, 0, 0, 0, r);
    for (const y of [2.1, 2.45, 2.8]) A(G.SPHERE, SX, TOWN_Y + y, SZ + 0.7, { tag: 'snjegovic', col: '#2a2826', bleed: '#16130f', solid: false }, 0, 0, 0, 0.07);
    for (const s of [-1, 1]) A(G.SPHERE, SX + s * 0.17, TOWN_Y + 3.55, SZ + 0.45, { tag: 'snjegovic', col: '#2a2826', bleed: '#16130f', solid: false }, 0, 0, 0, 0.06);
    for (const s of [-1, 1]) box(1.1, 0.06, 0.06, SX + s * 1.1, TOWN_Y + 2.55, SZ, { tag: 'snjegovic', col: '#6a4a2a', bleed: '#4a3018' }, 0, 0, s * 0.4);
  });
  A(G.CONE8, SX, TOWN_Y + 3.45, SZ + 0.68, { tag: 'mrkva', col: '#ec7a22', bleed: '#b0500c', solid: false }, 0, Math.PI / 2, 0, [0.08, 0.5, 0.08]);
  A(new THREE.TorusGeometry(0.5, 0.12, 6, 16), SX, TOWN_Y + 2.95, SZ, { tag: 'sal', col: '#2f6fa8', bleed: '#d8382c', pat: PAT.kilim, ps: 6 }, 0, Math.PI / 2, 0);
  box(0.16, 0.4, 0.1, SX + 0.25, TOWN_Y + 2.7, SZ + 0.5, { tag: 'sal', col: '#2f6fa8', bleed: '#d8382c' });
  b.object(() => { for (const s of [-1, 1]) A(G.SPHERE, SX + s * 1.68, TOWN_Y + 2.8, SZ, { tag: 'rukavice', col: '#d8382c', bleed: '#9a2116', hull: true }, 0, 0, 0, [0.16, 0.12, 0.12]); });
  b.object(() => { for (const [ox, oy, oz] of [[0, 0.22, 0], [0.42, 0.22, 0.1], [0.2, 0.22, 0.4], [0.21, 0.58, 0.16], [-0.3, 0.22, 0.3]]) A(G.SPHERE, SX + 3.0 + ox, TOWN_Y + oy, SZ + 2.0 + oz, { tag: 'grudva', col: '#fbfcfe', bleed: '#d8e0ea', hull: true }, 0, 0, 0, 0.22); });
  b.object(() => {      // the sled ('sanke')
    const SA = { tag: 'sanke', col: '#a8743f', bleed: '#7a5126' };
    box(0.8, 0.08, 1.6, SX - 6, TOWN_Y + 0.42, SZ - 2, { ...SA, pat: PAT.planks, ps: 3 });
    for (const s of [-1, 1]) { box(0.06, 0.08, 1.9, SX - 6 + s * 0.36, TOWN_Y + 0.06, SZ - 2.05, SA); for (const oz of [-0.6, 0.5]) box(0.06, 0.36, 0.06, SX - 6 + s * 0.36, TOWN_Y + 0.24, SZ - 2 + oz, SA); }
    A(new THREE.TorusGeometry(0.2, 0.03, 5, 10, Math.PI), SX - 6, TOWN_Y + 0.12, SZ - 2.95, { ...SA, solid: false }, 0, 0, Math.PI / 2);
  });
  people.push({ kind: 'ski', x: 46, y: TOWN_Y, z: 60, run: { from: [46, TOWN_Y, 60], to: [46, TOWN_Y, 110], dur: 14 }, ry: 0, tag: 'skijas', beanie: true, hatCol: '#2f6fa8', top: '#d8382c' });
  people.push({ kind: 'chat', x: SX - 4, y: TOWN_Y + 0.04, z: SZ + 3, ry: 0.8, tag: 'passerby', sc: 0.72, beanie: true, hatCol: '#e8b830', top: '#3c70a8' });
  people.push({ kind: 'chat', x: SX - 2.6, y: TOWN_Y + 0.04, z: SZ + 3.6, ry: -2.4, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#c8452c', top: '#6b4a5e' });

  // ==================== THE FOREST AND ITS ANIMALS ====================
  for (const [x, z, s] of [[84, 4, 1.15], [92, 12, 1.05], [80, 16, 1.0], [90, -6, 1.1]]) fir(x, TOWN_Y, z, s, 'jela', '#2a5038', '#183424');
  for (const [x, z, s] of [[104, 30, 1.35], [112, 44, 1.45], [98, 52, 1.3]]) fir(x, TOWN_Y, z, s, 'smreka', '#4a7a78', '#2e5452');
  for (let i = 0; i < 70; i++) {
    const x = rr(-200, 200), z = rr(EDGE + 8, 200);
    if (x > -110 && x < -10 && z > 24 && z < 160) continue;      // (the bob track)
    if (x > 0 && x < 124 && z > -50 && z < 130) continue;        // (the station, hut, meadow, named trees and animals)
    if (x > -96 && x < -64 && z > -32 && z < 0) continue;        // (the observatory)
    if (x > -20 && x < 0 && z < -50) continue;                   // (the lookout)
    fir(x, TOWN_Y, z, rr(0.9, 1.3));
  }
  people.push({ kind: 'fox', tag: 'lisica', x: 44, y: TOWN_Y, z: 120, ry: 0.9, r: 2.2 });
  people.push({ kind: 'roe', tag: 'srna', x: 96, y: TOWN_Y, z: 100, ry: -0.6 });
  people.push({ kind: 'hare', tag: 'zec', x: 20, y: TOWN_Y, z: 122, ry: 0.4 });
  b.object(() => A(G.CYL12, 72, TOWN_Y + 0.8, 112, { tag: 'props', col: '#7a5a3a', bleed: '#523a22' }, 0, 0, 0, [0.5, 1.6, 0.5]));
  people.push({ kind: 'owl', tag: 'sova', x: 72, y: TOWN_Y + 1.6, z: 112, ry: 0.4 });
  tree(100, TOWN_Y, 78, 1.0, 'birch', 'hills', '#e2e6ea', '#b8c0c8');
  {
    const g = new THREE.Group(); g.position.set(100.26, TOWN_Y + 1.9, 78); g.rotation.y = Math.PI / 2; scene.add(g);      // the woodpecker ('djetlic') on the trunk
    dynMesh(G.SPHERE, 'djetlic', '#2a2826', '#16130f', g, 0, 0, 0.08, [0.1, 0.18, 0.08], 1.0);
    dynMesh(G.SPHERE, 'djetlic', '#f4f2ee', '#d0ccc4', g, 0, -0.04, 0.12, [0.07, 0.1, 0.04], 0);
    dynMesh(G.SPHERE, 'djetlic', '#c8302a', '#8e1d1a', g, 0, 0.2, 0.1, [0.07, 0.06, 0.07], 1.0);
    dynMesh(G.CONE4, 'djetlic', '#4a4a44', '#2a2a26', g, 0, 0.18, 0.2, [0.02, 0.12, 0.02], 0).rotation.x = Math.PI / 2;
    k.birds.push({ g, ry: Math.PI / 2, phase: 0.3 });
  }
  b.object(() => A(G.CYL12, 52, TOWN_Y + 0.4, 124, { tag: 'props', col: '#7a5a3a', bleed: '#523a22' }, 0, 0, 0, [0.5, 0.8, 0.5]));
  {
    const g = new THREE.Group(); g.position.set(52, TOWN_Y + 0.8, 124); scene.add(g);      // the squirrel ('vjeverica')
    dynMesh(G.SPHERE, 'vjeverica', '#b0582a', '#7a3a16', g, 0, 0.2, 0, [0.12, 0.18, 0.12], 1.0);
    dynMesh(G.SPHERE, 'vjeverica', '#b0582a', '#7a3a16', g, 0, 0.42, 0.06, 0.09, 1.0);
    dynMesh(G.SPHERE, 'vjeverica', '#c8682a', '#8a4416', g, 0, 0.32, -0.16, [0.1, 0.24, 0.08], 1.0);
    dynMesh(G.CONE8, 'vjeverica', '#8a6238', '#5e4020', g, 0, 0.26, 0.14, [0.04, 0.1, 0.04], 0);
    k.birds.push({ g, ry: 0.5, phase: 2.0 });
  }
  b.object(() => { for (let i = 0; i < 16; i++) { const t = i / 15; A(G.SPHERE, 64 - t * 22 + (i % 2) * 0.3, TOWN_Y + 0.02, 134 - t * 12, { tag: 'tragovi', col: '#a8b8cc', bleed: '#8094ae', solid: false, ink: false }, -0.5, 0, 0, [0.12, 0.02, 0.18]); } });

  // ==================== THE OLYMPIC BOBSLEIGH TRACK ====================
  const pts = [[-60, 40], [-30, 34], [-22, 56], [-44, 72], [-74, 66], [-96, 86], [-80, 112], [-50, 108], [-30, 128], [-50, 148]];
  const H0 = 14, H1 = 1.2, samples = [];
  {
    let total = 0; const segs = [];
    for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push(L); total += L; }
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.ceil(segs[i] / 2.6);
      for (let j = 0; j < n; j++) { const t = j / n, d = acc + segs[i] * t; samples.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, y: TOWN_Y + H0 + (H1 - H0) * d / total, ry: Math.atan2(x1 - x0, z1 - z0), len: segs[i] / n }); }
      acc += segs[i];
    }
  }
  const CURVE = [-56, 70, 15];      // the great banked curve ('krivina')
  const inCurve = (s) => Math.hypot(s.x - CURVE[0], s.z - CURVE[1]) < CURVE[2];
  b.object(() => {
    samples.forEach((s, i) => {
      const t = inCurve(s) ? 'krivina' : 'staza', M = { tag: t, col: '#bcb8b0', bleed: '#908c84', pat: PAT.blocks, ps: 0.4 }, wh = inCurve(s) ? 2.4 : 1.3;
      b.push(new THREE.Matrix4().compose(V(s.x, s.y, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry, 0)), V(1, 1, 1)));
      box(2.6, 0.3, s.len + 0.4, 0, 0, 0, M);
      for (const sx of [-1.42, 1.42]) box(0.3, wh, s.len + 0.4, sx, wh / 2, 0, { ...M, wall: true });
      box(2.4, 0.04, s.len + 0.4, 0, 0.17, 0, { tag: t, col: SNOW[0], bleed: SNOW[1], solid: false, ink: false });
      if (i % 5 === 2) for (const sx of [-1.6, 1.6]) box(0.04, wh * 0.7, s.len * 0.8, sx, wh * 0.45, 0, { tag: 'grafit', col: ['#e8473a', '#2f8fd0', '#f2c230', '#3ab06a', '#c858c8'][i % 5], bleed: ['#2f8fd0', '#f2c230', '#e8473a', '#c858c8', '#3ab06a'][i % 5], pat: PAT.kilim, ps: 3, solid: false });
      b.pop();
    });
  });
  b.object(() => {      // its concrete pillars ('beton')
    samples.forEach((s, i) => { if (i % 2 || s.y - TOWN_Y < 1.0) return; const h = s.y - 0.15 - TOWN_Y; box(0.9, h, 0.9, s.x, TOWN_Y + h / 2, s.z, { tag: 'beton', col: '#a8a49c', bleed: '#7c7870' }); });
  });
  b.object(() => {      // the start platform and hut
    const S0 = samples[0];
    box(7, 0.5, 6, S0.x - 1, S0.y - 0.1, S0.z - 4.6, { tag: 'town', col: '#bcb8b0', bleed: '#908c84' });
    for (const [ox, oz] of [[-4, -6], [2, -6], [-4, -1], [2, -1]]) box(0.8, S0.y - TOWN_Y, 0.8, S0.x + ox, (S0.y + TOWN_Y) / 2 - 0.2, S0.z + oz - 1.6, { tag: 'beton', col: '#a8a49c', bleed: '#7c7870' });
    box(3, 2.6, 2.6, S0.x - 3, S0.y + 1.45, S0.z - 5.6, { tag: 'town', col: '#d8d2c4', bleed: '#ada796' });
    A(hipRoofGeo(3.6, 3.2, 1.0), S0.x - 3, S0.y + 2.75, S0.z - 5.6, { tag: 'town', col: SNOW[0], bleed: SNOW[1] });
  });
  const S0 = samples[0];
  b.object(() => {      // the old bobsleigh ('bob') on show at the start
    A(G.SPHERE, S0.x + 0.6, S0.y + 0.55, S0.z - 4.2, { tag: 'bob', col: '#d8382c', bleed: '#9a2116', hull: true }, 0, 0, 0, [0.5, 0.36, 1.4]);
    box(0.92, 0.1, 1.0, S0.x + 0.6, S0.y + 0.42, S0.z - 4.4, { tag: 'bob', col: '#f2f0ea', bleed: '#c8c4b8', solid: false });
    for (const s of [-1, 1]) box(0.06, 0.06, 2.4, S0.x + 0.6 + s * 0.36, S0.y + 0.2, S0.z - 4.2, { tag: 'bob', col: '#5a5e64', bleed: '#383b40' });
  });

  // ==================== THE ORBS ====================
  orb('zicara', [CX, TOWN_Y + 5, -42], 12, 'combo', TOWN_Y + 10.4, {
    stage: 0, at: V(CX, TOWN_Y + 2.4, -34.6), near: { p: [CX, TOWN_Y, -34.6], r: 1.6 },
    view: { from: [CX - 14, 7, -26], to: [CX + 14, 7, -26], look: [CX, TOWN_Y + 4, -44] },
    wideView: { from: [CX - 30, 16, -10], to: [CX + 30, 16, -10], look: [CX, TOWN_Y + 3, -60], lookTo: [CX, VAL_Y + 10, -150] },
  });
  orb('kabina', [CX - 1.4, cableY(-70) - 2.6, -70], 3, 'close', cableY(-70) - 1.4, { at: V(CX - 1.4, cableY(-70) - 0.8, -70) });
  orb('sajla', [CX, cableY(-90), -90], 30, 'combo', cableY(-90), { at: V(CX + 4, TOWN_Y + 2.4, -54), near: { p: [CX + 4, TOWN_Y, -54], r: 1.2 }, view: { from: [CX + 20, 10, -40], to: [CX + 24, 6, -56], look: [CX, cableY(-90), -90] }, wideView: { from: [CX + 50, 14, -30], to: [CX + 46, -10, -110], look: [CX, cableY(-80), -80], lookTo: [CX, cableY(-130), -130] } });
  orb('stub', [CX, cableY(-80) - 6, -80], 8, 'close', cableY(-80) + 1.2, { at: V(CX + 1.6, cableY(-80) + 2.4, -80), near: { p: [CX + 1.6, cableY(-80) + 0.8, -80], r: 0.8 } });
  orb('kotac', [CX, TOWN_Y + 6.6, -47], 4, 'close', TOWN_Y + 7.2, { at: V(CX, TOWN_Y + 7.6, -47), near: { p: [CX + 1.2, TOWN_Y + 6.75, -47], r: 0.9 }, view: { from: [CX - 4, TOWN_Y + 5.4, -52], to: [CX + 4, TOWN_Y + 5.4, -52], look: [CX, TOWN_Y + 6.6, -47] } });

  orb('vidikovac', [-10, TOWN_Y + 0.4, EDGE + 1], 8, 'close', TOWN_Y + 1.6, { at: V(-12, TOWN_Y + 2.4, EDGE + 2), near: { p: [-12, TOWN_Y + 0.3, EDGE + 2], r: 1.2 } });
  orb('dvogled', [-7.6, TOWN_Y + 1.4, EDGE - 0.6], 1.6, 'close', TOWN_Y + 2.0, { at: V(-7.6, TOWN_Y + 2.2, EDGE + 1.4), near: { p: [-7.6, TOWN_Y + 0.3, EDGE + 1.4], r: 0.8 }, view: { from: [-5.2, TOWN_Y + 2.0, EDGE + 2.6], to: [-10.4, TOWN_Y + 2.0, EDGE + 2.6], look: [-7.6, TOWN_Y + 1.4, EDGE - 0.6] } });
  orb('zvjezdarnica', [OX, TOWN_Y + 2, OZ], 14, 'close', TOWN_Y + 5, { at: V(OX + 6, TOWN_Y + 6.4, OZ) });
  orb('kupola', [OX, TOWN_Y + 7, OZ], 12, 'close', TOWN_Y + 10.6, { at: V(OX + 7.6, TOWN_Y + 2.4, OZ + 4), near: { p: [OX + 7.6, TOWN_Y, OZ + 4], r: 1.0 }, view: { from: [OX + 14, 12, OZ + 10], to: [OX + 10, 12, OZ + 14], look: [OX, TOWN_Y + 6, OZ] } });
  orb('teleskop', [OX, TOWN_Y + 2.2, OZ + 0.4], 3, 'close', TOWN_Y + 3.4, { at: V(OX + 1.8, TOWN_Y + 2.2, OZ - 1.8), near: { p: [OX + 1.8, TOWN_Y, OZ - 1.8], r: 0.9 }, view: { from: [OX + 4, TOWN_Y + 3.0, OZ - 3.4], to: [OX + 4, TOWN_Y + 3.0, OZ + 2.6], look: [OX, TOWN_Y + 2.2, OZ + 0.4] } });

  orb('koliba', [HX, TOWN_Y + 2, HZ], 10, 'close', TOWN_Y + 7.4, { at: V(HX - 3, TOWN_Y + 2.2, HZ + 4.4), near: { p: [HX - 3, TOWN_Y + 0.3, HZ + 4.4], r: 0.9 } });
  orb('krov', [HX, TOWN_Y + 5, HZ], 10, 'close', TOWN_Y + 7.4, { at: V(HX - 3.4, TOWN_Y + 8.6, HZ), near: { p: [HX - 3.4, TOWN_Y + 7.0, HZ], r: 0.9 }, view: { from: [HX - 12, 9, HZ + 10], to: [HX + 2, 10, HZ + 14], look: [HX, TOWN_Y + 5, HZ] } });
  orb('dim', [HX + 3.1, TOWN_Y + 8.9, HZ - 1.0], 2.6, 'close', TOWN_Y + 10.4, { at: V(HX + 2.6, TOWN_Y + 9.4, HZ - 1.0), near: { p: [HX + 2.6, TOWN_Y + 7.5, HZ - 1.0], r: 0.6 } });
  orb('drva', [HX + 5.0, TOWN_Y + 0.7, HZ - 1.5], 3, 'close', TOWN_Y + 1.8, { at: V(HX + 6.6, TOWN_Y + 2.2, HZ - 1.4), near: { p: [HX + 6.6, TOWN_Y, HZ - 1.4], r: 0.8 } });
  orb('sjekira', [HX + 6.1, TOWN_Y + 0.95, HZ + 2.8], 1.4, 'close', TOWN_Y + 1.8, { at: V(HX + 7.6, TOWN_Y + 2.0, HZ + 3.2), near: { p: [HX + 7.6, TOWN_Y, HZ + 3.2], r: 0.7 } });
  orb('solja', [HX + 1.4, TOWN_Y + 1.36, HZ + 5.55], 1.0, 'close', TOWN_Y + 1.9, { at: V(HX + 1.4, TOWN_Y + 2.0, HZ + 4.4), near: { p: [HX + 1.4, TOWN_Y + 0.3, HZ + 4.4], r: 0.6 } });
  orb('caj', [HX + 1.4, TOWN_Y + 1.6, HZ + 5.55], 1.0, 'close', TOWN_Y + 2.1, { at: V(HX + 3.0, TOWN_Y + 2.0, HZ + 4.4), near: { p: [HX + 3.0, TOWN_Y + 0.3, HZ + 4.4], r: 0.6 } });
  orb('ledenica', [HX, TOWN_Y + 2.7, HZ + 4.45], 8, 'close', TOWN_Y + 3.0, { at: V(HX - 1.8, TOWN_Y + 2.2, HZ + 6.6), near: { p: [HX - 1.8, TOWN_Y, HZ + 6.6], r: 0.9 }, view: { from: [HX - 4, TOWN_Y + 2.4, HZ + 10], to: [HX + 4, TOWN_Y + 2.4, HZ + 10], look: [HX, TOWN_Y + 2.7, HZ + 4.45] } });
  orb('skije', [HX - 4.75, TOWN_Y + 0.95, HZ + 1.6], 2, 'close', TOWN_Y + 2.0, { at: V(HX - 6.4, TOWN_Y + 2.0, HZ + 1.6), near: { p: [HX - 6.4, TOWN_Y, HZ + 1.6], r: 0.8 } });

  orb('snjegovic', [SX, TOWN_Y + 2, SZ], 4.4, 'close', TOWN_Y + 4.2, { at: V(SX, TOWN_Y + 4.6, SZ) });
  orb('mrkva', [SX, TOWN_Y + 3.45, SZ + 0.9], 1.0, 'close', TOWN_Y + 4.0, { at: V(SX - 0.6, TOWN_Y + 2.2, SZ + 2.4), near: { p: [SX - 0.6, TOWN_Y, SZ + 2.4], r: 0.6 }, view: { from: [SX - 1.6, TOWN_Y + 3.6, SZ + 3.2], to: [SX + 1.6, TOWN_Y + 3.6, SZ + 3.2], look: [SX, TOWN_Y + 3.45, SZ + 0.7] } });
  orb('sal', [SX, TOWN_Y + 2.95, SZ + 0.3], 1.4, 'close', TOWN_Y + 3.6, { at: V(SX + 0.8, TOWN_Y + 2.2, SZ + 2.4), near: { p: [SX + 0.8, TOWN_Y, SZ + 2.4], r: 0.6 } });
  orb('rukavice', [SX + 1.68, TOWN_Y + 2.8, SZ], 1.0, 'close', TOWN_Y + 3.4, { at: V(SX + 1.8, TOWN_Y + 2.2, SZ - 1.6), near: { p: [SX + 1.8, TOWN_Y, SZ - 1.6], r: 0.7 } });
  orb('grudva', [SX + 3.1, TOWN_Y + 0.3, SZ + 2.2], 1.6, 'close', TOWN_Y + 1.0, { at: V(SX + 4.6, TOWN_Y + 1.8, SZ + 2.2), near: { p: [SX + 4.6, TOWN_Y, SZ + 2.2], r: 0.7 } });
  orb('sanke', [SX - 6, TOWN_Y + 0.4, SZ - 2], 2, 'close', TOWN_Y + 1.0);
  orb('skijas', [49.2, TOWN_Y + 1, 85], 2.6, 'close', TOWN_Y + 2.4, { at: V(51.4, TOWN_Y + 2.2, 85), near: { p: [51.4, TOWN_Y, 85], r: 0.9 } });

  orb('jela', [86, TOWN_Y + 4, 6], 14, 'close', TOWN_Y + 9.4, { at: V(86, TOWN_Y + 2.2, 7.4), near: { p: [86, TOWN_Y, 7.4], r: 1.0 } });
  orb('smreka', [104, TOWN_Y + 5, 42], 16, 'close', TOWN_Y + 11.4, { at: V(106, TOWN_Y + 2.2, 37), near: { p: [106, TOWN_Y, 37], r: 1.0 } });
  orb('lisica', [44, TOWN_Y + 0.6, 120], 2.4, 'close', TOWN_Y + 1.4, { at: V(41.6, TOWN_Y + 2.0, 118.6), near: { p: [41.6, TOWN_Y, 118.6], r: 0.9 } });
  orb('srna', [96, TOWN_Y + 1, 100], 3, 'close', TOWN_Y + 2.2, { at: V(93.4, TOWN_Y + 2.2, 101.6), near: { p: [93.4, TOWN_Y, 101.6], r: 0.9 } });
  orb('zec', [20, TOWN_Y + 0.4, 122], 2, 'close', TOWN_Y + 1.2, { at: V(18.0, TOWN_Y + 2.0, 120.6), near: { p: [18.0, TOWN_Y, 120.6], r: 0.8 } });
  orb('sova', [72, TOWN_Y + 2.0, 112], 1.6, 'close', TOWN_Y + 2.8, { at: V(70.4, TOWN_Y + 2.0, 110.6), near: { p: [70.4, TOWN_Y, 110.6], r: 0.8 } });
  orb('djetlic', [100.3, TOWN_Y + 2.0, 78], 1.2, 'close', TOWN_Y + 2.4, { at: V(101.8, TOWN_Y + 2.0, 78), near: { p: [101.8, TOWN_Y, 78], r: 0.7 }, view: { from: [103.4, TOWN_Y + 2.2, 76.2], to: [103.4, TOWN_Y + 2.2, 79.8], look: [100.3, TOWN_Y + 2.0, 78] } });
  orb('vjeverica', [52, TOWN_Y + 1.1, 124], 1.2, 'close', TOWN_Y + 1.6, { at: V(53.6, TOWN_Y + 2.0, 124), near: { p: [53.6, TOWN_Y, 124], r: 0.7 } });
  orb('tragovi', [53, TOWN_Y + 0.05, 128], 10, 'close', TOWN_Y + 0.6, { at: V(56.4, TOWN_Y + 2.0, 133.4), near: { p: [56.4, TOWN_Y, 133.4], r: 0.9 }, view: { from: [48, 7, 140], to: [60, 7, 142], look: [53, TOWN_Y, 128] } });

  orb('grad', [0, VAL_Y + 6, -196], 100, 'combo', VAL_Y + 12, { at: V(-30, TOWN_Y + 2.4, EDGE + 4), near: { p: [-30, TOWN_Y, EDGE + 4], r: 1.6 }, view: { from: [-30, 10, -50], to: [10, 12, -52], look: [0, VAL_Y + 4, -196] }, wideView: { from: [-60, 20, -40], to: [60, 20, -40], look: [0, VAL_Y, -200], lookTo: [0, VAL_Y, -200] } });
  orb('dolina', [0, VAL_Y, -200], 120, 'wide', VAL_Y + 2, { at: V(60, VAL_Y + 2.4, -152), near: { p: [60, VAL_Y, -152], r: 2.0 }, wideView: { from: [-80, 20, -60], to: [80, 20, -60], look: [0, VAL_Y, -200], lookTo: [0, VAL_Y, -200] } });
  orb('krovovi', [-20, VAL_Y + 6, -200], 60, 'close', VAL_Y + 12, { at: V(-46, VAL_Y + 2.4, -150), near: { p: [-46, VAL_Y, -150], r: 1.6 }, view: { from: [-40, VAL_Y + 30, -150], to: [-10, VAL_Y + 30, -150], look: [-20, VAL_Y + 4, -200] } });

  orb('bob', [S0.x + 0.6, S0.y + 0.6, S0.z - 4.2], 3, 'close', S0.y + 1.4, { at: V(S0.x - 1.6, S0.y + 2.2, S0.z - 2.6), near: { p: [S0.x - 1.6, S0.y + 0.15, S0.z - 2.6], r: 0.8 } });
  const KS = samples.find(inCurve);
  orb('krivina', [CURVE[0], KS.y + 1, CURVE[1]], 18, 'combo', KS.y + 2.6, { at: V(KS.x, KS.y + 2.0, KS.z), near: { p: [KS.x, KS.y + 0.19, KS.z], r: 1.0 }, view: { from: [-30, 22, 90], to: [-70, 22, 96], look: [CURVE[0], KS.y, CURVE[1]] } });
  const GS = samples[22];
  orb('grafit', [GS.x, GS.y + 0.8, GS.z], 6, 'close', GS.y + 2.6, { at: V(GS.x, GS.y + 2.0, GS.z), near: { p: [GS.x, GS.y + 0.19, GS.z], r: 1.0 } });
  const BS = samples.filter((s, i) => i % 2 === 0 && s.y - TOWN_Y > 4)[6];
  orb('beton', [BS.x, (BS.y + TOWN_Y) / 2, BS.z], 6, 'close', TOWN_Y + 1.6, { at: V(BS.x + 2.4, TOWN_Y + 2.2, BS.z), near: { p: [BS.x + 2.4, TOWN_Y, BS.z], r: 0.9 }, view: { from: [BS.x + 6, TOWN_Y + 3, BS.z - 4], to: [BS.x + 6, TOWN_Y + 3, BS.z + 4], look: [BS.x, (BS.y + TOWN_Y) / 2, BS.z] } });
  // the last: the whole track
  const TS = samples[Math.floor(samples.length * 0.75)];
  orb('staza', [-60, TOWN_Y + 8, 90], 70, 'combo', TS.y + 2, {
    stage: 2, at: V(TS.x, TS.y + 2.2, TS.z), near: { p: [TS.x, TS.y + 0.19, TS.z], r: 1.1 },
    view: { from: [-10, 26, 60], to: [-20, 30, 120], look: [-60, TOWN_Y + 8, 90] },
    wideView: { from: [0, 46, 40], to: [-120, 46, 40], look: [-60, TOWN_Y + 6, 92], lookTo: [-60, TOWN_Y + 6, 92] },
  });

  return k.finish({ start: V(CX, TOWN_Y + 0.02, -30), fleur: V(-60, TOWN_Y + 30, 90) });
}
