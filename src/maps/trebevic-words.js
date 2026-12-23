// Trebević (winter): 43 learnable words + the finale word 'olimpijada', plus the culture travelogue page.
// Keep this module import-free so the Bosnia map (src/maps/counts.js) stays light.
export const WORDS = {
  // The cable car (5)
  zicara:      { word: 'žičara',       en: 'cable car',                  q: 'The cable car that carries people from the city up the mountain. Which word is it?', choices: ['žičara', 'jedrilica', 'podmornica'] },
  kabina:      { word: 'kabina',       en: 'cable car cabin',            q: 'The little red boxes with windows gliding up and down on the cable. Which word is it?', choices: ['kabina', 'autobus', 'balon'] },
  sajla:       { word: 'sajla',        en: 'steel cable',                q: 'The thick steel rope stretched from the city to the mountain top. Which word is it?', choices: ['sajla', 'lopata', 'kanta'] },
  stub:        { word: 'stub',         en: 'pylon',                      q: 'The tall steel towers holding the cable up over the slope. Which word is it?', choices: ['stub', 'jarbol', 'dimnjak'] },
  kotac:       { word: 'kotač',        en: 'wheel (pulley)',             q: 'The great round wheel at the top station that the cable runs round. Which word is it?', choices: ['kotač', 'sat', 'tanjir'] },

  // The lookout and the old observatory (5)
  vidikovac:   { word: 'vidikovac',    en: 'lookout',                    q: 'The wooden platform at the edge with the whole city spread out below. Which word is it?', choices: ['vidikovac', 'balkon', 'most'] },
  dvogled:     { word: 'dvogled',      en: 'binoculars',                 q: 'The viewer on a post for looking far down into the valley. Which word is it?', choices: ['dvogled', 'naočale', 'kamera'] },
  zvjezdarnica:{ word: 'zvjezdarnica', en: 'observatory',                q: 'The round ruined building where astronomers once watched the stars. Which word is it?', choices: ['zvjezdarnica', 'bolnica', 'tvornica'] },
  kupola:      { word: 'kupola',       en: 'dome',                       q: 'The rounded roof of the observatory, now only bare ribs. Which word is it?', choices: ['kupola', 'kula', 'česma'] },
  teleskop:    { word: 'teleskop',     en: 'telescope',                  q: 'The long white tube pointed at the sky for looking at the stars. Which word is it?', choices: ['teleskop', 'top', 'mikroskop'] },

  // The mountain hut (8)
  koliba:      { word: 'koliba',       en: 'mountain hut',               q: 'The little wooden house in the snow where walkers warm up. Which word is it?', choices: ['koliba', 'palata', 'škola'] },
  dim:         { word: 'dim',          en: 'smoke',                      q: 'The grey puffs curling up from the hut\'s chimney. Which word is it?', choices: ['dim', 'magla', 'oblak'] },
  drva:        { word: 'drva',         en: 'firewood',                   q: 'The split logs stacked against the hut wall for the stove. Which word is it?', choices: ['drva', 'cigle', 'kosti'] },
  sjekira:     { word: 'sjekira',      en: 'axe',                        q: 'The tool stuck in the chopping block, for splitting logs. Which word is it?', choices: ['sjekira', 'lopata', 'čekić'] },
  caj:         { word: 'čaj',          en: 'tea',                        q: 'The hot steaming drink waiting on the porch rail. Which word is it?', choices: ['čaj', 'sok', 'voda'] },
  solja:       { word: 'šolja',        en: 'mug, cup',                   q: 'What the hot tea is in, with a handle to hold. Which word is it?', choices: ['šolja', 'flaša', 'tanjir'] },
  ledenica:    { word: 'ledenica',     en: 'icicle',                     q: 'The long pointed spikes of ice hanging from the roof edge. Which word is it?', choices: ['ledenica', 'svijeća', 'olovka'] },
  krov:        { word: 'krov',         en: 'roof',                       q: 'The steep top of the hut, heavy with snow. Which word is it?', choices: ['krov', 'pod', 'zid'] },

  // Winter fun (8)
  snjegovic:   { word: 'snjegović',    en: 'snowman',                    q: 'The round white figure built of three balls of snow. Which word is it?', choices: ['snjegović', 'lutka', 'strašilo'] },
  mrkva:       { word: 'mrkva',        en: 'carrot',                     q: 'The orange thing stuck in the snowman\'s face for a nose. Which word is it?', choices: ['mrkva', 'banana', 'paprika'] },
  sal:         { word: 'šal',          en: 'scarf',                      q: 'The striped woolly thing wrapped round the snowman\'s neck. Which word is it?', choices: ['šal', 'kaiš', 'pojas'] },
  rukavice:    { word: 'rukavice',     en: 'gloves, mittens',            q: 'The pair of woolly things for warm hands, left on the snowman\'s arms. Which word is it?', choices: ['rukavice', 'čarape', 'papuče'] },
  grudva:      { word: 'grudva',       en: 'snowball',                   q: 'The round balls of packed snow piled up for a snowball fight. Which word is it?', choices: ['grudva', 'lopta', 'kamen'] },
  sanke:       { word: 'sanke',        en: 'sled',                       q: 'The wooden sled with runners waiting at the top of the slope. Which word is it?', choices: ['sanke', 'kolica', 'čamac'] },
  skije:       { word: 'skije',        en: 'skis',                       q: 'The pair by the hut wall that you strap to your boots to glide down the snow. Which word is it?', choices: ['skije', 'čizme', 'klizaljke'] },
  skijas:      { word: 'skijaš',       en: 'skier',                      q: 'Who is gliding across the snow on two long boards?', choices: ['skijaš', 'plivač', 'biciklist'] },

  // The mountain's nature (9)
  jela:        { word: 'jela',         en: 'fir tree',                   q: 'The dark green evergreen trees with snow on their branches. Which word is it?', choices: ['jela', 'breza', 'vrba'] },
  smreka:      { word: 'smreka',       en: 'spruce',                     q: 'The tall blue-green spruces rising above the others. Which word is it?', choices: ['smreka', 'bukva', 'hrast'] },
  lisica:      { word: 'lisica',       en: 'fox',                        q: 'The red animal with a bushy white-tipped tail, out on the snow. Which word is it?', choices: ['lisica', 'mačka', 'pas'] },
  srna:        { word: 'srna',         en: 'roe deer',                   q: 'The slender brown deer standing at the edge of the forest. Which word is it?', choices: ['srna', 'krava', 'ovca'] },
  zec:         { word: 'zec',          en: 'hare',                       q: 'The animal with long ears that hops across the snowy meadow. Which word is it?', choices: ['zec', 'miš', 'jež'] },
  sova:        { word: 'sova',         en: 'owl',                        q: 'The round-faced bird sitting on the old stump with big round eyes. Which word is it?', choices: ['sova', 'golub', 'kokoš'] },
  djetlic:     { word: 'djetlić',      en: 'woodpecker',                 q: 'The red-capped bird clinging to a trunk, knocking on the bark. Which word is it?', choices: ['djetlić', 'vrabac', 'patka'] },
  vjeverica:   { word: 'vjeverica',    en: 'squirrel',                   q: 'The little red animal with a fluffy tail nibbling a cone on a stump. Which word is it?', choices: ['vjeverica', 'kuna', 'zec'] },
  tragovi:     { word: 'tragovi',      en: 'footprints, tracks',         q: 'The marks left in the fresh snow by an animal walking past. Which word is it?', choices: ['tragovi', 'rupe', 'kamenčići'] },

  // The city below (3)
  grad:        { word: 'grad',         en: 'city',                       q: 'Sarajevo, spread out in the valley far below the mountain. Which word is it?', choices: ['grad', 'selo', 'more'] },
  dolina:      { word: 'dolina',       en: 'valley',                     q: 'The long low land between the mountains where the city lies. Which word is it?', choices: ['dolina', 'vrh', 'pećina'] },
  krovovi:     { word: 'krovovi',      en: 'rooftops',                   q: 'The hundreds of red roofs of the city seen from above. Which word is it?', choices: ['krovovi', 'prozori', 'mostovi'] },

  // The Olympic bobsleigh track (4 + the last)
  bob:         { word: 'bob',          en: 'bobsleigh',                  q: 'The old racing sled on display at the start of the track. Which word is it?', choices: ['bob', 'auto', 'kajak'] },
  krivina:     { word: 'krivina',      en: 'bend, curve',                q: 'Where the track sweeps round in a steep banked turn. Which word is it?', choices: ['krivina', 'raskrsnica', 'pećina'] },
  grafit:      { word: 'grafit',       en: 'graffiti',                   q: 'The bright painted pictures and letters covering the old track walls. Which word is it?', choices: ['grafit', 'tapeta', 'poster'] },
  beton:       { word: 'beton',        en: 'concrete',                   q: 'The grey pillars of cast stone holding the track up. Which word is it?', choices: ['beton', 'drvo', 'staklo'] },
  // the last word: the track itself
  staza:       { word: 'staza',        en: 'track',                      q: 'The winding Olympic bobsleigh run of 1984, snaking down through the forest. Which word is it?', choices: ['staza', 'cesta', 'rijeka'] },

  // Finale
  olimpijada:  { word: 'olimpijada',   en: 'the Olympic Games' },
};

export const ORDER = Object.keys(WORDS);

export const CULTURE = {
  place: 'Trebević',
  subtitle: 'Bosnia and Herzegovina · the mountain above Sarajevo',
  facts: [
    ['Sarajevo\'s mountain', 'Trebević rises right above Sarajevo, to 1,629 metres. For generations it has been the city\'s place for walks, picnics, sledging and fresh air, close enough to reach on foot from the old town.'],
    ['1984', 'At the 1984 Winter Olympics, the bobsleigh and luge races were held on Trebević, on a concrete track winding 1,300 metres down through the forest.'],
    ['The graffiti track', 'Damaged in the war of the 1990s and left to the forest, the old track has become a gallery of graffiti, visited by walkers and artists from all over the world.'],
    ['The cable car', 'The cable car from Bistrik in the old town up to Trebević first opened in 1959. Destroyed in the war, it was rebuilt and opened again in 2018, carrying people up in about ten minutes.'],
    ['The observatory', 'On the mountain stand the ruins of an astronomical observatory from before the war, once used by the city\'s stargazers.'],
    ['Winter on the mountain', 'In winter the forests of fir and spruce fill with snow; foxes, roe deer and hares leave their tracks around the mountain huts.'],
  ],
};
