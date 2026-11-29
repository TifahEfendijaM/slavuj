// Bijambare (spring): a high plateau of meadows and spruce forest north of Sarajevo. In the north a grey limestone
// cliff, and in its foot the cave you can fly into: the entrance passage with the helmet rack, the great hall with its
// walkway, lamps, stalactites, stalagmites and a column, a passage west to the flowstone chamber with its bats and a
// caver, and a passage north to the farthest chamber with its little lake. South of the cliff, the plateau in spring:
// a small lake with reeds and water lilies, a brook from a spring with its trough and a log bridge, a log cabin and a
// picnic, free horses and hay, crocuses, snowdrops and violets, a clearing with butterflies, birds, a morel, an anthill.
import { town, THREE, PAT, V, G, PAL, dynMesh, gableRoofGeo, portalGeo } from './townkit.js';

export const TOWN_Y = 2.0;
const TT = TOWN_Y + 16;                         // the top of the cliff block
const CLIFF_Z = -40;                            // the cliff face (the block lies north of it, z < -40)
const MX = 60, MZ0 = -130;                      // the block: x from -60 to 60, z from -130 to -40
export const LAKE = { x: 40, z: 34, rx: 16, rz: 12 };
export const BROOK = { x0: -62, x1: 25, z: 30, w: 2.2 };
export const POOL = { x0: -10, x1: -2, z0: -110, z1: -100 };
const HEMI_HI = new THREE.SphereGeometry(1, 56, 28, 0, Math.PI * 2, 0, Math.PI / 2);
const DOME = { x: 0, z: -86, rx: 54, ry: 13, rz: 40 };
const domeY = (x, z) => { const u = 1 - ((x - DOME.x) / DOME.rx) ** 2 - ((z - DOME.z) / DOME.rz) ** 2; return u > 0 ? TT + DOME.ry * Math.sqrt(u) : TT; };

// the open spaces inside the rock (floor at TOWN_Y, ceiling c)
export const OPEN = [
  { id: 'ulaz', x: [-3, 3], z: [-56, CLIFF_Z], c: TOWN_Y + 5 },          // the entrance passage
  { id: 'dvorana', x: [-14, 14], z: [-80, -56], c: TOWN_Y + 10 },         // the great hall
  { id: 'p2', x: [-34, -14], z: [-72, -66], c: TOWN_Y + 4.5 },            // the passage west
  { id: 'k2', x: [-48, -34], z: [-80, -60], c: TOWN_Y + 7 },              // the flowstone chamber
  { id: 'p3', x: [-3, 3], z: [-96, -80], c: TOWN_Y + 5 },                 // the passage north
  { id: 'k3', x: [-12, 12], z: [-112, -96], c: TOWN_Y + 8 },              // the farthest chamber
];
export const inCave = (x, z) => OPEN.some((o) => x > o.x[0] && x < o.x[1] && z > o.z[0] && z < o.z[1]);

export function buildBijambareWorld(scene) {
  const k = town(scene, {
    seed: 1903, sun: [-0.3, 0.62, 0.72], water: [1, 0],
    light: { glow: [1.0, 0.94, 0.78], tint: [1.03, 1.0, 0.95] }, sky: ['#b2dcf0', '#7cb8de'],
  });
  const { A, box, rr, R, orb, people, smoke, tree, b } = k;
  const { WOOD_D, WOOD_W } = PAL;
  const animals = [];
  k.bigTags('stijena', 'pecina', 'dvorana', 'jezero', 'proplanak');
  k.lateTags('lampa', 'stalaktit', 'stalagmit', 'kap', 'lopoc', 'safran', 'visibaba', 'ljubicica', 'leptir', 'smrcak');
  const ROCK = { tag: 'hills', col: '#b9b3a5', bleed: '#8d8778' };
  const MEADOW = { tag: 'hills', col: '#98bc5c', bleed: '#6e9238', pat: PAT.grass, ink: false };

  // ==================== THE PLATEAU ====================
  box(600, 6, 600, 0, TOWN_Y - 3, 0, MEADOW);

  // ==================== THE CLIFF AND THE CAVE ====================
  // the solid rock around the open spaces, band by band in z
  b.object(() => {
    const zs = [MZ0, -112, -96, -80, -72, -66, -60, -56, CLIFF_Z];
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i], z1 = zs[i + 1], zm = (z0 + z1) / 2;
      const holes = OPEN.filter((o) => zm > o.z[0] && zm < o.z[1]).map((o) => o.x).sort((a, c) => a[0] - c[0]);
      let x = -MX;
      for (const [hx0, hx1] of [...holes, [MX, MX]]) { if (hx0 > x + 0.01) box(hx0 - x, TT + 2, z1 - z0, (x + hx0) / 2, (TT - 2) / 2, zm, ROCK); x = Math.max(x, hx1); }
    }
    for (const o of OPEN) box(o.x[1] - o.x[0], TT - o.c, o.z[1] - o.z[0], (o.x[0] + o.x[1]) / 2, (o.c + TT) / 2, (o.z[0] + o.z[1]) / 2, ROCK);
    box(MX * 2, 0.2, CLIFF_Z - MZ0, 0, TT + 0.1, (MZ0 + CLIFF_Z) / 2, { ...MEADOW, ink: true });
  });
  // the wooded hill on top of the cliff
  A(HEMI_HI, DOME.x, TT, DOME.z, { tag: 'hills', col: '#8eb056', bleed: '#668a34', pat: PAT.grass, hull: true }, 0, 0, 0, [DOME.rx, DOME.ry, DOME.rz]);
  b.object(() => {
    for (let i = 0; i < 150; i++) {
      const x = rr(-56, 56), z = rr(MZ0 + 4, CLIFF_Z - 3), s = rr(0.8, 1.15), y = domeY(x, z);
      A(G.CYL, x, y + 1.2 * s, z, { tag: 'hills', col: WOOD_D[0], bleed: WOOD_D[1], solid: false }, 0, 0, 0, [0.2 * s, 2.4 * s, 0.2 * s]);
      for (const [ty, r, hh] of [[2.6, 1.8, 2.6], [4.2, 1.3, 2.2], [5.6, 0.7, 1.6]]) A(G.CONE8, x, y + ty * s, z, { tag: 'hills', col: i % 3 ? '#3f6e46' : '#4f7e4c', bleed: '#2a4a30', hull: true, solid: false, sway: 0.05 }, 0, 0, 0, [r * s, hh * s, r * s]);
    }
  });
  // the cliff face ('stijena'): a grey limestone wall with the round cave mouth in its foot, ledges and boulders
  b.object(() => {
    const ST = { tag: 'stijena', col: '#c9c3b4', bleed: '#9a9384' };
    A(portalGeo(MX * 2, TT - TOWN_Y + 2, 6, 3, 2, 0.6), 0, TOWN_Y - 2, CLIFF_Z + 0.3, ST);
    // the face itself: great rounded masses of limestone heaped one on another, the mouth left clear
    for (const [y0, sy] of [[TOWN_Y + 3.4, 3.6], [TOWN_Y + 8.6, 3.4], [TOWN_Y + 13.4, 3.0]]) {
      let x = -MX + rr(2, 5);
      while (x < MX - 2) {
        const sx = rr(4.6, 7.4), y = y0 + rr(-0.8, 0.8);
        if (!(Math.abs(x) < sx + 3.4 && y - sy < TOWN_Y + 6.4)) A(G.ICO, x, y, CLIFF_Z + 0.4, { ...ST, hull: true }, rr(-0.3, 0.3), 0, rr(-0.25, 0.25), [sx, sy * rr(0.85, 1.1), rr(1.3, 2.0)]);
        x += sx * rr(1.25, 1.6);
      }
    }
    for (const [x, y, sx, sy] of [[-7.6, TOWN_Y + 4.6, 3.0, 2.6], [7.8, TOWN_Y + 4.8, 3.2, 2.8], [0, TOWN_Y + 9.6, 5.4, 2.6]]) A(G.ICO, x, y, CLIFF_Z + 0.4, { ...ST, hull: true }, 0, 0, 0, [sx, sy, 1.5]);
    for (const [x, z, s] of [[-16, -37, 1.6], [-22, -35.6, 1.0], [14, -36.6, 1.4], [26, -37.2, 2.0], [-38, -37, 1.8], [44, -36.8, 1.2]])
      A(G.ICO, x, TOWN_Y + s * 0.4, z, { ...ST, hull: true }, rr(0, 3), 0, 0, [s * 1.4, s, s * 1.2]);
  });
  // moss ('mahovina') on the damp boulders by the mouth
  b.object(() => {
    const MO = { tag: 'mahovina', col: '#5c9a3a', bleed: '#3a6e22', hull: true };
    for (const [x, z, s] of [[7, -37.8, 1.3], [9.6, -36.4, 0.9]]) {
      A(G.ICO, x, TOWN_Y + s * 0.4, z, { tag: 'mahovina', col: '#c9c3b4', bleed: '#9a9384', hull: true }, 0.6, 0, 0, [s * 1.4, s, s * 1.2]);
      A(G.ICO, x, TOWN_Y + s * 0.95, z, { ...MO, solid: false }, 0, 0, 0, [s * 1.25, s * 0.34, s * 1.05]);
    }
  });
  // the entrance ('ulaz'): a timber frame and an open gate at the mouth, a sign above
  b.object(() => {
    const UL = { tag: 'ulaz', col: '#7a5432', bleed: '#523418' };
    for (const x of [-2.75, 2.75]) box(0.3, 3.0, 0.3, x, TOWN_Y + 1.5, CLIFF_Z + 0.1, UL);
    box(5.8, 0.3, 0.3, 0, TOWN_Y + 3.15, CLIFF_Z + 0.1, UL);
    box(0.08, 2.2, 1.9, -2.5, TOWN_Y + 1.15, CLIFF_Z + 1.1, { ...UL, col: '#4a4e54', bleed: '#2c2f33' });      // (the gate leaf, swung open against the rock)
    box(2.8, 0.7, 0.12, 0, TOWN_Y + 5.6, CLIFF_Z + 0.68, { tag: 'ulaz', col: '#e8dcbc', bleed: '#c4b694' });
  });
  // the cave's own walls, floor and roof ('pecina'; the great hall is 'dvorana')
  b.object(() => {
    for (const o of OPEN) {
      const t = o.id === 'dvorana' ? 'dvorana' : 'pecina';
      const C = { tag: t, col: t === 'dvorana' ? '#c8b28a' : '#bfae8c', bleed: t === 'dvorana' ? '#937c56' : '#8c7a5a', solid: false };
      const cx = (o.x[0] + o.x[1]) / 2, cz = (o.z[0] + o.z[1]) / 2, w = o.x[1] - o.x[0], d = o.z[1] - o.z[0], h = o.c - TOWN_Y;
      box(w, 0.06, d, cx, TOWN_Y + 0.03, cz, { ...C, col: '#a8946e', bleed: '#7c6a48', pat: PAT.cobble, ps: 0.5 });
      box(w, 0.06, d, cx, o.c - 0.03, cz, C);
      for (const z of [o.z[0] + 0.03, o.z[1] - 0.03]) if (!(o.id === 'ulaz' && z > -41)) box(w, h, 0.06, cx, TOWN_Y + h / 2, z, C);
      for (const x of [o.x[0] + 0.03, o.x[1] - 0.03]) box(0.06, h, d, x, TOWN_Y + h / 2, cz, C);
    }
  });
  // the helmet rack ('kaciga') on the passage wall
  b.object(() => {
    box(0.36, 0.08, 2.4, -2.8, TOWN_Y + 1.3, -47, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    for (const z of [-47.8, -47, -46.2]) A(G.HEMI, -2.75, TOWN_Y + 1.34, z, { tag: 'kaciga', col: '#f2c12e', bleed: '#c49212', hull: true }, 0, 0, 0, [0.26, 0.24, 0.3]);
  });
  // the walkway through the hall, its railing ('ograda') and lamps ('lampa')
  b.object(() => { box(3.6, 0.15, 24, 0, TOWN_Y + 0.075, -68, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 }); });
  b.object(() => {
    const OG = { tag: 'ograda', col: '#9a6c3e', bleed: '#6b4826', wall: true };
    box(0.1, 0.1, 22, 2.1, TOWN_Y + 1.1, -68, OG);
    for (let z = -57; z >= -79.01; z -= 2.75) box(0.1, 1.0, 0.1, 2.1, TOWN_Y + 0.6, z, OG);
  });
  b.object(() => {
    for (let z = -58; z >= -78.01; z -= 5) {
      box(0.08, 1.3, 0.08, -2.1, TOWN_Y + 0.8, z, { tag: 'lampa', col: '#3a3d42', bleed: '#222428' });
      A(G.SPHERE, -2.1, TOWN_Y + 1.58, z, { tag: 'lampa', col: '#fff0b0', bleed: '#e8c860', hull: true }, 0, 0, 0, [0.16, 0.2, 0.16]);
    }
  });
  // stalactites ('stalaktit') from the hall's roof and the far chamber's; stalagmites ('stalagmit') rising from the floor
  const HALL_C = TOWN_Y + 10, K3_C = TOWN_Y + 8;
  const stalaktit = [];
  for (let i = 0; i < 30; i++) { const x = rr(-13, 13), z = rr(-79, -57); if (Math.abs(x - 8) < 2 && Math.abs(z + 72) < 2) continue; stalaktit.push([x, HALL_C, z, rr(0.8, 2.6)]); }
  for (let i = 0; i < 14; i++) stalaktit.push([rr(-11, 11), K3_C, rr(-111, -97), rr(0.6, 2.0)]);
  b.object(() => {
    for (const [x, c, z, l] of stalaktit) A(G.CONE8, x, c - l / 2, z, { tag: 'stalaktit', col: '#e2d6bc', bleed: '#b4a684' }, rr(0, 3), Math.PI, 0, [0.16 + l * 0.08, l, 0.16 + l * 0.08]);
    A(G.CONE8, 1.6, TOWN_Y + 5 - 0.9, -88, { tag: 'stalaktit', col: '#e2d6bc', bleed: '#b4a684' }, 0, Math.PI, 0, [0.22, 1.8, 0.22]);      // (the one with the drop)
  });
  const stalagmit = [[-10, -60, 1.6], [-7.6, -63, 2.6], [-11, -67, 1.2], [-6, -74, 1.9], [-10.4, -77, 2.8], [6, -59, 1.4], [11, -62, 2.2], [5.4, -66, 1.0], [11.4, -76, 1.8], [6.2, -78, 2.4], [5, -99, 1.4], [9, -104, 2.0], [3.4, -109, 1.2], [-11, -98, 1.1]];
  b.object(() => { for (const [x, z, h] of stalagmit) A(G.CONE8, x, TOWN_Y + h / 2, z, { tag: 'stalagmit', col: '#dccfb2', bleed: '#ad9f7c' }, rr(0, 3), 0, 0, [0.3 + h * 0.12, h, 0.3 + h * 0.12]); });
  // the column ('stalagnat'): a stalactite and a stalagmite grown together
  b.object(() => {
    const SN = { tag: 'stalagnat', col: '#e6d8b8', bleed: '#b6a680' };
    A(G.CYL12, 8, TOWN_Y + 5, -72, SN, 0, 0, 0, [0.6, 10, 0.6]);
    A(G.CONE8, 8, TOWN_Y + 1.1, -72, SN, 0, 0, 0, [1.4, 2.2, 1.4]);
    A(G.CONE8, 8, HALL_C - 1.3, -72, SN, 0, Math.PI, 0, [1.3, 2.6, 1.3]);
    A(G.SPHERE, 8, TOWN_Y + 4.6, -72, { ...SN, hull: true }, 0, 0, 0, [0.85, 1.2, 0.85]);
  });
  // the drop ('kap') at the tip of the little stalactite in the north passage
  b.object(() => { A(G.SPHERE, 1.6, TOWN_Y + 5 - 1.86, -88, { tag: 'kap', col: '#bfe6f4', bleed: '#7cb8d0', hull: true, solid: false }, 0, 0, 0, [0.07, 0.1, 0.07]); });
  // the guide ('vodic') at the hall's mouth with his lamp
  people.push({ kind: 'chat', x: -3.4, y: TOWN_Y + 0.04, z: -60.4, ry: 0.5, tag: 'vodic', beanie: true, hatCol: '#e8b830', top: '#2f6f4a' });
  // the flowstone ('siga') curtains on the west chamber's wall
  b.object(() => {
    for (let i = 0; i < 14; i++) {
      const z = -77 + i * 0.95, h = 3.2 + Math.sin(i * 1.7) * 1.4;
      A(G.SPHERE, -47.5, TOWN_Y + 6.6 - h / 2, z, { tag: 'siga', col: i % 2 ? '#e8c89a' : '#d8b07c', bleed: '#a8804e', hull: true }, 0, 0, 0, [0.42, h / 2, 0.55]);
    }
    box(0.6, 0.5, 13, -47.6, TOWN_Y + 0.25, -70.5, { tag: 'siga', col: '#d8b07c', bleed: '#a8804e' });
  });
  // the caver ('speleolog') with his rope, looking at the flowstone
  people.push({ kind: 'chat', x: -41, y: TOWN_Y + 0.04, z: -66, ry: -1.9, tag: 'speleolog', beanie: true, hatCol: '#e85a2a', top: '#e8862a' });
  b.object(() => { A(new THREE.TorusGeometry(0.34, 0.09, 6, 14), -39.6, TOWN_Y + 0.1, -64.4, { tag: 'props', col: '#c84a2c', bleed: '#8e2e18' }, 0, Math.PI / 2); });
  // bats ('sismis') hanging from the west chamber's roof
  b.object(() => {
    const SM = { tag: 'sismis', col: '#4a3c36', bleed: '#2a201c' };
    for (const [x, z] of [[-44, -74], [-43, -73.2], [-45.2, -72.6], [-38, -76], [-37.2, -75.4], [-40.6, -70]]) {
      A(G.SPHERE, x, TOWN_Y + 7 - 0.32, z, { ...SM, hull: true }, 0, 0, 0, [0.12, 0.26, 0.1]);
      A(G.CONE4, x, TOWN_Y + 7 - 0.3, z, { ...SM, solid: false }, Math.PI / 4, 0, 0, [0.24, 0.5, 0.06]);
      box(0.04, 0.08, 0.04, x, TOWN_Y + 7 - 0.04, z, SM);
    }
  });
  // the little lake ('jezerce') in the farthest chamber
  b.object(() => {
    box(POOL.x1 - POOL.x0 + 1, 0.12, POOL.z1 - POOL.z0 + 1, (POOL.x0 + POOL.x1) / 2, TOWN_Y + 0.02, (POOL.z0 + POOL.z1) / 2, { tag: 'jezerce', col: '#5aa8b8', bleed: '#2e7484', pat: PAT.water, hatch: 0, water: true, ink: false });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; A(G.ICO0, (POOL.x0 + POOL.x1) / 2 + Math.cos(a) * 5.4, TOWN_Y + 0.12, (POOL.z0 + POOL.z1) / 2 + Math.sin(a) * 6.4, { tag: 'jezerce', col: '#cdbd98', bleed: '#9c8c68', solid: false }, a, 0, 0, [0.6, 0.18, 0.4]); }
  });
  // visitors waiting at the mouth with helmets
  people.push({ kind: 'chat', x: -4.6, y: TOWN_Y + 0.04, z: -33.4, ry: 2.6, tag: 'passerby', beanie: true, hatCol: '#f2c12e', top: '#3c70a8' });
  people.push({ kind: 'chat', x: -3.4, y: TOWN_Y + 0.04, z: -34.6, ry: -0.6, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#f2c12e', top: '#b8452c' });
  box(3, 0.08, 40, 0, TOWN_Y + 0.04, -18, { tag: 'town', col: '#cfc4a8', bleed: '#a89c7e', pat: PAT.cobble, ps: 0.4, solid: false });

  // ==================== THE LAKE, THE BROOK AND THE SPRING ====================
  A(new THREE.CylinderGeometry(1, 1, 1, 40), LAKE.x, TOWN_Y + 0.03, LAKE.z, { tag: 'jezero', col: '#5aa6c4', bleed: '#2e7494', pat: PAT.water, hatch: 0, water: true, ink: false }, 0, 0, 0, [LAKE.rx, 0.08, LAKE.rz]);
  A(new THREE.CylinderGeometry(1, 1, 1, 40), LAKE.x, TOWN_Y + 0.01, LAKE.z, { tag: 'hills', col: '#8a9a6a', bleed: '#5e6e44', solid: false, ink: false }, 0, 0, 0, [LAKE.rx + 1.2, 0.04, LAKE.rz + 1.2]);
  // water lilies ('lopoc')
  b.object(() => {
    for (const [ox, oz] of [[-8, -4], [-6.4, -2.6], [-9.4, -1.8], [-7.2, -6], [4, 5], [5.6, 6.2], [3, 7.2]]) {
      A(G.CYL16, LAKE.x + ox, TOWN_Y + 0.09, LAKE.z + oz, { tag: 'lopoc', col: '#4e8e3a', bleed: '#326224', solid: false }, rr(0, 3), 0, 0, [0.6, 0.03, 0.6]);
      if ((ox * 7 + oz) % 2 < 1) A(G.ICO0, LAKE.x + ox + 0.1, TOWN_Y + 0.2, LAKE.z + oz, { tag: 'lopoc', col: '#fbf8ee', bleed: '#e8d860', solid: false }, 0, 0, 0, [0.22, 0.14, 0.22]);
    }
  });
  // reeds ('trska') along the north shore
  b.object(() => {
    for (let i = 0; i < 70; i++) {
      const a = rr(Math.PI * 1.05, Math.PI * 1.75), r = rr(0.95, 1.08), x = LAKE.x + Math.cos(a) * LAKE.rx * r, z = LAKE.z + Math.sin(a) * LAKE.rz * r, h = rr(1.4, 2.2);
      A(G.CYL, x, TOWN_Y + h / 2, z, { tag: 'trska', col: '#8aa848', bleed: '#5e7a2a', solid: i % 3 === 0 }, 0, rr(-0.1, 0.1), rr(-0.1, 0.1), [0.04, h, 0.04]);
      if (i % 3 === 0) A(G.CYL, x, TOWN_Y + h + 0.2, z, { tag: 'trska', col: '#7a5432', bleed: '#523418', solid: false }, 0, 0, 0, [0.07, 0.4, 0.07]);
    }
  });
  // the brook ('potok') across the meadow into the lake, its stones
  box(BROOK.x1 - BROOK.x0, 0.08, BROOK.w, (BROOK.x0 + BROOK.x1) / 2, TOWN_Y + 0.03, BROOK.z, { tag: 'potok', col: '#6ab2c8', bleed: '#3a82a0', pat: PAT.water, hatch: 0, water: true, ink: false });
  b.object(() => { for (let x = BROOK.x0 + 2; x < BROOK.x1; x += rr(2.4, 4)) for (const s of [-1, 1]) if (R() < 0.6) A(G.ICO0, x, TOWN_Y + 0.1, BROOK.z + s * (BROOK.w / 2 + 0.3), { tag: 'props', col: '#b4ae9e', bleed: '#868070', solid: false }, rr(0, 3), 0, 0, [rr(0.25, 0.45), 0.18, rr(0.2, 0.35)]); });
  // the spring ('izvor'): water out of a wooden pipe in a stone, into the trough ('korito')
  b.object(() => {
    A(G.ICO0, BROOK.x0 - 2.4, TOWN_Y + 0.9, BROOK.z, { tag: 'izvor', col: '#b4ae9e', bleed: '#868070' }, 0.4, 0, 0, [1.4, 1.2, 1.6]);
    A(G.CYL, BROOK.x0 - 1.1, TOWN_Y + 1.3, BROOK.z, { tag: 'izvor', col: '#7a5432', bleed: '#523418' }, 0, 0, Math.PI / 2, [0.09, 1.2, 0.09]);
    box(0.06, 0.62, 0.1, BROOK.x0 - 0.5, TOWN_Y + 0.98, BROOK.z, { tag: 'izvor', col: '#bfe6f4', bleed: '#7cb8d0', solid: false, sway: 10.03 });
  });
  b.object(() => {
    const KO = { tag: 'korito', col: '#8a6238', bleed: '#5e4020' };
    box(1.0, 0.18, 2.6, BROOK.x0 - 0.5, TOWN_Y + 0.12, BROOK.z, KO);
    box(1.0, 0.55, 0.16, BROOK.x0 - 0.5, TOWN_Y + 0.42, BROOK.z - 1.22, KO);
    box(1.0, 0.55, 0.16, BROOK.x0 - 0.5, TOWN_Y + 0.42, BROOK.z + 1.22, KO);
    box(0.16, 0.55, 2.6, BROOK.x0 - 0.92, TOWN_Y + 0.42, BROOK.z, KO);
    box(0.16, 0.36, 2.6, BROOK.x0 - 0.08, TOWN_Y + 0.33, BROOK.z, KO);
    box(0.7, 0.04, 2.3, BROOK.x0 - 0.5, TOWN_Y + 0.6, BROOK.z, { tag: 'korito', col: '#8ec8dc', bleed: '#5a98b0', solid: false });
  });
  // the log bridge ('brvno') over the brook
  b.object(() => {
    A(G.CYL12, -20, TOWN_Y + 0.32, BROOK.z, { tag: 'brvno', col: '#8a6238', bleed: '#5e4020', pat: PAT.planks, ps: 6 }, 0, Math.PI / 2, 0, [0.32, 5.2, 0.32]);
    for (const s of [-1, 1]) A(G.CYL12, -20, TOWN_Y + 0.32, BROOK.z + s * 2.62, { tag: 'brvno', col: '#e0c9a0', bleed: '#b09a70' }, 0, Math.PI / 2, 0, [0.3, 0.04, 0.3]);
  });
  // ferns ('paprat') in the shade by the brook
  b.object(() => {
    for (const [cx, cz] of [[-44, 26.4], [-40.6, 25.6], [-46.4, 24.6]]) for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      A(G.CONE4, cx + Math.cos(a) * 0.5, TOWN_Y + 0.45, cz + Math.sin(a) * 0.5, { tag: 'paprat', col: '#5e9c3e', bleed: '#3a7024', solid: false }, -a + Math.PI / 2, 0, 1.0, [0.22, 1.2, 0.05]);
    }
  });
  for (const [x, z] of [[-42, 20], [-50, 22], [-36, 36], [-56, 38]]) tree(x, TOWN_Y, z, 1.0, 'spruce', 'hills', '#3f6e46', '#2a4a30');

  // ==================== THE LOG CABIN AND THE PICNIC ====================
  // the log cabin ('brvnara')
  b.object(() => {
    const BR = { tag: 'brvnara', col: '#9a6c3e', bleed: '#6b4826' }, X = -56, Z = 70, W = 9, D = 7;
    box(W + 0.4, 0.6, D + 0.4, X, TOWN_Y + 0.3, Z, { tag: 'brvnara', col: PAL.STONE[0], bleed: PAL.STONE[1], pat: PAT.blocks, ps: 0.7 });
    for (let i = 0; i < 9; i++) {
      const y = TOWN_Y + 0.85 + i * 0.36;
      for (const s of [-1, 1]) A(G.CYL, X, y, Z + s * D / 2, BR, 0, 0, Math.PI / 2, [0.2, W + 0.6, 0.2]);
      for (const s of [-1, 1]) A(G.CYL, X + s * W / 2, y + 0.18, Z, BR, 0, Math.PI / 2, 0, [0.2, D + 0.6, 0.2]);
    }
    box(W - 0.2, 3.3, D - 0.2, X, TOWN_Y + 2.3, Z, { ...BR, col: '#7a5432', bleed: '#523418' });
    A(gableRoofGeo(W + 1.6, D + 1.8, 3.0), X, TOWN_Y + 3.95, Z, { tag: 'brvnara', col: '#6a5a4a', bleed: '#463a2e', pat: PAT.roof, ps: 1.5 });
    box(0.7, 2.4, 0.7, X + 2.6, TOWN_Y + 6.2, Z - 1, { tag: 'brvnara', col: PAL.STONE[0], bleed: PAL.STONE[1], pat: PAT.blocks, ps: 0.6 });
    for (const ox of [-2.4, 2.4]) box(1.0, 1.0, 0.12, X + ox, TOWN_Y + 2.4, Z + D / 2 + 0.22, { tag: 'brvnara', col: '#4a3525', solid: false });
    box(1.1, 2.0, 0.12, X, TOWN_Y + 1.6, Z + D / 2 + 0.22, { tag: 'brvnara', col: '#3d2818', solid: false });
  });
  smoke.push(V(-53.4, TOWN_Y + 8, 69));
  // the picnic blanket ('deka') and the basket ('korpa') on it
  b.object(() => { box(2.6, 0.04, 2.0, -34, TOWN_Y + 0.03, 80, { tag: 'deka', col: '#d8443a', bleed: '#a82a22', pat: PAT.kilim, ps: 0.6, solid: false }); });
  b.object(() => {
    const KP = { tag: 'korpa', col: '#c8a060', bleed: '#94703a', pat: PAT.planks, ps: 8 };
    A(G.CYL12, -33.4, TOWN_Y + 0.25, 80.3, KP, 0, 0, 0, [0.42, 0.42, 0.32]);
    A(new THREE.TorusGeometry(0.36, 0.04, 6, 14, Math.PI), -33.4, TOWN_Y + 0.44, 80.3, { tag: 'korpa', col: '#94703a', bleed: '#6a4c22' });
    A(G.SPHERE, -33.5, TOWN_Y + 0.5, 80.2, { tag: 'korpa', col: '#d84a3a', bleed: '#a02a20' }, 0, 0, 0, 0.1);
  });
  people.push({ kind: 'chat', x: -35.8, y: TOWN_Y + 0.04, z: 79.0, ry: 1.6, tag: 'passerby', top: '#4a7a9a' });
  people.push({ kind: 'chat', x: -32.0, y: TOWN_Y + 0.04, z: 81.6, ry: -2.2, tag: 'passerby', woman: true, scarfChoice: 'yes', top: '#8a5a7a' });
  people.push({ kind: 'walk', x: -40, y: TOWN_Y + 0.04, z: 50, to: [-6, 50], speed: 0.8, tag: 'passerby', woman: true, scarfChoice: 'no' });
  people.push({ kind: 'photo', x: 24, y: TOWN_Y + 0.04, z: 50, ry: 2.4, tag: 'passerby', woman: true, scarfChoice: 'no' });

  // ==================== THE MEADOWS IN SPRING ====================
  // the clearing ('proplanak') in the forest, full of flowers, with butterflies ('leptir')
  b.object(() => {
    A(new THREE.CylinderGeometry(1, 1, 1, 32), 0, TOWN_Y + 0.04, 110, { tag: 'proplanak', col: '#a8c862', bleed: '#7a9c3e', pat: PAT.grass, solid: false }, 0, 0, 0, [18, 0.08, 18]);
    for (let i = 0; i < 70; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 16; A(G.SPHERE, Math.cos(a) * r, TOWN_Y + 0.14, 110 + Math.sin(a) * r, { tag: 'proplanak', col: ['#f4e04a', '#fbfbf4', '#e88ab0', '#b08ad8'][i % 4], bleed: '#a89040', solid: false, ink: i % 5 === 0 }, 0, 0, 0, [0.16, 0.07, 0.16]); }
  });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); scene.add(g);
    const col = ['#f2a42a', '#7ab0e8', '#f6e25a', '#e86a8a'][i];
    const wings = [-1, 1].map((s) => { const w = new THREE.Group(); g.add(w); dynMesh(G.BOX, 'leptir', col, '#3a2a1a', w, s * 0.14, 0, 0, [0.26, 0.01, 0.2], 0); return w; });
    dynMesh(G.SPHERE, 'leptir', '#2b2622', '#16130f', g, 0, 0, 0, [0.03, 0.03, 0.14], 0);
    k.flyers.push({ g, wings, c: V(-2 + i * 1.6, TOWN_Y + 1.2 + (i % 2) * 0.4, 108 + (i % 3) * 1.4), rx: 3.4, rz: 2.8, ry: 0.4, speed: 0.7 + i * 0.12, phase: i * 1.4, flap: 14 });
  }
  // crocuses ('safran') on the meadow under the cliff, snowdrops ('visibaba') by the last patch of snow, violets ('ljubicica') by the cabin
  b.object(() => {
    for (let i = 0; i < 40; i++) { const x = 28 + rr(-5, 5), z = -24 + rr(-4, 4); A(G.CONE8, x, TOWN_Y + 0.2, z, { tag: 'safran', col: '#a874d8', bleed: '#7448a8', solid: false, ink: i % 4 === 0 }, 0, Math.PI, 0, [0.1, 0.24, 0.1]); }
    A(G.ICO, 28, TOWN_Y + 0.05, -24, { tag: 'safran', col: '#8aae52', bleed: '#628a32', solid: false }, 0, 0, 0, [6, 0.1, 5]);
  });
  b.object(() => { A(G.ICO, -30, TOWN_Y + 0.06, -26, { tag: 'props', col: '#f4f6fa', bleed: '#d0d8e4', solid: false }, 0.4, 0, 0, [5, 0.16, 3.4]); });
  b.object(() => {
    for (let i = 0; i < 26; i++) {
      const x = -30 + rr(-5, 5), z = -21.4 + rr(-2, 2);
      A(G.CYL, x, TOWN_Y + 0.17, z, { tag: 'visibaba', col: '#6a9a40', bleed: '#4a7028', solid: false }, 0, 0, 0, [0.015, 0.34, 0.015]);
      A(G.SPHERE, x + 0.04, TOWN_Y + 0.31, z, { tag: 'visibaba', col: '#fbfbf6', bleed: '#d8e4d0', solid: false, ink: i % 4 === 0 }, 0, 0, 0, [0.05, 0.08, 0.05]);
    }
  });
  b.object(() => {
    for (let i = 0; i < 30; i++) A(G.SPHERE, -46 + rr(-3, 3), TOWN_Y + 0.1, 82 + rr(-2.4, 2.4), { tag: 'ljubicica', col: '#6e5ac8', bleed: '#46349a', solid: false, ink: i % 4 === 0 }, 0, 0, 0, [0.1, 0.06, 0.1]);
    A(G.ICO, -46, TOWN_Y + 0.05, 82, { tag: 'ljubicica', col: '#6a9a40', bleed: '#4a7028', solid: false }, 0, 0, 0, [3.6, 0.1, 2.8]);
  });
  // the free horses ('konj') and their hay ('sijeno'), a fence with a tit ('sjenica') on a post
  for (const [x, z, ry] of [[62, 84, 0.6], [68, 90, -1.2], [56, 94, 2.2]]) animals.push({ kind: 'horse', tag: 'konj', x, y: TOWN_Y, z, ry, roam: 5 });
  b.object(() => { A(G.HEMI, 74, TOWN_Y, 76, { tag: 'sijeno', col: '#d8bc6a', bleed: '#a88c3e', pat: PAT.grass, hull: true }, 0, 0, 0, [2.0, 1.6, 1.8]); });
  b.object(() => {
    for (let z = 66; z <= 106; z += 4) box(0.16, 1.3, 0.16, 46, TOWN_Y + 0.65, z, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    for (const y of [0.6, 1.1]) box(0.08, 0.12, 40, 46, TOWN_Y + y, 86, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], wall: true });
  });
  const bird = (tagName, x, y, z, body, belly, head, ry, s) => {
    const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
    dynMesh(G.SPHERE, tagName, body, body, g, 0, 0.12 * s, 0, [0.1 * s, 0.11 * s, 0.16 * s], 1.0);
    dynMesh(G.SPHERE, tagName, belly, belly, g, 0, 0.1 * s, 0.05 * s, [0.08 * s, 0.08 * s, 0.1 * s], 0);
    dynMesh(G.SPHERE, tagName, head, head, g, 0, 0.25 * s, 0.09 * s, 0.075 * s, 1.0);
    dynMesh(G.CONE4, tagName, '#3a3530', '#1e1b18', g, 0, 0.24 * s, 0.18 * s, [0.02 * s, 0.07 * s, 0.02 * s], 0).rotation.x = Math.PI / 2;
    dynMesh(G.BOX, tagName, body, body, g, 0, 0.1 * s, -0.2 * s, [0.06 * s, 0.025 * s, 0.2 * s], 0);
    k.birds.push({ g, ry, phase: x * 0.1 });
  };
  bird('sjenica', 46, TOWN_Y + 1.3, 82, '#7a9a4a', '#f2d23a', '#2a3a6a', 1.2, 1);
  // a bare tree with the cuckoo ('kukavica') on its branch
  b.object(() => {
    const DT = { tag: 'props', col: '#6a5a4a', bleed: '#463a2e' };
    A(G.CYL, 20, TOWN_Y + 2.5, 100, DT, 0, 0, 0, [0.22, 5, 0.22]);
    for (const [ry, rz, y, l] of [[0, 0.9, 3.4, 2.4], [2.2, 0.8, 4.0, 2.0], [4.2, 1.0, 2.8, 1.8], [1.2, 0.5, 4.8, 1.6]]) A(G.CYL, 20 + Math.sin(ry) * Math.sin(rz) * l / 2, TOWN_Y + y + Math.cos(rz) * l / 2, 100 + Math.cos(ry) * Math.sin(rz) * l / 2, DT, ry, rz, 0, [0.07, l, 0.07]);
  });
  bird('kukavica', 20 + Math.sin(0) * Math.sin(0.9) * 1.7, TOWN_Y + 3.4 + Math.cos(0.9) * 1.7, 100 + Math.cos(0) * Math.sin(0.9) * 1.7, '#8a9098', '#d8d8d0', '#7a8088', 2.6, 1.6);
  // the forest floor under the spruce: morels ('smrcak'), an anthill ('mravinjak'), a stump ('panj')
  for (const [x, z] of [[-84, 16], [-78, 4], [-90, 30], [-70, 48], [-96, 8]]) tree(x, TOWN_Y, z, 1.15, 'spruce', 'hills', '#3f6e46', '#2a4a30');
  b.object(() => {
    for (const [ox, oz, s] of [[0, 0, 1], [0.5, 0.3, 0.8], [-0.3, 0.5, 0.7]]) {
      A(G.CYL, -81 + ox, TOWN_Y + 0.08 * s, 12 + oz, { tag: 'smrcak', col: '#efe6cc', bleed: '#c4b894' }, 0, 0, 0, [0.06 * s, 0.16 * s, 0.06 * s]);
      A(G.CONE8, -81 + ox, TOWN_Y + 0.3 * s, 12 + oz, { tag: 'smrcak', col: '#8a6a44', bleed: '#5e4426', pat: PAT.cobble, ps: 4 }, 0, 0, 0, [0.12 * s, 0.32 * s, 0.12 * s]);
    }
  });
  b.object(() => { A(G.HEMI, -74, TOWN_Y, 40, { tag: 'mravinjak', col: '#9a7448', bleed: '#6e4e28', pat: PAT.grass, ps: 3, hull: true }, 0, 0, 0, [1.2, 0.9, 1.2]); });
  b.object(() => {
    A(G.CYL12, -66, TOWN_Y + 0.35, 10, { tag: 'panj', col: '#6a4a2a', bleed: '#46301a' }, 0, 0, 0, [0.6, 0.7, 0.6]);
    A(G.CYL12, -66, TOWN_Y + 0.71, 10, { tag: 'panj', col: '#d8b880', bleed: '#a88850', solid: false }, 0, 0, 0, [0.56, 0.02, 0.56]);
  });

  // ==================== THE FOREST AND THE HILLS AROUND ====================
  {
    const keep = [[-64, 64, -132, -26], [LAKE.x - 20, LAKE.x + 20, LAKE.z - 16, LAKE.z + 16], [-70, 28, 26, 34], [-70, -26, 56, 90], [-20, 20, 90, 130], [42, 82, 60, 110], [16, 24, 96, 104], [-100, -60, 0, 50], [-8, 8, -26, 60], [-30, 30, 40, 56]];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 3 && x < x1 + 3 && z > z0 - 3 && z < z1 + 3);
    for (let i = 0; i < 260; i++) {
      const x = rr(-200, 200), z = rr(-30, 200);
      if (!free(x, z)) continue;
      const near = Math.hypot(x, z - 40) < 110;
      if (near && R() < 0.55) continue;
      tree(x, TOWN_Y, z, rr(0.9, 1.3), R() < 0.8 ? 'spruce' : 'pine', 'hills', R() < 0.5 ? '#3f6e46' : '#4a7a4e', '#2a4a30');
    }
    for (let i = 0; i < 40; i++) { const x = rr(-200, -70) * (R() < 0.5 ? 1 : -1), z = rr(-140, -30); if (Math.abs(x) < 70) continue; tree(x, TOWN_Y, z, rr(0.9, 1.3), 'spruce', 'hills', '#3f6e46', '#2a4a30'); }
  }
  k.hills([[-240, -120, 90, 50, 90], [240, -120, 90, 54, 90], [0, -260, 160, 60, 60], [-260, 120, 70, 36, 90], [260, 120, 70, 36, 90], [0, 290, 180, 40, 60]], ['#7aa04e', '#557a32']);

  // ==================== THE ORBS ====================
  // the first: the lake on the plateau
  orb('jezero', [LAKE.x, TOWN_Y, LAKE.z], 30, 'combo', TOWN_Y + 1.0, {
    stage: 0, at: V(LAKE.x - 4, TOWN_Y + 2.6, LAKE.z + 4), swim: { p: [LAKE.x - 4, TOWN_Y + 0.07, LAKE.z + 4], r: 3.0 },
    view: { from: [LAKE.x - 18, 8, LAKE.z + 26], to: [LAKE.x + 18, 8, LAKE.z + 26], look: [LAKE.x, TOWN_Y, LAKE.z] },
    wideView: { from: [LAKE.x - 30, 18, LAKE.z + 40], to: [LAKE.x + 30, 18, LAKE.z + 40], look: [LAKE.x, 2, LAKE.z - 10], lookTo: [LAKE.x, 2, LAKE.z - 10] },
  });
  orb('lopoc', [LAKE.x - 7.6, TOWN_Y + 0.1, LAKE.z - 3.6], 4, 'close', TOWN_Y + 0.6, { at: V(LAKE.x - 7.6, TOWN_Y + 2.2, LAKE.z - 0.4), swim: { p: [LAKE.x - 7.6, TOWN_Y + 0.07, LAKE.z - 0.4], r: 1.4 }, view: { from: [LAKE.x - 11, TOWN_Y + 3, LAKE.z + 3], to: [LAKE.x - 4, TOWN_Y + 3, LAKE.z + 3], look: [LAKE.x - 7.6, TOWN_Y + 0.1, LAKE.z - 3.6] } });
  orb('trska', [LAKE.x, TOWN_Y + 1, LAKE.z - LAKE.rz], 14, 'close', TOWN_Y + 2.6, { at: V(LAKE.x, TOWN_Y + 2.6, LAKE.z - LAKE.rz + 3), swim: { p: [LAKE.x, TOWN_Y + 0.07, LAKE.z - LAKE.rz + 3], r: 1.6 }, view: { from: [LAKE.x - 6, TOWN_Y + 3, LAKE.z - 2], to: [LAKE.x + 6, TOWN_Y + 3, LAKE.z - 2], look: [LAKE.x, TOWN_Y + 1, LAKE.z - LAKE.rz] } });
  orb('potok', [-20, TOWN_Y, BROOK.z], 30, 'combo', TOWN_Y + 0.6, { at: V(-6, TOWN_Y + 2.4, BROOK.z), swim: { p: [-6, TOWN_Y + 0.07, BROOK.z], r: 1.4 }, view: { from: [-30, 7, BROOK.z + 14], to: [-8, 7, BROOK.z + 14], look: [-18, TOWN_Y, BROOK.z] } });
  orb('izvor', [BROOK.x0 - 1.4, TOWN_Y + 1.1, BROOK.z], 3, 'close', TOWN_Y + 2.4, { at: V(BROOK.x0 - 2.0, TOWN_Y + 2.6, BROOK.z + 2.4), near: { p: [BROOK.x0 - 2.0, TOWN_Y, BROOK.z + 2.4], r: 0.9 }, view: { from: [BROOK.x0 + 1.4, TOWN_Y + 2.2, BROOK.z + 3.4], to: [BROOK.x0 - 1.0, TOWN_Y + 2.2, BROOK.z + 4.2], look: [BROOK.x0 - 1.4, TOWN_Y + 1.0, BROOK.z] } });
  orb('korito', [BROOK.x0 - 0.5, TOWN_Y + 0.4, BROOK.z], 3, 'close', TOWN_Y + 1.4, { at: V(BROOK.x0 + 0.8, TOWN_Y + 2.0, BROOK.z - 2.2), near: { p: [BROOK.x0 + 0.8, TOWN_Y, BROOK.z - 2.2], r: 0.9 }, view: { from: [BROOK.x0 + 2.6, TOWN_Y + 1.8, BROOK.z - 2.6], to: [BROOK.x0 + 2.0, TOWN_Y + 1.8, BROOK.z - 3.6], look: [BROOK.x0 - 0.5, TOWN_Y + 0.4, BROOK.z] } });
  orb('brvno', [-20, TOWN_Y + 0.32, BROOK.z], 6, 'close', TOWN_Y + 1.4, { at: V(-20, TOWN_Y + 2.4, BROOK.z), near: { p: [-20, TOWN_Y + 0.64, BROOK.z], r: 0.7 }, view: { from: [-25, TOWN_Y + 2.4, BROOK.z + 3], to: [-15, TOWN_Y + 2.4, BROOK.z + 3], look: [-20, TOWN_Y + 0.3, BROOK.z] } });
  orb('paprat', [-43.6, TOWN_Y + 0.5, 25.6], 5, 'close', TOWN_Y + 1.6, { at: V(-43.6, TOWN_Y + 2.2, 28.0), near: { p: [-43.6, TOWN_Y, 27.6], r: 0.9 }, view: { from: [-47, TOWN_Y + 2.4, 28.4], to: [-40, TOWN_Y + 2.4, 28.4], look: [-43.6, TOWN_Y + 0.4, 25.4] } });
  orb('brvnara', [-56, TOWN_Y + 3, 70], 14, 'close', TOWN_Y + 7.8, { view: { from: [-66, 7, 88], to: [-46, 7, 88], look: [-56, TOWN_Y + 3, 70] } });
  orb('deka', [-34, TOWN_Y + 0.05, 80], 3.4, 'close', TOWN_Y + 0.8, { at: V(-34.6, TOWN_Y + 2.2, 82.6), near: { p: [-34.6, TOWN_Y, 82.6], r: 0.9 }, view: { from: [-37, TOWN_Y + 3, 84], to: [-31, TOWN_Y + 3, 84], look: [-34, TOWN_Y, 80] } });
  orb('korpa', [-33.4, TOWN_Y + 0.3, 80.3], 1.4, 'close', TOWN_Y + 1.2, { at: V(-32.0, TOWN_Y + 2.0, 79.2), near: { p: [-32.0, TOWN_Y, 79.2], r: 0.7 }, view: { from: [-31.0, TOWN_Y + 1.8, 78.4], to: [-31.6, TOWN_Y + 1.8, 77.8], look: [-33.4, TOWN_Y + 0.3, 80.3] } });
  orb('proplanak', [0, TOWN_Y, 110], 36, 'combo', TOWN_Y + 0.6, { at: V(0, TOWN_Y + 2.4, 110), near: { p: [0, TOWN_Y + 0.08, 110], r: 1.6 }, view: { from: [-20, 14, 140], to: [20, 14, 140], look: [0, TOWN_Y, 110] }, wideView: { from: [-30, 24, 150], to: [30, 24, 150], look: [0, 2, 104], lookTo: [0, 2, 104] } });
  orb('leptir', [0.4, TOWN_Y + 1.4, 109.4], 6, 'close', TOWN_Y + 2.0, { at: V(6.6, TOWN_Y + 2.2, 112), near: { p: [6.6, TOWN_Y + 0.08, 112], r: 0.9 }, view: { from: [6, TOWN_Y + 2.4, 116], to: [-4, TOWN_Y + 2.4, 116], look: [0.4, TOWN_Y + 1.3, 109.4] } });
  orb('safran', [28, TOWN_Y + 0.2, -24], 10, 'close', TOWN_Y + 0.8, { at: V(28, TOWN_Y + 2.2, -18.6), near: { p: [28, TOWN_Y, -18.6], r: 1.0 }, view: { from: [22, TOWN_Y + 3.4, -14], to: [34, TOWN_Y + 3.4, -14], look: [28, TOWN_Y + 0.2, -24] } });
  orb('visibaba', [-30, TOWN_Y + 0.3, -21.4], 8, 'close', TOWN_Y + 0.8, { at: V(-30, TOWN_Y + 2.2, -17.4), near: { p: [-30, TOWN_Y, -17.4], r: 1.0 }, view: { from: [-35, TOWN_Y + 2.6, -14.6], to: [-25, TOWN_Y + 2.6, -14.6], look: [-30, TOWN_Y + 0.3, -21.4] } });
  orb('ljubicica', [-46, TOWN_Y + 0.1, 82], 6, 'close', TOWN_Y + 0.8, { at: V(-46, TOWN_Y + 2.2, 85.6), near: { p: [-46, TOWN_Y, 85.6], r: 0.9 }, view: { from: [-50, TOWN_Y + 2.8, 88], to: [-42, TOWN_Y + 2.8, 88], look: [-46, TOWN_Y + 0.1, 82] } });
  orb('konj', [62, TOWN_Y + 1.4, 88], 16, 'close', TOWN_Y + 3.4, { at: V(54, TOWN_Y + 2.6, 78), near: { p: [54, TOWN_Y, 78], r: 1.2 }, view: { from: [50, 6, 70], to: [58, 6, 68], look: [62, TOWN_Y + 1, 89] } });
  orb('sijeno', [74, TOWN_Y + 0.8, 76], 4, 'close', TOWN_Y + 2.2, { at: V(74, TOWN_Y + 2.4, 72.6), near: { p: [74, TOWN_Y, 72.6], r: 0.9 }, view: { from: [70, TOWN_Y + 2.8, 70], to: [78, TOWN_Y + 2.8, 70], look: [74, TOWN_Y + 0.8, 76] } });
  orb('sjenica', [46, TOWN_Y + 1.5, 82], 1.2, 'close', TOWN_Y + 2.0, { at: V(44.2, TOWN_Y + 2.0, 82), near: { p: [44.2, TOWN_Y, 82], r: 0.7 }, view: { from: [43.2, TOWN_Y + 1.8, 80.6], to: [43.2, TOWN_Y + 1.8, 83.4], look: [46, TOWN_Y + 1.5, 82] } });
  orb('kukavica', [20.0, TOWN_Y + 4.7, 101.4], 1.6, 'close', TOWN_Y + 5.4, { at: V(18.2, TOWN_Y + 2.2, 103), near: { p: [18.2, TOWN_Y, 103], r: 0.9 }, view: { from: [17.2, TOWN_Y + 4.6, 104.6], to: [22.6, TOWN_Y + 4.6, 104.6], look: [20.0, TOWN_Y + 4.7, 101.4] } });
  orb('smrcak', [-81, TOWN_Y + 0.3, 12.2], 1.4, 'close', TOWN_Y + 1.0, { at: V(-81, TOWN_Y + 1.8, 14.2), near: { p: [-81, TOWN_Y, 14.2], r: 0.7 }, view: { from: [-79.8, TOWN_Y + 1.1, 9.6], to: [-78.4, TOWN_Y + 1.1, 10.8], look: [-81, TOWN_Y + 0.25, 12.2] } });
  orb('mravinjak', [-74, TOWN_Y + 0.4, 40], 2.4, 'close', TOWN_Y + 1.4, { at: V(-74, TOWN_Y + 2.0, 42.6), near: { p: [-74, TOWN_Y, 42.6], r: 0.8 }, view: { from: [-76.4, TOWN_Y + 1.8, 43.2], to: [-71.6, TOWN_Y + 1.8, 43.2], look: [-74, TOWN_Y + 0.4, 40] } });
  orb('panj', [-66, TOWN_Y + 0.4, 10], 1.6, 'close', TOWN_Y + 1.2, { at: V(-66, TOWN_Y + 2.0, 10), near: { p: [-66, TOWN_Y + 0.72, 10], r: 0.5 }, view: { from: [-68.2, TOWN_Y + 1.8, 12.4], to: [-63.8, TOWN_Y + 1.8, 12.4], look: [-66, TOWN_Y + 0.4, 10] } });

  orb('stijena', [0, TOWN_Y + 8, CLIFF_Z], 60, 'combo', TT, { at: V(-20, TOWN_Y + 2.4, -34), near: { p: [-20, TOWN_Y, -34], r: 1.4 }, view: { from: [-40, 12, 6], to: [40, 12, 6], look: [0, TOWN_Y + 7, CLIFF_Z] }, wideView: { from: [-60, 26, 30], to: [60, 26, 30], look: [0, 10, -50], lookTo: [0, 10, -50] } });
  orb('mahovina', [8.2, TOWN_Y + 1.2, -37.2], 3, 'close', TOWN_Y + 1.8, { at: V(8.4, TOWN_Y + 2.2, -34.4), near: { p: [8.4, TOWN_Y, -34.4], r: 0.9 }, view: { from: [5.4, TOWN_Y + 2.4, -33.0], to: [11.4, TOWN_Y + 2.4, -33.0], look: [8.2, TOWN_Y + 1.1, -37.2] } });
  orb('ulaz', [0, TOWN_Y + 2.6, CLIFF_Z], 7, 'close', TOWN_Y + 6.6, { at: V(0, TOWN_Y + 2.6, -36.4), near: { p: [0, TOWN_Y, -36.4], r: 1.2 }, view: { from: [-6, TOWN_Y + 3, -30], to: [6, TOWN_Y + 3, -30], look: [0, TOWN_Y + 2.6, CLIFF_Z] } });
  orb('kaciga', [-2.75, TOWN_Y + 1.45, -47], 2.4, 'close', TOWN_Y + 2.4, { at: V(-0.8, TOWN_Y + 2.2, -47), near: { p: [-0.8, TOWN_Y, -47], r: 0.8 }, view: { from: [1.8, TOWN_Y + 2.0, -43.6], to: [1.8, TOWN_Y + 2.0, -45.4], look: [-2.75, TOWN_Y + 1.4, -47] } });
  orb('vodic', [-3.4, TOWN_Y + 1.0, -60.4], 2.4, 'close', TOWN_Y + 2.4, { at: V(-1.2, TOWN_Y + 2.4, -61.4), near: { p: [-1.2, TOWN_Y + 0.15, -61.4], r: 0.8 }, view: { from: [-0.6, TOWN_Y + 2.0, -57.6], to: [-5.6, TOWN_Y + 2.0, -57.4], look: [-3.4, TOWN_Y + 1.1, -60.4] } });
  orb('dvorana', [0, TOWN_Y + 5, -68], 26, 'combo', TOWN_Y + 5.6, { at: V(0, TOWN_Y + 3.0, -64), near: { p: [0, TOWN_Y + 0.15, -64], r: 1.2 }, view: { from: [-1.4, TOWN_Y + 3.4, -57.4], to: [1.4, TOWN_Y + 4.2, -58.0], look: [0, TOWN_Y + 4, -74] }, wideView: { from: [-2.2, TOWN_Y + 4.6, -57.2], to: [2.2, TOWN_Y + 4.6, -57.2], look: [0, TOWN_Y + 4, -76], lookTo: [0, TOWN_Y + 4, -76] } });
  orb('ograda', [2.1, TOWN_Y + 0.8, -68], 10, 'close', TOWN_Y + 2.0, { at: V(0.4, TOWN_Y + 2.4, -70), near: { p: [0.4, TOWN_Y + 0.15, -70], r: 0.9 }, view: { from: [-1.2, TOWN_Y + 2.4, -62], to: [-1.0, TOWN_Y + 2.4, -63.6], look: [2.1, TOWN_Y + 0.8, -71] } });
  orb('lampa', [-2.1, TOWN_Y + 1.5, -68], 1.6, 'close', TOWN_Y + 2.2, { at: V(-0.6, TOWN_Y + 2.4, -66), near: { p: [-0.6, TOWN_Y + 0.15, -66], r: 0.8 }, view: { from: [0.8, TOWN_Y + 2.0, -64.8], to: [0.8, TOWN_Y + 2.0, -65.8], look: [-2.1, TOWN_Y + 1.5, -68] } });
  orb('stalaktit', [0, HALL_C - 1.5, -68], 20, 'close', HALL_C - 3.4, { at: V(-1.0, TOWN_Y + 3.0, -75), near: { p: [-1.0, TOWN_Y + 0.15, -75], r: 0.9 }, view: { from: [-1.6, TOWN_Y + 2.6, -58.6], to: [1.6, TOWN_Y + 2.6, -58.6], look: [0, HALL_C - 1, -70] } });
  orb('stalagmit', [-8.6, TOWN_Y + 1.2, -68], 14, 'close', TOWN_Y + 3.2, { at: V(-4.2, TOWN_Y + 2.4, -69), near: { p: [-4.2, TOWN_Y, -69], r: 0.9 }, view: { from: [-1.4, TOWN_Y + 3.0, -60.4], to: [-1.4, TOWN_Y + 3.0, -62], look: [-8.6, TOWN_Y + 1.2, -69] } });
  orb('stalagnat', [8, TOWN_Y + 5, -72], 10, 'close', TOWN_Y + 5.4, { at: V(5.0, TOWN_Y + 2.4, -70.4), near: { p: [5.0, TOWN_Y, -70.4], r: 0.9 }, view: { from: [1.0, TOWN_Y + 3.4, -63.6], to: [1.0, TOWN_Y + 3.4, -65.4], look: [8, TOWN_Y + 4.6, -72] } });
  orb('kap', [1.6, TOWN_Y + 3.14, -88], 0.8, 'close', TOWN_Y + 3.4, { at: V(-0.8, TOWN_Y + 2.4, -88), near: { p: [-0.8, TOWN_Y, -88], r: 0.8 }, view: { from: [-1.8, TOWN_Y + 3.2, -86.0], to: [-1.8, TOWN_Y + 3.2, -86.8], look: [1.6, TOWN_Y + 3.2, -88] } });
  orb('siga', [-47.4, TOWN_Y + 3.4, -70.5], 12, 'close', TOWN_Y + 5.0, { at: V(-44.4, TOWN_Y + 2.4, -70.5), near: { p: [-44.4, TOWN_Y, -70.5], r: 0.9 }, view: { from: [-37, TOWN_Y + 3.4, -73.4], to: [-37, TOWN_Y + 3.4, -67.6], look: [-47.4, TOWN_Y + 3.2, -70.5] } });
  orb('speleolog', [-41, TOWN_Y + 1.0, -66], 2.4, 'close', TOWN_Y + 2.4, { at: V(-38.6, TOWN_Y + 2.4, -67.6), near: { p: [-38.6, TOWN_Y, -67.6], r: 0.8 }, view: { from: [-36.6, TOWN_Y + 2.0, -66.6], to: [-37.0, TOWN_Y + 2.0, -68.6], look: [-41, TOWN_Y + 1.1, -66] } });
  orb('sismis', [-42, TOWN_Y + 6.7, -74], 6, 'close', TOWN_Y + 4.4, { at: V(-42, TOWN_Y + 3.0, -72), near: { p: [-42, TOWN_Y, -72], r: 0.9 }, view: { from: [-40, TOWN_Y + 3.4, -66], to: [-43, TOWN_Y + 3.4, -66], look: [-42, TOWN_Y + 6.6, -74] } });
  orb('jezerce', [(POOL.x0 + POOL.x1) / 2, TOWN_Y + 0.1, (POOL.z0 + POOL.z1) / 2], 10, 'close', TOWN_Y + 1.6, { at: V(-6, TOWN_Y + 2.4, -105), swim: { p: [-6, TOWN_Y + 0.08, -105], r: 2.2 }, view: { from: [3.4, TOWN_Y + 3.4, -98.4], to: [3.4, TOWN_Y + 3.4, -100.4], look: [-6, TOWN_Y, -105] } });
  // the last: the cave itself, from its farthest chamber
  orb('pecina', [0, TOWN_Y + 4, -80], 70, 'combo', TOWN_Y + 3.0, {
    stage: 2, at: V(2, TOWN_Y + 3.0, -101), near: { p: [2, TOWN_Y, -101], r: 1.2 },
    view: { from: [8, TOWN_Y + 3.6, -97.6], to: [9, TOWN_Y + 4.6, -100], look: [-4, TOWN_Y + 3, -106] },
    wideView: { from: [-50, 30, 40], to: [50, 30, 40], look: [0, 12, -60], lookTo: [0, 12, -60] },
  });

  return k.finish({ start: V(30, TOWN_Y + 0.02, 56), fleur: V(0, TT + 18, -50), animals });
}
