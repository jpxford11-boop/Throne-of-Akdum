import {
  AksumTerrainId,
  BattleMap,
  BridgeFeature,
  StoneWallFeature,
  TerrainHoverInfo,
  UnitType,
  Vec2,
  WORLD_H,
  WORLD_W,
} from './types';

function makeTrees(
  rx: number,
  ry: number,
  count: number,
  seed: number,
): Array<{ dx: number; dy: number; r: number; shade: number }> {
  const out: Array<{ dx: number; dy: number; r: number; shade: number }> = [];
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.85;
    out.push({
      dx: Math.cos(a) * rx * rad,
      dy: Math.sin(a) * ry * rad,
      r: 7 + rand() * 8,
      shade: rand(),
    });
  }
  return out;
}

function makePalms(
  rx: number,
  ry: number,
  count: number,
  seed: number,
): Array<{ dx: number; dy: number; r: number }> {
  const out: Array<{ dx: number; dy: number; r: number }> = [];
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.35;
    const rad = 1.06 + rand() * 0.24;
    out.push({
      dx: Math.cos(a) * rx * rad,
      dy: Math.sin(a) * ry * rad,
      r: 11 + rand() * 5,
    });
  }
  return out;
}

export const RAW_AKSUM_MAPS: Record<AksumTerrainId, BattleMap> = {
  highland_cliff: {
    id: 'highland_cliff',
    name: 'Highland Cliff · Tigray Escarpment',
    subtitle: 'Terraced basalt ridges grant defenders sweeping range & uphill leverage',
    fortificationLevel: 0,
    hills: [
      { x: 1030, y: 220, rx: 190, ry: 155, angle: 0.12, elevation: 2 },
      { x: 1060, y: 585, rx: 205, ry: 165, angle: -0.1, elevation: 2 },
      { x: 930, y: 410, rx: 145, ry: 170, angle: 0, elevation: 1 },
      { x: 470, y: 215, rx: 130, ry: 85, angle: -0.2, elevation: 1 },
      { x: 495, y: 635, rx: 140, ry: 90, angle: 0.18, elevation: 1 },
    ],
    woods: [
      { x: 350, y: 410, rx: 72, ry: 60, angle: 0.2, trees: makeTrees(72, 60, 16, 101) },
      { x: 655, y: 175, rx: 78, ry: 55, angle: -0.15, trees: makeTrees(78, 55, 18, 202) },
      { x: 660, y: 660, rx: 82, ry: 58, angle: 0.14, trees: makeTrees(82, 58, 18, 303) },
      { x: 1185, y: 405, rx: 68, ry: 72, angle: 0, trees: makeTrees(68, 72, 16, 404) },
    ],
    swamps: [],
    cliffs: [
      { x: 840, y: 120, rx: 28, ry: 58, angle: 0.12 },
      { x: 835, y: 315, rx: 26, ry: 55, angle: -0.08 },
      { x: 842, y: 515, rx: 26, ry: 55, angle: 0.09 },
      { x: 848, y: 710, rx: 28, ry: 56, angle: -0.12 },
    ],
    oasisPools: [],
    towns: [
      {
        x: 1120,
        y: 410,
        rx: 65,
        ry: 65,
        name: 'Yehaa Ridge Shrine',
        buildings: [
          { dx: -18, dy: -22, w: 28, h: 18, angle: 0.05 },
          { dx: 18, dy: -18, w: 24, h: 16, angle: -0.08 },
          { dx: 0, dy: 16, w: 34, h: 20, angle: 0.03 },
        ],
        stelae: [
          { dx: -36, dy: 4, h: 24 },
          { dx: 34, dy: 12, h: 19 },
        ],
      },
    ],
    roads: [
      [
        { x: 40, y: 415 },
        { x: 300, y: 405 },
        { x: 560, y: 412 },
        { x: 840, y: 410 },
        { x: 1120, y: 410 },
        { x: 1365, y: 405 },
      ],
      [
        { x: 560, y: 412 },
        { x: 740, y: 225 },
        { x: 1030, y: 220 },
      ],
      [
        { x: 560, y: 412 },
        { x: 745, y: 605 },
        { x: 1060, y: 585 },
      ],
    ],
    river: null,
    seaShore: null,
    bridges: [],
    fords: [],
    walls: [],
  },

  port_city: {
    id: 'port_city',
    name: 'Port City · Harbor of Adulis',
    subtitle: 'Lapis Red Sea coast & stone harbor walls; Marines can wade the southern shallows',
    fortificationLevel: 1,
    hills: [
      { x: 340, y: 180, rx: 115, ry: 75, angle: -0.15, elevation: 1 },
      { x: 1140, y: 195, rx: 125, ry: 85, angle: 0.1, elevation: 1 },
    ],
    woods: [
      { x: 510, y: 155, rx: 72, ry: 52, angle: 0.15, trees: makeTrees(72, 52, 16, 511) },
      { x: 645, y: 520, rx: 70, ry: 48, angle: -0.12, trees: makeTrees(70, 48, 14, 522) },
    ],
    swamps: [],
    cliffs: [],
    oasisPools: [],
    towns: [
      {
        x: 1110,
        y: 385,
        rx: 95,
        ry: 130,
        name: 'Adulis Emporium',
        buildings: [
          { dx: -38, dy: -75, w: 32, h: 20, angle: 0.04 },
          { dx: 18, dy: -68, w: 36, h: 22, angle: -0.04 },
          { dx: -30, dy: -10, w: 34, h: 20, angle: 0 },
          { dx: 26, dy: 8, w: 30, h: 22, angle: 0.06 },
          { dx: -18, dy: 62, w: 38, h: 22, angle: -0.05 },
          { dx: 34, dy: 70, w: 28, h: 18, angle: 0.03 },
        ],
        stelae: [
          { dx: -4, dy: -38, h: 26 },
          { dx: 48, dy: -22, h: 18 },
        ],
      },
    ],
    roads: [
      [
        { x: 35, y: 375 },
        { x: 360, y: 375 },
        { x: 690, y: 375 },
        { x: 930, y: 375 },
        { x: 1140, y: 385 },
        { x: 1370, y: 380 },
      ],
      [
        { x: 460, y: 375 },
        { x: 680, y: 210 },
        { x: 960, y: 205 },
      ],
    ],
    river: null,
    seaShore: {
      points: [
        { x: 0, y: 745 },
        { x: 260, y: 725 },
        { x: 540, y: 702 },
        { x: 820, y: 690 },
        { x: 1100, y: 678 },
        { x: 1400, y: 665 },
        { x: 1400, y: 820 },
        { x: 0, y: 820 },
      ],
      shallowPoints: [
        { x: 0, y: 695 },
        { x: 260, y: 674 },
        { x: 540, y: 646 },
        { x: 820, y: 632 },
        { x: 1100, y: 620 },
        { x: 1400, y: 610 },
        { x: 1400, y: 670 },
        { x: 1100, y: 682 },
        { x: 820, y: 694 },
        { x: 540, y: 706 },
        { x: 260, y: 728 },
        { x: 0, y: 748 },
      ],
    },
    bridges: [],
    fords: [],
    walls: [],
  },

  desert_oasis: {
    id: 'desert_oasis',
    name: 'Desert Oasis · Nubian Caravan Basin',
    subtitle: 'Sun-scorched dunes; foot troops tire away from the central oasis while Camels thrive',
    fortificationLevel: 0,
    hills: [
      { x: 430, y: 175, rx: 145, ry: 85, angle: 0.25, elevation: 1 },
      { x: 975, y: 210, rx: 155, ry: 92, angle: -0.22, elevation: 1 },
      { x: 470, y: 655, rx: 150, ry: 85, angle: -0.18, elevation: 1 },
      { x: 965, y: 645, rx: 155, ry: 90, angle: 0.2, elevation: 1 },
    ],
    woods: [],
    swamps: [],
    cliffs: [
      { x: 695, y: 120, rx: 52, ry: 22, angle: 0.08 },
      { x: 705, y: 705, rx: 56, ry: 22, angle: -0.07 },
    ],
    oasisPools: [
      {
        x: 700,
        y: 410,
        rx: 94,
        ry: 70,
        palms: makePalms(94, 70, 14, 717),
      },
    ],
    towns: [
      {
        x: 1165,
        y: 410,
        rx: 52,
        ry: 52,
        name: 'Caravan Waystation',
        buildings: [
          { dx: -16, dy: -16, w: 24, h: 16, angle: 0.1 },
          { dx: 16, dy: 14, w: 26, h: 18, angle: -0.06 },
        ],
        stelae: [{ dx: -24, dy: 20, h: 18 }],
      },
    ],
    roads: [
      [
        { x: 40, y: 410 },
        { x: 350, y: 390 },
        { x: 565, y: 325 },
        { x: 700, y: 305 },
        { x: 865, y: 345 },
        { x: 1165, y: 410 },
        { x: 1365, y: 410 },
      ],
      [
        { x: 350, y: 390 },
        { x: 560, y: 505 },
        { x: 700, y: 520 },
        { x: 870, y: 485 },
        { x: 1165, y: 410 },
      ],
    ],
    river: null,
    seaShore: null,
    bridges: [],
    fords: [],
    walls: [],
  },

  lush_valley: {
    id: 'lush_valley',
    name: 'Lush Valley · Tekeze River Basin',
    subtitle: 'Emerald highland pastures, acacia groves, and a broad stone bridge across the Tekeze',
    fortificationLevel: 0,
    hills: [
      { x: 325, y: 175, rx: 130, ry: 85, angle: -0.2, elevation: 1 },
      { x: 1065, y: 195, rx: 135, ry: 95, angle: 0.22, elevation: 1 },
      { x: 1020, y: 635, rx: 145, ry: 95, angle: -0.18, elevation: 1 },
    ],
    woods: [
      { x: 455, y: 335, rx: 74, ry: 55, angle: 0.14, trees: makeTrees(74, 55, 18, 811) },
      { x: 480, y: 555, rx: 80, ry: 58, angle: -0.2, trees: makeTrees(80, 58, 19, 822) },
      { x: 910, y: 315, rx: 76, ry: 54, angle: -0.15, trees: makeTrees(76, 54, 18, 833) },
      { x: 905, y: 515, rx: 72, ry: 56, angle: 0.16, trees: makeTrees(72, 56, 17, 844) },
    ],
    swamps: [
      { x: 645, y: 115, rx: 60, ry: 44, angle: 0.2 },
      { x: 750, y: 725, rx: 64, ry: 46, angle: -0.15 },
    ],
    cliffs: [],
    oasisPools: [],
    towns: [
      {
        x: 1155,
        y: 415,
        rx: 58,
        ry: 58,
        name: 'Tekeze Crossing',
        buildings: [
          { dx: -16, dy: -20, w: 26, h: 17, angle: 0.05 },
          { dx: 18, dy: 12, w: 28, h: 18, angle: -0.05 },
        ],
        stelae: [{ dx: -26, dy: 18, h: 22 }],
      },
    ],
    roads: [
      [
        { x: 40, y: 410 },
        { x: 340, y: 410 },
        { x: 695, y: 410 },
        { x: 1040, y: 412 },
        { x: 1365, y: 410 },
      ],
    ],
    river: {
      width: 52,
      points: [
        { x: 735, y: -15 },
        { x: 710, y: 145 },
        { x: 692, y: 300 },
        { x: 695, y: 410 },
        { x: 705, y: 540 },
        { x: 682, y: 690 },
        { x: 660, y: 840 },
      ],
    },
    seaShore: null,
    bridges: [
      { id: 'tekeze_bridge', x: 695, y: 410, width: 46, length: 82, hp: 320, maxHp: 320 },
    ],
    fords: [
      { x: 704, y: 195, width: 58, length: 78 },
      { x: 696, y: 625, width: 62, length: 78 },
    ],
    walls: [],
  },
};

export function buildBattleMap(
  terrainId: AksumTerrainId,
  fortificationLevel: number,
  modifiers: string[],
): BattleMap {
  const base = RAW_AKSUM_MAPS[terrainId] ?? RAW_AKSUM_MAPS.highland_cliff;
  const fort = clamp(Math.round(fortificationLevel), 0, 3);
  const map: BattleMap = {
    ...base,
    fortificationLevel: fort,
    hills: base.hills.map((h) => ({ ...h })),
    woods: base.woods.map((w) => ({ ...w, trees: [...w.trees] })),
    swamps: base.swamps.map((s) => ({ ...s })),
    cliffs: base.cliffs.map((c) => ({ ...c })),
    oasisPools: base.oasisPools.map((o) => ({ ...o, palms: [...o.palms] })),
    towns: base.towns.map((t) => ({
      ...t,
      buildings: [...t.buildings],
      stelae: [...t.stelae],
    })),
    roads: base.roads.map((r) => r.map((p) => ({ ...p }))),
    river: base.river ? { width: base.river.width, points: base.river.points.map((p) => ({ ...p })) } : null,
    seaShore: base.seaShore
      ? {
          points: base.seaShore.points.map((p) => ({ ...p })),
          shallowPoints: base.seaShore.shallowPoints.map((p) => ({ ...p })),
        }
      : null,
    bridges: base.bridges.map((b) => ({ ...b })),
    fords: base.fords.map((f) => ({ ...f })),
    walls: [],
  };

  if (fort > 0) {
    const wallX = terrainId === 'port_city' ? 895 : 925;
    const bottomY = terrainId === 'port_city' ? 622 : 765;
    const gateTop = terrainId === 'port_city' ? 328 : 352;
    const gateBot = terrainId === 'port_city' ? 426 : 468;
    const wallHp = fort * 320;
    const gateHp = fort * 220;
    const bribedGate = modifiers.some((m) => m.trim().toLowerCase().includes('bribed gatekeeper'));

    const walls: StoneWallFeature[] = [
      {
        id: 'wall_north',
        x1: wallX,
        y1: 52,
        x2: wallX,
        y2: gateTop,
        hp: wallHp,
        maxHp: wallHp,
      },
      {
        id: 'wall_gate',
        x1: wallX,
        y1: gateTop,
        x2: wallX,
        y2: gateBot,
        hp: bribedGate ? 0 : gateHp,
        maxHp: gateHp,
        isGate: true,
      },
      {
        id: 'wall_south',
        x1: wallX,
        y1: gateBot,
        x2: wallX,
        y2: bottomY,
        hp: wallHp,
        maxHp: wallHp,
      },
    ];
    map.walls = walls;
  }

  return map;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function rotateToward(current: number, target: number, maxDelta: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxDelta) return normalizeAngle(target);
  return normalizeAngle(current + Math.sign(diff) * maxDelta);
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

function pointInPolygon(x: number, y: number, pts: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function inRotatedEllipse(
  px: number,
  py: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
): boolean {
  const dx = px - cx;
  const dy = py - cy;
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
}

export function getElevation(x: number, y: number, map: BattleMap): number {
  let elev = 0;
  for (const h of map.hills) {
    if (inRotatedEllipse(x, y, h.x, h.y, h.rx, h.ry, h.angle)) {
      elev = Math.max(elev, h.elevation);
    }
  }
  return elev;
}

export function isInWoods(x: number, y: number, map: BattleMap): boolean {
  for (const w of map.woods) {
    if (inRotatedEllipse(x, y, w.x, w.y, w.rx, w.ry, w.angle)) return true;
  }
  return false;
}

export function isInSwamp(x: number, y: number, map: BattleMap): boolean {
  for (const s of map.swamps) {
    if (inRotatedEllipse(x, y, s.x, s.y, s.rx, s.ry, s.angle)) return true;
  }
  return false;
}

export function isOnCliff(x: number, y: number, map: BattleMap): boolean {
  for (const c of map.cliffs) {
    if (inRotatedEllipse(x, y, c.x, c.y, c.rx, c.ry, c.angle)) return true;
  }
  return false;
}

export function isInOasisWater(x: number, y: number, map: BattleMap): boolean {
  for (const o of map.oasisPools) {
    if (inRotatedEllipse(x, y, o.x, o.y, o.rx * 0.72, o.ry * 0.72, 0)) return true;
  }
  return false;
}

export function isNearOasisWater(x: number, y: number, map: BattleMap): boolean {
  for (const o of map.oasisPools) {
    if (inRotatedEllipse(x, y, o.x, o.y, o.rx * 1.45, o.ry * 1.45, 0)) return true;
  }
  return false;
}

export function isInSeaDeep(x: number, y: number, map: BattleMap): boolean {
  if (!map.seaShore) return false;
  return pointInPolygon(x, y, map.seaShore.points);
}

export function isInSeaShallow(x: number, y: number, map: BattleMap): boolean {
  if (!map.seaShore) return false;
  return pointInPolygon(x, y, map.seaShore.shallowPoints);
}

export function isInTown(x: number, y: number, map: BattleMap): boolean {
  for (const t of map.towns) {
    if (inRotatedEllipse(x, y, t.x, t.y, t.rx, t.ry, 0)) return true;
  }
  return false;
}

export function isNearStoneWall(x: number, y: number, map: BattleMap): boolean {
  for (const wl of map.walls) {
    if (wl.hp <= 0) continue;
    if (distToSegment(x, y, wl.x1, wl.y1, wl.x2, wl.y2) <= 44) return true;
  }
  return false;
}

export function getIntactBridgeAt(x: number, y: number, map: BattleMap): BridgeFeature | null {
  for (const b of map.bridges) {
    if (b.hp <= 0) continue;
    if (Math.abs(x - b.x) <= b.length / 2 + 8 && Math.abs(y - b.y) <= b.width / 2 + 6) {
      return b;
    }
  }
  return null;
}

export function isOnBridge(x: number, y: number, map: BattleMap): boolean {
  return getIntactBridgeAt(x, y, map) !== null;
}

export function isInFord(x: number, y: number, map: BattleMap): boolean {
  for (const f of map.fords) {
    if (Math.abs(x - f.x) <= f.length / 2 + 6 && Math.abs(y - f.y) <= f.width / 2 + 6) {
      return true;
    }
  }
  return false;
}

export function isOnRoad(x: number, y: number, map: BattleMap): boolean {
  for (const road of map.roads) {
    for (let i = 0; i < road.length - 1; i++) {
      if (distToSegment(x, y, road[i].x, road[i].y, road[i + 1].x, road[i + 1].y) <= 17) {
        return true;
      }
    }
  }
  return false;
}

export function isInWater(x: number, y: number, map: BattleMap, unitType?: UnitType): boolean {
  if (isInSeaDeep(x, y, map)) return true;
  if (isInSeaShallow(x, y, map)) {
    return unitType !== 'red_sea_marines';
  }
  if (isInOasisWater(x, y, map)) {
    return unitType !== 'red_sea_marines';
  }
  if (!map.river) return false;
  if (isOnBridge(x, y, map)) return false;
  if (isInFord(x, y, map)) return false;
  const pts = map.river.points;
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= map.river.width * 0.5) {
      return true;
    }
  }
  return false;
}

export function isWallBlockingSegment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  map: BattleMap,
): StoneWallFeature | null {
  for (const wl of map.walls) {
    if (wl.hp <= 0) continue;
    if (
      segmentsIntersect(ax, ay, bx, by, wl.x1, wl.y1, wl.x2, wl.y2) ||
      distToSegment(bx, by, wl.x1, wl.y1, wl.x2, wl.y2) < 16
    ) {
      return wl;
    }
  }
  return null;
}

export function getTerrainInfoAt(x: number, y: number, map: BattleMap): TerrainHoverInfo {
  if (isInSeaDeep(x, y, map)) {
    return {
      label: 'Deep Red Sea',
      modifiers: 'Impassable waters',
      tone: 'hazard',
    };
  }
  if (isInSeaShallow(x, y, map)) {
    return {
      label: 'Coastal Shallows',
      modifiers: 'Red Sea Marines only · Flanks harbor walls',
      tone: 'road',
    };
  }
  if (isNearStoneWall(x, y, map)) {
    return {
      label: 'Stone City Wall',
      modifiers: 'Blocks passage · +45% cover · Shattered by Onagers',
      tone: 'cover',
    };
  }
  if (isOnCliff(x, y, map)) {
    return {
      label: 'Basalt Cliff Face',
      modifiers: 'Impassable rock escarpment',
      tone: 'hazard',
    };
  }
  if (isOnBridge(x, y, map)) {
    return {
      label: 'Stone Bridge',
      modifiers: 'Clear Tekeze crossing · +20% march speed',
      tone: 'road',
    };
  }
  if (isInFord(x, y, map)) {
    return {
      label: 'Shallow River Ford',
      modifiers: '-42% speed · Marines wade at full speed',
      tone: 'hazard',
    };
  }
  if (isInOasisWater(x, y, map)) {
    return {
      label: 'Oasis Pool',
      modifiers: 'Refreshes stamina · Only Marines wade pool',
      tone: 'road',
    };
  }
  if (isNearOasisWater(x, y, map)) {
    return {
      label: 'Oasis Palm Bank',
      modifiers: 'Refreshes stamina · +30% arrow cover',
      tone: 'cover',
    };
  }
  if (isInWater(x, y, map)) {
    return {
      label: 'Tekeze River',
      modifiers: 'Impassable · Cross at bridge or fords',
      tone: 'hazard',
    };
  }
  if (isInSwamp(x, y, map)) {
    return {
      label: 'Muddy Marsh',
      modifiers: '-48% speed · Marines ignore mud',
      tone: 'hazard',
    };
  }
  if (isInTown(x, y, map)) {
    return {
      label: 'Aksumite Settlement',
      modifiers: '+40% cover · +12 morale aura',
      tone: 'cover',
    };
  }
  if (isInWoods(x, y, map)) {
    return {
      label: 'Acacia Grove',
      modifiers: '+45% arrow cover · Slows Elephants/Camels',
      tone: 'cover',
    };
  }
  const elev = getElevation(x, y, map);
  if (elev >= 2) {
    return {
      label: 'Highland Summit',
      modifiers: '+25% bow range · +28% uphill melee bonus',
      tone: 'elevation',
    };
  }
  if (elev === 1) {
    return {
      label: 'Elevated Ridge',
      modifiers: '+14% bow range · +14% uphill melee bonus',
      tone: 'elevation',
    };
  }
  if (isOnRoad(x, y, map)) {
    return {
      label: 'Royal Caravan Road',
      modifiers: '+20% march speed · Low stamina drain',
      tone: 'road',
    };
  }
  if (map.id === 'desert_oasis') {
    return {
      label: 'Sun-Baked Dunes',
      modifiers: '+25% foot stamina drain away from Oasis (Camels immune)',
      tone: 'neutral',
    };
  }
  return {
    label: 'Aksumite Plain',
    modifiers: 'Clear tactical ground',
    tone: 'neutral',
  };
}

export function computeSteeringPoint(
  ux: number,
  uy: number,
  tx: number,
  ty: number,
  map: BattleMap,
  unitType?: UnitType,
): Vec2 {
  const clampedTx = clamp(tx, 34, WORLD_W - 34);
  const clampedTy = clamp(ty, 34, WORLD_H - 34);

  // Check if an intact wall blocks the straight path
  const blockingWall = isWallBlockingSegment(ux, uy, clampedTx, clampedTy, map);
  if (blockingWall) {
    // Prefer breached gate if available
    const breachedGate = map.walls.find((w) => w.isGate && w.hp <= 0);
    if (breachedGate) {
      return {
        x: breachedGate.x1,
        y: (breachedGate.y1 + breachedGate.y2) * 0.5,
      };
    }
    // Check any breached wall section
    const breachedWall = map.walls.find((w) => w.hp <= 0);
    if (breachedWall) {
      return {
        x: breachedWall.x1,
        y: (breachedWall.y1 + breachedWall.y2) * 0.5,
      };
    }
    // Red Sea Marines flank via coastal shallows in port_city!
    if (unitType === 'red_sea_marines' && map.seaShore) {
      const flankY = 648;
      if (Math.abs(ux - blockingWall.x1) > 45) {
        return { x: blockingWall.x1 + (tx > ux ? 24 : -24), y: flankY };
      }
      return { x: clampedTx, y: flankY };
    }
    // Otherwise route toward top or bottom end of wall if open
    const northGapY = 26;
    const southGapY = map.id === 'port_city' ? 644 : 792;
    const chooseSouth = map.id !== 'port_city' && uy > 410;
    return {
      x: blockingWall.x1 + (ux < blockingWall.x1 ? -28 : 28),
      y: chooseSouth ? southGapY : northGapY,
    };
  }

  // River crossing steering
  if (map.river && !isInWater(clampedTx, clampedTy, map, unitType)) {
    const riverMidX = 698;
    const crossesWestToEast = ux < riverMidX - 24 && clampedTx > riverMidX + 24;
    const crossesEastToWest = ux > riverMidX + 24 && clampedTx < riverMidX - 24;
    if (crossesWestToEast || crossesEastToWest) {
      const crossings: Vec2[] = [];
      for (const b of map.bridges) {
        if (b.hp > 0) crossings.push({ x: b.x, y: b.y });
      }
      for (const f of map.fords) {
        crossings.push({ x: f.x, y: f.y });
      }
      if (crossings.length > 0) {
        let best = crossings[0];
        let bestCost = Infinity;
        for (const c of crossings) {
          const cost = dist(ux, uy, c.x, c.y) + dist(c.x, c.y, clampedTx, clampedTy);
          if (cost < bestCost) {
            bestCost = cost;
            best = c;
          }
        }
        if (dist(ux, uy, best.x, best.y) > 42) {
          return best;
        }
      }
    }
  }

  return { x: clampedTx, y: clampedTy };
}
