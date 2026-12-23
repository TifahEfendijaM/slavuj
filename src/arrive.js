// The colour arrives. The orb rises, trembles and bursts; its light falls on the thing and there the paint begins; and as it
// spreads, little drops in the thing's own colours jump up exactly where its wet edge is passing. A few soft sparkles when
// it is done. Sizes are in pixels of the picture, turned into metres at each place, so a flower filmed from three metres
// and a whole town filmed from a hundred both get drops of the right size.
import * as THREE from 'three';
import S from './settings.js';
import { tags, shared, look } from './paper.js';
import { GOLD } from './brushes.js';
import { DROP, STAR, SPLAT } from './specks.js';

const RISE = 0.5, BURST = 0.88, OVER = 0.32;      // seconds into the scene: it has risen, it bursts, and how long the burst takes (the paint starts at S.cutscene.paintDelay)
const BIN = 0.1, SLOTS = 8, MAX = 800, TRIES = 7000;      // the wet edge is followed in steps of a tenth of a second, up to eight places for each, found with so many tries
const FALL = 950;                                // (pixels a second, each second: how fast things come down in the picture)
const VIVID = { pencil: 1.35, gouache: 1.25, crayon: 1.5, spray: 1.55, pixel: 1.2, cel: 1.3, comic: 1.6 };      // (how much stronger these looks paint every colour: paper.js)
const ONOBJECT = new Set(['pencil', 'crayon', 'gouache', 'spray']);      // (these looks lay their pattern on the object, not on the world)
const clamp = THREE.MathUtils.clamp, smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// where the scene's camera is, so many seconds into one of its shots, and where it looks. To a small thing (near) it sets out before the
// orb bursts and is most of the way there when the first colour comes, so that the painting is seen and not a dot; then it only drifts a little round it
export function along(s, t, pos, to) {
  const all = smooth(t / s.dur), e = s.near ? smooth((t - 0.5) / Math.min(2, s.dur - 1.5)) : all;
  pos.copy(s.to); if (s.near) pos.lerp(s.drift, all); pos.lerp(s.from, 1 - e); to.lerpVectors(s.lookFrom, s.lookTo, e);
}

export function createArrival({ scene, camera, ground, specks, beads, calm }) {
  const F = (n) => new Float32Array(n), at = { x: F(MAX), y: F(MAX), z: F(MAX), nx: F(MAX), ny: F(MAX), nz: F(MAX), t: F(MAX), r: F(MAX), g: F(MAX), b: F(MAX), key: F(MAX) };
  const guest = new Uint8Array(MAX), order = new Uint16Array(MAX), early = new Uint16Array(48), wetted = F(MAX / SLOTS), eye = new THREE.PerspectiveCamera(), p0 = new THREE.Vector3(), look2 = new THREE.Vector3(), col = new THREE.Color(), gold = [GOLD.pale, GOLD.light, GOLD.gold, GOLD.gold, GOLD.deep].map((c) => new THREE.Color(c));
  let of = null, room = null, count = 0, next = 0, looked = 0, rained = false, stars = 0, starT = 0, ends = 0, tiny = 1, home = new THREE.Vector3(), then = new THREE.Vector3();

  // ---- the same sums as the paint's own shader (paper.js: "wet paint front"), so the drops know when its edge is where ----
  const noise = shared.uNoise.value.image.data;
  function cloud(u, v, ch) {      // the noise picture at u, v, softened between its pixels
    u = u * 256 - 0.5; v = v * 256 - 0.5; const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y, x0 = x & 255, x1 = (x + 1) & 255, y0 = (y & 255) * 256, y1 = ((y + 1) & 255) * 256;
    return ((noise[(y0 + x0) * 4 + ch] * (1 - a) + noise[(y0 + x1) * 4 + ch] * a) * (1 - b) + (noise[(y1 + x0) * 4 + ch] * (1 - a) + noise[(y1 + x1) * 4 + ch] * a) * b) / 255;
  }

  // the blotches (big and medium) at a spot of a thing: from the side it faces most, on a round one from up to three sides, melted into each other. lean: the
  // big ones lie askew; far: how much of a larger, calmer pattern takes over
  const blot = [0, 0];
  function side(u, v, k, bs, lean) { const c = lean ? 0.883 : 1, s = lean ? 0.469 : 0; blot[0] += k * cloud((u * c - v * s) * bs, (u * s + v * c) * bs, 1); blot[1] += k * cloud(u * 0.17 + 0.3, v * 0.17 + 0.3, 2); }
  function blots(q, ax, ay, az, bs, far, round, lean) {
    blot[0] = blot[1] = 0;
    if (!round) { if (ay > ax && ay > az) side(q.x, q.z, 1, bs, lean); else if (ax > az) side(q.z, q.y, 1, bs, lean); else side(q.x, q.y, 1, bs, lean); }
    else {
      const top = Math.max(ax, ay, az), kx = Math.max(ax - top + 0.22, 0), ky = Math.max(ay - top + 0.22, 0), kz = Math.max(az - top + 0.22, 0), k = kx + ky + kz;
      if (kx > 0) side(q.z, q.y, kx / k, bs, lean); if (ky > 0) side(q.x, q.z, ky / k, bs, lean); if (kz > 0) side(q.x, q.y, kz / k, bs, lean);
    }
    if (far > 0) blot[0] += (cloud((q.x + q.y * 0.71) * 0.0117 + 0.37, (q.z - q.y * 0.64) * 0.0117 + 0.37, 1) - blot[0]) * far;
  }

  // when in the scene the paint has come so far. The question opens in the first picture, and while it waits for its answer the camera hardly moves on;
  // what colours after c.hold belongs to the next picture
  function when(c, clock) {
    const t = clock + S.cutscene.paintDelay, first = c.shots[0].dur; if (c.hold && clock > c.hold) return first + clock - c.hold;
    return Math.min(t > c.ask ? c.ask + (t - c.ask) * 0.12 : t, first - 0.1);
  }
  // where the camera is at some moment of the scene
  function aim(c, t) {
    let seg = c.shots[0], t0 = 0; for (const s of c.shots) { seg = s; if (t < t0 + s.dur) break; t0 += s.dur; }
    along(seg, t - t0, eye.position, look2); eye.lookAt(look2); eye.updateMatrixWorld(); return seg;
  }

  // before the scene begins: go over every painted piece of the word and note, for each tenth of a second, a few places the
  // camera can see where the wet edge will be just then
  const VP = new Float64Array(16 * 128), EYE = new Float64Array(3 * 128), m4 = new THREE.Matrix4(), mn = new THREE.Matrix3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), l = new THREE.Vector3();
  // (its luck is the same every time: by these places the picture makes room for the question, and a word should look tomorrow as it was looked at today)
  let dice = 1; const luck = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
  function lookOver(c, others) {      // (others: other words' pieces that colour along, and faster: main.js)
    dice = 4711;
    const bins = Math.min(128, Math.floor(MAX / SLOTS), Math.ceil((c.hold ? c.length - c.shots[0].dur + c.hold : c.length - S.cutscene.paintDelay) / BIN)); at.key.fill(1e9);
    eye.fov = S.cutscene.fov; const zoom = Math.tan((eye.fov * Math.PI) / 360) / 0.6;
    eye.aspect = camera.aspect; eye.near = 0.2; eye.far = 3000; eye.updateProjectionMatrix();
    for (let i = 0; i < bins; i++) { aim(c, when(c, (i + 0.5) * BIN)); m4.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).toArray(VP, i * 16); eye.position.toArray(EYE, i * 3); }
    const guests = others.map((t) => tags[t]?.uT), clocks = [...c.o.def.tags.map((t) => tags[t]?.uT), ...guests], meshes = []; let total = 0;
    scene.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m.visible && clocks.includes(m.material.uniforms?.uT) && m.geometry.attributes.aAni) { meshes.push(m); total += m.geometry.attributes.position.count / 3; } });
    const skip = Math.max(1, Math.ceil(total / 26000)); let sum = 0; wetted.fill(0);
    // twice over all triangles: first how much of the picture each may take up when it is painted, then the tries, shared out by that
    for (let pass = 0; pass < 2; pass++) for (const m of meshes) {
      const g = m.geometry.attributes, pos = g.position.array, nor = g.normal.array, ani = g.aAni.array, seed = g.aSeed.array, ca = g.aCol.array, cb = g.aBleed.array, par = g.aPar.array, M = m.matrixWorld, other = guests.includes(m.material.uniforms.uT), haste = other ? c.haste : 1, flat = g.aFace?.array, own = !!flat || ONOBJECT.has(look.style); mn.getNormalMatrix(M);      // (flat: how wide each flat side is; only the paint whose blotches are drawn on the thing itself, larger on water and calmer far away, has it)
      const sx = l.setFromMatrixColumn(M, 0).length(), sy = l.setFromMatrixColumn(M, 1).length(), sz = l.setFromMatrixColumn(M, 2).length();
      for (let i = 0; i < pos.length / 3; i += 3 * skip) {
        const j = i * 3; a.set(pos[j], pos[j + 1], pos[j + 2]); b.set(pos[j + 3], pos[j + 4], pos[j + 5]).sub(a); d.set(pos[j + 6], pos[j + 7], pos[j + 8]).sub(a);
        const size = n.crossVectors(b, d).length() * sx * sy * 0.5; if (size < 1e-7) continue;
        const R = ani[i * 4], delay = ani[i * 4 + 1] / haste, dur = ani[i * 4 + 2] / haste, reach = Math.max(b.length(), d.length()) * sx * 0.7; p0.copy(a).addScaledVector(b, 0.33).addScaledVector(d, 0.33).applyMatrix4(M);
        const mb = clamp(Math.floor((delay + (1 - Math.pow(Math.max(0, 1 - (Math.min(Math.hypot(p0.x - seed[j], p0.y - seed[j + 1], p0.z - seed[j + 2]) / R, 1.4) + 0.425) / 2.3), 2 / 3)) * dur) / BIN), 0, bins - 1), mo = mb * 16;
        const cw = VP[mo + 3] * p0.x + VP[mo + 7] * p0.y + VP[mo + 11] * p0.z + VP[mo + 15]; if (cw < 0.3 - reach) continue;
        if (Math.abs(VP[mo] * p0.x + VP[mo + 4] * p0.y + VP[mo + 8] * p0.z + VP[mo + 12]) > Math.max(cw, 0) + reach * 3 || Math.abs(VP[mo + 1] * p0.x + VP[mo + 5] * p0.y + VP[mo + 9] * p0.z + VP[mo + 13]) > Math.max(cw, 0) * 0.8 + reach * 3) continue;
        n.set(nor[j], nor[j + 1], nor[j + 2]).applyMatrix3(mn).normalize(); const qx = EYE[mb * 3] - p0.x, qy = EYE[mb * 3 + 1] - p0.y, qz = EYE[mb * 3 + 2] - p0.z, Q = Math.hypot(qx, qy, qz), to = (qx * n.x + qy * n.y + qz * n.z) / Q; if (to < -0.1) continue;
        const water = !!flat && par[i * 4 + 1] === 6, round = !!flat && flat[i * 2] <= 5;
        const share = Math.min(1.5, size / Math.pow(Math.max(0.5, Q - reach), 2)); if (!(share > 0)) continue; if (!pass) { sum += share; continue; }
        const want = Math.min(900, (share / sum) * TRIES);
        for (let tries = Math.floor(want + luck()); tries > 0; tries--) {
          let u = luck(), v = luck(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
          l.copy(a).addScaledVector(b, u).addScaledVector(d, v); p0.copy(l).applyMatrix4(M); n.set(nor[j], nor[j + 1], nor[j + 2]); if (!own) n.applyMatrix3(mn);
          if (own) l.set(l.x * sx, l.y * sy, l.z * sz); else l.copy(p0);
          blots(l, Math.abs(n.x), Math.abs(n.y), Math.abs(n.z), water ? 0.013 : 0.045, !flat || water ? 0 : smooth((Math.hypot(EYE[mb * 3] - p0.x, EYE[mb * 3 + 1] - p0.y, EYE[mb * 3 + 2] - p0.z) * zoom - 26) / 54), round, !!flat); const blotch = blot[0], mid = blot[1];
          const far = Math.min(Math.hypot(p0.x - seed[j], p0.y - seed[j + 1], p0.z - seed[j + 2]) / R, 1.4) + blotch * 0.45 + mid * 0.15, p = (far + 0.125) / 2.3; if (p >= 1) continue;
          const t = delay + (1 - Math.pow(1 - p, 2 / 3)) * dur, bin = Math.floor(t / BIN); if (bin < 0 || bin >= bins) continue;
          // can it be seen then, and how large is it in the picture?
          const o = bin * 16, w = VP[o + 3] * p0.x + VP[o + 7] * p0.y + VP[o + 11] * p0.z + VP[o + 15]; if (w < 0.3) continue;
          const X = (VP[o] * p0.x + VP[o + 4] * p0.y + VP[o + 8] * p0.z + VP[o + 12]) / w, Y = (VP[o + 1] * p0.x + VP[o + 5] * p0.y + VP[o + 9] * p0.z + VP[o + 13]) / w; if (Math.abs(X) > 0.95 || Math.abs(Y) > 0.72) continue;
          if (own) n.applyMatrix3(mn); n.normalize(); const ex = EYE[bin * 3] - p0.x, ey = EYE[bin * 3 + 1] - p0.y, ez = EYE[bin * 3 + 2] - p0.z, D = Math.hypot(ex, ey, ez), face = (ex * n.x + ey * n.y + ez * n.z) / D; if (face < 0.08) continue;
          // the more of the picture it stands for, the likelier; each step keeps the luckiest few
          const part = ((size / want) * face) / (D * D), key = -Math.log(luck() + 1e-12) / part, f = bin * SLOTS; wetted[bin] += part; let s = f; for (let k = f + 1; k < f + SLOTS; k++) if (at.key[k] > at.key[s]) s = k;
          if (key >= at.key[s] || (n.y > 0.4 && ground.under(p0.x, p0.z, p0.y + 0.12) && ground.hit.y > p0.y + 0.015)) continue;      // (or something else lies on top of it, like the deep blue on the sea)
          at.key[s] = key; at.x[s] = p0.x; at.y[s] = p0.y; at.z[s] = p0.z; at.nx[s] = n.x; at.ny[s] = n.y; at.nz[s] = n.z; at.t[s] = t; guest[s] = +other;
          let k = smooth((blotch - 0.45) / 0.45) * 0.45; if (par[i * 4 + 1] === 1) k = luck() < 0.5 ? 0 : 1;      // (a kilim has both its colours)
          const cr = ca[j] + (cb[j] - ca[j]) * k, cg = ca[j + 1] + (cb[j + 1] - ca[j + 1]) * k, cl = ca[j + 2] + (cb[j + 2] - ca[j + 2]) * k, V = VIVID[look.style] || 1.1, lum = cr * 0.3 + cg * 0.59 + cl * 0.11;
          at.r[s] = clamp(lum + (cr - lum) * V, 0, 1); at.g[s] = clamp(lum + (cg - lum) * V, 0, 1); at.b[s] = clamp(lum + (cl - lum) * V, 0, 1);
        }
      }
    }
    return bins;
  }
  function survey(c, unit, px) {
    // a neighbour that was learned before is in colour already, so no drops there. But the picture makes room for it just the same: that is looked over first, with all of them
    const before = (c.o.def.also || []).filter((t) => !c.guests.includes(t)); room = null;
    if (before.length) { room = []; lookOver(c, c.o.def.also); for (let i = 0; i < MAX; i++) if (at.key[i] < 1e9) room.push([at.x[i], at.y[i], at.z[i], at.t[i], guest[i]]); }
    const bins = lookOver(c, c.guests); ends = 0; for (const t of c.o.def.tags) ends = Math.max(ends, tags[t]?.end || 4.6);
    // how many of them throw up drops: more where more of the picture is being painted, but the smallest thing has its little splash too
    const full = (i) => { let n = 0; for (let k = 0; k < SLOTS; k++) if (at.key[i * SLOTS + k] < 1e9) n++; return n; }, some = (i) => (0.085 * Math.sqrt(wetted[i])) / unit;
    let all = 0, area = 0; for (let i = 0; i < bins; i++) { all += Math.min(full(i), some(i)); area += wetted[i]; } tiny = clamp(Math.sqrt(area / Math.PI) / px / 45, 0.4, 1);      // (tiny: the drops are smaller on a thing less than 45 pixels across to each side)
    const more = Math.max(1, 14 / Math.max(all, 0.01)); count = 0;
    for (let i = 0; i < bins; i++) for (let k = 0, p = (some(i) * more) / full(i); k < SLOTS; k++) if (at.key[i * SLOTS + k] < 1e9 && Math.random() < p) order[count++] = i * SLOTS + k;
    order.subarray(0, count).sort((p, q) => at.t[p] - at.t[q]);
  }

  // is one of them hidden behind something (a wall under its own roof)? Asked for one in every frame, well before its time (now: how
  // far the paint has come; two, if the next one is due soon)
  const HIDDEN = 2e9;
  function spy(now) {
    for (let k = 0; k < 2 && looked < count && (!k || at.t[order[looked]] < now + 0.4); k++) {
      const i = order[looked++], e = Math.min(at.t.length, Math.floor(at.t[i] / BIN)) * 3; l.set(EYE[e], EYE[e + 1], EYE[e + 2]); n.set(at.x[i] + at.nx[i] * 0.05, at.y[i] + at.ny[i] * 0.05, at.z[i] + at.nz[i] * 0.05); const D = l.distanceTo(n);
      if (ground.sight(l, n) < 1 - Math.max(0.05, D * 0.008) / D) at.key[i] = HIDDEN;
    }
  }

  // where the orb hangs: over the thing, but inside the picture (some hang higher than the scene's camera looks) and in plain
  // sight. If something stands before it, it comes to this side of that, looking as large as it would have been (home.k: so many
  // times smaller). Settled twice, for the scene's beginning and for the burst: a camera that sweeps along takes it with it
  function place(c, t, at) {
    const s = aim(c, t), low = (s.c || s.lookFrom).y; at.k = 1;
    for (let i = 0; i < 24; i++) { p0.copy(at).project(eye); if (p0.z < 1 && Math.abs(p0.x) < 0.82 && p0.y < 0.5 && p0.y > -0.6) break; if (p0.y >= 0.5 && p0.z < 1 && at.y > low) at.y -= Math.max(0.05, (at.y - low) * 0.12); else at.lerp(s.c || s.lookFrom, 0.1); }
    const D = at.distanceTo(eye.position), free = ground.sight(eye.position, at); if (free < 1) { at.k = Math.max(0.12, free - 0.35 / D); at.lerpVectors(eye.position, l.copy(at), at.k); }
  }

  return {
    // c: the scene (main.js; its journal photo is taken at c.snap); time; px: how much of the world one pixel covers, a metre away
    step(c, time, px) {
      const unit = px * Math.pow(clamp(innerHeight / 860, 0.3, 1.4), 0.6);
      if (of !== c) { of = c; specks.clear(); next = looked = 0; rained = false; stars = 0; starT = 0; survey(c, unit, px); place(c, 0.3, home.copy(c.home)); place(c, 1, then.copy(c.home)); }
      const t = c.t, s = specks.s, cam = camera.position, still = calm.matches; if (t >= c.dur) { specks.clear(true); return; }
      const apart = (x, y, z) => Math.hypot(x - cam.x, y - cam.y, z - cam.z);
      let end = c.late; for (const x of c.shots) { end += x.dur; if (t < end) break; }      // (nothing lives on past a cut, or into the photo)
      const snap = c.snap || 0, until = !c.won ? 9 : (t < snap + 0.1 ? Math.min(snap, end) : Math.min(c.dur, end)) - t - 0.05;      // (the scene stays where it is as long as its question is open)

      const wet = c.started ? tags[c.o.def.tags[0]].uT.value : t - S.cutscene.paintDelay, wide = !!c.seg.wide;      // (how far the paint has come)
      spy(wet);

      // the orb
      if (t < BURST + OVER) {
        const g = smooth((t - 0.2) / 0.7), hx = home.x + (then.x - home.x) * g, hy = home.y + (then.y - home.y) * g, hz = home.z + (then.z - home.z) * g, real = home.k + (then.k - home.k) * g;
        const D = apart(hx, hy, hz), m = unit * D, size = Math.max(S.orb.size * 0.3 * real, 13 * m), up = smooth(t / RISE) * Math.min(0.8 * real, 46 * m), f = still ? 0 : smooth((t - RISE * 0.8) / (BURST - RISE * 0.8)), u = (t - BURST) / OVER;
        const x = hx + Math.sin(time * 61) * f * 2.6 * m, y = hy + up + Math.sin(time * 47 + 1) * f * 2.2 * m, z = hz + Math.cos(time * 53) * f * 2.6 * m;
        if (u < 0 || still) beads.add(x, y, z, size * (1 + 0.16 * f + (still ? 0 : 0.05 * f * Math.sin(time * 33))), D, 0.37, Math.min(2, 2.5 / size), 0, 0, still ? 1 - smooth((t - 0.75) / 0.45) : 1, f, 1);      // (calm: it only melts away)
        else beads.add(x, y, z, size * (1.16 + 0.5 * u), D, 0.37, Math.min(2, 2.5 / size), Math.max(0.01, u), 0, 1 - u * u, 1, 0);
        if (!rained && t >= BURST) { rained = true; rain(x, y, z, m, t, still ? 5 : clamp(Math.round(12 + D * 0.35), 16, 28), until); }
      }

      // the wet edge
      while (next < count && at.t[order[next]] <= wet) {
        const i = order[next++]; if (at.key[i] === HIDDEN || wet - at.t[i] > 0.12 || until < 0.3 || (still && Math.random() > 0.15)) continue;
        const m = unit * apart(at.x[i], at.y[i], at.z[i]), big = (wide ? 0.85 : 1) * (0.4 + 0.6 * tiny); col.setRGB(at.r[i], at.g[i], at.b[i]);
        for (let k = Math.random() < 0.4 ? 2 : 1; k > 0; k--) {      // (now and then a small one beside it)
          const T = Math.min(until, 0.42 + Math.random() * 0.36), rise = FALL * m * T * 0.5, side = (Math.random() - 0.5) * 60 * m, side2 = (Math.random() - 0.5) * 60 * m, out = (14 + 30 * Math.random()) * m;
          const q = specks.add(DROP, at.x[i] + at.nx[i] * 2 * m, at.y[i] + at.ny[i] * 2 * m, at.z[i] + at.nz[i] * 2 * m, at.nx[i] * out + side, rise, at.nz[i] * out + side2, (k > 1 ? 3.4 + 2 * Math.random() : 5.4 + 5.6 * Math.random() * Math.random()) * big * m, T, col, 1); if (q < 0) break;
          s.fall[q] = FALL * m; s.pace[q] = rise; s.tall[q] = 0.6; s.scene[q] = 1;
        }
      }

      // done: a few soft sparkles
      if (c.won && t > snap && wet > Math.min(ends - 0.2, (c.hold ? c.length - c.shots[0].dur + c.hold : c.length - S.cutscene.paintDelay) - 1.6) && stars < (still ? 3 : wide ? 16 : 10) && until > 0.5 && time > starT) for (let k = 0; k < 12 && count; k++) {
        const i = order[Math.floor(count * Math.random())]; if (at.key[i] === HIDDEN || at.t[i] > wet || (cam.x - at.x[i]) * at.nx[i] + (cam.y - at.y[i]) * at.ny[i] + (cam.z - at.z[i]) * at.nz[i] < 0) continue;
        p0.set(at.x[i], at.y[i], at.z[i]).project(camera); if (p0.z > 1 || Math.abs(p0.x) > 0.9 || Math.abs(p0.y) > 0.66) continue;      // (only where it can be seen now)
        const m = unit * apart(at.x[i], at.y[i], at.z[i]), q = specks.add(STAR, at.x[i] + at.nx[i] * 9 * m, at.y[i] + at.ny[i] * 9 * m, at.z[i] + at.nz[i] * 9 * m, 0, 9 * m, 0, (12 + 10 * Math.random()) * m, Math.min(until, 0.9 + 0.4 * Math.random()), gold[1], 1); if (q >= 0) s.scene[q] = 1;
        stars++; starT = time + 0.1; break;
      }
    },
    // where in the first picture the paint comes to lie, until so many seconds after it begins, and whether that is a piece of another word
    // (false: this scene has not been looked over yet. A place that turned out to be hidden counts too: only some are ever asked for that, by chance, and the picture must not hang on chance)
    places(c, until, fn) {
      if (of !== c) return false; if (room) { for (const [x, y, z, t, g] of room) if (t < until) fn(l.set(x, y, z), g); return true; }
      for (let i = 0; i < MAX; i++) if (at.key[i] !== 1e9 && at.t[i] < until) fn(l.set(at.x[i], at.y[i], at.z[i]), guest[i]); return true;
    },
    idle() { if (of) { of = null; specks.clear(true); } },
  };

  // the burst: every drop of light shoots out to its own side, hangs, and comes down on one of the first places to be painted.
  // There it stays as a spot of gold until the paint has reached it. A few crumbs fly off and are gone
  function rain(x, y, z, m, t, n, until) {
    const s = specks.s, P = S.cutscene.paintDelay, e = camera.matrixWorld.elements; let first = 0;
    for (let k = 0; k < looked && first < early.length && (first < 14 || at.t[order[k]] < 0.95); k++) if (at.key[order[k]] !== HIDDEN) early[first++] = order[k];
    for (let k = 0; k < n; k++) {
      const c = gold[k % gold.length], a = -0.4 + ((k + Math.random()) / n) * 3.94, out = (90 + 120 * Math.random()) * m, ca = Math.cos(a) * out, sa = Math.sin(a) * out, ox = e[0] * ca + e[4] * sa, oy = e[1] * ca + e[5] * sa, oz = e[2] * ca + e[6] * sa;
      let tx, ty, tz, T, due = 0.4, i = -1, m2 = m;      // (m2: a pixel where it comes down)
      if (first > 2) { i = early[Math.floor(Math.random() * first)]; tx = at.x[i]; ty = at.y[i]; tz = at.z[i]; due = at.t[i]; m2 = (m * Math.hypot(tx - e[12], ty - e[13], tz - e[14])) / Math.hypot(x - e[12], y - e[13], z - e[14]); } else { tx = x + ox * 0.6; ty = y - 90 * m; tz = z + oz * 0.6; }
      T = P + clamp(due * (0.25 + 0.75 * Math.random()), 0.03, 1.05) - t; if (T > until) continue;
      const w = 2 / (T * T), q = specks.add(DROP, x, y, z, (2 * ox) / T, (2 * oy) / T, (2 * oz) / T, (6.5 + 5.5 * Math.random()) * m, T, c, 1); if (q < 0) return;      // (a bent throw: start, the point out there, the place)
      s.px[q] = (tx - x - 2 * ox) * w; s.fall[q] = -(ty - y - 2 * oy) * w; s.pz[q] = (tz - z - 2 * oz) * w; s.to[q] *= m2 / m; s.pace[q] = 330 * m; s.tall[q] = 0.5; s.scene[q] = 1;
      if (i >= 0) { const r = specks.add(SPLAT, tx + at.nx[i] * m2, ty + at.ny[i] * m2, tz + at.nz[i] * m2, 0, 0, 0, (10 + 9 * Math.random()) * tiny * m2, Math.min(P + due - t - T + 0.5, until - T), c, 0.95); if (r >= 0) { s.nx[r] = at.nx[i]; s.ny[r] = at.ny[i]; s.nz[r] = at.nz[i]; s.age[r] = -T; s.scene[r] = 1; s.ink[r] = 0.6; } }
    }
    for (let k = calm.matches ? 9 : 0; k < 9; k++) {
      const a = (k + Math.random() * 0.8) * 0.698, v = (190 + 130 * Math.random()) * m, ca = Math.cos(a) * v, sa = Math.sin(a) * v, q = specks.add(k % 3 ? DROP : STAR, x, y, z, e[0] * ca + e[4] * sa, e[1] * ca + e[5] * sa, e[2] * ca + e[6] * sa, (k % 3 ? 3 + 2.4 * Math.random() : 8 + 4 * Math.random()) * m, 0.34 + 0.2 * Math.random(), gold[k % 3], 1); if (q < 0) return;
      s.fall[q] = 380 * m; s.drag[q] = 1.6; s.pace[q] = 300 * m; s.tall[q] = 0.5; s.scene[q] = 1;
    }
  }
}
