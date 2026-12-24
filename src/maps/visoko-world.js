// Visoko (spring): the Bosna along the valley (flowing east, +x) and the Fojnica joining it from the south (flowing
// north); north of the Bosna, Visočica, the hill shaped like a pyramid, with steps up its face, a lookout, the summit
// and a dig at its foot; south-west, the Ravne park on a raised terrace with real tunnels running into it (corridors,
// timber supports, lamps, a megalith chamber); in town the leather tannery and shops, a ćevapi grill, the mosque, the
// Franciscan monastery and its tower; cherry blossom, flowers and a rainbow.
import { town, tag, THREE, PAT, V, G, PAL, mat4, hipRoofGeo, gableRoofGeo } from './townkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { tinted, put, PLATE } from './things.js';
import { beast, moving, winging } from '../fauna.js';

export const TOWN_Y = 2.0;
const B0 = 20, B1 = 44;                 // the Bosna between these z
const F0 = 22, F1 = 38;                 // the Fojnica between these x (south of the Bosna)
const PZ = -120, PH = 70, PTOP = 5, PY0 = -2, PHT = 76;      // the pyramid: centre z, half-side at the base and top, base y, height
export const pyrY = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z - PZ)); return d >= PH ? PY0 : PY0 + PHT * Math.min(1, (PH - d) / (PH - PTOP)); };
const TT = TOWN_Y + 5;                  // the Ravne terrace's top
const CEIL = TOWN_Y + 3, CEIL_K = TOWN_Y + 4;      // tunnel and chamber ceilings

// ---- shapes of this town ----
// on the water: a thin curved stroke, 1 long (x), and a curl (they lie flat and are seen from above)
const STROKE = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.quadraticCurveTo(0, 0.42, 0.5, 0); s.quadraticCurveTo(0, 0.2, -0.5, 0); return new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2); })();
const CURL = new THREE.RingGeometry(0.86, 1, 18, 1, 0, 4.6).rotateX(-Math.PI / 2);
// clouds of blossom, each [x, y, z, r], round a crown that is there already (the first): one shape for each, without what lies hidden inside the others
const puffs = (...balls) => balls.slice(1).map(([x, y, z, r], i) => {
  const p = G.ICO.attributes.position, P = [], N = [], q = 0.86;
  for (let k = 0; k < p.count; k += 3) {
    const n = [0, 1, 2].map((j) => [p.getX(k + j), p.getY(k + j), p.getZ(k + j)]), t = n.map(([u, v, w]) => [x + u * r, y + v * r * q, z + w * r]);
    if (balls.some(([X, Y, Z, R], o) => o !== i + 1 && t.every(([u, v, w]) => Math.hypot(u - X, (v - Y) / q, w - Z) < R * 0.92))) continue;
    t.forEach((v, j) => { P.push(...v); N.push(n[j][0], n[j][1] / q, n[j][2]); });
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
});
// a flower from above: eleven petals in one flat piece, 1 wide
const FLOWER = (() => { const s = new THREE.Shape(); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, r = i % 2 ? 0.27 : 0.5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, 0.045, 0); })();
const NEST = new THREE.TorusGeometry(0.4, 0.14, 7, 16).rotateX(Math.PI / 2);
const TOE = new THREE.TorusGeometry(0.058, 0.026, 5, 7, 4.1);      // (the toe of an opanak, turned up and back)

// a hide, 1.44 wide, 1.7 high: the neck, the four legs, the tail
const HIDE = (() => { const s = new THREE.Shape(), H = [[0.15, 0.82], [0.2, 0.62], [0.44, 0.64], [0.66, 0.74], [0.72, 0.56], [0.53, 0.4], [0.46, 0.1], [0.49, -0.24], [0.72, -0.5], [0.68, -0.72], [0.46, -0.64], [0.22, -0.56], [0.07, -0.62], [0.045, -0.88]]; [...H, ...H.map(([x, y]) => [-x, y]).reverse()].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025); })();
// a rough stone in a box of 1 x 1 x 1, flat below
const ROUGH = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 2, 2).toNonIndexed(), p = g.attributes.position, h = (x, y, z, q) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + q * 11.1) * 43758.55; return s - Math.floor(s) - 0.5; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = [x, y, z].filter((v) => Math.abs(v) > 0.49).length, c = e === 3 ? 0.88 : e === 2 ? 0.95 : 1; p.setXYZ(i, x * c + h(x, y, z, 1) * 0.08, y < -0.49 ? y : y * c + h(x, y, z, 2) * 0.1, z * c + h(x, y, z, 3) * 0.1); }
  g.computeVertexNormals(); return g;
})();

// a block of stone, w x h x d metres, its foot on y = 0, broken out of the rock: each cut is a plane [nx, ny, nz, how far from the middle of the block] that takes
// off a corner or an edge, or lays a side a little askew
const hewn = (w, h, d, cuts) => {
  const c = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => V(x * w / 2, y * h / 2, z * d / 2)))), P = [];
  let sides = [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]].map((f) => f.map((i) => c[i]));
  for (const [nx, ny, nz, far] of cuts) {
    const n = V(nx, ny, nz).normalize(), rim = [];
    sides = sides.map((f) => f.flatMap((p, i) => { const q = f[(i + 1) % f.length], a = n.dot(p) - far, b = n.dot(q) - far, out = a <= 0 ? [p] : []; if (a * b < 0) { const x = p.clone().lerp(q, a / (a - b)); out.push(x); rim.push(x); } return out; })).filter((f) => f.length > 2);
    if (rim.length < 6) continue;      // (each corner of the cut lies on two sides)
    const m = rim.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(rim.length), u = rim[0].clone().sub(m).normalize(), v = n.clone().cross(u), turn = (p) => Math.atan2(p.clone().sub(m).dot(v), p.clone().sub(m).dot(u));
    sides.push(rim.sort((p, q) => turn(p) - turn(q)).filter((p, i) => !i || p.distanceTo(rim[i - 1]) > 1e-5));
  }
  for (const f of sides) for (let i = 1; i < f.length - 1; i++) P.push(f[0], f[i], f[i + 1]);
  const g = new THREE.BufferGeometry().setFromPoints(P).translate(0, h / 2, 0); g.computeVertexNormals(); return g;
};
// (the great one: every edge broken, a corner gone, its sides not quite even; and a lump that has come off it)
const MEGALITH = hewn(4.7, 2.42, 2.7, [[1, 0.1, 0.06, 2.24], [0.06, 0.05, -1, 1.3], [-0.05, 0.12, -1, 1.27], [0.04, 1, -0.03, 1.17], [-0.09, 1, 0.05, 1.15], [1, 0.05, -1, 2.36], [1, 0.75, -0.95, 2.38], [0.12, 1, -0.9, 1.63], [-0.2, 0.9, -1, 1.66], [1, 1.1, 0.15, 2.17], [0.9, 1, 0.9, 2.44], [1, 0, 0.8, 2.52], [-1, 0.8, -0.7, 2.6], [-1, 0.25, -0.1, 2.27], [0.3, -0.9, -1, 1.78], [1, -0.8, -0.35, 2.52], [0, 1, 0.9, 1.72]]);
const LUMP = hewn(1.5, 0.8, 1.05, [[1, 0.2, 0.1, 0.68], [0.8, 1, 0, 0.72], [0, 1, -0.7, 0.6], [1, 0.3, -1, 0.72], [-0.8, 1, 0.2, 0.68], [-1, 0.2, -0.6, 0.72], [-0.1, 1, 0.1, 0.36], [0.2, 0.1, -1, 0.47], [0.1, 0.9, 1, 0.62]]);
// a crack in such a stone (geo): it runs from place to place, [a, b] as one looks at that side, which is found by looking along the way `into`; wide in the middle, thin at its ends
const cracks = (geo, into, across, list) => {
  const ray = new THREE.Raycaster(), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), v = [], N = V(...into).normalize(), S = V(...across).normalize(), h = (q) => { const s = Math.sin(q * 127.1) * 43758.55; return s - Math.floor(s) - 0.5; };
  m.updateMatrixWorld();
  for (const [w, ...way] of list) {
    const pts = [], len = way.length - 1;
    for (let i = 0; i <= len * 5; i++) {
      const k = Math.min(len - 1, Math.floor(i / 5)), e = i / 5 - k, a = way[k][0] + (way[k + 1][0] - way[k][0]) * e, y = way[k][1] + (way[k + 1][1] - way[k][1]) * e, off = i % 5 ? 0.075 : 0;
      ray.set(S.clone().multiplyScalar(a + h(i * 1.7 + w * 91) * off).setY(y + h(i * 2.3 + w * 57) * off).addScaledVector(N, -9), N); const hit = ray.intersectObject(m)[0]; if (hit) pts.push([hit.point.addScaledVector(hit.face.normal, 0.022), hit.face.normal, w * Math.min(1, 0.12 + 2.2 * Math.min(i, len * 5 - i) / (len * 5)) * (0.75 + Math.abs(h(i * 3.1)))]);
    }
    const side = pts.map(([p, n, r], i) => { const d = pts[Math.min(pts.length - 1, i + 1)][0].clone().sub(pts[Math.max(0, i - 1)][0]).normalize().cross(n).normalize(); return [p.clone().addScaledVector(d, r), p.clone().addScaledVector(d, -r)]; });
    for (let i = 0; i < side.length - 1; i++) { const [p, q] = side[i], [r, t] = side[i + 1]; v.push(p, r, q, q, r, t); }
  }
  const g = new THREE.BufferGeometry().setFromPoints(v); g.computeVertexNormals(); return g;
};

// ---- things of this town, each one piece in its own colours (made as in things.js: `tinted`, `put`) ----
const BALL = new THREE.SphereGeometry(1, 12, 8), BAND = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), HEX = new THREE.CylinderGeometry(1, 1, 1, 6);
const bx = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => put(G.BOX, x, y, z, [w, h, d], ry, rx, rz);
const rod = (x, y, z, r, h, ry = 0, rx = 0, rz = 0) => put(G.CYL12, x, y, z, [r, h, r], ry, rx, rz);      // stands; rx = PI / 2 lays it along z, rz = PI / 2 along x
const ball = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => put(BALL, x, y, z, [sx, sy, sz], ry, rx, rz);
const turn = (profile, n = 14, from = 0, arc = Math.PI * 2) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n, from, arc);      // [radius, y] from the foot upwards
const slab = (draw, depth = 1, curve = 8) => { const s = new THREE.Shape(); draw(s); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: curve }).translate(0, 0, -depth / 2); };      // drawn from the front as (x, y)
const side = (draw, width, curve) => slab(draw, width, curve).rotateY(-Math.PI / 2);      // drawn from the side as (z, y), so wide across
const flatOf = (pts) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);      // drawn from above as (x, z), lying on y = 0
const move = (parts, ...at) => parts.map(([g, ...c]) => [put(g, ...at), ...c]);
const hash = (i, k = 1) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };      // (the town's own random row is not touched by these)

// A ćevap, 0.34 long (z), lying on y = 0: a short roll of grilled meat, round at both ends, with the dark stripes of the grill across it
const CEVAP = (() => {
  const M = ['#a05f30', '#643416'], K = ['#472510', '#2a1408'];
  return [[turn([[0, 0], [0.03, 0.006], [0.048, 0.03], [0.055, 0.075], [0.055, 0.265], [0.048, 0.31], [0.03, 0.334], [0, 0.34]], 10).rotateX(Math.PI / 2).translate(0, 0.055, -0.17), ...M],
    ...[-0.095, -0.03, 0.035, 0.1].map((z) => [put(BAND, 0, 0.055, z, [0.059, 0.022, 0.059], 0.3, Math.PI / 2), ...K])];
})();
// a heap of them for a plate: five side by side, two more across them
const CEVAPI = tinted([
  ...[[-0.24, 0.04], [-0.12, -0.03], [0, 0.05], [0.12, -0.05], [0.24, 0.02]].flatMap(([x, a], i) => move(CEVAP, x, 0, (i % 2) * 0.03 - 0.015, 1, a)),
  ...move(CEVAP, -0.07, 0.1, 0.02, 1, 1.15, 0.06), ...move(CEVAP, 0.1, 0.1, -0.03, 1, 0.82, -0.05),
]);
// A somun, 0.62 across and 0.155 high: a round soft bread, puffed up, browner on top, with the baker's lattice of lines pressed into it
const SOMUN_LINE = [[0, 0], [0.26, 0], [0.3, 0.025], [0.31, 0.06], [0.29, 0.1], [0.2, 0.135], [0.1, 0.15], [0, 0.155]], SOMUN_TOP = [[0.25, 0.1175], [0.19, 0.1375], [0.1, 0.1525], [0, 0.1585]];
const CRUST = ['#ecc98c', '#b98d4c'], BROWN = ['#d09a52', '#93601f'], SCORE = ['#a5682a', '#6e4012'], CRUMB = ['#fcf3d8', '#d9c391'];
const SOMUN = (() => {
  const score = (o, a) => { const l = 2 * Math.sqrt(0.235 ** 2 - o * o), g = new THREE.BoxGeometry(l, 0.012, 0.018, 8, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.161 - 0.6 * (o * o + p.getX(i) ** 2)); return g.translate(0, 0, o).rotateY(a); };
  return tinted([[turn(SOMUN_LINE, 16), ...CRUST], [turn(SOMUN_TOP, 16), ...BROWN], ...[0.52, -0.52].flatMap((a) => [-0.16, -0.08, 0, 0.08, 0.16].map((o) => [score(o, a), ...SCORE]))]);
})();
// half of one, cut through: its cut side, with the white crumb and its holes, to +z
const SOMUN_HALF = (() => {
  const face = (k, d) => slab((s) => { const p = SOMUN_LINE.map(([r, y]) => [r * k, 0.078 + (y - 0.078) * k]); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); for (let i = p.length - 1; i > 0; i--) s.lineTo(-p[i][0], p[i][1]); }, d);
  return tinted([[turn(SOMUN_LINE, 9, Math.PI / 2, Math.PI), ...CRUST], [turn(SOMUN_TOP, 9, Math.PI / 2, Math.PI), ...BROWN], [face(1, 0.01), ...CRUST], [face(0.8, 0.024), ...CRUMB],
    ...[[-0.17, 0.07, 0.022], [-0.06, 0.095, 0.03], [0.05, 0.06, 0.024], [0.15, 0.085, 0.026], [0.0, 0.035, 0.018], [-0.11, 0.04, 0.016], [0.1, 0.115, 0.016]].map(([x, y, r]) => [put(G.ICO0, x, y, 0.011, [r, r * 0.55, 0.004]), '#e6cf96', '#b89a5c'])]);
})();
// the lower half of one that was cut open like a bun, 0.075 high: the ćevapi lie on its crumb
const SOMUN_BED = tinted([[turn([[0, 0], [0.26, 0], [0.3, 0.025], [0.31, 0.055], [0.305, 0.075]], 16), ...CRUST], [turn([[0.305, 0.075], [0, 0.076]], 16), ...CRUMB]]);
// chopped onion, a small heap for the rim of the plate
const ONION = tinted([[ball(0, 0.02, 0, 0.085, 0.035, 0.07), '#f6f1df', '#cfc6a8'], ...Array.from({ length: 9 }, (_, i) => [bx(Math.cos(i * 2.4) * 0.05 * (i % 3), 0.045 + (i % 2) * 0.012, Math.sin(i * 2.4) * 0.04 * (i % 3), 0.026, 0.02, 0.026, i), '#fbf8ea', '#d6ceb2'])]);

// A tour bus, 11 long, its front to +z, its wheels on y = 0: the windscreen leaning back, mirrors like two ears, on its right side (-x) a door before the front wheel and one amidships,
// rows of windows, a stripe along its sides
const BUS = (() => {
  const W = ['#f6f3ea', '#c9c4b6'], B = ['#2f6fa8', '#1c4a74'], GL = ['#bfe0f0', '#7fb2cc'], K = ['#2b2e32', '#16181a'], S = ['#c9cdd2', '#8d949c'], D = ['#35556f', '#1f3a52'], x0 = 1.28;
  const parts = [[side((s) => {
    s.moveTo(-5.5, 0.5); s.lineTo(-5.5, 2.95); s.quadraticCurveTo(-5.5, 3.3, -5.1, 3.3); s.lineTo(4.75, 3.3); s.quadraticCurveTo(5.2, 3.3, 5.28, 2.95); s.lineTo(5.5, 1.5); s.lineTo(5.5, 0.5);
    s.lineTo(4.18, 0.5); s.absarc(3.5, 0.5, 0.68, 0, Math.PI, false); s.lineTo(-2.82, 0.5); s.absarc(-3.5, 0.5, 0.68, 0, Math.PI, false); s.lineTo(-5.5, 0.5);
  }, 2.55, 10), ...W]];
  for (const s of [-1, 1]) parts.push([bx(s * x0, 1.32, -0.05, 0.03, 0.34, 10.7), ...B]);
  parts.push([bx(0, 1.32, -5.5, 2.5, 0.34, 0.04), ...B], [bx(0, 1.32, 5.5, 2.5, 0.34, 0.04), ...B]);
  for (let i = 0; i < 7; i++) parts.push([bx(x0, 2.3, -4.55 + i * 1.47, 0.04, 1.0, 1.27), ...GL]);
  for (const z of [-4.55, -3.08, -1.61, 1.5, 2.97]) parts.push([bx(-x0, 2.3, z, 0.04, 1.0, 1.27), ...GL]);
  for (const z of [-0.05, 4.72]) { parts.push([bx(-x0, 1.68, z, 0.05, 2.3, 1.02), ...D]); for (const dz of [-0.25, 0.25]) parts.push([bx(-x0 - 0.02, 1.95, z + dz, 0.03, 1.5, 0.4), ...GL]); }
  parts.push([bx(0, 2.24, 5.4, 2.3, 1.3, 0.05, 0, -0.15), ...GL], [bx(0, 2.35, -5.5, 2.0, 0.85, 0.04), ...GL]);
  for (const x of [-1.13, 1.13]) for (const z of [-3.5, 3.5]) parts.push([rod(x, 0.52, z, 0.52, 0.3, 0, 0, Math.PI / 2), ...K], [rod(x + Math.sign(x) * 0.15, 0.52, z, 0.25, 0.03, 0, 0, Math.PI / 2), ...S], [rod(x + Math.sign(x) * 0.16, 0.52, z, 0.08, 0.03, 0, 0, Math.PI / 2), ...K]);
  for (const z of [-5.5, 5.5]) parts.push([bx(0, 0.64, z, 2.5, 0.24, 0.12), ...K]);
  for (const s of [-1, 1]) parts.push([bx(s * 0.85, 1.0, 5.51, 0.42, 0.2, 0.04), '#fff1b0', '#d9a93a'], [bx(s * 0.95, 1.0, -5.51, 0.26, 0.28, 0.04), '#d8442f', '#8f2318'],
    [bx(s * 1.36, 2.86, 5.42, 0.07, 0.07, 0.5, s * 0.5), ...K], [bx(s * 1.5, 2.62, 5.62, 0.07, 0.46, 0.22), ...K]);
  return tinted(parts);
})();

// A primrose from above, 1 across: five broad petals, each with a notch at its tip, and the deeper yellow star at its heart; and one of its leaves, 1 long from its stalk (z = 0) to its round tip
const PRIMROSE = (() => {
  const ring = (list, turnBy = 0) => { const p = []; for (let k = 0; k < 5; k++) for (const [da, r] of list) { const a = (k * 72 + da + turnBy) * Math.PI / 180; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; };
  return [[flatOf(ring([[-36, 0.13], [-27, 0.37], [-11, 0.5], [0, 0.42], [11, 0.5], [27, 0.37]])), '#fbf0a2', '#dcc24e'], [flatOf(ring([[-36, 0.07], [0, 0.22]])).translate(0, 0.006, 0), '#f3a91f', '#b9741a']];
})();
const PRIMLEAF = [[flatOf([[0.03, 0], [0.1, 0.3], [0.21, 0.6], [0.24, 0.8], [0.16, 0.95], [0, 1], [-0.16, 0.95], [-0.24, 0.8], [-0.21, 0.6], [-0.1, 0.3], [-0.03, 0]]), '#6fae3e', '#3f7a22'], [flatOf([[0.022, 0.05], [0, 0.9], [-0.022, 0.05]]).translate(0, 0.004, 0), '#a8d06c', '#6f9a40']];
const STALK = new THREE.CylinderGeometry(0.007, 0.007, 1, 3, 1, true).translate(0, 0.5, 0);

// A belt on its hook, 1.12 long, hanging from y = 0: the buckle (a frame with its prong) at the top, the loop under it, the strap with its row of holes and its pointed end
const belt = (col, low) => {
  const BR = ['#dcb548', '#94761e'];
  return [[slab((s) => { s.moveTo(-0.065, -0.2); s.lineTo(0.065, -0.2); s.lineTo(0.065, -1.03); s.lineTo(0, -1.12); s.lineTo(-0.065, -1.03); }, 0.03), col, low],
    ...[[0, -0.045, 0.2, 0.03], [0, -0.215, 0.2, 0.03], [-0.085, -0.13, 0.03, 0.2], [0.085, -0.13, 0.03, 0.2]].map(([x, y, w, h]) => [bx(x, y, 0, w, h, 0.036), ...BR]), [bx(0, -0.13, 0, 0.024, 0.19, 0.05), ...BR],
    [bx(0, -0.3, 0, 0.15, 0.04, 0.05), low, low], ...[0, 1, 2, 3, 4].map((k) => [put(HEX, 0, -0.92 + k * 0.075, 0, [0.014, 0.04, 0.014], 0, Math.PI / 2), '#f2e6c8', '#c9b07c']), [rod(0, 0, 0, 0.012, 0.09), '#5a5e64', '#383b40']];
};
// a belt rolled up, standing on its edge (0.32 across, its middle on y = 0.16), the buckle at its outer end
const coil = (col, low) => {
  const pts = [], n = 60, r = (t) => 0.04 + 0.118 * t;
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * 6.5 * Math.PI; pts.push([Math.cos(a) * (r(t) + 0.011), Math.sin(a) * (r(t) + 0.011)]); }
  for (let i = n; i >= 0; i--) { const t = i / n, a = t * 6.5 * Math.PI; pts.push([Math.cos(a) * (r(t) - 0.011), Math.sin(a) * (r(t) - 0.011)]); }
  return move([[slab((s) => pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))), 0.12), col, low],
    ...[-0.02, -0.2].map((x) => [bx(x, 0.19, 0, 0.028, 0.028, 0.16), '#dcb548', '#94761e']), ...[-0.066, 0.066].map((z) => [bx(-0.11, 0.19, z, 0.2, 0.028, 0.028), '#dcb548', '#94761e']), [bx(-0.11, 0.196, 0, 0.2, 0.02, 0.022), '#dcb548', '#94761e']], 0, 0.16, 0);
};
const BELTS = tinted([
  ...[['#7a4520', '#4a2810'], ['#2e2420', '#15100c'], ['#a8642e', '#6a3c16'], ['#33231a', '#1a100a'], ['#8a5228', '#5a3214'], ['#2e2420', '#15100c']].flatMap((c, i) => move(belt(...c), -1.2 + i * 0.48, 0, 0)),
  ...move(coil('#8a5228', '#5a3214'), -0.48, -1.35, 0.55, 1, 0.25, -0.12), ...move(coil('#2e2420', '#15100c'), 0.5, -1.35, 0.6, 1, -0.3, -0.12),
]);

// Things to take home, for a stall (they stand on y = 0, in a row along x, seen from +z): a snow globe with the pyramid in it, a green pyramid on its foot with a brass plate, a mug with the
// pyramid on it, a small one in orange and a smaller one in blue
const SOUVENIRS = (() => {
  const WD = ['#5a4030', '#38261a'], BR = ['#e0b84a', '#a07820'], GR = ['#8fae58', '#5f8232'], CH = ['#fbf9f3', '#cbc5b6'], SN = ['#ffffff', '#d5e2ea'];
  // (a flat picture on a round thing: a triangle of small triangles, laid on a ball of radius R or, with `can`, on a can)
  const onto = (ax, ay, bx2, by, cx, cy, R, can) => { const v = [], n = 4, P = (i, j) => { const u = i / n, w = j / n, x = ax + (bx2 - ax) * u + (cx - ax) * w, y = ay + (by - ay) * u + (cy - ay) * w; return new THREE.Vector3(x, y, Math.sqrt(Math.max(0, R * R - x * x - (can ? 0 : y * y)))); };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { v.push(P(i, j), P(i + 1, j), P(i, j + 1)); if (j < n - i - 1) v.push(P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); }
    const g = new THREE.BufferGeometry().setFromPoints(v); g.computeVertexNormals(); return g; };
  const hill = (R, s, can, dy = 0) => [[onto(0, 0.5 * s + dy, -0.46 * s, -0.3 * s + dy, 0.08 * s, -0.3 * s + dy, R, can), ...GR], [onto(0, 0.5 * s + dy, 0.08 * s, -0.3 * s + dy, 0.46 * s, -0.3 * s + dy, R, can), '#6f9440', '#48682a']];
  const pyramid = (s, col, low) => [[bx(0, 0.035, 0, s * 1.7, 0.07, s * 1.7), ...WD], [put(G.CONE4, 0, 0.07 + s / 2, 0, s, Math.PI / 4), col, low], [bx(0, 0.037, s * 0.86, s * 0.7, 0.036, 0.02), ...BR]];
  const globe = [[turn([[0, 0], [0.2, 0], [0.21, 0.03], [0.18, 0.09], [0.15, 0.12], [0, 0.12]]), ...WD], [turn([[0.185, 0.07], [0.19, 0.085], [0.165, 0.1]]), ...BR],
    [ball(0, 0.36, 0, 0.26), '#d3ecf6', '#8fc2d8'], [new THREE.SphereGeometry(0.2625, 12, 3, 0, Math.PI * 2, 2.25, 0.9).translate(0, 0.36, 0), ...SN],
    ...[0, 1, 2, 3].flatMap((k) => move(hill(0.264, 0.31, false, -0.055), 0, 0.36, 0, 1, k * Math.PI / 2)),
    ...Array.from({ length: 26 }, (_, i) => { const y = 0.75 - 1.1 * hash(i, 3), a = i * 2.39996, q = Math.sqrt(1 - y * y); return [put(G.ICO0, Math.cos(a) * q * 0.262, 0.36 + y * 0.262, Math.sin(a) * q * 0.262, 0.017), ...SN]; })];
  const mug = [[turn([[0, 0], [0.13, 0], [0.14, 0.02], [0.14, 0.3], [0.125, 0.3], [0.125, 0.03], [0, 0.03]], 16), ...CH], [new THREE.TorusGeometry(0.085, 0.022, 6, 10, Math.PI).rotateZ(-Math.PI / 2).translate(0.14, 0.15, 0), ...CH],
    [turn([[0.1415, 0.262], [0.1415, 0.292]], 16), '#2f6fa8', '#1c4a74'], ...move(hill(0.1425, 0.2, true), 0, 0.125, 0), ...move(hill(0.1425, 0.2, true), 0, 0.125, 0, 1, Math.PI), [ball(0.07, 0.225, 0.124, 0.022, 0.022, 0.006, 0.5), '#ffd84a', '#d9a21a']];
  return tinted([...move(globe, -1.08, 0, 0.02), ...move(pyramid(0.36, ...GR), -0.36, 0, -0.04, 1, 0.12), ...move(mug, 0.36, 0, 0.06, 1, -0.2), ...move(pyramid(0.27, '#d98a4a', '#9c5520'), 0.98, 0, -0.06, 1, -0.15), ...move(pyramid(0.17, '#5f9fc4', '#2f6a94'), 0.66, 0, 0.36, 1, 0.3)]);
})();

// A lantern for a tunnel, 0.72 high, hanging from y = 0 on its cord: the ring, the hat, the lit glass with four thin guards round it, the foot
const LANTERN = (() => {
  const IR = ['#4a4540', '#2a2622'];
  return tinted([[rod(0, -0.1, 0, 0.011, 0.2), ...IR], [new THREE.TorusGeometry(0.045, 0.012, 5, 10).translate(0, -0.235, 0), ...IR],
    [turn([[0.15, -0.375], [0.185, -0.36], [0.07, -0.29], [0.03, -0.27], [0, -0.27]], 10), ...IR],
    [turn([[0.085, -0.63], [0.125, -0.57], [0.135, -0.5], [0.11, -0.41], [0.085, -0.375]], 10), '#ffe48a', '#eda52c'],
    [turn([[0, -0.72], [0.12, -0.72], [0.15, -0.69], [0.15, -0.645], [0.095, -0.63], [0, -0.63]], 10), ...IR],
    ...[0.4, 2.0, 3.55, 5.1].map((a) => [rod(Math.cos(a) * 0.15, -0.51, Math.sin(a) * 0.15, 0.008, 0.29), ...IR])]);
})();
// A wheelbarrow's tray, 1.06 wide and 1.5 long at its rim, narrower at the bottom, open above (its middle on y = 0, 0.45 deep), with a rolled rim
const TRAY = (() => {
  const B = ['#3f7a9a', '#28526a'], sides = new THREE.CylinderGeometry(0.75, 0.5, 0.45, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 1.42);
  return tinted([[sides, ...B], [bx(0, -0.223, 0, 0.7, 0.012, 1.0), ...B], ...[-1, 1].flatMap((q) => [[bx(q * 0.53, 0.225, 0, 0.05, 0.05, 1.56), '#35687f', '#22465a'], [bx(0, 0.225, q * 0.755, 1.11, 0.05, 0.05), '#35687f', '#22465a']])]);
})();

// round the crown of a cherry tree (and the same the other way round, for the one with the nest)
const PUFFS = [1, -1].map((m) => puffs([0, 4.83, 0, 2.205], ...[[1.55, 4.0, 0.5, 1.35], [-1.45, 4.2, -0.5, 1.3], [0.5, 5.5, 0.4, 1.55], [-0.7, 5.3, -0.4, 1.45], [-0.4, 3.9, 1.35, 1.15], [0.6, 4.1, -1.4, 1.2]].map(([x, ...r]) => [x * m, ...r])));

export function buildVisokoWorld(scene) {
  const k = town(scene, {
    seed: 1355, sun: [-0.4, 0.6, 0.7], water: [1, 0],
    light: { glow: [1.0, 0.92, 0.74], tint: [1.04, 1.0, 0.94] }, sky: ['#b4dcef', '#78b6dc'],
  });
  const { A, box, rr, R, orb, people, smoke, house, tree, b } = k;
  const { WHITE, STONE, WOOD_D, WOOD_W, TILE, SLAB } = PAL;
  const BANK_M = { tag: 'riverbank', col: '#94b85a', bleed: '#6a9036', pat: PAT.grass };
  const EMB_M = { tag: 'riverbank', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65 };
  const BLOSSOM = ['#f5c9d8', '#d5809e'];
  k.bigTags('piramida', 'suma', 'usce', 'tunel', 'samostan', 'duga');
  k.lateTags('podgrada', 'lampa', 'tresnja', 'maslacak', 'tratincica', 'jaglac');
  const petalEmitters = [];

  // ==================== TERRAIN, THE BOSNA AND THE FOJNICA ====================
  box(1500, 4, 1500, 0, -4.2, 0, { tag: 'hills', col: '#98b45e', bleed: '#6e8a3a', pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)
  box(440, 6, 244, 0, TOWN_Y - 3, B0 - 122, BANK_M);
  box(F0 + 220, 6, 180, (F0 - 220) / 2, TOWN_Y - 3, B1 + 90, BANK_M);
  box(220 - F1, 6, 180, (F1 + 220) / 2, TOWN_Y - 3, B1 + 90, BANK_M);
  box(440, 2, 30, 0, -2.2, (B0 + B1) / 2, { tag: 'riverbank', col: '#3f6a5c', bleed: '#2a4a3e', ink: false });
  box(F1 - F0 + 4, 2, 182, (F0 + F1) / 2, -2.2, B1 + 90, { tag: 'riverbank', col: '#3f6a5c', bleed: '#2a4a3e', ink: false });
  b.object(() => {
    const top = 0.06;      // (over the grass beside them, and the ones along the Fojnica a little more: no two faces in one plane)
    box(440, TOWN_Y + 1.6 + top, 0.9, 0, TOWN_Y / 2 - 0.8 + top / 2, B0 - 0.45, EMB_M);
    box(F0 + 220, TOWN_Y + 1.6 + top, 0.9, (F0 - 220) / 2, TOWN_Y / 2 - 0.8 + top / 2, B1 + 0.45, EMB_M);
    box(220 - F1, TOWN_Y + 1.6 + top, 0.9, (F1 + 220) / 2, TOWN_Y / 2 - 0.8 + top / 2, B1 + 0.45, EMB_M);
    for (const x of [F0 - 0.48, F1 + 0.48]) box(0.9, TOWN_Y + 1.7 + top, 179.6, x, TOWN_Y / 2 - 0.75 + top / 2, B1 + 90, EMB_M);
  });
  // (the water has a tag of its own: with 'usce' one sees two rivers that meet, not only the patch where they do)
  box(440, 0.12, B1 - B0 + 0.4, 0, -0.06, (B0 + B1) / 2, { tag: 'rijeke', col: '#3f9c8a', bleed: '#25705f', pat: PAT.water, hatch: 0, water: true, ink: false });
  box(F1 - F0 + 0.4, 0.12, 180, (F0 + F1) / 2, -0.06, B1 + 90, { tag: 'rijeke', col: '#8fd3ba', bleed: '#58b096', pat: PAT.water, hatch: 0, water: true, ink: false });
  // the meeting of the waters ('usce'): the lighter Fojnica runs out into the Bosna, bends with it and gets thin along the south bank; strokes and curls where the two meet
  for (let i = 0; i < 21; i++) R();      // (the random row of the town goes on from the same place)
  b.object(() => {
    const US = { tag: 'usce', hatch: 0, solid: false, ink: false }, LINE = { ...US, col: '#f2fbf4', bleed: '#cfeadf' };
    const edge = new THREE.CurvePath(), P = (x, z) => new THREE.Vector2(x, -z);
    edge.add(new THREE.CubicBezierCurve(P(F0 + 0.1, B1 + 9), P(F0 + 0.2, B1 - 8), P(F0 + 8, B1 - 12.5), P(F0 + 21, B1 - 10)));
    edge.add(new THREE.CubicBezierCurve(P(F0 + 21, B1 - 10), P(F0 + 33, B1 - 7.7), P(F0 + 42, B1 - 3), P(F0 + 56, B1 - 0.3)));
    const s = new THREE.Shape([...edge.getSpacedPoints(30), P(F1 - 0.1, B1 - 0.2), ...new THREE.QuadraticBezierCurve(P(F1 - 0.1, B1 + 6), P(F1 - 1, B1 + 16), P(F0 + 7, B1 + 27)).getPoints(6), ...new THREE.QuadraticBezierCurve(P(F0 + 7, B1 + 27), P(F0 + 0.4, B1 + 19), P(F0 + 0.1, B1 + 9)).getPoints(5).slice(1, -1)]);
    A(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), 0, 0.045, 0, { ...US, col: '#a5e0c6', bleed: '#63bfa2', pat: PAT.water, water: true });
    for (let i = 2; i < 30; i++) {      // along the seam: strokes that follow it, one line and a second, broken one
      const u = i / 30, p = edge.getPointAt(u), t = edge.getTangentAt(u), L = 1.7 + (i * 7 % 4) * 0.5, a = Math.atan2(t.y, t.x);
      A(STROKE, p.x, 0.085, -p.y, LINE, a, 0, 0, [L, 1, 0.8]);
      if (i % 3 === 0) A(STROKE, p.x + t.y * 1.5, 0.085, -p.y + t.x * 1.5, LINE, a + 0.12, 0, 0, [L * 0.75, 1, 0.6]);
    }
    for (const [u, off, r, a] of [[0.2, 1.7, 1.15, 0.4], [0.33, -1.5, 1.4, 2.6], [0.47, 1.6, 1.25, 1.2], [0.6, -1.3, 1.0, 3.4], [0.73, 1.2, 0.85, 0.2]]) {      // the curls, one inside the other
      const p = edge.getPointAt(u), t = edge.getTangentAt(u);
      for (const [k2, a2] of [[1, 0], [0.62, 1.5], [0.3, 3]]) A(CURL, p.x + t.y * off, 0.085, -p.y + t.x * off, LINE, a + a2, 0, 0, [r * k2, 1, r * k2]);
    }
  });

  // ==================== VISOČICA, THE "PYRAMID" ====================
  const pyrGeo = new THREE.CylinderGeometry(PTOP * Math.SQRT2, PH * Math.SQRT2, PHT, 4, 1); pyrGeo.rotateY(Math.PI / 4);
  A(pyrGeo, 0, PY0 + PHT / 2, PZ, { tag: 'piramida', col: '#8fae58', bleed: '#668636', pat: PAT.grass, orb: 'piramida' });
  // the forest ('suma') on its faces
  b.object(() => {
    for (let i = 0; i < 260; i++) {
      const x = rr(-64, 64), z = PZ + rr(-64, 64), d = Math.max(Math.abs(x), Math.abs(z - PZ));
      if (d < 12 || d > 64) continue;
      if (x > -36 && x < 30 && z > -118 && z < -48 && Math.abs(z - PZ) > Math.abs(x)) continue;      // (the south face's path, lookout and dig stay clear)
      const y = pyrY(x, z), s = rr(0.7, 1.0);
      A(G.CYL, x, y + 1.0 * s, z, { tag: 'suma', col: PAL.WOOD_D[0], bleed: PAL.WOOD_D[1], solid: false }, 0, 0, 0, [0.2 * s, 2.4 * s, 0.2 * s]);
      A(G.ICO, x, y + 2.8 * s, z, { tag: 'suma', col: i % 3 ? '#5f9a46' : '#7aae50', bleed: '#3f6e2c', hull: true, sway: 0.1, solid: false }, 0, 0, 0, [1.8 * s, 1.6 * s, 1.8 * s]);
    }
  });
  // the path ('staza'): steps up the south face
  b.object(() => {
    const SZ = { tag: 'staza', col: '#d9bb7e', bleed: '#9c7a40', pat: PAT.cobble, ps: 0.8, orb: 'staza' };
    const pts = [[-25, -52], [20, -64], [-15, -78], [12, -92], [-6, -104], [0, -114]];
    for (let s = 0; s < pts.length - 1; s++) {
      const [x0, z0] = pts[s], [x1, z1] = pts[s + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2.0);
      for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; box(2.6, 1.8, 2.2, x, pyrY(x, z) - 0.75, z, SZ, Math.atan2(x1 - x0, z1 - z0)); }
    }
  });
  // the lookout ('vidikovac') halfway up
  const VK = [-30, pyrY(-30, -78) + 0.6, -78];
  b.object(() => {
    const W = { tag: 'vidikovac', col: '#9a6c3e', bleed: '#6b4826', orb: 'vidikovac' };
    box(5, 0.3, 4, VK[0], VK[1], VK[2], { ...W, pat: PAT.planks, ps: 3 });
    for (const [ox, oz] of [[-2.3, 1.8], [2.3, 1.8]]) box(0.2, 4, 0.2, VK[0] + ox, VK[1] - 2, VK[2] + oz, W);
    box(5, 0.1, 0.1, VK[0], VK[1] + 1.0, VK[2] + 1.95, { ...W, wall: true });
    for (const ox of [-2.4, 0, 2.4]) box(0.1, 1.0, 0.1, VK[0] + ox, VK[1] + 0.5, VK[2] + 1.95, { ...W, wall: true });
  });
  // the summit ('vrh'): a little stone pillar
  b.object(() => {
    const VR = { tag: 'vrh', col: '#e3dac6', bleed: '#bcb09a', pat: PAT.blocks, ps: 1.4 };
    box(1.2, 1.6, 1.2, 1.6, PY0 + PHT + 0.8, PZ - 1.6, VR);
    A(G.CONE4, 1.6, PY0 + PHT + 1.9, PZ - 1.6, VR, Math.PI / 4, 0, 0, [0.9, 0.6, 0.9]);
  });
  // the dig at its foot: stepped stone blocks ('blok'), the archaeologist ('arheolog'), shovel ('lopata'), wheelbarrow ('kolica'), brush ('cetka')
  b.object(() => {
    // two giant steps (a third lies under the ground), each two courses of great slabs laid side by side, their joints not over one another: every slab hewn for itself, the edges broken,
    // a corner gone here and there, in its own shade of the pale stone
    const parts = [], SH = [['#d8cdb2', '#9f9376'], ['#c8bca0', '#91856a'], ['#e0d7c0', '#aba082'], ['#cfc2a4', '#988c70']];
    let k = 0;
    for (const [z, top, courses] of [[-54.2, 3.9, [[1.05, [3.1, 2.6, 3.4, 2.9, 3.2, 2.8]], [1.6, [2.2, 3.4, 2.8, 3.3, 2.7, 3.6]]]], [-56.4, 6.2, [[1.15, [2.7, 3.3, 3.0, 2.5, 3.5, 3.0]], [1.5, [3.4, 2.6, 3.2, 3.6, 2.4, 2.8]]]]]) {
      parts.push([bx(24, top - 1.4, z - 0.12, 17.9, 2.6, 1.96), '#6f6650', '#4e4736']);      // (what shows in the joints)
      let y = top;
      for (const [h, widths] of courses) {
        let x = 15; y -= h;
        for (const w of widths) {
          const W = w - 0.08, H = h - (y + h < top ? 0.06 : 0), D = 2.2 - hash(k, 2) * 0.09, c = 0.04 + hash(k, 3) * 0.05, cut = [[0, 1, 1, (H / 2 + D / 2) / Math.SQRT2 - c], [1, 0, 1, (W / 2 + D / 2) / Math.SQRT2 - c * 0.8], [-1, 0, 1, (W / 2 + D / 2) / Math.SQRT2 - c * 0.8], [hash(k, 4) * 0.05 - 0.025, 0, 1, D / 2 - 0.02]];
          if (y + h >= top) cut.push([1, 1, 0, (W / 2 + H / 2) / Math.SQRT2 - c * 0.7], [-1, 1, 0, (W / 2 + H / 2) / Math.SQRT2 - c * 0.7]);
          if (k % 4 === 1) { const sx = k % 8 === 1 ? 1 : -1; cut.push([sx, 0.8, 1, (W / 2 + H / 2 * 0.8 + D / 2) / Math.hypot(1, 0.8, 1) - 0.1 - hash(k, 5) * 0.1]); }
          parts.push([put(hewn(W, H, D, cut), x + w / 2, y, z - 1.1 + D / 2), ...SH[(k * 3 + (k >> 2)) % 4]]);
          x += w; k++;
        }
      }
    }
    A(tinted(parts), 0, 0, 0, { tag: 'blok', edge: 40, hull: false, solid: false }); b.nAdd += 2;      // (three boxes before: whatever comes after keeps its number)
    for (const [z, top] of [[-52, 1.6], [-54.2, 3.9], [-56.4, 6.2]]) b.block(G.BOX, mat4(24, (top - 2) / 2, z, 0, 0, 0, [18, top + 2, 2.2]), { tag: 'blok' });      // (the steps are as solid as they were, and as even on top)
    box(20, 0.1, 7, 24, TOWN_Y + 0.05, -47, { tag: 'town', col: '#b89a72', bleed: '#8c7048' });
  });
  people.push({ kind: 'watch', x: 9.4, y: TOWN_Y + 0.04, z: -43.6, ry: Math.PI, tag: 'posjetioci', top: '#c8a060' });      // (one who looks up at the hill; the archaeologist comes at the end, with a hat)
  b.object(() => {
    // a spade stuck in the earth: the blade, its socket, the handle that goes into it and the grip across the top
    const W = { tag: 'lopata', col: '#9a6c3e', bleed: '#6b4826' }, IRON = { tag: 'lopata', col: '#6d747c', bleed: '#3f454c' };
    b.push(mat4(28.4, TOWN_Y, -50.8, 0.25, -0.14, 0.1));
    A(small.SPADE, 0, 0.16, 0, IRON, 0, 0, 0, [0.36, 0.54, 0.035]);
    A(G.CYL, 0, 0.45, 0, IRON, 0, 0, 0, [0.036, 0.24, 0.036]);
    A(G.CYL, 0, 0.92, 0, W, 0, 0, 0, [0.028, 0.9, 0.028]);
    for (const s of [-1, 1]) A(G.CYL, s * 0.05, 1.42, 0, { ...W, solid: false }, 0, 0, s * -0.62, [0.018, 0.17, 0.018]);
    A(G.CYL, 0, 1.49, 0, W, 0, 0, Math.PI / 2, [0.026, 0.27, 0.026]);
    b.pop();
  });
  b.object(() => {
    const KO = { tag: 'kolica', col: '#3f7a9a', bleed: '#28526a' };
    A(TRAY, 16.6, TOWN_Y + 0.62, -46, { tag: 'kolica', edge: 40, hull: false, solid: false, jitter: 0.008 }, 0, -0.08, 0);      // (a box before; it is as solid as that was)
    b.block(G.BOX, mat4(16.6, TOWN_Y + 0.62, -46, 0, -0.08, 0, [1.0, 0.45, 1.4]), { tag: 'kolica' });
    A(new THREE.TorusGeometry(0.28, 0.07, 6, 12), 16.6, TOWN_Y + 0.45, -44.9, { tag: 'kolica', col: '#2b2e32', bleed: '#16181a' }, Math.PI / 2);      // (it stands on the earth of the dig; its spokes come at the end)
    for (const s of [-1, 1]) box(0.06, 0.06, 1.6, 16.6 + s * 0.42, TOWN_Y + 0.7, -46.9, { tag: 'kolica', col: '#9a6c3e', bleed: '#6b4826' }, 0, 0.25, 0);
    for (const s of [-1, 1]) box(0.06, 0.4, 0.06, 16.6 + s * 0.4, TOWN_Y + 0.2, -46.4, KO);
  });
  b.object(() => {
    // a flat brush: a handle with a round end, the metal band, the bristles
    b.push(mat4(20.3, TOWN_Y, -51.75, 1.15));
    A(G.CYL, 0, 0.055, -0.21, { tag: 'cetka', col: '#b5492f', bleed: '#7e2a18' }, 0, Math.PI / 2, 0, [0.036, 0.36, 0.024]);
    A(G.SPHERE, 0, 0.055, -0.4, { tag: 'cetka', col: '#b5492f', bleed: '#7e2a18', solid: false }, 0, 0, 0, [0.05, 0.03, 0.06]);
    box(0.17, 0.066, 0.11, 0, 0.05, 0.0, { tag: 'cetka', col: '#8f979e', bleed: '#565e66' });
    A(small.BRISTLES, 0, 0.047, 0.16, { tag: 'cetka', col: '#e9cf86', bleed: '#b08a3a' }, 0, 0, 0, [0.24, 0.058, 0.24]);
    b.pop();
  });

  // ==================== THE RAVNE TERRACE AND ITS TUNNELS ====================
  // open spaces under the terrace: corridors (to CEIL) and chambers (to CEIL_K)
  const OPEN = [
    { x: [-158, -82], z: [88.5, 91.5], c: CEIL },          // the main tunnel, in from the entrance at x -82
    { x: [-158, -150], z: [85, 95], c: CEIL_K },           // its end chamber
    { x: [-111.5, -108.5], z: [91.5, 106], c: CEIL },      // the side tunnel south
    { x: [-116, -104], z: [106, 114], c: CEIL_K },         // the megalith chamber
    { x: [-133.5, -130.5], z: [74, 88.5], c: CEIL },       // the side tunnel north
    { x: [-138, -126], z: [66, 74], c: CEIL_K },           // the guide's chamber
  ];
  // the solid terrace around them, band by band in z
  const TER = { tag: 'hills', col: '#a8956e', bleed: '#7c6c4c', pat: PAT.blocks, ps: 0.45 };
  b.object(() => {
    const zs = [56, 66, 74, 85, 88.5, 91.5, 95, 106, 114, 124];
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i], z1 = zs[i + 1], zm = (z0 + z1) / 2;
      const holes = OPEN.filter((o) => zm > o.z[0] && zm < o.z[1]).map((o) => o.x).sort((a, c) => a[0] - c[0]);
      let x = -180;
      for (const [hx0, hx1] of [...holes, [-82, -82]]) { if (hx0 > x + 0.01) box(hx0 - x, TT + 2, z1 - z0, (x + hx0) / 2, (TT - 2) / 2, zm, TER); x = Math.max(x, hx1); }
    }
    for (const o of OPEN) box(o.x[1] - o.x[0], TT - o.c, o.z[1] - o.z[0], (o.x[0] + o.x[1]) / 2, (o.c + TT) / 2, (o.z[0] + o.z[1]) / 2, TER);
    box(98, 0.2, 68, -131, TT + 0.1, 90, { tag: 'hills', col: '#94b85a', bleed: '#6a9036', pat: PAT.grass });
  });
  A(G.HEMI, -135, TT, 90, { tag: 'hills', col: '#8fb056', bleed: '#668a34', pat: PAT.grass, hull: true }, 0, 0, 0, [38, 20, 28]);
  // the tunnel's own walls of dry stone ('tunel'), its timber supports ('podgrada') and lamps ('lampa')
  b.object(() => {
    const TU = { tag: 'tunel', col: '#b8a684', bleed: '#8a785a', pat: PAT.blocks, ps: 1.2, solid: false };
    for (const o of OPEN) {
      const cx = (o.x[0] + o.x[1]) / 2, cz = (o.z[0] + o.z[1]) / 2, w = o.x[1] - o.x[0], d = o.z[1] - o.z[0], h = o.c - TOWN_Y;
      box(w, 0.06, d, cx, TOWN_Y + 0.03, cz, { ...TU, col: '#9c8a6a', bleed: '#74644a', pat: PAT.cobble, solid: true });
      box(w, 0.06, d, cx, o.c - 0.03, cz, TU);
      if (w > d) for (const z of [o.z[0] + 0.03, o.z[1] - 0.03]) box(w, h, 0.06, cx, TOWN_Y + h / 2, z, TU);
      else for (const x of [o.x[0] + 0.03, o.x[1] - 0.03]) box(0.06, h, d, x, TOWN_Y + h / 2, cz, TU);
    }
  });
  const frames = [];
  for (let x = -88; x >= -146; x -= 6) if (Math.abs(x + 110) > 3 && Math.abs(x + 132) > 3) frames.push(['x', x, 90]);
  for (const z of [96, 102]) frames.push(['z', -110, z]);
  for (const z of [84, 79]) frames.push(['z', -132, z]);
  b.object(() => {
    const PG = { tag: 'podgrada', col: '#8a6238', bleed: '#5e4020', solid: false };
    for (const [axis, x, z] of frames) {
      if (axis === 'x') { for (const oz of [-1.32, 1.32]) box(0.2, 2.9, 0.2, x, TOWN_Y + 1.45, z + oz, PG); box(0.22, 0.22, 2.9, x, CEIL - 0.14, z, PG); }
      else { for (const ox of [-1.32, 1.32]) box(0.2, 2.9, 0.2, x + ox, TOWN_Y + 1.45, z, PG); box(2.9, 0.22, 0.22, x, CEIL - 0.14, z, PG); }
    }
  });
  b.object(() => {
    for (const [axis, x, z] of frames.filter((f, i) => i % 2 === 0)) {      // a lantern on a cord: a dark cap, the lit glass, the ring under it
      const lx = x + (axis === 'z' ? 0 : 0.34), lz = z + (axis === 'z' ? 0.34 : 0), IR = { tag: 'lampa', col: '#4a4540', bleed: '#2a2622', solid: false };
      A(LANTERN, lx, CEIL - 0.02, lz, { ...IR, edge: 40, jitter: 0.004 }); b.nAdd += 7;      // (eight pieces each before)
    }
  });
  // the megalith ('megalit') in its chamber, the guide ('vodic') in his
  b.object(() => {
    // (one rough grey stone, higher than a man: as a smooth brown box it looked like a crate. Its cracks and what has broken off it come at the end)
    A(MEGALITH, -110.4, TOWN_Y, 111.3, { tag: 'megalit', col: '#b3b2ab', bleed: '#6f6f6b', edge: 12 }, 0.05);
    A(LUMP, -113.2, TOWN_Y, 108.0, { tag: 'megalit', col: '#a6a59e', bleed: '#676763', edge: 12 }, 0.4);
  });
  people.push({ kind: 'watch', x: -134.4, y: TOWN_Y + 0.07, z: 68.2, ry: 1.95, tag: 'posjetioci', top: '#5f86a8' });      // (one of those who listen; the guide himself comes at the end)
  // the entrance ('ulaz'): a little roofed wooden porch at the tunnel mouth
  b.object(() => {
    const UL = { tag: 'ulaz', col: '#9a6c3e', bleed: '#6b4826' };
    for (const oz of [-1.6, 1.6]) box(0.3, 3.4, 0.3, -79, TOWN_Y + 1.7, 90 + oz, UL);
    for (const oz of [-1.6, 1.6]) box(0.3, 3.2, 0.3, -81.85, TOWN_Y + 1.6, 90 + oz, UL);
    box(3.6, 0.3, 0.3, -80.4, TOWN_Y + 3.3, 88.4, UL); box(3.6, 0.3, 0.3, -80.4, TOWN_Y + 3.3, 91.6, UL);
    A(gableRoofGeo(4.4, 4.6, 1.4), -80.4, TOWN_Y + 3.45, 90, { tag: 'ulaz', col: SLAB[0], bleed: SLAB[1], pat: PAT.roof }, Math.PI / 2);
    box(0.1, 0.6, 2.2, -78.8, TOWN_Y + 4.2, 90, { tag: 'ulaz', col: '#f2e6c4', bleed: '#cbbd98', solid: false });
  });
  // the labyrinth ('labirint') of stones on the grass, the wooden sculpture ('skulptura')
  b.object(() => {
    // on a round lawn of its own: four rings of pale stones laid close, each with one way through (now on this side, now on that) and a row of stones across the path beside it,
    // so that whoever walks in must go round and round to reach the middle
    const LAWN = new THREE.CircleGeometry(9.4, 40).rotateX(-Math.PI / 2);
    A(LAWN, -64, TOWN_Y + 0.04, 74, { tag: 'labirint', col: '#9cc463', bleed: '#6c983c', pat: PAT.grass, solid: false, ink: false, shadow: false });
    b.block(LAWN, mat4(-64, TOWN_Y + 0.04, 74), { tag: 'riverbank' });      // (ground like the bank it lies on: the word opens in its middle and on its stones, as before)
    const parts = [], SH = [['#f6f1e4', '#b3aa94'], ['#e0d7c2', '#a0957c'], ['#ece5d4', '#aaa089']];
    const stone = (a, r, k) => { const q = 0.85 + hash(k, 5) * 0.3, m = mat4(-64 + Math.cos(a) * r, TOWN_Y + 0.12, 74 + Math.sin(a) * r, -a + (hash(k, 6) - 0.5) * 0.5, 0, 0, [0.31 * q, 0.24 * q, 0.43]); parts.push([G.ICO0.clone().applyMatrix4(m), ...SH[k % 3]]); if (k % 2 === 0) b.block(G.ICO0, m, { tag: 'labirint' }); };
    let k = 0;
    for (const [r, gap] of [[2, Math.PI], [4, 0], [6, Math.PI], [8, 0]]) {
      const n = Math.round(r * Math.PI * 2 / 0.8);
      for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, off = Math.abs(((a - gap + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (off * r > 0.75) stone(a, r, k++); }
      if (r > 2) for (const d of [0.62, 1.38]) stone(gap + 1.05 / r, r - d, k++);
    }
    A(tinted(parts), 0, 0, 0, { tag: 'labirint', ink: false, hull: true, solid: false }); b.nAdd += 86;      // (88 single stones before: whatever comes after keeps its number)
  });
  b.object(() => {
    const SK = { tag: 'skulptura', col: '#9a6c3e', bleed: '#6b4826', pat: PAT.planks, ps: 4 };
    A(G.CYL12, -64, TOWN_Y + 2.2, 100, SK, 0, 0, 0, [0.6, 4.4, 0.6]);
    A(G.SPHERE, -64, TOWN_Y + 4.9, 100, { ...SK, hull: true }, 0, 0, 0, [0.7, 0.9, 0.7]);
    for (const s of [-1, 1]) box(1.2, 0.3, 0.3, -64 + s * 0.8, TOWN_Y + 3.4, 100, SK, 0, 0, s * 0.5);
  });

  // ==================== THE TOWN (SOUTH OF THE BOSNA) ====================
  // the tannery ('kozara') by the river, hides ('koza') drying on racks, the tanner ('kozar')
  house({ x: -40, y: TOWN_Y, z: 62, w: 16, d: 7, h: 3.4, ry: Math.PI, tag: 'kozara', roof: 'tile', walls: ['#e8dcc4', '#c4b496'] });
  b.object(() => {
    for (const x of [-48, -42, -36]) {
      for (const s of [-1, 1]) box(0.16, 2.4, 0.16, x + s * 2, TOWN_Y + 1.2, 52, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
      box(4.2, 0.14, 0.14, x, TOWN_Y + 2.35, 52, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
      for (const ox of [-1.0, 0.9]) A(HIDE, x + ox, TOWN_Y + 1.46, 52, { tag: 'koza', col: ox < 0 ? '#9a6238' : '#b07a48', bleed: '#6e4220' }, 0, 0, rr(-0.1, 0.1), [1.2, 0.98, 1]);
    }
  });
  people.push({ kind: 'visMason', x: -31.4, y: TOWN_Y + 0.04, z: 55.4, ry: Math.PI, tag: 'kozar', top: '#6a5a4a' });      // (punch and mallet, over the hide on his bench)
  // the leather shops along the street: bags ('torba'), jackets ('jakna'), opanci, belts ('kais')
  const stall = (x, z) => {
    for (const ox of [-1.4, 1.4]) for (const oz of [-0.6, 0.6]) box(0.12, 2.6, 0.12, x + ox, TOWN_Y + 1.3, z + oz, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(3.4, 0.14, 1.8, x, TOWN_Y + 2.65, z, { tag: 'props', col: '#b8452c', bleed: '#86301c', pat: PAT.roof });
    box(3.0, 0.1, 0.1, x, TOWN_Y + 2.2, z - 0.55, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(3.0, 0.8, 1.0, x, TOWN_Y + 0.4, z + 0.2, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
  };
  b.object(() => { stall(-30, 76); for (const ox of [-0.9, 0, 0.9]) { 
    // a satchel on its strap: the bag, round at the bottom, the flap over its front with a buckle
    const LT = { tag: 'torba', col: ox ? '#8a5228' : '#a8642e', bleed: '#5e3416' }, DK = { tag: 'torba', col: '#6b3a1a', bleed: '#43220d', solid: false };
    box(0.62, 0.34, 0.2, -30 + ox, TOWN_Y + 1.62, 75.45, LT);
    A(G.CYL12, -30 + ox, TOWN_Y + 1.47, 75.45, LT, 0, 0, Math.PI / 2, [0.12, 0.6, 0.1]);
    box(0.64, 0.24, 0.05, -30 + ox, TOWN_Y + 1.7, 75.34, DK);
    A(G.CYL12, -30 + ox, TOWN_Y + 1.59, 75.34, DK, 0, Math.PI / 2, 0, [0.2, 0.048, 0.13]);
    box(0.09, 0.08, 0.03, -30 + ox, TOWN_Y + 1.52, 75.31, { ...DK, col: '#dcb14a', bleed: '#9c7420' });
    for (const s of [-1, 1]) box(0.045, 0.52, 0.045, -30 + ox + s * 0.15, TOWN_Y + 2.0, 75.45, DK, 0, 0, s * 0.55);
  } });
  b.object(() => { stall(-22, 76); for (const ox of [-0.8, 0.8]) {
    // a leather jacket on its hanger: shoulders, sleeves with cuffs, a turned-down collar, the zip and two slanting pockets
    const x = -22 + ox, JK = { tag: 'jakna', col: ox < 0 ? '#7a4a2c' : '#4e4a52', bleed: ox < 0 ? '#4c2a16' : '#2b2830' }, D = { ...JK, col: ox < 0 ? '#5a331c' : '#37343c', solid: false }, Z = { ...JK, col: '#d9c79a', bleed: '#a08a54', solid: false, ink: false };
    box(0.72, 0.92, 0.16, x, TOWN_Y + 1.5, 75.45, JK);
    for (const s of [-1, 1]) {
      box(0.42, 0.13, 0.15, x + s * 0.21, TOWN_Y + 1.98, 75.45, JK, 0, 0, s * -0.22);
      box(0.19, 0.84, 0.15, x + s * 0.47, TOWN_Y + 1.52, 75.45, JK, 0, 0, s * 0.13);
      box(0.2, 0.09, 0.165, x + s * 0.525, TOWN_Y + 1.12, 75.45, D, 0, 0, s * 0.13);
      box(0.2, 0.2, 0.03, x + s * 0.1, TOWN_Y + 1.92, 75.355, D, 0, 0, s * 0.55);
      box(0.17, 0.028, 0.012, x + s * 0.2, TOWN_Y + 1.36, 75.364, Z, 0, 0, s * 0.45);
    }
    box(0.026, 0.8, 0.012, x, TOWN_Y + 1.45, 75.364, Z);
    box(0.74, 0.08, 0.175, x, TOWN_Y + 1.06, 75.45, D);
    box(0.03, 0.17, 0.03, x, TOWN_Y + 2.12, 75.45, D);
  } });
  b.object(() => { stall(-14, 76); for (const ox of [-0.95, 0, 0.95]) { 
    // a pair: the sole, the shoe with the dark opening for the foot, the toe that turns up and back
    for (const s of [-1, 1]) {
      const OP = { tag: 'opanci', col: ox ? '#b0703e' : '#8a4e28', bleed: '#70441e' };
      b.push(mat4(-14 + ox * 0.98 + s * 0.07, TOWN_Y + 0.8, 75.84 + s * 0.15, 1.05 + s * 0.08));
      A(G.ICO, 0, 0.075, 0, { ...OP, hull: true, edge: 60 }, 0, 0, 0, [0.108, 0.088, 0.255]);
      A(G.ICO, 0, 0.125, 0.085, { ...OP, col: '#3f2413', bleed: '#2a160a', solid: false, ink: false }, 0, 0.08, 0, [0.08, 0.045, 0.135]);
      A(TOE, 0, 0.105, -0.225, { ...OP, solid: false, edge: 80, hull: true }, Math.PI / 2, 0, -Math.PI / 2, 1);
      box(0.19, 0.016, 0.045, 0, 0.152, -0.075, { ...OP, col: '#f0d9a8', bleed: '#c9a566', solid: false, ink: false }, 0, 0.3, 0);
      b.pop();
    }
  } });
  b.object(() => {
    stall(-6, 76);
    // six belts hang from the rail by their buckles, two more stand rolled up on the counter
    A(BELTS, -6, TOWN_Y + 2.15, 75.45, { tag: 'kais', edge: 40, hull: false, jitter: 0.006, solid: false }); b.nAdd += 11;      // (twelve pieces before)
    for (let i = 0; i < 6; i++) b.block(G.BOX, mat4(-7.2 + i * 0.48, TOWN_Y + 1.6, 75.45, 0, 0, 0, [0.13, 1.1, 0.04]), { tag: 'kais' });
    for (const [x, z] of [[-6.48, 76.0], [-5.5, 76.05]]) b.block(G.BOX, mat4(x, TOWN_Y + 0.98, z, 0, 0, 0, [0.36, 0.36, 0.16]), { tag: 'kais', wall: true });
  });
  // the ćevapi grill: a table with a plate of ćevapi ('cevapi') in somun ('somun')
  house({ x: 4, y: TOWN_Y, z: 62, w: 7, d: 5.6, h: 3.1, ry: Math.PI, tag: 'town', roof: 'tile' });
  b.object(() => {
    A(G.CYL12, 4, TOWN_Y + 0.4, 53.4, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.12, 0.8, 0.12]);
    A(G.CYL16, 4, TOWN_Y + 0.82, 53.4, { tag: 'props', col: '#f2eee4', bleed: '#d2ccbd' }, 0, 0, 0, [0.75, 0.05, 0.75]);
    // a plate with a blue rim, on it the lower half of a somun cut open, the ćevapi on that, chopped onion beside them (plate and onion stay a drawing until the end)
    A(mergeGeometries([put(PLATE, 0, 0, 0, [1.95, 1.5, 1.95]), put(ONION, 0.26, 0.05, -0.2, 1, 0.6)]), 3.66, TOWN_Y + 0.846, 53.4, { tag: 'props', edge: 40, jitter: 0.004, solid: false });
    A(SOMUN_BED, 3.6, TOWN_Y + 0.872, 53.44, { tag: 'somun', ink: false, hull: true, solid: false });
    A(CEVAPI, 3.6, TOWN_Y + 0.947, 53.44, { tag: 'cevapi', ink: false, hull: true, solid: false }, 0.12); b.nAdd += 4;      // (five single ones before)
    b.block(G.CYL16, mat4(3.66, TOWN_Y + 0.876, 53.4, 0, 0, 0, [0.41, 0.06, 0.41]), { tag: 'props' });
    b.block(G.CYL12, mat4(3.6, TOWN_Y + 0.91, 53.44, 0, 0, 0, [0.31, 0.075, 0.31]), { tag: 'somun' });
    b.block(G.BOX, mat4(3.6, TOWN_Y + 1.0, 53.44, 0.12, 0, 0, [0.6, 0.11, 0.36]), { tag: 'cevapi' });
    for (const oz of [-1.1, 1.1]) box(0.5, 0.5, 0.5, 4, TOWN_Y + 0.25, 53.4 + oz, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
  });
  smoke.push(V(6.4, TOWN_Y + 6.2, 63));
  // the footbridge ('most') over the Fojnica
  b.object(() => {
    const MO = { tag: 'most', col: '#9a6c3e', bleed: '#6b4826' };
    box(F1 - F0 + 3, 0.3, 3, (F0 + F1) / 2, TOWN_Y + 0.6, 80, { ...MO, pat: PAT.planks, ps: 3 });
    for (const oz of [-1.4, 1.4]) { box(F1 - F0 + 3, 0.1, 0.1, (F0 + F1) / 2, TOWN_Y + 1.7, 80 + oz, { ...MO, wall: true }); for (let x = F0 - 1; x <= F1 + 1.01; x += 2.25) box(0.1, 1.1, 0.1, x, TOWN_Y + 1.2, 80 + oz, { ...MO, wall: true }); }
    for (const x of [F0 + 4, F1 - 4]) box(0.5, TOWN_Y + 1.2, 0.5, x, (TOWN_Y + 0.45) / 2 - 0.4, 80, { tag: 'most', col: STONE[0], bleed: STONE[1] });
    for (const s of [-1, 1]) {      // a stone under each end on the bank, and the boards up to it
      box(1.2, 0.6, 2.9, (F0 + F1) / 2 + s * 8.8, TOWN_Y + 0.2, 80, { tag: 'most', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.8 });
      box(2.5, 0.16, 2.8, (F0 + F1) / 2 + s * 10.6, TOWN_Y + 0.29, 80, { ...MO, pat: PAT.planks, ps: 3 }, 0, 0, s * -0.32);
    }
  });
  // the mosque ('dzamija') with its minaret
  b.object(() => {
    const DZ = { tag: 'dzamija', col: WHITE[0], bleed: WHITE[1] };
    box(9, 6, 9, -12, TOWN_Y + 3, 98, DZ);
    A(hipRoofGeo(10.4, 10.4, 3.4), -12, TOWN_Y + 6, 98, { tag: 'dzamija', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    A(G.CYL12, -6.2, TOWN_Y + 8, 103.4, DZ, 0, 0, 0, [0.9, 16, 0.9]);
    A(G.CYL12, -6.2, TOWN_Y + 12.6, 103.4, DZ, 0, 0, 0, [1.35, 0.3, 1.35]);
    A(G.CONE8, -6.2, TOWN_Y + 17.8, 103.4, { tag: 'dzamija', col: '#7d8790', bleed: '#58616a' }, 0, 0, 0, [0.95, 3.6, 0.95]);
    box(0.2, 2.8, 1.6, -7.45, TOWN_Y + 1.4, 98, { tag: 'dzamija', col: '#4a3120', solid: false });
  });
  // the Franciscan monastery ('samostan') and its church tower ('toranj')
  b.object(() => {
    const SA = { tag: 'samostan', col: '#f0e2c4', bleed: '#c8b896' };
    box(26, 10, 12, 74, TOWN_Y + 5, 104, SA);
    A(hipRoofGeo(27.4, 13.4, 3.4), 74, TOWN_Y + 10, 104, { tag: 'samostan', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    for (let f = 0; f < 3; f++) for (let i = 0; i < 9; i++) box(1.0, 1.4, 0.2, 63 + i * 2.75, TOWN_Y + 1.6 + f * 3.2, 97.9, { tag: 'samostan', col: '#4a3525', solid: false });
    box(9, 8, 14, 56, TOWN_Y + 4, 106, SA);
    A(gableRoofGeo(15, 10, 3.4), 56, TOWN_Y + 8, 106, { tag: 'samostan', col: TILE[0], bleed: TILE[1], pat: PAT.roof }, Math.PI / 2);
  });
  b.object(() => {
    const TO = { tag: 'toranj', col: '#f0e2c4', bleed: '#c8b896' };
    box(4.4, 20, 4.4, 56, TOWN_Y + 10, 97, TO);
    for (const [ox, oz, w, d] of [[0, -2.22, 1.4, 0.08], [0, 2.22, 1.4, 0.08], [-2.22, 0, 0.08, 1.4], [2.22, 0, 0.08, 1.4]]) box(w, 2.2, d, 56 + ox, TOWN_Y + 17.4, 97 + oz, { tag: 'toranj', col: '#2a2420', bleed: '#16120f', solid: false });
    A(G.CONE4, 56, TOWN_Y + 23.2, 97, { tag: 'toranj', col: '#7a8a84', bleed: '#55645e' }, Math.PI / 4, 0, 0, [3.4, 6.4, 3.4]);
    A(G.CYL, 56, TOWN_Y + 27.0, 97, { tag: 'toranj', col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.06, 1.4, 0.06]);
    box(5.2, 0.3, 5.2, 56, TOWN_Y + 15.9, 97, { tag: 'toranj', col: '#d8ccaa', bleed: '#ae9f7c' });
  });

  // ==================== VISITORS AT THE FOOT OF THE HILL (NORTH OF THE BOSNA) ====================
  box(44, 0.1, 18, -40, TOWN_Y + 0.05, -31, { tag: 'town', col: '#8a8a88', bleed: '#646462' });
  b.object(() => {      // the tour bus ('autobus')
    // (its front to the east, so that the side with the doors is the one seen from the car park)
    A(BUS, -40, TOWN_Y + 0.1, -30, { tag: 'autobus', edge: 40, hull: false, solid: false }, Math.PI / 2); b.nAdd += 18;      // (nineteen pieces before)
    b.block(G.BOX, mat4(-40, TOWN_Y + 1.9, -30, 0, 0, 0, [11, 3.0, 2.6]), { tag: 'autobus' });      // (as solid as the box it was: the bird lands on its roof)
  });
  b.object(() => {      // the souvenir stall ('suvenir') and its postcards ('razglednica')
    box(3.2, 0.9, 1.2, -14, TOWN_Y + 0.45, -30, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    // what visitors take home: little pyramids on their feet, a snow globe and a mug with the pyramid
    A(SOUVENIRS, -14, TOWN_Y + 0.902, -30, { tag: 'suvenir', edge: 40, jitter: 0.005, solid: false }); b.nAdd += 11;      // (twelve pieces before)
    b.block(G.CYL12, mat4(-15.08, TOWN_Y + 1.21, -29.98, 0, 0, 0, [0.26, 0.62, 0.26]), { tag: 'suvenir' }); b.block(G.CYL12, mat4(-13.64, TOWN_Y + 1.05, -29.94, 0, 0, 0, [0.16, 0.3, 0.16]), { tag: 'suvenir' });
    for (const [x, z, s, a] of [[-14.36, -30.04, 0.36, 0.12], [-13.02, -30.06, 0.27, -0.15], [-13.34, -29.64, 0.17, 0.3]]) { b.block(G.BOX, mat4(x, TOWN_Y + 0.935, z, a, 0, 0, [s * 1.7, 0.07, s * 1.7]), { tag: 'suvenir' }); b.block(G.CONE4, mat4(x, TOWN_Y + 0.97 + s / 2, z, a + Math.PI / 4, 0, 0, [s, s, s]), { tag: 'suvenir' }); }
    box(0.1, 1.6, 0.1, -11.6, TOWN_Y + 0.8, -30, { tag: 'props', col: '#5a5e64', bleed: '#383b40' });
    for (let i = 0; i < 6; i++) {      // each one a white card with its picture: the sky, the hill that looks like a pyramid, the sun
      const x = -11.6 + (i % 2 ? 0.28 : -0.28), y = TOWN_Y + 0.7 + Math.floor(i / 2) * 0.42, C = { tag: 'razglednica', solid: false, ink: false };
      box(0.5, 0.36, 0.04, x, y, -29.9, { tag: 'razglednica', col: '#f6efdc', bleed: '#b9ab8c' });
      box(0.43, 0.29, 0.03, x, y, -29.875, { ...C, col: ['#7ab8e0', '#f2b45c', '#9ad0e6'][i % 3], bleed: ['#4a86b8', '#cf7d2c', '#5f9fc4'][i % 3] });
      A(G.CONE4, x + 0.03, y - 0.045, -29.858, { ...C, col: ['#6f9a3c', '#8a6a3a', '#5f9a46'][i % 3], bleed: '#3f6426' }, 0, 0, 0, [0.17, 0.19, 0.022]);
      A(G.CYL, x - 0.13, y + 0.08, -29.855, { ...C, col: '#fff0a8', bleed: '#e8b83a' }, 0, Math.PI / 2, 0, [0.036, 0.008, 0.036]);
    }
  });
  b.object(() => {      // the trail map ('karta') on its board
    for (const ox of [-1.2, 1.2]) box(0.16, 2.4, 0.16, -30 + ox, TOWN_Y + 1.2, -46, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(2.6, 1.6, 0.12, -30, TOWN_Y + 1.9, -46, { tag: 'karta', col: '#e8dfc4', bleed: '#c4b896' });
    // on it: the hill in the middle, the red path that climbs it in zigzags, the two rivers in blue, the town's roofs
    // on it, as on any map: the hill drawn from above in rings of height, the red dotted path that climbs it from the pin "you are here", the two rivers in blue, the town's roofs,
    // a compass star and a scale (no word on it)
    {
      const GRN = [['#cfe3a4', '#9ab86a'], ['#b2d182', '#7fa450'], ['#93bd62', '#648e3a'], ['#d2b077', '#a07f45']], RED = ['#d2382c', '#94201a'], BLU = ['#3f8fc4', '#22608e'], K = ['#3a3430', '#1f1b18'], parts = [];
      const disc = (x, y, rx, ry, z, c, a = 0) => [G.CYL16.clone().scale(rx, 0.006, ry).rotateY(a).rotateX(Math.PI / 2).translate(x, y, z), ...c], line = (pts, w, z, c) => pts.slice(1).map(([x, y], i) => { const [u, v] = pts[i], L = Math.hypot(x - u, y - v); return [bx((x + u) / 2, (y + v) / 2, z, L + w * 0.6, w, 0.006, 0, 0, Math.atan2(y - v, x - u)), ...c]; });
      [[0.66, 0.5], [0.5, 0.37], [0.33, 0.24], [0.16, 0.11]].forEach(([rx, ry], i) => parts.push(disc(-0.38 + i * 0.03, 0.14 + i * 0.02, rx, ry, 0.004 + i * 0.004, GRN[i], 0.12)));
      const way = [[-0.2, -0.47], [-0.62, -0.2], [-0.1, -0.08], [-0.52, 0.06], [-0.2, 0.14], [-0.3, 0.2]];
      for (let i = 0; i < way.length - 1; i++) for (let j = 0; j < 4; j++) { const [u, v] = way[i], [x, y] = way[i + 1], t = (j + 0.5) / 4; if (Math.hypot(x - u, y - v) / 4 > 0.045 || j % 2 === 0) parts.push([put(G.CYL, u + (x - u) * t, v + (y - v) * t, 0.022, [0.024, 0.006, 0.024], 0, Math.PI / 2), ...RED]); }
      parts.push(...line([[-1.2, -0.38], [-0.7, -0.5], [-0.1, -0.56], [0.45, -0.48], [1.2, -0.55]], 0.085, 0.006, BLU), ...line([[0.45, -0.5], [0.52, -0.62], [0.5, -0.74]], 0.06, 0.006, BLU));
      for (const [x, y, a] of [[0.72, -0.2, 0.2], [0.92, -0.16, -0.1], [0.8, -0.34, 0], [1.02, -0.32, 0.3], [0.62, -0.34, -0.2], [0.98, 0.0, 0.1], [0.74, -0.02, -0.3]]) parts.push([bx(x, y, 0.006, 0.12, 0.1, 0.008, 0, 0, a), '#c9583a', '#8f3520']);
      parts.push(...[0, 1, 2, 3].map((q) => [new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.045, 0), new THREE.Vector2(0.045, 0), new THREE.Vector2(0, q ? 0.17 : 0.25)])).rotateZ(-q * Math.PI / 2).translate(0.95, 0.42, 0.006), ...(q ? K : RED)]), disc(0.95, 0.42, 0.05, 0.05, 0.008, ['#f6efdc', '#b9ab8c']));
      for (let i = 0; i < 4; i++) parts.push([bx(0.48 + i * 0.15, -0.68, 0.006, 0.15, 0.045, 0.008), ...(i % 2 ? ['#f6efdc', '#b9ab8c'] : K)]);
      parts.push([put(G.CONE8, -0.2, -0.4, 0.03, [0.075, 0.2, 0.03], 0, 0, Math.PI), ...RED], [put(BALL, -0.2, -0.3, 0.03, [0.105, 0.105, 0.03]), ...RED], [put(BALL, -0.2, -0.3, 0.052, [0.045, 0.045, 0.012]), '#fdf8ec', '#d6ccb4']);
      for (const [x, y, w, h] of [[0, 0.83, 2.72, 0.07], [0, -0.83, 2.72, 0.07], [-1.33, 0, 0.07, 1.66], [1.33, 0, 0.07, 1.66]]) parts.push([bx(x, y, 0, w, h, 0.17), ...PAL.WOOD_D]);
      A(tinted(parts), -30, TOWN_Y + 1.9, -45.935, { tag: 'karta', edge: 40, hull: false, solid: false, jitter: 0.004 }); b.nAdd += 10;      // (eleven pieces before)
    }
  });
  people.push({ kind: 'photo', x: -22, y: TOWN_Y + 0.11, z: -39.7, ry: Math.PI, tag: 'turista', woman: true, scarfChoice: 'no' });
  b.object(() => {      // a bench, a backpack ('ruksak') left on it
    box(2.2, 0.1, 0.6, -26, TOWN_Y + 0.5, -22, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const ox of [-0.9, 0.9]) box(0.1, 0.5, 0.55, -26 + ox, TOWN_Y + 0.25, -22, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    // round at the top, a flap held by two straps with buckles, a pocket in front, the shoulder straps behind, a rolled mat on top
    b.push(mat4(-25.4, TOWN_Y + 0.55, -22, 0.3));
    const RU = { tag: 'ruksak', col: '#d24a2e', bleed: '#93291a' }, DR = { tag: 'ruksak', col: '#a5301c', bleed: '#6f1a0d' }, BR = { tag: 'ruksak', col: '#5a3a22', bleed: '#38220f', solid: false };
    A(G.CYL12, 0, 0.24, 0, RU, 0, 0, 0, [0.27, 0.48, 0.17]);
    A(G.HEMI, 0, 0.48, 0, { ...RU, edge: 60 }, 0, 0, 0, [0.27, 0.13, 0.17]);
    A(G.HEMI, 0, 0.42, 0.012, { ...DR, edge: 60 }, 0, 0, 0, [0.285, 0.22, 0.19]);
    A(G.CYL12, 0, 0.17, 0.13, DR, 0, 0, 0, [0.17, 0.24, 0.1]);
    for (const s of [-1, 1]) {
      box(0.045, 0.32, 0.02, s * 0.12, 0.31, 0.205, BR);
      box(0.075, 0.06, 0.03, s * 0.12, 0.27, 0.216, { ...BR, col: '#e0b84a', bleed: '#a07820' });
      box(0.06, 0.44, 0.025, s * 0.12, 0.3, -0.195, BR, 0, 0.06, s * 0.08);
    }
    A(G.CYL12, 0, 0.7, 0, { tag: 'ruksak', col: '#3f7a9a', bleed: '#28526a', hull: true }, 0, 0, Math.PI / 2, [0.085, 0.56, 0.085]);
    b.pop();
  });
  people.push({ kind: 'walk', x: -36, y: TOWN_Y + 0.04, z: -42, to: [-8, -42], speed: 0.8, tag: 'passerby' });
  // a road bridge over the Bosna to the hill
  b.object(() => {
    const RB = { tag: 'town', col: '#c8c4b8', bleed: '#9c988c' };
    box(6, 0.6, B1 - B0 + 6, -100, TOWN_Y + 1.0, (B0 + B1) / 2, { ...RB, pat: PAT.cobble, ps: 0.6 });
    for (const sx of [-2.9, 2.9]) box(0.2, 0.7, B1 - B0 + 6, -100 + sx, TOWN_Y + 1.6, (B0 + B1) / 2, { ...RB, wall: true });
    for (const z of [26, 38]) box(2, TOWN_Y + 1.5, 2, -100, (TOWN_Y + 0.1) / 2, z, RB);
    for (const s of [-1, 1]) {      // its ends rest on the banks, the road runs up to them
      box(6, 1.3, 2.9, -100, TOWN_Y + 0.15, (B0 + B1) / 2 + s * 13.5, RB);
      box(6, 0.5, 4.6, -100, TOWN_Y + 0.4, (B0 + B1) / 2 + s * 17.05, { ...RB, pat: PAT.cobble, ps: 0.6 }, 0, s * 0.31, 0);
    }
  });

  // ==================== SPRING ====================
  // cherry trees in blossom ('tresnja'); a nest with eggs ('jaje') in one; bees ('pcela')
  for (const [x, z] of [[-60, 102], [-28, 112], [20, 112], [48, 70], [92, 74], [-70, 50]]) {
    tree(x, TOWN_Y, z, 1.05, 'round', 'tresnja', BLOSSOM[0], BLOSSOM[1]);
    b.object(() => {      // fuller: smaller clouds of blossom round the big one (away from the nest)
      PUFFS[x === 20 ? 1 : 0].forEach((g, i) => A(g, x, TOWN_Y, z, { tag: 'tresnja', col: [1, 1, 0, 1, 0, 0][i] ? '#efb3c8' : BLOSSOM[0], bleed: BLOSSOM[1], hull: true, solid: false, sway: 0.12 }));
    });
    petalEmitters.push({ x, y: TOWN_Y + 4.8, z, r: 2.2 });
  }
  b.object(() => {
    // the branch grows out of the trunk of the tree at (20, 112), out over the Fojnica; the nest sits on it, its end is free (the bird lands there)
    const BR = { tag: 'tresnja', col: PAL.WOOD_D[0], bleed: PAL.WOOD_D[1] };
    for (const [p, q, r] of [[[20, 1.75, 112], [21.7, 2.36, 112.9], 0.13], [[21.6, 2.34, 112.85], [24.1, 2.44, 114.1], 0.1], [[23.0, 2.4, 113.55], [23.5, 2.85, 113.1], 0.035]]) {
      const d = V(...q).sub(V(...p)), L = d.length();
      A(G.CYL, (p[0] + q[0]) / 2, TOWN_Y + (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { ...BR, solid: r > 0.05 }, Math.atan2(d.x, d.z), Math.acos(d.y / L), 0, [r, L, r]);
    }
    const NS = { tag: 'jaje', col: '#8a6a44', bleed: '#5e4628' };
    A(G.CYL12, 22.4, TOWN_Y + 2.5, 113.25, NS, 0, 0, 0, [0.4, 0.09, 0.4]);
    A(NEST, 22.4, TOWN_Y + 2.58, 113.25, { ...NS, hull: true, edge: 60 });
    for (let i = 0; i < 9; i++) A(G.CYL, 22.4 + Math.cos(i * 0.7) * 0.42, TOWN_Y + 2.58 + (i % 3) * 0.05, 113.25 + Math.sin(i * 0.7) * 0.42, { ...NS, col: '#6b4d2c', solid: false }, -i * 0.7 + 0.5, Math.PI / 2 - 0.2, 0, [0.016, 0.42, 0.016]);      // twigs that stick out
    for (const [ox, oz, a] of [[-0.12, 0.07, 0.4], [0.13, 0.05, 2.0], [0.0, -0.13, 1.2]]) A(G.SPHERE, 22.4 + ox, TOWN_Y + 2.66, 113.25 + oz, { tag: 'jaje', col: '#8fd0e4', bleed: '#4f97b0', hull: true }, a, 0.2, 0, [0.095, 0.095, 0.13]);
  });
  // a low branch in blossom on the open side of the tree at (48, 70): the bees fly in front of it
  b.object(() => {
    const d = V(0.9, 0.55, -2.7), L = d.length();
    A(G.CYL, 48.45, TOWN_Y + 2.38, 68.65, { tag: 'tresnja', col: PAL.WOOD_D[0], bleed: PAL.WOOD_D[1] }, Math.atan2(d.x, d.z), Math.acos(d.y / L), 0, [0.08, L, 0.08]);
    for (const [ox, oy, oz, r] of [[0.1, 0, 0, 0.42], [-0.45, 0.1, 0.25, 0.34], [0.5, 0.12, 0.3, 0.36], [0.05, 0.3, 0.45, 0.4]]) A(G.ICO, 48.9 + ox, TOWN_Y + 2.7 + oy, 67.4 + oz, { tag: 'tresnja', col: '#f5c9d8', bleed: '#d5809e', hull: true, solid: false, sway: 0.06 }, 0, 0, 0, [r, r * 0.85, r]);
  });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); scene.add(g);
    const wings = winging('bee', {}, 'pcela', g, 1.6);
    // (in the open before the low branch, none of them in the tree: they circle over the place where the bird lands)
    k.flyers.push({ g, wings, c: V(47.6 + i * 0.68, TOWN_Y + 1.75 + (i % 2) * 0.5, 66.4 - (i % 2) * 0.3), rx: 0.8, rz: 0.5, ry: 0.14, speed: 1.4 + i * 0.2, phase: i * 1.6, flap: 40 });
  }
  // flowers: primroses ('jaglac'), dandelions ('maslacak'), daisies ('tratincica'); round the place where one lands they are big, each with its stalk, petals and heart
  let nFlower = 0;
  const DANDELION = mergeGeometries([[1, 0, 0], [0.8, 0.05, 0.3], [0.58, 0.1, 0.75], [0.36, 0.14, 1.2]].map(([s, y, a]) => FLOWER.clone().scale(s, 1, s).rotateY(a).translate(0, y, 0)));      // (petals over petals up to the middle, no dark heart: that was a sunflower)
  const flower = (t, x, z, h, s, petal, heart, geo = FLOWER) => {
    box(0.024, h, 0.024, x, TOWN_Y + 0.08 + h / 2, z, { tag: t, col: '#6a9a40', bleed: '#4a7028', solid: false, ink: false });
    A(geo, x, TOWN_Y + 0.08 + h, z, { tag: t, col: petal[0], bleed: petal[1], solid: false, ink: (nFlower++) % 3 === 0 && geo === FLOWER }, 0, -0.75, h * 9 % 0.5 - 0.25, [s, 1, s]);
    A(G.ICO0, x, TOWN_Y + 0.125 + h, z - 0.035, { tag: t, col: heart[0], bleed: heart[1], solid: false, ink: false }, 0, -0.75, 0, [s * 0.2, 0.05, s * 0.2]);
    for (const a of [h * 20, h * 20 + 2.6]) A(small.LEAF, x + Math.sin(a) * 0.13, TOWN_Y + 0.13, z + Math.cos(a) * 0.13, { tag: t, col: '#7fae48', bleed: '#4f7a28', solid: false, ink: false }, a, -0.25, 0, [0.09, 0.012, 0.26]);
  };
  b.object(() => {
    // primroses: clumps round the place where one lands, each a rosette of broad leaves and on it a handful of pale yellow flowers (five notched petals, a deeper yellow star at the heart);
    // single small ones farther out. (Stars with eleven points before, which were any yellow flower)
    const up = (x, z) => TOWN_Y + 0.07 + 0.12 * Math.sqrt(Math.max(0, 1 - ((x + 54) ** 2 + (z - 122) ** 2) / 10.2)), leaves = [], plain = [], drawn = [];
    let nth = 0;
    const plant = (x, z, size, n, k) => {
      const y = up(x, z), nl = n > 1 ? 7 : 3;
      for (let j = 0; j < nl; j++) { const a = j * Math.PI * 2 / nl + k, L = size * (1.2 + hash(k * 9 + j, 7) * 0.35); leaves.push(...move(PRIMLEAF, x + Math.sin(a) * size * 0.08, y + 0.014 + j * 0.002, z + Math.cos(a) * size * 0.08, [L * 0.95, L, L], a, -0.14 - hash(k + j, 8) * 0.14)); }
      for (let j = 0; j < n; j++) {
        const a = j * 2.39996 + k * 1.7, d = n > 1 ? size * (0.14 + 0.62 * Math.sqrt(j / n)) : 0, h = n > 1 ? 0.1 + 0.12 * (1 - j / n) + hash(k * 5 + j, 9) * 0.04 : 0.08, fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d, s = size * (0.8 + hash(k * 3 + j, 10) * 0.28);
        (nth++ % 3 === 0 ? drawn : plain).push(...PRIMROSE.map(([g, ...c]) => [put(g.clone().rotateY(a * 3), fx, y + h, fz - 0.02, s, 0, -0.5 - Math.sin(a) * 0.12, -Math.cos(a) * 0.28), ...c]));
        plain.push([put(STALK, fx, y, fz, [1, h, 1]), '#7fae48', '#4f7a28']);
      }
    };
    for (let i = 0; i < 24; i++) plant(-54 + rr(-3, 3), 122 + rr(-3, 3), 0.2, 1, i + 20);
    for (let i = 0; i < 11; i++) { const R = 0.75 + (i * 7 % 5) * 0.36, few = i === 5 || i === 10; plant(-54 + Math.cos(i * 2.4) * R, 122 + Math.sin(i * 2.4) * R, few ? 0.22 : 0.27, few ? 3 : 4 + (i % 3), i); }
    const PR = { tag: 'jaglac', solid: false, ink: false, shadow: false };
    A(tinted(leaves), 0, 0, 0, PR); A(tinted(plain), 0, 0, 0, PR); A(tinted(drawn), 0, 0, 0, { ...PR, ink: true, jitter: 0.004, inkFade: true });
    b.nAdd += 76; nFlower += 11;      // (79 single pieces before: the lawn under them, and whatever comes after, keeps its number)
    A(G.ICO, -54, TOWN_Y + 0.08, 122, { tag: 'jaglac', col: '#6a9a40', bleed: '#4a7028' }, 0, 0, 0, [3.2, 0.12, 3.2]);
  });
  b.object(() => { for (let i = 0; i < 50; i++) A(FLOWER, rr(80, 110), TOWN_Y + 0.11, rr(130, 150), { tag: 'maslacak', col: '#f4c42a', bleed: '#c8960e', solid: false, ink: i % 4 === 0 }, i, 0, 0, [0.42, 1, 0.42]); box(32, 0.1, 22, 95, TOWN_Y + 0.05, 140, { tag: 'maslacak', col: '#94b85a', bleed: '#6a9036', pat: PAT.grass });
    for (let i = 0; i < 17; i++) flower('maslacak', 95 + Math.cos(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 140 + Math.sin(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 0.2 + (i % 4) * 0.06, 0.34, ['#ffd62e', '#e0a014'], ['#ffd62e', '#e0a014'], DANDELION);
  });
  b.object(() => { for (let i = 0; i < 40; i++) A(FLOWER, rr(58, 76), TOWN_Y + 0.11, rr(128, 146), { tag: 'tratincica', col: '#fbfbf4', bleed: '#c5d6e4', solid: false, ink: i % 4 === 0 }, i, 0, 0, [0.4, 1, 0.4]); box(20, 0.1, 20, 67, TOWN_Y + 0.05, 137, { tag: 'tratincica', col: '#9cbe5e', bleed: '#70943a', pat: PAT.grass });
    for (let i = 0; i < 17; i++) flower('tratincica', 67 + Math.cos(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 137 + Math.sin(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 0.2 + (i % 4) * 0.06, 0.34, ['#fdfdf6', '#b9cfe0'], ['#f4c42a', '#cf8a10']);
  });
  // the frog ('zaba') on a lily pad by the bank, ducks ('patka') on the Bosna, a blackbird ('kos'), a snail ('puz')
  b.object(() => {
    A(G.CYL16, -60, 0.04, 41.6, { tag: 'riverbank', col: '#6a9a40', bleed: '#4a7028' }, 0, 0, 0, [0.9, 0.04, 0.9]);
    for (const [px, pz, r] of [[-61.5, 42.3, 0.55], [-58.8, 42.6, 0.62], [-61.0, 40.6, 0.4]]) A(G.CYL16, px, 0.035, pz, { tag: 'riverbank', col: '#7aa848', bleed: '#527a2c', solid: false }, 0, 0, 0, [r, 0.03, r]);
    // it looks out over the river, towards the one who comes
    b.push(mat4(-60, 0.06, 41.6, Math.PI + 0.35));
    A(beast('frog'), 0, 0, 0, { tag: 'zaba', orb: 'zaba', hull: true }, 0, 0, 0, 1.5);
    b.pop();
  });
  for (const [hx, hz, ph] of [[-12, 32, 0], [-8, 34, 1.3], [-14, 35, 2.6]]) {
    const g = new THREE.Group(); g.position.set(hx, 0.05, hz); g.rotation.y = 2.0 + ph * 0.75; scene.add(g);
    moving('duck', ph ? {} : { drake: true }, 'patka', g, 1.5);
    k.fish.push({ g, home: V(hx, 0.05, hz), rx: 2.2, rz: 1.2, speed: 0.25, phase: ph });
  }
  b.object(() => { A(G.CYL, -20, TOWN_Y + 0.7, 124, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.14, 1.4, 0.14]); });
  {
    const g = new THREE.Group(); g.position.set(-20, TOWN_Y + 1.4, 124); g.rotation.y = 2.5; scene.add(g);
    moving('crow', { kos: true }, 'kos', g, 0.85);
    k.birds.push({ g, ry: 2.5, phase: 0.8 });
  }
  b.object(() => {
    A(G.CYL, -56, TOWN_Y + 0.24, 48, { tag: 'props', col: STONE[0], bleed: STONE[1] }, 0.3, 0, 0, [0.72, 0.48, 0.58]);      // (a stone with a flat top)
    b.push(mat4(-56, TOWN_Y + 0.48, 48, 2.0));
    A(beast('snail'), 0, 0, 0, { tag: 'puz', orb: 'puz', hull: true }, 0, 0, 0, 1.05);
    b.pop();
  });
  // the rainbow ('duga') over the valley after a shower
  b.object(() => {
    for (const [i, c] of ['#e84a3a', '#f29a2a', '#f2dc3a', '#6ab84a', '#3a8ad8', '#7a5ac8'].entries()) A(new THREE.TorusGeometry(90 - i * 1.6, 0.8, 6, 64, Math.PI), 90, -8, -70, { tag: 'duga', col: c, bleed: c, hatch: 0, solid: false, air: true, ink: false });
  });

  // ==================== HOUSES, TREES, PEOPLE ====================
  {
    const keep = [[-50, -30, 48, 70], [-34, 0, 72, 80], [-2, 10, 50, 68], [-18, -4, 92, 108], [44, 90, 88, 112], [-182, -56, 54, 126], [-76, -52, 62, 106], [50, 112, 126, 152], [-60, -48, 116, 128], [-24, -16, 120, 128], [F0 - 6, F1 + 6, 40, 230]];
    const placed = [[-60, 102], [-28, 112], [20, 112], [48, 70], [92, 74], [-70, 50], [-56, 48]];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5) && placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 10);
    for (let x = -120; x <= 130; x += 12) for (let z = 54; z <= 190; z += 11.5) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (!free(hx, hz) || R() < 0.25) continue;
      placed.push([hx, hz]);
      house({ x: hx, y: TOWN_Y, z: hz, w: rr(6.4, 8), d: rr(5.2, 6.4), h: rr(2.9, 3.2), ry: Math.PI + rr(-0.1, 0.1), floors: R() < 0.5 ? 2 : 1, roof: 'tile' });
    }
  }
  k.hills([[-200, -40, 70, 40, 90], [200, -60, 70, 44, 90], [0, 240, 160, 30, 50], [-220, 160, 60, 30, 80], [220, 160, 60, 30, 80]], ['#8fae58', '#668636']);
  for (const [x, z, kind] of [[-90, 10, 'willow'], [-50, 12, 'willow'], [40, 12, 'willow'], [-110, 52, 'poplar'], [110, 10, 'poplar'], [-60, -10, 'round'], [10, -16, 'round'], [60, -30, 'round']]) tree(x, TOWN_Y, z, 1.1, kind, 'riverbank', '#86b04e', '#5d8634');
  people.push({ kind: 'walk', x: -36, y: TOWN_Y + 0.04, z: 72.6, to: [0, 72.6], speed: 0.85, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  people.push({ kind: 'walk', x: 21.0, y: TOWN_Y + 0.77, z: 80.4, to: [39.0, 80.4], speed: 0.8, tag: 'passerby' });
  people.push({ kind: 'chat', x: -24.6, y: TOWN_Y + 0.04, z: 72.0, ry: 0.6, tag: 'passerby' });
  people.push({ kind: 'chat', x: -23.6, y: TOWN_Y + 0.04, z: 72.8, ry: -2.4, tag: 'passerby', woman: true, scarfChoice: 'no' });

  // ==================== THE ORBS ====================
  orb('most', [(F0 + F1) / 2, TOWN_Y + 1, 80], 18, 'combo', TOWN_Y + 1.4, {
    stage: 0, at: V((F0 + F1) / 2, TOWN_Y + 3.0, 80), near: { p: [(F0 + F1) / 2, TOWN_Y + 0.75, 80], r: 2.2 },
    view: { from: [18, 6, 96], to: [42, 6, 96], look: [30, TOWN_Y + 1, 80] },
    wideView: { from: [10, 16, 104], to: [50, 16, 104], look: [30, 2, 70], lookTo: [30, 2, 70] },
  });
  orb('usce', [30, 0, 36], 14, 'wide', 0.5, { at: V(30, 2.4, 34), swim: { p: [30, 0, 34], r: 4.5 }, view: { from: [17, 8, 58], to: [30, 8.5, 60], look: [33, 0, 37] }, wideView: { from: [2, 44, 104], to: [6, 43, 101], look: [36, 0, 34], lookTo: [36, 0, 34] }, also: ['rijeke'] });
  orb('suma', [-40, 20, -96], 40, 'wide', 30, { at: V(-25, Math.max(TOWN_Y, pyrY(-25, -52)) + 2.4, -52), near: { p: [-25, Math.max(TOWN_Y, pyrY(-25, -52)) + 0.25, -52], r: 1.4 },      // (at the foot of the hill the plain is the higher of the two: its place lay a metre and a half under the grass, and nobody could open it)
    view: { from: [-70, 26, -20], to: [-40, 30, -10], look: [-40, 22, -100] }, wideView: { from: [-96, 15, -92], to: [-94, 16, -97], look: [-50, 21, -122], lookTo: [-50, 21, -122] } });
  orb('staza', [0, 30, -84], 30, 'wide', 30, { at: V(20, pyrY(20, -64) + 2.4, -64), near: { p: [20, pyrY(20, -64) + 0.25, -64], r: 1.4 }, view: { from: [-10, 34, -20], to: [20, 38, -20], look: [0, 30, -86] }, wideView: { from: [-14, 12, -24], to: [-8, 13, -22], look: [4, 20, -72], lookTo: [4, 20, -72] } });      // (from the foot of the hill: from above the steps were a railway)
  orb('vidikovac', [VK[0], VK[1], VK[2]], 5, 'close', VK[1] + 1.4, { at: V(VK[0] - 1.4, VK[1] + 2.2, VK[2] - 0.8), near: { p: [VK[0] - 1.4, VK[1] + 0.15, VK[2] - 0.8], r: 1.2 }, view: { from: [-39, 35.2, -69.7], to: [-37.8, 34.9, -68.7], look: [-30, 31.8, -77.4] }, also: ['posjetioci', 'dvogled'] });
  orb('vrh', [1.6, PY0 + PHT + 1.2, PZ - 1.6], 2.4, 'close', PY0 + PHT + 2.4, { view: { from: [-45.9, 80.2, -71.4], to: [-43.2, 79.5, -73.4], look: [0, 68, PZ] } });
  orb('blok', [24, 3, -54], 18, 'close', 7.2, { at: V(24, 9.0, -56.4), view: { from: [17.5, 7.8, -37.4], to: [27, 7.8, -37.4], look: [24, 3.4, -54.6] } });      // (nearer, and both steps whole)
  orb('arheolog', [22.6, TOWN_Y + 1, -48.7], 2.6, 'close', TOWN_Y + 2.2, { at: V(20.0, TOWN_Y + 2.2, -47.6), near: { p: [20.0, TOWN_Y, -47.6], r: 0.9 }, view: { from: [21.4, TOWN_Y + 2.9, -42.7], to: [22.3, TOWN_Y + 2.8, -43.0], look: [23.2, TOWN_Y + 0.9, -48.8] }, also: ['iskop', 'cetka', 'blok'] });
  orb('lopata', [28.4, TOWN_Y + 0.8, -50.8], 2, 'close', TOWN_Y + 1.8, { at: V(28.6, TOWN_Y + 2.0, -48.6), near: { p: [28.6, TOWN_Y, -48.6], r: 0.9 } });
  orb('kolica', [16.6, TOWN_Y + 0.6, -46], 2.4, 'close', TOWN_Y + 1.4, { at: V(14.4, TOWN_Y + 2.0, -46), near: { p: [14.4, TOWN_Y, -46], r: 0.9 }, view: { from: [20.7, TOWN_Y + 2.4, -42.4], to: [20.2, TOWN_Y + 2.25, -41.9], look: [16.6, TOWN_Y + 0.6, -46.0] } });      // (from the side: one wheel, two handles)
  orb('cetka', [20.3, TOWN_Y + 0.06, -52], 1.2, 'close', TOWN_Y + 0.6, { at: V(20.3, TOWN_Y + 2.0, -52.4), near: { p: [20.3, TOWN_Y, -52.4], r: 0.6 }, view: { from: [19.55, TOWN_Y + 0.95, -50.5], to: [20.0, TOWN_Y + 0.9, -50.35], look: [20.25, TOWN_Y + 0.06, -51.75] } });

  orb('ulaz', [-80.4, TOWN_Y + 2.4, 90], 5, 'close', TOWN_Y + 5.4, { view: { from: [-66.6, TOWN_Y + 2.3, 92.9], to: [-68.6, TOWN_Y + 2.1, 92.0], look: [-82, TOWN_Y + 2.1, 90] }, also: ['tunel'] });
  orb('tunel', [-100, TOWN_Y + 1.5, 90], 20, 'combo', TOWN_Y + 1.6, { at: V(-92, TOWN_Y + 1.6, 90), near: { p: [-92, TOWN_Y, 90], r: 1.2 }, view: { from: [-84.4, TOWN_Y + 1.8, 90], to: [-88, TOWN_Y + 1.8, 90], look: [-104, TOWN_Y + 1.4, 90] }, wideView: { from: [-86, TOWN_Y + 2.0, 89.4], to: [-90, TOWN_Y + 2.0, 90.6], look: [-120, TOWN_Y + 1.2, 90], lookTo: [-120, TOWN_Y + 1.2, 90] } });
  orb('podgrada', [-118, TOWN_Y + 1.5, 90], 4, 'close', TOWN_Y + 1.8, { at: V(-121, TOWN_Y + 1.6, 90), near: { p: [-121, TOWN_Y, 90], r: 1.0 }, view: { from: [-113.4, TOWN_Y + 1.8, 90], to: [-115.0, TOWN_Y + 1.8, 89.6], look: [-122, TOWN_Y + 1.6, 90] } });
  orb('lampa', [-135.7, CEIL - 0.45, 90], 1.6, 'close', CEIL - 0.6, { at: V(-138, TOWN_Y + 1.6, 90), near: { p: [-138, TOWN_Y, 90], r: 1.0 }, view: { from: [-133.0, TOWN_Y + 2.15, 90.3], to: [-133.7, TOWN_Y + 2.15, 89.6], look: [-135.66, CEIL - 0.47, 90] } });      // (near: the lantern is no bigger than a hand)
  orb('megalit', [-110.4, TOWN_Y + 1.1, 111.3], 5, 'close', TOWN_Y + 2.4, { at: V(-110.4, TOWN_Y + 3.3, 111.2), view: { from: [-104.4, TOWN_Y + 3.3, 106.6], to: [-104.9, TOWN_Y + 3.1, 106.4], look: [-109.6, TOWN_Y + 0.8, 111.4] }, also: ['posjetioci'] });
  orb('vodic', [-132.4, TOWN_Y + 1.2, 67.4], 2.4, 'close', TOWN_Y + 2.2, { at: V(-129.4, TOWN_Y + 1.8, 70.6), near: { p: [-129.4, TOWN_Y, 70.6], r: 0.9 }, view: { from: [-128.0, TOWN_Y + 2.7, 73.3], to: [-128.5, TOWN_Y + 2.6, 73.1], look: [-132.6, TOWN_Y + 1.15, 68] }, also: ['posjetioci'] });
  orb('labirint', [-64, TOWN_Y + 0.2, 74], 10, 'close', TOWN_Y + 0.6, { at: V(-64, TOWN_Y + 2.2, 74), near: { p: [-64, TOWN_Y, 74], r: 1.2 }, view: { from: [-46.5, 12.5, 68], to: [-46.5, 12.5, 80], look: [-64.6, TOWN_Y - 0.6, 74] } });      // (from a little higher and farther: all four rings)
  orb('skulptura', [-64, TOWN_Y + 2.6, 100], 4, 'close', TOWN_Y + 5.8);

  orb('kozara', [-40, TOWN_Y + 3, 62], 14, 'close', TOWN_Y + 7.4, { view: { from: [-49, 6.6, 41], to: [-47, 6.3, 41.5], look: [-41, 4, 58] }, also: ['koza'] });
  orb('koza', [-42, TOWN_Y + 1.5, 52], 10, 'close', TOWN_Y + 2.6, { at: V(-42, TOWN_Y + 2.2, 49.6), near: { p: [-42, TOWN_Y, 49.6], r: 0.9 }, view: { from: [-50, 4, 46], to: [-34, 4, 46], look: [-42, TOWN_Y + 1.4, 52] } });
  orb('kozar', [-31.4, TOWN_Y + 1, 55.2], 2.4, 'close', TOWN_Y + 2.2, { at: V(-32.0, TOWN_Y + 2.2, 52.0), near: { p: [-32.0, TOWN_Y, 52.0], r: 0.9 }, view: { from: [-28.9, TOWN_Y + 2.8, 49.3], to: [-30, TOWN_Y + 2.7, 49.5], look: [-31.5, TOWN_Y + 0.95, 55] }, also: ['koza'] });
  orb('torba', [-30, TOWN_Y + 1.7, 75.45], 2.6, 'close', TOWN_Y + 3.2, { at: V(-30, TOWN_Y + 2.2, 73.6), near: { p: [-30, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-31.6, TOWN_Y + 2.1, 72.2], to: [-28.8, TOWN_Y + 2.1, 72.0], look: [-30, TOWN_Y + 1.6, 75.45] } });
  orb('jakna', [-22, TOWN_Y + 1.55, 75.45], 2.6, 'close', TOWN_Y + 3.2, { at: V(-21.2, TOWN_Y + 2.2, 73.6), near: { p: [-21.2, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-21.4, TOWN_Y + 2.0, 71.9], to: [-19.6, TOWN_Y + 2.0, 72.3], look: [-22, TOWN_Y + 1.5, 75.45] } });
  orb('opanci', [-14, TOWN_Y + 0.9, 75.9], 2.4, 'close', TOWN_Y + 3.2, { at: V(-14, TOWN_Y + 2.2, 73.6), near: { p: [-14, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-13.0, TOWN_Y + 1.85, 73.7], to: [-12.7, TOWN_Y + 1.8, 73.9], look: [-14.0, TOWN_Y + 0.88, 75.8] } });      // (from the side, for the toes)
  orb('kais', [-6, TOWN_Y + 1.6, 75.45], 2.6, 'close', TOWN_Y + 3.2, { at: V(-6, TOWN_Y + 2.2, 73.6), near: { p: [-6, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-7.2, TOWN_Y + 2.1, 72.4], to: [-6.6, TOWN_Y + 2.0, 72.2], look: [-6.0, TOWN_Y + 1.62, 75.45] } });
  orb('cevapi', [3.65, TOWN_Y + 1.0, 53.4], 1.2, 'close', TOWN_Y + 1.6, { at: V(5.6, TOWN_Y + 2.0, 53.4), near: { p: [5.6, TOWN_Y, 53.4], r: 0.6 }, view: { from: [2.9, TOWN_Y + 1.8, 52.2], to: [3.1, TOWN_Y + 1.72, 52.3], look: [3.68, TOWN_Y + 0.93, 53.4] } });
  orb('somun', [4.0, TOWN_Y + 0.94, 53.4], 1.2, 'close', TOWN_Y + 1.6, { at: V(2.4, TOWN_Y + 2.0, 53.4), near: { p: [2.4, TOWN_Y, 53.4], r: 0.6 }, view: { from: [4.8, TOWN_Y + 1.9, 51.7], to: [4.5, TOWN_Y + 1.8, 51.7], look: [4.05, TOWN_Y + 0.9, 53.4] } });
  orb('dzamija', [-12, TOWN_Y + 4, 98], 12, 'close', TOWN_Y + 9.8, { view: { from: [-20, 12, 64], to: [-18, 11.5, 64.5], look: [-9.5, 10.5, 99] } });
  orb('samostan', [70, TOWN_Y + 5, 104], 28, 'combo', TOWN_Y + 13.6, { view: { from: [72, 38, 33], to: [77, 37, 33], look: [67, 13, 101] }, also: ['toranj'], wideView: { from: [44, 24, 70], to: [100, 24, 70], look: [70, 8, 104], lookTo: [70, 8, 104] } });
  orb('toranj', [56, TOWN_Y + 14, 97], 8, 'close', TOWN_Y + 16, { at: V(53.2, TOWN_Y + 17.8, 97), near: { p: [53.4, TOWN_Y + 16.05, 97], r: 0.6 }, view: { from: [43.5, 17.4, 38.3], to: [47.3, 16.8, 37.6], look: [56, 15.5, 97] } });

  orb('turista', [-22, TOWN_Y + 1, -40], 2.4, 'close', TOWN_Y + 2.2, { at: V(-20.0, TOWN_Y + 2.2, -38.6), near: { p: [-20.0, TOWN_Y, -38.6], r: 0.9 }, view: { from: [-24.9, TOWN_Y + 2.1, -43.3], to: [-24.0, TOWN_Y + 2.0, -43.9], look: [-22, TOWN_Y + 1.2, -39.8] } });
  orb('autobus', [-40, TOWN_Y + 2, -30], 12, 'close', TOWN_Y + 3.4, { view: { from: [-47, TOWN_Y + 4.4, -18.5], to: [-37, TOWN_Y + 4.4, -17.5], look: [-40, TOWN_Y + 1.7, -30] } });
  orb('suvenir', [-14.2, TOWN_Y + 1.1, -30], 2.6, 'close', TOWN_Y + 1.8, { at: V(-16.4, TOWN_Y + 2.0, -29.2), near: { p: [-16.4, TOWN_Y, -29.2], r: 0.9 }, view: { from: [-14.8, TOWN_Y + 1.9, -27.2], to: [-12.9, TOWN_Y + 1.9, -27.2], look: [-14, TOWN_Y + 1.02, -30] } });
  orb('razglednica', [-11.6, TOWN_Y + 1.1, -29.9], 1.6, 'close', TOWN_Y + 2.0, { at: V(-10.1, TOWN_Y + 2.0, -29.0), near: { p: [-10.1, TOWN_Y, -29.0], r: 0.8 }, view: { from: [-12.4, TOWN_Y + 1.6, -27.5], to: [-10.9, TOWN_Y + 1.6, -27.4], look: [-11.5, TOWN_Y + 1.12, -29.9] } });
  orb('karta', [-30, TOWN_Y + 1.9, -46], 3, 'close', TOWN_Y + 3.2, { at: V(-28.1, TOWN_Y + 2.2, -44.4), near: { p: [-28.1, TOWN_Y, -44.4], r: 0.9 }, view: { from: [-31.5, TOWN_Y + 2.3, -42.4], to: [-29.2, TOWN_Y + 2.3, -42.0], look: [-30, TOWN_Y + 1.8, -46] } });
  orb('ruksak', [-25.4, TOWN_Y + 0.9, -22], 1.4, 'close', TOWN_Y + 1.6, { at: V(-27.0, TOWN_Y + 1.9, -22), near: { p: [-27.0, TOWN_Y + 0.55, -22], r: 0.5 }, view: { from: [-26.3, TOWN_Y + 1.7, -19.7], to: [-24.4, TOWN_Y + 1.7, -19.7], look: [-25.55, TOWN_Y + 0.95, -22] } });

  orb('tresnja', [48, TOWN_Y + 4.6, 70], 7, 'close', TOWN_Y + 7.0, { view: { from: [39.5, 9.6, 56.5], to: [43.5, 8.8, 55.8], look: [48, TOWN_Y + 3.6, 70] } });
  orb('jaje', [22.4, TOWN_Y + 2.65, 113.25], 1.2, 'close', TOWN_Y + 3.0, { at: V(23.75, TOWN_Y + 4.0, 113.92), near: { p: [23.75, TOWN_Y + 2.5, 113.92], r: 0.8 }, view: { from: [20.9, TOWN_Y + 3.9, 115.6], to: [22.4, TOWN_Y + 3.9, 116.0], look: [22.4, TOWN_Y + 2.62, 113.25] } });
  orb('pcela', [48.6, TOWN_Y + 2.0, 66.3], 2.4, 'close', TOWN_Y + 4.2, { at: V(48.6, TOWN_Y + 2.2, 66.2), near: { p: [48.6, TOWN_Y, 66.2], r: 0.9 }, view: { from: [47.2, TOWN_Y + 1.9, 63.4], to: [50.2, TOWN_Y + 1.9, 63.3], look: [48.6, TOWN_Y + 2.0, 66.4] } });
  orb('jaglac', [-54, TOWN_Y + 0.12, 122], 6, 'close', TOWN_Y + 0.6, { at: V(-54, TOWN_Y + 2.0, 122), near: { p: [-54, TOWN_Y + 0.12, 122], r: 1.4 }, view: { from: [-55.1, TOWN_Y + 1.75, 119.45], to: [-53.0, TOWN_Y + 1.75, 119.4], look: [-54, TOWN_Y + 0.2, 121.7] } });      // (near enough to see the petals)
  orb('maslacak', [95, TOWN_Y + 0.12, 140], 22, 'combo', TOWN_Y + 0.6, { at: V(95, TOWN_Y + 2.2, 140), near: { p: [95, TOWN_Y + 0.1, 140], r: 1.6 }, view: { from: [93.4, TOWN_Y + 2.4, 136.2], to: [96.8, TOWN_Y + 2.4, 136.2], look: [95, TOWN_Y + 0.3, 139.5] }, wideView: { from: [89.5, 5.8, 134], to: [100.5, 5.8, 134], look: [95, 2.1, 140.6], lookTo: [95, 2.1, 140.6] } });      // (near enough for the flowers: from above one saw only the lawn)
  orb('tratincica', [67, TOWN_Y + 0.12, 137], 14, 'combo', TOWN_Y + 0.6, { at: V(67, TOWN_Y + 2.2, 137), near: { p: [67, TOWN_Y + 0.1, 137], r: 1.4 }, view: { from: [65.4, TOWN_Y + 2.4, 133.2], to: [68.8, TOWN_Y + 2.4, 133.2], look: [67, TOWN_Y + 0.3, 136.5] }, wideView: { from: [61.5, 5.8, 131], to: [72.5, 5.8, 131], look: [67, 2.1, 137.6], lookTo: [67, 2.1, 137.6] } });
  orb('zaba', [-60, 0.3, 41.6], 1.4, 'close', 0.8, { at: V(-60, 2.2, 38.8), swim: { p: [-60, 0, 38.8], r: 1.4 } });
  orb('patka', [-11, 0.2, 33.6], 4, 'close', 0.8, { at: V(-11, 2.2, 28.8), swim: { p: [-11, 0, 28.8], r: 2.0 } });
  orb('kos', [-20, TOWN_Y + 1.7, 124], 1.4, 'close', TOWN_Y + 2.2, { at: V(-21.4, TOWN_Y + 2.0, 124), near: { p: [-21.4, TOWN_Y, 124], r: 0.8 } });
  orb('puz', [-55.9, TOWN_Y + 0.72, 48], 1.0, 'close', TOWN_Y + 1.2, { at: V(-57.4, TOWN_Y + 1.8, 48), near: { p: [-57.4, TOWN_Y, 48], r: 0.7 } });
  orb('duga', [90, 40, -70], 120, 'wide', 30, { at: V(60, TOWN_Y + 2.4, -6), near: { p: [60, TOWN_Y, -6], r: 1.6 }, wideView: { from: [20, 14, 70], to: [60, 18, 80], look: [90, 40, -70], lookTo: [90, 40, -70] } });
  // the last: the pyramid itself, from its summit
  orb('piramida', [0, 36, PZ], 80, 'wide', PY0 + PHT + 0.4, {
    stage: 2, at: V(-2.6, PY0 + PHT + 2.2, PZ + 2.4), near: { p: [-2.6, PY0 + PHT, PZ + 2.4], r: 1.4 },
    view: { from: [-60, 50, -10], to: [60, 50, -10], look: [0, 36, PZ] },
    wideView: { from: [-172, 71, 50], to: [-158, 73.5, 59], look: [-4, 30, PZ + 2], lookTo: [-4, 30, PZ + 2] },
  });

  // ==================== DRAWN LAST OF ALL ====================
  // (so that every piece before keeps its number and every person his looks)
  for (const t of ['usce', 'suma', 'samostan']) tag(t).holdRest = 0;      // their question is asked in front of the whole
  // the west side of the hill is a real wood (one tree here and there was none): the trees stand close, round ones and firs
  b.object(() => {
    for (let i = 0; i < 104; i++) {
      const z = -152 + 66 * ((i * 0.6180339887) % 1), d = 29 + 36 * ((i * 0.7548776662) % 1), s = 0.95 + (i * 7 % 5) * 0.11, y = pyrY(-d, z), fir = i % 4 === 1;
      if (Math.abs(z - PZ) > d - 3) continue;
      A(G.CYL, -d, y + 1.0 * s, z, { tag: 'suma', col: WOOD_D[0], bleed: WOOD_D[1], solid: false }, 0, 0, 0, [0.2 * s, 2.6 * s, 0.2 * s]);
      if (fir) for (const [ty, r, h] of [[2.5, 1.7, 2.6], [4.3, 1.2, 2.3]]) A(G.CONE8, -d, y + ty * s, z, { tag: 'suma', col: '#3f7d46', bleed: '#28552c', hull: true, sway: 0.06, solid: false }, i, 0, 0, [r * s, h * s, r * s]);
      else A(G.ICO, -d, y + 3.1 * s, z, { tag: 'suma', col: ['#5f9a46', '#6fa64a', '#55903f'][i % 3], bleed: '#3f6e2c', hull: true, sway: 0.1, solid: false }, i, 0, 0, [1.9 * s, 1.8 * s, 1.9 * s]);
    }
  });
  // the hill's uppermost part in the colour of the summit: a thin cover over it (the little pillar alone was no "top")
  b.object(() => {
    const half = (y) => PH - (y - PY0) / PHT * (PH - PTOP) + 0.1, y1 = PY0 + PHT, y0 = y1 - 12, VR = { tag: 'vrh', col: '#8fae58', bleed: '#668636', pat: PAT.grass, ink: false, solid: false };
    A(new THREE.CylinderGeometry(half(y1) * Math.SQRT2, half(y0) * Math.SQRT2, y1 - y0, 4, 1, true).rotateY(Math.PI / 4), 0, (y0 + y1) / 2, PZ, VR);
    box(2 * PTOP + 0.2, 0.05, 2 * PTOP + 0.2, 0, y1, PZ, VR);
  });
  // the lookout: rails also at the sides, a bench, a telescope on its post, and one who looks out over the valley
  b.object(() => {
    const T = { tag: 'vidikovac', col: '#9a6c3e', bleed: '#6b4826', orb: 'vidikovac' }, IR = { tag: 'vidikovac', col: '#3d6f8c', bleed: '#27495e' }, y = VK[1] + 0.15;
    for (const s of [-1, 1]) for (const h of [0.55, 1.0]) box(0.1, 0.1, 3.4, VK[0] + s * 2.4, VK[1] + h, VK[2] + 0.28, { ...T, wall: true });
    box(4.9, 0.08, 0.08, VK[0], VK[1] + 0.55, VK[2] + 1.95, { ...T, wall: true });
    box(1.5, 0.08, 0.42, VK[0] + 1.3, y + 0.46, VK[2] + 0.0, { ...T, pat: PAT.planks, ps: 3 });
    for (const s of [-1, 1]) box(0.09, 0.44, 0.36, VK[0] + 1.3 + s * 0.6, y + 0.21, VK[2] + 0.0, T);
    A(G.CYL12, VK[0] - 0.9, y + 0.55, VK[2] + 1.35, IR, 0, 0, 0, [0.07, 1.1, 0.07]);
    A(G.CYL12, VK[0] - 0.9, y + 0.03, VK[2] + 1.35, IR, 0, 0, 0, [0.2, 0.06, 0.2]);
    b.push(mat4(VK[0] - 0.9, y + 1.26, VK[2] + 1.35, 0, 0.1));
    box(0.2, 0.2, 0.34, 0, 0, 0, IR);
    A(G.CYL12, 0, 0.01, 0.34, IR, 0, Math.PI / 2, 0, [0.12, 0.42, 0.12]);
    A(G.CYL12, 0, 0.01, 0.56, { ...IR, col: '#22303a', bleed: '#141c22', solid: false }, 0, Math.PI / 2, 0, [0.095, 0.02, 0.095]);
    for (const s of [-1, 1]) A(G.CYL, s * 0.05, 0.03, -0.24, { ...IR, col: '#22303a', bleed: '#141c22', solid: false }, 0, Math.PI / 2, 0, [0.035, 0.14, 0.035]);
    b.pop();
  });
  // the dig ('iskop'): earth laid open, strings on pegs, an old jar half out of the ground, a bowl, shards
  b.object(() => {
    const E = { tag: 'iskop', col: '#9a7048', bleed: '#6b4a2c' }, P = { tag: 'iskop', col: '#cf7040', bleed: '#94431f' }, S1 = { tag: 'iskop', col: '#fbf7ea', bleed: '#d8d0b8', solid: false, ink: false }, y = TOWN_Y + 0.16;
    box(4.4, 0.1, 2.8, 25.1, y - 0.05, -48.6, E);
    for (const x of [23.0, 24.4, 25.8, 27.2]) { for (const z of [-49.9, -47.3]) box(0.06, 0.42, 0.06, x, y + 0.2, z, { tag: 'iskop', col: WOOD_W[0], bleed: WOOD_W[1] }); box(0.018, 0.018, 2.6, x, y + 0.36, -48.6, S1); }
    for (const z of [-49.9, -48.6, -47.3]) box(4.2, 0.018, 0.018, 25.1, y + 0.36, z, S1);
    b.push(mat4(24.9, y + 0.14, -48.1, 1.0, -0.32));      // the jar lies on its side, its mouth up
    A(G.SPHERE, 0, 0, 0, { ...P, hull: true }, 0, 0, 0, [0.36, 0.36, 0.5]);
    A(G.CYL12, 0, 0, 0.56, P, 0, Math.PI / 2, 0, [0.13, 0.3, 0.13]);
    A(G.CYL12, 0, 0, 0.72, { ...P, col: '#b85a30' }, 0, Math.PI / 2, 0, [0.18, 0.06, 0.18]);
    for (const s of [-1, 1]) A(new THREE.TorusGeometry(0.16, 0.035, 6, 12), s * 0.24, 0, 0.5, { ...P, solid: false }, 0, Math.PI / 2, 0, 1);
    b.pop();
    A(G.HEMI, 26.2, y + 0.16, -49.1, { ...P, col: '#b85a30' }, 0, Math.PI, 0, [0.24, 0.16, 0.24]);
    A(G.CYL12, 26.2, y + 0.155, -49.1, { ...P, col: '#7a3a1c', bleed: '#4f2410', solid: false }, 0, 0, 0, [0.21, 0.02, 0.21]);
    for (const [x, z, a, s] of [[23.7, -49.2, 0.4, 0.2], [24.1, -49.4, 1.7, 0.15], [25.7, -47.7, 2.6, 0.18], [26.6, -47.9, 0.9, 0.14], [25.3, -49.4, 3.4, 0.16]]) A(G.CONE4, x, y + 0.03, z, { ...P, solid: false }, a, 0.12, 0, [s, 0.05, s * 0.8]);
  });
  // the wooden figure gets its carved face, a belt and the folds of its coat
  b.object(() => {
    const D = { tag: 'skulptura', col: '#5a3a1e', bleed: '#38220f', solid: false }, L = { tag: 'skulptura', col: '#b58450', bleed: '#7e5630' };
    box(0.17, 0.44, 0.2, -64, TOWN_Y + 4.86, 99.3, L);
    box(0.86, 0.13, 0.2, -64, TOWN_Y + 5.16, 99.42, L);
    for (const s of [-1, 1]) A(G.SPHERE, -64 + s * 0.26, TOWN_Y + 5.0, 99.36, D, 0, 0, 0, [0.1, 0.07, 0.06]);
    box(0.38, 0.1, 0.14, -64, TOWN_Y + 4.52, 99.42, D);
    for (const y of [2.5, 1.0]) A(G.CYL12, -64, TOWN_Y + y, 100, L, 0, 0, 0, [0.66, 0.2, 0.66]);
    for (const a of [-0.62, -0.31, 0, 0.31, 0.62]) box(0.06, 1.2, 0.08, -64 + Math.sin(a) * 0.6, TOWN_Y + 1.75, 100 - Math.cos(a) * 0.6, D, a);
  });
  // the tanner's bench, a hide lies on it
  b.object(() => {
    const BE = { tag: 'kozar', col: WOOD_W[0], bleed: WOOD_W[1] };
    box(2.2, 0.12, 0.9, -31.4, TOWN_Y + 0.83, 54.7, { ...BE, pat: PAT.planks, ps: 3 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.12, 0.78, 0.12, -31.4 + sx * 0.95, TOWN_Y + 0.39, 54.7 + sz * 0.33, BE);
    A(HIDE, -31.4, TOWN_Y + 0.91, 54.7, { tag: 'koza', col: '#b07a48', bleed: '#6e4220', solid: false }, Math.PI / 2, Math.PI / 2, 0, [1.1, 0.95, 0.8]);
  });
  // whole somuns beside the plate, with the cross lines of the baker on them
  b.object(() => {
    // two of them, one lying on the other, and before them half of one, cut through: the white crumb shows that it is bread
    const y = TOWN_Y + 0.846, s = 0.8;
    A(mergeGeometries([put(SOMUN, 4.4, y, 53.58, s, 0.4), put(SOMUN, 4.36, y + 0.118, 53.53, s, 1.3, 0.07, -0.05), put(SOMUN_HALF, 4.3, y, 53.05, s, Math.PI - 0.18)]), 0, 0, 0, { tag: 'somun', ink: false, hull: true, solid: false }); b.nAdd += 3;      // (four pieces before)
    b.block(G.CYL12, mat4(4.39, y + 0.11, 53.56, 0, 0, 0, [0.26, 0.22, 0.26]), { tag: 'somun' }); b.block(G.BOX, mat4(4.3, y + 0.06, 53.17, -0.18, 0, 0, [0.48, 0.12, 0.22]), { tag: 'somun' });
  });
  // the dandelions ('maslacak'): a drawn outline under some of them (over all their petals it was a scribble), and some have gone to seed: a white ball of down on each stalk
  b.object(() => {
    for (const i of [1, 4, 7, 10, 13, 16]) { const r = 0.75 + (i * 7 % 6) * 0.4, h = 0.2 + (i % 4) * 0.06; A(FLOWER, 95 + Math.cos(i * 2.4) * r, TOWN_Y + 0.065 + h, 140 + Math.sin(i * 2.4) * r, { tag: 'maslacak', col: '#ffd62e', bleed: '#e0a014', solid: false }, 0, -0.75, h * 9 % 0.5 - 0.25, [0.35, 1, 0.35]); }
    const DOWN = mergeGeometries(Array.from({ length: 90 }, (_, i) => { const y = 1 - (i + 0.5) / 45, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.ConeGeometry(0.019, 0.07, 4, 1, true).rotateX(Math.PI).translate(0, 0.13, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.cos(a) * r, y, Math.sin(a) * r))); }));
    for (const [x, z, h] of [[94.1, 138.3, 0.5], [95.9, 138.0, 0.42], [96.7, 139.6, 0.52], [93.0, 139.7, 0.44], [94.9, 141.4, 0.5], [97.3, 141.3, 0.46], [92.6, 141.6, 0.5], [95.2, 137.2, 0.36]]) {
      box(0.024, h, 0.024, x, TOWN_Y + 0.08 + h / 2, z, { tag: 'maslacak', col: '#8aa86a', bleed: '#5c7a40', solid: false, ink: false });
      A(G.ICO, x, TOWN_Y + 0.16 + h, z, { tag: 'maslacak', col: '#dfe6e0', bleed: '#aab8ae', solid: false, ink: false }, h * 9, 0, 0, 0.115);
      A(DOWN, x, TOWN_Y + 0.16 + h, z, { tag: 'maslacak', col: '#ffffff', bleed: '#d5dce2', solid: false, ink: false }, h * 9);
    }
  });
  // the belts ('kais'): their buckles are frames with a prong, and there are holes at the other end
  b.object(() => { b.nAdd += 8; });      // (drawn with the belts themselves now, at the stall: the eight pieces that stood here keep their numbers free)
  // the barrow's wheel ('kolica') has a hub and spokes, and two bars from under the box hold it
  b.object(() => {
    const ST = { tag: 'kolica', col: '#a9b0b6', bleed: '#6f777e', solid: false }, x = 16.6, y = TOWN_Y + 0.45, z = -44.9;
    for (let i = 0; i < 3; i++) box(0.035, 0.46, 0.04, x, y, z, ST, 0, i * Math.PI / 3 + 0.3);
    A(G.CYL, x, y, z, ST, 0, 0, Math.PI / 2, [0.065, 0.3, 0.065]);
    for (const s of [-1, 1]) box(0.05, 0.06, 0.95, x + s * 0.14, y - 0.005, z - 0.42, { tag: 'kolica', col: '#9a6c3e', bleed: '#6b4826', solid: false });
  });
  // the barrow ('kolica') is full of earth
  b.object(() => {
    const E = { tag: 'kolica', col: '#8f6a45', bleed: '#5f452c', hull: true, solid: false };
    A(G.ICO, 16.56, TOWN_Y + 0.82, -46.1, E, 0.4, -0.08, 0, [0.43, 0.36, 0.5]); A(G.ICO, 16.66, TOWN_Y + 0.82, -45.72, { ...E, col: '#9a744c' }, 1.3, -0.08, 0, [0.36, 0.23, 0.36]);
    for (let i = 0; i < 12; i++) { const a = i * 2.39996, d = 0.12 + 0.3 * (i / 12); A(G.ICO0, 16.58 + Math.cos(a) * d * 0.9, TOWN_Y + 1.13 - d * d * 1.35, -46 + Math.sin(a) * d * 1.25, { ...E, col: i % 2 ? '#a67f56' : '#7a5838', hull: false }, a, 0, 0, 0.05 + (i % 3) * 0.012); }
  });
  // the archaeologist at his dig, the guide and those who listen to him, one beside the megalith, one at the lookout
  people.push({ kind: 'shovel', x: 22.1, y: TOWN_Y + 0.11, z: -48.7, ry: Math.PI / 2, tag: 'arheolog', top: '#c8a060', sunHat: true });
  // (the guide stands like the muezzin: an arm raised, turning now to these, now to those)
  const HELM = { helmetTag: 'posjetioci', helmetCol: '#f0c030', helmetBleed: '#c08a18' };
  people.push({ kind: 'muezzin', x: -132.4, y: TOWN_Y + 0.07, z: 67.4, ry: 0.35, tag: 'vodic', top: '#e0702e', helmetTag: 'vodic', helmetCol: '#d8402c', helmetBleed: '#94261a' });
  people.push({ kind: 'watch', x: -134.3, y: TOWN_Y + 0.07, z: 70.0, ry: 2.51, tag: 'posjetioci', top: '#6f9a58', ...HELM });
  people.push({ kind: 'watch', x: -131.7, y: TOWN_Y + 0.07, z: 71.1, ry: -2.95, tag: 'posjetioci', woman: true, scarfChoice: 'no', ...HELM });
  people.push({ kind: 'watch', x: -131.7, y: TOWN_Y + 0.07, z: 69.6, ry: -2.84, tag: 'posjetioci', sc: 0.62, ...HELM });
  people.push({ kind: 'watch', x: -111.4, y: TOWN_Y + 0.07, z: 109.3, ry: 0.2, tag: 'posjetioci', top: '#5f86a8', ...HELM });
  people.push({ kind: 'jajBinoc', x: VK[0] + 0.9, y: VK[1] + 0.15, z: VK[2] + 1.35, ry: 0, tag: 'posjetioci', top: '#c9574a', woman: true, scarfChoice: 'no' });

  // the megalith ('megalit') is old and broken: cracks over its front, its end and its top, splinters at its foot
  b.object(() => {
    const CR = { tag: 'megalit', col: '#3d3c39', bleed: '#252422', solid: false, ink: false, shadow: false };
    b.push(mat4(-110.4, TOWN_Y, 111.3, 0.05));
    A(cracks(MEGALITH, [0, 0, 1], [1, 0, 0], [[0.03, [0.9, 2.4], [0.72, 1.9], [0.95, 1.5], [0.6, 1.05], [0.7, 0.6], [0.45, 0.15]], [0.018, [0.62, 1.08], [0.2, 0.95], [-0.15, 1.12], [-0.6, 0.98]], [0.022, [-1.5, 2.3], [-1.3, 1.8], [-1.55, 1.35], [-1.35, 0.9]], [0.016, [1.9, 0.9], [1.6, 0.7], [1.45, 0.3]]]), 0, 0, 0, CR);
    A(cracks(MEGALITH, [-1, 0, 0], [0, 0, 1], [[0.028, [0.35, 2.35], [0.15, 1.85], [0.4, 1.4], [0.1, 0.95], [0.25, 0.5], [0.05, 0.1]], [0.017, [0.38, 1.42], [0.7, 1.2], [1.0, 1.3]], [0.015, [-0.5, 1.5], [-0.75, 1.05], [-0.6, 0.7]]]), 0, 0, 0, CR);
    for (const [x, z, r, a] of [[1.2, -1.62, 0.2, 0.3], [2.35, -1.25, 0.26, 1.2], [2.75, 0.1, 0.17, 2.1], [0.55, -1.5, 0.12, 0.8], [2.6, -0.7, 0.12, 2.9], [2.62, 0.75, 0.22, 0.5]]) A(LUMP, x, 0.05, z, { tag: 'megalit', col: '#b0afa8', bleed: '#6f6f6b', solid: r > 0.15, edge: 25 }, a, 0, 0, [r, r * 1.15, r]);
    b.pop();
  });

  // the mosque ('dzamija'): windows with pointed arches in two rows, the minaret's gallery with its parapet, slits in its shaft, the golden alem with its crescent on its tip
  b.object(() => {
    const ST = ['#e3d9c0', '#b3a888'], GLS = ['#3e5560', '#22323a'], GO = ['#e0b53c', '#9e7c1e'], DK = ['#6a665c', '#45423a'], parts = [], mx = 5.8, mz = 5.4;
    const arch = (w, h, d) => slab((s) => { s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * 0.58); s.quadraticCurveTo(w / 2, h * 0.86, 0, h); s.quadraticCurveTo(-w / 2, h * 0.86, -w / 2, h * 0.58); }, d, 6);
    const win = (w, h) => [[arch(w + 0.26, h + 0.22, 0.1).translate(0, -0.1, 0), ...ST], [arch(w, h, 0.14), ...GLS], [bx(0, h * 0.3, 0, w, 0.05, 0.16), ...ST], [bx(0, h * 0.42, 0, 0.05, h * 0.84, 0.16), ...ST]];
    for (let f = 0; f < 4; f++) for (const u of f === 1 ? [-2.7, 2.7] : [-2.1, 2.1]) parts.push(...move(move(win(1.0, 1.7), u, 1.1, 4.5), 0, 0, 0, 1, f * Math.PI / 2), ...move(move(win(0.8, 1.15), u, 3.9, 4.5), 0, 0, 0, 1, f * Math.PI / 2));
    parts.push([put(turn([[0.9, 11.7], [1.0, 11.9], [1.38, 12.42], [1.42, 12.5], [1.42, 13.3], [1.36, 13.36], [0.9, 13.36]], 12), mx, 0, mz), ...ST]);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; parts.push([bx(mx + Math.sin(a) * 1.4, 12.92, mz + Math.cos(a) * 1.4, 0.3, 0.46, 0.08, a), ...DK]); }
    for (const [i, y, w, h] of [[5.5, 5.2, 0.16, 0.7], [6.5, 8.8, 0.16, 0.7], [0.5, 6.8, 0.16, 0.7], [2.5, 9.6, 0.16, 0.7], [9.5, 4.4, 0.16, 0.7], [5.5, 14.1, 0.4, 1.3], [11.5, 14.1, 0.4, 1.3]]) { const a = i / 12 * Math.PI * 2; parts.push([bx(mx + Math.sin(a) * 0.87, y, mz + Math.cos(a) * 0.87, w, h, 0.08, a), ...GLS]); }
    parts.push([ball(mx, 19.62, mz, 0.17), ...GO], [ball(mx, 19.9, mz, 0.11), ...GO], [rod(mx, 20.1, mz, 0.025, 0.3), ...GO], [new THREE.TorusGeometry(0.19, 0.04, 5, 12, 4.5).rotateZ(2.462).translate(mx, 20.44, mz), ...GO], [ball(0, 9.46, 0, 0.17), ...GO], [rod(0, 9.72, 0, 0.03, 0.4), ...GO]);
    A(tinted(parts), -12, TOWN_Y, 98, { tag: 'dzamija', edge: 40, hull: false, solid: false, jitter: 0.012 });
    b.block(G.CYL12, mat4(-6.2, TOWN_Y + 12.53, 103.4, 0, 0, 0, [1.42, 1.66, 1.42]), { tag: 'dzamija' });      // (the gallery: something to stand on, as its ring was)
  });
  // the tannery ('kozara'): over its door a board with a hide painted on it (as a craftsman's sign, without a word), and before its wall the tubs in which the hides lie in the tanning bark
  b.object(() => {
    const HOOP = ['#4a4540', '#2a2622'], parts = [];
    const vat = (liq, low) => [[turn([[0, 0], [0.66, 0], [0.75, 0.86], [0.69, 0.86], [0.63, 0.1], [0, 0.1]], 14), ...PAL.WOOD_W], ...[0.2, 0.64].map((y) => [turn([[0.672 + y * 0.105, y - 0.035], [0.678 + y * 0.105, y + 0.035]], 14), ...HOOP]), [turn([[0.7, 0.72], [0, 0.722]], 14), liq, low]];
    for (const [x, z, liq, low] of [[-44.75, 57.3, '#9a6a34', '#6a4520'], [-43.05, 57.25, '#b58a3e', '#80602a'], [-35.2, 57.3, '#7f4526', '#552a15']]) { parts.push(...move(vat(liq, low), x, 0, z)); b.block(G.CYL12, mat4(x, TOWN_Y + 0.43, z, 0, 0, 0, [0.77, 0.86, 0.77]), { tag: 'kozara', wall: true }); }
    parts.push([rod(-43.3, 0.75, 57.05, 0.03, 1.5, 0, 0.3, 0.25), ...PAL.WOOD_D], [put(HIDE, -44.75, 0.74, 56.72, [0.62, 0.5, 1], 0, -0.5), '#b07a48', '#6e4220']);      // a pole to stir with; a hide hung over the rim of the first tub
    parts.push([bx(-40, 3.98, 58.3, 1.8, 1.06, 0.07), ...PAL.WOOD_D], [bx(-40, 3.98, 58.27, 1.62, 0.9, 0.07), '#f2e6c4', '#cbbd98'], [put(HIDE, -40, 3.99, 58.22, [0.62, 0.46, 0.8], Math.PI), '#9a6238', '#6e4220']);
    A(tinted(parts), 0, TOWN_Y, 0, { tag: 'kozara', edge: 40, solid: false, jitter: 0.012 });
  });
  // the bell tower ('toranj'): a cross on its spire, a clock on each side, and in its north side the church door under a round window
  b.object(() => {
    const GO = ['#e0b53c', '#9e7c1e'], K = ['#2f2a26', '#181412'], ST = ['#d8ccaa', '#a59877'], parts = [[bx(0, 27.3, 0, 0.18, 1.9, 0.18), ...GO], [bx(0, 27.62, 0, 1.0, 0.18, 0.18), ...GO], [ball(0, 26.42, 0, 0.24), ...GO]];
    const clock = [[rod(0, 0, 0.02, 1.08, 0.06, 0, Math.PI / 2), ...K], [rod(0, 0, 0.05, 0.95, 0.06, 0, Math.PI / 2), '#fbf7ea', '#cfc8b4'], [bx(0, 0.3, 0.09, 0.09, 0.66, 0.03), ...K], [bx(0.2, -0.115, 0.09, 0.09, 0.46, 0.03, 0, 0, -2.1), ...K],
      ...[0, 1, 2, 3].map((q) => [bx(Math.sin(q * Math.PI / 2) * 0.78, Math.cos(q * Math.PI / 2) * 0.78, 0.085, 0.08, 0.16, 0.02, 0, 0, -q * Math.PI / 2), ...K])];
    for (let f = 0; f < 4; f++) parts.push(...move(move(clock, 0, 13.7, 2.2), 0, 0, 0, 1, f * Math.PI / 2));
    const arch = (w, h, d) => slab((s) => { s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); }, d, 8);
    parts.push(...move([[arch(2.0, 3.3, 0.1), ...ST], [arch(1.5, 2.95, 0.16), '#5a3a22', '#38220f'], [bx(0, 1.4, 0, 0.05, 2.8, 0.18), '#38220f', '#241408']], 0, 0, -2.2),
      [rod(0, 6.4, -2.22, 0.78, 0.08, 0, Math.PI / 2), ...ST], [rod(0, 6.4, -2.25, 0.58, 0.08, 0, Math.PI / 2), '#3e5560', '#22323a'], [bx(0, 6.4, -2.28, 1.16, 0.06, 0.04), ...ST], [bx(0, 6.4, -2.28, 0.06, 1.16, 0.04), ...ST]);
    A(tinted(parts), 56, TOWN_Y, 97, { tag: 'toranj', edge: 40, hull: false, solid: false, jitter: 0.012 });
  });

  return k.finish({ start: V(18, TOWN_Y + 0.02, 90), fleur: V(0, PY0 + PHT + 16, PZ), leap: V(14, 0, 33), petalEmitters });
}
