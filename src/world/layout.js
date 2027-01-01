// Hand-authored layout of the map. x = east, z = south, metres. Everything else is derived from it.
export const SIZE = 4096;
export const HALF = SIZE / 2;
export const RES = 2049; // height samples per side -> one every 2 m
export const CELL = SIZE / (RES - 1);
export const PLAY = 1880; // playable half-extent
export const SEED = 20260;

// Direction *towards* the sun (a warm mid-morning sun from the south-east).
const sunAz = -0.62, sunEl = 0.66;
export const SUN = [Math.cos(sunEl) * Math.sin(sunAz + Math.PI / 2 + 0.55), Math.sin(sunEl), Math.cos(sunEl) * Math.cos(sunAz + Math.PI / 2 + 0.55)];

// Still water. level = surface height. rx/rz = radii before shoreline noise.
export const LAKES = [
  { id: 'crystal', x: 180, z: 190, rx: 400, rz: 250, level: 0, depth: 11 },
  { id: 'dark', x: 1180, z: 480, rx: 190, rz: 110, level: 0, depth: 7 },
  { id: 'tarn', x: -640, z: -1060, rx: 135, rz: 105, level: 206, depth: 13 },
];

export const RIVERS = [
  { w: 13, pts: [[610, -1010], [520, -820], [430, -640], [310, -450], [340, -230], [220, 0]] },
  { w: 15, pts: [[60, 360], [-90, 540], [-30, 740], [130, 880], [100, 1060], [120, 1300]] },
  { w: 9, pts: [[1060, 470], [880, 380], [720, 400], [560, 300], [430, 230]] },
  { w: 6, pts: [[1660, 330], [1520, 420], [1380, 400], [1270, 470]] },
];

// Narrow canyon roofed by giant roots.
export const RAVINE = { half: 9, pts: [[960, -590], [1040, -450], [1160, -350], [1275, -215], [1310, -50], [1400, 110]] };

export const CAMP = { x: -250, z: -610, r: 17 };

// The home village on the west shore of the crystal lake. Everything inside is in metres from its centre.
// rot: 0 faces south (+z), PI / 2 faces east (+x). w / d: footprint across and along that direction.
export const TOWN = {
  x: -264, z: 248, r: 42, y: 2.2, plaza: 12.5,
  home: [0.5, 9.5, Math.PI], // where you arrive, looking at the temple
  buildings: [
    { k: 'temple', x: 2, z: -28, rot: 0, w: 12, d: 20 }, { k: 'chedi', x: -13.5, z: -28.5, rot: 0, w: 10, d: 10 },
    { k: 'house', x: 18.5, z: 13.5, rot: -2.2, w: 6.2, d: 6.8, style: 1 }, { k: 'inn', x: -15.5, z: 16.5, rot: 2.4, w: 9, d: 7.6 }, { k: 'stable', x: 18.5, z: -13, rot: -0.96, w: 8, d: 5 },
    { k: 'sala', x: 29.5, z: 9, rot: 0, w: 5.6, d: 5.6 }, { k: 'gate', x: -33, z: 0, rot: -Math.PI / 2, w: 9, d: 2 },
    { k: 'stall', x: -25.5, z: -5.8, rot: 0, w: 3.2, d: 1.9, goods: 0 }, { k: 'stall', x: -20.5, z: -5.9, rot: 0, w: 3.2, d: 1.9, goods: 1 }, { k: 'stall', x: -15.5, z: -5.8, rot: 0, w: 3.2, d: 1.9, goods: 2 },
    { k: 'stall', x: -25.5, z: 5.8, rot: Math.PI, w: 3.2, d: 1.9, goods: 3 }, { k: 'stall', x: -20.5, z: 5.9, rot: Math.PI, w: 3.2, d: 1.9, goods: 4 },
    { k: 'house', x: -28, z: -17.5, rot: 0.5, w: 6.4, d: 7, style: 0 }, { k: 'house', x: -26.8, z: 20, rot: 2.5, w: 5.8, d: 6.4, style: 1 }, { k: 'house', x: -7, z: 32.5, rot: 2.9, w: 6.8, d: 6.6, style: 2 },
    { k: 'house', x: 7.5, z: 33, rot: -2.95, w: 6.2, d: 7, style: 0 }, { k: 'house', x: 21.5, z: 28.5, rot: -2.5, w: 6.2, d: 6.6, style: 1 }, { k: 'house', x: 33, z: -19, rot: -1.2, w: 6.2, d: 6.6, style: 2 },
  ],
  lanes: [
    { w: 2.7, pts: [[-41, -1], [-33, 0], [-14, 0], [0, 0], [20, 0.4], [44, 0]] }, { w: 2.2, pts: [[0, 0], [2, -18]] }, { w: 1.9, pts: [[1, 8], [0, 18], [0.5, 27]] },
    { w: 1.5, pts: [[-23, 24.6], [-14, 25.5], [0, 26], [14, 23.5], [24, 19]] }, { w: 1.5, pts: [[-26, -11.5], [-12, -12], [0, -11]] }, { w: 1.5, pts: [[14, -7], [24, -8], [29, -16]] },
  ],
  trees: [[8, 7, 'rain', 0.78], [12.5, -22, 'palm', 0.85], [13.5, -35, 'palm', 1], [-22, -35, 'copse', 1], [-42, 11, 'palm', 0.9], [-36.8, -9, 'bamboo', 0.85], [-20, 33, 'bamboo', 0.9], [31, 32, 'palm', 1], [38, 8, 'palm', 0.95], [39, -10, 'palm', 0.8], [-37, 27, 'copse', 0.9], [26, -28, 'copse', 0.95], [0, 42, 'palm', 0.9], [-36, -26, 'copse', 1.05]],
  pier: { z: 0, x0: 40, len: 44, half: 1.5, y: 1.05 },
};

// The hunter's own plot between the village and the lake, in metres from its centre like the village. w / d: half size of the fenced yard.
export const HOME = {
  x: -238, z: 342, r: 24, y: 3.2, w: 18, d: 14.5, gate: [2, 1.6], // where the opening in the north fence is and half its width
  arrive: [1.2, -4.5, 0.2],
  buildings: [{ k: 'cabin', x: -11, z: 3.8, rot: Math.PI / 2, w: 9.6, d: 8 }, { k: 'store', x: -11.8, z: -8.6, rot: Math.PI / 2, w: 6.4, d: 6.4 }, { k: 'stable', x: 11.2, z: 10.4, rot: Math.PI, w: 8, d: 5 }],
  lanes: [{ w: 1.9, pts: [[2, -15], [1.8, -6], [0.5, 2], [3, 6.4], [10, 6.6]] }, { w: 1.5, pts: [[1.6, -7], [-7, -8]] }, { w: 1.6, pts: [[1, 0], [-6, 3.8]] }, { w: 1.5, pts: [[-25.5, -67], [-20, -50], [-9, -34], [0, -23], [2, -15]] }],
  soil: [[10.6, -6, 5.3, 4.9]], // bare earth: x, z, half width, half depth
  beds: [-9.6, -6, -2.4].flatMap((z) => [7.3, 9.5, 11.7, 13.9].map((x) => [x, z])), // one plot each, four to a bed
  trees: [[-17.2, -14.6, 'copse', 0.9], [17, 15, 'palm', 0.95], [-18.5, 12, 'bamboo', 0.85], [-2.5, 12.2, 'rain', 0.6], [18.8, -12.5, 'palm', 0.8]],
};

// Crest line of the spur below the mountains: x, z, height.
export const SPUR = [[-500, -960, 214], [-420, -860, 165], [-330, -740, 112], [-250, -610, 84], [-200, -500, 58], [-175, -410, 26]];

export const TRAILS = [
  // camp -> valley -> crystal lake -> bay
  { w: 1.7, pts: [[-250, -610], [-213, -545], [-150, -500], [-205, -445], [-130, -400], [-215, -350], [-250, -290], [-300, -200], [-290, -60], [-330, 90], [-300, 260], [-250, 420], [-230, 600], [-170, 780], [-60, 900], [-30, 1000]] },
  // camp -> cloud forest -> tarn -> ridge
  { w: 1.5, pts: [[-250, -610], [-310, -660], [-360, -720], [-440, -760], [-500, -830], [-535, -895], [-610, -880], [-715, -890], [-825, -955], [-865, -1070], [-800, -1190]] },
  // valley -> river ford -> jungle -> ravine
  { w: 1.5, pts: [[-250, -300], [-120, -270], [20, -260], [170, -290], [330, -330], [480, -320], [640, -250], [780, -330], [880, -470], [955, -600], [1040, -450], [1160, -350], [1275, -215], [1310, -50], [1400, 110], [1400, 250], [1300, 330]] },
  // jungle -> dark lake -> bay
  { w: 1.5, pts: [[1300, 330], [1130, 330], [960, 360], [860, 480], [800, 640], [700, 780], [620, 900], [560, 985]] },
  // west valley loop
  { w: 1.5, pts: [[-330, 90], [-480, 30], [-640, 90], [-800, 230], [-820, 420], [-680, 560], [-480, 580], [-250, 420]] },
  // shore path between the two beaches
  { w: 1.5, pts: [[-30, 1000], [60, 985], [200, 980], [360, 1000], [560, 985]] },
];

// Trail index + fraction range that is a wooden boardwalk in the cloud forest.
export const BOARDWALK = { trail: 1, from: 0.2, to: 0.47 };

// Hand-placed limestone towers (x, z, radius, height, stretch, rotation). More are scattered procedurally.
export const KARSTS = [
  [-470, 190, 78, 100, 1.5, 0.5], [-640, 330, 46, 66, 1.2, 1.4], [-900, 120, 95, 150, 1.7, 0.2],
  [-980, 520, 110, 170, 1.6, 2.2], [-560, 760, 70, 120, 1.3, 0.9], [-120, 200, 30, 52, 1.2, 0.4],
  [250, 130, 34, 62, 1.3, 1.0], [370, 260, 24, 44, 1.1, 2.0], [60, 90, 17, 30, 1.2, 0.3],
  // emerald bay walls
  [330, 1130, 105, 165, 1.5, 1.9], [790, 1090, 120, 190, 1.7, 1.15], [560, 1290, 46, 88, 1.2, 0.4],
  [450, 1210, 30, 60, 1.2, 1.0], [690, 1230, 38, 95, 1.3, 2.0], [980, 1010, 90, 130, 1.6, 0.2],
  // sea giants
  [-420, 1330, 95, 170, 1.9, 0.9], [60, 1560, 120, 185, 1.8, 1.9], [-900, 1480, 120, 150, 1.5, 0.3],
  [900, 1560, 105, 165, 1.7, 2.5], [1350, 1300, 90, 140, 1.4, 1.1],
];

export const REGIONS = {
  town: ['Ban Rim Nong', 'The village by the crystal water'],
  home: ['Ban Suan', 'Your house and garden'],
  camp: ['Phu Lom Camp', 'Camp on the windy shoulder'],
  doi: ['Doi Fa Ridge', 'Mountains beneath the sky'],
  cloud: ['Pa Mek Cloud Forest', 'Where the moss drinks the mist'],
  tarn: ['Nong Dao Tarn', 'The lake of stars'],
  valley: ['Thung Thong Valley', 'Golden fields and stone giants'],
  lake: ['Nong Kaeo Lake', 'The crystal water'],
  jungle: ['Pa Dam Jungle', 'The dark canopy'],
  darklake: ['Bueng Dam', 'Black water, still air'],
  ravine: ['Rak Yak Ravine', 'Under the giant\u2019s roots'],
  bay: ['Ao Morakot Bay', 'The emerald sea'],
  west: ['Khao Hin Hills', 'Western highlands'],
};
