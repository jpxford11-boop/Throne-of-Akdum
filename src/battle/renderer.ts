import {
  SimulationState,
  getEffectiveRange,
  getUnitDimensions,
  isPhalanxUnit,
  isUnitInCover,
} from './engine';
import { clamp } from './maps';
import {
  AksumSeasonId,
  BARRAGE_RADIUS,
  CameraState,
  FactionSide,
  UNIT_SPECS,
  Unit,
  UnitType,
  Vec2,
  WORLD_H,
  WORLD_W,
} from './types';

export interface RenderOverlays {
  camera: CameraState;
  selectedIds: Set<string>;
  hoveredUnitId: string | null;
  hoveredRosterType: UnitType | null;
  showAllBadges: boolean;
  showTacticalOverlay: boolean;
  aimTargetUnitId: string | null;
  dragBox: { startX: number; startY: number; endX: number; endY: number } | null;
  linePreview: Array<{ unitId: string; target: Vec2; facing: number }>;
  barrageCursor: Vec2 | null;
  playerSide: FactionSide;
}

const TERRAIN_CACHE_SCALE = 1.5;
let cachedTerrainCanvas: HTMLCanvasElement | null = null;
let cachedTerrainKey = '';

export function invalidateTerrainCache() {
  cachedTerrainKey = '';
}

export function worldToScreen(
  wx: number,
  wy: number,
  camera: CameraState,
  vw: number,
  vh: number,
): Vec2 {
  return {
    x: (wx - camera.x) * camera.zoom + vw * 0.5,
    y: (wy - camera.y) * camera.zoom + vh * 0.5,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  camera: CameraState,
  vw: number,
  vh: number,
): Vec2 {
  return {
    x: (sx - vw * 0.5) / camera.zoom + camera.x,
    y: (sy - vh * 0.5) / camera.zoom + camera.y,
  };
}

function getBiomePalette(terrainId: SimulationState['map']['id'], season: AksumSeasonId) {
  const overcast = season === 'monsoon_rains';
  switch (terrainId) {
    case 'port_city':
      return {
        bgA: overcast ? '#879258' : '#A9B266',
        bgB: overcast ? '#657343' : '#7C9249',
        hillA: overcast ? '#8D8F4B' : '#B7B45F',
        hillB: overcast ? '#666B36' : '#858B42',
        road: '#DEC79C',
        woodA: '#23522D',
        woodB: '#35733A',
      };
    case 'desert_oasis':
      return {
        bgA: overcast ? '#B89A60' : '#E6C27A',
        bgB: overcast ? '#9C7B42' : '#C9984A',
        hillA: '#E5BD70',
        hillB: '#BD8C3E',
        road: '#F0D59E',
        woodA: '#1E6B47',
        woodB: '#2E8B57',
      };
    case 'lush_valley':
      return {
        bgA: overcast ? '#4B7432' : '#7CA84E',
        bgB: overcast ? '#3A5A28' : '#5C8A3C',
        hillA: overcast ? '#6B883E' : '#95B856',
        hillB: overcast ? '#4A682B' : '#6C913B',
        road: '#D6BC8B',
        woodA: '#1E4D2B',
        woodB: '#2F6E39',
      };
    case 'highland_cliff':
    default:
      return {
        bgA: overcast ? '#6D7A3C' : '#8CA347',
        bgB: overcast ? '#4B5B2D' : '#5C8A3C',
        hillA: overcast ? '#9C7F42' : '#C8A355',
        hillB: overcast ? '#6F582C' : '#967436',
        road: '#D5B886',
        woodA: '#234C27',
        woodB: '#346D35',
      };
  }
}

function buildStaticTerrainCanvas(sim: SimulationState): HTMLCanvasElement {
  const key = `${sim.map.id}_${sim.season}_${sim.map.fortificationLevel}_riskv3`;
  if (cachedTerrainCanvas && cachedTerrainKey === key) {
    return cachedTerrainCanvas;
  }

  const canvas = cachedTerrainCanvas ?? document.createElement('canvas');
  canvas.width = Math.round(WORLD_W * TERRAIN_CACHE_SCALE);
  canvas.height = Math.round(WORLD_H * TERRAIN_CACHE_SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(TERRAIN_CACHE_SCALE, TERRAIN_CACHE_SCALE);

  const pal = getBiomePalette(sim.map.id, sim.season);
  const map = sim.map;

  // 1. Saturated Tabletop Base Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  bgGrad.addColorStop(0, pal.bgA);
  bgGrad.addColorStop(0.55, pal.bgB);
  bgGrad.addColorStop(1, pal.bgA);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 2. Painterly Tabletop Brushstrokes / Wind Ripples
  let s = 4219;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  if (map.id === 'desert_oasis') {
    for (let i = 0; i < 85; i++) {
      const dx = rand() * WORLD_W;
      const dy = rand() * WORLD_H;
      const len = 55 + rand() * 95;
      ctx.strokeStyle = rand() > 0.4 ? 'rgba(244, 236, 225, 0.24)' : 'rgba(138, 90, 32, 0.22)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.quadraticCurveTo(dx + len * 0.5, dy - 13, dx + len, dy + 4);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 360; i++) {
      const gx = rand() * WORLD_W;
      const gy = rand() * WORLD_H;
      const len = 10 + rand() * 18;
      ctx.strokeStyle =
        rand() > 0.45 ? 'rgba(244, 236, 225, 0.09)' : 'rgba(28, 48, 18, 0.13)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + len, gy - 3 + rand() * 6);
      ctx.stroke();
    }
  }

  // 3. Stylized Topographic Hills with Cast Shadows & Dark-Inked Ridges
  for (const h of map.hills) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    // Deep violet-brown cast shadow
    ctx.fillStyle = 'rgba(54, 36, 46, 0.34)';
    ctx.beginPath();
    ctx.ellipse(8, 10, h.rx * 1.01, h.ry * 1.01, 0, 0, Math.PI * 2);
    ctx.fill();

    const rings = h.elevation >= 2 ? 3 : 2;
    for (let ring = 0; ring < rings; ring++) {
      const shrink = 1 - ring * 0.25;
      ctx.beginPath();
      ctx.ellipse(-ring * 3, -ring * 2, h.rx * shrink, h.ry * shrink, 0, 0, Math.PI * 2);
      ctx.fillStyle = ring === 0 ? pal.hillB : ring === 1 ? pal.hillA : '#D9AE62';
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 25, 22, 0.52)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Swamps (deep murky teal-moss)
  for (const sw of map.swamps) {
    ctx.save();
    ctx.translate(sw.x, sw.y);
    ctx.rotate(sw.angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, sw.rx, sw.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#38513E';
    ctx.fill();
    ctx.strokeStyle = '#1E2A22';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // 5. Chunky Dark-Inked Stylized Cliff Ridges (Sunlit Ochre Slopes + Violet-Brown Cast Shadows)
  for (const cl of map.cliffs) {
    ctx.save();
    ctx.translate(cl.x, cl.y);
    ctx.rotate(cl.angle);

    // Deep violet-brown cast shadow
    ctx.fillStyle = '#36242E';
    ctx.beginPath();
    ctx.ellipse(9, 8, cl.rx * 1.08, cl.ry * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit ochre cliff body
    ctx.fillStyle = '#B98743';
    ctx.beginPath();
    ctx.ellipse(0, 0, cl.rx, cl.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top sunlit crest highlight
    ctx.fillStyle = '#DCA95A';
    ctx.beginPath();
    ctx.ellipse(-cl.rx * 0.2, -cl.ry * 0.1, cl.rx * 0.6, cl.ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark ink outline & facets
    ctx.strokeStyle = '#1E1618';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, cl.rx, cl.ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#2A1D21';
    ctx.lineWidth = 1.8;
    for (let k = -cl.ry * 0.65; k <= cl.ry * 0.65; k += 15) {
      ctx.beginPath();
      ctx.moveTo(-cl.rx * 0.55, k);
      ctx.lineTo(cl.rx * 0.5, k + 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Caravan Roads with Inked Edges
  for (const road of map.roads) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    road.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = '#4E3B25';
    ctx.lineWidth = 25;
    ctx.stroke();

    ctx.strokeStyle = pal.road;
    ctx.lineWidth = 19;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 236, 225, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Winding Cobalt River Ribbons with Drop Shadows & Dark-Inked Shorelines
  if (map.river) {
    const pts = map.river.points;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Soft cast shadow under river bank
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x + 5, p.y + 3) : ctx.lineTo(p.x + 5, p.y + 3)));
    ctx.strokeStyle = 'rgba(20, 25, 32, 0.36)';
    ctx.lineWidth = map.river.width + 12;
    ctx.stroke();

    // Sand bank + dark ink border
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = '#1D293B';
    ctx.lineWidth = map.river.width + 8;
    ctx.stroke();

    ctx.strokeStyle = '#C9B17E';
    ctx.lineWidth = map.river.width + 4;
    ctx.stroke();

    // Saturated cobalt ribbon
    ctx.strokeStyle = '#1E4FA8';
    ctx.lineWidth = map.river.width - 2;
    ctx.stroke();

    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = map.river.width * 0.45;
    ctx.stroke();
    ctx.restore();

    for (const f of map.fords) {
      ctx.save();
      ctx.fillStyle = 'rgba(218, 194, 146, 0.85)';
      ctx.fillRect(f.x - f.length * 0.5, f.y - f.width * 0.5, f.length, f.width);
      ctx.strokeStyle = '#3A2E20';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(f.x - f.length * 0.5, f.y - f.width * 0.5, f.length, f.width);
      ctx.restore();
    }
  }

  // 8. Port City: Deep Sapphire-to-Turquoise Red Sea Shoreline, 3 Concentric Foam Rings & Wooden Piers
  if (map.seaShore) {
    ctx.save();
    // Shallow Turquoise Coastal Shelf
    ctx.beginPath();
    map.seaShore.shallowPoints.forEach((p, i) =>
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y),
    );
    ctx.closePath();
    const seaGrad = ctx.createLinearGradient(0, 620, 0, WORLD_H);
    seaGrad.addColorStop(0, '#2AA3B8');
    seaGrad.addColorStop(0.45, '#196C94');
    seaGrad.addColorStop(1, '#0F3660');
    ctx.fillStyle = seaGrad;
    ctx.fill();

    // 3 Concentric Coastal Foam Rings
    const foamRadii = [11, 6, 2.2];
    const foamAlphas = [0.28, 0.52, 0.86];
    for (let r = 0; r < 3; r++) {
      ctx.strokeStyle = `rgba(244, 236, 225, ${foamAlphas[r]})`;
      ctx.lineWidth = foamRadii[r];
      ctx.stroke();
    }

    // Deep Sapphire Sea Basin
    ctx.beginPath();
    map.seaShore.points.forEach((p, i) =>
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y),
    );
    ctx.closePath();
    ctx.fillStyle = '#0F3B68';
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 236, 225, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wooden Harbor Piers along Adulis waterfront
    const piers = [
      { x: 985, y: 616, w: 18, h: 64 },
      { x: 1120, y: 608, w: 20, h: 72 },
      { x: 1245, y: 602, w: 18, h: 66 },
    ];
    for (const pier of piers) {
      // Pier water shadow
      ctx.fillStyle = 'rgba(10, 20, 35, 0.38)';
      ctx.fillRect(pier.x + 4, pier.y + 4, pier.w, pier.h);
      // Timber planks
      ctx.fillStyle = '#8C5B32';
      ctx.fillRect(pier.x, pier.y, pier.w, pier.h);
      ctx.strokeStyle = '#2A1B10';
      ctx.lineWidth = 2;
      ctx.strokeRect(pier.x, pier.y, pier.w, pier.h);
      // Plank crossbars & pilings
      ctx.strokeStyle = '#5C3A1E';
      ctx.lineWidth = 1.4;
      for (let py = pier.y + 8; py < pier.y + pier.h; py += 9) {
        ctx.beginPath();
        ctx.moveTo(pier.x, py);
        ctx.lineTo(pier.x + pier.w, py);
        ctx.stroke();
      }
      ctx.fillStyle = '#C8A252';
      ctx.fillRect(pier.x - 2, pier.y + pier.h - 5, 5, 5);
      ctx.fillRect(pier.x + pier.w - 3, pier.y + pier.h - 5, 5, 5);
    }
    ctx.restore();
  }

  // 9. Desert Oasis: Vibrant Turquoise-and-Palm Oasis Pool
  for (const o of map.oasisPools) {
    ctx.save();
    // Lush emerald grass halo around oasis
    ctx.beginPath();
    ctx.ellipse(o.x, o.y, o.rx * 1.28, o.ry * 1.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6D9E49';
    ctx.fill();
    ctx.strokeStyle = '#3B5228';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vibrant turquoise pool
    const poolGrad = ctx.createRadialGradient(o.x - 10, o.y - 8, 8, o.x, o.y, o.rx * 0.78);
    poolGrad.addColorStop(0, '#2DD4BF');
    poolGrad.addColorStop(0.65, '#0D9488');
    poolGrad.addColorStop(1, '#115E59');
    ctx.beginPath();
    ctx.ellipse(o.x, o.y, o.rx * 0.74, o.ry * 0.74, 0, 0, Math.PI * 2);
    ctx.fillStyle = poolGrad;
    ctx.fill();
    ctx.strokeStyle = '#F4ECE1';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    for (const pm of o.palms) {
      const px = o.x + pm.dx;
      const py = o.y + pm.dy;
      ctx.fillStyle = 'rgba(30, 24, 18, 0.35)';
      ctx.beginPath();
      ctx.ellipse(px + 4, py + 5, pm.r * 0.95, pm.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2;
        ctx.fillStyle = f % 2 === 0 ? '#2E8B57' : '#3CA368';
        ctx.strokeStyle = '#143322';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(
          px + Math.cos(a) * pm.r * 0.48,
          py + Math.sin(a) * pm.r * 0.48,
          pm.r * 0.56,
          pm.r * 0.22,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#7C5832';
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Acacia Groves / Woods (Dark-inked Tabletop Canopies)
  for (const w of map.woods) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, w.rx, w.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(26, 48, 22, 0.36)';
    ctx.fill();

    for (const tr of w.trees) {
      ctx.beginPath();
      ctx.arc(tr.dx + 3.5, tr.dy + 4, tr.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(18, 24, 16, 0.35)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tr.dx, tr.dy, tr.r, 0, Math.PI * 2);
      ctx.fillStyle = tr.shade > 0.5 ? pal.woodB : pal.woodA;
      ctx.fill();
      ctx.strokeStyle = '#142616';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 11. Aksumite Towns & Carved Stelae Obelisks
  for (const t of map.towns) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.beginPath();
    ctx.ellipse(0, 0, t.rx, t.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(148, 128, 96, 0.38)';
    ctx.fill();

    for (const b of t.buildings) {
      ctx.save();
      ctx.translate(b.dx, b.dy);
      ctx.rotate(b.angle);
      ctx.fillStyle = 'rgba(20, 16, 14, 0.42)';
      ctx.fillRect(-b.w * 0.5 + 4, -b.h * 0.5 + 4, b.w, b.h);
      ctx.fillStyle = '#DFD0B5';
      ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.strokeStyle = '#2B2219';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.fillStyle = '#A66E44';
      ctx.fillRect(-b.w * 0.34, -b.h * 0.32, b.w * 0.68, b.h * 0.64);
      ctx.restore();
    }

    for (const st of t.stelae) {
      ctx.fillStyle = 'rgba(18, 16, 14, 0.45)';
      ctx.fillRect(st.dx + 3, st.dy - st.h * 0.4, 7, st.h * 0.8);
      ctx.fillStyle = '#C7C2BA';
      ctx.fillRect(st.dx - 3.5, st.dy - st.h * 0.5, 7, st.h);
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(st.dx - 3.5, st.dy - st.h * 0.5, 7, st.h);
    }

    ctx.fillStyle = 'rgba(20, 25, 32, 0.85)';
    ctx.font = '700 11px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.name, 0, t.ry + 16);
    ctx.restore();
  }

  ctx.restore();
  cachedTerrainCanvas = canvas;
  cachedTerrainKey = key;
  return canvas;
}

function drawCrestIcon(
  ctx: CanvasRenderingContext2D,
  type: UnitType,
  x: number,
  y: number,
  s: number,
  color = '#F4ECE1',
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (type) {
    case 'highland_spearmen':
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, s * 0.6);
      ctx.lineTo(-s * 0.45, -s * 0.6);
      ctx.moveTo(s * 0.45, s * 0.6);
      ctx.lineTo(s * 0.45, -s * 0.6);
      ctx.moveTo(-s * 0.72, 0);
      ctx.lineTo(s * 0.72, 0);
      ctx.stroke();
      break;
    case 'war_elephants':
      ctx.beginPath();
      ctx.arc(0, s * 0.05, s * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, -s * 0.3);
      ctx.lineTo(-s * 0.3, -s * 0.68);
      ctx.moveTo(s * 0.8, -s * 0.3);
      ctx.lineTo(s * 0.3, -s * 0.68);
      ctx.stroke();
      break;
    case 'red_sea_marines':
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.56, -Math.PI * 0.75, Math.PI * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.25, s * 0.12, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'camel_scouts':
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.72);
      ctx.lineTo(s * 0.68, 0);
      ctx.lineTo(0, s * 0.72);
      ctx.lineTo(-s * 0.68, 0);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'sabaean_archers':
      ctx.beginPath();
      ctx.arc(-s * 0.12, 0, s * 0.6, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.48, 0);
      ctx.lineTo(s * 0.72, 0);
      ctx.lineTo(s * 0.4, -s * 0.26);
      ctx.moveTo(s * 0.72, 0);
      ctx.lineTo(s * 0.4, s * 0.26);
      ctx.stroke();
      break;
    case 'siege_engineers':
      ctx.beginPath();
      ctx.arc(0, s * 0.14, s * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.58, -s * 0.4);
      ctx.lineTo(s * 0.6, -s * 0.4);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

function drawTactileFigures(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  metaColor: string,
  trimColor: string,
  hpPct: number,
) {
  const { halfDepth: hd, halfWidth: hw } = getUnitDimensions(u);
  const spec = UNIT_SPECS[u.type];
  const aliveCount = Math.max(1, Math.ceil(spec.soldierCount * hpPct));

  // Choose grid layout per unit class
  let cols = 4;
  let rows = 6;
  if (u.type === 'war_elephants') {
    cols = 2;
    rows = 2;
  } else if (u.type === 'siege_engineers') {
    cols = 1;
    rows = 3;
  } else if (u.type === 'camel_scouts') {
    cols = 3;
    rows = 4;
  } else if (u.type === 'red_sea_marines') {
    cols = 4;
    rows = 4;
  } else if (u.type === 'sabaean_archers') {
    cols = 4;
    rows = 5;
  }

  let drawn = 0;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (drawn >= aliveCount) break;
      drawn++;

      const lx = cols === 1 ? 0 : -hd * 0.65 + (c / (cols - 1)) * (hd * 1.3);
      const ly = rows === 1 ? 0 : -hw * 0.74 + (r / (rows - 1)) * (hw * 1.48);

      // Crisp ground drop-shadow beneath every soldier/elephant
      ctx.fillStyle = 'rgba(12, 14, 18, 0.55)';
      if (u.type === 'war_elephants') {
        ctx.beginPath();
        ctx.ellipse(lx + 2.8, ly + 2.8, 7.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Elephant body
        ctx.fillStyle = '#6B7280';
        ctx.strokeStyle = '#141920';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 7.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Ivory tusks
        ctx.strokeStyle = '#F4ECE1';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx + 6, ly - 2.4);
        ctx.lineTo(lx + 10.5, ly - 3.6);
        ctx.moveTo(lx + 6, ly + 2.4);
        ctx.lineTo(lx + 10.5, ly + 3.6);
        ctx.stroke();

        // Howdah banner cap
        ctx.fillStyle = u.routing ? '#64748b' : metaColor;
        ctx.strokeStyle = '#C8A252';
        ctx.lineWidth = 1.2;
        ctx.fillRect(lx - 3.5, ly - 3.2, 6, 6.4);
        ctx.strokeRect(lx - 3.5, ly - 3.2, 6, 6.4);
      } else if (u.type === 'siege_engineers') {
        ctx.fillRect(lx - 5.5 + 2.5, ly - 4.5 + 2.5, 11, 9);
        ctx.fillStyle = '#784D28';
        ctx.strokeStyle = '#141920';
        ctx.lineWidth = 1.2;
        ctx.fillRect(lx - 5.5, ly - 4.5, 11, 9);
        ctx.strokeRect(lx - 5.5, ly - 4.5, 11, 9);
        // Torsion arm
        ctx.strokeStyle = '#C8A252';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx - 2, ly);
        ctx.lineTo(lx + 9, ly);
        ctx.stroke();
      } else if (u.type === 'camel_scouts') {
        ctx.beginPath();
        ctx.ellipse(lx + 2, ly + 2.2, 4.4, 2.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#C29B61';
        ctx.strokeStyle = '#141920';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 4.4, 2.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Rider cloak
        ctx.fillStyle = u.routing ? '#64748b' : metaColor;
        ctx.beginPath();
        ctx.arc(lx - 0.5, ly, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Infantry soldier (Spearmen, Marines, Archers)
        ctx.beginPath();
        ctx.arc(lx + 1.8, ly + 1.8, 2.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = u.routing ? '#64748b' : metaColor;
        ctx.strokeStyle = '#141920';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Front-rank shields / spears / bows
        if (u.type === 'highland_spearmen' && c === cols - 1) {
          ctx.strokeStyle = '#F4ECE1';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(lx + 2, ly);
          ctx.lineTo(lx + 11, ly);
          ctx.stroke();
          ctx.fillStyle = trimColor;
          ctx.fillRect(lx + 1.4, ly - 2.2, 1.8, 4.4);
        } else if (u.type === 'red_sea_marines') {
          ctx.strokeStyle = '#F4ECE1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(lx + 2.2, ly, 2.4, -0.7, 0.7);
          ctx.stroke();
        } else if (u.type === 'sabaean_archers' && c === cols - 1) {
          ctx.strokeStyle = '#D9B873';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(lx + 2.2, ly, 2.8, -1.1, 1.1);
          ctx.stroke();
        }
      }
    }
  }
}

function drawFloatingBrassPennant(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  metaColor: string,
  trimColor: string,
  isSelected: boolean,
  isHovered: boolean,
  zoom: number,
) {
  const spec = UNIT_SPECS[u.type];
  const { halfDepth: hd, halfWidth: hw } = getUnitDimensions(u);
  const hpPct = clamp(u.hp / u.maxHp, 0, 1);
  const morPct = clamp(u.morale / u.maxMorale, 0, 1);
  const stamPct = clamp(u.stamina / u.maxStamina, 0, 1);
  const countNow = Math.max(1, Math.ceil(spec.soldierCount * hpPct));

  const offsetY = -Math.max(hw, hd) - 22;
  const w = 58;
  const h = 23;

  ctx.save();
  ctx.translate(0, offsetY);

  // Brass pennant pole connecting to formation
  ctx.strokeStyle = '#C8A252';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(0, -offsetY - Math.max(hw, hd) + 6);
  ctx.stroke();

  // Drop shadow behind pennant
  ctx.fillStyle = 'rgba(10, 14, 20, 0.65)';
  ctx.fillRect(-w * 0.5 + 2, -h * 0.5 + 2, w, h);

  // Outer beveled antique-brass border (#C8A252)
  ctx.fillStyle = isSelected ? '#FACC15' : '#C8A252';
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h);

  // Inner dark velvet-slate backing (#141920)
  ctx.fillStyle = '#141920';
  ctx.fillRect(-w * 0.5 + 1.8, -h * 0.5 + 1.8, w - 3.6, h - 3.6);

  // Left Enamel Faction Shield with Aksumite SVG-style Crest
  ctx.fillStyle = u.routing ? '#475569' : metaColor;
  ctx.fillRect(-w * 0.5 + 2.5, -h * 0.5 + 2.5, 19, h - 5);
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-w * 0.5 + 2.5, -h * 0.5 + 2.5, 19, h - 5);
  drawCrestIcon(ctx, u.type, -w * 0.5 + 12, 0, 6.2, '#F4ECE1');

  // Right side: Unit count + Segmented Morale & Stamina bars
  ctx.fillStyle = u.routing ? '#FDA4AF' : '#F4ECE1';
  ctx.font = '700 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  const label = zoom < 0.7 && !isSelected && !isHovered ? `${countNow}` : `${spec.badge} ${countNow}`;
  ctx.fillText(label, -w * 0.5 + 24, -1.5);

  // Segmented Morale Bar (4 segments, gold/amber or crimson when low)
  const barX = -w * 0.5 + 24;
  const barW = 30;
  const segGap = 1.5;
  const segW = (barW - segGap * 3) / 4;
  for (let i = 0; i < 4; i++) {
    const segFill = clamp(morPct * 4 - i, 0, 1);
    ctx.fillStyle = '#252E3D';
    ctx.fillRect(barX + i * (segW + segGap), 2, segW, 3);
    if (segFill > 0) {
      ctx.fillStyle = u.routing ? '#94A3B8' : morPct < 0.35 ? '#EF4444' : '#FBBF24';
      ctx.fillRect(barX + i * (segW + segGap), 2, segW * segFill, 3);
    }
  }

  // Segmented Stamina Bar (4 segments, sky/emerald)
  for (let i = 0; i < 4; i++) {
    const segFill = clamp(stamPct * 4 - i, 0, 1);
    ctx.fillStyle = '#252E3D';
    ctx.fillRect(barX + i * (segW + segGap), 6.2, segW, 2.5);
    if (segFill > 0) {
      ctx.fillStyle = stamPct < 0.25 ? '#FB923C' : '#38BDF8';
      ctx.fillRect(barX + i * (segW + segGap), 6.2, segW * segFill, 2.5);
    }
  }

  // Veterancy stars above pennant
  if (u.veterancy > 0) {
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 8px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillText('★'.repeat(u.veterancy), 0, -h * 0.5 - 3);
  }

  ctx.restore();
}

function drawUnitFormation(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  sim: SimulationState,
  overlays: RenderOverlays,
) {
  const { halfDepth: hd, halfWidth: hw } = getUnitDimensions(u);
  const meta = u.faction === 'attacker' ? sim.attackerMeta : sim.defenderMeta;
  const isSelected = overlays.selectedIds.has(u.id);
  const isHovered = overlays.hoveredUnitId === u.id;
  const isRosterHighlighted =
    overlays.hoveredRosterType === u.type && u.faction === overlays.playerSide;
  const isAimTarget = overlays.aimTargetUnitId === u.id;
  const hpPct = clamp(u.hp / u.maxHp, 0, 1);

  ctx.save();
  ctx.translate(u.x, u.y);

  // Glowing golden selection ring
  if (isSelected || isHovered || isRosterHighlighted || isAimTarget) {
    ctx.save();
    const ringRadius = Math.max(hw, hd) + 11;
    if (isSelected) {
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = isAimTarget
      ? '#FB7185'
      : isSelected
        ? '#FACC15'
        : isRosterHighlighted
          ? '#60A5FA'
          : 'rgba(244, 236, 225, 0.72)';
    ctx.lineWidth = isSelected || isAimTarget ? 2.8 : 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // War Elephant momentum ring
  if (u.type === 'war_elephants' && u.chargeMomentum > 0.45) {
    ctx.beginPath();
    ctx.arc(0, 0, hw + 15, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Formation footprint plate + tactile figures
  ctx.save();
  ctx.rotate(u.facing);

  // Crisp tabletop base shadow
  ctx.fillStyle = 'rgba(14, 18, 24, 0.32)';
  ctx.fillRect(-hd - 1, -hw - 1, hd * 2 + 4, hw * 2 + 4);

  // Subtle formation stand border
  ctx.strokeStyle = u.braced ? '#FDE047' : 'rgba(200, 162, 82, 0.55)';
  ctx.fillStyle = 'rgba(20, 25, 32, 0.22)';
  ctx.lineWidth = u.braced ? 2.2 : 1.2;
  ctx.fillRect(-hd - 1, -hw - 1, hd * 2 + 2, hw * 2 + 2);
  ctx.strokeRect(-hd - 1, -hw - 1, hd * 2 + 2, hw * 2 + 2);

  // Draw individual tactile soldiers / elephants / camels with crisp ground drop-shadows
  drawTactileFigures(ctx, u, meta.colorHex, meta.trimHex, hpPct);

  ctx.restore();

  // Floating beveled brass & enamel faction pennant
  drawFloatingBrassPennant(
    ctx,
    u,
    meta.colorHex,
    meta.trimHex,
    isSelected,
    isHovered,
    overlays.camera.zoom,
  );

  ctx.restore();
}

function drawCurvedDashedOrderArrow(
  ctx: CanvasRenderingContext2D,
  from: Vec2,
  to: Vec2,
  isCharge: boolean,
  waypointIndex?: number,
  totalWaypoints?: number,
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 8) return;

  // Subtle perpendicular curve control point
  const nx = -dy / len;
  const ny = dx / len;
  const curveAmt = Math.min(34, len * 0.14);
  const cx = (from.x + to.x) * 0.5 + nx * curveAmt;
  const cy = (from.y + to.y) * 0.5 + ny * curveAmt;

  ctx.save();
  const strokeColor = isCharge ? '#F97316' : '#FACC15';
  ctx.strokeStyle = 'rgba(20, 25, 32, 0.65)';
  ctx.lineWidth = 4.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(cx, cy, to.x, to.y);
  ctx.stroke();

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(cx, cy, to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrowhead along curve tangent at target
  const endAng = Math.atan2(to.y - cy, to.x - cx);
  ctx.translate(to.x, to.y);
  ctx.rotate(endAng);
  ctx.fillStyle = strokeColor;
  ctx.strokeStyle = '#141920';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(-7, -4.5);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-7, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (totalWaypoints && totalWaypoints > 1 && waypointIndex !== undefined) {
    ctx.save();
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#141920';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(to.x, to.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#141920';
    ctx.font = '700 8px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(waypointIndex + 1), to.x, to.y + 3);
    ctx.restore();
  }
}

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  vw: number,
  vh: number,
  overlays: RenderOverlays,
) {
  ctx.save();
  ctx.fillStyle = '#141920';
  ctx.fillRect(0, 0, vw, vh);

  const shakeX = sim.shakeAmount > 0.1 ? (Math.random() - 0.5) * sim.shakeAmount * 2 : 0;
  const shakeY = sim.shakeAmount > 0.1 ? (Math.random() - 0.5) * sim.shakeAmount * 2 : 0;

  ctx.translate(vw * 0.5 + shakeX, vh * 0.5 + shakeY);
  ctx.scale(overlays.camera.zoom, overlays.camera.zoom);
  ctx.translate(-overlays.camera.x, -overlays.camera.y);

  // 1. Off-screen cached painterly Risk/Victoria 3 terrain
  const terrainCanvas = buildStaticTerrainCanvas(sim);
  ctx.drawImage(terrainCanvas, 0, 0, WORLD_W, WORLD_H);

  // 2. Dynamic water shimmer
  const shimmerOffset = (sim.clock * 18) % 24;
  if (sim.map.seaShore) {
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 236, 225, 0.28)';
    ctx.lineWidth = 1.6;
    for (let x = 35; x < WORLD_W - 20; x += 72) {
      const y = 710 - (x / WORLD_W) * 65;
      ctx.beginPath();
      ctx.moveTo(x + shimmerOffset * 0.5, y);
      ctx.lineTo(x + 26 + shimmerOffset * 0.5, y - 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (sim.map.river) {
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 236, 225, 0.28)';
    ctx.lineWidth = 1.6;
    for (let y = 30; y < WORLD_H - 30; y += 54) {
      ctx.beginPath();
      ctx.moveTo(686, y + shimmerOffset * 0.4);
      ctx.lineTo(706, y + 10 + shimmerOffset * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Craters
  for (const c of sim.craters) {
    ctx.fillStyle = `rgba(38, 30, 22, ${c.alpha * 0.65})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Bridges
  for (const b of sim.map.bridges) {
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.hp <= 0) {
      ctx.fillStyle = 'rgba(87, 74, 58, 0.45)';
      ctx.fillRect(-b.length * 0.5, -b.width * 0.5, 14, b.width);
      ctx.fillRect(b.length * 0.5 - 14, -b.width * 0.5, 14, b.width);
    } else {
      ctx.fillStyle = 'rgba(20, 25, 32, 0.35)';
      ctx.fillRect(-b.length * 0.5 + 3, -b.width * 0.5 + 3, b.length, b.width);
      ctx.fillStyle = '#C9B99B';
      ctx.fillRect(-b.length * 0.5, -b.width * 0.5, b.length, b.width);
      ctx.strokeStyle = '#2B2219';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(-b.length * 0.5, -b.width * 0.5, b.length, b.width);
    }
    ctx.restore();
  }

  // 5. Chunky Stone Battlements & Gates
  for (const wl of sim.map.walls) {
    ctx.save();
    if (wl.hp <= 0) {
      ctx.strokeStyle = 'rgba(120, 113, 108, 0.6)';
      ctx.lineWidth = 8;
      ctx.setLineDash([7, 9]);
      ctx.beginPath();
      ctx.moveTo(wl.x1, wl.y1);
      ctx.lineTo(wl.x2, wl.y2);
      ctx.stroke();

      ctx.fillStyle = '#FB923C';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BREACHED', (wl.x1 + wl.x2) * 0.5, (wl.y1 + wl.y2) * 0.5 + 3);
    } else {
      // Cast shadow
      ctx.strokeStyle = 'rgba(20, 18, 22, 0.52)';
      ctx.lineWidth = 19;
      ctx.beginPath();
      ctx.moveTo(wl.x1 + 4, wl.y1 + 3);
      ctx.lineTo(wl.x2 + 4, wl.y2 + 3);
      ctx.stroke();

      // Chunky wall body + dark ink edge
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = wl.isGate ? 15 : 17;
      ctx.beginPath();
      ctx.moveTo(wl.x1, wl.y1);
      ctx.lineTo(wl.x2, wl.y2);
      ctx.stroke();

      ctx.strokeStyle = wl.isGate ? '#9A5B25' : '#C9C0B1';
      ctx.lineWidth = wl.isGate ? 10 : 12;
      ctx.beginPath();
      ctx.moveTo(wl.x1, wl.y1);
      ctx.lineTo(wl.x2, wl.y2);
      ctx.stroke();

      // Crenellation blocks / brass gate trim
      ctx.fillStyle = wl.isGate ? '#C8A252' : '#E7E0D3';
      const minY = Math.min(wl.y1, wl.y2);
      const maxY = Math.max(wl.y1, wl.y2);
      for (let py = minY + 6; py < maxY - 6; py += 16) {
        ctx.fillRect(wl.x1 - 4.5, py, 9, 8);
      }

      const mx = (wl.x1 + wl.x2) * 0.5;
      const my = (wl.y1 + wl.y2) * 0.5;
      const pct = clamp(wl.hp / Math.max(1, wl.maxHp), 0, 1);
      ctx.fillStyle = '#141920';
      ctx.fillRect(mx - 18, my - 6, 36, 5);
      ctx.fillStyle = wl.isGate ? '#F59E0B' : '#F4ECE1';
      ctx.fillRect(mx - 17, my - 5, 34 * pct, 3);
    }
    ctx.restore();
  }

  // 6. Sapper Timber Barricades
  for (const bar of sim.barricades) {
    ctx.save();
    ctx.translate(bar.x, bar.y);
    ctx.rotate(bar.angle);
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2.4;
    for (let sx = -16; sx <= 16; sx += 8) {
      ctx.beginPath();
      ctx.moveTo(sx, -5);
      ctx.lineTo(sx + 3, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Tactical Overlay & Selected Firing Arcs
  for (const u of sim.units) {
    if (u.hp <= 0) continue;
    const isSelected = overlays.selectedIds.has(u.id);
    if (!isSelected && !overlays.showTacticalOverlay) continue;
    const spec = UNIT_SPECS[u.type];
    const effRange = getEffectiveRange(u, sim.map, sim.season);

    if (effRange > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(u.x, u.y);
      ctx.arc(u.x, u.y, effRange, u.facing - spec.arcHalf, u.facing + spec.arcHalf);
      ctx.closePath();
      ctx.fillStyle =
        u.faction === overlays.playerSide
          ? 'rgba(200, 162, 82, 0.09)'
          : 'rgba(239, 68, 68, 0.08)';
      ctx.fill();
      ctx.strokeStyle =
        u.faction === overlays.playerSide
          ? 'rgba(200, 162, 82, 0.45)'
          : 'rgba(252, 165, 165, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    if (overlays.showTacticalOverlay) {
      if (isUnitInCover(u, sim.map)) {
        ctx.fillStyle = '#34D399';
        ctx.font = '700 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('COVER', u.x, u.y - 42);
      }
      if (isPhalanxUnit(u) && u.inPhalanxSupport) {
        ctx.fillStyle = '#93C5FD';
        ctx.font = '700 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PHALANX', u.x, u.y + 34);
      }
    }
  }

  // 8. Curved Dashed Movement / Charge Arrows for Selected Units
  for (const u of sim.units) {
    if (u.hp <= 0 || !overlays.selectedIds.has(u.id) || u.faction !== overlays.playerSide) continue;
    const pts: Vec2[] = [];
    if (u.moveTarget) pts.push(u.moveTarget);
    for (const wp of u.waypointQueue) pts.push(wp);
    const isCharge = u.stance === 'charge';

    if (pts.length > 0) {
      let prev: Vec2 = { x: u.x, y: u.y };
      pts.forEach((p, idx) => {
        drawCurvedDashedOrderArrow(ctx, prev, p, isCharge, idx, pts.length);
        prev = p;
      });
    } else if (u.attackTargetId) {
      const tgt = sim.units.find((x) => x.id === u.attackTargetId && x.hp > 0);
      if (tgt) {
        drawCurvedDashedOrderArrow(ctx, { x: u.x, y: u.y }, { x: tgt.x, y: tgt.y }, true);
      }
    }
  }

  // 9. Right-click Drag Battle Line Preview
  if (overlays.linePreview.length > 0) {
    for (const slot of overlays.linePreview) {
      const u = sim.units.find((x) => x.id === slot.unitId);
      if (!u) continue;
      const { halfDepth, halfWidth } = getUnitDimensions(u);
      ctx.save();
      ctx.translate(slot.target.x, slot.target.y);
      ctx.rotate(slot.facing);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-halfDepth, -halfWidth, halfDepth * 2, halfWidth * 2);
      ctx.strokeRect(-halfDepth, -halfWidth, halfDepth * 2, halfWidth * 2);
      ctx.beginPath();
      ctx.moveTo(halfDepth, 0);
      ctx.lineTo(halfDepth + 10, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 10. Barrage Aim Cursor
  if (overlays.barrageCursor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(overlays.barrageCursor.x, overlays.barrageCursor.y, BARRAGE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.restore();
  }

  // 11. Tactile Formations & Brass Pennants
  for (const u of sim.units) {
    if (u.hp <= 0) continue;
    drawUnitFormation(ctx, u, sim, overlays);
  }

  // 12. Particles (Dust, Shockwaves, Splash, Debris, Red/Gold Impact Sparks)
  for (const pt of sim.particles) {
    const t = pt.life / pt.maxLife;
    const alpha = pt.alpha * (1 - t);
    ctx.save();
    if (pt.kind === 'aura' || pt.kind === 'shockwave') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = pt.kind === 'shockwave' ? 3.8 : 2.6;
      ctx.stroke();
    } else if (pt.kind === 'spark') {
      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.045, pt.y - pt.vy * 0.045);
      ctx.stroke();
    } else if (pt.kind === 'splash') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.fill();
    }
    ctx.restore();
  }

  // 13. Projectiles + Arcing Arrow Volley Trails with White Fletching Streaks
  for (const p of sim.projectiles) {
    if (p.progress < 0) continue;
    const t = p.progress;
    const arcHeight = Math.sin(t * Math.PI) * (p.kind === 'boulder' ? 70 : 28);

    if (p.kind === 'boulder') {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 15, 15, 0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78716C';
      ctx.strokeStyle = '#141920';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - arcHeight, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Compute trailing point along arc for crisp white fletching streak
      const prevT = Math.max(0, t - 0.14);
      const prevX = p.sx + (p.tx - p.sx) * prevT;
      const prevY =
        p.sy +
        (p.ty - p.sy) * prevT +
        (p.windDriftY ? Math.sin(prevT * Math.PI) * p.windDriftY : 0) -
        Math.sin(prevT * Math.PI) * 28 * (p.kind === 'javelin' ? 0.65 : 0.78);

      const curX = p.x;
      const curY = p.y - arcHeight * (p.kind === 'javelin' ? 0.65 : 0.78);

      ctx.save();
      // White fletching trail streak
      const grad = ctx.createLinearGradient(prevX, prevY, curX, curY);
      grad.addColorStop(0, 'rgba(244, 236, 225, 0)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.kind === 'javelin' ? 2.2 : 1.7;
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(curX, curY);
      ctx.stroke();

      // Arrowhead / tip
      const ang = Math.atan2(curY - prevY, curX - prevX);
      ctx.translate(curX, curY);
      ctx.rotate(ang);
      ctx.strokeStyle = p.kind === 'javelin' ? '#FDE68A' : '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 14. Floating Callouts
  for (const c of sim.callouts) {
    const alpha = 1 - c.life / c.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#141920';
    ctx.fillText(c.text, c.x + 1, c.y + 1);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  ctx.restore(); // undo world camera transform

  // 15. Weather Overlays
  if (sim.season === 'monsoon_rains') {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(0, 0, vw, vh);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1;
    const t = sim.clock * 460;
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 97 + t * 0.35) % (vw + 80)) - 40;
      const ry = ((i * 151 + t) % (vh + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 18);
      ctx.stroke();
    }
    ctx.restore();
  } else if (sim.season === 'trade_winds') {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 222, 179, 0.22)';
    ctx.lineWidth = 1.4;
    const t = sim.clock * 320;
    for (let i = 0; i < 24; i++) {
      const rx = ((i * 137 + t) % (vw + 160)) - 80;
      const ry = (i * 89) % vh;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 42, ry + 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 16. Box Selection Marquee
  if (overlays.dragBox) {
    const x = Math.min(overlays.dragBox.startX, overlays.dragBox.endX);
    const y = Math.min(overlays.dragBox.startY, overlays.dragBox.endY);
    const w = Math.abs(overlays.dragBox.endX - overlays.dragBox.startX);
    const h = Math.abs(overlays.dragBox.endY - overlays.dragBox.startY);
    ctx.save();
    ctx.fillStyle = 'rgba(200, 162, 82, 0.16)';
    ctx.strokeStyle = '#C8A252';
    ctx.lineWidth = 1.8;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  w: number,
  h: number,
  camera: CameraState,
  vw: number,
  vh: number,
) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const terrainCanvas = buildStaticTerrainCanvas(sim);
  ctx.drawImage(terrainCanvas, 0, 0, w, h);

  const sx = w / WORLD_W;
  const sy = h / WORLD_H;

  for (const wl of sim.map.walls) {
    ctx.strokeStyle = wl.hp > 0 ? '#F4ECE1' : '#FB923C';
    ctx.lineWidth = wl.hp > 0 ? 2.2 : 1;
    ctx.beginPath();
    ctx.moveTo(wl.x1 * sx, wl.y1 * sy);
    ctx.lineTo(wl.x2 * sx, wl.y2 * sy);
    ctx.stroke();
  }

  for (const u of sim.units) {
    if (u.hp <= 0) continue;
    const meta = u.faction === 'attacker' ? sim.attackerMeta : sim.defenderMeta;
    ctx.fillStyle = u.routing ? '#94A3B8' : meta.colorHex;
    ctx.strokeStyle = '#F4ECE1';
    ctx.lineWidth = 0.8;
    const ux = u.x * sx;
    const uy = u.y * sy;
    ctx.fillRect(ux - 2.5, uy - 2.5, 5, 5);
    ctx.strokeRect(ux - 2.5, uy - 2.5, 5, 5);
  }

  const topLeft = screenToWorld(0, 0, camera, vw, vh);
  const botRight = screenToWorld(vw, vh, camera, vw, vh);
  ctx.strokeStyle = '#C8A252';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(
    topLeft.x * sx,
    topLeft.y * sy,
    (botRight.x - topLeft.x) * sx,
    (botRight.y - topLeft.y) * sy,
  );
  ctx.restore();
}
