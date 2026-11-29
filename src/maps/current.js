// the map being played (see index.js)
import { MAP_ID } from './index.js';
import mostar from './mostar.js';
import sarajevo from './sarajevo.js';
import jahorina from './jahorina.js';
import jajce from './jajce.js';
import travnik from './travnik.js';
import neum from './neum.js';
import banjaluka from './banjaluka.js';
import tuzla from './tuzla.js';
import bihac from './bihac.js';
import visegrad from './visegrad.js';
import blagaj from './blagaj.js';
import perucica from './perucica.js';
import bijambare from './bijambare.js';
import trebevic from './trebevic.js';
import stolac from './stolac.js';
import visoko from './visoko.js';
import brcko from './brcko.js';
import konjic from './konjic.js';
import trebinje from './trebinje.js';
import livno from './livno.js';

const ALL = { mostar, sarajevo, jahorina, jajce, travnik, neum, banjaluka, tuzla, bihac, visegrad, blagaj, konjic, brcko, visoko, stolac, trebevic, trebinje, livno, bijambare, perucica };
export default ALL[MAP_ID] || mostar;
