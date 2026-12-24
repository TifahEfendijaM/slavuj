// Which way a solid shape faces. The bird feels for walls with rays, and a ray meets only faces that look towards it. A closed shape
// whose faces were written looking inwards (Sarajevo's roofs were: sixty-two of them) is therefore air from outside and a cage from
// inside: the bird dived through the tiles and could not get out again. Nobody sees such a mistake, because the town is drawn from
// both sides. So every shape is looked at once when it becomes a collider, and one that is closed gets its faces turned outwards.
// An open sheet (an awning, a sail, a roof without a floor) has no inside: it is solid from both sides (see Builder.add in paper.js).
import * as THREE from 'three';

const MOST = 6000;      // (more triangles than this: the land itself, which is open anyway)
const known = new WeakMap();

// what a shape is: closed or not, and, if closed, which of its triangles look inwards (none: null; all: true; some: a list)
function read(geo) {
  let r = known.get(geo); if (r) return r;
  const p = geo.attributes.position, ix = geo.index, n = p ? Math.floor((ix || p).count / 3) : 0;
  r = { open: true, turn: null }; known.set(geo, r);
  if (!n || n > MOST || p.isInterleavedBufferAttribute) return r;
  // corners that lie in the same place are one corner
  const at = new Map(), id = new Uint32Array(n * 3), P = new Float64Array(n * 9);
  for (let i = 0; i < n * 3; i++) {
    const k = ix ? ix.getX(i) : i, x = p.getX(k), y = p.getY(k), z = p.getZ(k), key = `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)}`;
    let v = at.get(key); if (v === undefined) at.set(key, v = at.size); id[i] = v; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
  }
  // every edge of a closed shape belongs to two triangles, which run along it in opposite directions if both look the same way
  const edges = new Map(), V = at.size; let vol = 0, odd = false, flat = 0;
  for (let t = 0; t < n; t++) {
    const a = id[t * 3], b = id[t * 3 + 1], c = id[t * 3 + 2]; if (a === b || b === c || a === c) { flat++; continue; }
    const o = t * 9; vol += P[o] * (P[o + 4] * P[o + 8] - P[o + 5] * P[o + 7]) + P[o + 1] * (P[o + 5] * P[o + 6] - P[o + 3] * P[o + 8]) + P[o + 2] * (P[o + 3] * P[o + 7] - P[o + 4] * P[o + 6]);
    for (let j = 0; j < 3; j++) { const u = id[t * 3 + j], w = id[t * 3 + (j + 1) % 3], key = u < w ? u * V + w : w * V + u, e = edges.get(key) || 0; edges.set(key, e + (u < w ? 1 : 65536)); }
  }
  for (const e of edges.values()) { const f = e & 65535, b = e >>> 16; if (f + b !== 2) return r; if (f !== b) odd = true; }
  if (!edges.size) return r;
  r.open = false;
  if (!odd) { if (vol < 0) r.turn = true; return r; }
  // Some look one way and some the other. Each is asked by itself: a line from its middle along the way it looks leaves a closed shape
  // through an even number of its other faces if it looks outwards
  const list = []; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(), d = new THREE.Vector3(), tri = new THREE.Triangle(), ray = new THREE.Ray(), hit = new THREE.Vector3();
  const corner = (t, j, v) => v.set(P[t * 9 + j * 3], P[t * 9 + j * 3 + 1], P[t * 9 + j * 3 + 2]);
  for (let t = 0; t < n; t++) {
    corner(t, 0, a); corner(t, 1, b); corner(t, 2, c); tri.set(a, b, c).getNormal(d); if (d.lengthSq() < 0.5) continue;
    // (a little off the middle, and not quite straight: so that the line does not run along an edge of another face)
    m.copy(a).multiplyScalar(0.41).addScaledVector(b, 0.33).addScaledVector(c, 0.26); d.x += 0.0137; d.y += 0.0071; d.z -= 0.0113; d.normalize(); ray.set(m, d);
    let through = 0;
    for (let s = 0; s < n; s++) if (s !== t) { corner(s, 0, a); corner(s, 1, b); corner(s, 2, c); if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceToSquared(m) > 1e-12) through++; }
    if (through & 1) list.push(t);
  }
  if (list.length === n - flat) r.turn = true; else if (list.length) r.turn = list;
  return r;
}

const turned = new WeakMap();
// the same shape with the faces that looked inwards turned round (its corners are shared with the one that is drawn)
function turnedOf(geo, turn) {
  let g = turned.get(geo); if (g) return g;
  const p = geo.attributes.position, ix = geo.index, n = (ix || p).count, idx = new (p.count > 65535 ? Uint32Array : Uint16Array)(n), which = turn === true ? null : new Set(turn);
  for (let i = 0; i < n; i += 3) {
    const k = (j) => (ix ? ix.getX(i + j) : i + j), flip = !which || which.has(i / 3);
    idx[i] = k(0); idx[i + 1] = k(flip ? 2 : 1); idx[i + 2] = k(flip ? 1 : 2);
  }
  g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.turnedFrom = geo;
  turned.set(geo, g); return g;
}

// The shape a collider is made of: `geo` itself, or a copy that faces outwards. (However it is put into the town, through a mirror too: a ray is
// taken into the shape's own space before it is tried, so only the shape itself counts.)
export function facing(geo) { const r = read(geo); return r.open || !r.turn ? geo : turnedOf(geo, r.turn); }
// has the shape no inside? (a sheet, a bowl, a roof without a floor)
export const isOpen = (geo) => read(geo).open;

// Which way an open piece of land looks on the whole, once it stands in the town (W): 1 up (ground: the bird is above it), -1 down (ground written
// upside down), 0 neither (a cliff, a canyon wall with its rim: nobody can say from the shape alone which side of it is rock)
const leans = new WeakMap(), _m = new THREE.Matrix3(), _v = new THREE.Vector3();
export function lean(geo, W) {
  let a = leans.get(geo);
  if (!a) {
    const p = geo.attributes.position, ix = geo.index, n = Math.floor((ix || p).count / 3), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let x = 0, y = 0, z = 0, all = 0;
    for (let t = 0; t < n; t++) {
      const k = (j) => (ix ? ix.getX(t * 3 + j) : t * 3 + j); A.fromBufferAttribute(p, k(0)); B.fromBufferAttribute(p, k(1)).sub(A); C.fromBufferAttribute(p, k(2)).sub(A); B.cross(C);
      x += B.x; y += B.y; z += B.z; all += B.length();
    }
    leans.set(geo, a = all > 0 ? [x / all, y / all, z / all] : [0, 1, 0]);
  }
  _m.getNormalMatrix(W); const len = Math.hypot(a[0], a[1], a[2]), y = len ? _v.set(a[0], a[1], a[2]).applyMatrix3(_m).normalize().y * len : 0;      // (len: how much its faces agree; a bowl's cancel each other out)
  return y >= 0.5 ? 1 : y <= -0.5 ? -1 : 0;
}
// an open shape turned round whole (ground that was written looking down)
export const flipped = (geo) => turnedOf(geo, true);
