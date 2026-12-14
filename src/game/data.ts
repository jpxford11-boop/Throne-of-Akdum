export type MinisterId =
  | 'mint_master'
  | 'ras_highlands'
  | 'keeper_stelae'
  | 'red_sea_admiral';

export type PawnKey = MinisterId | 'royal_guard';

export type TerrainType =
  | 'Lush Valley'
  | 'Highland Cliff'
  | 'Desert Oasis'
  | 'Main Port City'
  | 'Port City'
  | 'Island Port';

export type TerritoryTier = 'Imperial Capital' | 'Home Core' | 'Core' | 'Frontier';

export type BlocType = 'nobles' | 'merchants' | 'clergy';

export type ProvinceId =
  | 'meroe'
  | 'taka'
  | 'atbara'
  | 'massawa'
  | 'matara'
  | 'qohaito'
  | 'yeha'
  | 'aksum'
  | 'agaw'
  | 'kubar'
  | 'adulis'
  | 'avalites'
  | 'dahlak'
  | 'najran'
  | 'sanaa'
  | 'zafar'
  | 'muza'
  | 'aden';

export type PawnIconType = 'spears' | 'elephant' | 'obelisk' | 'galley' | 'crown';

export type UnitType =
  | 'highland_spearmen'
  | 'war_elephants'
  | 'red_sea_marines'
  | 'camel_scouts'
  | 'sabaean_archers'
  | 'siege_engineers';

export type ArmyRoster = Record<UnitType, number>;

export interface UnitDef {
  id: UnitType;
  name: string;
  costGold: number;
  countPerRecruit: number;
  role: string;
}

export interface MinisterDef {
  id: MinisterId;
  name: string;
  shortTitle: string;
  factionColorName: string;
  colorPrimary: string;
  colorDark: string;
  colorBorder: string;
  bonusLabel: string;
  bonusDetail: string;
  icon: PawnIconType;
  startProvince: ProvinceId;
  startingRoster: ArmyRoster;
  hasElephants: boolean;
}

export interface ProvinceDef {
  id: ProvinceId;
  name: string;
  region: 'Highlands & Core' | 'Kush & West' | 'Red Sea Coast & Islands' | 'Himyar & Arabia';
  terrain: TerrainType;
  goldYield: number;
  initialTier: TerritoryTier;
  maxFortification: number;
  isCapital?: boolean;
  isIsland?: boolean;
  isPort?: boolean;
  isHighland?: boolean;
  isOasis?: boolean;
  labelOffset?: { dx: number; dy: number };
  pawnPos: { x: number; y: number };
  landNeighbors: ProvinceId[];
  seaNeighbors: ProvinceId[];
  polygon: Array<[number, number]>;
  islets?: Array<Array<[number, number]>>;
  harbor?: { x: number; y: number; angle: number };
}

export interface ProvinceRuntimeState {
  owner: MinisterId | 'royal_guard' | null;
  tier: TerritoryTier;
  blocs: Record<BlocType, MinisterId | null>;
  fortification: number;
  besiegedBy: MinisterId | null;
  sanctionedAgainst: boolean;
  hasStela: boolean;
  stelaBuildTurnsLeft: number;
  bribedMoralePenalty: boolean;
  revealedTurnsLeft: number;
}

export type SeasonName = 'Dry Season' | 'Monsoon Rains' | 'Trade Winds';

export interface ActInfo {
  act: 1 | 2 | 3;
  roman: 'Act I' | 'Act II' | 'Act III';
  title: string;
  subtitle: string;
}

export interface ArmyState {
  id: PawnKey;
  ministerId: MinisterId | null;
  provinceId: ProvinceId;
  troops: number;
  roster: ArmyRoster;
}

export type DecreeId =
  | 'RED_SEA_EMBARGO'
  | 'MONUMENT_MANIA'
  | 'ROYAL_PARANOIA'
  | 'ELEPHANT_TAX'
  | 'MONSOON_FLOODS'
  | 'CALL_TO_CRUSADE'
  | 'NEGUS_WHIM'
  | 'GRAIN_SHORTAGE'
  | 'MERCHANT_JUBILEE'
  | 'ROYAL_INSPECTION';

export interface DecreeDef {
  id: DecreeId;
  title: string;
  flavor: string;
  effectText: string;
}

export type CourtCardType =
  | 'BRIBE_GATEKEEPER'
  | 'DEBASE_COINAGE'
  | 'PLAUSIBLE_DENIABILITY'
  | 'SOW_DISSENT'
  | 'FORCED_DESERT_MARCH'
  | 'SABAEAN_MERCENARIES'
  | 'SPY_NETWORK'
  | 'RELIC_CROWN_EZANA'
  | 'RELIC_WAR_HORN';

export interface CourtCardInstance {
  uid: string;
  type: CourtCardType;
  title: string;
  costGold: number;
  isRelic?: boolean;
  requiresTarget: 'enemy_walled' | 'enemy_frontier' | 'any_province' | 'none';
  summary: string;
  tradeoff: string;
}

export type FavorActionType = 'STELA' | 'TRIBUTE' | 'SPOILS' | 'OBSESSION';

export interface NegusObsessionDef {
  id: string;
  title: string;
  description: string;
  rewardFavor: number;
}

export interface ChronicleEntry {
  id: string;
  month: number;
  text: string;
  tone: 'info' | 'war' | 'favor' | 'warning';
}

export interface ClashState {
  provinceId: ProvinceId;
  originProvinceId: ProvinceId;
  attackerId: MinisterId;
  defenderId: PawnKey;
  seaTollPaid: number;
  wasIllegalCoreAttack: boolean;
  isImmediateAssault: boolean;
  withoutGeneral: boolean;
  defenderMoralePenaltyPct: number;
  attackerMoraleBonusPct: number;
  activeModifiers: string[];
  attackerModifiers?: string[];
  defenderModifiers?: string[];
  lastBattleWinnerTrophyId?: MinisterId | null;
}

export interface BattleResolutionResult {
  winner: 'attacker' | 'defender';
  attackerUnits?: Partial<ArmyRoster>;
  defenderUnits?: Partial<ArmyRoster>;
  fromLinesOfBattle?: boolean;
}

export type VictoryReason =
  | 'IMPERIAL_FAVOR'
  | 'TOTAL_CONQUEST'
  | 'RED_SEA_MONOPOLY'
  | 'REGENCY_SCORE';

export const MAP_WIDTH = 1400;
export const MAP_HEIGHT = 860;
export const SEA_CROSSING_COST = 2;
export const WRIT_COST = 80;
export const RECRUIT_COST = 15;
export const SWAY_BLOC_COST = 20;
export const STELA_BASE_COST = 120;
export const TRIBUTE_BASE_COST = 100;
export const TRIBUTE_ESCALATION = 30;
export const TRAITOR_FAVOR_PENALTY = 30;
export const MAX_MONTHS = 18;
export const MAX_HAND_SIZE = 5;

export const PORT_PROVINCES: ProvinceId[] = [
  'adulis',
  'massawa',
  'dahlak',
  'avalites',
  'muza',
  'aden',
];

export const BLOC_LIST: Array<{ key: BlocType; label: string }> = [
  { key: 'nobles', label: 'Nobles' },
  { key: 'merchants', label: 'Merchants' },
  { key: 'clergy', label: 'Clergy' },
];

export const UNIT_DEFS: Record<UnitType, UnitDef> = {
  highland_spearmen: {
    id: 'highland_spearmen',
    name: 'Highland Spearmen',
    costGold: 15,
    countPerRecruit: 2,
    role: 'Line infantry holding mountain passes',
  },
  war_elephants: {
    id: 'war_elephants',
    name: 'War Elephants',
    costGold: 32,
    countPerRecruit: 1,
    role: 'Armored shock beasts that break shields',
  },
  red_sea_marines: {
    id: 'red_sea_marines',
    name: 'Red Sea Marines',
    costGold: 22,
    countPerRecruit: 2,
    role: 'Amphibious galley raiders',
  },
  camel_scouts: {
    id: 'camel_scouts',
    name: 'Camel Scouts',
    costGold: 18,
    countPerRecruit: 2,
    role: 'Desert outriders and skirmishers',
  },
  sabaean_archers: {
    id: 'sabaean_archers',
    name: 'Sabaean Archers',
    costGold: 20,
    countPerRecruit: 2,
    role: 'Arabian composite bowmen',
  },
  siege_engineers: {
    id: 'siege_engineers',
    name: 'Siege Engineers',
    costGold: 28,
    countPerRecruit: 1,
    role: 'Battering rams & sappers for walled cities',
  },
};

export const UNIT_ORDER: UnitType[] = [
  'highland_spearmen',
  'war_elephants',
  'red_sea_marines',
  'camel_scouts',
  'sabaean_archers',
  'siege_engineers',
];

export function sumRosterTroops(roster: ArmyRoster): number {
  return (
    roster.highland_spearmen +
    roster.war_elephants +
    roster.red_sea_marines +
    roster.camel_scouts +
    roster.sabaean_archers +
    roster.siege_engineers
  );
}

export const MINISTERS: Record<MinisterId, MinisterDef> = {
  mint_master: {
    id: 'mint_master',
    name: 'The Mint-Master of Adulis',
    shortTitle: 'Mint-Master',
    factionColorName: 'Royal Lapis',
    colorPrimary: '#1E5698',
    colorDark: '#0D294D',
    colorBorder: '#60A5FA',
    bonusLabel: '+30% Gold Coin Income',
    bonusDetail: 'Royal minting charters amplify gold collected from every controlled province.',
    icon: 'spears',
    startProvince: 'adulis',
    startingRoster: {
      highland_spearmen: 5,
      war_elephants: 0,
      red_sea_marines: 4,
      camel_scouts: 0,
      sabaean_archers: 2,
      siege_engineers: 0,
    },
    hasElephants: false,
  },
  ras_highlands: {
    id: 'ras_highlands',
    name: 'The Ras of the Highlands',
    shortTitle: 'Highland Ras',
    factionColorName: 'Crimson',
    colorPrimary: '#A6212A',
    colorDark: '#590E14',
    colorBorder: '#F87171',
    bonusLabel: '+1 Land Movement Step',
    bonusDetail: 'War Elephant columns march up to 2 connected land provinces per move.',
    icon: 'elephant',
    startProvince: 'yeha',
    startingRoster: {
      highland_spearmen: 6,
      war_elephants: 3,
      red_sea_marines: 0,
      camel_scouts: 2,
      sabaean_archers: 2,
      siege_engineers: 0,
    },
    hasElephants: true,
  },
  keeper_stelae: {
    id: 'keeper_stelae',
    name: 'The Keeper of the Stelae',
    shortTitle: 'Stelae Keeper',
    factionColorName: 'Emerald',
    colorPrimary: '#197550',
    colorDark: '#0A3B27',
    colorBorder: '#4ADE80',
    bonusLabel: '-50% Granite Obelisk Cost',
    bonusDetail: 'Erecting Granite Stelae costs 60 Gold instead of 120 Gold for rapid Favor.',
    icon: 'obelisk',
    startProvince: 'matara',
    startingRoster: {
      highland_spearmen: 6,
      war_elephants: 0,
      red_sea_marines: 0,
      camel_scouts: 2,
      sabaean_archers: 2,
      siege_engineers: 1,
    },
    hasElephants: false,
  },
  red_sea_admiral: {
    id: 'red_sea_admiral',
    name: 'The Red Sea Admiral',
    shortTitle: 'Sea Admiral',
    factionColorName: 'Imperial Gold',
    colorPrimary: '#C08A1A',
    colorDark: '#694707',
    colorBorder: '#FACC15',
    bonusLabel: '0 Cost Red Sea Crossings',
    bonusDetail: 'Command of royal galleys waives extra movement toll on every Red Sea lane.',
    icon: 'galley',
    startProvince: 'zafar',
    startingRoster: {
      highland_spearmen: 3,
      war_elephants: 0,
      red_sea_marines: 4,
      camel_scouts: 1,
      sabaean_archers: 3,
      siege_engineers: 0,
    },
    hasElephants: false,
  },
};

export const MINISTER_ORDER: MinisterId[] = [
  'mint_master',
  'ras_highlands',
  'keeper_stelae',
  'red_sea_admiral',
];

export const ROYAL_GUARD_META = {
  id: 'royal_guard' as const,
  name: 'Neutral Royal Guard',
  shortTitle: 'Royal Guard',
  colorPrimary: '#635B4E',
  colorDark: '#2D2821',
  colorBorder: '#C9B99A',
  icon: 'crown' as PawnIconType,
  startProvince: 'aksum' as ProvinceId,
  startingRoster: {
    highland_spearmen: 6,
    war_elephants: 2,
    red_sea_marines: 0,
    camel_scouts: 0,
    sabaean_archers: 3,
    siege_engineers: 1,
  } as ArmyRoster,
};

export const DECREES: Record<DecreeId, DecreeDef> = {
  RED_SEA_EMBARGO: {
    id: 'RED_SEA_EMBARGO',
    title: 'Red Sea Embargo',
    flavor: 'The Negus seals every Aksumite harbor against foreign sails.',
    effectText: 'All Red Sea lane crossings are closed for this month.',
  },
  MONUMENT_MANIA: {
    id: 'MONUMENT_MANIA',
    title: 'Monument Mania',
    flavor: 'Carvers are summoned from across the highlands to raise skyward granite.',
    effectText: 'Completing or holding Granite Stelae grants double Favor this month.',
  },
  ROYAL_PARANOIA: {
    id: 'ROYAL_PARANOIA',
    title: 'Royal Paranoia',
    flavor: 'Whispers in the throne room accuse the largest realm of treason.',
    effectText: 'The Minister holding the most provinces immediately loses 15 Favor.',
  },
  ELEPHANT_TAX: {
    id: 'ELEPHANT_TAX',
    title: 'Elephant Tax',
    flavor: 'Royal quartermasters levy a heavy fodder tariff on war beasts.',
    effectText: 'Armies fielding War Elephants pay 20 Gold or lose 1 unit.',
  },
  MONSOON_FLOODS: {
    id: 'MONSOON_FLOODS',
    title: 'Monsoon Floods',
    flavor: 'Torrential rains turn highland passes into mud-choked ravines.',
    effectText: 'All highland land movement is reduced to 1 step this month.',
  },
  CALL_TO_CRUSADE: {
    id: 'CALL_TO_CRUSADE',
    title: 'Call to Crusade',
    flavor: 'Royal trumpets urge border generals to test foreign walls.',
    effectText: 'Winning a battle grants +25 Gold war plunder; Stelae cost +30 Gold this month.',
  },
  NEGUS_WHIM: {
    id: 'NEGUS_WHIM',
    title: "Negus's Whim",
    flavor: 'In sudden lucidity, the monarch scatters favor and coin at court.',
    effectText: 'Treasury gains +25 Gold immediately if your Favor is below 50, else +5 Favor.',
  },
  GRAIN_SHORTAGE: {
    id: 'GRAIN_SHORTAGE',
    title: 'Grain Shortage',
    flavor: 'Locust swarms strip the terraces beyond the walled heartlands.',
    effectText: 'Supply range shrinks to 1 step from a friendly Core or Port this month.',
  },
  MERCHANT_JUBILEE: {
    id: 'MERCHANT_JUBILEE',
    title: 'Merchant Jubilee',
    flavor: 'Indian Ocean spice dhows crowd Adulis and Muza in rare calm.',
    effectText: 'All controlled Red Sea Ports yield +50% Gold Coin income this month.',
  },
  ROYAL_INSPECTION: {
    id: 'ROYAL_INSPECTION',
    title: 'Royal Inspection',
    flavor: 'Imperial heralds tour the Frontiers, easing local allegiance.',
    effectText: 'Sway Local Bloc costs 10 Gold (half price) across all Frontiers this month.',
  },
};

export const DECREE_ORDER: DecreeId[] = [
  'RED_SEA_EMBARGO',
  'MONUMENT_MANIA',
  'ROYAL_PARANOIA',
  'ELEPHANT_TAX',
  'MONSOON_FLOODS',
  'CALL_TO_CRUSADE',
  'NEGUS_WHIM',
  'GRAIN_SHORTAGE',
  'MERCHANT_JUBILEE',
  'ROYAL_INSPECTION',
];

export const COURT_CARD_TEMPLATES: Record<
  CourtCardType,
  Omit<CourtCardInstance, 'uid'>
> = {
  BRIBE_GATEKEEPER: {
    type: 'BRIBE_GATEKEEPER',
    title: 'Bribe the Gatekeeper',
    costGold: 45,
    requiresTarget: 'enemy_walled',
    summary: 'Target enemy walled city starts battle at -15% Morale and -1 Fortification.',
    tradeoff: 'Costs 45 Gold upfront.',
  },
  DEBASE_COINAGE: {
    type: 'DEBASE_COINAGE',
    title: 'Debase Coinage',
    costGold: 0,
    requiresTarget: 'none',
    summary: 'Gain +60 Gold into your treasury immediately.',
    tradeoff: 'Province tax income drops -20% for 3 turns.',
  },
  PLAUSIBLE_DENIABILITY: {
    type: 'PLAUSIBLE_DENIABILITY',
    title: 'Plausible Deniability',
    costGold: 0,
    requiresTarget: 'none',
    summary: 'Next Act I Core attack avoids Traitor Penalty.',
    tradeoff: 'Army attacks without your Minister General.',
  },
  SOW_DISSENT: {
    type: 'SOW_DISSENT',
    title: 'Sow Merchant Dissent',
    costGold: 30,
    requiresTarget: 'enemy_frontier',
    summary: 'Strip 1 Influence Pip from a rival Frontier province.',
    tradeoff: 'Costs 30 Gold.',
  },
  FORCED_DESERT_MARCH: {
    type: 'FORCED_DESERT_MARCH',
    title: 'Forced Desert March',
    costGold: 0,
    requiresTarget: 'none',
    summary: 'Gain +1 Land Movement step for your army this turn.',
    tradeoff: 'Suffers -1 Troop unit from exhaustion.',
  },
  SABAEAN_MERCENARIES: {
    type: 'SABAEAN_MERCENARIES',
    title: 'Sabaean Mercenaries',
    costGold: 50,
    requiresTarget: 'none',
    summary: 'Add +3 Sabaean Archers directly into your active army.',
    tradeoff: 'Costs 50 Gold and -5 Imperial Favor.',
  },
  SPY_NETWORK: {
    type: 'SPY_NETWORK',
    title: 'Caravan Spies',
    costGold: 20,
    requiresTarget: 'any_province',
    summary: 'Lift Fog of War on a chosen province and its neighbors for 2 turns.',
    tradeoff: 'Costs 20 Gold.',
  },
  RELIC_CROWN_EZANA: {
    type: 'RELIC_CROWN_EZANA',
    title: 'Relic: Crown of Ezana',
    costGold: 0,
    isRelic: true,
    requiresTarget: 'none',
    summary: 'Ancient imperial regalia grants +10 Favor and +35 Gold immediately.',
    tradeoff: 'Single-use Royal Relic.',
  },
  RELIC_WAR_HORN: {
    type: 'RELIC_WAR_HORN',
    title: 'Relic: Aksumite War Horn',
    costGold: 0,
    isRelic: true,
    requiresTarget: 'none',
    summary: 'Rally +2 War Elephants and +15% Morale for your next battle.',
    tradeoff: 'Single-use Royal Relic.',
  },
};

export const COURT_CARD_TYPES: CourtCardType[] = [
  'BRIBE_GATEKEEPER',
  'DEBASE_COINAGE',
  'PLAUSIBLE_DENIABILITY',
  'SOW_DISSENT',
  'FORCED_DESERT_MARCH',
  'SABAEAN_MERCENARIES',
  'SPY_NETWORK',
];

export const RELIC_CARD_TYPES: CourtCardType[] = [
  'RELIC_CROWN_EZANA',
  'RELIC_WAR_HORN',
];

export const NEGUS_OBSESSIONS: NegusObsessionDef[] = [
  {
    id: 'hold_4_ports',
    title: 'Control 4 Red Sea Ports',
    description: 'Hold at least 4 Red Sea or Gulf of Aden port provinces simultaneously.',
    rewardFavor: 25,
  },
  {
    id: 'hold_450_gold',
    title: 'Hold 450 Gold',
    description: 'Amass at least 450 Gold Coins inside the Imperial Ministry treasury.',
    rewardFavor: 25,
  },
  {
    id: 'control_2_oases',
    title: 'Control 2 Kushite Oases',
    description: 'Control at least 2 Desert Oasis provinces across Kush or Arabia.',
    rewardFavor: 25,
  },
  {
    id: 'erect_2_stelae',
    title: 'Forest of Granite Stelae',
    description: 'Complete Stelae obelisks in at least 2 controlled provinces.',
    rewardFavor: 25,
  },
  {
    id: 'control_3_cores',
    title: 'Entrenched Heartland',
    description: 'Hold at least 3 Core or Home Core provinces.',
    rewardFavor: 25,
  },
];

export function getActForMonth(month: number): ActInfo {
  if (month <= 6) {
    return {
      act: 1,
      roman: 'Act I',
      title: 'Shadow Peace',
      subtitle: 'Core attacks incur -30 Favor Traitor Penalty',
    };
  }
  if (month <= 12) {
    return {
      act: 2,
      roman: 'Act II',
      title: 'Writs of Sanction',
      subtitle: 'Buy 80G Royal Writs to legalize rival invasions',
    };
  }
  return {
    act: 3,
    roman: 'Act III',
    title: 'War of Succession',
    subtitle: 'Negus in coma — open civil war on all fronts',
  };
}

export function getSeasonForMonth(month: number): SeasonName {
  const index = Math.floor((month - 1) / 3) % 3;
  if (index === 0) return 'Dry Season';
  if (index === 1) return 'Monsoon Rains';
  return 'Trade Winds';
}

export function getProvinceTerrainFill(terrain: TerrainType): { base: string; shade: string } {
  switch (terrain) {
    case 'Lush Valley':
      return { base: '#9AA87E', shade: '#7D8C63' };
    case 'Highland Cliff':
      return { base: '#C7A67B', shade: '#A7845A' };
    case 'Desert Oasis':
      return { base: '#DBC69D', shade: '#C0A779' };
    case 'Main Port City':
      return { base: '#CEB489', shade: '#AE9064' };
    case 'Port City':
      return { base: '#D2BB91', shade: '#B3986D' };
    case 'Island Port':
      return { base: '#D5C097', shade: '#B59B70' };
  }
}

export function countMinisterBlocs(
  blocs: Record<BlocType, MinisterId | null>,
  ministerId: MinisterId
): number {
  let c = 0;
  if (blocs.nobles === ministerId) c++;
  if (blocs.merchants === ministerId) c++;
  if (blocs.clergy === ministerId) c++;
  return c;
}

export function getTaxMultiplier(
  state: ProvinceRuntimeState,
  ministerId: MinisterId
): number {
  if (state.tier === 'Core' || state.tier === 'Home Core' || state.tier === 'Imperial Capital') {
    return state.owner === ministerId ? 1 : 0;
  }
  const pips = countMinisterBlocs(state.blocs, ministerId);
  if (pips >= 2) return 1;
  if (pips === 1) return 0.3;
  return 0;
}
