// Stolac (summer): 45 learnable words + the finale word 'vječnost', plus the culture travelogue page.
// Keep this module import-free so the Bosnia map (src/maps/counts.js) stays light.
export const WORDS = {
  // The Bregava and its mills (6)
  slap:        { word: 'slap',         en: 'waterfall',                  q: 'Where the Bregava tumbles white over a step in its bed. Which word is it?', choices: ['slap', 'bunar', 'bazen'] },
  mlinica:     { word: 'mlinica',      en: 'little watermill',           q: 'The small stone hut on the bank where the river turns a millstone. Which word is it?', choices: ['mlinica', 'škola', 'štala'] },
  zlijeb:      { word: 'žlijeb',       en: 'wooden chute',               q: 'The wooden trough that leads the water down into the mill. Which word is it?', choices: ['žlijeb', 'dimnjak', 'bunar'] },
  brana:       { word: 'brana',        en: 'weir',                       q: 'The low wall of stone across the river that holds the water back. Which word is it?', choices: ['brana', 'ograda', 'staza'] },
  vir:         { word: 'vir',          en: 'deep pool',                  q: 'The deep green water at the foot of the waterfall, good for a swim. Which word is it?', choices: ['vir', 'brijeg', 'vjetar'] },
  mostic:      { word: 'mostić',       en: 'little bridge',              q: 'The small arched stone footbridge over the Bregava. Which word is it?', choices: ['mostić', 'tunel', 'kapija'] },

  // The old town (10)
  dzamija:     { word: 'džamija',      en: 'mosque',                     q: 'The Emperor\'s Mosque, the great stone house of prayer in the town. Which word is it?', choices: ['džamija', 'pošta', 'škola'] },
  munara:      { word: 'munara',       en: 'minaret',                    q: 'The tall slim stone tower beside the mosque. Which word is it?', choices: ['munara', 'dimnjak', 'kapija'] },
  carsija:     { word: 'čaršija',      en: 'old bazaar street',          q: 'The old market street lined with little stone shops. Which word is it?', choices: ['čaršija', 'autoput', 'park'] },
  ducan:       { word: 'dućan',        en: 'small shop',                 q: 'One little stone shop with its goods set out at the front. Which word is it?', choices: ['dućan', 'garaža', 'bolnica'] },
  kapci:       { word: 'kapci',        en: 'wooden shutters',            q: 'The wooden boards folded open over the shop fronts. Which word is it?', choices: ['kapci', 'vrata', 'zavjese'] },
  begovina:    { word: 'begovina',     en: 'beg\'s mansion',             q: 'The walled stone house of the old beg family, the grandest home in Stolac. Which word is it?', choices: ['begovina', 'kasarna', 'tvornica'] },
  stepenice:   { word: 'stepenice',    en: 'stairs, steps',              q: 'The worn stone steps climbing up between the houses. Which word is it?', choices: ['stepenice', 'ljestve', 'tobogan'] },
  cesma:       { word: 'česma',        en: 'public fountain',            q: 'The stone fountain where people fill their bottles with cold water. Which word is it?', choices: ['česma', 'kada', 'kanta'] },
  basta:       { word: 'bašta',        en: 'garden',                     q: 'The walled plot behind the house, with rows of vegetables, melons and a fig tree. Which word is it?', choices: ['bašta', 'šuma', 'pustinja'] },
  kamen:       { word: 'kamen',        en: 'stone',                      q: 'What the houses, walls and roofs of Stolac are all built of. Which word is it?', choices: ['kamen', 'drvo', 'staklo'] },

  // Vidoški grad, the fortress on the hill (5)
  utvrda:      { word: 'utvrda',       en: 'fortress',                   q: 'Vidoški grad, the great fortress stretched along the hill above the town. Which word is it?', choices: ['utvrda', 'pijaca', 'stanica'] },
  bedem:       { word: 'bedem',        en: 'rampart',                    q: 'The thick defensive wall with a walkway along its top. Which word is it?', choices: ['bedem', 'pločnik', 'krov'] },
  kula:        { word: 'kula',         en: 'tower',                      q: 'The tall square stone tower at the heart of the fortress. Which word is it?', choices: ['kula', 'kuća', 'munara'] },
  puskarnica:  { word: 'puškarnica',   en: 'loophole',                   q: 'The narrow slits in the wall that defenders shot through. Which word is it?', choices: ['puškarnica', 'prozor', 'dimnjak'] },
  top:         { word: 'top',          en: 'cannon',                     q: 'The old iron gun on wooden wheels pointing out over the valley. Which word is it?', choices: ['top', 'bure', 'lula'] },

  // Radimlja, the field of stećci (5 + the last)
  nekropola:   { word: 'nekropola',    en: 'necropolis, old graveyard',  q: 'The field of medieval tombstones by the road outside town. Which word is it?', choices: ['nekropola', 'luka', 'šuma'] },
  reljef:      { word: 'reljef',       en: 'relief carving',             q: 'The figures carved standing out from the face of the big stone. Which word is it?', choices: ['reljef', 'bunar', 'most'] },
  vitez:       { word: 'vitez',        en: 'knight',                     q: 'The carved figure with a sword and his right hand raised high in greeting. Which word is it?', choices: ['vitez', 'kralj', 'ribar'] },
  jelen:       { word: 'jelen',        en: 'stag, deer',                 q: 'The animal with great antlers carved in the hunting scene. Which word is it?', choices: ['jelen', 'konj', 'vuk'] },

  // Daorson, the Illyrian hillfort (3)
  gradina:     { word: 'gradina',      en: 'ancient hillfort',           q: 'The flat hilltop where the Illyrian town of Daorson once stood. Which word is it?', choices: ['gradina', 'luka', 'njiva'] },
  zidine:      { word: 'zidine',       en: 'old walls',                  q: 'The mighty walls built of enormous stones fitted together without mortar. Which word is it?', choices: ['zidine', 'ograde', 'mostovi'] },
  gromada:     { word: 'gromada',      en: 'huge block of stone',        q: 'One single giant stone in the wall, bigger than a car. Which word is it?', choices: ['gromada', 'cigla', 'oblutak'] },

  // The painters by the river (6)
  slikar:      { word: 'slikar',       en: 'painter',                    q: 'Who stands by the Bregava painting the hill, the river and the little bridge?', choices: ['slikar', 'pisac', 'ribar'] },
  stafelaj:    { word: 'štafelaj',     en: 'easel',                      q: 'The wooden stand on three legs that holds the picture up. Which word is it?', choices: ['štafelaj', 'stolica', 'ljestve'] },
  platno:      { word: 'platno',       en: 'canvas',                     q: 'The white cloth stretched on a frame that the picture is painted on. Which word is it?', choices: ['platno', 'papir', 'staklo'] },
  kist:        { word: 'kist',         en: 'paintbrush',                 q: 'The thin stick with soft hairs at the tip, dipped in colour. Which word is it?', choices: ['kist', 'olovka', 'češalj'] },
  paleta:      { word: 'paleta',       en: 'palette',                    q: 'The flat board with blobs of colour where the paints are mixed. Which word is it?', choices: ['paleta', 'tanjir', 'tacna'] },
  sesir:       { word: 'šešir',        en: 'hat',                        q: 'The wide straw hat left on the stool to keep off the summer sun. Which word is it?', choices: ['šešir', 'kapa', 'marama'] },

  // Summer in Herzegovina (11)
  lubenica:    { word: 'lubenica',     en: 'watermelon',                 q: 'The big striped green fruit, one cut open to show its red flesh. Which word is it?', choices: ['lubenica', 'bundeva', 'dinja'] },
  smokva:      { word: 'smokva',       en: 'fig tree',                   q: 'The broad-leaved tree in the garden heavy with sweet purple fruit. Which word is it?', choices: ['smokva', 'jabuka', 'kruška'] },
  maslina:     { word: 'maslina',      en: 'olive tree',                 q: 'The silvery-grey trees on the terraces whose fruit gives oil. Which word is it?', choices: ['maslina', 'bor', 'vrba'] },
  kupina:      { word: 'kupina',       en: 'blackberry bush',            q: 'The prickly bush along the wall covered in dark berries. Which word is it?', choices: ['kupina', 'ruža', 'kopriva'] },
  hrast:       { word: 'hrast',        en: 'oak tree',                   q: 'The great old tree on the hillside, giving deep shade. Which word is it?', choices: ['hrast', 'palma', 'jela'] },
  cvrcak:      { word: 'cvrčak',       en: 'cicada',                     q: 'The insect on the olive trunk that sings all through the hot afternoon. Which word is it?', choices: ['cvrčak', 'pčela', 'mrav'] },
  guster:      { word: 'gušter',       en: 'lizard',                     q: 'The little green animal basking on the hot stone wall. Which word is it?', choices: ['gušter', 'puž', 'miš'] },
  rak:         { word: 'rak',          en: 'crayfish',                   q: 'The small clawed creature on a stone in the clear river water. Which word is it?', choices: ['rak', 'riba', 'žaba'] },
  ovca:        { word: 'ovca',         en: 'sheep',                      q: 'The woolly animals grazing on the dry slope. Which word is it?', choices: ['ovca', 'konj', 'krava'] },
  pastir:      { word: 'pastir',       en: 'shepherd',                   q: 'Who watches over the sheep with his long staff?', choices: ['pastir', 'lovac', 'vojnik'] },
  // the last word: the stećak
  stecak:      { word: 'stećak',       en: 'medieval tombstone',         q: 'The huge carved stone tombs of medieval Bosnia, like houses for the dead. Which word is it?', choices: ['stećak', 'oltar', 'kamion'] },

  // Finale
  vjecnost:    { word: 'vječnost',     en: 'eternity' },
};

export const ORDER = Object.keys(WORDS);

export const CULTURE = {
  place: 'Stolac',
  subtitle: 'Bosnia and Herzegovina · on the Bregava',
  facts: [
    ['Radimlja', 'Just outside Stolac lies Radimlja, one of the finest necropolises of stećci, the great carved tombstones of medieval Bosnia. Its knight with a raised right hand has become a symbol of the country. The stećci are on UNESCO\'s World Heritage list.'],
    ['The Bregava', 'The little Bregava runs through the town in cascades and pools, and once turned dozens of mills. In summer the children swim in its cold green pools.'],
    ['Vidoški grad', 'The fortress of Vidoški grad stretches along the hill above Stolac, one of the largest in Herzegovina, held in turn by Bosnian nobles, Ottomans and Austrians.'],
    ['Daorson', 'On a hill nearby are the ruins of Daorson, a town of the Illyrian Daorsi built over two thousand years ago, with walls of huge stone blocks fitted without mortar.'],
    ['The old town', 'Stolac\'s stone houses, the Emperor\'s Mosque, the čaršija and the Begovina of the Rizvanbegović family make it one of the most beautiful old towns of Herzegovina.'],
    ['The painters\' town', 'Artists have long come to paint the mills and cascades of the Bregava; Stolac has held painters\' colonies since the 1960s.'],
  ],
};
