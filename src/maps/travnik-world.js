// Travnik (summer): 3D storybook world built to Mostar/Sarajevo/Jajce standards.
// North is -z (Stari Grad Travnik & Mount Vlašić), South is +z (Lašva River valley), Plava voda spring at (0, 0).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, PAT, tag, rng, shared, paintGeo, washMat, addHull } from '../paper.js';
import * as small from './small.js';
import S from '../settings.js';
import { beast, jointed, moving } from '../fauna.js';
import { tinted, put, JUG as GLASS_JUG, LEMONADE, LEMONS } from './things.js';

export const TOWN_Y = 4.0;
export const PLAVA_WATER_Y = 1.6;
export const FOOTHILL_Y = 14.0;
export const FORT_Y = 26.0;
export const SUN_TRAVNIK = new THREE.Vector3(-0.55, 0.66, 0.51).normalize();

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mat4(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
  );
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
const CYL12 = new THREE.CylinderGeometry(1, 1, 1, 12);
const CYL16 = new THREE.CylinderGeometry(1, 1, 1, 16);
const CONE8 = new THREE.ConeGeometry(1, 1, 8);
const ICO = new THREE.IcosahedronGeometry(1, 1);
const PUFF = new THREE.SphereGeometry(1, 8, 5);      // (a cloud is made of these)
const DODE = new THREE.DodecahedronGeometry(1, 0);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const SPOT = new THREE.OctahedronGeometry(1, 0);
const PANE = new THREE.PlaneGeometry(1, 1);
const HEMI = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const HORN = new THREE.TorusGeometry(1, 0.2, 5, 9, Math.PI * 1.25);
// a hill of radius 1 and height 1: a soft top and slopes that run out into the meadow, a little uneven
const HILL = (() => {
  const N = 20, g = new THREE.LatheGeometry([1, 0.84, 0.67, 0.5, 0.33, 0.17, 0].map((r) => new THREE.Vector2(r, Math.cos(r * Math.PI / 2) ** 1.7)), N), p = g.attributes.position, m = p.count / (N + 1);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), k = 1 + 0.09 * r * Math.sin(2 * a + 1) + 0.05 * r * Math.sin(5 * a), up = 1 + 0.5 * r * (1 - r) * Math.sin(3 * a + 2); p.setXYZ(i, x * k, p.getY(i) * up, z * k); }
  g.computeVertexNormals();
  const n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let j = 0; j < m; j++) { const e = N * m + j; v.fromBufferAttribute(n, j).add(w.fromBufferAttribute(n, e)).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(e, v.x, v.y, v.z); }      // (no seam)
  return g;
})();
// the rock under the fortress: a flat top of radius 1 at height 1, rough sides that get wider towards the ground
const CRAG = (() => {
  const N = 13, RINGS = [[1, 1], [0.8, 1.04], [0.56, 1.1], [0.3, 1.2], [0, 1.27]], p = [], up = [0, 1, 0];
  const at = (i, j) => { const k = i % N, a = (k + (j ? 0.3 * Math.sin(k * 5 + j * 2) : 0)) / N * Math.PI * 2, r = RINGS[j][1] * (j ? 1 + 0.06 * Math.sin(k * 2.4 + j * 1.9) + 0.04 * Math.sin(k * 4.1 + j * 3.3) : 1); return [Math.cos(a) * r, RINGS[j][0] + (j && j < 4 ? 0.045 * Math.sin(k * 3 + j) : 0), Math.sin(a) * r]; };
  for (let i = 0; i < N; i++) { p.push(...up, ...at(i + 1, 0), ...at(i, 0)); for (let j = 0; j < 4; j++) p.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
})();
const FOAM = (() => { const s = new THREE.Shape(), N = 5; s.moveTo(-0.5, 0); for (let i = 0; i < N; i++) s.quadraticCurveTo(-0.5 + (i + 0.5) / N, 0.55 + (i % 2) * 0.35, -0.5 + (i + 1) / N, i < N - 1 ? 0.12 : 0); for (let i = N - 1; i >= 0; i--) s.quadraticCurveTo(-0.5 + (i + 0.4) / N, -0.5 - (i % 3) * 0.2, -0.5 + i / N, i ? -0.1 : 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 3 }).rotateX(Math.PI / 2).translate(0, 0.5, 0); })();      // (a wavy band of foam across a stream)
const DOME = new THREE.SphereGeometry(1, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2);      // (a pebble of which one sees only the upper half)
// a round thing that lies flat, never quite round: the stones on the bottom of clear water, and the water
const round = (a, k) => 1 + 0.08 * Math.sin(2 * a + k) + 0.05 * Math.sin(3 * a + k * 2.3);
const puddle = (n, k) => { const g = new THREE.CircleGeometry(1, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = round(Math.atan2(z, x), k); p.setXYZ(i, x * f, 0, z * f); } return g; };
const POOL = puddle(40, 1), STONES = [0.4, 2.1, 4].map((k) => puddle(10, k));
const tube = (pts, n, r, m = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), n, r, m);
const lathe = (profile, n) => new THREE.LatheGeometry(profile.map((v) => new THREE.Vector2(...v)), n);
const all = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));      // several pieces of one colour as one
const TEAPOT = all([lathe([[0, 0], [0.15, 0], [0.22, 0.09], [0.23, 0.18], [0.16, 0.3], [0.09, 0.34], [0, 0.36]], 11), new THREE.IcosahedronGeometry(0.045, 0).translate(0, 0.39, 0), tube([[0.17, 0.1, 0], [0.3, 0.16, 0], [0.38, 0.32, 0]], 4, 0.034, 5), tube([[-0.16, 0.28, 0], [-0.34, 0.27, 0], [-0.35, 0.1, 0], [-0.19, 0.08, 0]], 7, 0.024, 5)]);
// n pointed strands in a ring: r from the middle, leaning out by t, each w wide, l long and d thick
const SPIKE = new THREE.ConeGeometry(1, 1, 4, 1, true), tips = (n, r, t, y, w, l, d, a0 = 0) => Array.from({ length: n }, (_, i) => SPIKE.clone().scale(w, l, d).translate(0, l / 2, 0).rotateX(t).translate(0, y, r).rotateY(a0 + (i / n) * Math.PI * 2));
const STRAW = mergeGeometries([...tips(9, 0.12, 2.3, 4.12, 0.26, 1.05, 0.07), ...tips(12, 0.72, 2.42, 3.4, 0.34, 1.25, 0.08, 0.3), ...tips(15, 1.33, 2.54, 2.5, 0.36, 1.25, 0.08), ...tips(18, 1.86, 2.68, 1.55, 0.36, 1.2, 0.08, 0.2)]);      // the hay of a stack, combed down in four rows
const CUKE = lathe([[0.03, -0.5], [0.62, -0.46], [1, -0.28], [0.96, 0.28], [0.55, 0.46], [0.03, 0.5]], 8), STALK = mergeGeometries(tips(5, 0.012, 1.3, 0, 0.035, 0.11, 0.012));      // a cucumber; the green star on a tomato
const BELL = lathe([[0.02, 0], [0.7, 0], [0.8, 0.04], [0.62, 0.24], [0.5, 0.56], [0.42, 0.82], [0.24, 0.97], [0.02, 1]], 12);
// half a pair of scissors, lying flat: its blade with the shank, and the ring for the finger (k: which half)
const HALF = [1, -1].map((k) => { const s = new THREE.Shape(); [[0.38, 0.004], [0.05, 0.036], [-0.05, 0.03], [-0.19, -0.014], [-0.18, -0.046], [-0.05, -0.008], [0.05, -0.012]].forEach(([x, y], i) => (i ? s.lineTo(x, y * k) : s.moveTo(x, y * k))); s.closePath(); return [new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false }).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.07, 0.019, 5, 12).scale(1.2, 0.95, 1).rotateX(Math.PI / 2).translate(-0.255, -0.011, -0.05 * k)]; });
const CAN = lathe([[0, 0], [0.25, 0], [0.28, 0.05], [0.28, 0.58], [0.15, 0.78], [0.15, 0.9], [0.2, 0.97], [0.16, 0.97], [0.13, 0.88]], 12);      // a milk can
const BERRY = all(Array.from({ length: 9 }, (_, i) => { const y = 1 - (i + 0.5) / 4.5, r = Math.sqrt(1 - y * y), a = i * 2.4; return new THREE.IcosahedronGeometry(0.42, 0).translate(Math.cos(a) * r * 0.66, y * 0.72, Math.sin(a) * r * 0.66); }));
// what is painted on the wall panels of the mosque: a flower with six petals, its stalk with two leaves, small stars above and below it; the field they are on, with a wavy edge
const flatly = (...outlines) => new THREE.ShapeGeometry(outlines.map((pts) => new THREE.Shape(pts.map((v) => new THREE.Vector2(...v)))));
const BLOSSOM = flatly(Array.from({ length: 48 }, (_, i) => { const a = i / 24 * Math.PI, r = 0.35 + 0.15 * Math.cos(a * 6); return [Math.sin(a) * r, Math.cos(a) * r]; }));
const SPRIG = flatly([[-0.035, -0.5], [0.035, -0.5], [0.035, 0.5], [-0.035, 0.5]], ...[1, -1].map((s) => [[0.03, -0.32], [0.24, -0.26], [0.42, 0], [0.44, 0.2], [0.22, 0.08], [0.06, -0.12]].map(([x, y]) => [x * s, y])));
const STARS = flatly(...[[0, 1.66], [0, -1.66], [-0.54, 1.22], [0.54, 1.22], [-0.54, -1.22], [0.54, -1.22]].map(([x, y]) => Array.from({ length: 8 }, (_, i) => { const a = i / 4 * Math.PI, r = i % 2 ? 0.07 : 0.2; return [x + Math.sin(a) * r, y + Math.cos(a) * r]; })));
// a leather bag, seen from the front, its foot at y = 0: wider below, with round corners; the flap that closes it, and the thin strap one carries it by
const soft = (depth, bevel, draw) => { const s = new THREE.Shape(); draw(s); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, -depth / 2); };
const BAG = soft(0.15, 0.035, (s) => { s.moveTo(-0.22, 0.035); s.lineTo(0.22, 0.035); s.quadraticCurveTo(0.325, 0.04, 0.31, 0.15); s.quadraticCurveTo(0.285, 0.33, 0.225, 0.42); s.quadraticCurveTo(0, 0.46, -0.225, 0.42); s.quadraticCurveTo(-0.285, 0.33, -0.31, 0.15); s.quadraticCurveTo(-0.325, 0.04, -0.22, 0.035); });
const BAGFLAP = soft(0.17, 0.02, (s) => { s.moveTo(-0.265, 0.45); s.quadraticCurveTo(0, 0.495, 0.265, 0.45); s.quadraticCurveTo(0.315, 0.34, 0.305, 0.27); s.quadraticCurveTo(0.27, 0.17, 0.1, 0.165); s.lineTo(-0.1, 0.165); s.quadraticCurveTo(-0.27, 0.17, -0.305, 0.27); s.quadraticCurveTo(-0.315, 0.34, -0.265, 0.45); });
const BAGSTRAP = tube([[-0.25, 0.4, 0], [-0.262, 0.52, 0], [-0.2, 0.68, 0], [0, 0.745, 0], [0.2, 0.68, 0], [0.262, 0.52, 0], [0.25, 0.4, 0]], 22, 0.0125, 6).scale(1, 1, 2);
const GABLE = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.5, 0], [0.5, 0], [0, 1]].map((v) => new THREE.Vector2(...v))), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
const LOBED = new THREE.ExtrudeGeometry(new THREE.Shape(Array.from({ length: 112 }, (_, i) => { const a = i / 56 * Math.PI, k = 0.455 + 0.045 * Math.abs(Math.cos(a * 7)); return new THREE.Vector2(Math.cos(a) * k, Math.sin(a) * k); })), { depth: 1, bevelEnabled: false });
const LEAFLET = flatly([[0, 0], [0.09, 0.05], [0.2, 0.075], [0.31, 0.03], [0.37, 0], [0.31, -0.03], [0.2, -0.075], [0.09, -0.05]]);
const GRATE = all([...Array.from({ length: 17 }, (_, i) => new THREE.CylinderGeometry(0.018, 0.018, 1.16, 5).rotateX(Math.PI / 2).translate(-1.32 + i * 0.165, 0, 0)), ...[-0.42, 0.42].map((z) => new THREE.CylinderGeometry(0.022, 0.022, 2.92, 5).rotateZ(Math.PI / 2).translate(0, -0.03, z))]);
const CEVAPI = all(Array.from({ length: 12 }, (_, i) => new THREE.CapsuleGeometry(0.062, 0.2, 2, 7).rotateX(Math.PI / 2).rotateY(0.25 * Math.sin(i * 2.3)).translate(-1.1 + (i % 4) * 0.34 + 0.05 * Math.sin(i * 5), 0, (Math.floor(i / 4) - 1) * 0.33)));
const POT = all([lathe([[0, 0], [0.31, 0], [0.35, 0.05], [0.35, 0.4], [0.39, 0.42], [0.39, 0.45], [0.33, 0.45], [0.33, 0.36]], 14), ...[-1, 1].map((s) => new THREE.TorusGeometry(0.075, 0.022, 5, 8, Math.PI).rotateX(Math.PI / 2).rotateY(s * Math.PI / 2).translate(s * 0.35, 0.3, 0))]);
// the railing of the balcony: posts, and thin bars between them under the rail
const BARS = all([...Array.from({ length: 13 }, (_, i) => [-2.22 + i * 0.37, 0.95]), ...[-2.22, 2.22].flatMap((x) => [0, 0.32, 0.64].map((z) => [x, z - 0.35]))].map(([x, z], i) => new THREE.BoxGeometry(i % 12 || i > 12 ? 0.075 : 0.18, i % 12 || i > 12 ? 0.82 : 1.05, i % 12 || i > 12 ? 0.075 : 0.18).translate(x, 0, z)));
// a figure of the clock, .17 wide and .3 high, made of strokes
const STROKE = { a: [0, 0.15, 0], b: [0.085, 0.075, 1], c: [0.085, -0.075, 1], d: [0, -0.15, 0], e: [-0.085, -0.075, 1], f: [-0.085, 0.075, 1], g: [0, 0, 0] };
const figure = (strokes, x = 0) => [...strokes].map((k) => { const [u, v, up] = STROKE[k]; return new THREE.BoxGeometry(up ? 0.052 : 0.222, up ? 0.2 : 0.052, 0.1).translate(u + x, v, 0); });
const HOURS = { 0: all([...figure('bc', -0.17), ...figure('abged', 0.12)]), 3: all(figure('abgcd')), 6: all(figure('afgedc')), 9: all(figure('abcdfg')) };

// ---- Things redrawn so that one knows them at a glance. Each is ONE shape in its own colours (tinted: see ./things.js), for one Builder.add, standing on y = 0
// round x = z = 0. What the old pieces were for the bird (to stand on, to bump into) is put back as blocks where the thing is built ----
const cube = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => put(BOX, x, y, z, [w, h, d], ry, rx, rz);
const rod = (x, y, z, r, h, ry = 0, rx = 0, rz = 0) => put(CYL12, x, y, z, [r, h, r], ry, rx, rz);      // stands; rx = PI / 2 lays it along z, rz = PI / 2 along x
const BEAD = new THREE.SphereGeometry(1, 6, 4), bead = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => put(BEAD, x, y, z, [sx, sy, sz], ry, rx, rz);
const ball = (x, y, z, sx, sy = sx, sz = sx) => put(SPHERE, x, y, z, [sx, sy, sz]);
const sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// a skin over a grid of points: at(u, v), u and v from 0 to 1, gives [x, y, z]; its outside is where "along u" x "along v" points
const skin = (n, m, at) => {
  const p = [], ix = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(...at(i / n, j / m));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, c = a + m + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
// a flat piece drawn from above as (x, z), t thick, lying on y = 0
const lying = (pts, t) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))), { depth: t, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, t, 0);

// A slipper, 1 long, its pointed toe (turned up) to +z: the sole, the upper over the front half with the dark opening for the foot, a golden hem round the opening,
// a flower stitched on in gold, a golden bead on the toe
const slipper = (col, low) => {
  const half = (z) => (z < -0.3 ? 0.15 * Math.sqrt(Math.max(0, 1 - ((z + 0.3) / 0.2) ** 2)) : z < 0.05 ? 0.15 + 0.035 * sm((z + 0.3) / 0.35) : 0.185 * Math.cos(Math.min(1, (z - 0.05) / 0.45) * Math.PI / 2) ** 0.75);
  const lift = (z) => 0.1 * Math.max(0, (z - 0.28) / 0.22) ** 2;
  const outline = (k, to) => { const zs = Array.from({ length: 17 }, (_, i) => -0.5 + (to + 0.5) * i / 16); return [...zs.map((z) => [half(z) * k, z * k]), ...zs.slice(1, to < 0.5 ? 17 : 16).reverse().map((z) => [-half(z) * k, z * k])]; };
  const bend = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + lift(p.getZ(i))); g.computeVertexNormals(); return g; };
  const z0 = (a) => -0.14 + 0.13 * Math.sin(a), P = (u, a) => { const z = z0(a) + (0.5 - z0(a)) * u, h = 0.2 * (1 - u) ** 0.85 + 0.008; return [half(z) * 0.97 * Math.cos(a), 0.034 + h * Math.sin(a) + lift(z), z]; };      // the upper: u from the opening to the toe, a across it
  const G = ['#f6cd4c', '#b8881c'], parts = [
    [bend(lying(outline(1, 0.5), 0.034)), '#b98a52', '#7a5630'],
    [lying(outline(0.88, 0.1), 0.012).translate(0, 0.03, 0), '#f3dfb4', '#c9ae78'],
    [skin(12, 10, (u, v) => P(u, Math.PI * (1 - v))), col, low],
    [skin(1, 10, (u, v) => (u ? P(0.07, Math.PI * (1 - v)) : [0, 0.042, -0.07])), '#4a121e', '#2c0a12'],
    [tube(Array.from({ length: 11 }, (_, i) => P(0, Math.PI * i / 10)), 20, 0.017, 5), ...G],
    [bead(0, 0.06 + lift(0.5), 0.49, 0.036), ...G],
    [bead(...P(0.3, Math.PI / 2), 0.024, 0.016, 0.024), '#fff6d8', '#d8c48c'], [bead(...P(0.58, Math.PI / 2), 0.017, 0.012, 0.017), ...G], [bead(...P(0.74, Math.PI / 2), 0.014, 0.01, 0.014), ...G],
  ];
  for (let k = 0; k < 6; k++) parts.push([bead(...P(0.3 + 0.105 * Math.cos(k * Math.PI / 3), Math.PI / 2 + 0.44 * Math.sin(k * Math.PI / 3)), 0.027, 0.016, 0.027), ...G]);
  return tinted(parts);
};
const SLIPPER = slipper('#c62a45', '#8a1a2e');

// An ink bottle, 0.26 high: thick glass, dark blue ink up to its shoulder and in its mouth, a paper label with a drop on it (to +z), its cork lying beside it and two blots
const INKWELL = (() => {
  const GL = ['#d9ecf2', '#8fb9cc'], INK = ['#1f3263', '#0f1a3a'];
  return tinted([
    [lathe([[0, 0], [0.112, 0], [0.13, 0.018], [0.13, 0.128], [0.116, 0.162], [0.072, 0.186], [0.062, 0.2], [0.062, 0.232], [0.078, 0.238], [0.078, 0.26], [0.05, 0.26], [0.05, 0.2]], 14), ...GL],
    [lathe([[0.1305, 0.018], [0.133, 0.03], [0.133, 0.112], [0.1305, 0.12]], 14), ...INK], [rod(0, 0.215, 0, 0.05, 0.004), ...INK],
    [new THREE.CylinderGeometry(0.1345, 0.1345, 0.064, 8, 1, true, -0.62, 1.24).translate(0, 0.066, 0), '#f6ecd2', '#cdbd94'],
    [bead(0, 0.057, 0.1335, 0.015, 0.016, 0.004), ...INK], [put(CONE8, 0, 0.08, 0.1335, [0.011, 0.024, 0.004]), ...INK],
    ...[-1.05, 1.05].map((a) => [cube(Math.sin(a) * 0.1335, 0.068, Math.cos(a) * 0.1335, 0.012, 0.07, 0.004, a), '#8ea6d8', '#5a72a8']),
    [put(lathe([[0, 0], [0.034, 0], [0.044, 0.07], [0, 0.07]], 8), 0.19, 0.04, 0.13, 1, 0.7, 0, Math.PI / 2), '#c9a26a', '#8f6c3c'],
    [put(DOME, 0.21, -0.004, -0.09, [0.052, 0.012, 0.04], 0.4), ...INK], [put(DOME, 0.275, -0.004, -0.04, [0.016, 0.008, 0.016]), ...INK], [put(DOME, -0.2, -0.004, 0.13, [0.03, 0.01, 0.036], 1.1), ...INK],
  ]);
})();

// A letter, 0.55 x 0.4, lying flat, the flap that closes it pointing to +z: its four folded flaps, and the red wax that seals it, with a ring pressed into it
const LETTER = (() => {
  const flap = (pts, y, t) => lying(pts, t).translate(0, y, 0), wax = lathe([[0, 0.024], [0.034, 0.025], [0.05, 0.017], [0.064, 0.018], [0.074, 0.009], [0.077, 0]], 14), p = wax.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.sin(3 * a) + 0.05 * Math.sin(5 * a + 1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  wax.computeVertexNormals();
  return tinted([
    [cube(0, 0.011, 0, 0.55, 0.022, 0.4), '#f1dca6', '#c6aa6c'],
    ...[-1, 1].map((s) => [flap([[s * 0.275, -0.2], [s * 0.275, 0.2], [s * 0.05, 0]], 0.022, 0.003), '#e6cb8c', '#b89c60']),
    [flap([[-0.275, 0.2], [0.275, 0.2], [0, -0.03]], 0.025, 0.003), '#ecd398', '#bfa266'],
    [flap([[-0.275, -0.2], [0.275, -0.2], [0, 0.055]], 0.028, 0.005), '#f8eac2', '#d2b982'],
    [put(wax, 0, 0.033, 0.05), '#c4262c', '#7a1216'],
    [new THREE.TorusGeometry(0.03, 0.006, 4, 12).rotateX(Math.PI / 2).translate(0, 0.058, 0.05), '#8f171c', '#5a0c10'], [bead(0, 0.058, 0.05, 0.011, 0.006, 0.011), '#8f171c', '#5a0c10'],
  ]);
})();

// A bolt of cloth lying along x on y = 0, L long and r thick: C its colours [colour, dark, pale], A those of the bands woven in at `bands` ([x, width]). `fall`: its loose
// end comes out from under it to +z, lies on the counter as far as its edge (e from the roll's middle), and hangs down h over it in soft folds
const bolt = (L, r, [col, low, pale], [acc, accLow], bands, fall, at = [0, 0, 0]) => {
  const X = Math.PI / 2, parts = [[rod(0, r, 0, r, L, 0, 0, X), col, low], [rod(0, r, 0, r * 0.9, L + 0.016, 0, 0, X), pale, low], [rod(0, r, 0, r * 0.3, L + 0.07, 0, 0, X), '#e6d5ae', '#a8946a']];
  if (fall !== 0) for (const s of [-1, 1]) parts.push([new THREE.TorusGeometry(r * 0.6, 0.007, 4, 8).rotateY(X).translate(s * (L / 2 + 0.009), r, 0), low, low]);      // (fall 0: one of those behind, of which one sees little)
  for (const [x, w] of bands) parts.push([rod(x, r, 0, r + 0.004, w, 0, 0, X), acc, accLow]);
  if (fall) {
    const { e, h, k = 9, ph = 0 } = fall, W = L * 0.94, line = new THREE.CatmullRomCurve3([[r * 0.3, 0.008], [e * 0.5, 0.008], [e - 0.04, 0.008], [e + 0.014, -0.002], [e + 0.034, -0.06], [e + 0.036, -h * 0.5], [e + 0.034, -h]].map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
    const cuts = [-W / 2, ...bands.flatMap(([x, w]) => [x - w / 2, x + w / 2]), W / 2];
    for (let i = 0; i < cuts.length - 1; i++) {
      const x0 = cuts[i], x1 = cuts[i + 1];
      parts.push([skin(10, Math.max(1, Math.round((x1 - x0) / 0.06)), (u, v) => { const p = line.getPoint(u), x = x0 + (x1 - x0) * v, hang = sm((u - 0.6) / 0.4); return [x, p.y - 0.022 * hang * Math.cos(x * k + ph), p.z + 0.032 * hang * Math.sin(x * k + ph)]; }), ...(i % 2 ? [acc, accLow] : [col, low])]);
    }
  }
  return parts.map(([g, ...c]) => [g.translate(...at), ...c]);
};

const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };      // the same numbers every time
const moved = (parts, m) => parts.map(([g, ...c]) => [g.applyMatrix4(m), ...c]);
// A bookcase, 3.4 wide, 2.2 high and 0.635 deep, its open front to +z: two bays of three shelves each, a dark back, a cornice (its shelves' tops are at SHELF_Y)
const SHELF_Y = [0.2, 0.86, 1.52];
const BOOKCASE = (() => {
  const W = ['#7a5232', '#4f321c'], B = ['#8f6238', '#5e3d20'], K = ['#463021', '#2c1d13'];
  return tinted([
    ...[-1, 1].map((s) => [cube(s * 1.65, 1.05, 0, 0.1, 2.1, 0.635), ...W]), [cube(0, 1.15, 0, 0.07, 1.9, 0.6), ...W],
    [cube(0, 0.07, -0.02, 3.2, 0.14, 0.56), ...K], ...SHELF_Y.map((y) => [cube(0, y - 0.03, 0, 3.2, 0.06, 0.62), ...B]),
    [cube(0, 2.13, 0, 3.4, 0.06, 0.635), ...B], [cube(0, 2.18, 0.012, 3.5, 0.04, 0.66), ...W], [cube(0, 1.13, -0.3, 3.2, 1.94, 0.03), ...K],
  ]);
})();
// The books in it (the same place and size): rows of backs of every height and thickness with golden bands, some leaning, some lying in a pile, and one that stands open,
// its two pages with their lines to the front
const BOOKS = (() => {
  const R = dice(77), COL = ['#b83b32', '#2f6294', '#468254', '#c9942c', '#7a487a', '#3f8a8a', '#a8552a', '#2f3f6a', '#8a2f4a', '#5a7a34'], GOLD = ['#eecf68', '#b08a2a'], PAGE = ['#f6efdc', '#cfc4a6'], parts = [], Z = 0.07;
  // one book: w thick, h high, 0.34 deep, its back to +z, standing on y = 0 round x = 0
  const book = (w, h, c, d = 0.34) => { const p = [[cube(0, h / 2, 0, w, h, d), c], [cube(0, h + 0.001, -0.008, w - 0.03, 0.006, d - 0.03), ...PAGE], [cube(0, h * 0.84, d / 2, w + 0.002, 0.016, 0.006), ...GOLD], [cube(0, h * 0.16, d / 2, w + 0.002, 0.016, 0.006), ...GOLD]]; if (w > 0.1) p.push([cube(0, h * 0.58, d / 2, w * 0.62, h * 0.16, 0.005), ...(R() < 0.5 ? PAGE : GOLD)]); return p; };
  const pick = () => COL[Math.floor(R() * COL.length)];
  // a row of them from x0 to x1 (from the left, or from the right if x1 < x0); the last one leans on the others
  const row = (y, x0, x1, lean) => { const s = Math.sign(x1 - x0); let x = x0; for (;;) { const w = 0.085 + R() * 0.07, h = 0.36 + R() * 0.16; if ((x + s * w - x1) * s > 0) break; parts.push(...moved(book(w, h, pick()), mat4(x + s * w / 2, y, Z))); x += s * (w + 0.004); }
    if (lean) parts.push(...moved(book(0.1, 0.46, pick()), mat4(x + s * 0.137, y, Z, 0, 0, s * 0.3).multiply(mat4(s * 0.05, 0, 0)))); };
  const pile = (y, x, n) => { for (let i = 0; i < n; i++) { const w = 0.09 + R() * 0.04; parts.push(...moved(book(w, 0.44 - i * 0.03, pick()), mat4(x + (R() - 0.5) * 0.04, y + w / 2, Z + 0.02, (R() - 0.5) * 0.16, 0, Math.PI / 2).multiply(mat4(0, -0.21, 0)))); y += w + 0.003; } };
  row(SHELF_Y[2], -1.57, -0.55, true); pile(SHELF_Y[2], 0.3, 3); row(SHELF_Y[2], 1.57, 0.85, true);
  row(SHELF_Y[1], -1.57, -0.07, false); row(SHELF_Y[1], 0.07, 0.42, false); row(SHELF_Y[1], 1.57, 1.2, false);
  pile(SHELF_Y[0], -1.25, 4); row(SHELF_Y[0], -0.07, -0.7, true); row(SHELF_Y[0], 0.07, 1.2, true);
  // the open book between them, leaning back
  const open = [[cube(0, 0.25, 0, 0.74, 0.5, 0.022), '#8a2f2a', '#5a1a18'], [cube(0, 0.25, 0.012, 0.012, 0.5, 0.012), '#5a1a18', '#3a0f0e']];
  for (const s of [-1, 1]) { open.push([cube(s * 0.182, 0.25, 0.024, 0.34, 0.46, 0.026), ...PAGE]); for (let i = 0; i < 7; i++) open.push([cube(s * 0.182 + (i === 6 ? -0.05 : 0), 0.415 - i * 0.052, 0.039, i === 6 ? 0.16 : 0.26, 0.012, 0.004), '#6f6a62', '#4a4640']); }
  open.push([cube(-0.3, 0.42, 0.04, 0.045, 0.05, 0.004), '#b83b32', '#7a1f1a']);
  parts.push(...moved(open, mat4(0.81, SHELF_Y[1], 0.04, 0, -0.2)));
  return tinted(parts);
})();

// a soft bar along z: drawn from its end as (x, y) with round corners, w wide, h high, len long
const pad = (w, h, len, r) => { const s = new THREE.Shape(), a = w / 2, c = h / 2; s.moveTo(-a + r, -c); s.lineTo(a - r, -c); s.quadraticCurveTo(a, -c, a, -c + r); s.lineTo(a, c - r); s.quadraticCurveTo(a, c, a - r, c); s.lineTo(-a + r, c); s.quadraticCurveTo(-a, c, -a, c - r); s.lineTo(-a, -c + r); s.quadraticCurveTo(-a, -c, -a + r, -c); return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -len / 2); };
// A sećija, 3.6 long (along z) and 1.1 deep, its seat to +x, on y = 0: a low wooden bench with carved ends and a back, a thick woven mattress in the bands of a kilim,
// three big cushions leaning on the back, a round bolster at either end
const SECIJA = (() => {
  const W = ['#6b4526', '#452a15'], WL = ['#94693e', '#684525'], RED = ['#b83c32', '#84241c'], CREAM = ['#f3e6c4', '#c8b88e'], IND = ['#2f4f7f', '#1c3254'], GOLD = ['#e2b140', '#a87c1c'], OCH = ['#d99232', '#a6691e'], TEAL = ['#2f8086', '#1c565a'];
  const end = (() => { const s = new THREE.Shape(); s.moveTo(-0.55, 0.36); s.lineTo(-0.55, 1.0); s.quadraticCurveTo(-0.5, 1.12, -0.34, 1.06); s.quadraticCurveTo(0.2, 0.78, 0.46, 0.8); s.quadraticCurveTo(0.57, 0.8, 0.56, 0.66); s.lineTo(0.55, 0.36); return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.035); })();
  const parts = [
    ...[-0.47, 0.47].flatMap((x) => [-1.68, 0, 1.68].map((z) => [rod(x, 0.1, z, 0.06, 0.2), ...W])),
    [cube(0.52, 0.275, 0, 0.05, 0.17, 3.6), ...WL], [cube(0, 0.39, 0, 1.1, 0.06, 3.6), ...W], [cube(-0.52, 0.72, 0, 0.06, 0.62, 3.6), ...W], [cube(-0.52, 1.045, 0, 0.09, 0.05, 3.6), ...WL],
    ...[-1.765, 1.765].map((z) => [put(end, 0, 0, z), ...W]),
    ...[-1.35, -0.675, 0, 0.675, 1.35].map((z) => [cube(0.548, 0.275, z, 0.008, 0.11, 0.11, 0, Math.PI / 4), ...W]),
    [pad(1.0, 0.18, 3.42, 0.03).translate(0.03, 0.51, 0), ...RED],
  ];
  for (let i = -3; i <= 3; i++) {      // the kilim's bands across the mattress, a row of diamonds between them
    const z = i * 0.5; for (const [dz, w, c] of [[-0.075, 0.03, CREAM], [0, 0.085, IND], [0.075, 0.03, CREAM]]) parts.push([cube(0.03, 0.51, z + dz, 1.01, 0.19, w), ...c]);
    if (i < 3) for (const [x, k] of [[0.36, 0.085], [0.12, 0.06]]) parts.push([cube(x, 0.6, z + 0.25, k * 1.5, 0.008, k * 1.5, Math.PI / 4), ...GOLD], [cube(x, 0.602, z + 0.25, k * 0.7, 0.008, k * 0.7, Math.PI / 4), ...CREAM]);
  }
  // a cushion, drawn from its front (0.8 x 0.5), then stood on the mattress and leant on the back
  const cushion = (z, [col, low], [acc, accLow]) => moved([
    [soft(0.1, 0.055, (s) => { s.moveTo(-0.33, -0.19); s.quadraticCurveTo(0, -0.215, 0.33, -0.19); s.quadraticCurveTo(0.365, 0, 0.33, 0.19); s.quadraticCurveTo(0, 0.215, -0.33, 0.19); s.quadraticCurveTo(-0.365, 0, -0.33, -0.19); }), col, low],
    [cube(0, 0, 0.106, 0.2, 0.2, 0.006, 0, 0, Math.PI / 4), acc, accLow], [cube(0, 0, 0.108, 0.1, 0.1, 0.006, 0, 0, Math.PI / 4), col, low],
    ...[-1, 1].flatMap((s) => [[cube(s * 0.29, 0, 0.1, 0.022, 0.36, 0.008), acc, accLow], [bead(s * 0.37, 0.215, 0, 0.03), acc, accLow], [bead(s * 0.37, -0.215, 0, 0.03), acc, accLow]]),
  ], mat4(-0.3, 0.845, z, Math.PI / 2, 0, 0).premultiply(new THREE.Matrix4().makeTranslation(0.3, -0.6, 0)).premultiply(new THREE.Matrix4().makeRotationZ(0.24)).premultiply(new THREE.Matrix4().makeTranslation(-0.3, 0.6, 0)));
  parts.push(...cushion(-0.87, OCH, CREAM), ...cushion(0, TEAL, GOLD), ...cushion(0.87, OCH, CREAM));
  for (const s of [-1, 1]) {      // the bolsters
    parts.push([rod(0.02, 0.74, s * 1.5, 0.14, 0.92, 0, 0, Math.PI / 2), ...RED], ...[-0.3, 0.34].map((x) => [rod(x, 0.74, s * 1.5, 0.144, 0.05, 0, 0, Math.PI / 2), ...GOLD]), [bead(0.5, 0.74, s * 1.5, 0.045), ...GOLD]);
  }
  return tinted(parts);
})();

// A birch, 8 high (times its size): a slender white trunk, a little crooked, dark and rough at its foot, with black marks across the bark and dark scars where boughs
// were; thin boughs; and its leaves in hanging tufts. Two shapes: [what stands still, what sways]
const TIP = new THREE.SphereGeometry(1, 5, 3);
const birch = (seed) => {
  const R = dice(seed), line = new THREE.CatmullRomCurve3([[0, 0, 0], [0.07, 1.5, 0.03], [-0.06, 3.2, -0.04], [0.05, 5.0, 0.03], [0, 6.3, 0], [-0.03, 7.3, 0.02]].map((p) => new THREE.Vector3(...p))), at = (y) => line.getPoint(Math.min(1, y / 7.3)), rad = (y) => 0.25 - 0.029 * y + 0.02 * Math.max(0, 1.2 - y);
  const WH = ['#f8f5ee', '#c6c1b4'], BK = ['#2e2a26', '#1a1715'], GR = [['#8cc65a', '#5e9638'], ['#76b04a', '#4f8530'], ['#a2d46c', '#6da444']];
  const still = [[skin(16, 8, (u, v) => { const c = line.getPoint(u), r = Math.max(0.03, rad(u * 7.3)), a = v * Math.PI * 2; return [c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r]; }), ...WH],
    [skin(3, 10, (u, v) => { const a = v * Math.PI * 2, y = u * (0.42 + 0.2 * Math.sin(3 * a) + 0.1 * Math.sin(7 * a + 1)), c = at(y), r = rad(y) + 0.014 + 0.07 * (1 - u) ** 2; return [c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r]; }), '#4d4841', '#2c2924']];
  for (let k = 0; k < 15; k++) { const y = 0.8 + k * 0.33 + R() * 0.14, c = at(y), r = rad(y) + 0.007, h = 0.03 + R() * 0.035; still.push([new THREE.CylinderGeometry(r, r, h, 5, 1, true, k * 2.4, 0.5 + R() * 0.7).translate(c.x, y, c.z), ...BK]); }
  for (const [y, a] of [[1.5, 0.3], [2.5, 3.6], [3.1, 1.9], [3.9, 5.0]]) { const c = at(y), r = rad(y); still.push([bead(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r, 0.075, 0.04, 0.02, a), ...BK], [new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.025, 5, 1, true, a - 0.55, 1.1).translate(c.x, y + 0.085, c.z), ...BK]); }
  const sways = [], tuft = (x, y, z, sx, sy, k) => sways.push([bead(x, y, z, sx, sy, sx, k), ...GR[k % 3]]);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + 0.4, y = 3.5 + i * 0.36, c = at(y), out = 1.05 + 0.3 * R() - i * 0.06, up = 1.25 + 0.3 * R(), e = [c.x + Math.cos(a) * out, y + up, c.z + Math.sin(a) * out];
    still.push([tube([[c.x, y, c.z], [c.x + Math.cos(a) * out * 0.45, y + up * 0.62, c.z + Math.sin(a) * out * 0.45], e, [e[0] + Math.cos(a) * 0.3, e[1] - 0.25, e[2] + Math.sin(a) * 0.3]], 8, 0.035, 5), '#e4dfd2', '#a8a294']);
    tuft(e[0], e[1] + 0.1, e[2], 0.62, 0.5, i);
    for (const [da, d, drop, sx, sy] of [[0, 0.42, 0.75, 0.34, 0.72], [0.9, 0.2, 0.55, 0.3, 0.6], [-0.9, 0.24, 0.62, 0.3, 0.64]]) {
      const x = e[0] + Math.cos(a + da) * d, z = e[2] + Math.sin(a + da) * d; tuft(x, e[1] - drop, z, sx, sy, i + Math.round(da + 1));
      sways.push([tube([[x, e[1] - drop, z], [x + Math.cos(a) * 0.05, e[1] - drop - sy - 0.12, z + Math.sin(a) * 0.05], [x + Math.cos(a) * 0.02, e[1] - drop - sy - 0.42, z + Math.sin(a) * 0.02]], 4, 0.013, 3), '#6a5a48', '#3f342a'], [put(TIP, x + Math.cos(a) * 0.02, e[1] - drop - sy - 0.4, z + Math.sin(a) * 0.02, [0.085, 0.16, 0.085]), ...GR[(i + 1) % 3]]);
    }
  }
  tuft(0, 7.35, 0, 0.72, 0.62, 1); tuft(0.3, 6.6, -0.35, 0.6, 0.6, 2); tuft(-0.35, 6.3, 0.3, 0.6, 0.6, 0);
  return [tinted(still), tinted(sways)];
};

// a rope wound round the y axis: T is how far round it goes, R(u) how far out it lies, y(u) how high, r(u) how thick it is, `flat` how much it is pressed down
const spiral = (n, m, T, R, y, r, flat = 1) => skin(n, m, (u, v) => { const a = u * T, p = -Math.PI / 2 - v * Math.PI * 2, q = R(u) + r(u) * Math.cos(p); return [q * Math.cos(a), y(u) + flat * r(u) * Math.sin(p), q * Math.sin(a)]; });
// Kajmak for its bowl (the bowl's foot is y = 0): a soft cream filling it, piled up in a swirl with a peak
const KAJMAK = tinted([
  [lathe([[0.262, 0.165], [0.25, 0.205], [0.2, 0.24], [0.1, 0.258], [0, 0.262]], 14), '#fbefc4', '#d6ba7a'],
  [spiral(44, 7, 2.6 * Math.PI * 2, (u) => 0.175 * (1 - u) ** 0.9, (u) => 0.24 + 0.2 * u, (u) => 0.076 * (1 - u) + 0.012, 0.85), '#fff6d6', '#dcc488'],
  [bead(0.012, 0.462, 0.004, 0.02, 0.03, 0.02, 0, 0, -0.5), '#fff6d6', '#dcc488'],
]);
// Yogurt: a tall glass of it, thick and white to near the brim, and behind it the white crock with a blue band it came in, heaped full, a spoon standing in it
const YOGURT = (() => {
  const GL = ['#d9ecf1', '#8fbccd'], W = ['#fefefa', '#c2cedc'], BL = ['#3f78c0', '#2a5590'], CR = ['#f3eee2', '#bcb4a2'], ST = ['#aebccb', '#5f7389'];
  return tinted([
    [lathe([[0, 0], [0.085, 0], [0.091, 0.012], [0.118, 0.34], [0.109, 0.34], [0.085, 0.03], [0, 0.03]], 14), ...GL],
    [lathe([[0.0925, 0.016], [0.1147, 0.285]], 14), ...W], [rod(0, 0.284, 0, 0.104, 0.005), ...W], [new THREE.TorusGeometry(0.114, 0.006, 4, 14).rotateX(Math.PI / 2).translate(0, 0.285, 0), ...W],
    ...moved([
      [lathe([[0, 0], [0.085, 0], [0.118, 0.04], [0.13, 0.12], [0.122, 0.19], [0.108, 0.205], [0.108, 0.225], [0.12, 0.232], [0.12, 0.25], [0.1, 0.25], [0.1, 0.21], [0, 0.21]], 14), ...CR],
      [lathe([[0.1235, 0.06], [0.1315, 0.12], [0.1275, 0.16]], 14), ...BL], [lathe([[0.1205, 0.2325], [0.1205, 0.2495]], 14), ...BL],
      [ball(0, 0.232, 0, 0.099, 0.045, 0.099), ...W], [bead(0.02, 0.272, 0.01, 0.04, 0.02, 0.04), ...W],
      [cube(-0.055, 0.36, -0.01, 0.024, 0.26, 0.008, 0, 0, 0.4), ...ST], [bead(-0.108, 0.485, -0.01, 0.02, 0.026, 0.008, 0, 0, 0.4), ...ST],
    ], mat4(0.25, 0, -0.21)),
  ]);
})();
// A barrel, 1.24 high: staves that belly out, the joints between them, four iron hoops, the head set in a little below the rim, a bung in its side (to +z)
const BARREL = (() => {
  const R = (y) => 0.44 + 0.14 * Math.sin(Math.PI * y / 1.24), ys = Array.from({ length: 11 }, (_, i) => 1.24 * i / 10), WD = ['#a8713a', '#74491f'], IR = ['#4a4d52', '#27292d'], DK = ['#5a3a1c', '#3a240f'];
  const parts = [[lathe(ys.map((y) => [R(y), y]), 16), ...WD], [lathe([[0.44, 1.24], [0.412, 1.24], [0.412, 1.185]], 16), ...DK], [rod(0, 1.18, 0, 0.415, 0.02), '#bd8c52', '#8a5f2e'], [lathe([[0, 0.003], [0.44, 0.003]], 16), ...DK]];
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; parts.push([tube(ys.map((y) => [(R(y) + 0.002) * Math.cos(a), y, (R(y) + 0.002) * Math.sin(a)]), 8, 0.008, 3), ...DK]); }
  for (const y of [0.07, 0.32, 0.84, 1.09]) parts.push([lathe([0, 0.04, 0.08].map((d) => [R(y + d) + 0.012, y + d]), 16), ...IR]);
  for (const x of [-0.15, 0.13]) parts.push([cube(x, 1.191, 0, 0.012, 0.004, 0.77), ...DK]);
  parts.push([rod(0, 0.62, 0.585, 0.045, 0.06, 0, Math.PI / 2), ...DK]);
  return tinted(parts);
})();
// A pita rolled up in its pan (y = 0 is the pan's floor): one long roll of pastry coiled from the middle outwards, baked brown on top and golden on its sides
const PITA = (() => {
  const g = spiral(76, 8, 3.1 * Math.PI * 2, (u) => 0.045 + 0.5 * u, () => 0.062, (u) => 0.083 * Math.min(1, 0.45 + 6 * u, 0.4 + 7 * (1 - u)), 0.72).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, tint = [], dark = [], A = new THREE.Color('#ecbc62'), B = new THREE.Color('#ad6622'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = Math.hypot(p.getX(i), p.getZ(i)), t = sm((n.getY(i) - 0.3) / 0.6) * (0.72 + 0.28 * Math.sin(a * 5 + q * 23)); c.copy(A).lerp(B, t); tint.push(c.r, c.g, c.b); dark.push(c.r * 0.68, c.g * 0.62, c.b * 0.55); }
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); return g;
})();
// Milk as everybody knows it: a glass bottle of it, 0.42 high, with a blue cap, and a full glass beside it
const MILK = (() => {
  const GL = ['#d9ecf1', '#8fbccd'], W = ['#fefefa', '#c2cedc'];
  return tinted([
    [lathe([[0, 0], [0.088, 0], [0.094, 0.012], [0.094, 0.2], [0.076, 0.27], [0.044, 0.32], [0.04, 0.385], [0.05, 0.39], [0.05, 0.41], [0.032, 0.41], [0.032, 0.33]], 14), ...GL],
    [lathe([[0.0953, 0.016], [0.0953, 0.2], [0.0773, 0.27], [0.06, 0.297]], 14), ...W], [rod(0, 0.418, 0, 0.055, 0.022), '#3f78c0', '#2a5590'],
    ...moved([[lathe([[0, 0], [0.06, 0], [0.064, 0.01], [0.08, 0.2], [0.073, 0.2], [0.06, 0.024], [0, 0.024]], 12), ...GL], [lathe([[0.0653, 0.014], [0.0783, 0.168]], 12), ...W], [rod(0, 0.167, 0, 0.072, 0.005), ...W]], mat4(0.27, 0, 0.14)),
  ]);
})();
// An oak's leaf with its round lobes, 1 long, lying flat, its stalk to -z; and an acorn in its cup, 0.5 long, hanging from y = 0
const OAKLEAF = (() => { const half = [[0.025, -0.5], [0.03, -0.34], [0.17, -0.4], [0.26, -0.32], [0.2, -0.2], [0.33, -0.2], [0.42, -0.08], [0.3, 0.02], [0.4, 0.08], [0.42, 0.22], [0.27, 0.24], [0.3, 0.36], [0.2, 0.45], [0.1, 0.4], [0, 0.5]], pts = [...half, ...half.slice(0, -1).reverse().map(([x, z]) => [-x, z])]; return [new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), new THREE.PlaneGeometry(0.03, 0.9).rotateX(-Math.PI / 2).translate(0, 0.006, 0)]; })();
const ACORN = [[lathe([[0, -0.5], [0.07, -0.44], [0.125, -0.28], [0.12, -0.16]], 6), '#cf9a44', '#8f601c'], [lathe([[0.13, -0.2], [0.152, -0.12], [0.09, -0.02], [0, 0]], 6), '#7a5a34', '#463220'], [cube(0, 0.05, 0, 0.03, 0.1, 0.03), '#5a4326', '#3a2a16']];

// The cloth of a parasol, in the size of the plain cone it stands for (1 across at y = -0.5, its tip at 0.5): eight panels, in turn in its colour and in cream,
// a scalloped hem hanging from the rim, a knob on top
const parasol = (col, low) => {
  const CREAM = ['#fbf3dc', '#d6cba8'], parts = [[bead(0, 0.53, 0, 0.05, 0.1, 0.05), low, low]], rim = (i) => [Math.sin(i * Math.PI / 4), -0.5, Math.cos(i * Math.PI / 4)];
  const tri = (a, c, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...d], 3)); g.computeVertexNormals(); return g; };
  for (let i = 0; i < 8; i++) {
    const a = rim(i), c = rim(i + 1);
    parts.push([tri([0, 0.5, 0], a, c), ...(i % 2 ? CREAM : [col, low])]);
    parts.push([skin(1, 6, (u, v) => { const x = a[0] + (c[0] - a[0]) * v, z = a[2] + (c[2] - a[2]) * v; return [x * (1 + 0.012 * u), -0.5 - u * (0.1 + 0.2 * Math.sin(Math.PI * v)), z * (1 + 0.012 * u)]; }), ...(i % 2 ? [col, low] : CREAM)]);
  }
  return tinted(parts);
};
// A banner for the keep, its staff at x = 0 (as high as the plain one was): crimson cloth with a golden band above and below, cut into two tails, rippling;
// a golden star of eight points on both its sides, a golden tip on the staff
const BANNER = (() => {
  const RED = ['#c9382c', '#8f1f16'], G = ['#f2c842', '#b58c1a'], wave = (x) => 0.11 * Math.sin(x * 2.5) * (x / 2.7);
  const strip = (v0, v1, c) => [skin(14, 3, (u, v) => { const w = v0 + (v1 - v0) * v, far = 2.7 - 0.62 * (1 - Math.abs(2 * w - 1)), x = 0.06 + (far - 0.06) * u; return [x, 2.72 + 1.36 * w, wave(x)]; }), ...c];
  const star = flatly(Array.from({ length: 16 }, (_, i) => { const a = i / 8 * Math.PI, r = i % 2 ? 0.17 : 0.33; return [Math.sin(a) * r, Math.cos(a) * r]; })), round = (r) => new THREE.CircleGeometry(r, 14);
  const parts = [strip(0, 0.13, G), strip(0.13, 0.87, RED), strip(0.87, 1, G), [bead(0, 4.26, 0, 0.09, 0.14, 0.09), ...G]];
  for (const s of [-1, 1]) parts.push([star.clone().translate(1.05, 3.4, s * 0.03 + wave(1.05)), ...G], [round(0.115).translate(1.05, 3.4, s * 0.04 + wave(1.05)), ...RED], [round(0.05).translate(1.05, 3.4, s * 0.05 + wave(1.05)), ...G]);
  return tinted(parts);
})();
// What is cut into the stone tablet (1.9 x 0.75; z = 0 is its face): a raised rim, and three lines of old writing: strokes, loops, hooks and dots that are no letters
const SCRIPT = (() => {
  const INK = ['#3d362f', '#231e19'], R = dice(5), parts = [], T = 0.03, Z = 0.014;
  for (const [w, h, x, y] of [[1.9, 0.05, 0, 0.35], [1.9, 0.05, 0, -0.35], [0.05, 0.75, -0.925, 0], [0.05, 0.75, 0.925, 0]]) parts.push([cube(x, y, 0.012, w, h, 0.03), '#cdbd9c', '#9c8c6a']);
  for (const y of [0.19, -0.01, -0.21]) for (let x = -0.8; x < 0.72;) {
    const w = Math.min(0.1 + R() * 0.16, 0.8 - x), k = Math.floor(R() * 4), dot = (dx, dy) => parts.push([cube(x + dx, y + dy, Z, 0.034, 0.034, 0.02, 0, 0, Math.PI / 4), ...INK]);
    parts.push([cube(x + w / 2, y, Z, w, T, 0.02), ...INK]);
    if (k === 0) { parts.push([cube(x + w - T / 2, y + 0.055, Z, T, 0.11, 0.02), ...INK]); if (w > 0.17) dot(w * 0.3, -0.05); }
    else if (k === 1) { parts.push([new THREE.TorusGeometry(0.03, 0.013, 4, 8).translate(x + w * 0.4, y + 0.04, Z), ...INK]); dot(w * 0.8, 0.055); }
    else if (k === 2) { parts.push([cube(x + T / 2, y - 0.03, Z, T, 0.06, 0.02), ...INK], [cube(x - 0.025, y - 0.06, Z, 0.07, T * 0.8, 0.02, 0, 0, 0.3), ...INK]); dot(w * 0.55, 0.05); dot(w * 0.55 + 0.05, 0.05); }
    else { parts.push([cube(x + w * 0.35, y + 0.03, Z, T, 0.06, 0.02), ...INK], [cube(x + w * 0.7, y + 0.03, Z, T, 0.06, 0.02), ...INK]); dot(w * 0.5, -0.05); }
    x += w + 0.055;
  }
  return tinted(parts);
})();
// Cucumbers lying along z, 0.46 long: dark green with paler stripes. cukes(list) takes [x, y, z, turn, cut]: the cut one shows its pale inside with the seeds to +z, three slices before it
const cukes = (list) => {
  const GRN = ['#3f8f3a', '#22591f'], PALE = ['#62a94a', '#3c7430'], IN = ['#dcefb2', '#a9c97c'], SEED = ['#f7f9de', '#c9d09a'], parts = [], W = 0.085, L = 0.46;
  const striped = (pr) => { const out = []; for (let i = 0, a = 0; i < 6; i++) for (const [da, c] of [[0.8472, GRN], [0.2, PALE]]) { out.push([new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 1, a, da), ...c]); a += da; } return out; };
  const slice = () => [[rod(0, 0.008, 0, 0.98, 0.016), ...GRN], [rod(0, 0.009, 0, 0.84, 0.019), ...IN], ...[0, 1, 2, 3, 4, 5].map((k) => [bead(Math.cos(k * 1.047) * 0.42, 0.019, Math.sin(k * 1.047) * 0.42, 0.11, 0.004, 0.11), ...SEED])];
  for (const [x, y, z, ry, cut] of list) {
    const m = mat4(x, y, z, ry, Math.PI / 2, 0, [W, L, W]);
    if (!cut) { parts.push(...moved(striped([[0.03, -0.5], [0.62, -0.46], [1, -0.28], [0.96, 0.28], [0.55, 0.46], [0.03, 0.5]]), m)); continue; }
    parts.push(...moved(striped([[0.03, -0.5], [0.62, -0.46], [1, -0.28], [0.98, 0.04]]), m), ...moved([[lathe([[0.98, 0.04], [0.84, 0.043]], 12), ...GRN], [lathe([[0.84, 0.043], [0, 0.043]], 12), ...IN], ...[0, 1, 2, 3, 4, 5].map((k) => [bead(Math.cos(k * 1.047) * 0.4, 0.046, Math.sin(k * 1.047) * 0.4, 0.11, 0.008, 0.11), ...SEED])], m));
    for (const [dx, dz, lean] of [[-0.04, 0.1, 0.5], [0.03, 0.15, 0.32], [0.1, 0.2, 0.12]]) parts.push(...moved(slice(), mat4(x + dx, y - W + 0.03 + lean * 0.05, z + dz, ry, lean, 0, [W, 1, W])));
  }
  return tinted(parts);
};
// A table knife (0.7 long, lying, its point to -z) with a wooden handle and two rivets; a spoon (0.64 long) with its hollow bowl: both the shapes the plain ones had, in the same place
const KNIFE = tinted([[put(small.KNIFE, 0, 0, 0, [0.1, 0.045, 0.7], Math.PI), '#b4c1ce', '#5f7389'], [cube(0, 0.004, 0.19, 0.08, 0.05, 0.33), '#7a5234', '#4a2e18'], ...[0.1, 0.27].map((z) => [rod(0, 0.03, z, 0.013, 0.004), '#c9d2da', '#7f8b96'])]);
const SPOON = tinted([[put(small.SPOON, 0, 0, 0, [0.18, 0.045, 0.64], Math.PI), '#b4c1ce', '#5f7389'], [put(CYL16, -0.002, 0.0235, -0.186, [0.064, 0.003, 0.108]), '#8d9db0', '#56677c'], [put(CYL16, 0.016, 0.0255, -0.215, [0.02, 0.002, 0.05], 0.3), '#eef3f7', '#b4c1ce']]);

function hipRoofGeo(w, d, h) {
  const g = new THREE.ConeGeometry(1, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.72, 1, d * 0.72);
  g.translate(0, h / 2, 0);
  return g;
}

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
export function travnikGroundY(x, z) {
  // Lašva River flowing west-to-east at z = 48..66
  if (z >= 48 && z <= 66) return 0;
  // Plava voda stream channel running north-to-south at x = -6..6, z = -12..48
  if (x >= -6 && x <= 6 && z >= -12 && z <= 48) return PLAVA_WATER_Y;
  // Stari Grad Travnik rocky crag directly north of Plava voda (centred at (0, -48))
  if (Math.hypot(x / 20, (z + 48) / 18) < 1.05) return FORT_Y;
  // Vlašić foothills terrace on NW and NE (z < -20, |x| > 22)
  if (z < -20 && z >= -74 && Math.abs(x) >= 22) return FOOTHILL_Y;
  // Higher Mount Vlašić slope further north
  if (z < -74) return FOOTHILL_Y + Math.min(48, (-74 - z) * 0.65);
  return TOWN_Y;
}

export function buildTravnikWorld(scene) {
  const b = new Builder(), R = rng(521);
  const rr = (lo, hi) => lo + R() * (hi - lo);
  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);
  const pane = (w, h, x, y, z, o, ry = 0) => A(PANE, x, y, z, { solid: false, shadow: false, jitter: 0.012, ...o }, ry, 0, 0, [w, h, 1]);      // (a window or a door: one sheet a little before its wall, drawn with four lines)
  const slab = (x0, x1, z0, z1, o, y = TOWN_Y + 0.04, h = 0.08) => box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, o);
  // Builder.add shifts every piece by its own hair's breadth (up to a centimetre): what has to stand exactly on a table adds this to its height, and is not shifted up or down
  const even = () => (0.5 - ((b.nAdd + 1) * 0.6180339887) % 1) * 0.02;

  // Warm, crisp highland summer light for Travnik
  shared.uSunDir.value.copy(SUN_TRAVNIK);
  shared.uWaterDir.value.set(0, 1); // Plava voda flows south (+z)
  shared.uSunShadow.value.set(0.54, 0.62, 0.78);
  shared.uSunGlow.value.set(1.0, 0.90, 0.62);
  shared.uSunTint.value.set(1.06, 1.02, 0.93);
  shared.uSkyGlow.value.set(0.82, 0.94, 1.0);

  const orbs = [], clouds = [], people = [], animals = [], smoke = [], moteEmitters = [];
  const trouts = [], clockHands = [], farmBirds = [];

  const orb = (id, focus, size, tags, shot, top, extra = {}) => orbs.push({
    id, focus: V(...focus), size, tags, shot,
    at: V(focus[0], top + S.orb.hoverHeight, focus[2]), stage: 1, ...extra,
  });

  // Palettes
  const LIME = ['#f5f0e4', '#e5decb'];
  const TILE = ['#b85834', '#924022'];
  const SHINGLE = ['#544d46', '#3d3732'];
  const WOOD_D = ['#593c26', '#402918'];
  const WOOD_W = ['#94693e', '#704d2a'];
  const STONE_W = ['#d8ceb8', '#b5a990'];
  const STONE_G = ['#bab5aa', '#969186'];
  const GRASS = ['#6ba34a', '#4f8234'];
  const GRASS_H = ['#5c9442', '#42732d'];

  // ==================== 1. SKY, SUN & SUMMER CLOUDS ====================
  tag('sky').side = THREE.BackSide; tag('sky').mode = 'one'; tag('sky').radius = 1300; tag('sky').dur = 6;
  tag('sun').mode = 'one'; tag('sun').radius = 65; tag('sun').dur = 2.5;
  A(new THREE.SphereGeometry(720, 32, 20), 0, 0, 0, { tag: 'sky', col: '#9cd2f2', bleed: '#549cd8', pat: PAT.sky, hatch: 0, ink: false, solid: false });
  const sunPos = SUN_TRAVNIK.clone().multiplyScalar(520);
  const sunM = new THREE.Matrix4().lookAt(sunPos, V(0, 20, 0), V(0, 1, 0)).setPosition(sunPos);
  b.add(new THREE.CircleGeometry(29, 36).rotateY(Math.PI), sunM, { tag: 'sun', col: '#ffef8c', bleed: '#ffcb42', hatch: 0, ink: false, solid: false });
  {
    const g = new THREE.Group(); g.position.copy(sunPos); g.lookAt(0, 20, 0);
    const inkM = new THREE.MeshBasicMaterial({ color: S.ink.color, side: THREE.DoubleSide });
    for (const r0 of [29, 30]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.7, 48), inkM); m.position.z = -0.5; g.add(m); }
    scene.add(g);
  }
  for (const [x, y, z, s] of [[-150, 112, -190, 8], [140, 114, -200, 9], [190, 100, 60, 7], [-195, 98, 70, 8], [-20, 124, -280, 10], [40, 104, 230, 8]]) {
    clouds.push({ c: V(x, y, z), r: 4.0 * s });
    const dr = -rr(14, 34);
    b.object(() => {
      for (const [ox, oy, oz, r] of [[-2.0, 0, 0, 1.4], [-0.5, 0.5, 0.2, 1.9], [1.0, 0.45, -0.2, 2.0], [2.3, 0, 0, 1.4], [0.2, -0.2, 0.5, 1.7]])
        A(PUFF, x + ox * s, y + oy * s, z + oz * s, { tag: 'hills', col: '#ffffff', bleed: '#e4eef5', hull: true, hatch: 0.3, solid: false, sway: dr }, 0, 0, 0, [r * s, 0.58 * r * s, r * s]);
    });
  }

  for (const t of ['plava', 'bistra', 'zidine', 'sarena', 'terasa', 'sljunak', 'tor']) {
    tag(t).mode = 'one'; tag(t).radius = 110; tag(t).holdRest = 2.4;
  }
  for (const t of ['suncobran', 'stub', 'freska', 'sest', 'hrast', 'breza', 'stado', 'kupina', 'gljiva']) {
    tag(t).waveDelay = 2.2;
  }

  // ==================== 2. GROUND, LAŠVA RIVER, PLAVA VODA CHANNEL & MOUNT VLAŠIĆ ====================
  const VALLEY_M = { tag: 'valley', col: GRASS[0], bleed: GRASS[1], pat: PAT.grass };
  const TOWN_G = { tag: 'town', col: '#d1cbc0', bleed: '#b2aba0', pat: PAT.cobble, ps: 0.65 };
  const HILL_M = { tag: 'hills', col: GRASS_H[0], bleed: GRASS_H[1], pat: PAT.grass };
  const EMB_M = { tag: 'valley', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.65 };

  // North town platform: West of Plava voda (x = -115..-6, z = -22..48) & East of Plava voda (x = 6..115, z = -22..48)
  box(110, 6, 70, -61, TOWN_Y - 3, 13, TOWN_G);
  box(110, 6, 70, 61, TOWN_Y - 3, 13, TOWN_G);
  // South bank Lašva meadow & farmstead (x = -115..115, z = 66..118)
  box(230, 6, 52, 0, TOWN_Y - 3, 92, VALLEY_M);

  // The land goes on to the hills all round the town (a hand lower than the town, its streets lie on it), with room for the river, the stream and the crag
  const FIELD = { ...HILL_M, ink: false };
  box(1500, 4, 1500, 0, -4.8, 0, FIELD);      // (as far as the eye reaches: the land must not end while one looks)
  for (const s of [-1, 1]) { box(136, 6, 69.6, s * 183, TOWN_Y - 3.1, 12.6, FIELD); box(160, 6, 230, s * 171, TOWN_Y - 3.1, -136, FIELD); box(136, 6, 52, s * 183, TOWN_Y - 3.1, 92.8, { ...VALLEY_M, ink: false }); }
  box(182.4, 6, 178, 0, TOWN_Y - 3.1, -162, FIELD); box(45, 6, 52, 0, TOWN_Y - 3.1, -47.6, FIELD); box(12.4, 6, 7, 0, TOWN_Y - 3.1, -18.9, FIELD);
  box(502, 6, 134, 0, TOWN_Y - 3.1, 184.6, { ...VALLEY_M, ink: false });

  // Lašva River bed & emerald water (z = 48..66, y = 0)
  box(502, 2, 22, 0, -1.6, 57, { tag: 'valley', col: '#58786a', bleed: '#3e5c50', ink: false });
  box(502, 0.1, 18.6, 0, -0.05, 57, { tag: 'valley', col: '#459e8a', bleed: '#2f7d6c', pat: PAT.water, hatch: 0, water: true, ink: false });
  // Lašva stone embankments (z = 48 & z = 66)
  box(110, 4.5, 1.4, -61, 1.85, 48.0, EMB_M);
  box(110, 4.5, 1.4, 61, 1.85, 48.0, EMB_M);
  box(230, 4.5, 1.4, 0, 1.85, 66.0, EMB_M);
  for (const s of [-1, 1]) for (const z of [48, 66]) box(136, 4.3, 1.4, s * 183, 1.75, z, { ...EMB_M, col: GRASS[1], bleed: '#3f6a2a', pat: PAT.grass, ink: false });

  // Stone bridge over Lašva River at x = 0 connecting Plava voda / town to south bank farmstead
  b.object(() => {
    const BR = { tag: 'town', col: STONE_W[0], bleed: STONE_W[1], pat: PAT.blocks, ps: 0.65 };
    box(6.0, 0.6, 20.0, 0, TOWN_Y + 0.35, 57, BR);
    for (const sx of [-2.8, 2.8]) box(0.35, 0.9, 19.8, sx, TOWN_Y + 0.95, 57, { ...BR, wall: true });
    for (const pz of [52, 62]) box(6.2, 4.2, 1.4, 0, 2.0, pz, BR);
  });

  // Plava voda stone channel (x = -6..6, z = -12..48)
  box(14, 2.6, 62, 0, 0.2, 18, { tag: 'valley', col: '#698a8c', bleed: '#4c6d70', ink: false });
  box(1.2, 3.2, 60, -6.2, 2.5, 18, EMB_M);
  box(1.2, 3.2, 60, 6.2, 2.5, 18, EMB_M);

  // NW & NE Vlašić foothill terraces (y = FOOTHILL_Y = 14.0, z = -74..-22, x = -92..-22 and x = 22..92)
  box(70, 14, 52, -57, FOOTHILL_Y - 7, -48, HILL_M);
  box(70, 14, 52, 57, FOOTHILL_Y - 7, -48, HILL_M);
  // Retaining stone wall along z = -22
  box(70, 10.2, 1.4, -57, 9.0, -22.2, EMB_M);
  box(70, 10.2, 1.4, 57, 9.0, -22.2, EMB_M);
  for (const s of [-1, 1]) box(1.4, 10.1, 51.9, s * 22.3, 8.9, -47.55, EMB_M);

  // Stari Grad Travnik rocky limestone crag directly north of Plava voda (top y = FORT_Y = 26.0, centred at (0, -48))
  A(CRAG, 0, 0, -48, { tag: 'hills', col: '#b0a999', bleed: '#7f7869', edge: 50 }, 0, 0, 0, [23, 26, 20]);
  A(CYL16, 0, 25.6, -48, { tag: 'hills', col: GRASS[0], bleed: GRASS[1], pat: PAT.grass }, 0, 0, 0, [19.5, 0.8, 16.5]);

  // Iconic arched stone viaduct ramp connecting north-east foothill (y=14) up to Stari Grad fortress gate (y=26)
  b.object(() => {      // (the steps lie on one solid ramp that stands on the terrace and leans on the crag)
    const ST = { tag: 'town', col: STONE_W[0], bleed: STONE_W[1], pat: PAT.blocks, ps: 0.6 }, a = Math.atan2(9.5, 12.0), N = 14, s = new THREE.Shape([[0, 3.6], [6.2, 3.6], [6.2, 13.6], [16.0, 13.6], [16.0, 13.7], [0, 25.2]].map((q) => new THREE.Vector2(...q)));
    for (let i = 0; i < N; i++) { const t = i / (N - 1); box(3.4, 1.0, 1.3, 20 + 9.5 * t, 25.45 - 11.35 * t, -40 + 12 * t, ST, a); }
    A(new THREE.ExtrudeGeometry(s, { depth: 3.1, bevelEnabled: false }).translate(0, 0, -1.55), 20, 0, -40, ST, a - Math.PI / 2);
  });

  // Towering Mount Vlašić green alpine range rising behind Travnik ('hills')
  // (their slopes come down behind the terraces and beside the town, the last two close the river's valley)
  [
    [-108, -158, 122, 118, 82], [-6, -186, 128, 132, 96], [110, -154, 122, 116, 86],
    [-216, -34, 106, 80, 58], [216, -30, 106, 78, 58], [-128, 162, 104, 82, 38],
    [12, 184, 122, 72, 42], [134, 164, 104, 82, 40], [-296, 57, 74, 66, 50], [296, 57, 74, 66, 50],
  ].forEach(([hx, hz, rx, rz, h], i) => A(HILL, hx, TOWN_Y - 1.2, hz, { tag: 'hills', col: i % 2 ? '#64a04c' : '#5a9444', bleed: '#3e702c', pat: PAT.grass, hull: true }, i % 2 ? Math.PI : 0, 0, 0, [rx, h, rz]));
  for (let i = 0; i < 8; i++) R();      // (what is scattered below stays where it was)

  // ==================== 3. ZONE 1: PLAVA VODA SPRING & RIVERSIDE CAFÉS (9 words) ====================
  // STAGE 0 (FIRST WORD!): 'plava' (blue turquoise water of Plava voda spring + stepped cascades)
  b.object(() => {
    const PL = { tag: 'plava', col: '#2fb8d4', bleed: '#1989a8', pat: PAT.water, hatch: 0, water: true, ink: false, orb: 'plava' };
    box(11.6, 0.12, 60.0, 0, PLAVA_WATER_Y - 0.06, 18, PL);
    // White-cyan foaming spring cascades stepping down along the stream & pouring into Lašva
    const FM = { tag: 'plava', col: '#e9fbfe', bleed: '#9ae2f0', hatch: 0, solid: false };
    for (const [cz, d, a] of [[-10.4, 1.7, 0], [-7.6, 0.8, Math.PI], [8, 0.9, 0], [24, 0.9, Math.PI]]) A(FOAM, 0, PLAVA_WATER_Y + 0.03, cz, { ...FM, hull: true }, a, 0, 0, [cz < -9 ? 6.4 : 10.9, 0.1, d]);
    box(11.2, 1.7, 1.1, 0, 0.85, 47.4, FM);
    // Spring source cave-arch under the fortress crag at (0, 2.2, -12.5)
    const RK = { tag: 'valley', col: '#a8a396', bleed: '#787468', hull: true };
    for (const [x, y, z, w, h, d, a] of [[0, 5.0, -18.2, 6.9, 4.3, 4.4, 0.3], [-5.0, 3.5, -14.5, 2.9, 2.7, 2.5, 1.1], [5.1, 3.3, -14.7, 2.8, 2.5, 2.6, 2.0], [-7.3, 4.2, -16.9, 2.0, 1.5, 1.8, 0.4], [7.6, 4.1, -17.4, 1.8, 1.3, 1.9, 2.6]]) A(DODE, x, y, z, RK, a, 0, 0, [w, h, d]);
    for (const [x, y, w, h] of [[-2.35, 2.5, 1.0, 1.7], [2.4, 2.4, 1.0, 1.6]]) A(DODE, x, y, -12.9, RK, x, 0, 0, [w, h, 0.9]);
    A(DODE, 0, 2.7, -15.2, RK, 0.5, 0, 0, [6.6, 3.3, 2.3]);
    A(CYL16, 0, 1.55, -13.25, { tag: 'valley', col: '#2f3d42', bleed: '#1b2529', hatch: 1.6 }, 0, Math.PI / 2, 0, [2.2, 1.0, 2.0]);      // (the dark mouth the water comes out of)
  });

  // The clear water of the spring ('bistra'): where it comes out of the rock one sees every stone on the bottom. A pool of pale
  // water lies on the stream, and in it, flat, the stones as they look from above, each with its shadow
  b.object(() => {
    const BS = { tag: 'bistra', solid: false, hatch: 0, hull: false, orb: 'bistra' }, cz = -3.8, W = PLAVA_WATER_Y, lie = [];
    const TONES = [['#c3bca9', '#8f8976'], ['#93a7ac', '#66808a'], ['#dccdaa', '#ad9c78'], ['#b09a84', '#80705c'], ['#d6dfda', '#9db0ae'], ['#86a096', '#5c7a72']];
    A(POOL, 0, W + 0.026, cz, { ...BS, ink: false, col: '#5fcfdc', bleed: '#2fb0c6' }, 0, 0, 0, [4.85, 1, 3.15]); A(POOL, 0, W + 0.05, cz, { ...BS, ink: false, col: '#abeeee', bleed: '#74d3dc' }, 0, 0, 0, [4.45, 1, 2.8]);
    const free = (x, z, r) => { const u = x / 4.45, v = (z - cz) / 2.8; return Math.hypot(u, v) < 0.97 * round(Math.atan2(v, u), 1) - r / 2.8 && lie.every(([X, Z, q]) => Math.hypot(X - x, Z - z) > q + r + 0.04); };
    const lay = (x, z, r) => { if (free(x, z, r)) lie.push([x, z, r]); };
    for (let i = 0; i < 12; i++) lay(-3 + (i % 4) * 2 + (R() - 0.5) * 0.9, cz - 1.6 + Math.floor(i / 4) * 1.6 + (R() - 0.5) * 0.7, 0.42 + 0.1 * Math.sin(i * 5));
    for (let i = 0; i < 700; i++) { const a = i * 2.39996, d = Math.sqrt(((i * 11) % 700) / 700) * round(a, 1); lay(Math.cos(a) * d * 4.45, cz + Math.sin(a) * d * 2.8, 0.36 - 0.2 * (i / 700)); }      // (smaller ones wherever there is still room)
    lie.forEach(([x, z, r], i) => {
      const g = STONES[i % 3], [col, bleed] = TONES[(i * 5 + (i >> 2)) % 6], ry = i * 1.7, s = [r, 1, r * (0.78 + 0.1 * Math.sin(i * 3))];
      A(g, x + 0.045, W + 0.074, z + 0.06, { ...BS, ink: false, col: '#58bccb', bleed: '#3a9cb0' }, ry, 0, 0, s); A(g, x, W + 0.098, z, { ...BS, col, bleed, jitter: 0.012 }, ry, 0, 0, s);
    });
  });

  // Animated swimming trout ('pastrmka') in Plava voda around (0, PLAVA_WATER_Y - 0.05, 3.5)
  for (let i = 0; i < 4; i++) {
    const tg = new THREE.Group();
    const tx = -2.2 + i * 1.45, tz = 2.0 + (i % 2) * 3.0;
    tg.position.set(tx, PLAVA_WATER_Y + 0.06, tz);
    scene.add(tg);
    moving('fish', {}, 'pastrmka', tg, 1.7);
    trouts.push({ g: tg, home: V(tx, PLAVA_WATER_Y + 0.06, tz), rx: 1.1, rz: 1.8, speed: 0.75 + i * 0.15, phase: i * 1.6 });
  }

  // Wooden riverside café terraces ('terasa') overhanging both banks of Plava voda (x = -11..-6 and x = 6..11, z = 4..20)
  b.object(() => {
    const TR = { tag: 'terasa', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3, orb: 'terasa' };
    const RL = { tag: 'terasa', col: WOOD_D[0], bleed: WOOD_D[1], wall: true };
    for (const [cx, edgeX] of [[-8.5, -5.6], [8.5, 5.6]]) {
      box(6.2, 0.28, 16.5, cx, TOWN_Y + 0.14, 12, TR);
      box(0.16, 0.9, 16.4, edgeX, TOWN_Y + 0.68, 12, RL);
      for (const rz of [3.8, 20.2]) box(6.0, 0.9, 0.16, cx, TOWN_Y + 0.68, rz, RL);
    }
    // Cute wooden footbridge linking the two café terraces at z = 12
    box(11.8, 0.24, 2.4, 0, TOWN_Y + 0.22, 12, TR);
    for (const rz of [10.85, 13.15]) box(11.6, 0.85, 0.14, 0, TOWN_Y + 0.72, rz, RL);
  });

  // Traditional cushioned sećija bench ('secija') on the west terrace at (-9.8, TOWN_Y, 8.0)
  b.object(() => {
    const SC = { tag: 'secija', orb: 'secija' }, blk = (w, h, d, x, y, z, o = SC) => b.block(BOX, mat4(x, TOWN_Y + y, z, 0, 0, 0, [w, h, d]), o);
    A(SECIJA, -9.8, TOWN_Y + 0.28, 8.0, { tag: 'secija', edge: 40, solid: false });
    b.nAdd += 4;
    blk(1.1, 0.45, 3.6, -9.8, 0.48, 8.0); blk(1.0, 0.20, 3.4, -9.8, 0.78, 8.0); blk(0.36, 0.5, 2.6, -10.12, 1.13, 8.0);      // the bench, its mattress, the row of cushions: to stand on, as before
    for (const s of [-1, 1]) { blk(0.92, 0.28, 0.28, -9.78, 1.02, 8.0 + s * 1.5); blk(1.1, 0.72, 0.07, -9.8, 1.0, 8.0 + s * 1.765, { ...SC, wall: true }); }
    blk(0.08, 0.7, 3.6, -10.32, 1.03, 8.0, { ...SC, wall: true });
  });

  // Colourful parasols ('suncobran') shading the café tables on both terraces
  b.object(() => {
    const UCOLS = [['#e6c373', '#c29c4a'], ['#d6653e', '#ab4726'], ['#4f8ab8', '#36678f']];
    const UPOS = [[-7.6, 7.8], [-7.6, 16.5], [7.8, 7.6], [7.8, 16.2]];
    for (let i = 0; i < UPOS.length; i++) {
      const [ux, uz] = UPOS[i];
      const [c1, c2] = UCOLS[i % UCOLS.length];
      // Café table underneath ('props')
      A(CYL12, ux, TOWN_Y + 0.96, uz, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] }, 0, 0, 0, [0.72, 0.08, 0.72]);
      A(CYL, ux, TOWN_Y + 0.56, uz, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.09, 0.75, 0.09]);
      // Parasol pole & wide octagonal canopy ('suncobran')
      A(CYL, ux, TOWN_Y + 1.95, uz, { tag: 'suncobran', col: WOOD_D[0], bleed: WOOD_D[1], wall: true }, 0, 0, 0, [0.055, 2.2, 0.055]);
      A(parasol(c1, c2), ux, TOWN_Y + 3.05, uz, { tag: 'suncobran', ink: false, hull: true, solid: false }, 0, 0, 0, [1.85, 0.78, 1.85]);      // (panels in two colours and a scalloped hem; the bird meets the plain cone it was)
      b.block(CONE8, mat4(ux, TOWN_Y + 3.05, uz, 0, 0, 0, [1.85, 0.78, 1.85]), { orb: 'suncobran', tag: 'suncobran' });
    }
  });

  // Teapot ('cajnik') & cool lemonade ('limunada') on the east terrace café tables + waitress ('konobarica')
  b.object(() => {
    // Ceramic teapot on east table (7.8, TOWN_Y + 1.0, 7.6)
    // (both stand on the free side of the table, before the pole of the parasol)
    A(TEAPOT, 8.2, TOWN_Y + 0.995, 7.6, { tag: 'cajnik', col: '#d45b3b', bleed: '#a33c22', hull: true, orb: 'cajnik' }, -1.35);
    // Pitcher & glasses of yellow lemonade on east south table (7.8, TOWN_Y + 1.0, 16.2)
    const LM = { orb: 'limunada', tag: 'limunada' };
    // (a glass jug with slices of lemon in it, two glasses with straws, a lemon and half a lemon: as in Neum, see ./things.js)
    const GLS = { tag: 'limunada', edge: 40, solid: false, jitter: 0.005 }, ty = TOWN_Y + 0.994;
    A(GLASS_JUG, 8.13, ty + even(), 16.02, GLS, 1.9, 0, 0, 1.15); b.block(CYL12, mat4(8.13, ty + 0.235, 16.02, 0, 0, 0, [0.165, 0.47, 0.165]), LM);
    for (const [x, z, ry] of [[8.27, 16.47, 0.5], [7.99, 16.6, 2.4]]) { A(LEMONADE, x, ty + even(), z, GLS, ry, 0, 0, 1.15); b.block(CYL12, mat4(x, ty + 0.13, z, 0, 0, 0, [0.075, 0.26, 0.075]), LM); }
    A(LEMONS, 8.34, ty + even(), 15.9, GLS, 1.75, 0, 0, 1.15); b.block(BOX, mat4(8.34, ty + 0.06, 15.9, 1.75, 0, 0, [0.36, 0.12, 0.16]), { wall: true, tag: 'limunada' });
  });
  people.push({ kind: 'trvWaitress', x: 9.2, y: TOWN_Y + 0.28, z: 12.0, ry: -Math.PI / 2, tag: 'konobarica', woman: true });

  // ==================== 4. ZONE 2: ŠARENA DŽAMIJA & CRAFT ARCADE (11 words) ====================
  // Sulejmanija / Šarena džamija at (-26, TOWN_Y, 12)
  // Ground floor: 6-arch stone bezistan arcade ('stub' = columns, 'sest' = 6 arches, 'trgovina' = bazaar stalls)
  // Upper floor: colourful floral painted prayer hall ('sarena' = colourful walls, 'freska' = painted panels)
  b.object(() => {
    const SR = { tag: 'sarena', col: '#f4eedd', bleed: '#ded5bd', pool: 0.75, orb: 'sarena' };
    // Upper painted prayer hall cube
    box(15.6, 6.2, 11.4, -26, TOWN_Y + 6.9, 12, SR);
    // Hipped dark lead roof & slim minaret on west corner (finale 'town' for minaret so 'sarena' stays purely the painted mosque)
    A(hipRoofGeo(16.6, 12.4, 4.0), -26, TOWN_Y + 10.0, 12, { tag: 'sarena', col: '#5a6e6a', bleed: '#3f524e', pat: PAT.roof });
    A(CYL12, -34.2, TOWN_Y + 10.5, 11.2, { tag: 'town', col: STONE_W[0], bleed: STONE_W[1] }, 0, 0, 0, [0.75, 21.0, 0.75]);
    A(CONE8, -34.2, TOWN_Y + 23.0, 11.2, { tag: 'town', col: '#5a6e6a', bleed: '#3f524e' }, 0, 0, 0, [0.85, 4.2, 0.85]);
  });

  // Bright floral painted fresco panels ('freska') wrapping all 4 facades of Šarena džamija!
  b.object(() => {
    const FCOLS = [['#4b8eb8', '#2f6a91'], ['#d96548', '#ad442a'], ['#5ea166', '#3e7845'], ['#e3b33b', '#ba8c1e']];
    for (let i = 0; i < 6; i++) {
      const fx = -32.2 + i * 2.48;
      const [c1, c2] = FCOLS[i % FCOLS.length];
      // Front (+z) painted floral panels
      A(LOBED, fx, TOWN_Y + 6.9, 17.68, { tag: 'freska', col: c1, bleed: c2, ink: false, orb: 'freska' }, 0, 0, 0, [1.9, 4.3, 0.12]);      // (painted straight on the wall, with a soft edge: as boxes with a frame they looked like windows)
      A(ICO, fx, TOWN_Y + 7.2, 17.85, { tag: 'freska', col: '#faf2dc', bleed: '#e3d5b4', solid: false }, 0, 0, 0, [0.55, 0.85, 0.08]);
      // Back (-z) panels
      box(1.9, 4.2, 0.14, fx, TOWN_Y + 6.9, 6.25, { tag: 'freska', col: c1, bleed: c2 });
    }
  });

  // Ground-floor bezistan arcade: 7 stone pillars ('stub') forming 6 painted arches ('sest') along z = 17.5!
  b.object(() => {
    const ST = { tag: 'stub', col: STONE_W[0], bleed: STONE_W[1], pat: PAT.blocks, ps: 0.7, orb: 'stub' };
    for (let i = 0; i < 7; i++) {
      const px = -33.2 + i * 2.4;
      box(0.58, 3.6, 0.65, px, TOWN_Y + 1.8, 17.5, ST);
    }
    // 6 stone arches ('sest') spanning between the 7 columns
    const S6 = { tag: 'sest', col: '#c95c3c', bleed: '#9c3e24', orb: 'sest' };
    for (let i = 0; i < 6; i++) {
      const ax = -32.0 + i * 2.4;
      A(new THREE.TorusGeometry(1.08, 0.22, 6, 12, Math.PI), ax, TOWN_Y + 2.65, 17.55, S6);
    }
    // Ground-floor bazaar shop bays ('trgovina') inside the arcade
    box(15.2, 3.6, 10.6, -26, TOWN_Y + 1.8, 11.8, { tag: 'trgovina', col: '#e3d8c3', bleed: '#c4b69d', pat: PAT.planks, ps: 3, orb: 'trgovina' });
    // Wooden shop counters fronting the bazaar
    for (const cx of [-30.8, -26.0, -21.2]) {
      box(2.8, 0.88, 0.9, cx, TOWN_Y + 0.44, 18.6, { tag: 'trgovina', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    }
  });

  // Bazaar crafts displayed on & beside the shop counters: fabric ('tkanina'), thread ('konac'), bag ('torba'), slippers ('papuce'), jewellery ('nakit'), scissors ('makaze') & tailor ('krojac')
  b.object(() => {
    // Fabric rolls ('tkanina') on west counter (-30.8, 18.6)
    // (bolts of cloth with bands woven in: three in front, each with its loose end hanging over the counter in folds, three behind them and two lying on top)
    {
      const RED = ['#d44842', '#a32e28', '#ee8a7c'], BLUE = ['#3a7cb0', '#245882', '#8ab6da'], YEL = ['#e6b93a', '#b3861a', '#f6dc8c'], GRN = ['#549964', '#387346', '#9cc9a6'], PUR = ['#8a5aa8', '#5e3a78', '#c2a2d6'], ORA = ['#e0803a', '#a8561e', '#f2b98c'], TEAL = ['#3a9a98', '#226a6a', '#92cfcc'];
      const GOLD = ['#f6d76a', '#c09a2c'], WHITE = ['#fbf6e8', '#cfc6ae'], BROWN = ['#9a4a2a', '#6a2e16'], L = 0.86, r = 0.125, y = TOWN_Y + 0.868, e = 19.05 - 18.62;
      const three = [[-0.3, 0.07], [0, 0.11], [0.3, 0.07]], two = [[-0.2, 0.1], [0.2, 0.1]], five = [[-0.32, 0.045], [-0.16, 0.045], [0, 0.045], [0.16, 0.045], [0.32, 0.045]];
      A(tinted([...bolt(L, r, RED, GOLD, three, { e, h: 0.52, k: 10 }, [-31.72, 0, 0]), ...bolt(L, r, BLUE, WHITE, five, { e, h: 0.36, k: 9, ph: 2 }, [-30.8, 0, 0]), ...bolt(L, r, YEL, BROWN, two, { e, h: 0.46, k: 11, ph: 4 }, [-29.88, 0, 0])]), 0, y + even(), 18.62, { tag: 'tkanina', edge: 40, solid: false, jitter: 0.008 });
      A(tinted([...bolt(L, r, ORA, WHITE, [], 0, [-31.72, 0, -0.26]), ...bolt(L, r, TEAL, GOLD, [], 0, [-30.8, 0, -0.26]), ...bolt(L, r, RED, WHITE, [], 0, [-29.88, 0, -0.26]), ...bolt(L, r, GRN, WHITE, three, null, [-31.26, 0.2135, -0.13]), ...bolt(L, r, PUR, GOLD, two, null, [-30.34, 0.2135, -0.13])]), 0, y + even(), 18.62, { tag: 'tkanina', edge: 40, solid: false, jitter: 0.008 });
      b.nAdd += 2;
      for (const [w, dy, z] of [[2.72, 0.125, 18.62], [2.72, 0.125, 18.36], [1.8, 0.3385, 18.49]]) b.block(BOX, mat4(-30.8, y + dy, z, 0, 0, 0, [w, 0.25, 0.25]), { orb: 'tkanina', tag: 'tkanina' });
    }
    // Colourful thread spools ('konac') & metal scissors ('makaze') beside the tailor (-26.0, 18.6)
    const KN_C = [['#e04a42', '#b03028'], ['#468cc4', '#2d6899'], ['#f0c638', '#c49b1e']];
    for (let i = 0; i < 3; i++) {
      A(CYL12, -26.8 + i * 0.34, TOWN_Y + 1.02, 18.5, { tag: 'konac', col: KN_C[i][0], bleed: KN_C[i][1], hull: true, orb: 'konac' }, 0, 0, 0, [0.11, 0.24, 0.11]);
      for (const y of [0.905, 1.15]) A(CYL12, -26.8 + i * 0.34, TOWN_Y + y, 18.5, { tag: 'konac', col: '#c99a5e', bleed: '#94692f', hull: true, shadow: false }, 0, 0, 0, [0.14, 0.035, 0.14]);
    }
    // Scissors ('makaze') resting on counter (-25.2, 18.6)
    for (const [i, a] of [[0, -0.27], [1, 0.27]]) { A(HALF[i][0], -25.24, TOWN_Y + 0.92 + i * 0.025, 18.6, { tag: 'makaze', col: '#a9b2bc', bleed: '#69727b', orb: 'makaze', jitter: 0.004 }, a); A(HALF[i][1], -25.24, TOWN_Y + 0.92 + i * 0.004, 18.6, { tag: 'makaze', col: '#c9462f', bleed: '#8f2a1c', hull: true, orb: 'makaze' }, a); }
    A(CYL, -25.24, TOWN_Y + 0.947, 18.6, { tag: 'makaze', col: '#5b636b', bleed: '#3d444a', solid: false, ink: false }, 0, 0, 0, [0.02, 0.02, 0.02]);      // (the screw that holds them)
    // Handmade leather bag ('torba') on east counter (-21.8, 18.6)
    A(BAG, -21.9, TOWN_Y + 0.895, 18.6, { tag: 'torba', col: '#b06a35', bleed: '#7c431d', hull: true, orb: 'torba' });
    A(BAGSTRAP, -21.9, TOWN_Y + 0.895, 18.6, { tag: 'torba', col: '#6b3819', bleed: '#45210e', hull: true });      // (its flap, buckle and seams: at the end)
    // Embroidered slippers ('papuce') on bench (-20.4, 18.6)
    // (a pair with pointed, turned-up toes, seen a little from the side: the opening for the foot, the sole, the gold stitching)
    for (const [sx, dz, ry] of [[-0.17, -0.04, 0.95], [0.15, 0.06, 1.2]]) {
      A(SLIPPER, -20.5 + sx, TOWN_Y + 0.884, 18.6 + dz, { tag: 'papuce', ink: false, hull: true, solid: false }, ry, 0, 0, 0.47);
      b.nAdd += 2;
      b.block(ICO, mat4(-20.5 + sx, TOWN_Y + 0.96, 18.6, 0, 0, 0, [0.11, 0.08, 0.24]), { orb: 'papuce', tag: 'papuce' });
    }
    // Golden jewellery ('nakit') display stand at (-18.6, 18.6)
    box(0.95, 0.72, 0.75, -18.6, TOWN_Y + 0.36, 18.6, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(0.82, 0.08, 0.62, -18.6, TOWN_Y + 0.76, 18.6, { tag: 'props', col: '#2f3d59', bleed: '#1f293d' });
    for (const [nx, nz] of [[-18.85, 18.5], [-18.4, 18.65], [-18.6, 18.4]]) {
      A(new THREE.TorusGeometry(0.14, 0.035, 6, 12), nx, TOWN_Y + 0.84, nz, { tag: 'nakit', col: '#f2d35c', bleed: '#c7a42c', hull: true, orb: 'nakit' }, 0, Math.PI / 2, 0);
    }
  });
  people.push({ kind: 'trvTailor', x: -26.0, y: TOWN_Y + 0.04, z: 20.0, ry: Math.PI, tag: 'krojac' });

  // ==================== 5. ZONE 3: CLOCK TOWERS, MEDRESA, IVO ANDRIĆ HOUSE & TURBE (12 words) ====================
  // Travnik's Two Sahat-kule (Clock Towers) at (-52, TOWN_Y, 16) and (-48, TOWN_Y, -10)
  // Main clock tower features golden hands ('kazaljka') and numbers ('broj')!
  function buildClockTower(cx, cz, mainDial = false) {
    const TW = { tag: 'town', col: STONE_W[0], bleed: STONE_W[1], pat: PAT.blocks, ps: 0.65, pool: 0.8 };
    b.object(() => {
      box(3.8, 14.5, 3.8, cx, TOWN_Y + 7.25, cz, TW);
      A(hipRoofGeo(4.4, 4.4, 3.2), cx, TOWN_Y + 14.5, cz, { tag: 'town', col: SHINGLE[0], bleed: SHINGLE[1], pat: PAT.roof });
      // Dark clock face on south side
      A(CYL16, cx, TOWN_Y + 12.0, cz + 1.94, { tag: 'town', col: '#2b2824', bleed: '#1a1815', solid: false }, 0, Math.PI / 2, 0, [1.28, 0.12, 1.28]);
    });
    if (mainDial) {
      // A stone ledge under the dial: here the bird stands to open the hands and the numbers (the roof is too steep, the street too far below)
      b.object(() => {
        box(3.6, 0.28, 1.6, cx, TOWN_Y + 9.86, cz + 2.6, TW);
        for (const s of [-1.25, 1.25]) box(0.36, 0.62, 1.05, cx + s, TOWN_Y + 9.42, cz + 2.35, TW);
      });
      // Golden numerals ('broj') around the dial
      b.object(() => {
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const BR = { tag: 'broj', col: '#f5cc42', bleed: '#c99e1e', solid: false, shadow: false, orb: 'broj' };
          if (HOURS[k]) A(HOURS[k], cx + Math.sin(a) * 0.95, TOWN_Y + 12.0 + Math.cos(a) * 0.95, cz + 2.02, { ...BR, hull: true }, 0, 0, 0, [1.15, 1.15, 1]);
          else box(0.1, 0.24, 0.10, cx + Math.sin(a) * 0.99, TOWN_Y + 12.0 + Math.cos(a) * 0.99, cz + 2.02, { ...BR, hull: true }, 0, 0, -a);
        }
      });
      // Animated golden clock hands ('kazaljka')
      const hg = new THREE.Group();
      hg.position.set(cx, TOWN_Y + 12.0, cz + 2.06);
      scene.add(hg);
      const minG = new THREE.Group(); hg.add(minG);
      const hrG = new THREE.Group(); hg.add(hrG);
      dynMesh(BOX, 'kazaljka', '#ffdf5e', '#d4ae24', minG, 0, 0.45, 0, [0.10, 0.92, 0.08], 1.1);
      dynMesh(BOX, 'kazaljka', '#f2b82e', '#c28c14', hrG, 0, 0.32, 0.02, [0.14, 0.64, 0.08], 1.1);
      hrG.rotation.z = -0.8;
      clockHands.push({ min: minG, hour: hrG });
    }
  }
  buildClockTower(-52, 16, true);
  buildClockTower(-48, -10, false);

  // Ottoman Vizier Turbe ('turbe') & carved stone inscription ('natpis') at (-46, TOWN_Y, 30)
  b.object(() => {
    const TB = { tag: 'turbe', col: STONE_W[0], bleed: STONE_W[1], pat: PAT.blocks, ps: 0.7, orb: 'turbe' };
    A(CYL, -46, TOWN_Y + 0.35, 30, TB, Math.PI / 8, 0, 0, [3.2, 0.7, 3.2]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      A(CYL, -46 + Math.cos(a) * 2.5, TOWN_Y + 2.2, 30 + Math.sin(a) * 2.5, TB, 0, 0, 0, [0.22, 3.2, 0.22]);
    }
    A(HEMI, -46, TOWN_Y + 3.8, 30, { tag: 'turbe', col: '#69857c', bleed: '#4a665d', hull: true }, 0, 0, 0, [2.9, 2.4, 2.9]);
    // Carved stone inscription tablet ('natpis') above south entrance
    box(1.9, 0.75, 0.22, -46, TOWN_Y + 3.65, 32.75, { tag: 'natpis', col: '#f2ead8', bleed: '#cfc3aa', orb: 'natpis' });
    A(SCRIPT, -46, TOWN_Y + 3.65, 32.872, { tag: 'natpis', ink: false, hull: false, solid: false });      // (lines of writing cut into it, where three plain bars were)
    b.nAdd += 2;
  });

  // Medresa Library Pavilion ('biblioteka') with bookshelf ('polica') & stacked books ('knjiga') at (-66, TOWN_Y, 16)
  b.object(() => {
    const BL = { tag: 'biblioteka', col: '#e8dec8', bleed: '#c7baa0', pat: PAT.blocks, ps: 0.65, orb: 'biblioteka' };
    box(9.5, 4.8, 7.2, -66, TOWN_Y + 2.4, 16, BL);
    A(hipRoofGeo(10.6, 8.2, 2.8), -66, TOWN_Y + 4.8, 16, { tag: 'biblioteka', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    // Outdoor covered reading bookshelf ('polica') on south front at (-66, TOWN_Y, 20.1)
    const PL = { tag: 'polica', col: WOOD_D[0], bleed: WOOD_D[1], pat: PAT.planks, ps: 3, orb: 'polica' };
    // (a bookcase with its shelves, and books on them as one knows them: backs in rows, a pile, one standing open)
    A(BOOKCASE, -66, TOWN_Y, 20.1425, { tag: 'polica', edge: 40, hull: false, solid: false });
    b.block(BOX, mat4(-66, TOWN_Y + 1.1, 20.1, 0, 0, 0, [3.4, 2.2, 0.55]), { orb: 'polica', tag: 'polica' });
    A(BOOKS, -66, TOWN_Y + 0.004, 20.1425, { tag: 'knjiga', edge: 40, hull: false, solid: false, jitter: 0.008 });
    b.nAdd += 23;
    b.block(BOX, mat4(-66.005, TOWN_Y + 1.14, 20.28, 0, 0, 0, [2.87, 1.68, 0.36]), { orb: 'knjiga', tag: 'knjiga' });
  });

  // Ivo Andrić Birthplace House (Rodna kuća Ive Andrića) at (-66, TOWN_Y, -4)
  // Includes wooden balcony ('balkon'), writer ('pisac'), quill ('pero'), inkwell ('tinta') & wax-sealed letter ('pismo')!
  b.object(() => {
    const HS = { tag: 'town', col: LIME[0], bleed: LIME[1], pool: 0.7 };
    box(8.8, 2.6, 6.8, -66, TOWN_Y + 1.3, -4, { tag: 'town', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.7 });
    box(9.2, 3.2, 7.2, -66, TOWN_Y + 4.2, -4, HS);
    A(hipRoofGeo(10.2, 8.2, 3.0), -66, TOWN_Y + 5.8, -4, { tag: 'town', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    for (const x of [-3.4, 3.4]) pane(0.95, 1.3, -66 + x, TOWN_Y + 4.3, -0.34, { tag: 'town', col: '#55646e', bleed: '#333f47' });
    for (const [x, y, w, h] of [[0, 4.15, 1.1, 2.0], [0, 1.1, 1.3, 2.2], [-2.9, 1.5, 0.9, 1.0], [2.9, 1.5, 0.9, 1.0]]) pane(w, h, -66 + x, TOWN_Y + y, y > 3 ? -0.34 : -0.54, { tag: 'town', col: w > 1 ? WOOD_D[0] : '#55646e', bleed: w > 1 ? WOOD_D[1] : '#333f47' });
    // Carved wooden Bosnian balcony ('balkon') jutting out on the south front
    const BK = { tag: 'balkon', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3, orb: 'balkon' };
    box(4.6, 0.28, 2.0, -66, TOWN_Y + 3.0, 0.4, BK);
    // (a railing of bars, else it is a box on the wall; what stops the bird is a plain board, as high as the rail)
    box(4.7, 0.13, 0.2, -66, TOWN_Y + 4.06, 1.35, { ...BK, solid: false }); b.block(BOX, mat4(-66, TOWN_Y + 3.62, 1.35, 0, 0, 0, [4.6, 1.02, 0.18]), { wall: true });
    for (const sx of [-2.22, 2.22]) { box(0.2, 0.13, 1.8, -66 + sx, TOWN_Y + 4.06, 0.45, { ...BK, solid: false }); b.block(BOX, mat4(-66 + sx, TOWN_Y + 3.62, 0.4, 0, 0, 0, [0.18, 1.02, 2.0]), { wall: true }); }
  });
  // Writer's courtyard table in front of Ivo Andrić's house at (-66, TOWN_Y, 3.4)
  // (a table on two sides: the writer's knees are under it)
  box(2.0, 0.12, 1.1, -66, TOWN_Y + 0.785, 3.4, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
  for (const s of [-0.84, 0.84]) box(0.12, 0.74, 0.92, -66 + s, TOWN_Y + 0.36, 3.4, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
  box(1.54, 0.12, 0.08, -66, TOWN_Y + 0.3, 3.5, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1], hull: true });
  people.push({ kind: 'trvWriter', x: -66.0, y: TOWN_Y + 0.04, z: 2.4, ry: 0, tag: 'pisac' });
  b.object(() => {
    // Ink bottle ('tinta')
    A(INKWELL, -65.4, TOWN_Y + 0.842 + even(), 3.35, { tag: 'tinta', edge: 40, solid: false, jitter: 0.006 });
    b.block(CYL12, mat4(-65.4, TOWN_Y + 0.96, 3.35, 0, 0, 0, [0.13, 0.24, 0.13]), { orb: 'tinta', tag: 'tinta' });
    // A goose feather to write with ('pero') stands in it
    for (const [w, l, z, col, bleed] of [[0.25, 0.72, 3.335, '#8aa6cf', '#4f73a6'], [0.19, 0.68, 3.355, '#f4f7fc', '#9db4d6']]) A(small.QUILL, -65.52, TOWN_Y + 1.36, z, { tag: 'pero', col, bleed, hull: true, orb: 'pero' }, -Math.PI / 2, -Math.PI / 2 + 0.33, Math.PI / 2, [w, 0.018, l]);
    // Folded letter with red wax seal ('pismo')
    A(LETTER, -66.3, TOWN_Y + 0.845 + even(), 3.35, { tag: 'pismo', edge: 40, solid: false, jitter: 0.004 }, 0.12);
    b.nAdd += 1;
    b.block(BOX, mat4(-66.3, TOWN_Y + 0.88, 3.35, 0.12, 0, 0, [0.55, 0.04, 0.40]), { orb: 'pismo', tag: 'pismo' }); b.block(CYL12, mat4(-66.3, TOWN_Y + 0.91, 3.35, 0, 0, 0, [0.09, 0.04, 0.09]), { tag: 'pismo' });
  });

  // ==================== 6. ZONE 4: TRAVNIK FOOD PLAZA - ĆEVAPI, PITA & DINING (12 words) ====================
  // Outdoor Travnik grill station at (26, TOWN_Y, 18)
  b.object(() => {
    // Iron barbecue grill ('rostilj') & glowing embers ('zar')
    box(3.0, 0.95, 1.2, 26, TOWN_Y + 0.48, 18, { tag: 'rostilj', col: '#45484d', bleed: '#2c2e32', orb: 'rostilj' });
    box(2.6, 0.16, 0.9, 26, TOWN_Y + 0.98, 18, { tag: 'zar', col: '#ff661a', bleed: '#cc3300', hull: true, orb: 'zar' });
    for (let i = 0; i < 6; i++) {
      A(ICO, 24.9 + i * 0.44, TOWN_Y + 1.08, 18, { tag: 'zar', col: '#ff9c24', bleed: '#d94810', solid: false }, 0, 0, 0, [0.16, 0.10, 0.16]);
    }
    smoke.push(V(26, TOWN_Y + 1.5, 18));
  });
  // Chef ('kuhar') & assistant cooking ('kuhati')
  people.push({ kind: 'trvChef', x: 25.0, y: TOWN_Y + 0.04, z: 16.8, ry: 0, tag: 'kuhar' });
  people.push({ kind: 'trvChef', x: 27.2, y: TOWN_Y + 0.04, z: 16.8, ry: 0, tag: 'kuhati', woman: true });

  // Bosnian dining table at (26, TOWN_Y, 26) laid with tepsija, pita, kajmak, jogurt, tanjir, kasika, viljuska, noz!
  b.object(() => {
    box(4.6, 0.12, 2.2, 26, TOWN_Y + 0.88, 26, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const sx of [-2.0, 2.0]) for (const sz of [-0.9, 0.9]) box(0.16, 0.86, 0.16, 26 + sx, TOWN_Y + 0.43, 26 + sz, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    // Round metal baking pan ('tepsija') & spiral Bosnian pie ('pita')
    A(CYL16, 24.6, TOWN_Y + 0.98, 25.8, { tag: 'tepsija', col: '#b8bcc2', bleed: '#8a8e94', orb: 'tepsija' }, 0, 0, 0, [0.68, 0.12, 0.68]);
    A(PITA, 24.6, TOWN_Y + 1.031 + even(), 25.8, { tag: 'pita', ink: false, hull: true, solid: false }, 0.5);      // (one roll, coiled)
    b.nAdd += 1;
    b.block(new THREE.TorusGeometry(0.42, 0.12, 6, 16), mat4(24.6, TOWN_Y + 1.06, 25.8, 0, Math.PI / 2, 0), { orb: 'pita', tag: 'pita' }); b.block(new THREE.TorusGeometry(0.20, 0.11, 6, 12), mat4(24.6, TOWN_Y + 1.07, 25.8, 0, Math.PI / 2, 0), { tag: 'pita' });
    // Creamy kajmak bowl ('kajmak') & yogurt glass ('jogurt')
    A(KAJMAK, 25.8, TOWN_Y + 0.94, 25.5, { tag: 'kajmak', ink: false, hull: true, solid: false });      // (a swirl of cream in its bowl; the bowl itself is built at the end and stays drawn)
    b.block(SPHERE, mat4(25.8, TOWN_Y + 1.1, 25.5, 0, 0, 0, [0.25, 0.13, 0.25]), { orb: 'kajmak', tag: 'kajmak' });
    A(YOGURT, 26.4, TOWN_Y + 0.946 + even(), 25.6, { tag: 'jogurt', edge: 40, solid: false, jitter: 0.006 });      // (a glass of it and the crock it came in)
    b.nAdd += 1;
    b.block(CYL12, mat4(26.4, TOWN_Y + 1.12, 25.6, 0, 0, 0, [0.13, 0.36, 0.13]), { orb: 'jogurt', tag: 'jogurt' }); b.block(CYL12, mat4(26.65, TOWN_Y + 1.1, 25.39, 0, 0, 0, [0.135, 0.32, 0.135]), { wall: true, tag: 'jogurt' });
    // Ceramic plate ('tanjir'), spoon ('kasika'), fork ('viljuska') & knife ('noz') at (27.4, TOWN_Y + 0.96, 26.2)
    const PT = { tag: 'tanjir', col: '#fbfaf6', bleed: '#a9b4c4', orb: 'tanjir' }, STEEL = { col: '#aebccb', bleed: '#5f7389', hull: true };
    A(CYL16, 27.35, TOWN_Y + 0.965, 26.2, { ...PT, hull: true }, 0, 0, 0, [0.38, 0.05, 0.38]);
    A(CYL16, 27.35, TOWN_Y + 0.975, 26.2, { ...PT, col: '#4f79ad', bleed: '#35588a', ink: false }, 0, 0, 0, [0.345, 0.05, 0.345]);
    A(CYL16, 27.35, TOWN_Y + 0.985, 26.2, PT, 0, 0, 0, [0.31, 0.05, 0.31]);
    A(small.FORK, 26.8, TOWN_Y + 0.97, 26.22, { ...STEEL, tag: 'viljuska', orb: 'viljuska' }, Math.PI, 0, 0, [0.17, 0.045, 0.66]);
    A(KNIFE, 27.87, TOWN_Y + 0.97, 26.22, { tag: 'noz', edge: 40, solid: false, jitter: 0.004 }); b.block(small.KNIFE, mat4(27.87, TOWN_Y + 0.97, 26.22, Math.PI, 0, 0, [0.1, 0.045, 0.7]), { orb: 'noz', tag: 'noz' });      // (a wooden handle on the knife, a hollow in the spoon)
    A(SPOON, 28.12, TOWN_Y + 0.97, 26.22, { tag: 'kasika', edge: 40, solid: false, jitter: 0.004 }); b.block(small.SPOON, mat4(28.12, TOWN_Y + 0.97, 26.22, Math.PI, 0, 0, [0.18, 0.045, 0.64]), { orb: 'kasika', tag: 'kasika' });
  });

  // Summer vegetable crates beside the food plaza: tomatoes ('paradajz') & cucumbers ('krastavac') at (34, TOWN_Y, 20)
  b.object(() => {
    box(1.5, 0.55, 1.1, 33.4, TOWN_Y + 0.28, 20.0, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    box(1.5, 0.55, 1.1, 35.4, TOWN_Y + 0.28, 20.0, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    for (let i = 0; i < 6; i++) {
      A(SPHERE, 32.95 + (i % 3) * 0.45, TOWN_Y + 0.64, 19.75 + Math.floor(i / 3) * 0.48, {
        tag: 'paradajz', col: '#de352b', bleed: '#a82018', hull: true, orb: 'paradajz',
      }, 0, 0, 0, 0.19);
      A(STALK, 32.95 + (i % 3) * 0.45, TOWN_Y + 0.822, 19.75 + Math.floor(i / 3) * 0.48, { tag: 'paradajz', col: '#4d8f3a', bleed: '#2f6626', solid: false, jitter: 0.004 }, i);
    }
    {      // (striped ones, and one cut open with slices before it; the bird meets the eight plain ones they were)
      const at = Array.from({ length: 8 }, (_, i) => [34.92 + (i % 4) * 0.32, TOWN_Y + 0.63, 19.75 + Math.floor(i / 4) * 0.5, 0.12 * Math.sin(i * 2.7), i === 6]);
      A(cukes(at), 0, 0, 0, { tag: 'krastavac', ink: false, hull: true, solid: false });
      b.nAdd += 7;
      for (const [x, y, z, ry] of at) b.block(CUKE, mat4(x, y, z, ry, Math.PI / 2, 0, [0.085, 0.46, 0.085]), { orb: 'krastavac', tag: 'krastavac' });
    }
  });

  // Scenic Bosnian town houses flanking east & west plazas ('town')
  function buildTownHouse(hx, hz, w, d, h, ry = 0) {
    b.object(() => {
      box(w, 1.4, d, hx, TOWN_Y + 0.7, hz, { tag: 'town', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.7 }, ry);
      box(w + 0.4, h, d + 0.4, hx, TOWN_Y + 1.4 + h / 2, hz, { tag: 'town', col: LIME[0], bleed: LIME[1] }, ry);
      A(hipRoofGeo(w + 1.1, d + 1.1, 2.8), hx, TOWN_Y + 1.4 + h, hz, { tag: 'town', col: TILE[0], bleed: TILE[1], pat: PAT.roof }, ry);
      b.push(mat4(hx, TOWN_Y, hz, ry));
      const WN = { tag: 'town', col: '#55646e', bleed: '#333f47' }, DR = { tag: 'town', col: WOOD_D[0], bleed: WOOD_D[1] };
      for (const s of [-1, 1]) { for (const x of [-0.31, 0, 0.31]) if (x || s < 0) pane(0.8, 1.15, x * w, 1.4 + h * 0.52, s * (d / 2 + 0.26), WN, s < 0 ? Math.PI : 0); pane(0.8, 1.15, s * (w / 2 + 0.26), 1.4 + h * 0.52, 0, WN, s * Math.PI / 2); }
      box(1.15, 2.2, 0.32, 0, 1.1, d / 2 + 0.15, DR); box(0.75, 1.9, 0.75, w * 0.24, 1.4 + h + 1.7, -d * 0.12, { tag: 'town', col: LIME[1], bleed: STONE_G[1], hull: true });
      b.pop();
    });
  }
  buildTownHouse(24, -4, 7.2, 5.8, 3.2, 0.05);
  buildTownHouse(38, 6, 6.8, 5.6, 3.0, -0.06);
  buildTownHouse(-24, -8, 6.8, 5.4, 3.1, 0.04);
  buildTownHouse(-18, 34, 6.4, 5.2, 2.9, -0.04);

  // ==================== 7. ZONE 5: LAŠVA VALLEY & FARMSTEAD (8 words) ====================
  // Smooth river gravel bar ('sljunak') along the south Lašva edge at (-16, 0.15, 64.5)
  b.object(() => {
    const SL = { tag: 'sljunak', col: '#cdc8bc', bleed: '#a39e92', hull: true, orb: 'sljunak' };
    A(new THREE.SphereGeometry(1, 14, 3, 0, Math.PI * 2, 0, Math.PI / 2), -16, -0.1, 64.5, SL, 0, 0, 0, [5.5, 0.5, 2.0]);
    // pebbles of many sizes and colours, side by side all over it
    const TONES = [['#bdb6a6', '#8f8976'], ['#8f9ba1', '#646f76'], ['#d9d0b8', '#aca184'], ['#a58d76', '#77634f'], ['#dcdfd8', '#a3aca6'], ['#7f8780', '#59615b']], lie = [];
    for (let i = 0; i < 420; i++) { const a = i * 2.39996, d = Math.sqrt(((i * 11) % 420) / 420), x = Math.cos(a) * d * 5.1, z = Math.sin(a) * d * 1.75, r = 0.36 - 0.2 * (i / 420); if (lie.every(([X, Z, q]) => Math.hypot(X - x, Z - z) > (q + r) * 0.92)) lie.push([x, z, r]); }
    lie.forEach(([x, z, r], i) => { const [col, bleed] = TONES[(i * 5 + (i >> 2)) % 6]; A(DOME, -16 + x, 0.5 * Math.sqrt(Math.max(0, 1 - (x / 5.5) ** 2 - (z / 2) ** 2)) - 0.15, 64.5 + z, { ...SL, col, bleed, solid: false, shadow: false }, i * 1.7, 0, 0, [r, r * 0.7, r * 0.8]); });
  });

  // Broad Bosnian oak trees ('hrast') & white-barked birch trees ('breza') on the south valley bank
  for (const [ox, oz, s] of [[-26, 76, 1.15], [-38, 82, 1.0]]) {
    b.object(() => {
      A(CYL, ox, TOWN_Y + 2.2 * s, oz, { tag: 'hrast', col: '#5c4028', bleed: '#3d2918', orb: 'hrast' }, 0, 0, 0, [0.48 * s, 4.4 * s, 0.48 * s]);
      for (const [dx, dy, dz, r] of [[0, 5.2, 0, 2.8], [-1.7, 4.6, 0.8, 1.9], [1.7, 4.7, -0.7, 1.9]]) {
        A(ICO, ox + dx * s, TOWN_Y + dy * s, oz + dz * s, { tag: 'hrast', col: '#4a853c', bleed: '#306125', hull: true, sway: 5.5 }, 0, 0, 0, r * s);
      }
    });
    moteEmitters.push({ x: ox, y: TOWN_Y + 4.5, z: oz, r: 3.5 });
  }
  for (const [bx, bz, s] of [[32, 74, 1.05], [40, 78, 0.95]]) {
    b.object(() => {      // (the white trunk with its black marks tells a birch, and the hanging tufts of leaves; the bird meets it where the old trunk and crown were)
      const [still, sways] = birch(bx);
      A(still, bx, TOWN_Y - 0.03, bz, { tag: 'breza', edge: 40, solid: false, jitter: 0.012 }, bx, 0, 0, s);
      A(sways, bx, TOWN_Y - 0.03, bz, { tag: 'breza', ink: false, hull: true, solid: false, sway: 5.5 }, bx, 0, 0, s);
      b.nAdd += 3;
      b.block(CYL, mat4(bx, TOWN_Y + 2.6 * s, bz, 0, 0, 0, [0.22 * s, 5.2 * s, 0.22 * s]), { orb: 'breza', tag: 'breza' });
      b.block(ICO, mat4(bx, TOWN_Y + 5.6 * s, bz, 0, 0, 0, [2.0 * s, 2.4 * s, 2.0 * s]), { tag: 'breza' });
    });
  }

  // Tall golden haystack ('sijeno') on the south valley meadow at (-8, TOWN_Y, 82)
  b.object(() => {
    const SJ = { tag: 'sijeno', col: '#e3bd4c', bleed: '#b89226', hull: true, orb: 'sijeno' };
    // (built round a pole, as they are in Bosnia: broad at the belly, pointed at the top)
    A(lathe([[0, 0], [2.2, 0], [2.32, 0.4], [2.1, 1.2], [1.55, 2.2], [0.95, 3.1], [0.4, 3.8], [0, 4.15]], 11), -8, TOWN_Y - 0.02, 82, { ...SJ, col: '#d3a637', bleed: '#9c7418' });
    A(STRAW, -8, TOWN_Y, 82, { ...SJ, solid: false, shadow: false });
    A(CYL, -8, TOWN_Y + 4.5, 82, { tag: 'sijeno', col: WOOD_D[0], bleed: WOOD_D[1], hull: true }, 0, 0, 0, [0.07, 1.1, 0.07]);
  });

  // Farmyard birds: white goose ('guska'), proud rooster ('pijetao'), hen ('kokos') & eggs ('jaje') at (12..22, TOWN_Y, 74..80)
  // Goose ('guska')
  {
    const gg = new THREE.Group(); gg.position.set(11, TOWN_Y + 0.04, 74); gg.rotation.y = Math.PI - 0.95; scene.add(gg);
    const hd = jointed('goose', {}, 'neck', 'guska', gg, 1.15);
    farmBirds.push({ g: gg, head: hd, ry: gg.rotation.y, phase: 0 });
  }
  // Rooster ('pijetao')
  {
    const rg = new THREE.Group(); rg.position.set(16, TOWN_Y + 0.04, 76); rg.rotation.y = Math.PI + 1.0; scene.add(rg);
    const hd = jointed('rooster', {}, 'hd', 'pijetao', rg, 1.1);
    farmBirds.push({ g: rg, head: hd, ry: rg.rotation.y, phase: 1.8 });
  }
  // Hen ('kokos') & straw basket with white eggs ('jaje')
  b.object(() => {
    A(beast('rooster', { hen: true }), 20, TOWN_Y, 75.5, { tag: 'kokos', orb: 'kokos', hull: true }, Math.PI - 0.75, 0, 0, 1.15);      // (she stands across the view)
    for (const [x, z] of [[11, 74], [16, 76]]) b.block(BOX, mat4(x, TOWN_Y + 0.5, z, 0, 0, 0, [0.7, 1.0, 0.9]));      // (the goose and the rooster move: one plain block each, so that the bird stands beside them)
    // Straw nest + eggs ('jaje') at (21.6, TOWN_Y, 75.8)
    A(CYL12, 21.6, TOWN_Y + 0.18, 75.8, { tag: 'props', col: '#cfa854', bleed: '#a37f32' }, 0, 0, 0, [0.55, 0.26, 0.55]);
    for (const [ex, ez] of [[21.45, 75.7], [21.75, 75.72], [21.60, 75.95]]) {
      A(SPHERE, ex, TOWN_Y + 0.36, ez, { tag: 'jaje', col: '#f0cfa4', bleed: '#c8965f', hull: true, orb: 'jaje' }, 0, 0, 0, [0.11, 0.15, 0.11]);
    }
  });

  // ==================== 8. ZONE 6: MOUNT VLAŠIĆ FOOTHILLS & SHEPHERDS (9 words) ====================
  // NW Foothill terrace (y = FOOTHILL_Y = 14.0, x = -40..-64, z = -34..-52)
  // Wooden sheepfold pen ('tor')
  b.object(() => {
    const TR = { tag: 'tor', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3, wall: true, orb: 'tor' };
    for (const [fx, fz, w, d] of [
      [-46, -36, 12, 0.22], [-46, -48, 12, 0.22], [-52, -42, 0.22, 12], [-40, -42, 0.22, 12],
    ]) {
      box(w, 0.22, d, fx, FOOTHILL_Y + 0.45, fz, TR);
      box(w, 0.22, d, fx, FOOTHILL_Y + 0.95, fz, TR);
    }
    for (let x = -52; x <= -40; x += 3) for (const z of [-36, -48]) box(0.24, 1.3, 0.24, x, FOOTHILL_Y + 0.65, z, TR);
  });

  // Shepherd ('pastir') with curved staff ('stap') standing beside the sheepfold; a second staff leans on the fence, where one sees all of it
  b.object(() => {
    const SF = { tag: 'stap', col: '#b0713a', bleed: '#6f4120', hull: true, orb: 'stap' };
    b.push(mat4(-39.55, FOOTHILL_Y, -38.4, 0, 0, 0.17));
    A(CYL, 0, 0.8, 0, SF, 0, 0, 0, [0.045, 1.6, 0.045]); A(HORN, -0.19, 1.59, 0, SF, 0, 0, 0, [0.19, 0.19, 0.19]);
    b.pop();
  });
  people.push({ kind: 'trvShepherd', x: -38.0, y: FOOTHILL_Y + 0.04, z: -40.5, ry: -Math.PI / 2, tag: 'pastir' });

  // Vlašić sheep flock ('stado') + brass bell ('zvonce') on the lead sheep!
  b.object(() => {
    const SH_POS = [[-43, -40], [-46, -42], [-49, -40], [-45, -45], [-48, -44]];
    for (let i = 0; i < SH_POS.length; i++) {
      const [sx, sz] = SH_POS[i];
      A(beast('sheep'), sx, FOOTHILL_Y, sz, { tag: 'stado', orb: 'stado', hull: true }, Math.PI / 2 + [0, 0.5, -0.4, 0.8, -0.2][i], 0, 0, 1.1);
    }
    // Brass sheep bell ('zvonce') hanging beneath the lead sheep's neck at (-42.5, FOOTHILL_Y + 0.64, -40)
    A(BELL, -42.45, FOOTHILL_Y + 0.47, -40.0, { tag: 'zvonce', col: '#e8bc38', bleed: '#b58b18', hull: true, orb: 'zvonce' }, 0, 0, 0, [0.165, 0.24, 0.165]);
    A(ICO, -42.45, FOOTHILL_Y + 0.465, -40.0, { tag: 'zvonce', col: '#8a6a1c', bleed: '#5e4710', solid: false }, 0, 0, 0, 0.04);      // (its clapper)
  });

  // Vlašić cheese barrel ('bacva') & gleaming milk churn ('mlijeko') at (-34, FOOTHILL_Y, -35)
  b.object(() => {
    A(BARREL, -34.5, FOOTHILL_Y - 0.005, -35.0, { tag: 'bacva', edge: 40, solid: false, jitter: 0.012 }, 0.35);      // (staves that belly out, and hoops)
    b.nAdd += 2;
    b.block(CYL12, mat4(-34.5, FOOTHILL_Y + 0.62, -35.0, 0, 0, 0, [0.55, 1.24, 0.55]), { orb: 'bacva', tag: 'bacva' });
    for (const hy of [0.35, 0.90]) b.block(new THREE.TorusGeometry(0.56, 0.04, 6, 14), mat4(-34.5, FOOTHILL_Y + hy, -35.0, 0, Math.PI / 2, 0), { tag: 'bacva' });
    // Milk churn & fresh white milk ('mlijeko') at (-32.8, FOOTHILL_Y, -35.0)
    A(CAN, -32.8, FOOTHILL_Y - 0.01, -35.0, { tag: 'mlijeko', col: '#a9bccd', bleed: '#6f8aa3', hull: true, twoSided: true, orb: 'mlijeko' });
    // (a wooden pail of milk beside the can; the pail itself stays drawn)
    const MK = { tag: 'mlijeko', col: '#fdfeff', bleed: '#cfdcea', ink: false, shadow: false };
    A(new THREE.CylinderGeometry(0.33, 0.26, 0.42, 12), -32.1, FOOTHILL_Y + 0.2, -34.7, { tag: 'props', col: '#b77b3f', bleed: '#7f4f22', hull: true });
    A(CYL12, -32.1, FOOTHILL_Y + 0.42, -34.7, MK, 0, 0, 0, [0.285, 0.03, 0.285]); A(CYL12, -32.8, FOOTHILL_Y + 0.9, -35.0, MK, 0, 0, 0, [0.145, 0.03, 0.145]);
  });

  // Wild blackberries ('kupina') & woodland mushrooms ('gljiva') on the NE Vlašić foothill terrace (x = 34..46, z = -34..-42, y = FOOTHILL_Y)
  b.object(() => {
    A(ICO, 36, FOOTHILL_Y + 0.75, -34, { tag: 'hills', col: '#3e7032', bleed: '#284f1f', hull: true }, 0, 0, 0, [1.5, 0.95, 1.4]);
    for (const [az, el] of [[-0.95, 0.5], [-0.42, 0.18], [-0.2, 0.75], [0.3, 0.35], [0.95, 0.5]]) {
      const kx = 36 + 1.54 * Math.cos(el) * Math.sin(az), ky = FOOTHILL_Y + 0.75 + 0.98 * Math.sin(el), kz = -34 + 1.44 * Math.cos(el) * Math.cos(az);
      A(BERRY, kx, ky, kz, { tag: 'kupina', col: '#4a2459', bleed: '#24102f', hull: true, shadow: false, orb: 'kupina' }, az, 0, 0, [0.185, 0.21, 0.185]);
      A(CONE8, kx, ky + 0.2, kz, { tag: 'kupina', col: '#4c8f3a', bleed: '#2f6a26', ink: false, solid: false, shadow: false }, az, 0, 0, [0.14, 0.07, 0.14]);
    }
    // Woodland mushrooms ('gljiva') at (43, FOOTHILL_Y, -36)
    for (const [gx, gz, sc] of [[42.4, -36.0, 1.1], [43.3, -35.4, 0.85], [43.0, -36.8, 0.95]]) {
      A(CYL, gx, FOOTHILL_Y + 0.28 * sc, gz, { tag: 'gljiva', col: '#f5eedc', bleed: '#d6ccb4', hull: true, orb: 'gljiva' }, 0, 0, 0, [0.11 * sc, 0.56 * sc, 0.11 * sc]);
      A(HEMI, gx, FOOTHILL_Y + 0.52 * sc, gz, { tag: 'gljiva', col: '#c94c2e', bleed: '#96321a', hull: true }, 0, 0, 0, [0.38 * sc, 0.28 * sc, 0.38 * sc]);
      A(CYL12, gx, FOOTHILL_Y + 0.52 * sc, gz, { tag: 'gljiva', col: '#efe0c2', bleed: '#c9b48e', ink: false }, 0, 0, 0, [0.35 * sc, 0.05, 0.35 * sc]);      // (closed underneath, on its stem)
      for (const [a, u] of [[0.4, 0.75], [1.7, 0.45], [2.9, 0.85], [4.1, 0.5], [5.2, 0.8]]) A(SPOT, gx + Math.cos(a) * 0.36 * sc * Math.sin(u), FOOTHILL_Y + (0.52 + 0.275 * Math.cos(u)) * sc, gz + Math.sin(a) * 0.36 * sc * Math.sin(u), { tag: 'gljiva', col: '#fbf4e4', bleed: '#e0d3b8', ink: false, solid: false }, a, 0, 0, [0.055 * sc, 0.035 * sc, 0.055 * sc]);
    }
  });

  // ==================== 9. ZONE 7: STARI GRAD TRAVNIK FORTRESS (5 words, Stage 2!) ====================
  // Towering medieval-Ottoman citadel walls ('zidine', Stage 2!) crowning the crag at (0, FORT_Y, -48)
  b.object(() => {
    const ZD = { tag: 'zidine', col: '#d8ceb8', bleed: '#b0a388', pat: PAT.blocks, ps: 0.6, pool: 0.85, orb: 'zidine' };
    const RF = { tag: 'zidine', col: TILE[0], bleed: TILE[1], pat: PAT.roof };
    // Outer stone walls around the crag perimeter
    box(28, 6.2, 2.2, 0, FORT_Y + 3.1, -36, ZD); // South curtain wall overlooking Plava voda
    box(28, 6.2, 2.2, 0, FORT_Y + 3.1, -60, ZD); // North wall
    box(2.2, 6.2, 26, -13, FORT_Y + 3.1, -48, ZD); // West wall
    box(2.2, 6.2, 26, 13, FORT_Y + 3.1, -48, ZD); // East wall
    for (let cx = -12; cx <= 12; cx += 3.0) box(1.4, 1.1, 2.3, cx, FORT_Y + 6.7, -36, ZD);
    // Stout octagonal keep tower (Central Bastion) at (-5, FORT_Y, -52)
    A(CYL, -5, FORT_Y + 5.8, -52, ZD, Math.PI / 8, 0, 0, [5.4, 11.6, 5.4]);
    A(CONE8, -5, FORT_Y + 13.4, -52, RF, Math.PI / 8, 0, 0, [6.0, 3.8, 6.0]);
    // Corner watchtowers
    for (const [tx, tz] of [[13, -36], [-13, -36], [13, -60]]) {
      box(4.2, 8.8, 4.2, tx, FORT_Y + 4.4, tz, ZD);
      A(hipRoofGeo(5.0, 5.0, 2.4), tx, FORT_Y + 8.8, tz, RF);
    }
  });

  // Stone museum pavilion ('muzej') inside Stari Grad courtyard at (6, FORT_Y, -50)
  b.object(() => {
    box(6.5, 4.0, 5.4, 6, FORT_Y + 2.0, -50, { tag: 'muzej', col: '#eee6d4', bleed: '#ccc0a8', pat: PAT.blocks, ps: 0.7, orb: 'muzej' });
    A(hipRoofGeo(7.5, 6.4, 2.4), 6, FORT_Y + 4.0, -50, { tag: 'muzej', col: '#a34a2c', bleed: '#7d341c', pat: PAT.roof });
    for (const [x, y, w, h] of [[0, 1.3, 1.5, 2.6], [-2.1, 2.0, 0.95, 1.5], [2.1, 2.0, 0.95, 1.5]]) pane(w, h, 6 + x, FORT_Y + y, -47.2, { tag: 'muzej', col: x ? '#4d6270' : '#7a4a28', bleed: x ? '#2f3e48' : '#4d2c14' });
    // (a front of four columns with a gable, a shield and two sabres in it, on steps: as one draws a museum)
    const MZ = { tag: 'muzej', col: '#f4eedf', bleed: '#cfc4ad', hull: true };
    for (const x of [-2.9, -1.2, 1.2, 2.9]) A(CYL, 6 + x, FORT_Y + 2.05, -46.0, MZ, 0, 0, 0, [0.2, 3.5, 0.2]);
    box(6.7, 0.42, 1.5, 6, FORT_Y + 4.0, -46.35, { ...MZ, hull: false });
  });

  // Ceremonial crimson-and-gold banner ('barjak') flying atop the keep tower (-5, FORT_Y + 15.2, -52)
  const bannerG = new THREE.Group();
  bannerG.position.set(-5, FORT_Y + 15.2, -52);
  scene.add(bannerG);
  dynMesh(CYL, 'barjak', '#5c422c', '#3d2a1b', bannerG, 0, 2.0, 0, [0.09, 4.4, 0.09], 1.1);
  dynMesh(BANNER, 'barjak', '#ffffff', '#ffffff', bannerG, 0, 0, 0, 1, 1.2);      // (two tails, golden bands, a golden star: a banner, not a plain flag)

  // Ottoman Vizier ('vezir') in traditional white turban & robe overlooking Travnik from the fortress terrace (2, FORT_Y, -40)
  people.push({ kind: 'trvVizier', x: 2.0, y: FORT_Y + 0.04, z: -40.0, ry: 0, tag: 'vezir', robe: true, top: '#8c2433' });

  // Background townsfolk & café guests ('passerby')
  people.push({ kind: 'walk', x: -16, y: TOWN_Y + 0.04, z: 26, to: [-36, 26], tag: 'passerby' });
  people.push({ kind: 'chat', x: 15, y: TOWN_Y + 0.04, z: 22, ry: 0.6, tag: 'passerby', woman: true });
  people.push({ kind: 'chat', x: 16.2, y: TOWN_Y + 0.04, z: 22.4, ry: -2.4, tag: 'passerby' });
  people.push({ kind: 'stand', x: -7.5, y: TOWN_Y + 0.28, z: 14.0, ry: Math.PI / 2, tag: 'passerby' });

  // Extra hillside greenery ('hills')
  for (const [tx, ty, tz, s] of [
    [-64, FOOTHILL_Y, -34, 1.1], [-28, FOOTHILL_Y, -54, 1.05], [32, FOOTHILL_Y, -48, 1.15],
    [52, FOOTHILL_Y, -32, 1.05], [46, TOWN_Y, 32, 1.0], [-54, TOWN_Y, 36, 1.1],
  ]) {
    A(CYL, tx, ty + 1.8 * s, tz, { tag: 'hills', col: '#5c402c', bleed: '#402b1c' }, 0, 0, 0, [0.3 * s, 3.6 * s, 0.3 * s]);
    A(ICO, tx, ty + 4.3 * s, tz, { tag: 'hills', col: GRASS_H[0], bleed: GRASS_H[1], hull: true, sway: 5.5 }, 0, 0, 0, [2.2 * s, 2.0 * s, 2.2 * s]);
  }
  moteEmitters.push({ x: 0, y: 4.5, z: 6, r: 10 }, { x: -24, y: 8, z: 16, r: 8 }, { x: 24, y: 7, z: 22, r: 8 });

  // What a word's picture needs to be known at a glance (built last, so that nothing above moves by its hair's breadth)
  b.object(() => {      // the flowers on the mosque's panels: a plain oval was taken for a window
    const FL = { tag: 'freska', solid: false, shadow: false, jitter: 0.01 }, COL = [['#2f6fa8', '#1f4e7a'], ['#c8402f', '#8f2a1c'], ['#c8402f', '#8f2a1c'], ['#7a4a9a', '#56306e'], ['#2f6fa8', '#1f4e7a'], ['#c8402f', '#8f2a1c']];
    for (let i = 0; i < 6; i++) {
      const fx = -32.2 + i * 2.48, y = TOWN_Y + 7.2;
      A(SPRIG, fx, y - 0.28, 17.96, { ...FL, col: '#4f8a45', bleed: '#2f5f2a' }, 0, 0, 0, [1, 0.86, 1]);
      A(BLOSSOM, fx, y + 0.26, 17.99, { ...FL, col: COL[i][0], bleed: COL[i][1] }, 0, 0, 0, 0.8);
      A(CYL12, fx, y + 0.26, 18.01, { ...FL, col: '#f2c438', bleed: '#c9961e', ink: false }, 0, Math.PI / 2, 0, [0.12, 0.02, 0.12]);
      A(STARS, fx, TOWN_Y + 6.9, 17.86, { ...FL, col: '#faf2dc', bleed: '#e3d5b4', ink: false });
    }
  });
  b.object(() => {      // a vine that runs over the whole wall, between the flowers and all round them: green stems and leaves, small blossoms
    const FL = { tag: 'freska', solid: false, shadow: false, jitter: 0.008 }, y0 = TOWN_Y + 4.32, y1 = TOWN_Y + 9.52, x0 = -33.44, x1 = -18.56, stems = [], leaves = [[], []], blooms = [[], [], []], hearts = [];
    const along = (fn, len, k) => {      // fn(u): where the stem is after u of its length
      const pts = Array.from({ length: Math.ceil(len / 0.22) + 1 }, (_, i, l) => fn(i / (Math.ceil(len / 0.22)))); stems.push(tube(pts.map(([x, y]) => [x, y, 0]), pts.length * 2, 0.034, 5));
      const n = Math.round(len / 0.3); for (let i = 1; i < n; i++) {
        const u = i / n, [x, y] = fn(u), [X, Y] = fn(u + 0.004), a = Math.atan2(Y - y, X - x), s = i % 2 ? 1 : -1;
        if ((i + k) % 4 === 1) { const c = (i + k * 3) % 3, d = 0.12, bx = x - Math.sin(a) * d * s, by = y + Math.cos(a) * d * s; blooms[c].push(BLOSSOM.clone().scale(0.36, 0.36, 1).rotateZ(i).translate(bx, by, 0)); hearts.push(new THREE.CircleGeometry(0.05, 8).translate(bx, by, 0.02)); }
        else leaves[(i >> 1) % 2].push(LEAFLET.clone().scale(0.9, 1.15, 1).rotateZ(a + s * (0.85 + 0.2 * Math.sin(i * 2))).translate(x, y, 0));
      }
    };
    along((u) => [x0 + (x1 - x0) * u, y1 + 0.13 * Math.sin(u * 44)], x1 - x0, 0); along((u) => [x0 + (x1 - x0) * u, y0 + 0.13 * Math.sin(u * 44 + 2)], x1 - x0, 2);
    for (let i = 0; i < 7; i++) { const cx = i === 0 ? x0 : i === 6 ? x1 : -32.2 + (i - 0.5) * 2.48, d = i % 2 ? 1 : -1; along((u) => [cx + d * 0.11 * Math.sin(u * 15), y0 + 0.1 + (y1 - y0 - 0.2) * u], y1 - y0, i); }
    A(all(stems), 0, 0, 17.765, { ...FL, col: '#4a7d3c', bleed: '#2f5a28', ink: false });
    for (const [i, l] of leaves.entries()) A(mergeGeometries(l), 0, 0, 17.79 + i * 0.004, { ...FL, col: ['#5d9a48', '#7fb356'][i], bleed: ['#3a6e30', '#527f34'][i] });
    for (const [i, l] of blooms.entries()) A(mergeGeometries(l), 0, 0, 17.815, { ...FL, col: ['#d8402f', '#2f74b8', '#8a4aa6'][i], bleed: ['#97261a', '#1d4f86', '#5c2f73'][i] });
    A(mergeGeometries(hearts), 0, 0, 17.815, { ...FL, col: '#f6ca3c', bleed: '#c9961e', ink: false });
  });
  b.object(() => {      // the bag: its flap over the front, two seams on it, the small belt with a brass buckle that closes it, and the rings of its strap
    const TB = { tag: 'torba', solid: false, shadow: false }, x = -21.9, y = TOWN_Y + 0.895, z = 18.6;
    A(BAGFLAP, x, y, z + 0.024, { ...TB, col: '#874a22', bleed: '#5a2c12', hull: true });
    A(tube([[-0.27, 0.4, 0], [-0.288, 0.29, 0], [-0.23, 0.205, 0], [-0.09, 0.186, 0], [0.09, 0.186, 0], [0.23, 0.205, 0], [0.288, 0.29, 0], [0.27, 0.4, 0]], 26, 0.0042, 4), x, y, z + 0.13, { ...TB, col: '#ecc590', bleed: '#c08f52', ink: false });
    box(0.075, 0.2, 0.014, x, y + 0.2, z + 0.139, { ...TB, col: '#6b3819', bleed: '#45210e', hull: true });
    A(new THREE.TorusGeometry(0.062, 0.0125, 5, 4).rotateZ(Math.PI / 4), x, y + 0.2, z + 0.15, { ...TB, col: '#f0c24a', bleed: '#b17f1a', hull: true }); box(0.012, 0.09, 0.012, x, y + 0.2, z + 0.156, { ...TB, col: '#f0c24a', bleed: '#b17f1a', ink: false });
    for (const s of [-1, 1]) A(new THREE.TorusGeometry(0.03, 0.009, 5, 10), x + s * 0.255, y + 0.435, z, { ...TB, col: '#f0c24a', bleed: '#b17f1a', hull: true });
  });
  b.object(() => {      // the vizier's tomb under the dome, seen between two of the columns: a stone coffin under a green cloth, at its head a stone with a turban (without it the turbe is a garden pavilion)
    const TB = { tag: 'turbe', col: '#f7f2e8', bleed: '#c4b99f', hull: true }, GR = { tag: 'turbe', col: '#3f8f5c', bleed: '#26633c' }, y = TOWN_Y + 0.7;
    b.push(mat4(-46, y, 30, Math.PI / 8, 0, 0, 0.84));      // (so long that all of it is seen between the two)
    box(2.1, 0.2, 1.1, 0, 0.1, 0, TB); box(1.36, 0.5, 0.66, 0, 0.45, 0, TB); box(1.42, 0.2, 0.72, 0, 0.72, 0, GR); A(GABLE, 0, 0.8, 0, GR, Math.PI / 2, 0, 0, [0.76, 0.36, 1.42]);
    for (const [x, h] of [[-0.88, 1.35], [0.88, 0.85]]) A(CYL, x, 0.2 + h / 2, 0, TB, Math.PI / 8, 0, 0, [0.14, h, 0.14]);
    A(SPHERE, -0.88, 1.66, 0, TB, 0, 0, 0, [0.3, 0.2, 0.3]); A(CONE8, -0.88, 1.88, 0, { ...GR, col: '#b9482f', bleed: '#842c1a' }, 0, 0, 0, [0.15, 0.24, 0.15]); A(CONE8, 0.88, 1.17, 0, TB, 0, 0, 0, [0.15, 0.24, 0.15]);
    b.pop();
  });
  b.object(() => {      // on the grill: its rim, the grate over the embers with ćevapi on it; at the end where she cooks a pot, steaming
    const RO = { tag: 'rostilj', col: '#3a3d42', bleed: '#24262a', orb: 'rostilj' };
    for (const z of [17.45, 18.55]) box(3.02, 0.3, 0.1, 26, TOWN_Y + 1.1, z, RO);
    for (const x of [24.54, 27.46]) box(0.1, 0.3, 1.0, x, TOWN_Y + 1.1, 18, RO);
    A(GRATE, 26, TOWN_Y + 1.265, 18, { ...RO, col: '#8f979f', bleed: '#565d65', hull: true, ink: false, hatch: 0 });
    A(CEVAPI, 26, TOWN_Y + 1.345, 18, { ...RO, col: '#8a4526', bleed: '#4f2412', hull: true });
    A(POT, 26.85, TOWN_Y + 1.285, 18.02, { tag: 'kuhati', col: '#3f78b0', bleed: '#2a527a', hull: true, wall: true }); A(CYL12, 26.85, TOWN_Y + 1.67, 18.02, { tag: 'kuhati', col: '#e59a3c', bleed: '#b56a1c', solid: false, shadow: false }, 0, 0, 0, [0.325, 0.03, 0.325]);
    A(small.STEAM, 26.85, TOWN_Y + 2.05, 18.02, { tag: 'kuhati', col: '#e3e9ee', bleed: '#a8b8c6', ink: false, hatch: 0, solid: false, shadow: false, sway: 0.1 }, 0.4, 0, 0, [0.4, 0.62, 0.4]);
  });
  b.object(() => {      // coloured stones on the golden bracelets
    for (const [i, [x, z]] of [[-18.85, 18.5], [-18.4, 18.65], [-18.6, 18.4]].entries()) for (const [k, a] of [0.75, 1.57, 2.39].entries()) A(ICO, x + Math.cos(a) * 0.15, TOWN_Y + 0.87, z + Math.sin(a) * 0.15, { tag: 'nakit', col: ['#c8283c', '#2f7fc4', '#2f9a5c'][(i + k) % 3], bleed: ['#8f1626', '#1d5488', '#1c6a3c'][(i + k) % 3], solid: false, shadow: false }, a, 0, 0, k === 1 ? 0.052 : 0.036);
  });
  b.object(() => {      // the pan's rim and its two handles; the bowl of the kajmak (it stays drawn), and the peak of the cream
    const TP = { tag: 'tepsija', col: '#aab0b8', bleed: '#757c86', hull: true };
    A(new THREE.TorusGeometry(0.685, 0.04, 6, 24), 24.6, TOWN_Y + 1.05, 25.8, TP, 0, Math.PI / 2, 0); for (const s of [-1, 1]) A(new THREE.TorusGeometry(0.12, 0.028, 5, 9, Math.PI), 24.6 + s * 0.7, TOWN_Y + 1.06, 25.8, TP, s * -Math.PI / 2, Math.PI / 2, 0);
    A(lathe([[0, 0], [0.16, 0], [0.26, 0.08], [0.31, 0.18], [0.27, 0.18], [0.2, 0.09]], 14), 25.8, TOWN_Y + 0.94, 25.5, { tag: 'props', col: '#a9804e', bleed: '#7a5630', hull: true });
    b.nAdd += 2;      // (the kajmak's two upper pieces were here: it is one shape now, see above; the bird still finds them)
    b.block(SPHERE, mat4(25.8, TOWN_Y + 1.2, 25.5, 0, 0, 0, [0.17, 0.09, 0.17]), { tag: 'kajmak' }); b.block(CONE8, mat4(25.81, TOWN_Y + 1.31, 25.5, 0, 0, -0.25, [0.09, 0.16, 0.09]), { tag: 'kajmak' });
  });
  // the balcony's bars, and the two beams that carry it
  A(BARS, -66, TOWN_Y + 3.55, 0.4, { tag: 'balkon', col: WOOD_W[0], bleed: WOOD_W[1], solid: false });
  for (const sx of [-1.9, 1.9]) box(0.18, 1.75, 0.18, -66 + sx, TOWN_Y + 2.28, 0.28, { tag: 'balkon', col: WOOD_D[0], bleed: WOOD_D[1], wall: true }, 0, 0.82);
  b.object(() => {      // the museum's gable with its arms, the steps, and an old jar on a stone on either side
    const MZ = { tag: 'muzej', col: '#f4eedf', bleed: '#cfc4ad', orb: 'muzej' }, z = -45.6;
    A(GABLE, 6, FORT_Y + 4.2, -46.6, { ...MZ, pat: PAT.blocks, ps: 0.7 }, 0, 0, 0, [7.1, 1.75, 1.8]);
    A(CYL16, 6, FORT_Y + 4.85, z - 0.08, { ...MZ, col: '#b9482f', bleed: '#842c1a', solid: false }, 0, Math.PI / 2, 0, [0.46, 0.1, 0.46]); A(SPHERE, 6, FORT_Y + 4.85, z - 0.02, { ...MZ, col: '#e2b23a', bleed: '#a87c18', solid: false }, 0, 0, 0, [0.15, 0.15, 0.07]);
    for (const s of [-1, 1]) { box(1.9, 0.09, 0.05, 6, FORT_Y + 4.85, z - 0.1, { ...MZ, col: '#9aa7b4', bleed: '#64717e', solid: false }, 0, 0, s * 0.42); box(0.1, 0.3, 0.07, 6 - 0.72, FORT_Y + 4.85 - s * 0.33, z - 0.08, { ...MZ, col: '#c99a2e', bleed: '#8f6a18', solid: false }, 0, 0, s * 0.42); }
    for (const [w, h, d] of [[7.6, 0.18, 2.7], [7.0, 0.36, 2.3]]) box(w, h, d, 6, FORT_Y + h / 2, -47.2 + d / 2, MZ);
    for (const s of [-1, 1]) {
      box(0.8, 0.9, 0.8, 6 + s * 4.4, FORT_Y + 0.45, -45.2, MZ);
      A(lathe([[0, 0], [0.13, 0], [0.3, 0.32], [0.33, 0.55], [0.2, 0.82], [0.12, 0.92], [0.12, 1.02], [0.18, 1.08], [0, 1.06]], 12), 6 + s * 4.4, FORT_Y + 0.9, -45.2, { ...MZ, col: '#c4683a', bleed: '#8a4220', hull: true }); A(CYL12, 6 + s * 4.4, FORT_Y + 1.42, -45.2, { ...MZ, col: '#3a2c26', bleed: '#221814', ink: false, solid: false }, 0, 0, 0, [0.337, 0.09, 0.337]);
    }
  });

  // ---- what the redrawn things need beyond the pieces they had (December 2026; at the very end, so that every piece above keeps its number) ----
  // hrast: an oak is known by its leaves with their round lobes and by its acorns: leaves all over the three balls of each crown, acorns in pairs where the bough hangs low
  for (const [ox, oz, s] of [[-26, 76, 1.15], [-38, 82, 1.0]]) {
    const parts = [], n = new THREE.Vector3(), t = new THREE.Vector3(), x = new THREE.Vector3(), balls = [[0, 5.2, 0, 2.8], [-1.7, 4.6, 0.8, 1.9], [1.7, 4.7, -0.7, 1.9]].map(([dx, dy, dz, r]) => [ox + dx * s, TOWN_Y + dy * s, oz + dz * s, r * s]);
    const GREEN = [['#8cc45a', '#4f8a34'], ['#a2d06a', '#5c963c'], ['#79b64c', '#447c2e']], look = new THREE.Vector3(-0.3, 0.1, -0.95).normalize(), side = new THREE.Vector3(0, 1, 0).cross(look).normalize(), down = new THREE.Vector3().crossVectors(side, look).normalize().negate();
    balls.forEach(([cx, cy, cz, r], k) => {
      const N = k ? 22 : 40;
      for (let i = 0; i < N; i++) {
        const h = 1 - (i + 0.5) * 2 / N, a = i * 2.39996 + k, q = Math.sqrt(1 - h * h); n.set(Math.cos(a) * q, h, Math.sin(a) * q); if (h < -0.75) continue;
        const px = cx + n.x * r * 0.99, py = cy + n.y * r * 0.99, pz = cz + n.z * r * 0.99;
        if (balls.some(([X, Y, Z, q2], j) => j !== k && Math.hypot(px - X, py - Y, pz - Z) < q2 * 0.98)) continue;      // (not inside another ball of the crown)
        t.set(0, -1, 0).addScaledVector(n, n.y).normalize(); if (!(t.lengthSq() > 0.5)) t.set(1, 0, 0); x.crossVectors(n, t);      // (the leaf lies on the crown, its tip hanging down)
        const m = new THREE.Matrix4().makeBasis(x, n, t).setPosition(px, py, pz).multiply(mat4(0, 0.03, 0, (i % 5 - 2) * 0.3, 0, 0, (0.95 + (i % 3) * 0.14) * s));
        parts.push([OAKLEAF[0].clone().applyMatrix4(m), ...GREEN[i % 3]], [OAKLEAF[1].clone().applyMatrix4(m), '#cfe8a4', '#8fb468']);
      }
    });
    const [cx, cy, cz, r] = balls[0];
    for (const [az, el, k] of [[-1.75, -0.52, 0.8], [-1.2, -0.62, 0.72], [-2.5, -0.5, 0.7]]) {      // (az -PI / 2 is the side one sees the tree from)
      const d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], p = [cx + d[0] * (r + 0.06), cy + d[1] * (r + 0.06), cz + d[2] * (r + 0.06)];
      for (const sgn of [-1, 1]) parts.push(...moved(ACORN.map(([g, ...c]) => [g.clone(), ...c]), mat4(p[0] - d[2] * sgn * 0.17 * s, p[1] + 0.1 * s, p[2] + d[0] * sgn * 0.17 * s, az, 0, sgn * 0.3, k * s)));
    }
    // (and two twigs that hang out of the crown on the side one sees the tree from: five leaves spread like a hand, three acorns under them)
    for (const [dx, dy, dz] of [[-0.28, -0.62, -0.73], [0.42, -0.6, -0.68]]) {
      const p = new THREE.Vector3(cx + dx * r, cy + dy * r, cz + dz * r), k = 1.25 * s, q = p.clone().addScaledVector(down, 0.45 * s).addScaledVector(look, 0.25 * s);
      parts.push([tube([p.clone().addScaledVector(look, -0.3).toArray(), p.clone().addScaledVector(down, 0.2 * s).addScaledVector(look, 0.12 * s).toArray(), q.toArray()], 6, 0.035 * s, 5), '#6b4a2c', '#40290f']);
      for (const [f, lift] of [[-1.25, 0.02], [-0.62, 0.05], [0, 0.08], [0.62, 0.05], [1.25, 0.02]]) {
        t.copy(down).multiplyScalar(Math.cos(f)).addScaledVector(side, Math.sin(f)).normalize(); x.crossVectors(look, t);
        const m = new THREE.Matrix4().makeBasis(x, look, t).setPosition(q.x + t.x * 0.5 * k + look.x * lift, q.y + t.y * 0.5 * k + look.y * lift, q.z + t.z * 0.5 * k + look.z * lift).multiply(mat4(0, 0, 0, 0, 0, 0, k));
        parts.push([OAKLEAF[0].clone().applyMatrix4(m), ...GREEN[Math.round(Math.abs(f) * 1.6) % 3]], [OAKLEAF[1].clone().applyMatrix4(m), '#cfe8a4', '#8fb468']);
      }
      for (const [a, d] of [[-0.24, 0], [0.02, 0.1], [0.27, 0.02]]) parts.push(...moved(ACORN.map(([g, ...c]) => [g.clone(), ...c]), mat4(q.x + side.x * a * s + look.x * 0.2, q.y - d * s - 0.02, q.z + side.z * a * s + look.z * 0.2, 0, 0, a * 0.8, 0.95 * s)));
    }
    A(tinted(parts), 0, 0, 0, { tag: 'hrast', edge: 40, hull: false, solid: false, jitter: 0.012, inkFade: true, sway: 5.5 });
  }
  // stub: a pillar has a foot, and a block where the arches spring from it
  for (let i = 0; i < 7; i++) for (const [w, h, d, y] of [[0.8, 0.28, 0.87, 0.14], [0.78, 0.2, 0.85, 2.52]]) box(w, h, d, -33.2 + i * 2.4, TOWN_Y + y, 17.5, { tag: 'stub', col: '#c4b592', bleed: '#93835f', pat: PAT.blocks, ps: 0.7, wall: true });
  // mlijeko: a bottle of milk and a glass of it before the can
  A(MILK, -32.52, FOOTHILL_Y - 0.004, -34.2, { tag: 'mlijeko', edge: 40, solid: false, jitter: 0.008 }, 0.5, 0, 0, 1.45);
  b.block(CYL12, mat4(-32.52, FOOTHILL_Y + 0.31, -34.2, 0, 0, 0, [0.15, 0.62, 0.15]), { wall: true, tag: 'mlijeko' }); b.block(CYL12, mat4(-32.25, FOOTHILL_Y + 0.15, -34.2, 0, 0, 0, [0.13, 0.3, 0.13]), { wall: true, tag: 'mlijeko' });

  // ==================== 10. ALL 68 ORBS, GATES & HAND-TUNED CAMERAS ====================
  // (also: what belongs to other words and takes its colour along in the picture, because without it one would not know what is seen)
  // Zone 1: Plava voda Spring & Riverside Cafés (9)
  orbs.push({
    id: 'plava', focus: V(0, 1.8, 4), size: 9.0, tags: ['plava'], shot: 'combo',
    at: V(-2.4, 3.8, 2.2), stage: 0,
    swim: { p: [0, PLAVA_WATER_Y, 4], r: 10.0 },
    view: { from: [3.4, 8.2, 9.8], to: [-1.8, 7.4, 8.6], look: [0, 1.4, -4.6] },      // (the spring and its water, with the footbridge behind the camera)
    wideView: { from: [12, 14, 34], to: [-12, 14, 34], look: [0, 2.0, 10], lookTo: [0, 2.0, -4] },
  });
  orb('bistra', [0, 1.7, -3.5], 4.5, ['bistra'], 'close', 2.2, {
    requires: ['plava'], at: V(0, 3.4, -3.5), swim: { p: [0, PLAVA_WATER_Y, -3.5], r: 6.0 },
    view: { from: [3.2, 5.2, 1.8], to: [-3.2, 5.2, 1.8], look: [0, 1.6, -3.8] },
  });
  orb('pastrmka', [0, 1.8, 3.5], 3.2, ['pastrmka'], 'close', 2.4, {
    requires: ['plava'], at: V(0, 3.4, 3.5), swim: { p: [0, PLAVA_WATER_Y, 3.5], r: 6.0 },
    view: { from: [4.7, 3.35, 2.6], to: [4.7, 3.25, 4.6], look: [0.4, 1.66, 4.1] },      // (from the side and from near: a fish is known by its side)
  });
  orb('terasa', [8.5, TOWN_Y + 0.6, 12], 6.5, ['terasa'], 'close', TOWN_Y + 1.8, {
    also: ['suncobran'], at: V(8.5, TOWN_Y + 2.4, 12), near: { p: [8.5, TOWN_Y + 0.3, 12], r: 5.0 },
    view: { from: [0, TOWN_Y + 5.5, 24], to: [14, TOWN_Y + 5.5, 24], look: [6, TOWN_Y + 0.8, 12] },
  });
  orb('secija', [-9.8, TOWN_Y + 0.9, 8.0], 2.6, ['secija'], 'close', TOWN_Y + 1.8, {
    near: { p: [-8.5, TOWN_Y + 0.3, 8.0], r: 3.8 },
    view: { from: [-6.4, TOWN_Y + 2.6, 12.2], to: [-7.4, TOWN_Y + 2.7, 12.7], look: [-9.9, TOWN_Y + 0.75, 8.0] },      // (along it: the table and the parasol's pole stand in front of it)
  });
  orb('suncobran', [7.8, TOWN_Y + 3.0, 16.2], 3.6, ['suncobran'], 'combo', TOWN_Y + 4.4, {
    at: V(7.8, TOWN_Y + 5.0, 16.2), near: { p: [7.8, TOWN_Y + 0.3, 16.2], r: 5.5 },
    view: { from: [3.0, TOWN_Y + 4.5, 22.0], to: [12.5, TOWN_Y + 4.5, 22.0], look: [7.8, TOWN_Y + 2.6, 16.2] },
    wideView: { from: [-1, TOWN_Y + 6.5, 33], to: [1.5, TOWN_Y + 7.5, 33], look: [0, TOWN_Y + 2.2, 12], lookTo: [0, TOWN_Y + 2.2, 12] },      // (all four of them, to the end)
  });
  orb('cajnik', [8.2, TOWN_Y + 1.2, 7.6], 1.3, ['cajnik'], 'close', TOWN_Y + 1.9, {
    near: { p: [9.0, TOWN_Y + 0.3, 7.55], r: 3.6 },
    view: { from: [10.0, TOWN_Y + 1.85, 9.0], to: [10.2, TOWN_Y + 1.85, 6.6], look: [8.15, TOWN_Y + 1.15, 7.6] },
  });
  orb('limunada', [8.15, TOWN_Y + 1.2, 16.2], 1.3, ['limunada'], 'close', TOWN_Y + 1.9, {
    near: { p: [9.2, TOWN_Y + 0.3, 16.2], r: 3.6 },
    view: { from: [10.0, TOWN_Y + 1.85, 17.5], to: [10.2, TOWN_Y + 1.85, 15.1], look: [8.15, TOWN_Y + 1.17, 16.2] },
  });
  orb('konobarica', [9.2, TOWN_Y + 1.2, 12.0], 1.8, ['konobarica'], 'close', TOWN_Y + 2.4, {
    near: { p: [9.2, TOWN_Y + 0.3, 12.0], r: 3.8 },
    view: { from: [5.5, TOWN_Y + 2.4, 14.5], to: [5.5, TOWN_Y + 2.4, 9.5], look: [9.2, TOWN_Y + 1.2, 12.0] },
  });

  // Zone 2: Šarena džamija & Craft Arcade (11)
  orb('sarena', [-26, TOWN_Y + 7.5, 12], 12.0, ['sarena'], 'combo', TOWN_Y + 14.8, {
    also: ['freska'], at: V(-26, TOWN_Y + 2.5, 22.0), near: { p: [-26, TOWN_Y + 0.2, 22.0], r: 5.5 },
    view: { from: [-16, TOWN_Y + 10, 32], to: [-36, TOWN_Y + 10, 32], look: [-26, TOWN_Y + 7.2, 12] },
    wideView: { from: [-10, TOWN_Y + 16, 36], to: [-42, TOWN_Y + 16, 34], look: [-26, TOWN_Y + 7.0, 12], lookTo: [-26, TOWN_Y + 7.0, 12] },
  });
  orb('freska', [-26, TOWN_Y + 7.0, 17.8], 8.0, ['freska'], 'close', TOWN_Y + 9.8, {
    requires: ['sarena'], at: V(-26, TOWN_Y + 6.5, 21.5), near: { p: [-26, TOWN_Y + 0.2, 21.5], r: 7.5 },
    view: { from: [-20, TOWN_Y + 7.5, 26.5], to: [-32, TOWN_Y + 7.5, 26.5], look: [-26, TOWN_Y + 7.0, 17.8] },
  });
  orb('stub', [-26, TOWN_Y + 1.8, 17.5], 6.5, ['stub'], 'close', TOWN_Y + 3.6, {
    at: V(-28.5, TOWN_Y + 2.4, 21.2), near: { p: [-28.5, TOWN_Y + 0.2, 21.2], r: 4.5 },
    view: { from: [-20, TOWN_Y + 3.2, 25.5], to: [-32, TOWN_Y + 3.2, 25.5], look: [-26, TOWN_Y + 1.8, 17.5] },
  });
  orb('sest', [-26, TOWN_Y + 3.2, 17.55], 7.5, ['sest'], 'close', TOWN_Y + 4.4, {
    requires: ['stub'], at: V(-23.5, TOWN_Y + 2.4, 21.5), near: { p: [-23.5, TOWN_Y + 0.2, 21.5], r: 4.8 },
    view: { from: [-18, TOWN_Y + 4.0, 27.5], to: [-34, TOWN_Y + 4.0, 27.5], look: [-26, TOWN_Y + 3.0, 17.55] },
  });
  orb('trgovina', [-26, TOWN_Y + 1.6, 18.6], 7.0, ['trgovina'], 'close', TOWN_Y + 3.2, {
    also: ['tkanina', 'konac', 'makaze', 'torba', 'papuce', 'nakit'], at: V(-26, TOWN_Y + 2.4, 23.0), near: { p: [-26, TOWN_Y + 0.2, 23.0], r: 5.0 },
    view: { from: [-36.5, TOWN_Y + 3.6, 25.5], to: [-35.0, TOWN_Y + 3.4, 26.0], look: [-27.5, TOWN_Y + 1.2, 18.2] },      // (along the counters with the goods on them)
  });
  orb('tkanina', [-30.8, TOWN_Y + 1.1, 18.6], 1.8, ['tkanina'], 'close', TOWN_Y + 1.7, {
    near: { p: [-30.8, TOWN_Y + 0.2, 20.5], r: 3.6 },
    view: { from: [-29.2, TOWN_Y + 2.0, 21.6], to: [-32.2, TOWN_Y + 2.0, 21.6], look: [-30.8, TOWN_Y + 0.85, 18.8] },
  });
  orb('konac', [-26.45, TOWN_Y + 1.05, 18.5], 1.2, ['konac'], 'close', TOWN_Y + 1.7, {
    requires: ['krojac'], near: { p: [-26.45, TOWN_Y + 0.2, 20.5], r: 3.6 },
    view: { from: [-28.4, TOWN_Y + 1.75, 19.5], to: [-27.7, TOWN_Y + 1.8, 20.1], look: [-26.5, TOWN_Y + 1.0, 18.5] },
  });
  orb('makaze', [-25.2, TOWN_Y + 0.95, 18.6], 1.2, ['makaze'], 'close', TOWN_Y + 1.6, {      // (the bird stands beside them, and the camera keeps clear of the tailor's head)
    requires: ['krojac'], at: V(-24.76, TOWN_Y + 1.6 + S.orb.hoverHeight, 18.6), near: { p: [-25.2, TOWN_Y + 0.2, 20.5], r: 3.6 },
    view: { from: [-24.5, TOWN_Y + 1.85, 20.2], to: [-25.15, TOWN_Y + 1.85, 20.3], look: [-25.2, TOWN_Y + 0.95, 18.6] },
  });
  orb('torba', [-21.9, TOWN_Y + 1.25, 18.6], 1.4, ['torba'], 'close', TOWN_Y + 1.9, {
    near: { p: [-21.9, TOWN_Y + 0.2, 20.5], r: 3.6 },
    view: { from: [-20.2, TOWN_Y + 2.0, 21.0], to: [-23.5, TOWN_Y + 2.0, 21.0], look: [-21.9, TOWN_Y + 1.25, 18.6] },
  });
  orb('papuce', [-20.5, TOWN_Y + 1.0, 18.6], 1.2, ['papuce'], 'close', TOWN_Y + 1.6, {
    at: V(-20.02, TOWN_Y + 1.6 + S.orb.hoverHeight, 18.6), near: { p: [-20.5, TOWN_Y + 0.2, 20.5], r: 3.6 },
    view: { from: [-20.8, TOWN_Y + 1.5, 19.9], to: [-21.2, TOWN_Y + 1.45, 19.85], look: [-20.5, TOWN_Y + 0.97, 18.62] },      // (from near, a little from their side)
  });
  orb('nakit', [-18.6, TOWN_Y + 0.85, 18.6], 1.3, ['nakit'], 'close', TOWN_Y + 1.5, {
    near: { p: [-18.6, TOWN_Y + 0.2, 20.4], r: 3.6 },
    view: { from: [-17.4, TOWN_Y + 1.6, 20.1], to: [-19.4, TOWN_Y + 1.55, 20.2], look: [-18.6, TOWN_Y + 0.87, 18.55] },
  });
  orb('krojac', [-26.0, TOWN_Y + 1.0, 20.0], 1.8, ['krojac'], 'close', TOWN_Y + 2.1, {
    near: { p: [-26.0, TOWN_Y + 0.2, 21.8], r: 3.8 },
    view: { from: [-28.75, 6.71, 18.06], to: [-29.35, 6.71, 18.9], look: [-26, 4.84, 19.99] },      // (from the front, he looks at his counter)
  });

  // Zone 3: Clock Towers, Medresa, Ivo Andrić House & Turbe (11)
  orb('kazaljka', [-52, TOWN_Y + 12.0, 18.06], 2.4, ['kazaljka'], 'close', TOWN_Y + 12.5, {
    at: V(-52, TOWN_Y + 12.0, 20.6), near: { p: [-52, TOWN_Y + 10.0, 18.65], r: 2.4 },
    view: { from: [-49.5, TOWN_Y + 12.4, 23.0], to: [-54.5, TOWN_Y + 12.4, 23.0], look: [-52, TOWN_Y + 12.0, 18.06] },
  });
  orb('broj', [-52, TOWN_Y + 12.0, 18.02], 2.6, ['broj'], 'close', TOWN_Y + 13.8, {
    requires: ['kazaljka'], at: V(-52, TOWN_Y + 14.0, 20.6), near: { p: [-52, TOWN_Y + 10.0, 18.65], r: 2.4 },
    view: { from: [-49.0, TOWN_Y + 12.6, 23.5], to: [-55.0, TOWN_Y + 12.6, 23.5], look: [-52, TOWN_Y + 12.0, 18.02] },
  });
  orb('turbe', [-46, TOWN_Y + 2.8, 30], 5.5, ['turbe'], 'close', TOWN_Y + 6.5, {
    at: V(-46, TOWN_Y + 2.4, 35.0), near: { p: [-46, TOWN_Y + 0.2, 35.0], r: 4.8 },
    view: { from: [-41.6, TOWN_Y + 3.8, 40.1], to: [-42.35, TOWN_Y + 3.6, 39.3], look: [-46, TOWN_Y + 2.95, 30] },      // (between two columns to the tomb)
  });
  orb('natpis', [-46, TOWN_Y + 3.65, 32.75], 2.0, ['natpis'], 'close', TOWN_Y + 4.4, {
    requires: ['turbe'], at: V(-46, TOWN_Y + 3.65, 34.8), near: { p: [-46, TOWN_Y + 0.2, 34.8], r: 5.5 },
    view: { from: [-43.5, TOWN_Y + 4.0, 36.6], to: [-48.5, TOWN_Y + 4.0, 36.6], look: [-46, TOWN_Y + 3.65, 32.75] },
  });
  orb('biblioteka', [-66, TOWN_Y + 3.2, 16], 7.5, ['biblioteka'], 'close', TOWN_Y + 8.0, {
    also: ['polica', 'knjiga'], at: V(-66, TOWN_Y + 2.4, 23.0), near: { p: [-66, TOWN_Y + 0.2, 23.0], r: 5.0 },
    view: { from: [-60.5, TOWN_Y + 5.2, 31], to: [-69, TOWN_Y + 5.2, 31.5], look: [-66, TOWN_Y + 2.6, 17] },
  });
  orb('polica', [-66, TOWN_Y + 1.1, 20.1], 3.0, ['polica'], 'close', TOWN_Y + 2.6, {
    also: ['knjiga'], requires: ['biblioteka'], near: { p: [-66, TOWN_Y + 0.2, 22.0], r: 4.0 },
    view: { from: [-63, TOWN_Y + 2.2, 23.8], to: [-69, TOWN_Y + 2.2, 23.8], look: [-66, TOWN_Y + 1.1, 20.1] },
  });
  orb('knjiga', [-66, TOWN_Y + 1.2, 20.28], 2.4, ['knjiga'], 'close', TOWN_Y + 2.2, {
    requires: ['polica'], near: { p: [-66, TOWN_Y + 0.2, 22.0], r: 4.0 },
    view: { from: [-64.6, TOWN_Y + 1.7, 22.5], to: [-65.6, TOWN_Y + 1.65, 22.7], look: [-65.35, TOWN_Y + 1.2, 20.3] },      // (near enough to see what a book is: the open one, and the backs beside it)
  });
  orb('pisac', [-66.0, TOWN_Y + 1.0, 2.4], 1.8, ['pisac'], 'close', TOWN_Y + 2.1, {
    also: ['pero', 'tinta', 'pismo'], near: { p: [-66.0, TOWN_Y + 0.2, 5.0], r: 4.0 },
    view: { from: [-68.4, TOWN_Y + 1.8, 5.8], to: [-66.8, TOWN_Y + 1.75, 6.3], look: [-65.9, TOWN_Y + 1.3, 2.7] },      // (the quill stays beside his face)
  });
  orb('pero', [-65.5, TOWN_Y + 1.36, 3.35], 1.2, ['pero'], 'close', TOWN_Y + 1.9, {
    requires: ['pisac'], at: V(-64.1, TOWN_Y + 1.9 + S.orb.hoverHeight, 3.1), near: { p: [-66.0, TOWN_Y + 0.2, 5.0], r: 4.0 },
    view: { from: [-67.0, TOWN_Y + 1.9, 5.4], to: [-65.0, TOWN_Y + 1.8, 5.5], look: [-65.5, TOWN_Y + 1.3, 3.3] },
  });
  orb('tinta', [-65.4, TOWN_Y + 0.96, 3.35], 1.2, ['tinta'], 'close', TOWN_Y + 1.5, {
    requires: ['pisac'], at: V(-65.1, TOWN_Y + 1.5 + S.orb.hoverHeight, 3.45), near: { p: [-65.4, TOWN_Y + 0.2, 5.0], r: 3.8 },
    view: { from: [-65.95, TOWN_Y + 1.5, 4.45], to: [-65.6, TOWN_Y + 1.45, 4.55], look: [-65.37, TOWN_Y + 0.98, 3.37] },
  });
  orb('pismo', [-66.3, TOWN_Y + 0.92, 3.35], 1.2, ['pismo'], 'close', TOWN_Y + 1.5, {
    requires: ['pisac'], at: V(-66.8, TOWN_Y + 1.5 + S.orb.hoverHeight, 3.3), near: { p: [-66.3, TOWN_Y + 0.2, 5.0], r: 3.8 },
    view: { from: [-66.0, TOWN_Y + 1.6, 4.35], to: [-66.5, TOWN_Y + 1.55, 4.42], look: [-66.3, TOWN_Y + 0.88, 3.35] },
  });

  // Zone 4: Travnik Food Plaza (14: grill + dining table + cutlery + veggies)
  orb('rostilj', [26, TOWN_Y + 0.7, 18], 2.8, ['rostilj'], 'close', TOWN_Y + 1.5, {
    also: ['zar'], near: { p: [26, TOWN_Y + 0.2, 20.0], r: 4.0 },
    view: { from: [23.4, TOWN_Y + 3.3, 22.7], to: [26.4, TOWN_Y + 3.3, 22.7], look: [26, TOWN_Y + 1.0, 17.8] },      // (farther round the smoke would stand in front of the cook's face)
  });
  orb('zar', [26, TOWN_Y + 1.05, 18], 2.2, ['zar'], 'close', TOWN_Y + 1.6, {
    requires: ['rostilj'], near: { p: [26, TOWN_Y + 0.2, 20.0], r: 4.0 },
    view: { from: [25.0, TOWN_Y + 3.4, 20.1], to: [26.0, TOWN_Y + 3.4, 20.2], look: [25.8, TOWN_Y + 1.0, 18] },      // (from above, down through the grate)
  });
  orb('kuhar', [25.0, TOWN_Y + 1.2, 16.8], 1.8, ['kuhar'], 'close', TOWN_Y + 2.4, {
    near: { p: [25.0, TOWN_Y + 0.2, 20.0], r: 4.2 },
    view: { from: [22.4, TOWN_Y + 2.5, 20.6], to: [25.9, TOWN_Y + 2.5, 20.6], look: [25.0, TOWN_Y + 1.2, 16.8] },
  });
  orb('kuhati', [27.2, TOWN_Y + 1.15, 16.8], 1.8, ['kuhati'], 'close', TOWN_Y + 2.4, {
    also: ['rostilj', 'zar'], requires: ['kuhar'], near: { p: [27.2, TOWN_Y + 0.2, 20.0], r: 4.2 },
    view: { from: [29.6, TOWN_Y + 2.6, 21.2], to: [30.2, TOWN_Y + 2.5, 20.4], look: [26.6, TOWN_Y + 1.35, 17.2] },      // (from the end of the grill: her pot stands beside her, not before her face)
  });
  orb('tepsija', [24.6, TOWN_Y + 1.02, 25.8], 1.5, ['tepsija'], 'close', TOWN_Y + 1.6, {
    near: { p: [24.6, TOWN_Y + 0.2, 28.0], r: 3.8 },
    view: { from: [22.8, TOWN_Y + 2.2, 28.4], to: [26.4, TOWN_Y + 2.2, 28.4], look: [24.6, TOWN_Y + 1.02, 25.8] },
  });
  orb('pita', [24.6, TOWN_Y + 1.08, 25.8], 1.4, ['pita'], 'close', TOWN_Y + 1.9, {
    requires: ['tepsija'], near: { p: [24.6, TOWN_Y + 0.2, 28.0], r: 3.8 },
    view: { from: [23.7, TOWN_Y + 2.0, 27.6], to: [25.5, TOWN_Y + 2.0, 27.6], look: [24.6, TOWN_Y + 1.08, 25.8] },
  });
  orb('kajmak', [25.8, TOWN_Y + 1.05, 25.5], 1.2, ['kajmak'], 'close', TOWN_Y + 1.6, {
    at: V(25.4, TOWN_Y + 1.6 + S.orb.hoverHeight, 25.12), near: { p: [25.8, TOWN_Y + 0.2, 28.0], r: 3.8 },
    view: { from: [25.3, TOWN_Y + 1.8, 26.85], to: [26.2, TOWN_Y + 1.75, 26.9], look: [25.8, TOWN_Y + 1.2, 25.5] },
  });
  orb('jogurt', [26.4, TOWN_Y + 1.15, 25.6], 1.2, ['jogurt'], 'close', TOWN_Y + 1.7, {
    near: { p: [26.4, TOWN_Y + 0.2, 28.0], r: 3.8 },
    view: { from: [25.9, TOWN_Y + 1.75, 26.95], to: [26.9, TOWN_Y + 1.7, 27.0], look: [26.5, TOWN_Y + 1.17, 25.52] },
  });
  // (the bird stands on the far side of the table behind the plate and the cutlery, so that it hides none of them)
  orb('tanjir', [27.35, TOWN_Y + 0.98, 26.2], 1.3, ['tanjir'], 'close', TOWN_Y + 1.6, {
    at: V(27.35, TOWN_Y + 1.6 + S.orb.hoverHeight, 25.3), near: { p: [27.4, TOWN_Y + 0.2, 28.2], r: 3.8 },
    view: { from: [26.0, TOWN_Y + 2.1, 28.5], to: [28.8, TOWN_Y + 2.1, 28.5], look: [27.4, TOWN_Y + 0.98, 26.2] },
  });
  orb('kasika', [28.12, TOWN_Y + 0.98, 26.2], 1.1, ['kasika'], 'close', TOWN_Y + 1.6, {
    requires: ['tanjir'], at: V(28.15, TOWN_Y + 1.6 + S.orb.hoverHeight, 25.3), near: { p: [28.1, TOWN_Y + 0.2, 28.2], r: 3.8 },
    view: { from: [27.7, TOWN_Y + 1.75, 27.35], to: [28.6, TOWN_Y + 1.75, 27.35], look: [28.12, TOWN_Y + 0.98, 26.24] },
  });
  orb('viljuska', [26.8, TOWN_Y + 0.98, 26.2], 1.1, ['viljuska'], 'close', TOWN_Y + 1.6, {
    requires: ['tanjir'], at: V(26.75, TOWN_Y + 1.6 + S.orb.hoverHeight, 25.3), near: { p: [26.9, TOWN_Y + 0.2, 28.2], r: 3.8 },
    view: { from: [26.4, TOWN_Y + 1.75, 27.35], to: [27.3, TOWN_Y + 1.75, 27.35], look: [26.82, TOWN_Y + 0.98, 26.24] },
  });
  orb('noz', [27.88, TOWN_Y + 0.98, 26.2], 1.1, ['noz'], 'close', TOWN_Y + 1.6, {
    requires: ['tanjir'], at: V(27.45, TOWN_Y + 1.6 + S.orb.hoverHeight, 25.3), near: { p: [27.9, TOWN_Y + 0.2, 28.2], r: 3.8 },
    view: { from: [27.45, TOWN_Y + 1.75, 27.35], to: [28.35, TOWN_Y + 1.75, 27.35], look: [27.88, TOWN_Y + 0.98, 26.24] },
  });
  orb('paradajz', [33.4, TOWN_Y + 0.65, 20.0], 1.6, ['paradajz'], 'close', TOWN_Y + 1.3, {
    near: { p: [33.4, TOWN_Y + 0.2, 21.8], r: 3.6 },
    view: { from: [31.6, TOWN_Y + 2.0, 22.6], to: [35.2, TOWN_Y + 2.0, 22.6], look: [33.4, TOWN_Y + 0.65, 20.0] },
  });
  orb('krastavac', [35.4, TOWN_Y + 0.65, 20.0], 1.6, ['krastavac'], 'close', TOWN_Y + 1.3, {
    near: { p: [35.4, TOWN_Y + 0.2, 21.8], r: 3.6 },
    view: { from: [33.6, TOWN_Y + 2.0, 22.6], to: [37.2, TOWN_Y + 2.0, 22.6], look: [35.4, TOWN_Y + 0.65, 20.0] },
  });

  // Zone 5: Lašva Valley & Farmstead (8)
  orb('sljunak', [-16, 0.35, 64.5], 5.5, ['sljunak'], 'close', 1.0, {
    at: V(-16, 2.2, 64.5), swim: { p: [-16, 0, 62.0], r: 7.0 },
    view: { from: [-22, 4.2, 58], to: [-10, 4.2, 58], look: [-16, 0.35, 64.5] },
  });
  orb('hrast', [-26, TOWN_Y + 4.8, 76], 6.0, ['hrast'], 'combo', TOWN_Y + 8.6, {
    at: V(-26, TOWN_Y + 2.4, 71.0), near: { p: [-26, TOWN_Y + 0.2, 71.0], r: 4.8 },
    view: { from: [-29.0, TOWN_Y + 3.0, 68.4], to: [-27.4, TOWN_Y + 2.9, 68.6], look: [-25.9, TOWN_Y + 4.4, 74.2] },      // (its trunk and the low boughs, where the leaves and the acorns tell what tree it is; the whole of it comes after)
    wideView: { from: [-14, TOWN_Y + 12, 64], to: [-44, TOWN_Y + 12, 66], look: [-30, TOWN_Y + 4.5, 78], lookTo: [-36, TOWN_Y + 4.5, 82] },
  });
  orb('breza', [32, TOWN_Y + 4.5, 74], 5.0, ['breza'], 'combo', TOWN_Y + 8.4, {
    at: V(32, TOWN_Y + 2.4, 70.0), near: { p: [32, TOWN_Y + 0.2, 70.0], r: 4.6 },
    view: { from: [26.5, TOWN_Y + 3.2, 63.2], to: [29.5, TOWN_Y + 3.0, 62.4], look: [32.8, TOWN_Y + 4.1, 74] },      // (the whole tree: its white trunk tells it)
    wideView: { from: [22, TOWN_Y + 11, 64], to: [46, TOWN_Y + 11, 66], look: [35, TOWN_Y + 4.5, 76], lookTo: [38, TOWN_Y + 4.5, 78] },
  });
  orb('sijeno', [-8, TOWN_Y + 2.0, 82], 4.2, ['sijeno'], 'close', TOWN_Y + 4.8, {
    at: V(-8, TOWN_Y + 2.4, 77.5), near: { p: [-8, TOWN_Y + 0.2, 77.5], r: 4.5 },
    view: { from: [-14, TOWN_Y + 4.2, 74], to: [-2, TOWN_Y + 4.2, 74], look: [-8, TOWN_Y + 2.0, 82] },
  });
  orb('guska', [11, TOWN_Y + 0.65, 74], 1.6, ['guska'], 'close', TOWN_Y + 1.4, {
    at: V(12.5, TOWN_Y + 1.4 + S.orb.hoverHeight, 74.7), near: { p: [11, TOWN_Y + 0.2, 71.8], r: 3.6 },
    view: { from: [8.8, TOWN_Y + 1.7, 71.2], to: [12.6, TOWN_Y + 1.6, 71.0], look: [11.1, TOWN_Y + 0.65, 74] },
  });
  orb('pijetao', [16, TOWN_Y + 0.55, 76], 1.5, ['pijetao'], 'close', TOWN_Y + 1.3, {
    at: V(17.5, TOWN_Y + 1.3 + S.orb.hoverHeight, 76.8), near: { p: [16, TOWN_Y + 0.2, 73.8], r: 3.6 },
    view: { from: [13.6, TOWN_Y + 1.6, 73.2], to: [17.4, TOWN_Y + 1.5, 73.0], look: [16.1, TOWN_Y + 0.55, 76] },
  });
  orb('kokos', [20.0, TOWN_Y + 0.45, 75.5], 1.4, ['kokos'], 'close', TOWN_Y + 1.1, {
    at: V(18.6, TOWN_Y + 1.1 + S.orb.hoverHeight, 76.2), near: { p: [20.0, TOWN_Y + 0.2, 73.6], r: 3.6 },
    view: { from: [21.8, TOWN_Y + 1.5, 72.9], to: [18.8, TOWN_Y + 1.4, 72.9], look: [19.95, TOWN_Y + 0.45, 75.5] },
  });
  orb('jaje', [21.6, TOWN_Y + 0.35, 75.8], 1.2, ['jaje'], 'close', TOWN_Y + 0.9, {
    requires: ['kokos'], at: V(22.9, TOWN_Y + 0.9 + S.orb.hoverHeight, 76.4), near: { p: [21.6, TOWN_Y + 0.2, 74.0], r: 3.4 },
    view: { from: [20.0, TOWN_Y + 1.6, 73.6], to: [23.2, TOWN_Y + 1.6, 73.6], look: [21.6, TOWN_Y + 0.35, 75.8] },
  });

  // Zone 6: Mount Vlašić Foothills & Shepherds (9)
  orb('pastir', [-38.0, FOOTHILL_Y + 1.1, -40.5], 1.8, ['pastir'], 'close', FOOTHILL_Y + 2.2, {
    also: ['stap', 'stado'], near: { p: [-36.0, FOOTHILL_Y + 0.2, -40.5], r: 3.8 },
    view: { from: [-33.4, FOOTHILL_Y + 2.4, -41.2], to: [-33.4, FOOTHILL_Y + 2.3, -42.0], look: [-39.6, FOOTHILL_Y + 1.0, -40.0] },      // (past him, his crook in his hand, to the sheep in the pen that he watches)
  });
  orb('stap', [-39.7, FOOTHILL_Y + 1.0, -38.4], 1.8, ['stap'], 'close', FOOTHILL_Y + 2.0, {
    requires: ['pastir'], at: V(-37.3, FOOTHILL_Y + 2.0 + S.orb.hoverHeight, -38.6), near: { p: [-36.0, FOOTHILL_Y + 0.2, -39.2], r: 3.8 },
    view: { from: [-37.4, FOOTHILL_Y + 1.8, -34.9], to: [-39.4, FOOTHILL_Y + 1.6, -34.8], look: [-39.5, FOOTHILL_Y + 0.95, -38.4] },
  });
  orb('stado', [-46, FOOTHILL_Y + 0.8, -42], 6.5, ['stado'], 'close', FOOTHILL_Y + 1.6, {
    near: { p: [-46, FOOTHILL_Y + 0.2, -34.5], r: 5.5 },
    view: { from: [-39, FOOTHILL_Y + 4.8, -32], to: [-53, FOOTHILL_Y + 4.8, -32], look: [-46, FOOTHILL_Y + 0.8, -42] },
  });
  orb('tor', [-46, FOOTHILL_Y + 0.8, -36], 8.5, ['tor'], 'close', FOOTHILL_Y + 1.8, {
    at: V(-46, FOOTHILL_Y + 2.4, -33.5), near: { p: [-46, FOOTHILL_Y + 0.2, -33.5], r: 5.0 },
    view: { from: [-36, FOOTHILL_Y + 6.0, -29], to: [-56, FOOTHILL_Y + 6.0, -29], look: [-46, FOOTHILL_Y + 0.8, -42] },
  });
  orb('zvonce', [-42.45, FOOTHILL_Y + 0.65, -40.0], 1.2, ['zvonce'], 'close', FOOTHILL_Y + 1.4, {
    requires: ['stado'], near: { p: [-40.5, FOOTHILL_Y + 0.2, -37.5], r: 4.0 },
    view: { from: [-40.5, FOOTHILL_Y + 1.5, -38.0], to: [-41.6, FOOTHILL_Y + 1.3, -38.45], look: [-42.45, FOOTHILL_Y + 0.72, -40.05] },      // (the sheep from its side, its whole head over the bell)
  });
  orb('bacva', [-34.5, FOOTHILL_Y + 0.7, -35.0], 1.8, ['bacva'], 'close', FOOTHILL_Y + 1.6, {
    near: { p: [-34.5, FOOTHILL_Y + 0.2, -33.2], r: 3.8 },
    view: { from: [-32.0, FOOTHILL_Y + 2.2, -32.0], to: [-37.0, FOOTHILL_Y + 2.2, -32.0], look: [-34.5, FOOTHILL_Y + 0.7, -35.0] },
  });
  orb('mlijeko', [-32.8, FOOTHILL_Y + 0.6, -35.0], 1.5, ['mlijeko'], 'close', FOOTHILL_Y + 1.4, {
    near: { p: [-32.8, FOOTHILL_Y + 0.2, -33.2], r: 3.6 },
    view: { from: [-30.4, FOOTHILL_Y + 2.0, -32.0], to: [-34.6, FOOTHILL_Y + 2.0, -32.0], look: [-32.55, FOOTHILL_Y + 0.42, -34.9] },
  });
  orb('kupina', [36, FOOTHILL_Y + 1.0, -33.0], 2.2, ['kupina'], 'close', FOOTHILL_Y + 1.8, {
    near: { p: [36, FOOTHILL_Y + 0.2, -31.2], r: 3.8 },
    view: { from: [33.4, FOOTHILL_Y + 2.2, -30.2], to: [38.6, FOOTHILL_Y + 2.2, -30.2], look: [36, FOOTHILL_Y + 1.0, -33.0] },
  });
  orb('gljiva', [43, FOOTHILL_Y + 0.5, -36.0], 2.0, ['gljiva'], 'close', FOOTHILL_Y + 1.1, {
    near: { p: [43, FOOTHILL_Y + 0.2, -34.0], r: 3.6 },
    view: { from: [40.4, FOOTHILL_Y + 2.0, -33.0], to: [45.6, FOOTHILL_Y + 2.0, -33.0], look: [43, FOOTHILL_Y + 0.5, -36.0] },
  });

  // Zone 7: Stari Grad Travnik Fortress & Balcony (5 words, Stage 2!)
  orb('balkon', [-66, TOWN_Y + 3.5, 0.4], 3.8, ['balkon'], 'close', TOWN_Y + 4.4, {
    at: V(-66, TOWN_Y + 4.5, 2.2), near: { p: [-66, TOWN_Y + 3.2, 0.6], r: 4.5 },
    view: { from: [-59.5, TOWN_Y + 2.6, 8.6], to: [-61.5, TOWN_Y + 2.4, 9.8], look: [-66, TOWN_Y + 3.4, 0.4] },      // (from below, so that it hangs on its wall)
  });
  orb('muzej', [6, FORT_Y + 2.4, -50], 5.5, ['muzej'], 'close', FORT_Y + 6.8, {
    at: V(6, FORT_Y + 2.4, -44.5), near: { p: [6, FORT_Y + 0.2, -44.5], r: 4.8 },
    view: { from: [-1.5, FORT_Y + 3.8, -38.0], to: [0.0, FORT_Y + 3.6, -37.8], look: [6, FORT_Y + 3.0, -47] },      // (from the curtain wall, else its gable is cut off)
  });
  orb('barjak', [-5, FORT_Y + 18.2, -52], 3.6, ['barjak'], 'close', FORT_Y + 19.2, {
    at: V(-5, FORT_Y + 18.5, -49.5), near: { p: [-5, FORT_Y + 15.2, -52], r: 6.5 },
    view: { from: [2, FORT_Y + 19.0, -44], to: [-12, FORT_Y + 19.0, -44], look: [-5, FORT_Y + 18.2, -52] },
  });
  orb('vezir', [2.0, FORT_Y + 1.1, -40.0], 1.8, ['vezir'], 'close', FORT_Y + 2.3, {
    near: { p: [2.0, FORT_Y + 0.2, -41.5], r: 3.8 },
    view: { from: [4.4, 27.98, -37.75], to: [5.3, 27.98, -38.6], look: [2, 27.28, -39.99] },      // (from the front)
  });
  // Stage 2 (LAST WORD): 'zidine' on Stari Grad Travnik fortress
  orb('zidine', [0, FORT_Y + 4.5, -48], 16.0, ['zidine'], 'combo', FORT_Y + 1.0, {
    stage: 2, at: V(0, FORT_Y + 2.6, -44), near: { p: [0, FORT_Y + 0.2, -44], r: 6.5 },
    view: { from: [26, FORT_Y + 12, -20], to: [-26, FORT_Y + 12, -20], look: [0, FORT_Y + 4.5, -48] },
    wideView: { from: [32, FORT_Y + 18, -10], to: [-32, FORT_Y + 18, -10], look: [0, FORT_Y + 4.5, -48], lookTo: [0, FORT_Y + 4.5, -48] },
  });

  // Set paint source for every orb tag & sky/sun before b.finish(scene)
  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone();
  tag('sun').source = sunPos.clone();

  b.finish(scene);

  return {
    colliders: b.colliders,
    orbs,
    people,
    animals,
    clouds,
    smoke,
    start: V(0, TOWN_Y + 1.16, 10.85),
    fleur: V(0, FORT_Y + 16.5, -46),
    sunPos,
    movers: [],
    // Travnik-specific animated handles for travnik.js
    trouts,
    clockHands,
    banner: bannerG,
    farmBirds,
    moteEmitters,
  };
}
