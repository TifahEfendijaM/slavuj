// The counter in the corner: the journal's feather, painted from its quill as the words come, and how many it holds.
import { brushBar, splat } from './sketch.js';
import { progressed } from './cards.js';

const $ = (id) => document.getElementById(id), hud = $('hud');
if (hud) { hud.querySelector('.inked').innerHTML = brushBar(3, 'var(--blue)', 0); hud.querySelector('.drop').innerHTML = splat(4, 'var(--yellow)', 7); }
let shown = null, timer = 0, xpSum = 0, xpTimer = 0;

export function setHud(n, total) {
  if (shown === `${n}/${total}`) return;
  const p = total ? n / total : 0, count = $('count'), grew = shown !== null; shown = `${n}/${total}`;
  count.innerHTML = `<b>${n}</b><small>/${total}</small>`; if (grew) count.firstChild.classList.add('new');
  hud.style.setProperty('--p', p); hud.querySelector('.brush').style.setProperty('--p', p); hud.classList.toggle('full', n >= total);
  hud.setAttribute('aria-label', `Feather journal: ${n} of ${total} words`); progressed(n, total);
}
// a word has just arrived in it: the feather flutters in a splash of gold
export function bumpHud() { hud.classList.remove('pulse'); void hud.offsetWidth; hud.classList.add('pulse'); clearTimeout(timer); timer = setTimeout(() => hud.classList.remove('pulse'), 1500); }
// where its feather is on the screen (the learned word's picture flies there)
export function hudRect() { const r = hud.getBoundingClientRect(); return new DOMRect(r.left + 9, r.top + 5, 36, 36); }
// XP earned on the platform: a small golden note beside the counter
export function xpNote(xp) {
  const e = hud.querySelector('.xp'); clearTimeout(xpTimer); xpSum += xp; e.textContent = `+${xpSum} XP`; e.classList.add('on');
  xpTimer = setTimeout(() => { e.classList.remove('on'); xpSum = 0; }, 3200);
}
