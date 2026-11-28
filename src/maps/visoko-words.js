// Visoko (spring): 49 learnable words + the finale word 'tajna', plus the culture travelogue page.
// Keep this module import-free so the Bosnia map (src/maps/counts.js) stays light.
export const WORDS = {
  // Visočica, the "pyramid" (10)
  vrh:         { word: 'vrh',          en: 'summit, peak',               q: 'The very top of the hill, marked with a little stone pillar. Which word is it?', choices: ['vrh', 'dno', 'ugao'] },
  suma:        { word: 'šuma',         en: 'forest, woods',              q: 'The green trees covering the steep sides of the hill. Which word is it?', choices: ['šuma', 'pustinja', 'livada'] },
  staza:       { word: 'staza',        en: 'path, trail',                q: 'The steps zigzagging up the side of the hill. Which word is it?', choices: ['staza', 'cesta', 'pruga'] },
  vidikovac:   { word: 'vidikovac',    en: 'lookout, viewpoint',         q: 'The wooden platform halfway up, with a wide view over the town. Which word is it?', choices: ['vidikovac', 'balkon', 'toranj'] },
  blok:        { word: 'blok',         en: 'block (of stone)',           q: 'The big flat stone slabs dug out at the foot of the hill, like giant steps. Which word is it?', choices: ['blok', 'cigla', 'daska'] },
  arheolog:    { word: 'arheolog',     en: 'archaeologist',              q: 'Who digs carefully at the foot of the hill looking for traces of the past?', choices: ['arheolog', 'rudar', 'baštovan'] },
  lopata:      { word: 'lopata',       en: 'shovel',                     q: 'The tool with a long handle and wide blade for digging earth. Which word is it?', choices: ['lopata', 'metla', 'sjekira'] },
  kolica:      { word: 'kolica',       en: 'wheelbarrow',                q: 'The one-wheeled cart for carrying away the earth. Which word is it?', choices: ['kolica', 'bicikl', 'sanke'] },
  cetka:       { word: 'četka',        en: 'brush',                      q: 'The small soft tool for sweeping dust off the stones. Which word is it?', choices: ['četka', 'češalj', 'kašika'] },

  // The Ravne tunnels and park (8)
  ulaz:        { word: 'ulaz',         en: 'entrance',                   q: 'The wooden doorway where you go into the tunnels. Which word is it?', choices: ['ulaz', 'izlaz', 'prozor'] },
  tunel:       { word: 'tunel',        en: 'tunnel',                     q: 'The long narrow passage dug under the ground. Which word is it?', choices: ['tunel', 'most', 'hodnik'] },
  podgrada:    { word: 'podgrada',     en: 'timber supports',            q: 'The wooden frames holding up the tunnel roof. Which word is it?', choices: ['podgrada', 'ograda', 'ljestve'] },
  lampa:       { word: 'lampa',        en: 'lamp',                       q: 'The little lights hanging in the tunnel so visitors can see. Which word is it?', choices: ['lampa', 'svijeća', 'zvijezda'] },
  megalit:     { word: 'megalit',      en: 'megalith, huge stone',       q: 'The enormous stone block in the chamber at the end of the side tunnel. Which word is it?', choices: ['megalit', 'kip', 'sanduk'] },
  vodic:       { word: 'vodič',        en: 'guide',                      q: 'Who leads the visitors through the tunnels and tells their story?', choices: ['vodič', 'vozač', 'čuvar'] },
  labirint:    { word: 'labirint',     en: 'labyrinth',                  q: 'The winding circles of stones laid on the grass outside, to walk round and round. Which word is it?', choices: ['labirint', 'bunar', 'kružni tok'] },
  skulptura:   { word: 'skulptura',    en: 'sculpture',                  q: 'The tall carved wooden figure standing in the park. Which word is it?', choices: ['skulptura', 'drvo', 'stub'] },

  // Leather, the craft of Visoko (7)
  kozara:      { word: 'kožara',       en: 'tannery',                    q: 'The long workshop by the river where animal hides are made into leather. Which word is it?', choices: ['kožara', 'pekara', 'pilana'] },
  koza:        { word: 'koža',         en: 'leather, hide',              q: 'The brown hides stretched on wooden racks to dry. Which word is it?', choices: ['koža', 'vuna', 'svila'] },
  kozar:       { word: 'kožar',        en: 'tanner, leatherworker',      q: 'Who works the hides into soft leather, in a long apron?', choices: ['kožar', 'kovač', 'kuhar'] },
  torba:       { word: 'torba',        en: 'bag',                        q: 'The leather bags with straps hanging at the shop stall. Which word is it?', choices: ['torba', 'kofer', 'kutija'] },
  jakna:       { word: 'jakna',        en: 'jacket',                     q: 'The leather coats on hangers, Visoko\'s famous product. Which word is it?', choices: ['jakna', 'košulja', 'haljina'] },
  opanci:      { word: 'opanci',       en: 'traditional leather shoes',  q: 'The old-style leather shoes with turned-up toes on the shelf. Which word is it?', choices: ['opanci', 'čizme', 'patike'] },
  kais:        { word: 'kaiš',         en: 'belt',                       q: 'The long leather straps with buckles hanging in a row. Which word is it?', choices: ['kaiš', 'konopac', 'kravata'] },

  // The town and its rivers (7)
  most:        { word: 'most',         en: 'bridge',                     q: 'The little footbridge across the Fojnica in the middle of town. Which word is it?', choices: ['most', 'brana', 'tunel'] },
  usce:        { word: 'ušće',         en: 'confluence, river mouth',    q: 'The place where the Fojnica flows into the Bosna. Which word is it?', choices: ['ušće', 'izvor', 'jezero'] },
  dzamija:     { word: 'džamija',      en: 'mosque',                     q: 'The house of prayer with its slim minaret in the old part of town. Which word is it?', choices: ['džamija', 'škola', 'pošta'] },
  samostan:    { word: 'samostan',     en: 'monastery',                  q: 'The big old building of the Franciscan friars, with its school and church. Which word is it?', choices: ['samostan', 'hotel', 'bolnica'] },
  toranj:      { word: 'toranj',       en: 'tower, steeple',             q: 'The tall bell tower of the monastery church. Which word is it?', choices: ['toranj', 'dimnjak', 'jarbol'] },
  cevapi:      { word: 'ćevapi',       en: 'grilled meat rolls',         q: 'The little grilled sausages of minced meat on the plate. Which word is it?', choices: ['ćevapi', 'palačinke', 'kolači'] },
  somun:       { word: 'somun',        en: 'flatbread',                  q: 'The round soft bread the ćevapi are served in. Which word is it?', choices: ['somun', 'kolač', 'pita'] },

  // Visitors to the pyramid (6)
  turista:     { word: 'turista',      en: 'tourist',                    q: 'Who has come from far away to take a photo of the famous hill?', choices: ['turista', 'pekar', 'pastir'] },
  autobus:     { word: 'autobus',      en: 'bus',                        q: 'The long vehicle that brought the visitors, parked at the foot of the hill. Which word is it?', choices: ['autobus', 'tramvaj', 'kamion'] },
  suvenir:     { word: 'suvenir',      en: 'souvenir',                   q: 'The little pyramids on the stall that visitors buy to take home. Which word is it?', choices: ['suvenir', 'igračka', 'novčanik'] },
  razglednica: { word: 'razglednica',  en: 'postcard',                   q: 'The picture cards on the stand, to send to friends. Which word is it?', choices: ['razglednica', 'knjiga', 'novine'] },
  karta:       { word: 'karta',        en: 'map',                        q: 'The board at the start of the trail showing the paths up the hill. Which word is it?', choices: ['karta', 'slika', 'ogledalo'] },
  ruksak:      { word: 'ruksak',       en: 'backpack',                   q: 'The bag with two straps a hiker left on the bench. Which word is it?', choices: ['ruksak', 'kofer', 'novčanik'] },

  // Spring (11)
  tresnja:     { word: 'trešnja',      en: 'cherry tree',                q: 'The trees covered in white and pink blossom in the gardens. Which word is it?', choices: ['trešnja', 'jela', 'palma'] },
  jaje:        { word: 'jaje',         en: 'egg',                        q: 'The little blue things lying in the nest in the cherry tree. Which word is it?', choices: ['jaje', 'kamen', 'orah'] },
  pcela:       { word: 'pčela',        en: 'bee',                        q: 'The busy striped insects buzzing round the blossom. Which word is it?', choices: ['pčela', 'muha', 'mrav'] },
  jaglac:      { word: 'jaglac',       en: 'primrose',                   q: 'The small pale yellow flowers, among the first of spring. Which word is it?', choices: ['jaglac', 'ruža', 'tulipan'] },
  maslacak:    { word: 'maslačak',     en: 'dandelion',                  q: 'The bright yellow flowers spread all over the meadow. Which word is it?', choices: ['maslačak', 'suncokret', 'mak'] },
  tratincica:  { word: 'tratinčica',   en: 'daisy',                      q: 'The little white flowers with yellow middles in the grass. Which word is it?', choices: ['tratinčica', 'ljubičica', 'karanfil'] },
  zaba:        { word: 'žaba',         en: 'frog',                       q: 'The green animal sitting on a lily pad at the river\'s edge. Which word is it?', choices: ['žaba', 'riba', 'gušter'] },
  patka:       { word: 'patka',        en: 'duck',                       q: 'The birds paddling in a little group on the Bosna. Which word is it?', choices: ['patka', 'labud', 'galeb'] },
  kos:         { word: 'kos',          en: 'blackbird',                  q: 'The black bird with an orange beak singing on the fence post. Which word is it?', choices: ['kos', 'vrabac', 'golub'] },
  puz:         { word: 'puž',          en: 'snail',                      q: 'The slow little animal with a shell, out after the spring rain. Which word is it?', choices: ['puž', 'jež', 'kornjača'] },
  duga:        { word: 'duga',         en: 'rainbow',                    q: 'The arc of colours across the sky after the spring shower. Which word is it?', choices: ['duga', 'munja', 'oblak'] },
  // the last word
  piramida:    { word: 'piramida',     en: 'pyramid',                    q: 'The famous hill above Visoko, so neatly shaped that some call it a pyramid. Which word is it?', choices: ['piramida', 'kocka', 'kugla'] },

  // Finale
  tajna:       { word: 'tajna',        en: 'mystery, secret' },
};

export const ORDER = Object.keys(WORDS);

export const CULTURE = {
  place: 'Visoko',
  subtitle: 'Bosnia and Herzegovina · where the Fojnica meets the Bosna',
  facts: [
    ['Visočica', 'Above Visoko rises Visočica, a hill with strikingly even, triangular sides. Since 2005 some have called it the "Bosnian Pyramid of the Sun"; scientists say it is a natural hill, but it draws visitors from all over the world.'],
    ['The royal town of Visoki', 'On top of Visočica stood Visoki, a royal town of the medieval Bosnian kings, mentioned from 1355. Nearby Mile was where Bosnian kings were crowned and buried.'],
    ['The Ravne tunnels', 'Near the hill, a network of narrow tunnels has been dug out and opened to visitors, lined with dry-stone walls and timber supports, with a park of labyrinths and sculptures outside.'],
    ['The leather town', 'Visoko has worked leather for centuries. Its tanneries by the river once made it one of the leather centres of Yugoslavia, and leather jackets, bags and shoes are still made here.'],
    ['The Franciscan monastery', 'The Franciscan monastery of St Procopius in Visoko runs one of the oldest schools in Bosnia, with a library and gallery of paintings.'],
    ['Two rivers', 'Visoko lies where the Fojnica flows into the Bosna, in a wide green valley between Sarajevo and Zenica.'],
  ],
};
