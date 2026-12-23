// the map being played (see index.js): only this town's code is loaded, not all twenty
// (Only the game's own modules import this one, never an import() of its own beside them: Safari does not wait for a module that
// is already being waited for elsewhere, and the game would then start without its town.)
import { loadTown } from './towns.js';

export default (await loadTown()).default;
