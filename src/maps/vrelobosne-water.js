// Vrelo Bosne: where the water is. The springs' ponds, the lake with its islands, the brook and the young Bosna are one
// field (below zero: water), from which the banks are drawn (vrelobosne-world.js cuts them out of the land) and by which
// everything else keeps out of the water or finds it (the swans, the falling leaves, the reeds along the shore).
// x runs east, z south. The ponds lie at WY, the river below the weir at RY, the land at GY.
export const GY = 0.5, WY = 0, RY = -0.9;
export const WEIR_X = -41;      // the stone sill across the lake's outflow

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const blob = (x, z, cx, cz, rx, rz, ph, amp = 1) => { const u = (x - cx) / rx, v = (z - cz) / rz, a = Math.atan2(v, u), k = 1 + amp * (0.055 * Math.sin(3 * a + ph) + 0.035 * Math.sin(5 * a + ph * 2.3)); return (Math.hypot(u, v) / k - 1) * Math.min(rx, rz); };
// how far from a line of points, each with its own half width: [x, z, r]
const line = (x, z, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az, ar] = pts[i], [bx, bz, br] = pts[i + 1], dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * u, z - az - dz * u) - (ar + (br - ar) * u)); } return d; };

// a line of [x, z, r] rounded off: more points along a smooth curve through the given ones (Catmull-Rom)
const smooth = (pts, n = 4) => { const out = [], P = (i) => pts[Math.min(pts.length - 1, Math.max(0, i))]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } out.push(pts[pts.length - 1]); return out; };

export const LAKE = { x: -76, z: -1, rx: 32, rz: 21 }, VRELO = { x: -90, z: -49, rx: 21, rz: 13.6 }, WEST = { x: -134, z: 0, rx: 15, rz: 13 };
export const ISLE = { x: -87, z: 0, rx: 10, rz: 11.5 }, ISLET = { x: -57, z: -5, rx: 4.4, rz: 5.2 };
export const C1 = smooth([[-78, -38, 2.6], [-70, -30, 2.4], [-66, -22, 2.5], [-66, -15, 3]]);      // from the springs' pond down to the lake
export const C2 = smooth([[-123, -1, 2.3], [-114, -3, 2.0], [-105, -2, 2.4]]);      // from the west pond into the lake
export const BROOK = smooth([[-40, -57.2, 1.1], [-37, -48, 0.95], [-41, -40, 0.9], [-38, -31, 0.95], [-43, -23, 0.9], [-47, -15, 1.0], [-50.5, -9.5, 1.6]], 5);      // from the little spring to the lake
export const RIVER = smooth([[-49, 3, 3.6], [-41, 4, 3.6], [-34, 9, 3.6], [-28, 20, 3.8], [-24.6, 34, 4.0], [-18, 50, 4.4], [-6, 64, 5.0], [14, 75, 5.6], [44, 82, 6.4], [76, 86, 7.6], [96, 88, 8.2], [130, 91, 7.4], [180, 99, 7.0], [240, 104, 7.0], [326, 100, 7.0]], 3);      // the Bosna: out of the lake, over the weir and away

// below zero: water
export function field(x, z) {
  let d = blob(x, z, LAKE.x, LAKE.z, LAKE.rx, LAKE.rz, 0.7);
  if (z < -20) d = smin(d, blob(x, z, VRELO.x, VRELO.z, VRELO.rx, VRELO.rz, 2.1), 2);
  if (x < -100) d = smin(d, blob(x, z, WEST.x, WEST.z, WEST.rx, WEST.rz, 4.0), 2);
  if (z < -8 && x > -84 && x < -58) d = smin(d, line(x, z, C1), 2.4);
  if (x > -128 && x < -100) d = smin(d, line(x, z, C2), 2);
  if (x > -56 && x < -30 && z < -4) d = smin(d, line(x, z, BROOK), 0.8);
  if (x > -54) d = smin(d, line(x, z, RIVER), 2);
  if (x < -70) d = Math.max(d, -blob(x, z, ISLE.x, ISLE.z, ISLE.rx, ISLE.rz, 5.2));
  else if (x < -48 && z < 4) d = Math.max(d, -blob(x, z, ISLET.x, ISLET.z, ISLET.rx, ISLET.rz, 1.3));
  return d;
}
export const below = (x, z) => x > WEIR_X && z > -8;      // the river below the weir lies lower than the ponds
export const waterY = (x, z) => (below(x, z) ? RY : WY);
// what one comes down on at (x, z): the water, or the land
export const surface = (x, z) => (x < -170 || x > 336 || z < -72 || z > 122 ? GY : field(x, z) < 0 ? waterY(x, z) : GY);

// ---- the banks: the lines along which the field is zero, as closed rings of [x, z] ----
// (marching squares over a grid of `h` metres; a point of a ring lies on the grid line where the field changes its sign)
export function banks(x0 = -170, z0 = -72, x1 = 336, z1 = 122, h = 1) {
  const nx = Math.round((x1 - x0) / h), nz = Math.round((z1 - z0) / h), W = nx + 1, val = new Float32Array(W * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const v = field(x0 + i * h, z0 + j * h); val[j * W + i] = v === 0 ? 1e-6 : v; }
  const pts = new Map(), next = new Map();      // a point by the number of its grid line; which points it is joined to
  const H = (i, j) => { const id = (j * W + i) * 2; if (!pts.has(id)) { const a = val[j * W + i], b = val[j * W + i + 1]; pts.set(id, [x0 + (i + a / (a - b)) * h, z0 + j * h]); } return id; };
  const U = (i, j) => { const id = (j * W + i) * 2 + 1; if (!pts.has(id)) { const a = val[j * W + i], b = val[(j + 1) * W + i]; pts.set(id, [x0 + i * h, z0 + (j + a / (a - b)) * h]); } return id; };
  const join = (p, q) => { (next.get(p) || next.set(p, []).get(p)).push(q); (next.get(q) || next.set(q, []).get(q)).push(p); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = val[j * W + i] < 0, b = val[j * W + i + 1] < 0, c = val[(j + 1) * W + i + 1] < 0, d = val[(j + 1) * W + i] < 0, m = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (m === 0 || m === 15) continue;
    const B = () => H(i, j), T = () => H(i, j + 1), L = () => U(i, j), R = () => U(i + 1, j), mid = val[j * W + i] + val[j * W + i + 1] + val[(j + 1) * W + i + 1] + val[(j + 1) * W + i] < 0;
    if (m === 1 || m === 14) join(L(), B()); else if (m === 2 || m === 13) join(B(), R()); else if (m === 4 || m === 11) join(R(), T()); else if (m === 8 || m === 7) join(T(), L());
    else if (m === 3 || m === 12) join(L(), R()); else if (m === 6 || m === 9) join(B(), T());
    else if ((m === 5) === mid) { join(B(), R()); join(T(), L()); } else { join(L(), B()); join(R(), T()); }
  }
  const rings = [], seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue; const ring = []; let prev = -1, at = start;
    for (;;) { seen.add(at); ring.push(pts.get(at)); const n = next.get(at), to = n[0] !== prev ? n[0] : n[1]; if (to === undefined || to === start || seen.has(to)) break; prev = at; at = to; }
    if (ring.length > 5) rings.push(ring);
  }
  // fewer points where the bank runs straight
  const thin = (r, tol) => { let out = r; for (let pass = 0; pass < 3; pass++) { const keep = []; for (let i = 0; i < out.length; i++) { const p = keep.length ? keep[keep.length - 1] : out[out.length - 1], q = out[i], n = out[(i + 1) % out.length], dx = n[0] - p[0], dz = n[1] - p[1], l = Math.hypot(dx, dz) || 1; if (Math.abs((q[0] - p[0]) * dz - (q[1] - p[1]) * dx) / l > tol || l > 9) keep.push(q); } out = keep; } return out; };
  return rings.map((r) => thin(r, 0.05));
}
export const within = ([x, z], ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; } return inside; };
