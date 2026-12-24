// The nightingale: how it moves (its feathers, colours and skeleton are in src/plumage.js).
// It flies like a small songbird: bursts of quick wingbeats, and in between a moment on closed or on spread wings, hard
// flapping to climb, a teardrop in a dive, a flare with the tail fanned to land. Standing it breathes, looks about in quick
// turns of the head, and now and then keeps itself busy. Everything here moves the same at 30, 60 or 120 frames a second.
import * as THREE from 'three';
import S from './settings.js';
import { tag } from './paper.js';
import { createPlumage, SHOULDER, WRIST, ARM, BEAK, TAIL } from './plumage.js';

const k = (rate, dt) => 1 - Math.exp(-rate * dt), TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const rand = (a, b) => a + Math.random() * (b - a), either = () => (Math.random() < 0.5 ? -1 : 1), wrap = (a) => a - TAU * Math.round(a / TAU);
const UP = new THREE.Vector3(0, 1, 0), DOWNV = new THREE.Vector3(0, -1, 0), Z = new THREE.Vector3(0, 0, 1);
// something that swings to where it is wanted: w how quickly, z how soon it comes to rest (under 1 it goes a little past). Exact for a step of any length
const spring = (x, w, z) => ({ x, v: 0, to(goal, dt, W = w, D = z) {
  const d = this.x - goal, q = W * Math.sqrt(1 - D * D), e = Math.exp(-D * W * dt), c = Math.cos(q * dt), s = Math.sin(q * dt), b = (this.v + D * W * d) / q;
  this.x = goal + e * (d * c + b * s); this.v = e * (this.v * c - (D * W * b + q * d) * s); return this.x;
} });

// how much its lean X (negative is nose up) has to change for a point of its body (y, z) to be clear of a surface that faces (ny, nz) and lies D below its middle
const clearing = (X, y, z, D, ny, nz) => { const A = y * ny + z * nz, B = y * nz - z * ny, a = Math.acos(clamp(-D / Math.hypot(A, B), -1, 1)), d = wrap(X - Math.atan2(B, A)); return clamp(d, -a, a) - d; };

// the song of the colouring scenes (as audio.js sings it): when each note starts and ends, how far the beak opens for it, and whether it is a trill
const NOTES = []; let SONG = 0.05;
for (const [d, o, trill] of [[0.14, 0.4], [0.14, 0.55], [0.14, 0.7], [0.32, 0.8], [0.1], [0.5, 0.7, 1], [0.12], [0.36, 0.7], [0.15, 0.6], [0.15, 0.7], [0.42, 0.95], [0.14], [0.45, 0.6, 1], [0.18, 0.8], [0.18, 0.7], [0.32, 0.55], [0.16],
  [0.12, 0.5], [0.12, 0.65], [0.12, 0.8], [0.12, 0.9], [0.7, 0.85, 1], [0.12], [0.4, 0.85, 1], [0.3, 0.75], [0.14, 0.65], [0.14, 0.75], [0.14, 0.9], [0.55, 1]]) { if (o) NOTES.push([SONG, SONG + d, o, trill]); SONG += d; }

// a wing closes from its hand inwards: how far a part of it is closed that lies u of the way out (0 at the body, 1 at the hand)
const shutting = (F, u) => smooth(F * 1.25 - 0.25 * (1 - u));
const DOWN = 0.54;      // how much of a beat is the downstroke
const REACH = BEAK.from + BEAK.long;      // how far the tip of the beak is ahead of the middle of the head
const STAND = -0.38, COCK = 0.54;      // a nightingale stands upright (its lean, nose up), and carries its tail above the line of its back (how far)
const ACTS = { back: 2.8, preen: 2.7, ruffle: 1.15, tilt: 1.8, doze: 9 };      // what it may do while it stands, and for how long

export function createBird() {
  const SC = S.bird.scale;
  tag('bird').uT.value = 1e6;
  const root = new THREE.Group(); root.rotation.order = 'YXZ';
  const tilt = new THREE.Group(); tilt.rotation.order = 'YXZ'; root.add(tilt);
  const body = new THREE.Group(); body.scale.setScalar(SC); tilt.add(body);
  const p = createPlumage(body); root.add(...p.drawn);
  for (const w of p.wings) Object.assign(w, { shut: spring(1, 13, 0.85), tuck: 0, clear: 1, o: { flap: 0, sweep: 0, pitch: 0, flex: 0, arc: 0, twist: 0, bend: 0, fold: 1 } });

  // how it stands or flies just now, and since when
  let t = 0, was = true, hopped = false, dived = false, cocked = false, yaw0 = null, turnBy = 0, landT = 9, airT = 9, todo = 99, fl = 0, slow = 0, load = 0, dip = 0, stoop = 0, dart = 0, open = 0;
  // the wingbeat: where in a beat it is, how wide, how quick; the beats of this burst, and the rest after it (on spread wings or closed)
  let ph = 0, amp = 0, freq = 4.8, beats = 0, burst = 4, rest = 0, sail = false, gust = 0, gustTo = 0;
  // what it is about, and what it does with its head
  // winter: a shiver now and then, feet that sink into snow, and snow that clings to its beak and claws (see "the cold", below)
  let chill = rand(3, 7), shiverT = 9, shiver = 0, snowIn = 0, beakSnow = 0, clawSnow = 0, clings = false, shakeAt = -1, dropIn = 0; const shed = [];
  const SNOW = new THREE.MeshBasicMaterial({ color: '#f6f9fc' }), flake = new THREE.SphereGeometry(1, 7, 5), dab = (on, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(flake, SNOW); m.position.set(x, y, z); m.userData.s = [sx, sy, sz]; m.scale.setScalar(1e-4); m.visible = false; on.add(m); return m; };
  const onBeak = [dab(p.head, 0, 0.004, BEAK.from + BEAK.long * 0.62, 0.021, 0.012, 0.05), dab(p.head, 0.006, -0.002, BEAK.from + BEAK.long * 0.93, 0.013, 0.011, 0.02)], onClaws = p.legs.map((l) => dab(l.toes, 0, 0.012, 0.06, 0.05, 0.016, 0.055));
  let sing = 0, singT = 0, walkPh = 0, stride = 0, gait = 0, rowPh = 0, rowing = 0, tailAt = 0, breath = 0, heat = 0, rear = 0, puff = 0, fluff = 0, blinkIn = 2, blinkT = 9, flickIn = 4, hold = 1, lookY = 0, lookX = 0, lookZ = 0, act = '', actT = 0, actW = 0, side = 1, calm = 0, wait = 2;
  const nose = spring(STAND, 11, 0.95), arc = spring(0, 4.5, 0.9), long = spring(0, 24, 0.45), flat = spring(0, 24, 0.5), wob = spring(0, 9, 0.6), slope = spring(0, 10, 0.95);
  const hy = spring(0, 30, 0.85), hx = spring(0, 26, 0.85), hz = spring(0, 24, 0.8), hup = spring(0, 14, 0.9), tx = spring(COCK, 17, 0.5), tz = spring(0, 9, 0.8), fan = spring(0, 13, 0.7);
  const e = new THREE.Euler(), qw = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q = new THREE.Quaternion(), qb = new THREE.Quaternion(), qi = new THREE.Quaternion(), one = new THREE.Quaternion();
  const v = new THREE.Vector3(), n = new THREE.Vector3(), fw = new THREE.Vector3(), sx = new THREE.Vector3(), nl = new THREE.Vector3(), gp = new THREE.Vector3(), basis = new THREE.Matrix4();

  // put every feather of a wing in its place: how high the wing is (flap), how far forward (sweep), its leading edge up (pitch), the hand
  // drawn in (flex), the whole of it bowed up (arc), the feathers turned open (twist), their tips bent up (bend), and how far it is closed (fold)
  const place = (w, b, x, y, z, turn, fold, f, twist) => {
    const s = w.s, a = w.o.arc / 0.47;
    v.set(s * x, y + a * x * x, z).applyQuaternion(qw); v.x += s * SHOULDER.x; v.y += SHOULDER.y; v.z += SHOULDER.z;
    q1.setFromEuler(e.set(0, -s * turn, s * Math.atan(2 * a * x), 'ZYX')).premultiply(qw); if (twist) q1.multiply(q2.setFromAxisAngle(Z, s * twist));
    b.position.copy(v).lerp(fold.p, f); b.quaternion.copy(q1).slerp(fold.q, f);
  };
  const poseWing = (w) => {
    const s = w.s, o = w.o, X = o.flex, F = o.fold, near = 1 - 0.25 * X, wx = WRIST.x * near, wz = WRIST.z + 0.03 * X, c = Math.cos(X), si = Math.sin(X);
    qw.setFromEuler(e.set(-o.pitch, -s * o.sweep, s * o.flap, 'ZYX'));
    for (let i = 0; i < w.feathers.length; i++) {
      const f = w.feathers[i], hand = f.kind === 'p', dx = f.x - WRIST.x, dz = f.z - WRIST.z, g = shutting(F, f.u);
      place(w, f.b, hand ? wx + dx * c + dz * si : f.x * near, f.y, hand ? wz - dx * si + dz * c : f.z + 0.03 * X * f.x / WRIST.x, lerp(f.a, f.flex, X), f.fold, g, o.twist * (hand ? 1 : 0.3));
      if (f.tip) f.tip.rotation.x = o.bend * (0.6 + 0.4 * f.u) * (1 - g);
    }
    for (let i = 0; i < 4; i++) {
      const ax = ARM[i][0], az = ARM[i][1], dx = ax - WRIST.x, dz = az - WRIST.z, hand = i === 3;
      place(w, w.arm[i], hand ? wx + dx * c + dz * si : ax * near, 0, hand ? wz - dx * si + dz * c : az + 0.03 * X * ax / WRIST.x, hand ? -X : X * 0.2 * i, w.foldArm[i], shutting(F, i / 3), 0);
    }
    v.set(s * SHOULDER.x, SHOULDER.y + 0.03, SHOULDER.z); w.scap.position.copy(v).lerp(w.foldScap.p, F); w.scap.quaternion.copy(one).slerp(qw, 0.5).slerp(w.foldScap.q, F);
  };
  // what follows a landing, one thing after the other: the tail dips, the wings are shaken into place, the feathers settle
  const flick = (i, much) => { p.wings[i].shut.v -= much; };
  const SETTLE = [[0.28, () => { tx.v -= 5; }], [0.46, () => flick(1, 11)], [0.55, () => { flick(0, 11); puff = 1; }], [0.8, () => { flick(0, 6); flick(1, 6); }], [0.95, () => { hold = 0; }]];

  // the snow it carries falls off
  const _w = new THREE.Vector3();
  function drop() { dropIn = 0; if (!clings) return; clings = false; for (const m of [...onBeak, ...onClaws]) if (m.visible) { m.getWorldPosition(_w); shed.push(_w.x, _w.y, _w.z); } }
  return {
    get snow() { return { clings, beak: beakSnow, claws: clawSnow, shakeAt, shiver, sunk: snowIn }; },      // (for a look from outside: tests)
    root, downstroke: 0, shed,      // shed: where snow has just fallen off it (main.js lets crumbs fall there, and empties the list)
    tips: [p.wings[1], p.wings[0]].map((w) => { const o = new THREE.Object3D(); o.position.copy(w.tipAt); w.tip.add(o); return o; }),      // the ends of the wings, right and left (-x, +x), and how open the wings are (0 to 1)
    get open() { return open; },
    act(name, to = either()) { act = name; actT = actW = 0; side = to; },      // do one of its small things now, if it is free to (for tests, or to cheer)
    perchHeight: 0.335 * SC,
    footOffsets: [...p.legs.map((l) => new THREE.Vector3(l.s * 0.085 * SC, 0, 0.02 * SC)), new THREE.Vector3(0, 0, -0.6 * SC)],      // where it wants to know the ground: under each foot, and behind it under its tail
    // st: mode, power, diving, speed, flare, turn, clearL, clearR, sing, feet [{p, n}] (the ground at footOffsets), walk, hop, gap, landHit, paddle, yaw, camYaw, live (up and about: not asked a word, no scene, not paused)
    update(dt, st) {
      t += dt;
      const perched = st.mode !== 'flying', swim = st.mode === 'swim', hop = perched && !!st.hop, feet = perched && !swim && !hop && st.feet, wk = feet ? st.walk || 0 : 0, turn = st.turn || 0;
      const pitch = -root.rotation.x, dive = !perched && !!st.diving, near = clamp((st.gap ?? 9) - 0.15, 0, 1);      // near: 0 when it is about to touch down
      if (yaw0 === null) yaw0 = st.yaw;
      if (perched !== was) {
        was = perched; const by = wrap(yaw0 - st.yaw); turnBy = wrap(turnBy + by); hy.x += by;      // (it may be set to face another way at once: its body swings round to that, and its head with it)
        if (perched) {
          landT = 0; todo = 0; flat.v = 2 + Math.min(2.5, (st.landHit || 0) * 0.35);
          // into snow: some of it mostly stays on its claws, sometimes on its beak. One time in two it shakes that off at once; otherwise it stays until it flies
          if (st.snow && !swim) { clings = Math.random() < 0.8; if (clings) { clawSnow = 1; beakSnow = Math.random() < 0.45 ? 1 : 0; shakeAt = Math.random() < 0.5 ? rand(0.9, 1.5) : -1; } }
        }
        else { airT = 0; ph = 0; amp = 1; beats = 0; rest = 0; long.x = -0.09; long.v = 3; tx.v -= 4; for (const w of p.wings) w.shut.v = -16; if (clings) drop(); }      // off: a crouch, a stretch, the wings snap open for a first strong stroke (and what snow it still carried falls)
      }
      if (hopped && !hop && feet) { landT = 0.05; flat.v = 2; } hopped = hop;
      yaw0 = st.yaw; turnBy *= Math.exp(-11 * dt); landT += dt; airT += dt;
      if (wk > 0) { walkPh += dt * (10 + 16 * wk); stride = wk; } gait += (+(wk > 0) - gait) * k(16, dt);      // (gait: its steps begin and end within a tenth of a second)
      rowPh += dt * (2.5 + 9 * (st.paddle || 0)); rowing += ((swim ? st.paddle || 0 : 0) - rowing) * k(swim ? 8 : 16, dt);
      fl += ((perched ? 0 : st.flare) - fl) * k(9, dt);
      slow += ((perched ? 0 : clamp((10 - st.speed) / 4, 0, 1)) - slow) * k(5, dt);

      // ---- the wingbeat: a burst of beats, then a rest, closed or (when it is fast, or sinking) spread ----
      const steady = st.power || fl > 0.25 || slow > 0.3 || st.speed < 9, quick = st.speed > 15.5 || (pitch < -0.1 && st.speed > 9.5), bend = Math.abs(turn) > 0.4;      // (it leans through a hard turn on open wings)
      if (dived && !dive && !perched) { rest = 1; sail = true; } dived = dive;      // out of a dive it sails
      if (perched || dive || steady) { rest = 0; if (steady) beats = 0; }
      else if (rest > 0) { rest -= dt; if (bend) sail = true; if (st.speed > 19) rest = Math.max(rest, 0.1); if (rest <= 0) { beats = 0; ph = -(rest + dt) * freq; burst = Math.round(quick ? rand(2, 3.4) : rand(3, 5.6)); } }
      const resting = rest > 0 || dive || (perched && !hop), sailing = !perched && rest > 0 && sail;
      amp += ((perched ? (hop ? 0.45 : 0) : resting ? 0 : st.power ? 1.05 : fl > 0.25 ? 0.62 : 0.8) - amp) * k(perched ? 14 : 8, dt); freq += ((st.power ? 6.4 : fl > 0.25 || hop ? 7.4 : 4.8) - freq) * k(9, dt);
      if (!resting) {
        const from = ph, mid = DOWN / 2; ph += dt * freq;
        if (((from < mid && ph >= mid) || ph >= 1 + mid) && !perched && amp * open > 0.4) this.downstroke = amp;      // (no wingbeat sound while diving, even as the wings fold in)
        if (ph >= 1) { ph %= 1; if (++beats >= burst && !steady && !perched) { sail = quick || bend || Math.random() < 0.3; rest = (quick ? rand(1.2, 2.4) : sail ? rand(0.6, 1) : rand(0.42, 0.6)) - ph / freq; ph = 0; } }
      } else if (perched ? landT > 0.2 : !dive || amp < 0.1) ph = 0;      // (into a dive the wings fold from where they are)
      const down = ph < DOWN, u = down ? ph / DOWN : (ph - DOWN) / (1 - DOWN), high = Math.cos(u * Math.PI) * (down ? 1 : -1), push = Math.sin(u * Math.PI), full = Math.min(1, amp * 1.15);      // high: 1 at the top of the beat, -1 at the bottom; push: how fast the wing moves
      load += ((perched || dive ? 0 : clamp((st.speed - 15) / 14, 0, 1)) - load) * k(5, dt);
      if ((gust -= dt) <= 0) { gust = rand(0.2, 0.7); gustTo = rand(-1, 1); } wob.to(sailing ? gustTo : 0, dt);

      // ---- singing, note by note ----
      if (st.sing && singT === 0 && perched) { flat.v -= 1.6; tx.v -= 4; }      // it draws itself up to sing
      sing += ((st.sing ? 1 : 0) - sing) * k(12, dt); singT = st.sing ? singT + dt : 0;
      let note = 0; if (st.sing) { const T = singT % SONG; for (let i = 0; i < NOTES.length; i++) { const N = NOTES[i]; if (T >= N[0] && T < N[1]) note = N[2] * smooth((T - N[0]) / 0.03) * smooth((N[1] - T) / 0.04) * (N[3] ? 0.75 + 0.25 * Math.sin((T - N[0]) * TAU * 7.7) : 1); } }

      // ---- standing: looking about, and small things to do. One at a time, and none while it moves or is asked something ----
      calm = feet && !hop && wk === 0 && landT > 0.9 && !st.sing ? calm + dt : 0;
      const free = calm > 0 && st.live && Math.abs(turnBy) < 0.1;
      if (wk > 0 || hop || !perched) todo = 99; while (todo < SETTLE.length && landT > SETTLE[todo][0]) SETTLE[todo++][1]();
      const busy = act !== '' && free && actT < ACTS[act]; let up = 0, jaw = 0, shake = 0, want = 0, lifted = act === 'preen' ? side : 0;
      if (act) { actT += dt; actW += ((busy ? 1 : 0) - actW) * k(busy ? 10 : free ? 7 : 20, dt); if (!busy && actW < 0.03) { act = ''; actW = 0; wait = rand(2, 5.5); hold = 0; } }
      else if (free && calm > 1.1 && (wait -= dt) <= 0) { const r = Math.random(); act = calm > 26 && r < 0.5 ? 'doze' : r < 0.34 ? 'back' : r < 0.6 ? 'preen' : r < 0.82 ? 'ruffle' : 'tilt'; actT = 0; side = either(); }
      if ((hold -= dt) <= 0 && !busy) {      // a quick turn of the head, held for a moment
        const r = Math.random(); hold = rand(0.4, 1.1) * (Math.random() < 0.3 ? 2.2 : 1); if (r > 0.6) blinkIn = Math.min(blinkIn, 0.03);
        lookY = r < 0.3 ? rand(-0.25, 0.25) : either() * rand(0.35, 1.2); lookX = rand(-0.2, 0.26); lookZ = Math.random() < 0.35 ? either() * rand(0.18, 0.4) : 0;
      }
      let gy = lookY, gx = lookX, gz = lookZ;
      if (!perched) { gy = -turn * 0.45 + (dive ? 0 : 0.2 * lookY); gx = root.rotation.x * (0.55 + 0.4 * stoop) + 0.04 * (1 - stoop) - 0.3 * sing; gz = turn * 0.15; }      // (in a dive its beak leads, in line with its body)
      else if (st.sing) { gy *= 0.35; gx = -0.36 - 0.12 * note; gz *= 0.5; up = 0.03; } else if (wk > 0 || hop || landT < 0.5) gy = gx = gz = 0;
      if (busy) {
        const T = actT;
        if (act === 'back') {      // it looks right round at whoever is flying it, blinks, and tilts its head
          const r = wrap(st.camYaw + Math.PI - st.yaw), to = Math.abs(r) > 2.6 ? side * 2.92 : r; gy = T < 0.16 ? to * 0.5 : to; gx = -0.3; gz = T > 1.25 && T < 2.4 ? 0.38 * side : 0; up = 0.085 * smooth(Math.abs(to) - 1);
          if ((T >= 0.7 && T - dt < 0.7) || (T >= 1 && T - dt < 1)) blinkT = 0;
        } else if (act === 'preen') {      // its beak in the feathers of a shoulder, then a little lower down
          const low = T > 1.35, bite = Math.sin(T * TAU * 6.5); gy = side * (T < 0.13 ? 1.1 : low ? 2.3 : 1.95); gx = (low ? 0.5 : 0.4) + 0.12 * bite; gz = side * 0.15; up = 0.075; jaw = 0.25 * Math.abs(bite); want = 0.4;
        } else if (act === 'ruffle') { shake = Math.sin(Math.PI * clamp(T / 0.95, 0, 1)); want = 1; gy = gx = gz = 0; }
        else if (act === 'tilt') { gy = side * 0.5; gx = -0.06; gz = side * (T < 0.95 ? 0.5 : -0.42); }
        else { gy = side * 0.25; gx = 0.3; gz = 0; up = -0.045; want = 0.75; }      // nodding off
      }
      // ---- the cold (a winter town) ----
      if (st.cold) {      // a shiver now and then: mostly while it stands or floats, seldom and slighter in flight
        if ((chill -= dt * (perched ? 1 : 0.35)) <= 0 && !busy && !st.sing) { chill = rand(5, 11); shiverT = 0; }
        shiverT += dt; shiver = shiverT < 0.85 ? Math.sin(Math.PI * shiverT / 0.85) ** 0.7 * (perched ? 1 : 0.4) : 0;
        if (shiver > 0) { shake = Math.max(shake, 0.5 * shiver); want = Math.max(want, 0.75 * shiver); up -= 0.014 * shiver; }
      } else shiver = 0;
      if (clings && perched && shakeAt >= 0 && landT > shakeAt && free) { shakeAt = -1; if (!act) { act = 'ruffle'; actT = actW = 0; } dropIn = 0.35; }      // (it shakes the snow off: the ruffle it knows, and the snow flies)
      if (dropIn > 0 && (dropIn -= dt) <= 0) drop();
      { const kq = k(clings ? 30 : 9, dt); for (const [list, to] of [[onBeak, clings ? beakSnow : 0], [onClaws, clings ? clawSnow : 0]]) for (const m of list) { const a = (m.userData.a = (m.userData.a || 0) + (to - (m.userData.a || 0)) * kq); m.visible = a > 0.02; if (m.visible) m.scale.set(m.userData.s[0] * a, m.userData.s[1] * a, m.userData.s[2] * a); } }
      if ((blinkIn -= dt) <= 0) { blinkT = 0; blinkIn = Math.random() < 0.2 ? 0.3 : rand(1.7, 5.2); } blinkT += dt;
      if (!feet) flickIn = Math.max(flickIn, 2); else if (landT > 1 && (flickIn -= dt) <= 0) { flickIn = Math.random() < 0.4 ? 0.28 : rand(2.6, 7); tx.v += rand(4, 7); }      // (it flicks its tail up)
      puff *= Math.exp(-3.5 * dt); fluff += ((perched ? Math.max(want * actW, puff * 0.7, sing * 0.2) : 0) - fluff) * k(perched ? 11 : 25, dt); p.fluff.value = fluff;
      p.shake.value = perched ? shake * 0.6 : smooth((st.speed - 17) / 15) * (0.6 + 0.4 * Math.sin(t * 9.7));

      // ---- the body ----
      const flap = perched ? 0 : amp * open * near, swing = (ph - DOWN / 2) * TAU, beat = -Math.cos(swing) * flap;      // each beat carries it up: lowest in the middle of the downstroke
      arc.to(perched || steady || dive || sailing ? 0 : rest > 0 ? -0.085 : 0.05, dt);
      // the ground it stands on, or close below it in the air, as seen from the bird: which way it faces (nl), and a point of it (gp)
      const low = feet || (!perched && st.gap < 1.5), back = feet && st.feet[2]; let steep = 0, fall = 0, gone = false; qi.copy(root.quaternion).invert();
      if (feet) {
        nl.copy(st.feet[0].n).add(st.feet[1].n); if (nl.y < 0.6) nl.copy(UP); nl.normalize(); gp.copy(st.feet[0].p).add(st.feet[1].p).multiplyScalar(0.5);
        steep = Math.acos(Math.min(1, nl.y));
        gone = !!back && steep > 0.3 && back.n.y === 1 && (landT < 0.2 ? back.p.y > gp.y : Math.abs(root.position.y - back.p.y - 0.335 * SC) < 1e-4);      // (where flight.js finds nothing it says flat ground, as high as the bird stands: behind it on a steep slope that is only air)
        fall = gone ? 0 : back ? Math.atan2(back.p.y - gp.y, 0.62 * SC) : 9; gp.sub(root.position);      // (fall: how much higher the ground is behind it: on a ridge it is not, though it faces down)
      } else if (low) { nl.copy(UP); gp.set(0, -0.335 * SC - st.gap, 0); }
      if (low) { nl.applyQuaternion(qi); gp.applyQuaternion(qi).divideScalar(SC); }
      // touchdown: a short give in the legs, quick down and gentle back up, as deep as the landing was hard (on a steep roof there is no room for it)
      const gu = landT / 0.2, give = perched && !swim && gu < 1 ? -clamp(0.02 + (st.landHit || 0) * 0.012, 0.02, 0.05) * (gu < 0.3 ? Math.sin((gu / 0.3) * Math.PI / 2) : 0.5 + 0.5 * Math.cos(((gu - 0.3) / 0.7) * Math.PI)) * Math.max(0, 1 - 2 * steep) : 0;
      const step = Math.sin(walkPh) * gait, hush = Math.sin(t * TAU * 13.5) * shake;
      snowIn += ((feet && st.snow ? 0.036 : 0) - snowIn) * k(feet && landT < 0.4 ? 14 : 8, dt);      // in snow it does not stand on top as on stone: its feet go in, and its body comes down with them
      tilt.position.y = (arc.x * near + beat * 0.036 + give + (swim ? Math.sin(t * 2.4) * 0.02 - 0.03 : 0) + Math.abs(step) * 0.018 + (perched ? note * 0.012 : 0)) * SC - snowIn + Math.sin(t * TAU * 11) * 0.0035 * shiver;
      // on a slope it stands along with it, half upright
      const came = landT < 0.3 ? 30 : 0; slope.to(feet ? clamp(Math.atan2(-nl.z, nl.y), -clamp(fall, 0, 0.75), 0.75) : 0, dt, came || 10);
      nose.to(perched ? (swim ? -0.2 : STAND - (slope.x > 0 ? 0.8 : 0.3) * slope.x) - 0.08 * sing + 0.12 * wk : -0.1 - (0.72 * fl + 0.25 * slow) * lerp(0.6, 1, near), dt, came || 11);
      // Gliding down, it tips over a moment later than its path does, and not as far: whoever follows it sees its back, not its underside.
      // A dive is another thing: there its whole body points the way it falls, beak first (stoop: how much of a dive this is, in and out
      // within a quarter of a second, with no jump: the path itself turns over more slowly than that)
      stoop += ((dive ? 1 : 0) - stoop) * k(dive ? 9 : 7, dt);
      const sink = Math.max(0, -pitch), part = lerp(0.45, 1, smooth(stoop)); dip += (part * sink - dip) * k(lerp(6, 14, stoop), dt);
      let X = nose.x * (1 - smooth(stoop)) + Math.min(lerp(0.55, 1, smooth(stoop)) * sink, dip) - sink - Math.sin(swing) * flap * 0.055 + Math.sin(walkPh * 2) * 0.03 * gait, more = 0;
      if (feet) {      // facing up a steep roof, it rears up as far as its breast and its beak need to be clear of it (facing down, it bows for its rump)
        const D = (tilt.position.y / SC - gp.y) * nl.y - gp.z * nl.z - 0.03, c = Math.cos(root.rotation.x), s = Math.sin(root.rotation.x);
        more = Math.min(0, clearing(X, -0.18, 0.24, D + 0.02, nl.y, nl.z), clearing(X, p.HEAD.y, p.HEAD.z, D + (REACH * s - 0.017 * c) * nl.y + (REACH * c + 0.017 * s) * nl.z, nl.y, nl.z)) || Math.max(0, clearing(X, -0.16, -0.17, D + 0.02, nl.y, nl.z));
      }
      rear += (clamp(more, -0.8, 0.5) - rear) * k(35, dt); X += rear;
      tilt.rotation.set(X, turnBy + step * 0.06, wob.x * 0.05 - step * 0.07 + hush * 0.1);
      dart += ((dive ? 1 : 0) - dart) * k(6, dt);      // a dive presses its feathers flat: slimmer, and a little longer
      const L = long.to(0, dt), Q = flat.to(0, dt); body.scale.set(SC * (1 - 0.4 * L + 0.4 * Q), SC * (1 - 0.5 * L - Q), SC * (1 + L + 0.3 * Q + 0.05 * dart));
      // its breath: quick after a flight, slower as it rests
      heat += ((perched ? 0 : 1) - heat) * k(0.5, dt); breath += dt * lerp(act === 'doze' ? 0.45 : 0.8, 2.6, heat); const air = perched ? Math.sin(breath * TAU) * (0.016 + 0.012 * heat) : 0;
      p.chest.scale.set(1 + air + 0.05 * fluff + 0.02 * note - 0.13 * dart, 1 + air * 0.8 + 0.04 * fluff + 0.02 * note - 0.07 * dart, 1 + air * 0.3); p.rump.scale.set(1 - 0.13 * dart, 1 - 0.07 * dart, 1);
      p.rump.rotation.set(-0.02 * beat, 0, step * 0.05);

      // ---- the wings ----
      let shut = 0;
      for (let i = 0; i < 2; i++) {
        const w = p.wings[i], s = w.s, o = w.o, late = s > 0 ? 0.08 : 0, inner = Math.max(0, -s * turn), pad = rowing, row = rowPh + (s > 0 ? 0 : Math.PI);
        if (!perched) w.clear = (s > 0 ? st.clearL : st.clearR) ?? 1; else if (landT > 0.5) w.clear = 1;      // (just landed beside a wall, that wing stays in)
        const wall = 1 - w.clear; w.tuck += (wall + (1 - wall) * Math.min(0.1, wall) - w.tuck) * k(14, dt);
        const goal = swim ? 1 - 0.5 * pad : hop ? 0.4 : perched ? (landT < 0.14 + late ? 0.42 : 1 - (act === 'ruffle' ? 0.16 : lifted === s ? 0.14 : 0) * actW - 0.05 * sing) : dive ? 0.97 : rest > 0 && !sail ? 0.96 : 0;
        w.shut.to(goal, dt, perched ? 21 : airT < 0.3 ? 25 : goal > 0.5 ? 14 : 10, perched ? 0.62 : goal > 0.5 ? 0.9 : 0.58); shut += w.shut.x / 2;
        const past = Math.max(0, -w.shut.x), last = perched && !swim ? smooth(landT / 0.05) * (1 - smooth((landT - 0.1) / 0.22)) : 0;      // past: opened out, it swings a little too high; last: thrown up once more on landing
        o.fold = clamp(Math.max(w.shut.x, w.tuck) + (0.05 * Math.sin(t * TAU * 12 + s) * shake) - (perched ? 0.03 * note * Math.sin(t * TAU * 16) : 0), 0, 1);
        o.flap = 0.14 + 0.85 * amp * high + 0.22 * load + 0.3 * past + s * wob.x * 0.07 + 0.1 * inner + 0.15 * fl + 0.55 * last + (lifted === s ? 0.2 * actW : 0);
        o.sweep = 0.03 - 0.17 * amp * high - 0.32 * load; o.pitch = 0.16 + (down ? -0.28 : 0.4) * amp * push + 0.12 * fl + s * wob.x * 0.09;
        o.flex = clamp((down ? 0 : 0.85 * full * push) + 0.3 * inner + 0.22 * load + 0.14 * Math.max(0, s * wob.x), 0, 1); o.arc = 0.08 + (down ? 0.14 : -0.3) * amp * push + 0.12 * load;
        o.twist = down ? 0 : 0.8 * full * push; o.bend = 0.1 + (down ? 0.45 : -0.2) * amp * push + 0.4 * load + 0.5 * past;
        if (pad > 0.01) { o.sweep += Math.sin(row) * 0.5 * pad; o.flap += (-0.4 + Math.cos(row) * 0.26) * pad; }      // the wings row a little while it paddles
        poseWing(w); p.fold.setComponent(i, smooth((o.fold - 0.5) / 0.5));
      }
      open = clamp(1 - shut, 0, 1);

      // ---- the tail: fanned and lowered to brake, turned with the turns, held clear of the ground it stands on ----
      let must = -9;      // (the least it has to be raised: how far up the ground goes behind it)
      if (back && !gone) { nl.copy(back.n); if (nl.y < 0.3) nl.copy(UP); nl.applyQuaternion(qi); gp.copy(back.p).sub(root.position).applyQuaternion(qi).divideScalar(SC); }      // (from here on: the ground under its tail)
      if (low) {
        const cx = Math.cos(X), si = Math.sin(X), h = -gp.x * nl.x + (TAIL.y * cx - TAIL.z * si + tilt.position.y / SC - gp.y) * nl.y + (TAIL.y * si + TAIL.z * cx - gp.z) * nl.z - Math.abs(nl.x) * 0.12;      // how high the root of the tail is over the ground
        must = Math.atan2(nl.z, nl.y) + Math.asin(clamp((0.06 - h) / ((TAIL.long + 0.01) * Math.hypot(nl.y, nl.z)), -1, 1));
      }
      cocked = !!feet && must > (cocked ? 0.04 : 0.14);      // facing down a roof it holds it right up, like a wren
      fan.to(swim ? 0.25 : perched ? 0.5 * (1 - smooth(landT / 0.5)) + 0.013 * Math.abs(tx.v) + 0.1 * sing + (cocked ? 0.08 : 0) : dive ? 0 : clamp(Math.max(fl, Math.abs(turn) * 0.85, slow * 0.5, st.power ? 0.3 : sailing ? 0.3 : 0.12), 0, 1), dt);
      tx.to(perched ? (swim ? 0.12 : cocked ? 1.1 - X : COCK + 0.1 * wk - 0.16 * sing) - 0.12 * note : (dive ? 0.02 : -0.2) + fl * lerp(0.75, -0.25, near) + Math.sin(swing) * flap * 0.08, dt);
      tz.to(perched ? step * 0.12 : -turn * 0.5 - wob.x * 0.2, dt);
      const raised = Math.max(tx.x, must - X), tail = tailAt = perched ? tailAt + clamp(raised - tailAt, -7 * dt, 7 * dt) : raised;      // (over a ledge the ground behind it changes at once, its tail does not)
      p.tail.rotation.set(tail, perched ? 0 : turn * 0.12, tz.x + hush * 0.2);
      for (let i = 0; i < p.tailFeathers.length; i++) { const f = p.tailFeathers[i]; f.b.rotation.set(0, -f.j * (0.035 + fan.x * 0.2), -f.j * 0.07); }

      // ---- the head: it stays level and still whatever the body does, looks into the turns, and about ----
      const pace = act === 'doze' ? 0.12 : !perched ? 0.45 : busy && act === 'back' ? 0.62 : 1, nod = Math.sin(walkPh * 2 + 0.6) * gait;
      hy.to(gy, dt, 30 * pace); hx.to(gx, dt, 26 * pace); hz.to(gz, dt, 24 * pace); hup.to(up, dt);
      const Y = hy.x + hush * 0.22, sy = Math.sin(Y);
      p.head.quaternion.setFromEuler(e.set(root.rotation.x, 0, root.rotation.z, 'YXZ')).multiply(tilt.quaternion).invert().multiply(q2.setFromEuler(e.set(hx.x + 0.05 * nod, Y, hz.x + hush * 0.12, 'YXZ')));
      const over = lifted * actW * 0.05; p.head.position.set(-0.036 * sy + over * 1.6, p.HEAD.y + hup.x - beat * 0.03 - give * 0.5 - 0.012 * fluff + 0.012 * note, p.HEAD.z - 0.028 * Math.abs(sy) - (dive ? 0.02 : 0) + 0.03 * nod - Math.abs(over)); p.neck.position.copy(p.head.position);      // (turned aside, it draws its beak in a little)
      p.jaw.rotation.x = sing * (0.08 + 0.66 * note) + jaw * actW; p.throat.scale.setScalar(1 + sing * (0.1 + 0.22 * note));
      const blink = blinkT < 0.07 ? blinkT / 0.07 : blinkT < 0.1 ? 1 : Math.max(0, 1 - (blinkT - 0.1) / 0.1), lid = Math.max(blink, 0.56 * sing, act === 'ruffle' ? 0.8 * actW * shake : act === 'doze' ? smooth(actT / 1.6) * actW : act === 'preen' ? 0.35 * actW : 0);
      for (let i = 0; i < 2; i++) p.eyes[i].scale.set(1, Math.max(0.02, lid), Math.min(1, lid * 5 + 0.05));

      // ---- the feet: when standing, each leg reaches from its hip to the spot on the ground under it and the
      // toes lie flat on that surface, whatever its slope ----
      if (feet) body.getWorldQuaternion(qb);
      const tucked = smooth((airT - 0.09) / 0.22) * (1 - fl) * (hop ? 0.7 : near);      // (they reach out again before it touches down)
      for (let i = 0; i < 2; i++) {
        const l = p.legs[i]; let len, curl = 0;
        if (feet) {
          const ft = st.feet[i];
          v.copy(ft.p).addScaledVector(ft.n, 0.013 * SC); v.y -= snowIn;
          if (gait > 0.01) { const P = walkPh + i * Math.PI, far = Math.sin(P) * (0.05 + 0.08 * stride) * SC * gait, high = Math.max(0, Math.cos(P)) * gait; v.x += Math.sin(st.yaw) * far; v.z += Math.cos(st.yaw) * far; v.y += high * (0.035 + 0.04 * stride) * SC; curl = high * 0.5; }     // stepping
          body.worldToLocal(v).sub(l.hip.position);
          len = clamp(v.length(), 0.03, 0.36);
          // just landed: the legs swing down onto the spot over a moment, instead of being set there at once
          const settle = landT < 0.3 ? k(22, dt) : 1;
          n.copy(ft.n).applyQuaternion(q1.copy(qb).invert()); const deep = v.dot(n);      // (never through the ground on the way)
          q2.setFromUnitVectors(DOWNV, v.normalize()); l.hip.quaternion.slerp(q2, settle); l.len = Math.min(l.len + (len - l.len) * settle, deep / Math.min(-0.1, fw.copy(DOWNV).applyQuaternion(l.hip.quaternion).dot(n)));
          n.copy(ft.n); fw.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)).addScaledVector(n, -Math.sin(st.yaw) * n.x - Math.cos(st.yaw) * n.z).normalize();
          sx.crossVectors(n, fw); basis.makeBasis(sx, n, fw);
          l.foot.quaternion.copy(q.copy(qb).multiply(l.hip.quaternion).invert()).multiply(q.setFromRotationMatrix(basis));
        } else {
          const off = airT < 0.4; len = swim ? 0.04 : lerp(off ? 0.26 : 0.2, 0.05, tucked); curl = swim ? 0.3 : Math.max(0, 1.3 * tucked - 0.4);      // tucked back, reaching forward to land; just off, still stretched towards the ground
          l.hip.quaternion.slerp(q2.setFromEuler(e.set(swim ? 1.2 + Math.sin(rowPh + i * 3.1) * 0.5 * Math.min(1, (st.paddle || 0) * 3) : lerp(off ? 0.45 : -0.5, 1.3, tucked), 0, 0)), k(swim ? 30 : 16, dt));
          l.foot.quaternion.slerp(q.identity(), k(10, dt)); l.len += (len - l.len) * k(14, dt);
        }
        l.toes.rotation.x += (curl - l.toes.rotation.x) * k(feet && landT < 0.3 ? 45 : 18, dt); l.heel.rotation.x = -l.toes.rotation.x;
        l.shin.scale.y = l.len; l.foot.position.set(0, -l.len, 0);
      }
    },
  };
}
