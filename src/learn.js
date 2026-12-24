// The learning moments, the way the page shows them (no 3D here): the question on its folded sheet, the word written by
// hand under its painting, the picture that lands when it is learned, the feather journal with its album, the photo card.
// What happens when, the save and the mouse stay in src/main.js; the styles are in index.html ("the learning moments").
import { splat, brushBar, smoothPath, reduced, random } from './sketch.js';
import { setHud, bumpHud, hudRect } from './hud.js';
import { handwriting } from './pen.js';
import { createPainting } from './painting.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);      // (words and questions going into markup)
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const used = (e) => { e.preventDefault(); e.stopPropagation(); };      // a key that did its work here goes no further (src/main.js listens on the window)
const enter = (e) => e.code === 'Enter' || e.code === 'NumpadEnter';
const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="box" d="M4 9h4l5-4v14l-5-4H4z"/><path class="w1" d="M16 8.5a5 5 0 0 1 0 7"/><path class="w2" d="M18.5 6a8.5 8.5 0 0 1 0 12"/><path class="mute" d="M16.4 9.4l5.2 5.2M21.6 9.4l-5.2 5.2"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6.4C10 10 14 14.4 18.2 18M18 5.8C14.4 10 10 14 6 18.4"/></svg>';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5C12 8 9.6 10 7.6 12.2C10 14.4 12.4 16.4 15.8 19.2"/></svg>';
const LIT = '<svg class="lit" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M1.5 12C9 7 14 9 22 7.5C44 4 70 8 98 4.5C99.5 12 97.5 20 99 29C80 35 52 30 30 34C18 36 9 33 2 35.5C.5 28 2.6 20 1.5 12Z"/></svg>';
const SWASH = '<svg class="swash" viewBox="0 0 200 24" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13C16 6 40 9 66 6.5C104 3 150 5.5 196 2.5C199.5 6 196 9 198.5 12.5C170 14 150 13.5 132 15.5C96 19 52 17 20 21.5C10 23 1 20 3 13Z"/></svg>';
const gilded = (word) => `<span style="--len:${word.length}">${SWASH}${text(word)}</span>`;      // (a word with a stroke of gold under it)
const FRAME = '<svg viewBox="0 0 120 112" aria-hidden="true"><path d="M3 4.5C40 2.5 80 4 117 3C118 38 116 74 117.5 108C80 110 42 107.5 3.5 109.5C2 74 4 40 3 4.5M10 11C44 9.5 78 11.5 110 10.5C111 34 109.5 56 110.5 78C78 79.5 44 77 10.5 79C9.5 56 11 34 10 11"/><path class="faint" d="M12 68C24 50 32 44 44 58C54 38 68 34 82 56C90 48 98 50 108 62M86 26a8 8 0 1 0 .1 0M34 92C46 89 58 95 86 91"/></svg>';

const NOT_OURS = /^(Shift|Control|Alt|Meta|F\d|Audio|Volume|Media|Browser|Launch|CapsLock|NumLock|ScrollLock|PrintScreen|ContextMenu)/;      // (keys of the browser and the computer: they close nothing)
const put = (img, src) => { if (img.getAttribute('src') !== src) { img.removeAttribute('src'); img.src = src; } };      // (an <img> goes on showing its old picture until the new one has come: a word must never stand under the picture of another)

export function createLearn({ M, audio, touch, picture, onPick, onClose }) {
  const { WORDS, ORDER, CULTURE } = M, total = ORDER.length;
  document.fonts?.load("700 20px Caveat", 'aš');      // (both halves of the font: the pen measures its letters)
  const hide = (el, on) => { el.classList.toggle('off', on); el.inert = on; };
  // the focus goes into what opens and back to where it was
  let before = null;
  const focusIn = (el) => { if (!el.contains(document.activeElement)) before = document.activeElement; el.focus({ preventScroll: true }); };
  const focusBack = (el) => { const a = document.activeElement; if (a && a !== document.body && el.contains(a)) { a.blur(); if (before && before !== document.body && before.getClientRects().length && !before.closest('[inert]')) before.focus({ preventScroll: true }); } before = null; };
  // Tab walks round inside an open sheet (the game keeps the key from the browser)
  const walk = (root, d) => { const all = [...root.querySelectorAll('button:not(:disabled), a[href]')].filter((b) => b.getClientRects().length), k = all.indexOf(document.activeElement); all[k < 0 ? (d > 0 ? 0 : all.length - 1) : (k + d + all.length) % all.length]?.focus(); };
  // a speaker says its word; with the sound off it shows that instead
  function listen(b, word) {
    audio.unlock(); const quiet = audio.isMuted(); if (!audio.pronounce(word)) return;
    b.classList.remove('playing', 'quiet'); void b.offsetWidth; b.classList.add(quiet ? 'quiet' : 'playing'); clearTimeout(b.t); b.t = setTimeout(() => b.classList.remove('playing', 'quiet'), 900);
  }
  const say = (word, extra = '') => `<button type="button" class="say" data-say="${text(word)}" aria-label="Listen to ${text(word)}"${extra}>${SPEAKER}</button>`;

  // ---------- the question ----------
  const wordsEl = $('words'), listEl = $('wordList');
  wordsEl.querySelector('.esc').innerHTML = `<button type="button" id="wclose" aria-label="Close"${touch ? '' : ' title="Close (Esc)"'}>${CROSS}</button>`;
  $('wclose').addEventListener('click', onClose);
  listEl.addEventListener('click', (e) => { const s = e.target.closest('.say'), b = e.target.closest('.word'); if (!readable()) return; if (s) listen(s, s.dataset.say); else if (b) onPick([...listEl.children].indexOf(b.parentElement)); });
  hide(wordsEl, true); let askedAt = 0, rest = null;      // (a second tap on "Open" lands on a word that nobody has read yet)
  // the mouse comes back where it vanished when the flight began, and an answer mostly lies there now: none lights up under it before it moves
  addEventListener('mousemove', (e) => { if (!rest) rest = [e.clientX, e.clientY]; else if (Math.hypot(e.clientX - rest[0], e.clientY - rest[1]) > 2) wordsEl.classList.remove('still'); });
  // an ink stroke through a word, or the double line under it, drawn along its way: made for the word's own length
  function ink(txt, kind, drawn) {
    const W = txt.offsetWidth, r = random(hash(txt.textContent) + kind.length), line = (x0, x1, y, j, m = 5) => smoothPath(Array.from({ length: m }, (_, i) => [x0 + ((x1 - x0) * i) / (m - 1), y + (r() - 0.5) * j]), false);
    const ds = kind === 'strike' ? [line(-9, W + 10, 14, 9), line(W * 0.12, W + 4, 15.5, 8)] : [line(-4, W + 6, 7, 5), line(W * 0.14, W * 0.93, 14, 4, 4)], s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', `mark ${kind}`); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ds.map((d) => `<path d="${d}"/>`).join(''); txt.append(s);
    for (const p of s.children) p.style.setProperty('--len', (p.getTotalLength() + 8).toFixed(1));      // (and a little more: the round end of a stroke not yet begun must not show)
    s.classList.add(drawn ? 'done' : 'go');
  }
  const txtOf = (i) => listEl.children[i].querySelector('.txt');
  const asked = (w) => w.q || w.prompt || (w.hint ? w.hint + ' Which word is it?' : '');      // (Neum, Banja Luka, Jahorina and Tuzla call it prompt; Livno has a hint)
  // the sheet is laid out while the word's scene begins, unseen: so the picture knows how much room to leave (place), and it opens at once (ask)
  function lay(w, struck) {
    const q = asked(w), long = /^(.*[.!:]) ([^.!:]*\?)$/.exec(q);      // "The white froth under the waterfall. Which word is it?": what it is about, then the question
    $('wsaid').textContent = ''; $('question').innerHTML = long ? `<span>${text(long[1])}</span> ${text(long[2])}` : text(q);
    listEl.innerHTML = w.choices.map((c, i) => `<div class="row" style="--i:${i}"><button type="button" class="word" aria-label="${text(c)}"><small aria-hidden="true">${i + 1}</small><span class="txt" lang="bs">${LIT}<span class="ink" data-w="${text(c)}">${text(c)}</span></span></button>${say(c)}</div>`).join('');
    hide(wordsEl, true); wordsEl.classList.remove('gone', 'busy', 'won'); titled = null; titleEl.textContent = ''; fit();
    w.choices.forEach((_, i) => { if (struck.has(i)) { const b = listEl.children[i].firstElementChild; b.classList.add('wrong'); b.disabled = true; b.setAttribute('aria-label', `${w.choices[i]}, not this one`); ink(txtOf(i), 'strike', true); } });
  }
  // the widest word fills the line at most, and the whole sheet fits the window
  function fit() {
    wordsEl.style.removeProperty('--fit'); wordsEl.style.removeProperty('--tight');
    const line = listEl.querySelector('.word'), free = line.offsetLeft + line.offsetWidth - parseFloat(getComputedStyle(line).paddingRight) - txtOf(0).offsetLeft, widest = Math.max(...[...listEl.children].map((_, i) => txtOf(i).offsetWidth));
    if (widest > free) wordsEl.style.setProperty('--fit', (free / widest).toFixed(3));
    for (const k of [0.92, 0.85, 0.78, 0.7, 0.62]) { if (wordsEl.offsetHeight <= innerHeight - 14) break; wordsEl.style.setProperty('--tight', k); }
  }
  // where it lies: beside the picture (its left edge), or below it (its upper edge) in a window too narrow for that
  const place = () => ({ beside: wordsEl.offsetLeft + wordsEl.offsetWidth / 2 > innerWidth * 0.55, left: wordsEl.offsetLeft, top: wordsEl.offsetTop });
  function ask() { rest = null; wordsEl.classList.add('still'); hide(wordsEl, false); focusIn(wordsEl); askedAt = performance.now(); setTimeout(paintingReady, 700); }
  const readable = () => performance.now() - askedAt > 350;      // (what has just appeared is not yet answered or closed)
  function putAway() { focusBack(wordsEl); hide(wordsEl, true); }
  // the bird sings the word: it sways, and the bird's blue runs through its letters as long as the song lasts (see audio.speak)
  function sing(i) {
    const b = listEl.children[i].firstElementChild, n = Math.max(1, (txtOf(i).textContent.toLowerCase().match(/[aeiou]/g) || []).length);
    wordsEl.classList.add('busy'); b.style.setProperty('--song', (n * 0.21 + 0.12).toFixed(2) + 's'); b.classList.add('speaking');
  }
  const free = () => [...listEl.querySelectorAll('.word:not(:disabled)')];
  function wrong(i) {
    const b = listEl.children[i].firstElementChild, had = document.activeElement === b;
    wordsEl.classList.remove('busy'); b.classList.remove('speaking'); b.classList.add('wrong', 'nope'); b.disabled = true; b.setAttribute('aria-label', `${txtOf(i).textContent}, not this one`); ink(txtOf(i), 'strike');
    if (had) (free().find((x) => b.compareDocumentPosition(x) & 4) || free()[0])?.focus({ preventScroll: true });
    $('wsaid').textContent = `${txtOf(i).textContent} is not the one. Try another.`;
  }
  // golden paint bursts behind the word, it is underlined and comes to the middle, the others fall away; then the sheet comes closer and the painting begins
  async function right(i) {
    $('lsaid').textContent = `${txtOf(i).textContent} is right.`;
    const row = listEl.children[i], b = row.firstElementChild, txt = txtOf(i), w = txt.offsetWidth, h = txt.offsetHeight, n = Math.max(1, Math.min(4, Math.round(w / (h * 1.25)))), seed = hash(txt.textContent) % 997;
    const burst = document.createElement('span'); burst.className = 'burst'; burst.style.setProperty('--s', (h * 2.35).toFixed(0) + 'px');
    burst.innerHTML = Array.from({ length: n }, (_, k) => `<i style="left:${(((k + 0.5) / n) * 100).toFixed(1)}%;--d:${k * 40}ms;--a:${(k * 97 + seed) % 360}deg">${splat(seed + k * 13, 'var(--yellow)', 9)}</i>`).join('');
    if (!reduced()) {      // (from where its sway has left it)
      const a = txt.getBoundingClientRect(), s = wordsEl.getBoundingClientRect(), from = getComputedStyle(txt).transform;
      txt.style.transform = `translate(${(s.left + s.width / 2 - a.left - a.width / 2).toFixed(1)}px, ${(s.top + s.height * 0.47 - a.top - a.height / 2).toFixed(1)}px) scale(${Math.max(1.02, Math.min(1.55, (s.width - 96) / w)).toFixed(3)})`;
      txt.animate([{ transform: from }, { transform: txt.style.transform }], { duration: 480, delay: 70, fill: 'backwards', easing: 'cubic-bezier(.3, 1.3, .45, 1)' });
    }
    b.classList.remove('speaking'); b.classList.add('right'); wordsEl.classList.add('won'); txt.prepend(burst); ink(txt, 'under');
    [...listEl.children].forEach((r, j) => { if (j !== i) r.classList.add('fall'); });
    await wait(reduced() ? 600 : 980);
    wordsEl.classList.add('gone'); setTimeout(() => { if (wordsEl.classList.contains('gone')) { hide(wordsEl, true); wordsEl.classList.remove('gone', 'busy', 'won'); } }, 260); focusBack(wordsEl);
  }
  function wordsKey(e) {
    const a = document.activeElement, row = a.closest?.('.row'), d = e.code === 'ArrowDown' ? 1 : -1;
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { const all = free(), k = all.indexOf(row?.firstElementChild); all[k < 0 ? (d > 0 ? 0 : all.length - 1) : (k + d + all.length) % all.length]?.focus(); used(e); }
    else if (row && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) { row.querySelector(e.code === 'ArrowRight' ? '.say' : '.word:not(:disabled)')?.focus(); used(e); }
    else if (e.code === 'Tab') { walk(wordsEl, e.shiftKey ? -1 : 1); used(e); }
    else if (e.code === 'Space' && a.matches?.('#words button')) { used(e); if (!e.repeat) a.click(); }
  }

  // ---------- the word under its painting ----------
  const titleEl = $('ctitle');
  let titled = null, hand = null;
  // called every frame of a scene: the word w as it is t seconds after the paint started (before that: nothing yet)
  function title(w, t, until = Infinity) {
    if (titled !== w) {
      titled = w; titleEl.innerHTML = '<span class="ink" lang="bs"></span><span class="mean"></span>'; titleEl.style.fontSize = ''; titleEl.classList.remove('away');
      const mean = titleEl.lastChild; mean.textContent = w.en; hand = handwriting(titleEl.firstChild, w.word, { feather: !reduced() }); titleEl.firstChild.insertAdjacentHTML('afterbegin', SWASH);
      const room = titleEl.clientWidth, needs = titleEl.firstChild.offsetWidth + mean.offsetWidth + 24; if (needs > room && room > 0) for (const x of [mean, titleEl]) x.style.fontSize = Math.floor((parseFloat(getComputedStyle(x).fontSize) * room) / needs) + 'px';
    }
    hand.at(reduced() ? (t < 0 ? -1 : 99) : t);
    if (t >= 0 && !hand.said) { hand.said = true; audio.pronounce(w.word); }      // the word is heard as the pen sets out to write it: said and written at the same time (with the sound off, nothing)
    const on = t > (reduced() ? 0 : hand.seconds + 0.08), away = t > until; if (on !== !!hand.on) titleEl.firstChild.classList.toggle('on', (hand.on = on)); if (away !== !!hand.away) titleEl.classList.toggle('away', (hand.away = away));      // (a stroke of gold under it, and what it means)
  }

  // ---------- the word is yours ----------
  const learnEl = $('learn'), landed = learnEl.querySelector('.pola'); let coming = null, clock = 0;
  const count = (n) => setHud(n, total);
  // its picture lands beside the bird, rests a moment and flies into the counter, which changes as it arrives
  function yours(id, n) {
    settle(); coming = n; const w = WORDS[id];
    put(landed.querySelector('img'), picture(id)); landed.querySelector('b').innerHTML = gilded(w.word); landed.querySelector('i').textContent = w.en;
    learnEl.classList.remove('off'); $('lsaid').textContent = `${w.word}: ${w.en}. Word ${n} of ${total} in your feather journal.`;
    if (!reduced()) landed.animate([{ transform: 'translate(26px, -54px) rotate(11deg) scale(1.34)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'rotate(-4.2deg) scale(.985)', offset: 0.72, easing: 'ease-out' }, { transform: 'rotate(-3deg)' }], { delay: 230, duration: 430, fill: 'backwards', easing: 'cubic-bezier(.3, .7, .3, 1)' });      // (after the brush has wiped over that corner)
    clock = setTimeout(fly, 3050);
  }
  function fly() {
    const a = landed.getBoundingClientRect(), b = hudRect(); if (reduced() || !b.width || !a.width) return arrive();
    const dx = b.left + Math.min(b.width * 0.5, b.height * 0.62) - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), pts = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8, e = u * u, side = Math.sin(u * Math.PI) * -46; pts.push({ transform: `translate(${(dx * e + side).toFixed(1)}px, ${(dy * e + Math.sin(Math.min(1, u * 2.5) * Math.PI) * 14).toFixed(1)}px) rotate(${(-3 - 9 * Math.sin(u * Math.PI) + 26 * e).toFixed(1)}deg) scale(${(1 - 0.92 * e ** 0.8).toFixed(3)})`, opacity: u > 0.9 ? 0.7 : 1 }); }
    landed.animate(pts, { duration: 520, easing: 'linear', fill: 'forwards' }).onfinish = () => { if (coming !== null) arrive(); };
  }
  function arrive() { count(coming); coming = null; learnEl.classList.add('off'); bumpHud(); setTimeout(() => { if (coming === null) for (const x of landed.getAnimations()) x.cancel(); }, 200); }
  // something else begins: it is in the counter at once
  function settle() { clearTimeout(clock); if (coming === null) return; count(coming); coming = null; for (const x of landed.getAnimations()) x.cancel(); learnEl.classList.add('off'); }

  // ---------- the feather journal ----------
  const journal = $('journal'), book = journal.querySelector('.book'), album = $('album'), list = $('jwords'), culture = $('culture'), art = $('cart');
  const fresh = new Set(); let known = [], done = false, dirty = true, painting = null, making = null, turning = 0;
  $('cplace').textContent = CULTURE.place; $('csub').textContent = CULTURE.subtitle; art.src = M.art; if (M.artAlt) art.alt = M.artAlt;
  $('cfacts').innerHTML = CULTURE.facts.map(([h, p]) => `<p><b>${h}</b>${p}</p>`).join('');
  $('jbar').innerHTML = brushBar(hash(M.id) % 97, 'var(--yellow)', 0); $('jclose').innerHTML = touch ? 'close' : '<kbd>J</kbd> close'; hide(journal, true);
  // the pencil drawing under the painting takes a moment to work out: in small steps, while the player reads the first question (see ask)
  const paintingReady = () => (making ||= (async () => { try { await art.decode(); painting = await createPainting($('cpaint'), art); culture.classList.add('drawn'); } catch (e) { /* the picture itself is shown */ } })());
  setTimeout(paintingReady, 25000);
  // only the pictures near the open part of the album are loaded
  const eyes = window.IntersectionObserver ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { eyes.unobserve(e.target); load(e.target); } }, { root: album, rootMargin: '260px 0px' }) : null;
  const load = (li) => { const img = li.querySelector('img'); img.onload = () => li.classList.add('has'); img.src = picture(li.dataset.id); };
  function build() {
    dirty = false; const left = total - known.length;
    list.innerHTML = known.map((id) => { const w = WORDS[id], h = hash(id + w.word); return `<li class="snap${fresh.has(id) ? ' new' : ''}" data-id="${id}" style="--r:${(((h % 9) - 4) * 0.4).toFixed(1)}deg;--t:${((h >> 5) % 13) - 6}deg;--o:${((h >> 9) % 40) + 30}%;--len:${w.word.length};--long:${Math.max(...w.en.split(/[\s–-]+/).map((x) => x.length))}"><button type="button" class="shot" tabindex="-1" aria-label="${text(w.word)}, ${text(w.en)}. Show its picture"><span class="pic"><img alt="" decoding="async"></span><b lang="bs">${text(w.word)}</b><i>${text(w.en)}</i></button>${say(w.word, ' tabindex="-1"')}</li>`; }).join('');
    // the words still to find: a few empty frames in pencil, enough to end the row and to fill the open page
    const blank = (i) => `<li class="blank" style="--r:${((i * 37) % 5) - 2}deg"${i ? ' aria-hidden="true"' : ''}>${FRAME}${i ? '' : `<span>${left} more<br>to find</span>`}</li>`;
    if (left) {
      list.insertAdjacentHTML('beforeend', blank(0)); const cols = getComputedStyle(list).gridTemplateColumns.split(' ').length, pitch = list.lastChild.offsetHeight + parseFloat(getComputedStyle(list).rowGap), seen = Math.max(1, Math.floor((album.clientHeight - list.offsetTop) / pitch)) * cols;
      list.insertAdjacentHTML('beforeend', Array.from({ length: Math.min(left, Math.max(cols - (known.length % cols), seen - known.length)) - 1 }, (_, i) => blank(i + 1)).join(''));
    }
    for (const li of list.querySelectorAll('.snap')) if (eyes) eyes.observe(li); else load(li);
  }
  // what the journal holds: the ids learned (the newest first) and whether the town is finished; cheap, the album itself waits until it is opened
  function keep(ids, finale, newId) { if (newId) fresh.add(newId); if (ids.length !== known.length || finale !== done || newId) dirty = true; known = ids; done = finale; }
  const need = () => { const left = total - known.length; return left === 1 && M.finale?.word && !known.includes(M.finale.word) ? M.text.fleur : known.length ? `${left} more word${left > 1 ? 's' : ''}, and ${M.name} tells its story.` : `Learn its ${total} words, and ${M.name} tells its story.`; };
  function openBook(reward) {
    const p = known.length / total; focusIn(journal); if (dirty) { build(); album.scrollTop = 0; } culture.scrollTop = book.scrollTop = 0;
    $('jcount').textContent = `${known.length} of ${total} words`; culture.classList.toggle('locked', !done); $('endcard').style.display = done ? '' : 'none'; const note = culture.querySelector('.lockmsg'); note.textContent = need(); note.style.maxWidth = ''; const lines = document.createRange(); lines.selectNodeContents(note); if (lines.getClientRects().length > 1) note.style.maxWidth = (note.textContent.length * 0.21 + 3.4).toFixed(1) + 'em';      // (two lines: only as wide as they need)
    hide(journal, false); journal.focus({ preventScroll: true });
    book.classList.add('turning'); clearTimeout(turning); turning = setTimeout(() => book.classList.remove('turning'), 620);
    setTimeout(() => $('jbar').firstChild.style.setProperty('--p', p), reduced() ? 0 : 260);
    if (reward && !reduced()) return celebrate();
    paintingReady().then(() => { if (painting && !journal.classList.contains('off')) setTimeout(() => painting.to(done ? 1 : p, reduced() ? 0 : 1100), reduced() ? 0 : 240); });
  }
  function closeBook() { endCard(true); endCelebration?.(true); focusBack(journal); hide(journal, true); fresh.clear(); painting?.stop(); clearTimeout(turning); book.classList.add('turning'); turning = setTimeout(() => { book.classList.remove('turning'); for (const li of list.querySelectorAll('.new')) li.classList.remove('new'); }, 460); }      // (as long as the cover takes to come over and the book to fade: index.html, l-leafout)
  // a whole town is done: its painting grows over both pages and floods with colour, then takes its place again
  let endCelebration = null;
  async function celebrate() {
    let over = false; const big = document.createElement('div'); big.className = 'spread'; big.innerHTML = '<div class="wide"></div><div class="name" lang="bs"></div><p></p>';
    const early = endCelebration = () => {}, off = () => journal.classList.contains('off') || endCelebration !== early;      // (a second Enter, meant for the finale, does nothing yet)
    await paintingReady(); if (!painting || off()) { if (endCelebration === early) endCelebration = null; return; }
    const canvas = $('cpaint'), place = canvas.parentElement; painting.stop(); painting.draw(0); await wait(430); if (off()) { if (endCelebration === early) endCelebration = null; return painting.draw(1); }
    const from = place.getBoundingClientRect(); place.classList.add('out'); big.firstChild.append(canvas); big.lastChild.textContent = `All ${total} words. The whole town is in colour.`; book.append(big);
    const to = big.getBoundingClientRect(), small = `translate(${(from.left + from.width / 2 - to.left - to.width / 2).toFixed(1)}px, ${(from.top + from.height / 2 - to.top - to.height / 2).toFixed(1)}px) scale(${(from.width / to.width).toFixed(3)})`;
    big.animate([{ transform: small, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    const pen = handwriting(big.querySelector('.name'), CULTURE.place, { seconds: 1.3 }), t0 = performance.now(); pen.at(-1);
    const write = (now) => { if (over) return; pen.at((now - t0) / 1000 - 1.5); if (now - t0 < 4200) requestAnimationFrame(write); }; requestAnimationFrame(write);
    const flood = setTimeout(() => painting.flood(2100), 380), line = setTimeout(() => big.classList.add('told'), 2700), rest = setTimeout(() => endCelebration?.(), 5200);
    endCelebration = (now) => {
      if (over || (!now && performance.now() - t0 < 900)) return; over = true; endCelebration = null; for (const t of [flood, line, rest]) clearTimeout(t); painting.stop(); painting.draw(1);
      const back = () => { place.append(canvas); big.remove(); }; place.classList.remove('out'); if (now) return back();
      big.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.72 }, { transform: small, opacity: 0 }], { duration: 440, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' }).onfinish = back;
    };
    big.addEventListener('click', () => endCelebration?.());
  }
  list.addEventListener('click', (e) => { const s = e.target.closest('.say'), b = e.target.closest('.shot'); if (s) listen(s, s.dataset.say); else if (b) card(b.parentElement.dataset.id); });
  function bookKey(e) {
    const a = document.activeElement, li = a.closest?.('.snap'), all = [...list.querySelectorAll('.shot')], k = li ? all.indexOf(li.firstElementChild) : -1, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.code], inside = a !== journal && journal.contains(a);
    if (endCelebration && !['Escape', 'KeyJ'].includes(e.code)) { if (!NOT_OURS.test(e.code)) { used(e); endCelebration(); } return; }
    const others = [...journal.querySelectorAll('#culture a, #jclose')].filter((x) => x.getClientRects().length), o = others.indexOf(a), calm = reduced() ? 'auto' : 'smooth';
    if (step) {
      used(e); const cols = getComputedStyle(list).gridTemplateColumns.split(' ').length, to = k < 0 ? 0 : k + step * (e.code === 'ArrowUp' || e.code === 'ArrowDown' ? cols : 1);
      const next = o >= 0 ? (step < 0 ? others[o - 1] || all[all.length - 1] : others[o + 1]) : to < 0 ? null : all[to] || (k === all.length - 1 || !all.length ? others[0] : all[all.length - 1]);      // past the last picture: the links of the other page
      if (next) { next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest', behavior: calm }); }
    } else if (e.code === 'Tab') {      // the pictures (one stop for all of them: the arrows walk among them), the links of the story, the way out
      used(e); const stops = [li ? a : all[0], ...others].filter(Boolean), at = li ? 0 : stops.indexOf(a), next = stops[at < 0 ? (e.shiftKey ? stops.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length];
      next?.focus({ preventScroll: true }); next?.scrollIntoView({ block: 'nearest', behavior: calm });
    } else if (e.code === 'PageDown' || e.code === 'PageUp') { used(e); const page = getComputedStyle(book).overflowY === 'auto' ? book : li ? album : culture; page.scrollBy({ top: page.clientHeight * (e.code === 'PageUp' ? -0.85 : 0.85), behavior: calm }); }
    else if (inside && e.code === 'Space') { used(e); if (!e.repeat) { if (li) listen(li.lastElementChild, li.lastElementChild.dataset.say); else a.click(); } }
    else if (inside && enter(e)) e.stopPropagation();      // (the button that has the focus is pressed, the journal stays)
  }

  // ---------- the photo card ----------
  const cardEl = $('card'), photo = cardEl.querySelector('.pola'), [prev, next] = cardEl.querySelectorAll('.flip'), sayCard = cardEl.querySelector('.say'); let shown = null;
  prev.innerHTML = next.innerHTML = ARROW; sayCard.innerHTML = SPEAKER; hide(cardEl, true);
  const thumb = (id) => list.querySelector(`.snap[data-id="${CSS.escape(id)}"]`), out = (id) => { for (const li of list.querySelectorAll('.out')) li.classList.remove('out'); if (id) thumb(id)?.classList.add('out'); };
  const fill = (id) => { const w = WORDS[id], i = known.indexOf(id); shown = id; put($('cardImg'), picture(id, true)); photo.querySelector('b').innerHTML = gilded(w.word); photo.querySelector('i').textContent = w.en; sayCard.dataset.say = w.word; sayCard.setAttribute('aria-label', `Listen to ${w.word}`); cardEl.setAttribute('aria-label', `${w.word}: ${w.en}${i < 0 ? '' : `. Picture ${i + 1} of ${known.length}`}`); prev.hidden = next.hidden = i < 0 || known.length < 2; out(id); };
  // where the small picture lies, as a transform of the big one
  function spot(id) {
    const li = !journal.classList.contains('off') && thumb(id), box = album.getBoundingClientRect(); if (!li) return null; const a = li.getBoundingClientRect(), b = photo.getBoundingClientRect();
    if (a.bottom < box.top || a.top > box.bottom || !b.width) return null;
    return `translate(${(a.left + a.width / 2 - b.left - b.width / 2).toFixed(1)}px, ${(a.top + a.height / 2 - b.top - b.height / 2).toFixed(1)}px) scale(${(li.offsetWidth / photo.offsetWidth).toFixed(3)}) rotate(${getComputedStyle(li).getPropertyValue('--r') || '0deg'})`;
  }
  const TILT = 'rotate(1.2deg)'; let cardAt = -1e9; const settled = () => performance.now() - cardAt > 350;      // (the second tap of a hasty double one does nothing to what the first has opened)
  function card(id) {
    if (!WORDS[id]) return; cardAt = performance.now(); laid?.(); for (const x of photo.getAnimations()) x.cancel(); photo.style.transform = ''; fill(id); hide(cardEl, false); audio.page(); const at = spot(id);
    focusIn(cardEl); if (!reduced()) photo.animate(at ? [{ transform: at }, { transform: TILT }] : [{ transform: `translateY(26px) rotate(-2deg) scale(.9)`, opacity: 0 }, { transform: TILT, opacity: 1 }], { duration: at ? 400 : 260, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }
  let laid = null;      // (what is left to do when the picture has come back to its place)
  function endCard(now) {
    laid?.(); if (cardEl.classList.contains('off')) return; const id = shown, li = thumb(id), at = !now && !reduced() && spot(id); shown = null; audio.page();
    laid = () => { laid = null; for (const x of photo.getAnimations()) x.cancel(); hide(cardEl, true); cardEl.classList.remove('away'); out(null); };
    if (at) { cardEl.classList.add('away'); cardEl.inert = true; photo.animate([{ transform: photo.style.transform || TILT }, { transform: at }], { duration: 230, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'forwards' }).onfinish = () => laid?.(); } else laid();
    photo.style.transform = ''; if (!now) { journal.focus({ preventScroll: true }); li?.firstElementChild.focus({ preventScroll: true }); }
  }
  // the next or the previous one: the old picture is laid aside, the new one comes from the other side
  function flip(d) {
    const i = known.indexOf(shown); if (i < 0 || known.length < 2) return; const id = known[(i + d + known.length) % known.length];
    if (!reduced()) {
      for (const g of cardEl.querySelectorAll('.ghost')) g.remove(); const ghost = photo.cloneNode(true); ghost.classList.add('ghost'); ghost.inert = true; ghost.querySelector('img').removeAttribute('id'); photo.before(ghost);
      ghost.animate([{ transform: photo.style.transform || TILT, opacity: 1 }, { transform: `translateX(${-d * 62}%) rotate(${-d * 11}deg)`, opacity: 0 }], { duration: 230, easing: 'cubic-bezier(.4, 0, .8, .6)', fill: 'forwards' }).onfinish = () => ghost.remove();
      for (const x of photo.getAnimations()) x.cancel(); photo.animate([{ transform: `translateX(${d * 52}%) rotate(${d * 9}deg)`, opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: TILT, opacity: 1 }], { duration: 330, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
    photo.style.transform = ''; fill(id); audio.page(); thumb(id)?.scrollIntoView({ block: 'nearest' });
  }
  prev.addEventListener('click', () => settled() && flip(-1)); next.addEventListener('click', () => settled() && flip(1)); sayCard.addEventListener('click', () => listen(sayCard, sayCard.dataset.say));
  // a click puts it back; a sideways swipe or drag brings the next one
  let drag = null;
  cardEl.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, id: e.pointerId }; try { cardEl.setPointerCapture(e.pointerId); } catch (x) { /* */ } });      // (held on to, so that letting go outside the window is heard too)
  cardEl.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; drag.dx = e.clientX - drag.x; if (Math.abs(drag.dx) > 6 && known.length > 1) { for (const x of photo.getAnimations()) x.cancel(); photo.style.transform = `translateX(${drag.dx * 0.9}px) rotate(${1.2 + drag.dx * 0.025}deg)`; } });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return; const { dx, t } = drag, quick = performance.now() - t < 260; drag = null; if (e.type === 'pointercancel') { photo.style.transform = ''; return; }
    if (Math.abs(dx) > (quick ? 26 : 80) && known.length > 1) flip(dx < 0 ? 1 : -1); else if (Math.abs(dx) <= 6) { if (settled()) endCard(); } else { const from = photo.style.transform; photo.style.transform = ''; if (!reduced()) photo.animate([{ transform: from }, { transform: TILT }], { duration: 260, easing: 'cubic-bezier(.34, 1.56, .64, 1)' }); }
  };
  cardEl.addEventListener('pointerup', drop); cardEl.addEventListener('pointercancel', drop);
  cardEl.addEventListener('touchend', (e) => { if (e.cancelable && !e.target.closest('button')) e.preventDefault(); }, { passive: false });      // (the card is away before the browser sends the tap's click: it would press the picture that lay under the finger)
  function cardKey(e) {
    const a = document.activeElement, btn = a !== cardEl && cardEl.contains(a) && a.matches('button');
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { used(e); flip(e.code === 'ArrowRight' ? 1 : -1); }
    else if (e.code === 'Tab') { used(e); walk(cardEl, e.shiftKey ? -1 : 1); }
    else if (e.code === 'Space') { used(e); if (!e.repeat) (btn ? a : sayCard).click(); }
    else if (enter(e) && btn) e.stopPropagation();
    else if (!NOT_OURS.test(e.code)) { used(e); endCard(); }
  }

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;      // (a shortcut of the browser or the computer)
    if (e.repeat && (enter(e) || e.code === 'Escape')) return used(e);      // (one press does one thing, however long it lasts)
    laid?.(); if (!cardEl.classList.contains('off')) cardKey(e); else if (!wordsEl.classList.contains('off')) wordsKey(e); else if (!journal.classList.contains('off')) bookKey(e);
  });
  return { lay, fit, place, ask, readable, putAway, sing, wrong, right, title, count, yours, settle, keep, openBook, closeBook, card, prepare: paintingReady };
}
