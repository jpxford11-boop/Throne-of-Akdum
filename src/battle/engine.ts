import { audio } from './audio';
import {
  clamp,
  computeSteeringPoint,
  dist,
  distToSegment,
  getElevation,
  getIntactBridgeAt,
  isInFord,
  isInSwamp,
  isInTown,
  isInWater,
  isInWoods,
  isNearOasisWater,
  isNearStoneWall,
  isOnCliff,
  isOnRoad,
  isWallBlockingSegment,
  normalizeAngle,
  rotateToward,
} from './maps';
import {
  ABILITY_COOLDOWN,
  AKSUM_FACTION_COLORS,
  ALL_UNIT_TYPES,
  AksumBattleImportPacket,
  AksumSeasonId,
  BARRAGE_RADIUS,
  Barricade,
  BattleEvent,
  BattleHighlight,
  BattleMap,
  Crater,
  Difficulty,
  ELEPHANT_SHOCKWAVE_RADIUS,
  FactionArmyMeta,
  FactionSide,
  FloatingCallout,
  Particle,
  Projectile,
  RALLY_ABILITY_RADIUS,
  TacticalStance,
  UNIT_SPECS,
  Unit,
  UnitType,
  Vec2,
  WORLD_H,
  WORLD_W,
  XP_THRESHOLDS,
} from './types';

export interface SimulationState {
  map: BattleMap;
  season: AksumSeasonId;
  province: string;
  fortificationLevel: number;
  modifiers: string[];
  playerSide: FactionSide;
  attackerMeta: FactionArmyMeta;
  defenderMeta: FactionArmyMeta;
  units: Unit[];
  barricades: Barricade[];
  particles: Particle[];
  craters: Crater[];
  projectiles: Projectile[];
  callouts: FloatingCallout[];
  highlights: BattleHighlight[];
  battleEvents: BattleEvent[];
  clock: number;
  aiThinkTimer: number;
  difficulty: Difficulty;
  shakeAmount: number;
  slowMoTimer: number;
  slowMoFlash: number;
  slowMoLabel: string;
  abilityCooldowns: {
    rally: number;
    forcedMarch: number;
    siegeSalvo: number;
  };
}

let uidCounter = 1;
export function nextId(prefix: string): string {
  return `${prefix}_${uidCounter++}`;
}

export function isPhalanxUnit(u: Unit): boolean {
  return u.type === 'highland_spearmen';
}

export function isCavalryBeastUnit(u: Unit): boolean {
  return u.type === 'war_elephants' || u.type === 'camel_scouts';
}

export function isSiegeUnit(u: Unit): boolean {
  return u.type === 'siege_engineers';
}

export function isFootUnit(u: Unit): boolean {
  return (
    u.type === 'highland_spearmen' ||
    u.type === 'red_sea_marines' ||
    u.type === 'sabaean_archers' ||
    u.type === 'siege_engineers'
  );
}

function isHeavyMudSlowed(u: Unit): boolean {
  return (
    u.type === 'highland_spearmen' ||
    u.type === 'war_elephants' ||
    u.type === 'siege_engineers'
  );
}

export function getUnitDimensions(u: Unit): { halfWidth: number; halfDepth: number } {
  const spec = UNIT_SPECS[u.type];
  return { halfWidth: spec.halfWidth, halfDepth: spec.halfDepth };
}

export function pointInUnit(px: number, py: number, u: Unit): boolean {
  const { halfWidth, halfDepth } = getUnitDimensions(u);
  const dx = px - u.x;
  const dy = py - u.y;
  const minHitRadius = Math.max(24, halfWidth + 7);
  if (dx * dx + dy * dy <= minHitRadius * minHitRadius) return true;
  const cos = Math.cos(-u.facing);
  const sin = Math.sin(-u.facing);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return Math.abs(lx) <= Math.max(22, halfDepth + 12) && Math.abs(ly) <= Math.max(24, halfWidth + 10);
}

export function createUnit(
  type: UnitType,
  faction: FactionSide,
  x: number,
  y: number,
  facing: number,
  index: number,
  difficulty: Difficulty = 'commander',
  isPlayer = true,
): Unit {
  const spec = UNIT_SPECS[type];
  let hpScale = 1;
  let moraleScale = 1;
  if (!isPlayer) {
    if (difficulty === 'cadet') {
      hpScale = 0.85;
      moraleScale = 0.88;
    } else if (difficulty === 'marshal') {
      hpScale = 1.15;
      moraleScale = 1.12;
    }
  }
  const maxHp = Math.round(spec.maxHp * hpScale);
  const maxMorale = Math.round(spec.maxMorale * moraleScale);
  return {
    id: nextId('unit'),
    name: `${spec.shortLabel} ${index}`,
    faction,
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    facing,
    targetFacing: facing,
    hp: maxHp,
    maxHp,
    morale: maxMorale,
    maxMorale,
    stamina: 100,
    maxStamina: 100,
    stance: 'fire_at_will',
    moveTarget: null,
    waypointQueue: [],
    attackTargetId: null,
    inRigidLine: false,
    braced: false,
    opportunityPauseTimer: 0,
    forcedMarchTimer: 0,
    lastStandTimer: 0,
    routing: false,
    setupTimer: isSiegeUnit({ type } as Unit) ? 0 : 0,
    chargeMomentum: 0,
    sapperCooldown: 0,
    fireCooldown: Math.random() * 0.25,
    meleeCooldown: 0,
    inMelee: false,
    inPhalanxSupport: false,
    disruptedTimer: 0,
    retreatRippleSent: false,
    recentShooters: [],
    tookFireRecently: 0,
    flankedWarningTimer: 0,
    lastCalloutTime: -10,
    kills: 0,
    xp: 0,
    veterancy: 0,
  };
}

function resolveSpawnPoint(
  x: number,
  y: number,
  map: BattleMap,
  type: UnitType,
): Vec2 {
  let sx = clamp(x, 65, WORLD_W - 65);
  let sy = clamp(y, 70, WORLD_H - 70);
  if (map.id === 'port_city' && sy > 590 && type !== 'red_sea_marines') {
    sy = 575;
  }
  if (isInWater(sx, sy, map, type) || isOnCliff(sx, sy, map)) {
    for (let dy = 30; dy <= 240; dy += 30) {
      for (const dir of [-1, 1]) {
        const cy = clamp(sy + dir * dy, 70, WORLD_H - 70);
        if (!isInWater(sx, cy, map, type) && !isOnCliff(sx, cy, map)) {
          return { x: sx, y: cy };
        }
      }
    }
  }
  return { x: sx, y: sy };
}

export function createUnitsFromAksumPacket(
  packet: AksumBattleImportPacket,
  map: BattleMap,
  playerSide: FactionSide,
  difficulty: Difficulty,
): Unit[] {
  const units: Unit[] = [];
  const hasBribedGate = packet.modifiers.some((m) =>
    m.toLowerCase().includes('bribed gatekeeper'),
  );
  const hasSabotagedGranaries = packet.modifiers.some((m) =>
    m.toLowerCase().includes('sabotaged granaries'),
  );
  const hasFatigued = packet.modifiers.some((m) =>
    m.toLowerCase().includes('fatigued'),
  );

  const spawnFaction = (side: FactionSide, counts: Record<UnitType, number>) => {
    const isAttacker = side === 'attacker';
    const facing = isAttacker ? 0 : Math.PI;
    const isPlayer = side === playerSide;

    const vanguardX = isAttacker ? 345 : map.walls.length > 0 ? 975 : 1035;
    const supportX = isAttacker ? 225 : map.walls.length > 0 ? 1105 : 1155;
    const rearX = isAttacker ? 120 : map.walls.length > 0 ? 1210 : 1265;
    const centerY = map.id === 'port_city' ? 355 : 410;

    // 1. Highland Spearmen + War Elephants in center vanguard
    const vanguardList: UnitType[] = [];
    for (let i = 0; i < (counts.highland_spearmen || 0); i++) {
      vanguardList.push('highland_spearmen');
    }
    for (let i = 0; i < (counts.war_elephants || 0); i++) {
      vanguardList.push('war_elephants');
    }
    const vanSpacing = 68;
    vanguardList.forEach((type, idx) => {
      const y = centerY + (idx - (vanguardList.length - 1) / 2) * vanSpacing;
      const pt = resolveSpawnPoint(vanguardX, y, map, type);
      units.push(createUnit(type, side, pt.x, pt.y, facing, idx + 1, difficulty, isPlayer));
    });

    // 2. Sabaean Archers in support line behind vanguard
    const arcCount = counts.sabaean_archers || 0;
    for (let i = 0; i < arcCount; i++) {
      const y = centerY + (i - (arcCount - 1) / 2) * 72;
      const pt = resolveSpawnPoint(supportX, y, map, 'sabaean_archers');
      units.push(createUnit('sabaean_archers', side, pt.x, pt.y, facing, i + 1, difficulty, isPlayer));
    }

    // 3. Red Sea Marines on southern coastal flank (or split flanks)
    const marCount = counts.red_sea_marines || 0;
    for (let i = 0; i < marCount; i++) {
      const y =
        map.id === 'port_city'
          ? 605 - i * 48
          : i % 2 === 0
            ? centerY + 190 + Math.floor(i / 2) * 52
            : centerY - 190 - Math.floor(i / 2) * 52;
      const pt = resolveSpawnPoint(vanguardX - (isAttacker ? 35 : -35), y, map, 'red_sea_marines');
      units.push(createUnit('red_sea_marines', side, pt.x, pt.y, facing, i + 1, difficulty, isPlayer));
    }

    // 4. Camel Scouts on northern/outer wings
    const camCount = counts.camel_scouts || 0;
    for (let i = 0; i < camCount; i++) {
      const y =
        map.id === 'port_city'
          ? 125 + i * 56
          : i % 2 === 0
            ? 145 + Math.floor(i / 2) * 56
            : 665 - Math.floor(i / 2) * 56;
      const pt = resolveSpawnPoint(supportX, y, map, 'camel_scouts');
      units.push(createUnit('camel_scouts', side, pt.x, pt.y, facing, i + 1, difficulty, isPlayer));
    }

    // 5. Siege Engineers in rear battery
    const sieCount = counts.siege_engineers || 0;
    for (let i = 0; i < sieCount; i++) {
      const y = centerY + (i - (sieCount - 1) / 2) * 82;
      const pt = resolveSpawnPoint(rearX, y, map, 'siege_engineers');
      units.push(createUnit('siege_engineers', side, pt.x, pt.y, facing, i + 1, difficulty, isPlayer));
    }
  };

  spawnFaction('attacker', packet.attacker.units);
  spawnFaction('defender', packet.defender.units);

  // Apply Intrigue Modifiers
  for (const u of units) {
    if (u.faction === 'defender') {
      if (hasBribedGate) {
        u.morale = Math.max(20, Math.round(u.maxMorale * 0.85));
      }
      if (hasSabotagedGranaries) {
        u.stamina = Math.max(15, Math.round(u.maxStamina * 0.7));
      }
    }
    if (u.faction === 'attacker' && hasFatigued) {
      u.stamina = Math.max(20, Math.round(u.maxStamina * 0.85));
    }
  }

  return units;
}

export function createSimulation(
  packet: AksumBattleImportPacket,
  map: BattleMap,
  playerSide: FactionSide,
  difficulty: Difficulty,
): SimulationState {
  const atkColor = AKSUM_FACTION_COLORS[packet.attacker.color];
  const defColor = AKSUM_FACTION_COLORS[packet.defender.color];
  return {
    map,
    season: packet.season,
    province: packet.province,
    fortificationLevel: packet.fortification_level,
    modifiers: [...packet.modifiers],
    playerSide,
    attackerMeta: {
      name: packet.attacker.name,
      colorId: atkColor.id,
      colorHex: atkColor.hex,
      trimHex: atkColor.trimHex,
      lightHex: atkColor.lightHex,
    },
    defenderMeta: {
      name: packet.defender.name,
      colorId: defColor.id,
      colorHex: defColor.hex,
      trimHex: defColor.trimHex,
      lightHex: defColor.lightHex,
    },
    units: createUnitsFromAksumPacket(packet, map, playerSide, difficulty),
    barricades: [],
    particles: [],
    craters: [],
    projectiles: [],
    callouts: [],
    highlights: [],
    battleEvents: [],
    clock: 0,
    aiThinkTimer: 0.4,
    difficulty,
    shakeAmount: 0,
    slowMoTimer: 0,
    slowMoFlash: 0,
    slowMoLabel: '',
    abilityCooldowns: {
      rally: 0,
      forcedMarch: 0,
      siegeSalvo: 0,
    },
  };
}

export function computeBattleLineSlots(
  units: Unit[],
  start: Vec2,
  end: Vec2,
): Array<{ unitId: string; target: Vec2; facing: number }> {
  const count = units.length;
  if (count === 0) return [];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lineLen = Math.hypot(dx, dy);

  if (lineLen < 22) {
    const avgFacing = units[0].facing;
    return units.map((u, idx) => ({
      unitId: u.id,
      target: {
        x: clamp(start.x + (idx - (count - 1) / 2) * 14, 34, WORLD_W - 34),
        y: clamp(start.y + (idx - (count - 1) / 2) * 34, 34, WORLD_H - 34),
      },
      facing: avgFacing,
    }));
  }

  const lineDir = Math.atan2(dy, dx);
  let facing = normalizeAngle(lineDir - Math.PI / 2);
  let sumX = 0;
  let sumY = 0;
  for (const u of units) {
    sumX += u.x;
    sumY += u.y;
  }
  const cx = sumX / count;
  const cy = sumY / count;
  const midX = (start.x + end.x) * 0.5;
  const midY = (start.y + end.y) * 0.5;
  const toLineAngle = Math.atan2(midY - cy, midX - cx);
  if (Math.abs(normalizeAngle(toLineAngle - facing)) > Math.PI / 2) {
    facing = normalizeAngle(facing + Math.PI);
  }

  const sorted = [...units].sort((a, b) => {
    const score = (u: Unit) => {
      if (isPhalanxUnit(u)) return 0;
      if (u.type === 'war_elephants') return 1;
      if (u.type === 'red_sea_marines') return 2;
      if (u.type === 'camel_scouts') return 3;
      if (u.type === 'sabaean_archers') return 4;
      return 5;
    };
    return score(a) - score(b);
  });

  const minSpacing = Math.max(58, lineLen / Math.max(1, count));
  const totalSpan = count === 1 ? 0 : Math.max(lineLen, (count - 1) * minSpacing);
  const ux = dx / lineLen;
  const uy = dy / lineLen;

  return sorted.map((u, idx) => {
    const t = count === 1 ? 0 : idx / (count - 1) - 0.5;
    return {
      unitId: u.id,
      target: {
        x: clamp(midX + ux * totalSpan * t, 34, WORLD_W - 34),
        y: clamp(midY + uy * totalSpan * t, 34, WORLD_H - 34),
      },
      facing,
    };
  });
}

export function getEffectiveRange(
  u: Unit,
  map: BattleMap,
  season: AksumSeasonId,
  targetX?: number,
  targetY?: number,
): number {
  const spec = UNIT_SPECS[u.type];
  if (spec.rangedDmg <= 0) return 0;
  let r = spec.range;
  const elev = getElevation(u.x, u.y, map);
  if (elev === 1) r *= 1.14;
  else if (elev >= 2) r *= 1.25;

  if (u.type === 'sabaean_archers') {
    if (season === 'monsoon_rains') {
      r *= 0.8;
    } else if (season === 'trade_winds' && targetX !== undefined && targetY !== undefined) {
      const shotDir = Math.cos(Math.atan2(targetY - u.y, targetX - u.x));
      // Eastbound trade winds boost east-facing shots, hinder west-facing shots
      r *= 1 + shotDir * 0.12;
    }
  }
  return r;
}

export function hasDirectLineOfSight(
  attacker: Unit,
  targetX: number,
  targetY: number,
  allUnits: Unit[],
): boolean {
  // Archers, Elephants, and Siege Onagers fire high-arcing volleys over friendly heads
  if (
    attacker.type === 'sabaean_archers' ||
    attacker.type === 'war_elephants' ||
    attacker.type === 'siege_engineers'
  ) {
    return true;
  }
  const shotDist = dist(attacker.x, attacker.y, targetX, targetY);
  if (shotDist < 28) return true;
  for (const ally of allUnits) {
    if (ally.id === attacker.id || ally.hp <= 0 || ally.faction !== attacker.faction) continue;
    if (dist(attacker.x, attacker.y, ally.x, ally.y) >= shotDist) continue;
    const dSeg = distToSegment(ally.x, ally.y, attacker.x, attacker.y, targetX, targetY);
    if (dSeg < 17) return false;
  }
  return true;
}

export function isUnitInCover(u: Unit, map: BattleMap): boolean {
  return (
    isInWoods(u.x, u.y, map) ||
    isInTown(u.x, u.y, map) ||
    isNearStoneWall(u.x, u.y, map) ||
    isNearOasisWater(u.x, u.y, map)
  );
}

export function getUnitStatusLabel(u: Unit, map: BattleMap): string {
  if (u.hp <= 0) return 'Destroyed';
  if (u.routing) return 'Routing!';
  if (u.lastStandTimer > 0) return 'Royal Stand';
  if (u.disruptedTimer > 0) return 'Disrupted';
  if (u.forcedMarchTimer > 0) return 'Forced March';
  if (u.inMelee) return 'Engaged';
  if (u.braced) return 'Shield Wall';
  if (u.setupTimer > 0) return 'Setting Onager';
  if (u.stance === 'retreat') return 'Withdrawing';
  if (u.opportunityPauseTimer > 0) return 'Skirmishing';
  if (u.moveTarget) return 'Advancing';
  if (u.attackTargetId) return 'Attacking';
  if (isUnitInCover(u, map)) return 'In Cover';
  return 'Ready';
}

function addCallout(sim: SimulationState, u: Unit, text: string, color: string) {
  if (sim.clock - u.lastCalloutTime < 1.35) return;
  u.lastCalloutTime = sim.clock;
  sim.callouts.push({
    x: u.x,
    y: u.y - 24,
    text,
    color,
    life: 0,
    maxLife: 1.5,
  });
}

function addHighlight(
  sim: SimulationState,
  title: string,
  subtitle: string,
  x: number,
  y: number,
  color: string,
) {
  if (sim.highlights.length > 10) sim.highlights.shift();
  sim.highlights.push({
    id: nextId('hl'),
    clock: sim.clock,
    title,
    subtitle,
    x,
    y,
    color,
  });
}

function emitEvent(sim: SimulationState, kind: BattleEvent['kind'], label: string, x: number, y: number) {
  sim.battleEvents.push({ kind, label, x, y });
}

function grantUnitXp(sim: SimulationState, unit: Unit, amount: number) {
  if (unit.hp <= 0 || amount <= 0) return;
  unit.xp += amount;
  let newVet: 0 | 1 | 2 | 3 = 0;
  if (unit.xp >= XP_THRESHOLDS[2]) newVet = 3;
  else if (unit.xp >= XP_THRESHOLDS[1]) newVet = 2;
  else if (unit.xp >= XP_THRESHOLDS[0]) newVet = 1;
  if (newVet > unit.veterancy) {
    unit.veterancy = newVet;
    const stars = '★'.repeat(newVet);
    addCallout(sim, unit, `VET ${stars}`, '#fcd34d');
    if (unit.faction === sim.playerSide) {
      audio.playLevelUp();
    }
  }
}

function spawnDust(sim: SimulationState, x: number, y: number, color = '#cbb286') {
  sim.particles.push({
    x: x + (Math.random() - 0.5) * 14,
    y: y + (Math.random() - 0.5) * 14,
    vx: (Math.random() - 0.5) * 18,
    vy: -6 - Math.random() * 12,
    radius: 3.5,
    maxRadius: 12 + Math.random() * 7,
    alpha: 0.48,
    life: 0,
    maxLife: 0.78 + Math.random() * 0.4,
    color,
    kind: 'dust',
  });
}

function spawnSparks(sim: SimulationState, x: number, y: number) {
  const palette = ['#facc15', '#fbbf24', '#ef4444', '#fb923c'];
  for (let i = 0; i < 6; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 75;
    sim.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: 2.2,
      maxRadius: 3.4,
      alpha: 0.95,
      life: 0,
      maxLife: 0.24 + Math.random() * 0.16,
      color: palette[i % palette.length],
      kind: 'spark',
    });
  }
}

function spawnDebris(sim: SimulationState, x: number, y: number, color = '#d6d3d1') {
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 25 + Math.random() * 55;
    sim.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: 2.5,
      maxRadius: 4.5,
      alpha: 0.9,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.35,
      color,
      kind: 'debris',
    });
  }
}

function applyMoraleDamage(
  sim: SimulationState,
  victim: Unit,
  amount: number,
  sourceX: number,
  sourceY: number,
) {
  if (victim.hp <= 0 || victim.routing) return;
  if (victim.lastStandTimer > 0) {
    amount *= 0.15;
  } else if (victim.stance === 'last_stand') {
    amount *= 0.4;
  } else if (victim.stance === 'hold_position') {
    amount *= 0.78;
  }
  if (victim.inPhalanxSupport) {
    amount *= 0.88;
  }
  if (isInTown(victim.x, victim.y, sim.map)) {
    amount *= 0.85;
  }

  victim.morale = clamp(victim.morale - amount, 0, victim.maxMorale);
  if (victim.morale <= 0 && !victim.routing) {
    victim.routing = true;
    victim.inMelee = false;
    victim.attackTargetId = null;
    victim.waypointQueue = [];
    const fleeAngle = Math.atan2(victim.y - sourceY, victim.x - sourceX);
    victim.moveTarget = {
      x: clamp(victim.x + Math.cos(fleeAngle) * 320, 45, WORLD_W - 45),
      y: clamp(victim.y + Math.sin(fleeAngle) * 320, 45, WORLD_H - 45),
    };
    addCallout(sim, victim, 'ROUTING!', '#fb7185');
    if (victim.faction === sim.playerSide) {
      emitEvent(sim, 'unit_rout', `${victim.name} routing!`, victim.x, victim.y);
    }
    if (!victim.retreatRippleSent) {
      victim.retreatRippleSent = true;
      for (const ally of sim.units) {
        if (ally.id !== victim.id && ally.hp > 0 && !ally.routing && ally.faction === victim.faction) {
          if (dist(victim.x, victim.y, ally.x, ally.y) < 110) {
            ally.morale = Math.max(8, ally.morale - 10);
          }
        }
      }
    }
  }
}

export function triggerRoyalHornRally(sim: SimulationState): boolean {
  if (sim.abilityCooldowns.rally > 0) return false;
  const cx =
    sim.units
      .filter((u) => u.faction === sim.playerSide && u.hp > 0)
      .reduce((acc, u) => acc + u.x, 0) /
      Math.max(1, sim.units.filter((u) => u.faction === sim.playerSide && u.hp > 0).length) ||
    WORLD_W * 0.5;
  const cy =
    sim.units
      .filter((u) => u.faction === sim.playerSide && u.hp > 0)
      .reduce((acc, u) => acc + u.y, 0) /
      Math.max(1, sim.units.filter((u) => u.faction === sim.playerSide && u.hp > 0).length) ||
    WORLD_H * 0.5;

  let affected = 0;
  for (const u of sim.units) {
    if (u.faction !== sim.playerSide || u.hp <= 0) continue;
    if (dist(u.x, u.y, cx, cy) <= RALLY_ABILITY_RADIUS * 1.45) {
      u.morale = Math.min(u.maxMorale, u.morale + 38);
      u.stamina = Math.min(u.maxStamina, u.stamina + 25);
      u.lastStandTimer = 10;
      if (u.routing && u.morale > 26) {
        u.routing = false;
      }
      addCallout(sim, u, 'ROYAL STAND!', '#fcd34d');
      affected++;
    }
  }
  if (affected === 0) return false;
  sim.abilityCooldowns.rally = ABILITY_COOLDOWN;
  sim.particles.push({
    x: cx,
    y: cy,
    vx: 0,
    vy: 0,
    radius: 20,
    maxRadius: RALLY_ABILITY_RADIUS,
    alpha: 0.75,
    life: 0,
    maxLife: 0.9,
    color: '#fbbf24',
    kind: 'aura',
  });
  audio.playWarHorn();
  addHighlight(sim, 'Royal War Horn', `Rallied ${affected} Aksumite regiments`, cx, cy, '#f59e0b');
  return true;
}

export function triggerForcedMarch(sim: SimulationState, selectedIds: Set<string>): boolean {
  if (sim.abilityCooldowns.forcedMarch > 0) return false;
  const candidates = sim.units.filter(
    (u) =>
      u.faction === sim.playerSide &&
      u.hp > 0 &&
      !u.routing &&
      (selectedIds.size === 0 || selectedIds.has(u.id)),
  );
  if (candidates.length === 0) return false;
  for (const u of candidates) {
    u.forcedMarchTimer = 10;
    u.stamina = Math.min(u.maxStamina, u.stamina + 18);
    addCallout(sim, u, 'KEBERO MARCH!', '#60a5fa');
  }
  sim.abilityCooldowns.forcedMarch = ABILITY_COOLDOWN;
  audio.playKeberoDrums();
  addHighlight(
    sim,
    'Kebero War Drums',
    `${candidates.length} regiments +35% speed for 10s`,
    candidates[0].x,
    candidates[0].y,
    '#60a5fa',
  );
  return true;
}

export function triggerOnagerBarrage(sim: SimulationState, tx: number, ty: number): boolean {
  if (sim.abilityCooldowns.siegeSalvo > 0) return false;
  sim.abilityCooldowns.siegeSalvo = ABILITY_COOLDOWN;
  const cx = clamp(tx, 35, WORLD_W - 35);
  const cy = clamp(ty, 35, WORLD_H - 35);
  const originX = sim.playerSide === 'attacker' ? 40 : WORLD_W - 40;
  for (let i = 0; i < 6; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * (BARRAGE_RADIUS * 0.75);
    const px = clamp(cx + Math.cos(angle) * rad, 30, WORLD_W - 30);
    const py = clamp(cy + Math.sin(angle) * rad, 30, WORLD_H - 30);
    sim.projectiles.push({
      sx: originX,
      sy: clamp(cy + (Math.random() - 0.5) * 140, 40, WORLD_H - 40),
      x: originX,
      y: cy,
      tx: px,
      ty: py,
      progress: -i * 0.14,
      duration: 0.95,
      kind: 'boulder',
      faction: sim.playerSide,
      splashRadius: 46,
      dmg: 46,
      moraleDmg: 22,
      attackerId: 'royal_battery',
    });
  }
  audio.playOnagerFire();
  addHighlight(sim, 'Royal Onager Volley', 'Heavy stone barrage incoming', cx, cy, '#f97316');
  return true;
}

export function buildSapperBarricade(sim: SimulationState, unit: Unit): boolean {
  if (!isSiegeUnit(unit) || unit.hp <= 0 || unit.routing || unit.sapperCooldown > 0) return false;
  const bx = clamp(unit.x + Math.cos(unit.facing) * 28, 36, WORLD_W - 36);
  const by = clamp(unit.y + Math.sin(unit.facing) * 28, 36, WORLD_H - 36);
  sim.barricades.push({
    id: nextId('bar'),
    faction: unit.faction,
    x: bx,
    y: by,
    angle: unit.facing + Math.PI / 2,
    hp: 300,
    maxHp: 300,
  });
  unit.sapperCooldown = 28;
  audio.playBuild();
  addCallout(sim, unit, 'STAKES BUILT', '#fbbf24');
  return true;
}

function getEffectiveMoveSpeed(u: Unit, sim: SimulationState): number {
  const spec = UNIT_SPECS[u.type];
  let spd = spec.speed;
  if (u.routing) spd *= 1.18;
  else if (u.stance === 'charge') spd *= 1.16;
  else if (u.stance === 'retreat') spd *= 0.92;

  if (u.forcedMarchTimer > 0) spd *= 1.35;
  if (u.disruptedTimer > 0) spd *= 0.75;
  if (u.opportunityPauseTimer > 0) spd *= 0.12;
  if (u.stamina < 25) spd *= 0.85;

  const onRoad = isOnRoad(u.x, u.y, sim.map) || getIntactBridgeAt(u.x, u.y, sim.map) !== null;
  if (onRoad) spd *= 1.2;

  const inSwamp = isInSwamp(u.x, u.y, sim.map);
  const inFord = isInFord(u.x, u.y, sim.map);
  const inWoods = isInWoods(u.x, u.y, sim.map);

  // Red Sea Marines ignore swamp, ford, monsoon mud, and steep slope penalties
  if (u.type !== 'red_sea_marines') {
    if (inSwamp) spd *= 0.52;
    if (inFord) spd *= 0.58;
    if (sim.season === 'monsoon_rains' && !onRoad && isHeavyMudSlowed(u)) {
      spd *= 0.82;
    }
    if (inWoods && isCavalryBeastUnit(u)) {
      spd *= 0.68;
    }
  }

  return spd;
}

function fireWeapon(sim: SimulationState, attacker: Unit, tx: number, ty: number, hitUnit?: Unit) {
  const spec = UNIT_SPECS[attacker.type];
  let dmg = spec.rangedDmg * (1 + attacker.veterancy * 0.08);
  let moraleDmg = spec.rangedMorale * (1 + attacker.veterancy * 0.06);

  if (hitUnit) {
    if (attacker.type === 'sabaean_archers' && hitUnit.type === 'war_elephants') {
      dmg *= 1.45;
      moraleDmg *= 1.25;
    }
  }

  let windDriftY = 0;
  if (sim.season === 'trade_winds' && attacker.type === 'sabaean_archers') {
    windDriftY = 14;
  }

  if (attacker.type === 'siege_engineers') {
    sim.projectiles.push({
      sx: attacker.x,
      sy: attacker.y,
      x: attacker.x,
      y: attacker.y,
      tx: tx + (Math.random() - 0.5) * 18,
      ty: ty + (Math.random() - 0.5) * 18,
      progress: 0,
      duration: 0.78,
      kind: 'boulder',
      faction: attacker.faction,
      splashRadius: 42,
      dmg,
      moraleDmg,
      attackerId: attacker.id,
    });
    audio.playOnagerFire();
    return;
  }

  if (attacker.type === 'sabaean_archers') {
    // Volley of 3 arrows visually for Sabaean Archers
    for (let i = -1; i <= 1; i++) {
      const sideOff = i * 9;
      sim.projectiles.push({
        sx: attacker.x + Math.cos(attacker.facing + Math.PI / 2) * sideOff,
        sy: attacker.y + Math.sin(attacker.facing + Math.PI / 2) * sideOff,
        x: attacker.x,
        y: attacker.y,
        tx: tx + (Math.random() - 0.5) * 12,
        ty: ty + (Math.random() - 0.5) * 12,
        progress: -Math.abs(i) * 0.04,
        duration: 0.42,
        kind: 'arrow',
        faction: attacker.faction,
        splashRadius: 0,
        dmg: dmg / 3,
        moraleDmg: moraleDmg / 3,
        attackerId: attacker.id,
        windDriftY,
      });
    }
    audio.playArrowVolley();
    return;
  }

  // Red Sea Marines, Camel Scouts, and War Elephant howdah archers throw javelins/arrows
  sim.projectiles.push({
    sx: attacker.x,
    sy: attacker.y,
    x: attacker.x,
    y: attacker.y,
    tx: tx + (Math.random() - 0.5) * 8,
    ty: ty + (Math.random() - 0.5) * 8,
    progress: 0,
    duration: 0.3,
    kind: attacker.type === 'war_elephants' ? 'arrow' : 'javelin',
    faction: attacker.faction,
    splashRadius: 0,
    dmg,
    moraleDmg,
    attackerId: attacker.id,
    windDriftY,
  });
  audio.playJavelinThrow();
}

function resolveProjectileImpact(sim: SimulationState, p: Projectile) {
  const attacker = sim.units.find((u) => u.id === p.attackerId);

  if (p.kind === 'boulder') {
    sim.craters.push({ x: p.tx, y: p.ty, r: 9 + Math.random() * 5, alpha: 0.65 });
    if (sim.craters.length > 75) sim.craters.shift();
    spawnDebris(sim, p.tx, p.ty, '#a8a29e');
    spawnDust(sim, p.tx, p.ty, '#b6a58b');
    sim.shakeAmount = Math.max(sim.shakeAmount, 4.5);
    audio.playBoulderImpact();

    // Check enemy stone walls & gates (2.8x wall damage!)
    for (const wl of sim.map.walls) {
      if (wl.hp <= 0) continue;
      if (distToSegment(p.tx, p.ty, wl.x1, wl.y1, wl.x2, wl.y2) <= p.splashRadius + 16) {
        const wallDmg = p.dmg * 2.8;
        wl.hp = Math.max(0, wl.hp - wallDmg);
        spawnDebris(sim, p.tx, p.ty, '#d6d3d1');
        if (wl.hp <= 0) {
          addHighlight(
            sim,
            wl.isGate ? 'Gate Breached!' : 'Wall Shattered!',
            'Stone defenses collapsed under Onager fire',
            (wl.x1 + wl.x2) * 0.5,
            (wl.y1 + wl.y2) * 0.5,
            '#f97316',
          );
          sim.callouts.push({
            x: (wl.x1 + wl.x2) * 0.5,
            y: (wl.y1 + wl.y2) * 0.5 - 16,
            text: wl.isGate ? 'GATE BREACHED!' : 'WALL BREACHED!',
            color: '#fb923c',
            life: 0,
            maxLife: 2.1,
          });
        }
      }
    }

    // Check barricades
    for (const b of sim.barricades) {
      if (b.hp > 0 && b.faction !== p.faction && dist(p.tx, p.ty, b.x, b.y) <= p.splashRadius + 12) {
        b.hp = Math.max(0, b.hp - p.dmg * 2.2);
      }
    }

    // Splash damage + disruption on enemy units
    for (const u of sim.units) {
      if (u.hp <= 0 || u.faction === p.faction) continue;
      const d = dist(p.tx, p.ty, u.x, u.y);
      if (d <= p.splashRadius) {
        const falloff = 1 - (d / p.splashRadius) * 0.45;
        let hpDmg = p.dmg * falloff;
        let morDmg = p.moraleDmg * falloff;
        if (isUnitInCover(u, sim.map)) hpDmg *= 0.68;

        // Siege boulders heavily disrupt packed phalanxes
        if (u.inPhalanxSupport || isPhalanxUnit(u)) {
          u.disruptedTimer = Math.max(u.disruptedTimer, 2.8);
          morDmg += 14;
          addCallout(sim, u, 'DISRUPTED!', '#fb923c');
        } else {
          u.disruptedTimer = Math.max(u.disruptedTimer, 1.8);
        }

        u.hp = Math.max(0, u.hp - hpDmg);
        u.tookFireRecently = 2.0;
        applyMoraleDamage(sim, u, morDmg, p.sx, p.sy);
        if (attacker) {
          grantUnitXp(sim, attacker, hpDmg * 0.4);
          if (u.hp <= 0) attacker.kills++;
        }
      }
    }
    return;
  }

  // Arrows & Javelins
  let bestTarget: Unit | null = null;
  let bestDist = 32;
  for (const u of sim.units) {
    if (u.hp <= 0 || u.faction === p.faction) continue;
    const d = dist(p.tx, p.ty, u.x, u.y);
    if (d < bestDist) {
      bestDist = d;
      bestTarget = u;
    }
  }
  if (!bestTarget) return;

  let hpDmg = p.dmg;
  let morDmg = p.moraleDmg;
  const incomingAngle = Math.atan2(p.sy - bestTarget.y, p.sx - bestTarget.x);
  const rel = Math.abs(normalizeAngle(incomingAngle - bestTarget.facing));

  if (isUnitInCover(bestTarget, sim.map)) {
    hpDmg *= 0.56;
    morDmg *= 0.68;
  }

  // Highland Spearmen frontal shield armor (Sabaean Archers pierce 60% of frontal armor)
  if (isPhalanxUnit(bestTarget) && rel < (58 * Math.PI) / 180) {
    if (attacker?.type === 'sabaean_archers') {
      hpDmg *= 0.82;
    } else {
      hpDmg *= 0.52;
    }
  } else if (rel > (115 * Math.PI) / 180) {
    hpDmg *= 1.45;
    morDmg *= 1.5;
    addCallout(sim, bestTarget, 'FLANK FIRE!', '#fb923c');
  }

  // Camel Scouts bonus vs routing/retreating
  if (
    attacker?.type === 'camel_scouts' &&
    (bestTarget.routing || bestTarget.stance === 'retreat')
  ) {
    hpDmg *= 1.75;
    morDmg *= 1.5;
  }

  bestTarget.hp = Math.max(0, bestTarget.hp - hpDmg);
  bestTarget.tookFireRecently = 1.6;
  bestTarget.recentShooters.push({
    id: p.attackerId,
    angle: incomingAngle,
    time: sim.clock,
  });
  if (bestTarget.recentShooters.length > 6) bestTarget.recentShooters.shift();

  applyMoraleDamage(sim, bestTarget, morDmg, p.sx, p.sy);
  if (attacker) {
    grantUnitXp(sim, attacker, hpDmg * 0.45);
    if (bestTarget.hp <= 0) {
      attacker.kills++;
      grantUnitXp(sim, attacker, 90);
    }
  }
}

function updateSmartAI(sim: SimulationState) {
  const aiSide: FactionSide = sim.playerSide === 'attacker' ? 'defender' : 'attacker';
  const aiUnits = sim.units.filter((u) => u.faction === aiSide && u.hp > 0 && !u.routing);
  const enemyUnits = sim.units.filter((u) => u.faction === sim.playerSide && u.hp > 0);
  if (aiUnits.length === 0 || enemyUnits.length === 0) return;

  const isDefendingWalls = aiSide === 'defender' && sim.map.walls.some((w) => w.hp > 0);
  const intactWalls = sim.map.walls.filter((w) => w.hp > 0);

  for (const u of aiUnits) {
    // Nearest visible enemy
    let nearestEnemy: Unit | null = null;
    let nearestDist = Infinity;
    for (const e of enemyUnits) {
      const d = dist(u.x, u.y, e.x, e.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestEnemy = e;
      }
    }
    if (!nearestEnemy) continue;

    // 1. Siege Engineers: prioritize intact walls if attacking a fortress, else packed spearmen/archers
    if (u.type === 'siege_engineers') {
      if (aiSide === 'attacker' && intactWalls.length > 0) {
        const targetWall = intactWalls.find((w) => w.isGate) ?? intactWalls[0];
        const wx = (targetWall.x1 + targetWall.x2) * 0.5;
        const wy = (targetWall.y1 + targetWall.y2) * 0.5;
        const dWall = dist(u.x, u.y, wx, wy);
        if (dWall > 430) {
          u.moveTarget = computeSteeringPoint(u.x, u.y, wx - 360, wy, sim.map, u.type);
        } else {
          u.moveTarget = null;
          u.targetFacing = Math.atan2(wy - u.y, wx - u.x);
        }
        continue;
      }
      if (nearestDist < 170) {
        const fleeAngle = Math.atan2(u.y - nearestEnemy.y, u.x - nearestEnemy.x);
        u.moveTarget = computeSteeringPoint(
          u.x,
          u.y,
          u.x + Math.cos(fleeAngle) * 140,
          u.y + Math.sin(fleeAngle) * 140,
          sim.map,
          u.type,
        );
      } else if (nearestDist > 470) {
        u.moveTarget = computeSteeringPoint(u.x, u.y, nearestEnemy.x, nearestEnemy.y, sim.map, u.type);
      } else {
        u.moveTarget = null;
        u.targetFacing = Math.atan2(nearestEnemy.y - u.y, nearestEnemy.x - u.x);
      }
      continue;
    }

    // 2. Sabaean Archers: prioritize War Elephants, hold ridge/wall line, kite close threats
    if (u.type === 'sabaean_archers') {
      const elephantTarget =
        enemyUnits.find((e) => e.type === 'war_elephants' && dist(u.x, u.y, e.x, e.y) < 380) ??
        nearestEnemy;
      const dTarget = dist(u.x, u.y, elephantTarget.x, elephantTarget.y);
      const effRange = getEffectiveRange(u, sim.map, sim.season, elephantTarget.x, elephantTarget.y);

      if (nearestDist < 120 && !isDefendingWalls) {
        const kiteAng = Math.atan2(u.y - nearestEnemy.y, u.x - nearestEnemy.x);
        u.moveTarget = computeSteeringPoint(
          u.x,
          u.y,
          u.x + Math.cos(kiteAng) * 130,
          u.y + Math.sin(kiteAng) * 130,
          sim.map,
          u.type,
        );
      } else if (dTarget > effRange * 0.92 && !isDefendingWalls) {
        u.moveTarget = computeSteeringPoint(
          u.x,
          u.y,
          elephantTarget.x,
          elephantTarget.y,
          sim.map,
          u.type,
        );
      } else {
        u.moveTarget = null;
        u.attackTargetId = elephantTarget.id;
        u.targetFacing = Math.atan2(elephantTarget.y - u.y, elephantTarget.x - u.x);
      }
      continue;
    }

    // 3. Red Sea Marines: flank via coastal shallows or strike rear of spearmen
    if (u.type === 'red_sea_marines') {
      if (aiSide === 'attacker' && intactWalls.length > 0 && sim.map.seaShore && u.x < 940) {
        u.moveTarget = { x: 965, y: 646 };
        u.stance = 'charge';
        continue;
      }
      const flankTarget =
        enemyUnits.find(
          (e) =>
            (e.type === 'sabaean_archers' || e.type === 'siege_engineers') &&
            dist(u.x, u.y, e.x, e.y) < 520,
        ) ?? nearestEnemy;
      u.stance = dist(u.x, u.y, flankTarget.x, flankTarget.y) < 160 ? 'charge' : 'fire_at_will';
      u.attackTargetId = flankTarget.id;
      u.moveTarget = computeSteeringPoint(u.x, u.y, flankTarget.x, flankTarget.y, sim.map, u.type);
      continue;
    }

    // 4. Camel Scouts: hunt archers, siege, or routing foes
    if (u.type === 'camel_scouts') {
      const prey =
        enemyUnits.find((e) => e.routing && dist(u.x, u.y, e.x, e.y) < 500) ??
        enemyUnits.find(
          (e) =>
            (e.type === 'sabaean_archers' || e.type === 'siege_engineers') &&
            dist(u.x, u.y, e.x, e.y) < 620,
        ) ??
        nearestEnemy;
      const dPrey = dist(u.x, u.y, prey.x, prey.y);
      if (isDefendingWalls && intactWalls.length > 0 && dPrey > 260) {
        u.targetFacing = Math.atan2(prey.y - u.y, prey.x - u.x);
        continue;
      }
      u.attackTargetId = prey.id;
      u.stance = dPrey < 190 ? 'charge' : 'fire_at_will';
      u.moveTarget = computeSteeringPoint(u.x, u.y, prey.x, prey.y, sim.map, u.type);
      continue;
    }

    // 5. War Elephants: smash packed infantry or breached gates
    if (u.type === 'war_elephants') {
      if (isDefendingWalls && intactWalls.length > 0 && nearestDist > 210) {
        u.targetFacing = Math.atan2(nearestEnemy.y - u.y, nearestEnemy.x - u.x);
        continue;
      }
      const target =
        enemyUnits.find((e) => e.type === 'highland_spearmen' && dist(u.x, u.y, e.x, e.y) < 420) ??
        nearestEnemy;
      u.attackTargetId = target.id;
      u.stance = 'charge';
      u.moveTarget = computeSteeringPoint(u.x, u.y, target.x, target.y, sim.map, u.type);
      continue;
    }

    // 6. Highland Spearmen: hold wall/ridge if defending, or advance steadily in phalanx
    if (isDefendingWalls && intactWalls.length > 0) {
      if (nearestDist > 165) {
        u.stance = 'hold_position';
        u.moveTarget = null;
        u.targetFacing = Math.atan2(nearestEnemy.y - u.y, nearestEnemy.x - u.x);
        continue;
      }
    }
    if (sim.map.id === 'highland_cliff' && aiSide === 'defender' && nearestDist > 210) {
      u.stance = 'hold_position';
      u.moveTarget = null;
      u.targetFacing = Math.atan2(nearestEnemy.y - u.y, nearestEnemy.x - u.x);
      continue;
    }

    u.attackTargetId = nearestEnemy.id;
    u.stance = nearestDist < 90 ? 'hold_position' : 'fire_at_will';
    if (nearestDist > 34) {
      u.moveTarget = computeSteeringPoint(u.x, u.y, nearestEnemy.x, nearestEnemy.y, sim.map, u.type);
    } else {
      u.moveTarget = null;
      u.targetFacing = Math.atan2(nearestEnemy.y - u.y, nearestEnemy.x - u.x);
    }
  }
}

export function stepRealTimeWorld(sim: SimulationState, dt: number) {
  sim.clock += dt;
  sim.shakeAmount = Math.max(0, sim.shakeAmount - dt * 11);
  if (sim.slowMoTimer > 0) sim.slowMoTimer = Math.max(0, sim.slowMoTimer - dt);
  if (sim.slowMoFlash > 0) sim.slowMoFlash = Math.max(0, sim.slowMoFlash - dt * 1.6);

  sim.abilityCooldowns.rally = Math.max(0, sim.abilityCooldowns.rally - dt);
  sim.abilityCooldowns.forcedMarch = Math.max(0, sim.abilityCooldowns.forcedMarch - dt);
  sim.abilityCooldowns.siegeSalvo = Math.max(0, sim.abilityCooldowns.siegeSalvo - dt);

  sim.aiThinkTimer -= dt;
  if (sim.aiThinkTimer <= 0) {
    sim.aiThinkTimer = sim.difficulty === 'marshal' ? 0.55 : sim.difficulty === 'commander' ? 0.8 : 1.15;
    updateSmartAI(sim);
  }

  // Trade Winds dust streaks
  if (sim.season === 'trade_winds' && Math.random() < dt * 18) {
    sim.particles.push({
      x: Math.random() * WORLD_W * 0.85,
      y: Math.random() * WORLD_H,
      vx: 145 + Math.random() * 65,
      vy: (Math.random() - 0.5) * 14,
      radius: 2,
      maxRadius: 6,
      alpha: 0.28,
      life: 0,
      maxLife: 0.85,
      color: '#e6cfa3',
      kind: 'dust',
    });
  }

  // Monsoon rain splashes
  if (sim.season === 'monsoon_rains' && Math.random() < dt * 24) {
    sim.particles.push({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      vx: 0,
      vy: 0,
      radius: 1,
      maxRadius: 7,
      alpha: 0.34,
      life: 0,
      maxLife: 0.35,
      color: '#bae6fd',
      kind: 'splash',
    });
  }

  const aliveUnits = sim.units.filter((u) => u.hp > 0);

  // Phalanx support check
  for (const u of aliveUnits) {
    u.inPhalanxSupport = false;
    if (isPhalanxUnit(u) && !u.routing) {
      for (const ally of aliveUnits) {
        if (ally.id !== u.id && ally.faction === u.faction && isPhalanxUnit(ally) && !ally.routing) {
          if (dist(u.x, u.y, ally.x, ally.y) <= 64) {
            u.inPhalanxSupport = true;
            break;
          }
        }
      }
    }
  }

  // Unit movement, stamina, setup & firing
  for (const u of aliveUnits) {
    const spec = UNIT_SPECS[u.type];
    u.fireCooldown = Math.max(0, u.fireCooldown - dt);
    u.meleeCooldown = Math.max(0, u.meleeCooldown - dt);
    u.sapperCooldown = Math.max(0, u.sapperCooldown - dt);
    u.tookFireRecently = Math.max(0, u.tookFireRecently - dt);
    u.flankedWarningTimer = Math.max(0, u.flankedWarningTimer - dt);
    u.disruptedTimer = Math.max(0, u.disruptedTimer - dt);
    u.opportunityPauseTimer = Math.max(0, u.opportunityPauseTimer - dt);
    u.forcedMarchTimer = Math.max(0, u.forcedMarchTimer - dt);
    u.lastStandTimer = Math.max(0, u.lastStandTimer - dt);

    // Passive morale recovery when not under fire & not in melee
    if (!u.inMelee && u.tookFireRecently <= 0) {
      const rec = u.routing ? 4.2 : 2.6;
      u.morale = Math.min(u.maxMorale, u.morale + rec * dt);
      if (u.routing && u.morale >= 34 && u.x > 65 && u.x < WORLD_W - 65) {
        u.routing = false;
        u.moveTarget = null;
        addCallout(sim, u, 'RALLIED!', '#86efac');
      }
    }

    // Advance along waypoint queue
    if (u.moveTarget && dist(u.x, u.y, u.moveTarget.x, u.moveTarget.y) < 16) {
      if (u.waypointQueue.length > 0) {
        u.moveTarget = u.waypointQueue.shift() ?? null;
      } else {
        u.moveTarget = null;
      }
    }

    // Attack target chasing if no explicit moveTarget
    if (!u.routing && u.attackTargetId && !u.moveTarget) {
      const target = aliveUnits.find((e) => e.id === u.attackTargetId);
      if (!target) {
        u.attackTargetId = null;
      } else {
        const d = dist(u.x, u.y, target.x, target.y);
        const effRange = getEffectiveRange(u, sim.map, sim.season, target.x, target.y);
        if (spec.rangedDmg > 0 && d <= effRange * 0.92 && u.stance !== 'charge') {
          u.targetFacing = Math.atan2(target.y - u.y, target.x - u.x);
        } else if (d > (spec.rangedDmg > 0 && u.stance !== 'charge' ? effRange * 0.85 : 30)) {
          u.moveTarget = computeSteeringPoint(u.x, u.y, target.x, target.y, sim.map, u.type);
        } else {
          u.targetFacing = Math.atan2(target.y - u.y, target.x - u.x);
        }
      }
    }

    const isMoving = u.moveTarget !== null && !u.inMelee;
    u.braced =
      !isMoving &&
      !u.routing &&
      (u.stance === 'hold_position' || (isPhalanxUnit(u) && u.inPhalanxSupport));

    // Stamina mechanics (Desert Oasis rules!)
    const nearOasis = isNearOasisWater(u.x, u.y, sim.map);
    const onRoad = isOnRoad(u.x, u.y, sim.map);
    if (isMoving) {
      let drain = u.stance === 'charge' ? 7.5 : 3.2;
      if (onRoad) drain *= 0.45;
      if (sim.map.id === 'desert_oasis') {
        if (u.type === 'camel_scouts') {
          drain = 0; // Camels never suffer desert fatigue
        } else if (nearOasis) {
          drain = -4.5; // Oasis refreshes stamina!
        } else if (isFootUnit(u)) {
          drain *= 1.25;
        }
      }
      u.stamina = clamp(u.stamina - drain * dt, 0, u.maxStamina);
    } else {
      let regen = 7.5;
      if (sim.map.id === 'desert_oasis' && nearOasis) regen = 15;
      u.stamina = clamp(u.stamina + regen * dt, 0, u.maxStamina);
    }

    // Wheeling & Movement
    if (isMoving && u.moveTarget) {
      const steerPt = computeSteeringPoint(u.x, u.y, u.moveTarget.x, u.moveTarget.y, sim.map, u.type);
      const desiredAngle = Math.atan2(steerPt.y - u.y, steerPt.x - u.x);
      const angleDiff = Math.abs(normalizeAngle(desiredAngle - u.facing));
      u.facing = rotateToward(u.facing, desiredAngle, spec.turnRate * dt);

      const moveFraction =
        angleDiff > (72 * Math.PI) / 180
          ? 0.25
          : angleDiff > (28 * Math.PI) / 180
            ? 0.65
            : 1.0;

      const maxSpd = getEffectiveMoveSpeed(u, sim);
      const targetSpd = maxSpd * moveFraction;
      const nx = Math.cos(u.facing) * targetSpd;
      const ny = Math.sin(u.facing) * targetSpd;

      const prevX = u.x;
      const prevY = u.y;
      const candX = clamp(u.x + nx * dt, 26, WORLD_W - 26);
      const candY = clamp(u.y + ny * dt, 26, WORLD_H - 26);

      const wallBlocked = isWallBlockingSegment(prevX, prevY, candX, candY, sim.map) !== null;
      const waterBlocked = isInWater(candX, candY, sim.map, u.type);
      const cliffBlocked = isOnCliff(candX, candY, sim.map);

      if (!wallBlocked && !waterBlocked && !cliffBlocked) {
        u.x = candX;
        u.y = candY;
        u.vx = nx;
        u.vy = ny;
        if (isCavalryBeastUnit(u)) {
          u.chargeMomentum = Math.min(1, u.chargeMomentum + dt * 0.48);
          if ((u.chargeMomentum > 0.5 || u.stance === 'charge') && Math.random() < dt * 11) {
            const backX = u.x - Math.cos(u.facing) * 18;
            const backY = u.y - Math.sin(u.facing) * 18;
            spawnDust(sim, backX, backY, sim.map.id === 'desert_oasis' ? '#e6c27a' : '#cbb286');
            if (u.type === 'camel_scouts') audio.playHoofbeats();
          }
        }
      } else {
        u.vx = 0;
        u.vy = 0;
        u.chargeMomentum = Math.max(0, u.chargeMomentum - dt * 1.2);
        // Slide along wall Y if hitting a vertical wall
        if (wallBlocked && !isInWater(prevX, candY, sim.map, u.type)) {
          const slideY = clamp(prevY + Math.sign(steerPt.y - prevY || 1) * targetSpd * dt * 0.7, 28, WORLD_H - 28);
          if (!isWallBlockingSegment(prevX, prevY, prevX, slideY, sim.map)) {
            u.y = slideY;
          }
        }
      }

      if (isSiegeUnit(u)) {
        u.setupTimer = 1.3;
      }
    } else {
      u.vx = 0;
      u.vy = 0;
      u.chargeMomentum = Math.max(0, u.chargeMomentum - dt * 1.4);
      u.facing = rotateToward(u.facing, u.targetFacing, spec.turnRate * dt);
      if (isSiegeUnit(u)) {
        u.setupTimer = Math.max(0, u.setupTimer - dt);
      }
    }

    // Ranged firing
    if (!u.routing && !u.inMelee && spec.rangedDmg > 0 && u.fireCooldown <= 0) {
      if (isSiegeUnit(u) && u.setupTimer > 0) {
        continue;
      }
      if (isSiegeUnit(u) && isMoving) {
        continue;
      }

      // 1. Check enemy units in range & arc
      let bestEnemy: Unit | null = null;
      let bestScore = -Infinity;
      for (const e of aliveUnits) {
        if (e.faction === u.faction) continue;
        const d = dist(u.x, u.y, e.x, e.y);
        const effRange = getEffectiveRange(u, sim.map, sim.season, e.x, e.y);
        if (d > effRange || d < 18) continue;
        const angToE = Math.atan2(e.y - u.y, e.x - u.x);
        if (Math.abs(normalizeAngle(angToE - u.facing)) > spec.arcHalf) continue;
        if (!hasDirectLineOfSight(u, e.x, e.y, aliveUnits)) continue;

        let score = -d;
        if (u.attackTargetId === e.id) score += 280;
        if (u.type === 'sabaean_archers' && e.type === 'war_elephants') score += 240;
        if (u.type === 'siege_engineers' && e.inPhalanxSupport) score += 180;
        if (score > bestScore) {
          bestScore = score;
          bestEnemy = e;
        }
      }

      // 2. If Siege Engineers & enemy wall is in range (and no closer priority unit), bombard stone walls/gates
      if (isSiegeUnit(u)) {
        const enemyAttackingWalls =
          u.faction === sim.playerSide
            ? sim.map.fortificationLevel > 0
            : u.faction === 'attacker';
        if (enemyAttackingWalls) {
          const intactWall = sim.map.walls.find((w) => w.hp > 0);
          if (intactWall) {
            const wx = (intactWall.x1 + intactWall.x2) * 0.5;
            const wy = (intactWall.y1 + intactWall.y2) * 0.5;
            const dWall = dist(u.x, u.y, wx, wy);
            const effRange = getEffectiveRange(u, sim.map, sim.season, wx, wy);
            if (dWall <= effRange && (!bestEnemy || dWall < dist(u.x, u.y, bestEnemy.x, bestEnemy.y))) {
              u.targetFacing = Math.atan2(wy - u.y, wx - u.x);
              fireWeapon(sim, u, wx, wy);
              u.fireCooldown = spec.reload;
              continue;
            }
          }
        }
      }

      if (bestEnemy) {
        // Brief pause to loose arrow/javelin volley cleanly
        if (isMoving && u.type === 'sabaean_archers') {
          u.opportunityPauseTimer = 0.28;
        }
        fireWeapon(sim, u, bestEnemy.x, bestEnemy.y, bestEnemy);
        u.fireCooldown = spec.reload * (u.disruptedTimer > 0 ? 1.25 : 1);
      }
    }
  }

  // Unit-Unit separation + Melee combat
  for (const u of aliveUnits) {
    u.inMelee = false;
  }

  for (let i = 0; i < aliveUnits.length; i++) {
    for (let j = i + 1; j < aliveUnits.length; j++) {
      const a = aliveUnits[i];
      const b = aliveUnits[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const minSep = a.faction === b.faction ? 34 : 30;

      if (d < minSep) {
        const overlap = (minSep - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        const pushA = a.braced && !b.braced ? 0.2 : 0.5;
        const pushB = 1 - pushA;

        const nextAx = clamp(a.x - nx * overlap * pushA, 26, WORLD_W - 26);
        const nextAy = clamp(a.y - ny * overlap * pushA, 26, WORLD_H - 26);
        const nextBx = clamp(b.x + nx * overlap * pushB, 26, WORLD_W - 26);
        const nextBy = clamp(b.y + ny * overlap * pushB, 26, WORLD_H - 26);

        if (!isWallBlockingSegment(a.x, a.y, nextAx, nextAy, sim.map)) {
          a.x = nextAx;
          a.y = nextAy;
        }
        if (!isWallBlockingSegment(b.x, b.y, nextBx, nextBy, sim.map)) {
          b.x = nextBx;
          b.y = nextBy;
        }
      }

      // Melee clash!
      if (a.faction !== b.faction && d <= 42) {
        a.inMelee = true;
        b.inMelee = true;

        const resolveMeleeStrike = (attacker: Unit, defender: Unit) => {
          if (attacker.routing || attacker.meleeCooldown > 0) return;
          const specA = UNIT_SPECS[attacker.type];
          let dmg = specA.meleeDmg * (1 + attacker.veterancy * 0.09);
          let mor = specA.meleeMorale * (1 + attacker.veterancy * 0.08);

          // Uphill melee advantage (Highland Cliff!)
          const elevA = getElevation(attacker.x, attacker.y, sim.map);
          const elevD = getElevation(defender.x, defender.y, sim.map);
          if (elevA > elevD && attacker.type !== 'red_sea_marines') {
            dmg *= 1 + (elevA - elevD) * 0.14;
          } else if (attacker.type === 'red_sea_marines' && elevA > elevD) {
            dmg *= 1.16;
          }

          // Phalanx support bonus
          if (attacker.inPhalanxSupport) dmg *= 1.15;

          // Charge momentum bonus for Elephants & Camels
          if (isCavalryBeastUnit(attacker) && attacker.chargeMomentum > 0.35) {
            dmg *= 1 + attacker.chargeMomentum * 0.85;
            mor *= 1 + attacker.chargeMomentum * 0.65;
          }

          // Flanking / Rear angle checks
          const hitAngle = Math.atan2(attacker.y - defender.y, attacker.x - defender.x);
          const relDef = Math.abs(normalizeAngle(hitAngle - defender.facing));
          const isFlanked = relDef > (55 * Math.PI) / 180;

          if (isPhalanxUnit(defender)) {
            if (isFlanked) {
              dmg *= 1.5;
              mor *= 1.45;
              if (defender.flankedWarningTimer <= 0) {
                defender.flankedWarningTimer = 3.5;
                addCallout(sim, defender, 'FLANKED!', '#fb923c');
                if (defender.faction === sim.playerSide) {
                  emitEvent(sim, 'flanked', `${defender.name} flanked!`, defender.x, defender.y);
                }
              }
            } else {
              // Frontal phalanx shield wall armor
              dmg *= 0.55;
              // Reflect 45% frontal Elephant or Camel charge damage!
              if (isCavalryBeastUnit(attacker) && (defender.braced || defender.stance === 'hold_position')) {
                const reflected = dmg * 0.45;
                attacker.hp = Math.max(0, attacker.hp - reflected);
                attacker.chargeMomentum = 0;
                applyMoraleDamage(sim, attacker, 14, defender.x, defender.y);
                addCallout(sim, defender, 'SPEAR WALL!', '#93c5fd');
              }
            }
          } else if (isFlanked) {
            dmg *= 1.32;
            mor *= 1.35;
          }

          // Red Sea Marines flank phalanx bonus
          if (attacker.type === 'red_sea_marines' && isPhalanxUnit(defender) && isFlanked) {
            dmg *= 1.35;
            addCallout(sim, attacker, 'SHOTEL FLANK!', '#5eead4');
          }

          // Camel Scouts +75% vs routing or retreating
          if (
            attacker.type === 'camel_scouts' &&
            (defender.routing || defender.stance === 'retreat')
          ) {
            dmg *= 1.75;
            mor *= 1.5;
            addCallout(sim, attacker, 'PURSUIT!', '#fde047');
          }

          // War Elephant Morale Shockwave!
          if (attacker.type === 'war_elephants') {
            audio.playElephantTrumpet();
            sim.shakeAmount = Math.max(sim.shakeAmount, 3.2);
            sim.particles.push({
              x: attacker.x,
              y: attacker.y,
              vx: 0,
              vy: 0,
              radius: 16,
              maxRadius: ELEPHANT_SHOCKWAVE_RADIUS,
              alpha: 0.72,
              life: 0,
              maxLife: 0.65,
              color: '#f59e0b',
              kind: 'shockwave',
            });
            let shockedPlayerInfantry = false;
            for (const near of aliveUnits) {
              if (near.faction !== attacker.faction && isFootUnit(near)) {
                if (dist(attacker.x, attacker.y, near.x, near.y) <= ELEPHANT_SHOCKWAVE_RADIUS) {
                  applyMoraleDamage(sim, near, 15, attacker.x, attacker.y);
                  if (near.faction === sim.playerSide) shockedPlayerInfantry = true;
                }
              }
            }
            if (shockedPlayerInfantry) {
              emitEvent(
                sim,
                'elephant_panic',
                'War Elephant Morale Shockwave!',
                attacker.x,
                attacker.y,
              );
            }
          }

          defender.hp = Math.max(0, defender.hp - dmg);
          defender.tookFireRecently = 1.4;
          applyMoraleDamage(sim, defender, mor, attacker.x, attacker.y);
          attacker.meleeCooldown = 0.85;
          attacker.chargeMomentum = Math.max(0, attacker.chargeMomentum - 0.35);
          spawnSparks(sim, (attacker.x + defender.x) * 0.5, (attacker.y + defender.y) * 0.5);
          audio.playMeleeHit();

          grantUnitXp(sim, attacker, dmg * 0.45);
          if (defender.hp <= 0) {
            attacker.kills++;
            grantUnitXp(sim, attacker, 110);
          }
        };

        resolveMeleeStrike(a, b);
        resolveMeleeStrike(b, a);
      }
    }
  }

  // Barricade damage vs charging enemies
  for (const bar of sim.barricades) {
    if (bar.hp <= 0) continue;
    for (const u of aliveUnits) {
      if (u.faction !== bar.faction && dist(u.x, u.y, bar.x, bar.y) < 32) {
        if (isCavalryBeastUnit(u) && u.chargeMomentum > 0.3) {
          u.hp = Math.max(0, u.hp - 36);
          u.chargeMomentum = 0;
          addCallout(sim, u, 'IMPALED!', '#fb7185');
        }
        bar.hp = Math.max(0, bar.hp - 18 * dt);
      }
    }
  }
  sim.barricades = sim.barricades.filter((b) => b.hp > 0);

  // Update projectiles
  const survivingProjectiles: Projectile[] = [];
  for (const p of sim.projectiles) {
    p.progress += dt / Math.max(0.05, p.duration);
    if (p.progress >= 1) {
      resolveProjectileImpact(sim, p);
      continue;
    }
    if (p.progress >= 0) {
      const t = p.progress;
      p.x = p.sx + (p.tx - p.sx) * t;
      p.y = p.sy + (p.ty - p.sy) * t + (p.windDriftY ? Math.sin(t * Math.PI) * p.windDriftY : 0);
    }
    survivingProjectiles.push(p);
  }
  sim.projectiles = survivingProjectiles;

  // Update particles
  sim.particles = sim.particles.filter((pt) => {
    pt.life += dt;
    if (pt.life >= pt.maxLife) return false;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    const t = pt.life / pt.maxLife;
    pt.radius = pt.radius + (pt.maxRadius - pt.radius) * Math.min(1, dt * 6);
    if (pt.kind === 'aura' || pt.kind === 'shockwave') {
      pt.radius = pt.maxRadius * t;
    }
    return true;
  });

  // Update callouts
  sim.callouts = sim.callouts.filter((c) => {
    c.life += dt;
    c.y -= dt * 16;
    return c.life < c.maxLife;
  });
}
