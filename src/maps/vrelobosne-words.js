// Vrelo Bosne (autumn): 65 learnable words + the finale word 'izlet', plus the culture travelogue page.
// Keep this module import-free so the Bosnia map (src/maps/counts.js) stays light.
export const WORDS = {
  // The Velika aleja (10)
  aleja:       { word: 'aleja',        en: 'avenue',                     q: 'The long straight road under two rows of old trees, all the way from Ilidža to the springs. Which word is it?', choices: ['aleja', 'pruga', 'pista'] },
  platan:      { word: 'platan',       en: 'plane tree',                 q: 'The giant old trees with pale, flaking bark that line the avenue. Which word is it?', choices: ['platan', 'palma', 'kaktus'] },
  kesten:      { word: 'kesten',       en: 'chestnut',                   q: 'The shiny brown nuts that drop out of their spiky green shells in autumn. Which word is it?', choices: ['kesten', 'limun', 'jagoda'] },
  lipa:        { word: 'lipa',         en: 'linden tree',                q: 'The tree with heart-shaped leaves, turned bright yellow, in the garden of the villa. Which word is it?', choices: ['lipa', 'jela', 'palma'] },
  fijaker:     { word: 'fijaker',      en: 'horse-drawn carriage',       q: 'The open carriage on four wheels that takes visitors along the avenue behind a horse. Which word is it?', choices: ['fijaker', 'tramvaj', 'traktor'] },
  konj:        { word: 'konj',         en: 'horse',                      q: 'The strong animal in harness that pulls the carriage. Which word is it?', choices: ['konj', 'krava', 'ovca'] },
  kocijas:     { word: 'kočijaš',      en: 'coachman',                   q: 'Who sits up on the box of the carriage and holds the reins?', choices: ['kočijaš', 'pilot', 'ribar'] },
  fenjer:      { word: 'fenjer',       en: 'street lamp',                q: 'The old iron posts with glass lanterns that light the avenue in the evening. Which word is it?', choices: ['fenjer', 'semafor', 'jarbol'] },
  vila:        { word: 'vila',         en: 'villa',                      q: 'The grand old house with a turret and a veranda, built beside the avenue in Austro-Hungarian times. Which word is it?', choices: ['vila', 'koliba', 'šator'] },
  bicikl:      { word: 'bicikl',       en: 'bicycle',                    q: 'The two-wheeler leaning against a tree, its rider gone for a walk. Which word is it?', choices: ['bicikl', 'čamac', 'sanke'] },

  // The young Bosna, the Roman bridge and Ilidža (6)
  rijeka:      { word: 'rijeka',       en: 'river',                      q: 'The Bosna, flowing away from its springs across the plain. Which word is it?', choices: ['rijeka', 'ograda', 'cesta'] },
  most:        { word: 'most',         en: 'bridge',                     q: 'The old stone crossing on its row of arches, built from Roman stones. Which word is it?', choices: ['most', 'toranj', 'bunar'] },
  ribar:       { word: 'ribar',        en: 'fisherman',                  q: 'Who stands on the bank with a rod, waiting for a trout to bite?', choices: ['ribar', 'kuhar', 'poštar'] },
  fontana:     { word: 'fontana',      en: 'fountain',                   q: 'The round stone basin in the spa park, with water rising in its middle. Which word is it?', choices: ['fontana', 'peć', 'bačva'] },
  hotel:       { word: 'hotel',        en: 'hotel',                      q: 'The long yellow spa building with many windows, where guests have stayed for over a century. Which word is it?', choices: ['hotel', 'štala', 'mlin'] },
  paviljon:    { word: 'paviljon',     en: 'pavilion, bandstand',        q: 'The little round open building with slender columns and a roof, where the spa band used to play. Which word is it?', choices: ['paviljon', 'garaža', 'tunel'] },

  // The park (19)
  kapija:      { word: 'kapija',       en: 'gate',                       q: 'The wooden entrance with a little roof, through which everybody walks into the park. Which word is it?', choices: ['kapija', 'prozor', 'dimnjak'] },
  putokaz:     { word: 'putokaz',      en: 'signpost',                   q: 'The post with wooden arrows pointing the way to the springs, the restaurant and the bridge. Which word is it?', choices: ['putokaz', 'sat', 'zastava'] },
  staza:       { word: 'staza',        en: 'path',                       q: 'The gravel way that winds through the park between the ponds. Which word is it?', choices: ['staza', 'pruga', 'rijeka'] },
  klupa:       { word: 'klupa',        en: 'bench',                      q: 'The wooden seat for two or three, where one rests and watches the water. Which word is it?', choices: ['klupa', 'krevet', 'ljuljačka'] },
  kisobran:    { word: 'kišobran',     en: 'umbrella',                   q: 'What does she hold open over her head, in case the autumn rain comes? Which word is it?', choices: ['kišobran', 'šešir', 'balon'] },
  sal:         { word: 'šal',          en: 'scarf',                      q: 'The long warm band of wool wound round his neck. Which word is it?', choices: ['šal', 'kaiš', 'rukavica'] },
  kaput:       { word: 'kaput',        en: 'coat',                       q: 'The long warm garment she wears over her clothes on a cool day. Which word is it?', choices: ['kaput', 'kupaći', 'pregača'] },
  pas:         { word: 'pas',          en: 'dog',                        q: 'The four-legged friend trotting beside his owner on a leash. Which word is it?', choices: ['pas', 'ovca', 'zec'] },
  kolica:      { word: 'kolica',       en: 'pram, stroller',             q: 'The little carriage on four wheels in which the baby sleeps while its mother walks. Which word is it?', choices: ['kolica', 'sanke', 'ljuljačka'] },
  slikar:      { word: 'slikar',       en: 'painter',                    q: 'Who stands by the water with a brush and a palette, painting the lake?', choices: ['slikar', 'pekar', 'vozač'] },
  stafelaj:    { word: 'štafelaj',     en: 'easel',                      q: 'The three-legged wooden stand that holds the painter\'s canvas. Which word is it?', choices: ['štafelaj', 'kofer', 'bubanj'] },
  fotograf:    { word: 'fotograf',     en: 'photographer',               q: 'Who holds a camera to his eye to take a picture of the swans?', choices: ['fotograf', 'svirač', 'stolar'] },
  dijete:      { word: 'dijete',       en: 'child',                      q: 'Who is the little one at the water\'s edge, feeding the swans?', choices: ['dijete', 'djed', 'vojnik'] },
  lisce:       { word: 'lišće',        en: 'leaves',                     q: 'The golden heap raked together under the trees. Which word is it?', choices: ['lišće', 'snijeg', 'pijesak'] },
  grablje:     { word: 'grablje',      en: 'rake',                       q: 'The garden tool with a long handle and a row of teeth, for gathering fallen leaves. Which word is it?', choices: ['grablje', 'čekić', 'pila'] },
  zir:         { word: 'žir',          en: 'acorn',                      q: 'The small nut of the oak, sitting in its little cup. Which word is it?', choices: ['žir', 'grožđe', 'trešnja'] },
  vjeverica:   { word: 'vjeverica',    en: 'squirrel',                   q: 'The small red animal with a bushy tail, gathering nuts for the winter. Which word is it?', choices: ['vjeverica', 'kornjača', 'krtica'] },
  gljiva:      { word: 'gljiva',       en: 'mushroom',                   q: 'What grows out of the moss after the autumn rain, with a round cap on a white stalk? Which word is it?', choices: ['gljiva', 'ruža', 'kukuruz'] },
  korpa:       { word: 'korpa',        en: 'basket',                     q: 'What is woven of willow twigs, with a handle, and full of apples for the picnic? Which word is it?', choices: ['korpa', 'kofer', 'čizma'] },

  // The lake, the islands and the bridges (13)
  jezero:      { word: 'jezero',       en: 'lake',                       q: 'The wide, still, emerald water in the middle of the park. Which word is it?', choices: ['jezero', 'planina', 'livada'] },
  ostrvo:      { word: 'ostrvo',       en: 'island',                     q: 'The piece of land with water all round it, reached over little bridges. Which word is it?', choices: ['ostrvo', 'brdo', 'pećina'] },
  mostic:      { word: 'mostić',       en: 'little bridge, footbridge',  q: 'The small wooden crossing with railings that leads over the water to the island. Which word is it?', choices: ['mostić', 'čamac', 'tunel'] },
  vrba:        { word: 'vrba',         en: 'willow',                     q: 'The tree on the island whose long thin branches hang down to the water. Which word is it?', choices: ['vrba', 'bor', 'palma'] },
  labud:       { word: 'labud',        en: 'swan',                       q: 'The big white bird with a long curved neck, gliding over the lake. Which word is it?', choices: ['labud', 'orao', 'kokoš'] },
  gnijezdo:    { word: 'gnijezdo',     en: 'nest',                       q: 'The big round bed of reeds and twigs that the swans have built on the little island. Which word is it?', choices: ['gnijezdo', 'lopta', 'kišobran'] },
  list:        { word: 'list',         en: 'leaf',                       q: 'One of these falls from a tree in autumn and floats on the water like a little golden boat. Which word is it?', choices: ['list', 'cvijet', 'kamen'] },
  pastrmka:    { word: 'pastrmka',     en: 'trout',                      q: 'The spotted fish that lives only in cold, clear water like this. Which word is it?', choices: ['pastrmka', 'hobotnica', 'kit'] },
  slap:        { word: 'slap',         en: 'waterfall',                  q: 'Where the lake spills white over the stone sill into the river below. Which word is it?', choices: ['slap', 'vatra', 'led'] },
  patka:       { word: 'patka',        en: 'duck',                       q: 'The brown water birds with flat beaks, paddling and dabbling on the pond. Which word is it?', choices: ['patka', 'sova', 'roda'] },
  trska:       { word: 'trska',        en: 'reeds',                      q: 'The tall thin plants with brown heads that grow in the shallow water at the pond\'s edge. Which word is it?', choices: ['trska', 'ruža', 'loza'] },
  caplja:      { word: 'čaplja',       en: 'heron',                      q: 'The grey bird on long legs standing still in the shallows, waiting for a fish. Which word is it?', choices: ['čaplja', 'golub', 'pijetao'] },
  zaba:        { word: 'žaba',         en: 'frog',                       q: 'The little green jumper sitting on a stone by the water. Which word is it?', choices: ['žaba', 'miš', 'pčela'] },

  // The restaurant by the water (7)
  restoran:    { word: 'restoran',     en: 'restaurant',                 q: 'The wooden house by the lake where visitors eat trout and drink tea. Which word is it?', choices: ['restoran', 'škola', 'crkva'] },
  terasa:      { word: 'terasa',       en: 'terrace',                    q: 'The wooden deck built out over the water, set with tables. Which word is it?', choices: ['terasa', 'krov', 'podrum'] },
  sto:         { word: 'sto',          en: 'table',                      q: 'What stands on four legs under a chequered cloth, with the cups on it? Which word is it?', choices: ['sto', 'krevet', 'ormar'] },
  stolica:     { word: 'stolica',      en: 'chair',                      q: 'The wooden seat with a back, for one guest at the table. Which word is it?', choices: ['stolica', 'ljestve', 'polica'] },
  caj:         { word: 'čaj',          en: 'tea',                        q: 'The hot golden drink steaming in a glass on a chilly day. Which word is it?', choices: ['čaj', 'sladoled', 'supa'] },
  konobar:     { word: 'konobar',      en: 'waiter',                     q: 'Who carries a tray between the tables in a black waistcoat?', choices: ['konobar', 'ljekar', 'vatrogasac'] },
  dim:         { word: 'dim',          en: 'smoke',                      q: 'The grey curls rising from the restaurant\'s chimney. Which word is it?', choices: ['dim', 'duga', 'snijeg'] },

  // The springs under Igman (9)
  planina:     { word: 'planina',      en: 'mountain',                   q: 'Igman, rising high and wooded behind the park. Which word is it?', choices: ['planina', 'more', 'pustinja'] },
  suma:        { word: 'šuma',         en: 'forest',                     q: 'The thousands of trees in gold, red and dark green that cover the mountainside. Which word is it?', choices: ['šuma', 'njiva', 'plaža'] },
  stijena:     { word: 'stijena',      en: 'rock, cliff',                q: 'The grey wall of limestone at the foot of the mountain, from under which the water comes. Which word is it?', choices: ['stijena', 'kuća', 'ograda'] },
  mahovina:    { word: 'mahovina',     en: 'moss',                       q: 'The soft green cushion that covers the wet stones by the spring. Which word is it?', choices: ['mahovina', 'snijeg', 'slama'] },
  paprat:      { word: 'paprat',       en: 'fern',                       q: 'The plant with long feathery fronds growing in the damp shade under the rock. Which word is it?', choices: ['paprat', 'kaktus', 'suncokret'] },
  izvor:       { word: 'izvor',        en: 'spring, source',             q: 'The place among the stones where a thin stream of water comes out of the ground. Which word is it?', choices: ['izvor', 'dimnjak', 'ograda'] },
  potok:       { word: 'potok',        en: 'brook, stream',              q: 'The narrow water that runs chattering over stones from the little spring to the lake. Which word is it?', choices: ['potok', 'zid', 'krov'] },
  magla:       { word: 'magla',        en: 'mist, fog',                  q: 'The white veils that lie over the cold water on an autumn morning. Which word is it?', choices: ['magla', 'duga', 'munja'] },
  kisa:        { word: 'kiša',         en: 'rain',                       q: 'What falls in long grey streaks from the dark cloud over the mountain? Which word is it?', choices: ['kiša', 'duga', 'zvijezda'] },

  // the last word: the spring itself
  vrelo:       { word: 'vrelo',        en: 'great spring, source of a river', q: 'Here, from under the mountain, clear water wells up in such plenty that a whole river is born. Which word is it?', choices: ['vrelo', 'vulkan', 'bazen'] },

  // Finale
  izlet:       { word: 'izlet',        en: 'outing, day trip' },
};

export const ORDER = Object.keys(WORDS);

export const CULTURE = {
  place: 'Vrelo Bosne',
  subtitle: 'Bosnia and Herzegovina · at the foot of Igman',
  facts: [
    ['Where a river is born', 'At the foot of Mount Igman, near Ilidža on the edge of Sarajevo, cold clear water wells up from under the rock in dozens of springs. They gather in shallow ponds and streams between little islands, and leave the park as the river Bosna, which gave the country its name.'],
    ['The Velika aleja', 'A dead straight avenue three and a half kilometres long leads from Ilidža to the springs, planted in the 1890s with some three thousand plane and chestnut trees. Cars are not allowed: people walk, cycle, or ride in a fijaker, a horse-drawn carriage, as spa guests did in Austro-Hungarian times.'],
    ['Under Igman', 'The water falls as rain and snow on the limestone of Igman and Bjelašnica, sinks into the rock and comes out again here: cold and clear the whole year round, at seven or eight degrees in summer and in winter alike.'],
    ['Ilidža', 'Ilidža has been a spa since Roman times, when the place was called Aquae Sulphurae after its hot sulphur springs. Its hotels, its park and the bandstand were built in the Austro-Hungarian years, when the avenue was planted too.'],
    ['Swans, trout and an old bridge', 'Swans and ducks live on the ponds all year, and trout stand in the current under the wooden footbridges. Downstream at Plandište the Bosna runs under the Roman Bridge, built in the sixteenth century with stones from the Roman town that once stood at Ilidža\'s hot springs.'],
  ],
};
