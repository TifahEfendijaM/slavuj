// Bijambare (spring): 40 learnable words + the finale word 'otkriće', plus the culture travelogue page.
// Keep this module import-free so the Bosnia map (src/maps/counts.js) stays light.
export const WORDS = {
  // The cave (16 + the last)
  stijena:     { word: 'stijena',      en: 'rock face, cliff',           q: 'The grey limestone wall rising above the meadow, with the cave in its foot. Which word is it?', choices: ['stijena', 'livada', 'ograda'] },
  ulaz:        { word: 'ulaz',         en: 'entrance',                   q: 'The dark arched opening in the rock where you walk into the cave. Which word is it?', choices: ['ulaz', 'izlaz', 'prozor'] },
  mahovina:    { word: 'mahovina',     en: 'moss',                       q: 'The soft green cushion growing on the damp boulders by the cave. Which word is it?', choices: ['mahovina', 'trava', 'snijeg'] },
  kaciga:      { word: 'kaciga',       en: 'helmet',                     q: 'The hard hats on the rack inside the entrance, to protect your head. Which word is it?', choices: ['kaciga', 'šešir', 'lonac'] },
  ograda:      { word: 'ograda',       en: 'railing',                    q: 'The wooden handrail along the walkway through the cave. Which word is it?', choices: ['ograda', 'stepenice', 'ljestve'] },
  lampa:       { word: 'lampa',        en: 'lamp',                       q: 'The little lights on posts along the walkway, so you can see the cave. Which word is it?', choices: ['lampa', 'svijeća', 'zvijezda'] },
  dvorana:     { word: 'dvorana',      en: 'hall, chamber',              q: 'The great high room deep inside the rock. Which word is it?', choices: ['dvorana', 'hodnik', 'podrum'] },
  stalaktit:   { word: 'stalaktit',    en: 'stalactite',                 q: 'The stone icicles hanging down from the cave roof. Which word is it?', choices: ['stalaktit', 'stalagmit', 'svijeća'] },
  stalagmit:   { word: 'stalagmit',    en: 'stalagmite',                 q: 'The stone spikes growing up from the cave floor, drop by drop. Which word is it?', choices: ['stalagmit', 'stalaktit', 'stub'] },
  stalagnat:   { word: 'stalagnat',    en: 'cave column',                q: 'Where a hanging and a rising stone have met and joined into one pillar. Which word is it?', choices: ['stalagnat', 'stalaktit', 'dimnjak'] },
  kap:         { word: 'kap',          en: 'drop (of water)',            q: 'The tiny bead of water at the tip of a stalactite, about to fall. Which word is it?', choices: ['kap', 'zrno', 'iskra'] },
  vodic:       { word: 'vodič',        en: 'guide',                      q: 'Who leads the visitors through the cave with a lamp, telling its story?', choices: ['vodič', 'vozač', 'čuvar'] },
  siga:        { word: 'siga',         en: 'flowstone',                  q: 'The rippling folds of stone flowing down the chamber wall, as if a waterfall had frozen. Which word is it?', choices: ['siga', 'mahovina', 'trava'] },
  speleolog:   { word: 'speleolog',    en: 'caver, speleologist',        q: 'Who explores and maps caves, with a rope and a lamp on the helmet?', choices: ['speleolog', 'arheolog', 'rudar'] },
  sismis:      { word: 'šišmiš',       en: 'bat',                        q: 'The little animals hanging upside down from the cave roof. Which word is it?', choices: ['šišmiš', 'sova', 'golub'] },
  jezerce:     { word: 'jezerce',      en: 'little lake',                q: 'The still, clear pool of water in the farthest chamber of the cave. Which word is it?', choices: ['jezerce', 'more', 'bunar'] },

  // The plateau in spring (23)
  jezero:      { word: 'jezero',       en: 'lake',                       q: 'The small calm lake on the plateau, reflecting the sky. Which word is it?', choices: ['jezero', 'rijeka', 'more'] },
  lopoc:       { word: 'lopoč',        en: 'water lily',                 q: 'The round floating leaves with white flowers on the lake. Which word is it?', choices: ['lopoč', 'ruža', 'suncokret'] },
  trska:       { word: 'trska',        en: 'reeds',                      q: 'The tall thin stalks growing thickly at the lake\'s edge. Which word is it?', choices: ['trska', 'trava', 'kukuruz'] },
  potok:       { word: 'potok',        en: 'brook, stream',              q: 'The little stream of clear water running across the meadow to the lake. Which word is it?', choices: ['potok', 'rijeka', 'kanal'] },
  izvor:       { word: 'izvor',        en: 'spring (of water)',          q: 'Where cold clear water comes out of the ground through a wooden pipe. Which word is it?', choices: ['izvor', 'zaljev', 'oblak'] },
  korito:      { word: 'korito',       en: 'trough',                     q: 'The long wooden box under the spring where the water collects. Which word is it?', choices: ['korito', 'kanta', 'kada'] },
  brvno:       { word: 'brvno',        en: 'log bridge',                 q: 'The single fallen tree trunk laid across the brook to walk over. Which word is it?', choices: ['brvno', 'ostrvo', 'čamac'] },
  paprat:      { word: 'paprat',       en: 'fern',                       q: 'The feathery green plants growing in the damp shade by the brook. Which word is it?', choices: ['paprat', 'kaktus', 'palma'] },
  proplanak:   { word: 'proplanak',    en: 'clearing, glade',            q: 'The open sunny meadow in the middle of the forest, full of flowers. Which word is it?', choices: ['proplanak', 'šuma', 'pustinja'] },
  safran:      { word: 'šafran',       en: 'crocus',                     q: 'The little purple cup-shaped flowers among the first of the mountain spring. Which word is it?', choices: ['šafran', 'mak', 'tulipan'] },
  visibaba:    { word: 'visibaba',     en: 'snowdrop',                   q: 'The small white flowers with drooping heads, out as soon as the snow melts. Which word is it?', choices: ['visibaba', 'ruža', 'suncokret'] },
  ljubicica:   { word: 'ljubičica',    en: 'violet',                     q: 'The tiny sweet-smelling purple-blue flowers in the grass. Which word is it?', choices: ['ljubičica', 'tratinčica', 'maslačak'] },
  leptir:      { word: 'leptir',       en: 'butterfly',                  q: 'The insects with bright wings fluttering over the flowers. Which word is it?', choices: ['leptir', 'muha', 'pčela'] },
  brvnara:     { word: 'brvnara',      en: 'log cabin',                  q: 'The wooden lodge built of whole logs at the edge of the meadow. Which word is it?', choices: ['brvnara', 'zgrada', 'garaža'] },
  deka:        { word: 'deka',         en: 'blanket',                    q: 'The checked cloth spread out on the grass for a picnic. Which word is it?', choices: ['deka', 'zastava', 'tepih'] },
  korpa:       { word: 'korpa',        en: 'basket',                     q: 'The woven basket full of food on the picnic blanket. Which word is it?', choices: ['korpa', 'kofer', 'kutija'] },
  konj:        { word: 'konj',         en: 'horse',                      q: 'The big animals grazing freely on the high meadow. Which word is it?', choices: ['konj', 'krava', 'magarac'] },
  sijeno:      { word: 'sijeno',       en: 'hay',                        q: 'The pile of dry grass left out for the horses. Which word is it?', choices: ['sijeno', 'slama', 'pijesak'] },
  kukavica:    { word: 'kukavica',     en: 'cuckoo',                     q: 'The grey bird on a bare branch that calls its own name in spring. Which word is it?', choices: ['kukavica', 'vrana', 'golub'] },
  sjenica:     { word: 'sjenica',      en: 'tit (small bird)',           q: 'The little yellow and blue bird on the fence post. Which word is it?', choices: ['sjenica', 'vrabac', 'svraka'] },
  smrcak:      { word: 'smrčak',       en: 'morel mushroom',             q: 'The spring mushrooms with wrinkled honeycomb caps under the spruce. Which word is it?', choices: ['smrčak', 'vrganj', 'kamen'] },
  mravinjak:   { word: 'mravinjak',    en: 'anthill',                    q: 'The big brown mound of pine needles where the ants live. Which word is it?', choices: ['mravinjak', 'krtičnjak', 'plast'] },
  panj:        { word: 'panj',         en: 'tree stump',                 q: 'What is left of a tree after it was cut down, in the forest. Which word is it?', choices: ['panj', 'grana', 'korijen'] },
  // the last word: the cave
  pecina:      { word: 'pećina',       en: 'cave',                       q: 'The great cave of Bijambare, deep inside the rock, with its halls and passages. Which word is it?', choices: ['pećina', 'kuća', 'tunel'] },

  // Finale
  otkrice:     { word: 'otkriće',      en: 'discovery' },
};

export const ORDER = Object.keys(WORDS);

export const CULTURE = {
  place: 'Bijambare',
  subtitle: 'Bosnia and Herzegovina · a protected landscape north of Sarajevo',
  facts: [
    ['The plateau', 'Bijambare lies on a high plateau about 40 kilometres north of Sarajevo: meadows, spruce and fir forest, small lakes and streams, protected as a nature park since 2003.'],
    ['The caves', 'Its limestone is full of caves. The largest, the Main Cave, can be visited: a path leads through halls decorated with stalactites, stalagmites and columns, where bats roost through the winter.'],
    ['Made by water', 'A stalactite grows only about a centimetre in a hundred years, from drops of water leaving behind a little calcite. The caves of Bijambare took hundreds of thousands of years to form.'],
    ['Spring on the mountain', 'At about 900 metres, spring comes late: snowdrops and crocuses bloom as the snow melts, and the meadows fill with flowers in May.'],
    ['Free horses', 'Horses graze freely on the meadows of the plateau, a familiar sight for walkers and picnickers.'],
    ['All year round', 'Bijambare is a favourite outing from Sarajevo all year: walks and picnics in summer, and cross-country skiing in winter.'],
  ],
};
