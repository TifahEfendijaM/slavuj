// Trebević (winter): 62 learnable words + the finale word 'olimpijada', plus the culture travelogue page.
// Keep this module import-free so the Bosnia map (src/maps/counts.js) stays light.
export const WORDS = {
  // The cable car and its upper station (10)
  zicara:      { word: 'žičara',       en: 'cable car',                  q: 'The line that carries people in cabins from the city up the mountain. Which word is it?', choices: ['žičara', 'željeznica', 'podmornica'] },
  kabina:      { word: 'kabina',       en: 'cable car cabin',            q: 'The little coloured box with windows that hangs on the cable and carries people. Which word is it?', choices: ['kabina', 'kolica', 'čamac'] },
  sajla:       { word: 'sajla',        en: 'steel cable',                q: 'The thick steel rope the cabins hang on, stretched from pylon to pylon. Which word is it?', choices: ['sajla', 'ljestve', 'cijev'] },
  stub:        { word: 'stub',         en: 'pylon',                      q: 'The tall steel tower that holds the cable up over the slope. Which word is it?', choices: ['stub', 'jarbol', 'dimnjak'] },
  kotac:       { word: 'kotač',        en: 'wheel',                      q: 'The great round thing in the station that the cable runs round. Which word is it?', choices: ['kotač', 'sat', 'tanjir'] },
  stanica:     { word: 'stanica',      en: 'station',                    q: 'The building at the top where the cabins arrive and people get out. Which word is it?', choices: ['stanica', 'škola', 'pekara'] },
  terasa:      { word: 'terasa',       en: 'terrace',                    q: 'The wide open deck in front of the station, out over the slope, with a railing round it. Which word is it?', choices: ['terasa', 'pijaca', 'podrum'] },
  klupa:       { word: 'klupa',        en: 'bench',                      q: 'The wooden seat for several people, with snow on it. Which word is it?', choices: ['klupa', 'ljuljačka', 'kada'] },
  zastava:     { word: 'zastava',      en: 'flag',                       q: 'The blue and yellow cloth with stars, flying from its pole. Which word is it?', choices: ['zastava', 'zavjesa', 'ćebe'] },
  dvogled:     { word: 'dvogled',      en: 'binoculars',                 q: 'The two tubes on a post for looking at the city far below. Which word is it?', choices: ['dvogled', 'fenjer', 'zvono'] },

  // The lookout and the way up (2)
  vidikovac:   { word: 'vidikovac',    en: 'lookout',                    q: 'The wooden platform on the rock, built for looking out over the valley. Which word is it?', choices: ['vidikovac', 'mlin', 'bunar'] },
  putokaz:     { word: 'putokaz',      en: 'signpost',                   q: 'The post with pointed boards that show which way each path goes. Which word is it?', choices: ['putokaz', 'semafor', 'strašilo'] },

  // Sarajevo in the valley (7)
  grad:        { word: 'grad',         en: 'city',                       q: 'Sarajevo, spread out far below with all its houses and streets. Which word is it?', choices: ['grad', 'more', 'pustinja'] },
  krovovi:     { word: 'krovovi',      en: 'rooftops',                   q: 'The hundreds of red tops of the houses, seen from above. Which word is it?', choices: ['krovovi', 'podovi', 'tepisi'] },
  dzamija:     { word: 'džamija',      en: 'mosque',                     q: 'The house of prayer with a great dome in the old town. Which word is it?', choices: ['džamija', 'tvornica', 'pijaca'] },
  munara:      { word: 'munara',       en: 'minaret',                    q: 'The slim white tower with a pointed cap beside the mosque. Which word is it?', choices: ['munara', 'svjetionik', 'vjetrenjača'] },
  rijeka:      { word: 'rijeka',       en: 'river',                      q: 'The Miljacka, the water that runs through the middle of the city. Which word is it?', choices: ['rijeka', 'cesta', 'pruga'] },
  most:        { word: 'most',         en: 'bridge',                     q: 'The old stone crossing on arches over the river. Which word is it?', choices: ['most', 'tunel', 'brana'] },
  vijecnica:   { word: 'vijećnica',    en: 'city hall',                  q: 'The great striped building with arches by the river, the old City Hall of Sarajevo. Which word is it?', choices: ['vijećnica', 'štala', 'koliba'] },

  // The mountain lodge (13)
  brvnara:     { word: 'brvnara',      en: 'log cabin',                  q: 'The house built of whole logs laid one on another, where walkers warm up. Which word is it?', choices: ['brvnara', 'šator', 'neboder'] },
  dimnjak:     { word: 'dimnjak',      en: 'chimney',                    q: 'The stone stack on the roof that lets the smoke of the stove out. Which word is it?', choices: ['dimnjak', 'bunar', 'toranj'] },
  dim:         { word: 'dim',          en: 'smoke',                      q: 'The grey puffs curling up out of the chimney. Which word is it?', choices: ['dim', 'kiša', 'duga'] },
  drva:        { word: 'drva',         en: 'firewood',                   q: 'The split logs stacked under the eaves for the stove. Which word is it?', choices: ['drva', 'cigle', 'knjige'] },
  sjekira:     { word: 'sjekira',      en: 'axe',                        q: 'The tool with a heavy steel head for splitting logs. Which word is it?', choices: ['sjekira', 'metla', 'kašika'] },
  panj:        { word: 'panj',         en: 'tree stump, chopping block', q: 'The short thick piece of a trunk on which the logs are split. Which word is it?', choices: ['panj', 'bure', 'jastuk'] },
  ledenica:    { word: 'ledenica',     en: 'icicle',                     q: 'The long pointed spikes of ice hanging from the edge of the roof. Which word is it?', choices: ['ledenica', 'svijeća', 'olovka'] },
  fenjer:      { word: 'fenjer',       en: 'lantern',                    q: 'The lamp with a little flame behind glass, hanging by the door. Which word is it?', choices: ['fenjer', 'kanta', 'zvono'] },
  caj:         { word: 'čaj',          en: 'tea',                        q: 'The hot steaming drink in a glass, with its little pot beside it on the table outside. Which word is it?', choices: ['čaj', 'sladoled', 'hljeb'] },
  lopata:      { word: 'lopata',       en: 'shovel',                     q: 'The tool with a wide blade for clearing the snow off the path. Which word is it?', choices: ['lopata', 'sjekira', 'kišobran'] },
  skije:       { word: 'skije',        en: 'skis',                       q: 'The pair of long boards you strap to your boots to glide over the snow. Which word is it?', choices: ['skije', 'vesla', 'ljestve'] },
  ruksak:      { word: 'ruksak',       en: 'backpack',                   q: 'The bag with two straps that a walker carries on the back. Which word is it?', choices: ['ruksak', 'kofer', 'korpa'] },
  pas:         { word: 'pas',          en: 'dog',                        q: 'The animal trotting beside its owner on a lead. Which word is it?', choices: ['pas', 'ovca', 'kokoš'] },

  // Winter fun on the meadow (9)
  snjegovic:   { word: 'snjegović',    en: 'snowman',                    q: 'The white figure built of three balls of snow. Which word is it?', choices: ['snjegović', 'kip', 'strašilo'] },
  mrkva:       { word: 'mrkva',        en: 'carrot',                     q: 'The orange vegetable stuck in the snowman\'s face for a nose. Which word is it?', choices: ['mrkva', 'banana', 'jabuka'] },
  sal:         { word: 'šal',          en: 'scarf',                      q: 'The striped woolly thing wrapped round the snowman\'s neck. Which word is it?', choices: ['šal', 'kaiš', 'čarapa'] },
  grudva:      { word: 'grudva',       en: 'snowball',                   q: 'The round balls of packed snow, piled up ready to be thrown. Which word is it?', choices: ['grudva', 'jaja', 'kamenje'] },
  sanke:       { word: 'sanke',        en: 'sled',                       q: 'The wooden seat on two runners for sliding down the snowy hill. Which word is it?', choices: ['sanke', 'kolica', 'ljuljačka'] },
  djeca:       { word: 'djeca',        en: 'children',                   q: 'Who is sliding down the hill, laughing in the snow?', choices: ['djeca', 'vojnici', 'ribari'] },
  iglu:        { word: 'iglu',         en: 'igloo',                      q: 'The little round house built of blocks of snow. Which word is it?', choices: ['iglu', 'šator', 'pećina'] },
  skijas:      { word: 'skijaš',       en: 'skier',                      q: 'Who is gliding across the snow on two long boards, a pole in each hand?', choices: ['skijaš', 'plivač', 'biciklist'] },
  planinar:    { word: 'planinar',     en: 'hiker, mountaineer',         q: 'Who is walking up the mountain with a backpack and two sticks?', choices: ['planinar', 'ribar', 'kuhar'] },

  // The forest and its animals (12)
  jela:        { word: 'jela',         en: 'fir tree',                   q: 'The dark green tree shaped like a cone, with snow lying on its branches. Which word is it?', choices: ['jela', 'palma', 'vrba'] },
  bor:         { word: 'bor',          en: 'pine tree',                  q: 'The tall tree with a long bare reddish trunk and a flat crown of needles high up. Which word is it?', choices: ['bor', 'jabuka', 'breza'] },
  sisarka:     { word: 'šišarka',      en: 'cone (of a conifer)',        q: 'The brown scaly thing that hangs on a conifer and holds its seeds. Which word is it?', choices: ['šišarka', 'kruška', 'gljiva'] },
  planina:     { word: 'planina',      en: 'mountain',                   q: 'Trebević itself: the great snowy height rising above the forest. Which word is it?', choices: ['planina', 'ostrvo', 'pećina'] },
  tragovi:     { word: 'tragovi',      en: 'tracks, footprints',         q: 'The marks an animal\'s paws have left in the fresh snow. Which word is it?', choices: ['tragovi', 'cvjetovi', 'oblaci'] },
  lisica:      { word: 'lisica',       en: 'fox',                        q: 'The red animal with a bushy white-tipped tail, out on the snow. Which word is it?', choices: ['lisica', 'krava', 'kornjača'] },
  zec:         { word: 'zec',          en: 'hare',                       q: 'The animal with very long ears that hops across the snow. Which word is it?', choices: ['zec', 'jež', 'medvjed'] },
  sova:        { word: 'sova',         en: 'owl',                        q: 'The bird with a round face and big round eyes, sitting quite still. Which word is it?', choices: ['sova', 'roda', 'patka'] },
  srna:        { word: 'srna',         en: 'roe deer',                   q: 'The slender brown animal on thin legs at the edge of the forest. Which word is it?', choices: ['srna', 'svinja', 'vidra'] },
  vjeverica:   { word: 'vjeverica',    en: 'squirrel',                   q: 'The little red animal with a big fluffy tail, sitting on a stump. Which word is it?', choices: ['vjeverica', 'žaba', 'krtica'] },
  djetlic:     { word: 'djetlić',      en: 'woodpecker',                 q: 'The red-capped bird that clings to a trunk and knocks on the bark. Which word is it?', choices: ['djetlić', 'labud', 'galeb'] },
  vrana:       { word: 'vrana',        en: 'crow',                       q: 'The black bird hopping about on the snow near the table. Which word is it?', choices: ['vrana', 'roda', 'paun'] },

  // The observatory on Čolina kapa (4)
  zvjezdarnica:{ word: 'zvjezdarnica', en: 'observatory',                q: 'The ruined building on the hilltop where astronomers once watched the stars. Which word is it?', choices: ['zvjezdarnica', 'pekara', 'štala'] },
  kupola:      { word: 'kupola',       en: 'dome',                       q: 'The round roof like half a ball on top of the observatory tower. Which word is it?', choices: ['kupola', 'ograda', 'kapija'] },
  teleskop:    { word: 'teleskop',     en: 'telescope',                  q: 'The long tube on three legs, pointed at the sky for looking at the stars. Which word is it?', choices: ['teleskop', 'štap', 'kišobran'] },
  stepenice:   { word: 'stepenice',    en: 'stairs',                     q: 'The stone steps that lead up the hill to the observatory. Which word is it?', choices: ['stepenice', 'tobogan', 'ograda'] },

  // The Olympic bobsleigh track (4 + the last)
  bob:         { word: 'bob',          en: 'bobsleigh',                  q: 'The racing sled with a rounded nose in which a crew shot down the ice track. Which word is it?', choices: ['bob', 'bicikl', 'kajak'] },
  krivina:     { word: 'krivina',      en: 'bend, curve',                q: 'Where the track sweeps round in a great turn with a high wall on its outside. Which word is it?', choices: ['krivina', 'raskrsnica', 'stepenice'] },
  grafit:      { word: 'grafit',       en: 'graffiti',                   q: 'The bright pictures and letters sprayed all over the old concrete walls. Which word is it?', choices: ['grafit', 'ćilim', 'zavjesa'] },
  boja:        { word: 'boja',         en: 'paint, colour',              q: 'What is in the open tins, red, blue and yellow, with a brush beside them? Which word is it?', choices: ['boja', 'supa', 'med'] },
  // the last word: the track itself
  staza:       { word: 'staza',        en: 'track',                      q: 'The Olympic bobsleigh run of 1984, winding down through the forest on its concrete pillars. Which word is it?', choices: ['staza', 'rijeka', 'ograda'] },

  // Finale
  olimpijada:  { word: 'olimpijada',   en: 'the Olympic Games' },
};

export const ORDER = Object.keys(WORDS);

export const CULTURE = {
  place: 'Trebević',
  subtitle: 'Bosnia and Herzegovina · the mountain above Sarajevo',
  facts: [
    ['Sarajevo\'s mountain', 'Trebević rises straight out of the old town of Sarajevo to 1,627 metres. For generations it has been the city\'s own mountain: for walks, picnics, sledging and clean air above the winter fog.'],
    ['The cable car', 'The Trebević cable car first ran in 1959, from Bistrik in the old town up to the lookout at 1,160 metres. Destroyed in the war, it was rebuilt and opened again in 2018; its cabins are painted in the colours of the Olympic rings and of the flag.'],
    ['1984', 'At the Winter Olympics of 1984 the bobsleigh and luge races were run on Trebević, on a concrete track winding 1,300 metres down through the forest in thirteen bends.'],
    ['The graffiti track', 'Damaged in the war of the 1990s and left to the forest, the old track has become an open-air gallery: every metre of it is covered in graffiti, and walkers come from all over the world to follow it downhill.'],
    ['Čolina kapa', 'On a hilltop of the mountain stand the ruins of the observatory of Čolina kapa, built on an old Austro-Hungarian fort. Its domes are empty now, but the sky above it is as clear as ever.'],
    ['Winter on the mountain', 'In winter the firs and pines are heavy with snow, the mountain lodges keep their stoves burning, and foxes, hares and roe deer leave their tracks between the trees.'],
  ],
};
