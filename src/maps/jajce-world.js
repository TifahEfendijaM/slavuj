// Jajce (spring): 3D storybook world built to Mostar/Sarajevo standards.
// North is -z, East is +x. Pliva Waterfall is at (-10, 0..13, 0), flowing east into the Vrbas canyon (x = 8..34, y = 0).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, PAT, tag, rng, shared, paintGeo, washMat, addHull } from '../paper.js';
import * as small from './small.js';
import S from '../settings.js';
import { beast, butterfly, moving, winging } from '../fauna.js';
import * as things from './things.js';

export const VIEW_Y = 4.0;
export const PLATEAU_Y = 14.0;
export const WATER_UPPER = 13.0;
export const WATER_LAKE = WATER_UPPER + 0.6;      // (above the weir: the mills' stream and the lake, held back by it)
export const SUN_JAJCE = new THREE.Vector3(0.68, 0.56, 0.47).normalize();

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mat4(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
  );
  return m;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
const CYL12 = new THREE.CylinderGeometry(1, 1, 1, 12);
const CYL16 = new THREE.CylinderGeometry(1, 1, 1, 16);
const CONE4 = new THREE.ConeGeometry(1, 1, 4);
const CONE8 = new THREE.ConeGeometry(1, 1, 8);
const ICO0 = new THREE.IcosahedronGeometry(1, 0);
const ICO = new THREE.IcosahedronGeometry(1, 1);
const PUFF = new THREE.SphereGeometry(1, 8, 5);      // (a cloud is made of these)
const DODE = new THREE.DodecahedronGeometry(1, 0);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const tube = (pts, n, r, m = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), n, r, m);
const lathe = (profile, n) => new THREE.LatheGeometry(profile.map((v) => new THREE.Vector2(...v)), n);
const DROP = lathe([[0, -0.5], [0.36, -0.3], [0.34, -0.04], [0.12, 0.28], [0, 0.5]], 6);      // a drop of water
const BELL = lathe([[0, 0], [0.7, 0], [0.8, 0.04], [0.62, 0.24], [0.5, 0.56], [0.42, 0.82], [0.24, 0.97], [0, 1]], 14);
const HOOK = tube([[0, 1, 0], [0, 0.6, 0], [0, 0.26, 0], [0.06, 0.07, 0], [0.22, 0, 0], [0.38, 0.09, 0], [0.42, 0.3, 0], [0.4, 0.44, 0]], 18, 0.045);
// a hill of radius 1 and height 1: a soft top and slopes that run out into the meadow, a little uneven
const HILL = (() => {
  const N = 20, g = lathe([1, 0.84, 0.67, 0.5, 0.33, 0.17, 0].map((r) => [r, Math.cos(r * Math.PI / 2) ** 1.7]), N), p = g.attributes.position, m = p.count / (N + 1);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), k = 1 + 0.09 * r * Math.sin(2 * a + 1) + 0.05 * r * Math.sin(5 * a), up = 1 + 0.5 * r * (1 - r) * Math.sin(3 * a + 2); p.setXYZ(i, x * k, p.getY(i) * up, z * k); }
  g.computeVertexNormals();
  const n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let j = 0; j < m; j++) { const e = N * m + j; v.fromBufferAttribute(n, j).add(w.fromBufferAttribute(n, e)).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(e, v.x, v.y, v.z); }      // (no seam)
  return g;
})();
// a piece of the canyon's wall: a block of 1 x 1 x 1 with broken sides (and no underside)
const ROCK = (() => {
  const q = new THREE.BoxGeometry(1, 1, 1, 3, 3, 4).toNonIndexed().attributes.position, p = [], h = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s) - 0.5; };
  for (let i = 0; i < q.count; i += 3) {
    const t = [0, 1, 2].map((k) => [q.getX(i + k), q.getY(i + k), q.getZ(i + k)]);
    if (t.some((v) => v[1] > -0.49)) for (const [x, y, z] of t) { const X = Math.round(x * 6), Y = Math.round(y * 6), Z = Math.round(z * 8), top = y > 0.49; p.push(x * (top ? 0.96 : 1.04) + h(X, Y, Z) * 0.2, y + h(Z, X, Y) * (top ? 0.05 : 0.16), z + h(Y, Z, X) * 0.1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
})();
// a sheet of falling water, 1 wide (z) and 1 high: it shoots over the edge at the top (x = 0) and lands at x = 1, in folds
const FALL = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 10, 7).rotateY(Math.PI / 2), p = g.attributes.position, WAY = [[-0.25, 1], [0, 0.995], [0.22, 0.955], [0.42, 0.84], [0.58, 0.66], [0.72, 0.44], [0.86, 0.22], [1, 0]];
  for (let i = 0; i < p.count; i++) { const j = Math.floor(i / 11), z = p.getZ(i), v = j / 7; p.setXYZ(i, WAY[j][0] + v * (0.08 * Math.sin(z * 15) + 0.05 * Math.sin(z * 33 + 1)), WAY[j][1], z * (1 + 0.05 * v)); }
  g.computeVertexNormals(); return g;
})();

// a coat of arms, 1 wide and 1 high: the shield, the band across it from the upper left, and six lilies
const outline = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const plate = (pts) => new THREE.ExtrudeGeometry(outline(pts), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
// n pointed leaves in a ring: r from the middle, leaning out by t, each w wide, l long and d thick
const SPIKE = new THREE.ConeGeometry(1, 1, 4, 1, true);
const tips = (n, r, t, y, w, l, d, a0 = 0) => Array.from({ length: n }, (_, i) => SPIKE.clone().scale(w, l, d).translate(0, l / 2, 0).rotateX(t).translate(0, y, r).rotateY(a0 + (i / n) * Math.PI * 2));
const SHEAF = lathe([[0.3, 0], [0.16, 0.4], [0.14, 0.5], [0.16, 0.6], [0.3, 0.9], [0, 0.98]], 9);      // straw, tied in the middle
const EARS = mergeGeometries([...tips(9, 0.23, 0.5, 0.86, 0.055, 0.36, 0.055), ...tips(5, 0.1, 0.18, 0.92, 0.055, 0.38, 0.055, 0.4)]);
const SACK = lathe([[0, 0], [0.37, 0], [0.44, 0.17], [0.42, 0.46], [0.29, 0.7], [0.1, 0.8], [0.18, 0.95], [0, 0.9]], 10);      // a full sack, tied at its neck
const DARK = (() => { const s = new THREE.Shape(); s.moveTo(-1.2, 0); s.lineTo(1.2, 0); s.lineTo(1.2, 2.8); s.absarc(0, 2.8, 1.2, 0, Math.PI); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 8 }); })();      // the way into the cave
const LILY = mergeGeometries([...tips(8, 0.05, 1.15, 0, 0.09, 0.3, 0.03), ...tips(6, 0.03, 0.65, 0.01, 0.08, 0.25, 0.03, 0.4)]);
const TULIP = mergeGeometries([lathe([[0.02, -0.5], [0.34, -0.38], [0.46, -0.08], [0.44, 0.1], [0.02, 0.02]], 7), ...tips(3, 0.33, -0.16, -0.04, 0.31, 0.5, 0.12), ...tips(3, 0.26, -0.12, -0.04, 0.3, 0.54, 0.12, Math.PI / 3)]), BLADES = mergeGeometries(tips(2, 0.02, 0.3, 0, 0.055, 0.46, 0.014, 0.5));      // (a cup of six petals, and the two long leaves at its foot)
const HEAP = [[0, 0.1, 0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.047; return [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, a]; })];      // where the berries of a basket lie
const heap = (g) => mergeGeometries(HEAP.map(([x, y, z, a], i) => g.clone().applyMatrix4(mat4(x, y, z, -a, 0, i ? -0.5 : 0.15))));
const all = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
const JUG = all([lathe([[0, 0], [0.13, 0], [0.17, 0.08], [0.16, 0.24], [0.115, 0.36], [0.145, 0.46], [0, 0.44]], 11), tube([[-0.11, 0.38, 0], [-0.27, 0.36, 0], [-0.28, 0.14, 0], [-0.15, 0.1, 0]], 7, 0.024, 5)]);
const CUP = lathe([[0, -0.6], [0.24, -0.48], [0.4, -0.24], [0.42, -0.08]], 7);
// a blossom with five petals, lying flat; two notes of a song; a cake with a slice cut out of it, 1 wide to each side and 1 high, and that slice
const BLOOM = new THREE.ShapeGeometry(outline(Array.from({ length: 25 }, (_, i) => { const a = (Math.floor(i / 5) * 72 + [-27, -10, 10, 27, 36][i % 5]) * Math.PI / 180, r = [0.74, 1, 1, 0.74, 0.34][i % 5]; return [Math.sin(a) * r, Math.cos(a) * r]; })));
const note = (x) => [new THREE.SphereGeometry(1, 8, 6).scale(0.08, 0.058, 0.035).rotateZ(0.4).translate(x, 0, 0), new THREE.BoxGeometry(0.026, 0.3, 0.026).translate(x + 0.066, 0.16, 0)];
// the sun's rays: [which way, half as wide at its foot, from how far out, to how far], a long one and a short one by turns
const RAYS = Array.from({ length: 16 }, (_, i) => [i / 16 * Math.PI * 2 + 0.06 * Math.sin(i * 2.7), i % 2 ? 2.6 : 3.6, 34.5, (i % 2 ? 45 : 54) + 2 * Math.sin(i * 1.9)]);
const NOTES = [all([...note(0), plate([[0, 0], [0.13, -0.1], [0.15, -0.22], [0.1, -0.15], [0, -0.1]]).scale(1, 1, 0.026).translate(0.06, 0.31, 0)]), all([...note(-0.12), ...note(0.12), plate([[-0.067, 0.24], [0.199, 0.24], [0.199, 0.32], [-0.067, 0.32]]).scale(1, 1, 0.026)])];
const CAKE = all([new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, Math.PI + 0.42, Math.PI * 2 - 0.84), ...[-1, 1].map((s) => new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateY(Math.PI / 2 + s * 0.42))]);
const SLICE = new THREE.ExtrudeGeometry(outline([[0, 0], [0.92, -0.38], [1, 0], [0.92, 0.38]]), { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
const SHIELD = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0.5); s.lineTo(0.5, 0.5); s.lineTo(0.5, 0.02); s.quadraticCurveTo(0.46, -0.32, 0, -0.5); s.quadraticCurveTo(-0.46, -0.32, -0.5, 0.02); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 5 }); })();
const BAND = new THREE.ExtrudeGeometry(outline([[-0.47, 0.47], [-0.27, 0.47], [0.4, -0.2], [0.28, -0.35], [-0.47, 0.29]]), { depth: 1, bevelEnabled: false });
const FLEUR = (() => {      // (a lily of the Bosnian kings, 0.76 wide and 1 high)
  const half = [[0, 0.5], [0.13, 0.28], [0.07, 0.04], [0.2, 0.22], [0.36, 0.2], [0.38, 0.02], [0.28, -0.04], [0.2, 0.05], [0.1, -0.1], [0.2, -0.1], [0.2, -0.2], [0.08, -0.2], [0.17, -0.42], [0, -0.5]];
  return outline([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]);
})();
const LILIES = mergeGeometries([[0.02, 0.36], [0.33, 0.35], [0.31, 0.06], [-0.35, 0.04], [-0.24, -0.17], [0.02, -0.31]].map(([x, y]) => new THREE.ShapeGeometry(FLEUR).scale(0.23, 0.2, 1).translate(x, y, 0)));

// ---- Things that somebody who knows no Bosnian has to know at a glance: each drawn with the two or three parts that tell it from everything else, as one piece
// in its own colours (see things.js, where those live that several towns show; these are Jajce's own). Each stands on y = 0 unless it says otherwise ----
const { tinted, put } = things;
const BALL = new THREE.SphereGeometry(1, 12, 8), BEAD = new THREE.SphereGeometry(1, 7, 5), OCTA = new THREE.OctahedronGeometry(1, 0);
const tBox = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => put(BOX, x, y, z, [w, h, d], ry, rx, rz);
const tRod = (x, y, z, r, h, ry = 0, rx = 0, rz = 0) => put(CYL12, x, y, z, [r, h, r], ry, rx, rz);      // stands; rx = PI / 2 lays it along z, rz = PI / 2 along x
const tBall = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => put(BALL, x, y, z, [sx, sy, sz], ry, rx, rz);
const tBead = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => put(BEAD, x, y, z, [sx, sy, sz], ry, rx, rz);
const turn = (profile, n = 14) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);      // turned on a wheel: [radius, y] from the foot upwards
const hoop = (R, r, y, n = 16, m = 6) => new THREE.TorusGeometry(R, r, m, n).rotateX(Math.PI / 2).translate(0, y, 0);      // a ring lying flat
const stick = (a, b, r, n = 5, r2 = r, open = true) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r2, r, l, n, 1, open).applyMatrix4(new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l)), new THREE.Vector3(1, 1, 1))); };      // from a to b
const move = (parts, ...at) => parts.map(([g, ...c]) => [put(g, ...at), ...c]);
const rnd = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 5.3) * 43758.5453; return s - Math.floor(s); };      // (the same chance every time)

// A pail, 0.43 high: its rolled rim and two hoops, water in it, and over it the handle with its wooden grip (it hangs from two ears, at x and -x)
const PAIL = (() => {
  const B = ['#4f8fc4', '#2f628f'], S = ['#e3e9ee', '#8f9ba6'], K = ['#5b6670', '#30383f'], r = (y) => 0.17 + 0.065 * y / 0.42, bail = (g) => g.rotateX(-0.5).translate(0, 0.4, 0);
  return tinted([
    [turn([[0, 0], [0.17, 0], [r(0.42), 0.42], [r(0.42) - 0.02, 0.42], [0.155, 0.03], [0, 0.03]], 16), ...B],
    [hoop(r(0.42) + 0.004, 0.016, 0.418), ...S], [hoop(r(0.15) + 0.003, 0.008, 0.15), ...S], [hoop(r(0.29) + 0.003, 0.008, 0.29), ...S],
    [tRod(0, 0.396, 0, r(0.396) - 0.021, 0.012), '#a9dcf2', '#5aa5cc'],
    ...[-1, 1].map((s) => [tBox(s * 0.256, 0.4, 0, 0.03, 0.07, 0.055), ...S]),
    [bail(new THREE.TorusGeometry(0.262, 0.011, 5, 16, Math.PI)), ...K], [bail(tRod(0, 0.262, 0, 0.023, 0.13, 0, 0, Math.PI / 2)), '#b9864a', '#7a5226'],
  ]);
})();

// A woven basket, 0.72 across and 0.32 high, its handle arching from x to -x: the weave goes over and under, stake by stake and row by row
const BASKET = (() => {
  const L = new THREE.Color('#e0b878'), D = new THREE.Color('#b98846'), N = 18, M = 5, H = 0.32, R = (v) => 0.262 + 0.1 * v ** 0.8, pos = [], tint = [], dark = [];
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const out = (i + j) % 2, c = out ? L : D, k = out ? 0.012 : 0, P = (a, v) => [Math.sin(a) * (R(v) + k), v * H, Math.cos(a) * (R(v) + k)], a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    for (const p of [P(a0, j / M), P(a1, j / M), P(a1, (j + 1) / M), P(a0, j / M), P(a1, (j + 1) / M), P(a0, (j + 1) / M)]) { pos.push(...p); tint.push(c.r, c.g, c.b); dark.push(c.r * 0.66, c.g * 0.66, c.b * 0.66); }
  }
  const weave = new THREE.BufferGeometry(); weave.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); weave.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); weave.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); weave.computeVertexNormals();
  const W = ['#a9793a', '#74501f'];
  return mergeGeometries([weave, tinted([
    [turn([[0, 0], [R(0) - 0.004, 0], [R(0.5) - 0.004, H / 2], [R(1) - 0.004, H], [R(1) - 0.03, H], [R(0) - 0.03, 0.05], [0, 0.05]], N), '#a47a40', '#6c4c22'],
    [hoop(R(1) + 0.004, 0.027, H, N), ...W], [hoop(R(0) + 0.002, 0.016, 0.014, N, 5), ...W],
    [new THREE.TorusGeometry(0.352, 0.021, 6, 18, Math.PI).translate(0, H, 0), ...W],
    [tRod(0, 0.2, 0, 0.3, 0.012), '#8a6434', '#5a3f1c'],
  ])]);
})();

// A strawberry, 0.25 high, hanging from y = 0.17: the red cone, a star of green leaves and the stalk on its top; apart from it its seeds, so that no outline is drawn round each of them
const STRAW = (() => {
  const body = turn([[0, -0.135], [0.03, -0.122], [0.066, -0.07], [0.095, 0], [0.104, 0.05], [0.09, 0.092], [0.05, 0.112], [0, 0.108]], 8), seeds = [];
  for (const [y, r, n, a0] of [[-0.09, 0.052, 3, 0.3], [-0.045, 0.079, 5, 0.9], [0.005, 0.097, 6, 0.2], [0.055, 0.104, 6, 0.7]]) for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; seeds.push(put(OCTA, Math.sin(a) * (r + 0.002), y, Math.cos(a) * (r + 0.002), [0.012, 0.015, 0.006], a)); }
  return {
    fruit: tinted([[body, '#de2f36', '#9a1a22'], [mergeGeometries(tips(6, 0.008, 1.75, 0.11, 0.038, 0.085, 0.012)), '#4f9a40', '#2f6a28'], [stick([0, 0.105, 0], [0.012, 0.17, 0.006], 0.008), '#5a8a3a', '#3a6226']]),
    seeds: tinted([[mergeGeometries(seeds), '#f8dc6a', '#c79a2c']]),
  };
})();
// strawberries as they lie: [x, y, z, turned, tipped over (its top away from the middle), rolled], gives [the fruit, their seeds]
const strawberries = (list) => ['fruit', 'seeds'].map((k) => mergeGeometries(list.map(([x, y, z, ry = 0, rx = 0, rz = 0, s = 1]) => put(STRAW[k], x, y, z, s, ry, rx, rz))));
// a heap of seven for a basket (0, 0, 0 is 0.4 above the basket's foot), and two that lie on the counter before it
const STRAW_HEAP = [[0, 0.15, 0, 0.4, 0.55, 0.2], ...[0.95, 0.4, 1.15, 0.3, 1.0, 0.5].map((t, i) => { const a = i * 1.047 + 0.3; return [Math.sin(a) * 0.2, 0.02 + (i % 2) * 0.02, Math.cos(a) * 0.2, a, t, (i % 3 - 1) * 0.3]; })];
const STRAW_LOOSE = [[-0.12, -0.3, 0.47, 1.2, 1.45, 0], [0.22, -0.3, 0.44, -2.2, 1.5, 0.3]];

// A stork's nest, 2 across: a bowl of earth and twigs, dry sticks laid round and round on its rim and its flank, soft straw inside
const NEST = (() => {
  const W = [['#8a6238', '#573a1c'], ['#6e4a28', '#40280f'], ['#a47c4c', '#6c4c24'], ['#5a3c20', '#301c0a'], ['#97866c', '#5e5340']], twigs = W.map(() => []);
  for (let i = 0; i < 150; i++) {
    const a = i * 2.39996, top = i % 5 < 3, q = top ? 0.7 + 0.3 * rnd(i, 1) : 0.86 + 0.16 * rnd(i, 1), y = top ? 0.3 + 0.12 * rnd(i, 2) : 0.03 + 0.26 * rnd(i, 2), L = (0.5 + 0.55 * rnd(i, 3)) / 2, yaw = a + Math.PI / 2 + (rnd(i, 4) - 0.5) * 1.1, tilt = (rnd(i, 5) - 0.5) * 0.5;
    const c = [Math.cos(a) * q, y, Math.sin(a) * q], d = [Math.cos(yaw) * Math.cos(tilt) * L, Math.sin(tilt) * L, Math.sin(yaw) * Math.cos(tilt) * L];
    twigs[i % 5].push(stick([c[0] - d[0], c[1] - d[1], c[2] - d[2]], [c[0] + d[0], c[1] + d[1], c[2] + d[2]], 0.012 + 0.01 * rnd(i, 6), 4));
  }
  return tinted([[turn([[0, 0.03], [0.5, 0], [0.86, 0.09], [0.97, 0.24], [0.9, 0.35], [0.74, 0.33], [0.5, 0.25], [0, 0.22]], 14), '#6b4a2c', '#402a16'], [tBall(0, 0.225, 0, 0.56, 0.08, 0.56), '#d9c08a', '#a68c54'], ...twigs.map((t, i) => [mergeGeometries(t), ...W[i]])]);
})();
const EGGS = (() => { const egg = turn([[0, -0.11], [0.05, -0.085], [0.078, -0.02], [0.07, 0.05], [0.04, 0.098], [0, 0.115]], 9); return tinted([[-0.3, 0.3, 0.4], [-0.1, 0.45, 1.9], [-0.42, 0.1, 2.9]].map(([x, z, a]) => [put(egg, x, 0.37, z, 1, a, 0, 1.35), '#fbf6e6', '#cfc4a4'])); })();      // (three of them, lying in its straw)

// Candles on a stone ledge 0.7 square (y = 0 is its top, the front to +z): one in a brass holder with a ring to carry it by, two stumps standing in their own wax; each with its drips, its wick and its flame
const CANDLES = (() => {
  const WAX = ['#f8f0d8', '#cfbf96'], BR = ['#d9aa3a', '#8f6a1a'];
  const candle = (x, z, r, h, y0) => [
    [tRod(x, y0 + h / 2, z, r, h), ...WAX], [put(new THREE.TorusGeometry(r * 0.84, r * 0.24, 5, 12).rotateX(Math.PI / 2), x, y0 + h, z), ...WAX],
    ...[0, 1, 2].map((k) => { const a = k * 2.1 + x * 9 + 0.6; return [tBead(x + Math.sin(a) * r, y0 + h - 0.04 - 0.04 * k, z + Math.cos(a) * r, r * 0.3, 0.04 + 0.02 * k, r * 0.3), ...WAX]; }),
    [tRod(x, y0 + h + 0.02, z, 0.006, 0.05), '#3a2a20', '#1c130c'],
    [put(turn([[0, 0], [0.026, 0.018], [0.04, 0.055], [0.033, 0.1], [0.015, 0.15], [0, 0.2]], 8), x, y0 + h + 0.035, z), '#ffc12e', '#f0801a'],
    [put(turn([[0, 0.014], [0.015, 0.03], [0.021, 0.055], [0.012, 0.095], [0, 0.125]], 6), x, y0 + h + 0.035, z + 0.027), '#fff2a0', '#ffd24a'],
  ];
  return tinted([
    ...move([[turn([[0, 0], [0.13, 0], [0.19, 0.035], [0.195, 0.052], [0.18, 0.052], [0.125, 0.02], [0, 0.02]], 14), ...BR], [turn([[0.062, 0.02], [0.066, 0.1], [0.08, 0.105], [0.08, 0.12], [0.05, 0.12]], 12), ...BR], [new THREE.TorusGeometry(0.045, 0.011, 5, 12).translate(0.235, 0.05, 0), ...BR]], -0.12, 0, -0.04, 1, -2.2),
    ...candle(-0.12, -0.04, 0.05, 0.5, 0.03),
    [tRod(0.19, 0.006, 0.13, 0.1, 0.012), ...WAX], ...candle(0.19, 0.13, 0.062, 0.17, 0),
    [tRod(0.2, 0.005, -0.17, 0.075, 0.01), ...WAX], ...candle(0.2, -0.17, 0.048, 0.3, 0),
  ]);
})();

// A hoe, 1.5 high, standing on the end of its handle: on the handle's top the iron eye, and set across it the broad blade, which droops to -x
const HOE = (() => {
  const u = new THREE.Vector3(0.766, 0.643, 0).normalize(), w = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3().crossVectors(w, u), M = (len, wid, th, off) => new THREE.Matrix4().makeBasis(w, u, n).scale(new THREE.Vector3(wid, len, th)).setPosition(-0.04 - u.x * (len / 2 + off), 1.47 - u.y * (len / 2 + off), 0);
  return tinted([
    [tRod(0, 0.745, 0, 0.026, 1.49), '#caa066', '#8a6534'],
    [tRod(0, 1.425, 0, 0.04, 0.15), '#4a5560', '#262d34'], [tBox(-0.04, 1.46, 0, 0.06, 0.04, 0.09), '#4a5560', '#262d34'],
    [plate([[-0.37, 0.5], [0.37, 0.5], [0.5, -0.5], [-0.5, -0.5]]).applyMatrix4(M(0.34, 0.27, 0.014, 0)), '#a9b8c6', '#5a6b7e'],
    [BOX.clone().applyMatrix4(M(0.05, 0.264, 0.018, 0.295)), '#eef3f7', '#a3b2c0'],
  ]);
})();

// The foot of an old tree (its trunk, 0.55 thick, stands at 0, 0): nine roots that leave it a metre up, stand out from it like buttresses, bend down
// and run out thin over the ground, the long ones forked
const ROOTS = (() => {
  const A = ['#7d5636', '#4a2f1c'], B = ['#8f6844', '#5a3c24'], parts = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + 0.25 + (k % 3 - 1) * 0.12, long = k % 2 === 0, L = long ? 2.9 : 2.0, r = long ? 0.25 : 0.19, sx = Math.sin(a), cz = Math.cos(a), s = k % 4 < 2 ? 1 : -1, at = (d, y, w, q) => [sx * d + cz * w * s, y, cz * d - sx * w * s, q];
    parts.push([small.hose([at(0.4, long ? 1.12 : 0.92, 0, r * 0.5), at(0.5, 0.74, 0, r * 0.9), at(0.68, 0.42, 0, r), at(0.34 * L, 0.2, 0.07, r * 0.74), at(0.56 * L, 0.09, -0.1, r * 0.52), at(0.8 * L, 0.04, 0.08, r * 0.3), at(L, -0.02, -0.02, 0.035)], { n: 6, m: 2 }), ...(long ? A : B)]);
    if (long) parts.push([small.hose([at(0.4 * L, 0.16, 0.04, r * 0.42), at(0.52 * L, 0.07, 0.34, r * 0.32), at(0.66 * L, 0.02, 0.6, r * 0.17), at(0.76 * L, -0.02, 0.8, 0.03)], { n: 5, m: 2 }), ...B]);
  }
  return tinted(parts);
})();

// A rucksack on a walker's back, in the chest's own space (the chest is 0.72 as deep as it is wide: the back is at z = -0.14 between the shoulders and at -0.1 at the waist):
// the sack with its lid, a strap and its buckle, a pocket behind and one at each side, a rolled mat on top, and the two straps, which lie on the shoulders and the chest
const RUCKSACK = (() => {
  const O = ['#d55c2e', '#8f3416'], D = ['#aa421e', '#6c2710'], K = ['#4a2c1c', '#24140c'], M = ['#6f9f58', '#456e36'], S = ['#ece5d2', '#a89f88'], Z = -0.235, parts = [
    [put(turn([[0, 0], [0.12, 0], [0.165, 0.05], [0.175, 0.22], [0.16, 0.36], [0.12, 0.43], [0, 0.45]], 12), 0, 0.08, Z, [1, 1, 0.66]), ...O],
    [put(turn([[0.172, 0], [0.176, 0.06], [0.14, 0.115], [0, 0.13]], 12), 0, 0.41, Z, [1.03, 1, 0.7]), ...D],
    [tBall(0, 0.23, Z - 0.105, 0.1, 0.1, 0.05), ...D], [tBox(0, 0.3, Z - 0.138, 0.19, 0.035, 0.03), ...O],
    [tBox(0, 0.43, Z - 0.122, 0.04, 0.17, 0.014, 0, 0.12), ...K], [tBox(0, 0.36, Z - 0.142, 0.062, 0.045, 0.014), ...S],
    ...[-1, 1].map((s) => [tBall(s * 0.172, 0.2, Z, 0.045, 0.095, 0.075), ...D]),
    [tRod(0, 0.61, Z - 0.005, 0.064, 0.42, 0, 0, Math.PI / 2), ...M], ...[-1, 1].map((s) => [new THREE.TorusGeometry(0.066, 0.009, 4, 10).rotateY(Math.PI / 2).translate(s * 0.11, 0.61, Z - 0.005), ...K]),
    ...[-1, 1].map((s) => [small.hose([[s * 0.12, 0.5, -0.13, 0.02], [s * 0.14, 0.6, -0.096, 0.02], [s * 0.14, 0.658, 0, 0.02], [s * 0.14, 0.6, 0.092, 0.02], [s * 0.14, 0.5, 0.105, 0.02], [s * 0.142, 0.36, 0.07, 0.02], [s * 0.16, 0.25, 0.01, 0.02], [s * 0.152, 0.17, -0.14, 0.02]], { n: 6, m: 3, wide: 1.25, high: 0.45 }), ...K]),      // (flat bands, out on the shoulders)
  ];
  return tinted(parts);
})();

// Field glasses, held before the eyes and looking to +z: for each eye the eyecup and its tube, the housing of the prisms set a little outwards, the wide barrel
// with its ring and the glass in it; between them the bridge and the wheel that sharpens the view
const BINOCULARS = (() => {
  const K = ['#3b4048', '#1e2126'], G = ['#8a939d', '#565e68'], bar = (x, y, z0, z1, r0, r1 = r0) => new THREE.CylinderGeometry(r1, r0, z1 - z0, 12).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2), parts = [[tBox(0, 0, 0.1, 0.07, 0.024, 0.05), ...K], [bar(0, 0.016, 0.068, 0.104, 0.017), ...G]];
  for (const s of [-1, 1]) parts.push([bar(s * 0.034, 0, 0, 0.032, 0.022, 0.025), ...K], [bar(s * 0.034, 0, 0.03, 0.075, 0.019), ...G], [bar(s * 0.05, 0, 0.066, 0.126, 0.034, 0.037), ...K], [bar(s * 0.062, 0, 0.12, 0.2, 0.037, 0.047), ...K],
    [bar(s * 0.062, 0, 0.196, 0.214, 0.051), ...G], [bar(s * 0.062, 0, 0.2, 0.218, 0.042), '#a9dcf4', '#4f93c0'], [tBead(s * 0.062 + 0.014, 0.014, 0.218, 0.009, 0.009, 0.003), '#ffffff', '#d6ecf6']);
  return tinted(parts);
})();

// An old cannon, its muzzle to +z, the axle of its wheels over 0, 0: the iron barrel with its rings, its swelling muzzle and the knob behind (it lies along a line through
// 0, 1, 0.4 that rises by 0.12 to the front), the wooden carriage running back to the ground, and two wheels with their spokes
const CANNON = (() => {
  const I = ['#454a51', '#1f2226'], W = ['#8a5f38', '#4f3218'], D = ['#6a4526', '#3a2412'], lay = (g) => g.rotateX(Math.PI / 2 - 0.12).translate(0, 1.0, 0.4);
  const parts = [
    [lay(turn([[0, -1.33], [0.06, -1.31], [0.078, -1.25], [0.045, -1.19], [0.11, -1.16], [0.225, -1.12], [0.24, -1.0], [0.215, -0.98], [0.21, -0.45], [0.228, -0.43], [0.228, -0.37], [0.2, -0.35], [0.185, 0.3], [0.202, 0.32], [0.202, 0.38], [0.175, 0.4], [0.155, 0.9], [0.19, 0.98], [0.2, 1.04], [0.185, 1.08], [0.1, 1.08], [0.1, 0.9], [0, 0.9]], 14)), ...I],
    [lay(tRod(0, 0.99, 0, 0.097, 0.16)), '#121315', '#050505'], [lay(tRod(0, -0.1, 0, 0.05, 0.64, 0, 0, Math.PI / 2)), ...I],
    ...[-0.3, 0.3].map((x) => [plate([[0.62, 0.66], [0.56, 0.955], [0.06, 0.955], [-0.5, 0.74], [-1.62, 0.16], [-1.72, 0.02], [-1.5, 0.02], [-0.45, 0.46], [0.3, 0.5]]).scale(1, 1, 0.09).rotateY(-Math.PI / 2).translate(x, 0, 0), ...W]),
    [tBox(0, 0.62, 0.28, 0.52, 0.12, 0.3), ...D], [tBox(0, 0.12, -1.52, 0.52, 0.1, 0.2, 0, -0.45), ...D], [tRod(0, 0.6, 0, 0.05, 1.42, 0, 0, Math.PI / 2), ...I],
  ];
  for (const x of [-0.6, 0.6]) {
    parts.push([new THREE.TorusGeometry(0.55, 0.052, 6, 20).rotateY(Math.PI / 2).translate(x, 0.6, 0), ...W], [tRod(x, 0.6, 0, 0.1, 0.18, 0, 0, Math.PI / 2), ...D], [tRod(x, 0.6, 0, 0.05, 0.24, 0, 0, Math.PI / 2), ...I]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; parts.push([put(BOX, x, 0.6 + Math.cos(a) * 0.31, Math.sin(a) * 0.31, [0.05, 0.46, 0.05], 0, a), ...W]); }
  }
  return tinted(parts);
})();

// Sawn planks laid up to dry, 2.9 long (along x): two bearers on the ground, five layers of three with laths between them, their ends uneven and pale where the saw
// went through, one plank lying askew on top and one on the ground before the stack (to +z)
const PLANKS = (() => {
  const W = [['#cfa468', '#8f6a38'], ['#c0925a', '#84602f'], ['#d9b47c', '#9a7644']], E = ['#f0dcb0', '#bfa06c'], K = ['#8f6a40', '#5a4024'], parts = [];
  const board = (len, i) => [[tBox(0, 0, 0, len, 0.06, 0.37), ...W[i % 3]], ...[-1, 1].map((s) => [tBox(s * (len / 2 + 0.002), 0, 0, 0.006, 0.052, 0.36), ...E])];
  for (const x of [-0.95, 0.95]) parts.push([tBox(x, 0.06, 0, 0.12, 0.12, 1.3), ...K]);
  for (let l = 0; l < 5; l++) {
    const y = 0.15 + l * 0.1;
    for (let c = 0; c < 3; c++) { const i = l * 3 + c; parts.push(...move(board(2.7 + 0.2 * rnd(i, 1), i), (rnd(i, 2) - 0.5) * 0.16, y, (c - 1) * 0.42 + (rnd(i, 3) - 0.5) * 0.03, 1, (rnd(i, 4) - 0.5) * 0.03)); }
    if (l < 4) for (const x of [-0.8, 0.1, 0.85]) parts.push([tBox(x, y + 0.05, 0, 0.05, 0.04, 1.28), ...K]);
  }
  parts.push(...move(board(2.5, 2), 0.1, 0.64, 0.05, 1, 0.42), ...move(board(2.6, 0), -0.25, 0.03, 1.12, 1, -0.2));
  return tinted(parts);
})();

// A king's crown of gold, pressed flat against a wall (1.7 wide, 0.84 deep, its front to +z): the band with its rims and jewels, lilies standing on it and pearls between them, a lining of red velvet inside
const CROWN = (() => {
  const G = ['#f2c230', '#b88a14'], H = ['#ffdc62', '#cfa024'], P = ['#fff6e0', '#d0c4a0'], at = (deg, k = 1) => { const a = deg * Math.PI / 180; return [0.85 * k * Math.sin(a), 0.42 * k * Math.cos(a), Math.atan2(Math.sin(a) / 0.85, Math.cos(a) / 0.42)]; };
  const lily = new THREE.ExtrudeGeometry(FLEUR, { depth: 0.05, bevelEnabled: false }).translate(0, 0.5, -0.025).scale(0.42, 0.54, 1), parts = [
    [turn([[1, 0], [1.03, 0.02], [1.03, 0.07], [1, 0.09], [1, 0.29], [1.03, 0.31], [1.03, 0.36], [1, 0.38], [0.93, 0.38], [0.93, 0]], 24).scale(0.85, 1, 0.42), ...G],
    [tBall(0, 0.355, 0, 0.8, 0.06, 0.385), '#b5263a', '#741425'],
  ];
  for (const [i, d] of [-66, -33, 0, 33, 66].entries()) { const [x, z, ry] = at(d); parts.push([put(lily, x, 0.37, z, 1, ry), ...H]); const [jx, jz] = at(d, 1.03); parts.push([tBead(jx, 0.19, jz, 0.075, 0.08, 0.045, ry), ...(i % 2 ? ['#2f6fc4', '#1b4484'] : ['#d8323c', '#8f1a22'])]); }
  for (const d of [-49.5, -16.5, 16.5, 49.5]) { const [x, z] = at(d); parts.push([stick([x, 0.36, z], [x, 0.5, z], 0.03, 5, 0.012), ...G], [tBall(x, 0.53, z, 0.05), ...P]); const [jx, jz, ry] = at(d, 1.03); parts.push([tBead(jx, 0.19, jz, 0.04, 0.04, 0.03, ry), ...P]); }
  return tinted(parts);
})();

// A hewn block of stone, w x h x d: every corner a little off, as the mason's chisel left it
const hewn = (w, h, d, i, k = 0.035) => {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position;
  for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), c = (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0) + i * 8; p.setXYZ(j, x + (rnd(c, 1) - 0.5) * 2 * k, y + (rnd(c, 2) - 0.5) * 2 * k * (y > 0 ? 1 : 0.15), z + (rnd(c, 3) - 0.5) * 2 * k); }
  g.computeVertexNormals(); return g;
};
// Blocks of stone as the masons stack them, a row of three, two on it and one on top, and one more lying beside them: [x, y, z, turned, w, h, d] of each (also for what the bird stands on)
const STONE_AT = [[-1.25, 0.32, 0, 0.02, 1.15, 0.64, 0.85], [0, 0.32, 0.02, -0.03, 1.17, 0.64, 0.86], [1.25, 0.32, -0.01, 0.03, 1.13, 0.64, 0.84], [-0.63, 0.97, 0, -0.04, 1.14, 0.66, 0.84], [0.63, 0.97, 0.01, 0.05, 1.16, 0.66, 0.85], [0.02, 1.62, 0, 0.08, 1.12, 0.64, 0.83], [2.35, 0.3, 0.75, 0.5, 1.05, 0.6, 0.8]];
const STONES = tinted([...STONE_AT.map(([x, y, z, ry, w, h, d], i) => [put(hewn(w, h, d, i), x, y, z, 1, ry), ...[['#c2bbab', '#8f887a'], ['#b0a999', '#817a6c'], ['#cdc6b6', '#989182']][i % 3]]), ...[[-2.1, 0.07, 0.5, 0.2, 0.13], [1.6, 0.06, 0.62, 0.16, 0.11], [-1.75, 0.05, 0.72, 0.11, 0.09]].map(([x, y, z, r, h], i) => [put(ICO0, x, y, z, [r, h, r * 0.8], i * 1.3), '#b0a999', '#817a6c'])]);

// A leaf of clover, 1 across: three hearts round the top of a thin stalk (at 0, 0), each with its pale mark, lifted a little off the ground
const CLOVER = (() => {
  const flat = (pts, y) => new THREE.ShapeGeometry(outline(pts)).rotateX(-Math.PI / 2).translate(0, y, 0).rotateX(0.3), parts = [[stick([0, -0.22, 0], [0, 0, 0], 0.022), '#4f9a40', '#2f6a28']];
  for (let i = 0; i < 3; i++) parts.push(
    [flat([[0, 0.01], [0.16, 0.2], [0.24, 0.36], [0.22, 0.47], [0.13, 0.52], [0.04, 0.49], [0, 0.43], [-0.04, 0.49], [-0.13, 0.52], [-0.22, 0.47], [-0.24, 0.36], [-0.16, 0.2]], 0).rotateY(i * 2.094), '#3f9c3a', '#236b22'],
    [flat([[-0.17, 0.29], [0, 0.18], [0.17, 0.29], [0.17, 0.35], [0, 0.25], [-0.17, 0.35]], 0.006).rotateY(i * 2.094), '#b4e092', '#6fae58']);
  return tinted(parts);
})();

// A bud, 1.2 high round 0, 0, 0: the flower still folded, three of its petals lapping over each other, held by five green leaves on a short stalk
const BUD_CORE = turn([[0, -0.5], [0.3, -0.34], [0.41, -0.05], [0.31, 0.3], [0.12, 0.56], [0, 0.68]], 9);
const BUD2 = (() => {
  const shell = (a) => new THREE.LatheGeometry([[0.02, -0.5], [0.33, -0.36], [0.45, -0.05], [0.38, 0.26], [0.2, 0.5], [0.04, 0.6]].map(([r, y]) => new THREE.Vector2(r, y)), 6, a, 2.5);
  return tinted([
    [BUD_CORE, '#f27fa8', '#b84a74'],
    [shell(0), '#f9a9c6', '#cf6a92'], [shell(2.094), '#fbbdd3', '#d67a9e'], [shell(4.189), '#f597b9', '#c45a84'],
    [mergeGeometries(tips(5, 0.2, 0.5, -0.52, 0.19, 0.52, 0.06)), '#5f9c48', '#3d7030'], [turn([[0, -0.6], [0.2, -0.56], [0.27, -0.44], [0.2, -0.38]], 8), '#5f9c48', '#3d7030'], [tRod(0, -0.72, 0, 0.06, 0.28), '#5f8a3e', '#3d6628'],
  ]);
})();

// Flour: a bin of planks, 1.5 x 0.72 x 0.9, open on top, and the flour that fills it, heaped up in the middle. Then what belongs to the open sack beside it (the sack stands
// at 0, 0, its mouth 0.7 up, its front to +z): the heap in its mouth and flour spilled on the ground before it; and, apart, the wooden scoop that stands in the heap
// with the ear of wheat that is printed on the sack
const WHITE = ['#f6f9ff', '#8fa3c8'], OAK = ['#8c633c', '#6e4c2c'], OAK_D = ['#6e4c2c', '#4a3018'];
const BIN = tinted([...[-1, 1].map((s) => [tBox(0, 0.36, s * 0.425, 1.5, 0.72, 0.05), ...OAK]), ...[-1, 1].map((s) => [tBox(s * 0.725, 0.36, 0, 0.05, 0.72, 0.8), ...OAK]), [tBox(0, 0.3, 0, 1.4, 0.05, 0.8), ...OAK_D], ...[-0.5, 0.5].map((x) => [tBox(x, 0.36, 0.46, 0.09, 0.7, 0.025), ...OAK_D])]);
const FLOUR_BIN = tinted([[tBox(0, 0.645, 0, 1.4, 0.04, 0.8), ...WHITE], [turn([[0.66, 0], [0.6, 0.02], [0.42, 0.09], [0.25, 0.2], [0.1, 0.285], [0, 0.3]], 14).scale(1, 1, 0.56).translate(0.08, 0.66, 0), ...WHITE], [turn([[0.3, 0], [0.2, 0.05], [0.08, 0.12], [0, 0.13]], 10).translate(-0.42, 0.66, 0.08), ...WHITE]]);
const FLOUR_SACK = tinted([
  [turn([[0.34, 0], [0.26, 0.07], [0.12, 0.16], [0, 0.19]], 12).translate(0, 0.66, 0), ...WHITE],
  [turn([[0.36, 0], [0.26, 0.012], [0.11, 0.055], [0, 0.075]], 12).scale(1, 1, 0.72).translate(-0.34, 0.004, 0.66), ...WHITE],
  ...[[-0.78, 0.72, 0.05], [-0.66, 0.4, 0.035], [0.0, 0.92, 0.04], [-0.44, 0.98, 0.03], [-0.84, 0.52, 0.025], [0.2, 0.74, 0.03]].map(([x, z, r]) => [tBead(x, 0.006, z, r, 0.008, r * 0.8), ...WHITE]),
]);
const scoopAt = (k) => new THREE.Vector3(0, 0.72, 0.04).addScaledVector(new THREE.Vector3(0.55, 0.62, 0.45).normalize(), k).toArray();      // (the scoop stands in the sack's flour, its handle up and to the front: a point k along it)
const SCOOP = (() => {
  const at = scoopAt, W = ['#d2a566', '#8a6230'], K = ['#7a5226', '#4f3214'];
  return tinted([
    [stick(at(0), at(0.24), 0.075, 10, 0.075, false), ...W], [stick(at(0.24), at(0.43), 0.021, 8, 0.021, false), ...W], [put(BALL, ...at(0.45), 0.032), ...W],
    ...move([[tBox(0, 0.15, 0, 0.012, 0.3, 0.004), ...K], ...[0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((q) => [tBead(q * 0.03, 0.17 + i * 0.045, 0, 0.022, 0.042, 0.004, 0, 0, -q * 0.5), ...K])), [tBead(0, 0.4, 0, 0.02, 0.042, 0.004), ...K]], 0, 0.16, 0.428, 1, 0, -0.05),
  ]);
})();
// A lily pad, round, with the cut that runs in to its stalk
const PAD = new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, 0.26, Math.PI * 2 - 0.52);
// An oar, 3.3 long, lying along x: the grip across its end, the round shaft with its leather collar, and the flat blade, which widens to its end and has a rib down its middle
const OAR = (() => {
  const blade = new THREE.ExtrudeGeometry(outline([[0, -0.045], [0.25, -0.1], [0.62, -0.15], [0.8, -0.135], [0.86, 0], [0.8, 0.135], [0.62, 0.15], [0.25, 0.1], [0, 0.045]]), { depth: 0.036, bevelEnabled: false }).rotateX(Math.PI / 2).translate(1.0, 0.018, 0);
  return tinted([[stick([-1.4, 0, 0], [1.05, 0, 0], 0.036, 8, 0.045), '#c99b5e', '#8c6638'], [tRod(-1.42, 0, 0, 0.03, 0.26, 0, Math.PI / 2), '#b88648', '#7a5226'], [tRod(-0.35, 0, 0, 0.053, 0.3, 0, 0, Math.PI / 2), '#6a4526', '#3a2412'], [blade, '#d9b074', '#99703c'], [tBox(1.4, 0.022, 0, 0.82, 0.012, 0.03), '#b88648', '#7a5226']]);
})();

// A mill's water wheel, 2.2 across, turning round z: two rims with their spokes, the boards between them that the stream pushes, the hub, and the axle that runs into the mill (to z * side)
const WATERWHEEL = (side) => {
  const R = ['#6e4a2a', '#4f331b'], S = ['#7d5634', '#593b21'], P = ['#9a7044', '#6a4a26'], parts = [[tRod(0, 0, 0, 0.15, 0.5, 0, Math.PI / 2), '#4a311c', '#332011'], [tRod(0, 0, side * 0.5, 0.1, 0.9, 0, Math.PI / 2), '#4a311c', '#332011']];
  for (const z of [-0.16, 0.16]) { parts.push([new THREE.TorusGeometry(0.93, 0.065, 6, 18).translate(0, 0, z), ...R]); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; parts.push([put(BOX, Math.cos(a) * 0.5, Math.sin(a) * 0.5, z, [0.9, 0.085, 0.07], 0, 0, a), ...S]); } }
  for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * Math.PI * 2; parts.push([put(BOX, Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0, [0.32, 0.035, 0.46], 0, 0, a), ...P]); }
  return tinted(parts);
};
// A stone arch, 1 wide (z), round 0, 0: eleven wedge-shaped stones from one foot to the other, the keystone in the middle a little bigger
const ARCH = (() => {
  const C = [['#e6dcc8', '#bfb39b'], ['#d8cdb6', '#b0a48c'], ['#efe6d4', '#c9bea6']], N = 11, pt = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  return tinted(Array.from({ length: N }, (_, i) => { const a0 = i / N * Math.PI + 0.012, a1 = (i + 1) / N * Math.PI - 0.012, am = (a0 + a1) / 2, r0 = 1.62, r1 = i === 5 ? 2.84 : 2.7 + 0.03 * Math.sin(i * 2.3); return [plate([pt(r0, a0), pt(r1, a0), pt(r1 + 0.012, am), pt(r1, a1), pt(r0, a1), pt(r0 - 0.008, am)]).scale(1, 1, i === 5 ? 1.06 : 1), ...C[i % 3]]; }));
})();
// Juice (as the lemonade of things.js, but of oranges): a glass jug, 0.51 high, its handle to +x, slices of orange behind the glass; a glass of it with a straw and a slice on its rim;
// and an orange with half an orange, its cut face up and to the front (-z)
const OJ = ['#f7a01e', '#c96f0a'], RIND = ['#f08a1c', '#b85e0a'], GLS = ['#e4f3f8', '#94c5d8'];
const owheel = (r, t = r * 0.2) => [[tRod(0, 0, 0, r, t), ...RIND], [tRod(0, 0, 0, r * 0.84, t * 1.25), '#ffc65c', '#e09a2a'], ...[0, 1, 2, 3].map((i) => [tBox(0, 0, 0, r * 1.62, t * 1.4, r * 0.07, i * Math.PI / 4), '#ffe6a8', '#e8b85a']), [tRod(0, 0, 0, r * 0.13, t * 1.45), '#ffe6a8', '#e8b85a']];
const JUICE_JUG = tinted([
  [turn([[0, 0], [0.125, 0], [0.16, 0.04], [0.175, 0.21], [0.155, 0.35], [0.137, 0.41]]), ...OJ],
  [turn([[0.137, 0.41], [0.135, 0.46], [0.158, 0.51], [0.145, 0.51], [0.125, 0.46], [0.125, 0.425]]), ...GLS],
  [tRod(0, 0.42, 0, 0.125, 0.014), ...OJ],
  [new THREE.TorusGeometry(0.112, 0.021, 6, 10, Math.PI).rotateZ(-Math.PI / 2).translate(0.15, 0.26, 0), ...GLS],
  [tBox(-0.16, 0.494, 0, 0.075, 0.035, 0.085, 0, 0, 0.45), ...GLS],
  ...[[-0.8, 0.14], [0.15, 0.25], [1.05, 0.12]].flatMap(([a, y]) => move(owheel(0.062, 0.015), Math.sin(a) * 0.181, y, Math.cos(a) * 0.181, 1, a, Math.PI / 2)),
]);
const JUICE_GLASS = tinted([
  [turn([[0, 0], [0.058, 0], [0.067, 0.12], [0.074, 0.2]]), ...OJ], [turn([[0.074, 0.2], [0.079, 0.27], [0.07, 0.27], [0.067, 0.207]]), ...GLS], [tRod(0, 0.203, 0, 0.067, 0.012), ...OJ],
  [tRod(0.02, 0.24, 0, 0.009, 0.32, 0, 0, -0.22), '#e4503c', '#a43024'], ...move(owheel(0.05, 0.013), -0.079, 0.274, 0, 1, 0, Math.PI / 2),
]);
const ORANGES = tinted([
  [tBall(-0.09, 0.075, 0.02, 0.075), '#f4921e', '#b85e0a'], [tBead(-0.09, 0.149, 0.02, 0.012, 0.006, 0.012), '#5a8a3a', '#3a6226'],
  ...move([[new THREE.SphereGeometry(0.075, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#f4921e', '#b85e0a'], ...move(owheel(0.071, 0.008), 0, 0.001, 0)], 0.09, 0.07, -0.03, 1, 0.3, -0.85),
]);

// A reed of the lake shore (a bulrush), h high: the stalk, its brown velvet head with a thin spike over it, and three long leaves from its foot
const reed = (h, i) => tinted([
  [stick([0, 0, 0], [0, h - 0.4, 0], 0.03, 6, 0.02), '#69994a', '#4c7534'], [stick([0, h - 0.08, 0], [0, h + 0.16, 0], 0.012, 5, 0.004), '#8a9a4a', '#5c6a2c'],
  [turn([[0, -0.2], [0.05, -0.18], [0.072, -0.12], [0.075, 0.1], [0.06, 0.17], [0, 0.2]], 8).translate(0, h - 0.24, 0), '#6e482b', '#43280f'],
  [mergeGeometries([0, 1, 2].map((k) => SPIKE.clone().scale(0.05, h * (0.62 + 0.12 * k), 0.012).translate(0, h * (0.31 + 0.06 * k), 0).rotateX(0.16 + 0.07 * k).translate(0, 0, 0.02).rotateY(i * 1.3 + k * 2.2))), '#7cb056', '#4c7a34'],
]);
// A dandelion's head, 0.4 across (on the top of its stalk, at 0, 0, 0): a full yellow tuft of narrow petals over a green cup; the white ball of seeds that it turns into; and the
// toothed leaves that lie in a ring round its foot (each 0.34 long)
const DANDY = tinted([[mergeGeometries([...tips(16, 0.03, 1.35, 0, 0.035, 0.19, 0.02), ...tips(12, 0.02, 0.95, 0.015, 0.035, 0.16, 0.02, 0.2)]), '#ffd22b', '#dba514'], [mergeGeometries(tips(8, 0.01, 0.45, 0.02, 0.035, 0.11, 0.02, 0.4)), '#ffb300', '#c98a08'], [turn([[0, -0.05], [0.04, -0.04], [0.065, 0], [0.05, 0.012]], 8), '#5a9440', '#40702c']]);
const CLOCK = (() => { const seeds = []; for (let i = 0; i < 46; i++) { const up = 1 - (2 * i + 1) / 46, a = i * 2.39996, w = Math.sqrt(1 - up * up); seeds.push(stick([0, 0.1, 0], [Math.cos(a) * w * 0.17, 0.1 + up * 0.17, Math.sin(a) * w * 0.17], 0.004, 3, 0.011)); } return tinted([[tBall(0, 0.1, 0, 0.115), '#ffffff', '#c3ced8'], [mergeGeometries(seeds), '#ffffff', '#aebbc8'], [turn([[0, -0.03], [0.03, -0.02], [0.04, 0.01]], 6), '#5a9440', '#40702c']]); })();
const DANDY_LEAVES = (() => {
  const half = [[0.012, 0], [0.02, 0.05], [0.06, 0.075], [0.03, 0.1], [0.075, 0.145], [0.036, 0.17], [0.085, 0.225], [0.04, 0.25], [0.06, 0.29], [0, 0.34]], leaf = new THREE.ShapeGeometry(outline([...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])])).rotateX(-Math.PI / 2).rotateX(0.16);
  return tinted([[mergeGeometries([0, 1, 2, 3, 4].map((k) => leaf.clone().translate(0, 0.01, -0.02).rotateY(k * 1.257 + 0.3))), '#5f9f4c', '#3b7031']]);
})();

// A spring (0, 0 is the middle of its pool, the rock it comes out of stands behind, at -z). What is solid: the clear pool and the rough stones round it, open to the front,
// where the water runs off. And what is not: the water that shoots out of the rock and falls in a widening jet, foam and rings where it lands, the little stream that leaves
// the pool, and cushions of moss on the rock beside the water
const SPRING_BED = (() => {
  const G = [['#a3a096', '#75736a'], ['#8f8c82', '#666459'], ['#b3b0a5', '#82807a']], parts = [[put(CYL16, 0, 0.14, 0, [1.5, 0.28, 1.2]), '#56c2cf', '#3899a8']];
  for (let i = 0; i < 13; i++) { const a = -0.55 + i / 12 * (Math.PI + 1.1), k = 0.2 + 0.13 * rnd(i, 11); if (i !== 6) parts.push([put(i % 2 ? DODE : ICO0, Math.cos(a) * 1.6, 0.06 + k * 0.45, Math.sin(a) * 1.3, [k * 1.25, k, k * 1.05], i * 1.9, 0.3 * rnd(i, 12)), ...G[i % 3]]); }
  return tinted(parts);
})();
const SPRING = (() => {
  const parts = [[small.hose([[0, 1.2, -1.5, 0.12], [0, 1.3, -1.0, 0.14], [0, 1.18, -0.66, 0.16], [0, 0.78, -0.42, 0.19], [0, 0.3, -0.32, 0.23]], { n: 8, m: 3, wide: 1.5 }), '#bdeef8', '#58b6d6'], [tBead(0, 0.012, 1.5, 0.3, 0.014, 0.62), '#7fd3de', '#3899a8']];
  for (const [x, z, r] of [[0, -0.3, 0.26], [-0.24, -0.2, 0.17], [0.25, -0.22, 0.16], [0.04, -0.06, 0.14]]) parts.push([tBead(x, 0.3, z, r, r * 0.42, r * 0.85), '#ffffff', '#bfe6f0']);
  for (const [R, t] of [[0.62, 0.016], [0.9, 0.012]]) parts.push([new THREE.TorusGeometry(R, t, 4, 22, Math.PI * 1.25).rotateX(Math.PI / 2).rotateY(Math.PI * 1.125).scale(1, 1, 0.78).translate(0, 0.285, -0.2), '#f2fdff', '#a9dcea']);
  for (const [x, y, z, r] of [[-0.62, 1.5, -1.2, 0.36], [0.66, 1.36, -1.16, 0.32], [-0.2, 1.96, -1.5, 0.3], [0.9, 0.7, -0.98, 0.26], [-1.0, 0.8, -1.0, 0.28]]) parts.push([tBead(x, y, z, r, r * 0.5, r * 0.8), '#74a14e', '#4a7232']);
  return mergeGeometries([SPRING_BED, tinted(parts)]);
})();

// Steep Bosnian hipped/pyramid roof geometry (Jajce traditional dark-shingle houses)
function hipRoofGeo(w, d, h) {
  const g = new THREE.ConeGeometry(1, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.72, 1, d * 0.72);
  g.translate(0, h / 2, 0);
  return g;
}

// Helper for dynamic animated meshes sharing the watercolour/sketch shader
function dynMesh(geo, tagName, col, bleed, parent, x = 0, y = 0, z = 0, s = 1, hull = 1.4) {
  const seed = parent ? parent.getWorldPosition(new THREE.Vector3()).toArray() : [0, 0, 0];      // (where it is in the town, also inside a group that is itself in a group: from there its colour spreads)
  const g = paintGeo(geo, { col, bleed: bleed || col, seed, radius: 12, dur: 2.8, hatch: 0.45 });
  const m = new THREE.Mesh(g, washMat(tagName));
  m.position.set(x, y, z);
  if (Array.isArray(s)) m.scale.set(...s);
  else m.scale.setScalar(s);
  if (hull) addHull(m, hull);
  if (parent) parent.add(m);
  return m;
}
export function jajceGroundY(x, z) {
  // Lower Vrbas canyon & plunge pool
  if (x >= 8 && x <= 34 && z >= -115 && z <= 115) return 0;
  if (x >= -10 && x <= 14 && z >= -14 && z <= 14) return 0;
  // Upper Pliva stream & Pliva Lake
  if (x < -10 && x >= -78 && z >= -10 && z <= 10) return x > -35 ? WATER_UPPER : WATER_LAKE;
  if (x < -78 && x >= -132 && z >= -36 && z <= 36) return WATER_LAKE;
  // Royal Fortress hilltop (Tvrđava)
  if (Math.hypot((x + 6) / 22, (z + 88) / 18) < 1.05) return 32.0;
  // Mid-hill terrace (St. Luke's, Medvjed-kula, Catacombs)
  if (z < -44 && z >= -74 && x >= -62 && x <= 20) return 22.0;
  // East bank viewpoint & picnic park
  if (x > 34 && x <= 78 && z >= -58 && z <= 68) return VIEW_Y;
  if (x > 78) return VIEW_Y + Math.min(44, (x - 78) * 0.55);
  // West/NW Old Town plateau & SW spring meadow
  if (x <= 8) return PLATEAU_Y;
  return VIEW_Y;
}

export function buildJajceWorld(scene) {
  const b = new Builder(), R = rng(317);
  const pick = (a) => a[Math.floor(R() * a.length)], rr = (lo, hi) => lo + R() * (hi - lo);
  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);
  const slab = (x0, x1, z0, z1, o, y = VIEW_Y + 0.04, h = 0.08) => box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, o);
  // pieces that a redrawn thing no longer needs: every piece after it keeps its number, and with it its hair's breadth (see Builder.add)
  const skip = (n) => { b.nAdd += n; };
  // what the bird stands on or bumps into where a redrawn thing is: an invisible shape with the flags of the piece it stands for
  const ghost = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.block(geo, mat4(x, y, z, ry, rx, rz, s), { orb: o.orb, wall: o.wall, tag: o.tag, obj: b.cur && b.cur.id });

  // Bright, fresh spring morning light for Jajce (per page load, never affects Mostar/Sarajevo)
  shared.uSunDir.value.copy(SUN_JAJCE);
  shared.uWaterDir.value.set(0, -1); // Vrbas flows north (-z)
  shared.uSunShadow.value.set(0.56, 0.64, 0.78);
  shared.uSunGlow.value.set(1.0, 0.92, 0.68);
  shared.uSunTint.value.set(1.04, 1.03, 0.96);
  shared.uSkyGlow.value.set(0.84, 0.95, 1.0);

  const orbs = [], clouds = [], people = [], animals = [], smoke = [], petalEmitters = [];
  const wheels = [], swans = [], butterflies = [], bees = [], swallows = [];

  const orb = (id, focus, size, tags, shot, top, extra = {}) => orbs.push({
    id, focus: V(...focus), size, tags, shot,
    at: V(focus[0], top + S.orb.hoverHeight, focus[2]), stage: 1, ...extra,
  });

  // Spring palettes
  const LIME = ['#f5f1e6', '#e6e0d0'];
  const SHINGLE = ['#4c4640', '#38332e'];
  const WOOD_DARK = ['#5c3e28', '#422c1b'];
  const WOOD_WARM = ['#8c633c', '#6e4c2c'];
  const STONE_WARM = ['#d4cab4', '#b4a890'];
  const STONE_GREY = ['#b8b4aa', '#949086'];
  const GRASS_SPRING = ['#6ea84f', '#52873a'];
  const GRASS_LUSH = ['#5d9c44', '#437a30'];
  const PINK_BLOSSOM = [['#f7c4d6', '#e298b2'], ['#fbd5e2', '#e8abc0'], ['#f4b5cb', '#d988a5']];
  const WHITE_BLOSSOM = [['#faf6f2', '#e3dcd4'], ['#fff9f5', '#eae2da']];

  // ==================== 1. SKY, SUN & SPRING CLOUDS ====================
  tag('sky').side = THREE.BackSide; tag('sky').mode = 'one'; tag('sky').radius = 1300; tag('sky').dur = 6;
  tag('sun').mode = 'one'; tag('sun').radius = 65; tag('sun').dur = 2.5;
  A(new THREE.SphereGeometry(720, 32, 20), 0, 0, 0, { tag: 'sky', col: '#a8d8f0', bleed: '#68a8dc', pat: PAT.sky, hatch: 0, ink: false, solid: false });
  const sunPos = SUN_JAJCE.clone().multiplyScalar(520);
  const sunM = new THREE.Matrix4().lookAt(sunPos, V(0, 20, 0), V(0, 1, 0)).setPosition(sunPos);
  b.add(new THREE.CircleGeometry(28, 36).rotateY(Math.PI), sunM, { tag: 'sun', col: '#ffcf33', bleed: '#ffa928', hatch: 0, ink: false, solid: false });
  {
    const g = new THREE.Group(); g.position.copy(sunPos); g.lookAt(0, 20, 0);
    const inkM = new THREE.MeshBasicMaterial({ color: S.ink.color, side: THREE.DoubleSide });
    for (const r0 of [28, 29]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.7, 48), inkM); m.position.z = -0.5; g.add(m); }
    const strokes = RAYS.flatMap(([a, w, r0, r1]) => [-1, 1].map((s) => { const d = Math.atan2(r1 - r0, w), L = Math.hypot(r1 - r0, w) + 0.8; return new THREE.PlaneGeometry(0.7, L).rotateZ(s * (Math.PI / 2 - d)).translate(s * w / 2, (r0 + r1) / 2, 0).rotateZ(a); }));      // (the outline of its rays, each a pointed flame)
    const m = new THREE.Mesh(mergeGeometries(strokes), inkM); m.position.z = -0.5; g.add(m);
    scene.add(g);
  }
  const addCloud = (x, y, z, s) => {
    clouds.push({ c: V(x, y, z), r: 4.0 * s });
    const dr = -rr(14, 34);
    b.object(() => {
      for (const [ox, oy, oz, r] of [[-2.0, 0, 0, 1.4], [-0.5, 0.5, 0.2, 1.9], [1.0, 0.45, -0.2, 2.0], [2.3, 0, 0, 1.4], [0.2, -0.2, 0.5, 1.7]])
        A(PUFF, x + ox * s, y + oy * s, z + oz * s, { tag: 'hills', col: '#ffffff', bleed: '#e4edf4', hull: true, hatch: 0.3, solid: false, sway: dr }, 0, 0, 0, [r * s, 0.58 * r * s, r * s]);
    });
  };
  for (const [x, y, z, s] of [[-150, 106, -170, 8], [140, 110, -190, 9], [195, 98, 70, 7], [-195, 94, 90, 8], [-30, 116, -270, 10], [40, 100, 230, 8]])
    addCloud(x, y, z, s);

  // Paint wave tuning for large tags
  for (const t of ['kanjon', 'livada', 'zelena', 'tvrdjava', 'sedra', 'slap']) {
    tag(t).mode = 'one'; tag(t).radius = 120; tag(t).holdRest = 2.4;
  }
  for (const t of ['mlin', 'tresnja', 'sljiva', 'behar', 'vrba', 'trska', 'lokvanj', 'lala', 'maslacak', 'djetelina', 'cetiri', 'kamen']) {
    tag(t).waveDelay = 2.3;
  }

  // ==================== 2. TERRAIN, VRBAS CANYON, PLIVA LAKE & HILLS ====================
  const CANYON_M = { tag: 'kanjon', col: '#a89f8e', bleed: '#7a7162', hull: true };
  const CANYON_BG = { tag: 'canyon', col: '#b2aa9a', bleed: '#8c8474', pat: PAT.blocks, ps: 0.35 };
  const GREEN_M = { tag: 'zelena', col: GRASS_SPRING[0], bleed: GRASS_SPRING[1], pat: PAT.grass };
  const MEADOW_M = { tag: 'livada', col: '#78b852', bleed: '#5a943b', pat: PAT.grass };
  const TOWN_G = { tag: 'town', col: '#cfc9bc', bleed: '#b0aa9c', pat: PAT.cobble, ps: 0.6 };
  const HILL_BG = { tag: 'hills', col: '#699e4b', bleed: '#4e7d36', pat: PAT.grass };

  // Lower Vrbas river bed & emerald water surface (y = 0)
  box(48, 2, 540, 18, -1.6, 0, { tag: 'canyon', col: '#486e60', bleed: '#325246', ink: false });
  box(44, 0.1, 540, 19, -0.05, 0, { tag: 'canyon', col: '#3b9a84', bleed: '#287a68', pat: PAT.water, hatch: 0, water: true, ink: false });
  // Plunge pool under waterfall (x = -12..14, z = -14..14)
  box(26, 0.1, 28, 1, -0.05, 0, { tag: 'canyon', col: '#45ab95', bleed: '#2e8774', pat: PAT.water, hatch: 0, water: true, ink: false });

  // East bank terrace (viewpoint & picnic lawn, y = VIEW_Y = 4.0, x = 34..82, z = -65..72)
  box(48, 6, 138, 58, VIEW_Y - 3, 4, GREEN_M);
  // Stone embankment along Vrbas east edge (x = 34)
  box(2.2, 4.6, 138, 34.4, 1.9, 4, CANYON_BG);

  // Steep Vrbas canyon cliffs on east (x > 80) and south (z > 70) and north-east (z < -62) -> tagged 'kanjon'
  for (const [cx, cy, cz, sx, sy, sz] of [
    [94, 16, -24, 24, 26, 48], [98, 20, 26, 26, 34, 52], [90, 14, 72, 26, 22, 40],
    [54, 14, 86, 48, 22, 28], [56, 15, -78, 46, 24, 34], [92, 18, -72, 28, 30, 44],
    [3, 12, 54, 16, 22, 48], [2, 14, 90, 22, 26, 40],
  ]) {
    A(ROCK, cx, cy, cz, CANYON_M, 0, 0, 0, [sx * 1.12, sy, sz * 1.08]);
  }
  // Dramatic sloped canyon rock outcrops along the Vrbas gorge ('kanjon')
  for (const [rx, ry, rz, sx, sy, sz, rot] of [
    [80, 10, -8, 14, 14, 22, 0.15], [82, 12, 34, 16, 18, 24, -0.2],
    [8, 7, 26, 9, 14, 16, 0.25], [8, 8, -24, 9, 16, 16, -0.18],
  ]) {
    if (rx > 40) A(ROCK, rx + 1, ry, rz, CANYON_M, rot, 0, 0, [sx * 0.9, sy, sz * 0.9]); else A(DODE, rx, ry, rz, CANYON_M, rot, 0, 0, [sx * 0.55, sy * 0.55, sz * 0.55]);      // (on the meadow they stand on their whole foot)
  }
  // The rest of the gorge: rock under the edge of the meadow, the old town and the terrace above it, and on along the river, north and south, till the hills hide it
  const BANK = { tag: 'canyon', col: '#b2a997', bleed: '#857c6b', hull: true };
  for (const [x, y, z, w, h, d, r] of [
    [-7.4, 6.4, 27, 9.4, 15, 27, 0], [-7.6, 6.4, 54, 9.4, 15, 31, 2], [8.4, 6.4, -28, 5.4, 14.7, 38, 0], [1.4, 6.4, -10.7, 14.5, 14.7, 3.4, 2], [19.6, 10.7, -60, 7, 22.6, 37, 0],
    [20, 6.2, -132, 10, 15.2, 54, 2], [20, 6.2, -184, 10, 15.2, 56, 0], [20, 6.2, -236, 10, 15.2, 54, 2], [34, 12, -124, 9, 24.6, 62, 0], [34, 12, -184, 9, 24.6, 64, 2], [34, 12, -242, 9, 24.6, 60, 0],
    [-1, 10, 140, 18, 19, 66, 0], [-2, 9, 203, 18, 18, 66, 2], [33, 12, 128, 9, 24.6, 62, 2], [33, 12, 188, 9, 24.6, 64, 0], [33, 12, 244, 9, 24.6, 56, 2],
  ]) A(ROCK, x, y, z, BANK, r ? Math.PI : 0, 0, 0, [w, h, d]);

  // Upper Pliva river bed & emerald water (y = WATER_UPPER = 13.0)
  // Channel from Mlinčići (-78..-10, z = -10..10; above the weir at x = -36 the water lies higher: it is built with the weir, at the end) + wide Pliva Lake (-132..-78, z = -36..36)
  box(70, 13.5, 22, -45, 6.0, 0, { tag: 'canyon', col: '#56786a', bleed: '#3d5c50', ink: false });
  box(25.4, 0.1, 20.4, -22.7, WATER_UPPER - 0.05, 0, { tag: 'canyon', col: '#3ea38d', bleed: '#2a806d', pat: PAT.water, hatch: 0, water: true, ink: false });
  box(58, 13.5, 74, -104, 6.0, 0, { tag: 'canyon', col: '#4a6e62', bleed: '#35544a', ink: false });
  box(56, 0.1, 72, -104, WATER_LAKE - 0.05, 0, { tag: 'canyon', col: '#359482', bleed: '#237566', pat: PAT.water, hatch: 0, water: true, ink: false });

  // North-West Old Town plateau (y = PLATEAU_Y = 14.0, x = -78..8, z = -45..-10)
  box(86, 15, 36, -35, PLATEAU_Y - 7.5, -28, TOWN_G);
  // Grassy orchard edge on NW plateau
  box(54, 15, 36, -104, PLATEAU_Y - 7.5, -54, HILL_BG);

  // South-West Spring Meadow ('livada', y = PLATEAU_Y = 14.0, x = -112..-10, z = 10..66)
  box(68, 15, 56, -44, PLATEAU_Y - 7.5, 38, MEADOW_M);
  box(54, 15, 34, -104, PLATEAU_Y - 7.5, 53, MEADOW_M);

  // The land goes on to the hills all round and beyond, as far as the eye reaches (a hand lower than what lies on it)
  const FIELD = { ...HILL_BG, ink: false };
  for (const [x0, x1, z0, z1, top] of [[-750, -130.4, -750, 750, 13.9], [-131, -61, -750, -71.4, 13.9], [-77.6, -61, -75, -45.4, 13.9], [-62, 20, -750, -74.4, 13.9], [-131, -7, 65.4, 750, 13.9], [99, 750, -750, 750, 23.9], [31, 100, 97, 750, 23.4], [34, 100, -750, -91, 23.9], [35.5, 101, -93, 99, 3.86], [-8, 32, 262, 750, 13.8], [19, 35, -750, -262, 13.8], [-8, 32, -750, -262, 13.7]])      // (the last ones: the gorge ends behind the hills that hide it)
    box(x1 - x0, top + 1.2, z1 - z0, (x0 + x1) / 2, (top - 1.2) / 2, (z0 + z1) / 2, FIELD);

  // Mid-hill terrace (y = 22.0, x = -62..20, z = -74..-44) -> St. Luke's, Medvjed-kula, Catacombs
  box(82, 16, 32, -21, 14.0, -59, HILL_BG);
  // Retaining stone wall facing south toward Old Town
  box(82, 8.2, 1.4, -21, 18.0, -44.2, CANYON_BG);
  // Stone ramp / wide steps connecting Old Town (y=14) to Mid-hill (y=22) at x = -28
  for (let i = 0; i < 8; i++) {
    box(6.5, 1.1, 2.2, -28, 14.5 + i * 1.0, -42.5 - i * 1.1, { tag: 'town', col: '#c6bfb2', bleed: '#a49d90', pat: PAT.blocks, ps: 0.7 });
  }

  // Royal Fortress conical green hilltop (y = 32.0, centred at (-6, -88))
  A(new THREE.CylinderGeometry(1, 1.55, 1, 18), -6, 16.0, -88, { tag: 'hills', col: '#5c9442', bleed: '#42732d', pat: PAT.grass, hull: true }, 0, 0, 0, [24.5, 32, 20.5]);
  // Flat top grassy terrace for fortress courtyard at y = 32.0
  A(CYL16, -6, 31.6, -88, { tag: 'hills', col: '#74ab52', bleed: '#578a3b', pat: PAT.grass }, 0, 0, 0, [21, 0.8, 17]);

  // Distant green spring hills ringing the horizon ('hills')
  [
    [-216, 12.6, -66, 84, 112, 54], [-212, 12.6, 78, 80, 92, 46], [-142, 12.6, -172, 112, 92, 64], [-34, 12.6, -204, 108, 88, 78], [116, 22, -196, 104, 92, 56],
    [214, 22, -34, 108, 122, 48], [186, 22, 154, 112, 100, 42], [-78, 12.6, 186, 122, 92, 48], [26, -2, -300, 92, 66, 60], [18, -2, 304, 92, 66, 56],
  ].forEach(([hx, hy, hz, rx, rz, h], i) => A(HILL, hx, hy, hz, { tag: 'hills', col: i % 2 ? '#669c4e' : '#5c9145', bleed: '#407030', pat: PAT.grass, hull: true }, i % 2 ? Math.PI : 0, 0, 0, [rx, h, rz]));      // (the last two close the river's valley)
  for (let i = 0; i < 8; i++) R();      // (what is scattered below stays where it was)

  // ==================== 3. ZONE 1: PLIVA WATERFALL & VIEWPOINT (9 words) ====================
  // Travertine cliff ('sedra') at x = -10, z = -12..12, y = 0..13.5
  const SEDRA_M = { tag: 'sedra', col: '#c9be9e', bleed: '#968b6c', pool: 0.8, orb: 'sedra' };
  const SEDRA_MOSS = { tag: 'sedra', col: '#698f4d', bleed: '#4a6e34', hull: true };
  b.object(() => {
    // Stepped porous tufa ledges forming the curved amphitheatre cliff
    for (const [x, y, z, w, h, d] of [
      [-11.8, 6.4, 0, 4.2, 13.0, 24.0],
      [-9.5, 4.5, -10.5, 5.2, 9.2, 5.5],
      [-9.5, 4.5, 10.5, 5.2, 9.2, 5.5],
      [-7.4, 1.0, -9.9, 4.4, 2.6, 3.4],
      [-7.4, 1.0, 10.0, 4.4, 2.6, 3.4],
    ]) {
      if (d > 20) box(w, h, d, x, y, z, SEDRA_M); else A(ROCK, x, y, z, { ...SEDRA_M, hull: true }, z > 0 ? Math.PI : 0, 0, 0, [w * 1.1, h, d * 1.1]);
    }
    A(FALL, -10.75, -0.3, 0, { ...SEDRA_M, ink: false }, 0, 0, 0, [4.1, 13.15, 19.4]);      // (solid rock right behind the falling water: nobody can get lost in there)
    // Rounded mossy tufa cushions & overhangs
    for (const [mx, my, mz, rx, ry, rz] of [
      [-9.2, 12.6, -9.8, 2.2, 1.2, 2.6], [-9.2, 12.6, 9.8, 2.2, 1.2, 2.6],
      [-8.9, 9.4, -5.9, 1.3, 1.1, 0.9], [-8.7, 8.2, 5.8, 1.4, 1.2, 0.9],
      [-7.5, 4.4, -5.9, 1.3, 1.4, 0.95], [-7.3, 3.6, 5.8, 1.4, 1.3, 0.95],
    ]) {
      A(DODE, mx, my, mz, SEDRA_MOSS, 0, 0, 0, [rx, ry, rz]);
    }
  });

  // Pliva Waterfall ('slap') - STAGE 0 (FIRST WORD!)
  const SLAP_W = { tag: 'slap', col: '#e4f6f7', bleed: '#7cc6cc', pat: PAT.fall, hatch: 0.4, solid: false, hull: true, orb: 'slap' };
  const SLAP_F = { tag: 'slap', col: '#ffffff', bleed: '#bfe3e4', hull: true, hatch: 0, solid: false };
  b.object(() => {
    // A broad white sheet and a narrower one on either side, plunging from the edge at y = 13 down to y = 0
    for (const [cz, w, reach, x] of [[-0.1, 11.0, 4.2, -10.15], [-8.1, 3.5, 3.6, -10.1], [7.95, 3.5, 3.7, -10.1]]) A(FALL, x, 0, cz, SLAP_W, 0, 0, 0, [reach, 13.03, w]);
    // Churning white plunge-pool foam billow at y = 0.2..1.6
    for (let i = 0; i < 12; i++) {
      const fz = -9.2 + i * 1.66;
      A(ICO, -5.5 + Math.sin(i * 1.7) * 0.5, 0.3 + (i % 3) * 0.16, fz, SLAP_F, 0, 0, 0, [1.2 + (i % 2) * 0.3, 0.7, 1.45]);
    }
  });

  // Waterfall spray droplets ('kap'): they leap out of the foam at the foot of the fall and drop back into the pool
  b.object(() => {
    const KAP_M = { tag: 'kap', col: '#a9e2fb', bleed: '#4fa9da', hull: true, hatch: 0, solid: false, orb: 'kap' };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const t = (j + 0.6 + 0.5 * Math.sin(i * 2.3)) / 6.4, s = 0.15 + 0.07 * Math.sin(i * 3.1 + j * 1.9) + (i === 1 && j === 2 ? 0.12 : 0); A(DROP, -5.2 + t * (3.0 + i * 0.4), 0.3 + 4 * t * (1 - t) * (2.5 - (i % 2) * 0.8), 0.4 + i * 1.05 + 0.25 * Math.sin(j * 2.1 + i), KAP_M, 0, 0, (t - 0.5) * -1.1, [s, s * 1.75, s]); }
  });

  // Rainbow ('duga') arching across the waterfall mist! Nothing of it is seen before its word: then it grows from one foot to the other in its colours (jajce.js, update).
  // So it is built piece by piece along the arch, always all six bands together
  tag('duga').mode = 'one'; tag('duga').radius = 90; tag('duga').dur = 1.2; tag('duga').plain = true;      // (plain: drawn as it is built, band after band, for jajce.js lets it grow by showing more and more of its mesh)
  b.object(() => {
    const N = 28, BANDS = [['#eb5757', 8.8], ['#f2994a', 8.35], ['#f2c94c', 7.9], ['#6fcf97', 7.45], ['#56ccf2', 7.0], ['#9b51e0', 6.55]].map(([col, rad]) => [col, new THREE.TorusGeometry(rad, 0.24, 6, 1, Math.PI / N * 1.04)]);
    for (let i = 0; i < N; i++) for (const [col, geo] of BANDS) A(geo, 0.5, -0.15, 0.4, { tag: 'duga', col, bleed: col, hatch: 0, ink: false, solid: false, orb: 'duga' }, Math.PI / 2 - 0.18, 0, i * Math.PI / N);
  });

  // East-bank viewing platform (wooden deck jutting over Vrbas at x = 31..39, z = -7..7, y = VIEW_Y)
  box(8.5, 0.35, 14.0, 35.0, VIEW_Y + 0.12, 0, { tag: 'props', col: WOOD_WARM[0], bleed: WOOD_WARM[1], pat: PAT.planks, ps: 3 });
  // Railing along the waterfall-facing edge
  b.object(() => {      // (posts and two bars, so that one sees the fall through it; what stops the bird is a plain board)
    const RL = { tag: 'props', col: WOOD_DARK[0], bleed: WOOD_DARK[1], wall: true }, y = VIEW_Y + 0.3;
    for (const s of [-6.8, 6.8]) { for (const u of [0.5, 0.95]) box(8.2, 0.09, 0.1, 35.0, y + u, s, RL); for (const x of [30.95, 33.6, 36.3, 39.0]) box(0.14, 1.05, 0.14, x, y + 0.5, s, RL); b.block(BOX, mat4(35, y + 0.4, s, 0, 0, 0, [8.2, 0.9, 0.1]), { wall: true }); }
    for (const u of [0.5, 0.95]) box(0.1, 0.09, 13.6, 30.88, y + u, 0, RL);
    for (const z of [-5.0, -3.0, -1.0, 1.0, 3.0, 5.0]) box(0.12, 1.0, 0.12, 30.88, y + 0.5, z, RL);
    b.block(BOX, mat4(30.88, y + 0.4, 0, 0, 0, 0, [0.1, 0.9, 13.6]), { wall: true });
  });

  // Gazebo / pavilion ('sjenica') on the viewpoint park at (43, VIEW_Y, -9)
  b.object(() => {
    const SJ = { tag: 'sjenica', orb: 'sjenica', pool: 0.7 };
    A(CYL, 43, VIEW_Y + 0.22, -9, { ...SJ, col: STONE_GREY[0], bleed: STONE_GREY[1], pat: PAT.blocks, ps: 0.7 }, Math.PI / 8, 0, 0, [3.2, 0.44, 3.2]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      A(CYL, 43 + Math.cos(a) * 2.55, VIEW_Y + 1.85, -9 + Math.sin(a) * 2.55, { ...SJ, col: WOOD_DARK[0], bleed: WOOD_DARK[1], wall: true }, 0, 0, 0, [0.12, 3.0, 0.12]);
    }
    // Conical shingle roof
    A(CONE8, 43, VIEW_Y + 4.35, -9, { ...SJ, col: '#9e4c30', bleed: '#7a3720', pat: PAT.roof }, Math.PI / 8, 0, 0, [3.6, 2.2, 3.6]);
    // Bench inside gazebo
    box(2.0, 0.45, 0.55, 43, VIEW_Y + 0.68, -9, { ...SJ, col: WOOD_WARM[0], bleed: WOOD_WARM[1] });
  });

  // Tulip flowerbed ('lala') at (39.5, VIEW_Y, 8.5)
  b.object(() => {
    box(4.8, 0.24, 2.8, 39.5, VIEW_Y + 0.12, 8.5, { tag: 'props', col: '#69503b', bleed: '#4d3a2a' });
    const TCOLS = [['#e03e3e', '#b02828'], ['#f2b82e', '#c99018'], ['#e85b8a', '#ba3b66']];
    for (let i = 0; i < 15; i++) {
      const tx = 37.6 + (i % 5) * 0.95 + (R() - 0.5) * 0.18;
      const tz = 7.6 + Math.floor(i / 5) * 0.85 + (R() - 0.5) * 0.18;
      const [c1, c2] = TCOLS[i % TCOLS.length];
      A(CYL, tx, VIEW_Y + 0.48, tz, { tag: 'lala', col: '#4a8a3e', bleed: '#34692b', solid: false }, 0, 0, 0, [0.035, 0.46, 0.035]);
      A(TULIP, tx, VIEW_Y + 0.86, tz, { tag: 'lala', col: c1, bleed: c2, hull: true, solid: false, orb: 'lala' }, i * 0.7, 0, 0, [0.3, 0.36, 0.3]);
      A(BLADES, tx, VIEW_Y + 0.23, tz, { tag: 'lala', col: '#5f9f4c', bleed: '#3b7031', solid: false }, i * 1.9);
    }
  });

  // Dandelions ('maslacak') patch on the viewpoint lawn at (45, VIEW_Y, 4.0)
  const DANDELIONS = [];
  b.object(() => {
    for (let i = 0; i < 14; i++) {
      const mx = 43.2 + (i % 4) * 1.15 + (R() - 0.5) * 0.4;
      const mz = 2.4 + Math.floor(i / 4) * 1.05 + (R() - 0.5) * 0.4;
      A(CYL, mx, VIEW_Y + 0.24, mz, { tag: 'maslacak', col: '#5a9440', bleed: '#40702c', solid: false }, 0, 0, 0, [0.025, 0.36, 0.025]);
      A(i % 6 === 2 ? CLOCK : DANDY, mx, VIEW_Y + 0.42, mz, { tag: 'maslacak', ink: false, hull: true, solid: false, shadow: false }, i, 0, 0, 1.05); skip(1);      // (two of them have gone to seed already)
      DANDELIONS.push([mx, mz, i]);
    }
  });

  // Viewpoint visitors: woman with binoculars ('dvogled') and hiker with backpack ('ruksak')
  people.push({ kind: 'jajBinoc', x: 32.2, y: VIEW_Y + 0.30, z: -2.0, ry: -Math.PI / 2, tag: 'passerby', woman: true, glass: BINOCULARS });
  people.push({ kind: 'jajHiker', x: 32.4, y: VIEW_Y + 0.30, z: 3.4, ry: -Math.PI / 2, tag: 'passerby', pack: RUCKSACK });

  // ==================== 4. ZONE 2: WOODEN WATERMILLS - MLINČIĆI (10 words) ====================
  // Low stone-and-timber dam/weir ('brana') holding the water back for the mills at x = -36, z = -10..10: its crest lies just under the upper water,
  // which runs over it in a thin sheet (the sheet, the stone piers and the foam are built at the end)
  b.object(() => {
    const BR = { tag: 'brana', col: '#a8a092', bleed: '#827a6c', pat: PAT.blocks, ps: 0.6, orb: 'brana' };
    box(2.0, 1.7, 20.2, -36, WATER_LAKE - 1.09, 0, BR);
    box(0.4, 0.4, 20.2, -34.95, WATER_LAKE - 0.24, 0, { tag: 'brana', col: WOOD_DARK[0], bleed: WOOD_DARK[1] });
    for (const [x, z, w, h, d] of [[-33.7, -8.5, 0.9, 0.7, 0.8], [-33.5, 8.6, 1.0, 0.75, 0.9], [-33.3, -3.6, 0.6, 0.42, 0.7], [-33.5, 3.0, 0.7, 0.5, 0.6], [-32.4, -7.4, 0.55, 0.4, 0.6], [-32.2, 7.5, 0.6, 0.42, 0.65], [-31.6, -9.3, 0.7, 0.6, 0.7]])
      A(ICO0, x, WATER_UPPER + 0.02, z, { ...BR, col: '#9c9789', bleed: '#716b5f', pat: 0, hull: true }, x * 3 + z, 0, 0, [w, h, d]);      // (stones that have come to lie at its foot)
  });

  // 5 iconic Jajce wooden watermills ('mlin') on oak stilts over the Pliva at x = -48..-66
  const MILL_POS = [
    [-46, -5.2, 0.05], [-52, 4.8, -0.08], [-58, -4.6, 0.04], [-64, 4.2, -0.05], [-70, -5.0, 0.06],
  ];
  const WHEELS = [WATERWHEEL(-1), WATERWHEEL(1)];
  for (let i = 0; i < MILL_POS.length; i++) {
    const [mx, mz, ry] = MILL_POS[i];
    const ML = { tag: 'mlin', orb: 'mlin', pool: 0.7 };
    b.object(() => {
      // 4 oak stilts down into the stream
      for (const sx of [-1.45, 1.45]) for (const sz of [-1.25, 1.25]) {
        box(0.24, 2.2, 0.24, mx + sx, WATER_UPPER + 0.2, mz + sz, { ...ML, col: WOOD_DARK[0], bleed: WOOD_DARK[1] });
      }
      // Plank floor deck + timber cabin body
      box(3.8, 0.24, 3.4, mx, WATER_UPPER + 1.35, mz, { ...ML, col: WOOD_WARM[0], bleed: WOOD_WARM[1], pat: PAT.planks, ps: 3 }, ry);
      box(3.3, 2.3, 2.8, mx, WATER_UPPER + 2.6, mz, { ...ML, col: '#7a5636', bleed: '#593c24', pat: PAT.planks, ps: 3 }, ry);
      // Dark steep hipped shingle roof
      A(hipRoofGeo(4.1, 3.6, 2.2), mx, WATER_UPPER + 3.75, mz, { ...ML, col: SHINGLE[0], bleed: SHINGLE[1], pat: PAT.roof }, ry);
      // Little wooden door towards the bank, a plank to it, a small window over the wheel
      const s = mz < 0 ? 1 : -1, len = 8.65 - Math.abs(mz);
      box(0.95, 0.1, len, mx, WATER_UPPER + 1.305, -s * (10.25 - len / 2), { ...ML, col: WOOD_WARM[0], bleed: WOOD_WARM[1], pat: PAT.planks, ps: 3, hull: true }, 0, -s * Math.asin(0.47 / len));
      box(0.85, 1.55, 0.12, mx, WATER_UPPER + 2.25, mz - s * 1.42, { ...ML, col: '#3d2818', bleed: '#28180d' }, ry);
      box(0.6, 0.5, 0.1, mx, WATER_UPPER + 2.95, mz + s * 1.42, { ...ML, col: '#3d2818', bleed: '#28180d', hull: true, shadow: false }, ry);
      box(0.46, 0.46, 0.7, mx, WATER_UPPER + 0.95, mz + s * 0.95, { ...ML, col: WOOD_DARK[0], bleed: WOOD_DARK[1], hull: true, shadow: false });      // (the axle of the wheel runs in here)
    });
    // Animated wooden waterwheel ('tocak') mounted on the stream-facing side of each mill!
    const wg = new THREE.Group();
    const wz = mz + (mz < 0 ? 2.05 : -2.05);      // (clear of the floor of the mill)
    wg.position.set(mx, WATER_UPPER + 0.95, wz);
    scene.add(wg);
    dynMesh(WHEELS[mz < 0 ? 0 : 1], 'tocak', '#ffffff', '#ffffff', wg, 0, 0, 0, 1, 1.2);      // (one piece: its boards dip into the stream)
    wheels.push({ g: wg, speed: 1.5 + (i % 3) * 0.28 });
  }

  // Wooden footbridge ('brvno') crossing the Pliva stream between the mills at x = -55, z = -10.5..10.5
  b.object(() => {
    const BV = { tag: 'brvno', col: '#8d653e', bleed: '#6b4a2b', pat: PAT.planks, ps: 3, orb: 'brvno' };
    box(2.4, 0.26, 21.5, -55, PLATEAU_Y + 0.16, 0, BV);
    for (let z = -9; z <= 9; z += 3.0) {
      for (const sx of [-1.08, 1.08]) box(0.14, 0.92, 0.14, -55 + sx, PLATEAU_Y + 0.65, z, { ...BV, wall: true });
    }
    for (const sx of [-1.08, 1.08]) box(0.12, 0.12, 21.2, -55 + sx, PLATEAU_Y + 1.08, 0, { ...BV, wall: true });
  });

  // Miller ('mlinar'), flour ('brasno'), wheat ('zito'), sacks ('vreca'), oak planks ('daska') on north bank beside Mlinčići (x = -46..-64, z = -13..-17, y = PLATEAU_Y)
  people.push({ kind: 'jajMiller', x: -49.2, y: PLATEAU_Y + 0.06, z: -13.2, ry: 2.4, tag: 'mlinar' });      // (he comes from the mills with a full sack)

  // Open wooden flour trough & bright white flour mound ('brasno') at (-46.5, PLATEAU_Y, -13.2)
  b.object(() => {
    // (an open bin full of it; what the bird stands on is the box and the heap that were here before)
    A(BIN, -46.5, PLATEAU_Y, -13.2, { tag: 'props', pat: PAT.planks, ps: 3, edge: 40, solid: false }); ghost(BOX, -46.5, PLATEAU_Y + 0.33, -13.2, { tag: 'props' }, 0, 0, 0, [1.5, 0.66, 0.9]);
    const BR = { tag: 'brasno', col: '#eef3fc', bleed: '#7f97c0', hull: true, orb: 'brasno' }, SK = { tag: 'props', col: '#c89a5c', bleed: '#8a6230', hull: true }, FL = { tag: 'brasno', ink: false, hull: true, solid: false };
    A(FLOUR_BIN, -46.5, PLATEAU_Y, -13.2, FL); ghost(FLOUR_BIN, -46.5, PLATEAU_Y, -13.2, BR);
    // An open sack beside it, full to the brim, an ear of wheat printed on it; some flour is spilled before it, where the wooden scoop lies (they stay drawn: only the flour is painted, `vreca` is a word of its own)
    A(lathe([[0.36, 0], [0.42, 0.2], [0.4, 0.5], [0.33, 0.68], [0.41, 0.76], [0.42, 0.7]], 12), -45.15, PLATEAU_Y, -12.75, { ...SK, twoSided: true }); A(FLOUR_SACK, -45.15, PLATEAU_Y, -12.75, FL); ghost(FLOUR_SACK, -45.15, PLATEAU_Y, -12.75, BR);
    A(SCOOP, -45.15, PLATEAU_Y, -12.75, { tag: 'props', ink: false, hull: true, solid: false, jitter: 0.004 }); ghost(stick(scoopAt(0.08), scoopAt(0.47), 0.07, 6, 0.04, false), -45.15, PLATEAU_Y, -12.75, { tag: 'props', wall: true });
  });

  // Stacked burlap sacks ('vreca') at (-51.8, PLATEAU_Y, -13.4)
  b.object(() => {
    const VR = { tag: 'vreca', col: '#cfab72', bleed: '#97733f', hull: true, orb: 'vreca' };
    for (const [vx, vz, s, ry, rz] of [[-51.72, -13.5, 1.12, 0.4, -0.06], [-52.72, -13.45, 1.05, 1.5, 0.07], [-52.18, -12.72, 0.92, 2.4, 0.03]]) {
      A(SACK, vx, PLATEAU_Y - 0.01, vz, VR, ry, 0, rz, s);
      A(CYL, vx - Math.sin(rz) * 0.8 * s, PLATEAU_Y + 0.8 * s, vz, { tag: 'vreca', col: '#7c4a26', bleed: '#53301a', ink: false, shadow: false }, 0, 0, rz, [0.125 * s, 0.07, 0.125 * s]);      // (the string)
    }
  });

  // Golden wheat sheaves ('zito') leaning by the mill at (-59.2, PLATEAU_Y, -13.5)
  b.object(() => {
    const ZT = { tag: 'zito', col: '#e6be4c', bleed: '#c49628', hull: true, orb: 'zito' };
    for (const dx of [-0.65, 0, 0.65]) {
      A(SHEAF, -59.2 + dx * 1.15, PLATEAU_Y - 0.02, -13.5 + Math.abs(dx) * 0.5, ZT, dx * 3, 0, -dx * 0.1, [1.15, 1.2, 1.15]);
      A(EARS, -59.2 + dx * 1.15, PLATEAU_Y - 0.02, -13.5 + Math.abs(dx) * 0.5, { ...ZT, col: '#d99a26', bleed: '#a86c10' }, dx * 3, 0, -dx * 0.1, [1.15, 1.2, 1.15]);
      A(CYL, -59.2 + dx * 1.2, PLATEAU_Y + 0.58, -13.5 + Math.abs(dx) * 0.5, { ...ZT, col: '#9c5f2c', bleed: '#6e3f1a', hull: false, ink: false, shadow: false }, 0, 0, -dx * 0.1, [0.19, 0.08, 0.19]);
    }
  });

  // Stacked sawn oak planks ('daska') on the south mill bank at (-49.5, PLATEAU_Y, 13.4)
  b.object(() => {
    const DK = { tag: 'daska', orb: 'daska' };
    A(PLANKS, -49.5, PLATEAU_Y + 0.005, 13.42, { tag: 'daska', edge: 40, jitter: 0.012, solid: false }); skip(11);
    ghost(BOX, -49.5, PLATEAU_Y + 0.295, 13.42, DK, 0, 0, 0, [2.9, 0.58, 1.24]);      // (to stand on: the stack, the plank that lies askew on it, and the one on the ground)
    ghost(BOX, -49.4, PLATEAU_Y + 0.645, 13.47, DK, 0.42, 0, 0, [2.5, 0.06, 0.37]); ghost(BOX, -49.75, PLATEAU_Y + 0.035, 14.54, DK, -0.2, 0, 0, [2.6, 0.06, 0.37]);
  });

  // Natural hillside spring ('izvor') bubbling out of mossy stone at (-66, PLATEAU_Y, -16.5)
  b.object(() => {
    A(DODE, -66, PLATEAU_Y + 1.2, -17.8, { tag: 'izvor', col: '#8d8c82', bleed: '#696860', hull: true, orb: 'izvor' }, 0.3, 0, 0, [2.2, 1.6, 1.5]);
    // Clear water shooting out of the rock into a pool among rough stones (the bird stands on the pool, as before, and on the stones as they are drawn)
    A(SPRING, -66, PLATEAU_Y, -15.6, { tag: 'izvor', hatch: 0, ink: false, hull: true, solid: false }); skip(3);
    ghost(SPRING_BED, -66, PLATEAU_Y, -15.6, { tag: 'izvor' });
  });

  // ==================== 5. ZONE 3: PLIVA LAKE & SPRING MEADOW (13 words) ====================
  // 3 graceful white swans ('labud') on Pliva Lake around (-94, WATER_LAKE, -4)
  for (let i = 0; i < 3; i++) {
    const sg = new THREE.Group();
    const hx = -92 - i * 4.5, hz = -6 + i * 5.2;
    sg.position.set(hx, WATER_LAKE + 0.12, hz);
    sg.rotation.y = i * 1.4;
    scene.add(sg);
    moving('swan', {}, 'labud', sg, 1.3, 1.3);
    swans.push({ g: sg, home: V(hx, WATER_LAKE + 0.12, hz), r: 3.2 + i * 0.9, speed: 0.28 + i * 0.06, phase: i * 2.1 });
  }

  // Water lilies ('lokvanj') floating near the lake shore (-84..-92, WATER_LAKE, 4..14)
  b.object(() => {
    const LOK_G = { tag: 'lokvanj', col: '#4f9446', bleed: '#367030', solid: false, orb: 'lokvanj' };
    const LOK_F = { tag: 'lokvanj', col: '#fbd9e6', bleed: '#e08fb2', hull: true, solid: false, shadow: false };
    for (const [lx, lz, hasFl] of [
      [-85.5, 6.2, false], [-87.0, 7.8, true], [-84.8, 8.6, true],
      [-88.4, 5.4, true], [-86.2, 10.2, false], [-89.5, 9.0, true], [-83.8, 6.8, false],
    ]) {
      A(PAD, lx, WATER_LAKE + 0.04, lz, LOK_G, lx * 3 + lz, 0, 0, [0.58, 0.05, 0.58]);
      if (hasFl) { A(LILY, lx, WATER_LAKE + 0.09, lz, LOK_F, lx, 0, 0, 1.1); A(ICO0, lx, WATER_LAKE + 0.17, lz, { ...LOK_F, col: '#f4c033', bleed: '#c98d10', hull: false, ink: false }, 0, 0, 0, [0.075, 0.06, 0.075]); }
    }
  });

  // Green frog ('zaba') sitting on a lily pad at (-85.5, WATER_LAKE + 0.16, 6.2)
  const frogG = new THREE.Group();
  frogG.position.set(-85.5, WATER_LAKE + 0.16, 6.2);
  frogG.rotation.y = 0.8;
  scene.add(frogG);
  moving('frog', {}, 'zaba', frogG, 1.45).position.y = -0.08;
  b.block(BOX, mat4(-85.5, WATER_LAKE + 0.2, 6.2, 0, 0, 0, [0.7, 0.6, 0.7]));      // (it hops: a plain block, so that the bird floats beside it)

  // Tall lakeside reeds ('trska') along the shallow shore at (-78..-84, WATER_LAKE, 14..26)
  b.object(() => {
    const reeds = [];
    for (let i = 0; i < 18; i++) {
      const rx = -79.2 - (i % 6) * 0.85 + (R() - 0.5) * 0.35;
      const rz = 14.5 + Math.floor(i / 6) * 2.4 + (R() - 0.5) * 0.6;
      const h = 1.9 + R() * 0.9;
      reeds.push(put(reed(h, i), rx, WATER_LAKE - 0.02, rz, 1, 0, 0, (R() - 0.5) * 0.12));
    }
    A(mergeGeometries(reeds), 0, 0, 0, { tag: 'trska', ink: false, hull: true, solid: false }); skip(35);
  });

  // Weeping willow trees ('vrba') drooping over Pliva Lake at (-79, PLATEAU_Y, -18) and (-76.6, PLATEAU_Y, 30.5)
  for (const [wx, wz] of [[-79, -18], [-76.6, 30.5]]) {
    b.object(() => {
      const VB_T = { tag: 'vrba', col: '#694e34', bleed: '#4d3824', orb: 'vrba' };
      const VB_L = { tag: 'vrba', col: '#78b056', bleed: '#54873a', hull: true, sway: 5.5 };
      A(CYL, wx, PLATEAU_Y + 1.6, wz, VB_T, 0, 0, 0, [0.42, 5.6, 0.42]);
      A(ICO, wx, PLATEAU_Y + 5.2, wz, VB_L, 0, 0, 0, [3.2, 2.2, 3.2]);
      for (let k = 0; k < 24; k++) {      // (its branches hang down in long points, some to the water)
        const a = (k / 24) * Math.PI * 2, r = 2.5 + 0.5 * Math.sin(k * 2.7), h = 4.2 + 0.8 * Math.sin(k * 1.9 + wx);
        A(CONE4, wx + Math.cos(a) * r, PLATEAU_Y + 5.4 - h / 2, wz + Math.sin(a) * r, { ...VB_L, solid: false, col: k % 2 ? '#78b056' : '#8cc064' }, -a, Math.PI, 0, [0.17, h, 0.4]);
      }
    });
  }

  // Wooden lakeside pier with fisherman ('pecati'), rod ('udica') and bucket ('kanta') at (-78, PLATEAU_Y, -6)
  box(5.5, 0.24, 2.4, -79.5, PLATEAU_Y - 0.1, -6.0, { tag: 'props', col: WOOD_WARM[0], bleed: WOOD_WARM[1], pat: PAT.planks, ps: 3 });
  for (const px of [-81.8, -77.5]) for (const pz of [-7.0, -5.0]) box(0.22, 1.6, 0.22, px, WATER_UPPER + 0.4, pz, { tag: 'props', col: WOOD_DARK[0], bleed: WOOD_DARK[1] });
  people.push({ kind: 'jajFish', x: -81.5, y: PLATEAU_Y + 0.02, z: -6.0, ry: -Math.PI / 2, tag: 'pecati' });
  // Bucket ('kanta') sitting on the pier beside the fisherman
  b.object(() => {
    A(PAIL, -81.1, PLATEAU_Y + 0.02, -4.95, { tag: 'kanta', edge: 40, jitter: 0.006, solid: false }, -0.23);      // (its handle stands across the way one looks at it)
    ghost(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 10), -81.1, PLATEAU_Y + 0.23, -4.95, { tag: 'kanta', orb: 'kanta' });
  });

  // A second rod ('udica') leans on the corner of the pier, its line out over the water with a big bright hook, so that one sees what catches the fish
  b.object(() => {
    const UD = { tag: 'udica', hull: true, orb: 'udica' }, y = PLATEAU_Y, rod = (p, q, r, col, bleed) => { const d = V(...q).sub(V(...p)), L = d.length(); b.add(CYL, new THREE.Matrix4().compose(V(...p).addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(r, L, r)), { ...UD, col, bleed }); };
    rod([-81.5, y, -4.7], [-83.6, y + 2.5, -3.5], 0.03, '#9a6a38', '#5f3d1b');
    rod([-83.58, y + 2.48, -3.5], [-83.58, y + 1.42, -3.5], 0.008, '#4d5a68', '#4d5a68');
    A(SPHERE, -83.58, y + 1.86, -3.5, { ...UD, col: '#e0392c', bleed: '#9c1f16' }, 0, 0, 0, [0.075, 0.1, 0.075]); A(CYL12, -83.58, y + 1.86, -3.5, { ...UD, col: '#fdfaf2', bleed: '#c9c2b0' }, 0, 0, 0, [0.079, 0.035, 0.079]);
    b.push(mat4(-83.58, y + 0.8, -3.5, 0.5, 0, 0, 0.62));      // (the hook with its eye and its barb)
    A(HOOK, 0, 0, 0, { ...UD, col: '#8fb0cf', bleed: '#3f648a' }); A(new THREE.TorusGeometry(0.075, 0.035, 6, 10), 0, 1.06, 0, { ...UD, col: '#8fb0cf', bleed: '#3f648a' });
    A(CONE4, 0.4, 0.5, 0, { ...UD, col: '#8fb0cf', bleed: '#3f648a' }, 0, 0, 0.1, [0.085, 0.2, 0.06]); A(CONE4, 0.33, 0.41, 0, { ...UD, col: '#8fb0cf', bleed: '#3f648a' }, 0, 0, 2.5, [0.05, 0.18, 0.045]);
    b.pop();
  });

  // Clover patch ('djetelina') on the SW spring meadow at (-52, PLATEAU_Y, 26)
  b.object(() => {
    const leaves = [];
    for (let i = 0; i < 16; i++) {
      const cx = -54 + (i % 4) * 1.1 + (R() - 0.5) * 0.3;
      const cz = 24.5 + Math.floor(i / 4) * 1.0 + (R() - 0.5) * 0.3;
      leaves.push(put(CLOVER, cx, PLATEAU_Y + 0.13, cz, 0.56 + 0.1 * Math.sin(i * 2.3), i * 1.7));
    }
    A(mergeGeometries(leaves), 0, 0, 0, { tag: 'djetelina', solid: false, shadow: false, jitter: 0.005 }); skip(47);
  });

  // Colourful wooden beehives ('kosnica') on the SW meadow at (-36, PLATEAU_Y, 34)
  b.object(() => {
    const HCOLS = [['#e6b83a', '#c2921c'], ['#5c94bd', '#3e7096'], ['#d66b4a', '#ab4c30']];
    for (let i = 0; i < 3; i++) {
      const hx = -38 + i * 2.0, hz = 34;
      const [c1, c2] = HCOLS[i];
      box(1.05, 0.25, 0.9, hx, PLATEAU_Y + 0.14, hz, { tag: 'kosnica', col: WOOD_DARK[0], bleed: WOOD_DARK[1] });
      box(0.96, 1.05, 0.84, hx, PLATEAU_Y + 0.78, hz, { tag: 'kosnica', col: c1, bleed: c2, pat: PAT.planks, ps: 4, orb: 'kosnica' });
      A(hipRoofGeo(1.16, 1.04, 0.42), hx, PLATEAU_Y + 1.30, hz, { tag: 'kosnica', col: '#694d35', bleed: '#4d3623' });
    }
  });

  // Bees ('pcela') orbiting the beehives
  for (let i = 0; i < 6; i++) {
    const bg = new THREE.Group();
    const bx = -36 + (i - 2.5) * 0.8, by = PLATEAU_Y + 2.1 + (i % 2) * 0.3, bz = 33.2;
    bg.position.set(bx, by, bz);
    scene.add(bg);
    moving('bee', {}, 'pcela', bg, 1.8, 1.0);
    bees.push({ g: bg, home: V(bx, by, bz), r: 0.9 + (i % 3) * 0.35, speed: 2.4 + i * 0.3, phase: i * 1.1 });
  }

  // Butterflies ('leptir') fluttering over the SW meadow at (-64, PLATEAU_Y + 1.2, 28)
  const BF_COLS = [['#f2a830', '#d47f14'], ['#e86898', '#bf4574'], ['#62b8e8', '#3c8ec2'], ['#f5d442', '#ccaa1e']];
  for (let i = 0; i < 5; i++) {
    const bfg = new THREE.Group();
    const bx = -64 + (i - 2) * 1.5, by = PLATEAU_Y + 1.15 + (i % 2) * 0.35, bz = 28 + (i % 3 - 1) * 1.4;
    bfg.position.set(bx, by, bz);
    scene.add(bfg);
    const [c1, c2] = BF_COLS[i % BF_COLS.length];
    const [lw, rw] = butterfly({ col: c1, bleed: c2 }, 'leptir', bfg, 0.42);
    butterflies.push({ g: bfg, lw, rw, home: V(bx, by, bz), r: 1.8 + (i % 3) * 0.6, speed: 0.95 + i * 0.14, phase: i * 1.3 });
  }

  // ==================== 6. ZONE 4: OLD TOWN JAJCE, ORCHARDS & SPRING MARKET (14 words) ====================
  // Traditional Bosnian white-walled houses with steep dark-shingle hipped roofs ('town')
  function buildBosnianHouse(hx, hz, w, d, h, ry = 0, hasChimney = false) {
    const TN = { tag: 'town', pool: 0.7 };
    b.object(() => {
      // Stone base plinth
      box(w, 1.4, d, hx, PLATEAU_Y + 0.7, hz, { ...TN, col: STONE_GREY[0], bleed: STONE_GREY[1], pat: PAT.blocks, ps: 0.7 }, ry);
      // Overhanging white limewashed upper floor
      box(w + 0.45, h, d + 0.45, hx, PLATEAU_Y + 1.4 + h / 2, hz, { ...TN, col: LIME[0], bleed: LIME[1] }, ry);
      // Steep Bosnian dark-shingle hipped roof
      A(hipRoofGeo(w + 1.2, d + 1.2, 3.1), hx, PLATEAU_Y + 1.4 + h, hz, { ...TN, col: SHINGLE[0], bleed: SHINGLE[1], pat: PAT.roof }, ry);
      // Small dark timber windows on front & back
      for (const sx of [-w * 0.26, w * 0.26]) {
        box(0.7, 0.95, 0.1, hx + Math.cos(ry) * sx + Math.sin(ry) * (d / 2 + 0.24), PLATEAU_Y + 1.4 + h * 0.55, hz - Math.sin(ry) * sx + Math.cos(ry) * (d / 2 + 0.24), { ...TN, col: '#4a3525', solid: false }, ry);
      }
      if (hasChimney) {
        box(0.85, 1.5, 0.85, hx + 0.9, PLATEAU_Y + 1.4 + h + 2.4, hz, { ...TN, col: STONE_WARM[0], bleed: STONE_WARM[1] });
        smoke.push(V(hx + 0.9, PLATEAU_Y + 1.4 + h + 3.25, hz));
      }
    });
  }
  buildBosnianHouse(-8, -22, 6.2, 5.4, 3.0, 0.05, true); smoke.length = 0;      // (a stork lives on this chimney, so nobody lights a fire under it)
  buildBosnianHouse(-34, -22, 6.8, 5.6, 3.2, -0.08, false);
  buildBosnianHouse(-48, -26, 6.0, 5.2, 3.0, 0.12, true);
  buildBosnianHouse(-16, -34, 6.4, 5.4, 3.1, -0.04, false);
  buildBosnianHouse(-40, -35, 6.2, 5.2, 2.9, 0.06, false);

  // Stork ('roda') standing in its wide twig nest ('gnijezdo') atop the Bosnian house chimney at (-8, PLATEAU_Y + 7.6, -22)
  const NEST_Y = PLATEAU_Y + 1.4 + 3.0 + 3.2;
  b.object(() => {
    A(NEST, -7.1, NEST_Y - 0.03, -22, { tag: 'gnijezdo', ink: false, hull: true, solid: false }); skip(1);
    ghost(turn([[0, 0], [0.9, 0], [1.0, 0.24], [0.93, 0.39], [0.72, 0.37], [0.5, 0.31], [0, 0.31]], 12), -7.1, NEST_Y - 0.03, -22, { tag: 'gnijezdo', orb: 'gnijezdo' });      // (to stand on: its rim and the straw in it, as they are drawn)
  });
  b.object(() => {
    A(beast('heron', { stork: true }), -7.1, NEST_Y + 0.28, -22, { tag: 'roda', orb: 'roda', hull: true }, 0.65, 0, 0, 1.4);      // (half turned to whoever comes from the river)
  });

  // Swallows ('lasta') circling over the old town square once awake
  for (let i = 0; i < 5; i++) {
    const slg = new THREE.Group();
    const sx = -22 + (i - 2) * 2.2, sy = PLATEAU_Y + 10.6 + (i % 2) * 1.1, sz = -25;      // (above every roof and tree)
    slg.position.set(sx, sy, sz); slg.rotation.set(0, 0.9 - i * 0.5, i % 2 ? 0.45 : -0.45);
    scene.add(slg);
    const [lw, rw] = winging('swallow', {}, 'lasta', slg, 1.65);
    swallows.push({ g: slg, lw, rw, home: V(-22, sy, -25), r: 6.5 + i * 1.4, speed: 0.9 + i * 0.12, phase: i * 1.25 });
  }

  // Blooming Cherry trees ('tresnja'), Plum trees ('sljiva') & Spring Blossom ('behar') in the Old Town orchard
  function buildBlossomTree(tx, ty, tz, treeTag, canopyCols, scale = 1.0, blossomTag = null) {
    const TR = { tag: treeTag, col: '#5c402c', bleed: '#402b1c', orb: treeTag };
    const [c1, c2] = canopyCols;
    const LF = { tag: blossomTag || treeTag, col: c1, bleed: c2, hull: true, sway: 5.5 };
    b.object(() => {
      A(CYL, tx, ty + 1.8 * scale, tz, TR, 0, 0, 0, [0.28 * scale, 3.6 * scale, 0.28 * scale]);
      for (const [ox, oy, oz, r] of [[0, 4.0, 0, 2.0], [-1.2, 3.5, 0.7, 1.4], [1.2, 3.6, -0.6, 1.45], [0.2, 4.7, 0.3, 1.35]]) {
        A(ICO, tx + ox * scale, ty + oy * scale, tz + oz * scale, LF, 0, 0, 0, r * scale);
      }
    });
    petalEmitters.push({ x: tx, y: ty + 4.2 * scale, z: tz, r: 2.2 * scale });
  }
  // Cherry trees ('tresnja')
  buildBlossomTree(-28, PLATEAU_Y, -16, 'tresnja', PINK_BLOSSOM[0], 1.05);
  buildBlossomTree(-14, PLATEAU_Y, -15, 'tresnja', PINK_BLOSSOM[1], 0.95);
  // Plum trees ('sljiva')
  buildBlossomTree(-39, PLATEAU_Y, -16, 'sljiva', WHITE_BLOSSOM[0], 1.05);
  buildBlossomTree(-56, PLATEAU_Y, -24, 'sljiva', WHITE_BLOSSOM[1], 0.95);
  // Dedicated 'behar' (spring blossom) showcase arch & canopy right by the orchard walk at (-22, PLATEAU_Y, -15)
  buildBlossomTree(-22, PLATEAU_Y, -15, 'town', PINK_BLOSSOM[2], 1.15, 'behar');
  buildBlossomTree(-6, PLATEAU_Y, -14, 'town', WHITE_BLOSSOM[0], 1.0, 'behar');

  // Close-up spring buds ('pupoljak') on a low flowering shrub at (-24.5, PLATEAU_Y, -19.2)
  b.object(() => {
    A(CYL, -24.5, PLATEAU_Y + 0.55, -19.2, { tag: 'props', col: '#5c402c', bleed: '#422c1d' }, 0, 0, 0.25, [0.06, 1.1, 0.06]);
    A(CYL, -24.2, PLATEAU_Y + 0.85, -19.1, { tag: 'props', col: '#5c402c', bleed: '#422c1d' }, 0, 0, -0.45, [0.045, 0.85, 0.045]);
    for (const p of [[[-24.31, 0.6, -19.1], [-23.88, 0.92, -19.05]], [[-24.487, 0.5, -19.2], [-24.41, 0.82, -19.34]], [[-24.25, 0.74, -19.1], [-24.02, 0.98, -19.27]]]) A(tube(p, 1, 0.032, 5), 0, PLATEAU_Y, 0, { tag: 'props', col: '#5c402c', bleed: '#422c1d', hull: true });
    const PU = { tag: 'pupoljak', col: '#f28cb0', bleed: '#c95f86', hull: true, orb: 'pupoljak' };
    for (const [bx, by, bz] of [
      [-24.6, 1.15, -19.2], [-24.1, 1.28, -19.1], [-23.85, 1.05, -19.05],
      [-24.4, 0.95, -19.35], [-24.0, 1.12, -19.28],
    ]) {
      const lean = (bx + 24.3) * -0.9;
      A(BUD2, bx, PLATEAU_Y + by, bz, { tag: 'pupoljak', ink: false, hull: true, solid: false }, bx * 9, 0, lean, [0.34, 0.36, 0.34]); skip(1);
      ghost(BUD_CORE, bx, PLATEAU_Y + by, bz, PU, bx * 9, 0, lean, [0.37, 0.36, 0.37]); ghost(CUP, bx, PLATEAU_Y + by, bz, { tag: 'pupoljak' }, bx * 9, 0, lean, [0.36, 0.37, 0.36]);
    }
  });

  // Exposed gnarled tree roots ('korijen') gripping the mossy bank at (-32.5, PLATEAU_Y, -13.0)
  b.object(() => {
    A(CYL, -32.5, PLATEAU_Y + 2.2, -13.0, { tag: 'town', col: '#5c402c', bleed: '#402c1c' }, 0, 0, 0, [0.55, 4.4, 0.55]);
    A(ICO, -32.5, PLATEAU_Y + 5.0, -13.0, { tag: 'town', col: '#69a64c', bleed: '#4c8035', hull: true }, 0, 0, 0, [2.6, 2.0, 2.6]);
    A(ROOTS, -32.5, PLATEAU_Y, -13.0, { tag: 'korijen', orb: 'korijen', ink: false, hull: true }); skip(13);      // (the bird stands on the roots themselves)
  });

  // Open-air spring market ('pijaca') at (-20, PLATEAU_Y, -25) with baskets ('korpa') & strawberries ('jagoda')
  b.object(() => {
    const PJ = { tag: 'pijaca', orb: 'pijaca' };
    for (const [sx, sz, col] of [[-22.5, -25.5, '#d9573b'], [-17.5, -25.5, '#3f7aa8']]) {
      box(3.4, 0.95, 1.4, sx, PLATEAU_Y + 0.48, sz, { ...PJ, col: WOOD_WARM[0], bleed: WOOD_WARM[1], pat: PAT.planks, ps: 3 });
      for (const px of [-1.55, 1.55]) for (const pz of [-0.6, 0.6])
        box(0.12, 2.3, 0.12, sx + px, PLATEAU_Y + 1.2, sz + pz, { ...PJ, col: WOOD_DARK[0], bleed: WOOD_DARK[1] });
      box(3.8, 0.14, 2.0, sx, PLATEAU_Y + 2.42, sz, { ...PJ, col, bleed: col }, 0, 0.18, 0);
    }
  });
  // Woven willow baskets ('korpa') & red strawberries ('jagoda') on the market stalls
  b.object(() => {
    for (const [kx, kz] of [[-23.2, -25.4], [-21.8, -25.4], [-18.2, -25.4], [-16.8, -25.4]]) {
      A(BASKET, kx, PLATEAU_Y + 0.96, kz, { tag: 'korpa', edge: 40, jitter: 0.008, solid: false });
      ghost(new THREE.CylinderGeometry(0.36, 0.26, 0.32, 10), kx, PLATEAU_Y + 1.12, kz, { tag: 'korpa', orb: 'korpa' });
      ghost(new THREE.TorusGeometry(0.352, 0.035, 4, 10, Math.PI), kx, PLATEAU_Y + 1.28, kz, { tag: 'korpa', wall: true });      // (its handle: nobody stands in it)
    }
    for (const [i, [jx, jz]] of [[-23.2, -25.4], [-21.8, -25.4]].entries()) {      // (a heap in each basket, and two that lie on the counter before the first)
      const [fruit, seeds] = strawberries([...STRAW_HEAP, ...(i ? [] : STRAW_LOOSE)]);
      A(fruit, jx, PLATEAU_Y + 1.36, jz, { tag: 'jagoda', ink: false, hull: true, shadow: false, solid: false });
      A(seeds, jx, PLATEAU_Y + 1.36, jz, { tag: 'jagoda', ink: false, shadow: false, solid: false });
      ghost(fruit, jx, PLATEAU_Y + 1.36, jz, { tag: 'jagoda', orb: 'jagoda' });      // (the bird stands on the berries as they are drawn)
    }
  });

  // Gardener ('vrtlar') watering ('zalijevati') a spring flowerbed with a hoe ('motika') at (-13, PLATEAU_Y, -27)
  box(3.2, 0.22, 1.8, -11.4, PLATEAU_Y + 0.11, -27.0, { tag: 'props', col: '#694e38', bleed: '#4d3726' });
  people.push({ kind: 'jajGarden', x: -13.42, y: PLATEAU_Y + 0.04, z: -27.0, ry: Math.PI / 2, tag: 'vrtlar', sunHat: true, top: '#4f7fae', bottom: '#6a5a44' });
  // Garden hoe ('motika') leaning against a low wooden rail at (-14.4, PLATEAU_Y, -25.6)
  const HOE_AT = [-14.4, -25.6], HOE_RY = 3.065;
  // (its head up, as one leans a hoe; turned so that whoever looks at it sees the blade from its side, and leaning away from them on the rail that is built at the end)
  b.object(() => {
    b.push(mat4(HOE_AT[0], PLATEAU_Y + 0.01, HOE_AT[1], HOE_RY, 0.2, 0));
    A(HOE, 0, 0, 0, { tag: 'motika', edge: 40, jitter: 0.006, solid: false }); skip(1);
    ghost(BOX, 0, 0.745, 0, { tag: 'motika', orb: 'motika' }, 0, 0, 0, [0.06, 1.49, 0.06]); ghost(BOX, -0.16, 1.36, 0, { tag: 'motika', wall: true }, 0, 0, 0, [0.34, 0.26, 0.28]);
    b.pop();
  });

  // ==================== 7. ZONE 5: ST. LUKE'S BELL TOWER, MEDVJED-KULA & CATACOMBS (9 words) ====================
  const MID_Y = 22.0;

  // St. Luke's Bell Tower ('zvonik') & bronze bell ('zvono') at (-16, MID_Y, -52)
  b.object(() => {
    const ZV = { tag: 'zvonik', col: STONE_WARM[0], bleed: STONE_WARM[1], pat: PAT.blocks, ps: 0.65, pool: 0.8, orb: 'zvonik' };
    // Square 15th-century Romanesque-Gothic stone campanile (4.4 x 4.4, 16 m tall)
    box(4.4, 13.5, 4.4, -16, MID_Y + 6.75, -52, ZV);
    // Open belfry pillars at the top (y = MID_Y + 13.5..16.5) so the bronze bell is clearly visible!
    for (const sx of [-1.85, 1.85]) for (const sz of [-1.85, 1.85]) {
      box(0.7, 3.0, 0.7, -16 + sx, MID_Y + 15.0, -52 + sz, ZV);
    }
    // Stone cornice & pyramid spire roof
    box(4.8, 0.5, 4.8, -16, MID_Y + 16.75, -52, ZV);
    A(hipRoofGeo(4.8, 4.8, 3.6), -16, MID_Y + 17.0, -52, { tag: 'zvonik', col: '#5c554c', bleed: '#423c35', pat: PAT.roof });
    // Arched windows on south face
    for (const wy of [MID_Y + 5.5, MID_Y + 9.5]) {
      box(0.95, 1.7, 0.15, -16, wy, -49.75, { tag: 'zvonik', col: '#3a342e', solid: false });
    }
  });
  // Bronze bell ('zvono') hanging inside St. Luke's belfry
  b.object(() => {
    A(BELL, -16, MID_Y + 14.55, -52, { tag: 'zvono', col: '#d9a63a', bleed: '#94691a', hull: true, orb: 'zvono' }, 0, 0, 0, [0.98, 1.3, 0.98]);
    A(SPHERE, -16, MID_Y + 14.5, -52, { tag: 'zvono', col: '#7d5a1c', bleed: '#54390c', hull: true }, 0, 0, 0, 0.17);
    for (const [w, h, d, y] of [[4.0, 0.3, 0.34, 16.37], [0.24, 0.5, 0.2, 16.03]]) box(w, h, d, -16, MID_Y + y, -52, { tag: 'zvonik', col: WOOD_DARK[0], bleed: WOOD_DARK[1] });      // (it hangs from a beam under the roof)
  });

  // Medvjed-kula (stout round Bear Tower) & carved stone masonry ('kamen') at (-42, MID_Y, -54)
  b.object(() => {
    const KM = { tag: 'kamen', col: '#b8b1a2', bleed: '#8f887a', pat: PAT.blocks, ps: 0.6, pool: 0.8, orb: 'kamen' };
    A(CYL16, -42, MID_Y + 4.8, -54, KM, 0, 0, 0, [4.6, 9.6, 4.6]);
    A(CYL16, -42, MID_Y + 9.8, -54, KM, 0, 0, 0, [4.9, 0.6, 4.9]);
    // Hewn medieval stone blocks stacked beside the tower, as the masons left them
    A(STONES, -35.4, MID_Y + 0.01, -51.5, { tag: 'kamen', edge: 40, jitter: 0.02, solid: false }); skip(3);
    for (const [x, y, z, ry, w, h, d] of STONE_AT) ghost(BOX, -35.4 + x, MID_Y + 0.01 + y, -51.5 + z, { tag: 'kamen', orb: 'kamen' }, ry, 0, 0, [w, h, d]);
  });

  // Travnik Medieval Gate: stone passage ('prolaz'), curved vault ('svod'), royal coat of arms ('grb') & crown ('kruna') at (2, MID_Y, -54)
  b.object(() => {
    const PR = { tag: 'prolaz', col: STONE_WARM[0], bleed: STONE_WARM[1], pat: PAT.blocks, ps: 0.65, orb: 'prolaz' };
    // Twin stone gate piers leaving an open arched passage between x = 0..4
    box(2.2, 6.2, 4.2, -1.2, MID_Y + 3.1, -54, PR);
    box(2.2, 6.2, 4.2, 5.2, MID_Y + 3.1, -54, PR);
    box(8.8, 2.2, 4.4, 2.0, MID_Y + 7.2, -54, PR);
    // Curved stone vault/arch ('svod') spanning the passage
    for (const [z, o] of [[-52.1, { tag: 'svod', orb: 'svod' }], [-55.9, { tag: 'svod' }]]) {      // (of wedge-shaped stones with a keystone; the bird stands on the round arch that was here before)
      A(ARCH, 2.0, MID_Y + 4.0, z, { tag: 'svod', edge: 40, jitter: 0.02, solid: false }, 0, 0, 0, [1, 1, 0.92]);
      ghost(new THREE.TorusGeometry(2.15, 0.55, 8, 16, Math.PI), 2.0, MID_Y + 4.0, z, o);
    }
    // Medieval Bosnian shield coat of arms ('grb') carved above the arch
    A(SHIELD, 2.0, MID_Y + 7.2, -51.86, { tag: 'grb', col: '#2d5799', bleed: '#1d3b6b', hull: true, orb: 'grb' }, 0, 0, 0, [1.62, 1.96, 0.28]);
    A(BAND, 2.0, MID_Y + 7.2, -51.60, { tag: 'grb', col: '#f2e8d0', bleed: '#cfc2a8', solid: false, ink: false }, 0, 0, 0, [1.62, 1.96, 0.06]);
    A(LILIES, 2.0, MID_Y + 7.2, -51.545, { tag: 'grb', col: '#f0c23c', bleed: '#b98c14', solid: false, ink: false, shadow: false }, 0, 0, 0, [1.62, 1.96, 1]);      // (a white band across it, and three golden lilies on each side)
    // Golden royal crown ('kruna') atop the coat of arms
    A(CROWN, 2.0, MID_Y + 8.28, -51.72, { tag: 'kruna', edge: 40, jitter: 0.008, solid: false }); skip(3);
    ghost(CYL12, 2.0, MID_Y + 8.49, -51.72, { tag: 'kruna', orb: 'kruna' }, 0, 0, 0, [0.85, 0.42, 0.42]);
    for (const cx of [-0.6, 0, 0.6]) ghost(CONE4, 2.0 + cx, MID_Y + 8.94, -51.72, { tag: 'kruna' }, 0, 0, 0, [0.22, 0.52, 0.22]);
    for (const d of [-66, -33, 0, 33, 66]) { const a = d * Math.PI / 180; ghost(BOX, 2.0 + 0.85 * Math.sin(a), MID_Y + 8.92, -51.72 + 0.42 * Math.cos(a), { tag: 'kruna', wall: true }, Math.atan2(Math.sin(a) / 0.85, Math.cos(a) / 0.42), 0, 0, [0.34, 0.56, 0.1]); }      // (its lilies: nobody flies through them)
  });

  // Underground Catacombs rock entrance ('pecina') & warm glowing candles ('svijeca') at (-28, MID_Y, -66)
  b.object(() => {
    const PC = { tag: 'pecina', col: '#7d776c', bleed: '#575249', pat: PAT.blocks, ps: 0.5, orb: 'pecina' };
    // a boulder that sits in the ground, smaller ones at its foot
    A(ICO, -28, MID_Y + 1.0, -68.3, { ...PC, hull: true }, 0.3, 0, 0, [6.0, 5.3, 3.3]);
    for (const [x, z, r, h] of [[-32.9, -66.6, 1.5, 1.3], [-23.0, -66.4, 1.7, 1.5], [-34.6, -68.6, 1.2, 0.9]]) A(DODE, x, MID_Y + 0.1, z, PC, x, 0, 0, [r, h, r * 0.8]);
    // The dark way in, round at the top like the arch, between two stone jambs
    A(DARK, -28, MID_Y, -66.4, { tag: 'pecina', col: '#2b2824', bleed: '#1a1815' }, 0, 0, 0, [1, 1, 1.45]);
    for (const s of [-1, 1]) box(0.66, 2.8, 0.6, -28 + s * 1.42, MID_Y + 1.4, -65.12, PC);
    A(new THREE.TorusGeometry(1.4, 0.42, 6, 14, Math.PI), -28, MID_Y + 2.8, -65.0, PC);
  });
  // Warm wax candles ('svijeca') on low stone ledges flanking the catacombs entrance
  b.object(() => {
    for (const sx of [-29.6, -26.4]) {
      box(0.7, 0.6, 0.7, sx, MID_Y + 0.3, -64.6, { tag: 'props', col: STONE_GREY[0], bleed: STONE_GREY[1] });
      A(CANDLES, sx, MID_Y + 0.6, -64.6, { tag: 'svijeca', edge: 40, jitter: 0.004, solid: false }); skip(1);
      ghost(CYL, sx - 0.12, MID_Y + 0.87, -64.64, { tag: 'svijeca', orb: 'svijeca' }, 0, 0, 0, [0.11, 0.54, 0.11]); ghost(BOX, sx + 0.2, MID_Y + 0.78, -64.62, { tag: 'svijeca', wall: true }, 0, 0, 0, [0.2, 0.36, 0.56]);      // (the tall one to stand on; nobody squeezes in among the stumps)
    }
  });

  // ==================== 8. ZONE 6: VRBAS CANYON, RAFT & SPRING PICNIC (14 words) ====================
  // Moored wooden raft ('splav') & oar ('veslo') on the emerald Vrbas at (26, 0.12, 20)
  const raftG = new THREE.Group();
  raftG.position.set(26.0, 0.14, 20.0);
  raftG.rotation.y = 0.22;
  scene.add(raftG);
  for (let i = -2; i <= 2; i++) {
    dynMesh(CYL, 'splav', '#8f653c', '#694726', raftG, i * 0.42, 0, 0, [0.19, 4.2, 0.19], 1.2).rotation.x = Math.PI / 2;
  }
  dynMesh(BOX, 'splav', '#6e4a28', '#4f331a', raftG, 0, 0.16, -1.2, [2.2, 0.14, 0.22], 1.1);
  dynMesh(BOX, 'splav', '#6e4a28', '#4f331a', raftG, 0, 0.16, 1.2, [2.2, 0.14, 0.22], 1.1);
  // Wooden oar ('veslo') resting across the raft
  dynMesh(OAR, 'veslo', '#ffffff', '#ffffff', raftG, 0.2, 0.29, 0.1, 1, 1.1).rotation.y = 0.35;

  // Sunny east-bank picnic lawn (x = 46..62, z = 18..34, y = VIEW_Y)
  // Bright tent ('sator') at (58, VIEW_Y, 20)
  b.object(() => {
    const ST = { tag: 'sator', col: '#e06b3e', bleed: '#b84e27', orb: 'sator' };
    A(new THREE.CylinderGeometry(0.1, 2.3, 2.2, 4), 58, VIEW_Y + 1.1, 20, ST, Math.PI / 4);
    A(plate([[-0.5, 0], [0.5, 0], [0, 1.6]]), 56.33, VIEW_Y + 0.04, 20, { tag: 'sator', col: '#3a2c24', bleed: '#241a14', solid: false }, -Math.PI / 2, -0.616, 0, [1, 1, 0.05]);
    for (const s of [-1, 1]) A(plate([[0.5 * s, 0], [0.92 * s, 0.12], [0, 1.66]]), 56.3, VIEW_Y + 0.05, 20, { tag: 'sator', col: '#f2a878', bleed: '#c96f42', solid: false }, -Math.PI / 2, -0.616, 0, [1, 1, 0.07]);
  });

  // Striped picnic mat ('prostirka') at (51, VIEW_Y, 25)
  b.object(() => {
    box(3.8, 0.06, 3.2, 51, VIEW_Y + 0.05, 25, { tag: 'prostirka', col: '#f2e8d8', bleed: '#d6cab6', orb: 'prostirka' });
    for (let i = 0; i < 4; i++) {
      box(3.75, 0.07, 0.36, 51, VIEW_Y + 0.085, 23.9 + i * 0.72, { tag: 'prostirka', col: '#d44b42', bleed: '#a8342c', solid: false, ink: false });
    }
  });

  // Pitcher of fruit juice ('sok') & cake ('kolac') on the picnic mat
  b.object(() => {
    const SOK = { tag: 'sok', col: '#f29f24', bleed: '#cc7a10', hull: true, orb: 'sok' };
    // (a glass jug of orange juice, slices of orange in it, and a glass of it with a slice and a straw; what the bird stands on is the jug and the glass that were here before)
    const JU = { tag: 'sok', edge: 40, jitter: 0.005, solid: false };
    A(JUICE_JUG, 50.4, VIEW_Y + 0.115, 24.4, JU, Math.PI - 0.4); A(JUICE_GLASS, 50.9, VIEW_Y + 0.115, 24.45, JU); skip(2);
    ghost(JUG, 50.4, VIEW_Y + 0.115, 24.4, SOK, 0.4, 0, 0, 1.15); ghost(lathe([[0, 0], [0.065, 0], [0.095, 0.27], [0, 0.25]], 9), 50.9, VIEW_Y + 0.115, 24.45, SOK);
    ghost(CYL12, 50.91, VIEW_Y + 0.395, 24.53, SOK, 0, 0, Math.PI / 2, [0.08, 0.02, 0.08]); ghost(CYL, 50.88, VIEW_Y + 0.4, 24.42, SOK, 0, -0.3, 0, [0.013, 0.34, 0.013]);
    A(CAKE, 51.8, VIEW_Y + 0.24, 25.1, { tag: 'kolac', col: '#e8b878', bleed: '#c48f4d', hull: true, orb: 'kolac' }, 0, 0, 0, [0.36, 0.28, 0.36]);
    A(CAKE, 51.8, VIEW_Y + 0.4, 25.095, { tag: 'kolac', col: '#fff5e8', bleed: '#e3d4c0', solid: false }, 0, 0, 0, [0.375, 0.07, 0.375]);
  });

  // Young man playing ('svirati') guitar ('gitara') & friend singing ('pjevati') at the picnic
  people.push({ kind: 'jajGuitar', x: 49.8, y: VIEW_Y + 0.08, z: 25.8, ry: 0.7, tag: 'svirati' });
  people.push({ kind: 'jajSing', x: 52.2, y: VIEW_Y + 0.08, z: 26.0, ry: -0.7, tag: 'pjevati', woman: true });

  // Four ('cetiri') blooming spring cherry trees in a neat row along the east meadow at x = 66, z = 12, 20, 28, 36
  for (const cz of [12, 20, 28, 36]) {
    buildBlossomTree(66, VIEW_Y, cz, 'cetiri', PINK_BLOSSOM[0], 0.92);
  }

  // Goat ('koza') & lamb ('janje') grazing on the sunny east meadow (x = 52..58, z = -28..-22, y = VIEW_Y)
  b.object(() => {
    A(beast('goat'), 54, VIEW_Y, -26, { tag: 'koza', orb: 'koza', hull: true }, 0.35, 0, 0, 1.0);
  });
  b.object(() => {
    A(beast('sheep', { lamb: true }), 50.5, VIEW_Y, -22.5, { tag: 'janje', orb: 'janje', hull: true }, -0.5, 0, 0, 0.68);
  });

  // ==================== 9. ZONE 7: JAJCE ROYAL FORTRESS - TVRĐAVA (3 words, Stage 2!) ====================
  const FORT_Y = 32.0;
  b.object(() => {
    const TV = { tag: 'tvrdjava', col: '#d4c9b2', bleed: '#afa288', pat: PAT.blocks, ps: 0.6, pool: 0.85, orb: 'tvrdjava' };
    const ROOF_T = { tag: 'tvrdjava', col: '#9e4c30', bleed: '#7a3720', pat: PAT.roof };
    // Curtain walls forming a rectangular citadel around (-6, FORT_Y, -88)
    box(30, 6.0, 2.2, -6, FORT_Y + 3.0, -76, TV); // South curtain wall facing town
    box(30, 6.0, 2.2, -6, FORT_Y + 3.0, -100, TV); // North curtain wall
    box(2.2, 6.0, 26, -20, FORT_Y + 3.0, -88, TV); // West wall
    box(2.2, 6.0, 26, 8, FORT_Y + 3.0, -88, TV); // East wall
    // Crenellations along south and east walls
    for (let cx = -19; cx <= 7; cx += 3.2) box(1.5, 1.1, 2.3, cx, FORT_Y + 6.5, -76, TV);
    // 4 Corner watchtowers
    for (const [tx, tz] of [[-20, -76], [8, -76], [-20, -100], [8, -100]]) {
      box(4.4, 9.2, 4.4, tx, FORT_Y + 4.6, tz, TV);
      A(hipRoofGeo(5.2, 5.2, 2.6), tx, FORT_Y + 9.2, tz, ROOF_T);
    }
    // Central royal keep (Donžon)
    box(7.5, 10.5, 6.8, -11, FORT_Y + 5.25, -92, TV);
    A(hipRoofGeo(8.5, 7.8, 3.2), -11, FORT_Y + 10.5, -92, ROOF_T);
  });

  // Old iron cannon ('top') on the south fortress rampart at (0, FORT_Y, -79.2)
  b.object(() => {
    A(CANNON, 0, FORT_Y, -79.3, { tag: 'top', edge: 40, jitter: 0.012, solid: false }); skip(4);
    // (to stand on: the barrel, as thick as it is drawn; the wheels; the carriage under it, and its trail, which is too steep)
    ghost(new THREE.CylinderGeometry(0.17, 0.235, 2.2, 10), 0, FORT_Y + 1.0, -78.9, { tag: 'top', orb: 'top' }, 0, Math.PI / 2 - 0.12, 0);
    for (const sx of [-0.6, 0.6]) ghost(CYL12, sx, FORT_Y + 0.6, -79.3, { tag: 'top' }, 0, 0, Math.PI / 2, [0.6, 0.14, 0.6]);
    ghost(BOX, 0, FORT_Y + 0.48, -79.14, { tag: 'top' }, 0, 0, 0, [0.69, 0.95, 1.1]); ghost(BOX, 0, FORT_Y + 0.36, -80.36, { tag: 'top', wall: true }, 0, -0.45, 0, [0.69, 0.3, 1.36]);
  });

  // Sunny fortress bench with visitor enjoying the warm spring sun ('toplo') at (-8.4, FORT_Y, -86): far enough from the south wall and its tower for the sun to stand over them
  for (const [w, h, d, x, y] of [[2.2, 0.08, 0.56, -8.4, 0.38], [0.1, 0.34, 0.46, -9.25, 0.17], [0.1, 0.34, 0.46, -7.55, 0.17], [1.6, 0.07, 0.06, -8.4, 0.2]]) box(w, h, d, x, FORT_Y + y, -86, { tag: 'props', col: WOOD_WARM[0], bleed: WOOD_WARM[1] });
  people.push({ kind: 'jajWarmSit', x: -8.4, y: FORT_Y + 0.01, z: -85.9, ry: 0.1, tag: 'toplo' });

  // Background spring townsfolk & strolling visitors (finale-coloured 'passerby')
  people.push({ kind: 'walk', x: 42.45, y: VIEW_Y + 0.06, z: -2, to: [42.45, 12], tag: 'passerby' });
  people.push({ kind: 'chat', x: -20, y: PLATEAU_Y + 0.06, z: -22, ry: 0.6, tag: 'passerby', woman: true });
  people.push({ kind: 'chat', x: -18.8, y: PLATEAU_Y + 0.06, z: -21.6, ry: -2.4, tag: 'passerby' });
  people.push({ kind: 'stand', x: 41.4, y: VIEW_Y + 0.44, z: -9.0, ry: -1.4, tag: 'passerby' });
  people.push({ kind: 'walk', x: -30, y: PLATEAU_Y + 0.06, z: -28, to: [-12, -28], tag: 'passerby', woman: true });

  // Extra scenic green trees around the hills & canyon ('hills')
  for (const [tx, ty, tz, s] of [
    [48, VIEW_Y, -38, 1.1], [62, VIEW_Y, -14, 1.0], [64, VIEW_Y, 44, 1.15],
    [-64, PLATEAU_Y, 42, 1.2], [-42, PLATEAU_Y, 48, 1.1], [-24, PLATEAU_Y, 36, 1.0],
    [-54, MID_Y, -62, 1.1], [14, MID_Y, -60, 1.05], [-26, FORT_Y, -84, 0.9], [14, FORT_Y, -86, 0.95],
  ]) {
    A(CYL, tx, ty + 1.8 * s, tz, { tag: 'hills', col: '#5c402c', bleed: '#422d1e' }, 0, 0, 0, [0.3 * s, 3.6 * s, 0.3 * s]);
    A(ICO, tx, ty + 4.3 * s, tz, { tag: 'hills', col: GRASS_LUSH[0], bleed: GRASS_LUSH[1], hull: true, sway: 5.5 }, 0, 0, 0, [2.2 * s, 2.0 * s, 2.2 * s]);
  }

  // What a word's picture needs to be known at a glance (built last, so that nothing above moves by its hair's breadth)
  // Blossoms on the two trees of `behar`, all over the side one looks at: a plain pink crown could be anything
  for (const [tx, tz, k, col, bleed] of [[-22, -15, 1.15, '#fffaf6', '#f2a9c3'], [-6, -14, 1.0, '#f9b3cb', '#dd6d95']]) b.object(() => {
    const CROWN = [[0, 4.0, 0, 2.0], [-1.2, 3.5, 0.7, 1.4], [1.2, 3.6, -0.6, 1.45], [0.2, 4.7, 0.3, 1.35]], set = [], d = V(0, 0, 0), q = new THREE.Quaternion();
    for (const [x, y, z, r] of CROWN) for (let i = 0, n = Math.round(r * r * 34); i < n; i++) {
      const up = 1 - (2 * i + 1) / n, a = i * 2.39996, w = Math.sqrt(1 - up * up); d.set(Math.cos(a) * w, up, Math.sin(a) * w);
      const p = d.clone().multiplyScalar(r * 1.01).add(V(x, y, z)).multiplyScalar(k); if (d.z < -0.3 || CROWN.some(([X, Y, Z, R]) => R !== r && p.distanceTo(V(X, Y, Z).multiplyScalar(k)) < R * k + 0.08)) continue;
      set.push(new THREE.Matrix4().compose(p, q.setFromUnitVectors(V(0, 0, 1), d).clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), i)), V(1, 1, 1).multiplyScalar(0.19 + 0.04 * Math.sin(i * 1.7))));
    }
    const BH = { tag: 'behar', col, bleed, solid: false, shadow: false, sway: 5.5, jitter: 0.008, inkFade: true };      // (the pen's lines go once it is coloured: from far away they made the crowns black and white)
    A(mergeGeometries(set.map((m) => BLOOM.clone().applyMatrix4(m))), tx, PLATEAU_Y, tz, BH); A(mergeGeometries(set.map((m) => new THREE.SphereGeometry(0.24, 6, 4).applyMatrix4(m))), tx, PLATEAU_Y, tz, { ...BH, col: '#e0a02c', bleed: '#b0641c', ink: false });
  });
  // The flowers the gardener waters, in the bed before him
  b.object(() => {
    const at = Array.from({ length: 15 }, (_, i) => [-12.5 + (i % 5) * 0.55 + 0.08 * Math.sin(i * 7), -27.55 + Math.floor(i / 5) * 0.55 + 0.07 * Math.sin(i * 4), 0.4 + 0.07 * Math.sin(i * 3)]), FL = { tag: 'zalijevati', solid: false, shadow: false, jitter: 0.006 };
    const put = (l, g, y = 0) => mergeGeometries(l.map(([x, z, h]) => g(h).translate(x, y + h, z)));
    A(all([...at.map(([x, z, h]) => new THREE.CylinderGeometry(0.018, 0.022, h - 0.2, 5).translate(x, 0.2 + (h - 0.2) / 2, z)), ...at.flatMap(([x, z]) => [-1, 1].map((s) => SPIKE.clone().scale(0.05, 0.22, 0.014).translate(0, 0.11, 0).rotateZ(s * 0.95).translate(x, 0.21, z)))]), 0, PLATEAU_Y, 0, { ...FL, col: '#5f9f4c', bleed: '#3b7031' });
    for (const [k, col, bleed] of [[0, '#e8503f', '#a92c22'], [1, '#f6a8c4', '#d0608c']]) A(put(at.filter((_, i) => i % 2 === k), () => BLOOM.clone().scale(0.13, 0.13, 1).rotateX(-2.2)), 0, PLATEAU_Y, 0, { ...FL, col, bleed });
    A(put(at, () => new THREE.SphereGeometry(0.036, 6, 5), 0.008), 0, PLATEAU_Y, 0, { ...FL, col: '#ffd23c', bleed: '#cf9512', ink: false });
  });
  // The way in for the bees and the board they land on, at each hive; greens and yellow apples in the baskets of the second stall
  b.object(() => { for (const hx of [-38, -36, -34]) { box(0.52, 0.08, 0.05, hx, PLATEAU_Y + 0.4, 33.57, { tag: 'kosnica', col: '#2a1d14', bleed: '#17100a', solid: false }); box(0.66, 0.05, 0.26, hx, PLATEAU_Y + 0.32, 33.47, { tag: 'kosnica', col: WOOD_WARM[0], bleed: WOOD_WARM[1] }); box(0.98, 0.05, 0.86, hx, PLATEAU_Y + 0.86, 34, { tag: 'kosnica', col: WOOD_DARK[0], bleed: WOOD_DARK[1], solid: false }); } });
  b.object(() => { for (const [x, col, bleed] of [[-18.2, '#7cb648', '#4a7d28'], [-16.8, '#f2c83e', '#c08c14']]) A(heap(new THREE.IcosahedronGeometry(0.14, 1)), x, PLATEAU_Y + 1.33, -25.4, { tag: 'pijaca', col, bleed, hull: true, shadow: false }); });
  // The cake at the picnic: pink cream in the middle, strawberries and cream on top; a slice of it on a plate
  b.object(() => {
    const KO = { tag: 'kolac', col: '#e8b878', bleed: '#c48f4d', hull: true }, WHITE = { ...KO, col: '#fff5e8', bleed: '#e3d4c0' }, PINK = { ...KO, col: '#f08aa4', bleed: '#c4486a', hull: false, solid: false }, RED = { ...KO, col: '#d93238', bleed: '#a31d22', shadow: false }, BERRY = () => new THREE.ConeGeometry(0.062, 0.11, 7), y = VIEW_Y;
    A(CAKE, 51.8, y + 0.235, 25.085, PINK, 0, 0, 0, [0.376, 0.05, 0.376]);
    A(all(Array.from({ length: 9 }, (_, i) => { const a = Math.PI + 0.6 + i * 0.633; return new THREE.SphereGeometry(0.055, 7, 5).scale(1, 0.75, 1).translate(Math.sin(a) * 0.29, 0, Math.cos(a) * 0.29); })), 51.8, y + 0.45, 25.1, WHITE);
    A(all([...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + 0.6 + i * 0.633; return BERRY().translate(Math.sin(a) * 0.29, 0, Math.cos(a) * 0.29); }), BERRY().scale(1.3, 1.2, 1.3).translate(0, -0.03, 0.04)]), 51.8, y + 0.53, 25.1, RED);
    A(CYL12, 51.62, y + 0.135, 24.32, { ...WHITE, col: '#dfe9f2', bleed: '#9fb3c4' }, 0, 0, 0, [0.29, 0.025, 0.29]);
    for (const [o, h, up, k] of [[KO, 0.1, 0.148, 1], [PINK, 0.045, 0.248, 1.01], [KO, 0.1, 0.293, 1], [WHITE, 0.06, 0.393, 1.03]]) A(SLICE, 51.46, y + up, 24.36, o, 0.25, 0, 0, [0.36 * k, h, 0.36 * k]);
    A(BERRY(), 51.69, y + 0.51, 24.3, RED);
  });
  // What the friend sings, floating up from her mouth
  b.object(() => { for (const [i, x, y, z, k] of [[1, 51.72, 1.34, 26.3, 1], [0, 51.36, 1.6, 26.36, 0.95], [1, 51.8, 1.86, 26.3, 0.9]]) A(NOTES[i], x, VIEW_Y + y, z, { tag: 'pjevati', col: '#3f78b8', bleed: '#264f80', hull: true, solid: false, shadow: false, sway: 0.14 }, -0.1, 0, 0.12 * Math.sin(x * 9), k); });

  // Above the weir: the higher water; on it stone piers, between them the sheets that run over the crest, and foam where they come down
  box(41.3, 0.1, 20.4, -55.35, WATER_LAKE - 0.075, 0, { tag: 'canyon', col: '#3ea38d', bleed: '#2a806d', pat: PAT.water, hatch: 0, water: true, ink: false });      // (from the lake to the crest)
  b.object(() => {
    const BR = { tag: 'brana', col: '#b8b0a0', bleed: '#8a8274', pat: PAT.blocks, ps: 0.9, orb: 'brana' }, SHEET = { tag: 'brana', col: '#f2fbfb', bleed: '#8fd0d2', pat: PAT.fall, hatch: 0.3, ink: false, solid: false, shadow: false }, FOAM = { tag: 'brana', col: '#ffffff', bleed: '#a9d9dc', hatch: 0.3, ink: false, solid: false, shadow: false };
    for (const [i, z] of [-9.65, -3.25, 3.25, 9.65].entries()) {      // (each of squared stones: a heavy foot, on it a row of them)
      box(2.7, 1.9, 0.86, -35.65, WATER_LAKE - 0.92, z, BR);
      for (const [k, x, w] of [[0, -34.7, 0.94], [1, -35.62, 0.86], [2, -36.52, 0.9]]) box(w, 0.3 + 0.05 * Math.sin(i * 2 + k * 3), 0.98 + 0.05 * Math.sin(i + k * 2), x, WATER_LAKE + 0.17, z, { ...BR, pat: 0, col: ['#c6beae', '#ada596', '#bab2a2'][(i + k) % 3], bleed: '#8f8778' }, 0.05 * Math.sin(i * 3 + k * 2));
    }
    for (const [z, w] of [[-7.95, 2.3], [-5.35, 2.5], [-1.75, 1.9], [0.15, 1.6], [1.95, 1.5], [5.0, 2.2], [7.75, 2.7]]) A(FALL, -34.72, WATER_UPPER + 0.01, z, SHEET, 0, 0, 0, [0.72 + 0.1 * Math.sin(z * 5), WATER_LAKE - WATER_UPPER + 0.02, w]);
    const puff = (n, x, dx, r) => mergeGeometries(Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, k = r * (0.7 + 0.45 * Math.abs(Math.sin(i * 2.3))); return new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.22, 0).scale(k * (0.9 + 0.3 * Math.sin(i * 1.3)), k * 0.62, k * 1.35).translate(x + dx * Math.sin(i * 3.1), 0, -9.6 + 19.2 * u); }));
    A(puff(38, -33.98, 0.1, 0.34), 0, WATER_UPPER, 0, FOAM); A(puff(30, -33.45, 0.22, 0.2), 0, WATER_UPPER, 0, FOAM); A(puff(15, -32.7, 0.45, 0.11), 0, WATER_UPPER, 0, FOAM);
    b.block(BOX, mat4(-34.5, WATER_UPPER + 0.2, 0, 0, 0, 0, [0.7, 0.75, 19.4]), { wall: true });      // (the bird stays in front of the falling water)
  });
  // The rays of the sun
  b.add(mergeGeometries(RAYS.map(([a, w, r0, r1]) => new THREE.ShapeGeometry(outline([[-w, r0], [w, r0], [0, r1]])).rotateZ(a))).rotateY(Math.PI), sunM, { tag: 'sun', col: '#ffc02e', bleed: '#ff9a26', hatch: 0, ink: false, solid: false });

  // ---- What was added when the things were redrawn (December 2026): the very last pieces, so that every piece above keeps its number ----
  // The rail the hoe leans on (it stays a drawing: the word names the hoe), and three eggs in the stork's nest
  b.object(() => {
    const RL = { tag: 'props', col: WOOD_WARM[0], bleed: WOOD_WARM[1] }, c = Math.cos(HOE_RY), s = Math.sin(HOE_RY), at = (along, back) => [HOE_AT[0] + c * along + s * back, HOE_AT[1] - s * along + c * back];      // (along the rail, and away from whoever looks at the hoe)
    for (const u of [-0.72, 0.72]) { const [x, z] = at(u, 0.265); box(0.09, 1.12, 0.09, x, PLATEAU_Y + 0.56, z, { ...RL, wall: true }, HOE_RY); }
    for (const [h, t] of [[1.02, 0.1], [0.55, 0.07]]) { const [x, z] = at(0, 0.265); box(1.7, t, 0.06, x, PLATEAU_Y + h, z, { ...RL, wall: true }, HOE_RY); }
  });
  b.object(() => { A(EGGS, -7.1, NEST_Y - 0.03, -22, { tag: 'props', ink: false, hull: true, solid: false, jitter: 0.004 }); });
  // The dandelions' toothed leaves, in a ring round the foot of each
  b.object(() => { A(mergeGeometries(DANDELIONS.map(([x, z, i]) => put(DANDY_LEAVES, x, VIEW_Y + 0.07, z, 1.05, i * 0.9))), 0, 0, 0, { tag: 'maslacak', solid: false, shadow: false, jitter: 0.004 }); });
  // An orange and half an orange before the jug of juice
  b.object(() => { A(ORANGES, 50.66, VIEW_Y + 0.115, 24.02, { tag: 'sok', edge: 40, jitter: 0.004, solid: false }, 0.2); ghost(BOX, 50.66, VIEW_Y + 0.19, 24.02, { tag: 'sok', wall: true }, 0.2, 0, 0, [0.36, 0.15, 0.18]); });
  // Blossoms on the two cherries and the two plums as well, fewer and larger: a tree in flower, not a ball on a stick (the plum's are white on white: their yellow middles show them)
  for (const [tx, tz, k, t, col, bleed] of [[-28, -16, 1.05, 'tresnja', '#fffaf8', '#e58fb0'], [-14, -15, 0.95, 'tresnja', '#fffaf8', '#e58fb0'], [-39, -16, 1.05, 'sljiva', '#ffffff', '#cfc4b4'], [-56, -24, 0.95, 'sljiva', '#ffffff', '#cfc4b4']]) b.object(() => {
    const CROWN_AT = [[0, 4.0, 0, 2.0], [-1.2, 3.5, 0.7, 1.4], [1.2, 3.6, -0.6, 1.45], [0.2, 4.7, 0.3, 1.35]], set = [], d = V(0, 0, 0), q = new THREE.Quaternion();
    for (const [x, y, z, r] of CROWN_AT) for (let i = 0, n = Math.round(r * r * 13); i < n; i++) {
      const up = 1 - (2 * i + 1) / n, a = i * 2.39996 + r, w = Math.sqrt(1 - up * up); d.set(Math.cos(a) * w, up, Math.sin(a) * w);
      const p = d.clone().multiplyScalar(r * 1.01).add(V(x, y, z)).multiplyScalar(k); if (d.z < -0.35 || d.y < -0.75 || CROWN_AT.some(([X, Y, Z, R]) => R !== r && p.distanceTo(V(X, Y, Z).multiplyScalar(k)) < R * k + 0.1)) continue;
      set.push(new THREE.Matrix4().compose(p, q.setFromUnitVectors(V(0, 0, 1), d).clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), i)), V(1, 1, 1).multiplyScalar(0.3 + 0.05 * Math.sin(i * 1.7))));
    }
    const BH = { tag: t, col, bleed, solid: false, shadow: false, sway: 5.5, jitter: 0.008, inkFade: true };
    A(mergeGeometries(set.map((m) => BLOOM.clone().applyMatrix4(m))), tx, PLATEAU_Y, tz, BH); A(mergeGeometries(set.map((m) => new THREE.SphereGeometry(0.26, 6, 4).applyMatrix4(m))), tx, PLATEAU_Y, tz, { ...BH, col: t === 'sljiva' ? '#f2c63c' : '#e8a02c', bleed: t === 'sljiva' ? '#a8a02c' : '#b0641c', ink: false });
  });

  // ==================== 10. ALL 72 ORBS, GATES & HAND-TUNED CAMERAS ====================
  // (also: what belongs to other words and takes its colour along in the picture, because without it one would not know what is seen)
  // Zone 1: Pliva Waterfall & Viewpoint (9)
  orbs.push({
    id: 'slap', focus: V(-8.0, 6.8, 0), size: 9.5, tags: ['slap'], shot: 'close',
    at: V(8.0, 6.5, 0), stage: 0,
    near: { p: [8.0, 0.5, 0], r: 10.0 },
    view: { from: [15.5, 8.4, 8.5], to: [15.5, 9.2, -7.5], look: [-8, 6.2, 0] },
  });
  orb('sedra', [-9.5, 6.5, -10.0], 8.5, ['sedra'], 'close', 13.0, {
    at: V(3.0, 5.0, -6.0), near: { p: [3.0, 0.5, -6.0], r: 9.0 },
    view: { from: [16, 8, 7], to: [16, 9, 1], look: [-9.5, 6, 0] },      // (the cliff on both sides of the fall, from the pool to its mossy top)
  });
  orb('duga', [0.5, 7.6, 0.4], 9.0, ['duga'], 'close', 9.0, {
    requires: ['slap'], at: V(12.0, 8.0, 3.0), near: { p: [12.0, 0.5, 3.0], r: 10.0 },
    view: { from: [20.5, 8.5, 7.5], to: [21, 9.5, -6], look: [0.5, 5.6, 0.4] },
  });
  orb('kap', [-3.6, 2.3, 1.7], 2.4, ['kap'], 'close', 4.5, {
    requires: ['slap'], at: V(1.0, 2.9, 5.0), swim: { p: [1.0, 0, 5.0], r: 7.0 },
    view: { from: [1.9, 2.8, 0.0], to: [1.5, 2.5, 2.7], look: [-3.4, 1.7, 1.8] },
  });
  orb('sjenica', [43, VIEW_Y + 2.2, -9], 4.5, ['sjenica'], 'close', VIEW_Y + 5.6, {
    at: V(38.5, VIEW_Y + 2.2, -9), near: { p: [38.5, VIEW_Y + 0.2, -9], r: 4.5 },
    view: { from: [33, VIEW_Y + 4.5, -15], to: [33, VIEW_Y + 5.0, -3], look: [43, VIEW_Y + 2.2, -9] },
  });
  orb('lala', [39.5, VIEW_Y + 0.6, 8.5], 2.6, ['lala'], 'close', VIEW_Y + 1.0, {
    near: { p: [39.5, VIEW_Y + 0.2, 8.5], r: 3.8 },
    view: { from: [35.5, VIEW_Y + 2.4, 11.5], to: [42.5, VIEW_Y + 2.4, 11.5], look: [39.5, VIEW_Y + 0.6, 8.5] },
  });
  orb('maslacak', [45, VIEW_Y + 0.4, 4.0], 2.4, ['maslacak'], 'close', VIEW_Y + 0.8, {
    near: { p: [45, VIEW_Y + 0.2, 4.0], r: 3.8 },
    view: { from: [41.5, VIEW_Y + 2.2, 7.2], to: [48.5, VIEW_Y + 2.2, 7.2], look: [45, VIEW_Y + 0.4, 4.0] },
  });
  orb('dvogled', [32.2, VIEW_Y + 1.5, -2.0], 1.6, ['dvogled'], 'close', VIEW_Y + 2.3, {
    near: { p: [33.5, VIEW_Y + 0.3, -2.0], r: 3.6 },
    view: { from: [29.4, VIEW_Y + 2.2, -0.2], to: [29.4, VIEW_Y + 2.2, -3.8], look: [32.2, VIEW_Y + 1.5, -2.0] },
  });
  orb('ruksak', [32.7, VIEW_Y + 1.3, 3.4], 1.6, ['ruksak'], 'close', VIEW_Y + 2.3, {
    near: { p: [34.0, VIEW_Y + 0.3, 3.4], r: 3.6 },
    view: { from: [35.2, VIEW_Y + 1.9, 4.9], to: [35.3, VIEW_Y + 1.9, 2.6], look: [32.5, VIEW_Y + 1.25, 3.4] },
  });

  // Zone 2: Wooden Watermills - Mlinčići (10)
  orb('mlin', [-52, WATER_UPPER + 3.0, 4.8], 6.5, ['mlin'], 'combo', WATER_UPPER + 6.2, {
    at: V(-52, PLATEAU_Y + 2.4, 10.5), near: { p: [-52, PLATEAU_Y + 0.2, 10.5], r: 5.5 },
    also: ['tocak', 'canyon'],
    view: { from: [-39.4, WATER_UPPER + 5.6, -4.4], to: [-40.2, WATER_UPPER + 5.4, -3.4], look: [-50.4, WATER_UPPER + 3.1, 5.2] },      // (from the stream, where its wheel is)
    wideView: { from: [-36, PLATEAU_Y + 12, 22], to: [-76, PLATEAU_Y + 12, 20], look: [-56, WATER_UPPER + 2.5, 0], lookTo: [-60, WATER_UPPER + 2.5, 0] },
  });
  orb('tocak', [-46, WATER_UPPER + 1.0, -3.15], 2.2, ['tocak'], 'close', WATER_UPPER + 2.2, {
    requires: ['mlin'], at: V(-46, WATER_UPPER + 2.4, -0.5), swim: { p: [-46, WATER_LAKE, -0.5], r: 5.5 },
    view: { from: [-43.5, WATER_UPPER + 2.6, 1.2], to: [-48.5, WATER_UPPER + 2.6, 1.2], look: [-46, WATER_UPPER + 1.0, -3.15] },
  });
  orb('mlinar', [-49.2, PLATEAU_Y + 1.1, -13.2], 1.8, ['mlinar'], 'close', PLATEAU_Y + 2.2, {
    also: ['vreca', 'mlin', 'tocak', 'canyon'], near: { p: [-49.2, PLATEAU_Y + 0.2, -13.2], r: 3.6 },
    view: { from: [-47.2, PLATEAU_Y + 2.2, -18.0], to: [-47.9, PLATEAU_Y + 2.25, -18.2], look: [-49.6, PLATEAU_Y + 1.0, -11.0] },      // (from the street: behind him the mills with their wheels)
  });
  orb('brasno', [-45.2, PLATEAU_Y + 0.8, -12.75], 1.6, ['brasno'], 'close', PLATEAU_Y + 1.4, {
    also: ['props'], at: V(-47.9, PLATEAU_Y + 1.4 + S.orb.hoverHeight, -12.2), near: { p: [-46.5, PLATEAU_Y + 0.2, -11.6], r: 3.6 },
    view: { from: [-44.4, PLATEAU_Y + 2.2, -9.9], to: [-46.4, PLATEAU_Y + 2.1, -9.7], look: [-45.7, PLATEAU_Y + 0.45, -12.8] },
  });
  orb('zito', [-59.2, PLATEAU_Y + 0.9, -13.5], 1.8, ['zito'], 'close', PLATEAU_Y + 1.8, {
    at: V(-57.0, PLATEAU_Y + 1.8 + S.orb.hoverHeight, -12.6), near: { p: [-57.0, PLATEAU_Y + 0.2, -12.6], r: 3.4 },
    view: { from: [-59.0, PLATEAU_Y + 1.9, -9.9], to: [-61.3, PLATEAU_Y + 1.9, -10.3], look: [-59.0, PLATEAU_Y + 0.72, -13.4] },
  });
  orb('vreca', [-52.2, PLATEAU_Y + 0.65, -13.3], 1.6, ['vreca'], 'close', PLATEAU_Y + 1.3, {
    at: V(-53.9, PLATEAU_Y + 1.3 + S.orb.hoverHeight, -12.4), near: { p: [-53.9, PLATEAU_Y + 0.2, -12.4], r: 3.4 },
    view: { from: [-50.9, PLATEAU_Y + 1.8, -9.9], to: [-52.3, PLATEAU_Y + 1.8, -9.6], look: [-52.2, PLATEAU_Y + 0.5, -13.2] },
  });
  orb('daska', [-49.5, PLATEAU_Y + 0.5, 13.4], 2.2, ['daska'], 'close', PLATEAU_Y + 1.0, {
    near: { p: [-49.5, PLATEAU_Y + 0.2, 13.4], r: 3.6 },
    view: { from: [-46.9, PLATEAU_Y + 2.8, 17.5], to: [-52.1, PLATEAU_Y + 2.8, 17.5], look: [-49.55, PLATEAU_Y + 0.3, 13.8] },
  });
  orb('brvno', [-55, PLATEAU_Y + 0.6, 0], 7.0, ['brvno'], 'close', PLATEAU_Y + 1.3, {
    at: V(-55, PLATEAU_Y + 2.3, 0), near: { p: [-55, PLATEAU_Y + 0.2, 0], r: 5.0 },
    view: { from: [-60.8, PLATEAU_Y + 5.0, 15.5], to: [-57.6, PLATEAU_Y + 5.8, 17], look: [-55, PLATEAU_Y + 0.4, 2.5] },
  });
  orb('brana', [-35.4, WATER_LAKE - 0.2, 0], 8.0, ['brana'], 'close', WATER_LAKE + 1.2, {
    at: V(-36, WATER_LAKE + 2.4, 0), swim: { p: [-39, WATER_LAKE, 0], r: 7.0 },
    also: ['canyon'], view: { from: [-29.4, WATER_UPPER + 1.95, 8.2], to: [-29.0, WATER_UPPER + 1.85, 7.4], look: [-36.5, WATER_UPPER + 0.5, 0.5] },      // (low over the lower water, so that one sees it fall from the higher one)
  });
  orb('izvor', [-66, PLATEAU_Y + 0.9, -16.2], 2.6, ['izvor'], 'close', PLATEAU_Y + 2.2, {
    near: { p: [-66, PLATEAU_Y + 0.2, -14.5], r: 3.8 },
    view: { from: [-63.4, PLATEAU_Y + 3.0, -11.0], to: [-68.6, PLATEAU_Y + 3.0, -11.0], look: [-66, PLATEAU_Y + 0.75, -16.0] },
  });

  // Zone 3: Pliva Lake & Spring Meadow (13)
  orb('labud', [-92, WATER_LAKE + 0.5, -6], 3.5, ['labud'], 'close', WATER_LAKE + 1.2, {
    at: V(-89.4, WATER_LAKE + 2.4, -8.6), swim: { p: [-90, WATER_LAKE, -7.6], r: 8.0 },
    view: { from: [-88.4, WATER_LAKE + 1.6, -2.8], to: [-90.2, WATER_LAKE + 1.45, -2.1], look: [-92.1, WATER_LAKE + 0.6, -5.9] },      // (near enough to see its neck and its bill)
  });
  orb('zaba', [-85.5, WATER_LAKE + 0.25, 6.2], 1.2, ['zaba'], 'close', WATER_LAKE + 0.6, {
    requires: ['lokvanj'], at: V(-84.0, WATER_LAKE + 2.0, 5.0), swim: { p: [-84.4, WATER_LAKE, 5.2], r: 5.0 },
    view: { from: [-83.7, WATER_LAKE + 1.2, 8.3], to: [-86.2, WATER_LAKE + 1.1, 8.7], look: [-85.5, WATER_LAKE + 0.35, 6.2] },
  });
  orb('lokvanj', [-86.5, WATER_LAKE + 0.15, 7.8], 3.4, ['lokvanj'], 'close', WATER_LAKE + 0.6, {
    at: V(-86.5, WATER_LAKE + 2.2, 7.8), swim: { p: [-86.5, WATER_LAKE, 7.8], r: 6.0 },
    view: { from: [-81, WATER_LAKE + 3.5, 12], to: [-91, WATER_LAKE + 3.5, 12], look: [-86.5, WATER_LAKE + 0.15, 7.8] },
  });
  orb('trska', [-81, WATER_LAKE + 1.2, 17], 3.5, ['trska'], 'close', WATER_LAKE + 2.4, {
    at: V(-81, WATER_LAKE + 2.6, 17), swim: { p: [-83, WATER_LAKE, 17], r: 6.0 },
    view: { from: [-87, WATER_LAKE + 3.2, 22], to: [-87, WATER_LAKE + 3.2, 12], look: [-81, WATER_LAKE + 1.2, 17] },
  });
  orb('vrba', [-79, PLATEAU_Y + 3.8, -18], 5.5, ['vrba'], 'combo', PLATEAU_Y + 7.2, {
    at: V(-75, PLATEAU_Y + 2.4, -18), near: { p: [-75, PLATEAU_Y + 0.2, -18], r: 4.8 },
    view: { from: [-70, PLATEAU_Y + 5.5, -10], to: [-88, PLATEAU_Y + 5.8, -10], look: [-79, PLATEAU_Y + 3.5, -18] },
    wideView: { from: [-64, PLATEAU_Y + 8.5, -1], to: [-88, PLATEAU_Y + 9.0, 1], look: [-78, PLATEAU_Y + 3.2, -17], lookTo: [-80, PLATEAU_Y + 3.2, -17] },
  });
  orb('pecati', [-81.5, PLATEAU_Y + 1.1, -6.0], 2.0, ['pecati'], 'close', PLATEAU_Y + 2.1, {
    also: ['udica', 'canyon'], near: { p: [-79.5, PLATEAU_Y + 0.1, -6.0], r: 3.8 },
    view: { from: [-86.0, PLATEAU_Y + 2.4, -11.2], to: [-87.0, PLATEAU_Y + 2.2, -10.0], look: [-82.6, PLATEAU_Y + 0.7, -5.4] },
  });
  orb('udica', [-83.5, PLATEAU_Y + 1.0, -3.5], 1.6, ['udica'], 'close', PLATEAU_Y + 1.6, {
    requires: ['pecati'], at: V(-79.9, PLATEAU_Y + 1.6 + S.orb.hoverHeight, -5.9), near: { p: [-79.5, PLATEAU_Y + 0.1, -6.0], r: 4.2 },
    view: { from: [-84.7, PLATEAU_Y + 1.5, -0.4], to: [-83.2, PLATEAU_Y + 1.4, -0.7], look: [-83.4, PLATEAU_Y + 1.1, -3.5] },
  });
  orb('kanta', [-81.1, PLATEAU_Y + 0.3, -4.95], 1.2, ['kanta'], 'close', PLATEAU_Y + 0.7, {
    requires: ['pecati'], near: { p: [-79.5, PLATEAU_Y + 0.1, -5.2], r: 3.6 },
    view: { from: [-79.2, PLATEAU_Y + 1.6, -3.2], to: [-82.5, PLATEAU_Y + 1.6, -3.2], look: [-81.1, PLATEAU_Y + 0.25, -4.95] },
  });
  orb('livada', [-52, PLATEAU_Y + 0.5, 34], 16.0, ['livada'], 'combo', PLATEAU_Y + 1.2, {
    also: ['djetelina', 'leptir'], at: V(-52, PLATEAU_Y + 2.4, 34), near: { p: [-52, PLATEAU_Y + 0.2, 34], r: 5.0 },
    view: { from: [-40, PLATEAU_Y + 7.5, 15], to: [-64, PLATEAU_Y + 8.5, 15], look: [-52, PLATEAU_Y + 0.5, 35] },
    wideView: { from: [-32, PLATEAU_Y + 12, 2], to: [-72, PLATEAU_Y + 14, 0], look: [-54, PLATEAU_Y + 1, 34] },      // (from the river: there no tree stands before it)
  });
  orb('djetelina', [-52.5, PLATEAU_Y + 0.2, 26], 2.4, ['djetelina'], 'close', PLATEAU_Y + 0.6, {
    near: { p: [-52.5, PLATEAU_Y + 0.2, 26], r: 3.8 },
    view: { from: [-49.5, PLATEAU_Y + 2.2, 29.5], to: [-55.5, PLATEAU_Y + 2.2, 29.5], look: [-52.5, PLATEAU_Y + 0.2, 26] },
  });
  orb('leptir', [-64, PLATEAU_Y + 1.3, 28], 2.6, ['leptir'], 'close', PLATEAU_Y + 2.0, {
    at: V(-66.4, PLATEAU_Y + 2.0 + S.orb.hoverHeight, 25.8), near: { p: [-64.8, PLATEAU_Y + 0.2, 27.2], r: 4.0 },
    view: { from: [-60.5, PLATEAU_Y + 2.5, 31.5], to: [-67.5, PLATEAU_Y + 2.5, 31.5], look: [-64, PLATEAU_Y + 1.3, 28] },
  });
  orb('kosnica', [-36, PLATEAU_Y + 0.9, 34], 3.4, ['kosnica'], 'close', PLATEAU_Y + 1.8, {
    also: ['pcela'], near: { p: [-36, PLATEAU_Y + 0.2, 31.5], r: 4.2 },
    view: { from: [-32, PLATEAU_Y + 2.6, 29.5], to: [-40, PLATEAU_Y + 2.6, 29.5], look: [-36, PLATEAU_Y + 0.9, 34] },
  });
  orb('pcela', [-36, PLATEAU_Y + 2.1, 33.2], 2.0, ['pcela'], 'close', PLATEAU_Y + 2.1, {
    requires: ['kosnica'], near: { p: [-36, PLATEAU_Y + 0.2, 31.5], r: 4.0 },
    view: { from: [-33.5, PLATEAU_Y + 2.3, 30.2], to: [-38.5, PLATEAU_Y + 2.3, 30.2], look: [-36, PLATEAU_Y + 2.0, 33.2] },
  });

  // Zone 4: Old Town, Orchards & Spring Market (14)
  orb('tresnja', [-28, PLATEAU_Y + 3.6, -16], 4.5, ['tresnja'], 'combo', PLATEAU_Y + 6.4, {
    at: V(-28, PLATEAU_Y + 2.4, -12.8), near: { p: [-28, PLATEAU_Y + 0.2, -12.8], r: 4.2 },
    view: { from: [-27.4, PLATEAU_Y + 4.6, -8.0], to: [-24.2, PLATEAU_Y + 4.9, -8.8], look: [-28, PLATEAU_Y + 3.6, -16] },      // (the big tree at -32.5 stays on the left)
    wideView: { from: [-17, PLATEAU_Y + 9, -1], to: [-25, PLATEAU_Y + 9, 0], look: [-21, PLATEAU_Y + 3.5, -15], lookTo: [-21, PLATEAU_Y + 3.5, -15.5] },      // (both cherries, one on each side of the white tree)
  });
  orb('sljiva', [-39, PLATEAU_Y + 3.6, -16], 4.5, ['sljiva'], 'combo', PLATEAU_Y + 6.4, {
    at: V(-39, PLATEAU_Y + 2.4, -12.8), near: { p: [-39, PLATEAU_Y + 0.2, -12.8], r: 4.2 },
    view: { from: [-34, PLATEAU_Y + 5.2, -9], to: [-44, PLATEAU_Y + 5.2, -9], look: [-39, PLATEAU_Y + 3.5, -16] },
    wideView: { from: [-32, PLATEAU_Y + 12, -4], to: [-62, PLATEAU_Y + 12, -10], look: [-44, PLATEAU_Y + 3.5, -18], lookTo: [-54, PLATEAU_Y + 3.5, -24] },
  });
  orb('behar', [-22, PLATEAU_Y + 4.4, -15], 4.8, ['behar'], 'combo', PLATEAU_Y + 7.0, {
    at: V(-22, PLATEAU_Y + 2.4, -12.0), near: { p: [-22, PLATEAU_Y + 0.2, -12.0], r: 4.2 },
    view: { from: [-18.6, PLATEAU_Y + 4.4, -4.6], to: [-20.6, PLATEAU_Y + 4.2, -4.2], look: [-22, PLATEAU_Y + 3.5, -15] },
    wideView: { from: [2, PLATEAU_Y + 10, -4], to: [-28, PLATEAU_Y + 10, -4], look: [-14, PLATEAU_Y + 4.0, -14], lookTo: [-22, PLATEAU_Y + 4.0, -15] },
  });
  orb('pupoljak', [-24.2, PLATEAU_Y + 1.1, -19.2], 1.4, ['pupoljak'], 'close', PLATEAU_Y + 1.6, {
    near: { p: [-24.2, PLATEAU_Y + 0.2, -18.5], r: 3.4 },
    view: { from: [-22.4, PLATEAU_Y + 1.8, -17.2], to: [-25.8, PLATEAU_Y + 1.8, -17.2], look: [-24.2, PLATEAU_Y + 1.1, -19.2] },
  });
  orb('korijen', [-32.5, PLATEAU_Y + 0.4, -13.0], 2.4, ['korijen'], 'close', PLATEAU_Y + 1.2, {
    at: V(-32.5, PLATEAU_Y + 1.2 + S.orb.hoverHeight, -10.7), near: { p: [-32.5, PLATEAU_Y + 0.2, -11.0], r: 3.8 },
    view: { from: [-29.4, PLATEAU_Y + 2.3, -8.4], to: [-30.6, PLATEAU_Y + 2.4, -7.9], look: [-32.5, PLATEAU_Y + 0.55, -13.0] },      // (far enough for all of them, and the foot of the trunk they hold)
  });
  orb('gnijezdo', [-7.1, NEST_Y + 0.25, -22], 1.8, ['gnijezdo'], 'close', NEST_Y + 1.0, {
    at: V(-5.5, NEST_Y + 1.4, -20.5), near: { p: [-7.1, NEST_Y + 0.2, -22], r: 5.5 },
    view: { from: [-3.5, NEST_Y + 2.4, -18.5], to: [-10.5, NEST_Y + 2.4, -18.5], look: [-7.1, NEST_Y + 0.4, -22] },
  });
  orb('roda', [-7.1, NEST_Y + 1.2, -22], 2.0, ['roda'], 'close', NEST_Y + 2.4, {
    requires: ['gnijezdo'], at: V(-7.1, NEST_Y + 3.0, -22), near: { p: [-7.1, NEST_Y + 0.2, -22], r: 6.0 },
    view: { from: [-3.5, NEST_Y + 2.6, -18.0], to: [-10.5, NEST_Y + 2.6, -18.0], look: [-7.1, NEST_Y + 1.2, -22] },
  });
  orb('lasta', [-22, PLATEAU_Y + 10.7, -25], 3.8, ['lasta'], 'close', PLATEAU_Y + 11.5, {
    at: V(-22, PLATEAU_Y + 8.0, -20), near: { p: [-22, PLATEAU_Y + 0.2, -20], r: 9.6 },
    view: { from: [-19.2, PLATEAU_Y + 14.0, -20.0], to: [-23.4, PLATEAU_Y + 13.8, -19.6], look: [-22, PLATEAU_Y + 10.9, -25] },
  });
  orb('pijaca', [-20, PLATEAU_Y + 1.6, -25.5], 5.5, ['pijaca'], 'close', PLATEAU_Y + 3.2, {
    also: ['korpa', 'jagoda'], at: V(-20, PLATEAU_Y + 2.4, -22.5), near: { p: [-20, PLATEAU_Y + 0.2, -22.5], r: 4.5 },
    view: { from: [-14, PLATEAU_Y + 4.2, -19.5], to: [-26, PLATEAU_Y + 4.2, -19.5], look: [-20, PLATEAU_Y + 1.5, -25.5] },
  });
  orb('korpa', [-22.5, PLATEAU_Y + 1.15, -25.4], 1.8, ['korpa'], 'close', PLATEAU_Y + 1.7, {
    requires: ['pijaca'], at: V(-22.5, PLATEAU_Y + 2.1, -23.6), near: { p: [-22.5, PLATEAU_Y + 0.2, -23.6], r: 3.6 },
    view: { from: [-20.5, PLATEAU_Y + 2.2, -22.6], to: [-24.5, PLATEAU_Y + 2.2, -22.6], look: [-22.5, PLATEAU_Y + 1.15, -25.4] },
  });
  orb('jagoda', [-22.5, PLATEAU_Y + 1.32, -25.4], 1.4, ['jagoda'], 'close', PLATEAU_Y + 1.8, {
    requires: ['korpa'], at: V(-21.0, PLATEAU_Y + 2.1, -23.8), near: { p: [-21.0, PLATEAU_Y + 0.2, -23.8], r: 3.6 },
    view: { from: [-21.0, PLATEAU_Y + 2.1, -23.2], to: [-23.8, PLATEAU_Y + 2.1, -23.2], look: [-22.5, PLATEAU_Y + 1.30, -25.4] },
  });
  orb('vrtlar', [-13.1, PLATEAU_Y + 1.1, -27.0], 1.8, ['vrtlar'], 'close', PLATEAU_Y + 2.2, {
    also: ['zalijevati'], near: { p: [-13.1, PLATEAU_Y + 0.2, -25.2], r: 3.6 },
    view: { from: [-10.2, PLATEAU_Y + 2.6, -31.0], to: [-11.2, PLATEAU_Y + 2.5, -31.4], look: [-12.6, PLATEAU_Y + 0.9, -27.0] },
  });
  orb('zalijevati', [-12.2, PLATEAU_Y + 0.9, -27.0], 1.8, ['zalijevati'], 'close', PLATEAU_Y + 1.9, {
    requires: ['vrtlar'], near: { p: [-12.2, PLATEAU_Y + 0.2, -25.2], r: 3.6 },
    view: { from: [-9.8, PLATEAU_Y + 2.9, -31.0], to: [-10.9, PLATEAU_Y + 2.8, -31.5], look: [-12.6, PLATEAU_Y + 1.15, -27.0] },
  });
  orb('motika', [-14.6, PLATEAU_Y + 0.75, -25.8], 1.5, ['motika'], 'close', PLATEAU_Y + 1.7, {
    near: { p: [-14.6, PLATEAU_Y + 0.2, -24.5], r: 3.4 },
    view: { from: [-12.3, PLATEAU_Y + 2.1, -24.2], to: [-12.5, PLATEAU_Y + 2.15, -23.7], look: [-14.45, PLATEAU_Y + 0.88, -25.75] },      // (from a little above: the blade shows its face)
  });

  // Zone 5: St. Luke's Bell Tower, Medvjed-kula & Catacombs (9)
  orb('zvonik', [-16, MID_Y + 9.5, -52], 9.0, ['zvonik'], 'close', MID_Y + 2.0, {
    also: ['zvono'], at: V(-16, MID_Y + 2.6, -47.5), near: { p: [-16, MID_Y + 0.2, -47.5], r: 5.0 },
    view: { from: [7.6, MID_Y + 12.5, -19.8], to: [-11.6, MID_Y + 13.4, -13], look: [-16, MID_Y + 10.2, -52] },      // (far enough for the whole tower, with its roof)
  });
  orb('zvono', [-16, MID_Y + 15.2, -52], 2.2, ['zvono'], 'close', MID_Y + 15.2, {
    requires: ['zvonik'], at: V(-16, MID_Y + 15.5, -48.5), near: { p: [-16, MID_Y + 13.5, -49.5], r: 5.5 },
    view: { from: [-14.6, MID_Y + 15.5, -46.6], to: [-16.9, MID_Y + 15.6, -46.4], look: [-16, MID_Y + 15.25, -52] },
  });
  orb('kamen', [-42, MID_Y + 4.8, -54], 7.5, ['kamen'], 'close', MID_Y + 10.6, {
    at: V(-36.5, MID_Y + 2.4, -50.5), near: { p: [-36.5, MID_Y + 0.2, -50.5], r: 4.8 },
    view: { from: [-30.5, MID_Y + 2.7, -46.3], to: [-31.7, MID_Y + 2.6, -45.6], look: [-35.5, MID_Y + 1.2, -52.0] },      // (the hewn blocks before the tower that is built of them)
  });
  orb('prolaz', [2.0, MID_Y + 4.0, -54], 6.5, ['prolaz'], 'close', MID_Y + 8.6, {
    also: ['svod', 'grb', 'kruna'], at: V(2.0, MID_Y + 2.4, -49.5), near: { p: [2.0, MID_Y + 0.2, -49.5], r: 4.8 },
    view: { from: [8.5, MID_Y + 6.0, -42], to: [-4.5, MID_Y + 6.0, -42], look: [2.0, MID_Y + 4.0, -54] },
  });
  orb('svod', [2.0, MID_Y + 5.2, -52.1], 3.8, ['svod'], 'close', MID_Y + 6.6, {
    requires: ['prolaz'], at: V(2.0, MID_Y + 2.4, -50.8), near: { p: [2.0, MID_Y + 0.2, -50.8], r: 4.5 },
    view: { from: [6.0, MID_Y + 5.8, -45.5], to: [-2.0, MID_Y + 5.8, -45.5], look: [2.0, MID_Y + 5.2, -52.1] },
  });
  orb('grb', [2.0, MID_Y + 7.2, -51.72], 2.0, ['grb'], 'close', MID_Y + 7.2, {
    requires: ['prolaz'], at: V(2.0, MID_Y + 7.2, -49.5), near: { p: [2.0, MID_Y + 0.2, -49.5], r: 8.0 },
    view: { from: [5.0, MID_Y + 7.6, -47.0], to: [-1.0, MID_Y + 7.6, -47.0], look: [2.0, MID_Y + 7.2, -51.72] },
  });
  orb('kruna', [2.0, MID_Y + 8.9, -51.72], 1.8, ['kruna'], 'close', MID_Y + 9.2, {
    requires: ['grb'], at: V(2.0, MID_Y + 9.4, -49.8), near: { p: [2.0, MID_Y + 8.3, -51.8], r: 5.5 },
    view: { from: [4.5, MID_Y + 9.4, -47.5], to: [-0.5, MID_Y + 9.4, -47.5], look: [2.0, MID_Y + 8.9, -51.72] },
  });
  orb('pecina', [-28, MID_Y + 2.2, -65.6], 5.5, ['pecina'], 'close', MID_Y + 5.5, {
    at: V(-28, MID_Y + 2.4, -62.0), near: { p: [-28, MID_Y + 0.2, -62.0], r: 4.5 },
    view: { from: [-22, MID_Y + 4.0, -57.5], to: [-34, MID_Y + 4.0, -57.5], look: [-28, MID_Y + 2.2, -65.6] },
  });
  orb('svijeca', [-29.6, MID_Y + 0.95, -64.6], 1.4, ['svijeca'], 'close', MID_Y + 1.5, {
    requires: ['pecina'], at: V(-29.6, MID_Y + 2.0, -63.0), near: { p: [-29.6, MID_Y + 0.2, -63.0], r: 3.6 },
    view: { from: [-28.9, MID_Y + 1.5, -62.9], to: [-29.7, MID_Y + 1.45, -62.75], look: [-29.6, MID_Y + 0.98, -64.6] },
  });

  // Zone 6: Vrbas Canyon, Raft & Spring Picnic (14)
  orb('kanjon', [82, 14, 18], 22.0, ['kanjon'], 'wide', 16.0, {
    also: ['canyon'], at: V(48, VIEW_Y + 2.4, 12), near: { p: [48, VIEW_Y + 0.2, 12], r: 5.0 },
    wideView: { from: [20.5, 19, 40], to: [20.5, 17, 47], look: [20.5, 6, 115], lookTo: [20.5, 6, 115] },      // (along the river, where it runs between two walls)
  });
  orb('splav', [26, 0.4, 20], 3.8, ['splav'], 'close', 0.8, {
    at: V(26, 2.2, 20), swim: { p: [26, 0, 20], r: 6.5 },
    view: { from: [20.8, 3.4, 23.8], to: [20.8, 3.4, 16.4], look: [26, 0.3, 20] },
  });
  orb('veslo', [26.8, 0.5, 19.9], 2.2, ['veslo'], 'close', 1.0, {
    requires: ['splav'], at: V(26.8, 2.2, 21.8), swim: { p: [26.8, 0, 21.8], r: 6.0 },
    view: { from: [22.5, 2.8, 23.5], to: [29.5, 2.8, 23.5], look: [26.8, 0.4, 19.9] },
  });
  orb('sator', [58, VIEW_Y + 1.2, 20], 3.6, ['sator'], 'close', VIEW_Y + 2.6, {
    at: V(54.5, VIEW_Y + 2.2, 20), near: { p: [54.5, VIEW_Y + 0.2, 20], r: 4.2 },
    view: { from: [51.5, VIEW_Y + 3.2, 24.5], to: [51.5, VIEW_Y + 3.2, 15.5], look: [58, VIEW_Y + 1.1, 20] },
  });
  orb('prostirka', [51, VIEW_Y + 0.15, 25], 3.4, ['prostirka'], 'close', VIEW_Y + 0.6, {
    near: { p: [51, VIEW_Y + 0.2, 22.5], r: 4.0 },
    view: { from: [46.5, VIEW_Y + 3.2, 21.0], to: [55.5, VIEW_Y + 3.2, 21.0], look: [51, VIEW_Y + 0.2, 25] },
  });
  orb('gitara', [50.0, VIEW_Y + 0.95, 25.6], 1.5, ['gitara'], 'close', VIEW_Y + 1.9, {
    requires: ['svirati'], near: { p: [50.0, VIEW_Y + 0.2, 24.0], r: 3.6 },
    view: { from: [52.2, VIEW_Y + 1.6, 27.4], to: [51.4, VIEW_Y + 1.3, 28.2], look: [49.95, VIEW_Y + 0.55, 26.0] },
  });
  orb('svirati', [49.8, VIEW_Y + 1.0, 25.8], 1.8, ['svirati'], 'close', VIEW_Y + 2.1, {
    also: ['gitara'], near: { p: [49.8, VIEW_Y + 0.2, 24.0], r: 3.8 },
    view: { from: [52.3, 5.58, 28.75], to: [52.95, 5.58, 27.9], look: [49.81, 4.88, 25.81] },      // (from the front)
  });
  orb('pjevati', [52.2, VIEW_Y + 1.0, 26.0], 1.8, ['pjevati'], 'close', VIEW_Y + 2.1, {
    also: ['svirati', 'gitara'], near: { p: [52.2, VIEW_Y + 0.2, 24.0], r: 3.8 },
    view: { from: [51.4, 5.7, 30.4], to: [52.2, 5.7, 30.3], look: [51.2, 5.0, 26.0] },      // (both of them: she sings to his guitar)
  });
  orb('sok', [50.6, VIEW_Y + 0.35, 24.4], 1.2, ['sok'], 'close', VIEW_Y + 0.8, {
    requires: ['prostirka'], near: { p: [50.6, VIEW_Y + 0.2, 23.2], r: 3.4 },
    view: { from: [48.8, VIEW_Y + 1.6, 22.4], to: [52.2, VIEW_Y + 1.6, 22.4], look: [50.6, VIEW_Y + 0.35, 24.4] },
  });
  orb('kolac', [51.8, VIEW_Y + 0.28, 25.1], 1.2, ['kolac'], 'close', VIEW_Y + 0.7, {
    requires: ['prostirka'], near: { p: [51.8, VIEW_Y + 0.2, 23.4], r: 3.4 },
    view: { from: [50.8, VIEW_Y + 1.5, 22.7], to: [52.6, VIEW_Y + 1.5, 22.7], look: [51.75, VIEW_Y + 0.25, 24.75] },
  });
  orb('koza', [54, VIEW_Y + 0.8, -26], 2.0, ['koza'], 'close', VIEW_Y + 1.6, {
    near: { p: [54, VIEW_Y + 0.2, -24.2], r: 3.8 },
    view: { from: [50.5, VIEW_Y + 2.2, -23.0], to: [57.5, VIEW_Y + 2.2, -23.0], look: [54, VIEW_Y + 0.8, -26] },
  });
  orb('janje', [50.5, VIEW_Y + 0.5, -22.5], 1.6, ['janje'], 'close', VIEW_Y + 1.1, {
    near: { p: [50.5, VIEW_Y + 0.2, -21.2], r: 3.6 },
    view: { from: [49.0, VIEW_Y + 1.25, -20.6], to: [50.6, VIEW_Y + 1.2, -20.5], look: [50.5, VIEW_Y + 0.42, -22.5] },      // (near enough to see what it is)
  });
  orb('zelena', [54, VIEW_Y + 0.5, -6], 18.0, ['zelena'], 'combo', VIEW_Y + 1.2, {
    at: V(54, VIEW_Y + 2.4, -6), near: { p: [54, VIEW_Y + 0.2, -6], r: 5.0 },
    view: { from: [46.5, VIEW_Y + 8, 10], to: [47.5, VIEW_Y + 9, -17], look: [60, VIEW_Y + 0.5, -6] },
    wideView: { from: [26, VIEW_Y + 22, 34], to: [26, VIEW_Y + 22, -34], look: [56, VIEW_Y + 1, 0], lookTo: [56, VIEW_Y + 1, -18] },
  });
  orb('cetiri', [66, VIEW_Y + 3.2, 24], 10.5, ['cetiri'], 'close', VIEW_Y + 5.8, {
    at: V(61, VIEW_Y + 2.4, 24), near: { p: [61, VIEW_Y + 0.2, 24], r: 5.0 },
    view: { from: [39, VIEW_Y + 9.5, 25], to: [40.5, VIEW_Y + 11, 18], look: [66, VIEW_Y + 3.0, 24] },      // (all four in the picture)
  });

  // Zone 7: Jajce Royal Fortress (3 words, Stage 2!)
  orb('top', [0, FORT_Y + 0.9, -79.2], 2.2, ['top'], 'close', FORT_Y + 1.8, {
    near: { p: [0, FORT_Y + 0.2, -81.5], r: 4.0 },
    view: { from: [3.4, FORT_Y + 1.8, -81.0], to: [3.5, FORT_Y + 1.74, -79.7], look: [0, FORT_Y + 0.7, -78.9] },      // (from its side: the barrel at its full length)
  });
  orb('toplo', [-8.4, FORT_Y + 1.0, -85.9], 2.0, ['toplo'], 'close', FORT_Y + 2.1, {
    also: ['sun'], near: { p: [-8.4, FORT_Y + 0.2, -84.2], r: 3.8 },
    view: { from: [-11.9, FORT_Y + 0.36, -87.9], to: [-11.6, FORT_Y + 0.35, -88.1], look: [-7.2, FORT_Y + 2.4, -84.2] },      // (from below, so that the sun he sits in is in the picture with all its rays)
  });
  // Stage 2 (LAST WORD): 'tvrdjava' on Jajce Royal Fortress
  orb('tvrdjava', [-6, FORT_Y + 4.5, -88], 16.0, ['tvrdjava'], 'combo', FORT_Y + 1.0, {
    stage: 2, at: V(-2, FORT_Y + 2.6, -86), near: { p: [-2, FORT_Y + 0.2, -86], r: 6.5 },
    view: { from: [24, FORT_Y + 12, -60], to: [-28, FORT_Y + 14, -58], look: [-6, FORT_Y + 4.5, -88] },
    wideView: { from: [32, FORT_Y + 20, -48], to: [-36, FORT_Y + 20, -48], look: [-6, FORT_Y + 4.0, -88], lookTo: [-6, FORT_Y + 4.0, -88] },
  });

  // Set paint source for every orb tag & sky/sun before b.finish(scene)
  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone();
  tag('sun').source = sunPos.clone();

  b.finish(scene);
  tag('duga').mesh.visible = false;

  return {
    colliders: b.colliders,
    orbs,
    people,
    animals,
    clouds,
    smoke,
    start: V(33.8, VIEW_Y + 0.34, 0.0),
    fleur: V(-6, FORT_Y + 14.0, -86),
    sunPos,
    movers: [],
    // Jajce-specific animated handles for jajce.js
    wheels,
    raft: { g: raftG, home: V(26.0, 0.14, 20.0) },
    swans,
    butterflies,
    bees,
    swallows,
    frog: frogG,
    frogHomeY: WATER_LAKE + 0.16,
    petalEmitters,
    rainbow: tag('duga'),
  };
}
