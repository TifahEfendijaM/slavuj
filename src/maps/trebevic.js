// Trebević (winter): map module (see trebevic-world.js for the mountain).
import { buildTrebevicWorld, TOWN_Y, VAL_Y } from './trebevic-world.js';
import * as words from './trebevic-words.js';
import { townModule } from './townmod.js';
import { createWinterSnow } from '../winter-snow.js';
import { Vector3 } from 'three';
import art from '../../assets/journal-trebevic.webp';

const V = (x, y, z) => new Vector3(x, y, z);

export default townModule({
  id: 'trebevic', name: 'Trebević', art,
  artAlt: 'Trebević in winter: the snowy mountain with its cable car and the old Olympic bobsleigh track, Sarajevo far below in the valley, painted in watercolour',
  words, ground: TOWN_Y, bounds: { boundsRadius: 250, ceiling: 110 },
  build: buildTrebevicWorld,
  particles: (scene) => createWinterSnow(scene, { count: 420, radius: 150, maxY: 70, minY: VAL_Y }),
  loops: [['winter-wind', [0, 20, 0], 200, 0.1], ['hearth-fire', [60, TOWN_Y + 1, 40], 14, 0.12], ['cable-hum', [30, TOWN_Y + 6, -44], 20, 0.08]],
  calls: [['owl-hoot', [72, TOWN_Y + 2, 112], 50, 0.14, 12, 22]],
  sideOf(f) {
    if (f.y < TOWN_Y - 6) return Math.PI;
    if (f.z < -30) return Math.PI;
    return 0;
  },
  text: {
    firstHint: 'fly to the glowing orb by the cable car station',
    first: 'New orbs have appeared all over Trebević and the city below. Find them in any order.',
    last: { id: 'staza', msg: 'Only one orb is left. It is waiting in the old Olympic bobsleigh track, winding through the forest.' },
    fleur: 'Something golden is shining above the bobsleigh track. Fly through it.',
    awake: 'Trebević has woken up under the winter sky. You can now explore it freely.',
  },
  finale: {
    word: 'olimpijada',
    paints: ['riverbank', 'town', 'hills', 'bregovi', 'props', 'passerby', 'smoke', 'fes', 'coffee', 'ski', 'skis', 'fish'],
    photo: { from: V(10, 18, 60), to: V(-60, 8, 92) },
    P: [[2.5, -56, 26, 96], [5.5, -32, 20, 74], [8.5, 16, 12, 34], [10.5, 30, 10, 6], [12.4, 39, 9, -28], [14.2, 40, 8.5, -56], [16.5, 38, -4, -84], [18.8, 39, -17, -106], [21.2, 38, -33, -134], [23.6, 8, -40, -160], [26.5, -20, -44, -180]],
    shots: [
      { t0: 0, t1: 7, from: V(-10, 30, 130), to: V(-20, 34, 150), lookFrom: V(-60, 8, 90), lookTo: V(-56, 12, 70) },
      { t0: 7, t1: 13.4, from: V(60, 16, 40), to: V(50, 12, -10), lookFrom: V(38, 3, -12), lookTo: V(30, 4, -44) },
      { t0: 13.4, t1: 22, from: V(49, 21, -46), to: V(55, -10, -110), lookFrom: V(30, -4, -90), lookTo: V(20, VAL_Y + 4, -190) },
      { t0: 22, t1: 26, from: V(-40, VAL_Y + 30, -140), to: V(-60, VAL_Y + 36, -130), lookFrom: V(0, VAL_Y + 4, -200), lookTo: V(30, TOWN_Y, -60) },
    ],
    cry: 'owl-hoot',
  },
  ambience: { water() { return 0.05; }, murmur: [[60, TOWN_Y, 46], [30, TOWN_Y, 88], [0, VAL_Y, -190]] },
});
