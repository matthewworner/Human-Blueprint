/**
 * build-corpus.mjs — build the motif corpus behind The Human Blueprint.
 *
 * Pulls public-domain (CC0) works from three open museum APIs (Art Institute of
 * Chicago, Cleveland Museum of Art, The Met), searching for marks humans keep
 * making: hands, spirals, eyes, faces, figures, animals, trees, waves, writing.
 * Museums hold almost no Paleolithic art, so a short list of dated cave-art sites
 * adds public-domain/CC0 photos from Wikimedia Commons (licence checked per file).
 * CLIP (run locally) scores every candidate against those motifs, the best are
 * picked with deliberate spread across time, and each work's "echoes" (the same
 * mark in other eras) precomputed. Motifs are placed so related marks sit together.
 *
 *   node scripts/build-corpus.mjs   # every stage is cached, so re-runs only redo selection/layout
 *
 * Cache: .cache/corpus/ (gitignored), one candidates file per source: delete one to re-search it.
 * Output: public/corpus.json + public/art/.
 * Exclusions after visual review: scripts/corpus-exclude.txt (one key per line).
 */
import { readFile, writeFile, mkdir, access, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const CACHE = '.cache/corpus';
const OUT_JSON = 'public/corpus.json';
const OUT_ART = 'public/art';
const UA = 'human-blueprint-corpus/1.0 (https://github.com/matthewworner/Human-Blueprint)';
const PER_MOTIF = 24;

// label: what visitors see. prompts: what CLIP scores against. queries: archive keyword search.
const MOTIFS = [
    { id: 'hand', label: 'Hands', prompts: ['a human hand', 'a handprint', 'an open palm hand gesture', 'a hand stencil on a cave wall', 'a painted or raised hand sign'], queries: ['hand', 'hands', 'handprint', 'hand amulet', 'votive hand'] },
    { id: 'spiral', label: 'Spirals', prompts: ['a spiral', 'a spiral pattern', 'swirling spiral scrolls', 'spirals carved in stone', 'a spiral vortex or coil'], queries: ['spiral', 'spirals', 'scroll pattern', 'spiral ornament'] },
    { id: 'eye', label: 'Eyes', prompts: ['a large staring eye', 'an eye symbol', 'eyes', 'an eye amulet', 'an anatomical or optical diagram of an eye'], queries: ['eye', 'eyes', 'eye idol', 'wedjat', 'eye of horus', 'eye bead', 'eye cup'] },
    { id: 'face', label: 'Faces', prompts: ['a mask', 'a stylized human face', 'a face looking straight ahead', 'a carved face or mural portrait'], queries: ['mask', 'face', 'head'] },
    { id: 'figure', label: 'Figures', prompts: ['a standing human figure', 'a small figurine of a person', 'a stick figure', 'a prehistoric figurine or rock painting of a person'], queries: ['figurine', 'standing figure', 'idol'] },
    { id: 'mother', label: 'Mother & child', prompts: ['a mother holding a child', 'a woman holding a baby'], queries: ['mother and child', 'madonna and child', 'nursing'] },
    { id: 'horse', label: 'Horses', prompts: ['a horse', 'a horse and rider', 'a prehistoric cave painting of a horse'], queries: ['horse', 'horseman', 'rider'] },
    { id: 'bird', label: 'Birds', prompts: ['a bird', 'a bird with wings', 'a bird symbol or carving'], queries: ['bird', 'owl', 'eagle', 'heron', 'crane', 'peacock', 'falcon'] },
    { id: 'serpent', label: 'Serpents', prompts: ['a snake', 'a coiled serpent', 'a dragon', 'a feathered serpent'], queries: ['snake', 'serpent', 'dragon', 'cobra', 'uraeus', 'naga', 'feathered serpent'] },
    { id: 'fish', label: 'Fish', prompts: ['a fish', 'fish swimming', 'a fish banner or mural'], queries: ['fish', 'carp'] },
    { id: 'tree', label: 'Trees', prompts: ['a tree', 'a tree of life', 'a flowering tree', 'a branching tree diagram'], queries: ['tree', 'tree of life'] },
    { id: 'wave', label: 'Waves', prompts: ['ocean waves', 'stylized water waves', 'a wave pattern or crest', 'a wave diagram or warning sign'], queries: ['wave', 'waves', 'wave pattern', 'sea', 'surf'] },
    { id: 'writing', label: 'Writing', prompts: ['writing', 'an ancient inscription carved in script', 'calligraphy', 'neon lettering or street script', 'coded symbols or tactile script'], queries: ['calligraphy', 'inscription', 'cuneiform'] },
    { id: 'sun', label: 'Suns & circles', prompts: ['a sun symbol with rays', 'a solar disc', 'concentric circles', 'a mandala or cosmic wheel', 'an astrolabe or sunburst'], queries: ['sun', 'sunburst', 'solar', 'mandala', 'sundial', 'astrolabe'] }
];
// Genuine non-mark clutter to reject (without discarding diagrams, coins, signs or inscriptions).
const NEGATIVES = ['a blank sheet of paper', 'a plain undecorated vessel', 'a piece of furniture', 'a fragment of plain cloth', 'a ruler and a color chart', 'a bison or a bull'];
// Broad deep-time searches (Met only): CLIP decides which mark, if any, each result shows.
const DEEP_QUERIES = ['neolithic', 'predynastic', 'cycladic', 'chalcolithic', 'bronze age', 'amulet'];

// Wellcome Collection (UK) searches for global scientific, medical, cosmological, botanical and folk visual culture.
const WELLCOME_QUERIES = [
    ['sun', 'mandala'], ['sun', 'zodiac'], ['sun', 'astrology'],
    ['hand', 'palmistry'], ['hand', 'anatomy hand'],
    ['eye', 'eye optics'], ['eye', 'eye anatomy'],
    ['serpent', 'serpent'], ['serpent', 'ouroboros'],
    ['tree', 'botanical tree'], ['tree', 'tree of life'],
    ['wave', 'ocean wave'], ['spiral', 'spiral'],
    ['writing', 'calligraphy'], ['mother', 'mother child'],
    ['bird', 'bird'], ['fish', 'fish'], ['horse', 'horse'], ['face', 'mask']
];

// Curated global anchors on Wikimedia Commons: spans 73,000 BCE to the 2020s across every inhabited
// continent and beyond fine-art museums (rock art, living folk traditions, scientific drawings, transit/ISO
// pictograms, neon, street murals, space plaques). Licences (PD, CC0, CC-BY, CC-BY-SA) are verified live per file.
// Dates come from each file's own page (checked 2026-12-26). Where nobody recorded when a mural, sign or floor
// drawing was made, the date says "photographed": don't guess a year.
const GLOBAL_ANCHORS = [
    // --- Hands ---
    { motif: 'hand', file: 'File:Hands in Pettakere Cave detail 3.jpg', title: 'Leang Pettakere hand stencils', date: 'c. 38,000 BCE', year: -38000, culture: 'Maros-Pangkep, Sulawesi, Indonesia', medium: 'Red ochre stencil on cave wall' },
    { motif: 'hand', file: 'File:Pioneer10-plaque.jpg', title: 'Pioneer 10 plaque', date: '1972', year: 1972, culture: 'International / Interstellar (NASA)', medium: 'Engraved gold-anodized aluminum' },
    { motif: 'hand', file: 'File:Henna Hand - മൈലാഞ്ചി കൈ.jpg', title: 'Mehndi (henna) hand', date: 'photographed 2018', year: 2018, culture: 'Kerala, India', medium: 'Henna paste on skin' },
    { motif: 'hand', file: 'File:White handprint on a concrete wall.jpg', title: 'Handprint on concrete wall', date: 'photographed 2024', year: 2024, culture: 'Denmark', medium: 'White paint on a concrete wall' },
    // --- Spirals ---
    { motif: 'spiral', file: 'File:Δίσκος της Φαιστού πλευρά Α 6380.JPG', title: 'Phaistos Disc', date: 'c. 1700 BCE', year: -1700, culture: 'Minoan, Crete, Greece', medium: 'Stamped fired clay' },
    { motif: 'spiral', file: 'File:Leonardo da Vinci - RCIN 912380, A deluge c.1517-18.jpg', title: 'A Deluge (vortex study)', artist: 'Leonardo da Vinci', date: 'c. 1517–18', year: 1517, culture: 'Italy', medium: 'Black chalk and ink on paper' },
    { motif: 'spiral', file: 'File:Overmantel (AM 2006.30.1).jpg', title: 'Carved overmantel with spirals', artist: 'Attributed to Tene Waitere', date: 'after 1892', year: 1892, culture: 'Ngāti Tarāwhai, Aotearoa New Zealand', medium: 'Carved wood (whakairo)' },
    { motif: 'spiral', file: 'File:Haeckel Prosobranchia.jpg', title: 'Prosobranchia (Kunstformen der Natur)', artist: 'Ernst Haeckel', date: '1904', year: 1904, culture: 'Germany', medium: 'Lithographic plate' },
    { motif: 'spiral', file: 'File:Spiral Jetty Smithson Laramee.jpg', title: 'Spiral Jetty', artist: 'Robert Smithson', date: '1970', year: 1970, culture: 'Great Salt Lake, Utah', medium: 'Basalt rock, earth and salt crystals' },
    { motif: 'sun', file: 'File:Kolam Pongal 1stMain Uthandi Jan23 A7C 04891.jpg', title: 'Pongal kolam, for the sun festival', date: '2023', year: 2023, culture: 'Tamil Nadu, India', medium: 'Coloured powder drawn by hand on a street' },
    // --- Eyes ---
    { motif: 'eye', file: 'File:20110725 Budha eyes closeup Bodhnath Stupa Kathmandu Nepal.jpg', title: 'Eyes of Boudhanath Stupa', date: 'c. 14th century (repainted)', year: 1350, culture: 'Kathmandu, Nepal', medium: 'Mineral pigment on lime plaster' },
    { motif: 'eye', file: 'File:Turecko Nazar amulet (01).jpg', title: 'Nazar (blue eye amulet)', date: 'photographed 2012', year: 2012, culture: 'Turkey', medium: 'Blue and white glass' },
    // --- Faces ---
    { motif: 'face', file: 'File:La Calavera Catrina J Guadalupe Posada.jpg', title: 'La Calavera Catrina', artist: 'José Guadalupe Posada', date: 'c. 1910', year: 1910, culture: 'Mexico', medium: 'Zinc etching broadside' },
    { motif: 'face', file: 'File:Harold-Meriton-Taylor-1960s-Carved-Maori-Koruru-Mask-Plaque.png', title: 'Kōruru (gable mask) wall plaque', artist: 'Harold Meriton Taylor', date: '1960s', year: 1960, culture: 'Aotearoa New Zealand', medium: 'Carved wood and pāua shell' },
    { motif: 'face', file: 'File:Street art of a woman\'s face on concrete block.jpg', title: 'Woman\'s face on concrete block', date: 'photographed 2026', year: 2026, culture: 'Bangladesh', medium: 'Paint on concrete block' },
    // --- Figures ---
    { motif: 'figure', file: 'File:Running Horned Woman, 6,000–4,000 B.C.E., pigment on rock, Tassili n’Ajjer, Algeria.jpg', title: 'Running Horned Woman', date: 'c. 5000 BCE', year: -5000, culture: 'Tassili n\'Ajjer, Algeria', medium: 'Mineral pigment on sandstone' },
    { motif: 'figure', file: 'File:Rock painting, Bhimbetka, Raisen district, Madhya Pradesh, India.jpg', title: 'Bhimbetka rock shelter figures', date: 'c. 5000 BCE', year: -5000, culture: 'Madhya Pradesh, India', medium: 'Red and white ochre on rock' },
    { motif: 'figure', file: 'File:ELANDS - Human and animal figures in San rock art at Eland Cave, South Africa, 2017.jpg', title: 'San rock art, Eland Cave', date: 'c. 1000 BCE', year: -1000, culture: 'Drakensberg, South Africa', medium: 'Ochre and charcoal on sandstone' },
    { motif: 'figure', file: 'File:Líneas de Nazca, Nazca, Perú, 2015-07-29, DD 46.JPG', title: 'Nazca geoglyph ("The Astronaut")', date: 'c. 200 BCE', year: -200, culture: 'Nazca, Peru', medium: 'Desert stone cleared to subsoil' },
    { motif: 'figure', file: 'File:Arecibo message.svg', title: 'Arecibo interstellar radio message', artist: 'Frank Drake & Carl Sagan', date: '1974', year: 1974, culture: 'Arecibo, Puerto Rico / International', medium: '1,679-bit binary radio transmission diagram' },
    // --- Mother & child ---
    { motif: 'mother', file: 'File:Isis nursing Horus MET 17.190.1641 front.jpg', title: 'Isis nursing Horus', date: 'c. 1070–343 BCE', year: -1070, culture: 'Egypt', medium: 'Bronze or copper alloy' },
    { motif: 'mother', file: 'File:Lange-MigrantMother02.jpg', title: 'Migrant Mother', artist: 'Dorothea Lange', date: '1936', year: 1936, culture: 'California, United States', medium: 'Documentary silver gelatin negative' },
    { motif: 'mother', file: 'File:Mother and Child (Vivot) on display in Westmount, Sep 01 2022.jpg', title: 'Mother and Child', artist: 'Lea Vivot', date: 'on display in 2022', year: 2022, culture: 'Westmount, Canada', medium: 'Cast bronze public sculpture' },
    // --- Horses ---
    { motif: 'horse', file: 'File:White horse from air.jpg', title: 'Uffington White Horse', date: 'c. 1000 BCE', year: -1000, culture: 'Oxfordshire, England', medium: 'Chalk-filled trenches cut into hillside' },
    { motif: 'horse', file: 'File:The Horse in Motion.jpg', title: 'The Horse in Motion', artist: 'Eadweard Muybridge', date: '1878', year: 1878, culture: 'England / United States', medium: 'Chronophotograph sequence' },
    { motif: 'horse', file: 'File:Chauvet´s cave horses.jpg', title: 'Chauvet Cave horses (replica)', date: 'c. 35,000–31,500 BCE', year: -35000, culture: 'Aurignacian, Ardèche, France', medium: 'Charcoal on cave wall' },
    { motif: 'horse', file: 'File:The Kelpies - geograph.org.uk - 8165666.jpg', title: 'The Kelpies', artist: 'Andy Scott', date: '2013', year: 2013, culture: 'Falkirk, Scotland', medium: 'Stainless steel over a steel frame, 30 m high' },
    // --- Birds ---
    { motif: 'bird', file: 'File:Líneas de Nazca, Nazca, Perú, 2015-07-29, DD 52.JPG', title: 'Nazca Hummingbird geoglyph', date: 'c. 200 BCE', year: -200, culture: 'Nazca, Peru', medium: 'Desert stone cleared to subsoil' },
    { motif: 'bird', file: 'File:Haeckel Trochilidae.jpg', title: 'Trochilidae (Kunstformen der Natur)', artist: 'Ernst Haeckel', date: '1904', year: 1904, culture: 'Germany', medium: 'Lithographic plate' },
    { motif: 'bird', file: 'File:Cranes made by Origami paper.jpg', title: 'Orizuru (folded paper cranes)', date: '2007', year: 2007, culture: 'Japan', medium: 'Folded washi paper' },
    { motif: 'bird', file: 'File:Mural art of bird in Oranjestad Aruba 01.jpg', title: 'Bird street mural, Oranjestad', date: 'photographed 2023', year: 2023, culture: 'Aruba, Caribbean', medium: 'Paint on street wall' },
    // --- Serpents ---
    { motif: 'serpent', file: 'File:Fresco of a snake (Pompeii).jpg', title: 'Snake fresco, Thermopolium della Fenice', date: 'c. 50 CE', year: 50, culture: 'Pompeii, Italy', medium: 'Fresco on lime plaster' },
    { motif: 'serpent', file: 'File:Teotihuacan, Citadel, Temple of the Feathered Serpent (20686669345).jpg', title: 'Feathered Serpent (Quetzalcoatl)', date: 'c. 200 CE', year: 200, culture: 'Teotihuacan, Mexico', medium: 'Carved volcanic stone relief' },
    { motif: 'serpent', file: 'File:Linz Mural Harbor translucent snake by Nychos 2016-2219-2.jpg', title: 'Translucent Snake mural', artist: 'Nychos', date: '2016', year: 2016, culture: 'Linz, Austria', medium: 'Spray paint mural on harbor wall' },
    // --- Fish ---
    { motif: 'fish', file: 'File:150425 Koinobori Chizu Tottori pref Japan01bs.jpg', title: 'Koinobori (carp streamers)', date: '2015', year: 2015, culture: 'Tottori, Japan', medium: 'Dyed cloth banners' },
    { motif: 'fish', file: 'File:PikiWiki Israel 32923 A Mural of fish in Jaffa port.JPG', title: 'Fish mural, Jaffa Port', artist: 'Suiko', date: 'photographed 2013', year: 2013, culture: 'Jaffa, Israel', medium: 'Paint on port wall' },
    { motif: 'fish', file: 'File:Red Fish Mural Near the Port of Oranjestad.jpg', title: 'Red Fish mural, Oranjestad', date: 'photographed 2025', year: 2025, culture: 'Aruba, Caribbean', medium: 'Paint on wall' },
    // --- Trees ---
    { motif: 'tree', file: 'File:Assyrian winged genius before the sacred tree, relief from Nimrud, Vatican Museums.jpg', title: 'Sacred Tree of Life relief', date: 'c. 865 BCE', year: -865, culture: 'Nimrud, Assyria (Iraq)', medium: 'Carved gypsum alabaster' },
    { motif: 'tree', file: 'File:Darwin Tree 1837 cropped.png', title: 'Notebook B ("I think" tree of life)', artist: 'Charles Darwin', date: '1837', year: 1837, culture: 'England', medium: 'Ink diagram in pocket notebook' },
    { motif: 'tree', file: 'File:Árbol de la vida, Metepec.jpg', title: 'Árbol de la Vida (Tree of Life)', date: 'photographed 2025', year: 2025, culture: 'Metepec, Mexico', medium: 'Painted terracotta clay sculpture' },
    { motif: 'sun', file: 'File:Madhubani folk art.jpg', title: 'Madhubani painting', date: 'photographed 2024', year: 2024, culture: 'Bihar, India', medium: 'Acrylic paint, in a folk tradition of rice paste and natural colours' },
    { motif: 'tree', file: 'File:Mural drzewo Koński Jar 3 Ursynów.jpg', title: 'Rezerwat, a tree mural in Ursynów', artist: 'Mikołaj Olizar-Zakrzewski', date: 'photographed 2022', year: 2022, culture: 'Warsaw, Poland', medium: 'Mural paint on apartment facade' },
    // --- Waves ---
    { motif: 'wave', file: 'File:Wall painting of dolphins from Knossos (Queen´s Megaron) - Heraklion AM.jpg', title: 'Sea and dolphins fresco, Knossos', date: 'c. 1500 BCE', year: -1500, culture: 'Minoan, Crete, Greece', medium: 'Fresco pigment on plaster' },
    { motif: 'wave', file: 'File:Great Wave off Kanagawa2.jpg', title: 'The Great Wave off Kanagawa', artist: 'Katsushika Hokusai', date: 'c. 1831', year: 1831, culture: 'Japan', medium: 'Polychrome woodblock print' },
    { motif: 'wave', file: 'File:Marshall Islands stick chart, Rebbelib type. LOC 2010586182.jpg', title: 'Rebbelib ocean wave stick chart', date: '1920s', year: 1920, culture: 'Marshall Islands, Micronesia', medium: 'Coconut frond ribs, fiber and cowrie shells' },
    { motif: 'wave', file: 'File:Sine wave 10 kHz displayed on analog oscilloscope.jpg', title: '10 kHz sine wave trace', date: 'photographed 2014', year: 2014, culture: 'International scientific instrument', medium: 'Phosphor beam on analog oscilloscope' },
    { motif: 'wave', file: 'File:ISO 7010 W056 warning; tsunami hazard zone.svg', title: 'ISO 7010 Tsunami warning sign', date: '2019', year: 2019, culture: 'International Standard (ISO, Geneva)', medium: 'Standardized safety pictogram' },
    // --- Writing ---
    { motif: 'writing', file: 'File:Blombo.jpg', title: 'Blombos Cave engraved ochre', date: 'c. 73,000 BCE', year: -73000, culture: 'Western Cape, South Africa', medium: 'Cross-hatched engraving on ochre stone' },
    { motif: 'writing', file: 'File:Intaglio seal (H97-3433-7617-01) Indus Fish symbol .png', title: 'Indus Valley script intaglio seal', date: 'c. 2200 BCE', year: -2200, culture: 'Harappa, Indus Valley (Pakistan)', medium: 'Carved steatite seal' },
    { motif: 'writing', file: 'File:Oracle bone from the Couling-Chalfant collection.jpg', title: 'Shang Dynasty oracle bone', date: 'c. 1200 BCE', year: -1200, culture: 'Anyang, China', medium: 'Divination script incised on ox scapula' },
    { motif: 'writing', file: 'File:Dresden codex, page 2.jpg', title: 'Maya Dresden Codex', date: 'c. 1200', year: 1200, culture: 'Yucatán, Mexico', medium: 'Pigment on amate fig-bark paper' },
    { motif: 'writing', file: 'File:52 Quipu Inca Larco Museum Lima Peru 1840.jpg', title: 'Inca Quipu knotted record', date: 'c. 1450', year: 1450, culture: 'Andes, Peru', medium: 'Knotted cotton and camelid cords' },
    { motif: 'writing', file: 'File:Ethiopian, Illuminated Manuscript, 18th century.jpg', title: 'Ethiopian Ge\'ez illuminated manuscript', date: '18th century', year: 1750, culture: 'Ethiopia', medium: 'Ink and pigment on parchment' },
    { motif: 'writing', file: 'File:Adinkra cloth.JPG', title: 'Adinkra mourning cloth', date: 'collected in 1817', year: 1817, culture: 'Kumasi, Asante, Ghana', medium: 'Calabash stamps and badie dye on cotton' },
    { motif: 'writing', file: 'File:Samarkand Kufic Quran, 1905 (2022-07-05) 03.jpg', title: 'Samarkand Kufic Quran leaf', date: 'c. 800 (1905 facsimile)', year: 800, culture: 'Iraq / Uzbekistan', medium: 'Kufic calligraphy ink on parchment' },
    { motif: 'writing', file: 'File:The Sounds of Earth Record Cover - GPN-2000-001978.jpg', title: 'Voyager Golden Record cover', date: '1977', year: 1977, culture: 'International / Interstellar (NASA)', medium: 'Engraved gold-plated aluminum cover' },
    { motif: 'writing', file: 'File:Braille Tactile street sign Old Cleveland Rd and Logan Rd Stones Corner P1050173.jpg', title: 'Braille tactile street sign', date: 'photographed 2018', year: 2018, culture: 'Brisbane, Australia', medium: 'Embossed aluminum tactile signage' },
    { motif: 'writing', file: 'File:Colorful neon street signs in Kabukichō, Shinjuku, Tokyo.jpg', title: 'Shinjuku neon kanji street signs', date: 'photographed 2019', year: 2019, culture: 'Tokyo, Japan', medium: 'Illuminated neon and LED street signage' },
    // --- Suns & circles ---
    { motif: 'sun', file: 'File:1600 Himmelsscheibe von Nebra sky disk anagoria.jpg', title: 'Nebra Sky Disc', date: 'c. 1600 BCE', year: -1600, culture: 'Saxony-Anhalt, Germany', medium: 'Bronze inlaid with gold leaf' },
    { motif: 'sun', file: 'File:Trundholm Sun Chariot.jpg', title: 'Trundholm Sun Chariot', date: 'c. 1400 BCE', year: -1400, culture: 'Nordic Bronze Age, Denmark', medium: 'Bronze and gold leaf' },
    { motif: 'sun', file: 'File:Aztec Sun Stone or Calendar Stone.jpg', title: 'Piedra del Sol (Aztec Sun Stone)', date: 'c. 1500', year: 1500, culture: 'Tenochtitlan, Mexico', medium: 'Carved basalt monolith' },
    { motif: 'sun', file: 'File:Astrolabe, c. 1601, Isa ibn Allahdad, Indo-Persian, brass - Art Institute of Chicago - DSC09729.JPG', title: 'Planispheric Astrolabe', artist: 'Isa ibn Allahdad', date: 'c. 1601', year: 1601, culture: 'Lahore, Mughal Empire (Pakistan)', medium: 'Engraved brass astronomical instrument' },
    { motif: 'sun', file: 'File:Moon and Sun. - 15 Tavaszmező Street, 2016 Józsefváros.jpg', title: 'Moon and Sun facade panels', artist: 'Building by Gyula Pártos', date: '1901', year: 1901, culture: 'Budapest, Hungary', medium: 'Art Nouveau facade decoration' },
    { motif: 'sun', file: 'File:Moroccan zellige in Fes.jpg', title: 'Zellige radial star tilework', date: 'photographed 2016', year: 2016, culture: 'Fes, Morocco', medium: 'Hand-cut glazed terracotta mosaic' },
    { motif: 'sun', file: 'File:A Beautiful Rangoli.jpg', title: 'Rangoli radial floor pattern', date: 'photographed 2020', year: 2020, culture: 'Karur, Tamil Nadu, India', medium: 'Coloured powder drawn by hand' }
];

// Cave-art sites on Wikimedia Commons. Commons files carry no artwork date, so each site gets its
// accepted approximate date, from the English Wikipedia article (checked 2026-12-06):
// Chauvet 37,000–33,500 years ago; Willendorf ~30,000 years ago; Pech Merle Gravettian ~25,000 BC to
// Magdalenian ~16,000 BC; Lascaux 17,000–22,000 years ago; Cueva de las Manos 7,300 BC–AD 700; Newgrange ~3100 BC.
const SITES = [
    { cats: ['Venus of Willendorf'], max: 1, pinnedMotif: 'figure', title: 'Venus of Willendorf', date: 'c. 28,000 BCE', year: -28000, culture: 'Gravettian, Lower Austria', medium: 'Limestone with red ochre' },
    { cats: ['Grotte du Pech Merle'], max: 1, title: 'Pech Merle hand stencil and dots', date: 'c. 25,000–16,000 BCE', year: -25000, culture: 'Gravettian, Lot, France', medium: 'Pigment on cave wall' },
    { cats: ['Art of Lascaux'], max: 2, replicas: ['Lascaux 2', 'Lascaux 4'], title: 'Lascaux cave painting', date: 'c. 20,000–15,000 BCE', year: -20000, culture: 'Magdalenian, Dordogne, France', medium: 'Pigment on cave wall' },
    { cats: ['Cave paintings in Cueva de las Manos, Río Pinturas'], title: 'Cueva de las Manos', date: 'c. 7300 BCE–700 CE', year: -7300, culture: 'Río Pinturas, Patagonia, Argentina', medium: 'Mineral pigment on rock' },
    { cats: ['Megalithic art at Newgrange', 'Entrance Newgrange tomb'], title: 'Newgrange carved stone', date: 'c. 3100 BCE', year: -3100, culture: 'Neolithic, Brú na Bóinne, Ireland', medium: 'Carved stone' }
];

const ERAS = [-Infinity, -10000, -3000, -1000, 0, 600, 1300, 1600, 1800, 1900, 1960, 2000, Infinity];
const eraOf = (y) => ERAS.findIndex((b, i) => y >= b && y < ERAS[i + 1]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (p) => access(p).then(() => true, () => false);
const readJSON = async (p) => JSON.parse(await readFile(p, 'utf8'));

async function fetchRetry(url, opts = {}, tries = 3) {
    for (let i = 0; ; i++) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 30000);
        try {
            const res = await fetch(url, { ...opts, headers: { 'User-Agent': UA, 'AIC-User-Agent': UA, ...opts.headers }, signal: ctrl.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
            return res;
        } catch (e) {
            if (i >= tries - 1) throw e;
            await sleep(800 * (i + 1));
        } finally {
            clearTimeout(t);
        }
    }
}

/** Downloads a whole file. The timeout covers the body too: a stalled image body once hung the build for an hour. */
async function fetchBuffer(url, ms = 60000, tries = 4) {
    for (let i = 0; ; i++) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), ms);
        try {
            const res = await fetch(url, { headers: { 'User-Agent': UA, 'AIC-User-Agent': UA }, signal: ctrl.signal }); // AIC's image server 403s without its header
            if (res.status === 429) {
                const ra = Number(res.headers.get('retry-after')) * 1000 || 5000 * (i + 1);
                if (i >= tries - 1) throw new Error(`HTTP 429 ${url}`);
                await sleep(ra);
                continue;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
            return Buffer.from(await res.arrayBuffer());
        } catch (e) {
            if (i >= tries - 1) throw e;
            await sleep(1200 * (i + 1));
        } finally {
            clearTimeout(t);
        }
    }
}

async function pool(items, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: n }, async () => {
        while (i < items.length) { const k = i++; await fn(items[k], k); }
    }));
}

// ---------- Stage 1: candidates ----------

const AIC_FIELDS = ['id', 'title', 'artist_display', 'date_display', 'date_start', 'date_end', 'place_of_origin', 'medium_display', 'image_id', 'is_public_domain', 'credit_line'];

async function aicSearch(q, ancient, limit) {
    const filter = [{ term: { is_public_domain: true } }, { exists: { field: 'image_id' } }];
    if (ancient) filter.push({ range: { date_start: { lte: -500 } } });
    const body = { q, query: { bool: { filter } }, fields: AIC_FIELDS, limit };
    const res = await fetchRetry('https://api.artic.edu/api/v1/artworks/search', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const { data } = await res.json();
    return data.filter((d) => d.is_public_domain && d.image_id).map((d) => ({
        key: `aic_${d.id}`,
        source: 'Art Institute of Chicago',
        title: d.title,
        artist: (d.artist_display || '').split('\n')[0],
        date: d.date_display,
        yearStart: d.date_start,
        yearEnd: d.date_end,
        culture: d.place_of_origin || '',
        medium: d.medium_display || '',
        thumbUrl: `https://www.artic.edu/iiif/2/${d.image_id}/full/400,/0/default.jpg`,
        fullUrl: `https://www.artic.edu/iiif/2/${d.image_id}/full/843,/0/default.jpg`,
        objectUrl: `https://www.artic.edu/artworks/${d.id}`,
        credit: 'Art Institute of Chicago, CC0 Public Domain Designation'
    }));
}

/** Cleveland's place, most of it: "Africa, West Africa, Mali, Dogon-style maker" → "Mali, Dogon-style maker". Periods go; the date says that. */
function cmaPlace(culture) {
    const parts = (culture?.[0] ?? '').replace(/^Africa, (?:\w+ Africa, )?|^Southwest, /, '').split(/,(?![^(]*\))/).map((p) => p.trim());
    const places = parts.filter((p) => !/\d|century|period|dynasty|\breign|\bage\b/i.test(p));
    return (places.length ? places : parts.slice(0, 1)).join(', ');
}

async function cmaSearch(q, ancient, limit) {
    const url = `https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(q)}&cc0=1&has_image=1&limit=${limit}${ancient ? '&created_before=-500' : ''}`;
    const { data } = await (await fetchRetry(url)).json();
    return data.filter((d) => d.share_license_status === 'CC0' && d.images?.web?.url).map((d) => ({
        key: `cma_${d.id}`,
        source: 'Cleveland Museum of Art',
        title: d.title,
        artist: (d.creators || []).map((c) => c.description).join('; ').split(' (')[0],
        date: d.creation_date,
        yearStart: d.creation_date_earliest,
        yearEnd: d.creation_date_latest,
        culture: cmaPlace(d.culture),
        medium: d.technique || '',
        thumbUrl: d.images.web.url,
        fullUrl: d.images.web.url,
        objectUrl: d.url,
        credit: 'Cleveland Museum of Art, Open Access (CC0)'
    }));
}

const MET = 'https://collectionapi.metmuseum.org/public/collection';

/**
 * A GET to an API that blocks bursts (the Met's bot shield, Commons' rate limit), cached on disk
 * so a re-run never repeats a request. One request per `gap` ms; blocks are waited out.
 */
async function politeGet(dir, url, gap) {
    const file = `${CACHE}/${dir}/${createHash('sha1').update(url).digest('hex')}.json`;
    if (await exists(file)) return readJSON(file);
    await mkdir(`${CACHE}/${dir}`, { recursive: true });
    for (let tries = 0; ; tries++) {
        await sleep(gap);
        const res = await fetch(url, { headers: { 'User-Agent': UA } }).catch(() => null);
        if (res?.status === 404) { await writeFile(file, 'null'); return null; }
        if (res?.ok) { const j = await res.json(); await writeFile(file, JSON.stringify(j)); return j; }
        if (tries >= 8) throw new Error(`${dir} unavailable (HTTP ${res?.status ?? 'network error'})`);
        const wait = Number(res?.headers.get('retry-after')) * 1000 || 60000 * (tries + 1);
        console.warn(`  ${dir} HTTP ${res?.status ?? 'network error'}; waiting ${Math.round(wait / 1000)} s`);
        await sleep(wait);
    }
}
const metGet = (path) => politeGet('met', `${MET}/${path}`, 1500);

function metPlace(d) {
    if (d.culture) return d.culture === 'Atlantic Watershed' ? `Atlantic Watershed, ${d.country}` : d.culture;
    return d.department === 'Egyptian Art' ? 'Egypt' : d.country || d.region || d.artistNationality || d.period || '';
}

async function metSearch(q, ancient, limit) {
    // v1/search was retired on 2026-10-01; v1.1 is paginated (limit/offset), same response shape.
    const found = await metGet(`v1.1/search?hasImages=true&q=${encodeURIComponent(q)}&limit=${limit}${ancient ? '&dateBegin=-50000&dateEnd=-500' : ''}`);
    const out = [];
    for (const id of (found?.objectIDs || []).slice(0, limit)) {
        const d = await metGet(`v1/objects/${id}`);
        if (!d?.isPublicDomain || !d.primaryImageSmall) continue;
        out.push({
            key: `met_${d.objectID}`,
            source: 'The Metropolitan Museum of Art',
            title: d.title,
            artist: d.artistDisplayName || '',
            date: d.objectDate,
            yearStart: d.objectBeginDate,
            yearEnd: d.objectEndDate,
            culture: metPlace(d),
            medium: d.medium || '',
            thumbUrl: d.primaryImageSmall,
            fullUrl: d.primaryImage || d.primaryImageSmall,
            objectUrl: d.objectURL,
            credit: 'The Metropolitan Museum of Art, Open Access (CC0)'
        });
    }
    return out;
}

/** Runs every motif query (plus any extra motif-less ones) through the given searches, merged by key. */
async function searchAll(searches, extra = []) {
    const byKey = new Map();
    let failed = 0;
    for (const [motif, q] of [...MOTIFS.flatMap((m) => m.queries.map((q) => [m.id, q])), ...extra.map((q) => [null, q])]) {
        for (const [fn, ancient, limit, onlyFor] of searches) {
            if (onlyFor && !onlyFor.includes(motif)) continue;
            try {
                for (const c of await fn(q, ancient, limit)) {
                    if (c.yearStart == null || !Number.isFinite(c.yearStart)) continue;
                    const prev = byKey.get(c.key) ?? byKey.set(c.key, { ...c, queriedFor: new Set() }).get(c.key);
                    if (motif) prev.queriedFor.add(motif);
                }
            } catch (e) {
                failed++;
                console.warn(`  search failed (${q}, ancient=${ancient}): ${e.message}`);
            }
            await sleep(150);
        }
        console.log(`  ${motif ?? 'deep'}/${q}: ${byKey.size} candidates so far`);
    }
    const list = [...byKey.values()].map((c) => ({ ...c, queriedFor: [...c.queriedFor] }));
    if (failed) throw new Error(`${failed} searches failed; not caching a partial list. Re-run to resume.`);
    return list;
}

const commonsApi = (params) => politeGet('commons', `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`, 2000);
// Commons file URLs now carry a ?utm_… query; build thumbnail paths from the bare URL (SVGs need .png).
const commonsThumb = (ii, w) => {
    const url = ii.url.split('?')[0];
    const name = url.split('/').pop();
    if (/svg/i.test(ii.mime)) return `${url.replace('/wikipedia/commons/', '/wikipedia/commons/thumb/')}/${w}px-${name}.png`;
    return ii.width > w ? `${url.replace('/wikipedia/commons/', '/wikipedia/commons/thumb/')}/${w}px-${name}` : url;
};
const stripTags = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const cleanCommonsAuthor = (raw) => {
    let a = stripTags(raw).replace(/^photographer\s+/i, '').replace(/User:/g, '').replace(/^(.+?)\s+\1$/, '$1')
        .replace(/^this photo was taken by\s+(.+?)\s+\..*$/i, '$1'); // some uploaders paste a notice, with contact details, into the author field
    if (/^(unknown( author)?|author|anonymous)$|date QS:|more than \d+ years old|@/i.test(a)) return /^anonymous$/i.test(a) ? a : 'unknown';
    return a.length > 70 ? a.split(/\s+\.\s+/)[0] : a || 'unknown'; // a credit is a name: keep the first sentence of a long one
};

/** Fetches verified global anchors from Wikimedia Commons in batched title requests (PD, CC0, CC-BY, CC-BY-SA). */
async function commonsGlobalAnchors() {
    const out = [];
    const byFile = new Map(GLOBAL_ANCHORS.map((a) => [a.file.replace(/_/g, ' '), a]));
    const titles = [...byFile.keys()];
    for (let i = 0; i < titles.length; i += 30) {
        const batch = titles.slice(i, i + 30);
        const j = await commonsApi({
            action: 'query', titles: batch.join('|'), redirects: '1',
            prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata',
            iiextmetadatafilter: 'License|LicenseShortName|Artist'
        });
        const norm = new Map();
        for (const r of [...(j.query?.normalized || []), ...(j.query?.redirects || [])]) norm.set(r.to, r.from);
        for (const p of j.query?.pages || []) {
            if (!p.imageinfo?.[0] || p.missing) { console.warn(`  anchor missing: ${p.title}`); continue; }
            const anchor = byFile.get(p.title) || byFile.get(norm.get(p.title));
            if (!anchor) continue;
            const ii = p.imageinfo[0];
            const ext = ii.extmetadata ?? {};
            const lic = ext.License?.value ?? '', short = ext.LicenseShortName?.value ?? '';
            if (!/^(pd|cc0|public domain|cc[- ]by)/i.test(short || lic) || /nc|nd/i.test(short || lic)) {
                console.warn(`  anchor licence skipped (${short || lic}): ${p.title}`);
                continue;
            }
            const author = cleanCommonsAuthor(ext.Artist?.value);
            out.push({
                key: `wmc_${p.pageid}`,
                source: 'Wikimedia Commons',
                title: anchor.title,
                artist: anchor.artist || '',
                date: anchor.date,
                yearStart: anchor.year,
                yearEnd: anchor.year,
                culture: anchor.culture,
                medium: anchor.medium,
                thumbUrl: commonsThumb(ii, 500),
                fullUrl: commonsThumb(ii, 1280),
                objectUrl: ii.descriptionurl,
                credit: `${author !== 'unknown' ? `Photo/work: ${author}, ` : ''}Wikimedia Commons (${short || lic})`,
                pinnedMotif: anchor.motif,
                globalAnchor: true,
                queriedFor: [anchor.motif]
            });
        }
    }
    console.log(`  global Commons anchors: ${out.length}/${GLOBAL_ANCHORS.length} verified`);
    return out;
}

/** Wellcome Collection (UK): global science, anatomy, cosmology, botany & folklore (PDM, CC0, CC-BY only). */
async function wellcomeAll() {
    const byKey = new Map();
    const parseYear = (label) => {
        const m = (label || '').match(/\b(1[4-9][0-9]{2}|20[0-2][0-9])\b/);
        return m ? Number(m[1]) : null;
    };
    for (const [motif, q] of WELLCOME_QUERIES) {
        try {
            const u = `https://api.wellcomecollection.org/catalogue/v2/works?query=${encodeURIComponent(q)}&workType=k&include=production,contributors&pageSize=18`;
            const j = await (await fetchRetry(u)).json();
            for (const r of j.results || []) {
                const lic = r.thumbnail?.license?.id || '';
                if (!r.thumbnail?.url || !/^(pdm|cc0|cc-by)$/.test(lic)) continue;
                const prod = r.production || [];
                const dateLabel = prod.flatMap((p) => (p.dates || []).map((d) => d.label)).find(Boolean) || prod[0]?.label || '';
                const year = parseYear(dateLabel) ?? parseYear(prod.map((p) => p.label).join(' '));
                if (!year) continue;
                const place = prod.flatMap((p) => (p.places || []).map((pl) => pl.label)).find(Boolean) || '';
                const key = `wlc_${r.id}`;
                const cleanRaw = (r.title || '').replace(/\s+/g, ' ').trim();
                // Wellcome catalogue titles often append ". Colour mezzotint by ..., 1745." — split into title + real medium.
                const splitRe = /\.\s+((?:(?:Colou?r(?:ed)?|Charcoal|Line|Copper|Stipple|Tinted|Hand-colou?red)\s+|Chromo|Photo)?(?:engraving|etching|woodcut|lithograph|mezzotint|aquatint|watercolou?r|gouache|oil\s+painting|pen\s+and|ink\s+and|pencil|chalk|drawing|painting|photograph|poster|print|process\s+print|halftone)\b.*)$/i;
                const mSplit = cleanRaw.match(splitRe);
                const shortTitle = (mSplit ? cleanRaw.slice(0, mSplit.index) : cleanRaw).replace(/\.$/, '').trim();
                const parsedMedium = mSplit ? mSplit[1].split(/\s+by\s+|\s+after\s+|,\s*(?:c\.?\s*|ca\.?\s*)?\d{4}/i)[0].replace(/\.$/, '').trim() : 'Archival visual work';
                const fullUrl = r.thumbnail.url.replace(/\/full\/[^/]+\//, '/full/1024,/');
                const licLabel = lic === 'pdm' ? 'Public Domain' : lic.toUpperCase();
                const prev = byKey.get(key) ?? byKey.set(key, {
                    key,
                    source: 'Wellcome Collection',
                    title: shortTitle.length > 88 ? `${shortTitle.slice(0, 85)}…` : shortTitle,
                    artist: (r.contributors || []).map((c) => c.agent?.label).filter(Boolean).slice(0, 2).join('; '),
                    date: dateLabel.replace(/[\[\]]/g, '').replace(/\?$/, '').trim() || String(year),
                    yearStart: year,
                    yearEnd: year,
                    culture: place.replace(/[\[\]]/g, '').replace(/[,.:]+$/, '').trim() || '',
                    medium: parsedMedium || 'Archival visual work',
                    thumbUrl: r.thumbnail.url.replace(/\/full\/[^/]+\//, '/full/400,/'),
                    fullUrl,
                    objectUrl: `https://wellcomecollection.org/works/${r.id}`,
                    credit: `Wellcome Collection (${licLabel})`,
                    queriedFor: new Set()
                }).get(key);
                prev.queriedFor.add(motif);
            }
        } catch (e) {
            console.warn(`  wellcome failed (${q}): ${e.message}`);
        }
        await sleep(200);
    }
    const list = [...byKey.values()].map((c) => ({ ...c, queriedFor: [...c.queriedFor] }));
    console.log(`  Wellcome Collection: ${list.length} dated open-licensed candidates`);
    return list;
}

/** Additional AIC + Cleveland search just for the new 14th motif ('sun'), without invalidating candidates.json. */
async function sunMuseums() {
    const sunMotif = MOTIFS.find((m) => m.id === 'sun');
    const byKey = new Map();
    for (const q of sunMotif.queries) {
        for (const [fn, ancient, limit] of [[aicSearch, false, 20], [aicSearch, true, 12], [cmaSearch, false, 20], [cmaSearch, true, 12]]) {
            try {
                for (const c of await fn(q, ancient, limit)) {
                    if (c.yearStart == null || !Number.isFinite(c.yearStart)) continue;
                    const prev = byKey.get(c.key) ?? byKey.set(c.key, { ...c, queriedFor: new Set() }).get(c.key);
                    prev.queriedFor.add('sun');
                }
            } catch (e) {
                console.warn(`  sun search failed (${q}): ${e.message}`);
            }
            await sleep(150);
        }
    }
    const list = [...byKey.values()].map((c) => ({ ...c, queriedFor: [...c.queriedFor] }));
    console.log(`  sun museum candidates: ${list.length}`);
    return list;
}

/** Image files directly in a Commons category. */
async function commonsFiles(cat) {
    const out = [];
    let cont = {};
    do {
        const j = await commonsApi({ action: 'query', generator: 'categorymembers', gcmtitle: `Category:${cat}`, gcmtype: 'file', gcmlimit: '200', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiextmetadatafilter: 'License|LicenseShortName|Artist|ImageDescription', ...cont });
        out.push(...(j.query?.pages ?? []).filter((p) => p.imageinfo));
        cont = j.continue ?? null;
    } while (cont);
    return out;
}

async function commonsSites() {
    const out = [];
    for (const site of SITES) {
        let kept = 0;
        const files = [];
        for (const cat of site.cats) files.push(...(await commonsFiles(cat)));
        for (const cat of site.replicas ?? []) files.push(...(await commonsFiles(cat)).map((p) => ({ ...p, replica: true })));
        for (const p of files) {
            const ii = p.imageinfo[0];
            const ext = ii.extmetadata ?? {};
            const lic = ext.License?.value ?? '', short = ext.LicenseShortName?.value ?? '';
            // Public domain or CC0 only, per file.
            if (!(/^(pd|cc0)/i.test(lic) || /^(public domain|cc0)/i.test(short))) continue;
            if (!/jpeg|png/.test(ii.mime) || /stamp|briefmarke|sello|timbre|map\b|plan\b|logo|diagram/i.test(p.title)) continue;
            const text = `${p.title} ${stripTags(ext.ImageDescription?.value)}`;
            const replica = p.replica || /replica|réplique|réplica|facsimile|fac-similé|kopie|neocueva|lascaux ?(ii|iv|2|4)\b|chauvet ?2\b/i.test(text);
            out.push({
                key: `wmc_${p.pageid}`,
                source: 'Wikimedia Commons',
                title: replica ? `${site.title} (replica)` : site.title,
                artist: '',
                date: site.date,
                yearStart: site.year,
                yearEnd: site.year,
                culture: site.culture,
                medium: site.medium,
                thumbUrl: commonsThumb(ii, 500),
                fullUrl: commonsThumb(ii, 1280),
                objectUrl: ii.descriptionurl,
                // Commons author fields often repeat the name (link text + plain text) or carry wiki prefixes.
                credit: `Photo: ${cleanCommonsAuthor(ext.Artist?.value)}, Wikimedia Commons (${short || lic})`,
                site: site.title,
                siteMax: site.max,
                ...(site.pinnedMotif ? { pinnedMotif: site.pinnedMotif } : {}),
                queriedFor: []
            });
            kept++;
        }
        console.log(`  ${site.title}: ${kept} public-domain/CC0 images`);
    }
    return out;
}

/** One cache file per source, so adding a source doesn't re-search the others. */
async function cached(name, build) {
    const path = `${CACHE}/${name}.json`;
    if (await exists(path)) return readJSON(path);
    const list = await build();
    await writeFile(path, JSON.stringify(list, null, 1));
    return list;
}

async function stageCandidates() {
    const museums = await cached('candidates', () => searchAll([[aicSearch, false, 24], [aicSearch, true, 16], [cmaSearch, false, 24], [cmaSearch, true, 16]]));
    const sun = await cached('candidates-sun', sunMuseums);
    const commons = await cached('candidates-commons', commonsSites);
    const global = await cached('candidates-global', commonsGlobalAnchors);
    const wellcome = await cached('candidates-wellcome', wellcomeAll);
    // The Met fills what AIC/Cleveland lack: ancient works for every mark, all eras for the thin ones.
    const met = await cached('candidates-met', () => searchAll([[metSearch, false, 10, ['hand', 'spiral', 'eye', 'bird', 'serpent', 'wave']], [metSearch, true, 24]], DEEP_QUERIES));
    // Later sources overwrite earlier ones on identical keys so curated global anchors keep their rich metadata.
    const byKey = new Map([...museums, ...sun, ...met, ...wellcome, ...commons, ...global].map((c) => [c.key, c]));
    // No date text means the museum doesn't know: the Met then gives a catch-all range (Cypriot "3900 BC to AD 100"),
    // and its start once became "a 5,900-year-old spiral".
    return [...byKey.values()].filter((c) => c.date?.trim()).map(tidy);
}

// Works CLIP files under the wrong mark, checked by eye.
const PINS = { met_324154: 'eye', met_324150: 'eye', wmc_557567: 'hand' };
const NOT_A_PERSON = /^(?:Egyptian|China|Japan|Tibet|Korea|India|Iran|Etruscan|Teotihuacan|Northern French|Franco-Flemish|Greek;.*|Unknown artist|Artist unknown.*)$/;
const PEOPLE = /^(?:Luluwa|Huaxtec|Nayarit|Tiwanaku-Wari)$/;

/** Makes a museum record say what its own label says. */
function tidy(c) {
    c = { ...c, ...(PINS[c.key] && { pinnedMotif: PINS[c.key] }) };
    if (c.date === 'n.d.') c.date = `undated, ${c.yearStart}–${c.yearEnd}`;
    // The Art Institute puts a culture where the artist goes when no artist is known.
    if (PEOPLE.test(c.artist)) c.culture = [c.artist, c.culture].filter(Boolean).join(', ');
    if (PEOPLE.test(c.artist) || NOT_A_PERSON.test(c.artist)) c.artist = '';
    // Wellcome's "Das, Bhawani, active 1783." → "Bhawani Das"
    if (c.key.startsWith('wlc_')) c.artist = c.artist.split('; ').map((a) => a.replace(/(\p{L}{2})\.$/u, '$1').replace(/^([^,]+), ([^,]+)(?:,.*)?$/, '$2 $1')).join('; ');
    return c;
}

/** Museums pad "c. 1886" to 1881–1891 for searching. Show the year on the label, not the padding. */
function labelYear(c) {
    const bce = /^\D*(\d[\d,]*)(?:[–-]\d[\d,]*)? ?(?:BCE|B\.?C)/.exec(c.date), ce = /^\D*(\d{3,4})(?![\d,])/.exec(c.date);
    const y = bce ? -Number(bce[1].replace(/,/g, '')) : ce && !/B\.?C/.test(c.date) ? Number(ce[1]) : null;
    if (y != null && y >= c.yearStart - 15 && y <= c.yearEnd + 15) c.yearStart = y;
}

// ---------- Stage 2: thumbnails ----------

async function stageThumbs(cands) {
    await mkdir(`${CACHE}/thumbs`, { recursive: true });
    let done = 0;
    const thumb = async (c) => {
        const p = `${CACHE}/thumbs/${c.key}.jpg`;
        if (!(await exists(p))) {
            if (/^(met|wmc)_/.test(c.key)) await sleep(900); // the Met and Wikimedia block bursts
            try {
                const buf = await fetchBuffer(c.thumbUrl);
                await sharp(buf).rotate().resize(400, 400, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toFile(p);
            } catch (e) {
                console.warn(`  thumb failed ${c.key}: ${e.message}`);
                c.failed = true;
            }
        }
        if (++done % 100 === 0) console.log(`  thumbs ${done}/${cands.length}`);
    };
    const from = (prefix) => cands.filter((c) => c.key.startsWith(prefix));
    await Promise.all([pool([...from('aic_'), ...from('cma_'), ...from('wlc_')], 6, thumb), pool(from('met_'), 1, thumb), pool(from('wmc_'), 1, thumb)]);
    return cands.filter((c) => !c.failed);
}

// ---------- Stage 3: CLIP embeddings ----------

async function stageEmbeddings(cands) {
    const path = `${CACHE}/embeddings.json`;
    const cache = (await exists(path)) ? await readJSON(path) : {};
    const { AutoProcessor, CLIPVisionModelWithProjection, AutoTokenizer, CLIPTextModelWithProjection, RawImage } = await import('@xenova/transformers');
    const id = 'Xenova/clip-vit-base-patch32';
    const norm = (a) => { const n = Math.hypot(...a); return a.map((x) => x / n); };

    const todo = cands.filter((c) => !cache[c.key]);
    if (todo.length) {
        const processor = await AutoProcessor.from_pretrained(id);
        const vision = await CLIPVisionModelWithProjection.from_pretrained(id);
        let n = 0;
        for (const c of todo) {
            try {
                const img = await RawImage.read(`${CACHE}/thumbs/${c.key}.jpg`);
                const { image_embeds } = await vision(await processor(img));
                cache[c.key] = norm(Array.from(image_embeds.data)).map((x) => +x.toFixed(5));
            } catch (e) {
                console.warn(`  embed failed ${c.key}: ${e.message}`);
            }
            if (++n % 100 === 0) { console.log(`  embedded ${n}/${todo.length}`); await writeFile(path, JSON.stringify(cache)); }
        }
        await writeFile(path, JSON.stringify(cache));
    }

    const tokenizer = await AutoTokenizer.from_pretrained(id);
    const textModel = await CLIPTextModelWithProjection.from_pretrained(id);
    // Universal prompts: artworks, artifacts, diagrams, signage and street marks — not only museum photos.
    const texts = [...MOTIFS.flatMap((m) => m.prompts.map((p) => `an image of ${p}`)), ...NEGATIVES.map((p) => `an image of ${p}`)];
    const { text_embeds } = await textModel(tokenizer(texts, { padding: true, truncation: true }));
    const dim = text_embeds.dims[1];
    const textVecs = texts.map((_, i) => norm(Array.from(text_embeds.data.slice(i * dim, (i + 1) * dim))));
    return { image: cache, textVecs };
}

// ---------- Stage 4: score + select ----------

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

function score(cands, { image, textVecs }) {
    // Map each prompt back to its motif (or -1 for a negative).
    const owner = [...MOTIFS.flatMap((m, mi) => m.prompts.map(() => mi)), ...NEGATIVES.map(() => -1)];
    const motifIdx = Object.fromEntries(MOTIFS.map((m, i) => [m.id, i]));
    for (const c of cands) {
        const v = image[c.key];
        if (!v) continue;
        const logits = textVecs.map((t) => 100 * dot(v, t));
        const max = Math.max(...logits);
        const exps = logits.map((l) => Math.exp(l - max));
        const total = exps.reduce((a, b) => a + b, 0);
        const perMotif = MOTIFS.map(() => 0);
        let neg = 0;
        exps.forEach((e, i) => { if (owner[i] < 0) neg += e / total; else perMotif[owner[i]] += e / total; });
        if (c.pinnedMotif) {
            const mi = motifIdx[c.pinnedMotif];
            perMotif[mi] = Math.max(perMotif[mi], 0.65);
            c.motif = c.pinnedMotif;
            c.motifScore = Math.max(perMotif[mi], 0.85);
            c.negScore = 0;
        } else {
            const best = perMotif.indexOf(Math.max(...perMotif));
            c.motif = MOTIFS[best].id;
            c.motifScore = perMotif[best];
            c.negScore = neg;
        }
        c.motifProbs = perMotif;
    }
}

function select(cands, image, exclude) {
    const pool = cands.filter((c) => image[c.key] && !exclude.has(c.key) && (c.globalAnchor || (c.motifScore > 0.35 && c.negScore < 0.3)));
    const chosen = [];
    for (const m of MOTIFS) {
        // Curated global anchors go first inside their era, then Wellcome/non-US items get a small boost for global balance.
        const rank = (c) => (c.globalAnchor ? 2 : 0) + (c.source === 'Wellcome Collection' ? 0.08 : 0) + c.motifScore;
        const mine = pool.filter((c) => c.motif === m.id).sort((a, b) => rank(b) - rank(a));
        // Round-robin across eras so every motif spans deep time to the 21st century.
        const byEra = new Map();
        for (const c of mine) { const e = eraOf(c.yearStart); if (!byEra.has(e)) byEra.set(e, []); byEra.get(e).push(c); }
        const eraKeys = [...byEra.keys()].sort((a, b) => a - b);
        const picked = [];
        while (picked.length < PER_MOTIF && eraKeys.some((e) => byEra.get(e).length)) {
            for (const e of eraKeys) {
                const list = byEra.get(e);
                while (list.length) {
                    const c = list.shift();
                    // Skip near-duplicates (triptych sheets, multiple views of one object).
                    const taken = [...chosen, ...picked];
                    if (c.siteMax && taken.filter((o) => o.site === c.site).length >= c.siteMax) continue;
                    if (!c.globalAnchor && taken.some((o) => dot(image[o.key], image[c.key]) > 0.94)) continue;
                    picked.push(c);
                    break;
                }
                if (picked.length >= PER_MOTIF) break;
            }
        }
        console.log(`  ${m.id.padEnd(8)} ${String(picked.length).padStart(2)} picked from ${mine.length}, years ${Math.min(...picked.map((c) => c.yearStart))}..${Math.max(...picked.map((c) => c.yearStart))}`);
        chosen.push(...picked);
    }
    return chosen;
}

// ---------- Stage 5: art files ----------

async function stageArt(chosen) {
    await mkdir(`${OUT_ART}/thumb`, { recursive: true });
    const run = async (c) => {
        if (/^(met|wmc)_/.test(c.key) && !(await exists(`${OUT_ART}/${c.key}.webp`))) await sleep(1100);
        try { await artFor(c); } catch (e) { c.failed = true; console.warn(`  ${c.key} dropped: ${e.message}`); }
    };
    const slow = chosen.filter((c) => /^(met|wmc)_/.test(c.key));
    const fast = chosen.filter((c) => !/^(met|wmc)_/.test(c.key));
    await Promise.all([pool(fast, 4, run), pool(slow, 1, run)]);
}

// Drift shows a work across about half a Retina screen. These are the same files as c.fullUrl, asked for larger.
const ART_SIZE = 1600;
const larger = (url) => url
    .replace(/(artic\.edu\/.*\/full\/)843,/, (_, a) => `${a}1686,`)
    .replace(/(wellcomecollection\.org\/.*\/full\/)1024,/, (_, a) => `${a}${ART_SIZE},`)
    .replace(/_web\.jpg$/, '_print.jpg') // Cleveland
    .replace('/1280px-', '/1920px-'); // Commons serves only standard widths

// Drift shows a work large, so crop out a museum's ruler and colour chart, or acres of white around a tiny object.
// [left, top, width, height] as fractions of the original.
const CROPS = {
    met_548379: [0.1, 0.04, 0.78, 0.66], // ruler and colour chart along the bottom
    met_251992: [0.27, 0.2, 0.5, 0.5], // ruler
    met_239588: [0.31, 0.295, 0.4, 0.4],
    met_547227: [0.22, 0.21, 0.56, 0.56],
    met_546345: [0.2, 0.2, 0.6, 0.6]
};

async function artFor(c) {
    const full = `${OUT_ART}/${c.key}.webp`;
    const thumb = `${OUT_ART}/thumb/${c.key}.webp`;
    if (!(await exists(full))) {
        // Some works have no larger file, and AIC refuses a few outright: step down until one arrives.
        let buf = await fetchBuffer(larger(c.fullUrl)).catch(() => fetchBuffer(c.fullUrl)).catch(() => fetchBuffer(c.thumbUrl)).catch(() => null);
        if (!buf) throw new Error('no image at any size');
        if (CROPS[c.key]) {
            const { data, info } = await sharp(buf).rotate().toBuffer({ resolveWithObject: true });
            const [left, top, width, height] = CROPS[c.key].map((f, i) => Math.round(f * (i % 2 ? info.height : info.width)));
            buf = await sharp(data).extract({ left, top, width, height }).toBuffer();
        }
        await sharp(buf).rotate().resize(ART_SIZE, ART_SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(full);
    }
    if (!(await exists(thumb))) {
        await sharp(full).resize(320, 320, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74 }).toFile(thumb);
    }
    const meta = await sharp(full).metadata();
    c.aspect = +(meta.width / meta.height).toFixed(3);
}

// ---------- Stage 6: echoes + motif map ----------

// Similarity = how it looks (CLIP image vector) blended with which mark it shows (motif scores).
// Image vectors alone split works by medium (photographed objects vs. prints); the motif term
// lets a bronze hand and a drawn hand find each other. MOTIF_WEIGHT tunes the blend.
const MOTIF_WEIGHT = Number(process.env.MOTIF_WEIGHT ?? 1.2);
function blend(c, image) {
    const v = [...image[c.key], ...c.motifProbs.map((p) => p * MOTIF_WEIGHT)];
    const n = Math.hypot(...v);
    return v.map((x) => x / n);
}

/** Top two principal components of a few rows, via power iteration on the Gram matrix. */
function pca2(X) {
    const n = X.length, d = X[0].length;
    const mean = Array(d).fill(0);
    for (const r of X) r.forEach((v, k) => { mean[k] += v / n; });
    const C = X.map((r) => r.map((v, k) => v - mean[k]));
    const G = C.map((a) => C.map((b) => dot(a, b)));
    const top = () => {
        let v = G.map((_, i) => Math.sin(i + 1));
        for (let it = 0; it < 300; it++) { const w = G.map((row) => dot(row, v)); const m = Math.hypot(...w); v = w.map((x) => x / m); }
        return { v, l: dot(v, G.map((row) => dot(row, v))) };
    };
    const a = top();
    G.forEach((row, i) => row.forEach((_, j) => { row[j] -= a.l * a.v[i] * a.v[j]; }));
    const b = top();
    return X.map((_, i) => [a.v[i] * Math.sqrt(a.l), b.v[i] * Math.sqrt(b.l)]);
}

function relate(chosen, image) {
    const vecs = chosen.map((c) => blend(c, image));

    // Echoes: the same mark in other eras (one per era, so threads cross time), most similar first.
    // Never another mark: drift follows echoes, and one stray thread sent every Waves chapter into Fish.
    const echoes = chosen.map((c, i) => {
        const ranked = chosen.map((o, j) => ({ j, s: dot(vecs[i], vecs[j]) }))
            .filter(({ j, s }) => j !== i && chosen[j].motif === c.motif && s < 0.94)
            .sort((a, b) => b.s - a.s);
        const seen = new Set([eraOf(c.yearStart)]);
        const out = [];
        for (const r of ranked) {
            const e = eraOf(chosen[r.j].yearStart);
            if (seen.has(e)) continue;
            seen.add(e);
            out.push({ j: r.j, s: r.s });
            if (out.length === 6) break;
        }
        return out.sort((a, b) => b.s - a.s);
    });
    const flat = echoes.flatMap((list, i) => list.map((e) => ({ i, j: e.j })));
    console.log(`  echoes: ${flat.length}, median gap ${flat.map(({ i, j }) => Math.abs(chosen[i].yearStart - chosen[j].yearStart)).sort((a, b) => a - b)[flat.length >> 1]} years`);

    // Motif map: each motif's mean look, projected to 2D, so related marks sit side by side.
    const present = MOTIFS.filter((m) => chosen.some((c) => c.motif === m.id));
    const means = present.map((m) => {
        const mine = vecs.filter((_, i) => chosen[i].motif === m.id);
        return mine[0].map((_, k) => mine.reduce((a, v) => a + v[k], 0) / mine.length);
    });
    const P = pca2(means);
    const ax = Math.max(...P.map((p) => Math.abs(p[0]))), ay = Math.max(...P.map((p) => Math.abs(p[1])));
    const centers = Object.fromEntries(present.map((m, i) => [m.id, [+(P[i][0] / ax).toFixed(3), +((P[i][1] / ay) * 0.6).toFixed(3)]]));
    return { echoes, centers };
}

// ---------- main ----------

const exclude = new Set(((await readFile('scripts/corpus-exclude.txt', 'utf8').catch(() => '')).split('\n').map((l) => l.split('#')[0].trim()).filter(Boolean)));
await mkdir(CACHE, { recursive: true });

console.log('1/6 candidates');
let cands = await stageCandidates();
console.log(`  ${cands.length} unique candidates`);
console.log('2/6 thumbnails');
cands = await stageThumbs(cands);
console.log('3/6 CLIP embeddings');
const emb = await stageEmbeddings(cands);
console.log('4/6 score + select');
score(cands, emb);
let chosen = select(cands, emb.image, exclude);
await writeFile(`${CACHE}/chosen.json`, JSON.stringify(chosen.map((c) => ({ key: c.key, motif: c.motif, score: +c.motifScore.toFixed(3), title: c.title, date: c.date, url: `${CACHE}/thumbs/${c.key}.jpg` })), null, 1));
console.log(`  ${chosen.length} works chosen`);
console.log('5/6 art files');
await stageArt(chosen);
chosen = chosen.filter((c) => !c.failed);
chosen.forEach(labelYear);
console.log('6/6 echoes + motif map');
const { echoes, centers } = relate(chosen, emb.image);

const corpus = {
    generatedAt: new Date().toISOString(),
    note: 'Built by scripts/build-corpus.mjs. Museum and archive works are CC0/PD/CC-BY, verified via each API at build time. Global deep-time, folk, scientific and contemporary marks on Wikimedia Commons are PD, CC0, CC-BY or CC-BY-SA per file, with creator credit in each record.',
    motifs: MOTIFS.filter((m) => centers[m.id]).map(({ id, label }) => ({ id, label, center: centers[id] })),
    works: chosen.map((c, i) => ({
        id: c.key,
        title: c.title,
        artist: c.artist || '',
        date: c.date,
        year: c.yearStart,
        culture: c.culture,
        medium: c.medium,
        motif: c.motif,
        aspect: c.aspect,
        echoes: echoes[i].map((e) => chosen[e.j].key),
        source: c.source,
        objectUrl: c.objectUrl,
        credit: c.credit
    }))
};
await writeFile(OUT_JSON, JSON.stringify(corpus));

// Remove art files for works no longer chosen (e.g. after adding exclusions).
const keep = new Set(chosen.map((c) => c.key));
const { readdir } = await import('node:fs/promises');
for (const dir of [OUT_ART, `${OUT_ART}/thumb`]) {
    for (const f of await readdir(dir)) if (f.endsWith('.webp') && !keep.has(f.replace('.webp', ''))) await rm(`${dir}/${f}`);
}
console.log(`wrote ${OUT_JSON}: ${corpus.works.length} works, ${corpus.motifs.length} motifs`);
