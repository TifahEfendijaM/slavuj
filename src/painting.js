// The town's painting in the journal. Underneath lies a pencil drawing, worked out from the painting itself; a wide brush
// lays the colours over it from the left, stroke under stroke, as far as the player has got. Where a stroke ends the brush
// runs dry: the bristles leave streaks and the paper shows through.

import { random } from './sketch.js';

const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const PAPER = '#fffaf0', BANDS = 8, DRY = 400;      // (strokes across the picture; the length of a dry end, in its pixels)

// the work on every pixel is done a few rows at a time, with a pause for the game in between
const pause = () => new Promise((r) => setTimeout(r, 12));
async function rows(H, fn) { let t = performance.now(); for (let y = 0; y < H; y++) { fn(y); if (!(y & 7) && performance.now() - t > 5) { await pause(); t = performance.now(); } } }

// a pencil drawing of a picture: lines where it is darker than its surroundings, a light tone and some hatching in the shade
async function pencil(img, W, H) {
  const c = sheet(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); await pause(); x.drawImage(img, 0, 0, W, H);
  const pic = x.createImageData(W, H), p = pic.data, N = W * H, STRIP = 48; for (let y = 0; y < H; y += STRIP) { p.set(x.getImageData(0, y, W, Math.min(STRIP, H - y)).data, y * W * 4); await pause(); }
  const L = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N), R = 4, n = 2 * R + 1, r = random(5);
  await rows(H, (y) => { let s = 0; const o = y * W; for (let i = o; i < o + W; i++) L[i] = p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11; for (let i = -R; i <= R; i++) s += L[o + Math.min(W - 1, Math.max(0, i))]; for (let i = 0; i < W; i++) { A[o + i] = s / n; s += L[o + Math.min(W - 1, i + R + 1)] - L[o + Math.max(0, i - R)]; } });
  const S = new Float32Array(W); for (let y = -R; y <= R; y++) { const o = Math.max(0, y) * W; for (let i = 0; i < W; i++) S[i] += A[o + i]; }
  await rows(H, (y) => { const o = y * W, a = Math.min(H - 1, y + R + 1) * W, b = Math.max(0, y - R) * W; for (let i = 0; i < W; i++) { B[o + i] = S[i] / n; S[i] += A[a + i] - A[b + i]; } });
  await rows(H, (y) => { for (let i = 0; i < W; i++) {
    const k = y * W + i, dark = 1 - B[k] / 255, line = Math.max(0, 1 - (L[k] + 6) / (B[k] + 6)) * 4.2;
    const hatch = dark > 0.42 && (i + y * 1.3 + (y >> 4)) % 7 < 1.6 ? (dark - 0.36) * 0.62 : 0;
    const a = Math.min(0.86, line * 0.8 + dark * dark * 0.2 + hatch) * (0.72 + 0.28 * r());
    p[k * 4] = 59; p[k * 4 + 1] = 53; p[k * 4 + 2] = 47; p[k * 4 + 3] = a * 255;
  } });
  x.putImageData(pic, 0, 0); return c;
}

// the dry end of a stroke that goes to the right, h high: its tip is at the right side of the picture that comes back
async function dryEnd(h, seed) {
  const c = sheet(DRY, h), x = c.getContext('2d'), pic = x.createImageData(DRY, h), p = pic.data, r = random(seed), T = Float32Array.from({ length: 512 }, () => r());
  const noise = (u, v) => { const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), t = (m, n) => T[(m * 57 + n * 113 + (seed & 255)) & 511]; return (t(i, j) * (1 - a) + t(i + 1, j) * a) * (1 - b) + (t(i, j + 1) * (1 - a) + t(i + 1, j + 1) * a) * b; };
  await rows(h, (y) => {
    const v = y / (h - 1), side = Math.min(v, 1 - v), lead = DRY - 14 - 150 * Math.abs(2 * v - 1) ** 2.6 - 92 * noise(3, v * 4.5) - 46 * noise(9, v * 15);      // how far this bristle comes
    for (let i = 0; i < DRY; i++) {
      const wet = (lead - i) / 215, streak = noise(i / 120, y / 2.7) * 0.62 + noise(i / 34 + 40, y / 1.5) * 0.2 + noise(i / 2.6, y / 2.6 + 90) * 0.18, edge = Math.min(1, side / 0.13 + Math.max(0, wet - 0.9) * 2);
      p[(y * DRY + i) * 4 + 3] = Math.max(0, Math.min(1, (Math.min(1.25, wet * 1.3) * edge - streak * 0.92) * 6)) * 255;
    }
  });
  x.putImageData(pic, 0, 0); return c;
}

export async function createPainting(canvas, img) {
  const W = 1024, H = Math.round((W * img.naturalHeight) / img.naturalWidth);
  try { img = await createImageBitmap(img, { resizeWidth: W, resizeHeight: H, resizeQuality: 'high' }); await pause(); } catch (e) { /* the picture as it is */ }      // (unpacked beside the game, not in the middle of its flight)
  const lines = await pencil(img, W, H), high = H / BANDS, over = Math.round(high * 1.55), ends = [await dryEnd(over, 21), await dryEnd(over, 77), await dryEnd(over, 140)];
  canvas.width = W; canvas.height = H;
  const out = canvas.getContext('2d'), wet = sheet(W, H), mask = sheet(W, H), wx = wet.getContext('2d'), mx = mask.getContext('2d'), r = random(11);
  // the painting's own white paper becomes ours
  const colour = sheet(W, H), cx = colour.getContext('2d'); cx.fillStyle = PAPER; cx.fillRect(0, 0, W, H); cx.globalCompositeOperation = 'multiply'; cx.drawImage(img, 0, 0, W, H);
  // the strokes lie one under the other, some ahead of the others
  const strokes = Array.from({ length: BANDS }, (_, b) => ({ y: b * high, far: Math.sin(b * 2.1 + 0.5) * 62 + (r() - 0.5) * 50, end: ends[b % 3], up: b % 2 ? -1 : 1 }));
  const stroke = (s, x, back) => {      // one stroke, from the left (or, back, from the right) as far as x
    mx.save(); if (back) { mx.translate(W, 0); mx.scale(-1, 1); } mx.fillRect(-2, s.y - 1, x - DRY + 3, high + 2); mx.translate(0, s.y + high / 2); mx.scale(1, s.up); mx.drawImage(s.end, x - DRY, -over / 2); mx.restore();
  };
  const show = () => {
    wx.globalCompositeOperation = 'copy'; wx.drawImage(mask, 0, 0); wx.globalCompositeOperation = 'source-in'; wx.drawImage(colour, 0, 0);
    out.fillStyle = PAPER; out.fillRect(0, 0, W, H); out.drawImage(lines, 0, 0); out.drawImage(wet, 0, 0);
  };
  let at = 0, run = 0;
  const stop = () => cancelAnimationFrame(run);
  const paint = {
    get at() { return at; },
    // coloured as far as p, 0 to 1
    draw(p) { at = p; mx.clearRect(0, 0, W, H); if (p >= 1) mx.fillRect(0, 0, W, H); else if (p > 0) for (const s of strokes) stroke(s, 240 + p * (W - 60) + s.far); show(); },
    // ... with the brush moving there from where it is now
    to(p, ms = 1000) { stop(); const from = at, t0 = performance.now(); if (ms <= 0 || from === p) return paint.draw(p); const step = (now) => { const u = Math.min(1, Math.max(0, now - t0) / ms); paint.draw(from + (p - from) * (1 - (1 - u) ** 3)); if (u < 1) run = requestAnimationFrame(step); }; run = requestAnimationFrame(step); },
    // the whole picture floods with colour: big strokes one after the other, from both sides
    flood(ms = 1900) {
      stop(); const t0 = performance.now(), each = 0.46;
      const step = (now) => {
        const u = Math.min(1, Math.max(0, now - t0) / ms); if (u >= 1) return paint.draw(1); mx.clearRect(0, 0, W, H);
        strokes.forEach((s, b) => { const k = Math.min(1, Math.max(0, (u - (b / BANDS) * (1 - each)) / each)); if (k > 0) stroke(s, (1 - (1 - k) ** 2.2) * (W + DRY + 90), b % 2); });
        at = u; show(); run = requestAnimationFrame(step);
      };
      run = requestAnimationFrame(step);
    },
    stop,
  };
  paint.draw(0); return paint;
}
