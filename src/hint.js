// The hint: a strip of paper that slides in when there is something to say. While it is out only its words change: the old
// ones lift off, the new ones are written, the paper grows or shrinks around them. It is never in a hurry: a text has to be
// wanted for a moment before it shows, and once it does it stays a while. When an orb comes to lie behind it, it moves to the
// top of the screen (and there it stays, until it is in the way there, or has nothing more to say). Screen readers hear each
// text once, when it has stayed (role="status").
const el = document.getElementById('hint'), reel = el.querySelector('.reel'), live = el.querySelector('.sr');
const BOTTOM = 1, TOP = 2;      // (what is needed behind it: over)
let text = '', want = { html: '', gold: false }, since = 0, shownAt = -1e9, free = 0, up = false, inWay = 0, heard = '';

function leave(t, moving) { text = ''; free = t + 210; if (!moving) live.textContent = heard = ''; el.classList.add('away'); }
function write(t) {
  const arriving = !text, line = document.createElement('div'); line.className = arriving ? 't' : 't new'; line.innerHTML = want.html;
  if (arriving) { reel.replaceChildren(line); el.classList.toggle('top', up); }
  else { for (const old of reel.children) { old.classList.add('gone'); setTimeout(() => old.remove(), 160); } reel.append(line); }
  // as wide as its longest line (a balanced text is narrower than the room it has)
  const r = document.createRange(); r.selectNodeContents(line); let a = 1e9, b = -1e9; for (const q of r.getClientRects()) { a = Math.min(a, q.left); b = Math.max(b, q.right); }
  if (arriving) reel.style.transition = 'none'; reel.style.width = Math.ceil(b - a) + 'px'; reel.style.height = line.offsetHeight + 'px'; if (arriving) { void reel.offsetWidth; reel.style.transition = ''; }
  el.classList.toggle('gold', want.gold); el.classList.remove('away'); text = want.html; shownAt = t;
}

// called every frame with the text wanted now ('' for none). over: whether something to look at lies behind its place at the
// bottom (1) or at the top (2) or both (3); now: not flying any more, it leaves at once
export function hint(html, { gold = false, over = 0, now = false } = {}) {
  const t = performance.now();
  if (html !== want.html) { want = { html, gold }; since = t; }
  if ((over & (up ? TOP : BOTTOM)) && !(over & (up ? BOTTOM : TOP))) { inWay ||= t; if (t - inWay > (text ? 180 : 0)) { up = !up; inWay = 0; if (text) leave(t, true); } }
  else { inWay = 0; if (!text && !want.html && !(over & BOTTOM)) up = false; }
  if (now) { if (text) leave(t); return; }
  if (text !== want.html && t > free) {
    if (!want.html) { if (t - since > 220 && t - shownAt > 700) leave(t); }
    else if (t - since > (text ? 110 : 60) && t - shownAt > (text ? 420 : 0)) write(t);
  }
  if (text && heard !== text && t - shownAt > 500) { heard = text; live.textContent = reel.lastElementChild.textContent; }
}
