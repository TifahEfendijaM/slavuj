// The guide: a small golden orb near the edge of the screen while no real orb is in view, with an ink arrow towards the
// nearest one (or the lily) and how far it is. It glides, and it keeps clear of the bird, the counter, the buttons, the hint
// and the corner where the site around the game has its own button.
const el = document.getElementById('guide'), arrow = el.querySelector('.to'), far = el.querySelector('.far');
const OBSTACLES = ['hud', 'tpause', 'tsing', 'tflap', 'tdive', 'topen', 'hint', 'learn'], R = 37, EDGE = 9;
let on = false, at = 0, k = 0, a = 0, label = '', boxes = [], read = 0, w = 50, side = 0;      // (at, k: where it is, as an angle round the middle and how far out)

function look(t) {      // the places to keep clear of, looked up a few times a second
  const cx = innerWidth / 2, cy = innerHeight / 2, h = innerHeight;
  read = t; boxes = [[0, h - 84, 130, h], [cx - h * 0.2, cy - h * 0.06, cx + h * 0.2, cy + h * 0.24]];      // (the corner, and the bird)
  for (const id of OBSTACLES) { const e = document.getElementById(id); if (!e || e.classList.contains('off') || e.classList.contains('away')) continue; const r = (id === 'hint' ? e.firstElementChild : e).getBoundingClientRect(); if (r.width) boxes.push([r.left, r.top, r.right, r.bottom]); }
  w = far.offsetWidth || w;
}
const hits = (px, py, lx, ly) => boxes.some(([l, t, r, b]) => (px + R > l - 6 && px - R < r + 6 && py + R > t - 6 && py - R < b + 6) || (lx + w / 2 > l - 6 && lx - w / 2 < r + 6 && ly + 14 > t - 6 && ly - 14 < b + 6));

const edge = (vx, vy) => Math.min((innerWidth / 2 - R - EDGE) / Math.max(Math.abs(vx), 1e-3), (innerHeight / 2 - R - EDGE) / Math.max(Math.abs(vy), 1e-3)), turn = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function hideGuide() { if (on) { on = false; side = 0; el.classList.add('off'); } }
// towards dx, dy (right and up, any length), metres away
export function showGuide(dx, dy, metres, dt) {
  const t = performance.now(), len = Math.hypot(dx, dy) || 1, ux = len > 0.001 ? dx / len : 1, uy = len > 0.001 ? -dy / len : 0;
  const text = Math.max(1, metres < 20 ? Math.round(metres) : Math.round(metres / 5) * 5) + ' m'; if (text !== label) { far.textContent = label = text; w = far.offsetWidth || w; }
  if (t - read > 220 || !on) look(t);
  // the orb goes to the edge in that direction, its label sits on the other side of it. Where something is in the way it
  // moves inwards a little, or round to the side: the nearest free place wins, and it stays on the side it has chosen
  const cx = innerWidth / 2, cy = innerHeight / 2, lx = -ux * (27 + Math.abs(ux) * w / 2), ly = -uy * (27 + 13 * Math.abs(uy));
  let to = at, out = k, best = 1e9, turned = 0;
  for (let i = 0; i < 23; i++) {
    const o = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 8 * Math.PI / 180, c = Math.cos(o), n = Math.sin(o), vx = ux * c - uy * n, vy = ux * n + uy * c, e = edge(vx, vy), cost = Math.abs(o) * 160 + (side && o * side < 0 ? 60 : 0);
    if (cost >= best) continue;
    for (let j = 0, q = e; j < 14 && q > e * 0.55; j++, q -= 9) {
      const px = cx + vx * q, py = cy + vy * q; if (hits(px, py, px + lx, py + ly)) continue;
      if (cost + j * 7 < best) { best = cost + j * 7; to = Math.atan2(vy, vx); out = q; turned = Math.sign(Math.round(o * 100)); } break;
    }
  }
  side = turned; const wa = Math.atan2(uy, ux);
  // it glides there round the edge, never across the bird (and it passes under the hint and the buttons)
  if (!on) { at = to; k = out; a = wa; on = true; el.classList.remove('off'); }
  else { const q = 1 - Math.exp(-9 * dt), m = 5 * dt; at += Math.max(-m, Math.min(m, turn(to, at) * q)); k += (out - k) * q; a += turn(wa, a) * (1 - Math.exp(-13 * dt)); }
  const cs = Math.cos(at), sn = Math.sin(at), d = Math.min(k, edge(cs, sn)), x = cx + cs * d, y = cy + sn * d;
  el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; arrow.style.transform = `rotate(${a.toFixed(3)}rad)`;
  far.style.transform = `translate(-50%, -50%) translate(${(-Math.cos(a) * (27 + Math.abs(Math.cos(a)) * w / 2)).toFixed(1)}px, ${(-Math.sin(a) * (27 + 13 * Math.abs(Math.sin(a)))).toFixed(1)}px)`;
}
