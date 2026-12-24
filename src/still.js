// What stands still is drawn together.
// People, animals and all that a town will move stand frozen in the sketch until its finale, and each is made of up to thirty pieces. To the
// graphics chip every piece was a thing of its own, with its outline twice that: some three hundred of the four hundred things sent off for
// one picture of Sarajevo, and on a weak phone the sending alone took longer than the picture may take. Here those pieces are put together,
// once, as the town opens: each corner at its place in the town, all of one paint in one part, by the squares of the town (the town's own
// parts, src/paper.js, stand beside them in `stage`). A piece that moves after all, is hidden, or gets another shape, is taken out of its
// part at once and drawn on its own again, as it always was (wake); when it has stood still for a while, it goes back in (rest).
// When the town comes alive, everything moves: the parts are given up, the last of them as the life begins, and the pieces go into the
// parts of the living town instead (LIVE, below), where they move and are still drawn together.
//
// It also sees to where everything is (tend): three.js works that out anew for every object in every picture, moved or not. Here only
// what has changed since the last picture is worked out, and whatever hangs on it.
import * as THREE from 'three';
import { stage, shared, stillMat, liveMat, isWash, isHull, CELL, SPLIT, UNSEEN } from './paper.js';

const CALM = 40;      // pictures a piece has to stand still for before it goes (back) into its part
const NUMBERS = { position: 3, normal: 3, uv: 2, aCol: 3, aBleed: 3, aSeed: 3, aPar: 4, aAni: 4, aOwn: 3, aOwnN: 3, aRx: 4, aRz: 3 }, KEPT = ['uv', 'aCol', 'aBleed', 'aSeed', 'aPar', 'aAni'], EDGE = ['position', 'normal', 'aSeed', 'aAni', 'aOwn'];
const all = [], banks = [];      // all notes, all parts
let of = new WeakMap(), frame = 0, on = false, next = 0;      // (of: each piece's note)
const _n3 = new THREE.Matrix3(), _box = new THREE.Box3();

// three.js itself still works out an object's place when the game asks it to (updateMatrixWorld, getWorldPosition), and that may be for a
// pose the game then changes back. So every such time is counted, and tend() goes by the count as well as by the object's own numbers
const O = THREE.Object3D.prototype, plain = O.updateMatrixWorld, compose = O.updateMatrix, add = O.add, remove = O.remove;
let again = new Uint8Array(0), stirred = true;      // which of the listed things three.js has worked out since; something has come or gone
O.updateMatrix = function () { compose.call(this); const i = this._listed; if (i !== undefined) again[i] = 1; };
O.add = function (...a) { stirred = true; return add.apply(this, a); }; O.remove = function (...a) { stirred = true; return remove.apply(this, a); };

// which corners of a shape are one and the same, in all that they bring; and the shape as triangles of those
function weld(g) {
  const A = g.attributes, n = A.position.count, lists = Object.keys(A).map((k) => [A[k].array, A[k].itemSize]), w = new Uint32Array(A.position.array.buffer, A.position.array.byteOffset, A.position.array.length);
  let size = 64; while (size < n * 2) size *= 2; const mask = size - 1, table = new Int32Array(size).fill(-1), to = new Uint32Array(n), first = []; let u = 0;
  for (let i = 0, p = 0; i < n; i++, p += 3) {      // (looked up by their place; which of those at one place are alike in all the rest is then compared)
    const h = Math.imul(Math.imul(Math.imul(0x811c9dc5 ^ w[p], 0x01000193) ^ w[p + 1], 0x01000193) ^ w[p + 2], 0x01000193);
    for (let q = (h ^ (h >>> 15)) & mask; ; q = (q + 1) & mask) {
      const j = table[q]; if (j < 0) { table[q] = i; to[i] = u++; first.push(i); break; }
      let same = true; for (let l = 0; same && l < lists.length; l++) { const a = lists[l][0], s = lists[l][1]; for (let k = 0; k < s; k++) if (a[i * s + k] !== a[j * s + k]) { same = false; break; } }
      if (same) { to[i] = to[j]; break; }
    }
  }
  const ix = g.index ? g.index.array : null, count = ix ? ix.length : n, tri = new Uint32Array(count); for (let i = 0; i < count; i++) tri[i] = to[ix ? ix[i] : i];
  return { first: Uint32Array.from(first), tri };
}

// may this piece go into a part? Only what is drawn in the usual way: the game's paint, a whole shape, nothing see-through, nothing of an order of its own
const usual = (m) => m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && !m.isBatchedMesh && !Array.isArray(m.material) && m.renderOrder === 0 && m.layers.mask === 1 && !m.morphTargetInfluences
  && m.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && m.geometry.drawRange.start === 0 && m.geometry.drawRange.count === Infinity;
const solid = (m) => m.visible && !m.transparent && m.depthTest && m.depthWrite && !m.defines.SHEER && !m.defines.MIRROR;
function fits(m) {
  if (!usual(m) || !isWash(m.material) || !solid(m.material)) return false;
  const a = m.geometry.attributes; return !!(a.position && a.normal && a.aCol && a.aBleed && a.aSeed && a.aPar && a.aAni) && !a.aFace && Object.values(a).every((x) => x.isBufferAttribute && x.array instanceof Float32Array) && a.position.count > 0;
}
// its outline: a second mesh on it, of the same shape, that has not been moved
const edgeOf = (m) => m.children.filter((h) => usual(h) && h.geometry === m.geometry && isHull(h.material) && solid(h.material) && !h.children.length && h.visible
  && h.position.lengthSq() === 0 && h.scale.x === 1 && h.scale.y === 1 && h.scale.z === 1 && h.quaternion.w === 1);

// a corner of a piece goes to its place in the town: where it is, which way it faces, and what the drawing takes from the piece itself
function bake(r) {
  const { mesh, bank: b, first, at } = r, g = mesh.geometry.attributes, P = g.position.array, N = g.normal.array, M = mesh.matrixWorld, e = M.elements, tall = Math.hypot(e[4], e[5], e[6]), n = first.length;
  const { position: wp, normal: wn, aOwn: op, aOwnN: on, aRx: rx, aRz: rz } = b.lists; _n3.getNormalMatrix(M); const k = _n3.elements;
  for (let i = 0, a = at * 3, c = at * 4; i < n; i++, a += 3, c += 4) {
    const j = first[i] * 3, x = P[j], y = P[j + 1], z = P[j + 2], nx = N[j], ny = N[j + 1], nz = N[j + 2];
    wp[a] = e[0] * x + e[4] * y + e[8] * z + e[12]; wp[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; wp[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const X = k[0] * nx + k[3] * ny + k[6] * nz, Y = k[1] * nx + k[4] * ny + k[7] * nz, Z = k[2] * nx + k[5] * ny + k[8] * nz, l = Math.hypot(X, Y, Z) || 1; wn[a] = X / l; wn[a + 1] = Y / l; wn[a + 2] = Z / l;
    op[a] = x; op[a + 1] = y; op[a + 2] = z; on[a] = nx; on[a + 1] = ny; on[a + 2] = nz;
    rx[c] = e[0]; rx[c + 1] = e[1]; rx[c + 2] = e[2]; rx[c + 3] = tall; rz[a] = e[8]; rz[a + 1] = e[9]; rz[a + 2] = e[10];
  }
  r.M.set(e); r.turned = M.determinant() < 0;
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox(); b.box.union(_box.copy(mesh.geometry.boundingBox).applyMatrix4(M));
}
// its times of the paint (the game moves them for a word with more than one picture: retime() in src/main.js)
function times(r) { const a = r.mesh.geometry.attributes.aAni, from = a.array, to = r.bank.lists.aAni, f = r.first; for (let i = 0, c = r.at * 4; i < f.length; i++, c += 4) { const j = f[i] * 4; to[c] = from[j]; to[c + 1] = from[j + 1]; to[c + 2] = from[j + 2]; to[c + 3] = from[j + 3]; } r.ani = a.version; }
// its triangles, in its part's list and in the list of each outline: there (a mirrored piece the other way round), or as nothing at all
function triangles(r, there) {
  const { tri, at, bank: b } = r, n = tri.length, put = (a, i0) => {
    if (!there) a.fill(0, i0, i0 + n); else if (!r.turned) for (let i = 0; i < n; i++) a[i0 + i] = at + tri[i]; else for (let i = 0; i < n; i += 3) { a[i0 + i] = at + tri[i]; a[i0 + i + 1] = at + tri[i + 2]; a[i0 + i + 2] = at + tri[i + 1]; }
  };
  put(b.index.array, r.i0); b.index.addUpdateRange(r.i0, n); b.index.needsUpdate = true;
  for (const [e, i0] of r.edges) { put(e.index.array, i0); e.index.addUpdateRange(i0, n); e.index.needsUpdate = true; }
}
const sent = (b, r) => { for (const k of ['position', 'normal', 'aOwn', 'aOwnN', 'aRz']) { b.attrs[k].addUpdateRange(r.at * 3, r.first.length * 3); b.attrs[k].needsUpdate = true; } b.attrs.aRx.addUpdateRange(r.at * 4, r.first.length * 4); b.attrs.aRx.needsUpdate = true; };
const round = (b) => { if (b.box.isEmpty()) return; for (const m of b.meshes) { const s = m.geometry.boundingSphere; b.box.getBoundingSphere(s); s.radius += b.amp + 0.3; m.userData.reach = s.radius; } };
const show = (r, shown) => { r.mesh.layers.set(shown ? 0 : UNSEEN); for (const h of r.hulls) h.layers.set(shown ? 0 : UNSEEN); };

function wake(r) {
  if (!r.asleep) return; r.asleep = false; r.calm = 0; triangles(r, false); show(r, true);
  const b = r.bank; if (!--b.asleep) for (const m of b.meshes) m.visible = false;
}
function rest(r) {
  const b = r.bank; bake(r); sent(b, r); if (r.ani !== r.mesh.geometry.attributes.aAni.version) { times(r); b.attrs.aAni.addUpdateRange(r.at * 4, r.first.length * 4); b.attrs.aAni.needsUpdate = true; }
  r.asleep = true; triangles(r, true); show(r, false); round(b); if (!b.asleep++) for (const m of b.meshes) m.visible = true;
}

// Once, before the town's first picture (by then everybody has taken up the pose they stand in): everything that fits is put into parts.
// In a town that is alive already there is nothing to do
function settle(scene) {
  on = true; const alive = shared.uLife.value > 0;
  scene.updateMatrixWorld();
  // the pieces, by their paint and (where there is much of one paint) by the square of the town they stand in
  const groups = new Map(), seen = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  scene.traverse((m) => {
    if (!fits(m)) return;
    const w = weld(m.geometry), r = { mesh: m, geo: m.geometry, mat: m.material, hulls: edgeOf(m), first: w.first, tri: w.tri, M: new Float64Array(16), asleep: false, calm: 0, seen: 0, shown: seen(m), ani: -1, pos: m.geometry.attributes.position.version, edges: [] };
    let list = groups.get(m.material); if (!list) groups.set(m.material, list = []); list.push(r); of.set(m, r); all.push(r);
  });
  if (alive) return;      // (a town that is alive already: its pieces go straight into the parts of the living town, see quicken)
  warm(groups);
  for (const [mat, list] of groups) {
    const whole = list.reduce((s, r) => s + r.first.length, 0) < SPLIT, cells = new Map();
    for (const r of list) { const e = r.mesh.matrixWorld.elements, key = whole ? '' : Math.floor(e[12] / CELL) + ' ' + Math.floor(e[14] / CELL); let c = cells.get(key); if (!c) cells.set(key, c = []); c.push(r); }
    for (const recs of cells.values()) {
      const nv = recs.reduce((s, r) => s + r.first.length, 0), ni = recs.reduce((s, r) => s + r.tri.length, 0), Index = nv > 65535 ? Uint32Array : Uint16Array;
      const b = { lists: {}, attrs: {}, box: new THREE.Box3(), amp: 0, asleep: 0, meshes: [], index: new THREE.BufferAttribute(new Index(ni), 1) }; banks.push(b);
      for (const k in NUMBERS) { b.lists[k] = new Float32Array(nv * NUMBERS[k]); b.attrs[k] = new THREE.BufferAttribute(b.lists[k], NUMBERS[k]); }
      const edges = new Map(); let at = 0, i0 = 0;      // (an outline's list: for each width of the pen one)
      for (const r of recs) for (const h of r.hulls) { let e = edges.get(h.material); if (!e) edges.set(h.material, e = { n: 0 }); e.n += r.tri.length; }
      for (const e of edges.values()) { e.index = new THREE.BufferAttribute(new Index(e.n), 1); e.n = 0; }
      for (const r of recs) {
        r.bank = b; r.at = at; r.i0 = i0; at += r.first.length; i0 += r.tri.length;
        for (const h of r.hulls) { const e = edges.get(h.material); r.edges.push([e, e.n]); e.n += r.tri.length; }
        const g = r.geo.attributes;      // what a corner keeps as it is: its colours, where its paint comes from and when
        for (const k of KEPT) { const a = g[k]; if (!a) continue; const s = a.itemSize, from = a.array, to = b.lists[k]; for (let i = 0, c = r.at * s; i < r.first.length; i++, c += s) { const j = r.first[i] * s; for (let q = 0; q < s; q++) to[c + q] = from[j + q]; } }
        const sway = g.aAni.array; for (let i = 3; i < sway.length; i += 4) { const w = sway[i]; if (w) b.amp = Math.max(b.amp, w >= 10 ? (w - 10) * 1.3 : w > 0 ? 0.15 : -w * 1.45); }
        r.ani = g.aAni.version; bake(r);
        if (r.shown) { r.asleep = true; b.asleep++; triangles(r, true); show(r, false); }
      }
      const make = (names, index, material, order) => {
        const pg = new THREE.BufferGeometry(); for (const k of names) pg.setAttribute(k, b.attrs[k]); pg.setIndex(index); pg.boundingSphere = new THREE.Sphere();
        const m = new THREE.Mesh(pg, stillMat(material)); m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = b.asleep > 0; stage.add(m); b.meshes.push(m);
      };
      make(Object.keys(NUMBERS), b.index, mat, 0); for (const [material, e] of edges) make(EDGE, e.index, material, 1);
      b.index.clearUpdateRanges(); for (const e of edges.values()) e.index.clearUpdateRanges();      // (nothing has been sent yet: all of it goes with the first picture)
      b.recs = recs; round(b);
    }
  }
}

// Before every picture: where everything is now. What has moved is worked out (and all that hangs on it); a piece in a part that is no
// longer as it was put in wakes, one that has come to rest goes back.
// The town's things are gone through as a list (every one after what it hangs on), with what they were like in rows of numbers beside
// it, and with their places and matrices at hand: asking each thing for them is what takes the time. The list is made anew whenever
// something has come or gone (now and then it is checked, should a thing ever have been hung up without add()).
let nodes = [], places = [], turns = [], sizes = [], local = [], world = [], above = new Int32Array(0), kids = new Int32Array(0), kind = new Uint8Array(0), was = new Float64Array(0), where = new Float64Array(0), went = new Uint8Array(0), shows = new Uint8Array(0), notes = [];
const OTHER = 1, FIXED = 2;      // a kind with rules of its own (the bird's skin: three.js sees to it and to all that hangs on it); one whose place is set by hand
function listed(scene) {
  for (const o of nodes) o._listed = undefined;
  nodes = []; const up = [], kinds = [];
  const take = (o, p) => { const i = nodes.length, other = o.updateMatrixWorld !== plain; o._listed = i; nodes.push(o); up.push(p); kinds.push(other ? OTHER : o.matrixAutoUpdate ? 0 : FIXED); if (!other) for (const c of o.children) take(c, i); };
  take(scene, -1);
  const n = nodes.length; above = Int32Array.from(up); kind = Uint8Array.from(kinds); kids = new Int32Array(n); was = new Float64Array(n * 10).fill(NaN); where = new Float64Array(n * 16).fill(NaN); again = new Uint8Array(n).fill(1); went = new Uint8Array(n); shows = new Uint8Array(n);
  places = nodes.map((o) => o.position); turns = nodes.map((o) => o.quaternion); sizes = nodes.map((o) => o.scale); local = nodes.map((o) => o.matrix); world = nodes.map((o) => o.matrixWorld);
  notes = nodes.map((o, i) => { kids[i] = o.children.length; return (o.isMesh && of.get(o)) || null; }); stirred = false;
}
const intact = () => { for (let i = 0; i < nodes.length; i++) { const o = nodes[i]; if ((kind[i] !== OTHER && o.children.length !== kids[i]) || (i && o.parent !== nodes[above[i]]) || o.matrix !== local[i] || o.matrixWorld !== world[i]) return false; } return true; };
export function tend(scene) {
  frame++; if (scene.matrixWorldAutoUpdate) scene.matrixWorldAutoUpdate = false;
  if (!on) settle(scene);
  const alive = shared.uLife.value > 0, sketch = banks.length > 0 && !alive;
  if (stirred || nodes[0] !== scene || (frame % 32 === 0 && !intact())) listed(scene);
  pass(sketch);
  if (alive) {      // (the town is alive: the parts of the sketch are given up, and every piece goes into the parts of the living town)
    if (!live) { for (const r of all) if (r.asleep) wake(r); for (const b of banks) for (const m of b.meshes) { stage.remove(m); m.geometry.dispose(); } banks.length = 0; quicken(); }
    else { for (const r of all) if (r.slot >= 0 && r.seen !== frame && r.put !== 0) { r.put = 0; live.data.fill(0, r.slot * 16, r.slot * 16 + 16); live.dirty = true; } if (live.dirty) { live.tex.needsUpdate = true; live.dirty = false; } }      // (seen: one that was taken out of the town is drawn nowhere)
    return;
  }
  if (!banks.length) return;
  for (const r of all) if (r.asleep && r.seen !== frame) wake(r);      // (it has been taken out of the town)
  // the evening comes before the life does: from then on a few pieces a picture go back to being drawn on their own, so that not all of them come at once when it begins
  if (shared.uSun.value > 0) for (let k = 0; k < 14 && next < all.length; next++) if (all[next].asleep) { wake(all[next]); all[next].gone = true; k++; }
}
function pass(sketch) {
  for (let i = 0, n = nodes.length, k = 0; i < n; i++, k += 10) {
    const a = above[i], sort = kind[i]; let moved = a >= 0 && went[a] === 1, anew = false;
    if (sort === OTHER) { const o = nodes[i]; o.updateMatrixWorld(moved); went[i] = 1; shows[i] = (a < 0 || shows[a] === 1) && o.visible ? 1 : 0; continue; }
    if (sort === FIXED) anew = nodes[i].matrixWorldNeedsUpdate;
    else {
      const p = places[i], q = turns[i], s = sizes[i];
      if (again[i] === 1 || p.x !== was[k] || p.y !== was[k + 1] || p.z !== was[k + 2] || q._x !== was[k + 3] || q._y !== was[k + 4] || q._z !== was[k + 5] || q._w !== was[k + 6] || s.x !== was[k + 7] || s.y !== was[k + 8] || s.z !== was[k + 9]) {
        was[k] = p.x; was[k + 1] = p.y; was[k + 2] = p.z; was[k + 3] = q._x; was[k + 4] = q._y; was[k + 5] = q._z; was[k + 6] = q._w; was[k + 7] = s.x; was[k + 8] = s.y; was[k + 9] = s.z;
        local[i].compose(p, q, s); again[i] = 0; anew = true;
      }
    }
    if (moved || anew) {
      const o = nodes[i], m = world[i], e = m.elements, w = i * 16;
      if (o.matrixWorldAutoUpdate) { if (a >= 0) m.multiplyMatrices(world[a], local[i]); else m.copy(local[i]); } o.matrixWorldNeedsUpdate = false;
      // has it gone anywhere? (three.js works a place out again whenever the game asks where something is, and mostly it is where it was:
      // then nothing that hangs on it needs to be looked at)
      moved = false; for (let j = 0; j < 16; j++) if (e[j] !== where[w + j]) { moved = true; break; }
      if (moved) for (let j = 0; j < 16; j++) where[w + j] = e[j];
    }
    went[i] = +moved; const r = notes[i];
    if (!r && !kids[i]) continue;      // (nothing hangs on it and it is in no part: whether it is to be seen is nobody's business here)
    const shown = shows[i] = (a < 0 || shows[a] === 1) && nodes[i].visible ? 1 : 0;
    if (r && live) {      // the living town: where the piece is now goes into the list its part reads (nothing at all, if it is hidden)
      if (!(r.slot >= 0)) continue; r.seen = frame; const o = r.mesh;
      if (o.geometry !== r.geo || o.material !== r.mat || r.geo.attributes.position.version !== r.pos) { live.data.fill(0, r.slot * 16, r.slot * 16 + 16); live.dirty = true; r.slot = -1; show(r, true); continue; }      // (another shape or another paint: from now on it is drawn on its own)
      if (moved || shown !== r.put) { const d = live.data, at = r.slot * 16; if (shown) { const e = world[i].elements; for (let j = 0; j < 16; j++) d[at + j] = e[j]; } else d.fill(0, at, at + 16); r.put = shown; live.dirty = true; }
      continue;
    }
    if (!r || !sketch) continue;
    const o = r.mesh; r.seen = frame; let same = shown === 1 && !r.gone && o.geometry === r.geo && o.material === r.mat && r.geo.attributes.position.version === r.pos;
    for (let h = 0; h < r.hulls.length; h++) if (!r.hulls[h].visible || r.hulls[h].parent !== o) same = false;
    if (same && moved) { const e = world[i].elements, M = r.M; for (let j = 0; j < 16; j++) if (e[j] !== M[j]) { same = false; M.set(e); break; } }      // (M: where it was last seen)
    if (!same) { wake(r); r.calm = 0; if (o.geometry !== r.geo || o.material !== r.mat || r.geo.attributes.position.version !== r.pos) r.gone = true; }      // (another shape or another paint: it stays on its own)
    else if (!r.asleep) { if (++r.calm > CALM) rest(r); }
    else if (r.ani !== r.geo.attributes.aAni.version) { times(r); r.bank.attrs.aAni.addUpdateRange(r.at * 4, r.first.length * 4); r.bank.attrs.aAni.needsUpdate = true; }
  }
}

// ---- the living town ----
// When the town is alive nearly everything moves, and every piece used to be sent to the graphics chip on its own again, with its outline:
// over a thousand things for one picture of Jahorina, where the sketch needs ninety. On a weak phone that sending took several pictures' time.
// So the pieces stay together: all of one paint are one part (and their outlines one more), each corner knows which piece it belongs to,
// and where that piece is just now stands in a list of matrices that the part looks up (LIVE in src/paper.js). A piece that moves costs
// sixteen numbers written into that list; one that is hidden is written as nothing.
let live = null, dummies = [];
const LISTS = { position: 3, normal: 3, uv: 2, aCol: 3, aBleed: 3, aSeed: 3, aPar: 4, aAni: 4, aPiece: 1 }, OUTLINE = ['position', 'normal', 'aSeed', 'aAni', 'aPiece'];
function quicken() {
  for (const m of dummies) { stage.remove(m); m.geometry.dispose(); } dummies = [];
  const recs = all.filter((r) => !r.gone && r.mesh.geometry === r.geo && r.mesh.material === r.mat), n = recs.length;
  if (!n) { live = { n: 0, data: new Float32Array(0), tex: { needsUpdate: false }, dirty: false }; return; }
  const H = Math.ceil(n * 4 / 256), data = new Float32Array(256 * H * 4), tex = new THREE.DataTexture(data, 256, H, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; shared.uPieces.value = tex;
  const groups = new Map(), seen = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return 0; return 1; };
  // All paints of one kind are one part now, whatever word they belong to: in a living town every word is painted, so its own moment of the paint
  // (uT, the one thing in which two paints of a kind differ) no longer counts. So the whole of the town's people and animals is three or four things to draw
  const kindOf = (m) => JSON.stringify([m.side, m.userData.defines || {}, m.uniforms.uVivid?.value || 0, m.uniforms.uFar?.value ?? 1]), first = new Map();
  recs.forEach((r, i) => { r.slot = i; r.put = seen(r.mesh); r.seen = frame; if (r.put) data.set(r.mesh.matrixWorld.elements, i * 16); const key = kindOf(r.mat); if (!first.has(key)) first.set(key, r.mat); const mat = first.get(key); let l = groups.get(mat); if (!l) groups.set(mat, l = []); l.push(r); });
  for (const [mat, list] of groups) {
    const nv = list.reduce((t, r) => t + r.first.length, 0), ni = list.reduce((t, r) => t + r.tri.length, 0), Index = nv > 65535 ? Uint32Array : Uint16Array, lists = {}, attrs = {};
    for (const k in LISTS) { lists[k] = new Float32Array(nv * LISTS[k]); attrs[k] = new THREE.BufferAttribute(lists[k], LISTS[k]); }
    const index = new Index(ni), edges = new Map(); let at = 0, i0 = 0;
    for (const r of list) for (const h of r.hulls) { let e = edges.get(h.material); if (!e) edges.set(h.material, e = { n: 0 }); e.n += r.tri.length; }
    for (const e of edges.values()) { e.index = new Index(e.n); e.n = 0; }
    for (const r of list) {
      const g = r.geo.attributes, f = r.first, t = r.tri, turned = r.mesh.matrixWorld.determinant() < 0;      // (a mirrored piece: its triangles the other way round)
      for (const k in LISTS) {
        if (k === 'aPiece') { lists.aPiece.fill(r.slot, at, at + f.length); continue; }
        const a = g[k]; if (!a) continue; const size = LISTS[k], from = a.array, to = lists[k]; for (let i = 0, c = at * size; i < f.length; i++, c += size) { const j = f[i] * size; for (let q = 0; q < size; q++) to[c + q] = from[j + q]; }
      }
      const put = (a, o) => { if (!turned) for (let i = 0; i < t.length; i++) a[o + i] = at + t[i]; else for (let i = 0; i < t.length; i += 3) { a[o + i] = at + t[i]; a[o + i + 1] = at + t[i + 2]; a[o + i + 2] = at + t[i + 1]; } };
      put(index, i0); for (const h of r.hulls) { const e = edges.get(h.material); put(e.index, e.n); e.n += t.length; }
      at += f.length; i0 += t.length; r.asleep = false; show(r, false);
    }
    const make = (names, ix, material, order) => {
      const pg = new THREE.BufferGeometry(); for (const k of names) pg.setAttribute(k, attrs[k]); pg.setIndex(new THREE.BufferAttribute(ix, 1)); pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
      const lm = liveMat(material); if (lm.uniforms.uT) lm.uniforms = { ...lm.uniforms, uT: { value: 1e6 } };      // (painted, all of it)
      const m = new THREE.Mesh(pg, lm); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = order; stage.add(m);
    };
    make(Object.keys(LISTS), index, mat, 0); for (const [material, e] of edges) make(OUTLINE, e.index, material, 1);
  }
  tex.needsUpdate = true; live = { n, data, tex, dirty: false };
}
// The paints of the living town are other programs for the graphics chip than those of the sketch. So that none of them has to be prepared in
// the middle of the finale, one of each kind is in the town from the start, drawing nothing
function warm(groups) {
  const kinds = new Map(), note = (m) => { const key = JSON.stringify([isHull(m), m.side, m.userData.defines || {}]); if (!kinds.has(key)) kinds.set(key, m); };
  for (const [mat, list] of groups) { note(mat); for (const r of list) for (const h of r.hulls) note(h.material); }
  for (const m of kinds.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); const d = new THREE.Mesh(g, liveMat(m)); d.frustumCulled = false; d.matrixAutoUpdate = false; stage.add(d); dummies.push(d); }
}

// for the picture of the shadows (src/shade.js): is this piece drawn with others just now, and the parts with those of them that throw a shadow
export const asleep = (m) => !!of.get(m)?.asleep;
export function shadowsOf(throws) {
  const out = [];
  for (const b of banks) {
    const recs = b.recs.filter((r) => r.asleep && throws(r.mesh)); if (!recs.length) continue;
    const ix = new b.index.array.constructor(recs.reduce((s, r) => s + r.tri.length, 0)); let n = 0; for (const r of recs) { ix.set(b.index.array.subarray(r.i0, r.i0 + r.tri.length), n); n += r.tri.length; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', b.attrs.position); g.setIndex(new THREE.BufferAttribute(ix, 1)); out.push(new THREE.Mesh(g));
  }
  return out;
}
