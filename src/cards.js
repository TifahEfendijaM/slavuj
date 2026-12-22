// The two cards around the game: the first one (#start) and the pause card (#pause). Both show where you are: the town's
// painting, as a pencil drawing coloured as far as you have got, its name, and how many of its words you have. No three.js
// in here: boot.js dresses the first card with it while the game itself is still on its way.
import { MAPS, progress } from './maps/index.js';
import { WORD_COUNTS } from './maps/counts.js';
import { brushBar, broad, mayFocus } from './sketch.js';

const PAINTINGS = import.meta.glob('../assets/journal-*.webp', { eager: true, query: '?url', import: 'default' });
addEventListener('keydown', (e) => { if (/^(Tab|Arrow|Home|End)/.test(e.key)) document.documentElement.classList.add('bykeys'); }, true);      // (someone finding their way with the keyboard)

const $ = (id) => document.getElementById(id), start = $('start'), pauseEl = $('pause'), go = start?.querySelector('.go');
let words = null, total = 0;      // how many words the player has here, and of how many

// ---------- the painting ----------
// The colour goes over the drawing from the left, as far as p (0 to 1), with a wide brush: bands of hairs that end a little
// apart from each other. (The drawing itself is the painting through a filter, #p-pencil in index.html.)
const BANDS = 9, HAIRS = 15, W = 1024, H = 574;
function colour(poster, p, wide) {
  const c = poster.querySelector('.paint'), img = poster.querySelector('.pencil'), x = c.getContext('2d'), k = wide / W;
  if (!img.naturalWidth || (c.dataset.p === String(p) && c.width === wide)) return; c.dataset.p = p;
  c.width = wide; c.height = Math.round(H * k); if (!(p > 0)) return;
  x.scale(k, k);
  if (p < 1) {
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, far = 70 + p * (W + 60), high = (H / BANDS) * 1.42; x.lineCap = 'round';
    for (let b = 0; b < BANDS; b++) {
      const y = ((b + 0.5) / BANDS) * H + (r() - 0.5) * 10, reach = Math.sin(b * 1.7 + 0.6) * 46 + (r() - 0.5) * 60, lean = (r() - 0.5) * 16;
      for (let j = 0; j < HAIRS; j++) {
        const q = j / (HAIRS - 1) - 0.5, end = far + reach - q * q * 120 + (r() - 0.35) * 74, dry = 24 + r() * 70, w = (high / HAIRS) * (1.7 + r() * 0.9), at = (a) => y + q * high + lean * (a / W - 0.5);
        for (const [a, e, l] of [[-30, end - dry, w], [end - dry, end, w * 0.42]]) if (e > 0) { x.lineWidth = l; x.beginPath(); x.moveTo(a, at(a)); x.lineTo(e, at(e)); x.stroke(); }
      }
    }
    x.globalCompositeOperation = 'source-in';
  }
  x.drawImage(img, 0, 0, W, H);
}
const share = () => (total ? words / total : 0);
const paint = (card, wide) => colour(card.querySelector('.poster'), share(), wide);

// ---------- what both cards say ----------
const LINES = {
  none: 'You are a nightingale. Every Bosnian word you learn paints the town.',
  some: 'Welcome back. The rest of the town is still waiting for its colours.',
  lily: 'Every word is painted. Now find the golden lily high above the town.',
  all: 'The whole town is painted and awake. Fly wherever you like.',
};
// the counter calls this with every change (src/hud.js)
export function progressed(n, of) {
  if (n === words && of === total) return; words = n; total = of;
  for (const e of document.querySelectorAll('.prog')) {
    const bar = e.querySelector('.inked'); if (!bar.firstChild) bar.innerHTML = brushBar(7, 'var(--yellow)', 0);
    e.hidden = !n && !!e.closest('#start'); e.querySelector('.num').textContent = n >= of ? `All ${of} words` : `${n} of ${of} words`; bar.firstChild.style.setProperty('--p', share());
  }
  start.querySelector('.line').textContent = LINES[!n ? 'none' : n < of - 1 ? 'some' : n < of ? 'lily' : 'all'];
  if (start.classList.contains('ready') && !start.classList.contains('off')) paint(start, 900);
}

// ---------- the first card ----------
// the town's name and its drawing, before the game has loaded; done when they are on the page
export function dress(id) {
  const m = MAPS.find((t) => t.id === id), src = PAINTINGS[`../assets/journal-${id}.webp`]; if (!m) return Promise.resolve();
  for (const e of document.querySelectorAll('.town')) e.textContent = m.name;
  for (const b of document.querySelectorAll('.painted .wet')) b.innerHTML = broad(5, 'var(--yellow)', 12, b.closest('#start') ? 11 : 16);
  const p = new URLSearchParams(location.search).has('fresh') ? {} : progress(id), n = (p.done || []).length + (p.finale ? 1 : 0); if (words === null && n) progressed(Math.min(n, WORD_COUNTS[id]), WORD_COUNTS[id]);      // (how far the player has got here)
  const img = start.querySelector('.pencil'); img.src = src;
  return img.decode().catch(() => {}).then(() => { img.classList.add('in'); if (isReady() && !start.classList.contains('off')) paint(start, 900); });      // (it came after the town was ready)
}
// the town stands and can be flown in: the paint runs over the button, and as much of the painting as is already the player's
export function ready() {
  paint(start, 900); go.querySelector('.lb').textContent = words ? 'Keep flying' : 'Fly'; go.removeAttribute('aria-disabled');
  start.classList.add('ready'); start.querySelector('.poster').classList.add('wet');
  if (!start.classList.contains('off') && mayFocus()) go.focus({ preventScroll: true });
  const small = pauseEl.querySelector('.pencil'); small.src = start.querySelector('.pencil').src; small.decode().catch(() => {}).then(() => { small.classList.add('in'); });
}
export const isReady = () => start.classList.contains('ready');
export function leaveStart() { start.classList.add('off'); if (start.contains(document.activeElement)) document.activeElement.blur(); }
// the game could not be loaded (src/boot.js): the button says so, and tries again
export function failed(again) {
  start.classList.add('failed'); go.querySelector('.lb').textContent = 'Could not load · try again'; go.removeAttribute('aria-disabled'); go.focus({ preventScroll: true });
  start.addEventListener('click', (e) => { if (!e.target.closest('a')) again(); });
}

// ---------- the pause card ----------
const visible = (b) => b.offsetParent !== null;
let shownAt = -1e9;
export const justShown = () => performance.now() - shownAt < 350;
export function showPause(on) {
  if (on === !pauseEl.classList.contains('off')) return;
  pauseEl.classList.toggle('off', !on); $('hud').inert = on;      // (the counter lies under the card)
  if (on) { shownAt = performance.now(); pauseEl.scrollTop = 0; paint(pauseEl, 520); pauseEl.querySelector('.poster').classList.add('wet'); $('resume').focus({ preventScroll: true }); }
  else { if (pauseEl.contains(document.activeElement)) document.activeElement.blur(); dispatchEvent(new Event('unpaused')); }
}
// up and down walk the menu (and the list of styles while it is open)
pauseEl?.addEventListener('keydown', (e) => {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: 'first', End: 'last' }[e.key]; if (!step) return;
  const list = document.activeElement?.closest('#stylelist'), all = [...(list || pauseEl).querySelectorAll('button')].filter((b) => visible(b) && (list || !b.closest('#stylelist'))), i = all.indexOf(document.activeElement);
  e.preventDefault(); all[step === 'first' ? 0 : step === 'last' ? all.length - 1 : i < 0 ? 0 : (i + step + all.length) % all.length]?.focus();
});
// a button that asks once more before it does what cannot be undone, and says in a line below what that would be
export function askTwice(b, what, act, { ask, line }) {
  const lb = b.querySelector('.lb') || b, label = lb.textContent; let timer = 0, asked = 0;
  const calm = () => { if (!timer) return; clearTimeout(timer); timer = 0; lb.textContent = label; b.style.minWidth = ''; b.classList.remove('armed'); if (line) line.textContent = ''; removeEventListener('unpaused', calm); };
  b.addEventListener('click', (e) => {
    e.stopPropagation(); if (timer) { if (performance.now() - asked < 600) return; calm(); return act(); }      // (a double click has not read the question)
    dispatchEvent(new Event('unpaused'));      // (only one of them asks at a time)
    asked = performance.now(); b.style.minWidth = b.offsetWidth + 'px';      // (as wide as it was: the second click may come where the first one did)
    lb.textContent = ask; b.classList.add('armed'); if (line) line.textContent = what; timer = setTimeout(calm, 4500); addEventListener('unpaused', calm);
  });
}
