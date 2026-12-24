// Everything light and passing in the world: the orbs and the golden lily, the ring that shows where to land, the bird's own
// shadow, what its wings and feet stir up, what the colour throws off as it arrives. src/main.js calls update() once a frame,
// after the camera has moved. All of it is made once and hidden as one; each sort of thing is a single draw call:
//   orbs.js (orbs)  marks.js (shadow, rings)  specks.js (drops, sparkles, puffs, feathers)  trails.js (ribbons, rushing air)
//   ground.js (what is drawn under a spot)  spots.js (where a word opens)  arrive.js (the colouring scene)  lily.js
import * as THREE from 'three';
import S from './settings.js';
import { updateBrushes, GOLD } from './brushes.js';
import { createOrbs, seenFrom, beadSize } from './orbs.js';
import { createGround } from './ground.js';
import { createSpots, placeOf } from './spots.js';
import { createMarks } from './marks.js';
import { createSpecks, WATER, DROP, STAR, RING, PUFF, FEATHER } from './specks.js';
import { createTrails } from './trails.js';
import { createArrival } from './arrive.js';
import { createLily } from './lily.js';

const clamp = THREE.MathUtils.clamp, ramp = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');      // (the player asked the system for less motion)
const NEAR = 31, SHOWN = 7;      // metres from which a landing ring can be seen, and how many of them at once

export function createEffects({ scene, camera, flight, bird, orbHere }) {
  const root = new THREE.Group(); root.name = 'effects'; scene.add(root);
  const ground = createGround(S.world.boundsRadius + 45), beads = createOrbs(root), marks = createMarks(root, ground), specks = createSpecks(root, camera, ground), trails = createTrails(root, camera);
  const spots = createSpots(ground, flight, orbHere, scene, [root, bird.root]), arrival = createArrival({ scene, camera, ground, specks, beads, calm }), lily = createLily(root, { camera, flight, specks, beads, calm });
  const s = specks.s, tips = [new THREE.Vector3(), new THREE.Vector3()], v = new THREE.Vector3(), dust = new THREE.Color('#ece2cc'), blue = new THREE.Color(S.bird.blue), pale = new THREE.Color(GOLD.pale), light = new THREE.Color(GOLD.light);
  let time = 0, pixel = 1, colours = null;      // pixel: how much of the world one pixel of the page covers, a metre away; colours: the colouring scene, if one is on

  // ---- the orbs ----
  const pop = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2);      // out with a little spring
  function drawOrbs(orbs) {
    const c = camera.position; if (colours) return;      // (a colouring scene belongs to its own word: the other orbs are not in it, nor in its photo)
    for (const o of orbs) {
      if (!o.vis.visible || o.grow <= 0) continue;
      const p = o.vis.position, d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z), size = beadSize() * seenFrom((d * pixel) / 0.00134) * pop(o.grow) * (calm.matches ? 1 : 1 + Math.sin(time * 1.9 + p.x) * 0.03);
      const call = o.def.stage === 0 && o.grow >= 1 && !calm.matches ? (time / 2.6) % 1 : 0;      // (the very first one calls)
      beads.add(p.x, p.y, p.z, size, d, Math.abs(o.def.at.x * 0.137 + o.def.at.z * 0.071) % 1, Math.min(2, 2.5 / size), o.grow < 1 ? o.grow : 0, call, 1, 0, 1);
    }
  }

  // ---- where to land ----
  const ring = marks.slot.map(() => ({ o: null, spot: null, on: 0, open: 0, want: 0 })), pick = new Array(SHOWN), rank = new Float64Array(SHOWN); let alive = -1;      // pick: whose rings are on show, the most important first
  function drawRings(dt, orbs, on) {
    let n = 0; for (const o of orbs) if (o.alive) n++;
    if (n !== alive) { alive = n; spots.measure(); for (const o of orbs) if (o.alive) spots.recheck(o); for (const r of ring) if (r.o && spots.known(r.o) !== r.spot) r.o = null; }      // (the words left to learn have changed)
    const at = flight.pos, here = on && flight.mode !== 'flying' ? orbHere() : null, fx = Math.sin(flight.yaw), fz = Math.cos(flight.yaw); let any = false, next = null, first = 1e9;      // next: the word whose place is to be looked for
    pick.fill(null); rank.fill(1e9); for (const r of ring) r.want = 0;
    if (on) for (const o of orbs) {
      if (!o.alive || !o.vis.visible || o.grow < 0.6 || o === here) continue;
      const spot = spots.known(o); if (spot === null) continue;
      const p = spot ? spot.p : placeOf(o.def)?.p || o.def.at, d = at.distanceTo(p); if (d > (spot ? NEAR : NEAR + 16)) continue;
      let k = d - 0.35 * ((p.x - at.x) * fx + (p.z - at.z) * fz);      // (near ones first, and what lies ahead before what lies behind)
      if (!spot) { k += spots.spent(o) * 0.1; if (k < first) { first = k; next = o; } continue; }
      for (const r of ring) if (r.o === o) k -= 2;      // (who is on show stays so a little longer: no flicker)
      let i = SHOWN; while (i > 0 && k < rank[i - 1]) i--; if (i === SHOWN) continue;
      for (let j = SHOWN - 1; j > i; j--) { pick[j] = pick[j - 1]; rank[j] = rank[j - 1]; } pick[i] = o; rank[i] = k;
    }
    for (const o of pick) {
      if (!o) break; let mine = null, spare = null; for (const r of ring) { if (r.o === o) mine = r; else if (!r.spot) spare = r; }
      if (!mine && spare) { mine = spare; mine.o = o; mine.spot = spots.known(o); mine.on = mine.open = 0; marks.put(ring.indexOf(mine), mine.spot); }
      if (mine) { const d = at.distanceTo(mine.spot.p); mine.want = ramp(NEAR, 24, d) * (0.62 + 0.38 * ramp(18, 6, d)); }      // (brighter as the bird comes close)
    }
    if (next) { const t = performance.now(); let n = 12; do spots.find(next); while (--n > 0 && spots.known(next) === undefined && performance.now() - t < 0.15); }      // (a few more tries for its place, a very little time in each frame)
    for (let i = 0; i < ring.length; i++) {
      const r = ring[i], q = marks.slot[i]; if (!r.spot) continue;
      r.on += (r.want - r.on) * (1 - Math.exp(-dt * (r.want > r.on ? 5 : 11))); r.open = calm.matches ? 1 : Math.min(1, r.open + dt * 2.6);
      if (r.want === 0 && r.on < 0.02) { r.o = r.spot = null; marks.put(i, null); continue; }
      q.set(r.on, calm.matches ? 0 : time * 0.28, r.spot.r, 0.45 + 0.55 * pop(r.open)); any = true;
    }
    marks.show(any);
  }

  // ---- the bird: its shadow, and what its wings leave behind in hard turns and dives ----
  let yaw = 0, bank = 0, k0 = 0, k1 = 0, rush = 0, gone = 0, starT = 0, slant = 0.7;
  function drawFlight(dt) {
    const p = flight.pos, fx = Math.sin(flight.yaw), fz = Math.cos(flight.yaw), t = tips, script = flight.mode === 'script', flying = flight.mode === 'flying';
    for (let i = 0; i < 2; i++) { const w = bird.tips[i]; w.updateWorldMatrix(true, false); t[i].setFromMatrixPosition(w.matrixWorld); }
    // (in level flight the ground right under the bird is out of the picture: so the light behind it stands as low as it must for the shadow to lie in the lower part of what the camera sees)
    slant += ((flying ? clamp(1 / Math.tan(Math.asin(clamp(camera.matrixWorld.elements[9], -1, 1)) + 0.42), 0.7, 1.35) : 0.7) - slant) * (1 - Math.exp(-dt * 5));
    // (the bird's shadow is no longer a patch laid on the ground ahead of it: the light that throws the town's shadows throws its own, src/cast.js)
    const dy = Math.atan2(Math.sin(flight.yaw - yaw), Math.cos(flight.yaw - yaw)); yaw = flight.yaw; if (dt > 0) bank += (clamp(dy / dt, -4, 4) - bank) * (1 - Math.exp(-dt * 9));      // how fast it turns (radians a second, to its left above 0)
    gone = script ? gone + dt : 0;
    if (script) {      // the finale: a trail of gold behind it as it leaves the lily, as wide as the distance needs
      const d = p.distanceTo(camera.position) * pixel, w = calm.matches ? 0 : 1 - ramp(6, 9, gone); k0 = k1 = w; trails.ribbons(time, t, w, w, Math.max(0.05, 2.6 * d), pixel, 2.2, 1); trails.air(0);
      if (w > 0.1 && time > starT) { starT = time + 0.09; const j = 26 * d, i = specks.add(STAR, p.x + (Math.random() - 0.5) * j, p.y + (Math.random() - 0.5) * j, p.z + (Math.random() - 0.5) * j, 0, -9 * d, 0, (7 + 6 * Math.random()) * d, 1.1 + 0.6 * Math.random(), Math.random() < 0.5 ? pale : light, 1); if (i >= 0) s.fall[i] = 6 * d; }
      return;
    }
    const fast = flying ? ramp(17, 27, flight.speed) : 0, turning = flying ? ramp(1.15, 2.1, Math.abs(bank)) * ramp(7, 11, flight.speed) : 0, still = calm.matches || !!colours, k = 1 - Math.exp(-dt * 10);
    k0 += ((still ? 0 : Math.max(fast * 0.9, turning * (bank > 0 ? 1 : 0.55))) - k0) * k; k1 += ((still ? 0 : Math.max(fast * 0.9, turning * (bank > 0 ? 0.55 : 1))) - k1) * k;      // (the outer wing draws the stronger line)
    trails.ribbons(time, t, k0, k1, 0.022 + 0.03 * bird.open, pixel, 0.85, 0);
    rush += ((still || !flying ? 0 : ramp(20, 31, flight.speed) * ramp(-0.25, -0.7, flight.pitch)) - rush) * (1 - Math.exp(-dt * 7));
    if (rush > 0.02) { v.copy(camera.position).addScaledVector(flight.vel, 1 / Math.max(1, flight.speed)).project(camera); trails.air(rush, clamp(v.x, -0.6, 0.6), clamp(v.y, -0.6, 0.6), innerHeight); } else trails.air(0);
  }

  // ---- its feet: dust when it lands, feathers when it leaves in a hurry, rings while it swims ----
  const snowy = new THREE.Color('#fdfeff'); let onSnow = () => false;      // (in a winter town: is the bird on snow? Then what its feet throw up is snow)
  function puff(x, y, z, n, k, nx, ny, nz, col = dust) {      // n puffs of dust, k: how hard (0 to 1); the surface faces nx, ny, nz
    const a0 = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + Math.random() * 0.5) / n) * 6.283, v0 = (0.7 + 1.9 * k) * (0.7 + 0.6 * Math.random()), dx = Math.sin(a), dz = Math.cos(a), up = 0.25 + 0.45 * k * Math.random() - (dx * nx + dz * nz) * v0 / Math.max(0.3, ny);
      const q = specks.add(PUFF, x + dx * 0.09, y + 0.035, z + dz * 0.09, dx * v0, up, dz * v0, 0.03, 0.42 + 0.3 * k + 0.15 * Math.random(), col, 1); if (q < 0) return;
      s.to[q] = (0.05 + 0.085 * k) * (0.75 + 0.5 * Math.random()); s.drag[q] = 5; s.rot[q] = Math.random() * 6.28; s.spin[q] = (Math.random() - 0.5) * 2; s.ink[q] = 0.65;
    }
  }
  function feathers(n) {
    const p = flight.pos, c = flight.speed * Math.cos(flight.pitch); if (flight.vel.lengthSq() > 1) v.copy(flight.vel); else v.set(Math.sin(flight.yaw) * c, flight.speed * Math.sin(flight.pitch) + flight.lift, Math.cos(flight.yaw) * c);      // (just off the ground it has no speed of its own yet)
    for (let i = 0; i < n; i++) {
      const a = flight.yaw + 1.57 + (Math.random() - 0.5) * 1.4, side = (i % 2 ? 1 : -1) * (0.35 + Math.random() * 0.5), on = 0.9 + 0.1 * Math.random(), sx = Math.sin(flight.yaw), sz = Math.cos(flight.yaw);      // (they fly on with it for a moment)
      const q = specks.add(FEATHER, p.x + sz * side * 0.16, p.y - 0.02 + Math.random() * 0.12, p.z - sx * side * 0.16, v.x * on + sz * side, v.y * on + 0.3 * Math.random(), v.z * on - sx * side, 0.042 + 0.014 * Math.random(), 4.2 + Math.random() * 1.4, blue, 1); if (q < 0) return;
      s.drag[q] = 1.25; s.nx[q] = Math.sin(a); s.nz[q] = Math.cos(a); s.rot[q] = Math.random() * 6.28; s.ink[q] = 0.6; s.floor[q] = ground.under(p.x, p.z, p.y) ? ground.hit.y : -1e9;
    }
  }
  function wave(x, y, z, from, to, life, wait) { const q = specks.add(RING, x, y, z, flight.driftX, 0, flight.drift, from, life, WATER, 1); if (q >= 0) { s.to[q] = to; s.age[q] = -wait; } }
  let waveT = 0;
  function swim(dt) {
    if (flight.mode !== 'swim') { waveT = 0.3; return; }
    const p = flight.pos, y = flight.waterY + 0.012, k = flight.paddle; waveT -= dt * (0.4 + 2 * k); if (waveT > 0) return; waveT = 1;
    wave(p.x, y, p.z, 0.14, 0.42 + 0.3 * k, 1.5, 0);
    if (k > 0.35 && !calm.matches) for (let i = 0; i < 2; i++) { const a = flight.yaw + Math.PI + (i ? 0.7 : -0.7), q = specks.add(DROP, p.x + Math.sin(a) * 0.12, y, p.z + Math.cos(a) * 0.12, Math.sin(a) * 0.5, 0.9 + 0.5 * Math.random(), Math.cos(a) * 0.5, 0.016 + 0.01 * Math.random(), 1, WATER, 1); if (q >= 0) { s.fall[q] = 9; s.floor[q] = y - 0.02; s.pace[q] = 1.4; s.ink[q] = 0.6; } }
  }

  const effects = {
    root,
    orbs: [],      // (main.js: every orb of the town, with where it hangs and how far it has come out)
    orb(def) { const o = new THREE.Object3D(); o.visible = false; o.position.copy(def.at); return o; },
    lily(at) { lily.group.position.copy(at); return lily.group; },
    watchLily(t) { lily.watch(t); },
    // the bird landed, took off, bumped into something (what flight.js reports)
    event(name) {
      const p = flight.pos, f = flight.feet?.[0].n;
      if (name === 'land') { const k = clamp((flight.landHit - 1) / 15, 0.06, 1), snow = onSnow(); puff(p.x, flight.groundY, p.z, calm.matches ? 3 : 4 + Math.round(6 * k) + (snow ? 3 : 0), snow ? Math.max(k, 0.3) : k, f ? f.x : 0, f ? f.y : 1, f ? f.z : 0, snow ? snowy : dust); }
      else if (name === 'takeoff') { if (flight.events.indexOf('splash') < 0) puff(p.x, p.y - flight.perchH - 0.1, p.z, 3, 0.12, 0, 1, 0); feathers(2 + (Math.random() < 0.4)); }
      else if (name === 'bump') { puff(p.x + Math.sin(flight.yaw + Math.PI) * 0.25, p.y, p.z + Math.cos(flight.yaw + Math.PI) * 0.25, 3, 0.2, 0, 1, 0); feathers(3); }
    },
    set onSnow(fn) { onSnow = fn; },
    // snow falls off the bird (from its beak, from a foot): a few white crumbs, slowly
    shed(x, y, z, n = 3) { for (let i = 0; i < n; i++) { const q = specks.add(PUFF, x + (Math.random() - 0.5) * 0.04, y, z + (Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.5, 0.15 + 0.35 * Math.random(), (Math.random() - 0.5) * 0.5, 0.016, 0.5 + 0.3 * Math.random(), snowy, 1); if (q < 0) return; s.to[q] = 0.012 + 0.012 * Math.random(); s.drag[q] = 1.2; s.fall[q] = 3.2; s.rot[q] = Math.random() * 6.28; s.spin[q] = (Math.random() - 0.5) * 3; s.ink[q] = 0.5; } },
    // something falls into the water at p (power: 0 to 1): drops thrown up, rings running out
    splash(p, power = 1) {
      const m = pixel * p.distanceTo(camera.position), n = Math.round((calm.matches ? 0.35 : 1) * (5 + 19 * power)), y = p.y;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, sp = (0.5 + Math.random() * 2.1) * (0.35 + 0.65 * power), up = (2.6 + Math.random() * 7.6) * (0.3 + 0.7 * power), q = specks.add(DROP, p.x + Math.cos(a) * 0.1 * power, y, p.z + Math.sin(a) * 0.1 * power, Math.cos(a) * sp, up, Math.sin(a) * sp, Math.max((0.02 + 0.055 * Math.random() * Math.random()) * (0.4 + 0.9 * power), 3.2 * m), 3, WATER, 1); if (q < 0) break;
        s.fall[q] = 14; s.floor[q] = y - 0.03; s.wet[q] = 1; s.pace[q] = 6; s.tall[q] = 0.6; s.ink[q] = 0.85;
      }
      for (let i = 0; i < (power > 0.6 ? 4 : 3); i++) wave(p.x, y + 0.01, p.z, 0.15 + 0.2 * power, (0.9 + 2.9 * power) * (1 - i * 0.2), 1.5 + 0.8 * power, i * 0.24);
    },
    // called through every frame of a colouring scene
    colouring(c) { colours = c; }, places: arrival.places,
    update(dt) {
      camera.updateMatrixWorld(); time += dt; pixel = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.max(1, innerHeight) / camera.zoom; updateBrushes(); beads.begin();
      drawFlight(dt); swim(dt);
      if (colours) arrival.step(colours, time, pixel); else arrival.idle();
      drawRings(dt, this.orbs, !colours && flight.mode !== 'script');
      lily.update(dt, time, pixel, flight.mode === 'script');
      drawOrbs(this.orbs); beads.end(); specks.update(dt); colours = null;
    },
    show(on) { root.visible = on; },      // (false: out of the picture for a moment, while a journal photo is taken)
  };
  root.userData = { ground, spots, specks, effects };      // (for testing from the console)
  return effects;
}
