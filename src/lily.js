// The golden lily that starts the finale: three petals, a band and three curling tails, painted and inked by the same hand as
// the bird (so it follows every art style), in a wash of gold, with sparkles climbing round it. Flown through, it bursts.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { washMat, paintGeo, addHull, inkMaterial } from './paper.js';
import { GOLD } from './brushes.js';
import { seenFrom } from './orbs.js';
import { DROP, STAR } from './specks.js';

const SIZE = 2.3, STARS = 9;
const pale = new THREE.Color(GOLD.pale), light = new THREE.Color(GOLD.light), gold = new THREE.Color(GOLD.gold), deep = new THREE.Color(GOLD.deep);

// its parts, one side drawn and the other mirrored: [outline, colour, colour in the blotches, thickness, how far forward]
function shapes() {
  const path = (fn, s = 1) => { const p = new THREE.Shape(); fn({ m: (x, y) => p.moveTo(x * s, y), l: (x, y) => p.lineTo(x * s, y), q: (a, b, x, y) => p.quadraticCurveTo(a * s, b, x * s, y), c: (a, b, c, d, x, y) => p.bezierCurveTo(a * s, b, c * s, d, x * s, y) }); return p; };
  const middle = path((p) => { p.m(0, 1.72); p.c(0.18, 1.3, 0.5, 1.02, 0.46, 0.62); p.c(0.43, 0.3, 0.2, 0.12, 0.15, -0.16); p.l(-0.15, -0.16); p.c(-0.2, 0.12, -0.43, 0.3, -0.46, 0.62); p.c(-0.5, 1.02, -0.18, 1.3, 0, 1.72); });
  const side = (s) => path((p) => { p.m(0.1, -0.16); p.c(0.22, 0.3, 0.42, 1.12, 0.94, 1.1); p.c(1.36, 1.08, 1.42, 0.5, 1.08, 0.22); p.c(1.16, 0.46, 1.08, 0.66, 0.9, 0.64); p.c(0.62, 0.6, 0.5, 0.2, 0.46, -0.16); p.l(0.1, -0.16); }, s);
  const tail = path((p) => { p.m(-0.15, -0.3); p.c(-0.2, -0.62, -0.26, -0.8, 0, -1.34); p.c(0.26, -0.8, 0.2, -0.62, 0.15, -0.3); p.l(-0.15, -0.3); });
  const curl = (s) => path((p) => { p.m(0.12, -0.3); p.c(0.2, -0.62, 0.36, -0.98, 0.74, -0.98); p.c(1.0, -0.98, 1.06, -0.66, 0.84, -0.58); p.c(0.86, -0.72, 0.7, -0.78, 0.6, -0.68); p.c(0.5, -0.58, 0.46, -0.44, 0.44, -0.3); p.l(0.12, -0.3); }, s);
  const band = path((p) => { p.m(-0.56, -0.13); p.q(0, -0.07, 0.56, -0.13); p.q(0.62, -0.23, 0.56, -0.33); p.q(0, -0.39, -0.56, -0.33); p.q(-0.62, -0.23, -0.56, -0.13); });
  return [[middle, GOLD.gold, GOLD.light, 0.16, 0], [side(1), GOLD.gold, GOLD.deep, 0.1, 0], [side(-1), GOLD.gold, GOLD.deep, 0.1, 0], [tail, GOLD.gold, GOLD.deep, 0.1, 0], [curl(1), GOLD.gold, GOLD.deep, 0.07, 0], [curl(-1), GOLD.gold, GOLD.deep, 0.07, 0], [band, GOLD.light, GOLD.pale, 0.24, 0]];
}

export function createLily(root, { camera, flight, specks, beads, calm }) {
  const group = new THREE.Group(), body = new THREE.Group(), geos = [], ink = []; group.visible = false; group.add(body); root.add(group);
  for (const [shape, col, bleed, deepness] of shapes()) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: deepness, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 2, curveSegments: 9 }).translate(0, 0, -deepness / 2); g.deleteAttribute('uv');
    geos.push(paintGeo(g, { col, bleed, radius: 1e6, dur: 1, hatch: 0.8 }));
  }
  // the veins of the petals, on both faces
  for (const z of [-1, 1]) for (const [pts, d] of [[[[0, 1.3], [0.02, 0.9], [0, 0.45], [0, 0.05]], 0.16], [[[0.14, 0.98], [0.18, 0.72], [0.14, 0.42]], 0.16], [[[-0.15, 0.95], [-0.18, 0.7], [-0.13, 0.44]], 0.16], ...[1, -1].map((s) => [[[0.32, 0.12], [0.5, 0.62], [0.78, 0.88], [1.08, 0.84]].map(([x, y]) => [x * s, y]), 0.1]), [[[0, -0.5], [0.01, -0.75], [0, -1.02]], 0.1]])
    { const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(12), h = z * (d / 2 + 0.078); for (let i = 0; i < 12; i++) ink.push(c[i].x, c[i].y, h, c[i + 1].x, c[i + 1].y, h); }
  const mesh = new THREE.Mesh(mergeGeometries(geos), washMat('bird', { vivid: 0.7 })); addHull(mesh, 2.4);
  const line = new LineSegments2(new LineSegmentsGeometry().setPositions(ink), inkMaterial); line.frustumCulled = false; body.add(mesh, line);
  let grow = 0, out = -1, spin = 0; const seat = { p: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50, near: 0, far: 0 }, v = new THREE.Vector3();      // seat: where the camera was when the bird touched it

  return {
    group, watch,
    // px: how much of the world one pixel covers, a metre away; gone: the bird has flown through it
    update(dt, time, px, gone) {
      if (!group.visible) { grow = 0; out = -1; return; }
      const p = group.position, c = camera.position, D = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z), big = seenFrom((D * px) / 0.00134, 45, 0.7), still = calm.matches;
      if (!gone) { seat.p.copy(c); camera.getWorldDirection(seat.look).multiplyScalar(D).add(c); seat.fov = camera.fov; seat.far = 0; }
      if (gone && out < 0) { out = 0; burst(p, Math.max(D, still ? 0 : 11) * px * Math.pow(Math.min(1.4, innerHeight / 860), 0.6), big, still); } if (out >= 0) { out += dt / 0.28; const u = out * 0.5; if (u < 1 && !still) beads.add(p.x, p.y, p.z, SIZE * big * (0.7 + 0.5 * u), D, 0.61, -1.4, Math.max(0.01, u), 0, 1 - u * u, 1, 0); }      // (its light runs out in a ring)
      grow = Math.min(1, grow + dt * 1.1); const g = grow - 1, k = SIZE * big * (still ? 1 : 1 + 2.4 * g * g * g + 1.4 * g * g) * (out < 0 ? 1 : Math.max(0, out < 0.35 ? 1 + out * 0.5 : (1.175 * (1 - out)) / 0.65));
      body.scale.setScalar(Math.max(1e-4, k)); const face = Math.atan2(c.x - p.x, c.z - p.z), near = Math.min(1, Math.max(0, (28 - D) / 14));      // (it turns slowly, and shows its face to a bird that is about to fly through it)
      spin = still ? face : spin + (1 - near) * 0.8 * dt + Math.atan(Math.tan(face - spin)) * (1 - Math.exp(-4.5 * near * dt)); body.rotation.y = spin; if (out >= 1) return;
      if (out < 0) beads.add(p.x, p.y + 0.1 * k, p.z, k * 0.66, D, 0.61, -1.4, 0, still ? 0 : (time / 3.4) % 1, grow, 0, 0);
      for (let i = 0; i < STARS; i++) {      // round and up, one behind the other
        const u = ((still ? 0 : time / 8) + i / STARS) % 1, w = i * 2.4 + u * 7.5, r = (1.55 - 0.75 * u * u) * k, s = specks.add(STAR, p.x + Math.cos(w) * r, p.y + (-1.35 + 3.25 * u) * k, p.z + Math.sin(w) * r, 0, 0, 0, (0.13 + 0.05 * (i % 3)) * k * Math.sin(Math.PI * u) * (still ? 1 : 0.85 + 0.15 * Math.sin(time * 5 + i * 2)), 1, i % 2 ? light : pale, 1);
        if (s < 0) break; specks.s.once[s] = 1;
      }
    },
  };
  // the finale's first second: the camera stays on the side the bird came from, backs off a little and watches it burst
  function watch(t) {
    const p = group.position; v.subVectors(seat.p, p); if (!seat.far) { seat.near = v.length(); v.divideScalar(seat.near); const back = calm.matches ? 0 : Math.max(0, 11 - seat.near), h = back && flight.cast(seat.p, v, back + 1); seat.far = seat.near + (h ? Math.max(0, h.distance - 1) : back); } else v.divideScalar(v.length());
    const e = 1 - (1 - Math.min(1, t)) ** 3; camera.position.copy(p).addScaledVector(v, seat.near + (seat.far - seat.near) * e); camera.lookAt(v.lerpVectors(seat.look, p, Math.min(1, e * 1.2)));
    if (camera.fov !== seat.fov) { camera.fov = seat.fov; camera.updateProjectionMatrix(); }
  }
  // it flies apart into drops and sparkles of gold, to all sides of the picture
  function burst(p, m, big, still) {
    const s = specks.s, n = still ? 10 : 76, k = SIZE * big, e = camera.matrixWorld.elements;
    for (let i = 0; i < n; i++) {
      const a = (i + Math.random()) * 2.4, r = 0.2 + 0.75 * Math.random(), ca = Math.cos(a), sa = Math.sin(a), dx = e[0] * ca + e[4] * sa, dy = e[1] * ca + e[5] * sa, dz = e[2] * ca + e[6] * sa, to = (Math.random() - 0.5) * 0.9, v = (2.1 + 3.4 * Math.random()) * k, star = i % 4 === 0;
      const q = specks.add(star ? STAR : DROP, p.x + dx * r * k, p.y + (dy * r * 1.25 + 0.15) * k, p.z + dz * r * k, (dx + e[8] * to) * v, (dy + e[9] * to) * v + 0.5 * k, (dz + e[10] * to) * v, star ? (12 + 12 * Math.random()) * m : (5 + 9 * Math.random() * Math.random()) * m, 0.9 + 0.8 * Math.random(), star ? pale : [gold, light, gold, deep][i % 4], 1);
      if (q < 0) return; s.drag[q] = 2.5; s.fall[q] = star ? 0.7 * k : 2.6 * k; s.pace[q] = 1.6 * k; s.tall[q] = 0.5;
    }
  }
}
