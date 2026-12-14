import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SAMPLE_AKSUM_BATTLE_JSON,
  buildAksumResultPacket,
  parseAksumBattleJson,
} from './aksumIo';
import { audio, soundEngine } from './audio';
import {
  SimulationState,
  buildSapperBarricade,
  computeBattleLineSlots,
  createSimulation,
  getUnitStatusLabel,
  isSiegeUnit,
  pointInUnit,
  stepRealTimeWorld,
  triggerForcedMarch,
  triggerOnagerBarrage,
  triggerRoyalHornRally,
} from './engine';
import { buildBattleMap, clamp, dist, getTerrainInfoAt, normalizeAngle } from './maps';
import {
  invalidateTerrainCache,
  renderBattlefield,
  renderMinimap,
  screenToWorld,
} from './renderer';
import {
  AKSUM_FACTION_COLORS,
  AKSUM_MODIFIER_OPTIONS,
  ALL_UNIT_TYPES,
  AksumBattleImportPacket,
  AksumBattleResultPacket,
  AksumFactionColorId,
  AksumSeasonId,
  AksumTerrainId,
  BattleEventKind,
  CameraState,
  Difficulty,
  FactionSide,
  SEASON_INFO,
  ScreenState,
  TERRAIN_INFO,
  TacticalStance,
  TerrainHoverInfo,
  UNIT_SPECS,
  Unit,
  UnitType,
  Vec2,
  WORLD_H,
  WORLD_W,
} from './types';

type SpeedSetting = 0 | 1 | 2;
type AutoPauseTrigger = 'off' | BattleEventKind;

interface QuickPreset {
  id: string;
  title: string;
  subtitle: string;
  packet: AksumBattleImportPacket;
}

const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'adulis_siege',
    title: 'Harbor Assault at Adulis',
    subtitle: 'Port City · Monsoon Rains · Fortification 2 · Bribed Gatekeeper',
    packet: {
      schema: 'aksum_battle_v1',
      province: 'Adulis',
      terrain: 'port_city',
      season: 'monsoon_rains',
      fortification_level: 2,
      modifiers: ['Bribed Gatekeeper'],
      attacker: {
        name: 'Royal Expedition of Kaleb',
        color: 'lapis',
        units: {
          highland_spearmen: 3,
          war_elephants: 1,
          red_sea_marines: 2,
          camel_scouts: 1,
          sabaean_archers: 2,
          siege_engineers: 1,
        },
      },
      defender: {
        name: 'Adulis Harbor Garrison',
        color: 'carmine',
        units: {
          highland_spearmen: 3,
          war_elephants: 0,
          red_sea_marines: 2,
          camel_scouts: 1,
          sabaean_archers: 2,
          siege_engineers: 1,
        },
      },
    },
  },
  {
    id: 'highland_stand',
    title: 'Basalt Ridge of Yehaa',
    subtitle: 'Highland Cliff · Dry Season · Uphill Sarissa Wall & Elephants',
    packet: {
      schema: 'aksum_battle_v1',
      province: 'Yehaa Highlands',
      terrain: 'highland_cliff',
      season: 'dry_season',
      fortification_level: 1,
      modifiers: [],
      attacker: {
        name: 'Aksumite Vanguard',
        color: 'lapis',
        units: {
          highland_spearmen: 3,
          war_elephants: 2,
          red_sea_marines: 1,
          camel_scouts: 1,
          sabaean_archers: 2,
          siege_engineers: 1,
        },
      },
      defender: {
        name: 'Tigray Rebel Lords',
        color: 'ochre',
        units: {
          highland_spearmen: 3,
          war_elephants: 1,
          red_sea_marines: 1,
          camel_scouts: 2,
          sabaean_archers: 3,
          siege_engineers: 0,
        },
      },
    },
  },
  {
    id: 'nubian_oasis',
    title: 'Caravan Clash at the Oasis',
    subtitle: 'Desert Oasis · Trade Winds · Camel Scouts & Desert Stamina',
    packet: {
      schema: 'aksum_battle_v1',
      province: 'Kushite Frontier',
      terrain: 'desert_oasis',
      season: 'trade_winds',
      fortification_level: 0,
      modifiers: ['Sabotaged Granaries'],
      attacker: {
        name: 'Royal Desert Column',
        color: 'jade',
        units: {
          highland_spearmen: 2,
          war_elephants: 1,
          red_sea_marines: 1,
          camel_scouts: 3,
          sabaean_archers: 2,
          siege_engineers: 0,
        },
      },
      defender: {
        name: 'Desert Raiders',
        color: 'carmine',
        units: {
          highland_spearmen: 2,
          war_elephants: 0,
          red_sea_marines: 2,
          camel_scouts: 3,
          sabaean_archers: 2,
          siege_engineers: 0,
        },
      },
    },
  },
];

const DEFAULT_CUSTOM_UNITS: Record<UnitType, number> = {
  highland_spearmen: 3,
  war_elephants: 1,
  red_sea_marines: 2,
  camel_scouts: 1,
  sabaean_archers: 2,
  siege_engineers: 1,
};

export interface TacticalBattleViewProps {
  initialBattleJson?: string;
  initialSide?: FactionSide;
  onComplete?: (resultJson: string) => void;
  onExit?: () => void;
}

export function TacticalBattleView({
  initialBattleJson,
  initialSide = 'attacker',
  onComplete,
  onExit,
}: TacticalBattleViewProps = {}) {
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [importOpen, setImportOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [importText, setImportText] = useState(SAMPLE_AKSUM_BATTLE_JSON);
  const [importSide, setImportSide] = useState<FactionSide>('attacker');
  const [importError, setImportError] = useState<string | null>(null);

  // Skirmish setup state
  const [customProvince, setCustomProvince] = useState('Tekeze Frontier');
  const [customTerrain, setCustomTerrain] = useState<AksumTerrainId>('lush_valley');
  const [customSeason, setCustomSeason] = useState<AksumSeasonId>('dry_season');
  const [customFort, setCustomFort] = useState(1);
  const [customModifiers, setCustomModifiers] = useState<string[]>([]);
  const [customPlayerSide, setCustomPlayerSide] = useState<FactionSide>('attacker');
  const [customAtkColor, setCustomAtkColor] = useState<AksumFactionColorId>('lapis');
  const [customDefColor, setCustomDefColor] = useState<AksumFactionColorId>('carmine');
  const [customPlayerUnits, setCustomPlayerUnits] =
    useState<Record<UnitType, number>>({ ...DEFAULT_CUSTOM_UNITS });
  const [customEnemyUnits, setCustomEnemyUnits] =
    useState<Record<UnitType, number>>({ ...DEFAULT_CUSTOM_UNITS });
  const [difficulty, setDifficulty] = useState<Difficulty>('commander');

  // Live battle UI state
  const [speed, setSpeed] = useState<SpeedSetting>(1);
  const [muted, setMuted] = useState(false);
  const [showTacticalOverlay, setShowTacticalOverlay] = useState(false);
  const [autoPauseTrigger, setAutoPauseTrigger] = useState<AutoPauseTrigger>('off');
  const [aimMode, setAimMode] = useState(false);
  const [barrageMode, setBarrageMode] = useState(false);
  const [hoveredRosterType, setHoveredRosterType] = useState<UnitType | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<{
    x: number;
    y: number;
    terrain: TerrainHoverInfo;
    unit: Unit | null;
  } | null>(null);
  const [hudTick, setHudTick] = useState(0);
  const [resultPacket, setResultPacket] = useState<AksumBattleResultPacket | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);
  const [autoPauseNotice, setAutoPauseNotice] = useState<string | null>(null);

  // Simulation & Canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimulationState | null>(null);
  const cameraRef = useRef<CameraState>({ x: WORLD_W * 0.5, y: WORLD_H * 0.5, zoom: 0.92 });
  const selectedIdsRef = useRef<Set<string>>(new Set());
  const hoveredUnitIdRef = useRef<string | null>(null);
  const controlGroupsRef = useRef<Record<number, string[]>>({ 1: [], 2: [], 3: [] });
  const lastGroupTapRef = useRef<{ num: number; time: number }>({ num: 0, time: 0 });
  const keysDownRef = useRef<Set<string>>(new Set());
  const altHeldRef = useRef(false);
  const dragBoxRef = useRef<{ startX: number; startY: number; endX: number; endY: number } | null>(
    null,
  );
  const lineDragRef = useRef<{ start: Vec2; end: Vec2 } | null>(null);
  const panDragRef = useRef<{ lastX: number; lastY: number } | null>(null);
  const barrageCursorRef = useRef<Vec2 | null>(null);
  const speedRef = useRef<SpeedSetting>(1);
  const showTacticalRef = useRef(false);
  const autoPauseRef = useRef<AutoPauseTrigger>('off');
  const aimModeRef = useRef(false);
  const barrageModeRef = useRef(false);
  const hoveredRosterTypeRef = useRef<UnitType | null>(null);
  const battleFinishDelayRef = useRef<number | null>(null);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    showTacticalRef.current = showTacticalOverlay;
  }, [showTacticalOverlay]);

  useEffect(() => {
    autoPauseRef.current = autoPauseTrigger;
  }, [autoPauseTrigger]);

  useEffect(() => {
    aimModeRef.current = aimMode;
  }, [aimMode]);

  useEffect(() => {
    barrageModeRef.current = barrageMode;
  }, [barrageMode]);

  useEffect(() => {
    hoveredRosterTypeRef.current = hoveredRosterType;
  }, [hoveredRosterType]);

  const deployBattle = useCallback(
    (packet: AksumBattleImportPacket, side: FactionSide, diff: Difficulty) => {
      audio.playWarHorn();
      invalidateTerrainCache();
      const map = buildBattleMap(packet.terrain, packet.fortification_level, packet.modifiers);
      const sim = createSimulation(packet, map, side, diff);
      simRef.current = sim;
      selectedIdsRef.current = new Set();
      controlGroupsRef.current = { 1: [], 2: [], 3: [] };
      battleFinishDelayRef.current = null;
      setResultPacket(null);
      setCopiedResult(false);
      setAutoPauseNotice(null);
      setAimMode(false);
      setBarrageMode(false);
      setSpeed(1);

      const cw = window.innerWidth;
      const ch = window.innerHeight;
      const fitZoom = clamp(Math.min((cw - 40) / WORLD_W, (ch - 140) / WORLD_H), 0.65, 1.15);
      cameraRef.current = {
        x: WORLD_W * 0.5,
        y: WORLD_H * 0.5,
        zoom: fitZoom,
      };
      setImportOpen(false);
      setScreen('playing');
      setHudTick((t) => t + 1);
    },
    [],
  );

  const autoLaunchedRef = useRef(false);
  useEffect(() => {
    if (!initialBattleJson || autoLaunchedRef.current) return;
    autoLaunchedRef.current = true;
    const res = parseAksumBattleJson(initialBattleJson);
    if (res.ok) {
      deployBattle(res.packet, initialSide, difficulty);
    } else {
      setImportText(initialBattleJson);
      setImportSide(initialSide);
      setImportError(res.error);
      setImportOpen(true);
    }
  }, [initialBattleJson, initialSide, deployBattle, difficulty]);

  const handleDeployImportedJson = () => {
    const res = parseAksumBattleJson(importText);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    deployBattle(res.packet, importSide, difficulty);
  };

  const handleLaunchCustomSkirmish = () => {
    const atkUnits =
      customPlayerSide === 'attacker' ? customPlayerUnits : customEnemyUnits;
    const defUnits =
      customPlayerSide === 'defender' ? customPlayerUnits : customEnemyUnits;

    const atkTotal = ALL_UNIT_TYPES.reduce((s, k) => s + (atkUnits[k] || 0), 0);
    const defTotal = ALL_UNIT_TYPES.reduce((s, k) => s + (defUnits[k] || 0), 0);
    if (atkTotal <= 0 || defTotal <= 0) return;

    const packet: AksumBattleImportPacket = {
      schema: 'aksum_battle_v1',
      province: customProvince.trim() || 'Aksumite Frontier',
      terrain: customTerrain,
      season: customSeason,
      fortification_level: customFort,
      modifiers: [...customModifiers],
      attacker: {
        name: customPlayerSide === 'attacker' ? 'Royal Aksumite Army' : 'Rival Warhost',
        color: customAtkColor,
        units: { ...atkUnits },
      },
      defender: {
        name: customPlayerSide === 'defender' ? 'Royal Aksumite Army' : 'Provincial Garrison',
        color: customDefColor,
        units: { ...defUnits },
      },
    };
    deployBattle(packet, customPlayerSide, difficulty);
  };

  // Keyboard controls in battle
  useEffect(() => {
    if (screen !== 'playing') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      keysDownRef.current.add(key);
      if (e.key === 'Alt') altHeldRef.current = true;

      const sim = simRef.current;
      if (!sim) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpeed((prev) => (prev === 0 ? 1 : 0));
        audio.playClick();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setShowTacticalOverlay((v) => !v);
      } else if (key === 'r') {
        setAimMode((v) => !v);
      } else if (key === 'q' || key === 'e') {
        const delta = key === 'q' ? -0.35 : 0.35;
        for (const u of sim.units) {
          if (u.hp > 0 && selectedIdsRef.current.has(u.id) && u.faction === sim.playerSide) {
            u.targetFacing = normalizeAngle(u.targetFacing + delta);
            u.moveTarget = null;
          }
        }
      } else if (key === 't') {
        for (const u of sim.units) {
          if (selectedIdsRef.current.has(u.id) && u.faction === sim.playerSide && isSiegeUnit(u)) {
            buildSapperBarricade(sim, u);
          }
        }
      } else if (e.key === 'F1') {
        e.preventDefault();
        triggerRoyalHornRally(sim);
      } else if (e.key === 'F2') {
        e.preventDefault();
        triggerForcedMarch(sim, selectedIdsRef.current);
      } else if (e.key === 'F3') {
        e.preventDefault();
        if (sim.abilityCooldowns.siegeSalvo <= 0) {
          setBarrageMode((v) => !v);
        }
      } else if (key === '1' || key === '2' || key === '3') {
        const num = Number(key);
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          controlGroupsRef.current[num] = Array.from(selectedIdsRef.current);
          audio.playClick();
        } else {
          const ids = (controlGroupsRef.current[num] ?? []).filter((id) =>
            sim.units.some((u) => u.id === id && u.hp > 0),
          );
          if (ids.length > 0) {
            selectedIdsRef.current = new Set(ids);
            const now = performance.now();
            if (
              lastGroupTapRef.current.num === num &&
              now - lastGroupTapRef.current.time < 340
            ) {
              const first = sim.units.find((u) => u.id === ids[0]);
              if (first) {
                cameraRef.current.x = first.x;
                cameraRef.current.y = first.y;
              }
            }
            lastGroupTapRef.current = { num, time: now };
            setHudTick((t) => t + 1);
          }
        }
      } else if (e.key === 'Escape') {
        setAimMode(false);
        setBarrageMode(false);
        selectedIdsRef.current = new Set();
        setHudTick((t) => t + 1);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.key.toLowerCase());
      if (e.key === 'Alt') altHeldRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen]);

  // Main 60 FPS RAF loop
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'battle_result') return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      const sim = simRef.current;
      if (canvas && sim) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(1, Math.round(rect.width * dpr));
        const targetH = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        // Smooth keyboard camera pan
        const keys = keysDownRef.current;
        const panSpeed = (460 / cameraRef.current.zoom) * rawDt;
        if (keys.has('w') || keys.has('arrowup')) cameraRef.current.y -= panSpeed;
        if (keys.has('s') || keys.has('arrowdown')) cameraRef.current.y += panSpeed;
        if (keys.has('a') || keys.has('arrowleft')) cameraRef.current.x -= panSpeed;
        if (keys.has('d') || keys.has('arrowright')) cameraRef.current.x += panSpeed;
        cameraRef.current.x = clamp(cameraRef.current.x, 80, WORLD_W - 80);
        cameraRef.current.y = clamp(cameraRef.current.y, 60, WORLD_H - 60);

        // Step simulation if unpaused & playing
        if (screen === 'playing' && speedRef.current > 0) {
          const simDt = rawDt * speedRef.current;
          stepRealTimeWorld(sim, simDt);

          // Check Auto-Pause triggers
          if (sim.battleEvents.length > 0) {
            const trigger = autoPauseRef.current;
            if (trigger !== 'off') {
              const matched = sim.battleEvents.find((ev) => ev.kind === trigger);
              if (matched) {
                setSpeed(0);
                setAutoPauseNotice(matched.label);
              }
            }
            sim.battleEvents = [];
          }

          // Check Battle Victory / Defeat
          const atkAlive = sim.units.some(
            (u) => u.faction === 'attacker' && u.hp > 0 && !u.routing,
          );
          const defAlive = sim.units.some(
            (u) => u.faction === 'defender' && u.hp > 0 && !u.routing,
          );
          if (!atkAlive || !defAlive) {
            if (battleFinishDelayRef.current === null) {
              battleFinishDelayRef.current = 1.25;
            } else {
              battleFinishDelayRef.current -= rawDt;
              if (battleFinishDelayRef.current <= 0) {
                const winner: FactionSide = atkAlive ? 'attacker' : 'defender';
                const packet = buildAksumResultPacket(
                  sim.province,
                  winner,
                  sim.playerSide,
                  sim.units,
                );
                setResultPacket(packet);
                setScreen('battle_result');
                if (winner === sim.playerSide) {
                  soundEngine.playVictoryFanfare();
                } else {
                  soundEngine.playWarHorn();
                }
              }
            }
          } else {
            battleFinishDelayRef.current = null;
          }
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          let linePreview: Array<{ unitId: string; target: Vec2; facing: number }> = [];
          if (lineDragRef.current) {
            const selUnits = sim.units.filter(
              (u) => u.hp > 0 && selectedIdsRef.current.has(u.id) && u.faction === sim.playerSide,
            );
            linePreview = computeBattleLineSlots(
              selUnits,
              lineDragRef.current.start,
              lineDragRef.current.end,
            );
          }

          renderBattlefield(ctx, sim, rect.width, rect.height, {
            camera: cameraRef.current,
            selectedIds: selectedIdsRef.current,
            hoveredUnitId: hoveredUnitIdRef.current,
            hoveredRosterType: hoveredRosterTypeRef.current,
            showAllBadges: altHeldRef.current,
            showTacticalOverlay: showTacticalRef.current,
            aimTargetUnitId: null,
            dragBox: dragBoxRef.current,
            linePreview,
            barrageCursor: barrageModeRef.current ? barrageCursorRef.current : null,
            playerSide: sim.playerSide,
          });
          ctx.restore();
        }

        // Render Minimap
        const mini = minimapRef.current;
        if (mini) {
          const mctx = mini.getContext('2d');
          if (mctx) {
            renderMinimap(
              mctx,
              sim,
              mini.width,
              mini.height,
              cameraRef.current,
              rect.width,
              rect.height,
            );
          }
        }
      }

      hudAccum += rawDt;
      if (hudAccum >= 0.14) {
        hudAccum = 0;
        setHudTick((t) => t + 1);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [screen]);

  // Canvas pointer handlers
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return;

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const worldPt = screenToWorld(sx, sy, cameraRef.current, rect.width, rect.height);

    // Middle-click pan
    if (e.button === 1) {
      e.preventDefault();
      panDragRef.current = { lastX: e.clientX, lastY: e.clientY };
      return;
    }

    // Barrage targeting
    if (e.button === 0 && barrageMode) {
      if (triggerOnagerBarrage(sim, worldPt.x, worldPt.y)) {
        setBarrageMode(false);
        setHudTick((t) => t + 1);
      }
      return;
    }

    // Aim mode: face selected units toward click
    if (e.button === 0 && aimMode) {
      for (const u of sim.units) {
        if (u.hp > 0 && selectedIdsRef.current.has(u.id) && u.faction === sim.playerSide) {
          u.targetFacing = Math.atan2(worldPt.y - u.y, worldPt.x - u.x);
          u.moveTarget = null;
        }
      }
      setAimMode(false);
      audio.playOrder();
      return;
    }

    if (e.button === 0) {
      const clickedFriendly = sim.units.find(
        (u) => u.hp > 0 && u.faction === sim.playerSide && pointInUnit(worldPt.x, worldPt.y, u),
      );
      if (clickedFriendly && (e.ctrlKey || e.detail >= 2)) {
        // Select all friendly units of this class
        const matching = sim.units
          .filter((u) => u.hp > 0 && u.faction === sim.playerSide && u.type === clickedFriendly.type)
          .map((u) => u.id);
        selectedIdsRef.current = new Set(matching);
        if (clickedFriendly.type === 'war_elephants') {
          soundEngine.playElephantTrumpet();
        } else {
          soundEngine.playClick();
        }
        setHudTick((t) => t + 1);
        return;
      }

      dragBoxRef.current = { startX: sx, startY: sy, endX: sx, endY: sy };
    } else if (e.button === 2) {
      e.preventDefault();
      lineDragRef.current = { start: worldPt, end: worldPt };
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return;

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const worldPt = screenToWorld(sx, sy, cameraRef.current, rect.width, rect.height);

    if (panDragRef.current) {
      const dx = (e.clientX - panDragRef.current.lastX) / cameraRef.current.zoom;
      const dy = (e.clientY - panDragRef.current.lastY) / cameraRef.current.zoom;
      cameraRef.current.x = clamp(cameraRef.current.x - dx, 80, WORLD_W - 80);
      cameraRef.current.y = clamp(cameraRef.current.y - dy, 60, WORLD_H - 60);
      panDragRef.current = { lastX: e.clientX, lastY: e.clientY };
      return;
    }

    if (dragBoxRef.current) {
      dragBoxRef.current.endX = sx;
      dragBoxRef.current.endY = sy;
    }
    if (lineDragRef.current) {
      lineDragRef.current.end = worldPt;
    }
    if (barrageMode) {
      barrageCursorRef.current = worldPt;
    }

    const hovered =
      sim.units.find((u) => u.hp > 0 && pointInUnit(worldPt.x, worldPt.y, u)) ?? null;
    hoveredUnitIdRef.current = hovered?.id ?? null;

    const terrainInfo = getTerrainInfoAt(worldPt.x, worldPt.y, sim.map);
    setHoverTooltip({
      x: sx,
      y: sy,
      terrain: terrainInfo,
      unit: hovered,
    });
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return;
    const rect = canvas.getBoundingClientRect();

    if (e.button === 1) {
      panDragRef.current = null;
      return;
    }

    if (e.button === 0 && dragBoxRef.current) {
      const box = dragBoxRef.current;
      dragBoxRef.current = null;
      const dragDist = Math.hypot(box.endX - box.startX, box.endY - box.startY);
      if (dragDist < 7) {
        const wpt = screenToWorld(box.endX, box.endY, cameraRef.current, rect.width, rect.height);
        const hit = sim.units.find(
          (u) => u.hp > 0 && u.faction === sim.playerSide && pointInUnit(wpt.x, wpt.y, u),
        );
        if (hit) {
          if (e.shiftKey) {
            const next = new Set(selectedIdsRef.current);
            if (next.has(hit.id)) next.delete(hit.id);
            else next.add(hit.id);
            selectedIdsRef.current = next;
          } else {
            selectedIdsRef.current = new Set([hit.id]);
          }
          if (hit.type === 'war_elephants') {
            soundEngine.playElephantTrumpet();
          } else {
            soundEngine.playClick();
          }
        } else if (!e.shiftKey) {
          selectedIdsRef.current = new Set();
        }
      } else {
        const p1 = screenToWorld(
          Math.min(box.startX, box.endX),
          Math.min(box.startY, box.endY),
          cameraRef.current,
          rect.width,
          rect.height,
        );
        const p2 = screenToWorld(
          Math.max(box.startX, box.endX),
          Math.max(box.startY, box.endY),
          cameraRef.current,
          rect.width,
          rect.height,
        );
        const inBox = sim.units
          .filter(
            (u) =>
              u.hp > 0 &&
              u.faction === sim.playerSide &&
              u.x >= p1.x &&
              u.x <= p2.x &&
              u.y >= p1.y &&
              u.y <= p2.y,
          )
          .map((u) => u.id);
        if (e.shiftKey) {
          const next = new Set(selectedIdsRef.current);
          inBox.forEach((id) => next.add(id));
          selectedIdsRef.current = next;
        } else {
          selectedIdsRef.current = new Set(inBox);
        }
        if (inBox.length > 0) audio.playClick();
      }
      setHudTick((t) => t + 1);
    }

    if (e.button === 2 && lineDragRef.current) {
      const drag = lineDragRef.current;
      lineDragRef.current = null;
      const selected = sim.units.filter(
        (u) => u.hp > 0 && selectedIdsRef.current.has(u.id) && u.faction === sim.playerSide && !u.routing,
      );
      if (selected.length === 0) return;

      const dragLen = dist(drag.start.x, drag.start.y, drag.end.x, drag.end.y);
      if (dragLen < 16) {
        // Right-click target enemy or single point move
        const enemyHit = sim.units.find(
          (u) => u.hp > 0 && u.faction !== sim.playerSide && pointInUnit(drag.end.x, drag.end.y, u),
        );
        if (enemyHit) {
          for (const u of selected) {
            u.attackTargetId = enemyHit.id;
            u.waypointQueue = [];
            u.moveTarget = null;
          }
          audio.playOrder();
        } else if (e.shiftKey) {
          for (const u of selected) {
            if (!u.moveTarget) {
              u.moveTarget = { x: drag.end.x, y: drag.end.y };
            } else {
              u.waypointQueue.push({ x: drag.end.x, y: drag.end.y });
            }
          }
          audio.playOrder();
        } else {
          const cx = selected.reduce((s, u) => s + u.x, 0) / selected.length;
          const cy = selected.reduce((s, u) => s + u.y, 0) / selected.length;
          for (const u of selected) {
            u.attackTargetId = null;
            u.waypointQueue = [];
            u.moveTarget = {
              x: clamp(drag.end.x + (u.x - cx) * 0.65, 34, WORLD_W - 34),
              y: clamp(drag.end.y + (u.y - cy) * 0.65, 34, WORLD_H - 34),
            };
          }
          audio.playOrder();
        }
      } else {
        const slots = computeBattleLineSlots(selected, drag.start, drag.end);
        for (const slot of slots) {
          const u = selected.find((x) => x.id === slot.unitId);
          if (!u) continue;
          u.attackTargetId = null;
          u.waypointQueue = [];
          u.moveTarget = slot.target;
          u.targetFacing = slot.facing;
        }
        audio.playOrder();
      }
      setHudTick((t) => t + 1);
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    cameraRef.current.zoom = clamp(cameraRef.current.zoom * factor, 0.55, 1.85);
  };

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const mini = minimapRef.current;
    if (!mini) return;
    const rect = mini.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    cameraRef.current.x = clamp(rx * WORLD_W, 80, WORLD_W - 80);
    cameraRef.current.y = clamp(ry * WORLD_H, 60, WORLD_H - 60);
  };

  const applyStanceToSelected = (stance: TacticalStance) => {
    const sim = simRef.current;
    if (!sim) return;
    let hasElephant = false;
    let countSelected = 0;
    for (const u of sim.units) {
      if (u.hp > 0 && selectedIdsRef.current.has(u.id) && u.faction === sim.playerSide) {
        countSelected++;
        if (u.type === 'war_elephants') hasElephant = true;
        u.stance = stance;
        if (stance === 'retreat') {
          const retreatX = sim.playerSide === 'attacker' ? 75 : WORLD_W - 75;
          u.moveTarget = { x: retreatX, y: u.y };
          u.attackTargetId = null;
        }
      }
    }
    if (stance === 'charge') {
      if (hasElephant) soundEngine.playElephantTrumpet();
      if (countSelected > 0) soundEngine.playWarHorn();
    } else {
      soundEngine.playOrder();
    }
    setHudTick((t) => t + 1);
  };

  const sim = simRef.current;
  void hudTick;

  const hudData = useMemo(() => {
    if (!sim) return null;
    const playerUnits = sim.units.filter((u) => u.faction === sim.playerSide);
    const enemyUnits = sim.units.filter((u) => u.faction !== sim.playerSide);
    const atkUnits = sim.units.filter((u) => u.faction === 'attacker');
    const defUnits = sim.units.filter((u) => u.faction === 'defender');

    const atkActive = atkUnits.filter((u) => u.hp > 0 && !u.routing).length;
    const defActive = defUnits.filter((u) => u.hp > 0 && !u.routing).length;
    const atkHp = atkUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);
    const defHp = defUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);
    const totalHp = Math.max(1, atkHp + defHp);

    const selected = playerUnits.filter((u) => selectedIdsRef.current.has(u.id) && u.hp > 0);
    const hasSiegeSelected = selected.some((u) => isSiegeUnit(u));

    const groupedRoster = {
      Infantry: playerUnits.filter((u) => UNIT_SPECS[u.type].category === 'Infantry'),
      Cavalry: playerUnits.filter((u) => UNIT_SPECS[u.type].category === 'Cavalry'),
      Siege: playerUnits.filter((u) => UNIT_SPECS[u.type].category === 'Siege'),
    };

    return {
      playerUnits,
      enemyUnits,
      atkActive,
      defActive,
      atkPct: (atkHp / totalHp) * 100,
      selected,
      hasSiegeSelected,
      groupedRoster,
    };
  }, [sim, hudTick]);

  const resultJsonText = useMemo(() => {
    if (!resultPacket) return '';
    return JSON.stringify(resultPacket, null, 2);
  }, [resultPacket]);

  const handleCopyResultJson = async () => {
    if (!resultJsonText) return;
    try {
      await navigator.clipboard.writeText(resultJsonText);
      setCopiedResult(true);
      audio.playClick();
      setTimeout(() => setCopiedResult(false), 2600);
    } catch {
      setCopiedResult(false);
    }
  };

  return (
    <div className="relative w-full h-full bg-[#141820] text-[#ede4cf] select-none overflow-hidden">
      {/* MAIN MENU */}
      {screen === 'menu' && (
        <div className="w-full h-full overflow-y-auto bg-gradient-to-b from-[#141820] via-[#181d27] to-[#11151c] flex flex-col">
          <header className="flex items-center justify-between gap-8 px-8 py-5 border-b border-[#d4af37]/25 bg-[#141820]/90">
            <div className="font-display text-xl font-bold tracking-wide text-[#e8ca74] whitespace-nowrap shrink-0">
              Throne of Aksum
            </div>
            <nav className="flex items-center gap-6 text-sm text-[#c8bfa9]">
              {onExit && (
                <button
                  onClick={onExit}
                  className="px-3 py-1 rounded border border-[#d4af37]/50 text-[#f5dfa0] hover:bg-[#d4af37]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Back to Campaign Menu
                </button>
              )}
              <button
                onClick={() => setManualOpen(true)}
                className="hover:text-[#f5dfa0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Field Manual
              </button>
              <button
                onClick={() => setScreen('skirmish_setup')}
                className="hover:text-[#f5dfa0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Custom Skirmish
              </button>
            </nav>
            <button
              onClick={() => {
                setImportError(null);
                setImportOpen(true);
              }}
              className="px-4 py-2 text-sm font-semibold bg-[#d4af37] text-[#141820] rounded hover:bg-[#e5c158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Import Aksum Battle
            </button>
          </header>

          <main className="max-w-6xl w-full mx-auto px-8 py-10 flex flex-col gap-10">
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-between gap-6 p-7 bg-[#1b212c] border border-[#d4af37]/25 rounded-lg">
                <div className="flex flex-col gap-4">
                  <div className="text-xs font-mono-tabular tracking-wider text-[#d4af37]">
                    Kingdom of Aksum · 100–940 CE · Real-Time Tactical Simulator
                  </div>
                  <h1 className="font-display text-3xl lg:text-4xl font-bold text-[#f7eed7] leading-tight text-balance">
                    Command Sarissa Phalanxes, War Elephants &amp; Red Sea Marines
                  </h1>
                  <p className="text-sm text-[#c4bba5] leading-relaxed max-w-2xl">
                    Resolve tactical clashes directly from the Throne of Aksum board campaign or
                    stage custom engagements across Highland Cliffs, the Harbor of Adulis, Nubian
                    Oases, and the Tekeze Valley.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setImportError(null);
                      setImportOpen(true);
                    }}
                    className="px-5 py-2.5 text-sm font-semibold bg-[#d4af37] text-[#141820] rounded hover:bg-[#e5c158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Import Aksum Battle JSON
                  </button>
                  <button
                    onClick={() => setScreen('skirmish_setup')}
                    className="px-5 py-2.5 text-sm font-semibold bg-[#252d3b] text-[#f3ead4] border border-[#d4af37]/35 rounded hover:bg-[#2f394a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Custom Skirmish Builder
                  </button>
                  <button
                    onClick={() => setManualOpen(true)}
                    className="px-4 py-2.5 text-sm font-medium text-[#d4af37] border border-[#d4af37]/30 rounded hover:bg-[#d4af37]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Unit &amp; Terrain Guide
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-4 p-6 bg-[#1b212c] border border-slate-700/70 rounded-lg">
                <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
                  <h2 className="font-display text-base font-semibold text-[#e8ca74]">
                    Instant Aksumite Clashes
                  </h2>
                  <span className="text-xs text-slate-400">Select difficulty &amp; deploy</span>
                </div>

                <div className="flex items-center gap-2">
                  {(['cadet', 'commander', 'marshal'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={`flex-1 py-1.5 px-3 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        difficulty === d
                          ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f7dfa0]'
                          : 'bg-[#141820] border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {d === 'cadet' ? 'Cadet' : d === 'commander' ? 'Commander' : 'Marshal'}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2.5">
                  {QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => deployBattle(preset.packet, 'attacker', difficulty)}
                      className="text-left p-3.5 rounded bg-[#141820] border border-slate-700/80 hover:border-[#d4af37]/60 hover:bg-[#191f2a] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#f4ead1]">
                          {preset.title}
                        </span>
                        <span className="text-xs font-mono-tabular text-[#d4af37] whitespace-nowrap shrink-0">
                          Deploy
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">{preset.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* 6 Aksumite Units Overview */}
            <section className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg font-semibold text-[#e8ca74]">
                  Royal Aksumite Order of Battle
                </h2>
                <span className="text-xs text-slate-400">
                  6 distinct tactical formations · Rigid wheeling &amp; flanking physics
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ALL_UNIT_TYPES.map((type) => {
                  const spec = UNIT_SPECS[type];
                  return (
                    <div
                      key={type}
                      className="p-4 bg-[#1b212c] border border-slate-700/70 rounded-lg flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-sm text-[#f7eed7]">
                          {spec.symbol} {spec.label}
                        </div>
                        <span className="font-mono-tabular text-xs text-[#d4af37]">
                          {spec.badge}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {spec.category} · HP {spec.maxHp} · Morale {spec.maxMorale} · Speed{' '}
                        {spec.speed}
                      </div>
                      <p className="text-xs text-emerald-300/90 leading-relaxed">
                        {spec.strengths}
                      </p>
                      <p className="text-xs text-rose-300/80 leading-relaxed">{spec.weaknesses}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          </main>
        </div>
      )}

      {/* CUSTOM SKIRMISH SETUP */}
      {screen === 'skirmish_setup' && (
        <div className="w-full h-full overflow-y-auto bg-[#141820] flex flex-col">
          <header className="flex items-center justify-between gap-8 px-8 py-4 border-b border-[#d4af37]/25 bg-[#181d27]">
            <button
              onClick={() => setScreen('menu')}
              className="text-sm text-[#d4af37] hover:text-[#f5dfa0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back to Menu
            </button>
            <div className="font-display text-lg font-bold text-[#f4ead1]">
              Custom Aksumite Skirmish
            </div>
            <button
              onClick={handleLaunchCustomSkirmish}
              className="px-5 py-2 text-sm font-semibold bg-[#d4af37] text-[#141820] rounded hover:bg-[#e5c158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Battle
            </button>
          </header>

          <main className="max-w-6xl w-full mx-auto p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 flex flex-col gap-5 p-5 bg-[#1b212c] border border-slate-700/70 rounded-lg">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Province Name
                </label>
                <input
                  value={customProvince}
                  onChange={(e) => setCustomProvince(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#141820] border border-slate-700 rounded text-[#f4ead1] focus:outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-slate-300 mb-1.5">Battlefield Terrain</div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(TERRAIN_INFO) as AksumTerrainId[]).map((tid) => (
                    <button
                      key={tid}
                      onClick={() => setCustomTerrain(tid)}
                      className={`p-2.5 text-left rounded border text-xs transition-colors cursor-pointer ${
                        customTerrain === tid
                          ? 'bg-[#d4af37]/15 border-[#d4af37] text-[#f7dfa0]'
                          : 'bg-[#141820] border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="font-semibold">{TERRAIN_INFO[tid].label}</div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  {TERRAIN_INFO[customTerrain].summary}
                </p>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-300 mb-1.5">Season</div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(SEASON_INFO) as AksumSeasonId[]).map((sid) => (
                    <button
                      key={sid}
                      onClick={() => setCustomSeason(sid)}
                      className={`py-2 px-2.5 rounded border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        customSeason === sid
                          ? 'bg-[#d4af37]/15 border-[#d4af37] text-[#f7dfa0]'
                          : 'bg-[#141820] border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {SEASON_INFO[sid].label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-400 mt-1.5">{SEASON_INFO[customSeason].summary}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-slate-300 mb-1.5">
                    Fortification Level ({customFort})
                  </div>
                  <div className="flex gap-1.5">
                    {[0, 1, 2, 3].map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => setCustomFort(lvl)}
                        className={`flex-1 py-1.5 text-xs font-mono-tabular rounded border cursor-pointer ${
                          customFort === lvl
                            ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f7dfa0]'
                            : 'bg-[#141820] border-slate-700 text-slate-300'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-300 mb-1.5">Command Side</div>
                  <div className="flex gap-1.5">
                    {(['attacker', 'defender'] as FactionSide[]).map((side) => (
                      <button
                        key={side}
                        onClick={() => setCustomPlayerSide(side)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded border capitalize cursor-pointer ${
                          customPlayerSide === side
                            ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#f7dfa0]'
                            : 'bg-[#141820] border-slate-700 text-slate-300'
                        }`}
                      >
                        {side}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-300 mb-1.5">Intrigue Modifiers</div>
                <div className="flex flex-wrap gap-2">
                  {AKSUM_MODIFIER_OPTIONS.map((mod) => {
                    const active = customModifiers.includes(mod);
                    return (
                      <button
                        key={mod}
                        onClick={() =>
                          setCustomModifiers((prev) =>
                            active ? prev.filter((x) => x !== mod) : [...prev, mod],
                          )
                        }
                        className={`px-3 py-1.5 text-xs rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#141820] border-slate-700 text-slate-300'
                        }`}
                      >
                        {mod}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <div className="text-xs font-medium text-slate-300 mb-1.5">Attacker Color</div>
                  <div className="flex gap-1.5">
                    {(Object.keys(AKSUM_FACTION_COLORS) as AksumFactionColorId[]).map((cid) => (
                      <button
                        key={cid}
                        onClick={() => setCustomAtkColor(cid)}
                        className={`flex-1 py-1.5 text-xs rounded border cursor-pointer ${
                          customAtkColor === cid
                            ? 'border-[#d4af37] text-white'
                            : 'border-slate-700 text-slate-300'
                        }`}
                        style={{ backgroundColor: AKSUM_FACTION_COLORS[cid].hex }}
                      >
                        {AKSUM_FACTION_COLORS[cid].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-300 mb-1.5">Defender Color</div>
                  <div className="flex gap-1.5">
                    {(Object.keys(AKSUM_FACTION_COLORS) as AksumFactionColorId[]).map((cid) => (
                      <button
                        key={cid}
                        onClick={() => setCustomDefColor(cid)}
                        className={`flex-1 py-1.5 text-xs rounded border cursor-pointer ${
                          customDefColor === cid
                            ? 'border-[#d4af37] text-white'
                            : 'border-slate-700 text-slate-300'
                        }`}
                        style={{ backgroundColor: AKSUM_FACTION_COLORS[cid].hex }}
                      >
                        {AKSUM_FACTION_COLORS[cid].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-5">
              {(
                [
                  {
                    title: 'Your Army Regiments',
                    counts: customPlayerUnits,
                    setter: setCustomPlayerUnits,
                  },
                  {
                    title: 'Enemy Army Regiments',
                    counts: customEnemyUnits,
                    setter: setCustomEnemyUnits,
                  },
                ] as const
              ).map((panel) => (
                <div
                  key={panel.title}
                  className="p-5 bg-[#1b212c] border border-slate-700/70 rounded-lg flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-700/60 pb-2">
                    <h3 className="font-display text-sm font-semibold text-[#e8ca74]">
                      {panel.title}
                    </h3>
                    <span className="font-mono-tabular text-xs text-slate-300">
                      {ALL_UNIT_TYPES.reduce((s, k) => s + panel.counts[k], 0)} units
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {ALL_UNIT_TYPES.map((type) => (
                      <div
                        key={type}
                        className="flex items-center justify-between gap-3 py-2 border-b border-slate-800/70"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#f4ead1]">
                            {UNIT_SPECS[type].shortLabel}
                          </div>
                          <div className="text-xs text-slate-400">
                            {UNIT_SPECS[type].badge} · {UNIT_SPECS[type].category}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              panel.setter((prev) => ({
                                ...prev,
                                [type]: Math.max(0, prev[type] - 1),
                              }))
                            }
                            className="w-7 h-7 rounded bg-[#141820] border border-slate-700 text-sm hover:border-[#d4af37] cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-mono-tabular text-sm">
                            {panel.counts[type]}
                          </span>
                          <button
                            onClick={() =>
                              panel.setter((prev) => ({
                                ...prev,
                                [type]: Math.min(8, prev[type] + 1),
                              }))
                            }
                            className="w-7 h-7 rounded bg-[#141820] border border-slate-700 text-sm hover:border-[#d4af37] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </main>
        </div>
      )}

      {/* LIVE BATTLEFIELD & POST-BATTLE OVERLAY */}
      {(screen === 'playing' || screen === 'battle_result') && sim && hudData && (
        <div className="relative w-full h-full">
          <canvas
            ref={canvasRef}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onWheel={handleCanvasWheel}
            onContextMenu={(e) => e.preventDefault()}
            onMouseLeave={() => setHoverTooltip(null)}
            className={`w-full h-full block ${
              barrageMode || aimMode ? 'cursor-crosshair' : 'cursor-default'
            }`}
          />

          {/* TOP HUD BAR */}
          <div className="absolute top-0 left-0 right-0 px-3 py-2 bg-[#141920] border-b border-[#C8A252] shadow-[inset_0_-1px_0_rgba(200,162,82,0.35)] flex items-center justify-between gap-4">
            {/* Top-Left: Import Aksum Battle + Province Metadata */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => {
                  setImportError(null);
                  setImportOpen(true);
                }}
                className="px-3 py-1.5 text-xs font-semibold brass-btn rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Import Aksum Battle
              </button>
              <button
                onClick={() => setManualOpen(true)}
                className="px-2.5 py-1.5 text-xs font-medium bg-[#1C232D] text-[#F4ECE1] border border-[#C8A252]/55 rounded hover:border-[#C8A252] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manual
              </button>
              <button
                onClick={() => setScreen('menu')}
                className="px-2.5 py-1.5 text-xs font-medium bg-[#1C232D] text-[#F4ECE1] border border-[#C8A252]/40 rounded hover:border-[#C8A252] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Menu
              </button>
              <div className="hidden xl:flex items-center gap-2 text-xs text-[#F4ECE1]/85 truncate">
                <span className="font-display font-semibold text-[#C8A252]">{sim.province}</span>
                <span aria-hidden="true">·</span>
                <span>{TERRAIN_INFO[sim.map.id].shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{SEASON_INFO[sim.season].shortLabel}</span>
                {sim.fortificationLevel > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-[#E6C27A]">
                      Fort {sim.fortificationLevel}
                    </span>
                  </>
                )}
                {sim.modifiers.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#E6C27A]">{sim.modifiers.join(', ')}</span>
                  </>
                )}
              </div>
            </div>

            {/* Top-Center: Faction Strength Balance */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="text-xs font-semibold text-[#f4ead1] whitespace-nowrap">
                  {sim.attackerMeta.name}
                  {sim.playerSide === 'attacker' ? ' (You)' : ''}
                </div>
                <div className="text-xs font-mono-tabular text-slate-300">
                  {hudData.atkActive} active
                </div>
              </div>
              <div className="w-40 h-3 bg-[#0e1117] border border-slate-700 rounded overflow-hidden flex">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${hudData.atkPct}%`,
                    backgroundColor: sim.attackerMeta.colorHex,
                  }}
                />
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${100 - hudData.atkPct}%`,
                    backgroundColor: sim.defenderMeta.colorHex,
                  }}
                />
              </div>
              <div className="text-left">
                <div className="text-xs font-semibold text-[#f4ead1] whitespace-nowrap">
                  {sim.defenderMeta.name}
                  {sim.playerSide === 'defender' ? ' (You)' : ''}
                </div>
                <div className="text-xs font-mono-tabular text-slate-300">
                  {hudData.defActive} active
                </div>
              </div>
            </div>

            {/* Top-Right: Speed, Tactical Tab, Auto-Pause, Mute/Unmute */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-[#1C232D] border border-[#C8A252]/60 rounded p-0.5">
                {([0, 1, 2] as SpeedSetting[]).map((sp) => (
                  <button
                    key={sp}
                    onClick={() => {
                      setSpeed(sp);
                      setAutoPauseNotice(null);
                      soundEngine.playClick();
                    }}
                    className={`px-2.5 py-1 text-xs font-mono-tabular rounded whitespace-nowrap shrink-0 cursor-pointer ${
                      speed === sp
                        ? 'bg-[#C8A252] text-[#141920] font-semibold'
                        : 'text-[#F4ECE1]/80 hover:text-[#F4ECE1]'
                    }`}
                  >
                    {sp === 0 ? 'Pause' : `${sp}x`}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setShowTacticalOverlay((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded border whitespace-nowrap shrink-0 cursor-pointer ${
                  showTacticalOverlay
                    ? 'bg-[#C8A252]/20 border-[#C8A252] text-[#F4ECE1]'
                    : 'bg-[#1C232D] border-[#C8A252]/45 text-[#F4ECE1]/85'
                }`}
              >
                Tactical (Tab)
              </button>

              <select
                value={autoPauseTrigger}
                onChange={(e) => setAutoPauseTrigger(e.target.value as AutoPauseTrigger)}
                aria-label="Auto-Pause Trigger"
                className="px-2 py-1.5 text-xs bg-[#1C232D] border border-[#C8A252]/45 rounded text-[#F4ECE1] cursor-pointer"
              >
                <option value="off">Auto-Pause: Off</option>
                <option value="flanked">Auto-Pause: Flanked</option>
                <option value="elephant_panic">Auto-Pause: Elephant Shock</option>
                <option value="unit_rout">Auto-Pause: Unit Rout</option>
              </select>

              <button
                onClick={() => {
                  const next = !muted;
                  soundEngine.muted = next;
                  setMuted(next);
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded border whitespace-nowrap shrink-0 cursor-pointer ${
                  muted
                    ? 'bg-[#2B1D20] border-rose-400/60 text-rose-200'
                    : 'bg-[#1C232D] border-[#C8A252]/55 text-[#F4ECE1]'
                }`}
              >
                {muted ? 'Unmute' : 'Mute'}
              </button>
            </div>
          </div>

          {/* AUTO-PAUSE BANNER */}
          {autoPauseNotice && speed === 0 && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 px-4 py-2 brass-panel rounded flex items-center gap-3">
              <span className="text-xs font-semibold text-[#E6C27A]">
                Auto-Paused: {autoPauseNotice}
              </span>
              <button
                onClick={() => {
                  setAutoPauseNotice(null);
                  setSpeed(1);
                }}
                className="px-2.5 py-1 text-xs font-semibold brass-btn rounded cursor-pointer"
              >
                Resume
              </button>
            </div>
          )}

          {/* LEFT SIDEBAR: ROYAL POWERS & SELECTED UNIT ORDERS */}
          <div className="absolute top-16 left-3 flex flex-col gap-2 w-60 pointer-events-auto">
            <div className="p-2.5 brass-panel rounded flex flex-col gap-1.5">
              <div className="text-xs font-display font-semibold text-[#C8A252]">
                Royal Aksumite Powers
              </div>
              <button
                disabled={sim.abilityCooldowns.rally > 0}
                onClick={() => triggerRoyalHornRally(sim)}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs rounded bg-[#1C232D] border border-[#C8A252]/40 hover:border-[#C8A252] text-[#F4ECE1] disabled:opacity-45 cursor-pointer"
              >
                <span>F1 · Royal War Horn</span>
                <span className="font-mono-tabular text-[#E6C27A]">
                  {sim.abilityCooldowns.rally > 0
                    ? `${Math.ceil(sim.abilityCooldowns.rally)}s`
                    : 'Ready'}
                </span>
              </button>
              <button
                disabled={sim.abilityCooldowns.forcedMarch > 0}
                onClick={() => triggerForcedMarch(sim, selectedIdsRef.current)}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs rounded bg-[#1C232D] border border-[#C8A252]/40 hover:border-[#C8A252] text-[#F4ECE1] disabled:opacity-45 cursor-pointer"
              >
                <span>F2 · Kebero War Drums</span>
                <span className="font-mono-tabular text-sky-300">
                  {sim.abilityCooldowns.forcedMarch > 0
                    ? `${Math.ceil(sim.abilityCooldowns.forcedMarch)}s`
                    : 'Ready'}
                </span>
              </button>
              <button
                disabled={sim.abilityCooldowns.siegeSalvo > 0}
                onClick={() => setBarrageMode((v) => !v)}
                className={`flex items-center justify-between px-2.5 py-1.5 text-xs rounded border text-[#F4ECE1] disabled:opacity-45 cursor-pointer ${
                  barrageMode
                    ? 'bg-orange-500/25 border-orange-400 text-orange-100'
                    : 'bg-[#1C232D] border-[#C8A252]/40 hover:border-[#C8A252]'
                }`}
              >
                <span>F3 · Onager Barrage</span>
                <span className="font-mono-tabular text-orange-300">
                  {sim.abilityCooldowns.siegeSalvo > 0
                    ? `${Math.ceil(sim.abilityCooldowns.siegeSalvo)}s`
                    : barrageMode
                      ? 'Aim Map'
                      : 'Ready'}
                </span>
              </button>
            </div>

            {hudData.selected.length > 0 && (
              <div className="p-2.5 brass-panel rounded flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F4ECE1]">
                    {hudData.selected.length === 1
                      ? hudData.selected[0].name
                      : `${hudData.selected.length} Regiments Selected`}
                  </span>
                  <span className="font-mono-tabular text-[#F4ECE1]/65">Q/E Rotate</span>
                </div>

                {hudData.selected.length === 1 && (
                  <div className="text-xs text-[#F4ECE1]/85 flex flex-col gap-0.5">
                    <div>
                      HP {Math.round(hudData.selected[0].hp)}/{hudData.selected[0].maxHp} · Morale{' '}
                      {Math.round(hudData.selected[0].morale)}
                    </div>
                    <div>
                      Stamina {Math.round(hudData.selected[0].stamina)}% ·{' '}
                      {getUnitStatusLabel(hudData.selected[0], sim.map)}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['fire_at_will', 'Engage'],
                      ['hold_position', 'Shield Wall'],
                      ['charge', 'Charge'],
                      ['last_stand', 'Royal Stand'],
                      ['retreat', 'Withdraw'],
                    ] as Array<[TacticalStance, string]>
                  ).map(([st, label]) => {
                    const active = hudData.selected.every((u) => u.stance === st);
                    return (
                      <button
                        key={st}
                        onClick={() => applyStanceToSelected(st)}
                        className={`px-2 py-1 text-xs rounded border whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#C8A252]/20 border-[#C8A252] text-[#F4ECE1]'
                            : 'bg-[#1C232D] border-[#C8A252]/35 text-[#F4ECE1]/80 hover:border-[#C8A252]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setAimMode((v) => !v)}
                    className={`px-2 py-1 text-xs rounded border whitespace-nowrap cursor-pointer ${
                      aimMode
                        ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                        : 'bg-[#1C232D] border-[#C8A252]/35 text-[#F4ECE1]/80'
                    }`}
                  >
                    R · Aim Face
                  </button>
                </div>

                {hudData.hasSiegeSelected && (
                  <button
                    onClick={() => {
                      for (const u of hudData.selected) {
                        if (isSiegeUnit(u)) buildSapperBarricade(sim, u);
                      }
                      setHudTick((t) => t + 1);
                    }}
                    className="w-full py-1.5 text-xs font-medium rounded bg-amber-600/25 border border-[#C8A252] text-[#F4ECE1] hover:bg-amber-600/35 cursor-pointer"
                  >
                    T · Build Timber Stakes
                  </button>
                )}
              </div>
            )}
          </div>

          {/* HOVER TOOLTIP */}
          {hoverTooltip && (
            <div
              className="pointer-events-none absolute px-2.5 py-1.5 bg-[#141920] border border-[#C8A252]/70 rounded text-xs max-w-xs shadow-lg text-[#F4ECE1]"
              style={{
                left: Math.min(window.innerWidth - 240, hoverTooltip.x + 14),
                top: Math.min(window.innerHeight - 150, hoverTooltip.y + 14),
              }}
            >
              <div className="font-semibold text-[#C8A252]">{hoverTooltip.terrain.label}</div>
              <div className="text-[#F4ECE1]/80">{hoverTooltip.terrain.modifiers}</div>
              {hoverTooltip.unit && (
                <div className="mt-1 pt-1 border-t border-[#C8A252]/30 text-[#F4ECE1]">
                  <div className="font-semibold">
                    {hoverTooltip.unit.name} ({UNIT_SPECS[hoverTooltip.unit.type].badge})
                  </div>
                  <div className="font-mono-tabular text-[#F4ECE1]/80">
                    HP {Math.round(hoverTooltip.unit.hp)}/{hoverTooltip.unit.maxHp} · Morale{' '}
                    {Math.round(hoverTooltip.unit.morale)} ·{' '}
                    {getUnitStatusLabel(hoverTooltip.unit, sim.map)}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BOTTOM ROSTER BAR + MINIMAP */}
          <div className="absolute bottom-0 left-0 right-0 px-3 py-2 bg-[#141920] border-t border-[#C8A252] shadow-[inset_0_1px_0_rgba(200,162,82,0.35)] flex items-end justify-between gap-4">
            <div className="flex items-center gap-4 overflow-x-auto pb-0.5">
              {(['Infantry', 'Cavalry', 'Siege'] as const).map((cat) => {
                const list = hudData.groupedRoster[cat];
                if (list.length === 0) return null;
                return (
                  <div key={cat} className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-medium text-slate-400 mr-1">{cat}</span>
                    {list.map((u) => {
                      const isSel = selectedIdsRef.current.has(u.id);
                      const dead = u.hp <= 0;
                      const hpPct = Math.round((Math.max(0, u.hp) / u.maxHp) * 100);
                      return (
                        <button
                          key={u.id}
                          disabled={dead}
                          onMouseEnter={() => setHoveredRosterType(u.type)}
                          onMouseLeave={() => setHoveredRosterType(null)}
                          onClick={(e) => {
                            if (e.ctrlKey || e.metaKey || e.detail >= 2) {
                              const matching = sim.units
                                .filter(
                                  (x) =>
                                    x.hp > 0 &&
                                    x.faction === sim.playerSide &&
                                    x.type === u.type,
                                )
                                .map((x) => x.id);
                              selectedIdsRef.current = new Set(matching);
                            } else if (e.shiftKey) {
                              const next = new Set(selectedIdsRef.current);
                              if (next.has(u.id)) next.delete(u.id);
                              else next.add(u.id);
                              selectedIdsRef.current = next;
                            } else {
                              selectedIdsRef.current = new Set([u.id]);
                            }
                            if (u.type === 'war_elephants') {
                              soundEngine.playElephantTrumpet();
                            } else {
                              soundEngine.playClick();
                            }
                            setHudTick((t) => t + 1);
                          }}
                          className={`px-2.5 py-1.5 rounded border text-left min-w-[78px] transition-colors cursor-pointer ${
                            dead
                              ? 'opacity-35 bg-[#0f131a] border-slate-800'
                              : isSel
                                ? 'bg-[#d4af37]/20 border-[#d4af37]'
                                : 'bg-[#1b212c] border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-xs font-mono-tabular">
                            <span className="font-semibold text-[#f4ead1]">
                              {UNIT_SPECS[u.type].badge}
                            </span>
                            <span className={u.routing ? 'text-rose-400' : 'text-emerald-300'}>
                              {dead ? '0%' : u.routing ? 'ROUT' : `${hpPct}%`}
                            </span>
                          </div>
                          <div className="w-full h-1 bg-slate-800 rounded mt-1 overflow-hidden">
                            <div
                              className={`h-full ${
                                u.routing ? 'bg-slate-400' : 'bg-emerald-400'
                              }`}
                              style={{ width: `${hpPct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <div className="shrink-0 flex flex-col items-end gap-1">
              <canvas
                ref={minimapRef}
                width={186}
                height={108}
                onClick={handleMinimapClick}
                className="border border-[#d4af37]/40 rounded cursor-pointer bg-[#11151c]"
              />
            </div>
          </div>

          {/* POST-BATTLE EXPORT RESULT MODAL */}
          {screen === 'battle_result' && resultPacket && (
            <div className="absolute inset-0 bg-[#0B0E13]/85 flex items-center justify-center p-6 z-40">
              <div className="w-full max-w-2xl brass-panel rounded-lg p-6 flex flex-col gap-5 text-[#F4ECE1]">
                <div className="flex items-start justify-between gap-4 border-b border-[#C8A252]/35 pb-4">
                  <div>
                    <div className="text-xs font-mono-tabular text-[#C8A252]">
                      {resultPacket.province} · Campaign Battle Resolved
                    </div>
                    <h2 className="font-display text-2xl font-bold text-[#F4ECE1] mt-1">
                      {resultPacket.winner === sim.playerSide ? 'Victory Achieved' : 'Army Defeated'}
                    </h2>
                    <div className="text-xs text-[#F4ECE1]/80 mt-1">
                      Winner:{' '}
                      <span className="font-semibold capitalize text-[#F4ECE1]">
                        {resultPacket.winner}
                      </span>{' '}
                      · Trophy Earned:{' '}
                      <span className="font-semibold text-[#E6C27A]">
                        {resultPacket.trophy_earned ? 'Yes' : 'No'}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#F4ECE1]/80 mb-2">
                    Surviving Winning Regiments
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {ALL_UNIT_TYPES.map((type) => (
                      <div
                        key={type}
                        className="px-3 py-2 bg-[#1C232D] border border-[#C8A252]/40 rounded flex items-center justify-between text-xs"
                      >
                        <span className="text-[#F4ECE1]/90">{UNIT_SPECS[type].shortLabel}</span>
                        <span className="font-mono-tabular font-semibold text-[#C8A252]">
                          {resultPacket.surviving_units[type]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-[#F4ECE1]/85">
                      Export Result to Board (aksum_result_v1)
                    </span>
                    <button
                      onClick={handleCopyResultJson}
                      className="px-3.5 py-1.5 text-xs font-semibold brass-btn rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedResult ? 'Copied Battle Result JSON' : 'Copy Battle Result JSON'}
                    </button>
                  </div>
                  <pre className="p-3 bg-[#0E1218] border border-[#C8A252]/40 rounded text-xs font-mono-tabular text-[#F4ECE1] overflow-x-auto max-h-52">
                    {resultJsonText}
                  </pre>
                </div>

                <div className="flex items-center justify-end gap-3 pt-1">
                  {onComplete && (
                    <button
                      onClick={() => onComplete(resultJsonText)}
                      className="px-4 py-2 text-xs font-bold brass-btn rounded cursor-pointer"
                    >
                      Return Result to Campaign
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setImportError(null);
                      setImportOpen(true);
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-[#1C232D] border border-[#C8A252]/60 text-[#F4ECE1] rounded hover:border-[#C8A252] cursor-pointer"
                  >
                    Import Another Battle
                  </button>
                  <button
                    onClick={() => setScreen('menu')}
                    className="px-4 py-2 text-xs font-medium bg-[#141920] border border-[#C8A252]/35 text-[#F4ECE1]/80 rounded hover:text-[#F4ECE1] cursor-pointer"
                  >
                    Return to Menu
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* IMPORT AKSUM BATTLE MODAL */}
      {importOpen && (
        <div className="fixed inset-0 bg-[#0B0E13]/85 flex items-center justify-center p-6 z-50">
          <div className="w-full max-w-2xl brass-panel rounded-lg p-6 flex flex-col gap-4 text-[#F4ECE1]">
            <div className="flex items-center justify-between border-b border-[#C8A252]/35 pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#C8A252]">
                  Import Aksum Battle
                </h2>
                <p className="text-xs text-[#F4ECE1]/75 mt-0.5">
                  Paste an aksum_battle_v1 JSON export from Throne of Aksum: 18 Months
                </p>
              </div>
              <button
                onClick={() => setImportOpen(false)}
                className="px-3 py-1.5 text-xs bg-[#1C232D] border border-[#C8A252]/45 rounded text-[#F4ECE1]/85 hover:text-[#F4ECE1] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => {
                  setImportText(SAMPLE_AKSUM_BATTLE_JSON);
                  setImportError(null);
                  soundEngine.playClick();
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#1C232D] border border-[#C8A252]/60 text-[#E6C27A] rounded hover:border-[#C8A252] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Load Sample Aksum Clash
              </button>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#F4ECE1]/80">Command Side:</span>
                {(['attacker', 'defender'] as FactionSide[]).map((side) => (
                  <button
                    key={side}
                    onClick={() => setImportSide(side)}
                    className={`px-3 py-1 rounded border capitalize cursor-pointer ${
                      importSide === side
                        ? 'bg-[#C8A252]/20 border-[#C8A252] text-[#F4ECE1]'
                        : 'bg-[#1C232D] border-[#C8A252]/35 text-[#F4ECE1]/75'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError(null);
              }}
              rows={13}
              spellCheck={false}
              className="w-full p-3 bg-[#0E1218] border border-[#C8A252]/40 rounded font-mono-tabular text-xs text-[#F4ECE1] focus:outline-none focus:border-[#C8A252]"
            />

            {importError && (
              <div className="px-3 py-2 bg-rose-950/70 border border-rose-500/70 rounded text-xs text-rose-200">
                {importError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setImportOpen(false)}
                className="px-4 py-2 text-xs bg-[#1C232D] border border-[#C8A252]/35 rounded text-[#F4ECE1]/80 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeployImportedJson}
                className="px-5 py-2 text-xs font-semibold brass-btn rounded cursor-pointer"
              >
                Deploy Armies
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AKSUMITE FIELD MANUAL MODAL */}
      {manualOpen && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-6 z-50">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-[#181d27] border border-[#d4af37]/60 rounded-lg p-6 flex flex-col gap-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-700/70 pb-3">
              <h2 className="font-display text-xl font-bold text-[#e8ca74]">
                Aksumite Field Manual &amp; Controls
              </h2>
              <button
                onClick={() => setManualOpen(false)}
                className="px-3 py-1.5 text-xs bg-[#141820] border border-slate-700 rounded text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
              <div className="p-3.5 bg-[#141820] border border-slate-700/70 rounded flex flex-col gap-1.5">
                <div className="font-semibold text-[#f4ead1]">Battlefield Controls</div>
                <div>Left-Click / Drag Box: Select single or multiple regiments</div>
                <div>Double-Click / Ctrl+Click: Select all units of same class</div>
                <div>Right-Click: Advance or focus-fire enemy unit</div>
                <div>Right-Click + Drag: Form multi-unit battle line with facing</div>
                <div>Shift + Right-Click: Queue movement waypoints</div>
                <div>Q / E or R: Rotate formation facing</div>
                <div>Ctrl + 1/2/3: Bind control groups (tap to select, double-tap to focus)</div>
                <div>Space: Tactical Pause · Tab: LOS, Cover &amp; Phalanx overlay</div>
              </div>

              <div className="p-3.5 bg-[#141820] border border-slate-700/70 rounded flex flex-col gap-1.5">
                <div className="font-semibold text-[#f4ead1]">Seasons &amp; Intrigue Modifiers</div>
                <div>Monsoon Rains: -20% Archer range, mud slows heavy units (Marines immune)</div>
                <div>Trade Winds: Eastbound arrows gain +12% range; westbound -12%</div>
                <div>Desert Oasis: Foot stamina drains 25% faster away from Oasis water</div>
                <div>Bribed Gatekeeper: Gate begins breached &amp; defenders at -15% morale</div>
                <div>Sabotaged Granaries: Defender units start at -30% stamina</div>
                <div>Fatigued: Attacker units start at -15% stamina</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const App = TacticalBattleView;
export default TacticalBattleView;
