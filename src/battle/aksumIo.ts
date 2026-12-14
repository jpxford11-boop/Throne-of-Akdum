import {
  AKSUM_FACTION_COLORS,
  ALL_UNIT_TYPES,
  AksumBattleImportPacket,
  AksumBattleResultPacket,
  AksumFactionColorId,
  AksumSeasonId,
  AksumTerrainId,
  FactionSide,
  Unit,
  UnitType,
} from './types';

export const SAMPLE_AKSUM_BATTLE_JSON = JSON.stringify(
  {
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
      name: 'Red Sea Garrison',
      color: 'carmine',
      units: {
        highland_spearmen: 3,
        war_elephants: 1,
        red_sea_marines: 1,
        camel_scouts: 1,
        sabaean_archers: 2,
        siege_engineers: 1,
      },
    },
  },
  null,
  2,
);

function normalizeTerrain(raw: unknown): AksumTerrainId {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'port_city' || s.includes('port') || s.includes('adulis') || s.includes('coast')) {
    return 'port_city';
  }
  if (s === 'desert_oasis' || s.includes('desert') || s.includes('oasis') || s.includes('nubia')) {
    return 'desert_oasis';
  }
  if (s === 'lush_valley' || s.includes('valley') || s.includes('lush') || s.includes('tekeze')) {
    return 'lush_valley';
  }
  return 'highland_cliff';
}

function normalizeSeason(raw: unknown): AksumSeasonId {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'monsoon_rains' || s.includes('monsoon') || s.includes('rain') || s.includes('kiremt')) {
    return 'monsoon_rains';
  }
  if (s === 'trade_winds' || s.includes('wind') || s.includes('trade')) {
    return 'trade_winds';
  }
  return 'dry_season';
}

function normalizeColor(raw: unknown, fallback: AksumFactionColorId): AksumFactionColorId {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'lapis' || s === AKSUM_FACTION_COLORS.lapis.hex.toLowerCase()) return 'lapis';
  if (s === 'carmine' || s === AKSUM_FACTION_COLORS.carmine.hex.toLowerCase()) return 'carmine';
  if (s === 'jade' || s === AKSUM_FACTION_COLORS.jade.hex.toLowerCase()) return 'jade';
  if (s === 'ochre' || s === AKSUM_FACTION_COLORS.ochre.hex.toLowerCase()) return 'ochre';
  return fallback;
}

function normalizeUnitsRecord(raw: unknown): Record<UnitType, number> {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Record<UnitType, number> = {
    highland_spearmen: 0,
    war_elephants: 0,
    red_sea_marines: 0,
    camel_scouts: 0,
    sabaean_archers: 0,
    siege_engineers: 0,
  };
  for (const key of ALL_UNIT_TYPES) {
    const val = Number(src[key] ?? 0);
    out[key] = Number.isFinite(val) ? Math.max(0, Math.min(10, Math.round(val))) : 0;
  }
  return out;
}

export function parseAksumBattleJson(
  raw: string,
): { ok: true; packet: AksumBattleImportPacket } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste an aksum_battle_v1 JSON block or load the sample clash.' };
  }
  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(trimmed);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: 'Battle JSON must be a top-level object.' };
    }
    parsed = obj as Record<string, unknown>;
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse'}`,
    };
  }

  if (parsed.schema && String(parsed.schema) !== 'aksum_battle_v1') {
    return {
      ok: false,
      error: `Unsupported schema "${String(parsed.schema)}". Expected "aksum_battle_v1".`,
    };
  }

  const attackerRaw = (parsed.attacker && typeof parsed.attacker === 'object'
    ? parsed.attacker
    : {}) as Record<string, unknown>;
  const defenderRaw = (parsed.defender && typeof parsed.defender === 'object'
    ? parsed.defender
    : {}) as Record<string, unknown>;

  const attackerUnits = normalizeUnitsRecord(attackerRaw.units);
  const defenderUnits = normalizeUnitsRecord(defenderRaw.units);

  const atkCount = ALL_UNIT_TYPES.reduce((sum, k) => sum + attackerUnits[k], 0);
  const defCount = ALL_UNIT_TYPES.reduce((sum, k) => sum + defenderUnits[k], 0);
  if (atkCount <= 0) {
    return { ok: false, error: 'Attacker army must contain at least 1 Aksumite unit.' };
  }
  if (defCount <= 0) {
    return { ok: false, error: 'Defender army must contain at least 1 Aksumite unit.' };
  }

  const fortRaw = Number(parsed.fortification_level ?? 0);
  const fort = Number.isFinite(fortRaw) ? Math.max(0, Math.min(3, Math.round(fortRaw))) : 0;
  const modifiers = Array.isArray(parsed.modifiers)
    ? parsed.modifiers.map((m) => String(m).trim()).filter(Boolean)
    : [];

  return {
    ok: true,
    packet: {
      schema: 'aksum_battle_v1',
      province: String(parsed.province || 'Aksumite Frontier').trim() || 'Aksumite Frontier',
      terrain: normalizeTerrain(parsed.terrain),
      season: normalizeSeason(parsed.season),
      fortification_level: fort,
      modifiers,
      attacker: {
        name: String(attackerRaw.name || 'Attacker Force').trim() || 'Attacker Force',
        color: normalizeColor(attackerRaw.color, 'lapis'),
        units: attackerUnits,
      },
      defender: {
        name: String(defenderRaw.name || 'Defender Force').trim() || 'Defender Force',
        color: normalizeColor(defenderRaw.color, 'carmine'),
        units: defenderUnits,
      },
    },
  };
}

export function buildAksumResultPacket(
  province: string,
  winner: FactionSide,
  playerSide: FactionSide,
  units: Unit[],
): AksumBattleResultPacket {
  const surviving: Record<UnitType, number> = {
    highland_spearmen: 0,
    war_elephants: 0,
    red_sea_marines: 0,
    camel_scouts: 0,
    sabaean_archers: 0,
    siege_engineers: 0,
  };

  let winnerInitialTotal = 0;
  let winnerAliveNonRouting = 0;
  for (const u of units) {
    if (u.faction !== winner) continue;
    winnerInitialTotal++;
    if (u.hp > 0 && !u.routing) {
      surviving[u.type]++;
      winnerAliveNonRouting++;
    }
  }

  // Fallback: if all units routed simultaneously, count hp > 0
  if (winnerAliveNonRouting === 0) {
    for (const u of units) {
      if (u.faction === winner && u.hp > 0) {
        surviving[u.type]++;
        winnerAliveNonRouting++;
      }
    }
  }

  const trophyEarned =
    winner === playerSide ||
    (winnerInitialTotal > 0 && winnerAliveNonRouting / winnerInitialTotal >= 0.45);

  return {
    schema: 'aksum_result_v1',
    province,
    winner,
    surviving_units: surviving,
    trophy_earned: trophyEarned,
  };
}
