// Where a word opens: for each orb a clean, level place where the bird can stand (or float) and the word opens, as near as
// can be to the spot the game means (right under the orb, or the spot written in the map). It is looked for bit by bit, a
// very little in each frame, when the bird first comes near, and checked with the game's own rule (orbHere in main.js). No
// clean place: no ring.
import * as THREE from 'three';
import { ringPatch, ringSkin, FINE } from './marks.js';

const SIZES = [0.9, 0.72, 0.58, 0.46, 0.36], FAR = [0, 0.3, 0.6, 0.95, 1.35, 1.8, 2.4, 3.1, 4, 5];      // how big the ring may be, how far from the middle it may lie (metres)
const PLACES = FAR.flatMap((d, i) => Array.from({ length: i ? 5 + i : 1 }, (_, k, n = 5 + i) => ({ d, x: Math.sin((k / n) * 6.283 + i) * d, z: Math.cos((k / n) * 6.283 + i) * d })));
// every try, the best first: big and in the middle, then smaller or further out
const TRIES = PLACES.flatMap(({ x, z, d }, i) => SIZES.map((r) => ({ i, x, z, d, r, cost: d * 0.42 + (SIZES[0] - r) * 1.8 }))).sort((a, b) => a.cost - b.cost);
const clamp = THREE.MathUtils.clamp, DOWN = new THREE.Vector3(0, -1, 0), scratch = new Float32Array(FINE * 3);

// the spot the map gives for a word: its middle, how far round it the word opens, and whether only a floating bird opens it
// (null: none, the word opens on the thing right under its orb)
const places = new Map();
export function placeOf(def) {
  if (!places.has(def)) { const m = def.swim || def.near; places.set(def, m ? { p: new THREE.Vector3(...m.p), r: m.r, float: !!def.swim } : null); }
  return places.get(def);
}

// people, animals, boats: whatever is not part of the town's own drawing. They keep still until the finale, so how far each of
// them reaches is measured once
function figures(scene, not) {
  const out = []; for (const g of scene.children) { if (!g.isGroup || !g.visible || not.includes(g)) continue; const b = new THREE.Box3().setFromObject(g); if (!b.isEmpty() && Math.max(b.max.x - b.min.x, b.max.z - b.min.z) < 12) out.push(b); }
  return out;
}

export function createSpots(ground, flight, orbHere, scene, not) {
  let bodies = null;      // (how far people and animals reach)
  const found = new Map(), from = new THREE.Vector3(), side = new THREE.Vector3(), as = { mode: 'perched', pos: new THREE.Vector3(), landedOn: null, waterY: 0 };
  // would the word open for a bird that stands here, on this thing (or floats, if that is water)?
  function opens(o, x, y, z, on) {
    const water = !!on.userData.water; as.mode = water ? 'swim' : 'perched'; as.landedOn = on; as.waterY = y; as.pos.set(x, y + (water ? 0.07 : flight.perchH), z); return orbHere(as) === o;
  }
  const solid = (x, y, z) => flight.cast(from.set(x, y + 0.9, z), DOWN, 1.3);

  // the search for one word's place: the spot (its middle, the way it faces, two directions in its plane, its size, the thing
  // under it, what the ring is laid on), or null. It stops at every yield and says how much that step cost; one frame spends 1 (about one ray)
  function* look(o) {
    const d = o.def, m = placeOf(d), c = m ? m.p : d.at, h = ground.hit, top = c.y + (!m ? 0 : m.float ? 0.6 : 0.8), reach = m ? m.r * 0.8 : Math.max(3, d.size), tall = !m ? 1e9 : m.float ? 0.6 : m.r, out = new Uint8Array(PLACES.length); let shut = null;      // out: places that are no good, however small the ring; shut: a good one, but closed in on all sides
    next: for (const t of TRIES) {
      if (t.d > reach || out[t.i]) continue;
      const x = c.x + t.x, z = c.z + t.z; if (!ground.under(x, z, top) || h.ny < 0.62 || Math.abs(h.y - c.y) > tall) { out[t.i] = 1; yield 0.05; continue; }
      // the ground goes on all the way round, without steps and holes, and nothing and nobody stands on it
      const y = h.y, nx = h.nx, ny = h.ny, nz = h.nz; let mx = nx, my = ny, mz = nz;
      for (let i = 0; i < 14; i++) {
        const a = i * 0.7854, r = (i < 8 ? 1.06 : 0.55) * t.r, sx = Math.sin(a + (i < 8 ? 0 : 0.4)) * r, sz = Math.cos(a + (i < 8 ? 0 : 0.4)) * r, want = y - (sx * nx + sz * nz) / ny;
        if (!ground.under(x + sx, z + sz, want + 0.3) || Math.abs(h.y - want) * ny > 0.05 + t.r * 0.09) { yield 0.2; continue next; }
        mx += h.nx; my += h.ny; mz += h.nz;
      }
      const l = Math.hypot(mx, my, mz); mx /= l; my /= l; mz /= l; yield 0.3;
      if (ground.crowded(x, y, z, mx, my, mz, t.r * 0.95, 0.07 + t.r * 0.07, 1.1) || ringPatch(ground, x, y, z, t.r, my, scratch) > FINE) { yield 0.3; continue; }
      for (const b of bodies) if (b.max.y > y - 0.3 && b.min.y < y + 1 && Math.hypot(x - clamp(x, b.min.x, b.max.x), z - clamp(z, b.min.z, b.max.z)) < t.r + 0.12) continue next;
      // and the bird can really stand there (or float, on water), at that very height, and has the word before it, anywhere in the ring
      const s = solid(x, y, z), on = s?.object, sy = s?.point.y, water = !!on?.userData.water, good = s && Math.abs(sy - y) < 0.12 && (water ? ny > 0.98 : !m?.float && flight.landable(s) && !flight.within(s.point)) && opens(o, x, sy, z, on); yield 1;      // (within: a floor that goes on inside a house is drawn, and no place)
      if (!good) { out[t.i] = 1; continue; }
      if (!water) { const room = flight.roomAt(from.set(x, sy, z)); yield 1; if (!room) { out[t.i] = 1; continue; } }
      for (let i = 0; i < 8; i++) {
        const sx = Math.sin(i * 0.7854 + 0.4) * t.r * 0.85, sz = Math.cos(i * 0.7854 + 0.4) * t.r * 0.85, want = y - (sx * mx + sz * mz) / my, q = solid(x + sx, want, z + sz);
        const fine = q && Math.abs(q.point.y - want) < 0.2 && !!q.object.userData.water === water && opens(o, x + sx, q.point.y, z + sz, q.object); yield 1; if (!fine) continue next;
      }
      // a place in the open is better than one under a roof, and one inside a dome or a tree's crown is none at all: is there a side from which the bird can glide down to it?
      // (looked at from outside: from within, one sees out through every skin. If there is no such place, a hidden one will do: a tunnel, a workshop)
      let open = false; for (let i = 0; i < 16 && !open; i++) { const a = i * 0.7854 + 0.2, up = i < 8 ? 0.47 : 0.21; side.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)); open = !flight.cast(from.set(x, sy + 0.5, z).addScaledVector(side, 9), side.negate(), 9); yield 1; }
      if (open) return yield* place(x, y, z, mx, my, mz, t.r, water, on, sy);
      shut ||= [x, y, z, mx, my, mz, t.r, water, on, sy]; out[t.i] = 1;
    }
    return shut && (yield* place(...shut));
  }
  function* place(x, y, z, mx, my, mz, r, water, on, sy) {
    const n = new THREE.Vector3(mx, my, mz), ax = new THREE.Vector3(my, -mx, 0).normalize();
    return { p: new THREE.Vector3(x, y, z), n, ax, az: new THREE.Vector3().crossVectors(ax, n), r, water, on, sy, skin: yield* ringSkin(ground, x, y, z, r, mx, my, mz) };
  }

  return {
    measure() { bodies ||= figures(scene, not); },      // (as the town opens: it takes a few thousandths of a second)
    // look on for this word's place; undefined until it is known, null: there is none
    find(o, spend = 1) {
      let f = found.get(o); if (!f) found.set(o, f = { search: look(o), spot: undefined, spent: 0 });
      while (f.spot === undefined && spend > 0) { const r = f.search.next(); if (r.done) { f.spot = r.value; f.search = null; } else { spend -= r.value; f.spent += r.value; } }
      return f.spot;
    },
    known: (o) => found.get(o)?.spot, spent: (o) => found.get(o)?.spent || 0,      // (spent: how long it has been looked for already)
    // the words left to learn have changed: is it still this one that opens there? (if not, or if it had no place: look again)
    recheck(o) { const s = found.get(o)?.spot; if (s === null || (s && !opens(o, s.p.x, s.sy, s.p.z, s.on))) found.delete(o); },
  };
}
