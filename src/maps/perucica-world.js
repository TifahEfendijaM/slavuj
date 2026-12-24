// Perućica (autumn): Sutjeska National Park. The Sutjeska runs through the valley (east, +x); south of it the meadow
// of Tjentište with the great monument of 1943 and a campsite; north of it the primeval forest of golden beeches and
// dark firs, with its giants (the huge fir with its roots, the old beech with its bark and a dormouse in its hollow, a
// fallen giant), mushrooms, a bear and her cub, a stag, a wolf, a hedgehog; in the north-west the Skakavac waterfall
// leaps from a cliff into its pool and runs down a gorge to the river; a chamois on the cliff, an eagle overhead,
// fog in the valley, and far to the north-east Maglić with the first snow on its peak.
import { town, THREE, PAT, V, G, PAL, mat4 } from './townkit.js';
import { rng, paintGeo, washMat, addHull, tag } from '../paper.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { beast, moving, winging } from '../fauna.js';

// a flat patch on the ground with an uneven rim (a round one has sides and corners like a plate)
const patch = (r, n) => { const g = new THREE.CylinderGeometry(1, 1, 1, n), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), f = r + 0.045 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13 + 2); P.setXYZ(i, P.getX(i) * f, P.getY(i), P.getZ(i) * f); } return g; };
export const TOWN_Y = 2.0;
export const R0 = 54, R1 = 66;                  // the Sutjeska between these z
export const WY = TOWN_Y - 0.7;                 // its water
const CL = { x0: -124, x1: -56, z0: -112, z1: -70, top: TOWN_Y + 44 };      // the cliff block of the waterfall
export const FALL = { x: -90, z: -69.2 };
export const POOL = { x: -90, z: -62, r: 6 };
export const STREAM = { x: -90, z0: -57, z1: R0, w: 2.4 };
const BEECH = [['#e8b438', '#b07818'], ['#d8802c', '#9a4c14'], ['#c8642a', '#8a3a14'], ['#e6c45a', '#a88a22']];
const FIR = ['#2f5a3c', '#1c3a26'];

// ---- shapes with few faces, for what a forest has much of ----
const geoOf = (p, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g; };
const stick = (p, q, r) => { const a = V(...p), d = V(...q).sub(a), L = d.length(); return new THREE.Matrix4().compose(a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)), V(r, L, r)); };      // (a round stick from p to q)
const face = (g) => { const x = g.index ? g.toNonIndexed() : g, P = x.attributes.position, N = x.attributes.normal, p = []; for (let i = 0; i < P.count; i += 3) if (N.getY(i) > 0.9) for (let j = 0; j < 3; j++) p.push(P.getX(i + j), P.getY(i + j), P.getZ(i + j)); return geoOf(p); };      // (only the upper face of a flat shape)
const MAPLE1 = face(small.MAPLE), LEAF1 = face(small.LEAF);
const BALL = new THREE.SphereGeometry(1, 8, 6), ROD = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), TRUNK = new THREE.CylinderGeometry(0.66, 1, 1, 8, 1, true), POLE = new THREE.CylinderGeometry(0.25, 1, 1, 8, 1, true), ROOT = new THREE.CylinderGeometry(0.62, 1, 1, 7), CRAG = new THREE.CylinderGeometry(0.82, 1.08, 1, 6), CAP = new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2), FUNNEL = new THREE.LatheGeometry([[0.2, -0.5], [0.26, 0.0], [0.5, 0.26], [1, 0.46], [0.94, 0.5], [0.4, 0.4], [0, 0.34]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
const STONE0 = (() => { const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position, n = []; for (let i = 0; i < P.count; i++) n.push(P.getX(i), P.getY(i), P.getZ(i)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();      // (a rounded stone of twenty faces)
// a fir's skirt of branches (its hem ragged), and a fern (seven fronds arching out of one root, leaflet by leaflet, 1 long and about 0.5 high)
const SKIRT = (() => { const n = 14, p = [0, 0.5, 0], idx = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i % 2 ? 0.76 : 1; p.push(Math.sin(a) * r, i % 2 ? -0.32 : -0.5, Math.cos(a) * r); idx.push(0, 1 + i, 1 + (i + 1) % n); } return geoOf(p, idx); })();
const FERN = (() => {
  const p = [], rib = [], R5 = [0, 0.26, 0.48, 0.67, 0.84, 1], Y5 = [0, 0.32, 0.45, 0.47, 0.41, 0.28], W5 = [0.1, 0.19, 0.18, 0.14, 0.08];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898 + (i % 3) * 0.16, l = 0.84 + (i * 5 % 4) * 0.07, h = 0.86 + (i * 3 % 4) * 0.13, at = (r, y, w) => [Math.sin(a) * r * l + Math.cos(a) * w, y * h, Math.cos(a) * r * l - Math.sin(a) * w];
    for (let j = 0; j < 5; j++) { const A = at(R5[j], Y5[j], 0), B = at(R5[j + 1], Y5[j + 1], 0), m = (R5[j] + R5[j + 1]) / 2 + 0.09, y = (Y5[j] + Y5[j + 1]) / 2 - 0.05; p.push(...A, ...at(m, y, W5[j]), ...B, ...A, ...B, ...at(m, y, -W5[j])); if (j % 2 === 0) { const C = at(R5[j ? j : 0], Y5[j], 0), D = at(R5[Math.min(5, j + 2)], Y5[Math.min(5, j + 2)], 0); rib.push(...C, ...D, D[0], D[1] - 0.0006, D[2]); } }
  } const g = geoOf(p); g.userData.rib = geoOf(rib); return g; })();      // (rib: only the lines of its fronds, for the pencil drawing)
// a peak with ridges and gullies (radius 1, height 1, its foot at y = 0), and the snow lying on its top, ragged below
const [PEAK, SNOW] = (() => {
  const n = 18, m = 6, RG = [0.2, -0.16, 0.06, -0.2, 0.24, -0.1, 0.02, -0.18, 0.16, -0.12, 0.22, -0.2, 0.08, -0.06, 0.18, -0.22, 0.1, -0.14];
  const P = (j, i) => { const t = j / m, a = i / n * Math.PI * 2, r = t ** 0.88 * (1 + RG[i % n] * Math.min(1, t * 1.8)); return [Math.sin(a) * r, 1 - t + (t && t < 1 ? 0.028 * Math.sin(i * 2.3 + j * 1.7) : 0), Math.cos(a) * r]; };
  const sheet = (rows) => { const p = [], idx = []; rows.forEach((row) => row.forEach((v) => p.push(...v))); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, c = j * n + (i + 1) % n; idx.push(a, a + n, c, c, a + n, c + n); } return geoOf(p, idx); };
  const row = (j) => Array.from({ length: n }, (_, i) => P(j, i)), out = (v) => [v[0] * 1.035, v[1] + 0.006, v[2] * 1.035];
  const hem = Array.from({ length: n }, (_, i) => { const u = i % 2 ? 0.16 + (i * 5 % 4) * 0.07 : 0.72 + (i * 7 % 5) * 0.07, a = P(1, i), c = P(2, i); return a.map((x, k) => x + (c[k] - x) * u); });
  return [sheet(Array.from({ length: m + 1 }, (_, j) => row(j))), sheet([row(0), row(1), hem].map((r) => r.map(out)))];
})();
const frac = (x) => x - Math.floor(x), mix = (c, d, f) => '#' + new THREE.Color(c).lerp(new THREE.Color(d), f).getHexString();

export function buildPerucicaWorld(scene) {
  const k = town(scene, {
    seed: 1962, sun: [0.42, 0.5, 0.75], water: [1, 0],
    light: { glow: [1.0, 0.86, 0.6], tint: [1.06, 0.98, 0.88], shadow: [0.54, 0.5, 0.6] }, sky: ['#a8cce4', '#e8d2a8'],
  });
  const { A, box, rr, R, orb, people, b } = k;
  const trunks = [], Q = rng(77), q = (lo, hi) => lo + Q() * (hi - lo);      // (chance for what was added later: the forest itself keeps its places)
  // the trees of this forest, no two alike (each gets its shape from its place): beeches with grey trunks, boughs and a crown of clumps, firs with ragged skirts of branches
  const tree = (x, y, z, s = 1, kind = 'round', t = 'hills', c1 = '#d8802c', c2 = '#9a4c14', extra = {}) => b.object(() => {
    trunks.push([x, z, s]);
    const h = frac(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453), h2 = frac(h * 97.31), near = Math.abs(x) < 78 && z > -62 && z < 90, L = { tag: t, bleed: c2, hull: true, ...extra };
    if (kind === 'spruce') {
      const slim = 0.82 + h * 0.36, tall = 0.88 + h2 * 0.34, n = near ? 6 : 4, tone = h < 0.3 ? mix(c1, '#7a8f3a', 0.32) : h > 0.7 ? mix(c1, '#2c6470', 0.36) : c1;
      A(POLE, x, y + 4.36 * tall * s, z, { tag: t, col: '#5d4634', bleed: '#3b2b1f', hull: true, ...extra }, 0, 0, 0, [0.33 * s, 8.72 * tall * s, 0.33 * s]);      // (it runs up through all of them)
      for (let i = 0; i < n; i++) { const u = i / (n - 1), r = (2.5 - 1.8 * u) * slim * (1 + 0.09 * Math.sin(i * 2.4 + h * 6)); A(SKIRT, x, y + (2.3 + u * 5.7) * tall * s, z, { ...L, col: i % 2 ? tone : mix(tone, c2, 0.28), sway: 0.05 }, h * 6 + i * 0.7, (h - 0.5) * 0.09, (h2 - 0.5) * 0.09, [r * s, (near ? 2.7 - 0.8 * u : 3.4 - 1.2 * u) * tall * s, r * s]); }
      return;
    }
    const c0 = mix(c1, '#9c4a1a', h * 0.3), low = mix(c0, c2, 0.38), g = Math.cos(h * 6.28), f = Math.sin(h * 6.28);
    A(TRUNK, x, y + 2.1 * s, z, { tag: t, col: '#9a9184', bleed: '#5f574c', hull: true, ...extra }, 0, 0, 0, [0.32 * s, 4.2 * s, 0.32 * s]);
    if (near) for (const e of [1, -1]) b.add(ROD, stick([x, y + 2.5 * s, z], [x + g * e * 1.1 * s, y + (3.9 + e * 0.3) * s, z + f * e * 1.1 * s], 0.11 * s), { tag: t, col: '#9a9184', bleed: '#5f574c', hull: true, solid: false });
    for (const [ox, oy, oz, k0, c] of near ? [[-0.02, 0.06, 0, 0.8, c0], [0.48, -0.2, 0.16, 0.56, low], [-0.46, -0.1 - h2 * 0.14, 0.2, 0.55, low], [0.06, 0.4 + h2 * 0.12, -0.16, 0.56, c0]] : [[0, 0, 0, 0.94, c0], [0.4, -0.2, 0.2, 0.62, low]])
      A(near || k0 > 0.9 ? G.ICO : STONE0, x + (ox * g + oz * f) * 2.1 * s, y + (4.7 + oy * 1.9) * s, z + (oz * g - ox * f) * 2.1 * s, { ...L, col: c, sway: 0.12 }, h * 6, 0, 0, [2.1 * k0 * s, 1.75 * k0 * s, 2.1 * k0 * s]);
  });
  const { WOOD_D, WOOD_W } = PAL;
  const animals = [], leafEmitters = [];
  k.bigTags('prasuma', 'bukva', 'jela', 'planina', 'rijeka', 'magla');
  k.lateTags('lisce', 'vrganj', 'lisicarka', 'lisaj', 'markacija', 'snijeg', 'puh', 'jez');
  const FLOOR = { tag: 'hills', col: '#a89a5a', bleed: '#7c6c34', pat: PAT.grass, ink: false };
  const MEADOW = { tag: 'hills', col: '#a4b058', bleed: '#788434', pat: PAT.grass, ink: false };
  const STONE = { tag: 'hills', col: '#b4ae9e', bleed: '#868070' };

  // ==================== THE GROUND AND THE SUTJESKA ====================
  box(1500, 6, 750 + R0, 0, TOWN_Y - 3, R0 - (750 + R0) / 2, FLOOR);      // (as far as the eye reaches: the land must not end while one looks)
  box(1500, 6, 750 - R1, 0, TOWN_Y - 3, R1 + (750 - R1) / 2, MEADOW);
  box(1500, 2, R1 - R0 + 0.4, 0, TOWN_Y - 2.8, (R0 + R1) / 2, { tag: 'riverbank', col: '#4a6a58', bleed: '#2e4a3a', ink: false });
  box(1500, 0.12, R1 - R0 + 0.2, 0, WY - 0.06, (R0 + R1) / 2, { tag: 'rijeka', col: '#4aa6a0', bleed: '#2a7a74', pat: PAT.water, hatch: 0, water: true, ink: false });
  b.object(() => {      // the stony banks
    for (let x = -296; x < 296; x += rr(2.2, 4.4)) for (const z of [R0 + 0.3, R1 - 0.3]) A(STONE0, x, TOWN_Y - 0.55, z + rr(-0.3, 0.3), { tag: 'riverbank', col: '#c0b8a6', bleed: '#8e8674', hull: true }, rr(0, 3), 0, 0, [rr(0.7, 1.3), 0.6, rr(0.6, 1.0)]);
  });
  // a trout ('pastrmka') at the surface, circling in a slow pool
  {
    const g = new THREE.Group(); g.position.set(20, WY - 0.04, 60); scene.add(g);      // (olive back, a pink band along its side, red and dark spots)
    const SP = Array.from({ length: 18 }, (_, i) => { const z = -0.4 + frac(i * 0.618) * 0.8, t = 0.16 - z, w = 0.45 - (t < 0 ? -0.2 * t : t * (0.28 + 0.417 * t)), a = 0.3 + frac(i * 0.37) * 1.0, s = i % 2 ? 1 : -1; return [G.ICO0, mat4(s * Math.sin(a) * 0.3 * w, 0.02 + Math.cos(a) * 0.38 * w, z, 0, 0, 0, i % 3 ? 0.018 : 0.022), i % 3 ? '#3d3c28' : '#d8442e', i % 3 ? '#22210f' : '#9a2212', 1]; });
    const m = moving('river', { kind: 'salmon' }, 'pastrmka', g, 1.15); m.position.y = 0.08; m.rotation.z = 0.35;      // (a little on its side, so that one sees its spots)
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
    box(26, 0.2, 14, 0, TOWN_Y + 0.1, 120, { tag: 'town', col: '#d2cdc0', bleed: '#a6a194', pat: PAT.cobble, ps: 0.5 });
  });
  box(4, 0.08, 50, 0, TOWN_Y + 0.04, 92, { tag: 'town', col: '#cfc4a8', bleed: '#a89c7e', pat: PAT.cobble, ps: 0.4 });
  // the campsite: the tent ('sator'), the campfire ('vatra') in its ring of stones, the pot ('lonac') over it
  b.object(() => {
    b.push(mat4(60, TOWN_Y, 96, -0.5));      // (its open end, at +z, looks towards the fire: the flaps folded back, dark inside, ropes to their pegs)
    const TT = { tag: 'sator', col: '#ee7f2c', bleed: '#b34d12', twoSided: true }, TD = { tag: 'sator', col: '#c65f1c', bleed: '#8a3c0c', solid: false }, H = 1.95, W = 1.5, Z = 1.75, tri = (p) => geoOf(p);
    for (const s of [-1, 1]) {
      A(tri(s < 0 ? [-W, 0, -Z, -W, 0, Z, 0, H, Z, -W, 0, -Z, 0, H, Z, 0, H, -Z] : [W, 0, Z, W, 0, -Z, 0, H, -Z, W, 0, Z, 0, H, -Z, 0, H, Z]), 0, 0, 0, TT);
      A(tri(s < 0 ? [-W, 0, Z, -0.95, 0, Z + 0.5, 0, H, Z] : [0.95, 0, Z + 0.5, W, 0, Z, 0, H, Z]), 0, 0, 0, { ...TT, col: '#f49a48', solid: false });      // (a flap)
      for (const z of [-0.6, 0.6]) b.add(G.BOX, stick([s * W * 0.99, 0.03, z], [s * 0.02, H * 0.99, z], 0.035).multiply(mat4(s * 0.6, 0, 0)), TD);      // (seams)
      for (const z of [-1, 1]) { b.add(ROD, stick([s * 0.03, H - 0.05, z * Z], [s * 1.5, 0.02, z * (Z + 1.1)], 0.014), { tag: 'sator', col: '#8d8574', bleed: '#5e5848', solid: false }); b.add(ROD, stick([s * 1.46, 0.2, z * (Z + 1.06)], [s * 1.54, 0, z * (Z + 1.14)], 0.03), { tag: 'sator', col: '#5a5e64', bleed: '#383b40', solid: false, hull: true }); }
    }
    A(tri([-W * 0.97, 0, -Z + 0.02, 0, H * 0.985, -Z + 0.02, W * 0.97, 0, -Z + 0.02]), 0, 0, 0, { ...TT, col: '#d86c20' }); A(tri([-W * 0.9, 0.04, Z - 0.5, W * 0.9, 0.04, Z - 0.5, 0, H * 0.9, Z - 0.5]), 0, 0, 0, { tag: 'sator', col: '#4a2c1c', bleed: '#2a170d', twoSided: true });
    for (const z of [-1, 1]) A(G.CYL, 0, H / 2 + 0.06, z * (Z + 0.03), { tag: 'sator', col: '#6b7078', bleed: '#43474d', solid: false }, 0, 0, 0, [0.035, H + 0.12, 0.035]);
    box(2.7, 0.05, 1.0, 0, 0.03, Z + 0.1, { tag: 'sator', col: '#7f8a55', bleed: '#525c30', solid: false });      // (the ground sheet)
    b.pop();
  });
  b.object(() => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; A(G.ICO0, 56 + Math.cos(a) * 0.8, TOWN_Y + 0.12, 101 + Math.sin(a) * 0.8, { tag: 'props', col: '#b4ae9e', bleed: '#868070' }, a, 0, 0, [0.24, 0.16, 0.2]); } });
  b.object(() => {
    for (const a of [0.3, 1.9, 3.6]) A(G.CYL, 56 + Math.cos(a) * 0.2, TOWN_Y + 0.16, 101 + Math.sin(a) * 0.2, { tag: 'vatra', col: '#6a4a2a', bleed: '#46301a' }, a, 0, Math.PI / 2 - 0.3, [0.06, 0.8, 0.06]);
    for (const [x, z, r, h, c, d] of [[0, 0, 0.27, 0.72, '#f59a26', '#dd4a16'], [0.2, 0.08, 0.17, 0.5, '#ee6d1e', '#c23a10'], [-0.19, 0.1, 0.16, 0.44, '#f08322', '#cc4412'], [0.03, -0.2, 0.16, 0.5, '#ee6d1e', '#c23a10'], [0.02, 0.14, 0.13, 0.42, '#ffdf7a', '#f6b02e']]) A(G.CONE8, 56 + x, TOWN_Y + 0.12 + h / 2, 101 + z, { tag: 'vatra', col: c, bleed: d, solid: false, ink: false, hull: r > 0.14, sway: 0.2 }, 0, z * 0.5, -x * 0.5, [r, h, r]);      // (tongues of flame round a bright heart)
  });
  b.object(() => {
    for (const a of [0, 2.1, 4.2]) A(G.CYL, 56 + Math.cos(a) * 0.55, TOWN_Y + 0.75, 101 + Math.sin(a) * 0.55, { tag: 'props', col: '#6a5a4a', bleed: '#463a2e' }, -a, 0, 0.36, [0.04, 1.6, 0.04]);
    A(G.CYL16, 56, TOWN_Y + 0.98, 101, { tag: 'lonac', col: '#2a2a2c', bleed: '#141416' }, 0, 0, 0, [0.26, 0.3, 0.26]);
    box(0.02, 0.24, 0.02, 56, TOWN_Y + 1.45, 101, { tag: 'lonac', col: '#5a5e64', bleed: '#383b40', solid: false }); A(new THREE.TorusGeometry(0.25, 0.014, 5, 10, Math.PI), 56, TOWN_Y + 1.1, 101, { tag: 'lonac', col: '#5a5e64', bleed: '#383b40', solid: false, ink: false }, 0.5); A(G.CYL16, 56, TOWN_Y + 1.14, 101, { tag: 'lonac', col: '#46484c', bleed: '#26272a', solid: false }, 0, 0, 0, [0.285, 0.05, 0.285]);
  });
  k.smoke.push(V(56, TOWN_Y + 1.6, 101));
  people.push({ kind: 'chat', x: 58.6, y: TOWN_Y + 0.04, z: 102.6, ry: -2.2, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#3a6a9a', top: '#8a4a3a' });

  // ==================== THE TRAIL, THE RANGER AND THE HIKER ====================
  box(3, 0.08, 64, -30, TOWN_Y + 0.04, 18, { tag: 'town', col: '#b8a47e', bleed: '#8c7a56', pat: PAT.cobble, ps: 0.4 });
  // the signpost ('putokaz') at the north end of the bridge, the walking stick ('stap') leaning on it
  b.object(() => {
    const PU = { tag: 'putokaz', col: '#9a6c3e', bleed: '#6b4826' };
    box(0.2, 2.8, 0.2, -26.4, TOWN_Y + 1.4, 46, PU);
    A(G.CONE4, -26.4, TOWN_Y + 2.9, 46, PU, Math.PI / 4, 0, 0, [0.17, 0.2, 0.17]);
    for (const [y, w, ry, s] of [[2.4, 1.7, 0.3, 1], [1.9, 1.5, -0.4, -1]]) {      // (each board starts at the post and ends in its point; the way is written on it)
      const BD = { ...PU, col: '#efdfae', bleed: '#b99f62' };
      b.push(mat4(-26.4, TOWN_Y + y, 46, ry)); box(w, 0.36, 0.08, s * w / 2, 0, 0, BD); A(G.CONE4, s * (w + 0.14), 0, 0, BD, 0, 0, -s * Math.PI / 2, [0.2, 0.3, 0.056]);
      for (const [x, v, l] of [[0.52, 0.07, 0.7], [0.36, -0.07, 0.42]]) for (const f of [-1, 1]) box(l * w * 0.6, 0.05, 0.02, s * w * x, v, f * 0.045, { ...PU, col: '#6b4326', bleed: '#452a16', solid: false, ink: false });
      b.pop();
    }
  });
  b.object(() => {      // (its foot on the ground, its head against the post; a knob, a strap, a metal tip)
    const f = [-25.94, TOWN_Y, 46.62], t = [-26.26, TOWN_Y + 1.5, 46.12], at = (u) => f.map((x, i) => x + (t[i] - x) * u), SA = { tag: 'stap', col: '#8d5f36', bleed: '#553517' };
    b.add(G.CYL, stick(at(0.05), at(1), 0.042), SA); b.add(G.CYL, stick(at(0), at(0.07), 0.028), { ...SA, col: '#8b9096', bleed: '#5b6066' }); A(G.ICO, ...at(1.02), { ...SA, col: '#6f4522', hull: true }, 0, 0, 0, 0.075);
    for (const u of [0.72, 0.76, 0.86]) b.add(G.CYL, stick(at(u), at(u + 0.018), 0.05), { ...SA, col: '#c8432c', bleed: '#8a2414', solid: false, ink: false });
    A(new THREE.TorusGeometry(0.11, 0.013, 4, 10), at(0.86)[0] + 0.02, at(0.86)[1] - 0.1, at(0.86)[2] + 0.08, { ...SA, col: '#c8432c', bleed: '#8a2414', solid: false, ink: false }, 0.6);
  });
  people.push({ kind: 'chat', x: -25.4, y: TOWN_Y + 0.04, z: 43.6, ry: 2.8, tag: 'cuvar', beanie: true, hatCol: '#3a4a2a', top: '#4a6a3a', bottom: '#41562f' });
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
    A(new THREE.CylinderGeometry(0.08, 1, 1, 12), GF[0], TOWN_Y + 18.7, GF[1], { tag: 'deblo', col: '#6a5040', bleed: '#46342a', pat: PAT.planks, ps: 6 }, 0, 0, 0, [1.95, 37.4, 1.95]);
    A(G.CONE8, GF[0], TOWN_Y + 1.2, GF[1], { tag: 'deblo', col: '#6a5040', bleed: '#46342a' }, 0, 0, 0, [2.6, 2.4, 2.6]);
  });
  b.object(() => { for (let i = 0; i < 10; i++) { const u = i / 9, r = (7.2 - 6.2 * u ** 0.85) * (1 + 0.08 * Math.sin(i * 2.4)); A(SKIRT, GF[0], TOWN_Y + 13.6 + u * 22.4, GF[1], { tag: 'jela', col: i % 2 ? FIR[0] : mix(FIR[0], FIR[1], 0.35), bleed: FIR[1], hull: true, sway: 0.03 }, i * 0.9, 0.03 * Math.sin(i * 1.7), 0.03 * Math.cos(i * 2.1), [r, 6.2 - 3 * u, r]); } });
  b.object(() => {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + 0.3, l = rr(2.6, 3.6), KO = { tag: 'korijen', col: i % 2 ? '#7a5a42' : '#6c4e39', bleed: '#3e2a1c', hull: true };
      // each comes out of the trunk high up, bends to the ground, winds along it and forks
      const at = (r, w, y) => [GF[0] + Math.cos(a + w) * r, TOWN_Y + y, GF[1] + Math.sin(a + w) * r], w = i % 2 ? 0.16 : -0.14, P0 = at(1.55, 0, 1.75), P1 = at(2.5, 0, 0.62), P2 = at(2.4 + l * 0.42, w * 0.6, 0.24), P3 = at(2.3 + l * 0.85, w * 1.5, 0.08), P4 = at(2.3 + l * 0.8, -w * 0.9, 0.06), P5 = at(2.5 + l * 1.15, w * 1.2, -0.1);
      for (const [p, e, r] of [[P0, P1, 0.52], [P1, P2, 0.36], [P2, P3, 0.25], [P2, P4, 0.19], [P3, P5, 0.16]]) b.add(ROOT, stick(p, e, r), KO);
      for (const [p, r] of [[P1, 0.36], [P2, 0.245]]) A(STONE0, ...p, { ...KO, hull: false, ink: false, solid: false }, 0, 0, 0, r);
    }
  });
  // the old beech: its furrowed bark ('kora'), a dormouse ('puh') looking out of a hollow
  const OB = [16, -8];
  b.object(() => {
    A(G.CYL12, OB[0], TOWN_Y + 9, OB[1], { tag: 'kora', col: '#9a968c', bleed: '#6a665e' }, 0, 0, 0, [1.4, 18, 1.4]);
    for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), y = rr(0.6, 12); A(G.BOX, OB[0] + Math.cos(a) * 1.38, TOWN_Y + y, OB[1] + Math.sin(a) * 1.38, { tag: 'kora', col: '#6d685f', bleed: '#443f38', solid: false }, -a, 0, 0, [0.08, rr(0.8, 2.2), 0.14]); }
    for (let i = 0; i < 24; i++) { const a = i * 2.4, y = 1.0 + frac(i * 0.618) * 6.4; A(G.BOX, OB[0] + Math.cos(a) * 1.385, TOWN_Y + y, OB[1] + Math.sin(a) * 1.385, { tag: 'kora', col: i % 3 ? '#b3aea3' : '#7d8a5c', bleed: i % 3 ? '#7f7a70' : '#525c36', solid: false, ink: false }, -a, (i % 5 - 2) * 0.12, 0, [0.05, 0.3 + (i % 4) * 0.16, 0.24 + (i % 3) * 0.12]); }      // (plates of it, and moss between them)
  });
  b.object(() => {
    for (const [ox, oy, oz, s, c] of [[0, 20.6, 0, 5.6, 0], [-4.8, 17.6, 1.6, 4.0, 1], [4.6, 18.4, -1.4, 4.1, 2], [0.8, 17.2, 4.4, 3.7, 1], [-0.6, 18.4, -4.8, 3.8, 2], [-2.4, 24.0, -0.8, 3.6, 0], [2.6, 23.4, 1.6, 3.5, 3], [5.8, 15.6, 2.8, 2.6, 1], [-5.6, 15.0, -2.8, 2.5, 2]]) A(G.ICO, OB[0] + ox, TOWN_Y + oy, OB[1] + oz, { tag: 'bukva', col: [BEECH[1][0], '#c8702a', '#e09a3a', '#d07a28'][c], bleed: BEECH[1][1], hull: true, sway: 0.08 }, ox, 0, 0, [s, s * 0.74, s]);
    for (const [y, x, z, h] of [[9.4, -5.0, 1.6, 16.6], [10.6, 4.8, -1.4, 17.4], [11.8, 0.8, 4.2, 16.4], [8.6, 5.6, 2.8, 14.8], [9.0, -5.4, -2.8, 14.2], [12.4, -0.6, -4.4, 17.4]]) b.add(TRUNK, stick([OB[0] + x * 0.12, TOWN_Y + y, OB[1] + z * 0.12], [OB[0] + x, TOWN_Y + h, OB[1] + z], 0.5), { tag: 'kora', col: '#9a968c', bleed: '#6a665e', hull: true });      // (its boughs)
  });
  leafEmitters.push({ x: OB[0], y: TOWN_Y + 16, z: OB[1], r: 6 });
  b.object(() => {
    A(G.SPHERE, OB[0], TOWN_Y + 3.2, OB[1] + 1.36, { tag: 'kora', col: '#2f2822', bleed: '#17120e', solid: false, ink: false }, 0, 0, 0, [0.42, 0.56, 0.08]);
    A(new THREE.TorusGeometry(1, 0.13, 5, 16), OB[0], TOWN_Y + 3.2, OB[1] + 1.4, { tag: 'kora', col: '#aaa598', bleed: '#6a665e', solid: false, hull: true }, 0, 0, 0, [0.44, 0.58, 0.6]);
    // the dormouse sits on the rim: round ears, big black eyes, a white belly, its paws together, the bushy tail hanging out
    b.push(mat4(OB[0], TOWN_Y + 2.82, OB[1] + 1.52)); b.figure('dormouse', [OB[0], TOWN_Y + 2.82, OB[1] + 1.52], () => {      // (a figure of its own: it breathes and sniffs once the forest is alive)
    const PH = { tag: 'puh', col: '#a7a49e', bleed: '#5f5b57' }, PW = { tag: 'puh', col: '#f6efdf', bleed: '#c0ad86', solid: false, ink: false }, PD = { tag: 'puh', col: '#1a1613', bleed: '#0c0a08', solid: false, ink: false };
    A(BALL, 0, 0.16, -0.02, { ...PH, hull: true }, 0, 0, 0, [0.19, 0.22, 0.16]); A(BALL, 0, 0.13, 0.06, PW, 0, 0, 0, [0.135, 0.17, 0.115]);
    A(BALL, 0, 0.44, 0.04, { ...PH, hull: true }, 0, 0.12, 0, [0.165, 0.145, 0.165]); A(BALL, 0, 0.39, 0.15, PW, 0, 0, 0, [0.09, 0.065, 0.075]); A(G.ICO0, 0, 0.415, 0.225, { ...PW, col: '#e59a94', bleed: '#b5625e' }, 0, 0, 0, 0.022);
    for (const s of [-1, 1]) {
      A(BALL, s * 0.125, 0.58, 0.0, { ...PH, solid: false, hull: true }, 0, 0, -s * 0.4, [0.07, 0.085, 0.022]); A(BALL, s * 0.125, 0.575, 0.018, { ...PW, col: '#e2b0a4', bleed: '#b0776a' }, 0, 0, -s * 0.4, [0.045, 0.058, 0.014]);
      A(BALL, s * 0.088, 0.47, 0.145, { ...PD, col: '#5c564f' }, 0, 0, 0, [0.056, 0.05, 0.05]); A(BALL, s * 0.094, 0.472, 0.165, PD, 0, 0, 0, 0.042); A(G.ICO0, s * 0.087, 0.488, 0.2, { ...PW, col: '#ffffff' }, 0, 0, 0, 0.011);
      b.add(ROD, stick([s * 0.15, 0.24, 0.06], [s * 0.05, 0.2, 0.17], 0.034), { ...PH, solid: false, hull: true }); A(G.ICO0, s * 0.045, 0.2, 0.185, { ...PW, col: '#eab8a8', bleed: '#b98474' }, 0, 0, 0, 0.032); A(BALL, s * 0.1, -0.03, 0.12, { ...PW, col: '#eab8a8', bleed: '#b98474' }, 0, 0, 0, [0.045, 0.025, 0.075]);
      for (const y of [0.0, 0.03]) b.add(ROD, stick([s * 0.05, 0.4, 0.2], [s * 0.21, 0.38 + y * 2, 0.21], 0.004), PD);
    }
    A(BALL, 0.22, -0.12, 0.05, { ...PH, hull: true }, 0, 0, 0.5, [0.075, 0.22, 0.07]); A(BALL, 0.31, -0.36, 0.05, { ...PH, col: '#8d8a84', hull: true }, 0, 0, 0.15, [0.085, 0.17, 0.075]);
    }); b.pop();
  });
  // the fallen giant ('trupac') with its torn-up root plate
  b.object(() => {
    const TR = { tag: 'trupac', col: '#7a6450', bleed: '#4e3e30', pat: PAT.planks, ps: 5 };
    A(G.CYL12, 0, TOWN_Y + 1.0, 22, TR, 0, 0, Math.PI / 2, [1.0, 20, 1.0]);
    A(G.CYL16, -10.2, TOWN_Y + 2.0, 22, { ...TR, col: '#6a5440', pat: PAT.none }, 0, 0, Math.PI / 2, [2.6, 0.6, 2.6]);
    for (const [x, y, z, X, Y, Z, r] of [[-5.5, 1.6, 21.6, -6.4, 3.3, 20.7, 0.2], [3.4, 1.7, 22.3, 4.6, 3.0, 23.0, 0.17], [7.4, 1.5, 21.4, 8.6, 2.6, 20.2, 0.16]]) b.add(TRUNK, stick([x, TOWN_Y + y, z], [X, TOWN_Y + Y, Z], r), { ...TR, pat: PAT.none, hull: true, solid: false });      // (stumps of its boughs)
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.2, l = 0.7 + (i * 5 % 4) * 0.22; b.add(ROOT, stick([-10.4, TOWN_Y + 2.0 + Math.sin(a) * 1.9, 22 + Math.cos(a) * 1.9], [-10.9, TOWN_Y + 2.0 + Math.sin(a) * (2.3 + l), 22 + Math.cos(a) * (2.3 + l)], 0.17), { ...TR, col: '#6a5440', pat: PAT.none, hull: true, solid: false }); }      // (its roots in the air)
    A(G.CYL12, 10.02, TOWN_Y + 1.0, 22, { ...TR, col: '#d9b98a', bleed: '#a57e4c', pat: PAT.none, solid: false }, 0, 0, Math.PI / 2, [0.84, 0.05, 0.84]);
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
    for (const [ox, oz] of [[0, 0], [0.3, 0.2], [-0.25, 0.3], [0.1, -0.3], [0.45, -0.1]]) { const x = GF[0] + 4.6 + ox, z = GF[1] + 2.2 + oz, s = 1 + (ox * 7 + oz * 5) % 0.35, LC = { tag: 'lisicarka', col: '#f2ab25', bleed: '#c2700b' }; A(FUNNEL, x, TOWN_Y + 0.12 * s, z, { ...LC, hull: true }, ox * 9, 0.08, ox * 0.3, [0.15 * s, 0.26 * s, 0.15 * s]); A(G.CYL12, x, TOWN_Y + 0.24 * s, z, { ...LC, col: '#d98c14', bleed: '#a85c06', solid: false, ink: false }, 0, 0.08, ox * 0.3, [0.1 * s, 0.03, 0.1 * s]); }
  });
  // the fallen leaves ('lisce') thick on the floor, a hedgehog ('jez') rustling in them
  b.object(() => {
    A(patch(1, 56), 26, TOWN_Y + 0.03, 8, { tag: 'lisce', col: '#c07a2c', bleed: '#844812', ink: false }, 0, 0, 0, [5.1, 0.05, 4.2]);
    for (let i = 0; i < 120; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 104) * 5.4, s = q(0.42, 0.66), c = BEECH[Math.floor(q(0, 4))]; A(i % 4 ? LEAF1 : MAPLE1, 26 + Math.cos(a) * r, TOWN_Y + 0.075 + (i % 5) * 0.013, 8 + Math.sin(a) * r * 0.83, { tag: 'lisce', col: i % 4 ? c[0] : '#cf4a22', bleed: i % 4 ? c[1] : '#8c260c', solid: false, ink: i % 3 === 0 }, q(0, 6.28), q(-0.12, 0.12), q(-0.12, 0.12), [s * (i % 4 ? 0.62 : 1), 0.02, s]); }      // (leaf by leaf, one over the other, thinner towards the edge)
    for (let i = 0; i < 40; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 5.4; A(G.CYL, 26 + Math.cos(a) * r, TOWN_Y + 0.09, 8 + Math.sin(a) * r * 0.85, { tag: 'lisce', col: BEECH[i % 4][0], bleed: BEECH[i % 4][1], solid: false, ink: false }, rr(0, 3), 0, 0, [0.16, 0.02, 0.1]); }
  });
  b.object(() => {
    for (let i = 0; i < 36; i++) R();
    b.push(mat4(27, TOWN_Y + 0.09, 9, 0.6));      // (two leaves caught on its back)
    A(beast('hedgehog'), 0, 0, 0, { tag: 'jez', orb: 'jez', hull: true }, 0, 0, 0, 1.45);
    A(MAPLE1, 0.05, 0.6, -0.07, { tag: 'jez', col: '#e2702a', bleed: '#9a3a10', solid: false }, 0.5, 0.1, -0.15, [0.24, 0.02, 0.26]); A(LEAF1, -0.15, 0.53, 0.06, { tag: 'jez', col: '#e8b438', bleed: '#a8741a', solid: false }, 2.1, 0.1, 0.35, [0.12, 0.02, 0.22]);
    b.pop();
  });
  // lichen ('lisaj') hanging from an old fir's low branch
  const LF = [-40, 4];
  b.object(() => {
    A(new THREE.CylinderGeometry(0.2, 1, 1, 8), LF[0], TOWN_Y + 9.6, LF[1], { tag: 'jela', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.48, 19.2, 0.48]);
    for (let i = 0; i < 8; i++) { const u = i / 7, r = (3.5 - 2.7 * u) * (1 + 0.09 * Math.sin(i * 2.4)); A(SKIRT, LF[0], TOWN_Y + 8.6 + u * 9.6, LF[1], { tag: 'jela', col: i % 2 ? FIR[0] : mix(FIR[0], FIR[1], 0.35), bleed: FIR[1], hull: true, sway: 0.04 }, i * 0.9, 0.04 * Math.sin(i * 1.7), 0.04 * Math.cos(i * 2.1), [r, 3.6 - 1.3 * u, r]); }
    A(G.CYL, LF[0] + 1.9, TOWN_Y + 3.5, LF[1], { tag: 'jela', col: '#6a5a4a', bleed: '#463a2e' }, 0, 0, Math.PI / 2 - 0.1, [0.08, 3.4, 0.08]);
  });
  b.object(() => {      // (beards of it, strand by strand, each hanging from the branch)
    for (let i = 0; i < 9; i++) {
      const dz = rr(-0.12, 0.12) * 0.5, tw = rr(0, 3), l0 = rr(0.5, 0.8), x = 0.75 + i * 0.29, y = 3.5 - (x - 1.9) * 0.1;
      for (let j = 0; j < 4; j++) { const l = l0 * (1.15 - j * 0.2), a = tw + j * 1.6; A(G.CONE4, LF[0] + x + Math.cos(a) * 0.06, TOWN_Y + y - 0.02 - l / 2, LF[1] + dz + Math.sin(a) * 0.05, { tag: 'lisaj', col: ['#a9bd8c', '#8fa673', '#c0cda2', '#9ab07e'][j], bleed: '#566b42', solid: false, sway: 0.05, ink: j === 0 }, a, Math.PI, Math.cos(a) * 0.1, [0.075 - j * 0.008, l, 0.05]); }
      A(STONE0, LF[0] + x, TOWN_Y + y + 0.04, LF[1] + dz, { tag: 'lisaj', col: '#a3b886', bleed: '#5d7248', solid: false, ink: false }, tw, 0, 0, [0.17, 0.08, 0.13]);
    }
  });
  // the bear ('medvjed') and her cub ('mladunce'), ambling along the edge of the clearing once the forest wakes
  const bear = (tagName, s, a, bb, ph) => {
    const g = new THREE.Group(); g.position.copy(a); scene.add(g);
    moving('bear', {}, tagName, g, s);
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
    A(beast('wolf'), -54, TOWN_Y, -30, { tag: 'vuk', orb: 'vuk', hull: true }, 0.7, 0, 0, 1.3);
  });
  // the giants of the primeval forest ('prasuma'), and the forest floor under them
  const giants = [[-30, -50], [6, -48], [30, -34], [-36, -14], [40, -60], [-6, -70], [24, -78], [-42, -58]];
  for (const [x, z] of giants) tree(x, TOWN_Y, z, rr(2.8, 3.4), 'spruce', 'prasuma', '#2c5638', '#1a3624');
  b.object(() => { A(patch(0.92, 96), 0, TOWN_Y + 0.02, -46, { tag: 'prasuma', col: '#8a8a48', bleed: '#5e5e2c', pat: PAT.grass, ink: false }, 0, 0, 0, [56, 0.04, 38]); });

  // ==================== SKAKAVAC: THE CLIFF, THE WATERFALL, THE POOL AND THE GORGE ====================
  b.object(() => { box(CL.x1 - CL.x0, CL.top + 2, CL.z1 - CL.z0, (CL.x0 + CL.x1) / 2, (CL.top - 2) / 2, (CL.z0 + CL.z1) / 2, { tag: 'hills', col: '#a8a294', bleed: '#7c7668' }); box(CL.x1 - CL.x0, 0.2, CL.z1 - CL.z0, (CL.x0 + CL.x1) / 2, CL.top + 0.1, (CL.z0 + CL.z1) / 2, { tag: 'hills', col: '#8a9a4a', bleed: '#5e6e2c', pat: PAT.grass }); });
  b.object(() => {      // the cliff face ('litica'): pillars of split rock one above the other up the wall, the fall's notch left clear
    const LI = { tag: 'litica', col: '#bab4a6', bleed: '#7d7a78' };
    for (let y0 = TOWN_Y + 4; y0 < CL.top - 1; y0 += 6.4) {
      let x = CL.x0 + rr(2, 5);
      while (x < CL.x1 - 2) { const sx = rr(4.4, 7), y = y0 + rr(-1, 1); if (Math.abs(x - FALL.x) > sx + 2.4) { const tw = rr(-0.3, 0.3), lean = rr(-0.25, 0.25), hh = rr(3.0, 3.8), dd = rr(1.3, 2.0); for (const [o, w, e] of [[-0.42, 0.62, 0], [0.4, 0.56, 1.4]]) { const lo = y + e - 0.8 - hh * 1.375, hi = Math.min(lo + hh * 2.75, CL.top + (Math.abs(x + 83) < 9 ? -0.4 : o < 0 ? 0.7 : 1.5)); A(CRAG, x + o * sx, (lo + hi) / 2, CL.z1 - 0.3 + (e ? 0 : 0.4), { ...LI, col: (o < 0) === (tw > 0) ? '#c3bdae' : '#aca596' }, tw * 2 + o, lean * 0.12, lean * 0.16, [w * sx, hi - lo, dd * 1.45]); } } x += sx * rr(1.25, 1.6); }
    }
  });
  b.object(() => {      // the cliff's flanks: the same rock masses down its sides, so it reads as a crag, not a block
    const LI = { tag: 'litica', col: '#bab4a6', bleed: '#7d7a78' };
    for (const [x, sx] of [[CL.x1 + 0.5, 1], [CL.x0 - 0.5, -1]]) for (let y0 = TOWN_Y + 4; y0 < CL.top - 1; y0 += 6.4) {
      let z = CL.z0 + rr(2, 5);
      while (z < CL.z1 - 1) { const sz = rr(4.4, 7), y = y0 + rr(-1, 1), tw = rr(-0.3, 0.3), lean = rr(-0.25, 0.25), dd = rr(1.3, 2.0), hh = rr(3.0, 3.8); A(CRAG, x, y - 0.8, z, { ...LI, hull: true, col: tw > 0 ? '#c0baab' : '#aea798' }, tw, lean * 0.16, lean * 0.12, [dd * 1.5, hh * 2.7, sz * 0.95]); z += sz * rr(1.25, 1.6); }
    }
  });
  A(G.HEMI, (CL.x0 + CL.x1) / 2, CL.top, (CL.z0 + CL.z1) / 2 - 2, { tag: 'hills', col: '#8a9a4a', bleed: '#5e6e2c', pat: PAT.grass, hull: true }, 0, 0, 0, [30, 9, 17]);
  for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 0.8, x = (CL.x0 + CL.x1) / 2 + Math.cos(a) * r * 30, z = (CL.z0 + CL.z1) / 2 - 2 + Math.sin(a) * r * 17, y = CL.top + 9 * Math.sqrt(Math.max(0, 1 - r * r)) - 0.6; if (R() < 0.5) tree(x, y, z, rr(1.1, 1.4), 'spruce', 'jela', ...FIR, { solid: false }); else { const c = BEECH[Math.floor(R() * 4)]; tree(x, y, z, rr(1.1, 1.4), 'round', 'bukva', c[0], c[1], { solid: false }); } }
  b.object(() => {      // the waterfall ('slap'): a white ribbon from the top into the pool
    const SL = { tag: 'slap', col: '#e8f4f8', bleed: '#9ccad8', pat: PAT.water, hatch: 0, solid: false, ink: false };
    const FH = CL.top - TOWN_Y + 0.1, FY = TOWN_Y + FH / 2 - 0.05;      // (from the edge down into the water)
    box(4.4, FH, 0.3, FALL.x, FY, FALL.z, { ...SL, col: '#bfe2ee', bleed: '#5fa9c8', sway: 10.04 });
    box(2.7, FH, 0.2, FALL.x + 0.3, FY, FALL.z + 0.3, { ...SL, col: '#ffffff', sway: 10.06 });
    for (const [x, w, y0, y1, c] of [[-2.0, 0.6, 0, 0.62, '#8fcbe0'], [2.12, 0.5, 0.2, 1, '#8fcbe0'], [-0.7, 0.34, 0.1, 0.9, '#a6d6e6'], [1.15, 0.28, 0, 0.7, '#a6d6e6']]) box(w, FH * (y1 - y0), 0.16, FALL.x + x, TOWN_Y + FH * (y0 + y1) / 2, FALL.z + 0.36, { ...SL, col: c, bleed: '#4f9dbf', sway: 10.05 });
    box(3.9, 0.12, 8, FALL.x, CL.top + 0.2, CL.z1 - 3, { ...SL, col: '#9fd3e4', bleed: '#4f9dbf' });      // (the brook that brings it, out of the wood on top)
    A(G.CYL16, FALL.x, TOWN_Y - 0.01, FALL.z + 2.2, { ...SL, tag: 'vir', col: '#3e8e94', bleed: '#226468', water: true }, 0, 0, 0, [3.6, 0.1, 2.9]);      // (the pool reaches under the fall)
    for (let i = 0; i < 6; i++) A(G.ICO, FALL.x + rr(-2, 2), TOWN_Y + 0.4, FALL.z + 1.6 + rr(0, 2), { ...SL, col: '#ffffff', sway: 10.08 }, 0, 0, 0, [rr(1.0, 1.6), 0.6, rr(0.8, 1.2)]);
  });
  b.object(() => {      // the plunge pool ('vir')
    A(new THREE.CylinderGeometry(1, 1, 1, 28), POOL.x, TOWN_Y + 0.03, POOL.z, { tag: 'vir', col: '#3e8e94', bleed: '#226468', pat: PAT.water, hatch: 0, water: true, ink: false }, 0, 0, 0, [POOL.r, 0.1, POOL.r * 0.9]);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; A(STONE0, POOL.x + Math.cos(a) * (POOL.r + 0.3), TOWN_Y + 0.2, POOL.z + Math.sin(a) * (POOL.r * 0.9 + 0.3), { tag: 'vir', col: '#b0aa9c', bleed: '#827c6e', hull: true, solid: false }, a, 0, 0, [rr(0.6, 1.0), 0.4, rr(0.5, 0.8)]); }
  });
  // the stream down the gorge to the river
  box(STREAM.w, 0.08, STREAM.z1 - STREAM.z0 + 2, STREAM.x, TOWN_Y + 0.03, (STREAM.z0 + STREAM.z1) / 2, { tag: 'kanjon', col: '#5aa8b0', bleed: '#2e7a84', pat: PAT.water, hatch: 0, water: true, ink: false });
  b.object(() => {      // the gorge's walls ('kanjon') on both sides of the stream below the pool
    for (const sx of [-1, 1]) for (let z = POOL.z + 7; z < -20; z += rr(3.6, 5.2)) { const x = STREAM.x + sx * rr(5.2, 6.4), h = 5.4 + rr(2.4, 4.4), tw = rr(0, 3), w = rr(2.4, 3.4), h2 = rr(3.4, 5.2), d = rr(2.4, 3.2), KA = { tag: 'kanjon', col: '#b8b2a3', bleed: '#76726c' }; A(CRAG, x, TOWN_Y + h / 2 - 0.5, z, KA, tw, 0, -sx * 0.04, [w * 0.86, h + 1, d]); A(CRAG, x + sx * 3.1, TOWN_Y + (h + h2 * 0.5) / 2 - 0.5, z + 1.6, { ...KA, col: '#a59f91' }, tw + 1, 0, 0, [w, h + h2 * 0.5 + 1, d * 1.05]); A(STONE0, x - sx * 2.6, TOWN_Y + 0.2, z + 1.2, { ...KA, hull: true }, tw, 0, 0, [0.8, 0.6, 0.9]); }
  });
  // the fire salamander ('dazdevnjak') on a wet stone by the pool
  b.object(() => {
    A(G.ICO, -82.6, TOWN_Y + 0.25, -60, { tag: 'props', col: '#a8a294', bleed: '#7c7668', hull: true }, 0, 0, 0, [1.0, 0.4, 0.8]);
    A(beast('lizard', { fire: true }), -82.6, TOWN_Y + 0.64, -60, { tag: 'dazdevnjak', orb: 'dazdevnjak', hull: true }, 1.25, 0, 0, 1.1);
  });
  // the chamois ('divokoza') on the cliff top beside the fall
  b.object(() => {
    A(beast('goat', { wild: true }), -84.6, CL.top + 0.2, -72, { tag: 'divokoza', orb: 'divokoza', hull: true }, -0.5, 0, 0, 1.25);
  });

  // ==================== THE MOUNTAIN, THE FOG AND THE EAGLE ====================
  // Maglić ('planina') far to the north-east with its two shoulders, the first snow ('snijeg') on their tops
  const MTS = [[[150, TOWN_Y - 2, -290], 0.2, [118, 150, 100]], [[66, TOWN_Y - 2, -276], 0.9, [82, 102, 72]], [[222, TOWN_Y - 2, -286], 2.0, [84, 112, 76]]];
  b.object(() => {
    for (const [i, m] of MTS.entries()) A(PEAK, ...m[0], { tag: 'planina', col: ['#9c9a94', '#8f8d86', '#a29d92'][i], bleed: '#5c5a5e', hull: true, solid: false }, m[1], 0, 0, m[2]);
  });
  b.object(() => { for (const m of MTS) A(SNOW, ...m[0], { tag: 'snijeg', col: '#dce8f7', bleed: '#5b84c0', solid: false, hull: true }, m[1], 0, 0, m[2]); });
  // fog ('magla') along the valley to the east: long veils, some before the trees and some behind them, a little off the ground, so that the crowns look out of them and the meadow shows below (solid lumps looked like snowed-up stones, flat bands on the ground like water)
  const veil = (seed) => {      // (1 long and 1 high to either side: tongues of different length lying over each other, thin strokes at their edges; paler above, blue-grey below)
    const Q = rng(seed), q = (lo, hi) => lo + Q() * (hi - lo), p = [], N = [], tint = [], dark = [], TOP = new THREE.Color('#e6edf1'), LOW = new THREE.Color('#b0c3d0'), c = new THREE.Color();
    const tongue = (x, y, l, h, w, n) => { const s = q(0, 6.28), dip = q(-0.12, 0.12), at = (k) => { const a = k / n * Math.PI * 2, e = Math.cos(a), f = Math.sin(a); return [x + e * l, y + f * h * (1 - 0.35 * e * e) * (1 + 0.16 * Math.sin(a * 3 + s)) + dip * e * e, w]; }; for (let k = 0; k < n; k++) for (const [u, v, o] of [[x, y, w], at(k), at(k + 1)]) { p.push(u, v, o); N.push(0.2, 0.82, 0.53); c.copy(LOW).lerp(TOP, Math.min(1, Math.max(0, 0.5 + v * 0.7))); tint.push(c.r, c.g, c.b); c.multiplyScalar(0.8); dark.push(c.r, c.g, c.b); } };
    for (let i = 0; i < 8; i++) { const t = i / 7 * 2 - 1; tongue(t * 0.5 + q(-0.12, 0.12), (i % 2 ? 0.34 : -0.3) * q(0.5, 1.2), q(0.3, 0.52), q(0.2, 0.34), q(-0.3, 0.3), 20); }
    for (let i = 0; i < 18; i++) { const t = q(-0.85, 0.85); tongue(t, (i % 2 ? 1 : -1) * q(0.35, 0.95) * (1 - 0.5 * t * t), q(0.1, 0.3), q(0.025, 0.07), q(-0.4, 0.4), 8); }
    const g = new THREE.BufferGeometry(); for (const [n, l] of [['position', p], ['normal', N], ['tint', tint], ['dark', dark]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, 3)); return g;
  };
  tag('magla').sheer = true;      // (it is not seen before its own paint comes: in the pictures of other words it would be holes)
  b.object(() => {
    const n0 = b.nAdd, VEILS = [5, 11, 23].map(veil);
    for (let i = 0; i < 40; i++) { const [z, up, dx, l, h] = [[84, 2.4, 6, 8.5, 0.9], [77, 2.9, 0, 10, 1.1], [70, 2.9, 9, 10.5, 1.3], [62.5, 3.6, 3, 11.5, 1.55], [55, 3.6, 12, 12, 1.7], [47, 4.3, 5, 12.5, 1.9], [39, 5.0, 11, 13, 2.1], [31, 7.2, 2, 13.5, 2.3]][i % 8], w = 0.88 + ((i * 7) % 5) * 0.07; A(VEILS[(i + (i >> 3)) % 3], 113 + (i >> 3) * 18 + dx, TOWN_Y + up + (i % 3) * 0.3, z, { tag: 'magla', pool: 0.2, hatch: 0, solid: false, ink: false, sway: -3 }, 0, 0, 0, [l * w, h * w, 1.6]); }
    b.nAdd = n0 + 24;      // (whatever comes after keeps the number it had)
  });
  // the eagle ('orao') circling high over the forest
  {
    const g = new THREE.Group(); g.position.set(10 + 30 * Math.cos(0.6), 48, -40 + 24 * Math.sin(0.6)); scene.add(g);
    const wings = winging('eagle', {}, 'orao', g, 2.6);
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

  b.object(() => {      // the maple by the river: its own leaves, on the crown and on the ground under it
    const JA = [['#f2683a', '#b23416'], ['#ffa23a', '#cc5f14'], ['#b32418', '#74100a']], up = V(0, 1, 0), h = frac(Math.sin(36 * 12.9898 + 44 * 78.233) * 43758.5453), h2 = frac(h * 97.31), g = Math.cos(h * 6.28), f = Math.sin(h * 6.28);
    const CR = [[-0.02, 0.06, 0, 0.8], [0.48, -0.2, 0.16, 0.56], [-0.46, -0.1 - h2 * 0.14, 0.2, 0.55], [0.06, 0.4 + h2 * 0.12, -0.16, 0.56]].map(([ox, oy, oz, k0]) => [V((ox * g + oz * f) * 2.73, oy * 2.47, (oz * g - ox * f) * 2.73), V(2.73 * k0, 2.275 * k0, 2.73 * k0)]);
    const skin = (n) => { let best = [0]; for (const [c, r] of CR) { const N = n.clone().divide(r), D = c.clone().divide(r), a = N.lengthSq(), bb = N.dot(D), d = bb * bb - a * (D.lengthSq() - 1); if (d < 0) continue; const t = (bb + Math.sqrt(d)) / a; if (t > best[0]) best = [t, n.clone().multiplyScalar(t), n.clone().multiplyScalar(t).sub(c).divide(r).divide(r).normalize()]; } return best; };
    for (let i = 0; i < 26; i++) {
      const [c, d] = JA[i % 3], s = q(0.5, 0.74);
      if (i < 15) { const a = (i / 7 - 1) * 1.3 + q(-0.15, 0.15) + (i % 5 ? 0 : Math.PI), e = q(-0.45, 0.7), [, at, n] = skin(V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))); b.add(MAPLE1, new THREE.Matrix4().compose(at.multiplyScalar(1.005).add(V(36, TOWN_Y + 6.11, 44)), new THREE.Quaternion().setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, q(0, 6))), V(s, 0.05, s)), { tag: 'javor', col: c, bleed: d, solid: false, sway: 0.12 }); }
      else { const a = q(0, 6.28), r = q(0.8, 3.4); A(MAPLE1, 36 + Math.cos(a) * r, TOWN_Y + 0.05 + (i % 3) * 0.012, 44 + Math.sin(a) * r, { tag: 'javor', col: c, bleed: d, solid: false, ink: i % 2 === 0 }, a * 3, 0, 0, [s, 0.02, s]); }
    }
  });

  // ==================== THE ORBS ====================
  // the first: the Sutjeska by the bridge
  orb('rijeka', [-14, WY, (R0 + R1) / 2], 30, 'combo', TOWN_Y, {
    stage: 0, at: V(-18, WY + 2.4, (R0 + R1) / 2), swim: { p: [-18, WY, (R0 + R1) / 2], r: 3.0 },
    view: { from: [-28, 6.4, 63.4], to: [-24, 7.6, 57.4], look: [4, 1.4, 60] },
    wideView: { from: [-50, 18, R1 + 40], to: [30, 18, R1 + 40], look: [-10, 2, R0], lookTo: [-10, 2, R0] },
  });
  orb('most', [-30, TOWN_Y + 0.6, (R0 + R1) / 2], 10, 'close', TOWN_Y + 2.6, { at: V(-30, TOWN_Y + 2.6, (R0 + R1) / 2), near: { p: [-30, TOWN_Y + 0.3, (R0 + R1) / 2], r: 1.0 }, view: { from: [-42, 5, R1 + 8], to: [-20, 5, R1 + 8], look: [-30, TOWN_Y, (R0 + R1) / 2] } });
  orb('pastrmka', [20, WY, 60], 3, 'close', WY + 0.6, { at: V(20, WY + 2.2, 63.4), swim: { p: [20, WY, 63.4], r: 1.4 }, view: { from: [17.7, WY + 1.25, 58.2], to: [17.0, WY + 1.05, 60.6], look: [20, WY, 60] } });
  orb('spomenik', [0, TOWN_Y + 9, 120], 24, 'combo', TOWN_Y + 21, { at: V(0, TOWN_Y + 2.4, 108), near: { p: [0, TOWN_Y, 108], r: 1.2 }, view: { from: [-20, 9, 94], to: [20, 9, 94], look: [0, TOWN_Y + 8, 120] }, wideView: { from: [-30, 20, 84], to: [30, 20, 84], look: [0, 8, 122], lookTo: [0, 8, 122] } });
  orb('sator', [60, TOWN_Y + 0.9, 96], 4, 'close', TOWN_Y + 2.6, { at: V(62.6, TOWN_Y + 2.2, 98.4), near: { p: [62.6, TOWN_Y, 98.4], r: 0.9 }, view: { from: [64, TOWN_Y + 2.4, 101], to: [57, TOWN_Y + 2.4, 101.4], look: [60, TOWN_Y + 0.9, 96] } });
  orb('vatra', [56, TOWN_Y + 0.4, 101], 2, 'close', TOWN_Y + 2.2, { at: V(54, TOWN_Y + 2.2, 102.4), near: { p: [54, TOWN_Y, 102.4], r: 0.8 }, view: { from: [53.4, TOWN_Y + 1.8, 104], to: [55.6, TOWN_Y + 1.8, 104.4], look: [56, TOWN_Y + 0.5, 101] } });
  orb('lonac', [56, TOWN_Y + 1.0, 101], 1.6, 'close', TOWN_Y + 2.4, { at: V(56, TOWN_Y + 2.2, 98.6), near: { p: [56, TOWN_Y, 98.6], r: 0.8 }, view: { from: [54.4, TOWN_Y + 2.0, 98.2], to: [57.4, TOWN_Y + 2.0, 98.0], look: [56, TOWN_Y + 1.0, 101] } });
  orb('putokaz', [-26, TOWN_Y + 2.1, 46], 3, 'close', TOWN_Y + 3.4, { at: V(-28.4, TOWN_Y + 2.2, 47.8), near: { p: [-28.4, TOWN_Y, 47.8], r: 0.8 }, view: { from: [-29, TOWN_Y + 2.6, 49.6], to: [-23.6, TOWN_Y + 2.6, 49.6], look: [-26, TOWN_Y + 2.1, 46] } });
  orb('stap', [-26.1, TOWN_Y + 0.7, 46.5], 1.6, 'close', TOWN_Y + 1.6, { at: V(-27.4, TOWN_Y + 2.0, 48.0), near: { p: [-27.4, TOWN_Y, 48.0], r: 0.7 }, view: { from: [-27.9, TOWN_Y + 1.5, 49.3], to: [-23.9, TOWN_Y + 1.5, 49.5], look: [-26.1, TOWN_Y + 0.84, 46.4] } });
  orb('cuvar', [-25.4, TOWN_Y + 1.0, 43.6], 2.4, 'close', TOWN_Y + 2.4, { at: V(-27.6, TOWN_Y + 2.2, 41.6), near: { p: [-27.6, TOWN_Y, 41.6], r: 0.8 } });
  orb('planinar', [-30.6, TOWN_Y + 1.0, 36], 2.4, 'close', TOWN_Y + 2.4, { at: V(-32.6, TOWN_Y + 2.2, 37.6), near: { p: [-32.6, TOWN_Y, 37.6], r: 0.8 }, view: { from: [-27.4, TOWN_Y + 1.9, 31.6], to: [-33.0, TOWN_Y + 1.9, 31.2], look: [-30.6, TOWN_Y + 1.05, 36] } });
  orb('markacija', [MK[0], TOWN_Y + 2.16, MK[1]], 1.4, 'close', TOWN_Y + 2.8, { at: V(MK[0] + 2.4, TOWN_Y + 2.2, MK[1] + 1.0), near: { p: [MK[0] + 2.4, TOWN_Y, MK[1] + 1.0], r: 0.8 }, view: { from: [MK[0] + 2.6, TOWN_Y + 2.4, MK[1] + 2.4], to: [MK[0] + 2.8, TOWN_Y + 2.4, MK[1] - 0.6], look: [MK[0], TOWN_Y + 2.16, MK[1]] } });
  orb('bukva', [OB[0] + 10, TOWN_Y + 8, OB[1] + 18], 30, 'combo', TOWN_Y + 14, { at: V(30, TOWN_Y + 2.4, 18), near: { p: [30, TOWN_Y, 18], r: 1.2 }, view: { from: [4, 7, 32], to: [13, 7, 31], look: [OB[0], TOWN_Y + 12.4, OB[1]] }, wideView: { from: [-6, 24, 48], to: [40, 24, 48], look: [17, 12, -10], lookTo: [17, 12, -10] } });
  orb('jela', [LF[0], TOWN_Y + 11, LF[1]], 14, 'close', TOWN_Y + 20, { at: V(LF[0] + 3.4, TOWN_Y + 2.2, LF[1] + 3.4), near: { p: [LF[0] + 3.4, TOWN_Y, LF[1] + 3.4], r: 0.9 }, view: { from: [LF[0] + 13, TOWN_Y + 6, LF[1] + 13], to: [LF[0] + 16, TOWN_Y + 6, LF[1] + 6], look: [LF[0], TOWN_Y + 11.6, LF[1]] } });
  orb('javor', [36, TOWN_Y + 4.6, 44], 6, 'close', TOWN_Y + 8, { view: { from: [31.4, TOWN_Y + 4, R0 + 3], to: [40.6, TOWN_Y + 4, R0 + 3], look: [36, TOWN_Y + 4.5, 44] } });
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
  orb('jelen', [78, TOWN_Y + 1.4, 18], 4, 'close', TOWN_Y + 3.2, { at: V(72, TOWN_Y + 2.4, 22), near: { p: [72, TOWN_Y, 22], r: 0.9 }, view: { from: [72.8, TOWN_Y + 1.9, 22.4], to: [74.6, TOWN_Y + 1.9, 24.2], look: [78, TOWN_Y + 1.15, 18] } });
  orb('vuk', [-54, TOWN_Y + 0.8, -30], 2.4, 'close', TOWN_Y + 2.0, { at: V(-50.6, TOWN_Y + 2.2, -28.0), near: { p: [-50.6, TOWN_Y, -28.0], r: 0.8 }, view: { from: [-50.4, TOWN_Y + 1.6, -26.6], to: [-51.6, TOWN_Y + 1.6, -25.8], look: [-54, TOWN_Y + 0.8, -30] } });

  orb('litica', [FALL.x, TOWN_Y + 22, CL.z1], 50, 'combo', CL.top + 2, { at: V(-70, TOWN_Y + 2.4, -56), near: { p: [-70, TOWN_Y, -56], r: 1.2 }, view: { from: [-110, 24, -20], to: [-70, 24, -16], look: [FALL.x, TOWN_Y + 20, CL.z1] }, wideView: { from: [-130, 40, 10], to: [-50, 40, 14], look: [FALL.x, 22, -80], lookTo: [FALL.x, 22, -80] } });
  orb('slap', [FALL.x, TOWN_Y + 22, FALL.z], 44, 'combo', TOWN_Y + 6, { at: V(-82.6, TOWN_Y + 2.6, -64), near: { p: [-82.6, TOWN_Y, -64], r: 1.0 }, view: { from: [FALL.x - 14, 20, -14], to: [FALL.x + 14, 20, -14], look: [FALL.x, TOWN_Y + 22, FALL.z] }, wideView: { from: [FALL.x - 24, 28, -2], to: [FALL.x + 24, 28, -2], look: [FALL.x, 23, FALL.z], lookTo: [FALL.x, 23, FALL.z] } });
  orb('vir', [POOL.x, TOWN_Y + 0.1, POOL.z], 12, 'close', TOWN_Y + 1, { at: V(POOL.x - 2.4, TOWN_Y + 2.4, POOL.z + 1.6), swim: { p: [POOL.x - 2.4, TOWN_Y + 0.08, POOL.z + 1.6], r: 1.6 }, view: { from: [POOL.x - 0.6, TOWN_Y + 13, POOL.z + 16], to: [POOL.x + 0.6, TOWN_Y + 13, POOL.z + 16], look: [POOL.x, TOWN_Y, POOL.z] } });
  orb('kanjon', [STREAM.x, TOWN_Y + 3, -36], 30, 'combo', TOWN_Y + 8, { at: V(STREAM.x, TOWN_Y + 2.4, -12), swim: { p: [STREAM.x, TOWN_Y + 0.07, -12], r: 1.0 }, view: { from: [STREAM.x - 0.4, 18, 4], to: [STREAM.x + 0.4, 18, 2], look: [STREAM.x, TOWN_Y + 3, -44] }, wideView: { from: [STREAM.x - 20, 26, 22], to: [STREAM.x + 20, 26, 24], look: [STREAM.x, 4, -40], lookTo: [STREAM.x, 4, -40] } });
  orb('dazdevnjak', [-82.6, TOWN_Y + 0.7, -60], 1.0, 'close', TOWN_Y + 1.2, { at: V(-81.0, TOWN_Y + 1.8, -58.4), near: { p: [-81.0, TOWN_Y, -58.4], r: 0.6 }, view: { from: [-80.4, TOWN_Y + 1.3, -61.8], to: [-80.6, TOWN_Y + 1.3, -59.4], look: [-82.6, TOWN_Y + 0.7, -60] } });
  orb('divokoza', [-84.6, CL.top + 0.9, -72], 2, 'close', CL.top + 1.8, { at: V(-82.2, CL.top + 2.0, -73.8), near: { p: [-82.2, CL.top + 0.2, -73.8], r: 0.8 }, view: { from: [-83.9, CL.top + 1.5, -67.6], to: [-82.1, CL.top + 1.5, -68.3], look: [-84.2, CL.top + 1.05, -72] } });
  orb('planina', [150, 80, -290], 200, 'wide', 40, { at: V(70, TOWN_Y + 2.4, 30), near: { p: [70, TOWN_Y, 30], r: 1.4 }, wideView: { from: [40, 20, 60], to: [80, 26, 60], look: [130, 70, -280], lookTo: [130, 70, -280] } });
  orb('snijeg', [150, TOWN_Y + 132, -290], 60, 'wide', 40, { at: V(86, TOWN_Y + 2.4, 40), near: { p: [86, TOWN_Y, 40], r: 1.4 }, wideView: { from: [96, 74, -116], to: [122, 82, -126], look: [146, TOWN_Y + 122, -290], lookTo: [146, TOWN_Y + 122, -290] } });
  orb('magla', [140, TOWN_Y + 3, 56], 80, 'wide', TOWN_Y + 6, { at: V(96, TOWN_Y + 2.4, 60), swim: { p: [96, WY, 60], r: 2.0 }, wideView: { from: [92, 3.4, 90], to: [100, 4, 98], look: [138, 9, 62], lookTo: [138, 9, 62] } });
  orb('orao', [10 + 30 * Math.cos(0.6), 48, -40 + 24 * Math.sin(0.6)], 6, 'close', 48, { at: V(-6, TOWN_Y + 2.4, -36), near: { p: [-6, TOWN_Y, -36], r: 0.9 }, view: { from: [27, 45.4, -17], to: [38, 45.4, -15.4], look: [10 + 30 * Math.cos(0.6), 48, -40 + 24 * Math.sin(0.6)] } });
  // the last: the primeval forest itself, among its giants
  orb('prasuma', [0, TOWN_Y + 10, -50], 70, 'wide', TOWN_Y + 3.2, {
    stage: 2, at: V(-12, TOWN_Y + 3.2, -40), near: { p: [-12, TOWN_Y, -40], r: 1.2 },
    view: { from: [-2, TOWN_Y + 6, -13], to: [8, TOWN_Y + 8, -14], look: [0, TOWN_Y + 11, -56] },
    wideView: { from: [-40, 50, 30], to: [40, 50, 30], look: [0, 10, -50], lookTo: [0, 10, -50] },
  });

  // ==================== THE UNDERGROWTH ====================
  // thick under the trees, but clear of the landing places, of what the words show and of the way the cameras look at it
  {
    const START = [-14, 74], lanes = [[-30, -16, -30, 52, 1.8], [52, -22, 66, -6, 3.0], [54.6, -24.4, 68.6, -8.4, 2.0], [78, 18, 78, 18, 6], [-11.8, 22, 10.6, 22, 1.7], [...GF, ...GF, 5.6], [...OB, ...OB, 1.8], [...LF, ...LF, 0.8], [STREAM.x, POOL.z, STREAM.x, R0, 3.2], [POOL.x, POOL.z, POOL.x, POOL.z, 8], [26, 8, 26, 8, 5.4], [0, 66, 0, 120, 2.8], [0, 120, 0, 120, 15], [58, 99, 58, 99, 8.5], [...START, ...START, 2.6], [...START, -18, 60, 2]];
    for (const o of k.orbs) {
      const f = o.focus; if (o.near) lanes.push([o.near.p[0], o.near.p[2], ...(o.size < 5 ? [f.x, f.z] : [o.near.p[0], o.near.p[2]]), 1.5]);
      if (o.view && o.view.from[1] < TOWN_Y + 5) for (const u of [0, 0.5, 1]) lanes.push([o.view.from[0] + (o.view.to[0] - o.view.from[0]) * u, o.view.from[2] + (o.view.to[2] - o.view.from[2]) * u, o.view.look[0], o.view.look[2], 1.0]);
    }
    const clear = (x, z, m) => (z < R0 - 1.6 || z > R1 + 1.6) && trunks.every(([X, Z, s]) => Math.hypot(x - X, z - Z) > 0.4 * s + m * 0.7) && lanes.every(([ax, az, bx, bz, w]) => { const dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u) > w + m; });
    const pick = (l) => l[Math.floor(q(0, l.length))], Y = TOWN_Y, MOSS = ['#7f9440', '#4f6424'];
    const FE = [['#7c9640', '#4b6424'], ['#a09a3c', '#6a6420'], ['#c08a34', '#825417'], ['#5f8a42', '#385c26']], BU = [['#b8552c', '#7c2f12'], ['#8d9a3c', '#5b6a1c'], ['#d29a34', '#946414'], ['#a8442f', '#6e2416']], LV = [...BEECH, ['#c8432a', '#86200e']];
    const fern = (x, z, s, t, ink) => { const c = pick(FE); A(FERN, x, Y - 0.02, z, { tag: t, col: c[0], bleed: c[1], solid: false, ink: false, sway: 0.05 }, ...(ink = [q(0, 6.28), q(-0.1, 0.1), q(-0.1, 0.1), [s, s * q(0.9, 1.3), s], ink]).slice(0, 4)); if (ink[4]) A(FERN.userData.rib, x, Y - 0.015, z, { tag: t, col: c[1], bleed: c[1], solid: false, jitter: 0.006, sway: 0.05 }, ...ink.slice(0, 4)); };
    const young = (x, z, s, t) => { const c = mix(FIR[0], pick(['#7a8f3a', '#2c6470', '#4b7d46']), 0.4), a = q(0, 6); A(POLE, x, Y + 1.15 * s, z, { tag: t, col: '#5d4634', bleed: '#3b2b1f', solid: false }, 0, 0, 0, [0.075 * s, 2.34 * s, 0.075 * s]); for (let i = 0; i < 3; i++) A(SKIRT, x, Y + (0.78 + i * 0.6) * s, z, { tag: t, col: i % 2 ? c : mix(c, FIR[1], 0.25), bleed: FIR[1], hull: true, wall: true, sway: 0.05 }, a + i * 0.8, 0, 0, [(0.84 - i * 0.22) * s, (1.05 - i * 0.12) * s, (0.84 - i * 0.22) * s]); };
    const bush = (x, z, s, t) => { const c = pick(BU), a = q(0, 6); for (const [u, r, h] of [[0, 0, 0.62], [0, 0.5, 0.44], [2.1, 0.54, 0.4], [4.2, 0.48, 0.46]]) A(STONE0, x + Math.cos(a + u) * r * s, Y + h * 0.7 * s, z + Math.sin(a + u) * r * s, { tag: t, col: r ? mix(c[0], c[1], 0.3) : c[0], bleed: c[1], hull: true, sway: 0.05 }, a + u, 0.3, 0, [h * 1.05 * s, h * s, h * 1.05 * s]); };
    const stone = (x, z, s) => { const a = q(0, 6); A(STONE0, x, Y + 0.12 * s, z, { tag: 'hills', col: '#a9a497', bleed: '#6d6a62', hull: true }, a, 0.2, 0, [0.66 * s, 0.5 * s, 0.54 * s]); A(STONE0, x, Y + 0.3 * s, z, { tag: 'hills', col: MOSS[0], bleed: MOSS[1], solid: false, hull: true }, a + 0.4, 0, 0, [0.54 * s, 0.35 * s, 0.45 * s]); };
    const stump = (x, z, s) => { A(TRUNK, x, Y + 0.3 * s, z, { tag: 'hills', col: '#7d6a55', bleed: '#4e4030', hull: true }, 0, 0.05, 0.04, [0.52 * s, 0.7 * s, 0.52 * s]); A(G.CYL12, x, Y + 0.63 * s, z, { tag: 'hills', col: '#d8b888', bleed: '#a07a4a', solid: false, ink: false }, 0, 0.05, 0.04, [0.345 * s, 0.03, 0.345 * s]); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.add(ROOT, stick([x + Math.cos(a) * 0.36 * s, Y + 0.24 * s, z + Math.sin(a) * 0.36 * s], [x + Math.cos(a) * 0.95 * s, Y - 0.03, z + Math.sin(a) * 0.95 * s], 0.13 * s), { tag: 'hills', col: '#7d6a55', bleed: '#4e4030', hull: true, solid: false }); } };
    const snag = (x, z, s) => { const a = q(0, 6), h = q(4.6, 7.2) * s, D = { tag: 'hills', col: '#a59c8e', bleed: '#675f54', hull: true }; A(TRUNK, x, Y + h / 2, z, D, a, 0.04, 0.03, [0.42 * s, h, 0.42 * s]); A(G.CONE4, x, Y + h + 0.35 * s, z, { ...D, solid: false }, a, 0.04, 0.1, [0.3 * s, 0.9 * s, 0.22 * s]); for (const [u, y, l] of [[0, 0.55, 1.5], [2.4, 0.72, 1.1], [4.2, 0.4, 0.8]]) b.add(ROOT, stick([x, Y + h * y, z], [x + Math.cos(a + u) * l * s, Y + h * y + l * 0.5 * s, z + Math.sin(a + u) * l * s], 0.09 * s), { ...D, solid: false }); };
    const agaric = (x, z, s) => { for (const [ox, oz, r] of [[0, 0, 1], [0.34, 0.2, 0.7], [-0.2, 0.36, 0.55]]) { const X = x + ox * s, Z = z + oz * s, m = r * s; A(ROD, X, Y + 0.13 * m, Z, { tag: 'hills', col: '#f4ead2', bleed: '#bfae86', solid: false }, 0, 0, 0, [0.045 * m, 0.28 * m, 0.045 * m]); A(CAP, X, Y + 0.24 * m, Z, { tag: 'hills', col: '#d8301e', bleed: '#8e150c', hull: true, solid: false }, 0, 0, 0, [0.19 * m, 0.14 * m, 0.19 * m]); for (let i = 0; i < 5; i++) { const a = i * 2.4, e = 0.4 + (i % 3) * 0.32; A(G.ICO0, X + Math.cos(a) * Math.cos(e) * 0.185 * m, Y + (0.24 + Math.sin(e) * 0.136) * m, Z + Math.sin(a) * Math.cos(e) * 0.185 * m, { tag: 'hills', col: '#fbf3df', bleed: '#d6c7a0', solid: false, ink: false }, 0, 0, 0, 0.024 * m); } } };
    const litter = (x, z, n, t, ink) => { for (let i = 0; i < n; i++) { const a = q(0, 6.28), r = q(0.1, 1.7), c = pick(LV), s = q(0.26, 0.42); A(LEAF1, x + Math.cos(a) * r, Y + 0.05 + (i % 3) * 0.012, z + Math.sin(a) * r, { tag: t, col: c[0], bleed: c[1], solid: false, ink: ink && i % 2 === 0, jitter: 0.006 }, q(0, 6.28), 0, 0, [s * 0.62, 0.02, s]); } };
    const put = (n, x0, x1, z0, z1, t, wood = true) => {
      for (let i = 0; i < n; i++) {
        const x = q(x0, x1), z = q(z0, z1), p = Q(), s = q(0.85, 1.3);
        if (!clear(x, z, wood && p < 0.42 ? 0.4 : 0.9)) continue;
        b.object(() => {
          if (p < (wood ? 0.42 : 0.12)) { fern(x, z, s * 1.05, t, false); for (let j = 0; j < 3; j++) { const a = q(0, 6.28), X = x + Math.cos(a) * 1.1, Z = z + Math.sin(a) * 1.1, f = q(0.65, 1); if (j < 2 && clear(X, Z, 0.4)) fern(X, Z, f, t, false); } }
          else if (p < (wood ? 0.6 : 0.2)) young(x, z, s * q(0.8, 1.5), t);
          else if (p < (wood ? 0.71 : 0.42)) bush(x, z, s * 1.05, 'hills');
          else if (p < (wood ? 0.81 : 0.66)) { stone(x, z, s * 1.1); if (clear(x + 0.9, z + 0.4, 0.5)) stone(x + 0.9, z + 0.4, s * 0.6); }
          else if (p < 0.85 && wood) stump(x, z, s);
          else if (p < 0.885 && wood) snag(x, z, s);
          else if (p < 0.92 && wood) agaric(x, z, s * 1.2);
          else litter(x, z, 9, 'hills', false);
        });
      }
    };
    put(36, -40, -32, -14, 50, 'hills'); put(36, -28, -19, -14, 50, 'hills');      // (along the trail)
    put(165, -56, 46, -24, 50, 'hills'); put(44, -84, -56, -64, 48, 'hills'); put(34, 46, 100, -58, 50, 'hills');      // (in the wood)
    put(100, -46, 44, -88, -26, 'prasuma');      // (among the giants)
    put(56, -70, 70, 69, 108, 'hills', false);      // (a little on the meadow)
    // by the first landing: an old mossy log, ferns, young firs, stones, and meadow saffron in the grass
    b.object(() => {
      const LO = { tag: 'hills', col: '#80684f', bleed: '#4e3d2c', hull: true }, P0 = [-24.4, Y + 0.3, 70.6], P1 = [-19.4, Y + 0.34, 71.9];
      b.add(ROOT, stick(P0, P1, 0.44), LO); b.add(ROOT, stick([-21.6, Y + 0.5, 71.3], [-21.0, Y + 1.5, 70.8], 0.1), { ...LO, solid: false }); b.add(ROOT, stick([-24.0, Y + 0.66, 70.7], [-20.4, Y + 0.6, 71.64], 0.24), { tag: 'hills', col: MOSS[0], bleed: MOSS[1], solid: false, hull: true });
      b.add(G.CYL12, stick([-19.42, Y + 0.34, 71.895], [-19.36, Y + 0.34, 71.91], 0.262), { tag: 'hills', col: '#d8b888', bleed: '#a07a4a', solid: false });
    });
    b.object(() => { for (const [x, z, s] of [[-25.6, 71.8, 1.25], [-22.4, 72.2, 1.0], [-23.6, 69.4, 1.1], [-18.3, 71.0, 0.85], [-8.6, 71.6, 1.1], [-7.4, 70.4, 0.9], [-4.6, 72.4, 1.2], [-1.0, 70.2, 1.0]]) fern(x, z, s, 'hills'); });
    b.object(() => { young(-26.4, 76.6, 1.5, 'hills'); young(-5.8, 70.6, 1.3, 'hills'); young(-3.4, 73.9, 0.9, 'hills'); });
    b.object(() => { stone(-11.0, 70.4, 1.1); stone(-9.9, 71.0, 0.7); stone(-20.6, 69.2, 0.9); stone(-2.6, 71.2, 1.3); agaric(-18.6, 72.6, 1.25); });
    b.object(() => { litter(-17.6, 70.4, 7, 'hills', true); litter(-10.8, 72.4, 8, 'hills', true); litter(-21.4, 74.4, 7, 'hills'); litter(-6.4, 75.6, 7, 'hills', true); });
    b.object(() => { for (let i = 0; i < 24; i++) { const a = q(0, 6.28), g = i % 3, x = [-10.2, -17.8, -7.0][g] + Math.cos(a) * q(0.1, 0.9), z = [73.9, 72.9, 73.4][g] + Math.sin(a) * q(0.1, 0.8), s = q(0.85, 1.2); A(ROD, x, Y + 0.09 * s, z, { tag: 'hills', col: '#efe6d8', bleed: '#c2b2a4', solid: false, ink: false }, 0, 0, 0, [0.018 * s, 0.2 * s, 0.018 * s]); A(G.CONE8, x, Y + 0.25 * s, z, { tag: 'hills', col: i % 4 ? '#bb8ade' : '#d6a9ea', bleed: '#7d46a8', solid: false, ink: false }, a, Math.PI + 0.12, 0, [0.085 * s, 0.2 * s, 0.085 * s]); } });
  }

  // ==================== MORE FOR THE WORDS' PICTURES ====================
  // (last of all, so that the forest and its undergrowth keep their places)
  // ('kora') on its west side the old beech has the bark of a very old tree: long plates pointed at both ends (square ones looked like a stone wall), and dark furrows between them
  b.object(() => {
    const parts = [[], [], []];
    A(new THREE.CylinderGeometry(1.42, 1.42, 6.8, 18, 1, true, Math.PI / 2 - 4.86, 2.76), OB[0], TOWN_Y + 3.45, OB[1], { tag: 'kora', col: '#5b554b', bleed: '#322d27', solid: false, ink: false });
    for (let c = 0; c < 18; c++) for (let y = 0.12 + (c % 3) * 0.1, h; y < 6.5; y += h + 0.045) {
      h = q(0.34, 0.95); const a = 2.17 + c * 0.152 + q(-0.012, 0.012), n = V(Math.cos(a), 0, Math.sin(a)), t = V(-n.z, 0, n.x), w = q(0.145, 0.19) * 0.62, o = new THREE.Shape([[-w, -h * 0.3], [0, -h * 0.58], [w, -h * 0.34], [w * 0.86, h * 0.3], [w * 0.1, h * 0.58], [-w * 0.9, h * 0.34]].map(([u, v]) => new THREE.Vector2(u, v)));
      const g = new THREE.ExtrudeGeometry(o, { depth: 0.05, bevelThickness: 0.04, bevelSize: 0.022, bevelSegments: 1 }); g.rotateZ(q(-0.07, 0.07));
      parts[Math.floor(q(0, 3))].push(g.applyMatrix4(new THREE.Matrix4().makeBasis(t.negate(), V(0, 1, 0), n).setPosition(OB[0] + n.x * (1.41 + q(0, 0.03)), TOWN_Y + y + h / 2, OB[1] + n.z * 1.42)));
    }
    parts.forEach((l, i) => b.add(mergeGeometries(l), mat4(0, 0, 0), { tag: 'kora', col: ['#aaa091', '#978c7c', '#847968'][i], bleed: '#554b3c', solid: false }));
  });
  // the pictures of some words: what else takes its colour along, and from where they are seen
  const set = (id, o) => Object.assign(k.orbs.find((x) => x.id === id), o), at = (from, to, look) => ({ from, to, look });
  set('spomenik', { shot: 'wide', wideView: at([-20, 11, 53], [20, 11, 53], [0, TOWN_Y + 9, 120]) });      // (both wings, up to their tips, in an upright window too)
  set('bukva', { also: ['kora'], view: at([-8, 11, 52], [0, 11, 51.6], [OB[0], 15, OB[1]]) });      // (past the crowns at x 4 to 15)
  set('kora', { shot: 'wide', wideView: at([OB[0] - 4.4, TOWN_Y + 2.7, OB[1] + 1.4], [OB[0] - 4.6, TOWN_Y + 2.7, OB[1] + 0.2], [OB[0] - 0.8, TOWN_Y + 2.8, OB[1]]) });
  set('snijeg', { also: ['planina'], wideView: at([80, 62, -66], [108, 70, -76], [146, TOWN_Y + 122, -290]) });
  set('deblo', { shot: 'wide', also: ['korijen'], wideView: at([GF[0] + 9, TOWN_Y + 5.5, GF[1] + 14.5], [GF[0] + 2.4, TOWN_Y + 5.5, GF[1] + 15.4], [GF[0], TOWN_Y + 5.5, GF[1]]) });
  set('korijen', { shot: 'wide', also: ['deblo'], wideView: at([GF[0] - 3.8, TOWN_Y + 3.4, GF[1] + 11.7], [GF[0] + 2, TOWN_Y + 3.4, GF[1] + 11.7], [GF[0], TOWN_Y + 1.2, GF[1]]) });      // (before the two beeches there)
  set('trupac', { shot: 'wide', wideView: at([20, TOWN_Y + 5, 32], [17, TOWN_Y + 5, 34.5], [2.5, TOWN_Y + 1, 22]) });      // (from its sawn end)
  set('mladunce', { shot: 'wide', also: ['medvjed'], wideView: at([62.6, TOWN_Y + 2.5, -26.2], [62.2, TOWN_Y + 2.5, -20.8], [53, TOWN_Y + 0.75, -23.4]) });      // (a cub is small beside its mother)
  set('vatra', { shot: 'wide', wideView: at([57.2, TOWN_Y + 1.2, 103.5], [56.4, TOWN_Y + 1.2, 103.7], [56, TOWN_Y + 0.5, 101]) });      // (between two legs of the tripod)
  set('cuvar', { shot: 'wide', wideView: at([-28.9, TOWN_Y + 1.95, 39.3], [-27.3, TOWN_Y + 1.95, 38.7], [-25.4, TOWN_Y + 1.15, 43.6]) });
  set('planinar', { shot: 'wide', wideView: at([-27.2, TOWN_Y + 2.1, 40.7], [-28, TOWN_Y + 2.1, 41.5], [-30.6, TOWN_Y + 1.12, 36]) });      // (from behind, where his backpack is)
  set('magla', { also: ['rijeka', 'hills', 'jela', 'bukva'], wideView: at([121, 10.2, 101], [126.3, 10.8, 102], [138.4, 5.6, 62]) });      // (over the meadow and the river: mist is known by the trees that look out of it)

  return k.finish({ start: V(-14, TOWN_Y + 0.02, 74), fleur: V(0, 54, -40), leap: V(4, WY, 60), animals, leafEmitters });
}

// The people of the shared code wear plain clothes. The ranger ('cuvar') gets his hat, his badge and his field glasses, the hiker ('planinar') his
// backpack: they hang on the figure, so they go along when it moves (called once, src/maps/perucica.js)
export function dress(people) {
  const cyl = (r, R1, h, n = 14) => new THREE.CylinderGeometry(r, R1, h, n), bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  for (const p of people) {
    const o = p.o, t = o.tag; if (t !== 'cuvar' && t !== 'planinar') continue;
    const mat = washMat(t), put = (parent, geo, x, y, z, col, bleed, out = true) => { const m = new THREE.Mesh(paintGeo(geo.translate(x, y, z), { col, bleed, seed: [o.x, o.y + 1.2, o.z], radius: 2.6, dur: 3.2, hatch: 0.4 }), mat); if (out) addHull(m, 1.1); parent.add(m); };
    if (t === 'cuvar') {
      put(p.head, cyl(0.25, 0.25, 0.018, 20), 0, 0.075, 0, '#5d6b34', '#39431d'); put(p.head, cyl(0.115, 0.15, 0.18), 0, 0.17, 0, '#5d6b34', '#39431d'); put(p.head, cyl(0.147, 0.152, 0.035), 0, 0.105, 0, '#3a2c1c', '#241a10', false);
      put(p.torso, cyl(0.158, 0.158, 0.05).scale(1, 1, 0.76), 0, 0.03, 0, '#4a3420', '#2c1e11', false); put(p.torso, bx(0.05, 0.045, 0.02), 0, 0.03, 0.122, '#e2b53a', '#a87c1a', false);
      put(p.torso, cyl(0.032, 0.032, 0.012, 6).rotateX(Math.PI / 2), 0.085, 0.47, 0.135, '#f0c33c', '#b58718');      // (his badge)
      for (const s of [-1, 1]) { put(p.torso, cyl(0.03, 0.038, 0.13, 10).rotateX(-0.25), s * 0.038, 0.31, 0.155, '#2c3036', '#15181c'); put(p.torso, bx(0.014, 0.27, 0.012).rotateZ(s * -0.24).rotateX(0.05), s * 0.075, 0.5, 0.146, '#2c3036', '#15181c', false); }
    } else {
      put(p.torso, bx(0.32, 0.44, 0.18), 0, 0.36, -0.215, '#2f73a6', '#1c4a70'); put(p.torso, bx(0.34, 0.09, 0.21), 0, 0.6, -0.215, '#255f8c', '#163c5a'); put(p.torso, bx(0.22, 0.2, 0.06), 0, 0.28, -0.33, '#3d86ba', '#225a82');
      for (const s of [-1, 1]) { put(p.torso, bx(0.055, 0.2, 0.12), s * 0.185, 0.27, -0.215, '#255f8c', '#163c5a'); put(p.torso, bx(0.04, 0.44, 0.02).rotateX(-0.08), s * 0.105, 0.4, 0.142, '#1f4f75', '#12334d', false); put(p.torso, bx(0.03, 0.4, 0.012), s * 0.09, 0.4, -0.31, '#e9b63a', '#a97c16', false); }
      put(p.torso, cyl(0.075, 0.075, 0.42).rotateZ(Math.PI / 2), 0, 0.71, -0.22, '#e8a336', '#a86a14'); for (const s of [-1, 1]) put(p.torso, cyl(0.079, 0.079, 0.025).rotateZ(Math.PI / 2), s * 0.12, 0.71, -0.22, '#5a3a1e', '#34200e', false);
    }
  }
}
