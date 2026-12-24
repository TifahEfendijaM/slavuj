// The code of each town, loaded only when that town is played (boot.js asks for it as early as it can, current.js uses it).
import { MAP_ID } from './index.js';

const TOWNS = {
  mostar: () => import('./mostar.js'),
  sarajevo: () => import('./sarajevo.js'),
  jahorina: () => import('./jahorina.js'),
  jajce: () => import('./jajce.js'),
  travnik: () => import('./travnik.js'),
  neum: () => import('./neum.js'),
  banjaluka: () => import('./banjaluka.js'),
  tuzla: () => import('./tuzla.js'),
  bihac: () => import('./bihac.js'),
  visegrad: () => import('./visegrad.js'),
  blagaj: () => import('./blagaj.js'),
  perucica: () => import('./perucica.js'),
  bijambare: () => import('./bijambare.js'),
  trebevic: () => import('./trebevic.js'),
  vrelobosne: () => import('./vrelobosne.js'),
  stolac: () => import('./stolac.js'),
  visoko: () => import('./visoko.js'),
  brcko: () => import('./brcko.js'),
  konjic: () => import('./konjic.js'),
  trebinje: () => import('./trebinje.js'),
  livno: () => import('./livno.js'),
};
export const loadTown = () => (TOWNS[MAP_ID] || TOWNS.mostar)();
