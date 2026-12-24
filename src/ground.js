// What is drawn under a spot: an index of the town's own painted triangles (not the simpler shapes the bird bumps into),
// looked up by place. So the bird's shadow and the landing ring can be laid exactly on the drawing: over a ridge, round a
// dome, down a step, never in the air and never through anything.
// It is built once, as the town opens (a hundredth of a second or two), and then answers at once.
import { tags, shared } from './paper.js';

const CELL = 4, FLAT = 0.12;      // metres; and how much a surface must face up to be ground (less than that: a wall)

export function createGround(reach) {
  const N = Math.ceil((reach * 2) / CELL), O = -N * CELL / 2, at = (v) => Math.floor((v - O) / CELL), P = [], W = [], S = [];      // P: positions, W: sway, S: seeds, of each painted mesh
  const clampN = (v) => Math.max(0, Math.min(N - 1, v)), kind = () => ({ M: [], V: [], box: [] }); let ask = 0;

  // every triangle, sorted into what faces up (the ground, the roofs) and what stands upright (walls)
  const level = kind(), upright = kind(), below = [];
  function enter(k, m, i, turned) {
    const p = P[m], x0 = at(Math.min(p[i], p[i + 3], p[i + 6])), x1 = at(Math.max(p[i], p[i + 3], p[i + 6])), z0 = at(Math.min(p[i + 2], p[i + 5], p[i + 8])), z1 = at(Math.max(p[i + 2], p[i + 5], p[i + 8]));
    if (x1 < 0 || z1 < 0 || x0 >= N || z0 >= N) return; k.M.push(m); k.V.push(i + turned); k.box.push(clampN(x0), clampN(x1), clampN(z0), clampN(z1));
  }
  for (const t of Object.values(tags)) {
    if (!t.mesh || t.name === 'sky' || t.name === 'sun') continue;
    const g = t.mesh.geometry.attributes, m = P.length, p = g.position.array; P.push(p); W.push(g.aAni.array); S.push(g.aSeed.array);
    for (let i = 0; i < p.length; i += 9) {
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-7) continue;
      if (ny >= FLAT * l) enter(level, m, i, 0); else if (ny > -FLAT * l) enter(upright, m, i, 0); else if (l > 0.5 && ny < -0.3 * l) below.push(m, i);
    }
  }
  // listed by the squares of the map that they touch
  function listed({ M, V, box }) {
    const start = new Uint32Array(N * N + 1);
    for (let t = 0, b = 0; t < M.length; t++, b += 4) for (let z = box[b + 2]; z <= box[b + 3]; z++) for (let x = box[b]; x <= box[b + 1]; x++) start[z * N + x + 1]++;
    for (let i = 0; i < N * N; i++) start[i + 1] += start[i];
    const list = new Uint32Array(start[N * N]), put = start.slice();
    for (let t = 0, b = 0; t < M.length; t++, b += 4) for (let z = box[b + 2]; z <= box[b + 3]; z++) for (let x = box[b]; x <= box[b + 1]; x++) list[put[z * N + x]++] = t;
    return { mesh: Uint16Array.from(M), first: Uint32Array.from(V), seen: new Uint32Array(M.length), start, list };      // (first: its first number in P; and 1 more if it is to be turned round)
  }
  let up = listed(level); const wall = listed(upright);
  // some roofs (Sarajevo's) are inside out: they face down, yet the sky is right above them. They are turned round
  function open(x, y, z) {
    const cx = at(x), cz = at(z); if (cx < 0 || cz < 0 || cx >= N || cz >= N) return false;
    for (let c = cz * N + cx, i = up.start[c]; i < up.start[c + 1]; i++) {
      const t = up.list[i], p = P[up.mesh[t]], j = up.first[t], ux = p[j + 3] - p[j], uz = p[j + 5] - p[j + 2], vx = p[j + 6] - p[j], vz = p[j + 8] - p[j + 2], d = uz * vx - ux * vz, wx = x - p[j], wz = z - p[j + 2], a = (wz * vx - wx * vz) / d, b = (uz * wx - ux * wz) / d;
      if (a >= 0 && b >= 0 && a + b <= 1 && p[j + 1] + a * (p[j + 4] - p[j + 1]) + b * (p[j + 7] - p[j + 1]) > y + 0.002) return false;
    }
    return true;
  }
  const had = level.M.length; for (let k = 0; k < below.length; k += 2) {
    const m = below[k], i = below[k + 1], p = P[m], x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
    let n = open(x, y, z) ? 1 : 0; for (let j = 0; j < 9 && n > j / 3 - 1; j += 3) if (open((x + p[i + j]) / 2, (y + p[i + j + 1]) / 2, (z + p[i + j + 2]) / 2)) n++; if (n > 2) enter(level, m, i, 1);
  }
  if (level.M.length > had) up = listed(level);

  // one triangle as it stands now (leaves rustle and awnings sway once the town is alive: the same sums as in the shader,
  // paper.js SWAY); false for what drifts away (clouds) or boils (foam)
  const T = new Float64Array(9);
  function read(m, i) {
    const p = P[m], turned = i % 9; i -= turned; for (let j = 0; j < 9; j++) T[j] = p[i + j];
    const life = shared.uLife.value; if (!(life > 0)) { if (turned) turn(); return true; }
    const w = W[m], s = S[m], q = shared.uTime.value;
    for (let j = 0; j < 3; j++) {
      const v = i / 3 + j, k = w[v * 4 + 3]; if (k === 0) continue; if (k < 0 || k >= 10) return false;
      const a = (k >= 1 ? 0.1 : Math.min(k, 0.2)) * life, ph = s[v * 3] * 0.37 + s[v * 3 + 2] * 0.51, y = T[j * 3 + 1];
      T[j * 3] += (Math.sin(q * 1.3 + ph + y * 0.7) * 0.75 + Math.sin(q * 2.3 + ph * 1.7 + T[j * 3 + 2] * 0.9) * 0.25) * a * 0.6;
      T[j * 3 + 2] += Math.cos(q * 1.05 + ph * 1.3 + y * 0.6 + T[j * 3] * 0.4) * a * 0.35;
    }
    if (turned) turn(); return true;
  }
  function turn() { for (let j = 3; j < 6; j++) { const v = T[j]; T[j] = T[j + 3]; T[j + 3] = v; } }

  // the highest drawn surface at this spot that is not above y: fills hit (its height, the way it faces) and says if there is one
  const hit = { y: 0, nx: 0, ny: 1, nz: 0 };
  function under(x, z, y) {
    const cx = at(x), cz = at(z); if (cx < 0 || cz < 0 || cx >= N || cz >= N) return false;
    let best = -1e9; const c = cz * N + cx, w = shared.uLife.value > 0 ? 0.15 : 0, x0 = x - w, x1 = x + w, z0 = z - w, z1 = z + w;      // (w: no leaf sways further than this)
    for (let i = up.start[c], e = up.start[c + 1]; i < e; i++) {
      const t = up.list[i], f = up.first[t], j = f - (f % 9), p = P[up.mesh[t]];
      if ((p[j] < x0 && p[j + 3] < x0 && p[j + 6] < x0) || (p[j] > x1 && p[j + 3] > x1 && p[j + 6] > x1) || (p[j + 2] < z0 && p[j + 5] < z0 && p[j + 8] < z0) || (p[j + 2] > z1 && p[j + 5] > z1 && p[j + 8] > z1)) continue;      // (nearly all of them: not here)
      if (!read(up.mesh[t], f)) continue;
      const ux = T[3] - T[0], uz = T[5] - T[2], vx = T[6] - T[0], vz = T[8] - T[2], d = uz * vx - ux * vz; if (d <= 1e-9) continue;
      const wx = x - T[0], wz = z - T[2], a = (wz * vx - wx * vz) / d, b = (uz * wx - ux * wz) / d; if (a < 0 || b < 0 || a + b > 1) continue;
      const uy = T[4] - T[1], vy = T[7] - T[1], hy = T[1] + a * uy + b * vy;
      if (hy <= y && hy > best) { best = hy; const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, l = 1 / Math.sqrt(nx * nx + d * d + nz * nz); hit.nx = nx * l; hit.ny = d * l; hit.nz = nz * l; }
    }
    hit.y = best; return best > -1e8;
  }

  // the piece of a triangle (corner after corner in A) on one side of a plane
  let A = new Float64Array(36), B = new Float64Array(36);
  function cut(n, axis, v, sign) {
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = ((i + 1) % n) * 3, da = (A[a + axis] - v) * sign, db = (A[b + axis] - v) * sign;
      if (da >= 0) { B[k++] = A[a]; B[k++] = A[a + 1]; B[k++] = A[a + 2]; }
      if ((da >= 0) !== (db >= 0)) { const u = da / (da - db); B[k++] = A[a] + (A[b] - A[a]) * u; B[k++] = A[a + 1] + (A[b + 1] - A[a + 1]) * u; B[k++] = A[a + 2] + (A[b + 2] - A[a + 2]) * u; }
    }
    const t = A; A = B; B = t; return k / 3;
  }
  // a triangle cut to a square, r to each side of x, z (0: none of it is inside, or none between these two heights). The
  // square may slide as it goes down: lx, lz metres for every metre below y0 (a light that falls at a slant)
  function inSquare(ix, t, x, z, r, top, bottom, lx, lz, y0) {
    const p = P[ix.mesh[t]], j = ix.first[t] - (ix.first[t] % 9), lo = Math.min(p[j + 1], p[j + 4], p[j + 7]), hi = Math.max(p[j + 1], p[j + 4], p[j + 7]); if (lo > top || hi < bottom) return 0;
    const xa = x + lx * (y0 - lo), xb = x + lx * (y0 - hi), za = z + lz * (y0 - lo), zb = z + lz * (y0 - hi);
    if (Math.min(p[j], p[j + 3], p[j + 6]) > Math.max(xa, xb) + r || Math.max(p[j], p[j + 3], p[j + 6]) < Math.min(xa, xb) - r || Math.min(p[j + 2], p[j + 5], p[j + 8]) > Math.max(za, zb) + r || Math.max(p[j + 2], p[j + 5], p[j + 8]) < Math.min(za, zb) - r) return 0;
    if (!read(ix.mesh[t], ix.first[t])) return 0;
    for (let q = 0; q < 9; q += 3) { A[q] = T[q] - lx * (y0 - T[q + 1]); A[q + 1] = T[q + 1]; A[q + 2] = T[q + 2] - lz * (y0 - T[q + 1]); }
    let c = cut(3, 0, x - r, 1); if (c) c = cut(c, 0, x + r, -1); if (c) c = cut(c, 2, z - r, 1); if (c) c = cut(c, 2, z + r, -1); if (c) c = cut(c, 1, top, -1); if (c) c = cut(c, 1, bottom, 1); return c;
  }

  // every piece of ground inside a square and between two heights, written into out as triangles, three numbers a corner, just
  // as it lies; with a slanting light also the walls that face it. Returns how many corners (more than max: not all of it had
  // room).
  function patch(x, z, r, top, bottom, out, max, lx = 0, lz = 0, y0 = 0) {
    const xa = x + lx * (y0 - top), xb = x + lx * (y0 - bottom), za = z + lz * (y0 - top), zb = z + lz * (y0 - bottom);
    const x0 = Math.max(0, at(Math.min(xa, xb) - r)), x1 = Math.min(N - 1, at(Math.max(xa, xb) + r)), z0 = Math.max(0, at(Math.min(za, zb) - r)), z1 = Math.min(N - 1, at(Math.max(za, zb) + r)); let n = 0;
    for (let w = 0; w < (lx || lz ? 2 : 1); w++) {
      const ix = w ? wall : up; ask++;
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) for (let i = ix.start[cz * N + cx], e = ix.start[cz * N + cx + 1]; i < e; i++) {
        const t = ix.list[i]; if (ix.seen[t] === ask) continue; ix.seen[t] = ask;
        const c = inSquare(ix, t, x, z, r, top, bottom, lx, lz, y0); if (c < 3) continue;
        if (w) { const ux = T[3] - T[0], uy = T[4] - T[1], uz = T[5] - T[2], vx = T[6] - T[0], vy = T[7] - T[1], vz = T[8] - T[2]; if ((uy * vz - uz * vy) * lx + (ux * vy - uy * vx) * lz >= 0) continue; }
        if (n + (c - 2) * 3 > max) return max + 1;
        for (let k = 1; k < c - 1; k++) for (let q = 0; q < 3; q++) { const v = (q ? k + q - 1 : 0) * 3, d = y0 - A[v + 1]; out[n * 3] = A[v] + lx * d; out[n * 3 + 1] = A[v + 1]; out[n * 3 + 2] = A[v + 2] + lz * d; n++; }
      }
    }
    return n;
  }

  // does anything drawn stand here: within r of this spot, somewhere between low and high above the plane that lies through it?
  function crowded(x, y, z, nx, ny, nz, r, low, high) {
    const tilt = (r * 1.42 * Math.sqrt(1 - ny * ny)) / ny, x0 = Math.max(0, at(x - r)), x1 = Math.min(N - 1, at(x + r)), z0 = Math.max(0, at(z - r)), z1 = Math.min(N - 1, at(z + r));
    for (let w = 0; w < 2; w++) {
      const ix = w ? wall : up; ask++;
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) for (let i = ix.start[cz * N + cx], e = ix.start[cz * N + cx + 1]; i < e; i++) {
        const t = ix.list[i]; if (ix.seen[t] === ask) continue; ix.seen[t] = ask;
        const c = inSquare(ix, t, x, z, r, y + tilt + high, y - tilt + low, 0, 0, 0); if (!c) continue;
        let lo = 1e9, hi = -1e9; for (let q = 0; q < c * 3; q += 3) { const h = (A[q] - x) * nx + (A[q + 1] - y) * ny + (A[q + 2] - z) * nz; if (h < lo) lo = h; if (h > hi) hi = h; }
        if (hi > low && lo < high) return true;
      }
    }
    return false;
  }
  // how far one can see from a towards b: 1 if nothing drawn stands between them, else where on the way the first thing does (0 to 1)
  function sight(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, wx = Math.abs(CELL / dx), wz = Math.abs(CELL / dz), ex = at(b.x), ez = at(b.z); let cx = at(a.x), cz = at(a.z), best = 1;
    let tx = ((cx + (sx > 0 ? 1 : 0)) * CELL + O - a.x) / dx, tz = ((cz + (sz > 0 ? 1 : 0)) * CELL + O - a.z) / dz; if (!(tx >= 0)) tx = Infinity; if (!(tz >= 0)) tz = Infinity; ask++;
    for (let go = 0; go < 4 * N; go++) {
      if (cx >= 0 && cz >= 0 && cx < N && cz < N) for (let w = 0; w < 2; w++) {
        const ix = w ? wall : up;
        for (let i = ix.start[cz * N + cx], e = ix.start[cz * N + cx + 1]; i < e; i++) {
          const t = ix.list[i]; if (ix.seen[t] === ask) continue; ix.seen[t] = ask; if (!read(ix.mesh[t], ix.first[t])) continue;
          const ux = T[3] - T[0], uy = T[4] - T[1], uz = T[5] - T[2], vx = T[6] - T[0], vy = T[7] - T[1], vz = T[8] - T[2], hx = dy * vz - dz * vy, hy = dz * vx - dx * vz, hz = dx * vy - dy * vx, d = ux * hx + uy * hy + uz * hz; if (Math.abs(d) < 1e-12) continue;
          const qx = a.x - T[0], qy = a.y - T[1], qz = a.z - T[2], u = (qx * hx + qy * hy + qz * hz) / d; if (u < 0 || u > 1) continue;
          const kx = qy * uz - qz * uy, ky = qz * ux - qx * uz, kz = qx * uy - qy * ux, v = (dx * kx + dy * ky + dz * kz) / d; if (v < 0 || u + v > 1) continue;
          const far = (vx * kx + vy * ky + vz * kz) / d; if (far > 0 && far < best) best = far;
        }
      }
      if (best <= Math.min(tx, tz) || (cx === ex && cz === ez)) break; if (tx < tz) { cx += sx; tx += wx; } else { cz += sz; tz += wz; }
    }
    return best;
  }
  return { under, hit, patch, crowded, sight };
}
