// The little nightingale that lives on the Bosnia map (src/bosnia.js): it sits on the pin of the chosen town and flies to the
// next one along a soft arc. The way is worked out once, when it takes off, and handed to the browser as keyframes of plain
// moves and turns, so it stays smooth on a slow phone whatever else the page is doing. Its shadow runs along the ground below.
import { reduced } from './sketch.js';

const INK = '#3b352f', BLUE = '#2466e8', DARK = '#1a4fc0', GOLD = '#ffc61a', PALE = '#fff0b8', HORN = '#5a4347', LEG = '#ee9a3a', line = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
// drawn facing right, in a box of 96 x 96 with its feet at 48,80 (one unit is one unit of the map's pins).
// The same bird as in the towns (src/plumage.js): a small head with no crest, a fine beak dark above and yellow below, a pale throat,
// long thin legs, the wings held a little low and the tail up, golden feathers at its sides
const svg = (cls, inner) => `<svg class="${cls}" viewBox="0 0 96 96" aria-hidden="true">${inner}</svg>`;
const BODY = (paint) => { const f = (c) => (paint ? c : '#fffaf0'), s = paint ? line : 'stroke="#8f8574" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"', thin = s.replace(/stroke-width="[\d.]+"/, `stroke-width="${paint ? 1.5 : 1.3}"`); return `
  <g class="legs" fill="none" stroke="${paint ? LEG : '#8f8574'}" stroke-width="2" stroke-linecap="round"><path d="M46.6 67 L45.6 79.2 M54 67 L54.6 79.2"/><path d="M40.5 80 H49.6 M50.4 80 H60.4"/></g>
  <path d="M34.6 63.8 Q22 62.8 10.4 59.6 Q8.6 58.2 8.4 56.2 Q21 59 34 60 Z" fill="${f(GOLD)}" ${thin}/>
  <path d="M35 55.4 Q21 54 9 50.4 Q6.4 53.4 8.4 56.8 Q21 59.6 34.4 61 Z" fill="${f(DARK)}" ${s}/>
  <path d="M30 56 C31 45 42 38.5 53.5 39.5 C65 40.5 69.5 50 65.5 58.5 C61 67.5 46 70.5 37 65.5 C32.4 63 29.7 60 30 56 Z" fill="${f(BLUE)}" ${s}/>
  <path d="M41.4 66.6 C50.5 69.2 60.6 65.4 64.6 57.8 C67.2 52 66.6 46.6 63.8 43 C60.8 50 54.4 55.4 46.6 57.8 C42.8 59.2 40.2 62.6 41.4 66.6 Z" fill="${f(GOLD)}"/>
  <g class="head"><circle cx="61" cy="33.5" r="12" fill="${f(BLUE)}" ${s}/>
  <path d="M71.5 36.6 A11 11 0 0 1 60.2 44.5 C63.6 42.6 66.6 39.8 68.4 35.8 Z" fill="${f(PALE)}"/>
  <path d="M72.4 30.4 L86 34.7 L72.2 37.8 Q71.5 34 72.4 30.4 Z" fill="${f(GOLD)}" ${thin}/><path d="M72.4 30.4 L86 34.7 L72.1 35 Q72 32.6 72.4 30.4 Z" fill="${f(HORN)}"/>
  ${paint ? '<circle cx="66.4" cy="31.2" r="3.9" fill="' + PALE + '"/>' : ''}<circle cx="66.4" cy="31.2" r="2.9" fill="${paint ? INK : '#8f8574'}"/>${paint ? '<circle cx="67.4" cy="30.2" r="1" fill="#fff"/>' : ''}</g>`; };
const FOLDED = '<path d="M50 44 C39.5 43 29.5 50.5 25 63.5 C34.5 66 46 64 51.6 56.6 C54.6 52 54.2 46.4 50 44 Z"';
// an open wing, its shoulder at 50,50: raised as drawn, turned over for the stroke down
const WING = (c) => `<path d="M43 52 C35 38 27 24 27 8 C36 9 41 12 45 16.5 C51 20 57 30 58.5 42 C59 49 55 53 50 53 Z" fill="${c}" ${line}/><path d="M36.5 14 Q40 27 46 38 M45 17.5 Q48 28 51.5 37" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>`;

// the bird as a pencil sketch: what stays on the title when it has flown off
export const birdSketch = () => svg('bsketch', BODY(false) + `${FOLDED} fill="#fffaf0" stroke="#8f8574" stroke-width="1.8" stroke-linejoin="round"/>`);

export function createMapBird(world) {
  const shadow = document.createElement('div'), el = document.createElement('div'); shadow.className = 'bshadow'; el.className = 'bbird'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="bturn">${svg('bwing far', WING(BLUE))}${svg('bbody', `<g class="lean">${BODY(true)}${FOLDED} class="folded" fill="${DARK}" ${line}/></g>`)}${svg('bwing near', WING(DARK))}</div>`;
  world.append(shadow, el);
  // while it sits it tilts its head, shakes its tail or hops round now and then
  const head = el.querySelector('.head'), body = el.querySelector('.lean'), E = 'cubic-bezier(.34, 1.4, .64, 1)', to3 = (e, a, b, ms) => e.animate([{ transform: 'none' }, { transform: a, offset: 0.25, easing: 'linear' }, { transform: a, offset: 0.6, easing: E }, { transform: b, offset: 0.8 }, { transform: 'none' }], { duration: ms, easing: E });
  const MOVES = [() => to3(head, 'rotate(14deg)', 'rotate(-4deg)', 1500), () => to3(head, 'rotate(-11deg)', 'rotate(3deg)', 1700), () => to3(body, 'rotate(7deg)', 'rotate(-3deg)', 700),
    () => { face = -face; turn.style.transform = `scaleX(${face})`; el.firstElementChild.animate([{ translate: '0 0' }, { translate: '0 -9%' }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' }); }];
  let last = 0; const idle = reduced() ? 0 : setInterval(() => { if (document.hidden || el.classList.contains('fly') || !el.isConnected) return; last = (last + 1 + Math.floor(Math.random() * (MOVES.length - 1))) % MOVES.length; MOVES[last](); }, 3400);
  const turn = el.firstElementChild; let from = null, to = null, face = 1, t0 = 0, dur = 0, lift = 0, runs = [], done = null;
  let v0 = 0; const ease = (t) => v0 * t * (1 - t) ** 2 + t * t * (3 - 2 * t);      // (v0: how fast it is already going. From standing it starts gently; sent elsewhere in flight, it turns and flies on)
  const where = (t) => { const s = ease(t); return { s: from.s + (to.s - from.s) * s, x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s - lift * 4 * s * (1 - s), gx: from.x + (to.x - from.x) * s, gy: from.y + (to.y - from.y) * s, h: 4 * s * (1 - s) }; };
  const place = (p) => { el.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s})`; turn.style.transform = `scaleX(${face})`; };
  const stop = () => { for (const r of runs) r.cancel(); runs = []; clearTimeout(done); el.classList.remove('fly'); shadow.style.opacity = 0; };
  return {
    el, gone() { clearInterval(idle); },
    get flying() { return el.classList.contains('fly'); },
    // sit here at once (px on the map; f: 1 looks right, -1 left; s: its size)
    sit(x, y, f = face, s = 1) { stop(); face = f; from = to = { x, y, s }; place(to); },
    look(x) { if (!this.flying && to && Math.abs(x - to.x) > 6) { face = Math.sign(x - to.x); turn.style.transform = `scaleX(${face})`; } },
    // fly there from wherever it is, also from the middle of another flight; k: px per unit
    fly(x, y, k, then, ms) {
      if (!to || reduced()) { this.sit(x, y); then?.(); return 0; }
      const u = this.flying ? Math.min(1, (performance.now() - t0) / dur) : 1, p = u < 1 ? where(u) : to, q = u < 0.98 ? where(u + 0.02) : p, going = u < 1 ? Math.hypot(q.x - p.x, q.y - p.y) / (0.02 * dur) : 0;      // (px in a millisecond)
      stop(); from = { x: p.x, y: p.y, s: p.s }; to = { x, y, s: 1 };
      const d = Math.hypot(to.x - from.x, to.y - from.y); if (d < 2) { this.sit(x, y); then?.(); return 0; }
      dur = ms || Math.min(1050, 420 + (d / k) * 1.25); lift = Math.min(120 * k, d * 0.3); v0 = Math.min(2.6, (going * dur) / d); if (Math.abs(to.x - from.x) > 4) face = Math.sign(to.x - from.x); t0 = performance.now();
      const N = 24, A = [], B = [], C = [];
      for (let i = 0; i <= N; i++) { const q = where(i / N), a = where(Math.max(0, i / N - 0.02)), b = where(Math.min(1, i / N + 0.02)), up = Math.atan2(b.y - a.y, Math.abs(b.x - a.x) + 0.6 * k) * 0.55, soft = Math.min(1, i / 3, (N - i) / 3);
        A.push({ transform: `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) scale(${q.s.toFixed(3)})` }); B.push({ transform: `scaleX(${face}) rotate(${(up * soft * 57.3).toFixed(1)}deg)` });
        C.push({ transform: `translate(${(q.gx + 10 * k * q.h).toFixed(1)}px,${(q.gy + 16 * k * q.h).toFixed(1)}px) scale(${(1 - 0.35 * q.h).toFixed(2)})`, opacity: (0.24 * Math.min(1, q.h * 3)).toFixed(2) }); }
      place(to); el.classList.add('fly'); const o = { duration: dur, easing: 'linear' }; runs = [el.animate(A, o), turn.animate(B, o), shadow.animate(C, o)];
      done = setTimeout(() => { stop(); el.classList.add('land'); setTimeout(() => el.classList.remove('land'), 420); then?.(); }, dur);
      return dur;
    },
  };
}
