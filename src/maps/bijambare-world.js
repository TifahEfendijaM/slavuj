// Bijambare (spring): a high plateau of meadows and spruce forest north of Sarajevo. In the north a grey limestone
// cliff, and in its foot the cave you can fly into: the entrance passage with the helmet rack, the great hall with its
// walkway, lamps, stalactites, stalagmites and a column, a passage west to the flowstone chamber with its bats and a
// caver, and a passage north to the farthest chamber with its little lake. South of the cliff, the plateau in spring:
// a small lake with reeds and water lilies, a brook from a spring with its trough and a log bridge, a log cabin and a
// picnic, free horses and hay, crocuses, snowdrops and violets, a clearing with butterflies, birds, a morel, an anthill.
import { town, THREE, PAT, V, G, PAL, dynMesh, gableRoofGeo, portalGeo, mat4 } from './townkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { beast, butterfly, moving } from '../fauna.js';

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

// where a tree was cut through: its rings, from the dark heart outwards, none of them quite round, and the cracks the wood gets as it dries. Flat, on y = 0, up to where the bark begins (0.61)
const CUTWOOD = (() => {
  const v = [], c = [], k = [], C = new THREE.Color(), n = 40, at = (i, r) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r * (1 + 0.035 * Math.sin(2 * a + 0.6) + 0.02 * Math.sin(5 * a + r * 9)) - 0.045 * (1 - r / 0.62), 0, Math.sin(a) * r * (1 - 0.03 * Math.sin(2 * a + 0.6)) + 0.03 * (1 - r / 0.62)]; };
  const put = (col, ...P) => { for (const p of P) { v.push(...p); C.set(col); c.push(C.r, C.g, C.b); C.multiplyScalar(0.72); k.push(C.r, C.g, C.b); } };
  const R = [0, 0.045, 0.06, 0.125, 0.143, 0.205, 0.222, 0.29, 0.308, 0.37, 0.39, 0.452, 0.47, 0.532, 0.549, 0.62];
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) {
    const wood = j < 5 ? '#d29a58' : j < 9 ? '#dfb06d' : '#ecc88b', col = j % 2 ? '#93602f' : wood, p = at(i, R[j]), q = at(i, R[j + 1]), r = at(i + 1, R[j + 1]), t = at(i + 1, R[j]);
    put(col, p, r, q); if (j) put(col, p, t, r);
  }
  for (const [a, r0, r1, w] of [[0.5, 0.03, 0.56, 0.022], [2.55, 0.05, 0.4, 0.015], [4.3, 0.08, 0.6, 0.026]]) { const x = Math.cos(a), z = Math.sin(a), m = r0 + (r1 - r0) * 0.6, y = 0.004; put('#5a381b', [x * r0, y, z * r0], [x * m - z * w, y, z * m + x * w], [x * m + z * w, y, z * m - x * w], [x * m + z * w, y, z * m - x * w], [x * m - z * w, y, z * m + x * w], [x * r1, y, z * r1]); }
  const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', v], ['tint', c], ['dark', k]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
})();
// its bark: long ridges side by side with dark furrows between them, wider towards the ground, where four roots leave it (turn: at which angles), and a rough edge on top
const BARK = (turn) => {
  const v = [], c = [], k = [], C = new THREE.Color(), n = 27, Y = [-0.03, 0.09, 0.24, 0.43, 0.6, 0.715], h = (q) => { const s = Math.sin(q * 91.7) * 43758.55; return s - Math.floor(s); };
  const foot = (a, y) => 0.1 * Math.max(0, 1 - y / 0.5) ** 2 + turn.reduce((s, t) => s + 0.17 * Math.max(0, Math.cos(a - t)) ** 14 * Math.max(0, 1 - y / 0.56) ** 1.6, 0);
  const at = (i, u, y, out) => { const a = (i + u + (h(i * 3.3 + Math.round(y * 20)) - 0.5) * 0.24) / n * Math.PI * 2, r = 0.632 + out * (0.8 + 0.5 * h(i * 1.9 + Math.round(y * 9))) + foot(a, y); return [Math.cos(a) * r, y + (y > 0.7 ? 0.035 * h(i * 5.1) - 0.01 : 0), Math.sin(a) * r]; };
  const put = (col, ...P) => { for (const p of P) { v.push(...p); C.set(col); c.push(C.r, C.g, C.b); C.multiplyScalar(0.6); k.push(C.r, C.g, C.b); } }, quad = (col, p, q, r, s) => put(col, p, q, r, p, r, s);
  for (let i = 0; i < n; i++) {
    const tone = ['#7a5330', '#6b4727', '#87603a', '#735033'][Math.floor(h(i * 7.7) * 4)];
    for (let j = 0; j < Y.length - 1; j++) {
      const [y, Yy] = [Y[j], Y[j + 1]], a = at(i, 0.1, y, 0.045), b = at(i, 0.74, y, 0.045), A2 = at(i, 0.1, Yy, 0.045), B2 = at(i, 0.74, Yy, 0.045), f = at(i, 0.86, y, 0), F = at(i, 0.86, Yy, 0), e = at(i + 1, 0.1, y, 0.045), E = at(i + 1, 0.1, Yy, 0.045);
      quad(tone, a, A2, B2, b); quad('#4a3019', b, B2, F, f); quad('#3f2814', f, F, E, e);
    }
    const y = Y[Y.length - 1], T = [at(i, 0.1, y, 0.045), at(i, 0.74, y, 0.045), at(i, 0.86, y, 0), at(i + 1, 0.1, y, 0.045)], I = (p) => { const l = 0.585 / Math.hypot(p[0], p[2]); return [p[0] * l, 0.69, p[2] * l]; };
    for (let j = 0; j < 3; j++) quad(j ? '#4a3019' : '#5d3f22', T[j], I(T[j]), I(T[j + 1]), T[j + 1]);
  }
  const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', v], ['tint', c], ['dark', k]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
};

// petals or leaves, n of them round a stalk: each is a blade through the given places [how far out, how high, half its width there], in metres
const petals = (n, way, turn = 0, round = Math.PI * 2) => {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = turn + i / n * round, c = Math.cos(a), s = Math.sin(a), at = ([r, y, w], k) => [c * r - s * w * k, y, s * r + c * w * k];
    for (let j = 0; j < way.length - 1; j++) {
      const A = at(way[j], 1), B = at(way[j], -1), C = at(way[j + 1], -1), D = at(way[j + 1], 1);
      if (way[j][2]) p.push(...A, ...B, ...C); if (way[j + 1][2]) p.push(...A, ...C, ...D);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
};
const CROCUS = petals(6, [[0.012, 0.08, 0.014], [0.078, 0.2, 0.056], [0.086, 0.29, 0.046], [0.058, 0.41, 0]]), STAMEN = petals(3, [[0, 0.18, 0.012], [0.022, 0.38, 0.018], [0.02, 0.43, 0]]);
const BLADES = petals(4, [[0.015, 0, 0.014], [0.09, 0.2, 0.018], [0.2, 0.27, 0]], 0.4);
const STALK = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0.2, 0), V(0.02, 0.35, 0), V(0.08, 0.4, 0), V(0.12, 0.37, 0)]), 7, 0.011, 4), BELL = petals(3, [[0.01, 0, 0.012], [0.06, -0.07, 0.05], [0.068, -0.14, 0.042], [0.036, -0.21, 0]], 0.5), SKIRT = petals(3, [[0.012, -0.04, 0.014], [0.028, -0.12, 0.024], [0.02, -0.15, 0]], 1.5), STRAPS = petals(3, [[0.015, 0, 0.024], [0.07, 0.18, 0.03], [0.17, 0.32, 0]], 0.9);
const VIOLET = petals(5, [[0.01, 0.01, 0.014], [0.055, 0.024, 0.04], [0.095, 0.01, 0.032], [0.112, 0, 0]]), HEARTS = petals(5, [[0.02, 0, 0.012], [0.11, 0.08, 0.075], [0.18, 0.07, 0.064], [0.25, 0.03, 0]], 0.3);
const lathe = (way, n) => new THREE.LatheGeometry(way.map(([r, y]) => new THREE.Vector2(r, y)), n);
const DRIP = lathe([[1.25, 0], [0.8, 0.07], [0.6, 0.22], [0.42, 0.29], [0.32, 0.47], [0.21, 0.55], [0.12, 0.82], [0, 1]], 8), DRIP2 = lathe([[1.25, 0], [0.7, 0.12], [0.36, 0.4], [0, 1]], 6), STEM = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true), PILLAR = lathe([[1.7, 0], [1.2, 0.35], [0.95, 1], [0.86, 1.7], [0.95, 2.1], [0.72, 2.7], [0.62, 3.9], [0.74, 4.4], [0.6, 5], [0.64, 6.4], [0.8, 7.1], [0.74, 7.7], [0.98, 8.8], [1.5, 9.6], [1.8, 10]], 12);
const MOREL_W = [[0.066, 0.13], [0.112, 0.145], [0.136, 0.185], [0.144, 0.23], [0.138, 0.28], [0.124, 0.33], [0.1, 0.38], [0.068, 0.425], [0, 0.46]], MOREL_D = lathe(MOREL_W.map(([r, y]) => [r * 0.9, 0.295 + (y - 0.295) * 0.94]), 9), MOREL = (() => {      // (the cap's skin, pressed in at a net of points, so that the dark cap within shows there: the honeycomb)
  const g = lathe(MOREL_W, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const c = Math.floor(i / 9) % 16, r = i % 9; if (r % 2 && (c + (r >> 1)) % 2) p.setXYZ(i, p.getX(i) * 0.62, p.getY(i), p.getZ(i) * 0.62); }
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
})(), MOREL_F = lathe([[0.075, 0], [0.058, 0.05], [0.055, 0.11], [0.066, 0.17]], 8);      // (a morel: its egg-shaped cap and its thick foot)
// flowstone down a wall, w along z and hanging from y = 0, the wall at x = 0: rounded folds side by side, each as long as it likes and drawn out to a point, light on the ribs and brown in the grooves
const FOLDS = (w, n, len) => {
  const p = [], c = [], dk = [], nu = n * 8, nv = 9, hi = new THREE.Color('#f3dcb0'), lo = new THREE.Color('#b07f48'), q = new THREE.Color();
  const at = (i, j) => { const f = Math.min(n - 1, Math.floor(i / 8)), s = Math.sin((i / 8 - f) * Math.PI), v = j / nv, L = len(f) * (0.8 + 0.2 * s ** 0.8); return [0.03 + (0.24 + 0.3 * s ** 0.7) * (1 - 0.9 * v ** 4) + 0.45 * (1 - v) ** 7, -v * L, (i / nu - 0.5) * w, s, v]; };
  const put = (a) => { p.push(a[0], a[1], a[2]); q.copy(lo).lerp(hi, a[3] * (0.72 + 0.28 * Math.sin(a[4] * 9 + a[2] * 1.3))); c.push(q.r, q.g, q.b); dk.push(q.r * 0.62, q.g * 0.56, q.b * 0.48); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1); for (const v of [a, b, d, b, e, d]) put(v); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['tint', c, 3], ['dark', dk, 3], ['uv', new Float32Array(p.length / 3 * 2), 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  g.computeVertexNormals(); return g;
};
const DROP = lathe([[0, -1], [0.52, -0.9], [0.88, -0.56], [1, -0.12], [0.84, 0.36], [0.46, 0.86], [0.16, 1.3], [0, 1.7]], 14);      // (a drop: round below, drawn out to where it hangs)
// n pointed strands in a ring: r from the middle, leaning out by t, each w wide, l long and d thick (hay combed down a stack, needles on an anthill)
const SPIKE = new THREE.ConeGeometry(1, 1, 4, 1, true), tips = (n, r, t, y, w, l, d, a0 = 0) => Array.from({ length: n }, (_, i) => SPIKE.clone().scale(w, l, d).translate(0, l / 2, 0).rotateX(t).translate(0, y, r).rotateY(a0 + (i / n) * Math.PI * 2));
const STACK = lathe([[0, 0], [2.2, 0], [2.32, 0.4], [2.1, 1.2], [1.55, 2.2], [0.95, 3.1], [0.4, 3.8], [0, 4.15]], 11), STRAW = mergeGeometries([...tips(9, 0.12, 2.3, 4.12, 0.26, 1.05, 0.07), ...tips(12, 0.72, 2.42, 3.4, 0.34, 1.25, 0.08, 0.3), ...tips(15, 1.33, 2.54, 2.5, 0.36, 1.25, 0.08), ...tips(18, 1.86, 2.68, 1.55, 0.36, 1.2, 0.08, 0.2)]);
const HEAP = lathe([[0, 0], [1.3, 0], [1.2, 0.12], [0.96, 0.42], [0.66, 0.78], [0.36, 1.06], [0.14, 1.2], [0, 1.23]], 13), NEEDLES = mergeGeometries([...tips(9, 0.1, 2.1, 1.2, 0.03, 0.34, 0.03), ...tips(13, 0.42, 2.25, 1.04, 0.032, 0.4, 0.03, 0.2), ...tips(17, 0.72, 2.3, 0.75, 0.034, 0.42, 0.03), ...tips(21, 1.0, 2.35, 0.42, 0.034, 0.4, 0.03, 0.1)]);
const MELT = (() => { const g = new THREE.SphereGeometry(1, 44, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.09 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a + 0.4) + 0.05 * Math.sin(9 * a); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();      // (snow that is melting: a ragged edge)
const DAISY = petals(9, [[0.02, 0.01, 0.014], [0.07, 0.02, 0.024], [0.115, 0.012, 0.018], [0.125, 0.01, 0]]);
const LILY = petals(9, [[0.03, 0.02, 0.04], [0.2, 0.07, 0.085], [0.31, 0.17, 0]]), LILY2 = petals(6, [[0.02, 0.04, 0.04], [0.12, 0.16, 0.075], [0.16, 0.3, 0]], 0.3), PAD = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, 0.2, 5.85);
const REED = petals(3, [[0.02, 0, 0.05], [0.07, 0.5, 0.055], [0.2, 0.86, 0.04], [0.34, 1, 0]]), FROND = petals(1, [[0.02, 0, 0.012], [0.1, 0.17, 0.014], ...Array.from({ length: 10 }, (_, i) => { const t = i / 10, r = 0.14 + t * 0.8, y = (q) => 1.62 * q * (1.08 - q) * 1.05, w = 0.17 * Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.8 * (1 - t * 0.45); return [[r, y(r), 0.012 + w * 0.12], [r + 0.052, y(r + 0.052) - w * 0.1, w]]; }).flat(), [0.98, 0.29 - 0.12, 0]]);

export function buildBijambareWorld(scene) {
  const k = town(scene, {
    seed: 1903, sun: [-0.3, 0.62, 0.72], water: [1, 0],
    light: { glow: [1.0, 0.94, 0.78], tint: [1.03, 1.0, 0.95] }, sky: ['#b2dcf0', '#7cb8de'],
  });
  const { A, box, rr, R, orb, people, smoke, tree, b } = k;
  const { WOOD_D, WOOD_W } = PAL;
  const keep = (n, fn) => { const q = b.nAdd; fn(); b.nAdd = q + n; };      // (each piece is shifted a hair by its number: whatever comes after these keeps the number, and the place, it had)
  const animals = [];
  k.bigTags('stijena', 'pecina', 'dvorana', 'jezero', 'proplanak');
  k.lateTags('lampa', 'stalaktit', 'stalagmit', 'kap', 'lopoc', 'safran', 'visibaba', 'ljubicica', 'leptir', 'smrcak');
  const ROCK = { tag: 'hills', col: '#b9b3a5', bleed: '#8d8778' };
  const MEADOW = { tag: 'hills', col: '#98bc5c', bleed: '#6e9238', pat: PAT.grass, ink: false };

  // ==================== THE PLATEAU ====================
  box(1500, 6, 1500, 0, TOWN_Y - 3, 0, MEADOW);      // (as far as the eye reaches: the land must not end while one looks)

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
  const crown = (x, y, z, s) => b.block(G.CONE8, new THREE.Matrix4().compose(V(x, y + 4.1 * s, z), new THREE.Quaternion(), V(2 * s, 5.6 * s, 2 * s)), { tag: 'hills' });      // (one cone to land on and not to fly through, for a whole fir)
  b.object(() => {
    for (let i = 0; i < 150; i++) {
      const x = rr(-56, 56), z = rr(MZ0 + 4, CLIFF_Z - 3), s = rr(0.8, 1.15), y = domeY(x, z);
      A(G.CYL, x, y + 1.2 * s, z, { tag: 'hills', col: WOOD_D[0], bleed: WOOD_D[1], solid: false }, 0, 0, 0, [0.2 * s, 2.4 * s, 0.2 * s]);
      for (const [ty, r, hh] of [[2.6, 1.8, 2.6], [4.2, 1.3, 2.2], [5.6, 0.7, 1.6]]) A(G.CONE8, x, y + ty * s, z, { tag: 'hills', col: i % 3 ? '#3f6e46' : '#4f7e4c', bleed: '#2a4a30', hull: true, solid: false, sway: 0.05 }, 0, 0, 0, [r * s, hh * s, r * s]);
      crown(x, y, z, s);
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
      A(G.ICO, x, TOWN_Y + s * 1.0, z, { ...MO, solid: false }, 0.6, 0, 0, [s * 1.3, s * 0.58, s * 1.1]);      // (over the top of the stone, which must not look through)
      keep(0, () => { for (let i = 0; i < 7; i++) { const a = i * 2.4 + s, q = 0.35 + (i % 3) * 0.24; A(G.ICO, x + Math.cos(a) * q * s * 1.05, TOWN_Y + s * (1.5 - q * q * 0.62), z + Math.sin(a) * q * s * 0.9, { ...MO, col: i % 2 ? '#74b048' : '#5c9a3a', solid: false }, i, 0, 0, [s * 0.3, s * 0.17, s * 0.27]); } });
    }
  });
  // the entrance ('ulaz'): a timber frame and an open gate at the mouth, a sign above
  b.object(() => {
    const UL = { tag: 'ulaz', col: '#7a5432', bleed: '#523418' };
    for (const x of [-2.75, 2.75]) box(0.3, 3.0, 0.3, x, TOWN_Y + 1.5, CLIFF_Z + 0.1, UL);
    box(5.8, 0.3, 0.3, 0, TOWN_Y + 3.15, CLIFF_Z + 0.1, UL);
    box(0.08, 2.2, 1.9, -2.5, TOWN_Y + 1.15, CLIFF_Z + 1.1, { ...UL, col: '#4a4e54', bleed: '#2c2f33' });      // (the gate leaf, swung open against the rock)
    box(2.8, 0.7, 0.12, 0, TOWN_Y + 5.6, CLIFF_Z + 0.68, { tag: 'ulaz', col: '#e8dcbc', bleed: '#c4b694' });
    keep(0, () => {      // what makes it a way into the rock: a ring of rough stones round the arch, and behind it the first steps in the dark (the bird flies through as before)
      for (let i = -2; i <= 12; i++) {
        const u = Math.max(0, Math.min(10, i)) / 10 * Math.PI, d = i < 0 ? -i : i > 10 ? i - 10 : 0, q = 0.5 + ((i + 5) * 7 % 4) * 0.07;
        A(G.ICO, -Math.cos(u) * 3.42, TOWN_Y + 1 + Math.sin(u) * 2.44 - d * 0.85, CLIFF_Z + 0.62, { tag: 'ulaz', col: i % 2 ? '#a39b8b' : '#8f8778', bleed: '#5f584c', hull: true, edge: 60 }, i, 0, i * 0.4, [q, q * 0.92, 0.5]);
      }
      A(portalGeo(5.98, 4.95, 5.72, 1, 1.9, 4.3), 0, TOWN_Y + 0.02, CLIFF_Z - 2.2, { tag: 'ulaz', col: '#453d34', bleed: '#211d18', solid: false });
      const up = (i) => [2.86 * Math.cos(i / 12 * Math.PI), TOWN_Y + 1.02 + 1.9 * Math.sin(i / 12 * Math.PI)], HARD = { tag: 'ulaz', wall: true };      // (solid piece by piece along its vault: as one piece its box would shut the way in for the cameras)
      for (let i = 0; i < 12; i++) { const [x, y] = up(i), [X, Y] = up(i + 1), l = Math.hypot(X - x, Y - y); b.block(G.BOX, mat4((x + X) / 2 + (Y - y) / l * 0.6, (y + Y) / 2 + (x - X) / l * 0.6, CLIFF_Z - 2.2, 0, 0, Math.atan2(Y - y, X - x), [l + 0.3, 1.2, 4.3]), HARD); }
      b.block(G.BOX, mat4(0, TOWN_Y + 3.96, CLIFF_Z - 2.2, 0, 0, 0, [5.98, 2, 4.3]), HARD);
      box(5.7, 0.03, 4.3, 0, TOWN_Y + 0.075, CLIFF_Z - 2.2, { tag: 'ulaz', col: '#5d5142', bleed: '#352e25', ink: false, solid: false });
      const BA = { tag: 'ulaz', col: '#3a2f28', bleed: '#1e1814', solid: false, jitter: 0.01 };      // a bat on the board
      for (const [i, s] of [[0, -1], [1, 1]]) A(small.BATWING[i], s * 0.33, TOWN_Y + 5.62, CLIFF_Z + 0.76, BA, 0, Math.PI / 2, 0, [0.58, 0.04, 0.36]);
      A(G.SPHERE, 0, TOWN_Y + 5.6, CLIFF_Z + 0.77, BA, 0, 0, 0, [0.08, 0.17, 0.04]); for (const s of [-1, 1]) A(G.CONE4, s * 0.045, TOWN_Y + 5.79, CLIFF_Z + 0.77, BA, 0, 0, 0, [0.035, 0.1, 0.03]);
    });
  });
  // the cave's own walls, floor and roof ('pecina'; the great hall is 'dvorana')
  b.object(() => {
    for (const o of OPEN) {
      const t = o.id === 'dvorana' ? 'dvorana' : 'pecina';
      const C = { tag: t, col: t === 'dvorana' ? '#c8b28a' : '#bfae8c', bleed: t === 'dvorana' ? '#937c56' : '#8c7a5a', solid: false };
      const cx = (o.x[0] + o.x[1]) / 2, cz = (o.z[0] + o.z[1]) / 2, w = o.x[1] - o.x[0], d = o.z[1] - o.z[0], h = o.c - TOWN_Y;
      box(w, 0.06, d, cx, TOWN_Y + 0.03, cz, { ...C, col: '#a8946e', bleed: '#7c6a48', pat: PAT.cobble, ps: 0.5, solid: true });
      box(w, 0.06, d, cx, o.c - 0.03, cz, C);
      // (where the next room begins, the wall has an opening with an arch, boulders round it)
      for (const [i, at, from, to, ax, al] of [[0, o.z[0] + 0.03, ...o.x, 'z', 'x'], [1, o.z[1] - 0.03, ...o.x, 'z', 'x'], [0, o.x[0] + 0.03, ...o.z, 'x', 'z'], [1, o.x[1] - 0.03, ...o.z, 'x', 'z']]) {
        if (o.id === 'ulaz' && ax === 'z' && i) continue;
        const n = OPEN.find((q) => q[ax][1 - i] === o[ax][i] && q[al][0] < to && q[al][1] > from), mid = (from + to) / 2;
        if (!n) { ax === 'z' ? box(to - from, h, 0.06, mid, TOWN_Y + h / 2, at, C) : box(0.06, h, to - from, at, TOWN_Y + h / 2, mid, C); continue; }
        const a = Math.max(from, n[al][0]) + 0.06, e = Math.min(to, n[al][1]) - 0.06, top = n.c - TOWN_Y - 0.1, side = top * 0.5;
        if (e - a > to - from - 0.2) continue;
        const wl = new THREE.Shape(); wl.moveTo(from, 0); wl.lineTo(a, 0); wl.lineTo(a, side); wl.absellipse((a + e) / 2, side, (e - a) / 2, top - side, Math.PI, 0, true); wl.lineTo(e, 0); wl.lineTo(to, 0); wl.lineTo(to, h); wl.lineTo(from, h); wl.closePath();
        const g = new THREE.ExtrudeGeometry(wl, { depth: 0.06, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.03); if (ax === 'x') g.rotateY(-Math.PI / 2);
        A(g, ax === 'z' ? 0 : at, TOWN_Y, ax === 'z' ? at : 0, { ...C, solid: true });
        for (let q = 0; q < 11; q++) {
          const u = q / 10 * Math.PI, rr2 = 0.42 + ((q * 7) % 5) * 0.09, p = (a + e) / 2 - Math.cos(u) * ((e - a) / 2 + rr2 * 0.75), y = Math.sin(u) * (top + rr2 * 0.7), s = i ? -1 : 1;
          A(G.ICO, ax === 'z' ? p : at + s * 0.05, TOWN_Y + Math.max(y, rr2 * 0.5), ax === 'z' ? at + s * 0.05 : p, { ...C, col: '#c4b390', hull: true, edge: 60, solid: true }, q, 0, 0, [ax === 'z' ? rr2 * 1.15 : 0.36, rr2 * 1.05, ax === 'z' ? 0.36 : rr2 * 1.15]);
        }
      }
    }
  });
  // the helmet rack ('kaciga') on the passage wall
  b.object(() => {
    box(0.36, 0.08, 2.4, -2.8, TOWN_Y + 1.3, -47, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    keep(3, () => { for (const z of [-47.8, -47, -46.2]) {      // a brim, a ridge, a lamp in front, the strap over the edge of the board
      const KA = { tag: 'kaciga', col: '#f2c12e', bleed: '#c49212' }, DK = { tag: 'kaciga', col: '#2e343c', bleed: '#1c2026', solid: false, jitter: 0.006 };
      A(G.HEMI, -2.73, TOWN_Y + 1.36, z, { ...KA, hull: true }, 0, 0, 0, [0.25, 0.27, 0.29]); A(G.CYL16, -2.7, TOWN_Y + 1.36, z, { ...KA, hull: true, edge: 40 }, 0, 0, 0, [0.3, 0.03, 0.32]);
      A(G.SPHERE, -2.73, TOWN_Y + 1.5, z, { ...KA, col: '#f8d65a', solid: false, ink: false }, 0, 0, 0, [0.24, 0.15, 0.05]);
      A(G.CYL12, -2.47, TOWN_Y + 1.5, z, { ...DK, edge: 40 }, 0, 0, Math.PI / 2, [0.075, 0.1, 0.075]); A(G.SPHERE, -2.425, TOWN_Y + 1.5, z, { tag: 'kaciga', col: '#fffbe0', bleed: '#f2d060', solid: false, ink: false }, 0, 0, 0, [0.03, 0.058, 0.058]);
      A(small.hose([[-0.1, 0.03, -0.2, 0.012], [0.01, 0.01, -0.19, 0.012], [0.03, -0.1, -0.15, 0.012], [0.03, -0.22, 0, 0.012], [0.03, -0.1, 0.15, 0.012], [0.01, 0.01, 0.19, 0.012], [-0.1, 0.03, 0.2, 0.012]], { n: 5 }), -2.61, TOWN_Y + 1.35, z, { ...DK, ink: false });
    } });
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
    const SK = { tag: 'stalaktit', col: '#e6dabf', bleed: '#a8946a', edge: 70, hull: true };
    stalaktit.forEach(([x, c, z, l], i) => {      // (each with two small ones beside it)
      const ry = rr(0, 3), r = 0.18 + l * 0.1;
      A(DRIP, x, c - 0.02, z, SK, ry, Math.PI, 0, [r, l, r]);
      for (const [u, q] of [[0.9, 0.5], [3.4, 0.32]]) A(DRIP2, x + Math.cos(i + u) * (r + 0.2), c - 0.02, z + Math.sin(i + u) * (r + 0.2), { ...SK, col: '#d8caa8', hull: q > 0.4 }, ry, Math.PI, 0, [r * 0.62, l * q, r * 0.62]);
    });
    A(DRIP, 1.6, TOWN_Y + 4.98, -88, SK, 0, Math.PI, 0, [0.24, 1.78, 0.24]);      // (the one with the drop)
  });
  const stalagmit = [[-10, -60, 1.6], [-7.6, -63, 2.6], [-11, -67, 1.2], [-6, -74, 1.9], [-10.4, -77, 2.8], [6, -59, 1.4], [11, -62, 2.2], [5.4, -66, 1.0], [11.4, -76, 1.8], [6.2, -78, 2.4], [5, -99, 1.4], [9, -104, 2.0], [3.4, -109, 1.2], [-11, -98, 1.1]];
  b.object(() => { for (const [x, z, h] of stalagmit) { const r = 0.32 + h * 0.13; A(DRIP, x, TOWN_Y + 0.05, z, { tag: 'stalagmit', col: '#dccfb2', bleed: '#a08c62', edge: 70, hull: true }, rr(0, 3), 0, 0, [r, h, r]); } });
  // the column ('stalagnat'): a stalactite and a stalagmite grown together
  b.object(() => {
    const SN = { tag: 'stalagnat', col: '#e6d8b8', bleed: '#b6a680' };
    A(PILLAR, 8, TOWN_Y, -72, { ...SN, edge: 70, hull: true });
  });
  // the drop ('kap') at the tip of the little stalactite in the north passage
  b.object(() => { A(DROP, 1.6, TOWN_Y + 5 - 1.88, -88, { tag: 'kap', col: '#bfe6f4', bleed: '#5aa6c8', hull: true, solid: false }, 0, 0, 0, [0.078, 0.085, 0.078]); });
  // the guide ('vodic') at the hall's mouth with his lamp
  people.push({ kind: 'sell', x: -3.4, y: TOWN_Y + 0.04, z: -60.4, ry: 0.35, tag: 'vodic', helmetTag: 'vodic', helmetCol: '#e8b830', helmetBleed: '#b08414', top: '#2f6f4a' });
  // the flowstone ('siga') curtains on the west chamber's wall
  b.object(() => {
    keep(15, () => {      // fold beside fold from the roof down, and what dripped off them: low domes grown into one another along the foot of the wall
      A(FOLDS(13.6, 13, (i) => 6.5 + Math.sin(i * 2.3) * 0.35), -47.96, TOWN_Y + 6.98, -70.4, { tag: 'siga', edge: 48, jitter: 0.015 }); A(FOLDS(13.2, 16, (i) => 3.4 + Math.sin(i * 1.9) * 0.9 + Math.sin(i * 0.7 + 1) * 0.5), -47.62, TOWN_Y + 6.98, -70.5, { tag: 'siga', edge: 48, jitter: 0.015 });
      for (let i = 0; i < 9; i++) A(G.HEMI, -47.8, TOWN_Y + 0.02, -76.2 + i * 1.45, { tag: 'siga', col: i % 2 ? '#e3c08a' : '#d2a870', bleed: '#94693a', hull: true }, 0, 0, 0, [0.95 + (i * 5 % 3) * 0.2, 0.55 + (i * 7 % 4) * 0.17, 1.05]);
    });
  });
  // the caver ('speleolog') with his rope, looking at the flowstone
  people.push({ kind: 'chat', x: -41, y: TOWN_Y + 0.04, z: -66, ry: -1.9, tag: 'speleolog', helmetTag: 'speleolog', helmetCol: '#d8362a', helmetBleed: '#96201a', top: '#e8862a', bottom: '#e8862a' });
  b.object(() => {      // his rope ('uze': no word's own) hangs from the roof and lies in a coil
    A(new THREE.TorusGeometry(0.34, 0.09, 6, 14), -39.6, TOWN_Y + 0.1, -64.4, { tag: 'uze', col: '#3f7fc8', bleed: '#275488' }, 0, Math.PI / 2);
    keep(0, () => { A(new THREE.TorusGeometry(0.31, 0.075, 6, 14), -39.6, TOWN_Y + 0.24, -64.4, { tag: 'uze', col: '#3f7fc8', bleed: '#275488' }, 0.5, Math.PI / 2); A(G.CYL, -39.9, TOWN_Y + 3.6, -64.5, { tag: 'uze', col: '#3f7fc8', bleed: '#275488', wall: true }, 0, 0, 0, [0.03, 6.8, 0.03]); });
  });
  // bats ('sismis') hanging from the west chamber's roof
  b.object(() => {
    [[-44, -74], [-43, -73.2], [-45.2, -72.6], [-38, -76], [-37.2, -75.4], [-40.6, -70]].forEach(([x, z], i) => A(beast('bat', { hang: true, open: i % 2 === 0 }), x, TOWN_Y + 7, z, { tag: 'sismis', orb: 'sismis', hull: true }, 0.7 + i * 2.1, 0, 0, 1.25));
  });
  // the little lake ('jezerce') in the farthest chamber
  b.object(() => {
    A(new THREE.CylinderGeometry(1, 1, 1, 32), (POOL.x0 + POOL.x1) / 2, TOWN_Y + 0.02, (POOL.z0 + POOL.z1) / 2, { tag: 'jezerce', col: '#5aa8b8', bleed: '#2e7484', pat: PAT.water, hatch: 0, water: true, ink: false }, 0, 0, 0, [5.3, 0.12, 6.3]);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; A(G.ICO0, (POOL.x0 + POOL.x1) / 2 + Math.cos(a) * 5.4, TOWN_Y + 0.12, (POOL.z0 + POOL.z1) / 2 + Math.sin(a) * 6.4, { tag: 'jezerce', col: '#cdbd98', bleed: '#9c8c68', solid: false }, a, 0, 0, [0.6, 0.18, 0.4]); }
  });
  // visitors waiting at the mouth with helmets
  people.push({ kind: 'chat', x: -4.6, y: TOWN_Y + 0.04, z: -33.4, ry: 2.6, tag: 'passerby', beanie: true, hatCol: '#f2c12e', top: '#3c70a8' });
  people.push({ kind: 'chat', x: -3.4, y: TOWN_Y + 0.04, z: -34.6, ry: -0.6, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#f2c12e', top: '#b8452c' });

  b.object(() => {      // the way from the mouth, trodden into the grass: round to the log bridge and over it to the cabin
    for (const way of [[[0, -39.2], [0, -34], [0.8, -24], [0.6, -12], [0, 0], [-1, 6], [-6, 11.5], [-14, 16], [-18.6, 21], [-20, 26.6]], [[-20, 33.4], [-21, 39], [-27, 45], [-37, 50], [-46, 58], [-52, 68], [-54.6, 74.6]]]) {
      const c = new THREE.CatmullRomCurve3(way.map(([x, z]) => V(x, 0, z))), n = Math.round(c.getLength() / 1.1), p = [], ix = [];
      for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), t = c.getTangentAt(i / n), w = 1.05 + Math.sin(i * 1.9) * 0.14 + (way[0][1] < -30 ? 0.7 * Math.max(0, 1 - i / 9) : 0); p.push(q.x - t.z * w, 0, q.z + t.x * w, q.x + t.z * w, 0, q.z - t.x * w); if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; g.computeVertexNormals(); }
      A(g, 0, TOWN_Y + 0.035, 0, { tag: 'town', col: '#d2c39c', bleed: '#a08f64', pat: PAT.cobble, ps: 0.4, solid: true, ink: false, hull: false });
    }
  });

  // ==================== THE LAKE, THE BROOK AND THE SPRING ====================
  A(new THREE.CylinderGeometry(1, 1, 1, 40), LAKE.x, TOWN_Y + 0.03, LAKE.z, { tag: 'jezero', col: '#5aa6c4', bleed: '#2e7494', pat: PAT.water, hatch: 0, water: true, ink: false }, 0, 0, 0, [LAKE.rx, 0.08, LAKE.rz]);
  A(new THREE.CylinderGeometry(1, 1, 1, 40), LAKE.x, TOWN_Y + 0.01, LAKE.z, { tag: 'hills', col: '#8a9a6a', bleed: '#5e6e44', solid: false, ink: false }, 0, 0, 0, [LAKE.rx + 1.2, 0.04, LAKE.rz + 1.2]);
  // water lilies ('lopoc')
  b.object(() => {
    for (const [ox, oz] of [[-8, -4], [-6.4, -2.6], [-9.4, -1.8], [-7.2, -6], [4, 5], [5.6, 6.2], [3, 7.2]]) {
      A(PAD, LAKE.x + ox, TOWN_Y + 0.09, LAKE.z + oz, { tag: 'lopoc', col: '#4e8e3a', bleed: '#326224', solid: false, edge: 40, hull: true }, rr(0, 3), 0, 0, [0.72, 0.03, 0.72]);
      if ((ox * 7 + oz) % 2 < 1) {      // (a flower: two rings of petals round a yellow heart)
        const F = { tag: 'lopoc', col: '#fdf6f4', bleed: '#e39ab4', solid: false, edge: 80, hull: false }, x = LAKE.x + ox + 0.08, z = LAKE.z + oz;
        A(LILY, x, TOWN_Y + 0.1, z, F, 0, 0, 0, 1.15); A(LILY2, x, TOWN_Y + 0.1, z, { ...F, ink: false }, 0, 0, 0, 1.15); A(G.SPHERE, x, TOWN_Y + 0.17, z, { ...F, col: '#f4c93a', bleed: '#c89416', ink: false }, 0, 0, 0, [0.08, 0.07, 0.08]);
      }
    }
  });
  // reeds ('trska') along the north shore
  b.object(() => {
    for (let i = 0; i < 70; i++) {
      const a = rr(Math.PI * 1.05, Math.PI * 1.75), r = rr(0.95, 1.08), x = LAKE.x + Math.cos(a) * LAKE.rx * r, z = LAKE.z + Math.sin(a) * LAKE.rz * r, h = rr(1.4, 2.2);
      const rx = rr(-0.1, 0.1), rz = rr(-0.1, 0.1), TR = { tag: 'trska', col: i % 2 ? '#8fb04a' : '#7da23e', bleed: '#56762a', solid: false, hull: false };      // (long leaves, and on every third a stalk with its brown head)
      A(REED, x, TOWN_Y, z, { ...TR, edge: 80, ink: i % 4 === 0, inkFade: i % 8 !== 0, sway: 0.05 }, i * 2.1, rx, rz, [1, h, 1]);
      if (i % 3 === 0) { A(G.CYL, x, TOWN_Y + h * 0.56, z, { ...TR, solid: true, inkFade: true }, 0, 0, 0, [0.035, h * 1.12, 0.035]); A(G.CYL12, x, TOWN_Y + h * 1.12 + 0.2, z, { ...TR, col: '#8a5a32', bleed: '#583418', edge: 40, hull: true }, 0, 0, 0, [0.09, 0.5, 0.09]); A(G.CONE8, x, TOWN_Y + h * 1.12 + 0.55, z, { ...TR, ink: false }, 0, 0, 0, [0.02, 0.24, 0.02]); }
    }
  });
  // the brook ('potok') across the meadow into the lake, its stones
  box(BROOK.x1 - BROOK.x0, 0.08, BROOK.w, (BROOK.x0 + BROOK.x1) / 2, TOWN_Y + 0.03, BROOK.z, { tag: 'potok', col: '#6ab2c8', bleed: '#3a82a0', pat: PAT.water, hatch: 0, water: true, ink: false });
  b.object(() => { for (let x = BROOK.x0 + 2; x < BROOK.x1; x += rr(2.4, 4)) for (const s of [-1, 1]) if (R() < 0.6) A(G.ICO0, x, TOWN_Y + 0.1, BROOK.z + s * (BROOK.w / 2 + 0.3), { tag: 'props', col: '#b4ae9e', bleed: '#868070', solid: false }, rr(0, 3), 0, 0, [rr(0.25, 0.45), 0.18, rr(0.2, 0.35)]); });
  // the spring ('izvor'): water out of a wooden pipe in a stone, into the trough ('korito')
  b.object(() => {
    for (const [dx, y, dz, s, q] of [[-2.4, 0.75, 0, 1.45, 0.4], [-3.3, 0.35, 1.1, 0.85, 1.9], [-2.9, 0.3, -1.4, 0.95, 3.1]]) A(G.ICO, BROOK.x0 + dx, TOWN_Y + y, BROOK.z + dz, { tag: 'izvor', col: '#b4ae9e', bleed: '#868070', hull: true, edge: 60 }, q, 0.2, 0, [s, s * 0.95, s * 1.1]);
    A(G.CYL, BROOK.x0 - 1.1, TOWN_Y + 1.3, BROOK.z, { tag: 'izvor', col: '#7a5432', bleed: '#523418' }, 0, 0, Math.PI / 2, [0.09, 1.2, 0.09]);
    keep(1, () => {      // a strong stream out of the pipe, with its rings in the trough, and what runs over the edge of the trough into the brook
      const WA = { tag: 'izvor', col: '#7ccbe6', bleed: '#3f93b8', solid: false, ink: false, shadow: false };
      A(G.CYL, BROOK.x0 - 0.47, TOWN_Y + 0.95, BROOK.z, { ...WA, hull: true, sway: 10.03 }, 0, 0, 0, [0.075, 0.72, 0.075]); A(G.SPHERE, BROOK.x0 - 0.47, TOWN_Y + 1.31, BROOK.z, { ...WA, hull: true }, 0, 0, 0, [0.085, 0.07, 0.085]);
      for (const [r, y, c] of [[0.42, 0.632, '#9adaf0'], [0.3, 0.645, '#e2f6fb'], [0.17, 0.66, '#7ccbe6']]) A(G.CYL16, BROOK.x0 - 0.47, TOWN_Y + y, BROOK.z, { ...WA, col: c }, 0, 0, 0, [r, 0.02, r]);
      box(0.05, 0.5, 0.5, BROOK.x0 + 0.03, TOWN_Y + 0.3, BROOK.z + 0.5, { ...WA, col: '#9adaf0' }); box(0.3, 0.05, 0.5, BROOK.x0 - 0.1, TOWN_Y + 0.535, BROOK.z + 0.5, { ...WA, col: '#9adaf0' });
      for (const [ox, oz, r] of [[0.2, 0.4, 0.13], [0.26, 0.66, 0.1], [0.16, 0.6, 0.12]]) A(G.HEMI, BROOK.x0 + ox, TOWN_Y + 0.06, BROOK.z + oz, { ...WA, col: '#f2fbfd' }, 0, 0, 0, [r, r * 0.7, r]);
    });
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
    for (const [cx, cz, s] of [[-44, 26.4, 1.1], [-40.6, 25.6, 0.95], [-46.4, 24.6, 1], [-42.4, 27.3, 0.7], [-45.6, 27.0, 0.6]]) for (let i = 0; i < 15; i++) {      // (the outer ones lean out, the inner ones still stand up)
      const up = i > 8, a = up ? i / 6 * Math.PI * 2 + 0.5 : i / 9 * Math.PI * 2;
      A(FROND, cx, TOWN_Y + 0.02, cz, { tag: 'paprat', col: up ? '#86bc50' : i % 2 ? '#5e9c3e' : '#6cac46', bleed: '#386c22', solid: false, edge: 80, hull: false, ink: i % 5 === 0 }, a, 0, 0, up ? [0.62 * s, 2.5 * s, 0.8 * s] : [1.25 * s, (1.5 + (i % 3) * 0.2) * s, 1.0 * s]);
    }
  });
  for (const [x, z] of [[-42, 20], [-50, 22], [-36, 36], [-56, 38]]) tree(x, TOWN_Y, z, 1.0, 'spruce', 'hills', '#3f6e46', '#2a4a30');

  // ==================== THE LOG CABIN AND THE PICNIC ====================
  // the log cabin ('brvnara')
  b.object(() => {
    const BR = { tag: 'brvnara', col: '#9a6c3e', bleed: '#6b4826' }, X = -56, Z = 70, W = 9, D = 7;
    box(W + 0.4, 0.6, D + 0.4, X, TOWN_Y + 0.3, Z, { tag: 'brvnara', col: '#a49c8c', bleed: '#6e6656', pat: PAT.blocks, ps: 0.7 });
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
  b.object(() => keep(1, () => {      // checked: light and dark red bands across each other on a pale cloth, a fringe at both ends
    const p = [], c = [], dk = [], q = new THREE.Color(), n = [13, 10], DE = { tag: 'deka', solid: false, ink: false, shadow: false };
    box(2.6, 0.04, 2.0, -34, TOWN_Y + 0.03, 80, { tag: 'deka', col: '#fbf3e2', bleed: '#d8cbb0' });
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) {      // (all its squares in one piece: laid on each other they would flicker)
      const [x0, x1, z0, z1] = [i / n[0] * 2.6 - 1.3, (i + 1) / n[0] * 2.6 - 1.3, j / n[1] * 2 - 1, (j + 1) / n[1] * 2 - 1]; p.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0);
      q.set(['#fdf6e6', '#e98d80', '#c4281e'][(i % 2) + (j % 2)]); for (let v = 0; v < 6; v++) { c.push(q.r, q.g, q.b); dk.push(q.r * 0.78, q.g * 0.7, q.b * 0.66); }
    }
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['tint', c, 3], ['dark', dk, 3], ['uv', new Float32Array(p.length / 3 * 2), 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.computeVertexNormals();
    A(g, -34, TOWN_Y + 0.066, 80, { ...DE, hull: false });
    for (let i = 0; i < 26; i++) for (const s of [-1, 1]) box(0.14, 0.02, 0.03, -34 + s * 1.36, TOWN_Y + 0.03, 79.03 + i * 0.0776, { ...DE, col: '#fbf3e2', bleed: '#d8cbb0' });
  }));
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
    A(new THREE.CylinderGeometry(1, 1, 1, 32), 0, TOWN_Y + 0.04, 110, { tag: 'proplanak', col: '#a8c862', bleed: '#7a9c3e', pat: PAT.grass, ink: false }, 0, 0, 0, [18, 0.08, 18]);
    const spot = [];
    for (let i = 0; i < 70; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 16; spot.push([Math.cos(a) * r, 110 + Math.sin(a) * r]); }
    for (let i = 0; i < 190; i++) {      // (buttercups, daisies, pinks and bellflowers, each on its stalk, in loose bunches of its own kind)
      const o = spot[i % 70], q = (i % 70) % 4, u = i >= 70 ? 0.55 + (i % 3) * 0.3 : 0, x = o[0] + Math.sin(i * 2.4) * u, z = o[1] + Math.cos(i * 2.4) * u, h = 0.24 + (i % 5) * 0.04, P = { tag: 'proplanak', solid: false, hull: false, edge: 80, ink: false };
      A(q === 1 ? DAISY : VIOLET, x, TOWN_Y + 0.06 + h, z, { ...P, col: ['#f6d42e', '#fdfcf6', '#e8709c', '#9a72d8'][q], bleed: ['#c8941a', '#a4b0c4', '#b03c68', '#64409c'][q], ink: i % 4 === 0, inkFade: i % 16 !== 0 }, i, 0.35, 0, q === 1 ? 1.7 : 1.6);
      A(G.ICO0, x, TOWN_Y + 0.075 + h, z, { ...P, col: q ? '#f4c42e' : '#d89a1c', bleed: '#b87e10' }, 0, 0, 0, [0.045, 0.03, 0.045]);
      if (i < 110) A(BLADES, x, TOWN_Y + 0.06, z, { ...P, col: '#6c9a3c', bleed: '#456c22' }, i, 0, 0, [1, 0.8, 1]); A(STEM, x, TOWN_Y + 0.06 + h / 2, z, { ...P, col: '#6c9a3c', bleed: '#456c22' }, 0, 0, 0, [0.012, h, 0.012]);
    }
  });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); scene.add(g);
    const col = ['#f2a42a', '#7ab0e8', '#f6e25a', '#e86a8a'][i];
    const wings = butterfly({ col, bleed: ['#c8721a', '#4a7cc0', '#d0a82a', '#b83c66'][i] }, 'leptir', g, 0.42);
    k.flyers.push({ g, wings, c: V(-2 + i * 1.6, TOWN_Y + 1.2 + (i % 2) * 0.4, 108 + (i % 3) * 1.4), rx: 3.4, rz: 2.8, ry: 0.4, speed: 0.7 + i * 0.12, phase: i * 1.4, flap: 14 });
  }
  // crocuses ('safran') on the meadow under the cliff, snowdrops ('visibaba') by the last patch of snow, violets ('ljubicica') by the cabin
  const bloom = (tag, col, bleed, extra) => ({ tag, col, bleed, solid: false, edge: 80, hull: false, ...extra });
  for (let i = 0; i < 40; i++) {
    const x = 28 + rr(-5, 5) * 0.62, z = -23 + rr(-4, 4) * 0.5, s = 1 + (i % 5) * 0.12;
    b.object(() => {
      A(BLADES, x, TOWN_Y, z, bloom('safran', '#6c9a3c', '#456c22', { ink: false }), i, 0, 0, s);
      A(CROCUS, x, TOWN_Y, z, bloom('safran', i % 4 ? '#a874d8' : '#c49ae8', i % 4 ? '#6c40a4' : '#8a5cc0', { ink: i % 2 === 0, inkFade: i % 8 !== 0 }), i * 0.7, ((i * 7) % 5 - 2) * 0.05, 0, s);
      A(STAMEN, x, TOWN_Y, z, bloom('safran', '#f2a02a', '#c06c10', { ink: false }), i, 0, 0, s);
      A(STEM, x, TOWN_Y + 0.05 * s, z, bloom('safran', '#ded0ee', '#a890c8', { ink: false }), 0, 0, 0, [0.014 * s, 0.1 * s, 0.014 * s]);
    });
  }
  keep(1, () => { for (const [x, z, ry, sx, sz] of [[-30, -26.4, 0.4, 5, 3.2], [-36.4, -25.4, 1.2, 1.3, 0.9], [-24.4, -24.3, 2.2, 1.0, 0.7]]) A(MELT, x, TOWN_Y + 0.02, z, { tag: 'props', col: '#f4f6fa', bleed: '#c2cede', edge: 60, hull: false }, ry, 0, 0, [sx, 0.1 + sx * 0.028, sz]); });
  for (let i = 0; i < 26; i++) {      // (in bunches of three)
    const u = rr(-5, 5), v = rr(-2, 2), q = (i / 3) | 0, x = -30 + ((q * 5) % 9 - 4) * 0.72 + u * 0.07, z = -20.9 + ((q * 7) % 4 - 1.5) * 0.62 + v * 0.13, s = 1.15 + (i % 4) * 0.12, ry = i * 2.2, tip = V(0.12 * s, 0.37 * s, 0).applyAxisAngle(V(0, 1, 0), ry);
    b.object(() => {
      A(STRAPS, x, TOWN_Y, z, bloom('visibaba', '#5e9a44', '#376826', { ink: i % 2 === 0, inkFade: i % 8 !== 0 }), ry + 2, 0, 0, s);
      A(STALK, x, TOWN_Y, z, bloom('visibaba', '#6aa04a', '#41742a', { ink: false }), ry, 0, 0, s);
      A(BELL, x + tip.x, TOWN_Y + tip.y, z + tip.z, bloom('visibaba', '#fbfcfa', '#8fa8c4', { inkFade: i % 4 !== 0 }), ry, 0, 0, s);
      A(SKIRT, x + tip.x, TOWN_Y + tip.y, z + tip.z, bloom('visibaba', '#dcebc4', '#6f9c48', { ink: false }), ry, 0, 0, s);
      A(G.ICO0, x + tip.x, TOWN_Y + tip.y + 0.012 * s, z + tip.z, bloom('visibaba', '#5e9a44', '#376826', { ink: false }), 0, 0, 0, [0.024 * s, 0.03 * s, 0.024 * s]);
    });
  }
  for (let i = 0; i < 30; i++) {
    const x = -46 + rr(-3, 3) * 0.72, z = 82 + rr(-2.4, 2.4) * 0.72, s = 1.35 + (i % 4) * 0.12, h = 0.2 + (i % 3) * 0.05, ry = Math.atan2(x + 48, z - 88) + Math.PI + ((i * 5) % 7 - 3) * 0.16;      // (they look towards the light)
    b.object(() => {
      A(HEARTS, x, TOWN_Y, z, bloom('ljubicica', i % 2 ? '#5f9a3e' : '#4f8a36', '#33621e', { ink: i % 2 === 0, inkFade: i % 6 !== 0 }), i, 0, 0, s);
      A(STEM, x, TOWN_Y + h * s / 2, z, bloom('ljubicica', '#6a9a40', '#4a7028', { ink: false }), 0, 0, 0, [0.01, h * s, 0.01]);
      A(VIOLET, x, TOWN_Y + h * s, z, bloom('ljubicica', i % 5 ? '#7560d0' : '#9a84e4', '#3f2e94', { ink: i % 2 === 0, inkFade: i % 8 !== 0 }), ry, 1.05, 0, s * 1.1);
      A(G.ICO0, x + Math.sin(ry) * 0.02, TOWN_Y + h * s + 0.018, z + Math.cos(ry) * 0.02, bloom('ljubicica', '#f6d44a', '#c8961a', { ink: false }), 0, 0, 0, 0.026);
    });
  }
  // the free horses ('konj') and their hay ('sijeno'), a fence with a tit ('sjenica') on a post
  for (const [x, z, ry] of [[62, 84, -1.9], [68, 90, -1.2], [56, 94, 2.2]]) animals.push({ kind: 'horse', tag: 'konj', x, y: TOWN_Y, z, ry, roam: 5 });
  b.object(() => keep(1, () => {      // (hay stacked round a pole, as in Travnik)
    const SJ = { tag: 'sijeno', col: '#e3bd4c', bleed: '#b89226', hull: true }, sz = [0.8, 0.66, 0.8];
    A(STACK, 74, TOWN_Y - 0.02, 76, { ...SJ, col: '#d3a637', bleed: '#9c7418' }, 0, 0, 0, sz); A(STRAW, 74, TOWN_Y, 76, { ...SJ, solid: false, shadow: false }, 0, 0, 0, sz);
    A(G.CYL12, 74, TOWN_Y + 2.95, 76, { tag: 'sijeno', col: WOOD_D[0], bleed: WOOD_D[1], hull: true }, 0, 0, 0, [0.05, 0.7, 0.05]);
  }));
  b.object(() => {
    for (let z = 66; z <= 106; z += 4) box(0.16, 1.3, 0.16, 46, TOWN_Y + 0.65, z, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    for (const y of [0.6, 1.1]) box(0.08, 0.12, 40, 46, TOWN_Y + y, 86, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], wall: true });
  });
  const bird = (kind, o, tag, x, y, z, ry, s) => { const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g); moving(kind, o, tag, g, s); k.birds.push({ g, ry, phase: x * 0.1 }); };
  bird('sparrow', { tit: true }, 'sjenica', 46, TOWN_Y + 1.3, 82, 1.2, 1.3);
  // a bare tree with the cuckoo ('kukavica') on its branch
  b.object(() => {
    const DT = { tag: 'props', col: '#6a5a4a', bleed: '#463a2e' };
    A(G.CYL, 20, TOWN_Y + 2.5, 100, DT, 0, 0, 0, [0.22, 5, 0.22]);
    for (const [ry, rz, y, l] of [[0, 0.9, 3.4, 2.4], [2.2, 0.8, 4.0, 2.0], [4.2, 1.0, 2.8, 1.8], [1.2, 0.5, 4.8, 1.6]]) A(G.CYL, 20 + Math.sin(ry) * Math.sin(rz) * l / 2, TOWN_Y + y + Math.cos(rz) * l / 2, 100 + Math.cos(ry) * Math.sin(rz) * l / 2, DT, ry, rz, 0, [0.07, l, 0.07]);
  });
  bird('cuckoo', {}, 'kukavica', 20, TOWN_Y + 3.4 + Math.cos(0.9) * 1.7 + 0.05, 100 + Math.sin(0.9) * 1.7, 2.6, 1.6);
  // the forest floor under the spruce: morels ('smrcak'), an anthill ('mravinjak'), a stump ('panj')
  for (const [x, z] of [[-84, 16], [-78, 4], [-90, 30], [-70, 48], [-96, 8]]) tree(x, TOWN_Y, z, 1.15, 'spruce', 'hills', '#3f6e46', '#2a4a30');
  b.object(() => {
    for (const [ox, oz, s] of [[0, 0, 1], [0.5, 0.3, 0.8], [-0.3, 0.5, 0.7]]) {
      A(MOREL_F, -81 + ox, TOWN_Y, 12 + oz, { tag: 'smrcak', col: '#efe6cc', bleed: '#c4b894', edge: 60 }, 0, 0, 0, s);
      A(MOREL, -81 + ox, TOWN_Y, 12 + oz, { tag: 'smrcak', col: '#b48c58', bleed: '#7c5a32', edge: 88 }, ox * 5, 0, 0.06, s); A(MOREL_D, -81 + ox, TOWN_Y, 12 + oz, { tag: 'smrcak', col: '#54391e', bleed: '#38240f', ink: false, solid: false }, ox * 5, 0, 0.06, s);
    }
  });
  b.object(() => keep(1, () => {      // (a heap of spruce needles with its ants)
    A(HEAP, -74, TOWN_Y - 0.02, 40, { tag: 'mravinjak', col: '#8a5c34', bleed: '#573618', hull: true }); A(NEEDLES, -74, TOWN_Y, 40, { tag: 'mravinjak', col: '#c89a5c', bleed: '#94672e', solid: false, shadow: false, ink: false });
    for (const [a, h] of [[0.1, 0.62], [0.55, 0.3], [-0.45, 0.42], [-0.15, 0.9], [0.95, 0.66], [-0.95, 0.72], [1.5, 0.36], [-1.5, 0.3], [2.6, 0.5], [3.6, 0.7], [1.2, 0], [-0.7, 0]]) {      // (up the slope, two on the ground)
      const r = h ? 1.3 - h * 0.82 : 1.75, up = h ? 0.86 : 0;
      b.push(mat4(-74 + Math.sin(a) * r, TOWN_Y + h + 0.05, 40 + Math.cos(a) * r, a + Math.PI + h, 0, 0, 1)); b.push(mat4(0, 0, 0, 0, -up, 0, 1));
      for (const [z, w] of [[-0.075, 0.05], [0, 0.03], [0.06, 0.036]]) A(G.ICO0, 0, 0.02, z, { tag: 'mravinjak', col: '#2a1d16', bleed: '#120b07', solid: false, shadow: false, edge: 80, hull: false, ink: false }, 0, 0, 0, [w * 0.8, w * 0.8, w * 1.2]);
      for (const z of [-0.03, 0.0, 0.03]) box(0.2, 0.012, 0.012, 0, 0.005, z, { tag: 'mravinjak', col: '#2a1d16', bleed: '#120b07', solid: false, shadow: false, ink: false }, z * 9);
      b.pop(); b.pop();
    }
  }));
  b.object(() => {
    A(G.CYL12, -66, TOWN_Y + 0.33, 10, { tag: 'panj', col: '#6a4a2a', bleed: '#46301a' }, 0, 0, 0, [0.6, 0.66, 0.6]);      // (its bark and its roots come at the end)
    A(CUTWOOD, -66, TOWN_Y + 0.7, 10, { tag: 'panj', ink: false });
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
  const FAR = [[-240, -120, 90, 50, 90], [240, -120, 90, 54, 90], [0, -260, 160, 60, 60], [-260, 120, 70, 36, 90], [260, 120, 70, 36, 90], [0, 290, 180, 40, 60]];
  k.hills(FAR, ['#7aa04e', '#557a32']);
  FAR.forEach(([hx, hz, rx, ry, rz], n) => b.object(() => {      // (woods on the side that looks to the plateau, in three bands)
    for (let i = 0; i < 30; i++) {
      const a = Math.atan2(-hz / rz, -hx / rx) + ((i * 0.618) % 1 - 0.5) * 2.5, q = [0.82, 0.55, 0.28][i % 3] + ((i * 0.37 + n * 0.2) % 1 - 0.5) * 0.14, x = hx + Math.cos(a) * q * rx, z = hz + Math.sin(a) * q * rz, s = 1.5 + (i % 4) * 0.25, y = -2.9 + ry * Math.sqrt(1 - q * q) - 1.7 * s;      // (deep enough for the flat faces of the hills)
      for (const [ty, r, hh] of [[2.6, 1.9, 3.4], [4.9, 1.2, 3.2]]) A(G.CONE8, x, y + ty * s, z, { tag: 'hills', col: i % 3 ? '#3f6e46' : '#4f7e4c', bleed: '#2a4a30', hull: true, solid: false }, i, 0, 0, [r * s, hh * s, r * s]);
      crown(x, y, z, s);
    }
  }));

  // the guide's group ('grupa': no word's own), listening. (The last ones in the list: everybody before them keeps the clothes he had)
  for (const [x, z, ry, woman, top, y] of [[-2.7, -57.4, Math.PI + 0.1, true, '#c2452f'], [-1.5, -57.0, Math.PI + 0.4, false, '#3c70a8', 0.15], [-0.9, -58.2, Math.PI + 0.8, true, '#8a5a9a', 0.15]]) people.push({ kind: 'chat', x, y: TOWN_Y + 0.04 + (y || 0), z, ry, tag: 'grupa', woman, scarfChoice: 'no', helmetTag: 'grupa', helmetCol: '#f2c12e', helmetBleed: '#c49212', top });
  // what the guide and the caver carry (bijambare.js gives it to them: nobody in people.js has it): a lantern, and a lamp for the helmet
  const lantern = new THREE.Group(), lamp = new THREE.Group();
  lantern.position.set(-3.4, TOWN_Y + 1, -60.4); lamp.position.set(-41, TOWN_Y + 1.9, -66);
  for (const [geo, c, d, y, s] of [[G.CYL12, '#3a3d42', '#1e2023', -0.13, [0.1, 0.03, 0.1]], [G.CYL12, '#ffe27a', '#e8a82a', -0.25, [0.085, 0.2, 0.085]], [G.CYL12, '#3a3d42', '#1e2023', -0.36, [0.11, 0.04, 0.11]], [G.CONE8, '#3a3d42', '#1e2023', -0.08, [0.09, 0.09, 0.09]]]) dynMesh(geo, 'vodic', c, d, lantern, 0, y, 0, s, 0.5);
  for (const [x, z] of [[0.085, 0], [-0.085, 0], [0, 0.085], [0, -0.085]]) dynMesh(G.BOX, 'vodic', '#3a3d42', '#1e2023', lantern, x, -0.25, z, [0.016, 0.22, 0.016], 0); dynMesh(new THREE.TorusGeometry(0.055, 0.01, 5, 12), 'vodic', '#3a3d42', '#1e2023', lantern, 0, -0.03, 0, 1, 0);
  dynMesh(G.CYL12, 'speleolog', '#2e343c', '#1c2026', lamp, 0, 0.12, 0.165, [0.05, 0.05, 0.05], 0.4).rotation.x = Math.PI / 2; dynMesh(G.SPHERE, 'speleolog', '#fffbe0', '#f2d060', lamp, 0, 0.12, 0.195, [0.042, 0.042, 0.022], 0);
  for (const g of [lantern, lamp]) g.position.set(0, 0, 0);

  // ==================== THE ORBS ====================
  // the first: the lake on the plateau
  orb('jezero', [LAKE.x, TOWN_Y, LAKE.z], 30, 'wide', TOWN_Y + 1.0, {
    stage: 0, at: V(LAKE.x - 4, TOWN_Y + 2.6, LAKE.z + 4), swim: { p: [LAKE.x - 4, TOWN_Y + 0.07, LAKE.z + 4], r: 3.0 },
    view: { from: [LAKE.x - 18, 8, LAKE.z + 26], to: [LAKE.x + 18, 8, LAKE.z + 26], look: [LAKE.x, TOWN_Y, LAKE.z] },
    wideView: { from: [LAKE.x - 30, 18, LAKE.z + 40], to: [LAKE.x + 30, 18, LAKE.z + 40], look: [LAKE.x, 2, LAKE.z - 10], lookTo: [LAKE.x, 2, LAKE.z - 10] },
  });
  orb('lopoc', [LAKE.x - 7.6, TOWN_Y + 0.1, LAKE.z - 3.6], 4, 'close', TOWN_Y + 0.6, { at: V(LAKE.x - 7.6, TOWN_Y + 2.2, LAKE.z - 0.4), swim: { p: [LAKE.x - 7.6, TOWN_Y + 0.07, LAKE.z - 0.4], r: 1.4 }, view: { from: [LAKE.x - 11, TOWN_Y + 3, LAKE.z + 3], to: [LAKE.x - 4, TOWN_Y + 3, LAKE.z + 3], look: [LAKE.x - 7.6, TOWN_Y + 0.1, LAKE.z - 3.6] } });
  orb('trska', [LAKE.x, TOWN_Y + 1, LAKE.z - LAKE.rz], 14, 'close', TOWN_Y + 2.6, { at: V(LAKE.x, TOWN_Y + 2.6, LAKE.z - LAKE.rz + 3), swim: { p: [LAKE.x, TOWN_Y + 0.07, LAKE.z - LAKE.rz + 3], r: 1.6 }, view: { from: [LAKE.x - 6, TOWN_Y + 3, LAKE.z - 2], to: [LAKE.x + 6, TOWN_Y + 3, LAKE.z - 2], look: [LAKE.x, TOWN_Y + 1, LAKE.z - LAKE.rz] } });
  orb('potok', [-20, TOWN_Y, BROOK.z], 30, 'combo', TOWN_Y + 0.6, { at: V(-6, TOWN_Y + 2.4, BROOK.z), swim: { p: [-6, TOWN_Y + 0.07, BROOK.z], r: 1.4 }, view: { from: [-30, 7, BROOK.z + 14], to: [-8, 7, BROOK.z + 14], look: [-18, TOWN_Y, BROOK.z] } });
  orb('izvor', [BROOK.x0 - 1.4, TOWN_Y + 1.1, BROOK.z], 3, 'close', TOWN_Y + 2.4, { at: V(BROOK.x0 - 2.0, TOWN_Y + 2.6, BROOK.z + 2.4), near: { p: [BROOK.x0 - 2.0, TOWN_Y, BROOK.z + 2.4], r: 0.9 }, view: { from: [-56.4, 5.2, 33.4], to: [-57.2, 4.8, 33.0], look: [-62.8, 2.9, 30.2] }, also: ['korito', 'potok'] });      // (down onto the end of the pipe: the water runs through the trough and away)
  orb('korito', [BROOK.x0 - 0.5, TOWN_Y + 0.4, BROOK.z], 3, 'close', TOWN_Y + 1.4, { at: V(BROOK.x0 + 0.8, TOWN_Y + 2.0, BROOK.z - 2.2), near: { p: [BROOK.x0 + 0.8, TOWN_Y, BROOK.z - 2.2], r: 0.9 }, view: { from: [BROOK.x0 + 2.6, TOWN_Y + 1.8, BROOK.z - 2.6], to: [BROOK.x0 + 2.0, TOWN_Y + 1.8, BROOK.z - 3.6], look: [BROOK.x0 - 0.5, TOWN_Y + 0.4, BROOK.z] }, also: ['izvor'] });
  orb('brvno', [-20, TOWN_Y + 0.32, BROOK.z], 6, 'close', TOWN_Y + 1.4, { at: V(-20, TOWN_Y + 2.4, BROOK.z), near: { p: [-20, TOWN_Y + 0.64, BROOK.z], r: 0.7 }, view: { from: [-27, 6.2, 35.4], to: [-26, 5.6, 35.8], look: [-20.2, 2.3, 30] }, also: ['potok'] });
  orb('paprat', [-43.6, TOWN_Y + 0.5, 25.6], 5, 'close', TOWN_Y + 1.6, { at: V(-43.6, TOWN_Y + 2.2, 28.0), near: { p: [-43.6, TOWN_Y, 27.6], r: 0.9 }, view: { from: [-47, TOWN_Y + 2.4, 28.4], to: [-40, TOWN_Y + 2.4, 28.4], look: [-43.6, TOWN_Y + 0.4, 25.4] } });
  orb('brvnara', [-56, TOWN_Y + 3, 70], 14, 'close', TOWN_Y + 7.8, { view: { from: [-66, 7, 88], to: [-46, 7, 88], look: [-56, TOWN_Y + 3, 70] } });
  orb('deka', [-34, TOWN_Y + 0.05, 80], 3.4, 'close', TOWN_Y + 0.8, { at: V(-34.6, TOWN_Y + 2.2, 82.6), near: { p: [-34.6, TOWN_Y, 82.6], r: 0.9 }, view: { from: [-37, TOWN_Y + 3.4, 83.4], to: [-34.4, TOWN_Y + 3.8, 84], look: [-34, TOWN_Y, 79.6] }, also: ['korpa'] });
  orb('korpa', [-33.4, TOWN_Y + 0.3, 80.3], 1.4, 'close', TOWN_Y + 1.2, { at: V(-32.0, TOWN_Y + 2.0, 79.2), near: { p: [-32.0, TOWN_Y, 79.2], r: 0.7 }, view: { from: [-31.0, TOWN_Y + 1.8, 78.4], to: [-31.6, TOWN_Y + 1.8, 77.8], look: [-33.4, TOWN_Y + 0.3, 80.3] } });
  orb('proplanak', [0, TOWN_Y, 110], 36, 'combo', TOWN_Y + 0.6, { at: V(0, TOWN_Y + 2.4, 110), near: { p: [0, TOWN_Y + 0.08, 110], r: 1.6 }, view: { from: [-20, 14, 140], to: [20, 14, 140], look: [0, TOWN_Y, 110] }, wideView: { from: [-30, 24, 150], to: [30, 24, 150], look: [0, 2, 104], lookTo: [0, 2, 104] } });
  orb('leptir', [0.4, TOWN_Y + 1.4, 109.4], 6, 'close', TOWN_Y + 2.0, { at: V(6.6, TOWN_Y + 2.2, 112), near: { p: [6.6, TOWN_Y + 0.08, 112], r: 0.9 }, view: { from: [4.4, TOWN_Y + 2.2, 114.6], to: [-2.8, TOWN_Y + 2.2, 114.6], look: [0.4, TOWN_Y + 1.35, 109.4] } });
  orb('safran', [28, TOWN_Y + 0.2, -24], 10, 'close', TOWN_Y + 0.8, { at: V(28, TOWN_Y + 2.2, -18.6), near: { p: [28, TOWN_Y, -18.6], r: 1.0 }, view: { from: [25.4, TOWN_Y + 1.3, -18.6], to: [30.6, TOWN_Y + 1.3, -18.6], look: [28, TOWN_Y + 0.2, -23] } });
  orb('visibaba', [-30, TOWN_Y + 0.3, -21.4], 8, 'close', TOWN_Y + 0.8, { at: V(-30, TOWN_Y + 2.2, -17.4), near: { p: [-30, TOWN_Y, -17.4], r: 1.0 }, view: { from: [-32.6, TOWN_Y + 1.0, -17.6], to: [-28.6, TOWN_Y + 1.0, -17.3], look: [-30.2, TOWN_Y + 0.3, -20.9] } });
  orb('ljubicica', [-46, TOWN_Y + 0.1, 82], 6, 'close', TOWN_Y + 0.8, { at: V(-46, TOWN_Y + 2.2, 85.6), near: { p: [-46, TOWN_Y, 85.6], r: 0.9 }, view: { from: [-47.8, TOWN_Y + 1.1, 86.0], to: [-44.0, TOWN_Y + 1.1, 86.0], look: [-46, TOWN_Y + 0.2, 82.2] } });
  orb('konj', [62, TOWN_Y + 1.4, 88], 16, 'close', TOWN_Y + 3.4, { at: V(54, TOWN_Y + 2.6, 78), near: { p: [54, TOWN_Y, 78], r: 1.2 }, view: { from: [56.5, 4.0, 76], to: [61.0, 3.8, 75.2], look: [62, TOWN_Y + 1.2, 87] } });
  orb('sijeno', [74, TOWN_Y + 0.8, 76], 4, 'close', TOWN_Y + 2.2, { at: V(74, TOWN_Y + 2.4, 72.6), near: { p: [74, TOWN_Y, 72.6], r: 0.9 }, view: { from: [70, TOWN_Y + 2.7, 68.7], to: [78, TOWN_Y + 2.7, 68.7], look: [74, TOWN_Y + 1.3, 76] } });
  orb('sjenica', [46, TOWN_Y + 1.5, 82], 1.2, 'close', TOWN_Y + 2.0, { at: V(44.2, TOWN_Y + 2.0, 82), near: { p: [44.2, TOWN_Y, 82], r: 0.7 }, view: { from: [43.2, TOWN_Y + 1.8, 80.6], to: [43.2, TOWN_Y + 1.8, 83.4], look: [46, TOWN_Y + 1.5, 82] } });
  orb('kukavica', [20.0, TOWN_Y + 4.7, 101.4], 1.6, 'close', TOWN_Y + 5.4, { at: V(18.2, TOWN_Y + 2.2, 103), near: { p: [18.2, TOWN_Y, 103], r: 0.9 }, view: { from: [23.2, TOWN_Y + 5.3, 100.4], to: [22.8, TOWN_Y + 5.2, 103.0], look: [20.0, TOWN_Y + 4.7, 101.4] } });
  orb('smrcak', [-81, TOWN_Y + 0.3, 12.2], 1.4, 'close', TOWN_Y + 1.0, { at: V(-81, TOWN_Y + 1.8, 14.2), near: { p: [-81, TOWN_Y, 14.2], r: 0.7 }, view: { from: [-80.2, TOWN_Y + 0.95, 10.0], to: [-79.0, TOWN_Y + 0.9, 10.9], look: [-81, TOWN_Y + 0.28, 12.2] } });
  orb('mravinjak', [-74, TOWN_Y + 0.4, 40], 2.4, 'close', TOWN_Y + 1.4, { at: V(-74, TOWN_Y + 2.0, 42.6), near: { p: [-74, TOWN_Y, 42.6], r: 0.8 }, view: { from: [-76.2, TOWN_Y + 1.9, 43.7], to: [-71.9, TOWN_Y + 1.8, 43.8], look: [-74, TOWN_Y + 0.48, 40] } });
  orb('panj', [-66, TOWN_Y + 0.4, 10], 1.6, 'close', TOWN_Y + 1.2, { at: V(-66, TOWN_Y + 2.0, 10), near: { p: [-66, TOWN_Y + 0.72, 10], r: 0.5 }, view: { from: [-68.6, TOWN_Y + 2.35, 12.4], to: [-68.2, TOWN_Y + 2.3, 12.8], look: [-66, TOWN_Y + 0.5, 10] } });

  orb('stijena', [0, TOWN_Y + 8, CLIFF_Z], 60, 'combo', TT, { at: V(-20, TOWN_Y + 2.4, -34), near: { p: [-20, TOWN_Y, -34], r: 1.4 }, view: { from: [-40, 12, 6], to: [40, 12, 6], look: [0, TOWN_Y + 7, CLIFF_Z] }, wideView: { from: [-60, 26, 30], to: [60, 26, 30], look: [0, 10, -50], lookTo: [0, 10, -50] } });
  orb('mahovina', [8.2, TOWN_Y + 1.2, -37.2], 3, 'close', TOWN_Y + 1.8, { at: V(8.4, TOWN_Y + 2.2, -34.4), near: { p: [8.4, TOWN_Y, -34.4], r: 0.9 }, view: { from: [5.4, TOWN_Y + 2.4, -33.0], to: [11.4, TOWN_Y + 2.4, -33.0], look: [8.2, TOWN_Y + 1.1, -37.2] } });
  orb('ulaz', [0, TOWN_Y + 2.6, CLIFF_Z], 7, 'close', TOWN_Y + 6.6, { at: V(0, TOWN_Y + 2.6, -36.4), near: { p: [0, TOWN_Y, -36.4], r: 1.2 }, view: { from: [3.2, 5.2, -27.5], to: [5.2, 5.0, -28.2], look: [0, 4.75, CLIFF_Z - 1] }, also: ['pecina'] });      // (with the cave behind it: an opening is seen by what it opens on)
  orb('kaciga', [-2.75, TOWN_Y + 1.45, -47], 2.4, 'close', TOWN_Y + 2.4, { at: V(-0.8, TOWN_Y + 2.2, -47), near: { p: [-0.8, TOWN_Y, -47], r: 0.8 }, view: { from: [0.8, 4.15, -44.6], to: [0.4, 3.98, -45.1], look: [-2.7, 3.42, -47] } });
  orb('vodic', [-3.4, TOWN_Y + 1.0, -60.4], 2.4, 'close', TOWN_Y + 2.4, { at: V(-1.2, TOWN_Y + 2.4, -61.4), near: { p: [-1.2, TOWN_Y + 0.15, -61.4], r: 0.8 }, view: { from: [-8.9, 4.4, -58.2], to: [-9.1, 4.1, -59.1], look: [-2.9, 3.15, -59.4] }, also: ['grupa'] });      // (a guide is known by those he leads)
  orb('dvorana', [0, TOWN_Y + 5, -68], 26, 'combo', TOWN_Y + 5.6, { at: V(0, TOWN_Y + 3.0, -64), near: { p: [0, TOWN_Y + 0.15, -64], r: 1.2 }, view: { from: [-1.4, TOWN_Y + 3.4, -57.4], to: [1.4, TOWN_Y + 4.2, -58.0], look: [0, TOWN_Y + 4, -74] }, wideView: { from: [-2.2, TOWN_Y + 4.6, -57.2], to: [2.2, TOWN_Y + 4.6, -57.2], look: [0, TOWN_Y + 4, -76], lookTo: [0, TOWN_Y + 4, -76] } });
  orb('ograda', [2.1, TOWN_Y + 0.8, -68], 10, 'close', TOWN_Y + 2.0, { at: V(0.4, TOWN_Y + 2.4, -70), near: { p: [0.4, TOWN_Y + 0.15, -70], r: 0.9 }, view: { from: [-1.2, TOWN_Y + 2.4, -62], to: [-1.0, TOWN_Y + 2.4, -63.6], look: [2.1, TOWN_Y + 0.8, -71] } });
  orb('lampa', [-2.1, TOWN_Y + 1.5, -68], 1.6, 'close', TOWN_Y + 2.2, { at: V(-0.6, TOWN_Y + 2.4, -66), near: { p: [-0.6, TOWN_Y + 0.15, -66], r: 0.8 }, view: { from: [0.8, TOWN_Y + 2.0, -64.8], to: [0.8, TOWN_Y + 2.0, -65.8], look: [-2.1, TOWN_Y + 1.5, -68] } });
  orb('stalaktit', [0, HALL_C - 1.5, -68], 20, 'close', HALL_C - 3.4, { at: V(-1.0, TOWN_Y + 3.0, -75), near: { p: [-1.0, TOWN_Y + 0.15, -75], r: 0.9 }, view: { from: [-1.6, TOWN_Y + 2.6, -58.6], to: [1.6, TOWN_Y + 2.6, -58.6], look: [0, HALL_C - 1, -70] } });
  orb('stalagmit', [-8.6, TOWN_Y + 1.2, -68], 14, 'close', TOWN_Y + 3.2, { at: V(-4.2, TOWN_Y + 2.4, -69), near: { p: [-4.2, TOWN_Y, -69], r: 0.9 }, view: { from: [-1.4, TOWN_Y + 3.0, -60.4], to: [-1.4, TOWN_Y + 3.0, -62], look: [-8.6, TOWN_Y + 1.2, -69] } });
  orb('stalagnat', [8, TOWN_Y + 5, -72], 10, 'close', TOWN_Y + 5.4, { at: V(5.0, TOWN_Y + 2.4, -70.4), near: { p: [5.0, TOWN_Y, -70.4], r: 0.9 }, view: { from: [-9.5, 6.8, -58.4], to: [-9, 7, -59], look: [8, 6.9, -72] } });      // (from the floor to the roof: grown together is the word)
  orb('kap', [1.6, TOWN_Y + 3.14, -88], 0.8, 'close', TOWN_Y + 3.4, { at: V(-0.8, TOWN_Y + 2.4, -88), near: { p: [-0.8, TOWN_Y, -88], r: 0.8 }, view: { from: [-1.8, TOWN_Y + 3.2, -86.0], to: [-1.8, TOWN_Y + 3.2, -86.8], look: [1.6, TOWN_Y + 3.2, -88] } });
  orb('siga', [-47.4, TOWN_Y + 3.4, -70.5], 12, 'close', TOWN_Y + 5.0, { at: V(-44.4, TOWN_Y + 2.4, -70.5), near: { p: [-44.4, TOWN_Y, -70.5], r: 0.9 }, view: { from: [-35.4, 5.6, -75], to: [-35.4, 5.4, -72], look: [-47.4, 5.1, -70.4] } });
  orb('speleolog', [-41, TOWN_Y + 1.0, -66], 2.4, 'close', TOWN_Y + 2.4, { at: V(-38.6, TOWN_Y + 2.4, -67.6), near: { p: [-38.6, TOWN_Y, -67.6], r: 0.8 }, view: { from: [-44.8, 4.2, -64.0], to: [-44.9, 3.9, -63.4], look: [-40.8, 3.2, -65.6] }, also: ['uze'] });
  orb('sismis', [-42, TOWN_Y + 6.7, -74], 6, 'close', TOWN_Y + 4.4, { at: V(-42, TOWN_Y + 3.0, -72), near: { p: [-42, TOWN_Y, -72], r: 0.9 }, view: { from: [-41.8, TOWN_Y + 5.0, -69.9], to: [-44.6, TOWN_Y + 5.0, -69.4], look: [-43.9, TOWN_Y + 6.5, -73.4] } });
  orb('jezerce', [(POOL.x0 + POOL.x1) / 2, TOWN_Y + 0.1, (POOL.z0 + POOL.z1) / 2], 10, 'close', TOWN_Y + 1.6, { at: V(-6, TOWN_Y + 2.4, -105), swim: { p: [-6, TOWN_Y + 0.08, -105], r: 2.2 }, view: { from: [3.4, TOWN_Y + 3.4, -98.4], to: [3.4, TOWN_Y + 3.4, -100.4], look: [-6, TOWN_Y, -105] } });
  // the last: the cave itself, down the passage into its great hall. It is opened in the farthest chamber
  orb('pecina', [0, TOWN_Y + 4, -80], 70, 'combo', TOWN_Y + 3.0, {
    stage: 2, at: V(2, TOWN_Y + 3.0, -101), near: { p: [2, TOWN_Y, -101], r: 1.2 },
    view: { from: [0, 5.2, -46.6], to: [-0.4, 5.15, -50.4], look: [0.4, 5.6, -70] }, also: ['grupa'],
    wideView: { from: [0, TOWN_Y + 1.8, -34.8], to: [0, TOWN_Y + 2.9, -52], look: [0, TOWN_Y + 2.3, -56], lookTo: [0, TOWN_Y + 3.6, -74] },      // (and once more from outside, in through the mouth)
  });

  // the stump ('panj') in its bark, with the roots it still holds on by
  b.object(() => {
    const turn = [0.62, 2.35, 3.9, 5.6], RT = { tag: 'panj', col: '#74502e', bleed: '#442c17', hull: true };
    A(BARK(turn), -66, TOWN_Y, 10, { tag: 'panj', solid: false, edge: 34, jitter: 0.008 }); b.block(G.CYL12, mat4(-66, TOWN_Y + 0.35, 10, 0, 0, 0, [0.66, 0.7, 0.66]), { tag: 'panj' });
    turn.forEach((a, i) => { const far = [1.42, 1.3, 1.36, 1.2][i], q = [0.16, -0.14, 0.12, -0.2][i]; A(small.hose([[0.52, 0.2, 0, 0.17], [0.76, 0.12, q * 0.2, 0.13], [far * 0.76, 0.045, q * 0.75, 0.088], [far, -0.02, q * 1.6, 0.045]], { n: 8, m: 3 }), -66, TOWN_Y, 10, RT, -a); });
  });

  return k.finish({ start: V(30, TOWN_Y + 0.02, 56), fleur: V(0, TT + 18, -50), animals, dress: { lantern, lamp } });
}
