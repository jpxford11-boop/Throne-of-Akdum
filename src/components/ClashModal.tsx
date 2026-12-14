import React, { useEffect, useMemo, useState } from 'react';
import { Swords, Shield, Copy, Check, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  ActInfo,
  ArmyRoster,
  BattleResolutionResult,
  ClashState,
  MINISTERS,
  ProvinceRuntimeState,
  ROYAL_GUARD_META,
  SeasonName,
  UNIT_ORDER,
  UnitType,
} from '../game/data';
import { PROVINCES } from '../game/provinces';
import { MinisterIconSvg } from './MinisterIconSvg';

interface ClashModalProps {
  clash: ClashState | null;
  provinceState: ProvinceRuntimeState | null;
  actInfo: ActInfo;
  season: SeasonName;
  attackerTroops: number;
  defenderTroops: number;
  attackerRoster: ArmyRoster | null;
  defenderRoster: ArmyRoster | null;
  onResolve: (winner: 'attacker' | 'defender', result?: BattleResolutionResult) => void;
  onLaunchTactical?: (battleJson: string, playerSide: 'attacker' | 'defender') => void;
  playerMinisterId?: string;
}

function formatFactionName(fullName: string): string {
  return fullName.replace(/^The\s+/i, '');
}

function buildUnitMap(roster: ArmyRoster | null): ArmyRoster {
  return {
    highland_spearmen: Math.max(0, Math.floor(roster?.highland_spearmen ?? 0)),
    war_elephants: Math.max(0, Math.floor(roster?.war_elephants ?? 0)),
    red_sea_marines: Math.max(0, Math.floor(roster?.red_sea_marines ?? 0)),
    camel_scouts: Math.max(0, Math.floor(roster?.camel_scouts ?? 0)),
    sabaean_archers: Math.max(0, Math.floor(roster?.sabaean_archers ?? 0)),
    siege_engineers: Math.max(0, Math.floor(roster?.siege_engineers ?? 0)),
  };
}

function extractPartialRoster(raw: unknown): Partial<ArmyRoster> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: Partial<ArmyRoster> = {};
  let foundAny = false;
  for (const unit of UNIT_ORDER) {
    const val = obj[unit];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[unit as UnitType] = Math.max(0, Math.floor(val));
      foundAny = true;
    } else if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
      out[unit as UnitType] = Math.max(0, Math.floor(Number(val)));
      foundAny = true;
    }
  }
  return foundAny ? out : undefined;
}

function parseBattleResultJson(
  rawText: string,
  attackerFaction: string,
  defenderFaction: string
): { result?: BattleResolutionResult; error?: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { error: 'Paste the battle result JSON from Lines of Battle first.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { error: 'Invalid JSON syntax. Please paste the complete result JSON object.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: 'Result must be a JSON object containing a "winner" field.' };
  }

  const record = parsed as Record<string, unknown>;
  const rawWinner = typeof record.winner === 'string' ? record.winner.trim().toLowerCase() : '';

  let winner: 'attacker' | 'defender' | null = null;
  if (rawWinner === 'attacker' || rawWinner === 'defender') {
    winner = rawWinner;
  } else if (rawWinner && rawWinner === attackerFaction.toLowerCase()) {
    winner = 'attacker';
  } else if (rawWinner && rawWinner === defenderFaction.toLowerCase()) {
    winner = 'defender';
  }

  if (!winner) {
    return {
      error: 'Missing or invalid "winner" field (expected "attacker" or "defender").',
    };
  }

  const atkObj =
    record.attacker && typeof record.attacker === 'object'
      ? (record.attacker as Record<string, unknown>)
      : null;
  const defObj =
    record.defender && typeof record.defender === 'object'
      ? (record.defender as Record<string, unknown>)
      : null;
  const survivorsObj =
    record.survivors && typeof record.survivors === 'object'
      ? (record.survivors as Record<string, unknown>)
      : null;

  const attackerUnits =
    extractPartialRoster(atkObj?.units) ??
    extractPartialRoster(atkObj?.survivors) ??
    extractPartialRoster(record.attacker_units) ??
    extractPartialRoster(record.attacker_survivors) ??
    extractPartialRoster(survivorsObj?.attacker);

  const defenderUnits =
    extractPartialRoster(defObj?.units) ??
    extractPartialRoster(defObj?.survivors) ??
    extractPartialRoster(record.defender_units) ??
    extractPartialRoster(record.defender_survivors) ??
    extractPartialRoster(survivorsObj?.defender);

  return {
    result: {
      winner,
      attackerUnits,
      defenderUnits,
      fromLinesOfBattle: true,
    },
  };
}

export const ClashModal: React.FC<ClashModalProps> = ({
  clash,
  provinceState,
  actInfo,
  season,
  attackerTroops,
  defenderTroops,
  attackerRoster,
  defenderRoster,
  onResolve,
  onLaunchTactical,
  playerMinisterId,
}) => {
  const [copied, setCopied] = useState(false);
  const [resultInput, setResultInput] = useState('');
  const [resultError, setResultError] = useState<string | null>(null);

  useEffect(() => {
    setCopied(false);
    setResultInput('');
    setResultError(null);
  }, [clash]);

  const battleJson = useMemo(() => {
    if (!clash || !provinceState) return '';
    const province = PROVINCES[clash.provinceId];
    const attacker = MINISTERS[clash.attackerId];
    const defenderMeta =
      clash.defenderId === 'royal_guard'
        ? ROYAL_GUARD_META
        : MINISTERS[clash.defenderId];

    const attackerModifiers =
      clash.attackerModifiers ??
      [
        ...(clash.attackerMoraleBonusPct > 0 ? ['War Horn (+15% Morale)'] : []),
        ...(clash.withoutGeneral ? ['No General'] : []),
        ...(clash.seaTollPaid > 0 ? ['Amphibious Landing'] : []),
        ...(clash.isImmediateAssault ? ['Wall Assault'] : []),
      ];

    const defenderModifiers =
      clash.defenderModifiers ??
      [
        ...(clash.defenderMoralePenaltyPct > 0 ? ['Bribed Gatekeeper'] : []),
        ...(provinceState.fortification > 0 ? ['Fortified Walls'] : []),
      ];

    const payload = {
      schema: 'aksum_battle_v1',
      province: province.name,
      terrain: province.terrain,
      season,
      fortification_level: provinceState.fortification,
      attacker: {
        faction: formatFactionName(attacker.name),
        color: attacker.colorPrimary,
        units: buildUnitMap(attackerRoster),
        modifiers: attackerModifiers,
      },
      defender: {
        faction: formatFactionName(defenderMeta.name),
        color: defenderMeta.colorPrimary,
        units: buildUnitMap(defenderRoster),
        modifiers: defenderModifiers,
      },
    };

    return JSON.stringify(payload, null, 2);
  }, [clash, provinceState, season, attackerRoster, defenderRoster]);

  if (!clash || !provinceState) return null;

  const province = PROVINCES[clash.provinceId];
  const attacker = MINISTERS[clash.attackerId];
  const defenderMeta =
    clash.defenderId === 'royal_guard'
      ? ROYAL_GUARD_META
      : MINISTERS[clash.defenderId];

  const handleCopyBattleData = async () => {
    try {
      await navigator.clipboard.writeText(battleJson);
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyBattleResult = () => {
    const parsed = parseBattleResultJson(
      resultInput,
      formatFactionName(attacker.name),
      formatFactionName(defenderMeta.name)
    );
    if (parsed.error || !parsed.result) {
      setResultError(parsed.error ?? 'Unable to parse Battle Result JSON.');
      return;
    }
    setResultError(null);
    onResolve(parsed.result.winner, parsed.result);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clash-heading"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090c11]/82 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-md border border-[#c5a059]/80 bg-gradient-to-b from-[#1a2029] to-[#10141a] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.92)]">
        <div className="border-b border-[#c99e3c]/25 pb-3 text-center">
          <div className="text-xs tracking-[0.2em] uppercase text-[#d8b154]">
            {actInfo.roman} · {season}
          </div>
          <h2
            id="clash-heading"
            className="mt-1 font-display text-2xl font-bold tracking-wide text-[#f7e4b2]"
          >
            BATTLE CLASH · {province.name.toUpperCase()}
          </h2>
          <div className="mt-1 text-xs text-[#b5a486]">
            {province.terrain} · Fortification Level {provinceState.fortification}
            {clash.defenderMoralePenaltyPct > 0 &&
              ` · Defender -${clash.defenderMoralePenaltyPct}% Morale`}
            {clash.attackerMoraleBonusPct > 0 &&
              ` · Attacker +${clash.attackerMoraleBonusPct}% Morale`}
            {clash.withoutGeneral && ` · Covert Raid (No General)`}
          </div>
        </div>

        {clash.wasIllegalCoreAttack && (
          <div className="mt-3 flex items-center gap-2 rounded border border-[#db5c4d]/70 bg-[#3a1512] px-3 py-2 text-xs text-[#ffd2c9]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#f27868]" aria-hidden="true" />
            <span>
              Traitor Penalty Applied (-30 Favor) &amp; Neutral Royal Guard Dispatched!
            </span>
          </div>
        )}

        {/* Attacker vs Defender */}
        <div className="mt-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex flex-col items-center rounded border border-[#c99e3c]/30 bg-[#1a130e] p-2.5 text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#d4af37] shadow-lg"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${attacker.colorPrimary}, ${attacker.colorDark})`,
              }}
            >
              <MinisterIconSvg icon={attacker.icon} className="h-5 w-5 text-[#f8df8c]" />
            </div>
            <div className="mt-1.5 text-[10px] uppercase tracking-wider text-[#d9b252]">
              Attacker
            </div>
            <div className="font-display text-sm font-bold text-[#f4e4bc]">
              {attacker.shortTitle}
            </div>
            <div className="mt-0.5 font-display text-xs tabular-nums text-[#cab998]">
              {attackerTroops} Units
            </div>
          </div>

          <div className="font-display text-sm font-bold text-[#b89242]">VS</div>

          <div className="flex flex-col items-center rounded border border-[#c99e3c]/30 bg-[#1a130e] p-2.5 text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#d4af37] shadow-lg"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${defenderMeta.colorPrimary}, ${defenderMeta.colorDark})`,
              }}
            >
              <MinisterIconSvg icon={defenderMeta.icon} className="h-5 w-5 text-[#f8df8c]" />
            </div>
            <div className="mt-1.5 text-[10px] uppercase tracking-wider text-[#9bb3bd]">
              Defender
            </div>
            <div className="font-display text-sm font-bold text-[#f4e4bc]">
              {defenderMeta.shortTitle}
            </div>
            <div className="mt-0.5 font-display text-xs tabular-nums text-[#cab998]">
              {defenderTroops} Units
            </div>
          </div>
        </div>

        {/* aksum_battle_v1 Export Preview */}
        <pre className="mt-3 max-h-36 overflow-auto rounded border border-[#c99e3c]/25 bg-[#0c0e12] p-2.5 font-mono text-[10.5px] leading-snug text-[#cbd5e1]">
          {battleJson}
        </pre>

        {/* 1-Click Copy Battle Data Button */}
        <button
          type="button"
          onClick={handleCopyBattleData}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded border border-[#8e6f30]/80 bg-[#1b222a] px-4 py-2 font-display text-xs font-bold tracking-wider uppercase text-[#e8d9b5] hover:border-[#e2bc58] hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#6ad492]" aria-hidden="true" />
              <span className="text-[#9ee8b9]">Battle Data Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
              <span>Copy Battle Data</span>
            </>
          )}
        </button>

        {onLaunchTactical && (
          <button
            type="button"
            onClick={() =>
              onLaunchTactical(
                battleJson,
                playerMinisterId && clash.defenderId === playerMinisterId ? 'defender' : 'attacker'
              )
            }
            className="mt-3 brass-button flex w-full items-center justify-center gap-2 rounded px-4 py-2.5 font-display text-xs font-bold tracking-wider uppercase cursor-pointer"
          >
            <Swords className="h-4 w-4" aria-hidden="true" />
            <span>Fight in Tactical Engine</span>
          </button>
        )}

        {/* Paste Battle Result JSON Receiver */}
        <div className="mt-3 rounded border border-[#c99e3c]/30 bg-[#13171e] p-3">
          <label
            htmlFor="lob-result-json"
            className="block font-display text-[11px] font-bold tracking-wider uppercase text-[#e3c67c]"
          >
            Paste Battle Result JSON from Lines of Battle
          </label>
          <textarea
            id="lob-result-json"
            rows={3}
            value={resultInput}
            onChange={(e) => {
              setResultInput(e.target.value);
              if (resultError) setResultError(null);
            }}
            placeholder='{"winner":"attacker","attacker":{"units":{"highland_spearmen":4}},"defender":{"units":{"highland_spearmen":1}}}'
            className="mt-1.5 w-full resize-y rounded border border-[#6e5628]/80 bg-[#0c0e12] px-2.5 py-1.5 font-mono text-[11px] leading-snug text-[#e2e8f0] placeholder:text-[#5d6878] focus:border-[#d4af37] focus:outline-none"
          />
          {resultError && (
            <p role="alert" className="mt-1 text-[11px] font-medium text-[#f28b82]">
              {resultError}
            </p>
          )}
          <button
            type="button"
            onClick={handleApplyBattleResult}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded border border-[#629c78]/80 bg-[#182c21] px-4 py-2 font-display text-xs font-bold tracking-wider uppercase text-[#b9f2cc] hover:border-[#7fe0a4] hover:bg-[#1e3729] transition-colors cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4 text-[#7fe0a4]" aria-hidden="true" />
            <span>Apply Battle Result</span>
          </button>
        </div>

        {/* Manual Resolution Fallback Buttons */}
        <div className="mt-3 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onResolve('attacker')}
            className="brass-button flex flex-1 items-center justify-center gap-2 rounded px-4 py-2 font-display text-xs font-bold tracking-wider uppercase whitespace-nowrap cursor-pointer"
          >
            <Swords className="h-4 w-4" aria-hidden="true" />
            <span>Attacker Won</span>
          </button>

          <button
            type="button"
            onClick={() => onResolve('defender')}
            className="flex flex-1 items-center justify-center gap-2 rounded border border-[#8e6f30] bg-[#1e262e] px-4 py-2 font-display text-xs font-bold tracking-wider uppercase text-[#e7dcc3] hover:border-[#d4af37] hover:bg-[#27313b] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Shield className="h-4 w-4 text-[#8dc2d0]" aria-hidden="true" />
            <span>Defender Won</span>
          </button>
        </div>
      </div>
    </div>
  );
};
