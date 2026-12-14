import {
  ArmyState,
  ChronicleEntry,
  CourtCardInstance,
  DecreeId,
  FavorActionType,
  MinisterId,
  PawnKey,
  ProvinceId,
  ProvinceRuntimeState,
} from './data';

const STORAGE_KEY = 'throne_of_aksum_hybrid_save_v3';

export interface SavedReignData {
  version: 3;
  savedAt: number;
  playerMinisterId: MinisterId;
  month: number;
  gold: number;
  ministerFavors: Record<MinisterId, number>;
  tributeCount: number;
  trophies: number;
  debasementTurnsLeft: number;
  plausibleDeniabilityActive: boolean;
  forcedMarchActive: boolean;
  warHornActive: boolean;
  playedCardThisTurn: boolean;
  lastFavorActionType: FavorActionType | null;
  lastFavorActionTurn: number;
  activeDecree: DecreeId;
  obsessionIndex: number;
  obsessionClaimed: boolean;
  hand: CourtCardInstance[];
  armies: Record<PawnKey, ArmyState>;
  provinceStates: Record<ProvinceId, ProvinceRuntimeState>;
  swayedThisTurn: boolean;
  guardDispatchedAt: MinisterId | null;
  chronicle: ChronicleEntry[];
}

export function saveReign(data: Omit<SavedReignData, 'version' | 'savedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: SavedReignData = {
      version: 3,
      savedAt: Date.now(),
      ...data,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export function loadReign(): SavedReignData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedReignData;
    if (!parsed || parsed.version !== 3 || !parsed.playerMinisterId || !parsed.armies) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedReign(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
