// A cut from one view to another: a wide brush sweeps paper colour across the screen, the change happens under it, and the
// brush sweeps on and off at the other side. Only a transform moves (index.html #fade), so it stays smooth while the game works.
import { broad, reduced } from './sketch.js';

const el = document.getElementById('fade'), brush = el.firstElementChild, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
brush.innerHTML = broad(21, 'var(--paper2)', 44, 34, 0) + broad(8, 'var(--paper)', 36, 32, 0);      // (the darker hairs show at its ends)
let turn = 0, timer = 0;
const covered = () => { const s = getComputedStyle(brush); return +s.opacity > 0.99 && Math.abs(new DOMMatrixReadOnly(s.transform).m41) < innerWidth * 0.02; };

// covers the screen, calls fn 230 ms later, and uncovers it. A cut that comes while another is still going keeps the screen
// covered for both, and only the last one uncovers it.
export async function fadeCut(fn) {
  const mine = ++turn; clearTimeout(timer); el.classList.add('busy'); void brush.offsetWidth; el.classList.remove('out'); el.classList.add('on');
  await sleep(230); for (let i = 0; i < 8 && !covered(); i++) await sleep(16);      // (a moment more if the page was too busy to draw)
  try { fn(); } finally {
    if (mine === turn) { el.classList.add('out'); el.classList.remove('on'); timer = setTimeout(() => el.classList.remove('busy', 'out'), reduced() ? 180 : 340); }
  }
}
