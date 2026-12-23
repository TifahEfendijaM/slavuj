// Trebević (winter): the snowy plateau of the mountain above Sarajevo; to the north its forested slope drops to the
// valley where the city lies far below, and the cable car runs from the city up to the top station. On the plateau:
// the lookout at the edge, the ruined observatory, a mountain hut with firewood and icicles, a snowy meadow with a
// snowman and sleds, the forest and its animals, and the Olympic bobsleigh track of 1984 winding on its concrete
// pillars, covered in graffiti.
import { town, tag, THREE, PAT, V, G, PAL, hipRoofGeo, gableRoofGeo } from './townkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { jointed, moving } from '../fauna.js';

export const TOWN_Y = 2.0;               // the plateau
export const VAL_Y = -60;                // the valley floor (Sarajevo)
const EDGE = -60, FOOT = -140;           // the slope from the plateau's edge (z) down to the valley
export const slopeY = (z) => (z >= EDGE ? TOWN_Y : z <= FOOT ? VAL_Y : TOWN_Y + (TOWN_Y - VAL_Y) * (z - EDGE) / (EDGE - FOOT));
const CX = 30, CW = 2, TOPZ = -47, KNEE = -62, BOTZ = -158;  // the cable line: x, how far each cable runs from its middle (as far as the wheel is round), z at the top wheel, at the pylon on the edge and at the bottom station
// level from the wheel over the edge of the plateau to the first pylon, from there straight down, high above the slope
const cableY = (z) => (z > KNEE ? TOWN_Y + 6.6 + (TOPZ - z) / (TOPZ - KNEE) : VAL_Y + 6.5 + (TOWN_Y - VAL_Y + 1.1) * (z - BOTZ) / (KNEE - BOTZ));
const SNOW = ['#f5f7fb', '#d4dce8'];

// a far mountain in a box of 1 (half) x 1 x 1 (half): a dome with ridges and hollows, so that its outline is not a ball's
const mountain = (s) => {
  const g = new THREE.SphereGeometry(1, 34, 9, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = Math.sqrt(x * x + z * z);
    const k = 1 + low * (0.1 * Math.sin(a * 3 + s) + 0.07 * Math.sin(a * 7 + s * 2.3) + 0.035 * Math.sin(a * 13 + s * 3.1));
    p.setXYZ(i, x * k, y * (0.86 + 0.14 * Math.cos(x * 4.2 + s) + 0.07 * Math.sin(x * 9 + z * 5 + s * 1.7)) * (1 - 0.12 * low * low), z * k);
  }
  g.computeVertexNormals(); return g;
};
// the print of a fox's foot, as flat as paper: the pad and four toes with it, forward is +z
const PAW = (() => {
  const s = [], oval = (x, z, a, b, r) => { const e = new THREE.Shape(); e.absellipse(x, -z, a, b, 0, Math.PI * 2, false, -r); s.push(e); };
  oval(0, -0.2, 0.27, 0.23, 0); for (const [x, z, r] of [[-0.36, 0.1, 0.35], [-0.14, 0.32, 0.1], [0.14, 0.32, -0.1], [0.36, 0.1, -0.35]]) oval(x, z, 0.11, 0.17, r);
  return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2);
})();
// a ski, 1.9 m long, standing upright: narrow in the middle, wide before the tip, the tip round and bent forward (-x)
const SKI = (() => {
  const g = new THREE.BoxGeometry(0.024, 1.9, 0.11, 1, 20, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), u = y / 1.9 + 0.5, tip = Math.max(0, (u - 0.86) / 0.14), w = (0.84 + 0.55 * (u - 0.45) ** 2 * 2.6) * Math.sqrt(Math.max(0.03, 1 - tip * tip));
    p.setXYZ(i, p.getX(i) - 1.5 * Math.max(0, y - 0.62) ** 2, y, p.getZ(i) * w);
  }
  g.computeVertexNormals(); return g;
})();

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
  tag('bregovi').mode = 'one'; tag('bregovi').radius = 420;      // (the slope and the mountains round the valley: a wash of their own, because without them the valley would look like a plain)
  k.bigTags('staza', 'grad', 'dolina', 'krovovi', 'zicara', 'sajla', 'jela', 'smreka');
  tag('grad').holdRest = tag('krovovi').holdRest = 0;      // (seen as a whole from the first moment: nothing to wait for)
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
  // (plateau, slope and valley are so wide that nobody sees where they stop: farther out than the sky)
  box(1300, 6, 760, 0, TOWN_Y - 3, EDGE + 380, SNOW_M);
  b.object(() => {      // (the valley's floor and its river take their colour together)
    box(1300, 6, 520, 0, VAL_Y - 3, FOOT - 260, { tag: 'dolina', col: '#e6eaf0', bleed: '#c2cad6', pat: PAT.grass });
    box(1300, 0.1, 8, 0, VAL_Y + 0.06, -190, { tag: 'dolina', col: '#6a8a9a', bleed: '#4a6a7a', pat: PAT.water, hatch: 0, ink: false, solid: false });
  });
  {
    const L = Math.hypot(EDGE - FOOT, TOWN_Y - VAL_Y), th = 40, a = -Math.atan2(TOWN_Y - VAL_Y, EDGE - FOOT), zm = (EDGE + FOOT) / 2, ym = (TOWN_Y + VAL_Y) / 2;
    box(1300, th, L, 0, ym - (th / 2) * Math.cos(a), zm - (th / 2) * Math.sin(a), { ...SNOW_M, tag: 'bregovi' }, 0, a, 0);
  }
  // the forest on the slope
  for (let i = 0; i < 46; i++) { const x = rr(-200, 200), z = rr(FOOT + 6, EDGE - 4); if (Math.abs(x - CX) < 8) continue; fir(x, slopeY(z), z, rr(0.9, 1.3)); }
  // the far mountains round the valley
  [[-220, -200, 80, 74, 70, -62], [220, -200, 80, 70, 70, -62], [0, -320, 220, 92, 60, -62], [-240, 60, 60, 44, 120, -2.5], [240, 60, 60, 44, 120, -2.5], [-120, 330, 170, 40, 70, -2.5], [190, 340, 150, 48, 80, -2.5], [-420, -330, 200, 120, 90, -62], [420, -340, 200, 112, 90, -62]]
    .forEach(([x, z, rx, ry, rz, y0], i) => A(mountain(i * 1.9), x, y0, z, { tag: y0 === -62 ? 'bregovi' : 'hills', col: '#e6eaf2', bleed: '#b0bdd0', pat: PAT.grass, hull: true }, 0, 0, 0, [rx, ry, rz]));

  // ==================== SARAJEVO IN THE VALLEY ====================
  {
    let n = 0; const add = b.add; b.add = function (g, m, o) { return add.call(this, g, m, o.col === '#4a3525' ? { ...o, ink: false } : o); };      // (no ink round the windows: from up here they are dots)
    for (let x = -190; x <= 190; x += 13) for (let z = -244; z <= -150; z += 12) {
      const hx = x + rr(-3, 3), hz = z + rr(-3, 3);
      if (Math.abs(hz + 190) < 7 || (Math.abs(hx - CX) < 9 && hz > -170) || R() < 0.2) continue;
      house({ x: hx, y: VAL_Y, z: hz, w: rr(6.4, 9), d: rr(5.4, 7), h: rr(3, 3.4), ry: rr(-0.1, 0.1), floors: R() < 0.5 ? 2 : 1, roof: 'tile', tag: 'grad', walls: [['#f6ecd8', '#d2c3a2'], ['#efd7a6', '#c6a468'], ['#ecc8ae', '#be8f72'], ['#cfdcdc', '#9db2b4']][n % 4], extraTagRoof: 'krovovi', door: false });
      n++;
    }
    b.add = add;
    for (const [x, z] of [[-60, -204], [40, -222], [-120, -176], [110, -214]]) b.object(() => {
      A(G.CYL12, x, VAL_Y + 9, z, { tag: 'grad', col: '#f2eee4', bleed: '#cfc8b8' }, 0, 0, 0, [0.8, 18, 0.8]);
      A(G.CONE8, x, VAL_Y + 19.8, z, { tag: 'grad', col: '#7d8790', bleed: '#58616a' }, 0, 0, 0, [0.85, 3.6, 0.85]);
    });
  }
  // the cable car's bottom station
  b.object(() => { box(8, 6, 8, CX, VAL_Y + 3, BOTZ - 2, { tag: 'props', col: '#e8e4da', bleed: '#c0baa8' }); box(9, 0.4, 9, CX, VAL_Y + 6.2, BOTZ - 2, { tag: 'props', col: '#7d8790', bleed: '#58616a' }); });

  // ==================== THE CABLE CAR ====================
  b.object(() => {      // the top station ('zicara'): open towards the valley, a wide doorway on the side of the mountain
    const ZI = { tag: 'zicara', col: '#d8d6d0', bleed: '#aeaca4' }, RED = { tag: 'zicara', col: '#c8302a', bleed: '#8e1d1a' }, GLASS = { tag: 'zicara', col: '#bfe0f0', bleed: '#8ab8d0', wall: true }, Y = TOWN_Y + 1;
    box(10, 1.0, 10.8, CX, TOWN_Y + 0.5, -42.4, ZI);
    for (const [y, d] of [[0.25, 1.0], [0.72, 0.5]]) box(3.6, 0.5 - (y > 0.5 ? 0.06 : 0), d, CX, TOWN_Y + y, -37 + d / 2, ZI);      // (the steps up to the door)
    for (const [ox, oz] of [[-4.6, -46.6], [4.6, -46.6], [-4.6, -37.4], [4.6, -37.4]]) box(0.5, 8, 0.5, CX + ox, TOWN_Y + 5, oz, ZI);
    box(11, 0.6, 11, CX, TOWN_Y + 9.2, -42, RED);
    for (const s of [-1, 1]) {
      box(2.76, 3.2, 0.12, CX + s * 2.97, Y + 1.6, -37.4, GLASS);
      for (const [x, w] of [[1.5, 0.2], [2.97, 0.12]]) box(w, 3.2, 0.24, CX + s * x, Y + 1.6, -37.4, { ...RED, wall: true });
      box(2.74, 0.14, 0.24, CX + s * 2.97, Y + 1.05, -37.4, { ...RED, wall: true });
      box(0.12, 3.2, 8.7, CX + s * 4.6, Y + 1.6, -42, GLASS);
      for (const z of [-44.2, -42, -39.8]) box(0.24, 3.2, 0.12, CX + s * 4.6, Y + 1.6, z, { ...RED, wall: true });
      box(0.24, 0.18, 8.7, CX + s * 4.6, Y + 3.28, -42, { ...RED, wall: true });
    }
    box(8.7, 0.24, 0.28, CX, Y + 3.3, -37.4, { ...RED, wall: true });
    box(4.4, 0.95, 0.14, CX, Y + 8.26, -36.42, { ...RED, col: '#f6f2e8', bleed: '#cfc8b4', wall: true });      // (the sign on the edge of the roof: a cabin on its cable. Over the door it is free: one takes off straight through the house and out over the valley)
    box(3.9, 0.11, 0.06, CX, Y + 8.55, -36.32, { ...ZI, col: '#3a3d42', bleed: '#202226', solid: false }, 0, 0, 0.05);
    box(0.06, 0.2, 0.06, CX, Y + 8.46, -36.32, { ...ZI, col: '#3a3d42', bleed: '#202226', solid: false });
    box(0.78, 0.42, 0.08, CX, Y + 8.15, -36.32, { ...RED, solid: false });
    box(0.52, 0.17, 0.05, CX, Y + 8.21, -36.26, { ...GLASS, solid: false });
    A(G.CYL12, CX, TOWN_Y + 3.7, TOPZ, ZI, 0, 0, 0, [0.26, 5.5, 0.26]); A(G.CYL12, CX, TOWN_Y + 1.25, TOPZ, ZI, 0, 0, 0, [0.55, 0.5, 0.55]);      // (the column that carries the wheel)
  });
  box(11.3, 0.34, 11.2, CX, TOWN_Y + 9.66, -42, { tag: 'hills', col: SNOW[0], bleed: SNOW[1] });      // (snow on its roof)
  b.object(() => {      // the great wheel ('kotac'): a disc with a rim, a hub and spokes
    const KT = { tag: 'kotac', col: '#4a4e55', bleed: '#2c2f33' };
    A(G.CYL16, CX, TOWN_Y + 6.6, TOPZ, { ...KT, col: '#9aa4ae', bleed: '#6a747e' }, 0, 0, 0, [CW - 0.1, 0.16, CW - 0.1]);
    A(new THREE.TorusGeometry(CW - 0.2, 0.15, 6, 28), CX, TOWN_Y + 6.6, TOPZ, { ...KT, hull: true }, 0, Math.PI / 2, 0, [1, 1, 1.15]);
    A(G.CYL12, CX, TOWN_Y + 6.6, TOPZ, KT, 0, 0, 0, [0.42, 0.34, 0.42]);
    for (let i = 0; i < 4; i++) box(2 * CW - 0.4, 0.26, 0.16, CX, TOWN_Y + 6.6, TOPZ, KT, i * Math.PI / 4);
  });
  b.object(() => {      // the cables ('sajla'), down on both sides and round the wheel
    const SJ = { tag: 'sajla', col: '#5d7286', bleed: '#2c3a47', edge: 50, wall: true };
    for (const s of [-1, 1]) for (const [z0, z1] of [[TOPZ, KNEE + 0.01], [KNEE, BOTZ]]) {
      const y0 = cableY(z0), y1 = cableY(z1), L = Math.hypot(z1 - z0, y1 - y0);
      A(G.CYL, CX + s * CW, (y0 + y1) / 2, (z0 + z1) / 2, SJ, 0, Math.PI / 2 - Math.atan2(y0 - y1, z0 - z1), 0, [0.08, L, 0.08]);
    }
    A(new THREE.TorusGeometry(CW, 0.08, 6, 18, Math.PI), CX, TOWN_Y + 6.6, TOPZ, { ...SJ, solid: false }, 0, Math.PI / 2, 0);
  });
  b.object(() => {      // the pylons ('stub'): a foot in the snow, the arm on top, and the rollers that hold the cables
    const SB = { tag: 'stub', col: '#8a9098', bleed: '#5e646c' };
    for (const z of [KNEE, -80, -105, -128]) {
      const base = slopeY(z) - 0.8, top = cableY(z) + 0.6;
      A(new THREE.CylinderGeometry(0.35, 0.8, 1, 4), CX, (base + top) / 2, z, SB, Math.PI / 4, 0, 0, [1, top - base, 1]);
      box(2 * CW + 0.7, 0.4, 0.5, CX, top, z, SB);
      for (const s of [-1, 1]) box(0.3, 0.3, 1.5, CX + s * CW, cableY(z) + 0.24, z, { ...SB, col: '#4a4e55', bleed: '#2c2f33' }, 0, z === KNEE ? -0.25 : -Math.atan2(63.1, 96));
    }
  });
  const cabin = (z, ox, hang = 1.7) => b.object(() => {
    const KA = { tag: 'kabina', col: '#d8382c', bleed: '#9a2116' }, GL = { tag: 'kabina', col: '#bfe0f0', bleed: '#8ab8d0', solid: false }, y = cableY(z) - hang - 1, x = CX + ox;
    box(0.09, hang + 0.1, 0.09, x, y + 1 + hang / 2, z, { tag: 'kabina', col: '#3a3d42', wall: true });
    box(1.8, 2.0, 1.8, x, y, z, KA);
    box(1.94, 0.14, 1.94, x, y + 0.96, z, { ...KA, col: '#f2efe6', bleed: '#c8c2b2' });      // (its white roof and its floor)
    box(1.92, 0.12, 1.92, x, y - 0.96, z, { ...KA, col: '#4a4e55', bleed: '#2c2f33' });
    for (const s of [-1, 1]) for (const o of [-0.43, 0.43]) { box(0.74, 0.95, 0.07, x + o, y + 0.32, z + s * 0.9, GL); box(0.07, 0.95, 0.74, x + s * 0.9, y + 0.32, z + o, GL); }
  });
  cabin(-70, -CW); cabin(-116, CW); cabin(-96, -CW); cabin(-142, -CW); cabin(-48.6, -CW, 3.55);      // (the last one stands at the platform)

  // ==================== THE PLATEAU ROUND THE STATION ====================
  // banks of blown snow along the edge with a few firs in them, so that it does not end like a table
  for (const [x, z, rx, ry, rz, trees] of [[9, -54, 11, 1.7, 5.4, [[-4, 1, 0.95], [2.6, -1.4, 1.15], [6.4, 1.2, 0.8]]], [54, -53, 13, 2.1, 6.4, [[-7, -1.2, 1.1], [-2.6, 1.8, 0.85], [4.6, -1, 1.25]]], [84, -54, 15, 2.8, 6, [[-6, 0, 1.2], [4, 1.4, 1.0]]], [-60, -53, 15, 2.4, 6.6, [[-5, 0.6, 1.15], [3.4, -1.6, 0.9]]], [-106, -52, 20, 3, 8, [[4, 1, 1.2]]], [128, -51, 22, 3.4, 8.4, [[-8, 1, 1.1]]],
    [6, -16, 9, 1.1, 5, [[-3, -0.6, 1.0], [1.6, 0.8, 0.75]]], [64, -14, 11, 1.4, 6, [[-4.4, 0.6, 1.1], [0.4, -1.4, 0.8], [4, 1.4, 1.25]]], [16, 26, 10, 1.2, 5.6, [[-3, 0.4, 0.9]]], [2, 66, 9, 1.2, 6, [[-2, 1, 1.05], [2.4, -1.6, 0.8]]]]) {
    A(new THREE.SphereGeometry(1, 28, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, TOWN_Y - 0.02, z, { ...SNOW_M, hull: true }, 0, 0, 0, [rx, ry, rz]);
    for (const [ox, oz, s] of trees) fir(x + ox, TOWN_Y + ry * Math.sqrt(1 - (ox / rx) ** 2 - (oz / rz) ** 2) - 0.25, z + oz, s);
  }
  // the trodden path from the station to the hut, with poles that show the way when it snows
  const way = [[30, -36], [33, -12], [41, 14], [49, 36], [57, 49]];
  for (let i = 0; i < way.length - 1; i++) {
    const [x0, z0] = way[i], [x1, z1] = way[i + 1], L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
    box(2.4, 0.04 + (i % 2) * 0.03, L + 1.6, (x0 + x1) / 2, TOWN_Y + 0.02, (z0 + z1) / 2, { tag: 'hills', col: '#dbe3ee', bleed: '#aebdd2', ink: false }, ry);
  }
  b.object(() => {
    for (const [x, z, s] of [[33.6, -21, 1], [30.2, -9, -1], [38.6, 2, 1], [38.2, 13, -1], [47.2, 25, 1], [46.4, 36.6, -1]]) {
      A(G.CYL, x, TOWN_Y + 0.9, z, { tag: 'props', col: '#b0845a', bleed: '#7c5836', wall: true }, 0, 0, s * 0.03, [0.06, 1.9, 0.06]);
      A(G.CYL, x - s * 0.03, TOWN_Y + 1.62, z, { tag: 'props', col: '#e0702a', bleed: '#a8460e', wall: true }, 0, 0, s * 0.03, [0.075, 0.45, 0.075]);
    }
  });
  b.object(() => {      // a signpost and a bench by the steps
    const W = { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] };
    A(G.CYL, 23.9, TOWN_Y + 1.35, -35.4, W, 0, 0, 0, [0.09, 2.7, 0.09]);
    for (const [y, ry, s] of [[2.4, 0.25, 1], [2.02, -0.2, -1], [1.64, 0.5, 1]]) { box(1.3, 0.28, 0.07, 23.9 + s * Math.cos(ry) * 0.42, TOWN_Y + y, -35.4 - s * Math.sin(ry) * 0.42 + 0.1, { ...W, col: '#e0b878', bleed: '#b08848', wall: true }, ry); A(G.CONE4, 23.9 + s * Math.cos(ry) * 1.14, TOWN_Y + y, -35.4 - s * Math.sin(ry) * 1.14 + 0.1, { ...W, col: '#e0b878', bleed: '#b08848', solid: false }, ry, 0, s * -Math.PI / 2, [0.198, 0.2, 0.05]); }
    A(G.SPHERE, 23.9, TOWN_Y + 2.72, -35.4, { tag: 'hills', col: SNOW[0], bleed: SNOW[1], solid: false }, 0, 0, 0, [0.17, 0.1, 0.17]);
    box(2.2, 0.09, 0.52, 35.2, TOWN_Y + 0.52, -35.9, W); box(2.2, 0.34, 0.08, 35.2, TOWN_Y + 0.94, -36.2, W);
    for (const s of [-0.9, 0.9]) { box(0.1, 0.5, 0.46, 35.2 + s, TOWN_Y + 0.25, -35.9, W); box(0.1, 0.62, 0.07, 35.2 + s, TOWN_Y + 0.8, -36.27, W); }
  });
  people.push({ kind: 'chat', x: 25.3, y: TOWN_Y + 0.04, z: -33.7, ry: 2.0, tag: 'passerby', beanie: true, hatCol: '#c8452c', top: '#2f6f8a' });
  people.push({ kind: 'chat', x: 26.5, y: TOWN_Y + 0.04, z: -34.3, ry: -1.1, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#e8b830', top: '#7a4a6a' });

  // ==================== THE LOOKOUT AND THE OBSERVATORY ====================
  b.object(() => {
    const VI = { tag: 'vidikovac', col: '#9a6c3e', bleed: '#6b4826' };
    box(8, 0.3, 6, -10, TOWN_Y + 0.15, EDGE + 1, { ...VI, pat: PAT.planks, ps: 3 });
    box(8, 0.1, 0.1, -10, TOWN_Y + 1.15, EDGE - 1.9, { ...VI, wall: true });
    for (let x = -14; x <= -6.01; x += 2) box(0.12, 1.0, 0.12, x, TOWN_Y + 0.65, EDGE - 1.9, { ...VI, wall: true });
    for (const s of [-1, 1]) box(0.1, 0.1, 5.8, -10 + s * 3.95, TOWN_Y + 1.15, EDGE + 1, { ...VI, wall: true });
  });
  const keep = (n, fn) => { const q = b.nAdd; fn(); b.nAdd = q + n; };      // (each piece is shifted a hair by its number: whatever comes after these keeps the number, and the place, it had)
  b.object(() => keep(4, () => {
    A(G.CYL, -7.6, TOWN_Y + 0.7, EDGE - 0.6, { tag: 'props', col: '#4a4e55', bleed: '#2c2f33' }, 0, 0, 0, [0.08, 1.1, 0.08]);
    // big binoculars on it, looking down into the valley: two tubes side by side, each with a dark eyepiece, a wide end and its glass, and the wheel between them
    const DV = { tag: 'dvogled', col: '#2f6fa8', bleed: '#1c4a74' }, DD = { tag: 'dvogled', col: '#2b3440', bleed: '#171d25' }, lie = (r, l, x, y, z, m) => A(G.CYL12, x, y, z, m, 0, Math.PI / 2, 0, [r, l, r]);
    b.push(new THREE.Matrix4().makeRotationX(-0.2).setPosition(-7.6, TOWN_Y + 1.5, EDGE - 0.55));
    for (const s of [-0.165, 0.165]) {
      lie(0.095, 0.42, s, 0, 0.1, DV); lie(0.145, 0.34, s, 0, -0.26, DV); lie(0.155, 0.07, s, 0, -0.43, DD);
      lie(0.12, 0.02, s, 0, -0.47, { ...DD, col: '#a9d4ea', bleed: '#5c93b5', solid: false }); lie(0.075, 0.16, s, 0, 0.37, DD); lie(0.09, 0.05, s, 0, 0.45, DD);
    }
    box(0.24, 0.07, 0.3, 0, 0.01, 0.06, DD); lie(0.05, 0.12, 0, 0.07, 0.12, { ...DD, solid: false }); box(0.12, 0.26, 0.12, 0, -0.14, -0.06, DD);
    b.pop();
  }));
  const OX = -80, OZ = -16;
  b.object(() => {      // the ruined observatory ('zvjezdarnica')
    for (let i = 0; i < 16; i++) {
      if (i === 3 || i === 4 || i === 11) continue;      // (broken gaps; one is the doorway)
      const a = i / 16 * Math.PI * 2, h = [4.2, 3.6, 4.4, 0, 0, 2.6, 4.0, 4.2, 3.4, 4.4, 2.2, 0, 3.8, 4.2, 4.0, 3.2][i];
      box(2.4, h, 0.6, OX + Math.cos(a) * 6, TOWN_Y + h / 2, OZ + Math.sin(a) * 6, { tag: 'zvjezdarnica', col: '#d8d2c4', bleed: '#ada796', pat: PAT.blocks, ps: 0.7 }, -a + Math.PI / 2);
    }
  });
  b.object(() => { for (let i = 0; i < 4; i++) A(new THREE.TorusGeometry(6, 0.14, 5, 20, Math.PI), OX, TOWN_Y + 4.2, OZ, { tag: 'kupola', col: '#7a8088', bleed: '#555b62', solid: false }, i * Math.PI / 4); });
  b.object(() => keep(2, () => {
    A(G.CYL12, OX, TOWN_Y + 0.6, OZ, { tag: 'props', col: '#b8b4ac', bleed: '#8c8880' }, 0, 0, 0, [0.6, 1.2, 0.6]);
    // the telescope in its fork on the pier: the tube, a wide dark mouth with its glass, the eyepiece below, the finder on its back
    const TU = { tag: 'teleskop', col: '#dfe6ec', bleed: '#8fa3b6' }, TD = { tag: 'teleskop', col: '#3f4a56', bleed: '#252d36' }, along = (s, up = 0) => [OX, TOWN_Y + 2.0 + s * 0.765 + up * 0.644, OZ + 0.4 - s * 0.644 + up * 0.765];
    A(G.CYL12, ...along(0), TU, 0, -0.7, 0, [0.28, 2.6, 0.28]); A(G.CYL12, ...along(1.22), TD, 0, -0.7, 0, [0.33, 0.5, 0.33]); A(G.CYL12, ...along(1.475), { tag: 'teleskop', col: '#8cc4e0', bleed: '#4a86a8', solid: false }, 0, -0.7, 0, [0.26, 0.03, 0.26]);
    A(G.CYL12, ...along(-1.33), TD, 0, -0.7, 0, [0.2, 0.12, 0.2]); A(G.CYL12, ...along(-1.52), TD, 0, -0.7, 0, [0.08, 0.34, 0.08]); A(G.CYL12, ...along(-0.5, 0.335), TD, 0, -0.7, 0, [0.07, 0.8, 0.07]);
    A(G.CYL12, OX, TOWN_Y + 1.26, OZ, TD, 0, 0, 0, [0.46, 0.14, 0.46]); for (const s of [-1, 1]) box(0.13, 1.4, 0.34, OX + s * 0.38, TOWN_Y + 1.96, OZ, TD); A(G.CYL12, OX, TOWN_Y + 2.47, OZ, TD, 0, 0, Math.PI / 2, [0.1, 1.0, 0.1]);
  }));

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
  b.object(() => { for (const [y, r] of [[7.86, 0.5], [8.6, 0.62], [9.5, 0.74]]) A(G.ICO, HX + 2.6 + (y - 7.8) * 0.5, TOWN_Y + y, HZ - 1.0, { tag: 'dim', col: '#b3b8c0', bleed: '#7f8690', hull: true, solid: false, sway: 0.1 }, 0, 0, 0, r); });
  smoke.push(V(HX + 2.6, TOWN_Y + 7.6, HZ - 1.0));
  b.object(() => { for (let i = 0; i < 12; i++) { const ry = rr(0, 1.5), h = rr(0.4, 0.9), x = HX - 4.8 + i * 0.85, IC = { tag: 'ledenica', col: '#cfeafa', bleed: '#7fb8d8', solid: false }; A(G.CONE4, x, TOWN_Y + 3.42 - h * 0.6, HZ + 4.42, IC, ry, Math.PI, 0, [0.1, h * 1.2, 0.1]); A(G.CONE4, x + 0.3 + ry * 0.12, TOWN_Y + 3.42 - (1.25 - h) * 0.3, HZ + 4.44, IC, ry + 0.6, Math.PI, 0, [0.06, (1.25 - h) * 0.6, 0.06]); } });      // (they hang from the eave)
  b.object(() => {      // the firewood ('drva') against the east wall
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) A(G.CYL, HX + 5.0, TOWN_Y + 0.18 + r * 0.34, HZ - 2.4 + i * 0.36, { tag: 'drva', col: '#a07848', bleed: '#70502a' }, 0, 0, Math.PI / 2, [0.16, 1.0, 0.16]);
  });
  b.object(() => {      // the chopping block and the axe ('sjekira')
    A(G.CYL12, HX + 6.2, TOWN_Y + 0.35, HZ + 2.8, { tag: 'props', col: '#8a6238', bleed: '#5e4020' }, 0, 0, 0, [0.42, 0.7, 0.42]);
    A(G.CYL12, HX + 6.2, TOWN_Y + 0.71, HZ + 2.8, { tag: 'props', col: '#d8b880', bleed: '#a88850', solid: false }, 0, 0, 0, [0.38, 0.02, 0.38]);
    // (its edge in the wood, the handle through its eye, up towards the hut)
    A(small.AXE, HX + 6.2, TOWN_Y + 0.81, HZ + 2.8, { tag: 'sjekira', col: '#7d8894', bleed: '#4a525c', wall: true }, 0, 0, 0.9, [0.36, 0.34, 0.09]);
    box(0.07, 0.92, 0.05, HX + 5.96, TOWN_Y + 1.12, HZ + 2.8, { tag: 'sjekira', col: '#b07a42', bleed: '#7c4f24', wall: true }, 0, 0, 0.9);
  });
  b.object(() => {      // a mug ('solja') of tea ('caj') on the porch rail
    A(G.CYL12, HX + 1.4, TOWN_Y + 1.36, HZ + 5.55, { tag: 'solja', col: '#d8382c', bleed: '#9a2116' }, 0, 0, 0, [0.1, 0.2, 0.1]);
    A(new THREE.TorusGeometry(0.06, 0.018, 5, 8), HX + 1.52, TOWN_Y + 1.36, HZ + 5.55, { tag: 'solja', col: '#d8382c', bleed: '#9a2116', solid: false });
    A(new THREE.TorusGeometry(0.093, 0.013, 5, 14), HX + 1.4, TOWN_Y + 1.465, HZ + 5.55, { tag: 'solja', col: '#d8382c', bleed: '#9a2116', solid: false, ink: false }, 0, Math.PI / 2);
    A(G.CYL12, HX + 1.4, TOWN_Y + 1.46, HZ + 5.55, { tag: 'caj', col: '#c8802e', bleed: '#8a4e14', solid: false }, 0, 0, 0, [0.088, 0.03, 0.088]);
    A(small.STEAM, HX + 1.4, TOWN_Y + 1.73, HZ + 5.55, { tag: 'caj', col: '#dbe6ee', bleed: '#8ea6ba', solid: false, sway: 0.03, ink: false }, 0.7, 0, 0, [0.2, 0.52, 0.15]);      // (three wisps of steam over it)
  });
  b.object(() => keep(2, () => {      // skis ('skije') leaning on the west wall, their tips bent outwards, with their bindings; the two poles beside them
    const SK = { tag: 'skije', col: '#d8382c', bleed: '#9a2116' }, SD = { tag: 'skije', col: '#2c3138', bleed: '#16191e', solid: false }, SW = { tag: 'skije', col: '#f6f1e6', bleed: '#c9bda6', solid: false, ink: false };
    b.push(new THREE.Matrix4().makeRotationZ(-0.18).setPosition(HX - 4.92, TOWN_Y, HZ + 1.6));
    for (const oz of [-0.13, 0.13]) {
      A(SKI, 0, 0.97, oz, SK);
      box(0.045, 0.2, 0.1, -0.03, 0.98, oz, SD); box(0.075, 0.1, 0.11, -0.045, 0.72, oz, SD); box(0.03, 0.06, 0.13, -0.03, 1.12, oz, SD);      // (heel and toe hold the boot)
      for (const [y, h] of [[1.36, 0.16], [0.4, 0.22]]) box(0.03, h, 0.07, 0, y, oz, SW);
    }
    b.pop();
    for (const [oz, a] of [[-0.42, 0.05], [0.44, -0.06]]) {
      b.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, 0, -0.27)).setPosition(HX - 4.86, TOWN_Y, HZ + 1.6 + oz));
      A(G.CYL, 0, 0.62, 0, { ...SD, col: '#5a7f9e', bleed: '#33526b' }, 0, 0, 0, [0.014, 1.2, 0.014]); A(G.CYL12, 0, 0.1, 0, SD, 0, 0, 0, [0.065, 0.02, 0.065]); A(G.CYL, 0, 1.24, 0, SD, 0, 0, 0, [0.026, 0.17, 0.026]);
      b.pop();
    }
  }));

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
  b.object(() => {      // the mittens ('rukavice') pulled over the ends of its arms, white cuffs
    for (const s of [-1, 1]) {
      A(small.MITTEN[s > 0 ? 1 : 0], SX + s * 1.8, TOWN_Y + 2.84, SZ, { tag: 'rukavice', col: '#d8382c', bleed: '#9a2116', edge: 40 }, 0, 0, s * 0.4, [0.62, 0.46, 0.34]);
      A(new THREE.TorusGeometry(0.13, 0.045, 6, 12), SX + s * 1.56, TOWN_Y + 2.72, SZ, { tag: 'rukavice', col: '#f6f1e6', bleed: '#c9bda6', solid: false, edge: 40 }, Math.PI / 2, s * -0.4, 0);
    }
  });
  b.object(() => { for (const [ox, oy, oz] of [[0, 0.22, 0], [0.42, 0.22, 0.1], [0.2, 0.22, 0.4], [0.21, 0.58, 0.16], [-0.3, 0.22, 0.3]]) A(G.SPHERE, SX + 3.0 + ox, TOWN_Y + oy, SZ + 2.0 + oz, { tag: 'grudva', col: '#fbfcfe', bleed: '#d8e0ea', hull: true }, 0, 0, 0, 0.22); });
  b.object(() => {      // the sled ('sanke')
    const SA = { tag: 'sanke', col: '#a8743f', bleed: '#7a5126', jitter: 0.008 };
    // (its two runners are bent up in front, higher than the seat, and a rope hangs from one tip to the other)
    const bent = (r) => { const W = [[1.0, 0.03], [0.5, 0.03], [0, 0.03], [-0.5, 0.03], [-0.8, 0.045], [-1.02, 0.12], [-1.19, 0.27], [-1.25, 0.46], [-1.17, 0.62], [-1.02, 0.66]], c = new THREE.CatmullRomCurve3(W.map(([z, y]) => V(z, y, 0)), false, 'centripetal'), P = c.getSpacedPoints(40), o = P.map((p, i) => { const d = P[Math.min(40, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(); return [p, V(-d.y, d.x, 0)]; }); const s = new THREE.Shape([...o.map(([p, n]) => new THREE.Vector2(p.x + n.x * r, p.y + n.y * r)), ...o.reverse().map(([p, n]) => new THREE.Vector2(p.x - n.x * r, p.y - n.y * r))]); return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035).rotateY(-Math.PI / 2); };
    const RUN = bent(0.03), seat = mergeGeometries([-0.27, 0, 0.27].map((x) => new THREE.BoxGeometry(0.235, 0.06, 1.62).translate(x, 0, 0)).concat([-0.62, 0.52].map((z) => new THREE.BoxGeometry(0.8, 0.07, 0.09).translate(0, -0.066, z))));
    A(seat, SX - 6, TOWN_Y + 0.44, SZ - 2, { ...SA, col: '#c08a4c', bleed: '#87592a' });
    for (const s of [-1, 1]) { A(RUN, SX - 6 + s * 0.36, TOWN_Y + 0.05, SZ - 2, { ...SA, hull: true }); for (const oz of [-0.6, 0.5]) box(0.06, 0.36, 0.06, SX - 6 + s * 0.36, TOWN_Y + 0.24, SZ - 2 + oz, SA); }
    A(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.36, 0.69, -1.06], [-0.3, 0.42, -1.36], [-0.12, 0.2, -1.52], [0.12, 0.2, -1.52], [0.3, 0.42, -1.36], [0.36, 0.69, -1.06]].map((p) => V(...p))), 20, 0.013, 5), SX - 6, TOWN_Y, SZ - 2, { tag: 'sanke', col: '#c8402f', bleed: '#8e2a1e', solid: false, ink: false });
  });
  people.push({ kind: 'ski', x: 49.2, y: TOWN_Y, z: 85, run: { from: [46, TOWN_Y, 60], to: [46, TOWN_Y, 110], dur: 14 }, ry: 0, tag: 'skijas', beanie: true, hatCol: '#2f6fa8', top: '#d8382c' });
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
  people.push({ kind: 'fox', tag: 'lisica', x: 44, y: TOWN_Y, z: 120, ry: 0.9, r: 1.5 });
  people.push({ kind: 'roe', tag: 'srna', x: 96, y: TOWN_Y, z: 100, ry: -0.6 });
  people.push({ kind: 'hare', tag: 'zec', x: 20, y: TOWN_Y, z: 122, ry: 0.4 });
  b.object(() => A(G.CYL12, 72, TOWN_Y + 0.8, 112, { tag: 'props', col: '#7a5a3a', bleed: '#523a22' }, 0, 0, 0, [0.5, 1.6, 0.5]));
  people.push({ kind: 'owl', tag: 'sova', x: 72, y: TOWN_Y + 1.6, z: 112, ry: 0.4 });
  tree(100, TOWN_Y, 78, 1.0, 'birch', 'hills', '#e2e6ea', '#b8c0c8');
  {
    // the woodpecker ('djetlic') clinging to the trunk; only its head moves: it knocks
    const g = new THREE.Group(); g.position.set(100.42, TOWN_Y + 1.9, 78); g.rotation.y = -Math.PI / 2; scene.add(g);
    const h = jointed('woodpecker', {}, 'hd', 'djetlic', g, 1.1);
    k.swing.push({ g: h, axis: 'x', base: 0, amp: 0.5, speed: 15, pound: true });
  }
  b.object(() => A(G.CYL12, 52, TOWN_Y + 0.4, 124, { tag: 'props', col: '#7a5a3a', bleed: '#523a22' }, 0, 0, 0, [0.5, 0.8, 0.5]));
  {
    const g = new THREE.Group(); g.position.set(52, TOWN_Y + 0.8, 124); scene.add(g);      // the squirrel ('vjeverica')
    moving('squirrel', {}, 'vjeverica', g, 1.2);
    k.birds.push({ g, ry: 0.96, phase: 2.0 });
  }
  b.object(() => {      // the tracks ('tragovi') that the fox has left behind it in the fresh snow, foot before foot in a soft bend
    const at = (t) => [64 - t * 21 + Math.sin(t * 5) * 0.7, 134 - t * 11.6 - Math.sin(t * 5) * 1.2];
    for (let i = 0; i < 22; i++) { const t = i / 21, [x, z] = at(t), [x1, z1] = at(t + 0.01), ry = Math.atan2(x1 - x, z1 - z), s = i % 2 ? 0.16 : -0.16; A(PAW, x + Math.cos(ry) * s, TOWN_Y + 0.035, z - Math.sin(ry) * s, { tag: 'tragovi', col: '#8ea5c8', bleed: '#58739e', solid: false, ink: false, hatch: 0.4 }, ry, 0, 0, [0.4, 1, 0.5]); }
  });

  // ==================== THE OLYMPIC BOBSLEIGH TRACK ====================
  const pts = [[-60, 40], [-30, 34], [-22, 56], [-44, 72], [-74, 66], [-96, 86], [-80, 112], [-50, 108], [-30, 128], [-50, 148]];
  const H0 = 14, H1 = 1.2, samples = [];
  {
    let total = 0; const segs = [];
    for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push(L); total += L; }
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.ceil(segs[i] / 2.6);
      for (let j = 0; j < n; j++) { const t = j / n, d = acc + segs[i] * t; samples.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, y: TOWN_Y + H0 + (H1 - H0) * d / total, ry: Math.atan2(x1 - x0, z1 - z0), len: segs[i] / n, d }); }
      acc += segs[i];
    }
    // the first two corners are one round sweep, back the way it came: the pieces near a corner move in from it
    const D = segs[1] / 2, way = (a, c) => V(c[0] - a[0], 0, c[1] - a[1]).normalize(); let at = 0;
    for (const c of [1, 2]) {
      at += segs[c - 1]; const u = way(pts[c - 1], pts[c]), v = way(pts[c], pts[c + 1]);
      for (const s of samples) { const t = (s.d - at + D) / (2 * D); if (t <= 0 || t >= 1) continue; const a = -D * (1 - t) ** 2, e = D * t ** 2; s.x = pts[c][0] + u.x * a + v.x * e; s.z = pts[c][1] + u.z * a + v.z * e; s.ry = Math.atan2(u.x * (1 - t) + v.x * t, u.z * (1 - t) + v.z * t); }
    }
  }
  // a painting on the track's outer wall ('grafit'): a field of colour, and on it big letters, a heart or a star, drawn with a thick outline
  const HEART = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.3); s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5); return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 6 }); })();
  const STAR = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.24 : 0.55; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }); })();
  const RING = new THREE.TorusGeometry(0.36, 0.13, 5, 12);
  const graffiti = (n, sx, wh, len, ink) => {      // (ink: drawn with a pencil too, only where the word is)
    const C = ['#e8473a', '#2f8fd0', '#f2c230', '#3ab06a', '#c858c8', '#f07a2a'], c = (q) => C[(n * 2 + q) % 6], M = (q) => ({ tag: 'grafit', col: c(q), bleed: c(q + 5), solid: false, hatch: 0, ink }), h = wh * 0.8, y = wh * 0.46;
    box(0.04, h, len * 0.96, sx, y, 0, { ...M(0), hatch: 0.3 });
    b.push(new THREE.Matrix4().makeRotationY(Math.sign(sx) * Math.PI / 2).setPosition(sx + Math.sign(sx) * 0.03, y, 0)); b.object(() => {      // (drawn as one reads it, from left to right)
      const k = h * 0.8, w = len * 0.24, bar = (x, yy, l, rz, q) => box(k * 0.17, l * k, 0.05, x, yy * k, 0.02, M(q), 0, 0, rz);
      if (n % 3 === 0) { A(RING, -w, 0.22 * k, 0, M(2), 0, 0, 0, [k * 0.5, k * 0.5, 0.2]); A(RING, -w, -0.22 * k, 0, M(2), 0, 0, 0, [k * 0.6, k * 0.58, 0.2]); bar(w * 1.16, 0, 1, 0, 3); bar(w * 0.86, 0.17, 0.72, -0.62, 3); bar(w * 0.86, -0.14, 0.72, Math.PI / 2, 3); }      // 84: the year of the Games
      else if (n % 3 === 1) { A(HEART, -w, 0, 0, M(2), 0, 0, 0, [k * 0.95, k * 0.95, 0.5]); A(STAR, w, 0, 0, M(3), 0.0, 0, 0.2, [k * 0.9, k * 0.9, 0.5]); }
      else { for (let i = 0; i < 4; i++) bar(-w * 1.3 + i * w * 0.62, 0, 0.98, i % 2 ? 0.5 : -0.5, 2 + (i > 1)); A(RING, w * 1.35, 0, 0, M(4), 0, 0, 0, [k * 0.75, k * 0.95, 0.2]); }
    }); b.pop();
  };
  const inCurve = (s) => s.d > 19 && s.d < 52;      // the great banked curve ('krivina'): so far along the track. Its outer wall is higher
  b.object(() => {
    samples.forEach((s, i) => {
      const t = inCurve(s) ? 'krivina' : 'staza', M = { tag: t, col: '#bcb8b0', bleed: '#908c84', pat: PAT.blocks, ps: 0.4 }, wh = (sx) => (sx > 0 && inCurve(s) ? 2.4 : 1.3);
      b.push(new THREE.Matrix4().compose(V(s.x, s.y, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry, 0)), V(1, 1, 1)));
      box(2.6, 0.3, s.len + 0.4, 0, 0, 0, M);
      for (const sx of [-1.42, 1.42]) box(0.3, wh(sx), s.len + 0.4, sx, wh(sx) / 2, 0, { ...M, wall: true });
      box(2.4, 0.04, s.len + 0.4, 0, 0.17, 0, { tag: t, col: SNOW[0], bleed: SNOW[1], solid: false, ink: false });
      for (const sx of [-1.6, 1.6]) if (i % 5 === 2 || (sx > 0 && i > 22 && i < 27)) graffiti((i % 5 === 2 ? (i / 5) | 0 : i) + (sx > 0 ? 2 : 0), sx, wh(sx), s.len, i > 19 && i < 30);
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
  b.object(() => keep(4, () => {      // the old bobsleigh ('bob') on show at the start
    A(G.SPHERE, S0.x + 0.6, S0.y + 0.55, S0.z - 4.2, { tag: 'bob', col: '#d8382c', bleed: '#9a2116', hull: true }, 0, 0, 0, [0.5, 0.36, 1.4]);
    A(G.SPHERE, S0.x + 0.6, S0.y + 0.84, S0.z - 4.0, { tag: 'bob', col: '#2c2a30', bleed: '#17161a', solid: false }, 0, 0, 0, [0.3, 0.13, 0.66]);      // (where the two sit)
    for (const z of [-0.95, 0.95]) A(new THREE.TorusGeometry(1, 0.1, 5, 20), S0.x + 0.6, S0.y + 0.55, S0.z - 4.2 + z, { tag: 'bob', col: '#f2f0ea', bleed: '#b9c4d0', solid: false, hull: true }, 0, 0, 0, [0.4, 0.29, 0.6]);
    for (const s of [-1, 1]) {      // the runners on their struts
      box(0.06, 0.07, 2.4, S0.x + 0.6 + s * 0.36, S0.y + 0.19, S0.z - 4.2, { tag: 'bob', col: '#5a5e64', bleed: '#383b40' });
      for (const z of [-0.75, 0.75]) box(0.07, 0.24, 0.12, S0.x + 0.6 + s * 0.34, S0.y + 0.31, S0.z - 4.2 + z, { tag: 'bob', col: '#5a5e64', bleed: '#383b40', solid: false });
    }
  }));

  // ==================== THE ORBS ====================
  orb('zicara', [CX, TOWN_Y + 5, -42], 12, 'wide', TOWN_Y + 10.4, {      // (from outside, over the edge: the station, the first pylon and a cabin that hangs on the cable)
    stage: 0, at: V(CX, TOWN_Y + 2.4, -34.6), near: { p: [CX, TOWN_Y, -34.6], r: 1.6 }, also: ['kabina', 'sajla', 'stub', 'kotac'],
    wideView: { from: [5, 4.4, -86], to: [9, 5, -90], look: [CX - 1, 4.4, -62] },
  });
  orb('kabina', [CX - CW, cableY(-70) - 2.7, -70], 3, 'close', cableY(-70) - 1.4, { at: V(CX - CW - 0.5, cableY(-70) - 0.1, -70.5), near: { p: [CX - CW - 0.5, cableY(-70) - 1.67, -70.5], r: 0.8 }, view: { from: [CX - 9, cableY(-70) - 0.8, -62.5], to: [CX - 9.6, cableY(-70) - 1.6, -72], look: [CX - CW, cableY(-70) - 2.3, -70] } });
  orb('sajla', [CX + CW, cableY(-56), -56], 6, 'combo', cableY(-56), { at: V(CX + 4.4, TOWN_Y + 2.4, -54), near: { p: [CX + 4.4, TOWN_Y, -54], r: 1.2 }, view: { from: [CX + 6.2, cableY(-50) + 1.2, -49], to: [CX + 3.7, cableY(-52) + 0.9, -51.4], look: [CX + 1.2, cableY(-60) - 0.6, -62] }, wideView: { from: [CX + 4.8, cableY(-66) + 2.0, -65], to: [CX + 4.2, cableY(-98) + 1.8, -96], look: [CX + 0.8, cableY(-84) + 0.4, -84], lookTo: [CX + 0.6, cableY(-118) + 0.6, -118] } });
  orb('stub', [CX, cableY(-80) - 5, -80], 12, 'close', cableY(-80) + 1.2, { at: V(CX + 1.2, cableY(-80) + 2.4, -80), near: { p: [CX + 1.2, cableY(-80) + 0.8, -80], r: 0.8 }, view: { from: [CX - 18, cableY(-80) + 1, -68], to: [CX - 20, cableY(-80) - 1, -84], look: [CX, cableY(-80) - 4.6, -80] } });
  orb('kotac', [CX, TOWN_Y + 6.6, TOPZ], 4, 'close', TOWN_Y + 7.2, { at: V(CX + 1.1, TOWN_Y + 7.9, TOPZ - 0.3), near: { p: [CX + 1.1, TOWN_Y + 6.7, TOPZ - 0.3], r: 0.9 }, view: { from: [CX - 5, TOWN_Y + 4.4, -53], to: [CX + 3, TOWN_Y + 4.4, -54], look: [CX, TOWN_Y + 6.5, TOPZ] } });

  orb('vidikovac', [-10, TOWN_Y + 0.4, EDGE + 1], 8, 'close', TOWN_Y + 1.6, { at: V(-12, TOWN_Y + 2.4, EDGE + 2), near: { p: [-12, TOWN_Y + 0.3, EDGE + 2], r: 1.2 }, view: { from: [-16.5, TOWN_Y + 4.2, EDGE + 9.5], to: [-11, TOWN_Y + 3.8, EDGE + 11], look: [-10, TOWN_Y + 0.8, EDGE + 0.8] } });
  orb('dvogled', [-7.6, TOWN_Y + 1.4, EDGE - 0.6], 1.6, 'close', TOWN_Y + 2.0, { at: V(-7.6, TOWN_Y + 2.2, EDGE + 1.4), near: { p: [-7.6, TOWN_Y + 0.3, EDGE + 1.4], r: 0.8 }, view: { from: [-9.7, TOWN_Y + 2.9, EDGE + 0.9], to: [-9.3, TOWN_Y + 2.5, EDGE + 0.4], look: [-7.6, TOWN_Y + 1.42, EDGE - 0.65] } });
  orb('zvjezdarnica', [OX, TOWN_Y + 2, OZ], 14, 'close', TOWN_Y + 5, { at: V(OX + 6, TOWN_Y + 6.4, OZ), also: ['kupola', 'teleskop'], view: { from: [OX + 9.6, TOWN_Y + 6.4, OZ + 21], to: [OX + 6, TOWN_Y + 6, OZ + 22.4], look: [OX, TOWN_Y + 5, OZ] } });      // (through the gap in the wall, at the telescope under the ribs of the dome: a bare wall could be anything)
  orb('kupola', [OX, TOWN_Y + 7, OZ], 12, 'close', TOWN_Y + 10.6, { at: V(OX + 7.6, TOWN_Y + 2.4, OZ + 4), near: { p: [OX + 7.6, TOWN_Y, OZ + 4], r: 1.0 }, view: { from: [OX + 14, 12, OZ + 10], to: [OX + 10, 12, OZ + 14], look: [OX, TOWN_Y + 6, OZ] } });
  orb('teleskop', [OX, TOWN_Y + 2.2, OZ + 0.4], 3, 'close', TOWN_Y + 3.4, { at: V(OX + 1.8, TOWN_Y + 2.2, OZ - 1.8), near: { p: [OX + 1.8, TOWN_Y, OZ - 1.8], r: 0.9 }, view: { from: [OX + 4.3, TOWN_Y + 2.8, OZ - 3.0], to: [OX + 4.75, TOWN_Y + 2.7, OZ + 2.1], look: [OX - 0.3, TOWN_Y + 1.96, OZ + 0.2] } });

  orb('koliba', [HX, TOWN_Y + 2, HZ], 10, 'close', TOWN_Y + 7.4, { at: V(HX - 3, TOWN_Y + 2.2, HZ + 4.4), near: { p: [HX - 3, TOWN_Y + 0.3, HZ + 4.4], r: 0.9 }, view: { from: [HX - 9.5, TOWN_Y + 3.8, HZ + 14], to: [HX + 1, TOWN_Y + 3.4, HZ + 17], look: [HX + 0.4, TOWN_Y + 3.6, HZ + 1] } });
  orb('krov', [HX, TOWN_Y + 5, HZ], 10, 'close', TOWN_Y + 7.4, { at: V(HX - 3.4, TOWN_Y + 8.6, HZ), near: { p: [HX - 3.4, TOWN_Y + 7.0, HZ], r: 0.9 }, view: { from: [HX - 12, 9, HZ + 10], to: [HX + 2, 10, HZ + 14], look: [HX, TOWN_Y + 5, HZ] } });
  orb('dim', [HX + 3.1, TOWN_Y + 8.9, HZ - 1.0], 2.6, 'close', TOWN_Y + 10.4, { at: V(HX + 2.6, TOWN_Y + 9.4, HZ - 1.0), near: { p: [HX + 2.6, TOWN_Y + 7.5, HZ - 1.0], r: 0.6 }, also: ['koliba', 'krov', 'smoke'], view: { from: [HX - 5.4, TOWN_Y + 8.6, HZ + 9.4], to: [HX - 3.6, TOWN_Y + 8.4, HZ + 9.8], look: [HX + 2.6, TOWN_Y + 7.9, HZ - 1] } });      // (with the chimney it comes from)
  orb('drva', [HX + 5.0, TOWN_Y + 0.7, HZ - 1.5], 3, 'close', TOWN_Y + 1.8, { at: V(HX + 6.6, TOWN_Y + 2.2, HZ - 1.4), near: { p: [HX + 6.6, TOWN_Y, HZ - 1.4], r: 0.8 } });
  orb('sjekira', [HX + 6.1, TOWN_Y + 0.95, HZ + 2.8], 1.4, 'close', TOWN_Y + 1.8, { at: V(HX + 7.6, TOWN_Y + 2.0, HZ + 3.2), near: { p: [HX + 7.6, TOWN_Y, HZ + 3.2], r: 0.7 } });
  orb('solja', [HX + 1.4, TOWN_Y + 1.36, HZ + 5.55], 1.0, 'close', TOWN_Y + 1.9, { at: V(HX - 1.4, TOWN_Y + 2.0, HZ + 4.4), near: { p: [HX - 1.4, TOWN_Y + 0.3, HZ + 4.4], r: 0.6 } });      // (the bird beside the mug, not behind the rail under it)
  orb('caj', [HX + 1.4, TOWN_Y + 1.6, HZ + 5.55], 1.0, 'close', TOWN_Y + 2.1, { at: V(HX + 3.0, TOWN_Y + 2.0, HZ + 4.4), near: { p: [HX + 3.0, TOWN_Y + 0.3, HZ + 4.4], r: 0.6 }, also: ['solja'] });
  orb('ledenica', [HX, TOWN_Y + 2.7, HZ + 4.45], 8, 'close', TOWN_Y + 3.0, { at: V(HX - 1.8, TOWN_Y + 2.2, HZ + 6.6), near: { p: [HX - 1.8, TOWN_Y, HZ + 6.6], r: 0.9 }, view: { from: [HX - 4, TOWN_Y + 2.4, HZ + 10], to: [HX + 4, TOWN_Y + 2.4, HZ + 10], look: [HX, TOWN_Y + 2.7, HZ + 4.45] } });
  orb('skije', [HX - 4.75, TOWN_Y + 0.95, HZ + 1.6], 2, 'close', TOWN_Y + 2.0, { at: V(HX - 6.4, TOWN_Y + 2.0, HZ + 1.6), near: { p: [HX - 6.4, TOWN_Y, HZ + 1.6], r: 0.8 }, view: { from: [HX - 8.1, TOWN_Y + 1.9, HZ + 4.6], to: [HX - 7.7, TOWN_Y + 1.7, HZ + 4.2], look: [HX - 4.8, TOWN_Y + 0.86, HZ + 1.6] } });

  orb('snjegovic', [SX, TOWN_Y + 2, SZ], 4.4, 'close', TOWN_Y + 4.2, { at: V(SX, TOWN_Y + 4.6, SZ), view: { from: [SX - 3.6, TOWN_Y + 2.8, SZ + 6.8], to: [SX + 2.4, TOWN_Y + 2.5, SZ + 7.4], look: [SX, TOWN_Y + 2.1, SZ] } });
  orb('mrkva', [SX, TOWN_Y + 3.45, SZ + 0.9], 1.0, 'close', TOWN_Y + 4.0, { at: V(SX - 0.6, TOWN_Y + 2.2, SZ + 2.4), near: { p: [SX - 0.6, TOWN_Y, SZ + 2.4], r: 0.6 }, view: { from: [SX - 1.6, TOWN_Y + 3.6, SZ + 3.2], to: [SX + 1.6, TOWN_Y + 3.6, SZ + 3.2], look: [SX, TOWN_Y + 3.45, SZ + 0.7] } });
  orb('sal', [SX, TOWN_Y + 2.95, SZ + 0.3], 1.4, 'close', TOWN_Y + 3.6, { at: V(SX + 0.8, TOWN_Y + 2.2, SZ + 2.4), near: { p: [SX + 0.8, TOWN_Y, SZ + 2.4], r: 0.6 } });
  orb('rukavice', [SX + 1.68, TOWN_Y + 2.8, SZ], 2.6, 'close', TOWN_Y + 3.4, { crowd: 2, at: V(SX + 1.8, TOWN_Y + 2.2, SZ - 1.6), near: { p: [SX + 1.8, TOWN_Y, SZ - 1.6], r: 0.7 }, view: { from: [SX - 1.4, TOWN_Y + 3.2, SZ + 5.4], to: [SX + 1.4, TOWN_Y + 2.9, SZ + 5.0], look: [SX, TOWN_Y + 2.55, SZ] } });
  orb('grudva', [SX + 3.1, TOWN_Y + 0.3, SZ + 2.2], 1.6, 'close', TOWN_Y + 1.0, { at: V(SX + 4.6, TOWN_Y + 1.8, SZ + 2.2), near: { p: [SX + 4.6, TOWN_Y, SZ + 2.2], r: 0.7 }, view: { from: [SX + 2.0, TOWN_Y + 1.5, SZ + 5.3], to: [SX + 4.4, TOWN_Y + 1.2, SZ + 5.3], look: [SX + 3.2, TOWN_Y + 0.35, SZ + 2.2] } });
  orb('sanke', [SX - 6, TOWN_Y + 0.4, SZ - 2], 2, 'close', TOWN_Y + 1.0, { view: { from: [SX - 3.3, TOWN_Y + 1.4, SZ - 5.5], to: [SX - 2.9, TOWN_Y + 1.3, SZ - 5.0], look: [SX - 6, TOWN_Y + 0.48, SZ - 2] } });      // (from the side, a little from in front: the bent runners make a sled of it. Behind it only firs and the track, not the lower half of the snowman)
  orb('skijas', [49.2, TOWN_Y + 1, 85], 2.6, 'close', TOWN_Y + 2.4, { at: V(51.4, TOWN_Y + 2.2, 85), near: { p: [51.4, TOWN_Y, 85], r: 0.9 }, view: { from: [52.0, TOWN_Y + 2.1, 89.4], to: [48.8, TOWN_Y + 1.8, 90.0], look: [49.4, TOWN_Y + 1.0, 85] } });

  orb('jela', [86, TOWN_Y + 4, 6], 14, 'close', TOWN_Y + 9.4, { at: V(86, TOWN_Y + 2.2, 7.4), near: { p: [86, TOWN_Y, 7.4], r: 1.0 } });
  orb('smreka', [104, TOWN_Y + 5, 42], 16, 'close', TOWN_Y + 11.4, { at: V(106, TOWN_Y + 2.2, 37), near: { p: [106, TOWN_Y, 37], r: 1.0 } });
  orb('lisica', [44, TOWN_Y + 0.6, 120], 2.4, 'close', TOWN_Y + 1.4, { at: V(41.6, TOWN_Y + 2.0, 118.6), near: { p: [41.6, TOWN_Y, 118.6], r: 0.9 }, view: { from: [42.6, TOWN_Y + 1.7, 123.2], to: [45.2, TOWN_Y + 1.3, 123.4], look: [44, TOWN_Y + 0.45, 120] } });
  orb('srna', [96, TOWN_Y + 1, 100], 3, 'close', TOWN_Y + 2.2, { at: V(93.4, TOWN_Y + 2.2, 101.6), near: { p: [93.4, TOWN_Y, 101.6], r: 0.9 }, view: { from: [98.0, TOWN_Y + 1.8, 103.1], to: [97.0, TOWN_Y + 1.4, 103.4], look: [95.8, TOWN_Y + 0.95, 100.1] } });
  orb('zec', [20, TOWN_Y + 0.4, 122], 2, 'close', TOWN_Y + 1.2, { at: V(18.0, TOWN_Y + 2.0, 120.6), near: { p: [18.0, TOWN_Y, 120.6], r: 0.8 }, view: { from: [22.1, TOWN_Y + 1.1, 121.2], to: [21.9, TOWN_Y + 0.8, 121.9], look: [20, TOWN_Y + 0.4, 121.9] } });
  orb('sova', [72, TOWN_Y + 2.0, 112], 1.6, 'close', TOWN_Y + 2.8, { at: V(70.4, TOWN_Y + 2.0, 110.6), near: { p: [70.4, TOWN_Y, 110.6], r: 0.8 }, view: { from: [74.6, TOWN_Y + 3.2, 115.6], to: [73.2, TOWN_Y + 2.5, 113.7], look: [72, TOWN_Y + 2.0, 112] } });
  orb('djetlic', [100.44, TOWN_Y + 1.95, 78], 1.2, 'close', TOWN_Y + 2.4, { at: V(101.8, TOWN_Y + 2.0, 78), near: { p: [101.8, TOWN_Y, 78], r: 0.7 }, view: { from: [103.2, TOWN_Y + 2.4, 75.2], to: [102.0, TOWN_Y + 2.2, 75.8], look: [100.44, TOWN_Y + 1.95, 78] } });
  orb('vjeverica', [52, TOWN_Y + 1.1, 124], 1.2, 'close', TOWN_Y + 1.6, { at: V(53.6, TOWN_Y + 2.0, 124), near: { p: [53.6, TOWN_Y, 124], r: 0.7 }, view: { from: [54.9, TOWN_Y + 2.1, 125.9], to: [53.3, TOWN_Y + 1.5, 125.3], look: [52, TOWN_Y + 1.17, 124] } });
  orb('tragovi', [60.4, TOWN_Y + 0.05, 131], 6, 'close', TOWN_Y + 0.6, { at: V(57.6, TOWN_Y + 2.0, 134.4), near: { p: [57.6, TOWN_Y, 134.4], r: 0.9 }, crowd: 3, view: { from: [69, TOWN_Y + 3.4, 136.6], to: [66.2, TOWN_Y + 2.3, 135.4], look: [59.6, TOWN_Y, 130.8] } });

  orb('grad', [0, VAL_Y + 6, -196], 100, 'combo', VAL_Y + 12, { also: ['krovovi'], at: V(-30, TOWN_Y + 2.4, EDGE + 4), near: { p: [-30, TOWN_Y, EDGE + 4], r: 1.6 }, view: { from: [-46, 10, -60], to: [-6, 12, -62], look: [0, VAL_Y + 4, -196] }, wideView: { from: [-60, 20, -61], to: [60, 20, -61], look: [0, VAL_Y, -200], lookTo: [0, VAL_Y, -200] } });
  orb('dolina', [0, VAL_Y, -200], 120, 'wide', VAL_Y + 2, { at: V(60, VAL_Y + 2.4, -152), near: { p: [60, VAL_Y, -152], r: 2.0 }, also: ['bregovi'], wideView: { from: [210, 30, -190], to: [200, 26, -190], look: [0, -46, -205] } });      // (along it, the mountains on both sides)
  orb('krovovi', [-20, VAL_Y + 6, -200], 60, 'close', VAL_Y + 12, { at: V(-46, VAL_Y + 2.4, -150), near: { p: [-46, VAL_Y, -150], r: 1.6 }, view: { from: [-40, VAL_Y + 30, -150], to: [-10, VAL_Y + 30, -150], look: [-20, VAL_Y + 4, -200] } });

  orb('bob', [S0.x + 0.6, S0.y + 0.6, S0.z - 4.2], 3, 'close', S0.y + 1.4, { at: V(S0.x - 1.6, S0.y + 2.2, S0.z - 2.3), near: { p: [S0.x - 1.6, S0.y + 0.15, S0.z - 2.3], r: 0.7 }, view: { from: [S0.x + 4.8, S0.y + 2.2, S0.z - 1.0], to: [S0.x + 5, S0.y + 2.0, S0.z - 4.8], look: [S0.x + 0.5, S0.y + 0.5, S0.z - 4.0] } });
  const KS = samples[14];
  orb('krivina', [KS.x, KS.y + 1, KS.z], 18, 'wide', KS.y + 2.6, { at: V(KS.x, KS.y + 2.0, KS.z), near: { p: [KS.x, KS.y + 0.19, KS.z], r: 1.0 }, wideView: { from: [-56, 50, 58], to: [-54, 52, 54], look: [-33, 12, 45] } });      // (from high above, or it would look like a bridge)
  const GS = samples[22];
  const gx = Math.cos(GS.ry), gz = -Math.sin(GS.ry);      // (away from the painted outer wall; along it: gz, -gx)
  orb('grafit', [GS.x + gx * 1.6 - gz * 3.4, GS.y + 0.7, GS.z + gz * 1.6 + gx * 3.4], 6, 'close', GS.y + 2.6, { at: V(GS.x, GS.y + 2.0, GS.z), near: { p: [GS.x, GS.y + 0.19, GS.z], r: 1.0 }, view: { from: [GS.x + gx * 9 + gz * 3, GS.y + 2.4, GS.z + gz * 9 - gx * 3], to: [GS.x + gx * 6.4 - gz * 2, GS.y + 0.9, GS.z + gz * 6.4 + gx * 2], look: [GS.x + gx * 1.6 - gz * 3.6, GS.y + 0.6, GS.z + gz * 1.6 + gx * 3.6] } });
  const BS = samples.filter((s, i) => i % 2 === 0 && s.y - TOWN_Y > 4)[6];
  orb('beton', [BS.x, (BS.y + TOWN_Y) / 2, BS.z], 6, 'close', TOWN_Y + 1.6, { at: V(BS.x + 2.4, TOWN_Y + 2.2, BS.z), near: { p: [BS.x + 2.4, TOWN_Y, BS.z], r: 0.9 }, view: { from: [BS.x - 19, TOWN_Y + 4, BS.z + 13], to: [BS.x - 15, TOWN_Y + 6, BS.z + 19], look: [BS.x - 1, (BS.y + TOWN_Y) / 2, BS.z + 1] } });
  // the last: the whole track
  const TS = samples[Math.floor(samples.length * 0.75)];
  orb('staza', [-60, TOWN_Y + 8, 90], 70, 'combo', TS.y + 2, {
    stage: 2, at: V(TS.x, TS.y + 2.2, TS.z), near: { p: [TS.x, TS.y + 0.19, TS.z], r: 1.1 },
    view: { from: [-10, 26, 60], to: [-20, 30, 120], look: [-60, TOWN_Y + 8, 90] },
    wideView: { from: [0, 46, 40], to: [-120, 46, 40], look: [-60, TOWN_Y + 6, 92], lookTo: [-60, TOWN_Y + 6, 92] },
  });

  // the sled stands in snow (without it, on bare paper, it might as well stand on a meadow): one soft sheet, blown into drifts behind the sled, with the two furrows its runners have drawn. At its edge it dips into the ground
  b.object(() => {
    const half = [0.2, 0.27, 0.305, 0.325, 0.395, 0.415, 0.45, 0.52, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3], X = [...half.map((x) => -x).reverse(), 0, ...half], Z = [...Array.from({ length: 16 }, (_, i) => -2.9 + i * 0.25), 0.9, 0.97, ...Array.from({ length: 14 }, (_, i) => 1.15 + i * 0.25)];
    const soft = (a, z, u) => { const t = Math.min(1, Math.max(0, (u - a) / (z - a))); return t * t * (3 - 2 * t); }, v = [], c = [], k0 = [], idx = [], C = new THREE.Color();
    const HILLS = [[-1.35, 0.6, 0.4, 0.5, 0.75], [-1.6, -0.6, 0.27, 0.42, 0.5], [-1.5, 1.9, 0.22, 0.6, 0.6], [1.8, 2.0, 0.15, 0.45, 0.7], [1.6, -1.7, 0.08, 0.6, 0.4]];
    for (const z of Z) for (const x of X) {
      const a = Math.atan2(x + 0.35, z - 0.75), q = Math.hypot((x + 0.35) / 2.35, (z - 0.75) / 2.9) / (1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a + 2.2)), on = 1 - soft(0.8, 1, q), d = Math.abs(Math.abs(x) - 0.36), run = z > 0.93 ? 1 : 0;
      const cut = run * (1 - soft(0.036, 0.054, d)), rim = run * soft(0.05, 0.09, d) * (1 - soft(0.09, 0.17, d)), hill = HILLS.reduce((s, [hx, hz, h, sx, sz]) => s + h * Math.exp(-(((x - hx) / sx) ** 2) - ((z - hz) / sz) ** 2), 0);
      v.push(x, -0.07 + on * (0.135 + hill + 0.022 * rim - 0.042 * cut), z);
      C.set('#eaf2fc').lerp(new THREE.Color('#8fb0dc'), cut).lerp(new THREE.Color('#ffffff'), Math.min(1, rim + hill * 1.6)); c.push(C.r, C.g, C.b); C.set('#a3c0e4').lerp(new THREE.Color('#6d92c6'), cut); k0.push(C.r, C.g, C.b);
    }
    const w = X.length, whole = new THREE.BufferGeometry(); for (const [name, l] of [['position', v], ['tint', c], ['dark', k0]]) whole.setAttribute(name, new THREE.Float32BufferAttribute(l, 3));
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < w - 1; i++) { const p = j * w + i; if (Math.max(v[p * 3 + 1], v[p * 3 + 4], v[(p + w) * 3 + 1], v[(p + w) * 3 + 4]) > -0.05) idx.push([i, p, p + w, p + 1, p + 1, p + w, p + w + 1]); }
    whole.setIndex(idx.flatMap((l) => l.slice(1))); whole.computeVertexNormals();
    for (const far of [true, false]) { const g = whole.clone(); g.setIndex(idx.filter(([i]) => (far ? X[i] < -0.5 : X[i] > -0.8)).flatMap((l) => l.slice(1))); A(g, SX - 6, TOWN_Y, SZ - 2, { tag: 'sanke', hull: far, ink: far, shadow: false }); }      // (two sheets, one strip wide over each other: only the drifts get an outline, in the furrows it would be a black line)
  });

  return k.finish({ start: V(CX, TOWN_Y + 0.02, -30), fleur: V(-60, TOWN_Y + 30, 90) });
}
