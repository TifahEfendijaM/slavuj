// The animals that a town draws itself (the bear by the forest, the trout in the river, the bees at the hive), next to those of src/beasts.js, which live.
//   beast(kind, o)   one animal at rest as a single shape in its own colours: A(beast('bear'), x, y, z, { tag, hull: true }, ry, 0, 0, s) for one that
//                    stands still; for one that glides or flies about, or turns its head: moving, jointed, winging, butterfly at the end of this file
// Every animal faces +z and stands on y = 0 (one that floats: the water is at y = 0; one that flies or swims: its middle is). Sizes are in metres, and
// true to life for the large ones; the small ones are drawn larger, or nobody would see them. o: { fly: true, ... } as told at each one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './maps/small.js';
import { addHull, paintGeo, washMat, Builder } from './paper.js';
import { BEASTS, INK, BALL, BEAD, CONE, DOME, GLINT, part, skin, two, eye, thorn, legs, feet, folded, wing, grazer } from './beasts.js';

const PI = Math.PI, UP = new THREE.Vector3(0, 1, 0), side = (s) => (s > 0 ? 1 : 0), WHITE = '#fffdf4';
// something flat that lies on a dome (half axes a, h, b; its foot at y), turned the way the dome is there: the plates of a turtle, spots
const onDome = (a, h, b, y) => (x, z, w, d, col, bleed) => {
  const top = h * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (z / b) ** 2)), v = new THREE.Vector3(x / a ** 2, top / h ** 2, z / b ** 2).normalize();
  return { geo: BEAD, col, bleed, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y + top, z), new THREE.Quaternion().setFromUnitVectors(UP, v), new THREE.Vector3(w, 0.014, d)) };
};
// eyes with a coloured ring: a bird of prey's, a frog's
const ringed = (x, y, z, r, col, pupil = 0.55) => two((s) => [part(BEAD, col, s * x, y, z, r), part(BEAD, INK, s * (x + r * 0.42), y, z + r * 0.5, r * pupil), part(GLINT, WHITE, s * (x + r * 0.5) + r * 0.2, y + r * 0.42, z + r * 0.9, r * 0.24)]);
// a bird's foot that holds on: three thick toes in front, one behind, each with its claw
const talons = (x, y, z, col, r = 0.02, toe = 0.07) => two((s) => [-0.5, 0, 0.5, PI].map((a) => { const e = [s * x + Math.sin(a) * toe, r * 0.7, z + Math.cos(a) * toe]; return [skin([[s * x, r, z, r], [e[0], e[1], e[2], r * 0.75]], col, { n: 5, m: 1 }), thorn(e, [s * x + Math.sin(a) * toe * 1.55, 0, z + Math.cos(a) * toe * 1.5], r * 0.6, INK)]; }));

// what beats its wings in a town: o.only: 'body' is the animal without them, 'left' or 'right' one wing alone, its root at 0 (a group turns it: its
// rotation.z). at: where the roots are on the whole animal, and how the wings are held there
const moved = (m, ...parts) => parts.flat(9).map((q) => ({ ...q, m: q.m ? m.clone().multiply(q.m) : m }));
const winged = (o, [x, y, z, up], rest, one) => (o.at = [o.only === 'left' ? -x : x, y, z], o.only === 'body' ? rest : o.only ? one(o.only === 'right' ? 1 : -1) : [rest, two((s) => moved(new THREE.Matrix4().makeRotationZ(s * up).setPosition(s * x, y, z), one(s)))]);

const MORE = {
  // ---- the forest ----
  bear({ body, grp, weld }) {
    const C = '#6d4629', D = '#442a18', M = '#b48a5e', hd = grp(body, 0, 1.0, 0.96);
    weld(body, skin([[0, 0.76, -0.84, 0.24], [0, 0.86, -0.56, 0.41], [0, 0.85, -0.08, 0.41], [0, 0.96, 0.4, 0.42], [0, 0.98, 0.72, 0.31]], (u, v) => (-v.y > 0.4 ? D : C), { n: 12, wide: 0.86 }), part(BEAD, C, 0, 0.92, -1.08, 0.08, undefined, D));
    weld(hd, skin([[0, -0.03, -0.12, 0.25], [0, 0.03, 0.04, 0.265], [0, -0.03, 0.23, 0.17], [0, -0.075, 0.4, 0.11]], (u, v) => (u > 0.7 ? M : C), { n: 12, wide: 1.05 }), part(BEAD, INK, 0, -0.03, 0.5, [0.06, 0.042, 0.04]), skin([[-0.06, -0.12, 0.47, 0.007], [0, -0.095, 0.51, 0.007], [0.06, -0.12, 0.47, 0.007]], INK, { n: 4, m: 1 }), eye(0.135, 0.085, 0.215, 0.031),
      two((s) => [part(BALL, C, s * 0.19, 0.225, -0.03, [0.092, 0.095, 0.05], undefined, D), part(BALL, M, s * 0.19, 0.22, 0.005, [0.055, 0.058, 0.03])]));
    legs({ body, grp, weld }, { x: 0.23, y: 0.66, front: 0.48, back: 0.56, r: 0.145, foot: 0.13, toe: 0.55, col: C, low: D, sock: 0.6, thigh: 1.55 });
    weld(body, two((s) => [0.48, -0.56].map((z) => [-0.07, 0, 0.07].map((x) => thorn([s * 0.23 + x, 0.05, z + 0.15], [s * 0.23 + x, 0.015, z + 0.23], 0.017, '#d8cbb4')))));
    return { hd };
  },
  lynx({ body, grp, weld }) {
    const C = '#cb965a', D = '#6b4a2c', W = '#f4ead8', hd = grp(body, 0, 0.82, 0.5), spot = (s, y, z, w = 0.034) => part(BEAD, D, s * 0.168 * Math.sqrt(1 - ((y - 0.58) / 0.21) ** 2), y, z, [0.014, 0.024, w]);
    weld(body, skin([[0, 0.56, -0.44, 0.12], [0, 0.59, -0.27, 0.195], [0, 0.57, 0, 0.175], [0, 0.59, 0.25, 0.2], [0, 0.7, 0.42, 0.145]], (u, v) => (-v.y > 0.5 || (u > 0.75 && v.z > 0.4) ? W : C), { n: 11, wide: 0.86 }),
      two((s) => [[0.66, -0.3], [0.6, -0.18], [0.68, -0.1], [0.58, -0.02], [0.67, 0.06], [0.6, 0.16], [0.7, 0.2], [0.52, -0.28], [0.51, 0.08]].map(([y, z]) => spot(s, y, z))));
    weld(hd, skin([[0, -0.05, -0.1, 0.12], [0, 0.01, -0.01, 0.155], [0, -0.005, 0.08, 0.13], [0, -0.035, 0.145, 0.07]], (u, v) => (-v.y > 0.3 || u > 0.93 ? W : C), { n: 12, wide: 1.08 }),
      two((s) => [part(CONE, W, s * 0.135, -0.1, 0.02, [0.055, 0.17, 0.045], [PI, 0, -s * 0.5], C), part(CONE, D, s * 0.158, -0.075, 0.012, [0.02, 0.17, 0.05], [PI, 0, -s * 0.62]), part(CONE, C, s * 0.105, 0.18, -0.02, [0.058, 0.17, 0.036], [-0.1, 0, -s * 0.22], D), part(CONE, W, s * 0.105, 0.165, 0.0, [0.036, 0.11, 0.028], [-0.1, 0, -s * 0.22]), thorn([s * 0.122, 0.24, -0.028], [s * 0.143, 0.35, -0.042], 0.015, INK), part(BEAD, W, s * 0.034, -0.05, 0.19, [0.046, 0.034, 0.034])]),
      part(BEAD, '#b5695c', 0, -0.022, 0.222, [0.022, 0.016, 0.014]), ringed(0.07, 0.035, 0.125, 0.026, '#d9b23c'));
    weld(body, skin([[0, 0.6, -0.5, 0.048], [0, 0.57, -0.62, 0.05], [0, 0.5, -0.7, 0.045]], (u) => (u > 0.5 ? INK : C), { n: 8 }));
    legs({ body, grp, weld }, { x: 0.1, y: 0.52, front: 0.29, back: 0.33, r: 0.07, foot: 0.064, toe: 0.85, col: C, low: W, sock: 0.78, thigh: 2 });
    return { hd };
  },
  badger({ body, grp, weld }) {
    const G = '#94969b', K = '#2d2c30', W = '#f6f3ea', hd = grp(body, 0, 0.28, 0.42);
    weld(body, skin([[0, 0.22, -0.38, 0.08], [0, 0.26, -0.22, 0.175], [0, 0.26, 0.04, 0.18], [0, 0.26, 0.26, 0.145], [0, 0.28, 0.37, 0.1]], (u, v) => (-v.y > 0.25 ? K : v.y > 0.75 ? '#7b7d83' : G), { n: 12, wide: 1.05, high: 0.9 }), skin([[0, 0.26, -0.4, 0.045], [0, 0.24, -0.52, 0.055], [0, 0.2, -0.62, 0.02]], '#dcd8cd', { n: 7 }));
    weld(hd, skin([[0, -0.01, -0.07, 0.105], [0, 0.015, 0.02, 0.105], [0, -0.01, 0.13, 0.062], [0, -0.03, 0.23, 0.034]], (u, v) => (-v.y > 0.55 ? K : v.y > -0.1 && Math.abs(v.x) > 0.3 && Math.abs(v.x) < 0.93 && u < 0.86 ? K : W), { n: 14, m: 4 }), part(BEAD, INK, 0, -0.022, 0.268, [0.027, 0.022, 0.02]), eye(0.062, 0.05, 0.085, 0.014, '#0c0b0d'),
      two((s) => [part(BALL, K, s * 0.088, 0.088, -0.05, [0.034, 0.034, 0.018]), part(BEAD, W, s * 0.092, 0.108, -0.045, [0.026, 0.016, 0.014])]));
    legs({ body, grp, weld }, { x: 0.115, y: 0.21, front: 0.23, back: 0.22, r: 0.06, foot: 0.045, toe: 1.1, col: K, thigh: 1.4 });
    weld(body, two((s) => [-0.02, 0, 0.02].map((x) => thorn([s * 0.115 + x, 0.025, 0.3], [s * 0.115 + x, 0.004, 0.36], 0.008, '#d8cbb4'))));
    return { hd };
  },
  // on its haunches, gnawing a stick; its flat tail lies behind it
  beaver({ body, grp, weld }) {
    const C = '#7d5030', D = '#4c2f1c', T = '#54453d', hd = grp(body, 0, 0.56, 0.22);
    weld(body, skin([[0, 0.14, -0.26, 0.13], [0, 0.24, -0.13, 0.235], [0, 0.34, 0.05, 0.205], [0, 0.48, 0.15, 0.14]], (u, v) => (v.z > 0.45 ? '#9a6c47' : C), { n: 12, bleed: D }), part(BALL, T, 0, 0.05, -0.56, [0.15, 0.028, 0.27], [0.06, 0, 0], '#332822'), [-0.7, -0.6, -0.5, -0.4].map((z) => skin([[-0.12, 0.078, z, 0.006], [0, 0.086, z - 0.02, 0.006], [0.12, 0.078, z, 0.006]], '#332822', { n: 4, m: 1 })),
      two((s) => [skin([[s * 0.14, 0.14, -0.05, 0.09], [s * 0.17, 0.05, 0.04, 0.055], [s * 0.175, 0.028, 0.2, 0.05]], (u) => (u > 0.5 ? D : C), { n: 8, high: 0.9 }), skin([[s * 0.14, 0.42, 0.16, 0.055], [s * 0.15, 0.33, 0.27, 0.04], [s * 0.11, 0.38, 0.36, 0.038]], (u) => (u > 0.7 ? D : C), { n: 7 })]), skin([[-0.27, 0.36, 0.38, 0.026], [0, 0.4, 0.4, 0.022], [0.3, 0.4, 0.37, 0.024]], '#b98c58', { n: 7, m: 2, bleed: '#8a6236' }));
    weld(hd, skin([[0, -0.03, -0.07, 0.125], [0, 0.02, 0.02, 0.14], [0, 0.005, 0.11, 0.105], [0, -0.02, 0.17, 0.065]], C, { n: 11, bleed: D }), part(BEAD, INK, 0, 0.012, 0.232, [0.036, 0.026, 0.022]), eye(0.085, 0.055, 0.1, 0.018), two((s) => [part(BALL, C, s * 0.108, 0.115, -0.02, [0.036, 0.036, 0.02], undefined, D), part(BEAD, '#9a6c47', s * 0.036, -0.03, 0.2, [0.045, 0.035, 0.035]), part(BEAD, '#f2a03c', s * 0.013, -0.08, 0.205, [0.013, 0.036, 0.01])]));
    return { hd };
  },
  marten({ body, grp, weld }) {
    const C = '#7c4f2f', D = '#47301f', W = '#f7dfa8', hd = grp(body, 0, 0.36, 0.34);
    weld(body, skin([[0, 0.2, -0.32, 0.075], [0, 0.225, -0.18, 0.108], [0, 0.21, 0.04, 0.09], [0, 0.24, 0.2, 0.098], [0, 0.32, 0.3, 0.078]], (u, v) => (u > 0.66 && (v.z > 0.25 || -v.y > 0.3) ? W : C), { n: 10, bleed: D }), skin([[0, 0.22, -0.34, 0.05], [0, 0.22, -0.48, 0.085], [0, 0.26, -0.66, 0.095], [0, 0.33, -0.82, 0.03]], (u) => (u > 0.7 ? D : C), { n: 9 }));
    weld(hd, skin([[0, -0.02, -0.05, 0.075], [0, 0.008, 0.01, 0.08], [0, -0.004, 0.085, 0.052], [0, -0.018, 0.14, 0.028]], (u, v) => (-v.y > 0.3 ? W : C), { n: 10 }), part(BEAD, INK, 0, -0.008, 0.168, [0.016, 0.013, 0.012]), eye(0.055, 0.026, 0.07, 0.013), two((s) => [part(BALL, C, s * 0.062, 0.078, -0.02, [0.034, 0.042, 0.015], [0, 0, -s * 0.35], D), part(BEAD, W, s * 0.062, 0.078, -0.008, [0.022, 0.028, 0.009], [0, 0, -s * 0.35])]));
    legs({ body, grp, weld }, { x: 0.07, y: 0.2, front: 0.21, back: 0.2, r: 0.04, foot: 0.03, toe: 1.1, col: D, thigh: 1.6 });
    return { hd };
  },
  boar({ body, grp, weld }) {
    const C = '#4f3f36', D = '#2c221d', hd = grp(body, 0, 0.62, 0.52);
    weld(body, skin([[0, 0.56, -0.62, 0.15], [0, 0.62, -0.4, 0.26], [0, 0.66, 0, 0.29], [0, 0.7, 0.3, 0.29], [0, 0.66, 0.5, 0.21]], (u, v) => (-v.y > 0.6 ? D : C), { n: 12, wide: 0.78, bleed: D }), Array.from({ length: 15 }, (_, i) => { const z = 0.5 - i * 0.062, y = 0.93 + Math.sin(i / 14 * PI) * 0.05 - (i > 10 ? (i - 10) * 0.024 : 0); return thorn([0, y - 0.05, z], [0, y + 0.07, z - 0.06], 0.026, D); }), skin([[0, 0.64, -0.74, 0.02], [0.02, 0.52, -0.82, 0.016], [0, 0.4, -0.81, 0.024]], D, { n: 6 }));
    weld(hd, skin([[0, 0.02, -0.08, 0.2], [0, 0.0, 0.08, 0.175], [0, -0.07, 0.28, 0.1], [0, -0.13, 0.46, 0.066]], C, { n: 11, wide: 0.86, bleed: D }), part(BEAD, '#8d6a5c', 0, -0.135, 0.525, [0.06, 0.056, 0.026]), two((s) => [part(BEAD, INK, s * 0.022, -0.135, 0.548, 0.012), skin([[s * 0.075, -0.15, 0.36, 0.022], [s * 0.125, -0.1, 0.4, 0.017], [s * 0.13, -0.015, 0.4, 0.005]], '#fbf5e4', { n: 6, m: 2 }), part(CONE, C, s * 0.13, 0.2, -0.05, [0.06, 0.17, 0.03], [-0.2, 0, -s * 0.35], D)]), eye(0.112, 0.045, 0.17, 0.02));
    legs({ body, grp, weld }, { x: 0.13, y: 0.5, front: 0.32, back: 0.38, r: 0.075, foot: 0.045, toe: 0.7, col: C, low: D, sock: 0.55, thigh: 2 });
    return { hd };
  },
  // a goat with its beard, or (o.wild) the chamois with its hooked horns and striped face
  goat({ o, body, grp, weld }) {
    const V = o.wild, C = V ? '#8a5a36' : '#d6c4a8', D = V ? '#3a2a20' : '#9c876b', W = V ? '#f4e8d0' : '#f1e7d4', hd = grp(body, 0, 1.06, 0.6);
    weld(body, skin([[0, 0.66, -0.5, 0.12], [0, 0.71, -0.32, 0.2], [0, 0.68, 0.0, 0.205], [0, 0.7, 0.26, 0.195], [0, 0.8, 0.42, 0.13]], (u, v) => (-v.y > 0.6 ? W : V && v.y > 0.86 ? D : C), { n: 11, wide: 0.84, bleed: V ? undefined : D }), skin([[0, 0.72, 0.36, 0.14], [0, 0.88, 0.47, 0.095], [0, 1.03, 0.56, 0.082]], C, { n: 9, bleed: V ? undefined : D }), part(CONE, V ? D : C, 0, 0.83, -0.57, [0.045, 0.16, 0.035], [-0.75, 0, 0], D));
    weld(hd, skin([[0, 0.02, -0.06, 0.075], [0, 0.03, 0.05, 0.092], [0, -0.03, 0.17, 0.062], [0, -0.065, 0.26, 0.043]], (u, v) => (V ? (Math.abs(v.x) > 0.45 && v.y > -0.35 && u < 0.86 ? D : W) : -v.y > 0.4 || u > 0.9 ? W : C), { n: 12, bleed: V ? undefined : D }), part(BEAD, V ? INK : '#8c6f64', 0, -0.052, 0.3, [0.028, 0.02, 0.018]), eye(0.08, 0.045, 0.085, 0.018, V ? INK : '#caa23a'),
      two((s) => [part(BALL, C, s * 0.125, 0.07, -0.05, [0.075, 0.03, 0.018], [0, s * 0.35, s * (V ? 0.5 : -0.15)], D), V ? skin([[s * 0.035, 0.09, 0.015, 0.02], [s * 0.046, 0.23, 0.035, 0.017], [s * 0.05, 0.31, 0.005, 0.013], [s * 0.052, 0.285, -0.06, 0.004]], '#2a2320', { n: 6, m: 2 }) : skin([[s * 0.04, 0.09, 0.0, 0.03], [s * 0.065, 0.24, -0.06, 0.026], [s * 0.11, 0.33, -0.19, 0.018], [s * 0.17, 0.32, -0.32, 0.005]], '#7b6a56', { n: 7, m: 3, bleed: '#4f4236' })]),
      V ? [] : skin([[0, -0.07, 0.2, 0.034], [0, -0.14, 0.215, 0.03], [0, -0.235, 0.2, 0.006]], W, { n: 7, wide: 0.8, bleed: D }));
    legs({ body, grp, weld }, { x: 0.105, y: 0.6, front: 0.31, back: 0.36, r: 0.056, foot: 0.036, toe: 0.7, col: V ? D : C, low: V ? D : '#5a4a3c', sock: 0.84, thigh: 2 });
    return { hd };
  },
  donkey(b) {
    const C = '#8f8a86', W = '#ece6da', K = '#4a4543';
    const r = grazer(b, { k: 0.78, col: C, mane: K, hoof: K, sock: 0.86, leg: 0.08, ears: 2.5, spread: 0.24, coat: (u, v) => (-v.y > 0.62 ? W : v.y > 0.93 ? K : C), face: (u, v) => (u > 0.78 || -v.y > 0.75 ? W : C), tail: (k) => [skin([[0, 0.02, 0.04, 0.035 * k], [0, -0.16 * k, -0.08 * k, 0.028 * k], [0, -0.42 * k, -0.1 * k, 0.026 * k]], C, { n: 7 }), skin([[0, -0.4 * k, -0.1 * k, 0.04 * k], [0, -0.58 * k, -0.1 * k, 0.05 * k], [0, -0.74 * k, -0.09 * k, 0.012 * k]], K, { n: 7 })] });
    r.neck.rotation.x = 0.55; r.neck.scale.set(1.1, 0.82, 1.1); r.hd.rotation.x = -0.42; r.hd.scale.set(1.08, 1.38, 1.18); return r;
  },
  // ---- birds ----
  // a bird of prey, sitting upright. o.kind: 'eagle' (golden brown), 'falcon' (slate blue, a dark moustache), 'hawk' (grey, finely barred)
  raptor({ o, body, grp, weld }) {
    const F = o.kind === 'falcon', H = o.kind === 'hawk', C = F ? '#5d6e84' : H ? '#8c8d90' : '#75502f', D = F ? '#33404f' : H ? '#5a5b5f' : '#472e1a', W = F || H ? '#f3eee1' : '#8f6639', B = F || H ? '#6d6a66' : '#5c3e23', top = F ? '#2f3a48' : H ? '#6b6c70' : '#b98a4e', hd = grp(body, 0, 0.74, 0.08);
    weld(body, skin([[0, 0.13, -0.09, 0.085], [0, 0.28, -0.03, 0.15], [0, 0.46, 0.02, 0.165], [0, 0.63, 0.05, 0.12]], (u, v) => (v.z > 0.2 ? (Math.round(u * 16) % 2 && u < 0.86 ? B : W) : C), { n: 12, m: 6, bleed: undefined }), two((s) => wing(s, 0.125, 0.36, -0.045, [0.1, 0.27, 0.64], D, '#241a14', -PI / 2 + 0.1, 0, 0.06)), part(small.FAN, D, 0, 0.09, -0.2, [0.17, 0.03, 0.3], [-1.15, 0, 0], '#241a14'),
      two((s) => skin([[s * 0.075, 0.22, 0.05, 0.068], [s * 0.08, 0.1, 0.06, 0.042], [s * 0.08, 0.04, 0.06, 0.024]], (u) => (u > 0.72 ? '#e8b52e' : F || H ? W : C), { n: 8 })), talons(0.08, 0.02, 0.07, '#e8b52e', 0.02, 0.07));
    weld(hd, skin([[0, -0.13, -0.025, 0.112], [0, -0.04, -0.01, 0.106], [0, 0.015, 0.005, 0.108], [0, 0.01, 0.055, 0.085]], (u, v) => (F && v.z > 0.2 && v.y < 0.1 ? W : top), { n: 11, bleed: D }), skin([[0, 0.012, 0.1, 0.044], [0, 0.0, 0.155, 0.034], [0, -0.045, 0.182, 0.009]], (u) => (u > 0.45 ? '#3a3c42' : '#efbf38'), { n: 8 }), ringed(0.073, 0.03, 0.062, 0.024, H ? '#f08a24' : '#f0b429'),
      two((s) => [part(BEAD, F ? top : D, s * 0.066, 0.056, 0.07, [0.042, 0.012, 0.04], [0.25, 0, -s * 0.35]), F ? part(BEAD, INK, s * 0.076, -0.03, 0.062, [0.018, 0.045, 0.022]) : []]));
    return { hd };
  },
  // an eagle in the air, its wings wide open: about two metres from tip to tip
  eagle({ o, body, weld }) {
    const C = '#75502f', D = '#4a301c', T = '#b98a4e';
    weld(body, winged(o, [0.05, 0.03, 0.02, 0.14], [skin([[0, 0, -0.34, 0.05], [0, 0.005, -0.14, 0.115], [0, 0.0, 0.1, 0.13], [0, 0.02, 0.27, 0.085]], C, { n: 11, bleed: D }), skin([[0, 0.03, 0.27, 0.078], [0, 0.04, 0.34, 0.082], [0, 0.03, 0.4, 0.06]], T, { n: 10, bleed: C }), skin([[0, 0.03, 0.44, 0.032], [0, 0.02, 0.485, 0.025], [0, -0.01, 0.505, 0.007]], (u) => (u > 0.45 ? '#3a3c42' : '#efbf38'), { n: 7 }), eye(0.058, 0.055, 0.385, 0.014),
      part(small.FAN, D, 0, 0, -0.47, [0.4, 0.024, 0.36], undefined, '#2f1e12'), part(small.FAN, '#e9dcc2', 0, 0.006, -0.39, [0.2, 0.024, 0.2], undefined, C), two((s) => skin([[s * 0.05, -0.1, -0.12, 0.022], [s * 0.055, -0.115, -0.24, 0.015]], '#e8b52e', { n: 5, m: 1 }))],
      (s) => [part(small.BROAD[side(s)], D, s * 0.51, 0, 0, [1.02, 0.032, 0.62], undefined, '#2f1e12'), part(small.BROAD[side(s)], C, s * 0.31, 0.004, 0.055, [0.64, 0.034, 0.36], undefined, D)]));
    return {};
  },
  kingfisher({ body, grp, weld }) {
    const B = '#1f8fd2', D = '#125e9c', R = '#ec7c2b', W = '#fbf8ef', hd = grp(body, 0, 0.255, 0.035);
    weld(body, skin([[0, 0.07, -0.085, 0.026], [0, 0.105, -0.04, 0.07], [0, 0.155, 0.005, 0.082], [0, 0.215, 0.025, 0.062]], (u, v) => (v.z > 0.05 || -v.y > 0.5 ? R : B), { n: 11 }), folded(0.072, 0.145, -0.045, [0.032, 0.11, 0.23], B, D, -0.55), part(small.FAN, D, 0, 0.052, -0.13, [0.06, 0.016, 0.1], [-0.5, 0, 0]), two((s) => [[0.16, -0.02], [0.14, -0.06], [0.175, 0.01]].map(([y, z]) => part(BEAD, '#9fdcf5', s * 0.089, y, z, [0.005, 0.008, 0.012]))), feet(0.028, 0.06, 0.01, '#d9503a', 0.009, 0.036));
    weld(hd, skin([[0, -0.04, -0.035, 0.054], [0, 0.0, 0.0, 0.074], [0, 0.0, 0.045, 0.058]], (u, v) => (-v.y > 0.55 ? W : v.y > 0.3 ? B : Math.abs(v.x) > 0.6 ? R : B), { n: 12, bleed: undefined }), skin([[0, 0.0, 0.07, 0.024], [0, -0.004, 0.16, 0.015], [0, -0.008, 0.26, 0.004]], '#25272d', { n: 7, m: 2 }), two((s) => part(BEAD, W, s * 0.064, -0.012, -0.03, [0.014, 0.024, 0.022])), eye(0.058, 0.014, 0.045, 0.013));
    return { hd };
  },
  // a swallow in the air (o.sit: sitting, its wings folded)
  swallow({ o, body, weld }) {
    const B = '#28406e', D = '#172542', W = '#fbf3e4', R = '#b9502e', y = o.sit ? 0.12 : 0, m = (...parts) => moved(new THREE.Matrix4().makeTranslation(0, y + 0.03, 0.14), parts);
    const rest = [skin([[0, y - 0.01, -0.13, 0.024], [0, y, -0.04, 0.052], [0, y + 0.004, 0.06, 0.058], [0, y + 0.02, 0.13, 0.04]], (u, v) => (-v.y > 0.15 ? W : B), { n: 10 }), part(small.FORKED, D, 0, y - 0.004, -0.24, [0.15, 0.012, 0.26]), o.sit ? [two((s) => wing(s, 0.042, y + 0.012, -0.08, [0.034, 0.085, 0.34], D, '#0e1830', 0.05, 0.08)), feet(0.02, 0.07, 0.02, '#3a3438', 0.006, 0.03)] : [],
      m(skin([[0, -0.012, -0.02, 0.042], [0, 0.0, 0.01, 0.05], [0, -0.002, 0.04, 0.036]], (u, v) => (-v.y > 0.05 && v.z > -0.2 ? R : B), { n: 10 }), part(CONE, INK, 0, -0.002, 0.082, [0.012, 0.03, 0.008], [PI / 2, 0, 0]), eye(0.039, 0.008, 0.03, 0.009))];
    weld(body, o.sit ? rest : winged(o, [0.015, 0.0, 0.03, 0.16], rest, (s) => part(small.SICKLE[side(s)], B, s * 0.21, 0, 0, [0.42, 0.012, 0.24], undefined, D)));
    return {};
  },
  cuckoo({ body, grp, weld }) {
    const G = '#8f9bab', D = '#5a6676', W = '#f7f3e9', hd = grp(body, 0, 0.265, 0.12);
    weld(body, skin([[0, 0.15, -0.17, 0.028], [0, 0.155, -0.08, 0.07], [0, 0.175, 0.03, 0.09], [0, 0.22, 0.1, 0.07]], (u, v) => ((-v.y > 0.05 || v.z > 0.45) && u < 0.8 ? (Math.round(u * 22) % 3 ? W : D) : G), { n: 12, m: 7 }), folded(0.08, 0.18, -0.07, [0.036, 0.12, 0.38], '#77849a', '#434d5c', 0.06), part(small.FAN, D, 0, 0.142, -0.32, [0.1, 0.02, 0.36], [0.06, 0, 0], '#363f4b'), [[-0.03, -0.44], [0, -0.47], [0.03, -0.44], [-0.022, -0.36], [0.022, -0.36]].map(([x, z]) => part(BEAD, W, x, 0.142 + (z + 0.32) * -0.06 + 0.011, z, [0.011, 0.006, 0.014])), feet(0.035, 0.09, 0.02, '#e2ab36', 0.009, 0.045));
    weld(hd, skin([[0, -0.05, -0.03, 0.063], [0, 0.0, 0.0, 0.067], [0, 0.002, 0.045, 0.049]], G, { n: 10, bleed: D }), skin([[0, 0.0, 0.072, 0.019], [0, -0.004, 0.115, 0.015], [0, -0.016, 0.15, 0.005]], (u) => (u > 0.45 ? '#3b4149' : '#e2b23c'), { n: 7 }), ringed(0.05, 0.014, 0.036, 0.0155, '#f2c22e'));
    return { hd };
  },
  // the capercaillie, showing off: its tail is up and open
  grouse({ body, grp, weld }) {
    const K = '#343b44', D = '#1a1e24', G = '#1f6f58', B = '#73502f', R = '#dc342a', hd = grp(body, 0, 0.75, 0.25), feather = (a, d, w) => [Math.sin(a) * d * 1.05, 0.42 + d * 0.87, -0.24 - d * 0.5];
    weld(body, skin([[0, 0.38, -0.28, 0.1], [0, 0.35, -0.12, 0.19], [0, 0.36, 0.08, 0.205], [0, 0.47, 0.2, 0.135]], (u, v) => (v.z > 0.2 && u > 0.55 ? G : -v.y > 0.7 ? '#e8e3d6' : K), { n: 12 }), skin([[0, 0.45, 0.14, 0.13], [0, 0.6, 0.225, 0.085], [0, 0.73, 0.245, 0.066]], (u, v) => (v.z > 0.3 && u < 0.45 ? G : K), { n: 10 }), folded(0.17, 0.38, -0.08, [0.07, 0.25, 0.48], B, '#3f2917', 0.08), two((s) => part(BALL, WHITE, s * 0.205, 0.45, 0.09, [0.016, 0.03, 0.036])),
      part(small.FAN, D, 0, 0.66, -0.37, [0.86, 0.034, 0.54], [1.05, 0, 0], '#0f1216'), [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((a) => { const p = feather(a, 0.16), q = feather(a, 0.46); return skin([[p[0], p[1], p[2], 0.012], [q[0], q[1], q[2], 0.017]], '#4b545f', { n: 4, m: 1 }); }), [-0.62, -0.37, -0.12, 0.12, 0.37, 0.62].map((a) => { const p = feather(a, 0.36); return part(BEAD, WHITE, p[0], p[1], p[2], [0.024, 0.02, 0.026]); }),
      two((s) => skin([[s * 0.09, 0.26, 0.02, 0.065], [s * 0.09, 0.12, 0.02, 0.042], [s * 0.09, 0.045, 0.025, 0.032]], '#7d766b', { n: 8 })), talons(0.09, 0.022, 0.03, '#a0937f', 0.017, 0.08));
    weld(hd, skin([[0, -0.05, -0.02, 0.066], [0, 0.0, 0.0, 0.076], [0, 0.0, 0.05, 0.058]], K, { n: 10, bleed: D }), two((s) => part(BEAD, R, s * 0.052, 0.046, 0.026, [0.026, 0.02, 0.038], [0, 0, -s * 0.5], '#8f1c16')), skin([[0, 0.006, 0.075, 0.038], [0, 0.0, 0.125, 0.03], [0, -0.03, 0.155, 0.008]], '#f0e7cd', { n: 8, bleed: '#b9ad8d' }), eye(0.064, 0.012, 0.038, 0.013), [-0.02, 0.0, 0.02].map((x) => thorn([x, -0.05, 0.04], [x * 1.3, -0.125, 0.052], 0.02, D)));
    return { hd };
  },
  // a griffon vulture on its rock, the wings open to the sun: two and a half metres from tip to tip
  vulture({ body, grp, weld }) {
    const C = '#a07a52', D = '#4d3929', L = '#c9a273', W = '#faf3e3', N = '#eadcc4', Nb = '#b09a7c', hd = grp(body, 0, 1.0, 0.33);
    weld(body, skin([[0, 0.27, -0.28, 0.1], [0, 0.42, -0.13, 0.22], [0, 0.58, 0.04, 0.24], [0, 0.72, 0.12, 0.16]], (u, v) => (v.z > 0.45 ? L : C), { n: 13 }), Array.from({ length: 11 }, (_, i) => { const a = i / 11 * PI * 2; return part(BEAD, W, Math.sin(a) * 0.125, 0.79 + Math.cos(a) * -0.035, 0.15 + Math.cos(a) * 0.115, [0.062, 0.055, 0.058], [i, i, 0], '#c9bd9f'); }), skin([[0, 0.78, 0.15, 0.085], [0, 0.9, 0.22, 0.06], [0, 0.985, 0.3, 0.054]], N, { n: 9, bleed: Nb }), part(small.FAN, D, 0, 0.2, -0.4, [0.36, 0.036, 0.36], [-0.75, 0, 0], '#2c1f15'),
      two((s) => skin([[s * 0.11, 0.32, 0.03, 0.095], [s * 0.12, 0.17, 0.06, 0.055], [s * 0.12, 0.06, 0.06, 0.034]], (u) => (u > 0.7 ? '#a9a295' : C), { n: 8 })), talons(0.12, 0.026, 0.07, '#a9a295', 0.024, 0.1),
      two((s) => moved(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.24, 0, -s * 0.2)).setPosition(s * 0.14, 0.7, 0.0), part(small.BROAD[side(s)], D, s * 0.58, 0, 0, [1.16, 0.045, 0.72], undefined, '#2c1f15'), part(small.BROAD[side(s)], C, s * 0.37, 0.006, 0.07, [0.74, 0.05, 0.44], undefined, D), part(small.BROAD[side(s)], L, s * 0.24, 0.012, 0.12, [0.48, 0.052, 0.24], undefined, C))));
    weld(hd, skin([[0, -0.03, -0.02, 0.055], [0, 0.005, 0.02, 0.068], [0, -0.005, 0.085, 0.05]], N, { n: 10, bleed: Nb }), skin([[0, -0.005, 0.12, 0.041], [0, -0.012, 0.18, 0.036], [0, -0.055, 0.222, 0.01]], (u) => (u < 0.2 ? '#8b8f98' : '#474a52'), { n: 8 }), ringed(0.05, 0.018, 0.066, 0.0165, '#e8b84a'), two((s) => part(BEAD, Nb, s * 0.05, 0.04, 0.066, [0.024, 0.008, 0.03], [0.1, 0, -s * 0.3])));
    return { hd };
  },
  // on the water
  swan({ body, weld }) {
    const W = '#fefdf8', S = '#c3c9d6', R = '#ee7f2c';
    weld(body, skin([[0, 0.4, -0.66, 0.03], [0, 0.24, -0.46, 0.16], [0, 0.12, -0.08, 0.26], [0, 0.14, 0.26, 0.21], [0, 0.26, 0.42, 0.11]], W, { n: 13, bleed: S }), two((s) => [wing(s, 0.18, 0.3, -0.16, [0.16, 0.38, 0.84], W, S, 0.16, 0.1, -0.12), wing(s, 0.232, 0.33, -0.22, [0.07, 0.2, 0.6], '#eef0f4', S, 0.22, 0.12, -0.12)]),
      skin([[0, 0.2, 0.4, 0.115], [0, 0.42, 0.55, 0.078], [0, 0.68, 0.51, 0.058], [0, 0.9, 0.42, 0.052], [0, 1.03, 0.46, 0.054], [0, 1.05, 0.54, 0.056]], W, { n: 10, m: 4, bleed: S }), skin([[0, 1.05, 0.52, 0.056], [0, 1.045, 0.585, 0.052]], W, { n: 10, bleed: S }), skin([[0, 1.03, 0.62, 0.036], [0, 1.01, 0.69, 0.028], [0, 0.995, 0.755, 0.018]], (u) => (u > 0.9 ? INK : R), { n: 8, wide: 1.1 }), part(BEAD, INK, 0, 1.075, 0.625, [0.022, 0.02, 0.026]),
      two((s) => [part(BEAD, INK, s * 0.04, 1.052, 0.608, [0.018, 0.016, 0.03]), part(BEAD, INK, s * 0.052, 1.066, 0.57, 0.011), part(GLINT, WHITE, s * 0.058, 1.071, 0.575, 0.004)]));
    return {};
  },
  // a rooster, or (o.hen) a hen: brown, round, with a small comb and a short tail
  rooster({ o, body, grp, weld }) {
    const H = o.hen, C = H ? '#c98d52' : '#a8432a', D = H ? '#8f5a2c' : '#6d2415', N = H ? '#dba468' : '#eaa23a', R = '#d8332a', G = H ? '#8f5a2c' : '#1f4a42', hd = grp(body, 0, H ? 0.62 : 0.76, 0.25), Y = '#e9b13a';
    weld(body, skin([[0, 0.44, -0.24, 0.07], [0, 0.36, -0.1, H ? 0.17 : 0.155], [0, 0.36, 0.08, H ? 0.17 : 0.155], [0, 0.45, 0.19, 0.105]], (u, v) => (H && -v.y > 0.3 ? '#ecc48f' : C), { n: 12, bleed: D }), skin([[0, 0.4, 0.12, H ? 0.135 : 0.15], [0, H ? 0.5 : 0.56, 0.2, 0.088], [0, H ? 0.58 : 0.7, 0.24, 0.06]], N, { n: 10, bleed: H ? D : '#b5641c' }), folded(0.148, 0.39, -0.02, [0.05, 0.19, 0.34], H ? '#b57a42' : '#8a2f1c', D, 0.05), folded(0.168, 0.36, -0.07, [0.02, 0.07, 0.22], H ? '#7a4a22' : '#24564c', D, 0.05), feet(0.07, 0.22, 0.03, Y, 0.015, 0.09), two((s) => skin([[s * 0.075, 0.27, 0.02, 0.055], [s * 0.072, 0.17, 0.015, 0.028]], C, { n: 7, bleed: D })),
      H ? two((s) => [0, 1].map((i) => wing(s, 0.02 + i * 0.018, 0.55, -0.28, [0.03, 0.14, 0.3], i ? D : C, '#6b4220', 0.75 + i * 0.16, 0))) : [[-0.05, 0.86, -0.42, -0.6, 0.42], [0.05, 0.84, -0.44, -0.62, 0.4], [-0.025, 0.74, -0.46, -0.62, 0.3], [0.03, 0.72, -0.48, -0.62, 0.28], [0, 0.93, -0.36, -0.56, 0.52]].map(([x, y, z, z2, y2]) => skin([[x * 0.4, 0.44, -0.2, 0.04], [x, y * 0.86, z * 0.8, 0.042], [x * 1.4, y, z - 0.06, 0.036], [x * 1.8, y2 + 0.2, z2, 0.008]], G, { n: 7, m: 4, wide: 0.5, bleed: '#0f2a26' })));
    const comb = H ? [[0.045, 0.085, 0.03], [0.012, 0.09, 0.03], [-0.02, 0.08, 0.026]] : [[0.06, 0.1, 0.045], [0.022, 0.125, 0.052], [-0.018, 0.12, 0.05], [-0.055, 0.095, 0.042]];
    weld(hd, skin([[0, -0.05, -0.02, 0.056], [0, 0.0, 0.0, 0.066], [0, 0.0, 0.045, 0.05]], N, { n: 10, bleed: H ? D : '#b5641c' }), comb.map(([z, y, r]) => part(BEAD, R, 0, y - 0.025, z, [0.014, r, r * 0.62], undefined, '#9c1f1a')), two((s) => [part(BEAD, R, s * 0.045, -0.008, 0.045, [0.018, 0.028, 0.03]), part(BEAD, R, s * 0.018, H ? -0.062 : -0.078, 0.06, [0.014, H ? 0.026 : 0.042, 0.02], undefined, '#9c1f1a')]), part(CONE, Y, 0, -0.008, 0.115, [0.022, 0.062, 0.022], [PI / 2 + 0.2, 0, 0]), eye(0.056, 0.018, 0.042, 0.013, '#2a1a12'));
    return { hd };
  },
  pheasant({ body, grp, weld }) {
    const C = '#b8532a', D = '#7a2f16', G = '#1f5e4a', Y = '#d9a35a', hd = grp(body, 0, 0.62, 0.3);
    weld(body, skin([[0, 0.4, -0.28, 0.05], [0, 0.34, -0.12, 0.14], [0, 0.34, 0.08, 0.15], [0, 0.44, 0.21, 0.085]], C, { n: 12, bleed: D }), folded(0.135, 0.36, -0.06, [0.045, 0.17, 0.4], Y, D, 0.1), skin([[0, 0.45, 0.21, 0.08], [0, 0.505, 0.25, 0.062]], '#fbf6ea', { n: 10, m: 1 }), skin([[0, 0.5, 0.25, 0.06], [0, 0.6, 0.29, 0.05]], G, { n: 10, m: 1 }), skin([[0, 0.4, -0.24, 0.045], [0, 0.43, -0.5, 0.036], [0, 0.44, -0.82, 0.024], [0, 0.4, -1.14, 0.006]], (u) => (Math.round(u * 22) % 3 ? Y : '#5a3218'), { n: 7, m: 8, wide: 1.5, high: 0.5 }),
      two((s) => [[0.28, 0.12], [0.36, 0.1], [0.31, 0.02], [0.4, 0.15]].map(([y, z]) => part(BEAD, D, s * 0.145 * Math.sqrt(1 - ((y - 0.34) / 0.16) ** 2), y, z, [0.008, 0.018, 0.024]))), feet(0.055, 0.22, 0.02, '#8b7a68', 0.013, 0.075));
    weld(hd, skin([[0, -0.03, -0.015, 0.05], [0, 0.005, 0.0, 0.058], [0, 0.002, 0.04, 0.044]], G, { n: 10, bleed: '#10352a' }), two((s) => [part(BEAD, '#dd3428', s * 0.047, 0.006, 0.022, [0.014, 0.032, 0.034]), thorn([s * 0.03, 0.04, -0.03], [s * 0.05, 0.1, -0.07], 0.014, G)]), part(CONE, '#e9dcae', 0, -0.006, 0.1, [0.018, 0.058, 0.018], [PI / 2 + 0.2, 0, 0]), eye(0.056, 0.012, 0.03, 0.012, '#c8912a'), two((s) => part(BEAD, INK, s * 0.064, 0.012, 0.034, 0.007)));
    return { hd };
  },
  partridge({ body, grp, weld }) {
    const G = '#9aa0ab', D = '#6d7480', W = '#fbf6ea', R = '#d63c2b', hd = grp(body, 0, 0.36, 0.13);
    weld(body, skin([[0, 0.2, -0.24, 0.05], [0, 0.19, -0.1, 0.145], [0, 0.2, 0.05, 0.15], [0, 0.28, 0.12, 0.09]], (u, v) => (-v.y > 0.4 ? '#e8b98a' : v.y > 0.6 ? '#a39483' : G), { n: 12, bleed: D }), two((s) => [-0.07, -0.025, 0.02, 0.065].map((z) => skin([[s * 0.15, 0.14, z, 0.011], [s * 0.158, 0.21, z - 0.012, 0.012], [s * 0.138, 0.27, z - 0.03, 0.008]], (u) => (u > 0.5 ? '#6b2f20' : INK), { n: 5, m: 1 }))), part(small.FAN, '#a8623c', 0, 0.18, -0.29, [0.13, 0.024, 0.13], [0.1, 0, 0]), feet(0.055, 0.08, 0.02, R, 0.013, 0.065));
    weld(hd, skin([[0, -0.06, -0.02, 0.066], [0, 0.0, 0.0, 0.068], [0, 0.0, 0.04, 0.052]], (u, v) => (v.z > 0.25 && v.y < 0.15 ? W : G), { n: 12, bleed: D }), skin([[-0.055, -0.0, 0.03, 0.013], [-0.058, -0.06, 0.025, 0.014], [0, -0.09, 0.052, 0.015], [0.058, -0.06, 0.025, 0.014], [0.055, 0.0, 0.03, 0.013]], INK, { n: 5, m: 3 }), part(CONE, R, 0, -0.002, 0.1, [0.02, 0.05, 0.02], [PI / 2 + 0.15, 0, 0]), ringed(0.055, 0.016, 0.036, 0.016, R, 0.6));
    return { hd };
  },
  // a bat in the air, or (o.hang) asleep: hanging by its feet from y = 0, wrapped in its wings, or (o.open) with them spread out
  bat({ o, body, weld }) {
    const C = '#5d4a40', D = '#352a26', P = '#8c6a5c';
    if (o.hang && !o.open) return weld(body, skin([[0, -0.08, 0, 0.045], [0, -0.2, 0.005, 0.085], [0, -0.33, 0.01, 0.08]], C, { n: 10, bleed: D }), two((s) => [wing(s, 0.05, -0.21, 0.012, [0.08, 0.17, 0.42], D, '#1e1816', PI / 2 + 0.05, -0.3), skin([[s * 0.025, 0.0, 0, 0.007], [s * 0.028, -0.07, 0, 0.012]], D, { n: 5, m: 1 }), part(CONE, D, s * 0.052, -0.455, 0.0, [0.03, 0.11, 0.018], [PI, 0, s * 0.3], '#1e1816')]), part(BALL, C, 0, -0.38, 0.015, [0.068, 0.062, 0.062], undefined, D), part(BEAD, P, 0, -0.39, 0.075, [0.026, 0.022, 0.022]), two((s) => part(BEAD, INK, s * 0.03, -0.405, 0.064, 0.01))), {};
    weld(body, winged(o, [0.03, 0.0, 0.0, 0.2], [skin([[0, 0, -0.1, 0.03], [0, 0.005, -0.02, 0.055], [0, 0.01, 0.07, 0.05]], C, { n: 9, bleed: D }), part(BALL, C, 0, 0.025, 0.12, [0.045, 0.042, 0.045], undefined, D), o.open ? [part(BEAD, P, 0, 0.07, 0.135, [0.018, 0.013, 0.014]), two((s) => part(BEAD, INK, s * 0.024, 0.062, 0.112, 0.009))] : [part(BEAD, P, 0, 0.015, 0.162, [0.018, 0.015, 0.014]), eye(0.03, 0.035, 0.148, 0.008)], two((s) => part(CONE, D, s * 0.032, o.open ? 0.025 : 0.085, o.open ? 0.185 : 0.11, [0.024, 0.09, 0.012], [o.open ? PI / 2 : -0.1, 0, -s * 0.3], '#1e1816'))], (s) => part(small.BATWING[side(s)], D, s * 0.24, 0, 0, [0.48, 0.012, 0.3], undefined, '#1e1816')));
    if (o.hang) { weld(body, two((s) => thorn([s * 0.03, 0, -0.08], [s * 0.035, 0, -0.24], 0.012, D))); body.position.y = -0.23; body.rotation.x = PI / 2; }
    return {};
  },
  // ---- the water ----
  frog({ body, weld }) {
    const C = '#5fae3a', D = '#35701f', W = '#eef0c0';
    weld(body, skin([[0, 0.075, -0.15, 0.06], [0, 0.11, -0.06, 0.098], [0, 0.135, 0.05, 0.092], [0, 0.15, 0.12, 0.066]], (u, v) => (-v.y > 0.25 ? W : C), { n: 12, wide: 1.2, high: 0.92, bleed: undefined }), skin([[-0.074, 0.15, 0.116, 0.005], [-0.05, 0.136, 0.159, 0.007], [0, 0.128, 0.177, 0.007], [0.05, 0.136, 0.159, 0.007], [0.074, 0.15, 0.116, 0.005]], D, { n: 5, m: 2 }),
      two((s) => [part(BALL, C, s * 0.065, 0.205, 0.095, [0.036, 0.036, 0.036], undefined, D), part(BEAD, '#f0c93a', s * 0.074, 0.212, 0.108, 0.029), part(BEAD, INK, s * 0.083, 0.213, 0.126, [0.017, 0.012, 0.014]), part(GLINT, WHITE, s * 0.08 + 0.006, 0.222, 0.138, 0.006), part(BEAD, INK, s * 0.022, 0.172, 0.183, 0.006),
        skin([[s * 0.1, 0.09, -0.12, 0.055], [s * 0.145, 0.085, 0.0, 0.05], [s * 0.155, 0.045, 0.02, 0.03]], C, { n: 8, bleed: D }), skin([[s * 0.15, 0.03, -0.11, 0.024], [s * 0.165, 0.018, 0.0, 0.022], [s * 0.18, 0.012, 0.09, 0.02]], C, { n: 7, m: 2, bleed: D }), [-0.35, 0, 0.35].map((a) => thorn([s * 0.18, 0.01, 0.09], [s * 0.18 + Math.sin(a + s * 0.3) * 0.08, 0.006, 0.09 + Math.cos(a) * 0.07], 0.013, C)),
        skin([[s * 0.09, 0.11, 0.1, 0.03], [s * 0.12, 0.05, 0.125, 0.02], [s * 0.11, 0.014, 0.16, 0.018]], C, { n: 7, m: 2, bleed: D }), [-0.5, 0, 0.5].map((a) => thorn([s * 0.11, 0.01, 0.16], [s * 0.11 + Math.sin(a) * 0.05, 0.005, 0.16 + Math.cos(a) * 0.05], 0.01, C))]), [[0.04, 0.17, -0.09], [-0.05, 0.185, -0.03], [0.02, 0.215, 0.03], [-0.06, 0.15, -0.12]].map(([x, y, z]) => part(BEAD, D, x, y, z, [0.02, 0.009, 0.024])));
    return {};
  },
  // o.land: the tortoise, brown and yellow; else the pond turtle, green
  turtle({ o, body, grp, weld }) {
    const L = o.land, C = L ? '#a7843f' : '#5a7d43', P = L ? '#d6b863' : '#8fb05c', D = L ? '#5f4722' : '#34502a', S = L ? '#8f8250' : '#6f9550', B = '#e2cf92', hd = grp(body, 0, 0.17, 0.42), plate = onDome(0.3, L ? 0.25 : 0.2, 0.37, 0.09);
    weld(body, part(BALL, D, 0, 0.095, 0, [0.325, 0.045, 0.395]), part(DOME, C, 0, 0.09, 0, [0.3, L ? 0.25 : 0.2, 0.37], undefined, D), part(BALL, B, 0, 0.07, 0, [0.27, 0.035, 0.34]), [[0, 0.19], [0, 0], [0, -0.19]].map(([x, z]) => plate(x, z, 0.075, 0.078, P, C)), two((s) => [[0.155, 0.12], [0.165, -0.06], [0.13, -0.22]].map(([x, z]) => plate(s * x, z, 0.062, 0.07, P, C))),
      two((s) => [[0.24, 0.1], [-0.24, -0.09]].map(([z, e]) => [skin([[s * 0.2, 0.09, z, 0.06], [s * 0.29, 0.06, z + e * 0.5, 0.052], [s * 0.33, 0.035, z + e, 0.046]], S, { n: 8, m: 2, bleed: D }), [-0.02, 0.012, 0.044].map((x) => thorn([s * (0.32 + x), 0.02, z + e + 0.035], [s * (0.33 + x), 0.006, z + e + 0.075], 0.008, D))])), thorn([0, 0.075, -0.38], [0, 0.04, -0.5], 0.028, S));
    weld(hd, skin([[0, -0.05, -0.12, 0.052], [0, -0.01, -0.02, 0.052], [0, 0.015, 0.06, 0.062], [0, 0.005, 0.12, 0.042]], (u, v) => (-v.y > 0.35 ? B : !L && Math.abs(v.x) > 0.8 && u > 0.5 ? '#e8d25a' : S), { n: 10 }), skin([[-0.036, -0.008, 0.14, 0.004], [0, -0.012, 0.162, 0.004], [0.036, -0.008, 0.14, 0.004]], D, { n: 4, m: 1 }), eye(0.05, 0.036, 0.082, 0.014));
    return { hd };
  },
  // o.kind: 'carp' (golden, deep), 'salmon' (the great huchen: long, copper), 'catfish' (dark, a flat head and long whiskers); swims along z
  river({ o, root, weld }) {
    const K = o.kind, carp = K === 'carp', cat = K === 'catfish', T = carp ? '#9a7426' : cat ? '#3f4a40' : '#6f6a5c', M = carp ? '#d3a63e' : cat ? '#69755f' : '#c39a7c', L = carp ? '#f2dfa0' : cat ? '#cfcfae' : '#f1e6d2', fin = carp ? '#b9762c' : cat ? '#39433a' : '#a85a3c';
    const line = carp ? [[0, 0, -0.44, 0.045], [0, 0.0, -0.24, 0.13], [0, 0.02, 0.02, 0.21], [0, 0.01, 0.26, 0.175], [0, -0.01, 0.42, 0.075]] : cat ? [[0, 0.01, -0.72, 0.04], [0, 0.01, -0.36, 0.115], [0, 0, 0.02, 0.17], [0, -0.01, 0.34, 0.165], [0, -0.015, 0.54, 0.09]] : [[0, 0, -0.66, 0.045], [0, 0.0, -0.36, 0.11], [0, 0.005, 0.02, 0.17], [0, 0, 0.36, 0.145], [0, -0.012, 0.6, 0.055]];
    const [zt, zh] = carp ? [-0.56, 0.34] : cat ? [-0.86, 0.44] : [-0.82, 0.48];
    weld(root, skin(line, (u, v) => (v.y > 0.5 ? T : -v.y > 0.5 ? L : M), { n: 14, m: 4, wide: cat ? 0.86 : 0.6, high: cat ? 0.82 : 1 }), part(small.FISHTAIL, fin, 0, 0, zt, [0.03, cat ? 0.2 : 0.34, 0.26], undefined, T), carp ? part(small.FIN, fin, 0, 0.23, -0.06, [0.02, 0.12, 0.36], undefined, T) : cat ? part(small.FIN, fin, 0, 0.16, 0.12, [0.02, 0.09, 0.11], undefined, T) : [part(small.FIN, fin, 0, 0.19, 0.04, [0.02, 0.13, 0.2], undefined, T), part(small.FIN, fin, 0, 0.115, -0.44, [0.02, 0.06, 0.09], undefined, T)], part(small.FIN, fin, 0, cat ? -0.1 : -0.13, cat ? -0.34 : -0.24, [0.02, 0.09, cat ? 0.5 : 0.14], [PI, 0, 0], T),
      two((s) => [part(small.PETAL[side(s)], fin, s * (cat ? 0.21 : 0.14), -0.08, zh - 0.16, [0.17, 0.016, 0.1], [0, s * 0.9, -s * 0.55], T), carp ? thorn([s * 0.03, -0.05, 0.46], [s * 0.06, -0.12, 0.5], 0.01, T) : cat ? [skin([[s * 0.08, 0.02, 0.56, 0.012], [s * 0.26, 0.05, 0.62, 0.009], [s * 0.42, -0.02, 0.5, 0.004]], T, { n: 5 }), skin([[s * 0.03, -0.07, 0.56, 0.009], [s * 0.06, -0.15, 0.6, 0.004]], L, { n: 4, m: 1 })] : []]), eye(cat ? 0.1 : carp ? 0.066 : 0.052, cat ? 0.05 : 0.036, carp ? 0.36 : cat ? 0.5 : 0.5, cat ? 0.013 : 0.02),
      carp ? [-0.24, -0.12, 0, 0.12].flatMap((z, i) => [0.09, 0.02, -0.05].map((y, j) => two((s) => part(BEAD, T, s * 0.6 * (0.2 - Math.abs(z) * 0.2) * Math.sqrt(1 - (y / 0.2) ** 2) + s * 0.006, y, z + (j % 2) * 0.05, [0.006, 0.013, 0.02])))) : cat ? [] : [[0.08, 0.2], [0.05, 0.08], [0.09, -0.04], [0.04, -0.16], [0.07, -0.28], [0.02, 0.3]].map(([y, z]) => two((s) => part(BEAD, '#4b3a30', s * (0.1 - Math.abs(z) * 0.06), y, z, [0.008, 0.015, 0.018]))));
    return {};
  },
  crayfish({ body, weld }) {
    const C = '#8f4527', D = '#5a2814', L = '#c67a4c';
    weld(body, skin([[0, 0.075, -0.06, 0.06], [0, 0.085, 0.05, 0.078], [0, 0.08, 0.16, 0.055], [0, 0.082, 0.23, 0.018]], C, { n: 11, bleed: D }), [[-0.1, 0.066], [-0.155, 0.06], [-0.205, 0.053], [-0.25, 0.046]].map(([z, r], i) => part(BALL, i % 2 ? C : '#a3552f', 0, 0.068 - i * 0.008, z, [r, r * 0.82, 0.04], [0.15, 0, 0], D)), [-0.6, 0, 0.6].map((a) => part(small.FAN, C, Math.sin(a) * 0.05, 0.03, -0.3 - Math.cos(a) * 0.02, [0.06, 0.016, 0.1], [0, a, 0], D)),
      two((s) => [skin([[s * 0.05, 0.07, 0.15, 0.024], [s * 0.13, 0.07, 0.2, 0.026], [s * 0.14, 0.06, 0.28, 0.024]], C, { n: 6, bleed: D }), part(small.CLAW, C, s * 0.125, 0.06, 0.37, [0.1, 0.055, 0.2], [0, -s * 0.12, 0], D), [0.08, 0.03, -0.02, -0.07].map((z, i) => skin([[s * 0.05, 0.06, z, 0.012], [s * 0.13, 0.075, z + 0.02 - i * 0.012, 0.01], [s * 0.18, 0.006, z + 0.03 - i * 0.022, 0.004]], L, { n: 5, m: 1 })), skin([[s * 0.015, 0.09, 0.23, 0.006], [s * 0.1, 0.17, 0.42, 0.004], [s * 0.24, 0.13, 0.52, 0.002]], C, { n: 4, m: 3 }), part(BEAD, INK, s * 0.034, 0.115, 0.205, 0.015), part(GLINT, WHITE, s * 0.034 + 0.005, 0.124, 0.215, 0.005)]));
    return {};
  },
  urchin({ body, weld }) {
    const K = '#43294f', D = '#231529';
    weld(body, part(BALL, K, 0, 0.13, 0, [0.15, 0.13, 0.15], undefined, D), Array.from({ length: 58 }, (_, i) => { const y = 1 - (i + 0.5) / 58 * 1.35, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), v = [Math.cos(a) * r, y, Math.sin(a) * r]; return thorn([v[0] * 0.13, 0.13 + v[1] * 0.11, v[2] * 0.13], [v[0] * 0.3, Math.max(0.01, 0.13 + v[1] * 0.27), v[2] * 0.3], 0.012, i % 3 ? K : '#6a4678'); }));
    return {};
  },
  // a scallop's shell lying on the sand, its hinge at the back (o.col, o.band: its colours)
  scallop({ o, body, weld }) {
    const C = new THREE.Color(o.col || '#f3b7a4'), B = new THREE.Color(o.band || '#d9806c'), W = new THREE.Color('#fff4e6'), K = 9, N = K * 6, M = 10, pos = [], tint = [], dark = [], idx = [], c = new THREE.Color();
    for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) {
      const r = 0.04 + 0.96 * i / M, t = j / N - 0.5, a = t * 2.5, rib = Math.cos(t * K * PI * 2), R = r * (1 - 0.16 * (a / 1.25) ** 2) * (1 + 0.04 * rib * r ** 3), low = Math.cos(a * 1.1);      // (it lies on its rim: at the sides it is lower)
      pos.push(Math.sin(a) * R * 0.27, 0.006 + 0.1 * Math.sin(PI * Math.min(1, r) ** 0.8) ** 0.75 * (0.35 + 0.65 * low) + (i === M ? 0 : 0.012 * rib * r), -0.17 + Math.cos(a) * R * 0.37);
      c.copy(C); if (i === 4 || i === 7) c.lerp(B, 0.8); if (i > M - 2) c.lerp(W, 0.55); if (rib < -0.3) c.lerp(B, 0.55); if (i < 2) c.lerp(W, 0.5); tint.push(c.r, c.g, c.b); c.multiplyScalar(0.62); dark.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const p = i * (N + 1) + j, q = p + N + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); g.setIndex(idx); g.computeVertexNormals();
    weld(body, { geo: g }, part(small.FAN, o.col || '#f3b7a4', 0, 0.012, -0.15, [0.2, 0.022, 0.09], [0, PI, 0], o.band || '#d9806c'));      // (and the two ears beside its hinge)
    return {};
  },
  // ---- the meadow and the hive ----
  // a cicada, drawn as if it lay on the ground: a town turns it up against the bark
  cicada({ body, weld }) {
    const C = '#6f6a3e', D = '#3c3a20', L = '#b9a85e', E = '#c0392b';
    weld(body, skin([[0, 0.05, -0.2, 0.014], [0, 0.058, -0.11, 0.05], [0, 0.064, 0.0, 0.064]], (u) => (Math.round(u * 9) % 2 ? C : '#565330'), { n: 11, m: 6 }), skin([[0, 0.066, 0.0, 0.066], [0, 0.07, 0.07, 0.073], [0, 0.066, 0.12, 0.058]], (u, v) => (v.y > 0.45 && Math.abs(v.x) < 0.5 && Math.abs(v.x) > 0.16 ? L : C), { n: 14, m: 3 }), part(BALL, C, 0, 0.062, 0.152, [0.078, 0.038, 0.036], undefined, D), part(BEAD, L, 0, 0.075, 0.176, [0.026, 0.022, 0.018], undefined, D),
      two((s) => [part(BEAD, E, s * 0.078, 0.074, 0.156, 0.021, undefined, '#7a1d14'), part(GLINT, WHITE, s * 0.084, 0.088, 0.167, 0.005), thorn([s * 0.024, 0.08, 0.18], [s * 0.045, 0.095, 0.23], 0.004, D), part(small.PETAL[side(s)], '#dfeee8', s * 0.052, 0.092, -0.09, [0.44, 0.007, 0.15], [0.7, s * 1.46, 0], '#8fb3aa'), skin([[s * 0.04, 0.128, 0.09, 0.007], [s * 0.05, 0.122, -0.08, 0.006], [s * 0.045, 0.1, -0.28, 0.004]], D, { n: 4, m: 2 }),
        [[0.11, 0.09], [0.04, -0.02], [-0.03, -0.1]].map(([z, e]) => [skin([[s * 0.045, 0.045, z, 0.011], [s * 0.115, 0.052, z + e * 0.6, 0.009], [s * 0.14, 0.006, z + e, 0.005]], C, { n: 5, m: 1, bleed: D })])]));
    return {};
  },
  // a bee, or (o.bumble) a bumblebee: rounder, with a white tail. In the air
  bee({ o, body, weld }) {
    const Y = '#f4b82c', B = o.bumble, k = B ? 1.25 : 1;
    weld(body, winged(o, [0.012, 0.03 * k, 0.015, 0.5], [skin([[0, -0.012, -0.12, 0.018], [0, -0.004, -0.06, 0.05 * k], [0, 0.0, 0.0, 0.052 * k]], (u) => (B && u < 0.12 ? '#fbf6ea' : Math.round(u * 7) % 2 ? INK : Y), { n: 9, m: 7 }), skin([[0, 0.004, 0.025, 0.045 * k], [0, 0.008, 0.065, 0.042 * k]], B ? INK : '#c88a2a', { n: 8, m: 1, bleed: '#5b3c12' }), part(BALL, INK, 0, 0.0, 0.115 * k, [0.036, 0.036, 0.03]), two((s) => [part(BEAD, '#4b3a34', s * 0.026, 0.008, 0.128 * k, [0.016, 0.02, 0.016]), part(GLINT, WHITE, s * 0.03, 0.018, 0.143 * k, 0.005), thorn([s * 0.012, 0.03, 0.125 * k], [s * 0.032, 0.066, 0.17 * k], 0.005, INK)])],
      (s) => [part(small.PETAL[side(s)], '#dcecf2', s * 0.08, 0.004, 0.0, [0.16, 0.007, 0.076], [0, s * 0.3, 0], '#8db4c6'), part(small.PETAL[side(s)], '#cfe3ec', s * 0.058, 0, -0.045, [0.115, 0.007, 0.054], [0, s * 0.55, 0], '#8db4c6')]));
    return {};
  },
  // one wing of a butterfly, spread from its root (o.right), and its body: they beat, so a town hangs them up on their own
  butterwing({ o, body, weld }) {
    const s = o.right ? 1 : -1, C = o.col || '#f39a2c', D = o.edge || '#3a2a24', g = small.BUTTERFLY[side(s)];
    weld(body, part(g, D, s * 0.5, 0, 0, [1, 0.03, 1.1]), part(g, C, s * 0.45, 0.004, 0, [0.84, 0.034, 0.88], undefined, o.bleed), [[0.8, 0.36, 0.05], [0.7, 0.2, 0.034], [0.62, -0.3, 0.05]].map(([x, z, r]) => part(BEAD, o.spot || '#fff4dc', s * x, 0.018, z, [r, 0.012, r])), skin([[s * 0.06, 0.02, 0.05, 0.012], [s * 0.3, 0.021, 0.2, 0.01], [s * 0.6, 0.021, 0.36, 0.006]], D, { n: 4, m: 1 }));
    return {};
  },
  butterbody({ body, weld }) {
    const K = '#2f2622';
    weld(body, skin([[0, 0, -0.42, 0.03], [0, 0.0, -0.18, 0.06], [0, 0.01, 0.1, 0.07], [0, 0.015, 0.26, 0.055]], K, { n: 8 }), part(BEAD, K, 0, 0.02, 0.34, 0.06), two((s) => [skin([[s * 0.02, 0.05, 0.38, 0.01], [s * 0.1, 0.12, 0.58, 0.009], [s * 0.2, 0.14, 0.72, 0.008]], K, { n: 4, m: 2 }), part(BEAD, K, s * 0.205, 0.142, 0.73, 0.022)]));
    return {};
  },
  mantis({ body, weld }) {
    const C = '#6cb23a', D = '#3d7420', L = '#a9d468';
    weld(body, skin([[0, 0.13, -0.32, 0.014], [0, 0.14, -0.18, 0.044], [0, 0.17, -0.02, 0.042], [0, 0.2, 0.04, 0.022]], C, { n: 9, bleed: D }), wing(1, 0, 0.18, -0.16, [0.06, 0.08, 0.38], C, D, 0.12, 0), skin([[0, 0.19, 0.02, 0.022], [0, 0.3, 0.075, 0.017], [0, 0.4, 0.11, 0.02]], C, { n: 8, bleed: D }),
      part(BALL, C, 0, 0.44, 0.125, [0.03, 0.032, 0.028], undefined, D), part(CONE, C, 0, 0.408, 0.145, [0.024, 0.045, 0.02], [PI - 0.35, 0, 0], D), two((s) => [part(BALL, L, s * 0.04, 0.456, 0.13, [0.022, 0.026, 0.022], undefined, D), part(BEAD, INK, s * 0.05, 0.457, 0.146, 0.008), thorn([s * 0.012, 0.468, 0.14], [s * 0.075, 0.6, 0.2], 0.005, D),
        skin([[s * 0.018, 0.36, 0.1, 0.014], [s * 0.05, 0.27, 0.16, 0.016], [s * 0.045, 0.32, 0.24, 0.013]], C, { n: 6, m: 2, bleed: D }), skin([[s * 0.045, 0.32, 0.24, 0.013], [s * 0.042, 0.24, 0.215, 0.009], [s * 0.04, 0.2, 0.2, 0.004]], D, { n: 5, m: 1 }), [0.29, 0.265].map((y) => thorn([s * 0.046, y, 0.225], [s * 0.046, y - 0.005, 0.19], 0.005, D)),
        [[0.02, 0.12, 0.13], [-0.04, -0.12, 0.13]].map(([z, e, y]) => [skin([[s * 0.02, 0.17, z, 0.01], [s * 0.13, 0.24, z + e * 0.6, 0.008], [s * 0.19, 0.012, z + e * 1.2, 0.005]], C, { n: 5, m: 1, bleed: D }), thorn([s * 0.19, 0.012, z + e * 1.2], [s * 0.225, 0.004, z + e * 1.4], 0.006, D)])]));
    return {};
  },
};

// one animal at rest, all its groups together as one shape with its colours in it. o.part: 'hd' is only what hangs on that joint, as it hangs there (the
// joint's own place is userData.at), o.but: 'hd' is all the rest
const made = new Map();
export function beast(kind, o = {}) {
  const key = kind + JSON.stringify(o); if (made.has(key)) return made.get(key); o = { ...o };
  const root = new THREE.Group(), pieces = [], grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }, body = grp(root, 0, 0, 0);
  const groups = (BEASTS[kind] || MORE[kind])({ o, root, body, grp, weld: (parent, ...parts) => { for (const q of parts.flat(9)) if (q) pieces.push([parent, q]); } });
  o.pose?.(groups); root.updateMatrixWorld(true);
  const J = groups[o.part || o.but], on = (g) => { for (; g; g = g.parent) if (g === J) return true; return false; }, home = o.part ? J.matrixWorld.clone().invert() : null;
  const c = new THREE.Color(), all = pieces.filter(([g]) => g.visible && (!J || on(g) === !!o.part)).map(([g, q]) => {
    const f = q.geo.index ? q.geo.toNonIndexed() : q.geo.clone(), n = f.attributes.position.count, out = new THREE.BufferGeometry(); if (q.m) f.applyMatrix4(q.m); f.applyMatrix4(g.matrixWorld); if (home) f.applyMatrix4(home);
    const tone = (hex) => { c.set(hex); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); return new THREE.BufferAttribute(a, 3); };
    out.setAttribute('position', f.attributes.position); out.setAttribute('normal', f.attributes.normal); out.setAttribute('tint', f.attributes.tint || tone(q.col)); out.setAttribute('dark', q.bleed ? tone(q.bleed) : f.attributes.dark || tone(q.col)); return out;
  });
  const g = mergeGeometries(all); g.computeBoundingBox(); g.userData.at = J ? new THREE.Vector3().setFromMatrixPosition(J.matrixWorld) : new THREE.Vector3(...(o.at || [0, 0, 0]));
  Object.assign(g.userData, { kind, o, joints: Object.keys(groups || {}).filter((k) => groups[k]?.isObject3D) }); made.set(key, g); return g;      // (what it is, for whoever is given the shape: Builder.add, and what makes it live below)
}

// ---- animals that a town moves itself ----
// All of them fill a group g that stands where the animal is at first; tag is the word that colours it, s its size, hull how thick its outline is.
function mesh(geo, tag, parent, g, s, hull) {
  const at = g.getWorldPosition(new THREE.Vector3()), m = new THREE.Mesh(paintGeo(geo, { seed: at.toArray(), radius: at.lengthSq() > 0.01 ? 12 : 400, dur: 2.8, hatch: g.userData.hatch ?? 0.45, pool: g.userData.pool ?? 0 }), washMat(tag));      // (the colour spreads from where it is)
  m.scale.setScalar(s); if (hull) addHull(m, hull); parent.add(m);
  const u = geo.userData, role = u.o.part ? 'head' : u.o.only && u.o.only !== 'body' ? 'wing' : u.o.but || u.o.only ? 'body' : 'whole';
  living.push({ m, kind: u.kind, role, size: s * (g.userData.size || 1), ph: (living.length * 2.399) % 6.283, s0: null, yaw: 0, to: 0, next: 0, hop: 9, peck: 9 });
  return m;
}
const hung = (geo, tag, g, s, hull) => { const w = new THREE.Group(); w.position.copy(geo.userData.at).multiplyScalar(s); g.add(w); mesh(geo, tag, w, g, s, hull); return w; };
// one that moves in one piece (a swan, a trout)
export const moving = (kind, o, tag, g, s = 1, hull = 1.2) => mesh(beast(kind, o), tag, g, g, s, hull);
// one that turns a joint, mostly its head ('hd'): returns the group to turn
export const jointed = (kind, o, joint, tag, g, s = 1, hull = 1.2) => { moving(kind, { ...o, but: joint }, tag, g, s, hull); return hung(beast(kind, { ...o, part: joint }), tag, g, s, hull); };
// one that beats its wings (an eagle, a swallow, a bee, a bat): returns [left, right], to be turned by their rotation.z, one the opposite of the other
export const winging = (kind, o, tag, g, s = 1, hull = 1.1) => { moving(kind, { ...o, only: 'body' }, tag, g, s, hull); return ['left', 'right'].map((only) => hung(beast(kind, { ...o, only }), tag, g, s, hull)); };
// a butterfly: o.col and the other colours are those of its wings; s is how long one wing is
export const butterfly = (o, tag, g, s = 0.42, hull = 0.9) => { moving('butterbody', {}, tag, g, s, hull); return [false, true].map((right) => hung(beast('butterwing', { ...o, right }), tag, g, s, hull)); };
// ---- every one of them lives ----
// A town sets many animals down and moves only a few of them itself (an eagle circles, a rooster pecks). The rest used to stand as they were
// drawn, for ever: a bear, a wolf, a goat on its rock, in a town where everything else had come alive. So each animal that is a figure of its own
// (whatever moving, jointed and winging make, and whatever a town hands to its builder as a plain shape: see Builder.creature) breathes and stirs
// by its kind once the town is alive: its head looks about (a bird's in quick turns, an owl's far round), it grazes or pecks, a frog hops on the
// spot, a snail stretches, a bat sways where it hangs. All of it is laid on the drawing itself, inside the group a town may be moving, so the two
// never fight; and nothing is touched before the finale, when everything is a sketch that stands still.
const living = [];
const BIRDS = new Set(['owl', 'gull', 'sparrow', 'pigeon', 'woodpecker', 'goose', 'duck', 'heron', 'crow', 'kingfisher', 'cuckoo', 'grouse', 'vulture', 'rooster', 'pheasant', 'partridge', 'eagle', 'swallow', 'swan', 'raptor']);
const GRAZE = new Set(['goat', 'sheep', 'donkey', 'roe', 'deer', 'horse', 'boar', 'hare']), PECK = new Set(['sparrow', 'pigeon', 'rooster', 'pheasant', 'partridge', 'grouse', 'crow', 'goose', 'duck']), SMALL = new Set(['hedgehog', 'mole', 'marten', 'badger', 'beaver', 'otter', 'squirrel', 'hare', 'fox', 'dormouse']);
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }, ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function enliven(time, dt, life) {
  if (!(life > 0.5)) return;
  const k = (rate) => 1 - Math.exp(-rate * dt);
  for (const e of living) {
    const { m, kind, role, ph } = e, t = time + ph; if (!m.parent) continue;
    if (!e.s0) e.s0 = m.scale.clone();
    if (role === 'wing') continue;      // (wings are their town's to beat)
    const bird = BIRDS.has(kind);
    if (role === 'head') {
      if (bird) {      // a quick turn, held, another: and now and then a peck at the ground
        if (time > e.next) { const n = Math.floor(time * 3 + ph * 7); e.next = time + 0.5 + 1.9 * hash(n); e.to = (hash(n + 0.5) - 0.5) * (kind === 'owl' ? 2.6 : 1.3); if (PECK.has(kind) && hash(n + 0.25) < 0.3) e.peck = 0; }
        e.yaw += (e.to - e.yaw) * k(kind === 'owl' ? 9 : 18); e.peck += dt;
        const peck = e.peck < 0.5 ? Math.sin(Math.PI * e.peck / 0.5) ** 2 : 0;
        m.rotation.set(0.05 * Math.sin(t * 1.3) + 0.75 * peck, e.yaw * (1 - peck), 0.06 * Math.sin(t * 0.9));
      } else {      // a slow look about; those that graze put their heads down to it for a while
        const graze = GRAZE.has(kind) ? ease(Math.sin(t * 0.33) * 2.2 - 0.9) : 0, chew = graze * Math.sin(t * 7) * 0.035;
        m.rotation.set(0.08 * Math.sin(t * 0.7) + 0.34 * graze + chew, (0.42 * Math.sin(t * 0.37) + 0.12 * Math.sin(t * 1.13)) * (1 - 0.7 * graze), 0.05 * Math.sin(t * 0.53));
      }
      continue;
    }
    // the body: breath, and what its kind does where it stands
    let sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, y = 0, z = 0;
    const breath = Math.sin(t * (bird || SMALL.has(kind) ? 3.1 : 1.7));
    if (kind === 'frog') { e.hop += dt; if (e.hop > 4.5 + 4 * hash(Math.floor(time * 0.2) + ph)) e.hop = 0; const h = e.hop < 0.5 ? Math.sin(Math.PI * e.hop / 0.5) : 0; y = 0.22 * h; rx = -0.35 * h * Math.cos(Math.PI * e.hop / 0.5); sy = 1 + 0.035 * (1 + Math.sin(t * 5.5)); sx = 1 + 0.02 * (1 + Math.sin(t * 5.5)); }
    else if (kind === 'snail') { sz = 1 + 0.07 * Math.sin(t * 0.8); z = 0.03 * Math.sin(t * 0.4); ry = 0.1 * Math.sin(t * 0.23); }
    else if (kind === 'scallop') { sy = 1 + 0.2 * Math.max(0, Math.sin(t * 1.4)) ** 3; }
    else if (kind === 'urchin') { sx = sy = sz = 1 + 0.045 * Math.sin(t * 1.5); ry = 0.3 * Math.sin(t * 0.2); }
    else if (kind === 'cicada') { const song = ease(Math.sin(t * 0.7) * 2); rz = 0.035 * song * Math.sin(time * 190); sy = 1 + 0.05 * song * Math.sin(time * 60); ry = 0.08 * Math.sin(t * 0.4); }
    else if (kind === 'mantis') { rz = 0.11 * Math.sin(t * 1.1); ry = 0.18 * Math.sin(t * 0.31); rx = 0.05 * Math.sin(t * 0.77); }
    else if (kind === 'bat') { rz = 0.12 * Math.sin(t * 1.3); rx = 0.06 * Math.sin(t * 0.9); sx = 1 + 0.03 * Math.sin(t * 9) * ease(Math.sin(t * 0.5) * 3); }
    else if (kind === 'crayfish' || kind === 'crab') { ry = 0.14 * Math.sin(t * 0.6); rx = 0.05 * Math.sin(t * 1.7); z = 0.025 * Math.sin(t * 0.45); }
    else if (kind === 'turtle') { ry = 0.07 * Math.sin(t * 0.3); rx = 0.03 * Math.sin(t * 0.5); sy = 1 + 0.012 * breath; }
    else if (kind === 'lizard') { const up = ease(Math.sin(t * 0.9) * 3 - 1.6); rx = -0.16 * up * (0.6 + 0.4 * Math.sin(t * 9)); sy = 1 + 0.02 * breath; }
    else if (kind === 'swan' || kind === 'dolphin' || kind === 'fish' || kind === 'river' || kind === 'jellyfish' || kind === 'octopus') { rz = 0.03 * Math.sin(t * 0.8); rx = 0.025 * Math.sin(t * 0.6); }      // (on or in the water: it rocks with it)
    else if (bird) { sy = 1 + 0.02 * breath; sx = 1 + 0.015 * breath; rx = 0.035 * Math.sin(t * 2.3); if (role === 'whole') { e.hop += dt; if (e.hop > 3 + 5 * hash(Math.floor(time * 0.25) + ph)) e.hop = 0; ry = 0.35 * Math.sin(t * 0.5) + (e.hop < 0.25 ? 0.2 * Math.sin(Math.PI * e.hop / 0.25) : 0); y = e.hop < 0.25 ? 0.05 * Math.sin(Math.PI * e.hop / 0.25) : 0; } }
    else if (kind === 'gallop') { const b = Math.sin(t * 7.5); rx = 0.07 * b; y = 0.07 * Math.abs(Math.cos(t * 7.5)); rz = 0.02 * Math.sin(t * 3.75); }      // (a horse drawn in full gallop: it bounds where it is, rocking from its forelegs to its hind legs)
    else if (kind === 'horse') { const toss = ease(Math.sin(t * 0.41) * 4 - 2.9); sy = 1 + 0.016 * breath; sx = 1 + 0.012 * breath; rz = 0.022 * Math.sin(t * 0.55); ry = 0.07 * Math.sin(t * 0.23); rx = 0.02 * Math.sin(t * 0.8) - 0.06 * toss * Math.abs(Math.sin(t * 5)); }      // (weight from side to side, a look round, and now and then it throws its head up)
    else { sy = 1 + (SMALL.has(kind) ? 0.03 : 0.018) * breath; sx = 1 + 0.012 * breath; rz = 0.014 * Math.sin(t * 0.6); if (role === 'whole') { ry = 0.05 * Math.sin(t * 0.29); rx = 0.02 * Math.sin(t * 0.83); } if (SMALL.has(kind)) rx += 0.03 * Math.sin(t * 6) * ease(Math.sin(t * 0.8) * 2); }      // (weight from one side to the other; the small ones sniff)
    m.scale.set(e.s0.x * sx, e.s0.y * sy, e.s0.z * sz); m.rotation.set(rx, ry, rz); m.position.set(0, y * e.size, z * e.size);
  }
}
// An animal a town sets down as a plain shape (A(beast('bear'), ...)) is not drawn into the town with its stones: it becomes a figure of its own,
// its head on a joint where its kind has one, exactly where and as large as the town put it
Builder.creature = (scene, { geo, W, o, pieces, kind: hand, at }) => {
  if (pieces) {      // drawn by hand, piece by piece: each piece as it was, in a group that stands where the animal does
    const g = new THREE.Group(); g.position.set(...at); scene.add(g); g.updateMatrixWorld(); const inv = g.matrixWorld.clone().invert();
    for (const q of pieces) {
      const m = new THREE.Mesh(paintGeo(q.geo, { col: q.o.col, bleed: q.o.bleed ?? q.o.col, seed: at, radius: 12, dur: 2.8, hatch: q.o.hatch ?? 1, pool: q.o.pool ?? 0, pat: q.o.pat ?? 0, ps: q.o.ps ?? 1 }), washMat(q.o.tag));
      inv.clone().multiply(q.W).decompose(m.position, m.quaternion, m.scale); if (q.o.hull ?? ((q.o.edge ?? 0) >= 40 && q.o.ink !== false)) addHull(m, 1.2); g.add(m);
    }
    return lives(g, hand, 1);
  }
  const { kind, o: opt, joints } = geo.userData, g = new THREE.Group(); W.decompose(g.position, g.quaternion, g.scale); g.userData = { hatch: o.hatch ?? 1, pool: o.pool ?? 0, size: Math.abs(g.scale.y) }; scene.add(g); g.updateMatrixWorld();
  const joint = ['hd', 'neck'].find((j) => joints.includes(j)), hull = o.hull === false || o.ink === false && !o.hull ? 0 : 1.2;
  if (joint && !opt.only && !opt.part && !opt.but) jointed(kind, opt, joint, o.tag, g, 1, hull); else mesh(geo, o.tag, g, g, 1, hull);
  return g;
};
// a figure a town has built by hand (Trebinje's bat under the cellar arch): it lives as one of that kind. What it is made of goes into a group of
// its own inside it, so that the way its town has turned it stays as it is
export function lives(g, kind, size = 1) {
  const inner = new THREE.Group(); while (g.children.length) inner.add(g.children[0]); g.add(inner);
  living.push({ m: inner, kind, role: 'whole', size, ph: (living.length * 2.399) % 6.283, s0: null, yaw: 0, to: 0, next: 0, hop: 9, peck: 9 }); return g;
}
export const KINDS = [...Object.keys(BEASTS), ...Object.keys(MORE)].filter((k) => k !== 'cat' && k !== 'dog');      // (those two live from the start: src/people.js)
