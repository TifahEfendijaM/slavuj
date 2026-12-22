// The page opens on the Bosnia map; ?map=<id> plays that town (see src/maps/index.js).
import { MAP_ID } from './maps/index.js';
import { loadTown } from './maps/towns.js';
import { pull } from './platform.js';
import { dress, failed as cannotLoad } from './cards.js';

// After a new version is published, a phone may still hold the old page for a few minutes, and that page asks for code
// files that no longer exist. Then the page is loaded again (once), which fetches the new version.
const RETRY = 'slavuj-reloaded';
let broken = false;      // (the bundler reports a file that could not be fetched as an event, and then goes on as if it had loaded)
function failed(e) {
  if (broken) return; broken = true;
  console.error('boot failed:', e);
  let again = true; try { again = sessionStorage.getItem(RETRY) === '1'; sessionStorage.setItem(RETRY, '1'); } catch (e) { /* (nothing can be remembered: then not even once) */ }
  if (!again) { location.reload(); return; }
  if (document.getElementById('start')) cannotLoad(() => location.reload());      // (the button says so and tries again)
}
const loaded = () => { if (broken) return; try { sessionStorage.removeItem(RETRY); } catch (e) { /* */ } };
addEventListener('vite:preloadError', (e) => { e.preventDefault(); failed(e.payload); });

// the first card shows the town's name and drawing at once (src/cards.js); building the town then keeps the page busy for a
// while, so the drawing gets a moment to appear first (a tenth of a second, no more)
const card = MAP_ID ? Promise.race([dress(MAP_ID), new Promise((r) => setTimeout(r, 120))]) : null;
document.documentElement.classList.toggle('intown', !!MAP_ID);      // (a town that is not open yet: the Bosnia map comes instead)

// on the easybosnian platform a signed-in player's progress is brought in first (src/platform.js)
pull().finally(start);
function start() {
  if (MAP_ID) card.then(() => Promise.all([import('./main.js'), loadTown()])).then(loaded, failed);      // (the town's own code is asked for at the same time, not only when main.js gets to it)
  else {
    for (const id of ['pause', 'hud', 'skip', 'journal', 'words', 'card', 'hint', 'learn', 'barTop', 'barBot', 'ebmark']) document.getElementById(id)?.remove();
    document.title = 'Slavuj · Bosnia';
    import('./bosnia.js').then((m) => { if (broken) return; m.showBosnia(); document.getElementById('start')?.remove(); loaded(); }).catch(failed);      // (until then the game's name and the feather keep the page alive)
  }
}
