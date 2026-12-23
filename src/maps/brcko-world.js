// Brčko (autumn): the broad Sava along the north of the town (flowing east, +x), the steel bridge to Croatia, the
// river port with its cranes and a barge; the promenade with fishermen; the town centre (square and fountain, the
// striped pseudo-Moorish City Hall, the White Mosque, the Orthodox church); the market with autumn produce; and a
// Posavina farm to the east (fields, corn, a čardak, plum jam boiling in a copper kazan, a stork's nest).
import { town, THREE, PAT, V, G, PAL, dynMesh, mat4, hipRoofGeo, gableRoofGeo } from './townkit.js';
import * as small from './small.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, paintGeo, washMat, addHull, tag } from '../paper.js';
import { beast, moving } from '../fauna.js';

export const TOWN_Y = 2.4;       // the south bank (Brčko)
export const NORTH_Y = 1.6;      // the north bank (Croatia)
export const BRIDGE_Y = 10;      // the bridge deck
const RZ0 = -84, RZ1 = -44;      // the river between these z
// a thin round stick from p to q (a rod, a neck, a twig); several shapes joined into one piece (for what moves)
const stick = (p, q, r) => { const a = V(...p), d = V(...q).sub(a), L = d.length(); return new THREE.Matrix4().compose(a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)), V(r, L, r)); };
const one = (...list) => mergeGeometries(list.map(([g, m]) => { const x = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); for (const n of Object.keys(x.attributes)) if (n !== 'position' && n !== 'normal') x.deleteAttribute(n); return x; }));
const cut = (list, depth) => { const s = new THREE.Shape(); list.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2); };      // (an outline cut out of a board)
// an open rowing boat, 1 x 1 x 2 (its bow towards -z), and its floor
const [HULL, FLOOR] = (() => {
  const half = [[0, -1], [0.3, -0.72], [0.44, -0.36], [0.5, 0.06], [0.47, 0.5], [0.38, 0.88], [0.3, 1]], ring = [...half, ...half.slice(1).reverse().map(([x, z]) => [-x, z])], n = ring.length;
  const at = (k, y) => ring.map(([x, z]) => [x * k, y, z * (k + (1 - k) * 0.5)]), rows = [at(0.6, 0), at(1, 1), at(0.86, 1), at(0.8, 0.5)], pos = [], fl = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const a = rows[r][i], b = rows[r][(i + 1) % n], c = rows[r + 1][(i + 1) % n], d = rows[r + 1][i]; pos.push(...a, ...c, ...b, ...a, ...d, ...c); }
  for (let i = 1; i < n - 1; i++) { pos.push(...rows[0][0], ...rows[0][i], ...rows[0][i + 1]); fl.push(...rows[3][0], ...rows[3][i + 1], ...rows[3][i]); }
  return [pos, fl].map((p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; });
})();
const BELL = new THREE.LatheGeometry([[0.02, 0.5], [0.15, 0.49], [0.22, 0.4], [0.25, 0.16], [0.29, -0.12], [0.38, -0.34], [0.5, -0.46], [0.46, -0.5], [0.02, -0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
const RAYS = cut(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, r = i % 2 ? 0.33 : 0.64; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.03);      // (the petals of a sunflower)
// cheap ones for what there is much of: only the upper face of a flat shape (what lies under it is never seen), a bent blade of maize, a twig, a thread
const face = (g, ax) => { const x = g.index ? g.toNonIndexed() : g, P = x.attributes.position, N = x.attributes.normal, p = []; for (let i = 0; i < P.count; i += 3) if (N.getComponent(i, ax) > 0.9) for (let j = 0; j < 3; j++) p.push(P.getX(i + j), P.getY(i + j), P.getZ(i + j)); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); return q; };
const MAPLE1 = face(small.MAPLE, 1), LEAF1 = face(small.LEAF, 1), RAYS1 = face(RAYS, 2), TWIG = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true), STRIP = new THREE.PlaneGeometry(1, 1);
const GOURD = (() => { const g = new THREE.SphereGeometry(1, 20, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z), k = i % 21 % 2 ? 1 : 0.86; P.setXYZ(i, x * k, y - Math.sign(y) * 0.3 * Math.max(0, 1 - r * 2), z * k); } g.computeVertexNormals(); return g; })();      // (a pumpkin: ten ribs, sunk in at the stalk)
const WRAP = new THREE.SphereGeometry(1, 6, 4, 0, 1.75, 0.7, 1.5);      // (a leaf lying round a cabbage)
const CORN = new THREE.BufferGeometry(); CORN.setAttribute('position', new THREE.Float32BufferAttribute([[-0.05, 0, 0], [0.05, 0, 0], [0.14, 0.3, 0.32], [-0.05, 0, 0], [0.14, 0.3, 0.32], [-0.14, 0.3, 0.32], [-0.14, 0.3, 0.32], [0.14, 0.3, 0.32], [0.12, 0.34, 0.72], [-0.14, 0.3, 0.32], [0.12, 0.34, 0.72], [-0.12, 0.34, 0.72], [-0.12, 0.34, 0.72], [0.12, 0.34, 0.72], [0, 0.02, 1.12]].flat(), 3)); CORN.computeVertexNormals();
const BLADE = new THREE.BufferGeometry(); BLADE.setAttribute('position', new THREE.Float32BufferAttribute([-0.04, 0, 0, 0.04, 0, 0, 0.1, 0.32, 0.38, -0.04, 0, 0, 0.1, 0.32, 0.38, -0.1, 0.32, 0.38, -0.1, 0.32, 0.38, 0.1, 0.32, 0.38, 0, 0.09, 0.85], 3)); BLADE.computeVertexNormals();
const STAR = cut(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.4 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.1);

export function buildBrckoWorld(scene) {
  const k = town(scene, {
    seed: 1892, sun: [-0.55, 0.42, 0.72], water: [1, 0],
    light: { shadow: [0.56, 0.52, 0.62], glow: [1.0, 0.8, 0.52], tint: [1.07, 0.97, 0.86], skyGlow: [0.98, 0.88, 0.7] },
    sky: ['#c4d9e2', '#8fb6cc'], clouds: [[-160, 80, -150, 9], [120, 86, -170, 10], [180, 76, 60, 8], [-180, 74, 90, 8], [40, 90, 210, 9]],
  });
  const { A, box, rr, R, orb, people, smoke, house, tree, b } = k;
  const { WHITE, STONE, WOOD_D, WOOD_W, TILE, SLAB } = PAL;
  const EMB_M = { tag: 'riverbank', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65 };
  const AUT = [['#e0a233', '#a8701a'], ['#d4762a', '#9a4c14'], ['#c9a43c', '#93761e'], ['#b8b04a', '#857f2a'], ['#d65a2a', '#9a3a14']];
  k.bigTags('most', 'rijeka', 'luka', 'setaliste', 'trg', 'pijaca', 'njiva', 'kukuruz', 'vijecnica', 'magla');
  k.lateTags('fenjer', 'pleter', 'topola', 'sljiva', 'suncokret', 'lisce');
  const leafEmitters = [];

  // ==================== TERRAIN AND THE SAVA ====================
  box(1500, 4, 1500, 0, -4.2, 0, { tag: 'hills', col: '#a8a868', bleed: '#7c7c44', pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)
  box(440, 6, 260, 0, TOWN_Y - 3, RZ1 + 130, { tag: 'riverbank', col: '#9ea85a', bleed: '#727c38', pat: PAT.grass });
  box(440, 6, 140, 0, NORTH_Y - 3, RZ0 - 70, { tag: 'riverbank', col: '#a6a45e', bleed: '#7a783a', pat: PAT.grass });
  box(440, 2, 44, 0, -2.2, (RZ0 + RZ1) / 2, { tag: 'riverbank', col: '#4a6a5a', bleed: '#2f4a3c', ink: false });
  b.object(() => {
    box(440, TOWN_Y + 1.6, 0.9, 0, TOWN_Y / 2 - 0.8, RZ1 - 0.45, EMB_M);
    box(440, NORTH_Y + 1.6, 0.9, 0, NORTH_Y / 2 - 0.8, RZ0 + 0.45, { ...EMB_M, col: '#a9a07c', bleed: '#7d7556', pat: PAT.grass });
  });
  // the Sava ('rijeka'): broad, slow, grey-green in autumn
  box(440, 0.12, RZ1 - RZ0 + 0.4, 0, -0.06, (RZ0 + RZ1) / 2, { tag: 'rijeka', col: '#5f8f84', bleed: '#3d675c', pat: PAT.water, hatch: 0, water: true, ink: false });
  // a sandbank with a flock of wild geese resting ('jato')
  A(G.CYL16, -34, 0.0, -72, { tag: 'riverbank', col: '#d8c89c', bleed: '#ab9a6c' }, 0, 0, 0, [8, 0.6, 3]);
  b.object(() => {
    for (const [gx, gz, ry] of [[-38, -72.6, 0.4], [-36.4, -71.2, -0.3], [-34.8, -72.8, 0.9], [-33.0, -71.6, 0.2], [-31.6, -72.9, -0.6], [-29.8, -71.8, 0.5]]) {
      const eats = Math.abs(ry) < 0.35;      // (two of them have their heads down in the sand)
      A(beast('goose', eats ? { wild: true, eats, pose: ({ neck, hd }) => { neck.rotation.x = 2.5; hd.rotation.x = -0.7; } } : { wild: true }), gx, 0.3, gz, { tag: 'jato', orb: 'jato', hull: true }, ry, 0, 0, 1.2);
    }
  });
  // fog ('magla') over the far bank: long veils, some before the poplars and some behind them, a little off the ground, so that the trees look out of them and the land shows below (one closed cloud looked like a lake, solid lumps like snow)
  const veil = (seed) => {      // (1 long and 1 high to either side: tongues of different length lying over each other, thin strokes at their edges; paler above, blue-grey below)
    const Q = rng(seed), q = (lo, hi) => lo + Q() * (hi - lo), p = [], N = [], tint = [], dark = [], TOP = new THREE.Color('#e6edf1'), LOW = new THREE.Color('#b0c3d0'), c = new THREE.Color();
    const tongue = (x, y, l, h, w, n) => { const s = q(0, 6.28), dip = q(-0.12, 0.12), at = (k) => { const a = k / n * Math.PI * 2, e = Math.cos(a), f = Math.sin(a); return [x + e * l, y + f * h * (1 - 0.35 * e * e) * (1 + 0.16 * Math.sin(a * 3 + s)) + dip * e * e, w]; }; for (let k = 0; k < n; k++) for (const [u, v, o] of [[x, y, w], at(k), at(k + 1)]) { p.push(u, v, o); N.push(0.2, 0.82, 0.53); c.copy(LOW).lerp(TOP, Math.min(1, Math.max(0, 0.5 + v * 0.7))); tint.push(c.r, c.g, c.b); c.multiplyScalar(0.8); dark.push(c.r, c.g, c.b); } };
    for (let i = 0; i < 8; i++) { const t = i / 7 * 2 - 1; tongue(t * 0.5 + q(-0.12, 0.12), (i % 2 ? 0.34 : -0.3) * q(0.5, 1.2), q(0.3, 0.52), q(0.2, 0.34), q(-0.3, 0.3), 20); }
    for (let i = 0; i < 18; i++) { const t = q(-0.85, 0.85); tongue(t, (i % 2 ? 1 : -1) * q(0.35, 0.95) * (1 - 0.5 * t * t), q(0.1, 0.3), q(0.025, 0.07), q(-0.4, 0.4), 8); }
    const g = new THREE.BufferGeometry(); for (const [n, l] of [['position', p], ['normal', N], ['tint', tint], ['dark', dark]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, 3)); return g;
  };
  const VEILS = [5, 11, 23].map(veil), FOG = { tag: 'magla', pool: 0.2, hatch: 0, solid: false, ink: false, sway: -2 };
  tag('magla').sheer = true;      // (it is not seen before its own paint comes: in the pictures of other words it would be holes)
  b.object(() => {
    for (let i = 0; i < 36; i++) { const [dx, up, z, l, h] = [[0, 2.7, -90.2, 8, 0.8], [7, 3.0, -95.4, 9.5, 1.15], [13, 3.4, -101, 9.5, 1.35], [4, 4.0, -107.5, 10.5, 1.5]][i % 4], w = 0.85 + ((i * 7) % 5) * 0.08; A(VEILS[(i + (i >> 2)) % 3], -74 + (i >> 2) * 18.6 + dx, NORTH_Y + up + (i % 3) * 0.35, z, FOG, 0, 0, 0, [l * w, h * w, 1.5]); }
  });

  // ==================== THE BRIDGE ('most') ====================
  const BX = -70;
  b.object(() => {
    const MS = { tag: 'most', col: '#6f8a78', bleed: '#4b6252' }, CON = { tag: 'most', col: '#c8c4b8', bleed: '#9c988c' };
    box(6, 0.6, 72, BX, BRIDGE_Y, -66, { tag: 'most', col: '#8c8a84', bleed: '#64625c', pat: PAT.cobble, ps: 0.5 });
    for (const pz of [-92, -78, -64, -50, -36]) box(2.6, BRIDGE_Y + 2, 3.4, BX, BRIDGE_Y / 2 - 1.3, pz, CON);
    for (const sx of [-3.2, 3.2]) {
      box(0.4, 0.5, 60, BX + sx, BRIDGE_Y + 6, -66, MS);
      box(0.4, 0.6, 72, BX + sx, BRIDGE_Y + 0.6, -66, MS);
      for (let z = -96; z <= -36; z += 6) box(0.36, 5.7, 0.36, BX + sx, BRIDGE_Y + 3.15, z, MS);
      for (let z = -96; z < -36; z += 6) { const up = ((z + 96) / 6) % 2 ? 1 : -1; box(0.24, Math.hypot(6, 5.7), 0.24, BX + sx, BRIDGE_Y + 3.15, z + 3, MS, 0, up * Math.atan2(6, 5.7), 0); }
    }
    for (let z = -96; z <= -36; z += 12) box(6.8, 0.36, 0.36, BX, BRIDGE_Y + 6, z, MS);
    for (const sx of [-2.9, 2.9]) box(0.12, 0.8, 72, BX + sx, BRIDGE_Y + 0.7, -66, { ...MS, wall: true });
    // the approaches: an embankment road down to each bank
    const ramp = (z0, z1, y0, y1) => {
      const L = Math.abs(z1 - z0), rise = y0 - y1, th = 8, a = Math.atan2(rise, L) * Math.sign(z1 - z0), zm = (z0 + z1) / 2, ym = (y0 + y1) / 2;
      box(6, th, Math.hypot(L, rise), BX, ym - (th / 2) * Math.cos(a), zm - (th / 2) * Math.sin(a), { tag: 'most', col: '#b4b0a4', bleed: '#8a867a', pat: PAT.blocks, ps: 0.5 }, 0, a, 0);
    };
    ramp(-30, 12, BRIDGE_Y + 0.3, TOWN_Y);
    ramp(-102, -140, BRIDGE_Y + 0.3, NORTH_Y);
  });

  // ==================== THE PORT ('luka') ====================
  b.object(() => {
    box(64, 0.12, 18, 61, TOWN_Y + 0.06, -35, { tag: 'luka', col: '#bdb9b0', bleed: '#949088', pat: PAT.cobble, ps: 0.3 });
    for (const rz of [-41.6, -33.4]) box(64, 0.08, 0.16, 61, TOWN_Y + 0.16, rz, { tag: 'luka', col: '#5f646b', bleed: '#3a3e44', solid: false });
  });
  for (const cx of [46, 68]) b.object(() => {
    const Y = { tag: 'dizalica', col: '#e8b830', bleed: '#b0841a' }, H = { tag: 'dizalica', col: '#2f6fa8', bleed: '#1c4a74' };
    for (const sx of [-3.2, 3.2]) for (const z of [-41.6, -33.4]) box(0.6, 9, 0.6, cx + sx, TOWN_Y + 4.5, z, Y);
    for (const z of [-41.6, -33.4]) box(7, 0.6, 0.6, cx, TOWN_Y + 9, z, Y);
    for (const sx of [-3.2, 3.2]) box(0.6, 0.6, 8.8, cx + sx, TOWN_Y + 9, -37.5, Y);
    box(5, 3.4, 6, cx, TOWN_Y + 11, -37.5, H);
    box(1.6, 1.6, 1.4, cx + 1.4, TOWN_Y + 10.6, -41.2, { tag: 'dizalica', col: '#cfe6f2', bleed: '#8fb6cc' });
    box(6.9, 0.3, 8.7, cx, TOWN_Y + 9.35, -37.5, Y);      // (the deck under its cabin)
    box(1.0, 1.0, 20.5, cx, TOWN_Y + 13.45, -48.09, Y, 0, 0.252, 0);
    box(2.6, 2.0, 2.1, cx, TOWN_Y + 11.4, -33.5, { tag: 'dizalica', col: '#7d8088', bleed: '#55585e' });      // (the counterweight, bolted to the cabin's back)
    box(0.06, 12.2, 0.06, cx, TOWN_Y + 10.0, -58, { tag: 'dizalica', col: '#2b2e32', solid: false });
    A(G.CONE4, cx, TOWN_Y + 3.6, -58, { tag: 'dizalica', col: '#2b2e32', bleed: '#16181a', solid: false }, 0, Math.PI, 0, [0.3, 0.6, 0.3]);
  });
  b.object(() => {      // containers ('kontejner')
    for (const [x, z, y, c] of [[83, -38.6, 0, '#c9452c'], [83, -35.6, 0, '#2f6fa8'], [83, -38.6, 1, '#3f8a5a'], [90, -38.6, 0, '#e8b830'], [90, -35.6, 0, '#c9452c']]) {
      box(6, 2.6, 2.6, x, TOWN_Y + 1.3 + y * 2.62, z, { tag: 'kontejner', col: c, bleed: '#4a3a2a', pat: PAT.planks, ps: 8 });
    }
  });
  b.object(() => {      // the barge ('teglenica') with its gravel, moored to the quay
    const TG = { tag: 'teglenica', col: '#3d4650', bleed: '#252b31' };
    box(36, 1.8, 6.4, 56, 0.3, -50.8, TG);
    box(36.2, 0.3, 6.6, 56, 1.0, -50.8, { tag: 'teglenica', col: '#b8452c', bleed: '#86301c', solid: false });
    A(G.CONE4, 37.2, 0.3, -50.8, TG, Math.PI / 4, 0, Math.PI / 2, [2.3, 2.4, 2.3]);
    for (const gx of [48, 60]) A(G.ICO, gx, 1.2, -50.8, { tag: 'teglenica', col: '#c8b48e', bleed: '#9c8862', hull: true }, 0, 0, 0, [5.2, 1.6, 2.4]);
    box(3, 2.2, 3.4, 71.6, 2.3, -50.8, { tag: 'teglenica', col: '#e8e4da', bleed: '#c0baa8' });
    box(3.4, 0.2, 3.8, 71.6, 3.5, -50.8, TG);
    for (const s of [-1, 1]) box(0.08, 0.8, 1.2, 71.6 + s * 1.52, 2.6, -50.8, { tag: 'teglenica', col: '#8fb6cc', bleed: '#5f8aa6', solid: false });
  });
  people.push({ kind: 'chat', x: 68.4, y: 1.24, z: -49.2, ry: -0.2, tag: 'mornar', top: '#2f4f7f', capCap: true });
  b.object(() => {      // bollards ('bitva') on the quay edge, ropes to the barge
    for (const x of [42, 54, 66]) {
      A(G.CYL12, x, TOWN_Y + 0.3, -44.4, { tag: 'bitva', col: '#2b2e32', bleed: '#16181a' }, 0, 0, 0, [0.26, 0.6, 0.26]);
      A(G.CYL12, x, TOWN_Y + 0.64, -44.4, { tag: 'bitva', col: '#2b2e32', bleed: '#16181a' }, 0, 0, 0, [0.36, 0.1, 0.36]);
    }
    for (const x of [42, 54, 66]) box(0.06, 0.06, 3.6, x, (TOWN_Y + 0.5 + 1.1) / 2, -46.1, { tag: 'props', col: '#d8c39a', solid: false }, 0, Math.atan2(TOWN_Y + 0.5 - 1.1, 3.4), 0);
  });
  // the buoy ('bova')
  {
    const g = new THREE.Group(); g.position.set(-6, 0.05, -66); scene.add(g);
    dynMesh(G.CONE8, 'bova', '#d8382c', '#9a2116', g, 0, 0.7, 0, [0.6, 1.4, 0.6], 1.1);
    dynMesh(G.CYL12, 'bova', '#f4f0e4', '#d0c9b8', g, 0, 0.55, 0, [0.5, 0.25, 0.5], 1.0);
    dynMesh(G.CYL12, 'bova', '#d8382c', '#9a2116', g, 0, 0.1, 0, [0.7, 0.3, 0.7], 1.1);
    k.rock.push({ g, home: g.position.clone(), amp: 0.08, ph: 0.2 });
  }

  // ==================== THE PROMENADE ('setaliste') ====================
  box(88, 0.12, 9.6, -16, TOWN_Y + 0.06, -39.2, { tag: 'setaliste', col: '#d8d0bc', bleed: '#b0a792', pat: PAT.cobble, ps: 0.8 });
  b.object(() => {
    const RL = { tag: 'setaliste', col: '#4a4e55', bleed: '#2c2f33', wall: true };
    for (const [x0, x1] of [[-60, -37.2], [-30.8, 28]]) {
      box(x1 - x0, 0.1, 0.12, (x0 + x1) / 2, TOWN_Y + 1.1, -43.8, RL);
      for (let x = x0; x <= x1 + 0.01; x += 2) box(0.1, 1.0, 0.1, x, TOWN_Y + 0.6, -43.8, RL);
    }
  });
  b.object(() => {      // street lamps ('fenjer')
    for (const x of [-54, -40, -26, -12, 2, 16]) {
      const F = { tag: 'fenjer', col: '#2f3236', bleed: '#18191b' };
      A(G.CYL, x, TOWN_Y + 1.9, -35.4, F, 0, 0, 0, [0.1, 3.6, 0.1]);
      box(0.5, 0.6, 0.5, x, TOWN_Y + 3.95, -35.4, { tag: 'fenjer', col: '#f6e6a8', bleed: '#d8b860' });
      A(G.CONE4, x, TOWN_Y + 4.45, -35.4, F, Math.PI / 4, 0, 0, [0.45, 0.4, 0.45]);
    }
  });
  b.object(() => {      // benches
    for (const x of [-47, -33, -5, 9, 23]) {
      box(2.2, 0.1, 0.6, x, TOWN_Y + 0.55, -35.6, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
      box(2.2, 0.5, 0.08, x, TOWN_Y + 0.9, -35.3, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
      for (const ox of [-0.9, 0.9]) box(0.1, 0.5, 0.55, x + ox, TOWN_Y + 0.3, -35.6, { tag: 'props', col: '#2f3236', bleed: '#18191b' });
    }
  });
  b.object(() => {      // the old anchor ('sidro') on its stone
    box(1.6, 0.8, 1.6, -46, TOWN_Y + 0.5, -38, { tag: 'props', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 1 });
    const SI = { tag: 'sidro', col: '#4a4a4c', bleed: '#2a2a2c' };
    A(G.CYL, -46, TOWN_Y + 2.1, -38, SI, 0, 0, 0, [0.12, 2.4, 0.12]);
    box(1.5, 0.16, 0.16, -46, TOWN_Y + 3.05, -38, SI);
    A(new THREE.TorusGeometry(0.85, 0.11, 6, 14, Math.PI), -46, TOWN_Y + 1.85, -38, SI, 0, 0, Math.PI);
    A(new THREE.TorusGeometry(0.18, 0.06, 5, 10), -46, TOWN_Y + 3.4, -38, SI);
  });
  people.push({ kind: 'fisher', x: -22, y: TOWN_Y + 0.12, z: -42.8, ry: Math.PI, tag: 'ribar' });
  b.object(() => {      // spare rods ('stap') leaning on the railing: a cork grip with its reel, then thinner and thinner, the line down to a float
    for (const [x, u] of [[-19.4, -0.05], [-18.5, 0.06]]) {
      const at = (t) => [x + u * t, TOWN_Y + 0.18 + 0.537 * t, -42.2 - 0.843 * t];
      for (const [t0, t1, r, col, bleed] of [[0, 1.0, 0.075, '#d2a56a', '#9c7038'], [0.95, 2.7, 0.055, '#8e4a26', '#5c2c12'], [2.65, 4.6, 0.04, '#a85a2c', '#6e3514'], [4.55, 6.6, 0.026, '#a85a2c', '#6e3514']]) b.add(G.CYL, stick(at(t0), at(t1), r), { tag: 'stap', col, bleed });
      b.push(mat4(...at(1.25), 0, 0.567 - Math.PI / 2));      // (here +y is up along the rod)
      A(G.CYL12, 0, 0, 0.16, { tag: 'stap', col: '#3d444c', bleed: '#22272c' }, 0, 0, Math.PI / 2, [0.13, 0.12, 0.13]); box(0.03, 0.03, 0.2, 0.1, 0.05, 0.2, { tag: 'stap', col: '#c9ced2', bleed: '#8b9196' });
      b.pop();
      b.add(G.CYL, stick(at(6.55), [x + u * 6.6, 0.06, -49.0], 0.009), { tag: 'stap', col: '#8f989c', solid: false }); A(G.SPHERE, x + u * 6.6, 0.07, -49.0, { tag: 'stap', col: '#d8382c', bleed: '#9a2116', solid: false }, 0, 0, 0, [0.07, 0.1, 0.07]);
    }
    box(0.62, 0.3, 0.34, -20.4, TOWN_Y + 0.27, -42.3, { tag: 'props', col: '#4f7a5a', bleed: '#33533c' }, 0.2); box(0.5, 0.06, 0.24, -20.4, TOWN_Y + 0.45, -42.3, { tag: 'props', col: '#c9b48a', bleed: '#94815a' }, 0.2);      // (a tackle box)
  });
  b.object(() => {      // a net ('mreza') drying on a frame
    for (const ox of [-1.5, 1.5]) box(0.14, 2.4, 0.14, -10 + ox, TOWN_Y + 1.2, -38, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(3.2, 0.14, 0.14, -10, TOWN_Y + 2.35, -38, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    const MZ = { tag: 'mreza', col: '#4a8a74', bleed: '#2c5c4c', solid: false }, W = 1.38, H = 0.82;      // (its meshes: threads one way and the other)
    for (const s of [-1, 1]) for (let c = -W - H + 0.2; c < W + H; c += 0.24) { const x0 = Math.max(-W, c - H), x1 = Math.min(W, c + H), sag = (x) => 0.1 * (x / W) ** 2; b.add(STRIP, stick([-10 + x0, TOWN_Y + 1.42 + s * (c - x0) + sag(x0), -38 + s * 0.02], [-10 + x1, TOWN_Y + 1.42 + s * (c - x1) + sag(x1), -38 + s * 0.02], 0.03), MZ); }
    for (const y of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -W + i * W / 2, z = x + W / 2, sag = (q) => 0.1 * (q / W) ** 2; b.add(G.CYL, stick([-10 + x, TOWN_Y + 1.42 + y * H + sag(x), -38], [-10 + z, TOWN_Y + 1.42 + y * H + sag(z), -38], 0.035), { ...MZ, col: '#c9a868', bleed: '#94743a', ink: false }); }
    for (const x of [-1, 1]) b.add(G.CYL, stick([-10 + x * W, TOWN_Y + 0.68, -38], [-10 + x * W, TOWN_Y + 2.36, -38], 0.035), { ...MZ, col: '#c9a868', bleed: '#94743a', ink: false });
    for (let i = 0; i < 5; i++) A(G.CYL, -11.1 + i * 0.55, TOWN_Y + 0.62 + 0.1 * ((i - 2) * 0.4) ** 2, -38, { ...MZ, col: '#e07a34', bleed: '#a04e16' }, 0, 0, Math.PI / 2, [0.09, 0.2, 0.09]);      // (its floats)
    b.block(G.BOX, mat4(-10, TOWN_Y + 1.45, -38, 0, 0, 0, [2.8, 1.7, 0.06]), { wall: true, tag: 'mreza' });      // (nobody flies through it)
  });
  b.object(() => {      // the jetty and the boat ('camac')
    box(4, 0.24, 6.4, -34, 1.0, -47.2, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const [x, z] of [[-35.8, -50.2], [-32.2, -50.2], [-35.8, -47.4], [-32.2, -47.4]]) A(G.CYL, x, -0.2, z, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.14, 2.4, 0.14]);
    box(2.6, 0.3, 1.2, -34, TOWN_Y - 0.55, -44.4, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] }, 0, 0.6, 0);
  });
  {
    const g = new THREE.Group(); g.position.set(-29.8, 0.12, -48.5); scene.add(g);
    dynMesh(HULL, 'camac', '#6b8a5a', '#4a6338', g, 0, -0.28, 0, [1.6, 0.66, 2.1], 1.2);
    dynMesh(FLOOR, 'camac', '#7c5e40', '#4e3822', g, 0, -0.28, 0, [1.6, 0.66, 2.1], 0);
    dynMesh(one([G.BOX, mat4(0, 0.24, -0.5, 0, 0, 0, [1.3, 0.07, 0.3])], [G.BOX, mat4(0, 0.24, 0.7, 0, 0, 0, [1.34, 0.07, 0.3])],      // two seats, a pair of oars
      ...[-1, 1].flatMap((s) => [[G.CYL, stick([s * 0.34, 0.32, 1.5], [s * 0.42, 0.46, -1.1], 0.035)], [G.BOX, mat4(s * 0.43, 0.475, -1.36, -s * 0.03, 0.05, 0, [0.18, 0.035, 0.56])]])), 'camac', '#d2a468', '#96692f', g, 0, 0, 0, 1, 1.0);
    k.rock.push({ g, home: g.position.clone(), amp: 0.04, ph: 1.2 });
  }
  for (const [hx, hz, rx, rz, sp, ph] of [[-14, -50, 3, 1.6, 0.4, 0], [-4, -52, 2.4, 1.4, 0.5, 2]]) {      // carp ('saran')
    const g = new THREE.Group(); g.position.set(hx, 0.1, hz); scene.add(g);
    const m = moving('river', { kind: 'carp' }, 'saran', g, 1.3); m.position.y = 0.06; m.rotation.z = 0.42;      // (a little on its side, so that one sees its scales)
    k.fish.push({ g, home: V(hx, 0.1, hz), rx, rz, speed: sp, phase: ph });
  }
  b.object(() => {      // a parked bicycle ('bicikl')
    const BI = { tag: 'bicikl', col: '#2f7fa8', bleed: '#1c5474' };
    for (const ox of [-0.62, 0.62]) A(new THREE.TorusGeometry(0.34, 0.04, 6, 16), 5 + ox, TOWN_Y + 0.46, -36.6, { tag: 'bicikl', col: '#2b2e32', bleed: '#16181a' });
    box(1.1, 0.06, 0.06, 5, TOWN_Y + 0.72, -36.6, BI, 0, 0, 0.15);
    for (const [x0, y0, x1, y1] of [[4.76, 0.44, 5.48, 0.84], [4.76, 0.44, 4.38, 0.46], [4.38, 0.46, 4.85, 0.78]]) b.add(G.CYL, stick([x0, TOWN_Y + y0, -36.6], [x1, TOWN_Y + y1, -36.6], 0.032), BI); A(G.CYL12, 4.76, TOWN_Y + 0.44, -36.6, { tag: 'bicikl', col: '#8b9196', bleed: '#5a6066' }, 0, Math.PI / 2, 0, [0.09, 0.05, 0.09]);
    box(0.06, 0.55, 0.06, 4.8, TOWN_Y + 0.68, -36.6, BI, 0, 0, -0.3);
    box(0.06, 0.6, 0.06, 5.5, TOWN_Y + 0.74, -36.6, BI, 0, 0, 0.35);
    box(0.28, 0.06, 0.14, 4.87, TOWN_Y + 0.98, -36.6, { tag: 'bicikl', col: '#2b2e32', bleed: '#16181a' });
    box(0.06, 0.06, 0.5, 5.41, TOWN_Y + 1.05, -36.6, BI);
  });

  // ==================== THE TOWN CENTRE ====================
  box(40, 0.1, 32, -24, TOWN_Y + 0.05, 12, { tag: 'trg', col: '#d6ccb6', bleed: '#ada28a', pat: PAT.cobble, ps: 0.6 });
  b.object(() => {      // the fountain ('fontana')
    const FO = { tag: 'fontana', col: '#e3dac6', bleed: '#bcb09a', pat: PAT.blocks, ps: 1.2 };
    A(G.CYL16, -24, TOWN_Y + 0.4, 12, FO, 0, 0, 0, [3.2, 0.8, 3.2]);
    A(G.CYL16, -24, TOWN_Y + 0.74, 12, { tag: 'fontana', col: '#6ab6c0', bleed: '#3a8692', pat: PAT.water, hatch: 0, ink: false, solid: false }, 0, 0, 0, [2.9, 0.06, 2.9]);
    A(G.CYL12, -24, TOWN_Y + 1.6, 12, FO, 0, 0, 0, [0.4, 2.0, 0.4]);
    A(G.CYL16, -24, TOWN_Y + 2.6, 12, FO, 0, 0, 0, [1.1, 0.2, 1.1]);
    A(G.CYL, -24, TOWN_Y + 3.4, 12, { tag: 'fontana', col: '#eef8fa', bleed: '#bcd8de', solid: false, ink: false }, 0, 0, 0, [0.12, 1.4, 0.12]);
  });
  // the City Hall ('vijecnica'): striped pseudo-Moorish, towers and domes, facing the square (north)
  b.object(() => {
    const VW = { tag: 'vijecnica', col: '#f0d9a8', bleed: '#c8ae78' }, RED = { tag: 'vijecnica', col: '#c2563a', bleed: '#8e3a22', solid: false }, DK = { tag: 'vijecnica', col: '#3a3029', bleed: '#231c17', solid: false };
    box(26, 8.6, 12, -24, TOWN_Y + 4.3, 40, VW);
    A(hipRoofGeo(27, 13, 2.2), -24, TOWN_Y + 8.6, 40, { tag: 'vijecnica', col: '#7d8a84', bleed: '#58645e', pat: PAT.roof });
    for (const tx of [-36.5, -11.5]) {
      box(4, 12, 4, tx, TOWN_Y + 6, 35.6, VW);
      A(G.HEMI, tx, TOWN_Y + 12, 35.6, { tag: 'vijecnica', col: '#6f9a8a', bleed: '#4a6e60', hull: true }, 0, 0, 0, [2.2, 2.4, 2.2]);
      A(G.CYL, tx, TOWN_Y + 14.9, 35.6, { tag: 'vijecnica', col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.05, 1.2, 0.05]);
      for (let i = 0; i < 10; i++) box(4.04, 0.3, 4.04, tx, TOWN_Y + 0.9 + i * 1.1, 35.6, RED);
    }
    box(7, 11, 1.4, -24, TOWN_Y + 5.5, 33.4, VW);
    A(G.HEMI, -24, TOWN_Y + 11, 34.4, { tag: 'vijecnica', col: '#6f9a8a', bleed: '#4a6e60', hull: true }, 0, 0, 0, [3.0, 3.0, 2.4]);
    for (let i = 0; i < 8; i++) box(26.04, 0.3, 0.06, -24, TOWN_Y + 0.9 + i * 1.05, 33.98, RED);
    for (let i = 0; i < 10; i++) box(7.04, 0.3, 0.06, -24, TOWN_Y + 0.9 + i * 1.05, 32.68, RED);
    for (const fl of [0, 1]) for (const ox of [-9, -6.6, -4.2, 4.2, 6.6, 9]) {      // horseshoe-arched windows
      box(1.1, 1.5, 0.08, -24 + ox, TOWN_Y + 1.9 + fl * 4, 33.94, DK);
      A(G.CYL16, -24 + ox, TOWN_Y + 2.65 + fl * 4, 33.94, DK, 0, Math.PI / 2, 0, [0.62, 0.08, 0.62]);
    }
    box(2.2, 3.0, 0.08, -24, TOWN_Y + 1.5, 32.64, DK);
    A(G.CYL16, -24, TOWN_Y + 3.0, 32.64, DK, 0, Math.PI / 2, 0, [1.22, 0.08, 1.22]);
    for (const ox of [-1.8, 0, 1.8]) { box(1.0, 1.5, 0.08, -24 + ox, TOWN_Y + 6.4, 32.64, DK); A(G.CYL16, -24 + ox, TOWN_Y + 7.15, 32.64, DK, 0, Math.PI / 2, 0, [0.56, 0.08, 0.56]); }
  });
  b.object(() => {      // the flag ('zastava') on the central dome
    A(G.CYL, -24, TOWN_Y + 15.5, 34.4, { tag: 'props', col: '#d8d4ca', bleed: '#aaa69c' }, 0, 0, 0, [0.06, 3.6, 0.06]);
    box(2.4, 1.4, 0.06, -22.75, TOWN_Y + 16.6, 34.4, { tag: 'zastava', col: '#2a4aa8', bleed: '#1a3078' });
    A(cut([[-0.5, 0.69], [0.88, 0.69], [0.88, -0.69]], 0.11), -22.75, TOWN_Y + 16.6, 34.4, { tag: 'zastava', col: '#f2c230', bleed: '#c49412', solid: false });
    for (let i = 0; i < 7; i++) A(STAR, -23.46 + i * 0.192, TOWN_Y + 17.2 - i * 0.18, 34.4, { tag: 'zastava', col: '#fbf8ee', bleed: '#cfd3dc', solid: false, ink: false }, 0, 0, 0, [0.085, 0.085, 1.1]);
  });
  // the White Mosque ('dzamija') and its minaret ('munara')
  b.object(() => {
    const DZ = { tag: 'dzamija', col: '#f3f1e8', bleed: '#a9b4c0' };
    box(12, 7, 12, 14, TOWN_Y + 3.5, 6, DZ);
    A(G.CYL16, 14, TOWN_Y + 7.5, 6, DZ, 0, 0, 0, [5.6, 1.0, 5.6]);
    A(G.HEMI, 14, TOWN_Y + 8, 6, { tag: 'dzamija', col: '#c9d3da', bleed: '#8496a6', hull: true }, 0, 0, 0, [5.2, 4.6, 5.2]);
    A(G.CYL, 14, TOWN_Y + 13.2, 6, { tag: 'dzamija', col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.06, 1.6, 0.06]);
    box(2.2, 3.4, 0.2, 14, TOWN_Y + 1.7, -0.1, { tag: 'dzamija', col: '#5a7a8a', solid: false });
    for (const ox of [-4, 4]) box(1.2, 2.6, 0.2, 14 + ox, TOWN_Y + 3.4, -0.1, { tag: 'dzamija', col: '#5a7a8a', solid: false });
  });
  b.object(() => {
    const MU = { tag: 'munara', col: '#f3f1e8', bleed: '#a9b4c0' };
    A(G.CYL12, 22.5, TOWN_Y + 13, 14, MU, 0, 0, 0, [1.0, 26, 1.0]);
    for (const y of [17, 23]) A(G.CYL12, 22.5, TOWN_Y + y, 14, MU, 0, 0, 0, [1.55, 0.35, 1.55]);
    A(G.CONE8, 22.5, TOWN_Y + 28.2, 14, { tag: 'munara', col: '#8d9ba6', bleed: '#5f6e7a' }, 0, 0, 0, [1.05, 4.4, 1.05]);
  });
  // the Orthodox church ('crkva') and its bell ('zvono')
  b.object(() => {
    const CR = { tag: 'crkva', col: '#f2e6c4', bleed: '#cbbd98' };
    box(8, 7, 14, -56, TOWN_Y + 3.5, 25, CR);
    A(gableRoofGeo(15, 9, 3.2), -56, TOWN_Y + 7, 25, { tag: 'crkva', col: '#7a4a3a', bleed: '#523024', pat: PAT.roof }, Math.PI / 2);
    A(G.HEMI, -56, TOWN_Y + 3.5, 32, CR, 0, Math.PI / 2, 0, [3.6, 3.0, 3.5]);
    box(4, 13, 4, -56, TOWN_Y + 6.5, 16, CR);
    box(5, 0.3, 5, -56, TOWN_Y + 9.2, 16, { tag: 'crkva', col: '#d8ccaa', bleed: '#ae9f7c' });
    for (const [ox, oz, w, d] of [[0, -2.02, 1.4, 0.08], [0, 2.02, 1.4, 0.08], [-2.02, 0, 0.08, 1.4], [2.02, 0, 0.08, 1.4]]) box(w, 1.8, d, -56 + ox, TOWN_Y + 10.6, 16 + oz, { tag: 'crkva', col: '#2a2420', bleed: '#16120f', solid: false });
    A(G.SPHERE, -56, TOWN_Y + 14.4, 16, { tag: 'crkva', col: '#4f8a6a', bleed: '#335e46', hull: true }, 0, 0, 0, [1.9, 2.4, 1.9]);
    A(G.CYL, -56, TOWN_Y + 17.4, 16, { tag: 'crkva', col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.06, 1.6, 0.06]);
    box(0.9, 0.06, 0.06, -56, TOWN_Y + 17.7, 16, { tag: 'crkva', col: '#d5b043', solid: false });
    box(2.2, 3.0, 0.2, -56, TOWN_Y + 1.5, 13.9, { tag: 'crkva', col: '#4a3120', solid: false });
  });
  b.object(() => {      // (it hangs from a beam before the opening, a clapper in it)
    box(1.7, 0.16, 0.16, -56, TOWN_Y + 11.42, 13.62, { tag: 'crkva', col: WOOD_D[0], bleed: WOOD_D[1], solid: false }); for (const s of [-0.7, 0.7]) box(0.14, 0.11, 0.5, -56 + s, TOWN_Y + 11.42, 13.84, { tag: 'crkva', col: WOOD_D[0], bleed: WOOD_D[1], solid: false });
    A(BELL, -56, TOWN_Y + 10.86, 13.62, { tag: 'zvono', col: '#d9a441', bleed: '#94671c', hull: true, edge: 40, solid: false }, 0, 0, 0, [0.92, 1.0, 0.92]);
    A(new THREE.TorusGeometry(0.29, 0.022, 6, 18).rotateX(Math.PI / 2), -56, TOWN_Y + 10.68, 13.62, { tag: 'zvono', col: '#b27d28', bleed: '#7a5214', solid: false, ink: false }); A(G.SPHERE, -56, TOWN_Y + 10.36, 13.62, { tag: 'zvono', col: '#5a4226', bleed: '#38270f', solid: false }, 0, 0, 0, 0.09);
  });
  // fallen leaves ('lisce') raked into a heap in the church garden, the rake ('grablje') leaning on it
  b.object(() => {
    A(G.HEMI, -46.5, TOWN_Y - 0.02, 30, { tag: 'lisce', col: '#c8802c', bleed: '#8e5416', hull: true }, 0.5, 0, 0, [1.35, 0.62, 1.2]);
    for (let i = 0; i < 45; i++) {      // (leaf by leaf, all over the heap and a few beside it)
      const a = i * 2.4, q = Math.sqrt((i + 0.5) / 36), up = Math.max(0, 1 - q * q), sl = q < 1 ? 0.5 * q : 0.05, sz = 0.36 + (i * 7 % 5) * 0.035, t = rr(0, 6);
      b.push(mat4(-46.5 + Math.sin(a) * q * 1.36, TOWN_Y + 0.62 * Math.sqrt(up) + 0.035, 30 + Math.cos(a) * q * 1.21, a, sl + (q < 1 ? 0.1 : 0)));
      A(i % 3 ? MAPLE1 : LEAF1, 0, 0, 0, { tag: 'lisce', col: ['#e8b23a', '#d9702a', '#c8401f', '#e2912e', '#b7a43c'][i % 5], bleed: ['#a8741a', '#96430f', '#84240e', '#9e5c12', '#7a6a1c'][i % 5], solid: false }, t, 0, 0, [sz, 0.03, sz * 1.1]);
      b.pop();
    }
  });
  tree(-44.62, TOWN_Y, 31.15, 1.05, 'round', 'riverbank', '#d4762a', '#9a4c14');      // (the tree they fell from; the rake leans on its trunk)
  b.object(() => {
    b.push(mat4(-44.78, TOWN_Y + 0.13, 29.98, 0.17, 0.475));
    A(G.CYL, 0, 0.99, 0, { tag: 'grablje', col: '#b07a42', bleed: '#74491f' }, 0, 0, 0, [0.034, 1.84, 0.034]);
    A(small.RAKE, 0, 0.0, 0, { tag: 'grablje', col: '#5f666e', bleed: '#363b41' }, 0, 0, 0, [0.7, 0.26, 0.12]);
    b.pop();
  });

  // ==================== THE MARKET ('pijaca') ====================
  b.object(() => {
    const PI = { tag: 'pijaca', col: '#5f7d8a', bleed: '#3f5a66' };
    for (const x of [2, 18, 34]) for (const z of [34, 48]) box(0.3, 4, 0.3, x, TOWN_Y + 2, z, PI);
    box(33, 0.24, 15.4, 18, TOWN_Y + 4.1, 41, { tag: 'pijaca', col: '#b8452c', bleed: '#86301c', pat: PAT.roof }, 0, 0.05, 0);
    for (const x of [8, 18, 28]) box(6, 0.9, 2.2, x, TOWN_Y + 0.45, 41, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
  });
  b.object(() => {      // pumpkins ('bundeva')
    for (const [x, z, r] of [[5.6, 40.6, 0.42], [6.5, 41.4, 0.38], [6.1, 40.2, 0.34], [4.6, 43.0, 0.5], [3.6, 43.6, 0.44]]) { const y = (z > 42 ? TOWN_Y : TOWN_Y + 0.9) + r * 0.7; A(GOURD, x, y, z, { tag: 'bundeva', col: r > 0.4 ? '#e8862a' : '#ef9a34', bleed: '#a95210', hull: true }, x, 0, 0, [r, r * 0.78, r]); b.add(G.CYL, stick([x, y + r * 0.5, z], [x + r * 0.16, y + r * 0.98, z + r * 0.08], r * 0.11), { tag: 'bundeva', col: '#7f8a3e', bleed: '#4f5a22', solid: false, ink: false, hull: true }); }      // (ribbed, with a stalk: they were plain balls)
  });
  b.object(() => {      // cabbages ('kupus')
    for (const [x, z] of [[9.4, 40.5], [10.2, 41.2], [10.6, 40.45], [9.8, 41.85], [10.6, 41.85]]) { A(G.SPHERE, x, TOWN_Y + 1.18, z, { tag: 'kupus', col: '#bcd888', bleed: '#7fa24c', hull: true }, 0, 0, 0, [0.29, 0.28, 0.29]); for (let i = 0; i < 5; i++) A(WRAP, x, TOWN_Y + 1.17, z, { tag: 'kupus', col: i % 2 ? '#8fb866' : '#a9cd80', bleed: '#567f38', solid: false, ink: false, hull: true }, x + i * 1.257, 0.08, 0.05, [0.325 + i * 0.01, 0.31, 0.325 + i * 0.01]); }      // (a heart with leaves round it)
  });
  b.object(() => {      // peppers ('paprika'): strings hanging from the roof beam, a heap on the table
    for (const x of [15, 16.2]) for (let i = 0; i < 6; i++) A(G.CONE8, x, TOWN_Y + 3.6 - i * 0.28, 39.9, { tag: 'paprika', col: '#c8302a', bleed: '#8e1d1a', solid: false }, 0, Math.PI, 0, [0.09, 0.3, 0.09]);
    for (const x of [15, 16.2]) box(0.02, 1.9, 0.02, x, TOWN_Y + 3.0, 39.9, { tag: 'paprika', col: '#d8c39a', solid: false });
    for (let i = 0; i < 6; i++) A(G.SPHERE, 15.2 + (i % 3) * 0.4, TOWN_Y + 1.0, 40.6 + Math.floor(i / 3) * 0.4, { tag: 'paprika', col: '#d83a2c', bleed: '#9a2116' }, 0.6, 0, 0, [0.1, 0.1, 0.32]);
  });
  b.object(() => {      // apples ('jabuka') in crates
    for (const [x, c] of [[19.6, '#c8302a'], [20.8, '#8ab03a']]) {
      box(1.0, 0.36, 0.8, x, TOWN_Y + 1.08, 40.8, { tag: 'props', col: '#b08a52', bleed: '#7f6233', pat: PAT.planks, ps: 3 });
      for (let i = 0; i < 6; i++) A(G.SPHERE, x - 0.3 + (i % 3) * 0.3, TOWN_Y + 1.3, 40.6 + Math.floor(i / 3) * 0.36, { tag: 'jabuka', col: c, bleed: '#6a2a1a', hull: true }, 0, 0, 0, 0.14);
    }
  });
  b.nAdd += 14;      // (the sack of walnuts, 'orah', is filled at the end: whatever comes after keeps the number it had)
  people.push({ kind: 'sell', x: 29.6, y: TOWN_Y + 0.04, z: 43.2, ry: Math.PI, tag: 'prodavac' });
  b.object(() => {      // roasting chestnuts ('kesten') in a drum, in paper cones on a tray
    A(G.CYL16, -2, TOWN_Y + 1.1, 41, { tag: 'props', col: '#2b2e32', bleed: '#16181a' }, 0, 0, Math.PI / 2, [0.45, 1.2, 0.45]);
    for (const ox of [-0.5, 0.5]) for (const oz of [-0.3, 0.3]) box(0.06, 0.9, 0.06, -2 + ox, TOWN_Y + 0.45, 41 + oz, { tag: 'props', col: '#2b2e32', bleed: '#16181a' });
    box(1.4, 0.06, 0.6, -2, TOWN_Y + 0.9, 39.9, { tag: 'props', col: '#5a5e64', bleed: '#383b40' });
    for (const ox of [-0.62, 0.62]) for (const oz of [-0.23, 0.23]) box(0.05, 0.88, 0.05, -2 + ox, TOWN_Y + 0.44, 39.9 + oz, { tag: 'props', col: '#5a5e64', bleed: '#383b40' });
    for (const ox of [-0.45, 0, 0.45]) {
      A(G.CONE8, -2 + ox, TOWN_Y + 1.12, 39.9, { tag: 'kesten', col: '#f4ead2', bleed: '#cdbf9c' }, 0, Math.PI, 0, [0.14, 0.38, 0.14]);
      for (let i = 0; i < 3; i++) A(G.SPHERE, -2 + ox + (i - 1) * 0.06, TOWN_Y + 1.36, 39.9, { tag: 'kesten', col: '#6a3a1e', bleed: '#43220e' }, 0, 0, 0, 0.065);
    }
  });
  smoke.push(V(-2, TOWN_Y + 1.6, 41));

  // ==================== THE POSAVINA FARM ====================
  b.object(() => {      // the wattle fence ('pleter')
    const PL = { tag: 'pleter', col: '#8a6a44', bleed: '#5e4628' };
    const run = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), n = Math.round(L / 2.4);
      for (let i = 0; i <= n; i++) A(G.CYL, x0 + (x1 - x0) * i / n, TOWN_Y + 0.7, z0 + (z1 - z0) * i / n, PL, 0, 0, 0, [0.07, 1.4, 0.07]);
      for (const y of [0.4, 0.75, 1.1]) box(L, 0.16, 0.08, (x0 + x1) / 2, TOWN_Y + y, (z0 + z1) / 2, PL, ry);
      for (let i = 0; i < n; i++) for (const [j, y] of [0.22, 0.57, 0.92, 1.24].entries()) { const s = (i + j) % 2 ? 0.09 : -0.09, q = (i + 0.5) / n; box(L / n + 0.3, 0.13, 0.06, x0 + (x1 - x0) * q + Math.sin(ry) * s, TOWN_Y + y, z0 + (z1 - z0) * q + Math.cos(ry) * s, { ...PL, col: j % 2 ? '#a07d50' : '#7c5c38', solid: false, ink: false }, ry, 0, ((i * 5 + j * 3) % 4 - 1.5) * 0.012); }
    };
    run(88, 14, 124, 14); run(124, 14, 124, 46); run(124, 46, 88, 46); run(88, 46, 88, 32); run(88, 28, 88, 14);
  });
  house({ x: 104, y: TOWN_Y, z: 22, w: 10, d: 7, h: 3, tag: 'town', roof: 'tile', walls: ['#f4efe2', '#d4ccb8'], gable: true });
  b.object(() => {      // windows on its other three sides (they were blank, and the ending looks at them), shutters, steps up to the door, a chimney
    const T = { tag: 'town', solid: false, ink: false }, ST = { tag: 'town', col: PAL.STONE[0], bleed: PAL.STONE[1] };
    for (const [ox, oz, a] of [[-3, -3.65, Math.PI], [0, -3.65, Math.PI], [3, -3.65, Math.PI], [-5.15, -1.7, -Math.PI / 2], [-5.15, 1.7, -Math.PI / 2], [5.15, 0, Math.PI / 2], [-2.7, 3.65, 0], [2.7, 3.65, 0]]) {
      b.push(mat4(104 + ox, TOWN_Y + 2.85, 22 + oz, a)); if (a) box(0.95, 1.1, 0.16, 0, 0, 0.02, { ...T, col: '#43505a', bleed: '#262e35', ink: true });
      for (const s of [-1, 1]) box(0.42, 1.16, 0.08, s * 0.72, 0, 0.09, { ...T, col: '#4d7a59', bleed: '#2c4a35' }); b.pop();
    }
    for (const [h, z, d] of [[0.4, 27.02, 0.42], [0.8, 26.62, 0.42], [1.16, 25.95, 0.94]]) box(1.9, h, d, 104, TOWN_Y + h / 2, z, ST);
    box(0.7, 2.0, 0.7, 106.3, TOWN_Y + 6.4, 22.9, { tag: 'town', col: '#b9694a', bleed: '#7a3d26' }); box(0.95, 0.18, 0.95, 106.3, TOWN_Y + 7.47, 22.9, ST);
  });
  b.object(() => {      // the stork's nest ('gnijezdo') on its pole
    A(G.CYL, 92, TOWN_Y + 4.5, 18, { tag: 'props', col: '#7d6a52', bleed: '#544735' }, 0, 0, 0, [0.18, 9, 0.18]);
    box(1.6, 0.14, 1.6, 92, TOWN_Y + 9.05, 18, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    A(new THREE.CylinderGeometry(1.12, 0.78, 0.6, 14), 92, TOWN_Y + 9.42, 18, { tag: 'gnijezdo', col: '#6e5232', bleed: '#46321a' });
    A(G.CYL16, 92, TOWN_Y + 9.73, 18, { tag: 'gnijezdo', col: '#cdb27a', bleed: '#97793f', solid: false }, 0, 0, 0, [0.84, 0.04, 0.84]);
    for (let i = 0; i < 54; i++) {      // twigs laid round and round, some ends sticking out
      const a = i * 2.4, q = (i * 7 % 11) / 11, lv = Math.floor(i / 11), r = 0.86 + lv * 0.055 + q * 0.08, l = 0.62 + (i * 5 % 7) * 0.05, y = TOWN_Y + 9.2 + lv * 0.135 + q * 0.06, t = a + Math.PI / 2 + ((i * 3 % 5) - 2) * 0.12, e = ((i * 5 % 7) - 3) * 0.05;
      const cx = 92 + Math.cos(a) * r, cz = 18 + Math.sin(a) * r; b.add(TWIG, stick([cx - Math.cos(t) * l, y - e, cz - Math.sin(t) * l], [cx + Math.cos(t) * l, y + e, cz + Math.sin(t) * l], 0.034), { tag: 'gnijezdo', col: ['#9a7748', '#7c5a34', '#b8935c'][i % 3], bleed: '#513a1e', solid: false, ink: i % 3 === 0 });
    }
  });
  b.object(() => {      // the corn crib ('cardak') on stilts, full of yellow cobs
    const CA = { tag: 'cardak', col: '#8a6a44', bleed: '#5e4628' };
    for (const x of [116.2, 119.8]) for (const z of [38.6, 41.4]) box(0.24, 1.6, 0.24, x, TOWN_Y + 0.8, z, CA);
    box(4, 0.2, 3.2, 118, TOWN_Y + 1.7, 40, CA);
    box(3.6, 2.4, 2.8, 118, TOWN_Y + 3.0, 40, { tag: 'cardak', col: '#e8b830', bleed: '#b0841a' });
    for (let i = 0; i <= 10; i++) for (const z of [38.38, 41.62]) box(0.12, 2.6, 0.06, 116.1 + i * 0.38, TOWN_Y + 3.0, z, CA);
    for (let i = 0; i <= 7; i++) for (const x of [115.98, 120.02]) box(0.06, 2.6, 0.12, x, TOWN_Y + 3.0, 38.7 + i * 0.37, CA);
    A(gableRoofGeo(4.6, 4.0, 1.6), 118, TOWN_Y + 4.3, 40, { tag: 'cardak', col: '#7a5a3a', bleed: '#523a22', pat: PAT.planks, ps: 3 });
  });
  b.object(() => {      // the copper cauldron ('kazan') on its fire
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; A(G.ICO0, 96 + Math.cos(a) * 1.0, TOWN_Y + 0.15, 38 + Math.sin(a) * 1.0, { tag: 'props', col: STONE[0], bleed: STONE[1] }, a, 0, 0, [0.28, 0.2, 0.24]); }
    for (const a of [0.3, 1.9, 3.6]) box(0.12, 0.12, 1.1, 96, TOWN_Y + 0.16, 38, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1], solid: false }, a);
    A(new THREE.CylinderGeometry(0.95, 0.7, 0.9, 16), 96, TOWN_Y + 0.95, 38, { tag: 'kazan', col: '#c97b3c', bleed: '#924f1f' });
    A(G.CYL16, 96, TOWN_Y + 1.36, 38, { tag: 'kazan', col: '#3a1c34', bleed: '#22101e', solid: false, ink: false }, 0, 0, 0, [0.88, 0.04, 0.88]);
    for (const a of [0.9, 3.0, 5.1]) b.add(G.CYL, stick([96 + Math.cos(a) * 1.02, TOWN_Y, 38 + Math.sin(a) * 1.02], [96 + Math.cos(a) * 0.72, TOWN_Y + 0.66, 38 + Math.sin(a) * 0.72], 0.045), { tag: 'props', col: '#4c4f55', bleed: '#2b2d31', hull: true, solid: false });      // (it stands on an iron tripod)
    A(new THREE.TorusGeometry(0.8, 0.045, 5, 16), 96, TOWN_Y + 0.6, 38, { tag: 'props', col: '#4c4f55', bleed: '#2b2d31', solid: false, hull: true }, 0, Math.PI / 2, 0);
    b.add(G.CYL, stick([95.95, TOWN_Y + 1.28, 37.95], [97.3, TOWN_Y + 1.78, 38.95], 0.04), { tag: 'kazan', col: '#b98a52', bleed: '#7a5426', solid: false });      // (the long spoon, in her hand)
    for (const s of [-1, 1]) A(new THREE.TorusGeometry(0.17, 0.035, 6, 12), 96, TOWN_Y + 1.16, 38 + s * 0.98, { tag: 'kazan', col: '#a85f28', bleed: '#74390f', solid: false });
  });
  smoke.push(V(96, TOWN_Y + 1.6, 38));
  people.push({ kind: 'chat', x: 98.0, y: TOWN_Y + 0.04, z: 39.4, ry: -Math.PI / 2 - 0.4, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  b.object(() => {      // plum jam ('pekmez') in jars on a bench
    box(2.4, 0.5, 0.6, 101, TOWN_Y + 0.25, 43.4, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (let i = 0; i < 5; i++) {
      A(G.CYL12, 100.1 + i * 0.45, TOWN_Y + 0.7, 43.4, { tag: 'pekmez', col: '#4a1e3e', bleed: '#2c1024' }, 0, 0, 0, [0.15, 0.4, 0.15]);
      A(G.CYL12, 100.1 + i * 0.45, TOWN_Y + 0.92, 43.4, { tag: 'pekmez', col: '#e8d8b0', bleed: '#c4b088' }, 0, 0, 0, [0.18, 0.05, 0.18]);
    }
  });
  for (const [x, z, ry] of [[108, 30, 0.4], [110, 32.4, -1.2], [112.4, 30.6, 2.2], [109.6, 34.6, 0.9]]) people.push({ kind: 'goose', tag: 'guska', x, y: TOWN_Y + 0.04, z, ry });
  // the plum orchard ('sljiva')
  for (const [x, z, s] of [[130, 54, 1.0], [138, 56, 1.05], [146, 54, 0.95], [132, 64, 1.0], [140, 66, 1.05], [148, 64, 0.95]]) {
    tree(x, TOWN_Y, z, s, 'round', 'sljiva', '#8a9a48', '#5f6e2c');
    b.object(() => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const e = rr(-0.75, 0.2); for (const [d, f] of [[0, 0], [0.35, 0.24]]) A(G.ICO0, x + Math.cos(a + d) * Math.cos(e + f) * 2.1 * s, TOWN_Y + (4.6 + Math.sin(e + f) * 1.8) * s, z + Math.sin(a + d) * Math.cos(e + f) * 2.1 * s, { tag: 'sljiva', col: d ? '#5a4a9a' : '#4a4488', bleed: '#26224e', solid: false, ink: false, sway: 0.12 }, 0, 0, 0, [0.15, 0.19, 0.15]); } });      // (on the crown, where one sees them)
    leafEmitters.push({ x, y: TOWN_Y + 4.6 * s, z, r: 2 * s });
  }
  // the ploughed field ('njiva'), the tractor ('traktor'), the haystack ('plast') and fork ('vile'), the scarecrow ('strasilo')
  box(80, 0.2, 40, 110, TOWN_Y + 0.1, 100, { tag: 'njiva', col: '#8a6a48', bleed: '#5e462c', pat: PAT.planks, ps: 12 });
  b.object(() => {
    const TR = { tag: 'traktor', col: '#c8302a', bleed: '#8e1d1a' }, BK = { tag: 'traktor', col: '#2b2e32', bleed: '#16181a' };
    box(1.6, 1.2, 3.0, 96, TOWN_Y + 1.3, 92, TR);
    box(1.5, 1.6, 1.4, 96, TOWN_Y + 2.4, 93.0, { tag: 'traktor', col: '#cfe6f2', bleed: '#8fb6cc' });
    box(1.7, 0.12, 1.6, 96, TOWN_Y + 3.25, 93.0, TR);
    for (const s of [-1, 1]) { A(G.CYL16, 96 + s * 1.0, TOWN_Y + 0.9, 93.4, BK, 0, 0, Math.PI / 2, [0.9, 0.42, 0.9]); A(G.CYL16, 96 + s * 0.85, TOWN_Y + 0.55, 90.8, BK, 0, 0, Math.PI / 2, [0.5, 0.3, 0.5]); }
    A(G.CYL, 96.4, TOWN_Y + 2.4, 90.9, BK, 0, 0, 0, [0.08, 1.4, 0.08]);
    box(2.2, 1.0, 3.6, 96, TOWN_Y + 1.24, 97, { tag: 'traktor', col: '#5f7d8a', bleed: '#3f5a66' });      // the trailer, on its two wheels, and the bar it is pulled by
    for (const s of [-1, 1]) { A(G.CYL16, 96 + s * 1.27, TOWN_Y + 0.72, 97.3, BK, 0, 0, Math.PI / 2, [0.54, 0.28, 0.54]); A(G.CYL12, 96 + s * 1.42, TOWN_Y + 0.72, 97.3, { tag: 'traktor', col: '#e8b830', bleed: '#b0841a', solid: false }, 0, 0, Math.PI / 2, [0.24, 0.03, 0.24]); }
    box(2.6, 0.12, 0.12, 96, TOWN_Y + 0.72, 97.3, BK); box(0.14, 0.14, 2.3, 96, TOWN_Y + 0.86, 94.3, BK); for (const s of [-1, 1]) A(G.CYL12, 96 + s * 1.22, TOWN_Y + 0.9, 93.4, { tag: 'traktor', col: '#e8b830', bleed: '#b0841a', solid: false }, 0, 0, Math.PI / 2, [0.42, 0.03, 0.42]);
    A(G.ICO, 96, TOWN_Y + 1.8, 97, { tag: 'traktor', col: '#e8b830', bleed: '#b0841a', hull: true }, 0, 0, 0, [1.0, 0.5, 1.6]);
  });
  b.object(() => {
    A(G.HEMI, 78, TOWN_Y + 0.2, 108, { tag: 'plast', col: '#d8b86a', bleed: '#a8883c', hull: true }, 0, 0, 0, [2.4, 4.2, 2.4]);
    A(G.CYL, 78, TOWN_Y + 4.8, 108, { tag: 'plast', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.08, 1.4, 0.08]);
  });
  b.object(() => {
    b.push(mat4(80.76, TOWN_Y + 0.4, 106.75, -1.144, 0.44));      // (its tines in the ground, its handle against the stack)
    A(G.CYL, 0, 1.28, 0, { tag: 'vile', col: '#b07a42', bleed: '#74491f' }, 0, 0, 0, [0.036, 2.0, 0.036]);
    A(small.TINES, 0, 0.08, 0, { tag: 'vile', col: '#5f666e', bleed: '#363b41' }, 0, 0, 0, [0.4, 0.6, 0.05]);
    b.pop();
  });
  b.object(() => {
    const SC = { tag: 'strasilo', col: '#8a6a44', bleed: '#5e4628' };
    A(G.CYL, 134, TOWN_Y + 1.3, 102, SC, 0, 0, 0, [0.07, 2.6, 0.07]);
    box(2.2, 0.08, 0.08, 134, TOWN_Y + 2.0, 102, SC);
    box(0.9, 1.0, 0.4, 134, TOWN_Y + 1.7, 102, { tag: 'strasilo', col: '#5a6a8a', bleed: '#3a4a66' });
    A(G.SPHERE, 134, TOWN_Y + 2.5, 102, { tag: 'strasilo', col: '#e8d8b0', bleed: '#c4b088', hull: true }, 0, 0, 0, 0.3);
    A(G.CONE8, 134, TOWN_Y + 2.9, 102, { tag: 'strasilo', col: '#6a4a2a', bleed: '#4a3018' }, 0, 0, 0, [0.42, 0.42, 0.42]);
  });
  // the dry corn field ('kukuruz')
  b.object(() => {
    const at = (n, k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < 480; i++) R();      // (it has its own dice now: the town's stand where they stood, or every house after it would move)
    for (let ix = 0; ix < 10; ix++) for (let iz = 0; iz < 12; iz++) {      // (few strokes: with ink on every stalk the field looked like burnt sticks from afar)
      const n = ix * 12 + iz, x = 130 + ix * 2.6 + at(n, 1) * 0.6 - 0.3, z = 12 + iz * 2.75 + at(n, 2) * 0.6 - 0.3, h = 2.4 + at(n, 3) * 0.6, pen = n % 3 === 0;
      A(G.CYL, x, TOWN_Y + h / 2, z, { tag: 'kukuruz', col: '#cfb36a', bleed: '#9a7c38', ink: false, hull: pen }, 0, at(n, 5) * 0.2 - 0.1, at(n, 6) * 0.2 - 0.1, [0.055, h, 0.055]);
      const a = at(n, 4) * 3, LF = { tag: 'kukuruz', col: ['#dcc06a', '#c9b85e', '#e0b65c'][n % 3], bleed: '#957a30', solid: false };
      A(G.ICO, x + Math.cos(a) * 0.13, TOWN_Y + h * 0.52, z - Math.sin(a) * 0.13, { tag: 'kukuruz', col: '#f0b92c', bleed: '#b0801a', solid: false }, a, 0, -0.4, [0.1, 0.27, 0.1]);
      for (let j = 0; j < 6; j++) A(CORN, x, TOWN_Y + h * (0.2 + j * 0.13), z, { ...LF, ink: pen && j % 2 === 0 }, a + 0.6 + j * 2.5, 0, 0, 1.15 - j * 0.07);      // (long leaves, bent over)
      A(G.CONE4, x, TOWN_Y + h + 0.08, z, { ...LF, col: '#cfa85a', ink: false }, a, 0, 0, [0.09, 0.4, 0.09]);
    }
  });
  // dry sunflowers ('suncokret') at the field's edge
  b.object(() => {
    for (let ix = 0; ix < 5; ix++) for (let iz = 0; iz < 4; iz++) {
      const x = 72 + ix * 3.2 + rr(-0.3, 0.3), z = 54 + iz * 3.6 + rr(-0.3, 0.3), h = rr(2.4, 2.9);
      A(G.CYL, x, TOWN_Y + h / 2, z, { tag: 'suncokret', col: '#8f8a48', bleed: '#5e5a2c', ink: false, hull: true }, 0, 0, 0, [0.07, h, 0.07]);
      const t = ((ix * 5 + iz * 3) % 7 - 3) * 0.12; b.push(mat4(x, TOWN_Y + h, z, Math.PI + t, -0.3));      // (their faces turned to who comes from the road)
      A(RAYS1, 0, 0.02, 0.1, { tag: 'suncokret', col: '#f0b429', bleed: '#b57a10', twoSided: true }, 0, 0, ix + iz, 1); A(RAYS1, 0, 0.02, 0.135, { tag: 'suncokret', col: '#f6c84a', bleed: '#c08a1a', solid: false, ink: false }, 0, 0, ix + iz + 0.11, 0.86);
      A(G.CYL16, 0, 0.02, 0.15, { tag: 'suncokret', col: '#6e4522', bleed: '#40260f', solid: false, ink: false }, 0, Math.PI / 2, 0, [0.29, 0.07, 0.29]);
      b.pop();
      for (const [q, y] of [[0.7, 0.4], [3.6, 0.58]]) { b.push(mat4(x, TOWN_Y + h * y, z, q + ix, 0.35)); A(LEAF1, 0, 0, 0.34, { tag: 'suncokret', col: '#8a9a48', bleed: '#5c6a28', solid: false, ink: iz % 2 === 0 }, 0, 0, 0, [0.34, 0.02, 0.62]); b.pop(); }
    }
  });
  // the row of golden poplars ('topola') along the farm road
  for (let i = 0; i < 8; i++) { tree(64, TOWN_Y, 4 + i * 15, 1.1, 'poplar', 'topola', '#e0b03a', '#a87a1a'); leafEmitters.push({ x: 64, y: TOWN_Y + 7, z: 4 + i * 15, r: 1.6 }); }

  // ==================== HOUSES, TREES, PEOPLE ====================
  // a house of the town, no two alike: plaster of its own colour, a tiled roof, windows with shutters all round, a chimney, on some a bay over the street (its small parts without ink, so that a whole town of them stays light)
  const PLATE = new THREE.PlaneGeometry(1, 1), frac = (v) => v - Math.floor(v), yards = [];
  const hut = ({ x, y, z, w, d, h, ry, floors = 1, walls }) => {
    const n = frac(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453), m = frac(n * 97.31), o = frac(n * 31.7), near = Math.hypot(x + 14, z - 12) < 46, H = 1.2 + h * floors;
    const WC = [walls, walls, ['#dbe4cf', '#9dae86'], ['#efd2ba', '#c08f6b'], ['#d6e1e8', '#95abb9'], ['#f1dd9f', '#c2a052']][Math.floor(n * 6)], RC = [PAL.TILE, ['#c4633c', '#873c1d'], ['#a5492f', '#6d2a18']][Math.floor(m * 3)], SC = [['#4d7a59', '#2c4a35'], ['#8a5f3a', '#54371f'], ['#4b7192', '#2b465e'], ['#93402e', '#5b2212']][Math.floor(o * 4)], T = { tag: 'town', solid: false, ink: false };
    yards.push([x, z]); b.push(mat4(x, y, z, ry));
    b.object(() => {
      box(w + 0.3, H, d + 0.3, 0, H / 2, 0, { tag: 'town', col: WC[0], bleed: WC[1] });
      box(w + 0.42, 0.9, d + 0.42, 0, 0.45, 0, { tag: 'town', col: PAL.STONE[0], bleed: PAL.STONE[1], pat: PAT.blocks, ps: 0.7, solid: false, ink: near });
      A(hipRoofGeo(w + 1.2, d + 1.2, 2.6), 0, H, 0, { tag: 'town', col: RC[0], bleed: RC[1], pat: PAT.roof });
      box(0.6, 1.5, 0.6, w * (o < 0.5 ? 0.22 : -0.22), H + 1.75, -0.5, { tag: 'town', col: '#b9694a', bleed: '#7a3d26', ink: near }); box(0.8, 0.16, 0.8, w * (o < 0.5 ? 0.22 : -0.22), H + 2.55, -0.5, { ...T, col: PAL.SLAB[0], bleed: PAL.SLAB[1] });
      const bay = floors > 1 && o > 0.5;      // (the upper room built out over the door)
      if (bay) { box(w * 0.5, h * 0.92, 1.1, 0, 1.2 + h * 1.5, d / 2 + 0.6, { tag: 'town', col: WC[0], bleed: WC[1], ink: near }); for (const s of [-1, 1]) A(G.BOX, s * w * 0.2, 1.2 + h * 0.93, d / 2 + 0.5, { ...T, col: PAL.WOOD_D[0], bleed: PAL.WOOD_D[1] }, 0, 0.7, 0, [0.14, 0.14, 1.1]); }
      for (let f = 0; f < floors; f++) for (const [ox, oz, a] of [[-w * 0.27, d / 2 + 0.15, 0], [w * 0.27, d / 2 + 0.15, 0], [-w * 0.27, -d / 2 - 0.15, Math.PI], [w * 0.27, -d / 2 - 0.15, Math.PI], [w / 2 + 0.15, 0, Math.PI / 2], [-w / 2 - 0.15, 0, -Math.PI / 2]]) {
        const out = bay && f && !a ? 1.0 : 0, X = out ? ox * 0.62 : ox, Y = 1.2 + h * f + h * 0.55, G1 = { ...T, col: '#43505a', bleed: '#262e35', ink: near && !a }, S1 = { ...T, col: SC[0], bleed: SC[1] };
        b.push(mat4(X, Y, oz + out, a));
        if (near && Math.abs(oz) > 0.1) { box(0.86, 1.1, 0.16, 0, 0, 0.02, G1); for (const s of [-1, 1]) box(0.4, 1.16, 0.08, s * 0.64, 0, 0.07, S1); } else { A(PLATE, 0, 0, 0.04, G1, 0, 0, 0, [0.86, 1.1, 1]); for (const s of [-1, 1]) A(PLATE, s * 0.64, 0, 0.075, S1, 0, 0, 0, [0.4, 1.16, 1]); }
        b.pop();
      }
      if (!near) A(PLATE, 0, 1.0, d / 2 + 0.26, { ...T, col: SC[0], bleed: SC[1] }, 0, 0, 0, [1.15, 2.0, 1]); else { box(1.15, 2.0, 0.2, 0, 1.0, d / 2 + 0.2, { ...T, col: SC[0], bleed: SC[1] }); box(1.7, 0.16, 0.7, 0, 0.08, d / 2 + 0.55, { ...T, col: PAL.STONE[0], bleed: PAL.STONE[1] }); }
    });
    b.pop();
  };
  {
    const keep = [[-46, -2, -6, 30], [-40, -8, 30, 50], [-62, -50, 10, 34], [-50, -44, 24, 36], [6, 26, -2, 16], [0, 36, 28, 54], [-76, -64, -40, 16], [28, 94, -46, -24], [-62, 30, -46, -32], [62, 165, -4, 124], [-4, 4, 36, 46]];
    const placed = [];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5) && placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 10);
    for (let x = -126; x <= 58; x += 12) for (let z = -22; z <= 150; z += 11.5) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (!free(hx, hz) || R() < 0.22) continue;
      placed.push([hx, hz]);
      hut({ x: hx, y: TOWN_Y, z: hz, w: rr(6.6, 8.6), d: rr(5.4, 6.6), h: rr(2.9, 3.3), ry: Math.PI + rr(-0.08, 0.08), floors: R() < 0.55 ? 2 : 1, roof: 'tile', walls: R() < 0.5 ? WHITE : ['#f2e2c0', '#ccb890'] });
    }
    for (const [x, z] of [[-110, 20], [-96, 60], [-40, 70], [40, 80], [-120, 110], [10, 120], [-70, 140]]) {
      if (!free(x, z)) continue; placed.push([x, z]);
      const [c1, c2] = AUT[Math.floor(R() * 5)]; tree(x, TOWN_Y, z, 1.15, 'round', 'riverbank', c1, c2); leafEmitters.push({ x, y: TOWN_Y + 5.3, z, r: 2.4 });
    }
  }
  // Croatia across the river: poplars and a few houses of Gunja
  for (let i = 0; i < 12; i++) tree(-150 + i * 26 + rr(-4, 4), NORTH_Y, -92 - rr(0, 6), 1.15, 'poplar', 'hills', '#d8a83a', '#a0761a');
  for (const [x, z] of [[-120, -120], [-90, -130], [30, -134], [60, -126], [100, -132]]) house({ x, y: NORTH_Y, z, w: 7, d: 5.6, h: 3, roof: 'tile', tag: 'hills' });
  k.hills([[0, -230, 200, 20, 30, -2.5], [-230, 40, 30, 16, 200], [230, 40, 30, 16, 200]], ['#a8a46a', '#7c7844']);
  for (const [x, z] of [[-48, -32], [-20, -32], [12, -32], [-60, 4], [30, 24]]) { const [c1, c2] = AUT[Math.floor(R() * 5)]; tree(x, TOWN_Y, z, 0.95, 'round', 'riverbank', c1, c2); leafEmitters.push({ x, y: TOWN_Y + 4.4, z, r: 2 }); }
  people.push({ kind: 'bike', x: -50, y: TOWN_Y + 0.12, z: -39.6, to: [20, -39.6], speed: 2.2, tag: 'passerby' });
  people.push({ kind: 'walk', x: 16, y: TOWN_Y + 0.12, z: -41.2, to: [-40, -41.2], speed: 0.8, tag: 'passerby', woman: true, scarfChoice: 'no' });
  people.push({ kind: 'walk', x: -40, y: TOWN_Y + 0.08, z: 4, to: [-8, 4], speed: 0.9, tag: 'passerby' });
  people.push({ kind: 'chat', x: -30.4, y: TOWN_Y + 0.08, z: 20.4, ry: 0.8, tag: 'passerby' });
  people.push({ kind: 'chat', x: -29.4, y: TOWN_Y + 0.08, z: 21.2, ry: -2.2, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  people.push({ kind: 'chat', x: 12, y: TOWN_Y + 0.04, z: 37.4, ry: 0.2, tag: 'passerby', woman: true, scarfChoice: 'no' });

  // ==================== THE ORBS ====================
  const PY = TOWN_Y + 0.12;      // the promenade's surface
  orb('most', [BX, BRIDGE_Y + 2, -64], 40, 'combo', BRIDGE_Y + 0.6, {
    stage: 0, at: V(BX, BRIDGE_Y + 2.6, -64), near: { p: [BX, BRIDGE_Y + 0.3, -64], r: 2.4 },
    view: { from: [-40, 12, -40], to: [-40, 16, -76], look: [BX, BRIDGE_Y + 2, -64] },
    wideView: { from: [-20, 26, -10], to: [-30, 30, -6], look: [BX, 8, -66], lookTo: [BX, 8, -66] },
  });
  orb('rijeka', [0, 0, -64], 40, 'combo', 0.5, { at: V(10, 2.4, -60), swim: { p: [10, 0, -60], r: 6 }, view: { from: [-10, 10, -32], to: [30, 10, -32], look: [10, 0, -66] }, wideView: { from: [-40, 30, -10], to: [40, 30, -10], look: [0, 0, -64], lookTo: [0, 0, -64] } });
  orb('luka', [61, TOWN_Y, -35], 30, 'combo', TOWN_Y + 0.4, { at: V(58, TOWN_Y + 2.4, -28.6), near: { p: [58, TOWN_Y + 0.12, -28.6], r: 1.6 }, view: { from: [40, 10, -14], to: [80, 10, -14], look: [61, TOWN_Y + 2, -38] } });
  orb('dizalica', [46, TOWN_Y + 10, -40], 16, 'close', TOWN_Y + 13, { view: { from: [30, 12, -20], to: [36, 16, -18], look: [46, TOWN_Y + 9, -44] } });
  orb('teglenica', [56, 1, -50.8], 20, 'close', 3.6, { view: { from: [40, 8, -64], to: [72, 8, -66], look: [56, 1.2, -50.8] } });
  orb('mornar', [68.4, 2.1, -49.2], 2.4, 'close', 3.4, { at: V(66.4, 2.6, -50.8), near: { p: [66.4, 1.2, -50.8], r: 0.9 }, view: { from: [65.0, 4.4, -44.5], to: [66.2, 3.5, -44.6], look: [68.4, 2.2, -49.2] } });
  orb('bitva', [54, TOWN_Y + 0.4, -44.4], 2, 'close', TOWN_Y + 1.0, { at: V(54, TOWN_Y + 2.2, -42.4), near: { p: [54, TOWN_Y + 0.12, -42.4], r: 0.9 }, view: { from: [50.4, TOWN_Y + 1.8, -40], to: [57.6, TOWN_Y + 1.8, -40], look: [54, TOWN_Y + 0.4, -44.4] } });
  orb('kontejner', [83, TOWN_Y + 2.6, -38.6], 8, 'close', TOWN_Y + 5.4);
  orb('bova', [-6, 0.8, -66], 2.4, 'close', 1.8, { at: V(-6, 2.4, -62.4), swim: { p: [-6, 0, -62.4], r: 2.0 } });
  orb('sidro', [-46, TOWN_Y + 2.2, -38], 3, 'close', TOWN_Y + 3.8, { at: V(-46, TOWN_Y + 2.2, -35.6), near: { p: [-46, PY, -35.6], r: 0.9 } });
  orb('magla', [10, NORTH_Y + 1.4, -104], 40, 'combo', NORTH_Y + 2.6, { at: V(10, NORTH_Y + 2.4, -90), near: { p: [10, NORTH_Y, -90], r: 1.8 }, view: { from: [-8, 5.4, -72], to: [22, 5.8, -72], look: [10, NORTH_Y + 1.4, -104] }, wideView: { from: [-26, 15, -46], to: [40, 16, -46], look: [8, 3, -106], lookTo: [12, 3, -106] } });

  orb('setaliste', [-16, TOWN_Y, -39], 30, 'combo', TOWN_Y + 0.4, { at: V(-52, TOWN_Y + 2.4, -40), near: { p: [-52, PY, -40], r: 1.4 }, view: { from: [-62, 7, -26], to: [-40, 7, -24], look: [-16, TOWN_Y, -40] } });
  orb('fenjer', [-26, TOWN_Y + 3.4, -35.4], 3, 'close', TOWN_Y + 5.0, { at: V(-26, TOWN_Y + 2.4, -37.4), near: { p: [-26, PY, -37.4], r: 0.9 } });
  orb('ribar', [-22, TOWN_Y + 1.0, -42.8], 2.4, 'close', TOWN_Y + 2.2, { at: V(-23.8, TOWN_Y + 2.2, -41.2), near: { p: [-23.8, PY, -41.2], r: 0.9 } });
  orb('stap', [-18.9, TOWN_Y + 1.9, -45.2], 4, 'close', TOWN_Y + 3.2, { at: V(-17.0, TOWN_Y + 2.2, -41.4), near: { p: [-17.0, PY, -41.4], r: 0.9 }, view: { from: [-12.4, TOWN_Y + 2.4, -42.6], to: [-13.6, TOWN_Y + 2.3, -44.4], look: [-18.9, TOWN_Y + 1.7, -45.2] } });
  orb('mreza', [-10, TOWN_Y + 1.5, -38], 2.1, 'close', TOWN_Y + 2.8, { at: V(-10, TOWN_Y + 2.2, -40.4), near: { p: [-10, PY, -40.4], r: 0.9 }, view: { from: [-7.2, TOWN_Y + 2.6, -42.9], to: [-8.0, TOWN_Y + 2.1, -42.4], look: [-10, TOWN_Y + 1.42, -38] } });
  orb('saran', [-14, 0.1, -50], 3, 'close', 0.8, { at: V(-14, 2.2, -54), swim: { p: [-14, 0, -54], r: 3.0 } });
  orb('camac', [-29.8, 0.4, -48.5], 4, 'close', 1.0, { at: V(-34, 2.6, -48.6), near: { p: [-34, 1.12, -48.6], r: 1.0 }, view: { from: [-25.6, 4.0, -54.2], to: [-27.0, 3.4, -53.6], look: [-30.0, 0.3, -48.6] } });
  orb('bicikl', [5, TOWN_Y + 0.7, -36.6], 2, 'close', TOWN_Y + 1.6, { at: V(5, TOWN_Y + 2.2, -38.6), near: { p: [5, PY, -38.6], r: 0.9 } });

  orb('trg', [-24, TOWN_Y, 12], 26, 'wide', TOWN_Y + 0.4, { at: V(-40, TOWN_Y + 2.4, 0), near: { p: [-40, TOWN_Y + 0.1, 0], r: 1.4 }, view: { from: [-4, 12.5, -7], to: [-20, 15.5, -7.5], look: [-24, TOWN_Y, 14] } });      // (in front of the houses, not behind them)
  orb('fontana', [-24, TOWN_Y + 1.4, 12], 5, 'close', TOWN_Y + 4.2);
  orb('dzamija', [14, TOWN_Y + 5, 6], 14, 'close', TOWN_Y + 13.4);
  orb('munara', [22.5, TOWN_Y + 14, 14], 6, 'close', TOWN_Y + 30, { at: V(24.9, TOWN_Y + 25, 14), near: { p: [23.8, TOWN_Y + 23.175, 14], r: 0.6 }, view: { from: [60, 18, -24], to: [54, 19, -29], look: [22.5, TOWN_Y + 15.6, 14] } });
  orb('crkva', [-56, TOWN_Y + 6, 22], 14, 'close', TOWN_Y + 10.6);
  orb('zvono', [-56, TOWN_Y + 10.8, 13.62], 1.6, 'close', TOWN_Y + 11.4, { at: V(-56, TOWN_Y + 11.4, 11.7), near: { p: [-56, TOWN_Y + 9.35, 13.75], r: 0.5 }, view: { from: [-58.2, TOWN_Y + 10.7, 8.8], to: [-54.4, TOWN_Y + 10.6, 9.8], look: [-56, TOWN_Y + 10.74, 13.6] } });
  orb('zastava', [-22.75, TOWN_Y + 16.6, 34.4], 3, 'close', TOWN_Y + 17.4, { at: V(-24, TOWN_Y + 15.6, 32.6), near: { p: [-24, TOWN_Y + 13.83, 33.6], r: 0.7 }, view: { from: [-26, TOWN_Y + 16, 28], to: [-19, TOWN_Y + 16, 28], look: [-22.75, TOWN_Y + 16.4, 34.4] } });
  orb('lisce', [-46.5, TOWN_Y + 0.3, 30], 2.4, 'close', TOWN_Y + 1.0, { at: V(-47.4, TOWN_Y + 2.0, 27.6), near: { p: [-47.4, TOWN_Y, 27.6], r: 0.9 }, view: { from: [-44.4, TOWN_Y + 2.7, 25.2], to: [-45.5, TOWN_Y + 2.1, 26.0], look: [-46.4, TOWN_Y + 0.4, 30] } });
  orb('grablje', [-44.7, TOWN_Y + 0.95, 30.4], 2.2, 'close', TOWN_Y + 1.6, { at: V(-44.0, TOWN_Y + 2.0, 32.9), near: { p: [-44.0, TOWN_Y, 32.9], r: 0.9 }, view: { from: [-43.0, TOWN_Y + 2.3, 26.0], to: [-43.7, TOWN_Y + 1.6, 26.7], look: [-44.7, TOWN_Y + 0.84, 30.4] } });

  orb('pijaca', [18, TOWN_Y + 3, 41], 26, 'combo', TOWN_Y + 4.4, { view: { from: [4, TOWN_Y + 2.6, 23.5], to: [27, TOWN_Y + 2.8, 23.5], look: [18, TOWN_Y + 2.1, 41] } });
  orb('bundeva', [5.4, TOWN_Y + 1.1, 41.2], 2.4, 'close', TOWN_Y + 1.8, { at: V(5.0, TOWN_Y + 2.0, 38.6), near: { p: [5.0, TOWN_Y, 38.6], r: 0.9 }, view: { from: [3.3, TOWN_Y + 2.5, 36.7], to: [6.9, TOWN_Y + 2.4, 36.9], look: [5.7, TOWN_Y + 1.0, 41.2] } });
  orb('kupus', [10.2, TOWN_Y + 1.18, 41.2], 2.0, 'close', TOWN_Y + 1.8, { at: V(10.6, TOWN_Y + 2.0, 38.6), near: { p: [10.6, TOWN_Y, 38.6], r: 0.9 }, view: { from: [8.2, TOWN_Y + 2.4, 37.6], to: [11.0, TOWN_Y + 2.3, 37.4], look: [10.15, TOWN_Y + 1.08, 41.2] } });
  orb('paprika', [15.6, TOWN_Y + 2.4, 40.2], 3, 'close', TOWN_Y + 3.4, { at: V(15.6, TOWN_Y + 2.0, 38.0), near: { p: [15.6, TOWN_Y, 38.0], r: 0.9 }, view: { from: [12.6, TOWN_Y + 2.4, 36.4], to: [18.6, TOWN_Y + 2.4, 36.4], look: [15.6, TOWN_Y + 2.0, 40.2] } });
  orb('jabuka', [20.2, TOWN_Y + 1.3, 40.8], 2.2, 'close', TOWN_Y + 1.8, { at: V(20.6, TOWN_Y + 2.0, 38.6), near: { p: [20.6, TOWN_Y, 38.6], r: 0.9 }, view: { from: [18.4, TOWN_Y + 2.8, 37.6], to: [21.6, TOWN_Y + 2.6, 37.4], look: [20.2, TOWN_Y + 1.2, 40.8] } });
  orb('orah', [26.8, TOWN_Y + 0.9, 40], 2.2, 'close', TOWN_Y + 1.6, { at: V(26.0, TOWN_Y + 2.0, 37.6), near: { p: [26.0, TOWN_Y, 37.6], r: 0.9 } });
  orb('prodavac', [29.6, TOWN_Y + 1.0, 43.2], 2.4, 'close', TOWN_Y + 2.2, { at: V(31.0, TOWN_Y + 2.0, 38.6), near: { p: [31.0, TOWN_Y, 38.6], r: 0.9 }, view: { from: [27.4, TOWN_Y + 2.2, 37.6], to: [32.8, TOWN_Y + 2.2, 37.6], look: [29.6, TOWN_Y + 1.1, 43.2] } });
  orb('kesten', [-2, TOWN_Y + 1.2, 39.9], 1.8, 'close', TOWN_Y + 1.8, { at: V(-2, TOWN_Y + 2.0, 38.0), near: { p: [-2, TOWN_Y, 38.0], r: 0.9 } });

  orb('njiva', [110, TOWN_Y + 0.2, 104], 40, 'combo', TOWN_Y + 0.6, { at: V(116, TOWN_Y + 2.4, 112), near: { p: [116, TOWN_Y + 0.2, 112], r: 1.6 }, view: { from: [90, 14, 70], to: [130, 14, 70], look: [110, TOWN_Y, 104] }, wideView: { from: [80, 30, 60], to: [140, 30, 60], look: [110, 2, 100], lookTo: [110, 2, 100] } });
  orb('kukuruz', [143, TOWN_Y + 1.6, 27], 22, 'combo', TOWN_Y + 3.4, { at: V(126, TOWN_Y + 2.4, 27), near: { p: [126, TOWN_Y, 27], r: 1.4 }, view: { from: [124, 7, 4], to: [124, 7, 50], look: [143, TOWN_Y + 1.4, 27] }, wideView: { from: [120, 16, 0], to: [160, 16, 0], look: [143, 3, 27], lookTo: [143, 3, 27] } });
  orb('cardak', [118, TOWN_Y + 3, 40], 5, 'close', TOWN_Y + 6.2);
  orb('traktor', [96, TOWN_Y + 1.6, 93], 6, 'close', TOWN_Y + 3.6);
  orb('plast', [78, TOWN_Y + 2.4, 108], 5, 'close', TOWN_Y + 5.8);
  orb('vile', [80.33, TOWN_Y + 1.4, 106.94], 2.6, 'close', TOWN_Y + 2.2, { at: V(82.4, TOWN_Y + 2.2, 106.0), near: { p: [82.4, TOWN_Y + 0.2, 106.0], r: 0.9 } });
  orb('strasilo', [134, TOWN_Y + 1.8, 102], 3, 'close', TOWN_Y + 3.4, { at: V(134, TOWN_Y + 2.2, 99.6), near: { p: [134, TOWN_Y + 0.2, 99.6], r: 0.9 } });
  orb('suncokret', [78, TOWN_Y + 2.2, 59], 12, 'combo', TOWN_Y + 3.2, { at: V(78, TOWN_Y + 2.4, 49.6), near: { p: [78, TOWN_Y, 49.6], r: 1.2 }, view: { from: [71.5, 5.6, 46], to: [83.5, 5.8, 46], look: [78, TOWN_Y + 2, 58] }, wideView: { from: [90, 9.6, 41], to: [74, 11, 37], look: [78, 4.2, 59], lookTo: [78, 4.2, 59] } });
  orb('kazan', [96, TOWN_Y + 1.0, 38], 2.4, 'close', TOWN_Y + 2.0, { at: V(94.0, TOWN_Y + 2.0, 38), near: { p: [94.0, TOWN_Y, 38], r: 0.9 }, view: { from: [97.2, TOWN_Y + 2.9, 33.0], to: [96.2, TOWN_Y + 2.4, 34.0], look: [96.3, TOWN_Y + 1.15, 38] } });
  orb('pekmez', [101, TOWN_Y + 0.8, 43.4], 2.4, 'close', TOWN_Y + 1.6, { at: V(101, TOWN_Y + 2.0, 41.6), near: { p: [101, TOWN_Y, 41.6], r: 0.8 }, view: { from: [99, TOWN_Y + 2.2, 40.6], to: [102.6, TOWN_Y + 2.1, 40.4], look: [101, TOWN_Y + 0.75, 43.4] } });
  orb('sljiva', [138, TOWN_Y + 4, 60], 18, 'combo', TOWN_Y + 7, { at: V(138, TOWN_Y + 2.4, 49.6), near: { p: [138, TOWN_Y, 49.6], r: 1.2 }, view: { from: [126, 9, 40], to: [150, 9, 40], look: [138, TOWN_Y + 3.4, 60] } });
  orb('guska', [110, TOWN_Y + 0.5, 32], 4, 'close', TOWN_Y + 1.2, { at: V(106.4, TOWN_Y + 2.0, 32), near: { p: [106.4, TOWN_Y, 32], r: 0.9 } });
  orb('pleter', [88, TOWN_Y + 0.8, 22], 6, 'close', TOWN_Y + 1.6, { at: V(86.2, TOWN_Y + 2.0, 22), near: { p: [86.2, TOWN_Y, 22], r: 0.9 }, view: { from: [82, 3.2, 16], to: [82, 3.2, 28], look: [88, TOWN_Y + 0.8, 22] } });
  orb('gnijezdo', [92, TOWN_Y + 9.5, 18], 2.2, 'close', TOWN_Y + 10.4);
  orb('topola', [64, TOWN_Y + 6, 56], 50, 'combo', TOWN_Y + 4, { at: V(60.6, TOWN_Y + 2.4, 56), near: { p: [60.6, TOWN_Y, 56], r: 1.2 }, view: { from: [40, 14, 40], to: [40, 14, 72], look: [64, TOWN_Y + 6, 56] } });
  orb('jato', [-34, 0.7, -72], 9, 'close', 1.4, { at: V(-39.4, 2.2, -72), near: { p: [-39.4, 0.3, -72], r: 1.2 }, view: { from: [-37.6, 3.2, -64.2], to: [-32.4, 2.5, -65.4], look: [-33.9, 0.75, -72] } });
  // the last: the City Hall
  orb('vijecnica', [-24, TOWN_Y + 6, 39], 28, 'combo', TOWN_Y + 13, {
    stage: 2, at: V(-24, TOWN_Y + 2.4, 28.4), near: { p: [-24, TOWN_Y + 0.1, 28.4], r: 1.6 },
    view: { from: [-40, 10, 14], to: [-8, 10, 14], look: [-24, TOWN_Y + 6, 36] },
    wideView: { from: [-52, 26, -4], to: [4, 26, -4], look: [-24, TOWN_Y + 6, 38], lookTo: [-24, TOWN_Y + 6, 38] },
  });

  // ==================== YARDS, HEDGES AND GREEN ====================
  // apple and plum trees in the yards, hedges round them, bushes, autumn flowers in the grass; all of it clear of the landing places, of the people and of the cameras' way to the words
  {
    const Q = rng(505), q = (lo, hi) => lo + Q() * (hi - lo), pick = (l) => l[Math.floor(Q() * l.length)], lanes = [];
    for (const o of k.orbs) {
      const f = o.focus, n = o.near?.p; lanes.push([f.x, f.z, f.x, f.z, o.view ? Math.min(o.size, 6) * 0.5 : Math.min(o.size * 1.3, 15)]); if (n) lanes.push([n[0], n[2], ...(o.size < 5 ? [f.x, f.z] : [n[0], n[2]]), 1.9]);
      if (o.view) for (const u of [0, 0.25, 0.5, 0.75, 1]) lanes.push([o.view.from[0] + (o.view.to[0] - o.view.from[0]) * u, o.view.from[2] + (o.view.to[2] - o.view.from[2]) * u, o.view.look[0], o.view.look[2], 1.5]);
    }
    for (const p of k.people) lanes.push([p.x, p.z, ...(p.to || [p.x, p.z]), 1.3]);
    const no = [[-46, -2, -8, 32], [-42, -6, 28, 52], [-64, -48, 8, 38], [4, 28, -4, 18], [-2, 38, 26, 56], [-78, -62, -44, 18], [26, 96, -60, -22], [-140, 64, -80, -29], [66, 90, 50, 70], [88, 170, -8, 128], [60, 68, 0, 124]];
    const clear = (x, z, m) => !no.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m) && yards.every(([X, Z]) => Math.max(Math.abs(X - x) - 4.9, Math.abs(Z - z) - 4.0) > m) && lanes.every(([ax, az, bx, bz, w]) => { const dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u) > w + m; });
    const LUMP = new THREE.SphereGeometry(1, 7, 5), CLOD = new THREE.SphereGeometry(1, 5, 3), STEM = new THREE.CylinderGeometry(0.7, 1, 1, 6, 1, true), used = [], y = TOWN_Y;
    const GL = [['#8fa646', '#5c7328'], ['#d9a23a', '#99681a'], ['#c8682e', '#8a3c14'], ['#a9ab48', '#70712a'], ['#7f9c48', '#526b2a']];
    const crown = (x, z, s, fruit) => { const c = pick(GL), a = q(0, 6.28), L = [[0, 0.1, 3.7, 1.5], [0.4, 1.15, 3.2, 1.05], [2.5, 1.2, 3.35, 1.1], [4.5, 1.05, 3.0, 1.0]].slice(0, Math.hypot(x + 14, z - 12) < 44 ? 4 : 3); A(STEM, x, y + 1.4 * s, z, { tag: 'town', col: '#7a5f45', bleed: '#4c3927', hull: true }, 0, 0, q(-0.05, 0.05), [0.27 * s, 2.9 * s, 0.27 * s]); for (const [u, r, h, k0] of L) A(LUMP, x + Math.cos(a + u) * r * s, y + h * s, z + Math.sin(a + u) * r * s, { tag: 'town', col: c[0], bleed: c[1], hull: true, sway: 0.1 }, a + u, 0, 0, [k0 * s, k0 * 0.86 * s, k0 * s]);
      if (fruit) for (let i = 0; i < 9; i++) { const [u, r, h, k0] = L[1 + i % (L.length - 1)], e = a + u + (i % 5 - 2) * 0.42, t = -0.45 + (i % 4) * 0.26; A(G.ICO0, x + (Math.cos(a + u) * r + Math.cos(e) * Math.cos(t) * k0 * 0.95) * s, y + (h + Math.sin(t) * k0 * 0.82) * s, z + (Math.sin(a + u) * r + Math.sin(e) * Math.cos(t) * k0 * 0.95) * s, { tag: 'town', col: fruit, bleed: '#7e1f14', solid: false, ink: false }, 0, 0, 0, 0.17 * s); } };
    const bush = (x, z, s) => { const c = pick(GL), a = q(0, 6.28); for (const [u, r, k0] of [[0, 0, 0.75], [0.6, 0.62, 0.52], [3.4, 0.6, 0.56]]) A(r ? CLOD : LUMP, x + Math.cos(a + u) * r * s, y + k0 * 0.55 * s, z + Math.sin(a + u) * r * s, { tag: 'town', col: c[0], bleed: c[1], hull: true, sway: 0.05 }, a, 0, 0, [k0 * s, k0 * 0.8 * s, k0 * s]); };
    const flowers = (x, z) => { const c = pick([['#f0a02c', '#b86a10'], ['#b45fb0', '#743472'], ['#f2d04a', '#bd931a'], ['#d9503a', '#902616']]); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.36 * Math.sqrt(i + 0.4), h = q(0.3, 0.5); A(STEM, x + Math.cos(a) * r, y + h / 2, z + Math.sin(a) * r, { tag: 'town', col: '#6f8f3c', bleed: '#4a6424', solid: false, ink: false }, 0, 0, 0, [0.014, h, 0.014]); A(G.CONE8, x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, { tag: 'town', col: c[0], bleed: c[1], solid: false, ink: false, sway: 0.05 }, a, Math.PI + 0.15, 0, [0.13, 0.12, 0.13]); } };
    const hedge = (x, z, l, ry) => { b.push(mat4(x, y, z, ry)); const c = pick([['#7c9444', '#4d6426'], ['#8d9a48', '#5c6a28']]); box(l, 1.0, 0.75, 0, 0.5, 0, { tag: 'town', col: c[0], bleed: c[1], hull: true, ink: false, sway: 0.02 }); b.pop(); };
    const spread = (n, x0, x1, z0, z1, gap, m, f) => { let made = 0; for (let i = 0; i < n * 14 && made < n; i++) { const x = q(x0, x1), z = q(z0, z1); if (!clear(x, z, m) || used.some(([X, Z, g]) => Math.hypot(X - x, Z - z) < Math.max(g, gap))) continue; used.push([x, z, gap]); made++; b.object(() => f(x, z)); } };
    for (const [x, z] of yards) if (Math.hypot(x + 14, z - 12) < 84) for (const [ox, oz] of [[6.2, -1.6], [-6.3, 1.4]]) { const X = x + ox, Z = z + oz; if (Q() < 0.6 && clear(X, Z, 0.9) && !used.some(([a, c, g]) => Math.hypot(a - X, c - Z) < g)) { used.push([X, Z, 2.6]); b.object(() => crown(X, Z, q(0.8, 1.1), Q() < 0.3 ? '#d8402c' : null)); } }
    spread(26, -126, 60, -24, 140, 6, 2.4, (x, z) => { const l = q(4, 7), ry = pick([0, Math.PI / 2]); if (clear(x + (ry ? 0 : l / 2), z + (ry ? l / 2 : 0), 0.6) && clear(x - (ry ? 0 : l / 2), z - (ry ? l / 2 : 0), 0.6)) hedge(x, z, l, ry); });
    spread(34, -110, 60, -27, 110, 3.4, 1.2, (x, z) => bush(x, z, q(0.8, 1.25)));
    spread(40, -80, 60, -27, 80, 2.6, 0.9, (x, z) => flowers(x, z));
    spread(14, 68, 168, 118, 170, 9, 2, (x, z) => (Q() < 0.5 ? crown(x, z, q(0.9, 1.3), null) : bush(x, z, q(1, 1.5))));      // (beyond the ploughed field)
    spread(10, 66, 90, 2, 48, 5, 1.6, (x, z) => (Q() < 0.4 ? crown(x, z, q(0.8, 1), '#d8402c') : bush(x, z, q(0.9, 1.3))));      // (along the farm road)
  }

  // ==================== MORE FOR THE WORDS' PICTURES ====================
  // (last of all, so that everything else keeps its place)
  // ('magla') more veils behind the first ones, and rows of poplars that look out of them, paler and paler the farther away: that is what one knows a fog by
  b.object(() => { for (let i = 0; i < 16; i++) { const w = 0.9 + ((i * 3) % 4) * 0.1; A(VEILS[i % 3], -74 + i * 10.4, NORTH_Y + (i % 2 ? 5.6 : 4.6) + (i % 3) * 0.3, -114.5 - (i % 2) * 7, FOG, 0, 0, 0, [9.5 * w, 1.7 * w, 2]); } });
  for (const [z, x0, d, s, c1, c2] of [[-98.4, -31, 13.6, 0.8, '#dcae4e', '#b0822c'], [-104.4, -25, 11.8, 0.92, '#dcc084', '#b89a5c'], [-111.2, -32, 10.6, 1.06, '#dccfae', '#bdb08e'], [-118.5, -27, 9.8, 1.2, '#dfd9c8', '#c5bfae']]) for (let i = 0; i < 9; i++) k.tree(x0 + i * d + Math.sin(i * 4.7 + z) * 2.6, NORTH_Y, z + Math.cos(i * 3.1) * 1.2, s * (0.86 + (i * 5 % 7) * 0.045), 'poplar', 'hills', c1, c2);
  // ('pijaca') a striped edge hangs from the roof, striped cloths from the tables
  b.object(() => {
    const S = (i, c) => ({ tag: 'pijaca', col: i % 2 ? '#f8edd4' : c[0], bleed: i % 2 ? '#d9c69c' : c[1], solid: false }), RED = ['#c8442c', '#86301c'];
    for (const z of [33.28, 48.72]) for (let i = 0; i < 24; i++) box(1.37, 0.52, 0.05, 2.24 + i * 1.37, TOWN_Y + 3.76, z, S(i, RED));
    for (const x of [1.47, 34.53]) for (let i = 0; i < 11; i++) box(0.05, 0.52, 1.4, x, TOWN_Y + 3.76, 34.0 + i * 1.4, S(i, RED));
    for (const [x, c] of [[8, ['#3f8a5a', '#23573a']], [18, ['#2f6ea8', '#1b4570']], [28, ['#d98a2a', '#94580e']]]) for (let i = 0; i < 8; i++) if (x < 28 || i > 1) box(0.745, 0.66, 0.04, x - 2.61 + i * 0.745, TOWN_Y + 0.6, 39.87, S(i, c));      // (none behind the sack of walnuts)
  });
  // ('prodavac') what he sells and weighs: his scales with apples in one pan and a weight in the other, a crate of apples beside them
  b.object(() => {
    const P = (col, bleed, o) => ({ tag: 'prodavac', col, bleed, solid: false, ...o }), X = 29.5, Z = 40.9, Y = TOWN_Y + 0.9, AP = P('#d2352a', '#861a14', { hull: true });
    box(0.56, 0.07, 0.32, X, Y + 0.035, Z, P('#3f6a78', '#22424c', { solid: true })); box(0.15, 0.3, 0.15, X, Y + 0.2, Z, P('#3f6a78', '#22424c')); box(0.84, 0.045, 0.06, X, Y + 0.34, Z, P('#2b2e32', '#16181a'), 0, 0, 0.12);
    for (const e of [-1, 1]) { A(G.CYL, X + e * 0.38, Y + 0.38 + e * 0.045, Z, P('#2b2e32', '#16181a', { ink: false }), 0, 0, 0, [0.02, 0.09, 0.02]); A(G.CYL16, X + e * 0.38, Y + 0.435 + e * 0.045, Z, P('#e0b04a', '#9c741c'), 0, 0, 0, [0.21, 0.035, 0.21]); }
    for (const [x, y, z] of [[-0.09, 0, -0.07], [0.08, 0, -0.08], [0, 0, 0.09], [0.0, 0.13, -0.02]]) A(G.SPHERE, X - 0.38 + x, Y + 0.495 + y, Z + z, AP, 0, 0, 0, 0.085);
    A(G.CYL12, X + 0.38, Y + 0.57, Z, P('#5a6068', '#33383e'), 0, 0, 0, [0.07, 0.15, 0.07]);
    box(0.84, 0.26, 0.62, X + 1.02, Y + 0.13, Z + 0.1, P('#b98a4c', '#7c5826', { solid: true, pat: PAT.planks, ps: 3 })); for (let i = 0; i < 12; i++) A(G.SPHERE, X + 1.02 - 0.3 + (i % 4) * 0.2, Y + 0.3 + (i % 3 === 1 ? 0.04 : 0), Z - 0.09 + Math.floor(i / 4) * 0.19, AP, 0, 0, 0, 0.105);
  });
  // ('orah') walnuts in an open sack with its rim rolled down: a seam runs round each wrinkled shell; two are cracked open in front, the kernel in their halves
  b.object(() => {
    const X = 26.4, Y = TOWN_Y, Z = 39.4, c = new THREE.Color(), wave = (g, k) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), m = 1 + k * (0.6 * Math.sin(a * 3 + 1) + 0.5 * Math.sin(a * 7 + P.getY(i) * 5)); P.setXYZ(i, x * m, P.getY(i) + k * 0.4 * Math.sin(a * 4), z * m); } g.computeVertexNormals(); return g; };
    const turned = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 22), SK = { tag: 'vreca', col: '#d3b47c', bleed: '#977848', hull: true, hatch: 0.8 };
    A(wave(turned([[0.02, 0], [0.42, 0], [0.52, 0.07], [0.555, 0.26], [0.53, 0.46], [0.45, 0.64], [0.4, 0.74], [0.32, 0.72], [0.02, 0.7]]), 0.05), X, Y, Z, SK);
    A(wave(turned([[0.36, 0.68], [0.45, 0.63], [0.51, 0.66], [0.515, 0.74], [0.47, 0.81], [0.4, 0.82], [0.36, 0.77], [0.36, 0.68]]), 0.04), X, Y, Z, { ...SK, col: '#e6cd9b', bleed: '#b0915c' });      // (the rolled rim)
    for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + 0.2, l = 0.12 + (i * 5 % 4) * 0.09, R1 = [[0.475, 0.62], [0.54, 0.62 - l * 0.5], [0.575, 0.62 - l]].map(([r, y], k) => [X + Math.cos(a + k * 0.03) * r, Y + y, Z + Math.sin(a + k * 0.03) * r]); for (let k = 0; k < 2; k++) { b.ink.push(...R1[k], ...R1[k + 1]); b.press.push(76 - k * 20, 56 - k * 26, 0, 0); } }      // (its folds under the rim)
    // a round thing with furrows: its skin at (x, y, z) is pushed in by dent(...), and dark where it is
    const nut = (g, dent, light, deep) => { g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, tint = [], dark = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), [k, d] = dent(x, y, z); P.setXYZ(i, x * k, y * k, z * k); c.set(light).lerp(new THREE.Color(deep), d); tint.push(c.r, c.g, c.b); c.multiplyScalar(0.62); dark.push(c.r, c.g, c.b); } g.computeVertexNormals(); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); return g; };
    const wrinkled = (x, y, z) => { const a = Math.atan2(z, x), s = Math.exp(-((z / 0.13) ** 2)), g = Math.max(0, Math.sin(a * 6 + Math.sin(y * 5 + a) * 1.5) * Math.cos(y * 4.5 + a * 2)); return [1 + 0.09 * s - 0.09 * g * (1 - s) + (y > 0.9 ? 0.1 : 0), Math.min(1, 0.15 + g * 1.1) * (1 - s) + 0.05 * s]; };
    const SHELL = nut(new THREE.SphereGeometry(1, 26, 16), wrinkled, '#c8965a', '#6f4721'), HALF = nut(new THREE.SphereGeometry(1, 26, 8, 0, Math.PI, 0, Math.PI), wrinkled, '#c8965a', '#6f4721');      // (HALF: open towards -z, along its seam)
    const RIM1 = new THREE.RingGeometry(0.8, 1.08, 26).rotateY(Math.PI), BED = new THREE.CircleGeometry(0.82, 26).rotateY(Math.PI);
    const KERNEL = nut(new THREE.SphereGeometry(1, 26, 18, Math.PI, Math.PI, 0, Math.PI), (x, y, z) => { const r = Math.hypot(x, y), g = Math.max(0, Math.sin(Math.abs(x) * 9 + Math.sin(y * 7) * 1.6) * Math.cos(y * 6.5 + Math.abs(x) * 3)), m = Math.exp(-((x / 0.09) ** 2)); return [1 - 0.16 * g - 0.3 * m * (1 - r * 0.5), Math.min(1, g * 0.8 + m * 0.9)]; }, '#f3dca8', '#a9743a');      // (two wrinkled halves with a furrow between them)
    const N = { tag: 'orah', col: '#c8965a', bleed: '#6f4721', solid: false, hull: true, hatch: 0.3, orb: 'orah' }, one = (x, y, z, r, i) => A(SHELL, x, y, z, N, i * 2.1, 0.9 + (i % 3) * 0.35, i * 1.3, [r, r * 1.14, r]);
    A(G.CYL12, X, Y + 0.74, Z, { tag: 'orah', col: '#6b4524', bleed: '#432a14', ink: false, hatch: 0, orb: 'orah' }, 0, 0, 0, [0.37, 0.1, 0.37]);      // (what lies under them)
    for (const [n, r, y] of [[11, 0.3, 0.85], [6, 0.17, 0.95], [1, 0, 1.03]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r * 5; if (r === 0.3 && Math.abs(a - 4.71) < 0.62) continue; one(X + Math.cos(a) * r, Y + y + (i % 2) * 0.012, Z + Math.sin(a) * r, 0.092, i + n); }
    for (let i = 0; i < 6; i++) one(27.4 + (i % 3) * 0.3 + (i % 2) * 0.03, TOWN_Y + 0.985, 40.6 + Math.floor(i / 3) * 0.3, 0.1, i);
    for (const s of [-1, 1]) {      // the cracked one: a half to either side, lying on the rim in front, open towards the one who looks
      b.push(mat4(X + s * 0.135 + 0.01, Y + 0.93, Z - 0.3, s * -0.12, 0.62, s * 0.16, 0.125)); A(HALF, 0, 0, 0, N, 0, 0, 0, [1, 1.12, 1]);
      A(RIM1, 0, 0, -0.012, { ...N, col: '#a87642', bleed: '#6b4420', hull: false, ink: false }, 0, 0, 0, [1, 1.12, 1]); A(BED, 0, 0, 0.02, { ...N, col: '#7a5028', bleed: '#4a2e14', hull: false, ink: false }, 0, 0, 0, [1, 1.12, 1]); A(KERNEL, 0, 0, 0.05, { ...N, hull: false, ink: false }, 0, 0, 0, [0.7, 0.86, 0.34]); b.pop();
    }
  });
  // the pictures of some words: what else takes its colour along, and from where they are seen
  const set = (id, o) => Object.assign(k.orbs.find((x) => x.id === id), o), at = (from, to, look) => ({ from, to, look });
  set('sljiva', { shot: 'wide', wideView: at([132.6, TOWN_Y + 3.6, 41.6], [130.6, TOWN_Y + 3.4, 41.6], [129, TOWN_Y + 3.5, 54]) });      // (one tree in front, the rest of the orchard behind it)
  set('prodavac', { shot: 'wide', wideView: at([28.0, TOWN_Y + 2.0, 37.3], [31.2, TOWN_Y + 2.0, 37.3], [29.7, TOWN_Y + 1.2, 42.4]) });
  set('pijaca', { shot: 'wide', also: ['bundeva', 'kupus', 'paprika', 'jabuka', 'orah', 'prodavac'], wideView: at([-1, TOWN_Y + 3, 28.5], [5, TOWN_Y + 3, 26.5], [14.5, TOWN_Y + 1.8, 41]) });      // (a market is its goods)
  set('luka', { shot: 'wide', also: ['dizalica', 'teglenica', 'kontejner', 'bitva'], wideView: at([48, 25, -108], [68, 25, -109], [61, TOWN_Y + 5, -42]) });      // (from over the river: the quay with its cranes, the barge before it)
  set('teglenica', { shot: 'wide', wideView: at([16, 9, -66], [20, 10, -72], [54, 1.6, -50.8]) });      // (36 m long: from its end)
  set('trg', { also: ['fontana'], wideView: at([-6, 11.6, -7], [-22, 12.4, -7], [-24, TOWN_Y + 1, 14]) });      // (in front of the roof there)
  set('dzamija', { shot: 'wide', also: ['munara'], wideView: at([-11, 24, -48], [-4, 24, -52], [17, TOWN_Y + 12, 9]) });
  set('traktor', { shot: 'wide', wideView: at([88.6, TOWN_Y + 3.2, 83.2], [86.8, TOWN_Y + 3.2, 85.8], [96, TOWN_Y + 1.7, 93.4]) });      // (from the front: from behind it is a trailer)
  set('topola', { shot: 'wide', wideView: at([80, 13, 10], [84, 13, 18], [64, TOWN_Y + 6, 54]) });      // (from the field: no roof before them)
  set('magla', { shot: 'wide', also: ['rijeka', 'riverbank', 'hills'], wideView: at([-13, 8.6, -66], [-7, 9.0, -64.5], [11, 5.6, -98]) });      // (along the far bank: white shows only beside a colour, and mist is known by the trees and roofs that look out of it)
  set('orah', { also: ['vreca'], view: at([25.6, TOWN_Y + 1.95, 37.3], [26.5, TOWN_Y + 1.9, 37.15], [26.5, TOWN_Y + 0.72, 39.4]) });      // (down into the sack; in an upright window it was looked for from under the table)

  return k.finish({ start: V(-40, PY, -40), fleur: V(-24, TOWN_Y + 26, 30), leap: V(-22, 0, -55), leafEmitters });
}

// The seller ('prodavac') gets an apron over the plain clothes of the shared people: it hangs on the figure and moves with it (called once, src/maps/brcko.js)
export function dress(people) {
  const p = people.find((x) => x.o.tag === 'prodavac'); if (!p) return;
  const mat = washMat('prodavac'), put = (geo, x, y, z, col, bleed, out) => { const m = new THREE.Mesh(paintGeo(geo.translate(x, y, z), { col, bleed, seed: [p.o.x, p.o.y + 1.2, p.o.z], radius: 2.6, dur: 3.2, hatch: 0.4 }), mat); if (out) addHull(m, 1.1); p.torso.add(m); };
  put(new THREE.BoxGeometry(0.27, 0.5, 0.02), 0, 0.27, 0.142, '#f6f0e0', '#cfc3a4', true); put(new THREE.BoxGeometry(0.35, 0.035, 0.27), 0, 0.12, 0, '#f6f0e0', '#cfc3a4');
  for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.03, 0.17, 0.012).rotateZ(e * 0.34).rotateX(-0.2), e * 0.085, 0.59, 0.118, '#f6f0e0', '#cfc3a4');
}
