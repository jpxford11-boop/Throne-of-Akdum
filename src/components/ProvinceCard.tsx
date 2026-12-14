import React, { useState } from 'react';
import {
  X,
  Coins,
  Anchor,
  Footprints,
  Shield,
  AlertTriangle,
  CheckCircle2,
  UserPlus,
  Sparkles,
  ScrollText,
  Swords,
  Crown,
  Award,
  EyeOff,
  Hammer,
} from 'lucide-react';
import {
  ArmyRoster,
  ArmyState,
  BLOC_LIST,
  FavorActionType,
  MINISTERS,
  MinisterId,
  NEGUS_OBSESSIONS,
  ProvinceDef,
  ProvinceId,
  ProvinceRuntimeState,
  ROYAL_GUARD_META,
  STELA_BASE_COST,
  SWAY_BLOC_COST,
  TRIBUTE_BASE_COST,
  TRIBUTE_ESCALATION,
  TerrainType,
  UNIT_DEFS,
  UNIT_ORDER,
  UnitType,
  WRIT_COST,
  countMinisterBlocs,
  getTaxMultiplier,
} from '../game/data';
import { PROVINCES, ReachableInfo } from '../game/provinces';
import { MinisterIconSvg } from './MinisterIconSvg';

interface ProvinceCardProps {
  province: ProvinceDef | null;
  provinceState: ProvinceRuntimeState | null;
  stationedEnemyArmy: ArmyState | null;
  playerRoster: ArmyRoster;
  isScouted: boolean;
  playerMinisterId: MinisterId;
  playerPawnProvinceId: ProvinceId;
  supplyDistance: number;
  supplyLimit: number;
  currentAct: 1 | 2 | 3;
  gold: number;
  trophies: number;
  tributeCount: number;
  ownsRedSeaPort: boolean;
  obsessionIndex: number;
  obsessionProgress: { current: number; target: number; complete: boolean };
  obsessionClaimed: boolean;
  swayedThisTurn: boolean;
  monumentManiaActive: boolean;
  callToCrusadeActive: boolean;
  royalInspectionActive: boolean;
  lastFavorActionType: FavorActionType | null;
  reachableMap: Map<ProvinceId, ReachableInfo>;
  tutorialHighlightAction?: 'recruit' | 'sway' | 'stela' | null;
  onClose: () => void;
  onSelectNeighbor: (id: ProvinceId) => void;
  onRecruitUnit: (id: ProvinceId, unitType: UnitType) => void;
  onSwayBloc: (id: ProvinceId) => void;
  onBuyWrit: (id: ProvinceId) => void;
  onImmediateAssault: (id: ProvinceId) => void;
  onErectStela: (id: ProvinceId) => void;
  onRoyalTribute: () => void;
  onExchangeSpoils: () => void;
  onClaimObsession: () => void;
}

function getTerrainBannerGradient(terrain: TerrainType): string {
  switch (terrain) {
    case 'Lush Valley':
      return 'linear-gradient(135deg, #2d4421 0%, #4b6935 55%, #1d2c19 100%)';
    case 'Highland Cliff':
      return 'linear-gradient(135deg, #4f3d28 0%, #866a45 55%, #2a2117 100%)';
    case 'Desert Oasis':
      return 'linear-gradient(135deg, #6e552e 0%, #b59259 55%, #372b19 100%)';
    case 'Main Port City':
    case 'Port City':
    case 'Island Port':
      return 'linear-gradient(135deg, #16394a 0%, #245b6e 55%, #12232d 100%)';
  }
}

export const ProvinceCard: React.FC<ProvinceCardProps> = ({
  province,
  provinceState,
  stationedEnemyArmy,
  playerRoster,
  isScouted,
  playerMinisterId,
  playerPawnProvinceId,
  supplyDistance,
  supplyLimit,
  currentAct,
  gold,
  trophies,
  tributeCount,
  ownsRedSeaPort,
  obsessionIndex,
  obsessionProgress,
  obsessionClaimed,
  swayedThisTurn,
  monumentManiaActive,
  callToCrusadeActive,
  royalInspectionActive,
  lastFavorActionType,
  reachableMap,
  tutorialHighlightAction,
  onClose,
  onSelectNeighbor,
  onRecruitUnit,
  onSwayBloc,
  onBuyWrit,
  onImmediateAssault,
  onErectStela,
  onRoyalTribute,
  onExchangeSpoils,
  onClaimObsession,
}) => {
  const [selectedUnit, setSelectedUnit] = useState<UnitType>('highland_spearmen');

  const isOpen = Boolean(province && provinceState);

  const ownerName =
    provinceState?.owner === 'royal_guard'
      ? ROYAL_GUARD_META.name
      : provinceState?.owner
        ? MINISTERS[provinceState.owner].shortTitle
        : 'Unclaimed';

  const ownerColor =
    provinceState?.owner === 'royal_guard'
      ? ROYAL_GUARD_META.colorPrimary
      : provinceState?.owner
        ? MINISTERS[provinceState.owner].colorPrimary
        : null;

  const reach = province ? reachableMap.get(province.id) : undefined;
  const playerTaxPct = provinceState
    ? Math.round(getTaxMultiplier(provinceState, playerMinisterId) * 100)
    : 0;
  const playerBlocs = provinceState
    ? countMinisterBlocs(provinceState.blocs, playerMinisterId)
    : 0;
  const isStationedHere = province ? playerPawnProvinceId === province.id : false;
  const isOwnedByPlayer = provinceState?.owner === playerMinisterId;
  const inSupply = supplyDistance <= supplyLimit;

  const baseStelaCost =
    playerMinisterId === 'keeper_stelae' ? STELA_BASE_COST / 2 : STELA_BASE_COST;
  const stelaCost = baseStelaCost + (callToCrusadeActive ? 30 : 0);
  const swayCost = royalInspectionActive ? 10 : SWAY_BLOC_COST;
  const tributeCost = ownsRedSeaPort
    ? TRIBUTE_BASE_COST
    : TRIBUTE_BASE_COST + tributeCount * TRIBUTE_ESCALATION;

  const chosenUnitDef = UNIT_DEFS[selectedUnit];
  const canRecruit = isStationedHere && isOwnedByPlayer && gold >= chosenUnitDef.costGold;
  const canSway =
    Boolean(provinceState) &&
    isStationedHere &&
    provinceState!.tier === 'Frontier' &&
    playerBlocs < 3 &&
    !swayedThisTurn &&
    gold >= swayCost;
  const canStartStela =
    Boolean(provinceState) &&
    isOwnedByPlayer &&
    !provinceState!.hasStela &&
    provinceState!.stelaBuildTurnsLeft === 0 &&
    gold >= stelaCost;
  const canBuyWrit =
    Boolean(provinceState) &&
    currentAct === 2 &&
    provinceState!.owner !== null &&
    provinceState!.owner !== playerMinisterId &&
    provinceState!.owner !== 'royal_guard' &&
    !provinceState!.sanctionedAgainst &&
    gold >= WRIT_COST;

  const isBesiegedByPlayer = provinceState?.besiegedBy === playerMinisterId;
  const obsession = NEGUS_OBSESSIONS[obsessionIndex % NEGUS_OBSESSIONS.length];

  return (
    <aside
      aria-label={province ? `${province.name} province drawer` : 'Province drawer'}
      aria-hidden={!isOpen}
      className={`province-drawer pointer-events-auto fixed top-12 right-0 bottom-0 z-25 w-80 overflow-y-auto text-[#efe3c8] transition-transform duration-200 ease-out ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      {province && provinceState && (
        <div className="flex flex-col">
          {/* Terrain Header Banner */}
          <div
            className="relative border-b border-[#c5a059]/60 px-4 py-3.5"
            style={{ background: getTerrainBannerGradient(province.terrain) }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-display font-bold tracking-[0.18em] uppercase text-[#e8cf8a]">
                  {provinceState.tier} · {province.terrain}
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <h2 className="font-display text-xl font-bold tracking-wide text-[#fff3d2] drop-shadow">
                    {province.name}
                  </h2>
                  {provinceState.sanctionedAgainst && (
                    <span className="rounded bg-[#7a1919] border border-[#e6be58]/80 px-1.5 py-0.5 font-display text-[9px] font-bold uppercase text-[#ffe4b5]">
                      Writ
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#dfd3b8]">{province.region}</div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close province drawer"
                className="rounded border border-[#c5a059]/40 bg-[#12161c]/70 p-1 text-[#d5c5a1] hover:border-[#c5a059] hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-3.5 space-y-2.5">
            {/* Tax Yield & Ruler */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded bg-[#0d1015] border border-[#c5a059]/25 px-2.5 py-2">
                <div className="text-[11px] text-[#9b8e77]">Tax Yield</div>
                <div className="mt-0.5 flex items-center gap-1.5 font-display text-xs font-bold tabular-nums text-[#f4d474]">
                  <Coins className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
                  <span>
                    +{province.goldYield}G ({playerTaxPct}%)
                  </span>
                </div>
              </div>

              <div className="rounded bg-[#0d1015] border border-[#c5a059]/25 px-2.5 py-2">
                <div className="text-[11px] text-[#9b8e77]">Ruler</div>
                <div className="mt-0.5 flex items-center gap-1.5 font-semibold text-[#f1e5ca] truncate">
                  {ownerColor && (
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-[#f6d983]"
                      style={{ backgroundColor: ownerColor }}
                    />
                  )}
                  <span className="truncate">{ownerName}</span>
                </div>
              </div>
            </div>

            {/* 3-Bloc Influence Bars */}
            {provinceState.tier === 'Frontier' && (
              <div className="rounded bg-[#0f141b] border border-[#c5a059]/30 p-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#baa98b]">
                  <span className="font-display font-semibold text-[#e6cf90]">
                    3-Bloc Influence
                  </span>
                  <span className="font-display font-bold text-[#f2d482]">
                    {playerBlocs}/3 Pips
                  </span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {BLOC_LIST.map((b) => {
                    const holder = provinceState.blocs[b.key];
                    const m = holder ? MINISTERS[holder] : null;
                    return (
                      <div key={b.key} className="flex items-center gap-2 text-[11px]">
                        <span className="w-16 text-[#d6c8ab]">{b.label}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1e242e] border border-[#3a414d]">
                          <div
                            className="h-full transition-all duration-200"
                            style={{
                              width: m ? '100%' : '0%',
                              backgroundColor: m ? m.colorPrimary : 'transparent',
                            }}
                          />
                        </div>
                        <span className="w-16 text-right truncate text-[10px] text-[#afa084]">
                          {m ? m.shortTitle : 'Neutral'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Supply Status & Fortification */}
            <div className="flex items-center justify-between gap-2 rounded bg-[#0d1015] border border-[#c5a059]/25 px-2.5 py-1.5 text-xs">
              <div className="flex items-center gap-1.5">
                {inSupply ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#64c48a]" aria-hidden="true" />
                    <span className="text-[#c5e5d0]">
                      Supply:{' '}
                      {supplyDistance === 0
                        ? 'Source'
                        : `${supplyDistance}/${supplyLimit} step${supplyDistance > 1 ? 's' : ''}`}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-[#e65c50]" aria-hidden="true" />
                    <span className="text-[#f7b2aa]">Out of Supply (-1/mo)</span>
                  </>
                )}
              </div>

              {province.maxFortification > 0 && (
                <div className="flex items-center gap-1 font-display text-[11px] font-bold text-[#e6c367]">
                  <Shield className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
                  <span>
                    {isScouted
                      ? `${provinceState.fortification}/${province.maxFortification}`
                      : '?/?'}
                  </span>
                </div>
              )}
            </div>

            {/* Garrison / Enemy Force Check (Fog of War) */}
            {stationedEnemyArmy && (
              <div className="rounded bg-[#181312] border border-[#8f5e3e]/55 px-2.5 py-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#c9b798]">Enemy Garrison</span>
                  {isScouted ? (
                    <span className="font-display font-bold tabular-nums text-[#f8c67c]">
                      {stationedEnemyArmy.troops} Troops
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[#b5a387]">
                      <EyeOff className="h-3.5 w-3.5 text-[#9a8b74]" aria-hidden="true" />
                      <span>? (Fog of War)</span>
                    </span>
                  )}
                </div>
                {isScouted && (
                  <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] text-[#baa688]">
                    {UNIT_ORDER.filter((u) => stationedEnemyArmy.roster[u] > 0).map((u) => (
                      <span key={u} className="rounded bg-[#0e1014] px-1.5 py-0.5 border border-[#44392c]">
                        {stationedEnemyArmy.roster[u]} {UNIT_DEFS[u].name.split(' ').pop()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Siege Banner */}
            {isBesiegedByPlayer && provinceState.fortification > 0 && (
              <div className="rounded border border-[#db7448]/65 bg-[#361712] p-2.5 text-xs">
                <div className="font-display font-bold text-[#ffd2a6]">
                  Walled City Under Siege ({provinceState.fortification} Turns Left)
                </div>
                <button
                  type="button"
                  onClick={() => onImmediateAssault(province.id)}
                  className="brass-button mt-2 flex w-full items-center justify-center gap-1.5 rounded px-3 py-1.5 font-display text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer"
                >
                  <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Immediate Assault</span>
                </button>
              </div>
            )}

            {/* Reachability Hint */}
            {reach && (
              <div className="flex items-center justify-between rounded bg-[#231f16] border border-[#c5a059]/55 px-2.5 py-1.5 text-xs text-[#f6df9d]">
                <span>
                  {reach.isSeaCrossing
                    ? `Red Sea Lane (${reach.seaCost === 0 ? 'Free' : `${reach.seaCost}G`})`
                    : reach.steps === 2
                      ? '2 Land Steps'
                      : 'Land Road'}
                </span>
                <span className="font-display font-semibold">Click Map to Move</span>
              </div>
            )}

            {/* Garrison Roster & Recruitment */}
            {isStationedHere && isOwnedByPlayer && (
              <div className="rounded border border-[#c5a059]/30 bg-[#0e1218] p-2.5">
                <div className="flex items-center justify-between text-[11px] font-display font-bold text-[#f2d482]">
                  <span>Garrison Roster</span>
                  <span className="text-[10px] font-normal text-[#b5a486]">
                    Pick Unit
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1">
                  {UNIT_ORDER.map((uId) => {
                    const u = UNIT_DEFS[uId];
                    const count = playerRoster[uId] ?? 0;
                    const active = selectedUnit === uId;
                    return (
                      <button
                        key={uId}
                        type="button"
                        onClick={() => setSelectedUnit(uId)}
                        title={`${u.name}: ${u.role} (${u.costGold}G for +${u.countPerRecruit})`}
                        className={`flex items-center justify-between rounded border px-1.5 py-1 text-[10px] cursor-pointer transition-colors ${
                          active
                            ? 'border-[#e6be58] bg-[#2a2114] text-[#ffe5a3]'
                            : 'border-[#333944] bg-[#131820] text-[#cfc0a3] hover:border-[#8e6f30]'
                        }`}
                      >
                        <span className="truncate">
                          {u.name
                            .replace('Highland ', '')
                            .replace('Red Sea ', '')
                            .replace('Siege ', '')}
                        </span>
                        <span className="font-display font-bold tabular-nums text-[#f2d27a]">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => onRecruitUnit(province.id, selectedUnit)}
                  disabled={!canRecruit}
                  className={`mt-1.5 flex w-full items-center justify-center gap-1.5 rounded border border-[#c5a059]/75 bg-[#1b222c] px-2 py-1.5 font-display text-[10.5px] font-bold text-[#f2dfb2] hover:border-[#f4d474] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer ${
                    tutorialHighlightAction === 'recruit' ? 'tutorial-ring' : ''
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
                  <span>
                    Recruit +{chosenUnitDef.countPerRecruit} {chosenUnitDef.name} ({chosenUnitDef.costGold}G)
                  </span>
                </button>
              </div>
            )}

            {/* Sway & Writ Single-Line Actions */}
            {provinceState.tier === 'Frontier' && (
              <button
                type="button"
                onClick={() => onSwayBloc(province.id)}
                disabled={!canSway}
                className={`flex w-full items-center justify-center gap-1.5 rounded border border-[#c5a059]/75 bg-[#19202a] px-2.5 py-1.5 font-display text-[11px] font-bold text-[#f2dfb2] hover:border-[#f4d474] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer ${
                  tutorialHighlightAction === 'sway' ? 'tutorial-ring' : ''
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
                <span>Sway Local Bloc ({swayCost}G)</span>
              </button>
            )}

            {currentAct === 2 &&
              provinceState.owner !== null &&
              provinceState.owner !== playerMinisterId &&
              provinceState.owner !== 'royal_guard' && (
                <button
                  type="button"
                  onClick={() => onBuyWrit(province.id)}
                  disabled={!canBuyWrit}
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-[#b55d47]/80 bg-[#2e1613] px-2.5 py-1.5 font-display text-[11px] font-bold text-[#ffd7be] hover:border-[#e6be58] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                >
                  <ScrollText className="h-3.5 w-3.5 text-[#e6be58]" aria-hidden="true" />
                  <span>
                    {provinceState.sanctionedAgainst
                      ? 'Royal Writ Active'
                      : `Buy Royal Writ (${WRIT_COST}G)`}
                  </span>
                </button>
              )}

            {/* 4 Pillars of Imperial Favor */}
            <div className="rounded border border-[#c5a059]/30 bg-[#0e1218] p-2.5">
              <div className="flex items-center justify-between text-[11px] font-display font-bold text-[#f2d482]">
                <span>4 Pillars of Favor</span>
                <span className="text-[10px] font-normal text-[#b5a486]">
                  {monumentManiaActive ? 'Monument Mania x2' : 'Repeat = -50%'}
                </span>
              </div>

              <div className="mt-2 space-y-1.5">
                <button
                  type="button"
                  onClick={() => onErectStela(province.id)}
                  disabled={!canStartStela}
                  className={`flex w-full items-center justify-center gap-1.5 rounded border border-[#5f826c]/75 bg-[#15241c] px-2.5 py-1.5 font-display text-[10.5px] font-bold text-[#c9f0d8] hover:border-[#7ce2a4] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer ${
                    tutorialHighlightAction === 'stela' ? 'tutorial-ring' : ''
                  }`}
                >
                  {provinceState.stelaBuildTurnsLeft > 0 ? (
                    <>
                      <Hammer className="h-3.5 w-3.5 text-[#f6d983]" aria-hidden="true" />
                      <span>Building Stela ({provinceState.stelaBuildTurnsLeft}t left)</span>
                    </>
                  ) : (
                    <>
                      <MinisterIconSvg icon="obelisk" className="h-3.5 w-3.5 text-[#82e0a8]" />
                      <span>
                        {provinceState.hasStela
                          ? 'Stela Erected'
                          : `Erect Granite Stela (${stelaCost}G · 2t)`}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onRoyalTribute}
                  disabled={gold < tributeCost}
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-[#8e6f30]/75 bg-[#221b12] px-2.5 py-1.5 font-display text-[10.5px] font-bold text-[#f6df9d] hover:border-[#e6be58] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                >
                  <Crown className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
                  <span>
                    Royal Tribute ({tributeCost}G{lastFavorActionType === 'TRIBUTE' ? ' · ½' : ''})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onExchangeSpoils}
                  disabled={trophies <= 0}
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-[#8e6f30]/75 bg-[#1e1a24] px-2.5 py-1.5 font-display text-[10.5px] font-bold text-[#e8d7f5] hover:border-[#d4af37] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                >
                  <Award className="h-3.5 w-3.5 text-[#e6be58]" aria-hidden="true" />
                  <span>
                    Parade War Spoils ({trophies}) · +{lastFavorActionType === 'SPOILS' ? 9 : 18} Favor
                  </span>
                </button>
              </div>

              <div className="mt-2 rounded border border-[#c5a059]/25 bg-[#0a0d12] p-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-[#e7ca80]">
                    {obsession.title}
                  </span>
                  <span className="font-display tabular-nums text-[#f6df9d]">
                    {obsessionProgress.current}/{obsessionProgress.target}
                  </span>
                </div>
                {!obsessionClaimed && obsessionProgress.complete && (
                  <button
                    type="button"
                    onClick={onClaimObsession}
                    className="brass-button mt-1.5 w-full rounded py-1 font-display text-[10px] font-bold uppercase cursor-pointer"
                  >
                    Claim +{obsession.rewardFavor} Favor &amp; Relic
                  </button>
                )}
              </div>
            </div>

            {/* Connected Provinces */}
            <div className="pt-2 border-t border-[#c5a059]/20">
              <div className="mb-1.5 text-[11px] tracking-wide text-[#a89b82]">
                Connected Provinces
              </div>
              <div className="flex flex-wrap gap-1.5">
                {province.landNeighbors.map((nId) => {
                  const neighbor = PROVINCES[nId];
                  return (
                    <button
                      key={`land-${nId}`}
                      type="button"
                      onClick={() => onSelectNeighbor(nId)}
                      className="flex items-center gap-1 rounded border border-[#4a525e] bg-[#161b23] px-2 py-1 text-xs text-[#e5d8bc] hover:border-[#c5a059] hover:text-[#fff3d1] transition-colors cursor-pointer"
                    >
                      <Footprints className="h-3 w-3 text-[#b59252]" aria-hidden="true" />
                      <span>{neighbor.name}</span>
                    </button>
                  );
                })}

                {province.seaNeighbors.map((sId) => {
                  const neighbor = PROVINCES[sId];
                  return (
                    <button
                      key={`sea-${sId}`}
                      type="button"
                      onClick={() => onSelectNeighbor(sId)}
                      className="flex items-center gap-1 rounded border border-[#3a7b8c] bg-[#10222b] px-2 py-1 text-xs text-[#bcebf4] hover:border-[#7ce2ee] hover:text-white transition-colors cursor-pointer"
                    >
                      <Anchor className="h-3 w-3 text-[#6cc8d6]" aria-hidden="true" />
                      <span>{neighbor.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
