import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import {
  ArmyRoster,
  ArmyState,
  BLOC_LIST,
  BattleResolutionResult,
  COURT_CARD_TEMPLATES,
  COURT_CARD_TYPES,
  ChronicleEntry,
  ClashState,
  CourtCardInstance,
  DECREES,
  DECREE_ORDER,
  DecreeId,
  FavorActionType,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAX_HAND_SIZE,
  MAX_MONTHS,
  MINISTERS,
  MINISTER_ORDER,
  MinisterId,
  NEGUS_OBSESSIONS,
  PORT_PROVINCES,
  PawnKey,
  ProvinceId,
  ProvinceRuntimeState,
  RELIC_CARD_TYPES,
  ROYAL_GUARD_META,
  STELA_BASE_COST,
  SWAY_BLOC_COST,
  TRAITOR_FAVOR_PENALTY,
  TRIBUTE_BASE_COST,
  TRIBUTE_ESCALATION,
  UNIT_DEFS,
  UNIT_ORDER,
  UnitType,
  VictoryReason,
  WRIT_COST,
  countMinisterBlocs,
  getActForMonth,
  getSeasonForMonth,
  getTaxMultiplier,
  sumRosterTroops,
} from './game/data';
import {
  PROVINCE_LIST,
  PROVINCES,
  ReachableInfo,
  computeSupplyDistances,
  createInitialProvinceStates,
  findNextStepToward,
  findProvinceAt,
  getReachableDestinations,
  isAdjacentToPlayerTerritory,
} from './game/provinces';
import { MapCanvasRenderer } from './game/mapRenderer';
import { soundFX } from './game/sound';
import { clearSavedReign, loadReign, saveReign } from './game/storage';
import { TopHud } from './components/TopHud';
import { ProvinceCard } from './components/ProvinceCard';
import { ProvinceBannerOverlay } from './components/ProvinceBannerOverlay';
import { CourtCardFan } from './components/CourtCardFan';
import { ImperialChronicle } from './components/ImperialChronicle';
import { NegusDecreeModal } from './components/NegusDecreeModal';
import { HomeScreenOverlay } from './components/HomeScreenOverlay';
import { RulebookModal } from './components/RulebookModal';
import { MinisterSelectOverlay } from './components/MinisterSelectOverlay';
import { ClashModal } from './components/ClashModal';
import { CampaignEndModal } from './components/CampaignEndModal';
import { TutorialCoachOverlay } from './components/TutorialCoachOverlay';
import { TacticalBattleView } from './battle/TacticalBattleView';

type ScreenMode = 'HOME' | 'FACTION_SELECT' | 'PLAYING' | 'GAME_OVER' | 'TACTICAL';

function createInitialArmies(): Record<PawnKey, ArmyState> {
  const result = {} as Record<PawnKey, ArmyState>;
  for (const id of MINISTER_ORDER) {
    const def = MINISTERS[id];
    const roster = { ...def.startingRoster };
    result[id] = {
      id,
      ministerId: id,
      provinceId: def.startProvince,
      roster,
      troops: sumRosterTroops(roster),
    };
  }
  const guardRoster = { ...ROYAL_GUARD_META.startingRoster };
  result.royal_guard = {
    id: 'royal_guard',
    ministerId: null,
    provinceId: ROYAL_GUARD_META.startProvince,
    roster: guardRoster,
    troops: sumRosterTroops(guardRoster),
  };
  return result;
}

function createInitialFavors(): Record<MinisterId, number> {
  return {
    mint_master: 15,
    ras_highlands: 15,
    keeper_stelae: 15,
    red_sea_admiral: 15,
  };
}

function addUnitToRoster(army: ArmyState, unit: UnitType, count: number): void {
  army.roster[unit] = (army.roster[unit] ?? 0) + count;
  army.troops = sumRosterTroops(army.roster);
}

function removeTroopsFromArmy(army: ArmyState, losses: number): void {
  let remaining = losses;
  const order: UnitType[] = [
    'highland_spearmen',
    'camel_scouts',
    'red_sea_marines',
    'sabaean_archers',
    'siege_engineers',
    'war_elephants',
  ];
  for (const u of order) {
    if (remaining <= 0) break;
    const total = sumRosterTroops(army.roster);
    if (total <= 1) break;
    const avail = army.roster[u] ?? 0;
    const maxCanTake = Math.min(avail, remaining, total - 1);
    if (maxCanTake > 0) {
      army.roster[u] -= maxCanTake;
      remaining -= maxCanTake;
    }
  }
  army.troops = sumRosterTroops(army.roster);
}

function applySurvivingRoster(army: ArmyState, surviving: Partial<ArmyRoster>): void {
  for (const u of UNIT_ORDER) {
    const val = surviving[u];
    if (typeof val === 'number' && Number.isFinite(val)) {
      army.roster[u] = Math.max(0, Math.floor(val));
    }
  }
  army.troops = sumRosterTroops(army.roster);
}

function drawRandomCard(uidSeed: number): CourtCardInstance {
  const type = COURT_CARD_TYPES[Math.floor(Math.random() * COURT_CARD_TYPES.length)];
  const tpl = COURT_CARD_TEMPLATES[type];
  return {
    ...tpl,
    uid: `card_${uidSeed}_${Math.random().toString(36).slice(2, 7)}`,
  };
}

function drawRelicCard(uidSeed: number): CourtCardInstance {
  const type = RELIC_CARD_TYPES[uidSeed % RELIC_CARD_TYPES.length];
  const tpl = COURT_CARD_TEMPLATES[type];
  return {
    ...tpl,
    uid: `relic_${uidSeed}_${Math.random().toString(36).slice(2, 6)}`,
  };
}

function createStartingHand(): CourtCardInstance[] {
  return [
    { ...COURT_CARD_TEMPLATES.BRIBE_GATEKEEPER, uid: 'start_bribe' },
    { ...COURT_CARD_TEMPLATES.DEBASE_COINAGE, uid: 'start_debase' },
    { ...COURT_CARD_TEMPLATES.SPY_NETWORK, uid: 'start_spy' },
  ];
}

function swayOnePip(state: ProvinceRuntimeState, ministerId: MinisterId): boolean {
  const neutralKey = BLOC_LIST.find((b) => state.blocs[b.key] === null)?.key;
  const targetKey =
    neutralKey ?? BLOC_LIST.find((b) => state.blocs[b.key] !== ministerId)?.key;
  if (!targetKey) return false;

  state.blocs[targetKey] = ministerId;
  const count = countMinisterBlocs(state.blocs, ministerId);
  if (count >= 2) {
    state.owner = ministerId;
  }
  if (count >= 3 && state.tier === 'Frontier') {
    state.tier = 'Core';
  }
  return true;
}

function removeOneEnemyPip(state: ProvinceRuntimeState, playerMinisterId: MinisterId): boolean {
  const enemyKey = BLOC_LIST.find(
    (b) => state.blocs[b.key] !== null && state.blocs[b.key] !== playerMinisterId
  )?.key;
  if (!enemyKey) return false;
  const prevOwner = state.blocs[enemyKey]!;
  state.blocs[enemyKey] = null;
  if (state.owner === prevOwner && countMinisterBlocs(state.blocs, prevOwner) === 0) {
    state.owner = null;
  }
  return true;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<MapCanvasRenderer | null>(null);

  const armiesRef = useRef<Record<PawnKey, ArmyState>>(createInitialArmies());
  const provinceStatesRef = useRef<Record<ProvinceId, ProvinceRuntimeState>>(
    createInitialProvinceStates()
  );
  const cameraRef = useRef<{ x: number; y: number; scale: number }>({ x: 0, y: 0, scale: 1 });
  const isPanningRef = useRef(false);
  const pointerDownPosRef = useRef<{ x: number; y: number; camX: number; camY: number } | null>(
    null
  );
  const didDragRef = useRef(false);

  // Pure React state driving DOM overlays & on-demand Canvas redraws
  const [screen, setScreen] = useState<ScreenMode>('HOME');
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [tacticalLaunch, setTacticalLaunch] = useState<{
    battleJson?: string;
    side: 'attacker' | 'defender';
    returnTo: ScreenMode;
  } | null>(null);
  const [playerMinisterId, setPlayerMinisterId] = useState<MinisterId>('mint_master');
  const [month, setMonth] = useState(1);
  const [gold, setGold] = useState(110);
  const [ministerFavors, setMinisterFavors] = useState<Record<MinisterId, number>>(
    createInitialFavors
  );
  const [tributeCount, setTributeCount] = useState(0);
  const [trophies, setTrophies] = useState(0);
  const [lastDefeatedRival, setLastDefeatedRival] = useState<MinisterId | null>(null);
  const [debasementTurnsLeft, setDebasementTurnsLeft] = useState(0);
  const [plausibleDeniabilityActive, setPlausibleDeniabilityActive] = useState(false);
  const [forcedMarchActive, setForcedMarchActive] = useState(false);
  const [warHornActive, setWarHornActive] = useState(false);
  const [playedCardThisTurn, setPlayedCardThisTurn] = useState(false);
  const [lastFavorActionType, setLastFavorActionType] = useState<FavorActionType | null>(null);
  const [lastFavorActionTurn, setLastFavorActionTurn] = useState(0);
  const [activeDecree, setActiveDecree] = useState<DecreeId>('MONUMENT_MANIA');
  const [decreeModalOpen, setDecreeModalOpen] = useState(false);
  const [obsessionIndex, setObsessionIndex] = useState(0);
  const [obsessionClaimed, setObsessionClaimed] = useState(false);
  const [hand, setHand] = useState<CourtCardInstance[]>(createStartingHand);
  const [targetingCardUid, setTargetingCardUid] = useState<string | null>(null);
  const [chronicle, setChronicle] = useState<ChronicleEntry[]>([]);

  const [swayedThisTurn, setSwayedThisTurn] = useState(false);
  const [guardDispatchedAt, setGuardDispatchedAt] = useState<MinisterId | null>(null);
  const [activeArmySelected, setActiveArmySelected] = useState(true);
  const [selectedProvinceId, setSelectedProvinceId] = useState<ProvinceId | null>(null);
  const [hoveredProvinceId, setHoveredProvinceId] = useState<ProvinceId | null>(null);
  const [clash, setClash] = useState<ClashState | null>(null);
  const [victoryReason, setVictoryReason] = useState<VictoryReason | null>(null);
  const [muted, setMuted] = useState(false);
  const [boardVersion, setBoardVersion] = useState(0);
  const [cameraVersion, setCameraVersion] = useState(0);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialStep, setTutorialStep] = useState<number>(1);
  const [tutorialClashResolved, setTutorialClashResolved] = useState(false);

  const favor = ministerFavors[playerMinisterId] ?? 15;
  const savedReign = useMemo(() => loadReign(), [screen, boardVersion]);
  const actInfo = useMemo(() => getActForMonth(month), [month]);
  const season = useMemo(() => getSeasonForMonth(month), [month]);
  const supplyLimit = activeDecree === 'GRAIN_SHORTAGE' ? 1 : 2;

  const showNotice = useCallback((msg: string) => {
    setNoticeBanner(msg);
  }, []);

  const appendChronicle = useCallback(
    (entryMonth: number, text: string, tone: ChronicleEntry['tone'] = 'info') => {
      setChronicle((prev) => [
        {
          id: `chr_${entryMonth}_${Math.random().toString(36).slice(2, 8)}`,
          month: entryMonth,
          text,
          tone,
        },
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  useEffect(() => {
    if (!noticeBanner) return;
    const t = setTimeout(() => setNoticeBanner(null), 4200);
    return () => clearTimeout(t);
  }, [noticeBanner]);

  const supplyDistances = useMemo(() => {
    return computeSupplyDistances(playerMinisterId, provinceStatesRef.current);
  }, [playerMinisterId, boardVersion]);

  const ownsRedSeaPort = useMemo(() => {
    return PORT_PROVINCES.some(
      (pId) => provinceStatesRef.current[pId].owner === playerMinisterId
    );
  }, [playerMinisterId, boardVersion]);

  const activeObsession = useMemo(
    () => NEGUS_OBSESSIONS[obsessionIndex % NEGUS_OBSESSIONS.length],
    [obsessionIndex]
  );

  const obsessionProgress = useMemo(() => {
    const states = provinceStatesRef.current;
    if (activeObsession.id === 'hold_4_ports') {
      const curr = PORT_PROVINCES.filter((id) => states[id].owner === playerMinisterId).length;
      return { current: curr, target: 4, complete: curr >= 4 };
    }
    if (activeObsession.id === 'hold_450_gold') {
      return { current: gold, target: 450, complete: gold >= 450 };
    }
    if (activeObsession.id === 'control_2_oases') {
      const curr = PROVINCE_LIST.filter(
        (p) => p.terrain === 'Desert Oasis' && states[p.id].owner === playerMinisterId
      ).length;
      return { current: curr, target: 2, complete: curr >= 2 };
    }
    if (activeObsession.id === 'erect_2_stelae') {
      const curr = PROVINCE_LIST.filter(
        (p) => states[p.id].owner === playerMinisterId && states[p.id].hasStela
      ).length;
      return { current: curr, target: 2, complete: curr >= 2 };
    }
    const curr = PROVINCE_LIST.filter(
      (p) =>
        states[p.id].owner === playerMinisterId &&
        (states[p.id].tier === 'Home Core' || states[p.id].tier === 'Core')
    ).length;
    return { current: curr, target: 3, complete: curr >= 3 };
  }, [activeObsession, playerMinisterId, gold, boardVersion]);

  const reachableMap = useMemo<Map<ProvinceId, ReachableInfo>>(() => {
    if (screen !== 'PLAYING' || !activeArmySelected || clash || targetingCardUid) {
      return new Map();
    }
    const army = armiesRef.current[playerMinisterId];
    return getReachableDestinations(
      army.provinceId,
      playerMinisterId === 'ras_highlands',
      playerMinisterId === 'red_sea_admiral',
      gold,
      activeDecree === 'RED_SEA_EMBARGO',
      activeDecree === 'MONSOON_FLOODS',
      forcedMarchActive
    );
  }, [
    screen,
    activeArmySelected,
    playerMinisterId,
    gold,
    clash,
    targetingCardUid,
    activeDecree,
    forcedMarchActive,
    boardVersion,
  ]);

  const persistGame = useCallback(
    (overrides?: Partial<{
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
      swayedThisTurn: boolean;
      guardDispatchedAt: MinisterId | null;
      playerMinisterId: MinisterId;
      chronicle: ChronicleEntry[];
    }>) => {
      if (tutorialActive) return;
      saveReign({
        playerMinisterId: overrides?.playerMinisterId ?? playerMinisterId,
        month: overrides?.month ?? month,
        gold: overrides?.gold ?? gold,
        ministerFavors: overrides?.ministerFavors ?? ministerFavors,
        tributeCount: overrides?.tributeCount ?? tributeCount,
        trophies: overrides?.trophies ?? trophies,
        debasementTurnsLeft: overrides?.debasementTurnsLeft ?? debasementTurnsLeft,
        plausibleDeniabilityActive:
          overrides?.plausibleDeniabilityActive ?? plausibleDeniabilityActive,
        forcedMarchActive: overrides?.forcedMarchActive ?? forcedMarchActive,
        warHornActive: overrides?.warHornActive ?? warHornActive,
        playedCardThisTurn: overrides?.playedCardThisTurn ?? playedCardThisTurn,
        lastFavorActionType: overrides?.lastFavorActionType ?? lastFavorActionType,
        lastFavorActionTurn: overrides?.lastFavorActionTurn ?? lastFavorActionTurn,
        activeDecree: overrides?.activeDecree ?? activeDecree,
        obsessionIndex: overrides?.obsessionIndex ?? obsessionIndex,
        obsessionClaimed: overrides?.obsessionClaimed ?? obsessionClaimed,
        hand: overrides?.hand ?? hand,
        armies: armiesRef.current,
        provinceStates: provinceStatesRef.current,
        swayedThisTurn: overrides?.swayedThisTurn ?? swayedThisTurn,
        guardDispatchedAt: overrides?.guardDispatchedAt ?? guardDispatchedAt,
        chronicle: overrides?.chronicle ?? chronicle,
      });
    },
    [
      playerMinisterId,
      month,
      gold,
      ministerFavors,
      tributeCount,
      trophies,
      debasementTurnsLeft,
      plausibleDeniabilityActive,
      forcedMarchActive,
      warHornActive,
      playedCardThisTurn,
      lastFavorActionType,
      lastFavorActionTurn,
      activeDecree,
      obsessionIndex,
      obsessionClaimed,
      hand,
      swayedThisTurn,
      guardDispatchedAt,
      chronicle,
      tutorialActive,
    ]
  );

  const checkVictoryConditions = useCallback(
    (currFavor: number, mId: MinisterId): VictoryReason | null => {
      if (currFavor >= 100) return 'IMPERIAL_FAVOR';
      const states = provinceStatesRef.current;
      const coreSeats: ProvinceId[] = ['aksum', 'adulis', 'yeha', 'matara', 'zafar'];
      if (coreSeats.every((id) => states[id].owner === mId)) {
        return 'TOTAL_CONQUEST';
      }
      if (PORT_PROVINCES.every((id) => states[id].owner === mId)) {
        return 'RED_SEA_MONOPOLY';
      }
      return null;
    },
    []
  );

  // Helper computing Favor gain with 50% consecutive-action friction
  const computeFavorWithFriction = useCallback(
    (action: FavorActionType, baseGain: number) => {
      const isRepeat =
        lastFavorActionType === action && month - lastFavorActionTurn <= 1;
      const actualGain = isRepeat ? Math.floor(baseGain * 0.5) : baseGain;
      return { actualGain, isRepeat };
    },
    [lastFavorActionType, lastFavorActionTurn, month]
  );

  // On-demand redraw helper (animated only when marching arrows are active)
  const redrawCanvas = useCallback(
    (animTimeMs = 0) => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      const renderer = rendererRef.current;
      if (!canvas || !container || !renderer) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      ctx.save();
      ctx.scale(dpr, dpr);
      renderer.drawMap(ctx, container.clientWidth, container.clientHeight, {
        provinceStates: provinceStatesRef.current,
        playerMinisterId,
        playerArmyProvinceId: armiesRef.current[playerMinisterId].provinceId,
        currentAct: actInfo.act,
        selectedProvinceId,
        hoveredProvinceId,
        reachableMap,
        activeArmyProvinceId: activeArmySelected
          ? armiesRef.current[playerMinisterId].provinceId
          : null,
        showCanvasTitles: screen !== 'PLAYING',
        animTimeMs,
        camera: cameraRef.current,
      });
      ctx.restore();
    },
    [
      playerMinisterId,
      actInfo.act,
      selectedProvinceId,
      hoveredProvinceId,
      reachableMap,
      activeArmySelected,
      screen,
    ]
  );

  const fitCameraToContainer = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw <= 0 || ch <= 0) return;

    const pad = 16;
    const scale = Math.min((cw - pad * 2) / MAP_WIDTH, (ch - pad * 2) / MAP_HEIGHT);
    const x = (cw - MAP_WIDTH * scale) / 2;
    const y = (ch - MAP_HEIGHT * scale) / 2;
    cameraRef.current = { x, y, scale };
    setCameraVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    if (!rendererRef.current) {
      rendererRef.current = new MapCanvasRenderer();
    }
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const handleResize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(container.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(container.clientHeight * dpr));
      fitCameraToContainer();
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [fitCameraToContainer]);

  useEffect(() => {
    const shouldAnimateArrows =
      screen === 'PLAYING' &&
      activeArmySelected &&
      !clash &&
      !targetingCardUid &&
      reachableMap.size > 0 &&
      !(
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      );

    if (!shouldAnimateArrows) {
      redrawCanvas(0);
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      redrawCanvas(now);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    redrawCanvas,
    boardVersion,
    cameraVersion,
    screen,
    activeArmySelected,
    clash,
    targetingCardUid,
    reachableMap,
  ]);

  const screenToMap = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: -1, y: -1 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - cam.x) / cam.scale,
      y: (sy - cam.y) / cam.scale,
    };
  }, []);

  const applyDecreeImmediateEffects = useCallback(
    (
      decreeId: DecreeId,
      currGold: number,
      currFavors: Record<MinisterId, number>,
      mId: MinisterId,
      entryMonth: number
    ) => {
      let nextGold = currGold;
      const nextFavors = { ...currFavors };

      if (decreeId === 'ROYAL_PARANOIA') {
        const counts: Record<MinisterId, number> = {
          mint_master: 0,
          ras_highlands: 0,
          keeper_stelae: 0,
          red_sea_admiral: 0,
        };
        for (const p of PROVINCE_LIST) {
          const own = provinceStatesRef.current[p.id].owner;
          if (own && own !== 'royal_guard') counts[own]++;
        }
        const maxCount = Math.max(...Object.values(counts));
        if (counts[mId] === maxCount) {
          nextFavors[mId] = Math.max(0, nextFavors[mId] - 15);
          showNotice('Royal Paranoia! Holding the most provinces cost you -15 Favor.');
        } else {
          const targeted = MINISTER_ORDER.find((id) => counts[id] === maxCount);
          if (targeted) {
            nextFavors[targeted] = Math.max(0, nextFavors[targeted] - 15);
          }
        }
      } else if (decreeId === 'ELEPHANT_TAX') {
        if ((armiesRef.current[mId].roster.war_elephants ?? 0) > 0) {
          if (nextGold >= 20) {
            nextGold -= 20;
            showNotice('Elephant Tax paid: -20 Gold for War Elephant fodder.');
          } else {
            removeTroopsFromArmy(armiesRef.current[mId], 1);
            showNotice('Elephant Tax unpaid! Lost 1 Troop unit.');
          }
        }
      } else if (decreeId === 'NEGUS_WHIM') {
        if (nextFavors[mId] < 50) {
          nextGold += 25;
          showNotice("Negus's Whim: +25 Gold gifted to your treasury!");
        } else {
          nextFavors[mId] = Math.min(100, nextFavors[mId] + 5);
          showNotice("Negus's Whim: +5 Imperial Favor bestowed at court!");
        }
      }

      appendChronicle(entryMonth, `Decree: ${DECREES[decreeId].title}.`, 'warning');
      return { nextGold, nextFavors };
    },
    [appendChronicle, showNotice]
  );

  const handleStartNewCampaign = useCallback(
    (id: MinisterId) => {
      armiesRef.current = createInitialArmies();
      provinceStatesRef.current = createInitialProvinceStates();

      const startHand = createStartingHand();
      const firstDecree: DecreeId = 'MONUMENT_MANIA';
      const initFavors = createInitialFavors();
      const initChronicle: ChronicleEntry[] = [
        {
          id: 'chr_init',
          month: 1,
          text: `${MINISTERS[id].shortTitle} enters the Aksumite succession council.`,
          tone: 'info',
        },
      ];

      setTutorialActive(false);
      setTutorialStep(1);
      setTutorialClashResolved(false);
      setPlayerMinisterId(id);
      setActiveArmySelected(true);
      setSelectedProvinceId(MINISTERS[id].startProvince);
      setMonth(1);
      setGold(110);
      setMinisterFavors(initFavors);
      setTributeCount(0);
      setTrophies(0);
      setLastDefeatedRival(null);
      setDebasementTurnsLeft(0);
      setPlausibleDeniabilityActive(false);
      setForcedMarchActive(false);
      setWarHornActive(false);
      setPlayedCardThisTurn(false);
      setLastFavorActionType(null);
      setLastFavorActionTurn(0);
      setActiveDecree(firstDecree);
      setDecreeModalOpen(true);
      setObsessionIndex(0);
      setObsessionClaimed(false);
      setHand(startHand);
      setTargetingCardUid(null);
      setSwayedThisTurn(false);
      setGuardDispatchedAt(null);
      setClash(null);
      setVictoryReason(null);
      setChronicle(initChronicle);
      setScreen('PLAYING');
      setBoardVersion((v) => v + 1);
      soundFX.playMonthTurn();

      saveReign({
        playerMinisterId: id,
        month: 1,
        gold: 110,
        ministerFavors: initFavors,
        tributeCount: 0,
        trophies: 0,
        debasementTurnsLeft: 0,
        plausibleDeniabilityActive: false,
        forcedMarchActive: false,
        warHornActive: false,
        playedCardThisTurn: false,
        lastFavorActionType: null,
        lastFavorActionTurn: 0,
        activeDecree: firstDecree,
        obsessionIndex: 0,
        obsessionClaimed: false,
        hand: startHand,
        armies: armiesRef.current,
        provinceStates: provinceStatesRef.current,
        swayedThisTurn: false,
        guardDispatchedAt: null,
        chronicle: initChronicle,
      });
    },
    []
  );

  const handleStartTutorial = useCallback(() => {
    const tutArmies = createInitialArmies();
    // Position a compact 4-unit vanguard across the Red Sea in Muza for Step 5's Battle Bridge
    tutArmies.red_sea_admiral = {
      id: 'red_sea_admiral',
      ministerId: 'red_sea_admiral',
      provinceId: 'muza',
      roster: {
        highland_spearmen: 2,
        war_elephants: 0,
        red_sea_marines: 2,
        camel_scouts: 0,
        sabaean_archers: 0,
        siege_engineers: 0,
      },
      troops: 4,
    };

    const tutStates = createInitialProvinceStates();
    tutStates.muza = {
      ...tutStates.muza,
      owner: 'red_sea_admiral',
      tier: 'Frontier',
      fortification: 0,
      blocs: { nobles: 'red_sea_admiral', merchants: 'red_sea_admiral', clergy: null },
      revealedTurnsLeft: 2,
    };

    armiesRef.current = tutArmies;
    provinceStatesRef.current = tutStates;

    const startHand = createStartingHand();
    const initFavors = createInitialFavors();
    const initChronicle: ChronicleEntry[] = [
      {
        id: 'chr_tut_1',
        month: 1,
        text: 'Royal Proving Grounds initialized at Adulis.',
        tone: 'info',
      },
    ];

    setTutorialActive(true);
    setTutorialStep(1);
    setTutorialClashResolved(false);
    setRulebookOpen(false);
    setPlayerMinisterId('mint_master');
    setActiveArmySelected(true);
    setSelectedProvinceId(null);
    setMonth(1);
    setGold(250);
    setMinisterFavors(initFavors);
    setTributeCount(0);
    setTrophies(0);
    setLastDefeatedRival(null);
    setDebasementTurnsLeft(0);
    setPlausibleDeniabilityActive(false);
    setForcedMarchActive(false);
    setWarHornActive(false);
    setPlayedCardThisTurn(false);
    setLastFavorActionType(null);
    setLastFavorActionTurn(0);
    setActiveDecree('MONUMENT_MANIA');
    setDecreeModalOpen(false);
    setObsessionIndex(0);
    setObsessionClaimed(false);
    setHand(startHand);
    setTargetingCardUid(null);
    setSwayedThisTurn(false);
    setGuardDispatchedAt(null);
    setClash(null);
    setVictoryReason(null);
    setChronicle(initChronicle);
    setScreen('PLAYING');
    fitCameraToContainer();
    setBoardVersion((v) => v + 1);
    soundFX.playMonthTurn();
    showNotice('Royal Proving Grounds: Follow the 5 steps to master Aksum.');
  }, [fitCameraToContainer, showNotice]);

  const handleContinueSavedReign = useCallback(() => {
    const saved = loadReign();
    if (!saved) return;

    setTutorialActive(false);
    setTutorialStep(1);
    setTutorialClashResolved(false);
    armiesRef.current = saved.armies;
    provinceStatesRef.current = saved.provinceStates;

    setPlayerMinisterId(saved.playerMinisterId);
    setActiveArmySelected(true);
    setSelectedProvinceId(saved.armies[saved.playerMinisterId].provinceId);
    setMonth(saved.month);
    setGold(saved.gold);
    setMinisterFavors(saved.ministerFavors);
    setTributeCount(saved.tributeCount);
    setTrophies(saved.trophies);
    setDebasementTurnsLeft(saved.debasementTurnsLeft);
    setPlausibleDeniabilityActive(saved.plausibleDeniabilityActive);
    setForcedMarchActive(saved.forcedMarchActive);
    setWarHornActive(saved.warHornActive);
    setPlayedCardThisTurn(saved.playedCardThisTurn);
    setLastFavorActionType(saved.lastFavorActionType);
    setLastFavorActionTurn(saved.lastFavorActionTurn);
    setActiveDecree(saved.activeDecree);
    setDecreeModalOpen(false);
    setObsessionIndex(saved.obsessionIndex);
    setObsessionClaimed(saved.obsessionClaimed);
    setHand(saved.hand);
    setTargetingCardUid(null);
    setSwayedThisTurn(saved.swayedThisTurn);
    setGuardDispatchedAt(saved.guardDispatchedAt);
    setChronicle(saved.chronicle ?? []);
    setClash(null);
    setVictoryReason(null);
    setScreen('PLAYING');
    setBoardVersion((v) => v + 1);
    soundFX.playMonthTurn();
    showNotice(`Resumed Month ${saved.month} as ${MINISTERS[saved.playerMinisterId].shortTitle}.`);
  }, [showNotice]);

  // Play Intrigue / Court Cards (max 1 per turn)
  const handlePlayCard = useCallback(
    (card: CourtCardInstance) => {
      if (playedCardThisTurn || gold < card.costGold) return;

      if (card.requiresTarget === 'none') {
        const nextHand = hand.filter((c) => c.uid !== card.uid);
        setHand(nextHand);
        setPlayedCardThisTurn(true);

        if (card.type === 'DEBASE_COINAGE') {
          const nextGold = gold + 60;
          setGold(nextGold);
          setDebasementTurnsLeft(3);
          soundFX.playMonthTurn();
          showNotice('Debased Coinage: +60 Gold gained (-20% tax for 3 turns).');
          appendChronicle(month, 'Debased royal coinage for +60G.', 'info');
          persistGame({
            gold: nextGold,
            debasementTurnsLeft: 3,
            playedCardThisTurn: true,
            hand: nextHand,
          });
        } else if (card.type === 'PLAUSIBLE_DENIABILITY') {
          setPlausibleDeniabilityActive(true);
          soundFX.playPickup();
          showNotice('Plausible Deniability active: next Act I attack avoids Traitor Penalty.');
          persistGame({
            plausibleDeniabilityActive: true,
            playedCardThisTurn: true,
            hand: nextHand,
          });
        } else if (card.type === 'FORCED_DESERT_MARCH') {
          setForcedMarchActive(true);
          removeTroopsFromArmy(armiesRef.current[playerMinisterId], 1);
          setBoardVersion((v) => v + 1);
          soundFX.playPickup();
          showNotice('Forced Desert March: +1 Land step this turn (-1 Troop fatigue).');
          persistGame({
            forcedMarchActive: true,
            playedCardThisTurn: true,
            hand: nextHand,
          });
        } else if (card.type === 'SABAEAN_MERCENARIES') {
          const nextGold = gold - card.costGold;
          const nextFavors = {
            ...ministerFavors,
            [playerMinisterId]: Math.max(0, ministerFavors[playerMinisterId] - 5),
          };
          addUnitToRoster(armiesRef.current[playerMinisterId], 'sabaean_archers', 3);
          setGold(nextGold);
          setMinisterFavors(nextFavors);
          setBoardVersion((v) => v + 1);
          soundFX.playMonthTurn();
          showNotice('Hired +3 Sabaean Archers (-50G, -5 Favor).');
          persistGame({
            gold: nextGold,
            ministerFavors: nextFavors,
            playedCardThisTurn: true,
            hand: nextHand,
          });
        } else if (card.type === 'RELIC_CROWN_EZANA') {
          const nextGold = gold + 35;
          const nextPlayerFavor = Math.min(100, favor + 10);
          const nextFavors = { ...ministerFavors, [playerMinisterId]: nextPlayerFavor };
          setGold(nextGold);
          setMinisterFavors(nextFavors);
          soundFX.playMonthTurn();
          showNotice('Crown of Ezana invoked: +10 Favor & +35 Gold!');
          const win = checkVictoryConditions(nextPlayerFavor, playerMinisterId);
          if (win) {
            setVictoryReason(win);
            setScreen('GAME_OVER');
            clearSavedReign();
          } else {
            persistGame({
              gold: nextGold,
              ministerFavors: nextFavors,
              playedCardThisTurn: true,
              hand: nextHand,
            });
          }
        } else if (card.type === 'RELIC_WAR_HORN') {
          addUnitToRoster(armiesRef.current[playerMinisterId], 'war_elephants', 2);
          setWarHornActive(true);
          setBoardVersion((v) => v + 1);
          soundFX.playMonthTurn();
          showNotice('Aksumite War Horn rallied +2 War Elephants & +15% Morale!');
          persistGame({
            warHornActive: true,
            playedCardThisTurn: true,
            hand: nextHand,
          });
        }
        if (tutorialActive && tutorialStep === 4) {
          setTutorialStep(5);
          setActiveArmySelected(true);
        }
        return;
      }

      setTargetingCardUid((prev) => (prev === card.uid ? null : card.uid));
    },
    [
      playedCardThisTurn,
      gold,
      hand,
      month,
      playerMinisterId,
      ministerFavors,
      favor,
      tutorialActive,
      tutorialStep,
      appendChronicle,
      checkVictoryConditions,
      persistGame,
      showNotice,
    ]
  );

  const applyTargetedCardToProvince = useCallback(
    (provId: ProvinceId) => {
      const card = hand.find((c) => c.uid === targetingCardUid);
      if (!card || playedCardThisTurn) {
        setTargetingCardUid(null);
        return;
      }

      const st = provinceStatesRef.current[provId];
      const def = PROVINCES[provId];

      if (card.type === 'BRIBE_GATEKEEPER') {
        if (
          def.maxFortification <= 0 ||
          st.owner === playerMinisterId ||
          st.owner === null
        ) {
          showNotice('Target an enemy or Royal Guard Walled City (Aksum, Adulis, Zafar, Sana\'a, Meroe).');
          return;
        }
        const nextGold = gold - card.costGold;
        const nextHand = hand.filter((c) => c.uid !== card.uid);
        st.bribedMoralePenalty = true;
        st.fortification = Math.max(0, st.fortification - 1);
        setGold(nextGold);
        setHand(nextHand);
        setPlayedCardThisTurn(true);
        setTargetingCardUid(null);
        setBoardVersion((v) => v + 1);
        soundFX.playMonthTurn();
        showNotice(`Gatekeeper bribed at ${def.name}: -15% Morale & -1 Fortification!`);
        appendChronicle(month, `Bribed gatekeepers inside ${def.name}.`, 'info');
        persistGame({ gold: nextGold, hand: nextHand, playedCardThisTurn: true });
      } else if (card.type === 'SOW_DISSENT') {
        if (st.tier !== 'Frontier' || !removeOneEnemyPip(st, playerMinisterId)) {
          showNotice('Target a rival-influenced Frontier province with at least 1 enemy pip.');
          return;
        }
        const nextGold = gold - card.costGold;
        const nextHand = hand.filter((c) => c.uid !== card.uid);
        setGold(nextGold);
        setHand(nextHand);
        setPlayedCardThisTurn(true);
        setTargetingCardUid(null);
        setBoardVersion((v) => v + 1);
        soundFX.playMonthTurn();
        showNotice(`Sowed merchant dissent at ${def.name}: stripped 1 rival Pip.`);
        appendChronicle(month, `Sowed merchant dissent in ${def.name}.`, 'info');
        persistGame({ gold: nextGold, hand: nextHand, playedCardThisTurn: true });
      } else if (card.type === 'SPY_NETWORK') {
        const nextGold = gold - card.costGold;
        const nextHand = hand.filter((c) => c.uid !== card.uid);
        st.revealedTurnsLeft = Math.max(st.revealedTurnsLeft, 2);
        for (const nId of [...def.landNeighbors, ...def.seaNeighbors]) {
          provinceStatesRef.current[nId].revealedTurnsLeft = Math.max(
            provinceStatesRef.current[nId].revealedTurnsLeft,
            2
          );
        }
        setGold(nextGold);
        setHand(nextHand);
        setPlayedCardThisTurn(true);
        setTargetingCardUid(null);
        setBoardVersion((v) => v + 1);
        soundFX.playMonthTurn();
        showNotice(`Caravan Spies lifted Fog of War around ${def.name} for 2 turns.`);
        appendChronicle(month, `Caravan Spies scouted ${def.name} and borders.`, 'info');
        persistGame({ gold: nextGold, hand: nextHand, playedCardThisTurn: true });
      }
      if (tutorialActive && tutorialStep === 4) {
        setTutorialStep(5);
        setActiveArmySelected(true);
      }
    },
    [
      hand,
      targetingCardUid,
      playedCardThisTurn,
      playerMinisterId,
      gold,
      month,
      tutorialActive,
      tutorialStep,
      appendChronicle,
      persistGame,
      showNotice,
    ]
  );

  // Move / Attack Province
  const handleMoveToProvince = useCallback(
    (targetId: ProvinceId, reach: ReachableInfo) => {
      if (clash || screen !== 'PLAYING') return;

      const playerArmy = armiesRef.current[playerMinisterId];
      const originId = playerArmy.provinceId;
      const targetState = provinceStatesRef.current[targetId];
      const targetDef = PROVINCES[targetId];

      if (provinceStatesRef.current[originId].besiegedBy === playerMinisterId) {
        provinceStatesRef.current[originId].besiegedBy = null;
      }

      const nextGold = Math.max(0, gold - reach.seaCost);
      if (reach.seaCost > 0) setGold(nextGold);

      const isRivalMinisterTerritory =
        targetState.owner !== null &&
        targetState.owner !== playerMinisterId &&
        targetState.owner !== 'royal_guard';

      const isAct1IllegalCore =
        actInfo.act === 1 &&
        isRivalMinisterTerritory &&
        (targetState.tier === 'Home Core' || targetState.tier === 'Core');

      const isAct2Unsanctioned =
        actInfo.act === 2 &&
        isRivalMinisterTerritory &&
        !targetState.sanctionedAgainst;

      const isIllegalAttack = isAct1IllegalCore || isAct2Unsanctioned;

      let usedCovertDeniability = false;
      let triggeredTraitor = false;
      const nextFavors = { ...ministerFavors };
      let nextGuardTarget = guardDispatchedAt;

      if (isIllegalAttack) {
        if (actInfo.act === 1 && plausibleDeniabilityActive) {
          usedCovertDeniability = true;
          setPlausibleDeniabilityActive(false);
          showNotice('Covert attack via Plausible Deniability — Traitor Penalty avoided!');
        } else {
          triggeredTraitor = true;
          nextFavors[playerMinisterId] = Math.max(
            0,
            nextFavors[playerMinisterId] - TRAITOR_FAVOR_PENALTY
          );
          setMinisterFavors(nextFavors);
          nextGuardTarget = playerMinisterId;
          setGuardDispatchedAt(playerMinisterId);
          showNotice(
            isAct2Unsanctioned
              ? `Unsanctioned Invasion! -${TRAITOR_FAVOR_PENALTY} Favor (Buy a Royal Writ first).`
              : `Traitor Penalty! -${TRAITOR_FAVOR_PENALTY} Favor. Royal Guard dispatched!`
          );
          appendChronicle(
            month,
            `Traitor penalty incurred for attacking ${targetDef.name}!`,
            'war'
          );
        }
      }

      const defenderArmy = (Object.values(armiesRef.current) as ArmyState[]).find(
        (a) => a.id !== playerMinisterId && a.provinceId === targetId
      );

      const isHostileWalled =
        targetDef.maxFortification > 0 &&
        targetState.fortification > 0 &&
        targetState.owner !== null &&
        targetState.owner !== playerMinisterId;

      if (isHostileWalled && !defenderArmy) {
        playerArmy.provinceId = targetId;
        targetState.besiegedBy = playerMinisterId;
        setSelectedProvinceId(targetId);
        setBoardVersion((v) => v + 1);
        soundFX.playLand();
        showNotice(
          `Siege started at ${targetDef.name} (${targetState.fortification} fortification remaining).`
        );
        appendChronicle(month, `Besieged walled city of ${targetDef.name}.`, 'war');
        persistGame({
          gold: nextGold,
          ministerFavors: nextFavors,
          plausibleDeniabilityActive: usedCovertDeniability
            ? false
            : plausibleDeniabilityActive,
          guardDispatchedAt: nextGuardTarget,
        });
        return;
      }

      if (defenderArmy) {
        playerArmy.provinceId = targetId;
        if (isHostileWalled) {
          targetState.besiegedBy = playerMinisterId;
        }
        const activeMods: string[] = [];
        if (targetState.bribedMoralePenalty) activeMods.push('Bribed Gatekeeper (-15% Def Morale)');
        if (usedCovertDeniability) activeMods.push('Plausible Deniability (No General)');
        if (warHornActive) activeMods.push('Aksumite War Horn (+15% Atk Morale)');

        const attackerMods: string[] = [];
        if ((supplyDistances[targetId] ?? 99) > supplyLimit || forcedMarchActive) {
          attackerMods.push('Fatigued');
        }
        if (usedCovertDeniability) attackerMods.push('No General');
        if (warHornActive) attackerMods.push('War Horn (+15% Morale)');
        if (reach.isSeaCrossing) attackerMods.push('Amphibious Landing');
        if (isHostileWalled) attackerMods.push('Wall Assault');

        const defenderMods: string[] = [];
        if (targetState.bribedMoralePenalty) defenderMods.push('Bribed Gatekeeper');
        if (targetState.fortification > 0) defenderMods.push('Fortified Walls');

        soundFX.playClash();
        setClash({
          provinceId: targetId,
          originProvinceId: originId,
          attackerId: playerMinisterId,
          defenderId: defenderArmy.id,
          seaTollPaid: reach.seaCost,
          wasIllegalCoreAttack: triggeredTraitor,
          isImmediateAssault: isHostileWalled,
          withoutGeneral: usedCovertDeniability,
          defenderMoralePenaltyPct: targetState.bribedMoralePenalty ? 15 : 0,
          attackerMoraleBonusPct: warHornActive ? 15 : 0,
          activeModifiers: activeMods,
          attackerModifiers: attackerMods,
          defenderModifiers: defenderMods,
        });
        setBoardVersion((v) => v + 1);
        return;
      }

      // Unoccupied territory: Frontier starts at 0/3 control
      playerArmy.provinceId = targetId;
      if (targetState.tier !== 'Frontier' && targetState.owner === null) {
        targetState.owner = playerMinisterId;
      }
      setSelectedProvinceId(targetId);
      setBoardVersion((v) => v + 1);
      soundFX.playLand();

      if (targetState.tier === 'Frontier' && targetState.owner !== playerMinisterId) {
        showNotice(
          `Entered ${targetDef.name} (0/3 Influence). Station troops or Sway Bloc to claim tax.`
        );
      }

      const win = checkVictoryConditions(nextFavors[playerMinisterId], playerMinisterId);
      if (win) {
        setVictoryReason(win);
        setScreen('GAME_OVER');
        clearSavedReign();
      } else {
        persistGame({
          gold: nextGold,
          ministerFavors: nextFavors,
          plausibleDeniabilityActive: usedCovertDeniability
            ? false
            : plausibleDeniabilityActive,
          guardDispatchedAt: nextGuardTarget,
        });
      }
    },
    [
      clash,
      screen,
      playerMinisterId,
      gold,
      actInfo.act,
      ministerFavors,
      guardDispatchedAt,
      plausibleDeniabilityActive,
      warHornActive,
      forcedMarchActive,
      supplyDistances,
      supplyLimit,
      month,
      appendChronicle,
      showNotice,
      checkVictoryConditions,
      persistGame,
    ]
  );

  const handleResolveClash = useCallback(
    (winner: 'attacker' | 'defender', result?: BattleResolutionResult) => {
      if (!clash) return;
      const { provinceId, originProvinceId, attackerId, defenderId } = clash;
      const targetState = provinceStatesRef.current[provinceId];
      targetState.bribedMoralePenalty = false;
      setClash(null);
      setWarHornActive(false);

      // Apply exact surviving troop counts when imported from Lines of Battle
      if (result?.attackerUnits) {
        applySurvivingRoster(armiesRef.current[attackerId], result.attackerUnits);
      }
      if (
        result?.defenderUnits &&
        (defenderId !== 'royal_guard' ||
          armiesRef.current[defenderId].provinceId === provinceId)
      ) {
        applySurvivingRoster(armiesRef.current[defenderId], result.defenderUnits);
      }

      let nextTrophies = trophies;
      let nextGold = gold;
      const prov = PROVINCES[provinceId];
      const defenderMeta =
        defenderId === 'royal_guard' ? ROYAL_GUARD_META : MINISTERS[defenderId];

      if (winner === 'attacker') {
        const allNeighbors = [...prov.landNeighbors, ...prov.seaNeighbors];
        const occupied = new Set(
          Object.values(armiesRef.current).map((a) => a.provinceId)
        );
        const retreatTarget =
          allNeighbors.find((nId) => !occupied.has(nId)) ?? allNeighbors[0];

        if (retreatTarget && armiesRef.current[defenderId].provinceId === provinceId) {
          armiesRef.current[defenderId].provinceId = retreatTarget;
        }
        if (!result?.defenderUnits) {
          removeTroopsFromArmy(armiesRef.current[defenderId], 2);
        }

        const prevFort = targetState.fortification;
        const nextFort = prevFort > 0 ? Math.max(0, prevFort - 1) : 0;
        targetState.fortification = nextFort;

        const captured = nextFort === 0;
        if (captured) {
          targetState.owner = attackerId;
          targetState.besiegedBy = null;
          targetState.sanctionedAgainst = false;
          targetState.stelaBuildTurnsLeft = 0;
          if (targetState.tier === 'Frontier') {
            targetState.blocs = { nobles: null, merchants: null, clergy: null };
          }
        } else {
          targetState.besiegedBy = attackerId;
        }

        if (attackerId === playerMinisterId) {
          nextTrophies = trophies + 1;
          setTrophies(nextTrophies);
        }
        if (defenderId !== 'royal_guard') {
          setLastDefeatedRival(defenderId);
        }
        if (activeDecree === 'CALL_TO_CRUSADE' && captured) {
          nextGold += 25;
          setGold(nextGold);
        }
        setSelectedProvinceId(provinceId);
        soundFX.playMonthTurn();
        showNotice(
          captured
            ? `Victory at ${prov.name}! Province captured & +1 War Trophy${
                activeDecree === 'CALL_TO_CRUSADE' ? ' (+25G Crusade Plunder)' : ''
              }.`
            : `Victory at ${prov.name}! Walls reduced to Fortification ${nextFort} (siege continues) & +1 War Trophy.`
        );
        appendChronicle(
          month,
          captured
            ? `Captured ${prov.name} in battle!`
            : `Breached 1 wall level at ${prov.name} (${nextFort} remaining).`,
          'war'
        );
      } else {
        targetState.besiegedBy = null;
        armiesRef.current[attackerId].provinceId = originProvinceId;
        if (!result?.attackerUnits) {
          removeTroopsFromArmy(armiesRef.current[attackerId], 2);
        }
        if (defenderId === playerMinisterId) {
          nextTrophies = trophies + 1;
          setTrophies(nextTrophies);
        }
        setSelectedProvinceId(originProvinceId);
        soundFX.playLand();
        showNotice(
          result?.attackerUnits
            ? `Repulsed at ${prov.name}! ${defenderMeta.shortTitle} claims War Trophy; survivors fell back.`
            : `Repulsed at ${prov.name}! Returned to origin (-2 Troops).`
        );
        appendChronicle(
          month,
          `${defenderMeta.shortTitle} repulsed assault on ${prov.name} (War Trophy awarded).`,
          'war'
        );
      }

      setBoardVersion((v) => v + 1);
      const win = checkVictoryConditions(favor, playerMinisterId);
      if (win) {
        setVictoryReason(win);
        setScreen('GAME_OVER');
        if (!tutorialActive) clearSavedReign();
      } else {
        persistGame({ trophies: nextTrophies, gold: nextGold, warHornActive: false });
      }

      if (tutorialActive && tutorialStep === 5) {
        setTutorialClashResolved(true);
      }
    },
    [
      clash,
      trophies,
      gold,
      activeDecree,
      favor,
      playerMinisterId,
      month,
      tutorialActive,
      tutorialStep,
      appendChronicle,
      showNotice,
      checkVictoryConditions,
      persistGame,
    ]
  );

  // Recruit authentic Aksumite unit type
  const handleRecruitUnit = useCallback(
    (provId: ProvinceId, unitType: UnitType) => {
      const unitDef = UNIT_DEFS[unitType];
      if (gold < unitDef.costGold) return;
      const st = provinceStatesRef.current[provId];
      if (
        armiesRef.current[playerMinisterId].provinceId !== provId ||
        st.owner !== playerMinisterId
      ) {
        return;
      }
      const nextGold = gold - unitDef.costGold;
      addUnitToRoster(armiesRef.current[playerMinisterId], unitType, unitDef.countPerRecruit);
      setGold(nextGold);
      setBoardVersion((v) => v + 1);
      soundFX.playPickup();
      showNotice(
        `Mustered +${unitDef.countPerRecruit} ${unitDef.name} at ${PROVINCES[provId].name}.`
      );
      persistGame({ gold: nextGold });
      if (tutorialActive && tutorialStep === 2 && provId === 'adulis') {
        setTutorialStep(3);
        setActiveArmySelected(true);
      }
    },
    [gold, playerMinisterId, tutorialActive, tutorialStep, showNotice, persistGame]
  );

  const handleSwayBloc = useCallback(
    (provId: ProvinceId) => {
      const swayCost = activeDecree === 'ROYAL_INSPECTION' ? 10 : SWAY_BLOC_COST;
      if (swayedThisTurn || gold < swayCost) return;
      const st = provinceStatesRef.current[provId];
      if (
        st.tier !== 'Frontier' ||
        armiesRef.current[playerMinisterId].provinceId !== provId
      ) {
        return;
      }
      if (!swayOnePip(st, playerMinisterId)) return;

      const nextGold = gold - swayCost;
      setGold(nextGold);
      setSwayedThisTurn(true);
      setBoardVersion((v) => v + 1);
      soundFX.playMonthTurn();

      const pips = countMinisterBlocs(st.blocs, playerMinisterId);
      showNotice(
        pips === 3
          ? `${PROVINCES[provId].name} reached 3/3 Pips and became a fortified Core!`
          : `Swayed local bloc at ${PROVINCES[provId].name} (${pips}/3 Pips).`
      );
      persistGame({ gold: nextGold, swayedThisTurn: true });
      if (tutorialActive && tutorialStep === 3 && provId === 'qohaito') {
        setTutorialStep(4);
      }
    },
    [swayedThisTurn, gold, activeDecree, playerMinisterId, tutorialActive, tutorialStep, showNotice, persistGame]
  );

  const handleBuyWrit = useCallback(
    (provId: ProvinceId) => {
      if (actInfo.act !== 2 || gold < WRIT_COST) return;
      const st = provinceStatesRef.current[provId];
      if (
        st.owner === null ||
        st.owner === playerMinisterId ||
        st.owner === 'royal_guard' ||
        st.sanctionedAgainst
      ) {
        return;
      }
      const nextGold = gold - WRIT_COST;
      st.sanctionedAgainst = true;
      setGold(nextGold);
      setBoardVersion((v) => v + 1);
      soundFX.playMonthTurn();
      showNotice(`Royal Writ of Sanction sealed on ${PROVINCES[provId].name}.`);
      appendChronicle(month, `Sealed Royal Writ against ${PROVINCES[provId].name}.`, 'info');
      persistGame({ gold: nextGold });
    },
    [actInfo.act, gold, playerMinisterId, month, appendChronicle, showNotice, persistGame]
  );

  const handleImmediateAssault = useCallback(
    (provId: ProvinceId) => {
      const st = provinceStatesRef.current[provId];
      if (st.besiegedBy !== playerMinisterId) return;
      const defenderArmy = (Object.values(armiesRef.current) as ArmyState[]).find(
        (a) => a.id !== playerMinisterId && a.provinceId === provId
      );
      const activeMods: string[] = ['Immediate Wall Assault'];
      if (st.bribedMoralePenalty) activeMods.push('Bribed Gatekeeper (-15% Def Morale)');
      if (warHornActive) activeMods.push('Aksumite War Horn (+15% Atk Morale)');

      const attackerMods: string[] = ['Wall Assault'];
      if ((supplyDistances[provId] ?? 99) > supplyLimit || forcedMarchActive) {
        attackerMods.push('Fatigued');
      }
      if (warHornActive) attackerMods.push('War Horn (+15% Morale)');

      const defenderMods: string[] = [];
      if (st.bribedMoralePenalty) defenderMods.push('Bribed Gatekeeper');
      if (st.fortification > 0) defenderMods.push('Fortified Walls');

      soundFX.playClash();
      setClash({
        provinceId: provId,
        originProvinceId: provId,
        attackerId: playerMinisterId,
        defenderId: defenderArmy ? defenderArmy.id : 'royal_guard',
        seaTollPaid: 0,
        wasIllegalCoreAttack: false,
        isImmediateAssault: true,
        withoutGeneral: false,
        defenderMoralePenaltyPct: st.bribedMoralePenalty ? 15 : 0,
        attackerMoraleBonusPct: warHornActive ? 15 : 0,
        activeModifiers: activeMods,
        attackerModifiers: attackerMods,
        defenderModifiers: defenderMods,
      });
    },
    [playerMinisterId, warHornActive, supplyDistances, supplyLimit, forcedMarchActive]
  );

  // Pillar 1: Erect Monolithic Stela (2 turns to build -> +12 Favor & +2/turn)
  const handleErectStela = useCallback(
    (provId: ProvinceId) => {
      const st = provinceStatesRef.current[provId];
      const baseCost =
        playerMinisterId === 'keeper_stelae' ? STELA_BASE_COST / 2 : STELA_BASE_COST;
      const cost = baseCost + (activeDecree === 'CALL_TO_CRUSADE' ? 30 : 0);
      if (
        st.owner !== playerMinisterId ||
        st.hasStela ||
        st.stelaBuildTurnsLeft > 0 ||
        gold < cost
      ) {
        return;
      }

      const nextGold = gold - cost;
      st.stelaBuildTurnsLeft = 2;
      setGold(nextGold);
      setBoardVersion((v) => v + 1);
      soundFX.playMonthTurn();
      showNotice(
        `Monolithic Stela foundations laid at ${PROVINCES[provId].name} (2 turns to complete).`
      );
      appendChronicle(month, `Started Granite Stela in ${PROVINCES[provId].name}.`, 'favor');
      persistGame({ gold: nextGold });
      if (tutorialActive && tutorialStep === 4) {
        setTutorialStep(5);
        setActiveArmySelected(true);
      }
    },
    [
      playerMinisterId,
      activeDecree,
      gold,
      month,
      tutorialActive,
      tutorialStep,
      appendChronicle,
      showNotice,
      persistGame,
    ]
  );

  // Pillar 2: Royal Tribute Caravans
  const handleRoyalTribute = useCallback(() => {
    const cost = ownsRedSeaPort
      ? TRIBUTE_BASE_COST
      : TRIBUTE_BASE_COST + tributeCount * TRIBUTE_ESCALATION;
    if (gold < cost) return;

    const { actualGain, isRepeat } = computeFavorWithFriction('TRIBUTE', 15);
    const nextGold = gold - cost;
    const nextPlayerFavor = Math.min(100, favor + actualGain);
    const nextFavors = { ...ministerFavors, [playerMinisterId]: nextPlayerFavor };
    const nextTributeCount = tributeCount + 1;

    setGold(nextGold);
    setMinisterFavors(nextFavors);
    setTributeCount(nextTributeCount);
    setLastFavorActionType('TRIBUTE');
    setLastFavorActionTurn(month);
    soundFX.playMonthTurn();
    showNotice(
      `Royal Tribute presented (-${cost}G): +${actualGain} Favor${
        isRepeat ? ' (50% Repeat Penalty)' : ''
      }!`
    );

    const win = checkVictoryConditions(nextPlayerFavor, playerMinisterId);
    if (win) {
      setVictoryReason(win);
      setScreen('GAME_OVER');
      clearSavedReign();
    } else {
      persistGame({
        gold: nextGold,
        ministerFavors: nextFavors,
        tributeCount: nextTributeCount,
        lastFavorActionType: 'TRIBUTE',
        lastFavorActionTurn: month,
      });
    }
  }, [
    ownsRedSeaPort,
    tributeCount,
    gold,
    computeFavorWithFriction,
    favor,
    ministerFavors,
    playerMinisterId,
    month,
    showNotice,
    checkVictoryConditions,
    persistGame,
  ]);

  // Pillar 3: Parade War Spoils (+18 Favor, -10 Rival Favor)
  const handleExchangeSpoils = useCallback(() => {
    if (trophies <= 0) return;

    const { actualGain, isRepeat } = computeFavorWithFriction('SPOILS', 18);
    const nextTrophies = trophies - 1;
    const nextPlayerFavor = Math.min(100, favor + actualGain);
    const nextFavors = { ...ministerFavors, [playerMinisterId]: nextPlayerFavor };

    const victimId =
      lastDefeatedRival ??
      MINISTER_ORDER.filter((m) => m !== playerMinisterId).sort(
        (a, b) => nextFavors[b] - nextFavors[a]
      )[0];
    if (victimId) {
      nextFavors[victimId] = Math.max(0, nextFavors[victimId] - 10);
    }

    setTrophies(nextTrophies);
    setMinisterFavors(nextFavors);
    setLastFavorActionType('SPOILS');
    setLastFavorActionTurn(month);
    soundFX.playMonthTurn();
    showNotice(
      `Paraded War Spoils: +${actualGain} Favor (-10 Favor to ${MINISTERS[victimId].shortTitle})${
        isRepeat ? ' [50% Repeat Penalty]' : ''
      }!`
    );
    appendChronicle(
      month,
      `Triumph parade stripped -10 Favor from ${MINISTERS[victimId].shortTitle}.`,
      'favor'
    );

    const win = checkVictoryConditions(nextPlayerFavor, playerMinisterId);
    if (win) {
      setVictoryReason(win);
      setScreen('GAME_OVER');
      clearSavedReign();
    } else {
      persistGame({
        trophies: nextTrophies,
        ministerFavors: nextFavors,
        lastFavorActionType: 'SPOILS',
        lastFavorActionTurn: month,
      });
    }
  }, [
    trophies,
    computeFavorWithFriction,
    favor,
    ministerFavors,
    playerMinisterId,
    lastDefeatedRival,
    month,
    appendChronicle,
    showNotice,
    checkVictoryConditions,
    persistGame,
  ]);

  // Pillar 4: Claim Negus Obsession (+25 Favor + Bonus Royal Relic Card)
  const handleClaimObsession = useCallback(() => {
    if (obsessionClaimed || !obsessionProgress.complete) return;
    const { actualGain, isRepeat } = computeFavorWithFriction(
      'OBSESSION',
      activeObsession.rewardFavor
    );
    const nextPlayerFavor = Math.min(100, favor + actualGain);
    const nextFavors = { ...ministerFavors, [playerMinisterId]: nextPlayerFavor };
    const relic = drawRelicCard(month + obsessionIndex);
    const nextHand =
      hand.length < MAX_HAND_SIZE ? [...hand, relic] : [...hand.slice(1), relic];

    setMinisterFavors(nextFavors);
    setObsessionClaimed(true);
    setHand(nextHand);
    setLastFavorActionType('OBSESSION');
    setLastFavorActionTurn(month);
    soundFX.playMonthTurn();
    showNotice(
      `Obsession fulfilled! +${actualGain} Favor & earned ${relic.title}${
        isRepeat ? ' (50% Repeat Penalty)' : ''
      }.`
    );
    appendChronicle(month, `Fulfilled "${activeObsession.title}" for +${actualGain} Favor.`, 'favor');

    const win = checkVictoryConditions(nextPlayerFavor, playerMinisterId);
    if (win) {
      setVictoryReason(win);
      setScreen('GAME_OVER');
      clearSavedReign();
    } else {
      persistGame({
        ministerFavors: nextFavors,
        obsessionClaimed: true,
        hand: nextHand,
        lastFavorActionType: 'OBSESSION',
        lastFavorActionTurn: month,
      });
    }
  }, [
    obsessionClaimed,
    obsessionProgress.complete,
    computeFavorWithFriction,
    activeObsession,
    favor,
    ministerFavors,
    playerMinisterId,
    month,
    obsessionIndex,
    hand,
    appendChronicle,
    showNotice,
    checkVictoryConditions,
    persistGame,
  ]);

  // End Month Turn Loop
  const handleEndMonth = useCallback(() => {
    if (clash || screen !== 'PLAYING') return;

    soundFX.playMonthTurn();
    const states = provinceStatesRef.current;
    const playerArmy = armiesRef.current[playerMinisterId];
    const nextFavors = { ...ministerFavors };
    let nextLastFavorType = lastFavorActionType;
    let nextLastFavorTurn = lastFavorActionTurn;

    // 1. Stationed troops sway 1 Frontier pip automatically & decrement Spy reveal timers
    const stationedSt = states[playerArmy.provinceId];
    if (stationedSt.tier === 'Frontier') {
      swayOnePip(stationedSt, playerMinisterId);
    }
    for (const prov of PROVINCE_LIST) {
      if (states[prov.id].revealedTurnsLeft > 0) {
        states[prov.id].revealedTurnsLeft -= 1;
      }
    }

    // 2. Multi-turn Sieges (-1 Fortification/turn)
    for (const prov of PROVINCE_LIST) {
      const st = states[prov.id];
      if (st.besiegedBy && st.fortification > 0) {
        st.fortification = Math.max(0, st.fortification - 1);
        if (st.fortification === 0 && st.besiegedBy === playerMinisterId) {
          st.owner = playerMinisterId;
          st.besiegedBy = null;
          showNotice(`${prov.name}'s fortifications breached! Territory claimed.`);
          appendChronicle(month, `Breached walls and claimed ${prov.name}.`, 'war');
        }
      }
    }

    // 3. Advance 2-Turn Stela Construction
    let completedStelaBonus = 0;
    for (const prov of PROVINCE_LIST) {
      const st = states[prov.id];
      if (st.owner === playerMinisterId && st.stelaBuildTurnsLeft > 0) {
        st.stelaBuildTurnsLeft -= 1;
        if (st.stelaBuildTurnsLeft === 0) {
          st.hasStela = true;
          const baseStelaGain = activeDecree === 'MONUMENT_MANIA' ? 24 : 12;
          const repeat =
            nextLastFavorType === 'STELA' && month - nextLastFavorTurn <= 1;
          const gain = repeat ? Math.floor(baseStelaGain * 0.5) : baseStelaGain;
          completedStelaBonus += gain;
          nextLastFavorType = 'STELA';
          nextLastFavorTurn = month;
          showNotice(`Granite Stela completed at ${prov.name}: +${gain} Favor!`);
          appendChronicle(month, `Completed Granite Stela at ${prov.name} (+${gain} Favor).`, 'favor');
        }
      }
    }
    setLastFavorActionType(nextLastFavorType);
    setLastFavorActionTurn(nextLastFavorTurn);

    // 4. Tax income (+30% Mint-Master, +50% Ports on Merchant Jubilee, -20% Debase Coinage)
    let baseIncome = 0;
    for (const prov of PROVINCE_LIST) {
      const mult = getTaxMultiplier(states[prov.id], playerMinisterId);
      if (mult > 0) {
        let yieldGold = prov.goldYield * mult;
        if (activeDecree === 'MERCHANT_JUBILEE' && prov.isPort) {
          yieldGold *= 1.5;
        }
        baseIncome += yieldGold;
      }
    }
    if (playerMinisterId === 'mint_master') baseIncome *= 1.3;
    if (debasementTurnsLeft > 0) baseIncome *= 0.8;
    const nextDebasement = Math.max(0, debasementTurnsLeft - 1);
    setDebasementTurnsLeft(nextDebasement);

    let nextGold = gold + Math.round(baseIncome);

    // 5. Stelae passive Favor (+2/turn per owned completed Stela, doubled during Monument Mania)
    const ownedStelae = PROVINCE_LIST.filter(
      (p) => states[p.id].owner === playerMinisterId && states[p.id].hasStela
    ).length;
    const stelaPerTurn = activeDecree === 'MONUMENT_MANIA' ? 4 : 2;
    let nextPlayerFavor = Math.min(
      100,
      nextFavors[playerMinisterId] + completedStelaBonus + ownedStelae * stelaPerTurn
    );

    // Royal Jealousy decay (-3/turn at 75+ Favor until reaching 100 or dropping below 75)
    if (nextPlayerFavor >= 75 && nextPlayerFavor < 100) {
      nextPlayerFavor = Math.max(0, nextPlayerFavor - 3);
    }
    nextFavors[playerMinisterId] = nextPlayerFavor;

    // 6. Supply Attrition (-1 Troop if > supplyLimit steps from friendly Core/Port)
    const distMap = computeSupplyDistances(playerMinisterId, states);
    if ((distMap[playerArmy.provinceId] ?? 99) > supplyLimit && playerArmy.troops > 1) {
      removeTroopsFromArmy(playerArmy, 1);
      appendChronicle(month, 'Supply attrition cost 1 unit on the frontier.', 'warning');
    }

    // 7. Check victory or Month 18 completion
    const immediateWin = checkVictoryConditions(nextPlayerFavor, playerMinisterId);
    if (immediateWin) {
      setGold(nextGold);
      setMinisterFavors(nextFavors);
      setVictoryReason(immediateWin);
      setScreen('GAME_OVER');
      clearSavedReign();
      return;
    }

    if (month >= MAX_MONTHS) {
      setGold(nextGold);
      setMinisterFavors(nextFavors);
      setVictoryReason('REGENCY_SCORE');
      setScreen('GAME_OVER');
      clearSavedReign();
      return;
    }

    const nextMonth = month + 1;

    // 8. Smart Rival AI Turns & Chronicle logging
    const reserved = new Set<ProvinceId>(
      Object.values(armiesRef.current).map((a) => a.provinceId)
    );
    const nextAct = getActForMonth(nextMonth).act;

    MINISTER_ORDER.forEach((rivalId, idx) => {
      if (rivalId === playerMinisterId) return;
      const rArmy = armiesRef.current[rivalId];
      const currProv = PROVINCES[rArmy.provinceId];
      const currSt = states[rArmy.provinceId];
      const rivalMeta = MINISTERS[rivalId];

      // Stay & consolidate Frontier if standing in one with < 3 pips
      if (currSt.tier === 'Frontier' && countMinisterBlocs(currSt.blocs, rivalId) < 3) {
        swayOnePip(currSt, rivalId);
        appendChronicle(
          nextMonth,
          `${rivalMeta.shortTitle} swayed influence in ${currProv.name}.`,
          'info'
        );
      } else {
        const allNeighbors = [...currProv.landNeighbors, ...currProv.seaNeighbors];
        const candidates = allNeighbors.filter(
          (nId) =>
            !reserved.has(nId) &&
            (nextAct === 3 ||
              states[nId].owner === null ||
              states[nId].owner === rivalId ||
              states[nId].tier === 'Frontier')
        );
        if (candidates.length > 0) {
          // Prioritize unclaimed Frontiers or incomplete Frontiers
          candidates.sort((a, b) => {
            const score = (id: ProvinceId) => {
              const s = states[id];
              if (s.owner === null) return 3;
              if (s.tier === 'Frontier' && s.owner !== rivalId) return 2;
              if (s.owner !== rivalId) return 1;
              return 0;
            };
            return score(b) - score(a);
          });
          const pick = candidates[0] ?? candidates[(month + idx) % candidates.length];
          reserved.delete(rArmy.provinceId);
          reserved.add(pick);
          rArmy.provinceId = pick;
          const destSt = states[pick];
          if (destSt.tier === 'Frontier') {
            swayOnePip(destSt, rivalId);
          } else if (destSt.owner === null) {
            destSt.owner = rivalId;
          }
          appendChronicle(
            nextMonth,
            `${rivalMeta.shortTitle} marched into ${PROVINCES[pick].name}.`,
            'info'
          );
        }
      }

      // Rival recruits slowly & gains modest Favor
      if (nextMonth % 2 === 0 && rArmy.troops < 18) {
        addUnitToRoster(rArmy, 'highland_spearmen', 1);
      }
      const rivalStelae = PROVINCE_LIST.filter(
        (p) => states[p.id].owner === rivalId && states[p.id].hasStela
      ).length;
      nextFavors[rivalId] = Math.min(95, nextFavors[rivalId] + 2 + rivalStelae * 2);
    });

    if (guardDispatchedAt) {
      const guardArmy = armiesRef.current.royal_guard;
      const offenderProv = armiesRef.current[guardDispatchedAt].provinceId;
      const step = findNextStepToward(guardArmy.provinceId, offenderProv);
      if (step && !reserved.has(step)) {
        guardArmy.provinceId = step;
        appendChronicle(
          nextMonth,
          `Royal Guard pursued traitor toward ${PROVINCES[step].name}.`,
          'war'
        );
      }
    }

    // 9. Rotate Negus Obsession every 3 months (Months 4, 7, 10, 13, 16)
    let nextObsessionIdx = obsessionIndex;
    let nextObsessionClaimed = obsessionClaimed;
    if ((nextMonth - 1) % 3 === 0) {
      nextObsessionIdx = (obsessionIndex + 1) % NEGUS_OBSESSIONS.length;
      nextObsessionClaimed = false;
      appendChronicle(
        nextMonth,
        `New Negus Obsession: "${NEGUS_OBSESSIONS[nextObsessionIdx].title}".`,
        'favor'
      );
    }

    // 10. Draw 1 Court Card (up to 5) & roll Mad Negus Decree for the new month
    let nextHand = hand;
    if (hand.length < MAX_HAND_SIZE) {
      nextHand = [...hand, drawRandomCard(nextMonth * 100 + hand.length)];
      setHand(nextHand);
    }

    const nextDecree =
      DECREE_ORDER[Math.floor(Math.random() * DECREE_ORDER.length)];
    const decreeRes = applyDecreeImmediateEffects(
      nextDecree,
      nextGold,
      nextFavors,
      playerMinisterId,
      nextMonth
    );
    nextGold = decreeRes.nextGold;

    setMonth(nextMonth);
    setGold(nextGold);
    setMinisterFavors(decreeRes.nextFavors);
    setActiveDecree(nextDecree);
    setObsessionIndex(nextObsessionIdx);
    setObsessionClaimed(nextObsessionClaimed);
    setSwayedThisTurn(false);
    setPlayedCardThisTurn(false);
    setForcedMarchActive(false);
    setBoardVersion((v) => v + 1);

    if (tutorialActive && tutorialStep === 5 && tutorialClashResolved) {
      setDecreeModalOpen(false);
      setTutorialStep(6);
    } else {
      setDecreeModalOpen(true);
    }

    persistGame({
      month: nextMonth,
      gold: nextGold,
      ministerFavors: decreeRes.nextFavors,
      debasementTurnsLeft: nextDebasement,
      activeDecree: nextDecree,
      obsessionIndex: nextObsessionIdx,
      obsessionClaimed: nextObsessionClaimed,
      hand: nextHand,
      swayedThisTurn: false,
      playedCardThisTurn: false,
      forcedMarchActive: false,
      lastFavorActionType: nextLastFavorType,
      lastFavorActionTurn: nextLastFavorTurn,
    });
  }, [
    clash,
    screen,
    playerMinisterId,
    ministerFavors,
    lastFavorActionType,
    lastFavorActionTurn,
    activeDecree,
    debasementTurnsLeft,
    gold,
    supplyLimit,
    month,
    guardDispatchedAt,
    obsessionIndex,
    obsessionClaimed,
    hand,
    tutorialActive,
    tutorialStep,
    tutorialClashResolved,
    applyDecreeImmediateEffects,
    appendChronicle,
    checkVictoryConditions,
    showNotice,
    persistGame,
  ]);

  // Canvas Pointer & Wheel Events
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isPanningRef.current = true;
    didDragRef.current = false;
    pointerDownPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      camX: cameraRef.current.x,
      camY: cameraRef.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current && pointerDownPosRef.current) {
      const dx = e.clientX - pointerDownPosRef.current.x;
      const dy = e.clientY - pointerDownPosRef.current.y;
      if (Math.hypot(dx, dy) > 6) {
        didDragRef.current = true;
        cameraRef.current.x = pointerDownPosRef.current.camX + dx;
        cameraRef.current.y = pointerDownPosRef.current.camY + dy;
        setCameraVersion((v) => v + 1);
      }
    }

    const { x, y } = screenToMap(e.clientX, e.clientY);
    const hit = findProvinceAt(x, y);
    const nextHover = hit ? hit.id : null;
    if (nextHover !== hoveredProvinceId) {
      setHoveredProvinceId(nextHover);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasDrag = didDragRef.current;
    isPanningRef.current = false;
    pointerDownPosRef.current = null;
    didDragRef.current = false;

    if (wasDrag || screen !== 'PLAYING') return;

    const { x, y } = screenToMap(e.clientX, e.clientY);
    const clickedProv = findProvinceAt(x, y);
    if (!clickedProv) {
      setSelectedProvinceId(null);
      return;
    }

    if (targetingCardUid) {
      applyTargetedCardToProvince(clickedProv.id);
      return;
    }

    const playerArmy = armiesRef.current[playerMinisterId];
    if (clickedProv.id === playerArmy.provinceId) {
      setActiveArmySelected((s) => !s);
      setSelectedProvinceId(clickedProv.id);
      if (tutorialActive && tutorialStep === 1 && clickedProv.id === 'adulis') {
        setTutorialStep(2);
      }
      soundFX.playPickup();
      return;
    }

    const reach = reachableMap.get(clickedProv.id);
    if (activeArmySelected && reach) {
      handleMoveToProvince(clickedProv.id, reach);
    } else {
      setSelectedProvinceId(clickedProv.id);
      if (tutorialActive && tutorialStep === 1 && clickedProv.id === 'adulis') {
        setTutorialStep(2);
      }
      soundFX.playSelectProvince();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const cam = cameraRef.current;
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextScale = Math.max(0.65, Math.min(2.2, cam.scale * zoomFactor));
    const ratio = nextScale / cam.scale;

    cam.x = mouseX - (mouseX - cam.x) * ratio;
    cam.y = mouseY - (mouseY - cam.y) * ratio;
    cam.scale = nextScale;
    setCameraVersion((v) => v + 1);
  };

  const handleZoomStep = (factor: number) => {
    const container = containerRef.current;
    if (!container) return;
    const cx = container.clientWidth / 2;
    const cy = container.clientHeight / 2;
    const cam = cameraRef.current;
    const nextScale = Math.max(0.65, Math.min(2.2, cam.scale * factor));
    const ratio = nextScale / cam.scale;
    cam.x = cx - (cx - cam.x) * ratio;
    cam.y = cy - (cy - cam.y) * ratio;
    cam.scale = nextScale;
    setCameraVersion((v) => v + 1);
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundFX.muted = next;
    setMuted(next);
  };

  const controlledCount = useMemo(() => {
    return PROVINCE_LIST.filter(
      (p) => provinceStatesRef.current[p.id].owner === playerMinisterId
    ).length;
  }, [playerMinisterId, boardVersion]);

  const coreCount = useMemo(() => {
    return PROVINCE_LIST.filter((p) => {
      const st = provinceStatesRef.current[p.id];
      return (
        st.owner === playerMinisterId &&
        (st.tier === 'Home Core' || st.tier === 'Core' || st.tier === 'Imperial Capital')
      );
    }).length;
  }, [playerMinisterId, boardVersion]);

  const activeProvince = selectedProvinceId ? PROVINCES[selectedProvinceId] : null;
  const activeProvinceState = selectedProvinceId
    ? provinceStatesRef.current[selectedProvinceId]
    : null;

  const stationedEnemyInActive = useMemo(() => {
    if (!selectedProvinceId) return null;
    return (
      (Object.values(armiesRef.current) as ArmyState[]).find(
        (a) => a.id !== playerMinisterId && a.provinceId === selectedProvinceId
      ) ?? null
    );
  }, [selectedProvinceId, playerMinisterId, boardVersion]);

  const activeProvinceScouted = useMemo(() => {
    if (!selectedProvinceId) return false;
    return isAdjacentToPlayerTerritory(
      selectedProvinceId,
      playerMinisterId,
      provinceStatesRef.current,
      armiesRef.current[playerMinisterId].provinceId
    );
  }, [selectedProvinceId, playerMinisterId, boardVersion]);

  const cursorClass = targetingCardUid
    ? 'cursor-crosshair'
    : hoveredProvinceId && reachableMap.has(hoveredProvinceId)
      ? 'cursor-pointer'
      : 'cursor-grab';

  const savedSummary = savedReign
    ? `${MINISTERS[savedReign.playerMinisterId].shortTitle} · Month ${savedReign.month}/18`
    : undefined;

  // Derive visual tutorial coach highlights
  const playerArmyPos = armiesRef.current[playerMinisterId].provinceId;
  let tutorialHighlightProvinceId: ProvinceId | null = null;
  let tutorialHighlightAction: 'recruit' | 'sway' | 'stela' | null = null;
  let tutorialHighlightHand = false;
  let tutorialHighlightEndMonth = false;
  let tutorialSubHint: string | undefined;

  if (tutorialActive && screen === 'PLAYING') {
    if (tutorialStep === 1) {
      tutorialHighlightProvinceId = 'adulis';
    } else if (tutorialStep === 2) {
      if (selectedProvinceId !== 'adulis') {
        tutorialHighlightProvinceId = 'adulis';
        tutorialSubHint = 'Click Adulis on the map to open its Province Drawer.';
      } else {
        tutorialHighlightAction = 'recruit';
        tutorialSubHint = 'Pick Highland Spearmen (15G) or War Elephants (32G) in the right drawer.';
      }
    } else if (tutorialStep === 3) {
      if (playerArmyPos !== 'qohaito') {
        tutorialHighlightProvinceId = 'qohaito';
        tutorialSubHint = !activeArmySelected
          ? 'Click Adulis to select your army, then click Qohaito directly north.'
          : 'Click Qohaito just north of Adulis to march your army there.';
      } else {
        tutorialHighlightAction = 'sway';
        tutorialSubHint =
          selectedProvinceId === 'qohaito'
            ? 'Click Sway Local Bloc (20G) inside the right drawer.'
            : 'Click Qohaito to open its drawer and Sway Local Bloc.';
      }
    } else if (tutorialStep === 4) {
      tutorialHighlightHand = true;
      if (selectedProvinceId === 'adulis') {
        tutorialHighlightAction = 'stela';
        tutorialSubHint =
          'Either play a Court Card from the bottom tray OR click Start Granite Stela in Adulis.';
      } else {
        tutorialSubHint =
          'Hover & click a Court Card (e.g. Debase Coinage 0G) at the bottom, or click Adulis to lay a Granite Stela.';
      }
    } else if (tutorialStep === 5) {
      if (!tutorialClashResolved) {
        if (playerArmyPos !== 'adulis' && playerArmyPos !== 'dahlak') {
          tutorialHighlightProvinceId = 'adulis';
          tutorialSubHint = !activeArmySelected
            ? `Click ${PROVINCES[playerArmyPos].name} to select your army, then march back to Adulis port.`
            : 'Return to Adulis port first to embark across the Red Sea.';
        } else {
          tutorialHighlightProvinceId = 'muza';
          tutorialSubHint = !activeArmySelected
            ? 'Click Adulis to select your army, then click Muza across the Red Sea.'
            : 'Click Muza across the Red Sea lane (2G toll) to launch the Battle Clash!';
        }
      } else {
        tutorialHighlightEndMonth = true;
        tutorialSubHint = 'Battle Bridge verified! Click End Month in the top-right bar to graduate.';
      }
    }
  }

  return (
    <div className="mahogany-table flex h-screen w-screen flex-col overflow-hidden select-none">
      {(screen === 'PLAYING' || screen === 'GAME_OVER') && (
        <TopHud
          month={month}
          maxMonths={MAX_MONTHS}
          actInfo={actInfo}
          season={season}
          gold={gold}
          favor={favor}
          activeDecree={activeDecree}
          debasementTurnsLeft={debasementTurnsLeft}
          obsession={activeObsession}
          obsessionProgress={obsessionProgress}
          obsessionClaimed={obsessionClaimed}
          playerMinisterId={playerMinisterId}
          muted={muted}
          tutorialHighlightEndMonth={tutorialHighlightEndMonth}
          onToggleMute={handleToggleMute}
          onEndMonth={handleEndMonth}
          onOpenMenuRules={() => setRulebookOpen(true)}
          onViewDecree={() => setDecreeModalOpen(true)}
          onClaimObsession={handleClaimObsession}
        />
      )}

      <main ref={containerRef} className="relative flex-1 overflow-hidden">
        {/* On-Demand Cached Canvas Map */}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            isPanningRef.current = false;
            setHoveredProvinceId(null);
          }}
          onWheel={handleWheel}
          className={`block h-full w-full touch-none ${cursorClass}`}
        />

        {/* Pure DOM/CSS Chunky Enamel Medallions, Fog of War & 3 Glowing Jewel Pips */}
        {screen === 'PLAYING' && (
          <ProvinceBannerOverlay
            provinceStates={provinceStatesRef.current}
            armies={armiesRef.current}
            supplyDistances={supplyDistances}
            playerMinisterId={playerMinisterId}
            activeArmySelected={activeArmySelected}
            hoveredProvinceId={hoveredProvinceId}
            tutorialHighlightProvinceId={tutorialHighlightProvinceId}
            camera={cameraRef.current}
          />
        )}

        {/* Non-blocking 5-Step Royal Advisor Tutorial Coach */}
        {screen === 'PLAYING' && (
          <TutorialCoachOverlay
            active={tutorialActive}
            step={tutorialStep}
            subHint={tutorialSubHint}
            onSkip={() => {
              setTutorialActive(false);
              setTutorialStep(1);
              setTutorialClashResolved(false);
              showNotice('Tutorial skipped — continue exploring or open Menu / Rules for a full campaign.');
            }}
            onEnterEmpire={() => {
              setTutorialActive(false);
              setTutorialStep(1);
              setTutorialClashResolved(false);
              setScreen('FACTION_SELECT');
            }}
            onReturnHome={() => {
              setTutorialActive(false);
              setTutorialStep(1);
              setTutorialClashResolved(false);
              setScreen('HOME');
            }}
          />
        )}

        {/* Event Toast */}
        {noticeBanner && screen === 'PLAYING' && (
          <div className="pointer-events-none fixed top-16 left-1/2 z-20 -translate-x-1/2 rounded border-[1.5px] border-[#c8a252] bg-[#141920]/96 px-5 py-2 font-display text-xs font-semibold tracking-wide text-[#f7e2aa] shadow-2xl">
            {noticeBanner}
          </div>
        )}

        {/* Bottom-Right Brass Camera Controls (shifts left cleanly when right drawer is open) */}
        <div
          className={`fixed bottom-4 z-20 flex items-center gap-1 rounded border-[1.5px] border-[#c8a252]/80 bg-[#141920]/96 p-1 shadow-xl transition-all duration-200 ${
            screen === 'PLAYING' && activeProvince ? 'right-[336px]' : 'right-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleZoomStep(1.18)}
            aria-label="Zoom in map"
            className="flex h-8 w-8 items-center justify-center rounded text-[#d9c496] hover:bg-[#ffffff]/10 hover:text-[#fff2cc] transition-colors cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomStep(0.85)}
            aria-label="Zoom out map"
            className="flex h-8 w-8 items-center justify-center rounded text-[#d9c496] hover:bg-[#ffffff]/10 hover:text-[#fff2cc] transition-colors cursor-pointer"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={fitCameraToContainer}
            aria-label="Fit board to screen"
            className="flex h-8 w-8 items-center justify-center rounded text-[#d9c496] hover:bg-[#ffffff]/10 hover:text-[#fff2cc] transition-colors cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Bottom-Left Discrete Collapsible Imperial Chronicle */}
        {screen === 'PLAYING' && <ImperialChronicle entries={chronicle} />}

        {/* Bottom-Center Tucked Intrigue Court Card Tray */}
        {screen === 'PLAYING' && (
          <CourtCardFan
            hand={hand}
            gold={gold}
            currentAct={actInfo.act}
            playedCardThisTurn={playedCardThisTurn}
            targetingCardUid={targetingCardUid}
            tutorialHighlightHand={tutorialHighlightHand}
            onPlayCard={handlePlayCard}
            onCancelTargeting={() => setTargetingCardUid(null)}
          />
        )}

        {/* Right-Hand Slide-In DOM Province Drawer */}
        {screen === 'PLAYING' && (
          <ProvinceCard
            province={activeProvince}
            provinceState={activeProvinceState}
            stationedEnemyArmy={stationedEnemyInActive}
            playerRoster={armiesRef.current[playerMinisterId].roster}
            isScouted={activeProvinceScouted}
            playerMinisterId={playerMinisterId}
            playerPawnProvinceId={armiesRef.current[playerMinisterId].provinceId}
            supplyDistance={activeProvince ? (supplyDistances[activeProvince.id] ?? 99) : 0}
            supplyLimit={supplyLimit}
            currentAct={actInfo.act}
            gold={gold}
            trophies={trophies}
            tributeCount={tributeCount}
            ownsRedSeaPort={ownsRedSeaPort}
            obsessionIndex={obsessionIndex}
            obsessionProgress={obsessionProgress}
            obsessionClaimed={obsessionClaimed}
            swayedThisTurn={swayedThisTurn}
            monumentManiaActive={activeDecree === 'MONUMENT_MANIA'}
            callToCrusadeActive={activeDecree === 'CALL_TO_CRUSADE'}
            royalInspectionActive={activeDecree === 'ROYAL_INSPECTION'}
            lastFavorActionType={
              month - lastFavorActionTurn <= 1 ? lastFavorActionType : null
            }
            reachableMap={reachableMap}
            tutorialHighlightAction={tutorialHighlightAction}
            onClose={() => setSelectedProvinceId(null)}
            onSelectNeighbor={(nId) => {
              const reach = reachableMap.get(nId);
              if (activeArmySelected && reach) {
                handleMoveToProvince(nId, reach);
              } else {
                setSelectedProvinceId(nId);
                soundFX.playSelectProvince();
              }
            }}
            onRecruitUnit={handleRecruitUnit}
            onSwayBloc={handleSwayBloc}
            onBuyWrit={handleBuyWrit}
            onImmediateAssault={handleImmediateAssault}
            onErectStela={handleErectStela}
            onRoyalTribute={handleRoyalTribute}
            onExchangeSpoils={handleExchangeSpoils}
            onClaimObsession={handleClaimObsession}
          />
        )}
      </main>

      {screen === 'HOME' && (
        <HomeScreenOverlay
          hasSavedGame={Boolean(savedReign)}
          savedSummary={savedSummary}
          onBeginCampaign={() => setScreen('FACTION_SELECT')}
          onStartTutorial={handleStartTutorial}
          onOpenRulebook={() => setRulebookOpen(true)}
          onContinueReign={handleContinueSavedReign}
          onOpenSkirmish={() => {
            setTacticalLaunch({ side: 'attacker', returnTo: 'HOME' });
            setScreen('TACTICAL');
          }}
        />
      )}

      {screen === 'FACTION_SELECT' && (
        <MinisterSelectOverlay
          onSelectMinister={handleStartNewCampaign}
          onBackHome={() => setScreen('HOME')}
        />
      )}

      <RulebookModal
        visible={rulebookOpen}
        inActiveGame={screen === 'PLAYING'}
        onClose={() => setRulebookOpen(false)}
        onStartTutorial={handleStartTutorial}
        onReturnHome={() => {
          setRulebookOpen(false);
          setTutorialActive(false);
          setScreen('HOME');
        }}
      />

      <NegusDecreeModal
        decree={screen === 'PLAYING' && decreeModalOpen ? DECREES[activeDecree] : null}
        month={month}
        onAcknowledge={() => setDecreeModalOpen(false)}
      />

      <ClashModal
        clash={clash}
        provinceState={clash ? provinceStatesRef.current[clash.provinceId] : null}
        actInfo={actInfo}
        season={season}
        attackerTroops={clash ? armiesRef.current[clash.attackerId].troops : 0}
        defenderTroops={clash ? armiesRef.current[clash.defenderId].troops : 0}
        attackerRoster={clash ? armiesRef.current[clash.attackerId].roster : null}
        defenderRoster={clash ? armiesRef.current[clash.defenderId].roster : null}
        onResolve={handleResolveClash}
        playerMinisterId={playerMinisterId}
        onLaunchTactical={(battleJson, side) => {
          setTacticalLaunch({ battleJson, side, returnTo: 'PLAYING' });
          setScreen('TACTICAL');
        }}
      />

      {screen === 'TACTICAL' && tacticalLaunch && (
        <div className="fixed inset-0 z-50 bg-[#0d1016]">
          <TacticalBattleView
            initialBattleJson={tacticalLaunch.battleJson}
            initialSide={tacticalLaunch.side}
            onExit={() => {
              const back = tacticalLaunch.returnTo;
              setTacticalLaunch(null);
              setScreen(back);
            }}
            onComplete={(resultJson) => {
              const back = tacticalLaunch.returnTo;
              setTacticalLaunch(null);
              setScreen(back);
              try {
                const parsed = JSON.parse(resultJson);
                if (parsed && (parsed.winner === 'attacker' || parsed.winner === 'defender')) {
                  handleResolveClash(parsed.winner, {
                    winner: parsed.winner,
                    attackerUnits: parsed.attacker?.units,
                    defenderUnits: parsed.defender?.units,
                    fromLinesOfBattle: true,
                  });
                }
              } catch {}
            }}
          />
        </div>
      )}

      <CampaignEndModal
        visible={screen === 'GAME_OVER'}
        victoryReason={victoryReason}
        playerMinisterId={playerMinisterId}
        controlledCount={controlledCount}
        coreCount={coreCount}
        gold={gold}
        favor={favor}
        onPlayAgain={() => setScreen('FACTION_SELECT')}
        onReturnHome={() => setScreen('HOME')}
      />
    </div>
  );
}
