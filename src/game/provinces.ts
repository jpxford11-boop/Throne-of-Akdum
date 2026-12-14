import {
  MinisterId,
  ProvinceDef,
  ProvinceId,
  ProvinceRuntimeState,
  MINISTERS,
  MINISTER_ORDER,
} from './data';

type Pt = [number, number];

function makeEdge(
  a: Pt,
  b: Pt,
  seed: number,
  wobble = 14,
  segments = 5,
  straight = false
): Pt[] {
  if (straight) {
    return [a, b];
  }
  const pts: Pt[] = [a];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI);
    const hash = Math.sin(seed * 91.7 + i * 37.3) * 43758.5453;
    const frac = (hash - Math.floor(hash)) * 2 - 1;
    const offset = frac * wobble * envelope;
    pts.push([
      Math.round((a[0] + dx * t + nx * offset) * 10) / 10,
      Math.round((a[1] + dy * t + ny * offset) * 10) / 10,
    ]);
  }
  pts.push(b);
  return pts;
}

function stitchEdges(edges: Pt[][]): Pt[] {
  const result: Pt[] = [];
  for (const edge of edges) {
    for (let i = 0; i < edge.length - 1; i++) {
      result.push(edge[i]);
    }
  }
  return result;
}

function rev(edge: Pt[]): Pt[] {
  return [...edge].reverse();
}

const TL: Pt = [68, 68];
const W1: Pt = [68, 285];
const W2: Pt = [68, 505];
const BL: Pt = [68, 792];
const N1: Pt = [295, 68];
const N2: Pt = [472, 68];
const S1: Pt = [255, 792];
const S2: Pt = [535, 792];
const S3: Pt = [722, 792];

const C_TM: Pt = [522, 218];
const C_MQ: Pt = [576, 355];
const C_QA: Pt = [615, 455];
const C_AA: Pt = [668, 605];
const C_BAB: Pt = [778, 712];

const J_MTA: Pt = [290, 265];
const J_TMM: Pt = [435, 250];
const J_ATM: Pt = [305, 318];
const J_AAkM: Pt = [265, 425];
const J_AAkAg: Pt = [202, 488];
const J_MMQ: Pt = [455, 375];
const J_MYQ: Pt = [426, 426];
const J_MAkY: Pt = [346, 446];
const J_QYA: Pt = [488, 472];
const J_YAkK: Pt = [344, 555];
const J_YKA: Pt = [466, 566];
const J_AkAgK: Pt = [236, 582];
const J_KAAv: Pt = [526, 642];

const E_TL_N1 = makeEdge(TL, N1, 1, 0, 2, true);
const E_N1_N2 = makeEdge(N1, N2, 2, 0, 2, true);
const E_W1_TL = makeEdge(W1, TL, 3, 0, 2, true);
const E_W2_W1 = makeEdge(W2, W1, 4, 0, 2, true);
const E_BL_W2 = makeEdge(BL, W2, 5, 0, 2, true);
const E_S1_BL = makeEdge(S1, BL, 6, 0, 2, true);
const E_S2_S1 = makeEdge(S2, S1, 7, 0, 2, true);
const E_S3_S2 = makeEdge(S3, S2, 8, 0, 2, true);

const E_N2_CTM = makeEdge(N2, C_TM, 11, 20, 7);
const E_CTM_CMQ = makeEdge(C_TM, C_MQ, 12, 18, 6);
const E_CMQ_CQA = makeEdge(C_MQ, C_QA, 13, 18, 6);
const E_CQA_CAA = makeEdge(C_QA, C_AA, 14, 22, 7);
const E_CAA_CBAB = makeEdge(C_AA, C_BAB, 15, 18, 6);
const E_CBAB_S3 = makeEdge(C_BAB, S3, 16, 15, 5);

const E_N1_JMTA = makeEdge(N1, J_MTA, 21, 16, 5);
const E_JMTA_W1 = makeEdge(J_MTA, W1, 22, 16, 5);
const E_CTM_JTMM = makeEdge(C_TM, J_TMM, 23, 12, 4);
const E_JTMM_JATM = makeEdge(J_TMM, J_ATM, 24, 14, 5);
const E_JATM_JMTA = makeEdge(J_ATM, J_MTA, 25, 10, 4);
const E_JATM_JAAkM = makeEdge(J_ATM, J_AAkM, 26, 13, 5);
const E_JAAkM_JAAkAg = makeEdge(J_AAkM, J_AAkAg, 27, 11, 4);
const E_JAAkAg_W2 = makeEdge(J_AAkAg, W2, 28, 15, 5);
const E_CMQ_JMMQ = makeEdge(C_MQ, J_MMQ, 29, 14, 4);
const E_JMMQ_JTMM = makeEdge(J_MMQ, J_TMM, 30, 12, 5);
const E_JMMQ_JMYQ = makeEdge(J_MMQ, J_MYQ, 31, 10, 4);
const E_JMYQ_JMAkY = makeEdge(J_MYQ, J_MAkY, 32, 11, 4);
const E_JMAkY_JAAkM = makeEdge(J_MAkY, J_AAkM, 33, 12, 4);
const E_CQA_JQYA = makeEdge(C_QA, J_QYA, 34, 14, 5);
const E_JQYA_JMYQ = makeEdge(J_QYA, J_MYQ, 35, 11, 4);
const E_JQYA_JYKA = makeEdge(J_QYA, J_YKA, 36, 12, 4);
const E_JYKA_JYAkK = makeEdge(J_YKA, J_YAkK, 37, 13, 5);
const E_JYAkK_JMAkY = makeEdge(J_YAkK, J_MAkY, 38, 12, 4);
const E_JYAkK_JAkAgK = makeEdge(J_YAkK, J_AkAgK, 39, 13, 5);
const E_JAkAgK_JAAkAg = makeEdge(J_AkAgK, J_AAkAg, 40, 12, 4);
const E_JAkAgK_S1 = makeEdge(J_AkAgK, S1, 41, 17, 6);
const E_CAA_JKAAv = makeEdge(C_AA, J_KAAv, 42, 15, 5);
const E_JKAAv_JYKA = makeEdge(J_KAAv, J_YKA, 43, 12, 4);
const E_JKAAv_S2 = makeEdge(J_KAAv, S2, 44, 15, 5);

const A_NW: Pt = [785, 68];
const TR: Pt = [1332, 68];
const E1: Pt = [1332, 265];
const E2: Pt = [1332, 565];
const A_SE: Pt = [1332, 650];

const AC_NS: Pt = [846, 252];
const AC_SM: Pt = [868, 426];
const AC_MA: Pt = [926, 614];
const AC_AD1: Pt = [1072, 678];

const AJ_NSZ: Pt = [1108, 248];
const AJ_SMZ: Pt = [1074, 446];
const AJ_MZA: Pt = [1086, 574];

const E_ANW_TR = makeEdge(A_NW, TR, 51, 0, 2, true);
const E_TR_E1 = makeEdge(TR, E1, 52, 0, 2, true);
const E_E1_E2 = makeEdge(E1, E2, 53, 0, 2, true);
const E_E2_ASE = makeEdge(E2, A_SE, 54, 0, 2, true);

const E_ANW_ACNS = makeEdge(A_NW, AC_NS, 61, 18, 6);
const E_ACNS_ACSM = makeEdge(AC_NS, AC_SM, 62, 16, 6);
const E_ACSM_ACMA = makeEdge(AC_SM, AC_MA, 63, 19, 6);
const E_ACMA_ACAD1 = makeEdge(AC_MA, AC_AD1, 64, 15, 5);
const E_ACAD1_ASE = makeEdge(AC_AD1, A_SE, 65, 18, 6);

const E_E1_AJNSZ = makeEdge(E1, AJ_NSZ, 71, 16, 6);
const E_AJNSZ_ACNS = makeEdge(AJ_NSZ, AC_NS, 72, 15, 6);
const E_AJNSZ_AJSMZ = makeEdge(AJ_NSZ, AJ_SMZ, 73, 14, 5);
const E_AJSMZ_ACSM = makeEdge(AJ_SMZ, AC_SM, 74, 15, 5);
const E_AJSMZ_AJMZA = makeEdge(AJ_SMZ, AJ_MZA, 75, 13, 4);
const E_AJMZA_ACMA = makeEdge(AJ_MZA, AC_MA, 76, 14, 5);
const E_AJMZA_E2 = makeEdge(AJ_MZA, E2, 77, 16, 6);

export const PROVINCES: Record<ProvinceId, ProvinceDef> = {
  meroe: {
    id: 'meroe',
    name: 'Meroe',
    region: 'Kush & West',
    terrain: 'Desert Oasis',
    goldYield: 5,
    initialTier: 'Frontier',
    maxFortification: 2,
    isOasis: true,
    pawnPos: { x: 180, y: 175 },
    labelOffset: { dx: 0, dy: 42 },
    landNeighbors: ['taka', 'atbara'],
    seaNeighbors: [],
    polygon: stitchEdges([E_TL_N1, E_N1_JMTA, E_JMTA_W1, E_W1_TL]),
  },
  taka: {
    id: 'taka',
    name: 'Taka',
    region: 'Kush & West',
    terrain: 'Desert Oasis',
    goldYield: 3,
    initialTier: 'Frontier',
    maxFortification: 0,
    isOasis: true,
    pawnPos: { x: 392, y: 162 },
    labelOffset: { dx: 0, dy: 40 },
    landNeighbors: ['meroe', 'atbara', 'matara', 'massawa'],
    seaNeighbors: [],
    polygon: stitchEdges([
      E_N1_N2,
      E_N2_CTM,
      E_CTM_JTMM,
      E_JTMM_JATM,
      E_JATM_JMTA,
      rev(E_N1_JMTA),
    ]),
  },
  atbara: {
    id: 'atbara',
    name: 'Atbara',
    region: 'Kush & West',
    terrain: 'Lush Valley',
    goldYield: 4,
    initialTier: 'Frontier',
    maxFortification: 0,
    pawnPos: { x: 168, y: 382 },
    labelOffset: { dx: 0, dy: 40 },
    landNeighbors: ['meroe', 'taka', 'matara', 'aksum', 'agaw'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_JMTA_W1),
      rev(E_JATM_JMTA),
      E_JATM_JAAkM,
      E_JAAkM_JAAkAg,
      E_JAAkAg_W2,
      E_W2_W1,
    ]),
  },
  massawa: {
    id: 'massawa',
    name: 'Massawa',
    region: 'Red Sea Coast & Islands',
    terrain: 'Port City',
    goldYield: 5,
    initialTier: 'Frontier',
    maxFortification: 0,
    isPort: true,
    pawnPos: { x: 504, y: 312 },
    labelOffset: { dx: -4, dy: 38 },
    landNeighbors: ['taka', 'matara', 'qohaito'],
    seaNeighbors: ['dahlak', 'adulis'],
    harbor: { x: 552, y: 294, angle: -0.3 },
    polygon: stitchEdges([rev(E_CTM_JTMM), E_CTM_CMQ, E_CMQ_JMMQ, E_JMMQ_JTMM]),
  },
  matara: {
    id: 'matara',
    name: 'Matara',
    region: 'Highlands & Core',
    terrain: 'Highland Cliff',
    goldYield: 5,
    initialTier: 'Home Core',
    maxFortification: 0,
    isHighland: true,
    pawnPos: { x: 365, y: 356 },
    labelOffset: { dx: 0, dy: 38 },
    landNeighbors: ['atbara', 'taka', 'massawa', 'qohaito', 'yeha', 'aksum'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_JTMM_JATM),
      rev(E_JMMQ_JTMM),
      E_JMMQ_JMYQ,
      E_JMYQ_JMAkY,
      E_JMAkY_JAAkM,
      rev(E_JATM_JAAkM),
    ]),
  },
  qohaito: {
    id: 'qohaito',
    name: 'Qohaito',
    region: 'Highlands & Core',
    terrain: 'Highland Cliff',
    goldYield: 4,
    initialTier: 'Frontier',
    maxFortification: 0,
    isHighland: true,
    pawnPos: { x: 522, y: 420 },
    labelOffset: { dx: -6, dy: 34 },
    landNeighbors: ['massawa', 'matara', 'yeha', 'adulis'],
    seaNeighbors: [],
    polygon: stitchEdges([rev(E_CMQ_JMMQ), E_CMQ_CQA, E_CQA_JQYA, E_JQYA_JMYQ, rev(E_JMMQ_JMYQ)]),
  },
  yeha: {
    id: 'yeha',
    name: 'Yeha',
    region: 'Highlands & Core',
    terrain: 'Highland Cliff',
    goldYield: 5,
    initialTier: 'Home Core',
    maxFortification: 0,
    isHighland: true,
    pawnPos: { x: 414, y: 498 },
    labelOffset: { dx: 0, dy: 36 },
    landNeighbors: ['matara', 'qohaito', 'adulis', 'kubar', 'aksum'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_JMYQ_JMAkY),
      rev(E_JQYA_JMYQ),
      E_JQYA_JYKA,
      E_JYKA_JYAkK,
      E_JYAkK_JMAkY,
    ]),
  },
  aksum: {
    id: 'aksum',
    name: 'Aksum',
    region: 'Highlands & Core',
    terrain: 'Lush Valley',
    goldYield: 7,
    initialTier: 'Imperial Capital',
    maxFortification: 2,
    isCapital: true,
    isHighland: true,
    pawnPos: { x: 274, y: 504 },
    labelOffset: { dx: 0, dy: 42 },
    landNeighbors: ['atbara', 'matara', 'yeha', 'kubar', 'agaw'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_JAAkM_JAAkAg),
      rev(E_JMAkY_JAAkM),
      rev(E_JYAkK_JMAkY),
      E_JYAkK_JAkAgK,
      E_JAkAgK_JAAkAg,
    ]),
  },
  agaw: {
    id: 'agaw',
    name: 'Agaw',
    region: 'Highlands & Core',
    terrain: 'Highland Cliff',
    goldYield: 3,
    initialTier: 'Frontier',
    maxFortification: 0,
    isHighland: true,
    pawnPos: { x: 158, y: 654 },
    labelOffset: { dx: 0, dy: 44 },
    landNeighbors: ['atbara', 'aksum', 'kubar'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_JAAkAg_W2),
      rev(E_JAkAgK_JAAkAg),
      E_JAkAgK_S1,
      E_S1_BL,
      E_BL_W2,
    ]),
  },
  kubar: {
    id: 'kubar',
    name: 'Kubar',
    region: 'Highlands & Core',
    terrain: 'Lush Valley',
    goldYield: 5,
    initialTier: 'Frontier',
    maxFortification: 0,
    isHighland: true,
    pawnPos: { x: 392, y: 678 },
    labelOffset: { dx: 0, dy: 42 },
    landNeighbors: ['agaw', 'aksum', 'yeha', 'adulis', 'avalites'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_JYAkK_JAkAgK),
      rev(E_JYKA_JYAkK),
      rev(E_JKAAv_JYKA),
      E_JKAAv_S2,
      E_S2_S1,
      rev(E_JAkAgK_S1),
    ]),
  },
  adulis: {
    id: 'adulis',
    name: 'Adulis',
    region: 'Red Sea Coast & Islands',
    terrain: 'Main Port City',
    goldYield: 7,
    initialTier: 'Home Core',
    maxFortification: 2,
    isPort: true,
    pawnPos: { x: 562, y: 548 },
    labelOffset: { dx: -8, dy: 42 },
    landNeighbors: ['qohaito', 'yeha', 'kubar', 'avalites'],
    seaNeighbors: ['massawa', 'dahlak', 'muza', 'avalites'],
    harbor: { x: 640, y: 536, angle: -0.25 },
    polygon: stitchEdges([
      rev(E_CQA_JQYA),
      E_CQA_CAA,
      E_CAA_JKAAv,
      E_JKAAv_JYKA,
      rev(E_JQYA_JYKA),
    ]),
  },
  avalites: {
    id: 'avalites',
    name: 'Avalites',
    region: 'Red Sea Coast & Islands',
    terrain: 'Port City',
    goldYield: 5,
    initialTier: 'Frontier',
    maxFortification: 0,
    isPort: true,
    pawnPos: { x: 638, y: 716 },
    labelOffset: { dx: -10, dy: 38 },
    landNeighbors: ['kubar', 'adulis'],
    seaNeighbors: ['adulis', 'muza', 'aden'],
    harbor: { x: 726, y: 670, angle: -0.75 },
    polygon: stitchEdges([
      rev(E_CAA_JKAAv),
      E_CAA_CBAB,
      E_CBAB_S3,
      E_S3_S2,
      rev(E_JKAAv_S2),
    ]),
  },
  dahlak: {
    id: 'dahlak',
    name: 'Dahlak Islands',
    region: 'Red Sea Coast & Islands',
    terrain: 'Island Port',
    goldYield: 4,
    initialTier: 'Frontier',
    maxFortification: 0,
    isIsland: true,
    isPort: true,
    pawnPos: { x: 712, y: 374 },
    labelOffset: { dx: 0, dy: 48 },
    landNeighbors: [],
    seaNeighbors: ['massawa', 'adulis', 'muza'],
    harbor: { x: 676, y: 382, angle: 2.9 },
    polygon: [
      [680, 355],
      [708, 344],
      [738, 354],
      [744, 378],
      [726, 398],
      [696, 404],
      [676, 386],
    ],
    islets: [
      [
        [664, 336],
        [679, 329],
        [684, 341],
        [669, 347],
      ],
      [
        [746, 329],
        [763, 333],
        [758, 349],
        [742, 344],
      ],
      [
        [734, 412],
        [750, 415],
        [744, 428],
        [727, 424],
      ],
    ],
  },
  najran: {
    id: 'najran',
    name: 'Najran',
    region: 'Himyar & Arabia',
    terrain: 'Desert Oasis',
    goldYield: 4,
    initialTier: 'Frontier',
    maxFortification: 0,
    pawnPos: { x: 1085, y: 160 },
    labelOffset: { dx: 0, dy: 42 },
    landNeighbors: ['sanaa', 'zafar'],
    seaNeighbors: [],
    polygon: stitchEdges([E_ANW_TR, E_TR_E1, E_E1_AJNSZ, E_AJNSZ_ACNS, rev(E_ANW_ACNS)]),
  },
  sanaa: {
    id: 'sanaa',
    name: "Sana'a",
    region: 'Himyar & Arabia',
    terrain: 'Desert Oasis',
    goldYield: 5,
    initialTier: 'Frontier',
    maxFortification: 2,
    pawnPos: { x: 966, y: 344 },
    labelOffset: { dx: 0, dy: 42 },
    landNeighbors: ['najran', 'zafar', 'muza'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_AJNSZ_ACNS),
      E_AJNSZ_AJSMZ,
      E_AJSMZ_ACSM,
      rev(E_ACNS_ACSM),
    ]),
  },
  zafar: {
    id: 'zafar',
    name: 'Zafar',
    region: 'Himyar & Arabia',
    terrain: 'Highland Cliff',
    goldYield: 6,
    initialTier: 'Home Core',
    maxFortification: 2,
    isHighland: true,
    pawnPos: { x: 1208, y: 416 },
    labelOffset: { dx: 0, dy: 42 },
    landNeighbors: ['najran', 'sanaa', 'muza', 'aden'],
    seaNeighbors: [],
    polygon: stitchEdges([
      rev(E_E1_AJNSZ),
      E_E1_E2,
      rev(E_AJMZA_E2),
      rev(E_AJSMZ_AJMZA),
      rev(E_AJNSZ_AJSMZ),
    ]),
  },
  muza: {
    id: 'muza',
    name: 'Muza',
    region: 'Himyar & Arabia',
    terrain: 'Port City',
    goldYield: 6,
    initialTier: 'Frontier',
    maxFortification: 0,
    isPort: true,
    pawnPos: { x: 974, y: 522 },
    labelOffset: { dx: 4, dy: 40 },
    landNeighbors: ['sanaa', 'zafar', 'aden'],
    seaNeighbors: ['dahlak', 'adulis', 'avalites'],
    harbor: { x: 892, y: 518, angle: 2.95 },
    polygon: stitchEdges([
      rev(E_AJSMZ_ACSM),
      E_AJSMZ_AJMZA,
      E_AJMZA_ACMA,
      rev(E_ACSM_ACMA),
    ]),
  },
  aden: {
    id: 'aden',
    name: 'Aden',
    region: 'Himyar & Arabia',
    terrain: 'Port City',
    goldYield: 7,
    initialTier: 'Frontier',
    maxFortification: 0,
    isPort: true,
    pawnPos: { x: 1138, y: 632 },
    labelOffset: { dx: 0, dy: 34 },
    landNeighbors: ['muza', 'zafar'],
    seaNeighbors: ['avalites'],
    harbor: { x: 1142, y: 674, angle: 1.5 },
    polygon: stitchEdges([
      rev(E_AJMZA_ACMA),
      E_AJMZA_E2,
      E_E2_ASE,
      rev(E_ACAD1_ASE),
      rev(E_ACMA_ACAD1),
    ]),
  },
};

export const PROVINCE_LIST: ProvinceDef[] = Object.values(PROVINCES);

export interface SeaRoute {
  from: ProvinceId;
  to: ProvinceId;
  ctrlX: number;
  ctrlY: number;
}

export const SEA_ROUTES: SeaRoute[] = [
  { from: 'massawa', to: 'dahlak', ctrlX: 628, ctrlY: 318 },
  { from: 'massawa', to: 'adulis', ctrlX: 632, ctrlY: 416 },
  { from: 'adulis', to: 'dahlak', ctrlX: 652, ctrlY: 452 },
  { from: 'dahlak', to: 'muza', ctrlX: 816, ctrlY: 420 },
  { from: 'adulis', to: 'muza', ctrlX: 774, ctrlY: 545 },
  { from: 'adulis', to: 'avalites', ctrlX: 726, ctrlY: 586 },
  { from: 'avalites', to: 'muza', ctrlX: 842, ctrlY: 618 },
  { from: 'avalites', to: 'aden', ctrlX: 936, ctrlY: 718 },
];

export function createInitialProvinceStates(): Record<ProvinceId, ProvinceRuntimeState> {
  const states = {} as Record<ProvinceId, ProvinceRuntimeState>;
  for (const prov of PROVINCE_LIST) {
    states[prov.id] = {
      owner: prov.id === 'aksum' ? 'royal_guard' : null,
      tier: prov.initialTier,
      blocs: { nobles: null, merchants: null, clergy: null },
      fortification: prov.maxFortification,
      besiegedBy: null,
      sanctionedAgainst: false,
      hasStela: prov.id === 'aksum',
      stelaBuildTurnsLeft: 0,
      bribedMoralePenalty: false,
      revealedTurnsLeft: 0,
    };
  }
  for (const mId of MINISTER_ORDER) {
    const startId = MINISTERS[mId].startProvince;
    states[startId].owner = mId;
    states[startId].tier = 'Home Core';
    states[startId].blocs = { nobles: mId, merchants: mId, clergy: mId };
  }
  return states;
}

export function pointInPolygon(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findProvinceAt(x: number, y: number): ProvinceDef | null {
  for (const prov of PROVINCE_LIST) {
    if (pointInPolygon(x, y, prov.polygon)) {
      return prov;
    }
    if (prov.islets) {
      for (const islet of prov.islets) {
        if (pointInPolygon(x, y, islet)) {
          return prov;
        }
      }
    }
  }
  return null;
}

export interface ReachableInfo {
  provinceId: ProvinceId;
  isSeaCrossing: boolean;
  seaCost: number;
  steps: number;
  viaProvinceId?: ProvinceId;
}

export function getReachableDestinations(
  originId: ProvinceId,
  isRasOfHighlands: boolean,
  isRedSeaAdmiral: boolean,
  currentGold: number,
  seaEmbargoActive: boolean,
  monsoonFloodsActive: boolean,
  forcedMarchActive = false
): Map<ProvinceId, ReachableInfo> {
  const origin = PROVINCES[originId];
  const map = new Map<ProvinceId, ReachableInfo>();

  for (const nId of origin.landNeighbors) {
    map.set(nId, {
      provinceId: nId,
      isSeaCrossing: false,
      seaCost: 0,
      steps: 1,
    });
  }

  // Ras of the Highlands +1 Land Movement step OR Forced Desert March (+1 step)
  const canMoveTwoLand = (isRasOfHighlands && !monsoonFloodsActive) || forcedMarchActive;
  if (canMoveTwoLand) {
    for (const firstId of origin.landNeighbors) {
      const mid = PROVINCES[firstId];
      for (const secondId of mid.landNeighbors) {
        if (secondId !== originId && !map.has(secondId)) {
          map.set(secondId, {
            provinceId: secondId,
            isSeaCrossing: false,
            seaCost: 0,
            steps: 2,
            viaProvinceId: firstId,
          });
        }
      }
    }
  }

  if (!seaEmbargoActive) {
    const seaToll = isRedSeaAdmiral ? 0 : 2;
    if (currentGold >= seaToll) {
      for (const sId of origin.seaNeighbors) {
        if (!map.has(sId)) {
          map.set(sId, {
            provinceId: sId,
            isSeaCrossing: true,
            seaCost: seaToll,
            steps: 1,
          });
        }
      }
    }
  }

  return map;
}

export function computeSupplyDistances(
  ministerId: MinisterId,
  provinceStates: Record<ProvinceId, ProvinceRuntimeState>
): Record<ProvinceId, number> {
  const dist = {} as Record<ProvinceId, number>;
  const queue: ProvinceId[] = [];

  for (const prov of PROVINCE_LIST) {
    const st = provinceStates[prov.id];
    const isSupplySource =
      st.owner === ministerId &&
      (st.tier === 'Home Core' ||
        st.tier === 'Core' ||
        st.tier === 'Imperial Capital' ||
        Boolean(prov.isPort));
    if (isSupplySource) {
      dist[prov.id] = 0;
      queue.push(prov.id);
    } else {
      dist[prov.id] = 99;
    }
  }

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const d = dist[curr];
    const def = PROVINCES[curr];
    const neighbors = [...def.landNeighbors, ...def.seaNeighbors];
    for (const nId of neighbors) {
      if (dist[nId] > d + 1) {
        dist[nId] = d + 1;
        queue.push(nId);
      }
    }
  }

  return dist;
}

export function isAdjacentToPlayerTerritory(
  targetId: ProvinceId,
  playerMinisterId: MinisterId,
  provinceStates: Record<ProvinceId, ProvinceRuntimeState>,
  playerArmyProvinceId?: ProvinceId
): boolean {
  const targetState = provinceStates[targetId];
  if (targetState.owner === playerMinisterId) return true;
  if (targetState.revealedTurnsLeft > 0) return true;
  if (playerArmyProvinceId === targetId) return true;

  const def = PROVINCES[targetId];
  const neighbors = [...def.landNeighbors, ...def.seaNeighbors];
  if (playerArmyProvinceId && neighbors.includes(playerArmyProvinceId)) {
    return true;
  }
  return neighbors.some((nId) => provinceStates[nId].owner === playerMinisterId);
}

export function findNextStepToward(from: ProvinceId, target: ProvinceId): ProvinceId | null {
  if (from === target) return null;
  const visited = new Set<ProvinceId>([from]);
  const queue: Array<{ id: ProvinceId; firstStep: ProvinceId }> = [];

  const startDef = PROVINCES[from];
  for (const n of [...startDef.landNeighbors, ...startDef.seaNeighbors]) {
    if (n === target) return n;
    visited.add(n);
    queue.push({ id: n, firstStep: n });
  }

  let idx = 0;
  while (idx < queue.length) {
    const curr = queue[idx++];
    const def = PROVINCES[curr.id];
    for (const n of [...def.landNeighbors, ...def.seaNeighbors]) {
      if (visited.has(n)) continue;
      if (n === target) return curr.firstStep;
      visited.add(n);
      queue.push({ id: n, firstStep: curr.firstStep });
    }
  }
  return null;
}
