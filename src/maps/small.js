// Shapes for the small things that the camera goes up to when they get their colour (src/main.js, goNear): wings, tails, tools, shells.
// Each one is a geometry that fills a box of 1 x 1 x 1 round its middle, as G.BOX does, so it can stand wherever a box of that size stood:
// its scale is its size in metres. Up is +y, front (a head, the tip of a spoon) is +z. What comes in twos is a pair, [left, right], so that
// nothing is ever turned inside out by a negative scale; a wing grows outwards from its root (the left one's root is at x = +0.5, the right one's
// at -0.5). Use them with A(...) for what stands still (edge: 40 for the round ones) and with dynMesh(...) for what moves.
import * as THREE from 'three';

// ---- how they are made ----
function fit(g) {      // into the box of 1 x 1 x 1
  g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z); g.scale(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1)); g.computeBoundingBox(); return g;
}
function merge(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g)), out = new THREE.BufferGeometry();
  for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.count, 0) * k); let i = 0;
    for (const g of parts) { if (g.attributes[name]) a.set(g.attributes[name].array, i); i += g.attributes.position.count * k; }
    out.setAttribute(name, new THREE.BufferAttribute(a, k));
  }
  return out;
}
const at = (g, x, y, z, s = 1, rx = 0, ry = 0, rz = 0) => g.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)));
const draw = (fn) => { const s = new THREE.Shape(); fn(s); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 5 }); };
const flat = (fn) => fit(draw(fn).rotateX(Math.PI / 2));      // lies on the ground: drawn as (x, z), its thickness is y
const upright = (fn) => fit(draw(fn).rotateY(-Math.PI / 2));      // stands along the way it faces (a fish's tail): drawn as (z, y), its thickness is x
const facing = (fn) => fit(draw(fn));      // seen from the front (the blade of a spade): drawn as (x, y), its thickness is z
function pair(right) {      // the right one, and the left one as its mirror picture
  const left = right.clone().scale(-1, 1, 1);
  for (const a of Object.values(left.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t; }
  left.computeBoundingBox(); return [left, right];
}
const round = (profile, n = 10) => fit(new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2));      // turned round the way it faces: [z, radius] from the back to the front
// a soft round form along a line through [x, y, z, radius]: a body from the rump to the chest, a neck, a leg, a tail. Not in the box of 1 x 1 x 1: it is
// as large as its points say. n: how many sides, m: how many rings between two points, wide and high: pressed flat, round: how far its ends bulge,
// paint(u, v): its own colours, at u of its length (0..1) where the skin looks in the direction v (a pale belly, dark socks, stripes)
export function hose(pts, { n = 9, m = 3, wide = 1, high = 1, round = 0.9, paint } = {}) {
  const line = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), last = pts.length - 1, M = last * m;
  const way = line.points[last].clone().sub(line.points[0]).normalize(), side = Math.abs(way.x) > 0.75 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const thick = (t) => { const i = Math.min(last - 1, Math.floor(t * last)), w = t * last - i, [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[Math.max(0, Math.min(last, i + k))][3]); return Math.max(Math.min(b, c) * 0.6, 0.5 * (2 * b + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w * w + (3 * b - a - 3 * c + d) * w ** 3)); };
  const mid = Array.from({ length: M + 1 }, (_, k) => ({ c: line.getPoint(k / M), T: line.getTangent(k / M), r: thick(k / M), u: k / M }));
  mid.forEach((q, k) => { const a = mid[Math.max(0, k - 1)], b = mid[Math.min(M, k + 1)], s = (a.r - b.r) / (a.c.distanceTo(b.c) || 1); q.t = s / Math.hypot(1, s); });      // (t: how far the skin looks along the line there)
  const end = (q, s) => (n < 6 ? [0] : n < 8 ? [0.75, 0] : [0.98, 0.45, 0]).map((e) => ({ c: q.c.clone().addScaledVector(q.T, s * q.r * round * Math.cos(e)), T: q.T, r: q.r * Math.sin(e), u: q.u, t: s * Math.cos(e) })), rings = [...end(mid[0], -1).reverse(), ...mid, ...end(mid[M], 1)];
  const pos = [], nor = [], tint = [], dark = [], idx = [], U = new THREE.Vector3(), V = new THREE.Vector3(), d = new THREE.Vector3(), v = new THREE.Vector3();
  for (const q of rings) {
    U.copy(side).addScaledVector(q.T, -side.dot(q.T)).normalize(); V.crossVectors(q.T, U);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); d.copy(U).multiplyScalar(x * wide).addScaledVector(V, y * high); pos.push(q.c.x + d.x * q.r, q.c.y + d.y * q.r, q.c.z + d.z * q.r);
      v.copy(U).multiplyScalar(x / wide).addScaledVector(V, y / high).normalize().multiplyScalar(Math.sqrt(Math.max(0, 1 - q.t * q.t))).addScaledVector(q.T, q.t).normalize(); nor.push(v.x, v.y, v.z);
      if (paint) { const c = new THREE.Color(paint(q.u, v)); tint.push(c.r, c.g, c.b); c.multiplyScalar(0.58); dark.push(c.r, c.g, c.b); }
    }
  }
  // inside a sharp bend (the throat of a bird) the rings would run through each other, and the outline would show their backs as a dark fold: there they
  // meet in one line instead, and share how the light falls on it
  for (let again = true, i = 0; again && i < 24; i++) {
    again = false;
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < n; j++) {
      const a = (k * n + j) * 3, b = a + n * 3, p = rings[k].T, q = rings[k + 1].T;
      if ((pos[b] - pos[a]) * (p.x + q.x) + (pos[b + 1] - pos[a + 1]) * (p.y + q.y) + (pos[b + 2] - pos[a + 2]) * (p.z + q.z) < -1e-6) { again = true; for (let c = 0; c < 3; c++) { pos[a + c] = pos[b + c] = (pos[a + c] + pos[b + c]) / 2; nor[a + c] = nor[b + c] = (nor[a + c] + nor[b + c]) / 2; } }
    }
  }
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < n; j++) { const a = k * n + j, b = k * n + ((j + 1) % n); if (rings[k].r) idx.push(a, b, a + n); if (rings[k + 1].r) idx.push(b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  if (paint) { g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); }      // (paintGeo in src/paper.js takes them over)
  return g;
}
const BALL = new THREE.SphereGeometry(1, 10, 8), ROD = new THREE.CylinderGeometry(1, 1, 1, 6), CONE = new THREE.ConeGeometry(1, 1, 5), CUBE = new THREE.BoxGeometry(1, 1, 1);

// ---- animals ----
// a bird's body: a full breast in front, tapering to the tail. A folded wing for each side of it (thin in x), and an open fan of a tail (its root in front)
export const BIRD = round([[-0.5, 0.03], [-0.34, 0.16], [-0.1, 0.36], [0.16, 0.47], [0.34, 0.4], [0.45, 0.22], [0.5, 0.01]], 12);
export const FOLDED = upright((s) => { s.moveTo(0.5, 0.12); s.bezierCurveTo(0.4, 0.52, -0.1, 0.42, -0.5, -0.06); s.bezierCurveTo(-0.1, -0.3, 0.42, -0.5, 0.5, 0.12); });
export const FAN = flat((s) => { s.moveTo(-0.16, 0.5); s.lineTo(0.16, 0.5); s.lineTo(0.5, -0.36); s.quadraticCurveTo(0, -0.62, -0.5, -0.36); });
// open wings: a butterfly's (fore and hind wing in one), a swallow's sickle, an eagle's with its fingers, a bee's or dragonfly's long petal
export const BUTTERFLY = pair(flat((s) => { s.moveTo(0, 0.08); s.bezierCurveTo(0.12, 0.5, 0.5, 1, 0.94, 0.98); s.bezierCurveTo(1.06, 0.7, 0.86, 0.34, 0.6, 0.14); s.bezierCurveTo(0.96, 0.08, 0.92, -0.44, 0.62, -0.62); s.bezierCurveTo(0.38, -0.76, 0.1, -0.44, 0, -0.06); }));
export const SICKLE = pair(flat((s) => { s.moveTo(0, 0.24); s.bezierCurveTo(0.2, 0.44, 0.46, 0.44, 0.62, 0.22); s.bezierCurveTo(0.8, -0.02, 0.94, -0.4, 1, -0.76); s.bezierCurveTo(0.8, -0.38, 0.56, -0.2, 0.4, -0.18); s.bezierCurveTo(0.24, -0.18, 0.1, -0.26, 0, -0.2); }));
export const BROAD = pair(flat((s) => {
  s.moveTo(0, 0.3); s.bezierCurveTo(0.25, 0.56, 0.55, 0.54, 0.76, 0.38);
  for (let i = 0; i < 5; i++) { const a = 0.2 - i * 0.32, x = 0.76 - i * 0.045, z = 0.36 - i * 0.14, L = 0.27 - i * 0.02, w = 0.032; s.lineTo(x + Math.cos(a) * L - Math.sin(a) * w, z + Math.sin(a) * L + Math.cos(a) * w); s.lineTo(x + Math.cos(a) * L + Math.sin(a) * w, z + Math.sin(a) * L - Math.cos(a) * w); s.lineTo(x - 0.03, z - 0.1); }
  s.bezierCurveTo(0.4, -0.34, 0.2, -0.36, 0, -0.34);
}));
export const BATWING = pair(flat((s) => { s.moveTo(0, 0.12); s.quadraticCurveTo(0.2, 0.42, 0.42, 0.5); s.quadraticCurveTo(0.8, 0.42, 1, 0.02); s.quadraticCurveTo(0.84, 0.06, 0.74, -0.32); s.quadraticCurveTo(0.6, -0.1, 0.44, -0.5); s.quadraticCurveTo(0.32, -0.2, 0.14, -0.44); s.quadraticCurveTo(0.1, -0.2, 0, -0.22); }));      // (a bat's: a skin between long fingers)
export const PETAL = pair(flat((s) => { s.moveTo(0, 0.05); s.bezierCurveTo(0.25, 0.34, 0.8, 0.5, 1, 0.12); s.bezierCurveTo(1.04, -0.3, 0.3, -0.34, 0, -0.05); }));
export const FORKED = flat((s) => { s.moveTo(-0.13, 0.5); s.lineTo(0.13, 0.5); s.quadraticCurveTo(0.2, 0, 0.5, -0.5); s.quadraticCurveTo(0.12, -0.1, 0, 0.04); s.quadraticCurveTo(-0.12, -0.1, -0.5, -0.5); s.quadraticCurveTo(-0.2, 0, -0.13, 0.5); });      // a swallow's tail, its root in front
// a fish's tail (its root in front) and the fin on its back
export const FISHTAIL = upright((s) => { s.moveTo(0.5, -0.1); s.quadraticCurveTo(0.1, -0.12, -0.5, -0.5); s.quadraticCurveTo(-0.3, -0.2, -0.16, 0); s.quadraticCurveTo(-0.3, 0.2, -0.5, 0.5); s.quadraticCurveTo(0.1, 0.12, 0.5, 0.1); });
export const FIN = upright((s) => { s.moveTo(0.5, -0.5); s.quadraticCurveTo(0.2, 0.2, -0.36, 0.5); s.quadraticCurveTo(-0.2, 0, -0.5, -0.5); });
// a snail's shell (wound in the way it faces) and its body with the horns
export const SHELL = (() => {
  const N = 34, M = 8, p = [], idx = [];
  for (let i = 0; i <= N; i++) { const a = (i / N) * 2.3 * Math.PI * 2, r = 0.5 * Math.exp(-0.125 * a), t = r * 0.5; for (let j = 0; j < M; j++) { const u = (j / M) * Math.PI * 2, q = r * 0.62 + Math.cos(u) * t * 0.72; p.push(Math.sin(u) * t * 0.95 + (i / N) * 0.06, -q * Math.cos(a), -q * Math.sin(a)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M); idx.push(a, a + M, b, b, a + M, b + M); }
  for (let j = 1; j < M - 1; j++) idx.push(0, j, j + 1);      // (its mouth is closed)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return fit(merge([g]));
})();
export const SLUG = fit(merge([at(BALL, 0, -0.34, -0.06, [0.2, 0.13, 0.46]), at(BALL, 0, -0.12, 0.34, [0.14, 0.26, 0.15], 0.35), ...[-1, 1].flatMap((s) => [at(ROD, s * 0.08, 0.26, 0.46, [0.018, 0.34, 0.018], 0.25, 0, -s * 0.22), at(BALL, s * 0.115, 0.43, 0.5, 0.04)])]));
// a crab's or crayfish's claw, open in front; a hedgehog's coat of spines (over a body of about 0.8 of its size)
export const CLAW = flat((s) => { s.moveTo(0, -0.5); s.bezierCurveTo(0.5, -0.42, 0.56, 0.2, 0.2, 0.5); s.lineTo(0.1, 0.06); s.lineTo(-0.06, 0.44); s.bezierCurveTo(-0.42, 0.3, -0.42, -0.36, 0, -0.5); });
export const SPINES = fit(merge(Array.from({ length: 74 }, (_, i) => {      // (evenly spread over the back: a golden spiral)
  const y = 1 - (i + 0.5) / 74 * 1.06, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), v = new THREE.Vector3(Math.cos(a) * r, Math.max(-0.05, y), Math.sin(a) * r - 0.25).normalize();
  return new THREE.ConeGeometry(0.05, 0.34, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)).translate(v.x * 0.92, v.y * 0.92, v.z * 0.92);
})));

// ---- plants ----
export const LEAF = flat((s) => { s.moveTo(0, 0.5); s.bezierCurveTo(0.4, 0.26, 0.5, -0.06, 0.05, -0.34); s.lineTo(0.03, -0.5); s.lineTo(-0.03, -0.5); s.lineTo(-0.05, -0.34); s.bezierCurveTo(-0.5, -0.06, -0.4, 0.26, 0, 0.5); });      // (its stalk is at the back)
export const MAPLE = flat((s) => { [[0.03, -0.5], [0.03, -0.24], [0.26, -0.3], [0.24, -0.18], [0.5, 0.02], [0.4, 0.07], [0.44, 0.24], [0.27, 0.18], [0.17, 0.12], [0.2, 0.34], [0.1, 0.32], [0, 0.5]].forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); [[0.1, 0.32], [0.2, 0.34], [0.17, 0.12], [0.27, 0.18], [0.44, 0.24], [0.4, 0.07], [0.5, 0.02], [0.24, -0.18], [0.26, -0.3], [0.03, -0.24], [0.03, -0.5]].forEach(([x, z]) => s.lineTo(-x, z)); });

// ---- the table: the handle is at the back ----
export const SPOON = flat((s) => { s.moveTo(-0.13, -0.5); s.lineTo(0.13, -0.5); s.lineTo(0.08, 0.08); s.bezierCurveTo(0.56, 0.12, 0.56, 0.5, 0, 0.5); s.bezierCurveTo(-0.56, 0.5, -0.56, 0.12, -0.08, 0.08); });
export const FORK = flat((s) => { s.moveTo(-0.13, -0.5); s.lineTo(0.13, -0.5); s.lineTo(0.08, 0); s.bezierCurveTo(0.3, 0.02, 0.5, 0.06, 0.5, 0.2); for (const x of [0.5, 0.205, -0.09]) { s.lineTo(x, 0.5); s.lineTo(x - 0.15, 0.5); s.lineTo(x - 0.15, 0.2); s.lineTo(x - 0.295, 0.2); } s.lineTo(-0.385, 0.5); s.lineTo(-0.5, 0.5); s.lineTo(-0.5, 0.2); s.bezierCurveTo(-0.5, 0.06, -0.3, 0.02, -0.08, 0); });
export const KNIFE = flat((s) => { s.moveTo(-0.34, -0.5); s.lineTo(0.34, -0.5); s.lineTo(0.3, -0.03); s.lineTo(0.5, 0.01); s.lineTo(0.5, 0.26); s.quadraticCurveTo(0.42, 0.46, -0.42, 0.5); s.lineTo(-0.42, 0.01); s.lineTo(-0.3, -0.03); });
export const STEAM = fit(merge([[-0.16, 0, 0.8], [0.14, 0.12, 1], [0.02, -0.14, 0.6]].map(([x, z, h], i) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 1, 2, 3, 4, 5].map((k) => new THREE.Vector3(x + Math.sin(k * 1.35 + i * 2) * 0.07, k / 5 * h, z + Math.cos(k * 1.1 + i) * 0.03))), 12, 0.026, 5))));      // three thin wisps over a cup

// ---- tools: only their heads, the handle is a thin box. RAKE and TINES point down, the handle goes in at the top ----
export const RAKE = fit(merge([at(CUBE, 0, 0.4, 0, [1, 0.2, 0.5]), ...Array.from({ length: 9 }, (_, i) => at(CONE, -0.46 + i * 0.115, -0.1, 0.1, [0.03, -0.8, 0.12]))].map((g, i) => (i ? turn(g) : g))));
function turn(g) { const h = g.index ? g.toNonIndexed() : g; for (const a of Object.values(h.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t; } return h; }
export const TINES = facing((s) => { s.moveTo(-0.06, 0.5); s.lineTo(0.06, 0.5); s.lineTo(0.06, 0.24); s.bezierCurveTo(0.3, 0.24, 0.5, 0.2, 0.5, 0); s.lineTo(0.45, -0.5); for (const x of [0.405, 0.105, -0.195]) { s.lineTo(x, 0.06); s.lineTo(x - 0.21, 0.06); s.lineTo(x - 0.255, -0.5); } s.lineTo(-0.5, 0); s.bezierCurveTo(-0.5, 0.2, -0.3, 0.24, -0.06, 0.24); });
export const SPADE = facing((s) => { s.moveTo(-0.09, 0.5); s.lineTo(0.09, 0.5); s.lineTo(0.1, 0.32); s.lineTo(0.5, 0.28); s.lineTo(0.46, -0.16); s.quadraticCurveTo(0.32, -0.42, 0, -0.5); s.quadraticCurveTo(-0.32, -0.42, -0.46, -0.16); s.lineTo(-0.5, 0.28); s.lineTo(-0.1, 0.32); });
export const AXE = facing((s) => { s.moveTo(0.5, 0.26); s.lineTo(0.5, -0.26); s.lineTo(0.12, -0.22); s.quadraticCurveTo(-0.18, -0.28, -0.42, -0.5); s.quadraticCurveTo(-0.58, 0, -0.42, 0.5); s.quadraticCurveTo(-0.18, 0.28, 0.12, 0.22); });      // (its edge at -x, the handle goes through at x = 0.35)
export const BRISTLES = flat((s) => { s.moveTo(-0.34, -0.5); s.lineTo(0.34, -0.5); s.lineTo(0.5, 0.4); s.quadraticCurveTo(0, 0.6, -0.5, 0.4); });
export const QUILL = flat((s) => { s.moveTo(-0.05, -0.5); s.lineTo(0.05, -0.5); s.lineTo(0.06, -0.2); s.bezierCurveTo(0.36, -0.16, 0.44, -0.04, 0.46, 0.04); s.lineTo(0.2, 0.02); s.lineTo(0.5, 0.14); s.bezierCurveTo(0.46, 0.32, 0.26, 0.46, -0.06, 0.5); s.bezierCurveTo(-0.34, 0.3, -0.44, 0.16, -0.42, 0); s.lineTo(-0.2, -0.02); s.lineTo(-0.4, -0.1); s.quadraticCurveTo(-0.3, -0.2, -0.06, -0.2); });      // a feather to write with: its point is at the back
export const MITTEN = pair(fit(merge([at(BALL, 0.12, 0, 0, [0.4, 0.3, 0.24]), at(BALL, 0.02, 0.27, 0.06, [0.19, 0.11, 0.12], 0, 0, 0.7), at(ROD, -0.32, 0, 0, [0.21, 0.26, 0.21], 0, 0, Math.PI / 2)])));      // (the fingers point outwards, the thumb up)

// ---- games: laid on a ball or a ring of radius 1, as G.SPHERE is ----
export const PATCHES = (() => {      // the black patches of a football, just over the skin of a ball of the same scale
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = [], v = new THREE.Vector3(), p = [], n = [], Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
  for (let i = 0; i < ico.count; i++) { v.fromBufferAttribute(ico, i); if (!seen.some((s) => s.distanceTo(v) < 0.01)) seen.push(v.clone()); }
  for (const c of seen) { q.setFromUnitVectors(Z, c); const ring = Array.from({ length: 5 }, (_, i) => new THREE.Vector3(Math.cos(i * 1.2566) * 0.36, Math.sin(i * 1.2566) * 0.36, 0.95).normalize().applyQuaternion(q).multiplyScalar(1.02)), m = c.clone().multiplyScalar(1.035); for (let i = 0; i < 5; i++) for (const w of [m, ring[i], ring[(i + 1) % 5]]) { p.push(w.x, w.y, w.z); n.push(c.x, c.y, c.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return g;
})();
const belly = (right) => facing((s) => { s.moveTo(0, -0.5); for (let i = 0; i < right.length; i += 6) s.bezierCurveTo(...right.slice(i, i + 6)); const back = [0, -0.5, ...right]; for (let i = back.length - 8; i >= 0; i -= 6) s.bezierCurveTo(-back[i + 4], back[i + 5], -back[i + 2], back[i + 3], -back[i], back[i + 1]); });      // (the right side from below, then its mirror picture)
export const VIOLIN = belly([0.3, -0.5, 0.5, -0.4, 0.5, -0.22, 0.5, -0.08, 0.34, -0.06, 0.3, 0.03, 0.28, 0.12, 0.4, 0.14, 0.4, 0.27, 0.4, 0.42, 0.22, 0.5, 0, 0.5]);      // the bodies of a violin and a guitar: the neck goes up from them
export const GUITAR = belly([0.34, -0.5, 0.5, -0.38, 0.5, -0.2, 0.5, -0.04, 0.33, 0, 0.33, 0.1, 0.33, 0.19, 0.39, 0.21, 0.39, 0.31, 0.39, 0.44, 0.22, 0.5, 0, 0.5]);
export const RACKET = fit(merge([new THREE.TorusGeometry(0.28, 0.035, 6, 20).scale(0.86, 1.12, 1).translate(0, 0.2, 0), at(ROD, 0, -0.32, 0, [0.035, 0.42, 0.035]), at(ROD, -0.07, -0.13, 0, [0.02, 0.16, 0.02], 0, 0, 0.5), at(ROD, 0.07, -0.13, 0, [0.02, 0.16, 0.02], 0, 0, -0.5)]));      // its frame and handle (up is the head)
export const STRINGS = fit(merge([...[-0.16, -0.08, 0, 0.08, 0.16].map((x) => at(CUBE, x, 0, 0, [0.008, 0.6 * Math.sqrt(1 - (x / 0.25) ** 2), 0.008])), ...[-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24].map((y) => at(CUBE, 0, y, 0, [0.47 * Math.sqrt(1 - (y / 0.32) ** 2), 0.008, 0.008]))]));      // (0.75 as wide and 0.62 as high as the racket, 0.19 of its height above its middle)
