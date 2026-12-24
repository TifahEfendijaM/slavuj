// Dev only (never imported by the game). From the console on a town (?map=<id>&slot=test&fresh):
//   const c = await import('/src/devcheck.js');
//   await c.check()          -> every orb's cameras, landing spots, triggers, orbs inside things, people clipping
//   c.openable()             -> the bird flies at every word and lands: which words does it not open? (then reload the page)
//   await c.photos(id)       -> colours each word in turn, only what it names, and saves its journal photo to assets/photos/<id>/
//   await c.finalePhoto(id)  -> (on a finished save) the finale word's photo
//   await c.art(id, from, look) -> renders the journal painting with the edges of a brush (assets/journal-<id>.webp via the dev server; move it there); the eight rendered ones know their view
const g = () => window.__game, xyz = (p) => (p.isVector3 ? p.toArray() : p);      // (some maps write a place as a vector, most as three numbers)

export async function check() {
  const G = g(), { flight, orbs } = G, V = (x, y, z) => new flight.pos.constructor(x, y, z), D = V(0, -1, 0);
  const shots = G.checkShots(), land = {}, trigger = {}, inside = [], clip = [];
  for (const o of orbs) {
    const d = o.def, probs = [];
    if (d.swim) { const h = flight.cast(V(d.swim.p[0], d.swim.p[1] + 6, d.swim.p[2]), D, 12); if (!h || !h.object.userData.water) probs.push('swim spot not on water'); }
    else if (d.near) {
      const p = xyz(d.near.p), h = flight.cast(V(p[0], p[1] + 1.2, p[2]), D, 4);
      if (!h) probs.push('nothing under near spot');
      else { if (!flight.landable(h)) probs.push('near spot not landable: ' + h.object.userData.tag); if (Math.abs(h.point.y - p[1]) > 0.5) probs.push(`near y ${p[1].toFixed(2)} vs surface ${h.point.y.toFixed(2)} (${h.object.userData.tag})`); }
    } else {
      const h = flight.cast(d.at.clone(), D, 60);
      if (!h) probs.push('nothing under orb');
      else { const ok = [].concat(h.object.userData.orb || []).includes(d.id) || d.tags.includes(h.object.userData.tag); if (!ok) probs.push('under the orb: ' + h.object.userData.tag); if (!flight.landable(h)) probs.push('surface under orb not landable'); }
    }
    for (const n of d.also || []) if (!G.tags[n]) probs.push('also: nothing is called ' + n);
    if (probs.length) land[d.id] = probs;
    // the orb's glow itself must sit in the open
    for (const dir of [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1), V(0, 1, 0)]) { const h = flight.cast(d.at.clone(), dir, 0.5); if (h) { inside.push(`${d.id}: ${h.object.userData.tag}`); break; } }
  }
  // standing exactly on each near / swim spot opens that orb
  const keep = { pos: flight.pos.clone(), mode: flight.mode };
  for (const o of orbs) o.alive = !o.done;
  for (const o of orbs) {
    const d = o.def;
    if (d.swim) { flight.pos.set(d.swim.p[0], d.swim.p[1], d.swim.p[2]); flight.mode = 'swim'; flight.waterY = d.swim.p[1]; }
    else if (d.near) { flight.pos.set(...xyz(d.near.p)); flight.mode = 'perched'; flight.landedOn = null; }
    else continue;
    const got = G.orbHere(); if (got !== o) trigger[d.id] = got?.def.id || null;
  }
  flight.pos.copy(keep.pos); flight.mode = keep.mode;
  // people and creatures: nothing solid within 0.28 of their body
  for (const p of G.people.list || []) {
    const r = p.root || p.g; if (!r) continue; const c = r.position;
    for (const hgt of [0.4, 1.0, 1.5]) for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, h = flight.cast(V(c.x, c.y + hgt, c.z), V(Math.cos(a), 0, Math.sin(a)), 0.28);
      if (h && !h.object.userData.person) { clip.push(`${p.o?.kind}/${p.o?.tag} @${c.x.toFixed(1)},${c.z.toFixed(1)} h${hgt}: ${h.object.userData.tag}`); i = 8; }
    }
  }
  const unpainted = G.unpainted();
  return { shots, land, trigger, inside, clip: [...new Set(clip)], unpaintedTags: unpainted };
}

// check() looks at places; this one flies. For each word on its own the bird comes from 12 sides, 13 m away (if hardly any of those ways is free: from lower, from higher, from nearer by), steers at the landing
// ring (without a ring: at the thing itself), lands and rests a moment. Named is every word it opened from fewer than half of its ways (or fewer than three, where there are more), with [opened, ways, where]. A way begins in the open, never inside a rock or under the ground. {} is what a town should give.
// (Travnik's clock numbers had such places, all of them under the tower's roof, where nobody could fly in: check() was content, and the town could never be finished.)
export function openable() {
  const G = g(), F = G.flight, V = F.pos.constructor, { spots } = G.scene.getObjectByName('effects').userData, idle = { dx: 0, dy: 0, turn: 0, tilt: 0, walk: 0, flap: false, dive: false, takeoff: false, pointer: null }, out = {};
  const ray = (from, x, y, z, far) => F.cast(from.clone(), new V(x, y, z).normalize(), far);
  for (const o of G.orbs) {
    for (const a of G.orbs) a.alive = a === o;
    const d = o.def, m = d.swim || d.near, s = spots.find(o, 1e9), T = s ? s.p.clone() : m ? new V(...xyz(m.p)) : d.at.clone(); if (!s) { const h = ray(new V(T.x, T.y + 0.5, T.z), 0, -1, 0, 60); if (h) T.copy(h.point); }
    const start = (a, far, up) => { const p = T.clone().add(new V(Math.sin(a) * far, up, Math.cos(a) * far)), to = T.clone().setY(T.y + 0.6).sub(p); return ray(p, to.x, to.y, to.z, to.length() - 0.3) || ray(p, 0, 1, 0, 0.4) || ray(p, 0, -1, 0, 0.5) || F.behind(p, true) ? null : { p, a, tip: -Math.min(0.61, Math.atan2(up, far)) }; };      // (behind: a way that begins inside a rock or under the ground is no way: a ray sees nothing in there, and every word of a cave used to pass from inside its walls)
    let ways = []; for (const [far, up] of [[11.5, 6.1], [12.7, 2.4], [9.5, 9], [5.5, 11.8], [2.3, 12.8], [7.5, 1.4], [6.4, 3.2], [5, 5], [2.5, 6.5], [4, 0.9], [3.2, 2]]) { const n = far === 11.5 ? 12 : 24; for (let i = 0; i < n; i++) ways.push(start((i / n) * 6.283, far, up)); ways = ways.filter(Boolean); if (ways.length > (far === 11.5 ? 2 : 5)) break; }
    let good = 0; for (const { p, a, tip } of ways) {
      Object.assign(F, { mode: 'flying', feet: null, hop: null, landedOn: null, landEase: null, power: false, diving: false, flare: 0, lift: 0, roll: 0, walk: 0, speed: 9, yaw: a + Math.PI, camYaw: a + Math.PI, pitch: tip, mousePitch: tip, grace: 0 }); F.pos.copy(p); F.vel.set(0, 0, 0);
      for (let i = 0; i < 480 && F.mode === 'flying'; i++) { const x = T.x - F.pos.x, z = T.z - F.pos.z, h = Math.hypot(x, z); if (h > 5 || (h > 0.8 && Math.sin(F.yaw) * x + Math.cos(F.yaw) * z > 0)) F.camYaw = Math.atan2(x, z); F.mousePitch = Math.max(-0.61, Math.min(0.35, Math.atan2(T.y + 0.17 - F.pos.y, Math.max(0.4, h)))); F.update(1 / 60, idle); }
      if (F.mode !== 'flying') {
        G.orbHere(); for (let i = 0; i < 40; i++) F.update(1 / 60, idle);
        // landed a step short of a small place (flying low along a cave's passage): it walks the step, as a player does
        if (G.orbHere() !== o && F.mode === 'perched' && Math.hypot(T.x - F.pos.x, T.z - F.pos.z) < 2.5 && Math.abs(T.y - F.pos.y) < 1) for (let i = 0; i < 150 && G.orbHere() !== o && F.mode === 'perched'; i++) { F.camYaw = Math.atan2(T.x - F.pos.x, T.z - F.pos.z); F.update(1 / 60, { ...idle, dive: true }); }
        if (G.orbHere() === o) good++;
      }
    }
    if (good < Math.min(3, ways.length / 2) || !ways.length) out[d.id] = [good, ways.length, T.toArray().map((v) => +v.toFixed(1)).join(', ')];      // (three free ways in are enough for a place in a yard or a cave)
  }
  F.events.length = 0; return out;
}

function sizeFor(w, h) { const G = g(), r = G.renderer, cam = G.camera; r.setPixelRatio(1); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
async function post(map, id, data) { return (await fetch(`/__photo?map=${map}&id=${id}`, { method: 'POST', body: data })).ok; }

export async function photos(map, only = null) {      // only: a list of word ids to redo (default: every orb)
  const G = g(); sizeFor(1260, 840); const saved = [];
  for (const o of G.orbs) {
    if (only && !only.includes(o.def.id)) continue; o.alive = true; G.finish(o.def.id); G.step(0.02);
    for (const n in G.tags) if (n !== 'bird' && !o.def.tags.includes(n)) G.tags[n].uT.value = (o.def.also || []).includes(n) ? 1e5 : -1e4;      // (on a photo only what its word names, and what its `also` adds, is in colour: that is what a learner has to see at a glance)
    if (await post(map, o.def.id, G.snapshot(o.def.id))) saved.push(o.def.id);
  }
  return saved.length;
}
export async function finalePhoto(map) {
  const G = g(); sizeFor(1260, 840); for (const o of G.orbs) o.vis.visible = false;
  const word = Object.keys(G.tags).length && (await import('/src/maps/current.js')).default.finale.word;
  return post(map, word, G.snapshot(word));
}
// where the rendered paintings are seen from (the other towns have a drawn one)
const ART = {
  bijambare: [[36, 16, 50], [0, 8, -40]], blagaj: [[30, 13, 10], [2, 9, -42]], brcko: [[-40, 14, -3], [-24, 7.6, 36]], konjic: [[-24, 7, 26], [8, 5, -4]],
  perucica: [[-10, 14, 84], [-30, 16, -20]], stolac: [[24, 7, -14], [-30, 9, 18]], trebevic: [[-120, 58, 118], [-10, -14, -70]], visoko: [[40, 20, 70], [0, 30, -110]],
};
// the living town in all its colours, on white paper with the edges of a brush: long dry strokes at the left and the right, short dabs above and below (the journal turns that white into its own paper)
export async function art(map, from = ART[map]?.[0], look = ART[map]?.[1]) {
  const G = g(), cam = G.camera, W = 1024, H = 576; sizeFor(1536, 864); G.start(); for (const n in G.tags) G.tags[n].uT.value = 1e4; G.shared.uLife.value = G.shared.uSun.value = 1; for (const o of G.orbs) o.alive = o.vis.visible = false;
  G.view(...from, ...look); cam.fov = 47; cam.updateProjectionMatrix(); G.step(1.2); G.bird.root.visible = false; G.step(1 / 60);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(G.renderer.domElement, 0, 0, W, H);
  const pic = x.getImageData(0, 0, W, H), p = pic.data, T = Float32Array.from({ length: 1024 }, ((s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(4711)), at = (m, k) => T[(m * 57 + k * 113) & 1023];
  const noise = (u, v) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, d = v - j, e = a * a * (3 - 2 * a), h = d * d * (3 - 2 * d); return (at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - h) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * h; };
  const side = (y, k) => 10 + 58 * noise(k * 7 + 3, y / 46) + 20 * noise(k * 11 + 9, y / 13) + 9 * noise(k * 5 + 1, y / 3.1), row = (i, k) => 5 + 30 * noise(i / 88, k * 7 + 2) + 13 * noise(i / 23, k * 9 + 5);
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
    const cut = Math.max(0, 1 - (Math.min(i, W - i) / W / 0.13 + Math.min(y, H - y) / H / 0.2)) * 60, lr = Math.min(i - side(y, 0), W - i - side(y, 1)), tb = Math.min(y - row(i, 0), H - y - row(i, 1)), dry = noise(i / 70, y / 2.3) * 0.7 + noise(i / 4, y / 2) * 0.3;
    const a = Math.min(1, Math.max(0, (lr - cut) / 22 - dry * 0.9 + 0.35)) * Math.min(1, Math.max(0, (tb - cut * 0.6) / 5 - noise(i / 3, y / 3) * 0.8 + 0.4)), k = (y * W + i) * 4;
    for (let n = 0; n < 3; n++) p[k + n] = 255 - (255 - p[k + n]) * a;
  }
  x.putImageData(pic, 0, 0); const data = c.toDataURL('image/webp', 0.86);
  await post(map, 'journaltmp', data.replace('data:image/webp', 'data:image/jpeg'));
  return data;
}
// a quick look: renders views into a sheet over the page; views: [[from, look], ...]
export function look(views, w = 1024, h = 576) {
  const G = g(), r = G.renderer, cam = G.camera; sizeFor(w, h); G.bird.root.visible = false;
  const out = views.map(([from, at]) => { cam.position.set(...from); cam.lookAt(...at); cam.updateMatrixWorld(); G.draw(cam); return r.domElement.toDataURL('image/jpeg', 0.82); });
  document.getElementById('pv')?.remove();
  const d = document.createElement('div'); d.id = 'pv'; d.style.cssText = `position:fixed;inset:0;z-index:999;background:#fff;display:grid;grid-template-columns:repeat(${views.length > 2 ? 2 : 1},1fr);gap:2px;align-content:start`;
  for (const u of out) { const i = new Image(); i.src = u; i.style.width = '100%'; d.append(i); }
  document.body.append(d);
  return out.length;
}

// solid pieces of different objects sunk into each other (house into house, roof into roof, a stall into a wall):
// every pair of colliders whose boxes overlap by more than `min` metres, grouped by tag pair. Terrain-sized pieces and water are left out.
export function overlaps(min = 0.25, big = 25) {
  const G = g(), T = G.flight.pos.constructor, out = {};
  const boxes = [];
  for (const c of G.world.colliders) {
    const u = c.userData || {}; if (u.water || u.obj == null) continue;
    const geo = c.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox, e = c.matrixWorld.elements;
    const ax = [new T(e[0], e[1], e[2]), new T(e[4], e[5], e[6]), new T(e[8], e[9], e[10])];
    const sc = ax.map((a) => a.length()); ax.forEach((a, i) => a.divideScalar(sc[i] || 1));
    const lc = new T().addVectors(bb.min, bb.max).multiplyScalar(0.5), half = [(bb.max.x - bb.min.x) / 2 * sc[0], (bb.max.y - bb.min.y) / 2 * sc[1], (bb.max.z - bb.min.z) / 2 * sc[2]];
    if (Math.max(...half) > big) continue;
    const ctr = lc.clone().applyMatrix4(c.matrixWorld);
    const r = half[0] * Math.abs(ax[0].x) + half[1] * Math.abs(ax[1].x) + half[2] * Math.abs(ax[2].x);
    boxes.push({ c, u, ax, half, ctr, x0: ctr.x - r, x1: ctr.x + r });
  }
  boxes.sort((a, b) => a.x0 - b.x0);
  const L = new T(), D = new T();
  const pen = (A, B) => {
    D.subVectors(B.ctr, A.ctr); let best = Infinity;
    const test = (l) => { const n = l.length(); if (n < 1e-6) return true; L.copy(l).divideScalar(n);
      const ra = A.half[0] * Math.abs(A.ax[0].dot(L)) + A.half[1] * Math.abs(A.ax[1].dot(L)) + A.half[2] * Math.abs(A.ax[2].dot(L));
      const rb = B.half[0] * Math.abs(B.ax[0].dot(L)) + B.half[1] * Math.abs(B.ax[1].dot(L)) + B.half[2] * Math.abs(B.ax[2].dot(L));
      const o = ra + rb - Math.abs(D.dot(L)); if (o <= 0) return false; best = Math.min(best, o); return true; };
    for (const a of A.ax) if (!test(a)) return 0;
    for (const b of B.ax) if (!test(b)) return 0;
    for (const a of A.ax) for (const b of B.ax) if (!test(new T().crossVectors(a, b))) return 0;
    return best;
  };
  for (let i = 0; i < boxes.length; i++) {
    const A = boxes[i];
    for (let j = i + 1; j < boxes.length && boxes[j].x0 <= A.x1; j++) {
      const B = boxes[j]; if (A.u.obj === B.u.obj) continue;
      const p = pen(A, B); if (p < min) continue;
      const k = [A.u.tag, B.u.tag].sort().join(' / ');
      const e = out[k] ||= { n: 0, worst: 0, at: null };
      e.n++; if (p > e.worst) { e.worst = +p.toFixed(2); e.at = A.ctr.clone().lerp(B.ctr, 0.5).toArray().map((v) => +v.toFixed(1)); }
    }
  }
  return out;
}
