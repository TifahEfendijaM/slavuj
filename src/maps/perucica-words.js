// Perućica (autumn): 39 learnable words + the last word 'prašuma', the finale word 'divljina', plus the culture travelogue page.
// Keep this module import-free so the Bosnia map (src/maps/counts.js) stays light.
export const WORDS = {
  // The waterfall and the mountain (7)
  slap:        { word: 'slap',         en: 'waterfall',                  q: 'Skakavac, the white ribbon of water falling down the cliff. Which word is it?', choices: ['slap', 'most', 'dimnjak'] },
  vir:         { word: 'vir',          en: 'plunge pool',                q: 'The deep round pool at the foot of the waterfall, churning white. Which word is it?', choices: ['vir', 'vrh', 'most'] },
  litica:      { word: 'litica',       en: 'sheer cliff',                q: 'The steep rock wall the waterfall leaps from. Which word is it?', choices: ['litica', 'livada', 'ulica'] },
  kanjon:      { word: 'kanjon',       en: 'canyon, gorge',              q: 'The deep narrow valley the stream has cut between the rocks. Which word is it?', choices: ['kanjon', 'tunel', 'trg'] },
  planina:     { word: 'planina',      en: 'mountain',                   q: 'Maglić, the great grey mountain rising above the forest, the highest in the land. Which word is it?', choices: ['planina', 'pustinja', 'more'] },
  magla:       { word: 'magla',        en: 'fog, mist',                  q: 'The soft white cloud lying low over the valley in the autumn morning. Which word is it?', choices: ['magla', 'duga', 'kiša'] },
  snijeg:      { word: 'snijeg',       en: 'snow',                       q: 'The first white cap on the mountain top, though the forest is still gold. Which word is it?', choices: ['snijeg', 'pijesak', 'šećer'] },

  // The forest (11)
  bukva:       { word: 'bukva',        en: 'beech tree',                 q: 'The tall smooth grey trees whose leaves turn gold and copper in autumn. Which word is it?', choices: ['bukva', 'palma', 'vrba'] },
  jela:        { word: 'jela',         en: 'fir tree',                   q: 'The dark evergreen trees standing between the golden beeches. Which word is it?', choices: ['jela', 'breza', 'jabuka'] },
  javor:       { word: 'javor',        en: 'maple',                      q: 'The tree with the bright red leaves shaped like a hand. Which word is it?', choices: ['javor', 'hrast', 'bor'] },
  deblo:       { word: 'deblo',        en: 'tree trunk',                 q: 'The huge thick trunk of the old giant fir, wider than a car. Which word is it?', choices: ['deblo', 'grana', 'stub'] },
  korijen:     { word: 'korijen',      en: 'root',                       q: 'The thick twisting arms of the giant tree, gripping the ground. Which word is it?', choices: ['korijen', 'cvijet', 'list'] },
  kora:        { word: 'kora',         en: 'bark',                       q: 'The rough grey skin of the old tree, cracked and furrowed. Which word is it?', choices: ['kora', 'list', 'kamen'] },
  lisce:       { word: 'lišće',        en: 'leaves (fallen)',            q: 'The thick carpet of gold and brown on the forest floor. Which word is it?', choices: ['lišće', 'pijesak', 'snijeg'] },
  trupac:      { word: 'trupac',       en: 'log',                        q: 'The great fallen tree lying across the forest floor, slowly turning to soil. Which word is it?', choices: ['trupac', 'most', 'čamac'] },
  vrganj:      { word: 'vrganj',       en: 'porcini mushroom',           q: 'The fat brown-capped mushroom growing in the moss. Which word is it?', choices: ['vrganj', 'krompir', 'kamen'] },
  lisicarka:   { word: 'lisičarka',    en: 'chanterelle',                q: 'The little golden-yellow mushrooms shaped like trumpets. Which word is it?', choices: ['lisičarka', 'vrganj', 'cvijet'] },
  lisaj:       { word: 'lišaj',        en: 'lichen',                     q: 'The pale grey-green beard hanging from the old fir\'s branches. Which word is it?', choices: ['lišaj', 'paučina', 'konac'] },

  // The animals (10)
  medvjed:     { word: 'medvjed',      en: 'bear',                       q: 'The big brown animal ambling through the forest, looking for food before winter. Which word is it?', choices: ['medvjed', 'vuk', 'konj'] },
  mladunce:    { word: 'mladunče',     en: 'cub',                        q: 'The little bear following its mother. Which word is it?', choices: ['mladunče', 'štene', 'tele'] },
  jelen:       { word: 'jelen',        en: 'red deer (stag)',            q: 'The big deer with branching antlers at the edge of the clearing. Which word is it?', choices: ['jelen', 'krava', 'magarac'] },
  divokoza:    { word: 'divokoza',     en: 'chamois',                    q: 'The nimble wild goat with hooked horns, standing on the rocks above the waterfall. Which word is it?', choices: ['divokoza', 'ovca', 'zec'] },
  orao:        { word: 'orao',         en: 'eagle',                      q: 'The great bird circling high above the mountain. Which word is it?', choices: ['orao', 'golub', 'patka'] },
  vuk:         { word: 'vuk',          en: 'wolf',                       q: 'The grey wild animal watching from among the trees. Which word is it?', choices: ['vuk', 'pas', 'lisica'] },
  jez:         { word: 'jež',          en: 'hedgehog',                   q: 'The small animal covered in spines, rustling in the leaves. Which word is it?', choices: ['jež', 'miš', 'krtica'] },
  puh:         { word: 'puh',          en: 'dormouse',                   q: 'The little grey animal with a bushy tail, sitting in a hollow of the tree, ready to sleep all winter. Which word is it?', choices: ['puh', 'zec', 'ptica'] },
  dazdevnjak:  { word: 'daždevnjak',   en: 'fire salamander',            q: 'The black and yellow creature on the wet stone after the rain. Which word is it?', choices: ['daždevnjak', 'gušter', 'puž'] },
  pastrmka:    { word: 'pastrmka',     en: 'trout',                      q: 'The speckled fish in the clear cold water of the Sutjeska. Which word is it?', choices: ['pastrmka', 'ajkula', 'rak'] },

  // Walkers and the ranger (8)
  cuvar:       { word: 'čuvar',        en: 'ranger, warden',             q: 'Who looks after the forest and its animals, in a green uniform?', choices: ['čuvar', 'konobar', 'vozač'] },
  planinar:    { word: 'planinar',     en: 'hiker, mountaineer',         q: 'Who is walking up the trail with a big backpack and boots?', choices: ['planinar', 'ribar', 'pekar'] },
  putokaz:     { word: 'putokaz',      en: 'signpost',                   q: 'The wooden post with arrows pointing the way to the waterfall. Which word is it?', choices: ['putokaz', 'semafor', 'zastava'] },
  markacija:   { word: 'markacija',    en: 'trail marker',               q: 'The red and white ring painted on a tree to show the path. Which word is it?', choices: ['markacija', 'meta', 'grafit'] },
  stap:        { word: 'štap',         en: 'walking stick',              q: 'The long wooden stick a hiker walks with, left here against the signpost. Which word is it?', choices: ['štap', 'kišobran', 'veslo'] },
  sator:       { word: 'šator',        en: 'tent',                       q: 'The little orange shelter pitched on the meadow for the night. Which word is it?', choices: ['šator', 'kuća', 'auto'] },
  vatra:       { word: 'vatra',        en: 'campfire',                   q: 'The fire crackling inside a ring of stones by the tent. Which word is it?', choices: ['vatra', 'voda', 'lampa'] },
  lonac:       { word: 'lonac',        en: 'pot',                        q: 'The black pot hanging over the fire, with soup bubbling in it. Which word is it?', choices: ['lonac', 'kanta', 'šešir'] },

  // The valley (3)
  rijeka:      { word: 'rijeka',       en: 'river',                      q: 'The Sutjeska, the clear green river running through the valley. Which word is it?', choices: ['rijeka', 'cesta', 'pruga'] },
  most:        { word: 'most',         en: 'bridge',                     q: 'The wooden footbridge over the Sutjeska. Which word is it?', choices: ['most', 'brod', 'vrata'] },
  spomenik:    { word: 'spomenik',     en: 'monument',                   q: 'The two great grey stone wings on the meadow at Tjentište, remembering the battle of 1943. Which word is it?', choices: ['spomenik', 'zgrada', 'stijena'] },
  // the last word: the primeval forest
  prasuma:     { word: 'prašuma',      en: 'primeval forest',            q: 'Perućica, the ancient forest no one has ever cut, where the giant trees grow and fall on their own. Which word is it?', choices: ['prašuma', 'park', 'vrt'] },

  // Finale
  divljina:    { word: 'divljina',     en: 'wilderness' },
};

export const ORDER = Object.keys(WORDS);

export const CULTURE = {
  place: 'Perućica',
  subtitle: 'Bosnia and Herzegovina · the primeval forest of Sutjeska National Park',
  facts: [
    ['A forest never cut', 'Perućica is one of the last primeval forests of Europe: about 1,400 hectares that have never been logged, where trees are born, grow old and fall on their own.'],
    ['Giant trees', 'Its beeches, firs and spruces grow taller than in any ordinary forest; some spruces reach over 60 metres, and some trees are several hundred years old.'],
    ['Skakavac', 'At the edge of the forest the Skakavac stream leaps over a cliff in a waterfall about 75 metres high, seen best from a lookout across the gorge.'],
    ['Maglić', 'Above the forest rises Maglić, at 2,386 metres the highest mountain of Bosnia and Herzegovina. Its name comes from magla, fog.'],
    ['Sutjeska', 'The forest lies in Sutjeska, the oldest national park in the country (1962). In the valley at Tjentište stands a great monument to the Battle of the Sutjeska of 1943.'],
    ['Autumn', 'In autumn the beeches turn gold and copper among the dark firs, mushrooms fill the forest floor, and bears feed before their winter sleep.'],
  ],
};
