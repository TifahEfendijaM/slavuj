// Looking along a ray, fast. The bird feels its way with twenty looks a frame in flight and fifty on foot, and three.js answers
// each of them by trying every collider and every triangle of the great ground meshes: most of a phone's frame went on that.
// Here boxes rule out what the ray does not come near. All the rest is still asked of three's own raycast, so the answer is
// the very same one, to the last bit:   nearest(ray, list)   is   ray.intersectObjects(list, false)[0]
// - The boxes are a hundred-thousandth larger than what is in them, which is far more than rounding can amount to.
// - Nobody has to say that a collider moved, came or went: before a look all of them are compared with what their boxes were
//   made from. Code that looks many times and moves nothing in between has that done once (still).
import * as THREE from 'three';

const PAD = 1e-5, FAR = 1e30, MANY = 32;      // (a shape with more triangles than MANY gets a tree of its own)
const sane = (v, most) => Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) < most;      // (no for anything that is not a number, too)

// ---- a tree of boxes ----
// box: x0 y0 z0 x1 y1 z1 for each of n things. They are parted in the middle of where they lie, along the longest side, again
// and again until no more than `leaf` are left together. Part q reaches as far as at[6q..]; it holds num[q] things of `order`
// from kid[q] on, or, where that is 0, the parts kid[q] and kid[q] + 1.
function tree(box, n, leaf) {
  const order = new Uint32Array(n), at = new Float32Array(12 * n + 6), kid = new Uint32Array(2 * n + 1), num = new Uint32Array(2 * n + 1), lo = [0, 0, 0], hi = [0, 0, 0]; let used = 1;
  for (let i = 0; i < n; i++) order[i] = i;
  const part = (q, a, z) => {
    for (let c = 0; c < 3; c++) {
      let b0 = Infinity, b1 = -Infinity, m0 = Infinity, m1 = -Infinity;
      for (let i = a; i < z; i++) { const k = order[i] * 6 + c, u = box[k], v = box[k + 3], m = u + v; if (u < b0) b0 = u; if (v > b1) b1 = v; if (m < m0) m0 = m; if (m > m1) m1 = m; }
      at[q * 6 + c] = b0; at[q * 6 + c + 3] = b1; lo[c] = m0; hi[c] = m1;
    }
    const x = hi[0] - lo[0], y = hi[1] - lo[1], w = hi[2] - lo[2], c = x >= y && x >= w ? 0 : y >= w ? 1 : 2, half = (lo[c] + hi[c]) / 2; let mid = a;
    if (z - a > leaf) for (let i = a; i < z; i++) { const o = order[i]; if (box[o * 6 + c] + box[o * 6 + c + 3] < half) { order[i] = order[mid]; order[mid++] = o; } }
    if (mid === a) { kid[q] = a; num[q] = z - a; return; }      // (few enough, or all in one place)
    const k = used; used += 2; kid[q] = k; part(k, a, mid); part(k + 1, mid, z);
  };
  part(0, 0, n); return { order, at: at.slice(0, used * 6), kid: kid.slice(0, used), num: num.slice(0, used) };
}

// a line made ready for boxes
const over = (x) => 1 / (Math.abs(x) < 1e-200 ? 1e-200 : x);
class Line {
  constructor() { this.ox = this.oy = this.oz = this.ix = this.iy = this.iz = 0.5; }
  set({ origin: o, direction: d }) { this.ox = o.x; this.oy = o.y; this.oz = o.z; this.ix = over(d.x); this.iy = over(d.y); this.iz = over(d.z); return this; }
}
// how far along the line comes into the box at b[k], if that is within far (Infinity: it does not)
function enter(b, k, l, far) {
  let a = (b[k] - l.ox) * l.ix, z = (b[k + 3] - l.ox) * l.ix, t0 = a < z ? a : z, t1 = a < z ? z : a;
  a = (b[k + 1] - l.oy) * l.iy; z = (b[k + 4] - l.oy) * l.iy; if (a < z) { if (a > t0) t0 = a; if (z < t1) t1 = z; } else { if (z > t0) t0 = z; if (a < t1) t1 = a; }
  a = (b[k + 2] - l.oz) * l.iz; z = (b[k + 5] - l.oz) * l.iz; if (a < z) { if (a > t0) t0 = a; if (z < t1) t1 = z; } else { if (z > t0) t0 = z; if (a < t1) t1 = a; }
  return t0 <= t1 && t1 >= 0 && t0 <= far ? t0 : Infinity;
}
// all the last parts the line comes to within far, the nearer ones first: meet(from, to) tries what they hold, and says how far is still of interest
const WAIT = new Uint32Array(4096), WHEN = new Float64Array(4096); let top = 0;
function walk({ at, kid, num }, l, far, meet) {
  const base = top; let q = 0, e = enter(at, 0, l, far);
  for (;;) {
    if (e <= far) {
      if (num[q]) far = meet(kid[q], kid[q] + num[q]);
      else {
        let a = kid[q], b = a + 1, ea = enter(at, a * 6, l, far), eb = enter(at, b * 6, l, far);
        if (eb < ea) { const s = a, es = ea; a = b; b = s; ea = eb; eb = es; }
        if (eb <= far) { WAIT[top] = b; WHEN[top++] = eb; }
        q = a; e = ea; continue;
      }
    }
    if (top === base) return;
    q = WAIT[--top]; e = WHEN[top];
  }
}

// ---- shapes ----
// how large a shape is, and the tree of its triangles if they are many: worked out once, however many colliders share it
const shapes = new WeakMap(), asWas = (s) => { const p = s.g.attributes.position, x = s.g.index; return p === s.p && x === s.x && p?.version === s.pv && x?.version === s.xv; };
function shapeOf(g) {
  let s = shapes.get(g); if (s && asWas(s)) return s;
  const p = g.attributes.position, x = g.index, n = p ? Math.ceil((x || p).count / 3) : 0, lo = [FAR, FAR, FAR], hi = [-FAR, -FAR, -FAR], box = new Float32Array(n * 6), v = new THREE.Vector3(); let size = p?.isInterleavedBufferAttribute ? NaN : 0;      // (not a number: out of the ordinary, three has to try it all)
  for (let i = 0; i < n * 3; i++) {
    v.fromBufferAttribute(p, x ? x.getX(i) : i); size = Math.max(size, Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    for (let c = 0; c < 3; c++) { const u = c === 0 ? v.x : c === 1 ? v.y : v.z, k = Math.floor(i / 3) * 6 + c; if (u < lo[c]) lo[c] = u; if (u > hi[c]) hi[c] = u; if (i % 3 === 0 || u < box[k]) box[k] = u; if (i % 3 === 0 || u > box[k + 3]) box[k + 3] = u; }
  }
  for (let i = 0; i < n * 6; i++) box[i] += (i % 6 < 3 ? -PAD : PAD) * size;
  shapes.set(g, s = { g, p, pv: p?.version, x, xv: x?.version, lo, hi, size, tree: n > MANY ? tree(box, n, 4) : null }); return s;
}
// a mesh of many triangles has only those tried whose boxes the ray meets, whoever asks: this goes in front of the place where
// three's raycast tries them all. (Should a new three.js call that place something else, all stays right and only gets slower.)
const all = THREE.Mesh.prototype._computeIntersections, OWN = new Line();
THREE.Mesh.prototype._computeIntersections = function (ray, out, own) {
  const g = this.geometry, d = g.drawRange, many = (g.index || g.attributes.position)?.count > MANY * 3 && d.start === 0 && d.count === Infinity && !Array.isArray(this.material) && !this.isSkinnedMesh && !g.morphAttributes.position;
  const s = many ? shapeOf(g) : null; if (!s?.tree || !sane(own.origin, s.size * 1e7) || !sane(own.direction, 9)) return all.call(this, ray, out, own);
  const e = this.matrixWorld.elements, { x, y, z } = own.direction, long = Math.hypot(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z);      // (a step along the ray in the shape's own measure is this long in the world)
  const far = Math.min(FAR, (ray.far / long) * (1 + PAD) + s.size * PAD), n = out.length, { order } = s.tree; if (!(far >= 0)) return all.call(this, ray, out, own);
  d.count = 3; try { walk(s.tree, OWN.set(own), far, (a, b) => { for (; a < b; a++) { d.start = order[a] * 3; all.call(this, ray, out, own); } return far; }); } finally { d.start = 0; d.count = Infinity; }
  if (out.length > n + 1) out.push(...out.splice(n).sort((a, b) => a.faceIndex - b.faceIndex));      // (in the order three finds them)
};

// ---- a list of colliders ----
class Index {
  constructor(list) { this.list = list; this.trust = this.sure = false; this.make(); }
  make() {
    const { list } = this, n = list.length; this.seen = list.slice(); this.geo = list.map((c) => c.geometry); this.shape = this.geo.map(shapeOf); this.shapes = [...new Set(this.shape)];
    this.was = new Float64Array(n * 16); this.box = new Float32Array(n * 6); this.moved = new Uint8Array(n); this.loose = [];
    for (let i = 0; i < n; i++) this.place(i);
    this.tree = tree(this.box, n, 2);
  }
  // the box around a collider, from its shape's own (around everything, if there is anything out of the ordinary about it)
  place(i) {
    const c = this.list[i], e = c.matrixWorld.elements, { was, box } = this, { lo, hi, size } = this.shape[i]; let sum = size; for (let j = 0; j < 16; j++) sum += Math.abs(was[i * 16 + j] = e[j]);
    const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]), flat = Math.min(sx, sy, sz) < 1e-6 * Math.max(sx, sy, sz);
    const odd = !(sum < FAR) || flat || e[3] !== 0 || e[7] !== 0 || e[11] !== 0 || e[15] !== 1 || c.raycast !== THREE.Mesh.prototype.raycast || c.isSkinnedMesh || c.morphTargetInfluences;
    for (let j = 0; j < 3; j++) {
      let m = 0, r = FAR; if (!odd) { m = e[12 + j]; r = 1e-4; for (let a = 0; a < 3; a++) { const w = e[a * 4 + j] / 2; m += w * (lo[a] + hi[a]); r += Math.abs(w) * (hi[a] - lo[a]); } r += (Math.abs(m) + r) * PAD; }
      box[i * 6 + j] = m - r; box[i * 6 + j + 3] = m + r;
    }
  }
  // is everything where it was? What has moved leaves the tree and is looked at on its own from then on (the people, a cat, a tram: a handful)
  check() {
    const { list, seen, geo, was, shapes } = this, n = seen.length; let sum = 0; if (list.length !== n) return this.make();
    for (let from = 0; from < n; from += 64) {
      const to = Math.min(n, from + 64); for (let i = from; i < to; i++) { const e = list[i].matrixWorld.elements; sum += e[0] + e[7] + e[14]; }      // (only touched: so the memory of the whole batch is fetched at once, which takes half the time)
      for (let i = from, k = i * 16; i < to; i++, k += 16) {
        const c = list[i], e = c.matrixWorld.elements; if (c !== seen[i] || c.geometry !== geo[i]) return this.make();
        if (e[12] !== was[k + 12] || e[13] !== was[k + 13] || e[14] !== was[k + 14] || e[0] !== was[k] || e[1] !== was[k + 1] || e[2] !== was[k + 2] || e[4] !== was[k + 4] || e[5] !== was[k + 5] || e[6] !== was[k + 6]
          || e[8] !== was[k + 8] || e[9] !== was[k + 9] || e[10] !== was[k + 10] || e[3] !== was[k + 3] || e[7] !== was[k + 7] || e[11] !== was[k + 11] || e[15] !== was[k + 15]) { this.place(i); if (!this.moved[i]) { this.moved[i] = 1; this.loose.push(i); } }
      }
    }
    this.sum = sum; for (let i = 0; i < shapes.length; i++) if (!asWas(shapes[i])) return this.make();
  }
}
const known = new WeakMap(), indexOf = (list) => { let x = known.get(list); if (!x) known.set(list, x = new Index(list)); return x; };

// while fn runs, nobody moves these colliders: they are compared once, not before every look
export function still(list, fn) { const x = indexOf(list); x.trust = true; x.sure = false; try { return fn(); } finally { x.trust = false; } }

// the look in progress, and the nearest find so far: of two equally far the earlier collider, then the earlier triangle, as in three's own sorting
const WORLD = new Line(), finds = []; let R = null, X = null, keep = null, best = null, bestI = -1, odd = false;
const reach = () => (best ? best.distance : Math.min(R.far, FAR)) * (1 + PAD) + 1e-3;
function ask(i) {
  const c = X.list[i]; if (enter(X.box, i * 6, WORLD, reach()) === Infinity || (keep && !keep(c)) || !c.layers.test(R.layers)) return;
  finds.length = 0; c.raycast(R, finds);
  for (const h of finds) if (!(h.distance >= 0)) odd = true; else if (!best || h.distance < best.distance || (h.distance === best.distance && i < bestI)) { best = h; bestI = i; }
}
const askAll = (a, b) => { const { order } = X.tree; for (; a < b; a++) if (!X.moved[order[a]]) ask(order[a]); return reach(); };

// the nearest collider the ray meets, as ray.intersectObjects(list, false)[0] would give it. only: a test that says which of them count
export function nearest(ray, list, only = null) {
  const x = indexOf(list), d = ray.ray.direction; if (!x.trust || !x.sure) { x.check(); x.sure = true; }
  odd = !(ray.far >= 0) || !sane(ray.ray.origin, 1e6) || !(Math.abs(d.lengthSq() - 1) < 1e-6);
  if (!odd) {
    top = 0; R = ray; X = x; keep = only; best = null; WORLD.set(ray.ray);
    for (let i = 0; i < x.loose.length; i++) ask(x.loose[i]);
    if (list.length) walk(x.tree, WORLD, reach(), askAll);
  }
  return odd ? ray.intersectObjects(only ? list.filter(only) : list, false)[0] : best || undefined;      // (something out of the ordinary, a direction of no length, say: the long way)
}
