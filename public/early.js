// Runs first, before anything else loads (a plain script, not a module; a file rather than inline, so a page with a
// strict content security policy, such as easybosnian's, runs it too).
// Phone or computer? Decided here, before anything else loads, so a phone shows its own controls (and the "turn your
// phone" note) from the first moment, on the Bosnia map too. A phone or tablet: a touch screen whose main pointer is a
// finger. Some phone browsers misreport the pointer kind right after following a link, so the browser's "mobile" flag
// and a finger tap on an earlier page count too. A laptop with a touch screen keeps its mouse controls.
if (document.documentElement.dataset.mode === 'platform') document.documentElement.classList.add('platform');      // built for the easybosnian platform (src/platform.js)
if (/[?&]map=[^&]/.test(location.search)) document.documentElement.classList.add('intown');      // a town is on its way, not the Bosnia map: its card shows from the first moment
(() => {
  const n = navigator, mm = (q) => matchMedia(q).matches;
  let tapped = false; try { tapped = sessionStorage.getItem('slavuj-touch') === '1'; } catch (e) {}
  const touch = n.maxTouchPoints > 0 && (
    (mm('(pointer: coarse)') && !mm('(any-pointer: fine)'))
    || (n.userAgentData && n.userAgentData.mobile === true) || /Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent)
    || (!(mm('(pointer: fine)') && mm('(hover: hover)')) && (tapped || mm('(pointer: coarse)'))));
  if (touch) document.documentElement.classList.add('touch');
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') try { sessionStorage.setItem('slavuj-touch', '1'); } catch (e) {} }, { capture: true, passive: true });
})();
// The page's own script, or a file it cannot do without, did not come: a weak line, or a page from before a new version. For all
// the other files src/boot.js sees to that, but here it is missing itself. As there: the page is loaded again once, and after
// that the button says so and tries again.
// Only the game's own files count. The site around it may put a script of its own into the page (Cloudflare's visit counter on
// easybosnian is a module too), and many a browser blocks that one: the game loaded itself again and again there.
addEventListener('error', (e) => {
  if (e.target.tagName !== 'SCRIPT' || e.target.type !== 'module' || !e.target.src.startsWith(new URL('.', location.href).href)) return;
  let again = true; try { again = sessionStorage.getItem('slavuj-reloaded') === '1'; sessionStorage.setItem('slavuj-reloaded', '1'); } catch (e) {}
  if (!again) { location.reload(); return; }
  const say = () => {
    const card = document.getElementById('start'), go = card.querySelector('.go');
    card.classList.add('failed'); go.querySelector('.lb').textContent = 'Could not load · try again'; go.removeAttribute('aria-disabled');
    card.addEventListener('click', (e) => { if (!e.target.closest('a')) location.reload(); });
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', say); else say();
}, true);
