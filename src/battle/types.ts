export type FactionSide = 'attacker' | 'defender';
export type Difficulty = 'cadet' | 'commander' | 'marshal';

export type AksumTerrainId =
  | 'highland_cliff'
  | 'port_city'
  | 'desert_oasis'
  | 'lush_valley';

export type AksumSeasonId =
  | 'dry_season'
  | 'monsoon_rains'
  | 'trade_winds';

export type AksumFactionColorId = 'lapis' | 'carmine' | 'jade' | 'ochre';

export interface AksumFactionColorSpec {
  id: AksumFactionColorId;
  label: string;
  hex: string;
  trimHex: string;
  lightHex: string;
}

export const AKSUM_FACTION_COLORS: Record<AksumFactionColorId, AksumFactionColorSpec> = {
  lapis: {
    id: 'lapis',
    label: 'Lapis',
    hex: '#2B5B84',
    trimHex: '#E5C16C',
    lightHex: '#7CC0F5',
  },
  carmine: {
    id: 'carmine',
    label: 'Carmine',
    hex: '#9E332E',
    trimHex: '#E8B87D',
    lightHex: '#F29A94',
  },
  jade: {
    id: 'jade',
    label: 'Jade',
    hex: '#2E6B4E',
    trimHex: '#E5C16C',
    lightHex: '#74D3A5',
  },
  ochre: {
    id: 'ochre',
    label: 'Ochre',
    hex: '#B88A2E',
    trimHex: '#FFF1C7',
    lightHex: '#F3D27A',
  },
};

export const AKSUM_MODIFIER_OPTIONS = [
  'Bribed Gatekeeper',
  'Sabotaged Granaries',
  'Fatigued',
] as const;

export type AksumModifierName = (typeof AKSUM_MODIFIER_OPTIONS)[number];

export type UnitType =
  | 'highland_spearmen'
  | 'war_elephants'
  | 'red_sea_marines'
  | 'camel_scouts'
  | 'sabaean_archers'
  | 'siege_engineers';

export const ALL_UNIT_TYPES: UnitType[] = [
  'highland_spearmen',
  'war_elephants',
  'red_sea_marines',
  'camel_scouts',
  'sabaean_archers',
  'siege_engineers',
];

export type TacticalStance =
  | 'fire_at_will'
  | 'hold_position'
  | 'charge'
  | 'last_stand'
  | 'retreat';

export type ScreenState = 'menu' | 'skirmish_setup' | 'playing' | 'battle_result';

export interface Vec2 {
  x: number;
  y: number;
}

export interface HillFeature {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  elevation: number; // 1 or 2
}

export interface WoodFeature {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  trees: Array<{ dx: number; dy: number; r: number; shade: number }>;
}

export interface SwampFeature {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
}

export interface CliffFeature {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
}

export interface OasisPoolFeature {
  x: number;
  y: number;
  rx: number;
  ry: number;
  palms: Array<{ dx: number; dy: number; r: number }>;
}

export interface TownFeature {
  x: number;
  y: number;
  rx: number;
  ry: number;
  name: string;
  buildings: Array<{ dx: number; dy: number; w: number; h: number; angle: number }>;
  stelae: Array<{ dx: number; dy: number; h: number }>;
}

export interface BridgeFeature {
  id: string;
  x: number;
  y: number;
  width: number;
  length: number;
  hp: number;
  maxHp: number;
}

export interface FordFeature {
  x: number;
  y: number;
  width: number;
  length: number;
}

export interface StoneWallFeature {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  hp: number;
  maxHp: number;
  isGate?: boolean;
}

export interface SeaShoreFeature {
  points: Vec2[]; // polygon defining deep Red Sea harbor water
  shallowPoints: Vec2[]; // shallow coastal wading edge for Red Sea Marines
}

export interface Barricade {
  id: string;
  faction: FactionSide;
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
}

export interface BattleMap {
  id: AksumTerrainId;
  name: string;
  subtitle: string;
  fortificationLevel: number;
  hills: HillFeature[];
  woods: WoodFeature[];
  swamps: SwampFeature[];
  cliffs: CliffFeature[];
  oasisPools: OasisPoolFeature[];
  towns: TownFeature[];
  roads: Vec2[][];
  river: { points: Vec2[]; width: number } | null;
  seaShore: SeaShoreFeature | null;
  bridges: BridgeFeature[];
  fords: FordFeature[];
  walls: StoneWallFeature[];
}

export interface Unit {
  id: string;
  name: string;
  faction: FactionSide;
  type: UnitType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  targetFacing: number;
  hp: number;
  maxHp: number;
  morale: number;
  maxMorale: number;
  stamina: number;
  maxStamina: number;
  stance: TacticalStance;
  moveTarget: Vec2 | null;
  waypointQueue: Vec2[];
  attackTargetId: string | null;
  inRigidLine: boolean;
  braced: boolean;
  opportunityPauseTimer: number;
  forcedMarchTimer: number;
  lastStandTimer: number;
  routing: boolean;
  setupTimer: number;
  chargeMomentum: number; // 0..1
  sapperCooldown: number;
  fireCooldown: number;
  meleeCooldown: number;
  inMelee: boolean;
  inPhalanxSupport: boolean;
  disruptedTimer: number;
  retreatRippleSent: boolean;
  recentShooters: Array<{ id: string; angle: number; time: number }>;
  tookFireRecently: number;
  flankedWarningTimer: number;
  lastCalloutTime: number;
  kills: number;
  xp: number;
  veterancy: 0 | 1 | 2 | 3;
}

export type BattleEventKind = 'flanked' | 'elephant_panic' | 'unit_rout';

export interface BattleEvent {
  kind: BattleEventKind;
  label: string;
  x: number;
  y: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dust' | 'splash' | 'aura' | 'debris' | 'shockwave' | 'spark';
}

export interface Crater {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

export interface Projectile {
  sx: number;
  sy: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  progress: number;
  duration: number;
  kind: 'arrow' | 'javelin' | 'boulder';
  faction: FactionSide;
  splashRadius: number;
  dmg: number;
  moraleDmg: number;
  attackerId: string;
  windDriftY?: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface BattleHighlight {
  id: string;
  clock: number;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  color: string;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export interface TerrainHoverInfo {
  label: string;
  modifiers: string;
  tone: 'neutral' | 'cover' | 'hazard' | 'elevation' | 'road';
}

export interface UnitSpec {
  label: string;
  shortLabel: string;
  badge: string;
  symbol: string;
  category: 'Infantry' | 'Cavalry' | 'Siege';
  cost: number;
  maxHp: number;
  maxMorale: number;
  speed: number;
  turnRate: number;
  range: number;
  arcHalf: number;
  reload: number;
  rangedDmg: number;
  rangedMorale: number;
  meleeDmg: number;
  meleeMorale: number;
  halfDepth: number;
  halfWidth: number;
  soldierCount: number;
  strengths: string;
  weaknesses: string;
}

export interface FactionArmyMeta {
  name: string;
  colorId: AksumFactionColorId;
  colorHex: string;
  trimHex: string;
  lightHex: string;
}

export interface AksumBattleImportPacket {
  schema: 'aksum_battle_v1';
  province: string;
  terrain: AksumTerrainId;
  season: AksumSeasonId;
  fortification_level: number;
  modifiers: string[];
  attacker: {
    name: string;
    color: AksumFactionColorId;
    units: Record<UnitType, number>;
  };
  defender: {
    name: string;
    color: AksumFactionColorId;
    units: Record<UnitType, number>;
  };
}

export interface AksumBattleResultPacket {
  schema: 'aksum_result_v1';
  province: string;
  winner: FactionSide;
  surviving_units: Record<UnitType, number>;
  trophy_earned: boolean;
}

export const WORLD_W = 1400;
export const WORLD_H = 820;
export const ABILITY_COOLDOWN = 40;
export const RALLY_ABILITY_RADIUS = 290;
export const BARRAGE_RADIUS = 92;
export const ELEPHANT_SHOCKWAVE_RADIUS = 115;
export const XP_THRESHOLDS: readonly [number, number, number] = [200, 500, 920];

export const TERRAIN_INFO: Record<
  AksumTerrainId,
  { label: string; shortLabel: string; summary: string }
> = {
  highland_cliff: {
    label: 'Highland Cliff',
    shortLabel: 'Highland Cliff',
    summary: 'Steep terraced basalt ridge on the defender flank (+25% range & uphill melee bonus).',
  },
  port_city: {
    label: 'Port City',
    shortLabel: 'Port City',
    summary: 'Deep lapis-teal Red Sea shoreline with harbor walls & gate if fortified.',
  },
  desert_oasis: {
    label: 'Desert Oasis',
    shortLabel: 'Desert Oasis',
    summary: 'Golden sand dunes & central oasis; foot stamina drains 25% faster away from water.',
  },
  lush_valley: {
    label: 'Lush Valley',
    shortLabel: 'Lush Valley',
    summary: 'Emerald grass hills, shallow Tekeze river crossing, and acacia grove cover.',
  },
};

export const SEASON_INFO: Record<
  AksumSeasonId,
  { label: string; shortLabel: string; summary: string }
> = {
  dry_season: {
    label: 'Dry Season',
    shortLabel: 'Dry Season',
    summary: 'Bright warm sunlight with standard march speed, traction, and bow range.',
  },
  monsoon_rains: {
    label: 'Monsoon Rains',
    shortLabel: 'Monsoon (-20% Bow)',
    summary: 'Overcast storm, -20% archer range, and mud slowing heavy units (Marines immune).',
  },
  trade_winds: {
    label: 'Trade Winds',
    shortLabel: 'Trade Winds',
    summary: 'Gusting dust trails and directional eastbound wind nudging arrow trajectories.',
  },
};

export const UNIT_SPECS: Record<UnitType, UnitSpec> = {
  highland_spearmen: {
    label: 'Highland Sarissa Spearmen',
    shortLabel: 'Sarissa Spearmen',
    badge: 'SPE',
    symbol: '∏',
    category: 'Infantry',
    cost: 150,
    maxHp: 860,
    maxMorale: 110,
    speed: 48,
    turnRate: 1.48,
    range: 42,
    arcHalf: (46 * Math.PI) / 180,
    reload: 1.2,
    rangedDmg: 0,
    rangedMorale: 0,
    meleeDmg: 31,
    meleeMorale: 15,
    halfDepth: 11,
    halfWidth: 26,
    soldierCount: 24,
    strengths: 'High frontal shield armor & reflects 45% frontal Elephant/Camel charge damage',
    weaknesses: 'Slow wheeling speed · Takes +50% flank/rear damage · Slowed by Monsoon mud',
  },
  war_elephants: {
    label: 'Aksumite War Elephants',
    shortLabel: 'War Elephants',
    badge: 'ELE',
    symbol: '♛',
    category: 'Cavalry',
    cost: 320,
    maxHp: 1220,
    maxMorale: 125,
    speed: 62,
    turnRate: 1.38,
    range: 135,
    arcHalf: (58 * Math.PI) / 180,
    reload: 2.05,
    rangedDmg: 14,
    rangedMorale: 7,
    meleeDmg: 66,
    meleeMorale: 36,
    halfDepth: 16,
    halfWidth: 22,
    soldierCount: 4,
    strengths: 'Massive HP & charge shock · Triggers Morale Shockwave panicking nearby foot units',
    weaknesses: 'Takes +45% damage from Sabaean Archers · Slowed by Monsoon mud & steep ridges',
  },
  red_sea_marines: {
    label: 'Red Sea Marines',
    shortLabel: 'Red Sea Marines',
    badge: 'MAR',
    symbol: '☽',
    category: 'Infantry',
    cost: 175,
    maxHp: 620,
    maxMorale: 98,
    speed: 84,
    turnRate: 3.1,
    range: 95,
    arcHalf: (56 * Math.PI) / 180,
    reload: 1.6,
    rangedDmg: 15,
    rangedMorale: 8,
    meleeDmg: 37,
    meleeMorale: 20,
    halfDepth: 10,
    halfWidth: 22,
    soldierCount: 16,
    strengths: 'Ignores river, mud & hill penalties · Wades Red Sea shallows · +35% flank damage',
    weaknesses: 'Lower armor than Highland Spearmen in head-on phalanx clashes',
  },
  camel_scouts: {
    label: 'Kushite Camel Scouts',
    shortLabel: 'Camel Scouts',
    badge: 'CAM',
    symbol: '◆',
    category: 'Cavalry',
    cost: 190,
    maxHp: 480,
    maxMorale: 92,
    speed: 136,
    turnRate: 3.05,
    range: 120,
    arcHalf: (56 * Math.PI) / 180,
    reload: 1.55,
    rangedDmg: 16,
    rangedMorale: 8,
    meleeDmg: 34,
    meleeMorale: 19,
    halfDepth: 12.5,
    halfWidth: 23,
    soldierCount: 12,
    strengths: 'Fastest unit on map · Zero desert fatigue · +75% damage vs routed/retreating foes',
    weaknesses: 'Stalls on braced Sarissa Spearmen front & deep Monsoon marshes',
  },
  sabaean_archers: {
    label: 'Sabaean Composite Archers',
    shortLabel: 'Sabaean Archers',
    badge: 'ARC',
    symbol: '➳',
    category: 'Infantry',
    cost: 165,
    maxHp: 410,
    maxMorale: 85,
    speed: 66,
    turnRate: 2.75,
    range: 315,
    arcHalf: (54 * Math.PI) / 180,
    reload: 1.38,
    rangedDmg: 27,
    rangedMorale: 12,
    meleeDmg: 8,
    meleeMorale: 4,
    halfDepth: 8.5,
    halfWidth: 26,
    soldierCount: 20,
    strengths: 'Long-range armor-piercing volleys · +45% damage vs War Elephants',
    weaknesses: 'Very fragile in close melee · -20% range during Monsoon Rains',
  },
  siege_engineers: {
    label: 'Aksumite Onager & Stelae Sappers',
    shortLabel: 'Onager & Sappers',
    badge: 'SIE',
    symbol: '⌖',
    category: 'Siege',
    cost: 260,
    maxHp: 340,
    maxMorale: 85,
    speed: 34,
    turnRate: 1.32,
    range: 495,
    arcHalf: (40 * Math.PI) / 180,
    reload: 3.35,
    rangedDmg: 50,
    rangedMorale: 26,
    meleeDmg: 12,
    meleeMorale: 6,
    halfDepth: 14,
    halfWidth: 16,
    soldierCount: 3,
    strengths: 'Shatters stone city walls & gates (2.8x dmg) · Disrupts packed infantry blocks',
    weaknesses: 'Requires 1.3s setup to fire · Slowed in mud · Vulnerable if flanked',
  },
};
