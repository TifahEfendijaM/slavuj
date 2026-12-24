// Livno (winter): 3D storybook world with wild horses of the Krug plateau ('krdo', Stage 0),
// turquoise Duman karst spring ('vrelo') gushing from its limestone cavern ('spilja'),
// artisan Livanjski sir dairy ('mljekara'/'sirana'), Old Town winter hearth & feast,
// snowy village & ridge wind turbine ('vjetrenjaca'/'elisa'), mountain wildlife, and
// historic Kula Veis stone fortress ('utvrda', Stage 2) beneath snow-clad Mount Cincar ('vrhovi').
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { Builder, PAT, tag, rng, shared, paintGeo, washMat, addHull } from '../paper.js';
import S from '../settings.js';
import { beast, moving } from '../fauna.js';

export const TOWN_Y = 3.2;
export const BRIDGE_Y = 3.8;
export const FORT_Y = 18.0;
export const SUN_LIVNO = new THREE.Vector3(-0.66, 0.56, 0.50).normalize();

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
const CONE8 = new THREE.ConeGeometry(1, 1, 8);
const ICO = new THREE.IcosahedronGeometry(1, 1);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const HEMI = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);

function hipRoofGeo(w, d, h) {
  const g = new THREE.ConeGeometry(1, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.72, 1, d * 0.72);
  g.translate(0, h / 2, 0);
  return g;
}

function dynMesh(geo, tagName, col, bleed, parent, x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0, hull = 1.15) {
  const seed = parent ? parent.getWorldPosition(new THREE.Vector3()).toArray() : [0, 0, 0];      // (where it is in the town, also inside a group that is itself in a group: from there its colour spreads)
  const g = paintGeo(geo, { col, bleed: bleed || col, seed, radius: 12, dur: 2.6, hatch: 0.35 });
  const m = new THREE.Mesh(g, washMat(tagName));
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (Array.isArray(s)) m.scale.set(...s);
  else m.scale.setScalar(s);
  if (hull) addHull(m, hull);
  if (parent) parent.add(m);
  return m;
}

// a skin over rows of points: a body's faces look away from the middle of each row, a sheet's look up
const skin = (rows, body) => {
  const m = rows[0].length, ix = [], g = new THREE.BufferGeometry(), p = new Float32Array(rows.flat(2));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; ix.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal.array; let out = 0;
  rows.forEach((r, i) => { const c = [0, 1, 2].map((k) => (body ? r.reduce((s, q) => s + q[k], 0) / m : 0)); r.forEach((q, j) => { const n = (i * m + j) * 3; out += body ? N[n] * (q[0] - c[0]) + N[n + 1] * (q[1] - c[1]) + N[n + 2] * (q[2] - c[2]) : N[n + 1]; }); });
  if (out < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
  return g;
};
const sheet = (rows) => skin(rows, false);
const facets = (g) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
// a body along a way in the plane x = 0: rings [y, z, half width, half height, x], each square to the way
const lean = (way, i) => { const a = way[Math.max(0, i - 1)], c = way[Math.min(way.length - 1, i + 1)]; return Math.atan2(c[0] - a[0], c[1] - a[1]); };
const loft = (way, n = 8) => skin(way.map(([y, z, w, h, x = 0], i) => { const t = lean(way, i); return Array.from({ length: n + 1 }, (_, j) => { const u = j / n * Math.PI * 2, v = Math.sin(u) * h; return [x + Math.cos(u) * w, y + v * Math.cos(t), z - v * Math.sin(t)]; }); }), true);
const moved = (g, x, y, z, s = 1, rx = 0, ry = 0, rz = 0) => { const c = g.clone(); c.userData = {}; return c.applyMatrix4(mat4(x, y, z, ry, rx, rz, s)); };      // (a clone would share userData, where the builder keeps the shape it has drawn)
// a boulder with flat faces
const STONE = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.94 + 0.15 * Math.sin(x * 5 + y * 3 + 1) + 0.12 * Math.sin(z * 6 - y * 4); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
// a round patch with an uneven edge, lying on the height y(x, z)
const patch = (cx, cz, rx, rz, y, s = 0, n = 36, q0 = [0.02, 0.5, 0.84, 1]) => sheet(q0.map((q) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2, k = q * (1 + 0.08 * Math.sin(a * 3 + s) + 0.06 * Math.sin(a * 5 + s * 2) + 0.03 * Math.sin(a * 11 + s)), x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k; return [x, y(x, z), z]; })));
// a band along a way of points [x, z], lying on the height y(x, z)
const band = (way, w, y, n = 3) => {
  const p = []; for (let i = 0; i < way.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n; p.push([way[i][0] + (way[i + 1][0] - way[i][0]) * t, way[i][1] + (way[i + 1][1] - way[i][1]) * t]); } p.push(way[way.length - 1]);
  return sheet(p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L; return [-1, 0, 1].map((s) => { const k = s * w * (1 + 0.16 * Math.sin(i * 1.7 + s * 2)), X = x + nx * k, Z = z + nz * k; return [X, y(X, Z), Z]; }); }));
};
// a mountain in a box of 1 (half) x 1 x 1 (half), with ridges and hollows; rock: the same one bare, which comes out of the snow in places
const mountain = (s, rock = 0, n = 24, m = 7) => {
  const g = new THREE.SphereGeometry(1, n, m, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = Math.sqrt(x * x + z * z);
    const k = (1 + low * (0.1 * Math.sin(a * 3 + s) + 0.07 * Math.sin(a * 7 + s * 2.3))) * (rock ? 0.965 + rock * Math.max(0, Math.sin(a * 9 + s * 3) * Math.sin(y * 7 + a * 2 + s)) : 1);
    p.setXYZ(i, x * k, y * (0.87 + 0.13 * Math.cos(x * 4.2 + s) + 0.07 * Math.sin(x * 9 + z * 5 + s * 1.7)) * (rock ? k / (1 + low * (0.1 * Math.sin(a * 3 + s) + 0.07 * Math.sin(a * 7 + s * 2.3))) : 1), z * k);
  }
  g.computeVertexNormals(); return g;
};
// a steep summit in the same box: straight slopes with sharp ridges between them
const peak = (s, rock = 0, n = 22, m = 7) => facets(skin(Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => {
  const t = i / m, a = (j % n) / n * Math.PI * 2, r = (0.012 + t ** 1.12) * (1 + 0.17 * Math.sin(a * 5 + s) * Math.min(1, t * 2) + 0.08 * Math.sin(a * 11 + s * 2 + i * 0.7)) * (rock ? 0.955 + rock * Math.max(0, Math.sin(a * 7 + s * 2 + i * 0.5) * Math.cos(i * 1.4 + s)) : 1);
  return [Math.cos(a) * r, 1 - t + 0.03 * Math.sin(a * 7 + i * 2 + s) * (t > 0 && t < 1 ? 1 : 0), Math.sin(a) * r];
})), true));
// a limestone massif on a box a x b (half), h high: its walls step back twice. Its snow: on the two ledges, and thick on the top (snowY says how thick)
const RIM = (a, b, n) => Array.from({ length: n + 1 }, (_, j) => {
  let t = (j % n) / n * (a + b) * 4;
  for (const [x, z, dx, dz, L] of [[-a, b, 1, 0, 2 * a], [a, b, 0, -1, 2 * b], [a, -b, -1, 0, 2 * a], [-a, -b, 0, 1, 2 * b]]) { if (t < L) return [x + dx * t, z + dz * t, -dz, dx, j % n]; t -= L; }
  return [-a, b, -0.7, 0.7, 0];
});
const STEPS = [[0, 0.9], [0.2, 0.75], [0.4, 0.7], [0.405, -0.1], [0.58, 0.05], [0.74, -0.05], [0.745, -0.75], [0.88, -0.6], [1, -0.7]];
const wall = (P, s, i, more = 0) => { const [x, z, ox, oz, j] = P, o = STEPS[i][1] + 0.3 * Math.sin(j * 0.63 + s * 2) + 0.38 * Math.sin(j * 1.7 + s + i * 1.3) + 0.32 * Math.sin(j * 2.9 + i * 2.7 + s) + more, q = i === 8 ? 0 : 0.62 * Math.sin(j * 2.3 + i * 1.9 + s); return [x + ox * o + oz * q, z + oz * o - ox * q]; };
const stepY = (j, s, i, h) => STEPS[i][0] * h + (i === 2 || i === 3 ? 0.55 * Math.sin(j * 0.8 + s) : i === 5 || i === 6 ? 0.45 * Math.sin(j * 0.7 + s * 3) : 0);
const bluff = (a, b, h, s, n) => facets(skin(STEPS.map((_, i) => RIM(a, b, n).map((P) => { const [x, z] = wall(P, s, i); return [x, stepY(P[4], s, i, h), z]; })), true));
const snowY = (a, b, rise) => (x, z) => rise * (1 - Math.min(1, (Math.abs(x / (a - 0.7)) ** 3 + Math.abs(z / (b - 0.7)) ** 3) ** (1 / 3)) ** 2.6) + 0.1;
const snowTop = (a, b, h, s, n, rise) => { const y = snowY(a, b, rise); return sheet([[1, 0.42, -0.55], [1, 0.4, 0.05], [0.88], [0.66], [0.36], [0.02]].map(([q, more = 0, dy]) => RIM(a, b, n).map((P) => { const [x, z] = wall(P, s, 8, more).map((v) => v * q); return [x, h + (dy ?? y(x, z)), z]; }))); };
const snowLedge = (a, b, h, s, n, i) => sheet([[i, 0.16, -0.12], [i, 0.14, 0.16], [i + 1, -0.1, 0.34]].map(([k, more, dy]) => RIM(a, b, n).map((P) => { const [x, z] = wall(P, s, k, more); return [x, stepY(P[4], s, i, h) + dy, z]; })));

// a horse of about 2.2 m, its feet on y = 0, looking along +z, in parts by colour. Poses: stand, step (its right forefoot put forward), gallop, graze (its mouth in the grass)
const TRUNK = [[1.3, -1, 0.03, 0.03], [1.32, -0.93, 0.17, 0.2], [1.33, -0.72, 0.3, 0.34], [1.28, -0.35, 0.32, 0.35], [1.24, 0, 0.33, 0.36], [1.27, 0.34, 0.31, 0.37], [1.34, 0.62, 0.26, 0.36]];
const NECK = { up: [[1.53, 0.82, 0.18, 0.28], [1.76, 0.95, 0.13, 0.2], [1.98, 1.04, 0.105, 0.155], [2.1, 1.09, 0.08, 0.11], [2.16, 1.11, 0.01, 0.01]], out: [[1.48, 0.86, 0.18, 0.27], [1.66, 1.07, 0.13, 0.19], [1.84, 1.25, 0.105, 0.15], [1.93, 1.34, 0.08, 0.11], [1.97, 1.38, 0.01, 0.01]], down: [[1.24, 0.9, 0.18, 0.28], [1.04, 1.12, 0.13, 0.2], [0.86, 1.28, 0.105, 0.155], [0.72, 1.38, 0.08, 0.11], [0.67, 1.41, 0.01, 0.01]] };
const FORE = [[0.1, 0.17], [0.085, 0.12], [0.055, 0.066], [0.04, 0.045], [0.05, 0.055]], HIND = [[0.13, 0.26], [0.1, 0.17], [0.055, 0.075], [0.042, 0.048], [0.05, 0.055]];
const EYE = new THREE.SphereGeometry(1, 6, 4), EAR = new THREE.ConeGeometry(1, 1, 5), HOOF = loft([[0.02, 0, 0.055, 0.06], [-0.14, 0.03, 0.082, 0.095], [-0.15, 0.03, 0.082, 0.095], [-0.151, 0.03, 0.002, 0.002]], 8);
const mane = (way) => [-1, 1].map((s) => {      // two falls of hair from the crest of the neck, one down each side of it
  const crest = way.slice(6, 11).map((q, i) => { const t = lean(way, i + 6); return [q[0] + (q[3] + 0.05) * Math.cos(t), q[1] - (q[3] + 0.05) * Math.sin(t), q[2]]; }), n = 12;
  const at = (u) => { const k = Math.min(crest.length - 1.001, u * (crest.length - 1)), i = Math.floor(k), f = k - i; return crest[i].map((v, q) => v + (crest[i + 1][q] - v) * f); };
  return skin([[0, 0.02, 0], [0.85, -0.1, 0.05], [1.12, -0.3, 0.1]].map(([w, dy, dz], r) => Array.from({ length: n + 1 }, (_, i) => { const [y, z, h] = at(i / n); return [s * (h * w + (r ? 0.03 : 0)), y + dy * (r === 2 ? 0.72 + (i % 2) * 0.5 : 1), z + dz]; })), false);
});
const horse = (pose = 'stand') => {
  const run = pose === 'gallop', low = pose === 'graze', way = [...TRUNK, ...NECK[run ? 'out' : low ? 'down' : 'up']], [hy, hz] = run ? [-0.19, 0.27] : [0, 0], head = (g) => (low ? moved(moved(g, 0, -2.12, -1.05), 0, 0.74, 1.36, 1, 0.8) : moved(g, 0, hy, hz));
  const leg = (x, pts, r) => { const [a, c] = pts.slice(-2); return [loft([...pts.map((q, i) => [...q, ...r[i], x])], 6), moved(HOOF, x, c[0], c[1], 1, run ? Math.atan2(a[1] - c[1], a[0] - c[0]) : 0)]; };
  const F0 = [[1.22, 0.55], [0.95, 0.55], [0.62, 0.56], [0.34, 0.55], [0.15, 0.56]], H0 = [[1.25, -0.62], [0.98, -0.6], [0.68, -0.72], [0.36, -0.69], [0.15, -0.66]];
  const legs = run ? [leg(-0.17, [[1.2, 0.6], [1.08, 0.86], [0.92, 1.14], [0.74, 1.4], [0.64, 1.52]], FORE), leg(0.17, [[1.2, 0.55], [0.98, 0.74], [0.72, 0.86], [0.5, 0.68], [0.44, 0.56]], FORE), leg(-0.17, [[1.25, -0.66], [1.02, -0.9], [0.84, -1.2], [0.6, -1.46], [0.5, -1.57]], HIND), leg(0.17, [[1.25, -0.62], [0.98, -0.62], [0.66, -0.72], [0.34, -0.6], [0.15, -0.55]], HIND)]
    : [leg(-0.17, F0, FORE), leg(0.17, pose === 'step' ? [[1.22, 0.55], [0.96, 0.68], [0.64, 0.84], [0.35, 0.97], [0.15, 1.02]] : F0, FORE), leg(-0.17, H0, HIND), leg(0.17, H0, HIND)];
  const tail = run ? [[1.42, -0.95, 0.04, 0.04], [1.5, -1.12, 0.07, 0.07], [1.52, -1.4, 0.09, 0.09], [1.42, -1.7, 0.07, 0.08], [1.28, -1.95, 0.01, 0.01]] : [[1.42, -0.95, 0.04, 0.04], [1.36, -1.08, 0.07, 0.07], [1.1, -1.16, 0.085, 0.09], [0.78, -1.15, 0.08, 0.085], [0.52, -1.1, 0.04, 0.04], [0.44, -1.08, 0.005, 0.005]];
  return {
    body: mergeGeometries([loft(way, 10), head(loft([[2.15, 0.95, 0.02, 0.02], [2.14, 1, 0.09, 0.11], [2.09, 1.12, 0.11, 0.145], [1.99, 1.29, 0.08, 0.11], [1.88, 1.46, 0.065, 0.08], [1.82, 1.56, 0.06, 0.07], [1.795, 1.6, 0.015, 0.015]], 8)), ...[-1, 1].map((s) => head(moved(EAR, s * 0.062, 2.27, 1, [0.04, 0.17, 0.03], -0.1, 0, -s * 0.15))), ...legs.map((q) => q[0])]),
    tail: mergeGeometries([loft(tail, 7), head(moved(EAR, 0, 2.17, 1.13, [0.06, 0.22, 0.05], 2.45))]), mane: mergeGeometries(mane(way)),
    dark: mergeGeometries([head(loft([[1.87, 1.48, 0.067, 0.081], [1.815, 1.572, 0.066, 0.078], [1.785, 1.618, 0.02, 0.02]], 8)), ...[-1, 1].map((s) => head(moved(EYE, s * 0.1, 2.11, 1.16, 0.028))), ...legs.filter((_, i) => i !== 1).map((q) => q[1])]), hoof: legs[1][1],
  };
};
// a moving horse: one mesh and its outline
function dynHorse(parent, tagName, col, bleed, maneC, sc) {
  const p = parent.position, seed = [p.x, p.y, p.z], h = horse(), c = { body: [col, bleed], tail: [maneC, '#1c1814'], mane: [maneC, '#1c1814'], dark: ['#2b2622', '#171412'], hoof: ['#2b2622', '#171412'] };
  const m = new THREE.Mesh(mergeGeometries(Object.entries(h).map(([k, g]) => paintGeo(g, { col: c[k][0], bleed: c[k][1], seed, radius: 12, dur: 2.6, hatch: 0.35 }))), washMat(tagName));
  m.scale.setScalar(sc); addHull(m, 1.15); parent.add(m); return m;
}
// the print of a hoof, as flat as paper; a tuft of dry grass; a streak of the wind: a band that runs out thin at both ends and curls up at the far one
const PRINT = (() => { const s = new THREE.Shape(); s.absellipse(0, 0, 0.12, 0.14, 0, Math.PI * 2); const h = new THREE.Path(); h.moveTo(0, 0.05); h.lineTo(0.05, -0.13); h.lineTo(-0.05, -0.13); s.holes.push(h); return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2); })();
const TUFT = mergeGeometries(Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, r = 0.1 + (i % 3) * 0.05; return moved(new THREE.ConeGeometry(0.028, 1, 3), Math.cos(a) * r, 0.42, Math.sin(a) * r, [1, 0.7 + (i % 3) * 0.2, 1], Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42); }));
const GUST = (() => {
  const p = []; for (let i = 0; i <= 11; i++) { const u = i / 11; p.push([-2.6 + u * 4.4, 0.16 * Math.sin(u * 7), 0.075 * Math.sin(Math.min(1, u * 2.2) * Math.PI / 2)]); }
  for (let i = 1; i <= 9; i++) { const a = -Math.PI / 2 + i / 9 * 4.9, r = 0.62 * (1 - i / 9 * 0.62); p.push([1.8 + Math.cos(a) * r, 0.75 + Math.sin(a) * r, 0.075 * (1 - i / 9.4)]); }
  return skin(p.map(([x, y, w], i) => { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = -(c[1] - a[1]) / L, ny = (c[0] - a[0]) / L; return [[x - nx * w, y - ny * w, 0], [x + nx * w, y + ny * w, 0.06]]; }), false);
})();
// a snowdrift: long and low on the side the wind comes from, steep behind its crest (towards -z), its ends run out
const DRIFT = sheet(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1, k = Math.sqrt(Math.max(0, 1 - u * u)), h = k ** 1.4; return [[2.4, -0.03], [1.5, 0.3], [0.8, 0.7], [0.25, 0.97], [0, 1], [-0.3, 0.74], [-0.5, 0.25], [-0.62, -0.03]].map(([z, y]) => [u * 3.4, y > 0 ? y * h - 0.02 : y, z * (0.35 + 0.65 * k) + 0.9 * u * u + 0.12 * Math.sin(i * 1.3)]); }));

// turned on the lathe: a dripstone 1 long that hangs from y 0, thick and thin by turns as the water left it; an open tub; a milk can with two handles, with and without its lid
const turned = (way, n = 14) => new THREE.LatheGeometry(way.map(([r, y]) => new THREE.Vector2(r, y)), n);
const DRIP = [0, 2.1, 4.4].map((a) => turned([1, 0.93, 0.83, 0.72, 0.6, 0.47, 0.34, 0.21, 0.09, 0].map((v, i) => [i > 8 ? 1.15 : 0.02 + (1 - v) ** 1.4 * (0.84 + 0.3 * Math.sin(i * 2.6 + a)), -v]), 9));
const TUB = turned([[0.02, 0], [0.7, 0], [0.8, 1.34], [0.71, 1.34], [0.68, 0.98], [0.02, 0.98]], 16);
const CAN = [[[0.16, 0.9], [0.15, 0.95], [0.02, 0.96]], [[0.13, 0.9], [0.1, 0.8], [0.02, 0.8]]].map((top) => mergeGeometries([turned([[0.02, 0], [0.24, 0], [0.25, 0.05], [0.24, 0.56], [0.2, 0.68], [0.12, 0.76], [0.12, 0.86], [0.16, 0.87], ...top]), ...[-1, 1].map((s) => new THREE.TorusGeometry(0.07, 0.018, 5, 8).translate(s * 0.235, 0.64, 0))]));

export function buildLivnoWorld(scene) {
  const b = new Builder(), R = rng(739);
  const rr = (lo, hi) => lo + R() * (hi - lo);
  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);
  const on = (M, geo, o, x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0) => b.add(geo, M.clone().multiply(mat4(x, y, z, ry, rx, rz, s)), o);      // (a part of a thing that stands at M)
  // hills to walk on: how high the topmost of them is at (x, z), but at least min
  const LAND = [], ray = new THREE.Raycaster(), topAt = (x, z, min = TOWN_Y) => { ray.set(V(x, 300, z), V(0, -1, 0)); const h = ray.intersectObjects(LAND)[0]; return h ? Math.max(min, h.point.y) : min; };
  const land = (geo, x, y, z, o, ry, s) => { A(geo, x, y, z, o, ry, 0, 0, s); const m = new THREE.Mesh(geo); m.applyMatrix4(mat4(x, y, z, ry, 0, 0, s)); m.updateMatrixWorld(); LAND.push(m); };
  // a horse that stands still
  const still = (t, x, z, ry, sc, pose, col, bleed, maneC, tags = {}) => b.object(() => b.figure(pose === 'gallop' ? 'gallop' : 'horse', [x, TOWN_Y, z], () => {      // (figure: a sketch that stands still until the town is alive; then it breathes and shifts and throws its head)
    const c = { body: [col, bleed], tail: [maneC, '#1c1814'], mane: [maneC, '#1c1814'], dark: ['#2b2622', '#171412'], hoof: ['#2b2622', '#171412'] };
    for (const [k, g] of Object.entries(horse(pose))) A(g, x, TOWN_Y, z, { tag: tags[k] || t, col: c[k][0], bleed: c[k][1], edge: k === 'mane' ? 80 : 74, orb: tags[k] || t }, ry, 0, 0, sc);
  }));
  // a snowy conifer; far: without ink
  const fir = (x, y, z, s, far, t = 'hills') => b.object(() => {
    A(CYL, x, y + 1.0 * s, z, { tag: t, col: WOOD[0], bleed: WOOD[1], ink: far ? false : undefined }, 0, 0, 0, [0.2 * s, 2.4 * s, 0.2 * s]);
    for (const [ty, r, hh] of far ? [[2.2, 1.9, 2.8], [4.2, 1.35, 2.5], [6.0, 0.8, 2.1]] : [[2.0, 2.0, 2.6], [3.5, 1.6, 2.4], [4.9, 1.15, 2.1], [6.2, 0.7, 1.7]]) {
      A(CONE8, x, y + ty * s, z, { tag: t, col: PINE[0], bleed: PINE[1], hull: true, sway: 0.05, ink: far ? false : undefined }, ty, 0, 0, [r * s, hh * s, r * s]);
      A(CONE8, x, y + (ty + hh * 0.2) * s, z, { tag: t, col: SNOW[0], bleed: SNOW[1], solid: false, sway: 0.05, ink: false }, ty, 0, 0, [r * 0.84 * s, hh * 0.64 * s, r * 0.84 * s]);
    }
  });

  // Crisp sunlit Dinaric winter palette & sunlight
  shared.uSunDir.value.copy(SUN_LIVNO);
  shared.uWaterDir.value.set(0, 1);
  shared.uSunShadow.value.set(0.50, 0.56, 0.68);
  shared.uSunGlow.value.set(1.0, 0.96, 0.84);
  shared.uSunTint.value.set(1.04, 1.03, 1.00);
  shared.uSkyGlow.value.set(0.92, 0.96, 1.02);

  const orbs = [], clouds = [], people = [], animals = [], smoke = [], wildHorses = [];

  const orb = (id, focus, size, tags, shot, top, extra = {}) => orbs.push({
    id, focus: V(...focus), size, tags, shot,
    at: V(focus[0], top + S.orb.hoverHeight, focus[2]), stage: 1, ...extra,
  });

  const SNOW = ['#f3f7fc', '#d2e2f2'];
  const SNOW_SH = ['#e4eef8', '#bdd4ea'];
  const STONE_K = ['#dad5c8', '#b0a99a'];
  const STONE_D = ['#a8a296', '#7d776c'];
  const WOOD = ['#8c6038', '#5e3c1e'];
  const WOOD_L = ['#c49a68', '#946e42'];
  const ROOF_W = ['#9a4834', '#6b2c1e'];
  const SLATE = ['#667482', '#44505c'];
  const PINE = ['#2f5a44', '#1c3b2b'];

  // ==================== 1. CRISP WINTER SKY, SUN & CLOUDS ====================
  tag('sky').side = THREE.BackSide; tag('sky').mode = 'one'; tag('sky').radius = 1300; tag('sky').dur = 6;
  tag('sun').mode = 'one'; tag('sun').radius = 65; tag('sun').dur = 2.5;
  A(new THREE.SphereGeometry(720, 32, 20), 0, 0, 0, { tag: 'sky', col: '#92c8ef', bleed: '#549cd6', pat: PAT.sky, hatch: 0, ink: false, solid: false });
  const sunPos = SUN_LIVNO.clone().multiplyScalar(520);
  const sunM = new THREE.Matrix4().lookAt(sunPos, V(0, 20, 0), V(0, 1, 0)).setPosition(sunPos);
  b.add(new THREE.CircleGeometry(27, 36).rotateY(Math.PI), sunM, { tag: 'sun', col: '#fff7c8', bleed: '#f8d674', hatch: 0, ink: false, solid: false });
  {
    const g = new THREE.Group(); g.position.copy(sunPos); g.lookAt(0, 20, 0);
    const inkM = new THREE.MeshBasicMaterial({ color: S.ink.color, side: THREE.DoubleSide });
    for (const r0 of [27, 28]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.7, 48), inkM); m.position.z = -0.5; g.add(m); }
    scene.add(g);
  }
  for (const [x, y, z, s] of [[-155, 78, -118, 8], [145, 84, -130, 9], [162, 74, 72, 7], [-158, 72, 84, 8], [-12, 88, -192, 9], [52, 80, 188, 8]]) {
    clouds.push({ c: V(x, y, z), r: 4.0 * s });
    const dr = -rr(14, 34);
    b.object(() => {
      for (const [ox, oy, oz, r] of [[-2.0, 0, 0, 1.4], [-0.5, 0.5, 0.2, 1.9], [1.0, 0.45, -0.2, 2.0], [2.3, 0, 0, 1.4], [0.2, -0.2, 0.5, 1.7]])
        A(ICO, x + ox * s, y + oy * s, z + oz * s, { tag: 'hills', col: '#ffffff', bleed: '#e2eef8', hull: true, hatch: 0.25, solid: false, sway: dr }, 0, 0, 0, [r * s, 0.58 * r * s, r * s]);
    });
  }

  for (const t of ['krdo', 'visoravan', 'vrelo', 'spilja', 'vjetrenjaca', 'brijeg', 'sedlo', 'lednik', 'vrhovi', 'utvrda']) {
    tag(t).mode = 'one'; tag(t).radius = 120; tag(t).holdRest = 2.4;
  }
  for (const t of ['griva', 'kopito', 'siga', 'pogaca', 'ustipak', 'corba', 'kutlaca', 'slanik']) {
    tag(t).waveDelay = 2.2;
  }

  // ==================== 2. CONTINUOUS SNOW VALLEY, BISTRICA RIVER & DINARIC PEAKS ====================
  // The snow goes on to the horizon, wider than the sky; the river too
  box(1300, 4.0, 1300, 0, -4.0, 0, { tag: 'hills', col: '#d4e2ef', bleed: '#b4c9df', ink: false });
  // Bistrica riverbed
  box(32, 1.2, 728, 0, -1.35, 287, { tag: 'riverbank', col: '#287678', bleed: '#185054', ink: false });
  // West snow plateau (Krug highland & dairy yard), east snow terrace (Old Town hearth, snow play & conifer ridge)
  for (const s of [-1, 1]) box(637, TOWN_Y + 2.0, 707, s * 331.5, (TOWN_Y - 2.0) / 2, 296.5, { tag: 'riverbank', col: SNOW[0], bleed: SNOW[1], pat: PAT.grass, ps: 0.45 });
  // What the wind and the feet have made of the snow: drifts, long blue ripples, and the trodden ways from the bridge to the yards and the village
  for (const [x, z, s, h] of [[-62, 40, 1.5, 0.9], [-55, 52, 1.2, 0.7], [-30, 54, 1.1, 0.6], [-20, 62, 1.4, 0.8], [-44, 66, 1.6, 0.9], [-68, 12, 1.4, 0.9], [-66, -26, 1.3, 0.9], [-72, 62, 1.8, 1.1], [-22, -14, 0.7, 0.4], [-54, 1, 0.9, 0.5], [-20, 45, 1.0, 0.5],
    [18, 46, 1.1, 0.6], [32, 52, 1.3, 0.7], [54, 54, 1.5, 0.9], [66, 6, 1.4, 0.9], [62, -12, 1.2, 0.7], [44, 62, 1.5, 0.8], [22, 66, 1.4, 0.8], [70, 48, 1.7, 1.0], [46, 21, 0.8, 0.45], [17.5, 28, 0.7, 0.4], [58, -34, 1.4, 0.9]]) A(DRIFT, x, TOWN_Y, z, { tag: 'riverbank', col: '#eaf2fa', bleed: '#a6c1de', ink: false }, 0.5 + 0.2 * Math.sin(x), 0, 0, [s, h, s]);
  for (let i = 0; i < 90; i++) {
    const x = (i % 2 ? 1 : -1) * rr(17, 84), z = rr(-14, 88), L = rr(1.6, 4.6), w = rr(0.12, 0.42), a = 0.45 + rr(-0.2, 0.2);
    A(sheet([-1, 1].map((s) => Array.from({ length: 8 }, (_, k) => { const u = k / 3.5 - 1, e = 1 - u * u; return [u * L, 0, u * u * L * 0.18 + s * w * e]; }))), x, TOWN_Y + 0.03 + (i % 5) * 0.004, z, { tag: 'riverbank', col: '#cddff0', bleed: '#b4cce4', ink: false, solid: false, hatch: 0 }, a);
  }
  for (const [way, w] of [[[[-15, 6], [-20, 4.4], [-27, 1.4], [-35, -1.6], [-41, -2.2], [-47, -3.6]], 1.1], [[[-22, 3.6], [-24.6, 10], [-22, 16], [-21.4, 24], [-24, 31], [-34, 36.4], [-46, 38]], 0.9], [[[15, 6], [20, 4.6], [23.4, 1.4], [24, -1.2]], 0.95], [[[20, 4.6], [21.2, 11], [20.8, 20], [21.6, 28], [27, 30], [36, 27], [41, 32], [44, 36.4]], 0.95], [[[24, 3], [32, -2], [38, -9], [50, -12.6], [54, -20], [55, -34]], 0.8]])
    A(band(way, w, () => TOWN_Y + 0.055), 0, 0, 0, { tag: 'riverbank', col: '#d3dde9', bleed: '#a9bbd0', ink: false, solid: false, hatch: 0.3 });
  // Limestone embankments along Bistrica
  box(2.4, TOWN_Y + 0.6, 132, -13.2, TOWN_Y / 2, 24, { tag: 'riverbank', col: STONE_K[0], bleed: STONE_K[1], pat: PAT.blocks, ps: 0.7 });
  box(2.4, TOWN_Y + 0.6, 132, 13.2, TOWN_Y / 2, 24, { tag: 'riverbank', col: STONE_K[0], bleed: STONE_K[1], pat: PAT.blocks, ps: 0.7 });

  // Emerald Bistrica River water plane
  box(26.5, 0.12, 670, 0, -0.06, 311, {
    tag: 'riverbank', col: '#28a8a8', bleed: '#147278', pat: PAT.water, hatch: 0, water: true, ink: false,
  });

  // Gentle snow-dusted stone arch footbridge over Bistrica at z = 6
  b.object(() => {
    box(27.0, 0.65, 4.2, 0, BRIDGE_Y, 6, { tag: 'riverbank', col: STONE_K[0], bleed: STONE_K[1], pat: PAT.blocks, ps: 0.7 });
    box(27.0, 0.20, 4.4, 0, BRIDGE_Y + 0.42, 6, { tag: 'riverbank', col: SNOW[0], bleed: SNOW[1], solid: false });
    b.block(BOX, mat4(0, BRIDGE_Y + 0.42, 6, 0, 0, 0, [27.0, 0.20, 4.2]), { tag: 'riverbank' });      // (the snow carries the bird, but leaves no ledge outside the parapets)
    for (const sz of [4.0, 8.0]) {
      box(26.5, 0.85, 0.35, 0, BRIDGE_Y + 0.75, sz, { tag: 'riverbank', col: STONE_D[0], bleed: STONE_D[1] });
    }
    for (const px of [-12.0, 12.0]) {
      box(2.2, BRIDGE_Y + 1.0, 4.8, px, BRIDGE_Y / 2, 6, { tag: 'riverbank', col: STONE_D[0], bleed: STONE_D[1], wall: true });
    }
  });

  // Dinaric mountains round the valley, seated below the snow: snow with bare rock coming out of it, and more of them behind, paler
  [[-115, -120, 62, 46, 56], [115, -122, 60, 44, 54], [-136, -32, 56, 36, 62], [138, -30, 56, 36, 62], [-130, 72, 54, 28, 56], [130, 74, 54, 28, 56], [-86, 142, 54, 24, 48], [88, 142, 54, 26, 48]].forEach(([x, z, sx, sy, sz], i) => {
    land(mountain(i * 1.9), x, -2.5, z, { tag: 'hills', col: SNOW_SH[0], bleed: '#a9c4e0', hatch: 0.25, hull: true }, 0, [sx, sy, sz]);
    A(mountain(i * 1.9, 0.075), x, -2.5, z, { tag: 'hills', col: '#a7b0bc', bleed: '#76828f', hatch: 0.4, ink: false }, 0, 0, 0, [sx, sy, sz]);
  });
  [[-270, -190, 110, 84, 90], [280, -200, 120, 80, 90], [-300, 90, 100, 58, 130], [300, 110, 100, 62, 130], [-150, 400, 130, 62, 80], [150, 410, 140, 70, 80], [0, -300, 190, 92, 80]].forEach(([x, z, sx, sy, sz], i) =>
    A(mountain(i * 2.3 + 1, 0, 26, 6), x, -2.5, z, { tag: 'hills', col: '#dde8f4', bleed: '#b2c6dd', hatch: 0.15, hull: true }, 0, 0, 0, [sx, sy, sz]));
  // North Duman limestone cliff: three massifs side by side, the middle one over the cavern, with snow on their ledges and tops
  for (const [x, y, a, h, s, n, rise] of [[-27.2, -1.5, 22, 22, 1.3, 54, 4.2], [27.2, -1.5, 22, 20, 4.1, 54, 4.0], [0, 7, 11, 15, 2.6, 36, 3.2]]) b.object(() => {
    const rock = { tag: 'hills', col: '#d2c9b8', bleed: '#94897a', hatch: 0.55, edge: 46, hull: true }, white = { tag: 'hills', col: SNOW[0], bleed: '#bfd4ea', hatch: 0.2, ink: false };
    A(bluff(a, 9, h, s, n), x, y, -27, rock); A(snowTop(a, 9, h, s, n, rise), x, y, -27, { ...white, hull: true }); for (const i of [2, 5]) A(snowLedge(a, 9, h, s, n, i), x, y, -27, white);
  });
  box(12, 9, 14, 0, 3, -29, { tag: 'hills', col: '#b8ad9c', bleed: '#857a6a' });      // (the rock behind the cavern)
  // what has fallen from the cliff, at its foot
  for (const [x, z, r] of [[-46, -15.9, 0.8], [-41.6, -15.6, 0.55], [-29.6, -15.4, 0.9], [-28, -14.8, 0.5], [-17.4, -15.4, 0.8], [-18.8, -14.8, 0.45], [16.4, -15.6, 0.8], [26.6, -15.2, 0.9], [28.2, -14.7, 0.45], [36.2, -15.9, 0.7], [52.2, -17.2, 1.1], [51.4, -15.4, 0.6]]) { A(STONE, x, TOWN_Y + r * 0.3, z, { tag: 'hills', col: '#cbc1af', bleed: '#8d8272', hull: true, ink: false }, x, 0, 0, [r * 1.2, r * 0.9, r]); if (r > 0.6) A(STONE, x, TOWN_Y + r * 0.72, z, { tag: 'hills', col: SNOW[0], bleed: SNOW[1], ink: false, solid: false }, x + 0.4, 0, 0, [r * 1.05, r * 0.55, r * 0.9]); }
  // High ridge terrain supporting Kula Veis fortress & wind turbine
  const HILL = new THREE.SphereGeometry(1, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  land(HILL, 24, -2.5, -48, { tag: 'hills', col: SNOW_SH[0], bleed: SNOW_SH[1] }, 0, [34, 20.6, 30]);
  land(HILL, -44, -2.5, -52, { tag: 'hills', col: SNOW_SH[0], bleed: SNOW_SH[1] }, 0, [30, 17.6, 28]);
  // The road up to the gate of Kula Veis, round the east end of the cliff
  A(band([[55, -34], [55.5, -44], [52, -53], [47, -55], [45, -47], [41, -41], [34, -38.8], [26, -38.6], [24, -40.6]], 1.15, (x, z) => topAt(x, z) + 0.09, 6), 0, 0, 0, { tag: 'hills', col: '#cfd6de', bleed: '#9dabbc', ink: false, solid: false });

  // ==================== 3. ZONE 1: KRUG PLATEAU & WILD HORSES (11 ORBS, STAGE 0: krdo) ====================
  const herdSpecs = [
    { x: -28.0, z: 16.0, ry: 0.6, c1: '#7a4b2a', c2: '#523018', mane: '#241a14', sc: 1.06, span: 3.0, sp: 0.45 },
    { x: -31.8, z: 18.4, ry: 1.1, c1: '#c89b62', c2: '#9a703e', mane: '#3a2a1c', sc: 1.00, span: 2.6, sp: 0.52 },
    { x: -29.6, z: 22.2, ry: -0.4, c1: '#ebe3d5', c2: '#c9beac', mane: '#6b5e50', sc: 0.98, span: 2.8, sp: 0.48 },
    { x: -28.0, z: 12.1, ry: 0.2, c1: '#42352d', c2: '#29201b', mane: '#181412', sc: 1.04, span: 2.0, sp: 0.50 },
  ];
  for (let i = 0; i < herdSpecs.length; i++) {
    const hs = herdSpecs[i];
    const hg = new THREE.Group();
    hg.position.set(hs.x, TOWN_Y, hs.z);
    hg.rotation.y = hs.ry;
    scene.add(hg);
    dynHorse(hg, 'krdo', hs.c1, hs.c2, hs.mane, hs.sc);
    wildHorses.push({ g: hg, home: V(hs.x, TOWN_Y, hs.z), span: hs.span, speed: hs.sp, phase: i * 1.55 });
  }

  // Lead stallion ('pastuh') with his windswept mane ('griva'); his right forefoot ('kopito') has just made its print in the snow
  still('pastuh', -20.0, 8.0, 0.25, 1.14, 'step', '#6e3a1e', '#45210f', '#1c1410', { mane: 'griva', hoof: 'kopito' });
  for (const [lx, lz, t] of [[0.56, 1.3, 'kopito'], [0.6, 0.62, 'kopito'], [0.2, -1.5, 'kopito'], [-0.2, -2.1, 'kopito'], [0.2, -2.8, 'kopito'], [-0.2, -3.4, 'kopito']]) A(PRINT, -20.0 + 0.969 * lx + 0.247 * lz, TOWN_Y + 0.045, 8.0 - 0.247 * lx + 0.969 * lz, { tag: t, col: '#7f9ab8', bleed: '#5c7898', ink: false, solid: false, hatch: 0 }, 0.25, 0, 0, 1.25);
  // Pale mare ('kobila') & chestnut foal ('zdrijebe')
  still('kobila', -36.0, 10.0, 1.05, 1.04, 'stand', '#efe6d6', '#c4b8a4', '#9c8c74');
  still('zdrijebe', -34.0, 12.2, 0.85, 0.68, 'stand', '#b87240', '#8c5026', '#4a2b14');
  // Galloping wild horse ('galop'), the snow flying up behind his feet
  still('galop', -26.0, 26.0, 1.4, 1.08, 'gallop', '#7a482a', '#4e2b16', '#1f1612');
  b.object(() => {
    const M = mat4(-26.0, TOWN_Y, 26.0, 1.4), W = { tag: 'galop', col: '#ffffff', bleed: '#a9cdea', edge: 60, orb: 'galop' };
    for (const [x, z, s] of [[0.2, -0.5, 1], [-0.22, -1.5, 0.8]]) on(M, loft([[0.05, 0, 0.05, 0.05], [0.16, -0.24, 0.16, 0.16], [0.34, -0.5, 0.2, 0.26], [0.36, -0.86, 0.3, 0.38], [0.56, -1.2, 0.24, 0.28], [0.46, -1.55, 0.27, 0.3], [0.58, -1.86, 0.16, 0.18], [0.62, -2.1, 0.02, 0.02]], 8), W, x, 0.04, z, s);
    for (const [x, y, z, r] of [[0.3, 0.62, -1.5, 0.1], [0.02, 0.86, -1.72, 0.08], [0.34, 0.8, -2.05, 0.07], [-0.3, 0.78, -2.6, 0.09]]) on(M, ICO, { ...W, wall: true }, x, y, z, r);
  });
  // where they have trodden: from under the runner back to the pasture, and round the trough
  for (let i = 0; i < 34; i++) { const run = i < 14, a = i * 2.4, x = run ? -28.6 - i * 0.62 : -27.6 + Math.cos(a) * (2 + (i % 5) * 1.05), z = run ? 26.4 + (i % 2) * 0.42 + i * 0.05 : 19.2 + Math.sin(a) * (2 + (i % 4)); A(PRINT, x, TOWN_Y + 0.05, z, { tag: 'riverbank', col: '#9fb6ce', bleed: '#7c97b4', ink: false, solid: false, hatch: 0 }, run ? 1.45 : a, 0, 0, 1.15); }

  // Krug plateau & the cairn on it ('visoravan')
  b.object(() => {
    const K = [7.6, 7.4, 4.4, 4.05, 24];      // (flat on top, steep all round: one sees that it is high AND level. With this seed and so few points no part of its rim folds over)
    A(bluff(...K), -50.6, TOWN_Y - 0.2, 23, { tag: 'visoravan', col: '#d2c9b8', bleed: '#94897a', hatch: 0.55, edge: 46, hull: true });
    land(mergeGeometries([snowTop(...K, 0.4), snowLedge(...K, 2), snowLedge(...K, 5)]), -50.6, TOWN_Y - 0.2, 23, { tag: 'visoravan', col: '#f0f6fc', bleed: '#b4cde8', hatch: 0.2, ink: false, hull: true, orb: 'visoravan' }, 0, 1);
    for (let i = 0; i < 3; i++) A(STONE, -50.4, TOWN_Y + 4.85 + i * 0.5, 22.8, { tag: 'visoravan', col: STONE_K[0], bleed: STONE_K[1], hull: true }, i * 0.8, 0, 0, [0.95 - i * 0.22, 0.42, 0.9 - i * 0.2]);
  });

  // Winter highland pasture clearing ('pasnjak')
  b.object(() => {
    A(patch(-36, 29, 5.8, 4.9, (x, z) => topAt(x, z) + 0.1, 0.4, 36, [0.02, 0.2, 0.4, 0.6, 0.8, 0.92, 1]), 0, 0, 0, { tag: 'pasnjak', col: '#c9b46e', bleed: '#9e8846', pat: PAT.grass, edge: 70, hull: false, solid: true, wall: false, orb: 'pasnjak' });
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4, r = 0.9 + ((i * 7) % 30) / 30 * 4.6, s = 0.75 + (i % 4) * 0.14;
      A(TUFT, -36 + Math.cos(a) * r, topAt(-36 + Math.cos(a) * r, 29 + Math.sin(a) * r * 0.8) + 0.02, 29 + Math.sin(a) * r * 0.8, { tag: 'pasnjak', col: i % 3 ? '#d8bd62' : '#b99a42', bleed: '#94792c', ink: false, solid: false, hatch: 0 }, a, 0, 0, [s * 1.3, s, s * 1.3]);
    }
    for (const [x, z, r] of [[-37.8, 27.6, 0.8], [-33.6, 30.4, 0.6], [-38.4, 31, 0.5]]) A(patch(x, z, r * 1.5, r, (X, Z) => topAt(X, Z) + 0.17, r * 9, 16), 0, 0, 0, { tag: 'pasnjak', col: SNOW[0], bleed: SNOW[1], ink: false, solid: false });
  });

  // Stone horse watering trough ('pojilo')
  b.object(() => {
    box(3.4, 0.85, 1.35, -23.5, TOWN_Y + 0.42, 20.0, { tag: 'pojilo', col: STONE_D[0], bleed: STONE_D[1], pat: PAT.blocks, ps: 0.75, orb: 'pojilo' });
    box(2.9, 0.14, 0.92, -23.5, TOWN_Y + 0.82, 20.0, { tag: 'pojilo', col: '#48b8c4', bleed: '#248290', orb: 'pojilo' });
    box(0.45, 1.55, 0.45, -25.1, TOWN_Y + 0.78, 20.0, { tag: 'pojilo', col: WOOD[0], bleed: WOOD[1] });
    box(0.55, 0.14, 0.14, -24.75, TOWN_Y + 1.25, 20.0, { tag: 'pojilo', col: '#5c6670', bleed: '#3a424a', wall: true });
  });

  // Dry-stone limestone wall ('suhozid')
  b.object(() => {
    for (let i = 0; i < 12; i++) {
      const z = 14 + i * 1.65;
      box(0.85, 1.05 + (i % 2) * 0.12, 1.55, -18.2, TOWN_Y + 0.55, z, { tag: 'suhozid', col: i % 2 ? STONE_K[0] : '#cfc9bc', bleed: STONE_K[1], pat: PAT.cobble, ps: 2.6, orb: 'suhozid' });
      box(0.92, 0.18, 1.58, -18.2, TOWN_Y + 1.14 + (i % 2) * 0.12, z, { tag: 'suhozid', col: SNOW[0], bleed: SNOW[1], orb: 'suhozid' });
    }
    b.block(BOX, mat4(-18.2, TOWN_Y + 0.6, 23.08, 0, 0, 0, [0.85, 1.2, 19.7]), { tag: 'suhozid', orb: 'suhozid' });      // (solid between the stones too: so the bird walks over the gaps, not down into them)
  });

  // ==================== 4. ZONE 2: DUMAN KARST SPRING, ICE & WINTER WEATHER (8 ORBS) ====================
  // Protruding Duman cavern arch ('spilja')
  b.object(() => {
    const rock = { tag: 'spilja', col: '#d2c9b8', bleed: '#94897a', hatch: 0.55, orb: 'spilja' }, g = new THREE.Shape(); g.moveTo(-6.6, -1);
    for (const [x, y] of [[-6.4, 2.2], [-6.7, 4.4], [-6.0, 6.6], [-4.6, 8.0], [-2.4, 8.7], [0.4, 9.0], [2.9, 8.6], [4.9, 7.8], [6.1, 6.2], [6.6, 3.9], [6.3, 1.8], [6.7, -1], [3.0, -1], [3.15, 1.8], [3.1, 4.0], [2.75, 5.05], [2.1, 5.6], [0.9, 5.88], [-0.6, 5.84], [-2.0, 5.55], [-2.75, 4.9], [-3.1, 3.8], [-3.0, 1.6], [-3.1, -1]]) g.lineTo(x, y);
    A(new THREE.ExtrudeGeometry(g, { depth: 3.6, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 1 }), 0, 0, -20.3, { ...rock, edge: 50, hull: true });
    for (const [x, y, r] of [[-4.75, 0.3, 1.75], [-5.3, 2.5, 1.55], [-4.6, 4.3, 1.5], [-4.3, 6.2, 1.55], [-2.6, 7.35, 1.5], [-0.5, 7.75, 1.4], [1.6, 7.5, 1.55], [3.7, 6.75, 1.5], [4.75, 5.1, 1.6], [4.9, 3.1, 1.45], [5.1, 1.2, 1.6], [4.6, -0.3, 1.4]]) A(STONE, x, y, -16.35, { ...rock, col: r > 1.54 ? '#c8bdaa' : '#dad2c3', ink: false, hull: true }, x * 2 + y, y, 0, [r * 1.02, r * 0.86, r * 0.7]);
    box(7.4, 7.0, 1.2, 0, 2.6, -19.6, { tag: 'spilja', col: '#18242c', bleed: '#0d141a', solid: false });
    A(patch(0, 0, 6.3, 2.4, (x, z) => 8.55 - (x / 6.3) ** 2 * 1.5 + 0.75 * Math.max(0, 1 - (x / 6.3) ** 2 - (z / 2.4) ** 2), 0.7, 28), 0, 0, -18.0, { tag: 'spilja', col: SNOW[0], bleed: SNOW[1], edge: 70, hull: false, orb: 'spilja' });
  });

  // Rushing turquoise Duman spring & foam ('vrelo')
  b.object(() => {
    A(sheet([[-18.6, 2.95, 2.9], [-17.2, 2.9, 2.85], [-16.3, 2.72, 2.8], [-15.95, 2.2, 2.85], [-15.8, 1.72, 2.9], [-15.2, 1.52, 3.0], [-14.3, 1.42, 3.1], [-13.75, 1.1, 3.2], [-13.45, 0.5, 3.3], [-13.2, -0.1, 3.4]].map(([z, y, w], i) => Array.from({ length: 13 }, (_, j) => { const u = j / 6 - 1; return [u * w, y + 0.09 * Math.sin(j * 2.3 + i * 0.6) - 0.12 * u * u, z + 0.16 * Math.sin(j * 1.7 + 1) * Math.min(1, i / 3) - 0.3 * u * u]; }))), 0, 0, 0, { tag: 'vrelo', col: '#34c4c4', bleed: '#1c8a92', pat: PAT.fall, solid: false, edge: 70, hull: false, orb: 'vrelo' });
    for (const [z, y, w] of [[-15.72, 1.62, 2.7], [-13.6, 0.62, 3.1]]) A(sheet([0, 1].map((r) => Array.from({ length: 21 }, (_, i) => { const u = i / 10 - 1; return [u * w, y + (r ? 0.24 + (i % 2) * 0.2 : -0.12 - ((i * 3) % 4) * 0.06), z - 0.3 * u * u + (r ? -0.05 : 0.16)]; }))), 0, 0, 0, { tag: 'vrelo', col: '#f2fdfd', bleed: '#a8e6ea', ink: false, solid: false });      // (white where it breaks)
    for (let i = 0; i < 15; i++) A(ICO, -3.1 + (i % 8) * 0.88 + (i > 7 ? 0.4 : 0), 0.02 + (i % 3) * 0.05, -13.25 + (i > 7 ? 0.62 : 0) + (i % 3) * 0.16, { tag: 'vrelo', col: '#ffffff', bleed: '#9fe0e6', edge: 60, hatch: 0.1 }, i, 0, 0, [0.62 - (i % 3) * 0.12, 0.34 - (i % 2) * 0.12, 0.46]);
    for (const [x, z, L] of [[-1.6, -11.6, 1.5], [1.1, -11.1, 1.9], [0.2, -10.2, 1.2], [2.6, -11.9, 1.0]]) A(patch(0, 0, L, 0.16, () => 0, x, 14), x, 0.05, z, { tag: 'vrelo', col: '#ffffff', bleed: '#9fe0e6', ink: false, solid: false }, 0.1 * x);
  });

  // Dripstones ('siga') under the arch: lime that the dripping water has left there, drop by drop, no two of them alike
  const vaultY = (x) => 5.9 - 0.9 * (Math.abs(x) / 2.75) ** 3.7;      // (how high the rock over the opening is)
  b.object(() => {
    const ST = [['#dcb27c', '#9a6c3c'], ['#ecd2a4', '#b88a54'], ['#c99a64', '#855a30']];
    for (const [i, [dx, len, w]] of [[0.05, 0.85, 0.2], [-0.04, 1.75, 0.27], [0.06, 1.05, 0.2], [0.02, 2.2, 0.33], [-0.08, 0.8, 0.19], [0.05, 1.5, 0.26], [0, 2.0, 0.3], [0.08, 0.95, 0.21], [-0.06, 1.35, 0.25]].entries()) {
      const x = -2.56 + i * 0.64 + dx; A(DRIP[i % 3], x, vaultY(x) + 0.1, -16.7, { tag: 'siga', col: ST[i % 3][0], bleed: ST[i % 3][1], edge: 60, hull: true, orb: 'siga' }, i * 1.3, 0, 0, [w, len, w]);
    }
  });

  // Gleaming black ice sheet ('poledica')
  b.object(() => {
    A(patch(0, 0, 2.7, 4.3, () => 0, 2.2, 30), 9.8, 0.13, 12.5, { tag: 'poledica', col: '#f2faff', bleed: '#bfe0f4', edge: 60, hull: false, solid: false });
    A(patch(0, 0, 2.4, 3.9, () => 0, 2.2, 30), 9.8, 0.18, 12.5, { tag: 'poledica', col: '#a9dcf8', bleed: '#5fa9da', ink: false, solid: true, wall: false, orb: 'poledica' });
    for (const [dx, dz, a, L] of [[-0.9, -1.6, 0.5, 1.1], [0.5, 0.3, 0.7, 1.4], [-0.5, 2.1, 0.45, 0.9], [0.9, -2.3, 0.6, 0.6], [0.1, -0.7, -0.9, 0.5]]) A(sheet([-1, 1].map((s) => [-1, -0.4, 0.3, 1].map((u) => [u * L, 0, s * 0.07 * (1 - u * u) + 0.06 * Math.sin(u * 5)]))), 9.8 + dx, 0.215, 12.5 + dz, { tag: 'poledica', col: '#ffffff', bleed: '#d6f2ff', ink: false, solid: false }, a);
  });

  // A bare birch white with hoarfrost ('inje'): every twig in its own coat of crystals
  b.object(() => {
    const M = mat4(-15.5, TOWN_Y, -8.5), I = { tag: 'inje', col: '#cfc8bd', bleed: '#8e877c', edge: 45, orb: 'inje' }, FROST = mergeGeometries([[0, 0.1, 1], [0.35, 0, 0.8], [-0.35, 0, 0.8], [0.8, -0.1, 0.65], [-0.8, -0.1, 0.65], [1.3, -0.2, 0.5], [-1.3, -0.2, 0.5]].map(([r, y, L], i) => moved(new THREE.ConeGeometry(0.05, L, 3), Math.sin(r) * L * 0.45, y + Math.cos(r) * L * 0.45, 0.05 * Math.sin(i * 2), 1, 0.25 * Math.sin(i * 2.4), 0, -r)));
    on(M, loft([[-0.1, 0, 0.17, 0.17], [1.2, 0.04, 0.13, 0.13], [2.4, -0.05, 0.1, 0.1], [3.6, 0.04, 0.06, 0.06], [4.3, 0, 0.01, 0.01]], 7), I);
    for (const [y, a, L, up] of [[1.5, 0.3, 1.5, 0.6], [1.75, 2.4, 1.5, 0.55], [1.95, 4.4, 1.5, 0.6], [2.3, 1.2, 1.4, 0.75], [2.5, 3.4, 1.35, 0.75], [2.7, 5.4, 1.3, 0.8], [3.0, 0.4, 1.1, 0.95], [3.2, 2.5, 1.05, 1.0], [3.35, 4.6, 1.0, 1.0], [3.8, 1.5, 0.7, 1.2], [3.9, 4.0, 0.7, 1.2]]) {
      const B = M.clone().multiply(mat4(0, y, 0, a)).multiply(mat4(0, 0, 0, 0, 0, up - Math.PI / 2));      // (its +y runs out along the branch)
      on(B, CYL, { ...I, ink: false }, 0, L / 2, 0, [0.035, L, 0.035]);
      for (const [q, s] of [[0.25, 0.6], [0.45, 0.75], [0.68, 0.9], [0.92, 1.0]]) on(B, FROST, { tag: 'inje', col: q > 0.8 ? '#fbfeff' : '#e4f3fd', bleed: '#b4d8f0', hatch: 0, ink: false, hull: q > 0.8, sway: 0.08, wall: true, orb: 'inje' }, 0, L * q, 0, s, 0, q * 5 + a);
    }
    on(M, FROST, { tag: 'inje', col: '#fbfeff', bleed: '#b4d8f0', hatch: 0, ink: false, hull: true, sway: 0.08, wall: true, orb: 'inje' }, 0, 4.0, 0, 1.1);
  });

  // A pine that has grown the way the bura blows ('bura'), all its branches to the lee, and the wind itself in streaks round it
  b.object(() => {
    const M = mat4(-21.2, TOWN_Y, -9.6, -Math.PI / 2);      // (the wind comes from the right and goes along +z of the tree)
    on(M, loft([[-0.1, 0, 0.3, 0.3], [0.8, 0.02, 0.22, 0.22], [2.0, 0.22, 0.17, 0.17], [3.3, 0.66, 0.13, 0.13], [4.5, 1.3, 0.08, 0.08], [5.4, 2.0, 0.02, 0.02]], 8), { tag: 'bura', col: WOOD[0], bleed: WOOD[1], edge: 45, orb: 'bura' });
    [[1.5, 0.1, 1.0], [2.15, 0.25, 1.12], [2.8, 0.45, 1.05], [3.4, 0.7, 0.94], [3.95, 1.0, 0.8], [4.45, 1.25, 0.64], [4.9, 1.6, 0.46]].forEach(([y, z, s], i) =>
      on(M, loft([[0, -0.35, 0.04, 0.04], [0.06, 0.1, 0.42, 0.17], [0.1, 0.7, 0.72, 0.21], [0.02, 1.4, 0.62, 0.17], [-0.06, 2.1, 0.34, 0.11], [-0.1, 2.75, 0.02, 0.02]], 8), { tag: 'bura', col: i % 2 ? PINE[0] : '#38694f', bleed: PINE[1], ink: false, hull: true, sway: 0.13, orb: 'bura' }, 0.06 * (i % 3 - 1), y, z, s, 0, 0.12 * (i % 3 - 1)));
    for (const [y, x, z, s, t] of [[1.1, 0.78, -0.4, 1.05, 0.05], [2.05, 0.74, 0.2, 1.25, 0], [3.15, 0.62, -0.1, 1.1, 0.06], [4.35, 0.42, 0.6, 1.15, 0.02], [0.95, -0.7, 0.4, 0.95, 0.05], [2.7, -0.72, 0.1, 1.1, 0.03]])
      on(M, GUST, { tag: 'bura', col: '#a5d6fb', bleed: '#5a9fd8', edge: 70, hull: false, solid: false }, x, y, z, s, 0, -Math.PI / 2, t);
  });

  // Snowdrifts ('vijavica') out on the open field beside the dairy, the wind tearing the snow off their crests
  b.object(() => {
    const W = { tag: 'vijavica', col: '#f4f9ff', bleed: '#a9c9ea', edge: 60, orb: 'vijavica' };
    for (const [x, z, s, h, a] of [[-59, -14.2, 1.45, 2.3, 0.2], [-55.6, -11.4, 1.0, 1.35, 0.35], [-62.6, -11.2, 0.9, 1.1, 0.1]]) A(DRIFT, x, TOWN_Y, z, W, a, 0, 0, [s, h, s]);
    for (const [x, y, z, s, a] of [[-59.6, 2.2, -13.7, 1.5, 0.2], [-57.2, 1.75, -14.0, 1.25, 0.25], [-61.8, 1.5, -13.4, 1.2, 0.15], [-55.4, 1.25, -11.0, 1.3, 0.35], [-62.6, 0.95, -10.8, 1.1, 0.1]]) A(GUST, x, TOWN_Y + y, z, { ...W, col: '#cfe7fb', bleed: '#7fb2e0', hull: false, solid: false }, a, 0, 0.1, [-s, s, s]);
  });

  // Frosted thermometer post & ice crystals ('hladnoca')
  b.object(() => {
    box(0.32, 2.5, 0.32, 17.5, TOWN_Y + 1.25, -4.5, { tag: 'hladnoca', col: WOOD[0], bleed: WOOD[1] });
    box(0.55, 1.35, 0.16, 17.5, TOWN_Y + 1.85, -4.3, { tag: 'hladnoca', col: '#f2f7fc', bleed: '#c4d8ec', orb: 'hladnoca' });
    box(0.10, 0.30, 0.18, 17.5, TOWN_Y + 1.48, -4.22, { tag: 'hladnoca', col: '#2474c4', bleed: '#124a8a', solid: false });
    A(SPHERE, 17.5, TOWN_Y + 1.28, -4.22, { tag: 'hladnoca', col: '#2474c4', bleed: '#124a8a', hull: true }, 0, 0, 0, [0.14, 0.14, 0.14]);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.4;
      A(CONE8, 17.5 + Math.cos(a) * 0.55, TOWN_Y + 0.45, -4.5 + Math.sin(a) * 0.55, { tag: 'hladnoca', col: '#a8e0ff', bleed: '#64b2e6', hull: true }, 0, 0, 0, [0.18, 0.85, 0.18]);
    }
  });

  // ==================== 5. ZONE 3: LIVANJSKI SIR DAIRY & WOOL CRAFT (11 ORBS) ====================
  b.object(() => {
    box(7.2, 3.6, 5.4, -47.0, TOWN_Y + 1.8, -9.0, { tag: 'mljekara', col: '#f4efe2', bleed: '#d8d0be', pat: PAT.blocks, ps: 0.7, orb: 'mljekara' });
    A(hipRoofGeo(8.2, 6.4, 2.7), -47.0, TOWN_Y + 3.6, -9.0, { tag: 'mljekara', col: SLATE[0], bleed: SLATE[1], pat: PAT.roof }); A(hipRoofGeo(6.4, 5.0, 2.12), -47.0, TOWN_Y + 4.3, -9.0, { tag: 'mljekara', col: SNOW[0], bleed: SNOW[1] });
    box(1.15, 2.05, 0.16, -47.0, TOWN_Y + 1.02, -6.24, { tag: 'mljekara', col: WOOD[0], bleed: WOOD[1], wall: true });
    for (const dx of [-2.1, 2.1]) box(1.05, 1.15, 0.16, -47.0 + dx, TOWN_Y + 2.1, -6.24, { tag: 'mljekara', col: '#3a6e98', bleed: '#224868', solid: false });
    for (const [x, z] of [[-45.75, -5.55], [-44.95, -5.7]]) A(CAN[0], x, TOWN_Y, z, { tag: 'mljekara', col: '#c3d0dc', bleed: '#7f92a6', edge: 40, hull: true }, 0.4, 0, 0, 1.2);
  });

  b.object(() => {
    box(6.4, 3.2, 4.8, -35.5, TOWN_Y + 1.6, -9.2, { tag: 'sirana', col: STONE_K[0], bleed: STONE_K[1], pat: PAT.blocks, ps: 0.7, orb: 'sirana' });
    A(hipRoofGeo(7.4, 5.8, 2.4), -35.5, TOWN_Y + 3.2, -9.2, { tag: 'sirana', col: ROOF_W[0], bleed: ROOF_W[1], pat: PAT.roof }); A(hipRoofGeo(5.8, 4.55, 1.9), -35.5, TOWN_Y + 3.82, -9.2, { tag: 'sirana', col: SNOW[0], bleed: SNOW[1] });
    for (const sy of [0.9, 1.75]) {
      box(4.6, 0.14, 0.85, -35.5, TOWN_Y + sy, -6.55, { tag: 'sirana', col: WOOD_L[0], bleed: WOOD_L[1] });
      for (let i = 0; i < 4; i++) A(CYL12, -37.2 + i * 1.12, TOWN_Y + sy + 0.24, -6.50, { tag: 'sirana', col: '#ecc048', bleed: '#c49222', hull: true }, 0, 0, 0, [0.42, 0.36, 0.42]);
    }
  });

  b.object(() => {
    box(1.1, 0.72, 1.1, -32.2, TOWN_Y + 0.36, -4.2, { tag: 'sirutka', col: WOOD_L[0], bleed: WOOD_L[1] });
    const J = { tag: 'sirutka', col: '#c4743c', bleed: '#944e20', edge: 60, orb: 'sirutka' }, turn = (way) => new THREE.LatheGeometry(way.map(([r, y]) => new THREE.Vector2(r, y)), 14);
    A(turn([[0.02, 0], [0.17, 0], [0.27, 0.16], [0.28, 0.32], [0.2, 0.5], [0.15, 0.6], [0.2, 0.72], [0.17, 0.71], [0.12, 0.6]]), -32.02, TOWN_Y + 0.72, -4.28, J); A(new THREE.TorusGeometry(0.15, 0.03, 6, 12), -31.72, TOWN_Y + 1.18, -4.28, J, 0, 0, 0, [0.8, 1.15, 1]);
    A(turn([[0.02, 0], [0.12, 0], [0.24, 0.1], [0.3, 0.22], [0.27, 0.22], [0.2, 0.1]]), -32.5, TOWN_Y + 0.72, -4.0, { ...J, col: '#efe6d2', bleed: '#c4b797' }); A(CYL12, -32.5, TOWN_Y + 0.88, -4.0, { tag: 'sirutka', col: '#f3efb4', bleed: '#d6cc7c', ink: false, solid: false }, 0, 0, 0, [0.265, 0.03, 0.265]);      // (the whey: thin and greenish yellow)
    A(CYL12, -32.02, TOWN_Y + 1.38, -4.28, { tag: 'sirutka', col: '#f3efb4', bleed: '#d6cc7c', ink: false, solid: false }, 0, 0, 0, [0.155, 0.03, 0.155]);
  });
  b.object(() => {
    A(TUB, -34.2, TOWN_Y, -4.2, { tag: 'kaca', col: '#a87443', bleed: '#6c4422', edge: 50, hull: true, orb: 'kaca', jitter: 0.01 });      // (open, and full of milk)
    for (const [hy, r] of [[0.3, 0.722], [1.08, 0.78]]) A(turned([[r - 0.03, -0.055], [r + 0.024, -0.055], [r + 0.034, 0.055], [r - 0.02, 0.055]], 16), -34.2, TOWN_Y + hy, -4.2, { tag: 'kaca', col: '#3a3e44', bleed: '#1e2024', edge: 50, hull: true, solid: false, jitter: 0.004 });
    A(turned([[0.01, 0], [0.69, 0]], 16), -34.2, TOWN_Y + 1.12, -4.2, { tag: 'kaca', col: '#fbf8ea', bleed: '#d9d6c4', ink: false, solid: false });
  });
  b.object(() => {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09;
      A(CYL, -36.5 + Math.cos(a) * 0.42, TOWN_Y + 0.92, -4.2 + Math.sin(a) * 0.42, { tag: 'cjedilo', col: WOOD[0], bleed: WOOD[1] }, -a, 0.22, 0, [0.06, 1.9, 0.06]);
    }
    A(CYL12, -36.5, TOWN_Y + 1.15, -4.2, { tag: 'cjedilo', col: WOOD_L[0], bleed: WOOD_L[1], hull: true, orb: 'cjedilo' }, 0, 0, 0, [0.46, 0.14, 0.46]);
    A(CONE8, -36.5, TOWN_Y + 0.85, -4.2, { tag: 'cjedilo', col: '#faf7ee', bleed: '#dad4c2', hull: true }, 0, Math.PI, 0, [0.42, 0.56, 0.42]);
  });

  // Shepherd ('coban') & wool cloak ('gunj')
  people.push({ kind: 'livShepherd', x: -40.8, y: TOWN_Y + 0.04, z: -3.5, ry: 0.3, tag: 'coban' });
  b.object(() => {
    A(CYL, -42.8, TOWN_Y + 1.0, -3.52, { tag: 'gunj', col: WOOD[0], bleed: WOOD[1] }, 0, 0, 0, [0.07, 2.0, 0.07]);
    const coat = new THREE.Shape(); coat.moveTo(-0.13, 0.62); for (const [x, y] of [[-0.42, 0.5], [-0.78, -0.12], [-0.58, -0.24], [-0.4, 0.08], [-0.44, -0.62], [0.44, -0.62], [0.4, 0.08], [0.58, -0.24], [0.78, -0.12], [0.42, 0.5], [0.13, 0.62], [0, 0.42]]) coat.lineTo(x, y);
    A(new THREE.ExtrudeGeometry(coat, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 }), -42.8, TOWN_Y + 1.42, -3.62, { tag: 'gunj', col: '#5b4a40', bleed: '#33271f', hatch: 0.7, edge: 40, orb: 'gunj' });
    for (const s of [-1, 1]) {
      box(0.07, 1.02, 0.04, -42.8 + s * 0.06, TOWN_Y + 1.32, -3.355, { tag: 'gunj', col: '#c23a2c', bleed: '#8a2218', solid: false }); box(0.24, 0.07, 0.3, -42.8 + s * 0.69, TOWN_Y + 1.25, -3.52, { tag: 'gunj', col: '#c23a2c', bleed: '#8a2218', solid: false }, 0, 0, s * 0.52);
      box(0.37, 0.07, 0.04, -42.8 + s * 0.255, TOWN_Y + 0.83, -3.355, { tag: 'gunj', col: '#c23a2c', bleed: '#8a2218', solid: false });
    }
    for (const y of [1.62, 1.42, 1.22]) box(0.3, 0.035, 0.05, -42.8, TOWN_Y + y, -3.34, { tag: 'gunj', col: '#e2b545', bleed: '#a87f24', solid: false });
    A(CYL, -42.8, TOWN_Y + 1.86, -3.52, { tag: 'gunj', col: WOOD[0], bleed: WOOD[1] }, 0, 0, Math.PI / 2, [0.04, 1.0, 0.04]);
  });

  // Wool ('vuna'), distaff ('preslica'), loom ('razboj'), wool blanket ('cebe')
  b.object(() => {
    A(CYL12, -45.2, TOWN_Y + 0.38, -2.0, { tag: 'vuna', col: '#b08248', bleed: '#825c2c', hull: true }, 0, 0, 0, [0.62, 0.74, 0.62]);
    for (const [dx, dy, dz, r] of [[0, 0.82, 0, 0.48], [-0.28, 0.72, 0.22, 0.34], [0.28, 0.74, -0.18, 0.34]]) {
      A(ICO, -45.2 + dx, TOWN_Y + dy, -2.0 + dz, { tag: 'vuna', col: '#fbf8ee', bleed: '#dfd8c4', hull: true, orb: 'vuna' }, 0, 0, 0, [r, r * 0.85, r]);
    }
  });
  b.object(() => {
    A(CYL, -47.0, TOWN_Y + 0.92, -2.0, { tag: 'preslica', col: WOOD[0], bleed: WOOD[1], orb: 'preslica' }, 0, 0, 0, [0.06, 1.85, 0.06]);
    box(0.32, 0.68, 0.08, -47.0, TOWN_Y + 1.55, -2.0, { tag: 'preslica', col: '#b87e42', bleed: '#8a5a28', hull: true });
    A(SPHERE, -47.0, TOWN_Y + 1.62, -1.94, { tag: 'preslica', col: '#faf5e6', bleed: '#d8d0bc', hull: true }, 0, 0, 0, [0.22, 0.30, 0.18]);
  });
  b.object(() => {
    for (const [dx, dz] of [[-1.0, -0.7], [1.0, -0.7], [-1.0, 0.7], [1.0, 0.7]]) {
      box(0.14, 1.65, 0.14, -49.6 + dx, TOWN_Y + 0.82, -1.2 + dz, { tag: 'razboj', col: WOOD[0], bleed: WOOD[1] });
    }
    for (const s of [-1, 1]) { box(2.3, 0.14, 0.16, -49.6, TOWN_Y + 1.58, -1.2 + s * 0.7, { tag: 'razboj', col: WOOD[0], bleed: WOOD[1] }); box(0.12, 0.12, 1.5, -49.6 + s, TOWN_Y + 0.62, -1.2, { tag: 'razboj', col: WOOD[0], bleed: WOOD[1] }); A(CYL, -49.6, TOWN_Y + 0.92, -1.2 + s * 0.72, { tag: 'razboj', col: WOOD_L[0], bleed: WOOD_L[1], edge: 45 }, 0, 0, Math.PI / 2, [0.1, 2.2, 0.1]); }
    box(1.7, 0.05, 1.42, -49.6, TOWN_Y + 0.98, -1.2, { tag: 'razboj', col: '#f2e8cc', bleed: '#cbbd98', orb: 'razboj' });      // (the warp, from beam to beam; on it the kilim as far as it is woven)
    box(1.72, 0.06, 0.86, -49.6, TOWN_Y + 0.99, -0.9, { tag: 'razboj', col: '#c43e2e', bleed: '#8f281c', solid: false });
    for (const [dz, c, d] of [[0.12, '#2d5a82', '#1c3e5e'], [0.3, '#e8b63a', '#ba8c20'], [0.48, '#2d5a82', '#1c3e5e']]) box(1.74, 0.07, 0.07, -49.6, TOWN_Y + 0.99, -1.2 + dz, { tag: 'razboj', col: c, bleed: d, solid: false });
    for (let i = -4; i <= 4; i++) box(0.02, 0.52, 0.02, -49.6 + i * 0.19, TOWN_Y + 1.25, -1.62, { tag: 'razboj', col: '#efe4c6', bleed: '#c2b48e', ink: false, solid: false });
    for (const y of [1.04, 1.48]) box(1.9, 0.07, 0.07, -49.6, TOWN_Y + y, -1.62, { tag: 'razboj', col: WOOD_L[0], bleed: WOOD_L[1], wall: true });      // (the comb)
  });
  b.object(() => {
    box(1.85, 0.56, 0.76, -47.2, TOWN_Y + 0.28, 1.8, { tag: 'cebe', col: WOOD[0], bleed: WOOD[1] });
    box(1.15, 0.28, 0.82, -47.2, TOWN_Y + 0.70, 1.8, { tag: 'cebe', col: '#b83c2e', bleed: '#88241a', hull: true, orb: 'cebe' });
    box(1.18, 0.08, 0.85, -47.2, TOWN_Y + 0.74, 1.8, { tag: 'cebe', col: '#e8b63a', bleed: '#ba8c20', solid: false });
    box(1.18, 0.08, 0.85, -47.2, TOWN_Y + 0.64, 1.8, { tag: 'cebe', col: '#2d5a82', bleed: '#1c3e5e', solid: false });
  });

  // ==================== 6. ZONE 4: OLD TOWN HEARTH & WINTER FEAST (10 ORBS) ====================
  b.object(() => {
    box(3.4, 2.8, 2.2, 26.0, TOWN_Y + 1.4, 16.5, { tag: 'kamin', col: STONE_K[0], bleed: STONE_K[1], pat: PAT.blocks, ps: 0.7, orb: 'kamin' });
    box(1.6, 2.4, 1.5, 26.0, TOWN_Y + 3.8, 16.6, { tag: 'kamin', col: STONE_D[0], bleed: STONE_D[1], pat: PAT.blocks, ps: 0.7 });
    box(1.8, 1.35, 0.1, 26.0, TOWN_Y + 0.9, 15.38, { tag: 'kamin', col: '#221c18', bleed: '#120e0c', solid: false }); box(3.0, 0.24, 1.3, 26.0, TOWN_Y + 0.12, 14.9, { tag: 'kamin', col: STONE_D[0], bleed: STONE_D[1] });
    for (const s of [-1, 1]) box(0.36, 1.5, 0.5, 26.0 + s * 1.06, TOWN_Y + 0.97, 15.2, { tag: 'kamin', col: STONE_D[0], bleed: STONE_D[1], pat: PAT.blocks, ps: 0.8 }); box(2.9, 0.3, 0.72, 26.0, TOWN_Y + 1.86, 15.12, { tag: 'kamin', col: WOOD[0], bleed: WOOD[1], wall: false });
    const FLAME = new THREE.LatheGeometry([[0.02, 0], [0.7, 0.08], [1, 0.26], [0.82, 0.5], [0.42, 0.75], [0.02, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
    for (const [dx, dz, h, r, col] of [[-0.38, 0, 0.62, 0.2, '#ee5a1e'], [0.36, 0.02, 0.56, 0.19, '#ee5a1e'], [0, 0.06, 0.95, 0.27, '#f47a22'], [-0.17, -0.12, 0.6, 0.17, '#fbb52c'], [0.17, -0.12, 0.52, 0.15, '#fbb52c'], [0, -0.16, 0.42, 0.13, '#ffe27a']]) A(FLAME, 26.0 + dx, TOWN_Y + 0.4, 15.02 + dz, { tag: 'kamin', col, bleed: '#d8431a', hatch: 0, ink: false, hull: dz >= 0, solid: false, sway: 0.03 }, dx * 5, 0, 0, [r, h, r * 0.8]);
    for (const [dx, a, y] of [[-0.12, 0.35, 0.33], [0.12, -0.3, 0.33], [0, 0.05, 0.47]]) A(CYL, 26.0 + dx, TOWN_Y + y, 14.98, { tag: 'kamin', col: WOOD[0], bleed: '#3a2212' }, a, 0, Math.PI / 2, [0.1, 1.15, 0.1]);
    smoke.push({ x: 26.0, y: TOWN_Y + 5.1, z: 16.6 });
  });
  b.object(() => {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4 - row; i++) {
        A(CYL, 22.8 + i * 0.34 + row * 0.16, TOWN_Y + 0.18 + row * 0.26, 16.2, { tag: 'cjepanica', col: '#8f5e34', bleed: '#623c1c', hull: true, orb: 'cjepanica' }, 0, Math.PI / 2, 0, [0.15, 1.05, 0.15]);
      }
    }
  });
  b.object(() => {
    for (const [dx, dz] of [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]]) {
      box(0.24, 2.8, 0.24, 34.0 + dx, TOWN_Y + 1.4, 19.5 + dz, { tag: 'drvarnica', col: WOOD[0], bleed: WOOD[1] });
    }
    box(4.4, 2.6, 0.22, 34.0, TOWN_Y + 1.3, 20.9, { tag: 'drvarnica', col: WOOD[0], bleed: WOOD[1] });
    box(4.8, 0.28, 3.6, 34.0, TOWN_Y + 2.95, 19.5, { tag: 'drvarnica', col: ROOF_W[0], bleed: ROOF_W[1], orb: 'drvarnica' });
    box(4.9, 0.26, 3.7, 34.0, TOWN_Y + 3.20, 19.5, { tag: 'drvarnica', col: SNOW[0], bleed: SNOW[1], orb: 'drvarnica' });
    for (const [n, y] of [[7, 0.27], [6, 0.74], [5, 1.21]]) for (let i = 0; i < n; i++) A(CYL, 34 + (i - (n - 1) / 2) * 0.55, TOWN_Y + y, 19.4 + 0.06 * Math.sin(i * 7 + y * 9), { tag: 'drvarnica', col: (i + n) % 3 ? WOOD_L[0] : '#b08555', bleed: WOOD_L[1] }, 0, Math.PI / 2, 0, [0.275, 2.3, 0.275]);
  });
  b.object(() => {
    A(CYL12, 25.5, TOWN_Y + 0.20, 13.0, { tag: 'sac', col: '#e65a24', bleed: '#a82c12', hull: true }, 0, 0, 0, [0.85, 0.34, 0.85]);
    A(HEMI, 25.5, TOWN_Y + 0.36, 13.0, { tag: 'sac', col: '#34383e', bleed: '#1c1f24', hull: true, orb: 'sac' }, 0, 0, 0, [0.76, 0.56, 0.76]);
    A(CYL, 25.5, TOWN_Y + 0.96, 13.0, { tag: 'sac', col: '#34383e', bleed: '#1c1f24' }, 0, 0, Math.PI / 2, [0.06, 0.36, 0.06]);
  });

  // Tablecloth & 5 Bosnian dishes
  b.object(() => {
    for (const [dx, dz] of [[-2.0, -0.6], [2.0, -0.6], [-2.0, 0.6], [2.0, 0.6]]) {
      box(0.16, 0.82, 0.16, 26.0 + dx, TOWN_Y + 0.41, 8.0 + dz, { tag: 'stolnjak', col: WOOD[0], bleed: WOOD[1] });
    }
    box(4.8, 0.16, 1.75, 26.0, TOWN_Y + 0.84, 8.0, { tag: 'stolnjak', col: '#f7f2e6', bleed: '#dcd4c0', hull: true, orb: 'stolnjak' });
    box(4.84, 0.12, 1.78, 26.0, TOWN_Y + 0.72, 8.0, { tag: 'stolnjak', col: '#c43a2e', bleed: '#8f241a', solid: false });
  });
  A(HEMI, 24.2, TOWN_Y + 0.92, 8.0, { tag: 'pogaca', col: '#d99842', bleed: '#a66b22', hull: true, orb: 'pogaca' }, 0, 0, 0, [0.46, 0.28, 0.46]);
  b.object(() => {
    A(CYL12, 25.4, TOWN_Y + 0.96, 8.0, { tag: 'ustipak', col: '#f2ece0', bleed: '#cfc6b6' }, 0, 0, 0, [0.42, 0.08, 0.42]);
    for (const [dx, dy, dz] of [[-0.14, 0.10, -0.08], [0.14, 0.10, -0.06], [0, 0.10, 0.14], [0, 0.24, 0]]) {
      A(SPHERE, 25.4 + dx, TOWN_Y + 0.96 + dy, 8.0 + dz, { tag: 'ustipak', col: '#e8a83c', bleed: '#b87a1c', hull: true, orb: 'ustipak' }, 0, 0, 0, [0.18, 0.12, 0.16]);
    }
  });
  b.object(() => {
    A(CYL12, 26.6, TOWN_Y + 1.12, 8.0, { tag: 'corba', col: '#9e4426', bleed: '#6e2812', hull: true, orb: 'corba' }, 0, 0, 0, [0.38, 0.40, 0.38]);
    A(CYL12, 26.6, TOWN_Y + 1.32, 8.0, { tag: 'corba', col: '#e2a238', bleed: '#b5781c' }, 0, 0, 0, [0.32, 0.05, 0.32]);
  });
  b.object(() => {
    // (it lies before the pot: in the soup nothing but its handle was to be seen)
    A(HEMI, 26.9, TOWN_Y + 1.07, 7.46, { tag: 'kutlaca', col: WOOD_L[0], bleed: WOOD_L[1], hull: true, orb: 'kutlaca' }, 0, Math.PI, 0, [0.2, 0.15, 0.2]);
    A(CYL12, 26.9, TOWN_Y + 1.072, 7.46, { tag: 'kutlaca', col: '#94561e', bleed: '#6e3e14', solid: false }, 0, 0, 0, [0.165, 0.012, 0.165]);
    A(CYL, 27.38, TOWN_Y + 1.02, 7.4, { tag: 'kutlaca', col: WOOD_L[0], bleed: WOOD_L[1], hull: true }, 0.12, 0, Math.PI / 2 - 0.14, [0.036, 0.66, 0.036]);
  });
  b.object(() => {
    A(CYL12, 27.85, TOWN_Y + 1.06, 8.0, { tag: 'slanik', col: WOOD[0], bleed: WOOD[1], hull: true, orb: 'slanik' }, 0, 0, 0, [0.20, 0.28, 0.20]);
    A(CONE8, 27.85, TOWN_Y + 1.24, 8.0, { tag: 'slanik', col: '#ffffff', bleed: '#dae6f0', hull: true }, 0, 0, 0, [0.17, 0.14, 0.17]);
  });

  // ==================== 7. ZONE 5: WINTER VILLAGE, SNOW FUN & WIND RIDGE (10 ORBS) ====================
  b.object(() => {
    box(7.8, 3.6, 5.8, -46.0, TOWN_Y + 1.8, 42.0, { tag: 'stala', col: '#8e4030', bleed: '#64261a', pat: PAT.blocks, ps: 0.7, orb: 'stala' });
    A(hipRoofGeo(8.8, 6.8, 3.0), -46.0, TOWN_Y + 3.6, 42.0, { tag: 'stala', col: ROOF_W[0], bleed: ROOF_W[1], pat: PAT.roof });
    A(hipRoofGeo(8.0, 6.1, 2.75), -46.0, TOWN_Y + 4.02, 42.0, { tag: 'stala', col: SNOW[0], bleed: SNOW[1] });
    for (const s of [-1, 1]) {      // (a gate of two leaves with a cross on each, a window to each side of it)
      box(1.16, 2.4, 0.16, -46.0 + s * 0.6, TOWN_Y + 1.2, 39.04, { tag: 'stala', col: WOOD[0], bleed: WOOD[1], wall: true });
      for (const r of [-1, 1]) box(0.14, 2.35, 0.06, -46.0 + s * 0.6, TOWN_Y + 1.2, 38.92, { tag: 'stala', col: '#efe6d2', bleed: '#c9bd9f', solid: false }, 0, 0, r * 0.42);
      box(1.1, 1.0, 0.1, -46.0 + s * 2.55, TOWN_Y + 1.85, 39.05, { tag: 'stala', col: '#efe6d2', bleed: '#c9bd9f', solid: false }); box(0.84, 0.74, 0.12, -46.0 + s * 2.55, TOWN_Y + 1.85, 39.03, { tag: 'stala', col: '#3a4a58', bleed: '#222e38', solid: false });
    }
    box(2.7, 0.16, 0.24, -46.0, TOWN_Y + 2.5, 39.0, { tag: 'stala', col: '#efe6d2', bleed: '#c9bd9f', solid: false });
    for (const [x, z, a] of [[-43.1, 38.1, 0.3], [-42.5, 37.2, 1.2]]) A(CYL12, x, TOWN_Y + 0.5, z, { tag: 'props', col: '#dcb85a', bleed: '#a8842e', edge: 45 }, a, 0, Math.PI / 2, [0.52, 0.9, 0.52]);
  });
  b.object(() => {
    const turn = (way) => new THREE.LatheGeometry(way.map(([r, y]) => new THREE.Vector2(r, y)), 14);
    A(turn([[1.75, 0], [2.05, 0.5], [2.2, 1.2], [2.0, 2.0], [1.4, 2.85], [0.6, 3.45], [0.02, 3.6]]), -36.0, TOWN_Y, 42.0, { tag: 'stog', col: '#dfb654', bleed: '#a87f24', edge: 60, hatch: 0.6, orb: 'stog' });
    A(turn([[1.96, 1.86], [2.06, 2.06], [1.86, 2.4], [1.44, 2.96], [0.64, 3.58], [0.02, 3.74]]), -36.0, TOWN_Y, 42.0, { tag: 'stog', col: SNOW[0], bleed: SNOW[1], edge: 60, hatch: 0.2, orb: 'stog' });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 0.35 + (i % 5) * 0.32; A(TUFT, -36.0 + Math.cos(a) * 1.98, TOWN_Y + y, 42.0 + Math.sin(a) * 1.98, { tag: 'stog', col: '#e8c56a', bleed: '#a87f24', ink: false, solid: false }, a, Math.PI * 0.8, 0, 0.6); }
    A(CYL, -36.0, TOWN_Y + 3.9, 42.0, { tag: 'stog', col: WOOD[0], bleed: WOOD[1] }, 0, 0, 0, [0.08, 1.2, 0.08]);
  });
  b.object(() => {
    A(SPHERE, 22.0, TOWN_Y + 0.65, 32.0, { tag: 'snjegovic', col: '#ffffff', bleed: '#cde0f2', hull: true }, 0, 0, 0, [0.76, 0.72, 0.76]);
    A(SPHERE, 22.0, TOWN_Y + 1.58, 32.0, { tag: 'snjegovic', col: '#ffffff', bleed: '#cde0f2', hull: true, orb: 'snjegovic' }, 0, 0, 0, [0.56, 0.54, 0.56]);
    A(SPHERE, 22.0, TOWN_Y + 2.30, 32.0, { tag: 'snjegovic', col: '#ffffff', bleed: '#cde0f2', hull: true }, 0, 0, 0, [0.38, 0.38, 0.38]);
    A(CONE8, 22.0, TOWN_Y + 2.30, 31.52, { tag: 'snjegovic', col: '#e86820', bleed: '#b84610', hull: true }, 0, -Math.PI / 2, 0, [0.08, 0.36, 0.08]);
    A(CYL12, 22.0, TOWN_Y + 1.98, 32.0, { tag: 'snjegovic', col: '#c8342c', bleed: '#8f1e18' }, 0, 0, 0, [0.42, 0.16, 0.42]);
    box(0.17, 0.62, 0.08, 22.26, TOWN_Y + 1.72, 31.52, { tag: 'snjegovic', col: '#c8342c', bleed: '#8f1e18', solid: false }, -0.3, 0.1, 0.12);      // (the end of his scarf, coal for his eyes, his mouth and his buttons, a pot on his head)
    for (const [x, y, z, r] of [[-0.14, 2.4, 0.345, 0.045], [0.14, 2.4, 0.345, 0.045], [0, 1.78, 0.53, 0.05], [0, 1.52, 0.56, 0.05], [0, 1.26, 0.49, 0.05], [-0.13, 2.17, 0.35, 0.026], [-0.07, 2.13, 0.355, 0.026], [0, 2.115, 0.36, 0.026], [0.07, 2.13, 0.355, 0.026], [0.13, 2.17, 0.35, 0.026]]) A(EYE, 22.0 + x, TOWN_Y + y, 32.0 - z, { tag: 'snjegovic', col: '#26221e', bleed: '#100e0c', ink: false, solid: false }, 0, 0, 0, r);
    A(CYL12, 22.0, TOWN_Y + 2.78, 32.0, { tag: 'snjegovic', col: '#3d5f8a', bleed: '#23405f' }, 0, 0, 0.1, [0.3, 0.34, 0.3]); A(CYL12, 21.985, TOWN_Y + 2.95, 32.0, { tag: 'snjegovic', col: '#56799f', bleed: '#23405f', solid: false }, 0, 0, 0.1, [0.34, 0.05, 0.34]);
    for (const s of [-1, 1]) A(CYL, 22.0 + s * 0.75, TOWN_Y + 1.65, 32.0, { tag: 'snjegovic', col: WOOD[0], bleed: WOOD[1] }, 0, 0, s * 0.9, [0.04, 0.85, 0.04]);
  });
  b.object(() => {
    const ice = { tag: 'iglu', col: '#eef6ff', bleed: '#a9cbec', edge: 8, hatch: 0.2, orb: 'iglu' }, vault = (r, L) => facets(sheet([0, 1].map((i) => Array.from({ length: 9 }, (_, j) => { const a = j / 8 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r, -i * L]; }))));
    A(facets(new THREE.SphereGeometry(1, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2)), 32.0, TOWN_Y - 0.05, 34.0, ice, 0, 0, 0, [2.7, 2.45, 2.7]);
    A(vault(1.02, 0.95), 32.0, TOWN_Y - 0.05, 31.9, ice); A(vault(1.0, 0.95), 32.0, TOWN_Y - 0.05, 30.95, { ...ice, col: '#e0edf9' });
    const mouth = new THREE.Shape(); mouth.absarc(0, 0, 1.0, 0, Math.PI, false); mouth.lineTo(-0.7, 0); mouth.absarc(0, 0, 0.7, Math.PI, 0, true); mouth.closePath();      // (an arch, open below)
    A(new THREE.CircleGeometry(0.99, 16, 0, Math.PI).rotateY(Math.PI), 32.0, TOWN_Y - 0.03, 30.4, { tag: 'iglu', col: '#223446', bleed: '#12202c', ink: false, wall: true, orb: 'iglu' });
    A(new THREE.ExtrudeGeometry(mouth, { depth: 0.24, bevelEnabled: false, curveSegments: 8 }), 32.0, TOWN_Y - 0.04, 29.9, { ...ice, edge: 40 });
  });
  b.object(() => {
    const M = mat4(26.0, TOWN_Y, 38.0, 2.5), R1 = { tag: 'sanjke', col: '#c43628', bleed: '#8f2018', edge: 50, orb: 'sanjke' }, W = { tag: 'sanjke', col: WOOD_L[0], bleed: WOOD_L[1], orb: 'sanjke' };
    for (const s of [-1, 1]) {
      on(M, loft([[0.07, -1.05, 0.04, 0.05], [0.06, -0.4, 0.04, 0.05], [0.06, 0.5, 0.04, 0.05], [0.1, 0.86, 0.04, 0.05], [0.24, 1.12, 0.04, 0.05], [0.44, 1.22, 0.04, 0.045], [0.6, 1.14, 0.04, 0.035]], 6), R1, s * 0.4);
      for (const z of [-0.7, 0.45]) on(M, BOX, R1, s * 0.4, 0.28, z, [0.07, 0.42, 0.08]);
    }
    for (const z of [-0.7, 0.45]) on(M, BOX, W, 0, 0.47, z, [0.92, 0.07, 0.09]); for (const x of [-0.36, -0.12, 0.12, 0.36]) on(M, BOX, W, x, 0.535, -0.1, [0.19, 0.055, 1.75]);
    on(M, CYL, { ...R1, wall: true }, 0, 0.56, 1.16, [0.03, 0.86, 0.03], 0, 0, Math.PI / 2); on(M, loft([[0.55, 1.18, 0.018, 0.018, -0.3], [0.2, 1.5, 0.018, 0.018, -0.1], [0.05, 1.85, 0.018, 0.018, 0.12], [0.04, 2.2, 0.018, 0.018, 0.3], [0.04, 2.45, 0.018, 0.018, 0.1]], 5), { tag: 'sanjke', col: '#efe2c0', bleed: '#c0ac7e', edge: 80, hull: true, solid: false });
  });
  b.object(() => {
    box(0.24, 1.85, 0.24, 39.2, TOWN_Y + 0.92, 28.5, { tag: 'krplje', col: WOOD[0], bleed: WOOD[1] });
    const FRAME = mergeGeometries([new THREE.TorusGeometry(0.3, 0.032, 5, 22).scale(0.84, 1.75, 1), moved(BOX, 0, 0.26, 0, [0.44, 0.055, 0.04]), moved(BOX, 0, -0.2, 0, [0.46, 0.055, 0.04]), moved(BOX, 0, -0.61, 0, [0.075, 0.24, 0.045])]);
    const NET = mergeGeometries([...[-2, -1, 0, 1, 2].map((i) => moved(BOX, i * 0.085, 0, 0, [0.011, 1.02 * Math.sqrt(1 - (i * 0.085 / 0.26) ** 2), 0.011])), ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => moved(BOX, 0, i * 0.085, 0, [0.49 * Math.sqrt(1 - (i * 0.085 / 0.54) ** 2), 0.011, 0.011]))]);
    for (const s of [-1, 1]) {
      const M = mat4(39.2 + s * 0.29, TOWN_Y + 0.72, 28.12, 0, 0.17, s * 0.1);
      on(M, FRAME, { tag: 'krplje', col: '#c08a4a', bleed: '#865a28', edge: 80, wall: true, orb: 'krplje' }); on(M, NET, { tag: 'krplje', col: '#efe2c0', bleed: '#c0ac7e', ink: false, solid: false });
      on(M, BOX, { tag: 'krplje', col: '#8c3a2a', bleed: '#5e2418', solid: false }, 0, 0.03, -0.03, [0.44, 0.1, 0.07]);      // (the strap for the boot)
    }
    box(0.9, 0.07, 0.1, 39.2, TOWN_Y + 1.3, 28.36, { tag: 'krplje', col: WOOD[0], bleed: WOOD[1], wall: true });
  });
  b.object(() => {
    box(1.15, 0.12, 0.8, 36.8, TOWN_Y + 0.66, 28.0, { tag: 'subara', col: '#d9b98a', bleed: '#ab8450', orb: 'subara' }, 0.15); for (const s of [-1, 1]) box(0.12, 0.62, 0.7, 36.8 + s * 0.42, TOWN_Y + 0.3, 28.0 - s * 0.063, { tag: 'subara', col: '#c9a570', bleed: '#94703e' }, 0.15);      // (it lies on a stool)
    A(new THREE.LatheGeometry([[0.33, 0], [0.38, 0.05], [0.4, 0.2], [0.385, 0.36], [0.3, 0.47], [0.02, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)), 14), 36.8, TOWN_Y + 0.72, 28.0, { tag: 'subara', col: '#4a3a30', bleed: '#231913', hatch: 0.9, edge: 60, orb: 'subara' });
    A(CYL12, 36.8, TOWN_Y + 0.785, 28.0, { tag: 'subara', col: '#7d6655', bleed: '#4b392c', ink: false, hull: true, solid: false }, 0, 0, 0, [0.42, 0.13, 0.42]);
    for (let i = 0; i < 44; i++) { const a = i * 2.4, q = (i % 11) / 10, r = 0.4 - 0.13 * q ** 3; A(EAR, 36.8 + Math.cos(a) * r, TOWN_Y + 0.8 + q * 0.36, 28.0 + Math.sin(a) * r, { tag: 'subara', col: i % 3 ? '#4a3a30' : '#6e584a', bleed: '#231913', ink: false, solid: false }, -a, 0, -0.9 - q * 0.3, [0.035, 0.13, 0.035]); }      // (the fur)
  });

  // Highland ridge Wind Turbine ('vjetrenjaca') + animated 3-blade rotor ('elisa')
  b.object(() => {
    A(CYL12, -44.0, 23.0, -52.0, { tag: 'vjetrenjaca', col: '#c9d5e2', bleed: '#8a9fb6', hull: true, orb: 'vjetrenjaca' }, 0, 0, 0, [0.95, 17.5, 0.95]);
    box(2.2, 1.8, 3.6, -44.0, 31.8, -51.6, { tag: 'vjetrenjaca', col: '#b9c8d8', bleed: '#7d93ab', hull: true });
  });
  const elisaWheel = new THREE.Group();
  elisaWheel.position.set(-44.0, 31.8, -49.6);
  scene.add(elisaWheel);
  dynMesh(SPHERE, 'elisa', '#d43a2e', '#982218', elisaWheel, 0, 0, 0, [0.9, 0.9, 1.2]);
  for (let i = 0; i < 3; i++) {
    const bladeG = new THREE.Group();
    bladeG.rotation.z = (i / 3) * Math.PI * 2;
    elisaWheel.add(bladeG);
    dynMesh(BOX, 'elisa', '#ffffff', '#cfe0ee', bladeG, 0, 4.4, 0.25, [0.68, 8.2, 0.16]);
    dynMesh(BOX, 'elisa', '#d43a2e', '#982218', bladeG, 0, 8.0, 0.26, [0.56, 1.4, 0.18]);
  }

  b.block(CYL12, mat4(-44.0, 31.8, -49.35, 0, Math.PI / 2, 0, [8.7, 0.3, 8.7]), { wall: true, tag: 'elisa', orb: 'elisa' });      // (nobody flies through the rotor)

  // Rolling snow-draped hillock ('brijeg') cleanly east of snow-play village
  b.object(() => {
    A(HEMI, 58.0, TOWN_Y - 0.5, 28.0, { tag: 'brijeg', col: '#edf5fc', bleed: '#c2d8ee', hull: true, orb: 'brijeg' }, 0, 0, 0, [11.0, 5.8, 10.0]);
    box(0.5, 0.09, 2.0, 57.9, TOWN_Y + 5.78, 28.0, { tag: 'brijeg', col: WOOD[0], bleed: WOOD[1], orb: 'brijeg' }); box(0.08, 0.42, 2.0, 58.2, TOWN_Y + 6.18, 28.0, { tag: 'brijeg', col: WOOD[0], bleed: WOOD[1], wall: true }, 0, 0, -0.12);
    for (const s of [-1, 1]) { box(0.4, 0.62, 0.1, 57.9, TOWN_Y + 5.48, 28.0 + s * 0.8, { tag: 'brijeg', col: WOOD[0], bleed: WOOD[1] }); box(0.08, 0.7, 0.1, 58.17, TOWN_Y + 5.98, 28.0 + s * 0.8, { tag: 'brijeg', col: WOOD[0], bleed: WOOD[1], wall: true }, 0, 0, -0.12); }
  });

  // ==================== 8. ZONE 6: ALPINE CONIFERS, WILDLIFE & EXPLORERS (10 ORBS) ====================
  b.object(() => {
    for (let i = 0; i < 17; i++) { const a = i * 2.4, r = Math.sqrt(i) * 0.27, h = 1.55 - r * 0.62; A(CONE8, 38.0 + Math.cos(a) * r, TOWN_Y + h * 0.42, 2.0 + Math.sin(a) * r, { tag: 'kleka', col: i % 3 ? '#2f6046' : '#417a58', bleed: '#1b402c', ink: false, hull: true, sway: 0.05, orb: 'kleka' }, a, Math.sin(a) * r * 0.36, -Math.cos(a) * r * 0.36, [0.36, h, 0.36]); }
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.4 + (i % 6) * 0.125, y = 0.98 - (r - 0.4) * 0.86; A(EYE, 38.0 + Math.cos(a) * r, TOWN_Y + y, 2.0 + Math.sin(a) * r, { tag: 'kleka', col: '#4a6cb4', bleed: '#26406e', ink: false, hull: true, solid: false }, 0, 0, 0, 0.075); }
  });
  b.object(() => {
    A(CYL, 44.0, TOWN_Y + 2.8, -6.0, { tag: 'aris', col: WOOD[0], bleed: WOOD[1] }, 0, 0, 0, [0.28, 5.6, 0.28]);
    for (let i = 0; i < 4; i++) {
      A(CONE8, 44.0, TOWN_Y + 3.2 + i * 1.45, -6.0, { tag: 'aris', col: '#cf8e34', bleed: '#9a621a', hull: true, sway: 0.12, orb: 'aris' }, 0, 0, 0, [2.2 - i * 0.38, 2.1, 2.2 - i * 0.38]);
    }
  });
  A(beast('boar'), 46, TOWN_Y, 10, { tag: 'vepar', orb: 'vepar', hull: true }, -0.8, 0, 0, 1.25);
  A(beast('roe', { buck: true }), 39, TOWN_Y, -14, { tag: 'srndac', orb: 'srndac', hull: true }, -0.5, 0, 0, 1.2);
  b.object(() => {      // the capercaillie, his tail spread like a fan
    A(CYL, 48.0, TOWN_Y + 0.24, -15.5, { tag: 'tetrijeb', col: WOOD[0], bleed: WOOD[1] }, 0.3, Math.PI / 2, 0, [0.24, 2.2, 0.24]);
    A(beast('grouse'), 48, TOWN_Y + 0.47, -15.5, { tag: 'tetrijeb', orb: 'tetrijeb', hull: true }, -0.5, 0, 0, 1.3);
  });
  b.object(() => {
    box(0.24, 1.45, 0.24, 19.5, TOWN_Y + 0.72, 14.0, { tag: 'zeba', col: WOOD[0], bleed: WOOD[1] });
    A(beast('sparrow', { zeba: true }), 19.5, TOWN_Y + 1.445, 14, { tag: 'zeba', orb: 'zeba', hull: true }, -0.5, 0, 0, 1.7);
  });
  b.object(() => {
    for (const [x, y, z, r, a] of [[0, 0.34, 0, 0.62, 0.4], [0.05, 0.86, 0.03, 0.46, 1.9]]) A(STONE, 18.2 + x, TOWN_Y + y, -14.2 + z, { tag: 'cavka', col: STONE_K[0], bleed: STONE_K[1], hull: true }, a, 0, 0, [r * 1.15, r * 0.85, r]);
    A(SPHERE, 18.24, TOWN_Y + 1.18, -14.18, { tag: 'cavka', col: SNOW[0], bleed: SNOW[1], edge: 60 }, 0, 0, 0, [0.36, 0.09, 0.32]);
    A(beast('crow', { cavka: true }), 18.24, TOWN_Y + 1.26, -14.18, { tag: 'cavka', orb: 'cavka', hull: true }, 0.5, 0, 0, 1.5);
  });
  b.object(() => {
    const S = { tag: 'jazbina', col: STONE_D[0], bleed: STONE_D[1], edge: 60, hull: true, orb: 'jazbina' }, dome = mountain(3.1, 0, 20, 7);
    A(dome, 50.0, TOWN_Y - 0.05, 2.0, S, 0.4, 0, 0, [2.9, 2.2, 2.7]); A(dome, 50.1, TOWN_Y + 0.42, 2.0, { tag: 'jazbina', col: SNOW[0], bleed: SNOW[1], edge: 60, orb: 'jazbina' }, 0.4, 0, 0, [2.5, 1.98, 2.35]);
    const hole = new THREE.Shape(); hole.moveTo(-0.78, 0); hole.bezierCurveTo(-0.84, 0.8, -0.45, 1.2, 0, 1.2); hole.bezierCurveTo(0.45, 1.2, 0.84, 0.8, 0.78, 0);
    A(new THREE.ExtrudeGeometry(hole, { depth: 1.1, bevelEnabled: false, curveSegments: 8 }).rotateY(-Math.PI / 2), 47.72, TOWN_Y, 2.0, { tag: 'jazbina', col: '#1c1714', bleed: '#0c0a08', wall: true, orb: 'jazbina' });      // (the dark way in, stones all round it)
    for (const [z, y, r] of [[-1.0, 0.3, 0.42], [-0.92, 0.88, 0.36], [-0.5, 1.28, 0.34], [0.06, 1.42, 0.36], [0.58, 1.24, 0.35], [0.98, 0.82, 0.37], [1.06, 0.26, 0.4]]) A(STONE, 46.72 + y * 0.14, TOWN_Y + y, 2.0 + z, { ...S, col: z > 0 ? STONE_D[0] : '#b7b1a5', ink: false }, z * 3, y, 0, [r * 0.95, r * 0.9, r * 1.05]);
    for (let i = 0; i < 7; i++) A(new THREE.CircleGeometry(0.09, 8).rotateX(-Math.PI / 2), 46.2 - i * 0.42, TOWN_Y + 0.05, 2.0 + (i % 2 ? 0.13 : -0.13) + i * 0.05, { tag: 'jazbina', col: '#8fa8c2', bleed: '#6b87a6', ink: false, solid: false });      // (somebody has gone out)
  });
  people.push({ kind: 'livHiker', x: 32.0, y: TOWN_Y + 0.04, z: -14.5, ry: -0.4, tag: 'planinar' });
  people.push({ kind: 'livHunter', x: 45.0, y: TOWN_Y + 0.04, z: -14.5, ry: -0.9, tag: 'lovac' });

  // ==================== 9. ZONE 7: VULTURE, MOUNT CINCAR & KULA VEIS FORTRESS (5 ORBS, STAGE 2) ====================
  const vulture = new THREE.Group();
  vulture.position.set(-16.0, 23.5, -23.0);      // (on the snow, not in it)
  vulture.rotation.y = 0.4;
  scene.add(vulture);
  moving('vulture', {}, 'sup', vulture, 1.6);
  b.block(BOX, mat4(-16.0, 24.25, -22.95, 0, 0.4, 0, [4.1, 1.7, 1.1]), { wall: true, tag: 'sup' });      // (nobody stands in its wings)

  b.object(() => {
    for (const [x, s, h] of [[-21, 2.4, 33], [21, 5.2, 31]]) {
      land(mountain(s, 0, 28, 8), x, -2.5, -77, { tag: 'sedlo', col: '#eef5fc', bleed: '#a8c4e2', hatch: 0.3, hull: true, orb: 'sedlo' }, 0, [30, h, 23]);
      land(mountain(s, 0.1, 28, 8), x, -2.5, -77, { tag: 'sedlo', col: '#a3a8b0', bleed: '#6c7682', hatch: 0.5, ink: false }, 0, [30, h, 23]);
    }
    A(band([[3, -52], [-1.5, -58], [2, -64], [-0.5, -70], [0, -77], [1, -84], [-2, -92], [1, -100]], 1.3, (x, z) => Math.max(...[[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].map(([a, c]) => topAt(x + a, z + c, -2))) + 0.16, 9), 0, 0, 0, { tag: 'sedlo', col: '#c5cfda', bleed: '#93a6bb', edge: 70, hull: false, solid: false });      // (the way over the pass, with poles to find it by in the snow)
    for (const [x, z] of [[4.6, -53], [-3.4, -60], [1.6, -67.5], [-2.0, -73], [2.0, -80]]) { const y = topAt(x, z, -2); A(CYL, x, y + 1.0, z, { tag: 'sedlo', col: '#d8452e', bleed: '#9a2716', wall: true }, 0, 0, 0, [0.09, 2.4, 0.09]); A(CYL, x, y + 1.75, z, { tag: 'sedlo', col: '#f6f1e4', bleed: '#cfc6b0', ink: false, solid: false }, 0, 0, 0, [0.1, 0.4, 0.1]); }
  });
  b.object(() => {      // the glacier: a tongue of blue ice that comes down between the rocks, broken across into steps
    land(mountain(1.2, 0, 26, 8), -36, -2.5, -118, { tag: 'hills', col: SNOW_SH[0], bleed: '#a9c4e0', hatch: 0.25, hull: true }, 0, [38, 34, 36]); A(mountain(1.2, 0.09, 26, 8), -36, -2.5, -118, { tag: 'hills', col: '#a3a8b0', bleed: '#6c7682', hatch: 0.5, ink: false }, 0, 0, 0, [38, 34, 36]);
    const way = Array.from({ length: 23 }, (_, i) => { const u = i / 22; return [-33 + 5 * Math.sin(u * 3.4) + u * 5, -119 + u * 37, 6.5 + 5.5 * Math.sin(0.35 + u * 2.3)]; });
    const ice = (up, k, jag) => facets(sheet(way.map(([cx, z, w], i) => Array.from({ length: 11 }, (_, j) => { const u = j / 5 - 1, x = cx + u * w * k + 0.5 * Math.sin(i * 2.1 + j), Z = z + 1.1 * Math.cos(u * 1.5) + jag * 0.3 * Math.sin(j * 2.7 + i); return [x, topAt(x, Z, -2) + (up + jag * (i % 2) + 0.35 * jag * Math.sin(j * 1.9 + i * 2.3)) * (1 - u * u * 0.8) - 0.9 * Math.abs(u) ** 6, Z]; }))));
    A(ice(1.5, 1, 1.5), 0, 0, 0, { tag: 'lednik', col: '#8fd4f6', bleed: '#3f9ad6', hatch: 0.3, edge: 48, hull: false, orb: 'lednik' });
    A(ice(2.35, 0.62, 0.75), 0, 0, 0, { tag: 'lednik', col: '#e4f6ff', bleed: '#9ad2f2', hatch: 0.2, ink: false });
  });
  b.object(() => {
    for (const [x, y, z, sx, h, sz, s] of [[-17, -2.5, -140, 40, 66, 34, 0.8], [23, -2.5, -136, 36, 57, 32, 3.7], [56, -2.5, -146, 34, 42, 30, 1.9]]) {
      land(peak(s), x, y, z, { tag: 'vrhovi', col: '#f4f9ff', bleed: '#a9c6e6', hatch: 0.25, edge: 50, hull: true, orb: 'vrhovi' }, 0, [sx, h, sz]);
      A(peak(s, 0.12), x, y, z, { tag: 'vrhovi', col: '#9aa1ab', bleed: '#626c78', hatch: 0.5, ink: false }, 0, 0, 0, [sx, h, sz]);
    }
  });
  // Stage 2: Old Town Livno Kula Veis stone fortress ('utvrda')
  b.object(() => {
    box(16.0, 8.2, 13.0, 24.0, FORT_Y + 1.1, -48.0, { tag: 'utvrda', col: STONE_K[0], bleed: STONE_K[1], pat: PAT.blocks, ps: 0.65, orb: 'utvrda' });
    for (let i = -3; i <= 3; i++) {
      box(1.3, 1.1, 0.75, 24.0 + i * 2.2, FORT_Y + 5.75, -41.6, { tag: 'utvrda', col: STONE_D[0], bleed: STONE_D[1] });
      box(1.3, 1.1, 0.75, 24.0 + i * 2.2, FORT_Y + 5.75, -54.4, { tag: 'utvrda', col: STONE_D[0], bleed: STONE_D[1] });
    }
    box(5.8, 10.6, 5.8, 24.0, FORT_Y + 8.6, -48.0, { tag: 'utvrda', col: '#e2dcd0', bleed: '#b8b0a0', pat: PAT.blocks, ps: 0.65 });
    A(hipRoofGeo(6.8, 6.8, 3.2), 24.0, FORT_Y + 13.9, -48.0, { tag: 'utvrda', col: SLATE[0], bleed: SLATE[1], pat: PAT.roof });
    for (const [y, d] of [[-0.12, 1.3], [-0.42, 2.0]]) box(3.0 + d * 0.3, 0.3, d, 24.0, FORT_Y + y, -41.4 + d / 2, { tag: 'utvrda', col: STONE_D[0], bleed: STONE_D[1] });      // (the steps at the gate)
    box(2.4, 3.2, 0.45, 24.0, FORT_Y + 1.6, -41.35, { tag: 'utvrda', col: '#2c241e', bleed: '#16120e', solid: false });
    for (const dx of [-1.2, 1.2]) box(0.75, 1.1, 0.25, 24.0 + dx, FORT_Y + 11.2, -45.02, { tag: 'utvrda', col: '#242a32', solid: false });
  });

  // ==================== 10. SCENIC OLD TOWN HOUSES, SNOWY CONIFERS & PASSERSBY ====================
  for (const [hx, hz, w, d, h] of [[24, -4, 6.4, 5.2, 3.2], [44, 40, 6.8, 5.4, 3.0], [-24, 44, 6.6, 5.2, 3.0], [52, -26, 6.4, 5.2, 3.0]]) {
    box(w, 1.4, d, hx, TOWN_Y + 0.7, hz, { tag: 'town', col: STONE_K[0], bleed: STONE_K[1], pat: PAT.blocks, ps: 0.7 });
    box(w + 0.4, h, d + 0.4, hx, TOWN_Y + 1.4 + h / 2, hz, { tag: 'town', col: '#f4efe2', bleed: '#d4ccbc' });
    A(hipRoofGeo(w + 1.2, d + 1.2, 2.7), hx, TOWN_Y + 1.4 + h, hz, { tag: 'town', col: ROOF_W[0], bleed: ROOF_W[1], pat: PAT.roof });
    A(hipRoofGeo((w + 1.2) * 0.8, (d + 1.2) * 0.8, 2.22), hx, TOWN_Y + 1.4 + h + 0.66, hz, { tag: 'town', col: SNOW[0], bleed: SNOW[1] }); box(0.7, 1.7, 0.7, hx + w * 0.24, TOWN_Y + 1.4 + h + 1.5, hz - d * 0.12, { tag: 'town', col: STONE_K[0], bleed: STONE_K[1] }); box(0.86, 0.16, 0.86, hx + w * 0.24, TOWN_Y + 1.4 + h + 2.4, hz - d * 0.12, { tag: 'town', col: SNOW[0], bleed: SNOW[1], solid: false });
    box(0.95, 1.15, 0.18, hx - w * 0.24, TOWN_Y + 2.9, hz + d / 2 + 0.24, { tag: 'town', col: '#f2c45a', solid: false });
    box(0.95, 1.15, 0.18, hx + w * 0.24, TOWN_Y + 2.9, hz + d / 2 + 0.24, { tag: 'town', col: '#f2c45a', solid: false });
    box(0.92, 1.38, 0.18, hx, TOWN_Y + 0.7, hz + d / 2 + 0.08, { tag: 'town', col: WOOD[0], solid: false });
  }
  for (const [tx, tz, s] of [[-54, 10, 1.15], [-56, 26, 1.2], [-22, 36, 1.1], [16.8, 40, 1.05], [54, 16, 1.2], [54, -10, 1.25], [10, -46, 0.95], [38, -52, 1.0], [-34, -48, 1.1], [-54, -50, 1.1], [-27, -58, 0.95], [-60, -44, 1.0]]) fir(tx, topAt(tx, tz) - 0.12, tz, s);
  // the woods at the edge of the valley and on the lower slopes
  for (let i = 0; i < 46; i++) {
    const s = i % 2 ? 1 : -1, x = s * rr(66, 104), z = rr(-34, 96); if (s > 0 && x < 72 && Math.abs(z - 28) < 14) continue;
    const y = topAt(x, z); if (y < 20) fir(x, y - 0.25, z, rr(0.95, 1.75), true);
  }
  for (const [lx, lz] of [[-14.5, 4.0], [14.5, 4.0], [-14.5, 8.0], [14.5, 8.0]]) {
    A(CYL, lx, TOWN_Y + 1.3, lz, { tag: 'props', col: '#343a40', bleed: '#1c2024' }, 0, 0, 0, [0.09, 2.6, 0.09]);
    A(SPHERE, lx, TOWN_Y + 2.72, lz, { tag: 'props', col: '#ffe294', bleed: '#d8a638', hull: true }, 0, 0, 0, [0.22, 0.24, 0.22]);
  }
  people.push({ kind: 'walk', x: -8, y: BRIDGE_Y + 0.56, z: 6.0, to: [8, 6.0], tag: 'passerby', woman: true, beanie: true });
  people.push({ kind: 'chat', x: 22.8, y: TOWN_Y + 0.04, z: 10.6, ry: 0.8, tag: 'passerby', beanie: true });
  people.push({ kind: 'chat', x: 24.0, y: TOWN_Y + 0.04, z: 11.2, ry: -2.2, tag: 'passerby', woman: true, beanie: true });

  // What a word's picture needs to be known at a glance (built last, so that little above moves by its hair's breadth)
  // More dripstones behind the first row, the uneven lip of the same stone they all grow from, and three that stand under the drops and grow upwards
  b.object(() => {
    const S = { tag: 'siga', col: '#e2c08c', bleed: '#a87a48', edge: 60, hull: true, solid: false };
    for (const [i, [x, len, w]] of [[-1.95, 0.9, 0.17], [-1.1, 1.3, 0.2], [-0.35, 0.75, 0.16], [0.3, 1.2, 0.2], [1.2, 0.8, 0.17], [1.85, 1.1, 0.19]].entries()) A(DRIP[(i + 1) % 3], x, vaultY(x) + 0.1, -17.4, { ...S, col: i % 2 ? '#c49a66' : '#d8b480' }, i, 0, 0, [w, len, w]);
    A(skin(Array.from({ length: 74 }, (_, i) => {
      const x = -2.92 + i * 0.08, k = Math.min(1, (2.96 - Math.abs(x)) / 0.3), d = 0.3 + 0.13 * Math.cos((x + 2.56) / 0.64 * Math.PI * 2) + 0.05 * Math.sin(x * 5);
      return Array.from({ length: 10 }, (_, j) => { const u = j / 9 * Math.PI * 2, v = Math.sin(u); return [x, vaultY(x) + 0.16 + v * k * (v > 0 ? 0.2 : d), -16.92 + Math.cos(u) * 0.46 * k]; });
    }), true), 0, 0, 0, { ...S, col: '#d3aa72', bleed: '#94683a' });
    for (const [i, [x, z, len, w]] of [[-2.5, -17.4, 1.25, 0.34], [-1.85, -18.1, 0.75, 0.26], [2.45, -17.6, 1.05, 0.32]].entries()) A(DRIP[i], x, 2.6, z, { ...S, col: i % 2 ? '#d8b480' : '#e2c08c' }, i, Math.PI, 0, [w, len, w]);
  });
  // It is far below zero: marks beside the short blue column, snow on the plate, icicles under it
  b.object(() => {
    box(0.17, 1.04, 0.17, 17.5, TOWN_Y + 1.86, -4.235, { tag: 'hladnoca', col: '#d3e0ec', bleed: '#9fb6cc', solid: false, jitter: 0.008 });
    for (let i = 0; i < 9; i++) box(i % 2 ? 0.07 : 0.12, 0.016, 0.02, 17.66 - (i % 2 ? 0.02 : 0), TOWN_Y + 1.46 + i * 0.105, -4.214, { tag: 'hladnoca', col: '#34424f', bleed: '#1e2830', ink: false, solid: false });
    A(SPHERE, 17.5, TOWN_Y + 2.56, -4.36, { tag: 'hladnoca', col: '#ffffff', bleed: '#bcd6ee', edge: 60 }, 0, 0, 0, [0.4, 0.13, 0.3]);
    for (const [x, len] of [[-0.23, 0.42], [-0.12, 0.24], [0.12, 0.3], [0.23, 0.5]]) A(CONE8, 17.5 + x, TOWN_Y + 1.18 - len / 2, -4.28, { tag: 'hladnoca', col: '#a8e0ff', bleed: '#64b2e6', hull: true, solid: false }, 0, Math.PI, 0, [0.05, len, 0.05]);
  });
  // The dairy: an open can full of milk, and over the door a board with a bottle of milk and a piece of cheese
  b.object(() => {
    const M = { tag: 'mljekara', solid: false }, at = (l) => new THREE.ExtrudeGeometry(new THREE.Shape(l.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.03, bevelEnabled: false });
    A(CAN[1], -45.4, TOWN_Y, -4.95, { tag: 'mljekara', col: '#c3d0dc', bleed: '#7f92a6', edge: 40, hull: true }, -0.5, 0, 0, 1.2); A(CYL12, -45.4, TOWN_Y + 1.02, -4.95, { ...M, col: '#ffffff', bleed: '#dfe6ea', ink: false }, 0, 0, 0, [0.15, 0.03, 0.15]);
    box(1.9, 0.92, 0.1, -47.0, TOWN_Y + 2.86, -6.22, { ...M, col: '#3a6e98', bleed: '#224868' });
    A(at([[-0.14, -0.36], [0.14, -0.36], [0.14, 0.05], [0.06, 0.19], [0.06, 0.3], [0.085, 0.3], [0.085, 0.37], [-0.085, 0.37], [-0.085, 0.3], [-0.06, 0.3], [-0.06, 0.19], [-0.14, 0.05]]), -47.5, TOWN_Y + 2.86, -6.165, { ...M, col: '#ffffff', bleed: '#cfdbe4', jitter: 0.008 });
    A(at([[-0.42, -0.26], [0.42, -0.26], [0.42, 0.02], [-0.42, 0.02]]), -46.62, TOWN_Y + 2.84, -6.165, { ...M, col: '#f3c93f', bleed: '#c08f1a', jitter: 0.008 }); A(at([[-0.42, 0.02], [0.42, 0.02], [0.42, 0.28]]), -46.62, TOWN_Y + 2.84, -6.165, { ...M, col: '#fbe083', bleed: '#d6a838', jitter: 0.008 });
    for (const [x, y, r] of [[-0.2, -0.13, 0.065], [0.06, -0.07, 0.045], [0.24, -0.16, 0.075], [-0.02, -0.19, 0.035]]) A(new THREE.CircleGeometry(r, 10), -46.62 + x, TOWN_Y + 2.84 + y, -6.13, { ...M, col: '#c8941e', bleed: '#94690c', ink: false });
  });
  // The staves of the tub
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, P = (r, y) => [-34.2 + Math.sin(a) * r, TOWN_Y + y, -4.2 + Math.cos(a) * r]; b.ink.push(...P(0.71, 0.02), ...P(0.808, 1.33)); b.press.push(60, 78, 0, 0); }
  // Straw all over the haystack: strokes of the pen that run down it, and wisps that stand off from it
  b.object(() => {
    const R = (y) => (y < 0.5 ? 1.75 + 0.6 * y : y < 1.2 ? 2.05 + 0.214 * (y - 0.5) : 2.2 - 0.25 * (y - 1.2)), P = (a, y, r = 0.05) => [-36.0 + Math.cos(a) * (R(y) + r), TOWN_Y + y, 42.0 + Math.sin(a) * (R(y) + r)];
    for (let i = 0; i < 170; i++) { const a = i * 3.5804, y = 0.1 + ((i * 0.75488) % 1) * 1.45, L = 0.2 + (i % 4) * 0.08; b.ink.push(...P(a, y + L), ...P(a + 0.05 * Math.sin(i * 5), y)); b.press.push(50 + (i % 3) * 14, 20, 0, 0); }
    for (let i = 0; i < 40; i++) { const a = i * 2.39996 + 0.4, y = 0.3 + (i % 7) * 0.24; A(TUFT, ...P(a, y, -0.04), { tag: 'stog', col: i % 2 ? '#f3dc94' : '#b98c34', bleed: '#a87f24', ink: false, solid: false }, Math.PI / 2 - a, 2.15, 0, 0.62 + (i % 3) * 0.12); }
  });
  // Two of the wild horses feed on the pasture
  for (const [x, z, ry, sc, col, bleed, hair] of [[-38.0, 28.4, 2.3, 1.0, '#a8683a', '#74421f', '#2c1d14'], [-35.0, 26.9, -2.2, 0.94, '#e6d8be', '#bda988', '#7c6a52']]) b.object(() => b.figure('horse', [x, TOWN_Y + 0.08, z], () => {
    const c = { body: [col, bleed], tail: [hair, '#1c1814'], mane: [hair, '#1c1814'], dark: ['#2b2622', '#171412'], hoof: ['#2b2622', '#171412'] };
    for (const [k, g] of Object.entries(horse('graze'))) A(g, x, TOWN_Y + 0.08, z, { tag: 'props', col: c[k][0], bleed: c[k][1], edge: k === 'mane' ? 80 : 74 }, ry, 0, 0, sc);
  }));

  // ==================== 11. ALL 65 ORBS, GATES & HAND-TUNED CAMERAS ====================
  // (also: what belongs to other words and takes its colour along in the picture, because without it one would not know what is seen)
  // Zone 1 (11, Stage 0: krdo)
  orbs.push({
    id: 'krdo', focus: V(-28.5, TOWN_Y + 1.3, 16.5), size: 9.0, tags: ['krdo'], shot: 'combo',
    at: V(-22.5, TOWN_Y + 2.4, 16.5), stage: 0,
    near: { p: [-22.5, TOWN_Y + 0.2, 16.5], r: 5.5 },
    view: { from: [-20, TOWN_Y + 4.4, 24], to: [-20, TOWN_Y + 4.4, 10], look: [-29, TOWN_Y + 1.2, 16.5] },
    wideView: { from: [-14, TOWN_Y + 10, 30], to: [-14, TOWN_Y + 10, 4], look: [-29, TOWN_Y + 1.3, 16.5], lookTo: [-30, TOWN_Y + 1.3, 16.5] },
  });
  orb('pastuh', [-20.0, TOWN_Y + 1.4, 8.0], 3.2, ['pastuh'], 'close', TOWN_Y + 2.6, {
    at: V(-17.0, TOWN_Y + 2.2, 8.0), near: { p: [-17.0, TOWN_Y + 0.2, 8.0], r: 4.2 },
    view: { from: [-16.2, TOWN_Y + 2.4, 11.2], to: [-16.2, TOWN_Y + 2.4, 5.2], look: [-20.0, TOWN_Y + 1.4, 8.0] },
  });
  orb('kobila', [-36.0, TOWN_Y + 1.3, 10.0], 3.0, ['kobila'], 'close', TOWN_Y + 2.5, {
    at: V(-32.5, TOWN_Y + 2.2, 10.0), near: { p: [-32.5, TOWN_Y + 0.2, 10.0], r: 4.2 },
    view: { from: [-32.0, TOWN_Y + 2.4, 13.0], to: [-32.0, TOWN_Y + 2.4, 7.0], look: [-36.0, TOWN_Y + 1.3, 10.0] },
  });
  orb('zdrijebe', [-34.0, TOWN_Y + 0.9, 12.2], 2.2, ['zdrijebe'], 'close', TOWN_Y + 1.8, {
    requires: ['kobila'], near: { p: [-31.5, TOWN_Y + 0.2, 12.2], r: 3.8 },
    shot: 'wide', wideView: { from: [-35.4, TOWN_Y + 2.1, 18.9], to: [-34.2, TOWN_Y + 2.0, 18.9], look: [-34.5, TOWN_Y + 1.0, 11.4], lookTo: [-34.5, TOWN_Y + 1.0, 11.4] },      // (beside its mother: one sees how small it is)
  });
  orb('griva', [-19.72, TOWN_Y + 2.0, 8.68], 1.3, ['griva'], 'close', TOWN_Y + 2.6, {
    requires: ['pastuh'], near: { p: [-17.4, TOWN_Y + 0.2, 8.68], r: 3.8 },
    view: { from: [-17.6, TOWN_Y + 2.4, 10.2], to: [-17.6, TOWN_Y + 2.4, 7.2], look: [-19.72, TOWN_Y + 2.0, 8.68] },
  });
  orb('kopito', [-19.52, TOWN_Y + 0.2, 9.05], 1.4, ['kopito'], 'close', TOWN_Y + 1.1, {
    requires: ['pastuh'], near: { p: [-17.4, TOWN_Y + 0.2, 9.05], r: 3.8 },
    view: { from: [-17.2, TOWN_Y + 1.4, 11.2], to: [-17.2, TOWN_Y + 1.4, 7.8], look: [-19.52, TOWN_Y + 0.2, 9.05] },
  });
  orb('galop', [-26.5, TOWN_Y + 1.3, 26.0], 4.5, ['galop'], 'close', TOWN_Y + 2.6, {
    at: V(-23.0, TOWN_Y + 2.2, 26.0), near: { p: [-23.0, TOWN_Y + 0.2, 26.0], r: 4.5 },
    view: { from: [-23.0, TOWN_Y + 2.6, 30.6], to: [-27.8, TOWN_Y + 2.0, 31.0], look: [-26.4, TOWN_Y + 1.3, 26.0] },
  });
  orb('visoravan', [-48.0, TOWN_Y + 3.6, 23.0], 11.0, ['visoravan'], 'combo', TOWN_Y + 6.4, {
    at: V(-46.0, TOWN_Y + 6.6, 23.0), near: { p: [-46.0, TOWN_Y + 4.8, 23.0], r: 5.3 },
    view: { from: [-30.5, TOWN_Y + 6.8, 36.6], to: [-28.6, TOWN_Y + 6.6, 33.4], look: [-49.6, TOWN_Y + 2.2, 23.2] },
    wideView: { from: [-24, TOWN_Y + 13, 38], to: [-24, TOWN_Y + 13, 10], look: [-49, TOWN_Y + 2.4, 23.0], lookTo: [-49, TOWN_Y + 2.4, 23.0] },
  });
  orb('pasnjak', [-36.0, TOWN_Y + 0.4, 29.0], 6.5, ['pasnjak'], 'close', TOWN_Y + 1.8, {
    also: ['props'], near: { p: [-31.8, TOWN_Y + 0.2, 28.6], r: 4.8 },
    view: { from: [-29.6, TOWN_Y + 3.0, 34.6], to: [-31.2, TOWN_Y + 3.0, 35.6], look: [-36.8, TOWN_Y + 1.4, 27.6] },
  });
  orb('pojilo', [-23.5, TOWN_Y + 0.8, 20.0], 2.8, ['pojilo'], 'close', TOWN_Y + 1.8, {
    near: { p: [-23.5, TOWN_Y + 0.2, 23.0], r: 4.0 },
    view: { from: [-21.0, TOWN_Y + 2.4, 23.4], to: [-26.0, TOWN_Y + 2.4, 23.4], look: [-23.5, TOWN_Y + 0.8, 20.0] },
  });
  orb('suhozid', [-18.2, TOWN_Y + 0.8, 22.5], 6.0, ['suhozid'], 'close', TOWN_Y + 1.9, {
    near: { p: [-15.2, TOWN_Y + 0.2, 22.5], r: 4.2 },
    view: { from: [-14.0, TOWN_Y + 2.8, 28.0], to: [-14.0, TOWN_Y + 2.8, 17.0], look: [-18.2, TOWN_Y + 0.8, 22.5] },
  });

  // Zone 2 (8)
  orb('vrelo', [0, 1.8, -15.5], 7.5, ['vrelo'], 'combo', 4.6, {
    also: ['spilja'], at: V(0, 3.8, -10.5), swim: { p: [0, 0, -9.0], r: 9.0 },
    view: { from: [-7.5, 5.4, -5.5], to: [7.5, 5.4, -5.5], look: [0, 1.8, -15.5] },
    wideView: { from: [-12, 10, 4], to: [12, 10, 4], look: [0, 2.4, -15.5], lookTo: [0, 2.4, -15.5] },
  });
  orb('spilja', [0, 4.2, -18.0], 8.5, ['spilja'], 'combo', 6.4, {
    at: V(0, 6.0, -11.5), swim: { p: [0, 0, -10.0], r: 9.5 },
    view: { from: [-8.5, 6.8, -5.0], to: [8.5, 6.8, -5.0], look: [0, 4.2, -18.0] },
    wideView: { from: [-14, 12, 6], to: [14, 12, 6], look: [0, 4.4, -18.0], lookTo: [0, 4.4, -18.0] },
  });
  orb('siga', [-1.7, 5.2, -15.85], 2.8, ['siga'], 'close', 6.2, {
    requires: ['spilja'], at: V(-1.7, 5.6, -12.0), swim: { p: [-1.7, 0, -11.0], r: 7.0 },
    view: { from: [-3.6, 5.7, -9.4], to: [2.2, 5.7, -9.4], look: [-0.1, 5.2, -16.2] },
  });
  orb('poledica', [10.2, 0.25, 12.5], 4.8, ['poledica'], 'close', 1.8, {
    at: V(7.5, 2.2, 12.5), swim: { p: [7.5, 0, 12.5], r: 6.5 },
    view: { from: [4.5, 3.2, 16.5], to: [4.5, 3.2, 8.5], look: [10.2, 0.25, 12.5] },
  });
  orb('inje', [-15.5, TOWN_Y + 2.2, -8.5], 3.4, ['inje'], 'close', TOWN_Y + 4.0, {
    near: { p: [-18.5, TOWN_Y + 0.2, -8.5], r: 4.5 },
    view: { from: [-19.5, TOWN_Y + 3.2, -4.8], to: [-19.5, TOWN_Y + 3.2, -12.2], look: [-15.5, TOWN_Y + 2.2, -8.5] },
  });
  orb('bura', [-22.4, TOWN_Y + 3.2, -9.8], 4.8, ['bura'], 'close', TOWN_Y + 5.2, {
    near: { p: [-22.4, TOWN_Y + 0.2, -5.0], r: 4.8 },
    view: { from: [-18.5, TOWN_Y + 4.4, -3.5], to: [-26.5, TOWN_Y + 4.4, -3.5], look: [-22.4, TOWN_Y + 3.2, -9.8] },
  });
  orb('vijavica', [-58.2, TOWN_Y + 1.6, -13.4], 5.5, ['vijavica'], 'close', TOWN_Y + 3.0, {
    near: { p: [-58.2, TOWN_Y + 0.8, -11.0], r: 5.5 },
    view: { from: [-54.0, TOWN_Y + 5.4, -5.0], to: [-62.5, TOWN_Y + 5.4, -5.0], look: [-58.2, TOWN_Y + 1.0, -13.4] },
  });
  orb('hladnoca', [17.5, TOWN_Y + 1.6, -4.5], 2.0, ['hladnoca'], 'close', TOWN_Y + 2.6, {
    near: { p: [16.5, TOWN_Y + 0.2, -1.5], r: 3.8 },
    view: { from: [14.6, TOWN_Y + 2.5, 0.2], to: [19.0, TOWN_Y + 2.5, 0.2], look: [17.5, TOWN_Y + 1.5, -4.5] },
  });

  // Zone 3 (11)
  orb('mljekara', [-47.0, TOWN_Y + 2.8, -9.0], 8.0, ['mljekara'], 'close', TOWN_Y + 6.4, {
    at: V(-47.0, TOWN_Y + 2.6, -4.2), near: { p: [-47.0, TOWN_Y + 0.2, -4.2], r: 5.0 },
    view: { from: [-42.6, TOWN_Y + 3.7, 1.9], to: [-43.9, TOWN_Y + 3.6, 2.4], look: [-46.5, TOWN_Y + 1.8, -7.0] },      // (with the milk cans before the door)
  });
  orb('sirana', [-35.5, TOWN_Y + 2.2, -8.5], 7.5, ['sirana'], 'close', TOWN_Y + 5.6, {
    at: V(-35.5, TOWN_Y + 2.4, -4.8), near: { p: [-35.5, TOWN_Y + 0.2, -4.8], r: 5.0 },
    view: { from: [-30.0, TOWN_Y + 4.2, -1.5], to: [-41.0, TOWN_Y + 4.2, -1.5], look: [-35.5, TOWN_Y + 2.0, -8.5] },
  });
  orb('sirutka', [-32.2, TOWN_Y + 1.1, -4.2], 1.4, ['sirutka'], 'close', TOWN_Y + 1.8, {
    near: { p: [-32.2, TOWN_Y + 0.2, -1.6], r: 3.6 },
    view: { from: [-30.6, TOWN_Y + 1.9, -1.5], to: [-33.8, TOWN_Y + 1.9, -1.5], look: [-32.2, TOWN_Y + 1.1, -4.2] },
  });
  orb('kaca', [-34.2, TOWN_Y + 0.8, -4.2], 2.0, ['kaca'], 'close', TOWN_Y + 1.7, {
    near: { p: [-34.2, TOWN_Y + 0.2, -1.6], r: 3.6 },
    view: { from: [-32.4, TOWN_Y + 2.0, -1.2], to: [-36.0, TOWN_Y + 2.0, -1.2], look: [-34.2, TOWN_Y + 0.8, -4.2] },
  });
  orb('cjedilo', [-36.5, TOWN_Y + 1.1, -4.2], 1.8, ['cjedilo'], 'close', TOWN_Y + 2.0, {
    near: { p: [-36.5, TOWN_Y + 0.2, -1.6], r: 3.6 },
    view: { from: [-34.8, TOWN_Y + 2.0, -1.2], to: [-38.2, TOWN_Y + 2.0, -1.2], look: [-36.5, TOWN_Y + 1.1, -4.2] },
  });
  orb('coban', [-40.8, TOWN_Y + 1.1, -3.5], 2.0, ['coban'], 'close', TOWN_Y + 2.3, {
    near: { p: [-40.8, TOWN_Y + 0.2, -0.8], r: 3.8 },
    view: { from: [-38.8, TOWN_Y + 2.1, -0.4], to: [-42.8, TOWN_Y + 2.1, -0.4], look: [-40.8, TOWN_Y + 1.1, -3.5] },
  });
  orb('gunj', [-42.8, TOWN_Y + 1.25, -3.5], 1.6, ['gunj'], 'close', TOWN_Y + 2.1, {
    near: { p: [-42.8, TOWN_Y + 0.2, -0.8], r: 3.8 },
    view: { from: [-41.0, TOWN_Y + 2.0, -0.8], to: [-44.6, TOWN_Y + 2.0, -0.8], look: [-42.8, TOWN_Y + 1.25, -3.5] },
  });
  orb('vuna', [-45.2, TOWN_Y + 0.75, -2.0], 1.6, ['vuna'], 'close', TOWN_Y + 1.5, {
    near: { p: [-45.2, TOWN_Y + 0.2, 0.6], r: 3.6 },
    view: { from: [-43.6, TOWN_Y + 1.8, 0.8], to: [-46.8, TOWN_Y + 1.8, 0.8], look: [-45.2, TOWN_Y + 0.75, -2.0] },
  });
  orb('preslica', [-47.0, TOWN_Y + 1.35, -2.0], 1.5, ['preslica'], 'close', TOWN_Y + 2.2, {
    near: { p: [-47.0, TOWN_Y + 0.2, 0.6], r: 3.6 },
    view: { from: [-45.4, TOWN_Y + 2.0, 0.8], to: [-48.6, TOWN_Y + 2.0, 0.8], look: [-47.0, TOWN_Y + 1.35, -2.0] },
  });
  orb('razboj', [-49.6, TOWN_Y + 1.0, -1.2], 2.8, ['razboj'], 'close', TOWN_Y + 2.2, {
    near: { p: [-49.6, TOWN_Y + 0.2, 2.0], r: 4.0 },
    view: { from: [-47.2, TOWN_Y + 2.4, 2.2], to: [-52.0, TOWN_Y + 2.4, 2.2], look: [-49.6, TOWN_Y + 1.0, -1.2] },
  });
  orb('cebe', [-47.2, TOWN_Y + 0.7, 1.8], 2.0, ['cebe'], 'close', TOWN_Y + 1.5, {
    near: { p: [-47.2, TOWN_Y + 0.2, 4.4], r: 3.8 },
    view: { from: [-45.2, TOWN_Y + 2.0, 4.6], to: [-49.2, TOWN_Y + 2.0, 4.6], look: [-47.2, TOWN_Y + 0.7, 1.8] },
  });

  // Zone 4 (10)
  orb('kamin', [26.0, TOWN_Y + 2.0, 16.2], 4.8, ['kamin'], 'close', TOWN_Y + 4.4, {
    at: V(26.0, TOWN_Y + 2.2, 12.6), near: { p: [26.0, TOWN_Y + 0.2, 12.6], r: 4.5 },
    view: { from: [22.6, TOWN_Y + 2.3, 10.4], to: [29.4, TOWN_Y + 2.3, 10.8], look: [26.0, TOWN_Y + 1.45, 15.6] },
  });
  orb('cjepanica', [23.4, TOWN_Y + 0.55, 16.2], 1.8, ['cjepanica'], 'close', TOWN_Y + 1.4, {
    near: { p: [23.4, TOWN_Y + 0.2, 13.4], r: 3.8 },
    view: { from: [21.6, TOWN_Y + 1.8, 13.0], to: [25.2, TOWN_Y + 1.8, 13.0], look: [23.4, TOWN_Y + 0.55, 16.2] },
  });
  orb('drvarnica', [34.0, TOWN_Y + 1.8, 19.5], 5.5, ['drvarnica'], 'close', TOWN_Y + 3.8, {
    at: V(34.0, TOWN_Y + 2.2, 15.6), near: { p: [34.0, TOWN_Y + 0.2, 15.6], r: 4.8 },
    view: { from: [30.0, TOWN_Y + 3.4, 14.0], to: [38.0, TOWN_Y + 3.4, 14.0], look: [34.0, TOWN_Y + 1.8, 19.5] },
  });
  orb('sac', [25.5, TOWN_Y + 0.6, 13.0], 2.0, ['sac'], 'close', TOWN_Y + 1.5, {
    near: { p: [25.5, TOWN_Y + 0.2, 10.4], r: 3.8 },
    view: { from: [28.6, TOWN_Y + 1.9, 10.8], to: [26.0, TOWN_Y + 1.8, 9.8], look: [25.5, TOWN_Y + 0.6, 13.0] },      // (from the right: on the left the two who chat stand before it)
  });
  orb('stolnjak', [26.0, TOWN_Y + 0.85, 8.0], 4.5, ['stolnjak'], 'close', TOWN_Y + 1.8, {
    near: { p: [26.0, TOWN_Y + 0.2, 5.2], r: 4.2 },
    view: { from: [23.0, TOWN_Y + 2.6, 4.4], to: [29.0, TOWN_Y + 2.6, 4.4], look: [26.0, TOWN_Y + 0.85, 8.0] },
  });
  orb('pogaca', [24.2, TOWN_Y + 1.05, 8.0], 1.2, ['pogaca'], 'close', TOWN_Y + 1.6, {
    requires: ['stolnjak'], near: { p: [24.2, TOWN_Y + 0.2, 5.8], r: 3.6 },
    view: { from: [23.0, TOWN_Y + 1.9, 5.8], to: [25.4, TOWN_Y + 1.9, 5.8], look: [24.2, TOWN_Y + 1.05, 8.0] },
  });
  orb('ustipak', [25.4, TOWN_Y + 1.08, 8.0], 1.2, ['ustipak'], 'close', TOWN_Y + 1.6, {
    requires: ['stolnjak'], near: { p: [25.4, TOWN_Y + 0.2, 5.8], r: 3.6 },
    view: { from: [24.2, TOWN_Y + 1.9, 5.8], to: [26.6, TOWN_Y + 1.9, 5.8], look: [25.4, TOWN_Y + 1.08, 8.0] },
  });
  orb('corba', [26.6, TOWN_Y + 1.15, 8.0], 1.2, ['corba'], 'close', TOWN_Y + 1.7, {
    requires: ['stolnjak'], near: { p: [26.6, TOWN_Y + 0.2, 5.8], r: 3.6 },
    view: { from: [25.4, TOWN_Y + 1.9, 5.8], to: [27.8, TOWN_Y + 1.9, 5.8], look: [26.6, TOWN_Y + 1.15, 8.0] },
  });
  orb('kutlaca', [27.2, TOWN_Y + 1.04, 7.46], 1.1, ['kutlaca'], 'close', TOWN_Y + 2.0, {
    requires: ['corba'], near: { p: [26.92, TOWN_Y + 0.2, 5.8], r: 3.6 },
    view: { from: [26.3, TOWN_Y + 2.3, 5.8], to: [28.0, TOWN_Y + 2.3, 5.8], look: [27.2, TOWN_Y + 1.04, 7.46] },
  });
  orb('slanik', [27.85, TOWN_Y + 1.1, 8.0], 1.1, ['slanik'], 'close', TOWN_Y + 1.6, {
    requires: ['stolnjak'], near: { p: [27.85, TOWN_Y + 0.2, 5.8], r: 3.6 },
    view: { from: [26.8, TOWN_Y + 1.9, 5.8], to: [28.9, TOWN_Y + 1.9, 5.8], look: [27.85, TOWN_Y + 1.1, 8.0] },
  });

  // Zone 5 (10)
  orb('stala', [-46.0, TOWN_Y + 2.8, 42.0], 8.5, ['stala'], 'close', TOWN_Y + 6.4, {
    at: V(-46.0, TOWN_Y + 2.6, 36.5), near: { p: [-46.0, TOWN_Y + 0.2, 36.5], r: 5.2 },
    view: { from: [-36.8, TOWN_Y + 4.6, 30.2], to: [-41.0, TOWN_Y + 4.6, 29.6], look: [-46.0, TOWN_Y + 2.7, 42.0] },      // (beside the high plateau, not through it)
  });
  orb('stog', [-36.0, TOWN_Y + 1.9, 42.0], 4.8, ['stog'], 'close', TOWN_Y + 3.8, {
    near: { p: [-36.0, TOWN_Y + 0.2, 37.8], r: 4.6 },
    view: { from: [-30.2, TOWN_Y + 4.2, 31.6], to: [-33.4, TOWN_Y + 4.3, 30.6], look: [-36.0, TOWN_Y + 2.0, 42.0] },
  });
  orb('snjegovic', [22.0, TOWN_Y + 1.5, 32.0], 2.6, ['snjegovic'], 'close', TOWN_Y + 2.9, {
    near: { p: [22.0, TOWN_Y + 0.2, 28.8], r: 4.0 },
    view: { from: [19.4, TOWN_Y + 2.6, 26.6], to: [24.2, TOWN_Y + 2.5, 26.8], look: [22.0, TOWN_Y + 1.55, 32.0] },      // (with the pot on his head)
  });
  orb('iglu', [32.0, TOWN_Y + 1.2, 34.0], 5.2, ['iglu'], 'close', TOWN_Y + 2.9, {
    near: { p: [34.4, TOWN_Y + 0.2, 28.8], r: 4.6 },
    view: { from: [27.6, TOWN_Y + 2.4, 25.6], to: [33.4, TOWN_Y + 2.4, 24.4], look: [32.0, TOWN_Y + 1.05, 32.8] },
  });
  orb('sanjke', [26.0, TOWN_Y + 0.55, 38.0], 2.4, ['sanjke'], 'close', TOWN_Y + 1.5, {
    near: { p: [26.0, TOWN_Y + 0.2, 35.0], r: 3.8 },
    view: { from: [23.8, TOWN_Y + 2.0, 34.8], to: [28.2, TOWN_Y + 2.0, 34.8], look: [26.0, TOWN_Y + 0.55, 38.0] },
  });
  orb('krplje', [39.2, TOWN_Y + 0.8, 28.0], 1.8, ['krplje'], 'close', TOWN_Y + 1.7, {
    near: { p: [39.2, TOWN_Y + 0.2, 25.4], r: 3.8 },
    view: { from: [37.4, TOWN_Y + 1.9, 25.0], to: [41.0, TOWN_Y + 1.9, 25.0], look: [39.2, TOWN_Y + 0.8, 28.0] },
  });
  orb('subara', [36.8, TOWN_Y + 1.0, 28.0], 1.4, ['subara'], 'close', TOWN_Y + 1.8, {
    near: { p: [36.8, TOWN_Y + 0.2, 25.6], r: 3.6 },
    view: { from: [35.4, TOWN_Y + 1.8, 25.6], to: [38.2, TOWN_Y + 1.8, 25.6], look: [36.8, TOWN_Y + 1.0, 28.0] },
  });
  orb('vjetrenjaca', [-44.0, 24.0, -52.0], 14.0, ['vjetrenjaca'], 'combo', 20.5, {
    at: V(-44.0, 19.5, -42.0), near: { p: [-44.0, 14.0, -42.0], r: 8.5 },
    also: ['elisa'], view: { from: [-33, 25, -5], to: [-41, 25, -4], look: [-44, 28, -51] },      // (all of it, from the foot to the tip of the topmost blade)
    wideView: { from: [-18, 35, -1], to: [-65, 35, -4], look: [-44, 28.2, -52] },
  });
  orb('elisa', [-44.0, 31.8, -49.6], 10.0, ['elisa'], 'close', 33.0, {
    requires: ['vjetrenjaca'], at: V(-43.3, 35.0, -52.0), near: { p: [-44.0, 32.9, -51.6], r: 4.0 },      // (on the roof behind the rotor)
    view: { from: [-36, 33, -36], to: [-52, 33, -36], look: [-44, 31.8, -49.6] },
  });
  orb('brijeg', [58.0, TOWN_Y + 4.0, 28.0], 12.0, ['brijeg'], 'combo', TOWN_Y + 7.2, {
    at: V(46.5, TOWN_Y + 4.0, 28.0), near: { p: [46.5, TOWN_Y + 0.2, 28.0], r: 6.0 },
    view: { from: [44, TOWN_Y + 8, 38], to: [44, TOWN_Y + 8, 18], look: [58, TOWN_Y + 3.8, 28] },
    wideView: { from: [36, TOWN_Y + 14, 42], to: [36, TOWN_Y + 14, 14], look: [58, TOWN_Y + 3.8, 28], lookTo: [58, TOWN_Y + 3.8, 28] },
  });

  // Zone 6 (10)
  orb('kleka', [38.0, TOWN_Y + 0.65, 2.0], 2.4, ['kleka'], 'close', TOWN_Y + 1.6, {
    near: { p: [35.0, TOWN_Y + 0.2, 2.0], r: 4.0 },
    view: { from: [34.4, TOWN_Y + 2.0, 4.4], to: [34.4, TOWN_Y + 2.0, -0.4], look: [38.0, TOWN_Y + 0.65, 2.0] },
  });
  orb('aris', [44.0, TOWN_Y + 4.8, -6.0], 6.5, ['aris'], 'close', TOWN_Y + 6.4, {
    at: V(39.5, TOWN_Y + 3.0, -6.0), near: { p: [39.5, TOWN_Y + 0.2, -6.0], r: 5.0 },
    view: { from: [30.6, TOWN_Y + 6.0, -0.6], to: [31.0, TOWN_Y + 5.8, -10.4], look: [44.0, TOWN_Y + 4.5, -6.0] },
  });
  orb('vepar', [46.0, TOWN_Y + 0.7, 10.0], 2.2, ['vepar'], 'close', TOWN_Y + 1.6, {
    near: { p: [42.8, TOWN_Y + 0.2, 10.0], r: 4.0 },
    view: { from: [42.4, TOWN_Y + 1.9, 12.2], to: [42.4, TOWN_Y + 1.9, 7.8], look: [46.0, TOWN_Y + 0.7, 10.0] },
  });
  orb('srndac', [39.0, TOWN_Y + 1.2, -14.0], 2.4, ['srndac'], 'close', TOWN_Y + 2.4, {
    near: { p: [35.8, TOWN_Y + 0.2, -14.0], r: 4.0 },
    view: { from: [35.4, TOWN_Y + 2.2, -11.6], to: [35.4, TOWN_Y + 2.2, -16.4], look: [39.0, TOWN_Y + 1.2, -14.0] },
  });
  orb('tetrijeb', [48.0, TOWN_Y + 0.9, -15.5], 1.8, ['tetrijeb'], 'close', TOWN_Y + 1.9, {
    near: { p: [44.8, TOWN_Y + 0.2, -15.5], r: 3.8 },
    view: { from: [46.2, TOWN_Y + 1.9, -11.9], to: [49.6, TOWN_Y + 1.9, -11.9], look: [48.0, TOWN_Y + 0.85, -15.5] },
  });
  orb('zeba', [19.5, TOWN_Y + 1.68, 14.0], 1.2, ['zeba'], 'close', TOWN_Y + 2.3, {
    near: { p: [17.4, TOWN_Y + 0.2, 14.0], r: 3.6 },
    view: { from: [17.2, TOWN_Y + 2.1, 15.6], to: [17.2, TOWN_Y + 2.1, 12.4], look: [19.5, TOWN_Y + 1.68, 14.0] },
  });
  orb('cavka', [18.2, TOWN_Y + 1.6, -14.2], 1.4, ['cavka'], 'close', TOWN_Y + 2.4, {
    near: { p: [18.2, TOWN_Y + 0.2, -11.4], r: 3.8 },
    view: { from: [16.2, TOWN_Y + 2.2, -11.0], to: [20.2, TOWN_Y + 2.2, -11.0], look: [18.2, TOWN_Y + 1.5, -14.2] },
  });
  orb('jazbina', [49.0, TOWN_Y + 0.85, 2.0], 3.2, ['jazbina'], 'close', TOWN_Y + 2.2, {
    near: { p: [45.0, TOWN_Y + 0.2, 2.0], r: 4.4 },
    view: { from: [44.2, TOWN_Y + 2.2, 4.6], to: [44.2, TOWN_Y + 2.2, -0.6], look: [49.0, TOWN_Y + 0.85, 2.0] },
  });
  orb('planinar', [32.0, TOWN_Y + 1.1, -14.5], 2.0, ['planinar'], 'close', TOWN_Y + 2.3, {
    near: { p: [32.0, TOWN_Y + 0.2, -11.6], r: 3.8 },
    view: { from: [29.8, TOWN_Y + 2.2, -11.2], to: [34.2, TOWN_Y + 2.2, -11.2], look: [32.0, TOWN_Y + 1.1, -14.5] },
  });
  orb('lovac', [45.0, TOWN_Y + 1.1, -14.5], 2.0, ['lovac'], 'close', TOWN_Y + 2.3, {
    near: { p: [42.2, TOWN_Y + 0.2, -14.5], r: 3.8 },
    view: { from: [42.0, TOWN_Y + 2.2, -12.0], to: [42.0, TOWN_Y + 2.2, -16.5], look: [45.0, TOWN_Y + 1.1, -14.5] },
  });

  // Zone 7 (5, Stage 2: utvrda)
  orb('sup', [-16.0, 24.2, -23.0], 3.6, ['sup'], 'close', 25.2, {
    at: V(-16.0, 25.4, -19.4), near: { p: [-16.0, 22.8, -20.0], r: 4.7 },
    view: { from: [-19.5, 25.7, -17.0], to: [-12.5, 25.7, -17.0], look: [-16.0, 24.2, -23.0] },
  });
  orb('sedlo', [0, 16.0, -76.0], 28.0, ['sedlo'], 'wide', 22.0, {
    sky: false, at: V(0, topAt(0, -75) + 2.4, -75.0), near: { p: [0, topAt(0, -75) + 0.1, -75.0], r: 5.5 },
    view: { from: [-10, 24, -46], to: [10, 24, -46], look: [0, 16, -76] },
    wideView: { from: [-18, 28, -32], to: [18, 28, -32], look: [0, 16, -76], lookTo: [0, 16, -76] },
  });
  orb('lednik', [-30.0, 20.0, -102.0], 26.0, ['lednik'], 'combo', 26.0, {
    sky: false, at: V(-26.0, topAt(-26, -71) + 2.8, -70.0), near: { p: [-26.0, topAt(-26, -71.5) + 0.1, -71.5], r: 6.0 },      // (on the saddle's shoulder, across from the glacier)
    view: { from: [-12, 45, -70], to: [-30, 47, -66], look: [-30, 21, -104] },
    wideView: { from: [-2, 52, -60], to: [-40, 54, -58], look: [-31, 22, -104], lookTo: [-32, 20, -104] },
  });
  orb('vrhovi', [0, 38.0, -138.0], 56.0, ['vrhovi'], 'combo', 38.0, {
    sky: false, at: V(16.0, topAt(16, -76) + 2.4, -76.0), near: { p: [16.0, topAt(16, -76) + 0.1, -76.0], r: 5.0 },      // (on the saddle's east top, with the peaks straight ahead)
    view: { from: [-14, 28, -36], to: [14, 28, -36], look: [0, 34, -138] },
    wideView: { from: [-24, 34, -18], to: [24, 34, -18], look: [0, 32, -138], lookTo: [0, 32, -138] },
  });
  orb('utvrda', [24.0, FORT_Y + 7.5, -48.0], 15.0, ['utvrda'], 'wide', FORT_Y + 2.0, {
    stage: 2, at: V(24.0, FORT_Y + 4.2, -37.5),
    near: { p: [24.0, FORT_Y + 2.0, -37.5], r: 6.5 },
    view: { from: [12, FORT_Y + 10, -28], to: [36, FORT_Y + 10, -28], look: [24.0, FORT_Y + 7.5, -48.0] },
    wideView: { from: [4, FORT_Y + 16, -16], to: [44, FORT_Y + 16, -16], look: [24.0, FORT_Y + 7.5, -48.0], lookTo: [24.0, FORT_Y + 7.5, -48.0] },
  });

  // Paint sources for all 65 orb tags + sky/sun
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
    start: V(-20.4, TOWN_Y + 0.12, 24.5),
    fleur: V(24.0, FORT_Y + 21.4, -48.0),
    sunPos,
    movers: [],
    elisaWheel,
    wildHorses,
    vulture,
    vultureHomeY: 23.5,
  };
}
