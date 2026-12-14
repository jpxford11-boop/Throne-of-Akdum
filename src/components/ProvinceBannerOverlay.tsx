import React from 'react';
import { Shield, AlertTriangle, Hammer, Eye } from 'lucide-react';
import {
  ArmyState,
  BLOC_LIST,
  MINISTERS,
  MinisterId,
  PawnKey,
  ProvinceId,
  ProvinceRuntimeState,
  ROYAL_GUARD_META,
} from '../game/data';
import { PROVINCE_LIST, isAdjacentToPlayerTerritory } from '../game/provinces';
import { MinisterIconSvg } from './MinisterIconSvg';

interface ProvinceBannerOverlayProps {
  provinceStates: Record<ProvinceId, ProvinceRuntimeState>;
  armies: Record<PawnKey, ArmyState>;
  supplyDistances: Record<ProvinceId, number>;
  playerMinisterId: MinisterId;
  activeArmySelected: boolean;
  hoveredProvinceId?: ProvinceId | null;
  tutorialHighlightProvinceId?: ProvinceId | null;
  camera: { x: number; y: number; scale: number };
}

export const ProvinceBannerOverlay: React.FC<ProvinceBannerOverlayProps> = ({
  provinceStates,
  armies,
  supplyDistances,
  playerMinisterId,
  activeArmySelected,
  hoveredProvinceId,
  tutorialHighlightProvinceId,
  camera,
}) => {
  const playerArmy = armies[playerMinisterId];

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      aria-hidden="true"
    >
      {PROVINCE_LIST.map((prov) => {
        const st = provinceStates[prov.id];
        const sx = camera.x + prov.pawnPos.x * camera.scale;
        const sy = camera.y + prov.pawnPos.y * camera.scale;

        const isOwnedByPlayer = st.owner === playerMinisterId;
        const hasPlayerArmy = playerArmy.provinceId === prov.id;
        const stationedEnemy = (Object.values(armies) as ArmyState[]).find(
          (a) => a.id !== playerMinisterId && a.provinceId === prov.id
        );
        const isOutOfSupply = hasPlayerArmy && (supplyDistances[prov.id] ?? 99) > 2;
        const isScouted = isAdjacentToPlayerTerritory(
          prov.id,
          playerMinisterId,
          provinceStates,
          playerArmy.provinceId
        );
        const isHovered = hoveredProvinceId === prov.id;
        const isTutorialTarget = tutorialHighlightProvinceId === prov.id;

        const activeMeta = hasPlayerArmy
          ? MINISTERS[playerMinisterId]
          : st.owner
            ? st.owner === 'royal_guard'
              ? ROYAL_GUARD_META
              : MINISTERS[st.owner]
            : null;

        const uiScale = Math.max(0.74, Math.min(1.16, camera.scale * 0.98));

        return (
          <div
            key={prov.id}
            style={{
              transform: `translate(${sx}px, ${sy}px) translate(-50%, -35%) scale(${uiScale})`,
            }}
            className="absolute top-0 left-0 flex flex-col items-center"
          >
            {/* Chunky 30px Risk-Style Beveled Enamel & Brass Medallion Token */}
            <div
              className="medallion-token relative flex items-center justify-center"
              style={{
                transform: isHovered
                  ? 'translate3d(0, -3px, 0) scale(1.08)'
                  : 'translate3d(0, 0, 0) scale(1)',
              }}
            >
              {isTutorialTarget && (
                <div className="tutorial-ring absolute -inset-2 rounded-full pointer-events-none" />
              )}

              {hasPlayerArmy && activeArmySelected && !isTutorialTarget && (
                <div className="absolute -inset-1.5 rounded-full border-2 border-[#f8d367] shadow-[0_0_12px_rgba(248,211,103,0.75)]" />
              )}

              {activeMeta ? (
                <div
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 shadow-[0_5px_10px_rgba(0,0,0,0.88),inset_0_1px_1px_rgba(255,244,200,0.55)]"
                  style={{
                    borderColor:
                      isHovered || isScouted || isOwnedByPlayer || hasPlayerArmy
                        ? '#E8C66B'
                        : activeMeta.colorBorder,
                    background: `radial-gradient(circle at 32% 28%, ${activeMeta.colorPrimary} 0%, ${activeMeta.colorDark} 88%)`,
                  }}
                >
                  <MinisterIconSvg
                    icon={activeMeta.icon}
                    className="h-4 w-4 text-[#fae6a2] drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)]"
                  />
                </div>
              ) : (
                <div
                  className={`flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] bg-gradient-to-b from-[#232933] to-[#141920] shadow-[0_4px_8px_rgba(0,0,0,0.8)] ${
                    isHovered ? 'border-[#f5d57a]' : 'border-[#c8a252]/85'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-[#c8a252] shadow-[0_0_4px_rgba(200,162,82,0.8)]" />
                </div>
              )}

              {/* Crisp Troop-Strength Number Badge (or '?' in Fog of War) */}
              {hasPlayerArmy && (
                <span className="ml-1 rounded border-[1.5px] border-[#c8a252] bg-[#141920] px-1.5 py-0.5 font-display text-[10px] font-bold leading-none tabular-nums text-[#ffe89e] shadow-[0_3px_6px_rgba(0,0,0,0.85)]">
                  {playerArmy.troops}
                </span>
              )}

              {!hasPlayerArmy && stationedEnemy && (
                <span className="ml-1 rounded border-[1.5px] border-[#96753b] bg-[#141920] px-1.5 py-0.5 font-display text-[10px] font-bold leading-none tabular-nums text-[#e8d7b2] shadow-[0_3px_6px_rgba(0,0,0,0.85)]">
                  {isScouted ? stationedEnemy.troops : '?'}
                </span>
              )}

              {/* Out of Supply Alert */}
              {isOutOfSupply && (
                <div className="absolute -top-2 -right-2 flex h-4 w-4 items-center justify-center rounded-full border border-[#f8df92] bg-[#b81d1d] text-white shadow">
                  <AlertTriangle className="h-2.5 w-2.5" />
                </div>
              )}

              {/* Stela & Spy Status Badges */}
              {st.hasStela && (
                <div className="absolute -top-2 -left-2 flex h-4 w-4 items-center justify-center rounded-full border border-[#d4af37] bg-[#14221a] text-[#95e2b5] shadow">
                  <MinisterIconSvg icon="obelisk" className="h-2.5 w-2.5" />
                </div>
              )}
              {!st.hasStela && st.stelaBuildTurnsLeft > 0 && (
                <div className="absolute -top-2 -left-2.5 flex h-4 items-center gap-0.5 rounded-full border border-[#d4af37] bg-[#2a2115] px-1 text-[8px] font-display font-bold text-[#f7dc88] shadow">
                  <Hammer className="h-2.5 w-2.5" />
                  <span>{st.stelaBuildTurnsLeft}</span>
                </div>
              )}
              {st.revealedTurnsLeft > 0 && !isOwnedByPlayer && (
                <div className="absolute -bottom-1 -left-2 flex h-4 w-4 items-center justify-center rounded-full border border-[#7ce2ee] bg-[#13252d] text-[#8be8f4] shadow">
                  <Eye className="h-2.5 w-2.5" />
                </div>
              )}
            </div>

            {/* 3 Glowing Jewel Influence Pips Underneath (Nobles, Merchants, Clergy) */}
            <div className="mt-1 flex items-center gap-1 rounded-full border border-[#c8a252]/65 bg-[#141920]/92 px-2 py-0.5 shadow-[0_2px_6px_rgba(0,0,0,0.78)]">
              {BLOC_LIST.map((b) => {
                const holder = st.blocs[b.key];
                const pipColor = holder ? MINISTERS[holder].colorPrimary : '#252b34';
                return (
                  <span
                    key={b.key}
                    className="h-2 w-2 rounded-full border"
                    style={{
                      background: holder
                        ? `radial-gradient(circle at 35% 30%, #ffffffb0 0%, ${pipColor} 58%, #0c0e12 100%)`
                        : pipColor,
                      borderColor: holder ? '#f7dc88' : '#586270',
                      boxShadow: holder ? `0 0 5px ${MINISTERS[holder].colorBorder}` : 'none',
                    }}
                  />
                );
              })}

              {prov.maxFortification > 0 && isScouted && (
                <span className="ml-0.5 flex items-center gap-0.5 text-[8.5px] font-display font-bold text-[#f4d478]">
                  <Shield className="h-2.5 w-2.5" />
                  {st.fortification}
                </span>
              )}
            </div>

            {/* Sharp Cinzel Small-Caps Province Name with Dark Drop-Shadow */}
            <div className="mt-0.5 flex items-center gap-1 whitespace-nowrap">
              <span
                className="font-display text-[10.5px] font-bold tracking-[0.09em] uppercase text-[#FAF0D7]"
                style={{
                  textShadow:
                    '0 1px 2px #000000, 0 0 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,1)',
                }}
              >
                {prov.isCapital ? `★ ${prov.name}` : prov.name}
              </span>
              {st.sanctionedAgainst && (
                <span className="rounded bg-[#781818] border border-[#e8c25c] px-1 py-0 text-[7px] font-display font-bold text-[#ffe7b8]">
                  WRIT
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
