import {
  MAP_HEIGHT,
  MAP_WIDTH,
  MINISTERS,
  MinisterId,
  ProvinceDef,
  ProvinceId,
  ProvinceRuntimeState,
  ROYAL_GUARD_META,
} from './data';
import {
  PROVINCE_LIST,
  PROVINCES,
  ReachableInfo,
  SEA_ROUTES,
  isAdjacentToPlayerTerritory,
} from './provinces';

export interface MapRenderState {
  provinceStates: Record<ProvinceId, ProvinceRuntimeState>;
  playerMinisterId: MinisterId;
  playerArmyProvinceId: ProvinceId;
  currentAct: 1 | 2 | 3;
  selectedProvinceId: ProvinceId | null;
  hoveredProvinceId: ProvinceId | null;
  reachableMap: Map<ProvinceId, ReachableInfo>;
  activeArmyProvinceId: ProvinceId | null;
  showCanvasTitles: boolean;
  animTimeMs?: number;
  camera: { x: number; y: number; scale: number };
}

export class MapCanvasRenderer {
  private terrainNoisePattern: CanvasPattern | null = null;
  private meadowNoisePattern: CanvasPattern | null = null;
  private woodGrainPattern: CanvasPattern | null = null;
  private staticMapCanvas: HTMLCanvasElement | null = null;
  private readonly staticScale = 2;

  constructor() {
    if (typeof document !== 'undefined') {
      this.initPatterns();
      this.bakeStaticMap();
    }
  }

  private initPatterns(): void {
    // Stylized vellum/painterly grain shader tile (256x256)
    const nCanvas = document.createElement('canvas');
    nCanvas.width = 256;
    nCanvas.height = 256;
    const nCtx = nCanvas.getContext('2d');
    if (nCtx) {
      const img = nCtx.createImageData(256, 256);
      const data = img.data;
      let seed = 2049;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const idx = (y * 256 + x) * 4;
          const oct1 = Math.sin((x / 256) * Math.PI * 4) * Math.cos((y / 256) * Math.PI * 4);
          const oct2 = Math.sin(((x + y) / 256) * Math.PI * 8) * 0.55;
          const oct3 = Math.cos(((x * 2 - y) / 256) * Math.PI * 12) * 0.25;
          const micro = (rand() - 0.5) * 0.5;
          const val = 128 + (oct1 + oct2 + oct3 + micro) * 26;
          const clamped = Math.max(76, Math.min(204, val));
          data[idx] = clamped;
          data[idx + 1] = clamped;
          data[idx + 2] = clamped - 6;
          data[idx + 3] = 255;
        }
      }
      nCtx.putImageData(img, 0, 0);
      this.terrainNoisePattern = nCtx.createPattern(nCanvas, 'repeat');
    }

    // Painterly hillock & meadow brushstroke tile
    const mCanvas = document.createElement('canvas');
    mCanvas.width = 192;
    mCanvas.height = 192;
    const mCtx = mCanvas.getContext('2d');
    if (mCtx) {
      mCtx.clearRect(0, 0, 192, 192);
      let s = 7717;
      const randM = () => {
        s = (s * 48271) % 2147483647;
        return (s - 1) / 2147483646;
      };
      for (let i = 0; i < 82; i++) {
        const rx = randM() * 192;
        const ry = randM() * 192;
        const rad = 7 + randM() * 13;
        mCtx.fillStyle =
          randM() > 0.45
            ? 'rgba(138, 184, 86, 0.20)'
            : 'rgba(54, 88, 34, 0.18)';
        mCtx.beginPath();
        mCtx.ellipse(rx, ry, rad * 1.25, rad * 0.85, randM() * 0.4, 0, Math.PI * 2);
        mCtx.fill();
      }
      this.meadowNoisePattern = mCtx.createPattern(mCanvas, 'repeat');
    }

    // Subtle mahogany wood-grain tile for tabletop frame (#24150E)
    const wCanvas = document.createElement('canvas');
    wCanvas.width = 256;
    wCanvas.height = 128;
    const wCtx = wCanvas.getContext('2d');
    if (wCtx) {
      wCtx.fillStyle = '#24150E';
      wCtx.fillRect(0, 0, 256, 128);
      for (let y = 0; y < 128; y += 6) {
        wCtx.strokeStyle = y % 12 === 0 ? 'rgba(62, 36, 22, 0.45)' : 'rgba(14, 7, 4, 0.38)';
        wCtx.lineWidth = 1.4;
        wCtx.beginPath();
        wCtx.moveTo(0, y);
        wCtx.bezierCurveTo(85, y + 3, 170, y - 3, 256, y);
        wCtx.stroke();
      }
      this.woodGrainPattern = wCtx.createPattern(wCanvas, 'repeat');
    }
  }

  /** Pre-bake the stylized Risk/Victoria 3 extruded board onto an off-screen 2x canvas */
  private bakeStaticMap(): void {
    const canvas = document.createElement('canvas');
    canvas.width = MAP_WIDTH * this.staticScale;
    canvas.height = MAP_HEIGHT * this.staticScale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(this.staticScale, this.staticScale);

    // 1. Rich Dark-Mahogany Tabletop Frame (#24150E)
    ctx.fillStyle = this.woodGrainPattern ?? '#24150E';
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    const frameSheen = ctx.createLinearGradient(0, 0, MAP_WIDTH, MAP_HEIGHT);
    frameSheen.addColorStop(0, 'rgba(200, 162, 82, 0.14)');
    frameSheen.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    frameSheen.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = frameSheen;
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    const bx = 42;
    const by = 42;
    const bw = MAP_WIDTH - 84;
    const bh = MAP_HEIGHT - 84;

    // Carved board recess shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#113245';
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();

    // 2. Sapphire-to-Turquoise Red Sea (#113245 deep -> #1E5670 mid -> #3B8EA5 foam)
    const seaGrad = ctx.createRadialGradient(740, 420, 40, 720, 430, 690);
    seaGrad.addColorStop(0, '#1C4E66');
    seaGrad.addColorStop(0.5, '#153E54');
    seaGrad.addColorStop(1, '#113245');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(bx, by, bw, bh);

    this.drawCartographicGridAndRhumb(ctx, bx, by, bw, bh);
    this.drawOceanFoamRings(ctx);

    ctx.save();
    ctx.fillStyle = 'rgba(224, 212, 182, 0.25)';
    ctx.font = 'italic 700 17px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.translate(698, 224);
    ctx.rotate(0.28);
    ctx.fillText('M A R E   R U B R U M', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(224, 212, 182, 0.22)';
    ctx.font = 'italic 700 13px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.translate(965, 738);
    ctx.rotate(-0.08);
    ctx.fillText('S I N U S   A D E N', 0, 0);
    ctx.restore();

    // 3. Thick 3D Extruded Coastal Cliff Edges (6px dark basalt/ochre drop-depth)
    this.drawExtrudedCoastalCliffs(ctx);

    // 4. Stylized Painterly Terrain Fills
    for (const prov of PROVINCE_LIST) {
      this.fillProvinceTerrainShader(ctx, prov);
    }

    // 5. Soft Painterly Texture Blending
    if (this.terrainNoisePattern) {
      ctx.save();
      ctx.beginPath();
      for (const prov of PROVINCE_LIST) {
        this.tracePoly(ctx, prov.polygon);
        if (prov.islets) {
          for (const islet of prov.islets) {
            this.tracePoly(ctx, islet);
          }
        }
      }
      ctx.clip();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = this.terrainNoisePattern;
      ctx.fillRect(bx, by, bw, bh);
      ctx.restore();
    }

    // 6. Cobalt-Blue Winding Rivers (Nile, Tekeze, Mareb)
    this.drawRiverValleys(ctx);

    // 7. Caravan Roads & Gold Naval Supply Lanes
    this.drawLandCaravanRoads(ctx);
    this.drawMaritimeRoutes(ctx);

    // 8. Chunky Stylized Mountains, Palm Oases, Fortress Keeps, Stelae & Harbor Piers
    for (const prov of PROVINCE_LIST) {
      this.drawProvinceReliefFeatures(ctx, prov);
    }

    // 9. Crisp Double-Inked Province Borders
    for (const prov of PROVINCE_LIST) {
      this.strokeProvinceBorders(ctx, prov);
    }

    this.drawCompassRose(ctx, 1248, 744, 44);

    // Subtle edge vignette
    const innerEdge = ctx.createRadialGradient(
      MAP_WIDTH / 2,
      MAP_HEIGHT / 2,
      Math.min(bw, bh) * 0.42,
      MAP_WIDTH / 2,
      MAP_HEIGHT / 2,
      bw * 0.68
    );
    innerEdge.addColorStop(0, 'rgba(0,0,0,0)');
    innerEdge.addColorStop(1, 'rgba(10, 12, 16, 0.32)');
    ctx.fillStyle = innerEdge;
    ctx.fillRect(bx, by, bw, bh);

    ctx.restore();

    this.drawBrassFrameAndCorners(ctx, bx, by, bw, bh);
    this.staticMapCanvas = canvas;
  }

  private tracePoly(ctx: CanvasRenderingContext2D, poly: Array<[number, number]>): void {
    if (poly.length === 0) return;
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) {
      ctx.lineTo(poly[i][0], poly[i][1]);
    }
    ctx.closePath();
  }

  private drawCartographicGridAndRhumb(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(202, 232, 240, 0.065)';
    ctx.lineWidth = 0.85;
    for (let x = bx + 95; x < bx + bw; x += 130) {
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x, by + bh);
      ctx.stroke();
    }
    for (let y = by + 85; y < by + bh; y += 120) {
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx + bw, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(222, 198, 134, 0.055)';
    ctx.lineWidth = 0.7;
    const origins = [
      { x: 1248, y: 744 },
      { x: 712, y: 374 },
    ];
    for (const o of origins) {
      for (let i = 0; i < 16; i++) {
        const ang = (i * Math.PI) / 8;
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(o.x + Math.cos(ang) * 1400, o.y + Math.sin(ang) * 1400);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** 3 Layered Turquoise-to-Sapphire Ocean Foam Rings (#113245 -> #1E5670 -> #3B8EA5) */
  private drawOceanFoamRings(ctx: CanvasRenderingContext2D): void {
    const rings = [
      { width: 46, color: '#113245' },
      { width: 32, color: '#1E5670' },
      { width: 17, color: '#3B8EA5' },
      { width: 7, color: 'rgba(154, 224, 236, 0.56)' },
    ];

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const ring of rings) {
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width;
      for (const prov of PROVINCE_LIST) {
        ctx.beginPath();
        this.tracePoly(ctx, prov.polygon);
        ctx.stroke();
        if (prov.islets) {
          for (const islet of prov.islets) {
            ctx.beginPath();
            this.tracePoly(ctx, islet);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
  }

  /** 3D Extruded Coastal Cliff Edge (6px dark basalt/ochre drop-depth along southern rims) */
  private drawExtrudedCoastalCliffs(ctx: CanvasRenderingContext2D): void {
    const drawCliffExtrude = (poly: Array<[number, number]>) => {
      // Deep drop shadow into sea
      ctx.save();
      ctx.translate(2, 10);
      ctx.beginPath();
      this.tracePoly(ctx, poly);
      ctx.fillStyle = 'rgba(7, 18, 28, 0.62)';
      ctx.fill();
      ctx.restore();

      // 6px Basalt/ochre cliff side wall
      for (let step = 6.5; step >= 1.5; step -= 1.5) {
        ctx.save();
        ctx.translate(step * 0.25, step);
        ctx.beginPath();
        this.tracePoly(ctx, poly);
        ctx.fillStyle = step > 4 ? '#352216' : '#583A24';
        ctx.fill();
        ctx.strokeStyle = '#24160D';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    };

    for (const prov of PROVINCE_LIST) {
      drawCliffExtrude(prov.polygon);
      if (prov.islets) {
        for (const islet of prov.islets) {
          drawCliffExtrude(islet);
        }
      }
    }
  }

  private fillProvinceTerrainShader(ctx: CanvasRenderingContext2D, prov: ProvinceDef): void {
    const isLushValley =
      prov.id === 'aksum' ||
      prov.id === 'kubar' ||
      prov.id === 'atbara' ||
      prov.id === 'yeha';
    const isMountainHighland =
      prov.terrain === 'Highland Cliff' || prov.id === 'yeha' || prov.id === 'agaw';
    const isAridDesert = prov.terrain === 'Desert Oasis';

    const fillPoly = (poly: Array<[number, number]>) => {
      ctx.save();
      ctx.beginPath();
      this.tracePoly(ctx, poly);

      const grad = ctx.createLinearGradient(
        prov.pawnPos.x - 130,
        prov.pawnPos.y - 110,
        prov.pawnPos.x + 130,
        prov.pawnPos.y + 110
      );

      if (isLushValley && !isMountainHighland) {
        // Rich saturated emerald & golden-meadow gradients (#5C8A3C to #7CA84E)
        grad.addColorStop(0, '#7CA84E');
        grad.addColorStop(0.55, '#6C9944');
        grad.addColorStop(1, '#5C8A3C');
      } else if (prov.id === 'yeha') {
        grad.addColorStop(0, '#85AA52');
        grad.addColorStop(0.55, '#6B9142');
        grad.addColorStop(1, '#9E8750');
      } else if (isMountainHighland) {
        // Warm upland ochre-olive plateau
        grad.addColorStop(0, '#CBA96B');
        grad.addColorStop(0.55, '#AC8E56');
        grad.addColorStop(1, '#856E44');
      } else if (isAridDesert) {
        // Warm sunlit desert dunes (#E6C27A to #C9984A)
        grad.addColorStop(0, '#E6C27A');
        grad.addColorStop(0.55, '#D8AD62');
        grad.addColorStop(1, '#C9984A');
      } else {
        // Coastal savanna & trade port lowlands
        grad.addColorStop(0, '#D7BE82');
        grad.addColorStop(0.55, '#B2A164');
        grad.addColorStop(1, '#86874F');
      }

      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Stylized painterly hillock brushstrokes
      if ((isLushValley || prov.terrain === 'Lush Valley' || prov.isPort) && this.meadowNoisePattern) {
        ctx.save();
        ctx.beginPath();
        this.tracePoly(ctx, poly);
        ctx.clip();
        ctx.fillStyle = this.meadowNoisePattern;
        ctx.fillRect(prov.pawnPos.x - 180, prov.pawnPos.y - 160, 360, 320);
        ctx.restore();
      }

      // Stylized curved wind-ripple dune lines on desert provinces
      if (isAridDesert) {
        ctx.save();
        ctx.beginPath();
        this.tracePoly(ctx, poly);
        ctx.clip();
        for (let i = -3; i <= 3; i++) {
          const dy = prov.pawnPos.y + i * 26;
          ctx.strokeStyle = 'rgba(150, 102, 38, 0.28)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(prov.pawnPos.x - 160, dy);
          ctx.bezierCurveTo(
            prov.pawnPos.x - 50,
            dy - 14,
            prov.pawnPos.x + 50,
            dy + 14,
            prov.pawnPos.x + 160,
            dy - 4
          );
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255, 238, 194, 0.34)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(prov.pawnPos.x - 160, dy - 2.5);
          ctx.bezierCurveTo(
            prov.pawnPos.x - 50,
            dy - 16.5,
            prov.pawnPos.x + 50,
            dy + 11.5,
            prov.pawnPos.x + 160,
            dy - 6.5
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // Crisp inner sunlit beveled top edge
      ctx.save();
      ctx.beginPath();
      this.tracePoly(ctx, poly);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.28)';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    };

    fillPoly(prov.polygon);
    if (prov.islets) {
      for (const islet of prov.islets) {
        fillPoly(islet);
      }
    }
  }

  /** Winding cobalt-blue rivers (Nile & Tekeze) with soft drop shadows */
  private drawRiverValleys(ctx: CanvasRenderingContext2D): void {
    const rivers: Array<Array<[number, number]>> = [
      [
        [152, 742],
        [195, 650],
        [232, 542],
        [258, 468],
        [204, 396],
        [142, 312],
        [136, 210],
        [104, 96],
      ],
      [
        [406, 512],
        [345, 434],
        [324, 362],
        [244, 338],
        [182, 360],
      ],
      [
        [362, 696],
        [436, 668],
        [492, 688],
      ],
    ];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const pts of rivers) {
      // Soft riverbed drop shadow
      ctx.strokeStyle = 'rgba(22, 38, 18, 0.36)';
      ctx.lineWidth = 10.5;
      this.strokeSmoothPath(ctx, pts);

      // Emerald valley bank
      ctx.strokeStyle = 'rgba(92, 138, 60, 0.58)';
      ctx.lineWidth = 7;
      this.strokeSmoothPath(ctx, pts);

      // Cobalt-blue river channel
      ctx.strokeStyle = '#23689B';
      ctx.lineWidth = 3.2;
      this.strokeSmoothPath(ctx, pts);

      // Sunlit cobalt-cyan ripple highlight
      ctx.strokeStyle = 'rgba(156, 224, 248, 0.65)';
      ctx.lineWidth = 1.1;
      this.strokeSmoothPath(ctx, pts);
    }

    ctx.restore();
  }

  private strokeSmoothPath(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const xc = (pts[i][0] + pts[i + 1][0]) / 2;
      const yc = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
  }

  private drawLandCaravanRoads(ctx: CanvasRenderingContext2D): void {
    const drawn = new Set<string>();
    ctx.save();
    for (const prov of PROVINCE_LIST) {
      for (const nId of prov.landNeighbors) {
        const key = [prov.id, nId].sort().join('--');
        if (drawn.has(key)) continue;
        drawn.add(key);
        const target = PROVINCES[nId];
        const mx = (prov.pawnPos.x + target.pawnPos.x) / 2;
        const my = (prov.pawnPos.y + target.pawnPos.y) / 2;
        const dx = target.pawnPos.x - prov.pawnPos.x;
        const dy = target.pawnPos.y - prov.pawnPos.y;
        const ctrlX = mx - dy * 0.08;
        const ctrlY = my + dx * 0.08;

        ctx.strokeStyle = 'rgba(54, 34, 16, 0.36)';
        ctx.lineWidth = 1.7;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(prov.pawnPos.x, prov.pawnPos.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, target.pawnPos.x, target.pawnPos.y);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawMaritimeRoutes(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const route of SEA_ROUTES) {
      const a = PROVINCES[route.from].harbor ?? PROVINCES[route.from].pawnPos;
      const b = PROVINCES[route.to].harbor ?? PROVINCES[route.to].pawnPos;

      ctx.strokeStyle = 'rgba(8, 22, 32, 0.65)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(route.ctrlX, route.ctrlY, b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(235, 192, 86, 0.88)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(route.ctrlX, route.ctrlY, b.x, b.y);
      ctx.stroke();

      const midX = 0.25 * a.x + 0.5 * route.ctrlX + 0.25 * b.x;
      const midY = 0.25 * a.y + 0.5 * route.ctrlY + 0.25 * b.y;
      ctx.setLineDash([]);
      ctx.fillStyle = '#F2CE6C';
      ctx.strokeStyle = '#33220B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(midX, midY - 4);
      ctx.lineTo(midX + 4, midY);
      ctx.lineTo(midX, midY + 4);
      ctx.lineTo(midX - 4, midY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawProvinceReliefFeatures(ctx: CanvasRenderingContext2D, prov: ProvinceDef): void {
    const cx = prov.pawnPos.x;
    const cy = prov.pawnPos.y;

    ctx.save();
    ctx.beginPath();
    this.tracePoly(ctx, prov.polygon);
    ctx.clip();

    if (prov.isCapital) {
      this.drawLushMeadowTufts(ctx, cx - 58, cy + 20);
      this.drawLushMeadowTufts(ctx, cx + 52, cy - 28);
      this.drawAksumStelae(ctx, cx - 44, cy - 22);
    } else if (prov.terrain === 'Highland Cliff') {
      this.drawChunkyMountainRange(ctx, cx - 46, cy - 28, 1.06);
      this.drawChunkyMountainRange(ctx, cx + 44, cy - 18, 0.92);
      if (prov.id === 'agaw' || prov.id === 'zafar' || prov.id === 'matara') {
        this.drawChunkyMountainRange(ctx, cx - 10, cy + 62, 0.96);
      }
    } else if (prov.terrain === 'Lush Valley') {
      this.drawLushMeadowTufts(ctx, cx - 54, cy - 24);
      this.drawLushMeadowTufts(ctx, cx + 46, cy + 18);
      this.drawLushMeadowTufts(ctx, cx - 22, cy + 56);
    } else if (prov.terrain === 'Desert Oasis') {
      this.drawOasisPalms(ctx, cx + 46, cy - 32);
    } else {
      this.drawLushMeadowTufts(ctx, cx - 42, cy - 24);
    }

    // Miniature Stone Fortress Walls & Towers on Walled Cities
    if (prov.maxFortification > 0) {
      this.drawStoneFortress(ctx, cx + 42, cy + 18);
    }

    ctx.restore();

    if (prov.harbor) {
      this.drawHarborPier(
        ctx,
        prov.harbor.x,
        prov.harbor.y,
        prov.harbor.angle,
        prov.terrain === 'Main Port City'
      );
    }
  }

  /** Chunky Risk/Armello Stylized Snow-Capped & Ochre Mountain Ranges */
  private drawChunkyMountainRange(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number
  ): void {
    const peaks = [
      { dx: -21, dy: 7, w: 25, h: 24, snow: false },
      { dx: 18, dy: 9, w: 23, h: 21, snow: false },
      { dx: 0, dy: 0, w: 31, h: 33, snow: true },
    ];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    for (const p of peaks) {
      const px = p.dx;
      const py = p.dy;

      // Ground cast shadow
      ctx.fillStyle = 'rgba(34, 20, 16, 0.36)';
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 2);
      ctx.lineTo(px + p.w + 11, py + 7);
      ctx.lineTo(px + p.w * 0.4, py + 11);
      ctx.closePath();
      ctx.fill();

      // Sunlit ochre left face
      const nwGrad = ctx.createLinearGradient(px - p.w, py, px, py - p.h);
      nwGrad.addColorStop(0, '#CAA36A');
      nwGrad.addColorStop(1, '#F3DFB6');
      ctx.fillStyle = nwGrad;
      ctx.beginPath();
      ctx.moveTo(px, py - p.h);
      ctx.lineTo(px - p.w, py);
      ctx.lineTo(px - 2, py + 3);
      ctx.closePath();
      ctx.fill();

      // Deep violet-brown shadowed right face
      const seGrad = ctx.createLinearGradient(px, py - p.h, px + p.w, py);
      seGrad.addColorStop(0, '#583A40');
      seGrad.addColorStop(1, '#311E24');
      ctx.fillStyle = seGrad;
      ctx.beginPath();
      ctx.moveTo(px, py - p.h);
      ctx.lineTo(px - 2, py + 3);
      ctx.lineTo(px + p.w, py);
      ctx.closePath();
      ctx.fill();

      // Snow cap on tall central peak
      if (p.snow) {
        ctx.fillStyle = '#F7F3E8';
        ctx.beginPath();
        ctx.moveTo(px, py - p.h);
        ctx.lineTo(px - p.w * 0.34, py - p.h * 0.64);
        ctx.lineTo(px - 4, py - p.h * 0.56);
        ctx.lineTo(px - 1, py - p.h * 0.65);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#D5D8E2';
        ctx.beginPath();
        ctx.moveTo(px, py - p.h);
        ctx.lineTo(px - 1, py - p.h * 0.65);
        ctx.lineTo(px + 5, py - p.h * 0.58);
        ctx.lineTo(px + p.w * 0.32, py - p.h * 0.66);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp dark ink outline
      ctx.strokeStyle = '#24160C';
      ctx.lineWidth = 1.65;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(px - p.w, py);
      ctx.lineTo(px, py - p.h);
      ctx.lineTo(px + p.w, py);
      ctx.moveTo(px, py - p.h);
      ctx.lineTo(px - 2, py + 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Miniature Stone Fortress Walls & Towers on Walled Cities */
  private drawStoneFortress(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);

    // Shadow
    ctx.fillStyle = 'rgba(20, 14, 10, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3, 6, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Connecting curtain wall
    ctx.fillStyle = '#9D8E78';
    ctx.strokeStyle = '#271A10';
    ctx.lineWidth = 1.25;
    ctx.fillRect(-10, -6, 20, 11);
    ctx.strokeRect(-10, -6, 20, 11);

    // Left & right crenellated towers
    for (const tx of [-14, 7]) {
      const grad = ctx.createLinearGradient(tx, 0, tx + 7, 0);
      grad.addColorStop(0, '#D4C6AF');
      grad.addColorStop(1, '#796A56');
      ctx.fillStyle = grad;
      ctx.fillRect(tx, -12, 7, 17);
      ctx.strokeRect(tx, -12, 7, 17);

      // Battlement merlons
      ctx.fillStyle = '#E5D9C3';
      ctx.fillRect(tx - 1, -14, 3, 2.5);
      ctx.fillRect(tx + 5, -14, 3, 2.5);
    }

    // Arched dark iron gate
    ctx.fillStyle = '#2D1E12';
    ctx.beginPath();
    ctx.arc(0, 1, 3.4, Math.PI, 0, false);
    ctx.lineTo(3.4, 5);
    ctx.lineTo(-3.4, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /** Dynamic Carved Granite Stela (Obelisk) with Golden Cap when constructed in a province */
  private drawProvinceStelaLandmark(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    completed: boolean,
    turnsLeft: number
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(20, 14, 10, 0.44)';
    ctx.beginPath();
    ctx.ellipse(4, 6, 8, 3, 0.15, 0, Math.PI * 2);
    ctx.fill();

    if (completed) {
      // Stone pedestal
      ctx.fillStyle = '#6D5E4C';
      ctx.strokeStyle = '#24180E';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-6, 2, 12, 4);
      ctx.strokeRect(-6, 2, 12, 4);

      // Tapered granite shaft
      const shaftGrad = ctx.createLinearGradient(-4, 0, 4, 0);
      shaftGrad.addColorStop(0, '#E2D6BE');
      shaftGrad.addColorStop(0.55, '#9F937F');
      shaftGrad.addColorStop(1, '#5D5242');
      ctx.fillStyle = shaftGrad;
      ctx.beginPath();
      ctx.moveTo(-4.2, 2);
      ctx.lineTo(-2.6, -24);
      ctx.lineTo(0, -31);
      ctx.lineTo(2.6, -24);
      ctx.lineTo(4.2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden pyramidion cap
      ctx.fillStyle = '#F3CE64';
      ctx.strokeStyle = '#523808';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-2.6, -24);
      ctx.lineTo(0, -31.5);
      ctx.lineTo(2.6, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (turnsLeft > 0) {
      // Wooden scaffolding & half-raised stone block
      ctx.fillStyle = '#A89B84';
      ctx.strokeStyle = '#2B1D10';
      ctx.lineWidth = 1.1;
      ctx.fillRect(-4, -9, 8, 12);
      ctx.strokeRect(-4, -9, 8, 12);

      ctx.strokeStyle = '#C99848';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(-5, -13);
      ctx.moveTo(6, 4);
      ctx.lineTo(5, -13);
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, -6);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawLushMeadowTufts(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    for (const tx of [-12, 2, 16]) {
      ctx.fillStyle = 'rgba(34, 58, 22, 0.42)';
      ctx.beginPath();
      ctx.ellipse(tx + 2, 2, 7, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      const tuftGrad = ctx.createRadialGradient(tx - 2, -4, 1, tx, -2, 7);
      tuftGrad.addColorStop(0, '#96C75E');
      tuftGrad.addColorStop(1, '#4C7A32');
      ctx.fillStyle = tuftGrad;
      ctx.beginPath();
      ctx.arc(tx, -2, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2A441A';
      ctx.lineWidth = 1.05;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawOasisPalms(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(90, 152, 68, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 23, 11.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2B8796';
    ctx.strokeStyle = '#4B361F';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 8, 12.5, 5.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const palms = [
      { bx: -8, lean: -5, h: 19 },
      { bx: 6, lean: 6, h: 16 },
    ];
    for (const p of palms) {
      ctx.strokeStyle = '#5B3E22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.bx, 6);
      ctx.quadraticCurveTo(p.bx + p.lean * 0.4, 6 - p.h * 0.5, p.bx + p.lean, 6 - p.h);
      ctx.stroke();

      const topX = p.bx + p.lean;
      const topY = 6 - p.h;
      ctx.strokeStyle = '#38762C';
      ctx.lineWidth = 1.55;
      for (let f = 0; f < 5; f++) {
        const ang = -Math.PI + (f * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(
          topX + Math.cos(ang) * 5.5,
          topY + Math.sin(ang) * 4 - 2,
          topX + Math.cos(ang) * 10,
          topY + Math.sin(ang) * 5 + 3
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawAksumStelae(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);

    const obelisks = [
      { ox: -14, h: 24, w: 5.5 },
      { ox: 14, h: 20, w: 5 },
      { ox: 0, h: 36, w: 7.5 },
    ];

    for (const ob of obelisks) {
      ctx.fillStyle = 'rgba(32, 22, 12, 0.4)';
      ctx.beginPath();
      ctx.ellipse(ob.ox + 5, 10, ob.w * 1.15, 2.8, 0.1, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createLinearGradient(ob.ox - ob.w / 2, 0, ob.ox + ob.w / 2, 0);
      grad.addColorStop(0, '#E4D8C0');
      grad.addColorStop(0.55, '#ACA089');
      grad.addColorStop(1, '#6C604E');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#312113';
      ctx.lineWidth = 1.25;

      ctx.beginPath();
      ctx.moveTo(ob.ox - ob.w * 0.65, 9);
      ctx.lineTo(ob.ox - ob.w * 0.42, 9 - ob.h);
      ctx.arc(ob.ox, 9 - ob.h, ob.w * 0.42, Math.PI, 0, false);
      ctx.lineTo(ob.ox + ob.w * 0.65, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawHarborPier(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    isMainPort: boolean
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const len = isMainPort ? 22 : 16;
    ctx.fillStyle = '#784E29';
    ctx.strokeStyle = '#2B190B';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-3, -3.5, len, 7);
    ctx.strokeRect(-3, -3.5, len, 7);
    ctx.fillRect(len - 4, -8, 5, 16);
    ctx.strokeRect(len - 4, -8, 5, 16);

    ctx.save();
    ctx.translate(len + 10, isMainPort ? -10 : 8);
    ctx.rotate(-angle);
    ctx.fillStyle = '#4E3018';
    ctx.beginPath();
    ctx.moveTo(-7.5, 2);
    ctx.quadraticCurveTo(0, 6.5, 7.5, 2);
    ctx.lineTo(5.5, 0);
    ctx.lineTo(-5.5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F7EBD0';
    ctx.strokeStyle = '#4B2F18';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(-1, -12);
    ctx.quadraticCurveTo(8, -6.5, 4.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private strokeProvinceBorders(ctx: CanvasRenderingContext2D, prov: ProvinceDef): void {
    const strokeSingle = (poly: Array<[number, number]>) => {
      ctx.save();
      ctx.beginPath();
      this.tracePoly(ctx, poly);
      ctx.clip();
      ctx.strokeStyle = 'rgba(42, 26, 14, 0.36)';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      this.tracePoly(ctx, poly);
      ctx.strokeStyle = '#2B1B0F';
      ctx.lineWidth = 1.85;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    };

    strokeSingle(prov.polygon);
    if (prov.islets) {
      for (const islet of prov.islets) {
        strokeSingle(islet);
      }
    }
  }

  private drawCompassRose(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number
  ): void {
    ctx.save();
    ctx.translate(cx, cy);

    ctx.save();
    ctx.fillStyle = 'rgba(8, 16, 24, 0.56)';
    ctx.beginPath();
    ctx.arc(3, 5, radius + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#C8A252';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      this.drawCompassFacet(ctx, Math.PI / 4 + (i * Math.PI) / 2, radius * 0.64, 7);
    }
    for (let i = 0; i < 4; i++) {
      this.drawCompassFacet(ctx, (i * Math.PI) / 2, radius * 0.92, 10);
    }

    ctx.fillStyle = '#F2D27A';
    ctx.strokeStyle = '#4B3309';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F2D78A';
    ctx.font = '700 10px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -radius - 11);
    ctx.fillText('S', 0, radius + 11);
    ctx.fillText('E', radius + 11, 0);
    ctx.fillText('W', -radius - 11, 0);

    ctx.restore();
  }

  private drawCompassFacet(
    ctx: CanvasRenderingContext2D,
    angle: number,
    length: number,
    halfWidth: number
  ): void {
    ctx.save();
    ctx.rotate(angle);

    ctx.fillStyle = '#F2D06F';
    ctx.beginPath();
    ctx.moveTo(0, -length);
    ctx.lineTo(halfWidth, -halfWidth);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#755315';
    ctx.beginPath();
    ctx.moveTo(0, -length);
    ctx.lineTo(-halfWidth, -halfWidth);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawBrassFrameAndCorners(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): void {
    ctx.save();
    ctx.strokeStyle = '#C8A252';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);

    ctx.strokeStyle = '#4A3611';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 5.5, by - 5.5, bw + 11, bh + 11);

    const corners = [
      { x: bx - 10, y: by - 10, sx: 1, sy: 1 },
      { x: bx + bw + 10, y: by - 10, sx: -1, sy: 1 },
      { x: bx + bw + 10, y: by + bh + 10, sx: -1, sy: -1 },
      { x: bx - 10, y: by + bh + 10, sx: 1, sy: -1 },
    ];

    for (const c of corners) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.sx, c.sy);

      const brassGrad = ctx.createLinearGradient(0, 0, 62, 62);
      brassGrad.addColorStop(0, '#F2D478');
      brassGrad.addColorStop(0.45, '#C8A252');
      brassGrad.addColorStop(1, '#755312');

      ctx.fillStyle = brassGrad;
      ctx.strokeStyle = '#3B2806';
      ctx.lineWidth = 1.4;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(66, 0);
      ctx.lineTo(66, 15);
      ctx.lineTo(24, 15);
      ctx.lineTo(15, 24);
      ctx.lineTo(15, 66);
      ctx.lineTo(0, 66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Corner brass rivet
      ctx.fillStyle = '#FFF1B8';
      ctx.beginPath();
      ctx.arc(8, 8, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  /** Fast dynamic board render over the cached static map */
  public drawMap(
    ctx: CanvasRenderingContext2D,
    canvasWidth: number,
    canvasHeight: number,
    state: MapRenderState
  ): void {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    ctx.save();
    ctx.translate(state.camera.x, state.camera.y);
    ctx.scale(state.camera.scale, state.camera.scale);

    if (this.staticMapCanvas) {
      ctx.drawImage(this.staticMapCanvas, 0, 0, MAP_WIDTH, MAP_HEIGHT);
    }

    for (const prov of PROVINCE_LIST) {
      const pState = state.provinceStates[prov.id];
      const ownerId = pState.owner;
      const isSelectedProv = state.selectedProvinceId === prov.id;
      const isHovered = state.hoveredProvinceId === prov.id;
      const reachable = state.reachableMap.get(prov.id);
      const isScouted = isAdjacentToPlayerTerritory(
        prov.id,
        state.playerMinisterId,
        state.provinceStates,
        state.playerArmyProvinceId
      );

      // Victoria 3 / Risk Political Jewel-Tone Glaze + Double-Inked Faction Border
      if (ownerId) {
        const outlineColor =
          ownerId === 'royal_guard'
            ? ROYAL_GUARD_META.colorBorder
            : MINISTERS[ownerId].colorBorder;
        const fillColor =
          ownerId === 'royal_guard'
            ? ROYAL_GUARD_META.colorPrimary
            : MINISTERS[ownerId].colorPrimary;

        const glazeSingle = (poly: Array<[number, number]>) => {
          ctx.save();
          ctx.beginPath();
          this.tracePoly(ctx, poly);
          ctx.clip();

          ctx.fillStyle = fillColor;
          ctx.globalAlpha = ownerId === state.playerMinisterId ? 0.24 : 0.19;
          ctx.fill();

          // Outer dark ink + inner luminous faction border
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = '#1E140C';
          ctx.lineWidth = 6.5;
          ctx.stroke();

          ctx.globalAlpha = isScouted ? 0.94 : 0.78;
          ctx.strokeStyle = outlineColor;
          ctx.lineWidth = 3.2;
          ctx.stroke();
          ctx.restore();
        };

        glazeSingle(prov.polygon);
        if (prov.islets) {
          for (const islet of prov.islets) {
            glazeSingle(islet);
          }
        }
      }

      // Atmospheric Fog of War mist preserving painted terrain below
      if (!isScouted) {
        ctx.save();
        ctx.beginPath();
        this.tracePoly(ctx, prov.polygon);
        ctx.fillStyle = 'rgba(18, 22, 30, 0.36)';
        ctx.fill();
        if (prov.islets) {
          for (const islet of prov.islets) {
            ctx.beginPath();
            this.tracePoly(ctx, islet);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Reachable movement border cue
      if (reachable) {
        const isRivalOwner =
          ownerId !== null &&
          ownerId !== state.playerMinisterId &&
          ownerId !== 'royal_guard';
        const isIllegalAct1 =
          state.currentAct === 1 &&
          isRivalOwner &&
          (pState.tier === 'Home Core' || pState.tier === 'Core');
        const isIllegalAct2 =
          state.currentAct === 2 && isRivalOwner && !pState.sanctionedAgainst;
        const isIllegalMove = isIllegalAct1 || isIllegalAct2;

        ctx.save();
        ctx.beginPath();
        this.tracePoly(ctx, prov.polygon);
        ctx.clip();
        ctx.shadowColor = isIllegalMove
          ? 'rgba(220, 74, 58, 0.9)'
          : 'rgba(246, 202, 84, 0.9)';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = isIllegalMove
          ? 'rgba(232, 90, 72, 0.85)'
          : 'rgba(248, 210, 96, 0.82)';
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.restore();
      }

      // Juicy Hover & Selection Gold Illumination
      if (isHovered || isSelectedProv) {
        ctx.save();
        ctx.beginPath();
        this.tracePoly(ctx, prov.polygon);
        ctx.clip();
        ctx.shadowColor = 'rgba(255, 224, 128, 0.98)';
        ctx.shadowBlur = 18;
        ctx.strokeStyle = isSelectedProv
          ? 'rgba(255, 232, 148, 0.98)'
          : 'rgba(252, 214, 108, 0.88)';
        ctx.lineWidth = isSelectedProv ? 6 : 4.8;
        ctx.stroke();
        ctx.restore();
      }

      // Dynamic Built Granite Stelae Landmarks (Gold-capped obelisks)
      if (pState.hasStela || pState.stelaBuildTurnsLeft > 0) {
        this.drawProvinceStelaLandmark(
          ctx,
          prov.pawnPos.x - 36,
          prov.pawnPos.y + 10,
          pState.hasStela,
          pState.stelaBuildTurnsLeft
        );
      }
    }

    // Curved Animated Golden Marching Arrows to ALL valid targets when an army is selected
    if (state.activeArmyProvinceId && state.reachableMap.size > 0) {
      const fromProv = PROVINCES[state.activeArmyProvinceId];
      const dashOffset = -((state.animTimeMs ?? 0) * 0.032) % 28;

      for (const [destId, reach] of state.reachableMap.entries()) {
        const toProv = PROVINCES[destId];
        const targetState = state.provinceStates[destId];
        const isRivalOwner =
          targetState.owner !== null &&
          targetState.owner !== state.playerMinisterId &&
          targetState.owner !== 'royal_guard';
        const isIllegalAct1 =
          state.currentAct === 1 &&
          isRivalOwner &&
          (targetState.tier === 'Home Core' || targetState.tier === 'Core');
        const isIllegalAct2 =
          state.currentAct === 2 && isRivalOwner && !targetState.sanctionedAgainst;
        const isHoveredTarget = state.hoveredProvinceId === destId;

        const warning = isIllegalAct1
          ? 'ILLEGAL · -30 FAVOR'
          : isIllegalAct2
            ? 'NO WRIT · -30 FAVOR'
            : null;

        this.drawAnimatedMarchArrow(
          ctx,
          fromProv.pawnPos.x,
          fromProv.pawnPos.y,
          toProv.pawnPos.x,
          toProv.pawnPos.y,
          reach,
          dashOffset,
          isHoveredTarget,
          isHoveredTarget ? warning : null
        );
      }
    }

    if (state.showCanvasTitles) {
      for (const prov of PROVINCE_LIST) {
        this.drawProvinceTitle(ctx, prov);
      }
    }

    ctx.restore();
  }

  private drawAnimatedMarchArrow(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    reach: ReachableInfo,
    dashOffset: number,
    isHovered: boolean,
    hoverWarningLabel: string | null
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - dist * 0.16 - 14;

    // Trim endpoint slightly before medallion center
    const tEnd = Math.max(0.65, 1 - 22 / dist);
    const endX = (1 - tEnd) * (1 - tEnd) * x1 + 2 * (1 - tEnd) * tEnd * mx + tEnd * tEnd * x2;
    const endY = (1 - tEnd) * (1 - tEnd) * y1 + 2 * (1 - tEnd) * tEnd * my + tEnd * tEnd * y2;
    const tanX = 2 * (1 - tEnd) * (mx - x1) + 2 * tEnd * (x2 - mx);
    const tanY = 2 * (1 - tEnd) * (my - y1) + 2 * tEnd * (y2 - my);
    const arrowAngle = Math.atan2(tanY, tanX);

    ctx.save();
    const isIllegal = Boolean(hoverWarningLabel);
    const lineColor = isIllegal
      ? '#F06A5B'
      : reach.isSeaCrossing
        ? '#7EE4F2'
        : '#F7D260';

    ctx.globalAlpha = isHovered ? 1 : 0.72;

    // Dark ink backing arc
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.58)';
    ctx.lineWidth = isHovered ? 4.8 : 3.2;
    ctx.setLineDash([9, 5]);
    ctx.lineDashOffset = dashOffset;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my + 3, endX, endY);
    ctx.stroke();

    // Animated golden / sea-lane dash arc
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = isHovered ? 2.8 : 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp directional arrowhead
    ctx.translate(endX, endY);
    ctx.rotate(arrowAngle);
    const headSize = isHovered ? 8.5 : 6.5;
    ctx.fillStyle = lineColor;
    ctx.strokeStyle = '#181108';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(headSize * 0.65, 0);
    ctx.lineTo(-headSize * 0.7, -headSize * 0.55);
    ctx.lineTo(-headSize * 0.35, 0);
    ctx.lineTo(-headSize * 0.7, headSize * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (isHovered) {
      const label =
        hoverWarningLabel ??
        (reach.isSeaCrossing && reach.seaCost > 0 ? `-${reach.seaCost} GOLD` : null);
      if (label) {
        ctx.save();
        ctx.font = '700 10.5px "Cinzel", Georgia, serif';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = isIllegal ? 'rgba(56, 14, 12, 0.94)' : 'rgba(20, 25, 32, 0.94)';
        ctx.strokeStyle = isIllegal ? '#E86A5B' : '#C8A252';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2 - 8, my - 13, tw + 16, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isIllegal ? '#FFD0C8' : '#F7DC88';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my - 1);
        ctx.restore();
      }
    }
  }

  private drawProvinceTitle(ctx: CanvasRenderingContext2D, prov: ProvinceDef): void {
    const lx = prov.pawnPos.x + (prov.labelOffset?.dx ?? 0);
    const ly = prov.pawnPos.y + (prov.labelOffset?.dy ?? 38);

    ctx.save();
    ctx.font = prov.isCapital
      ? '700 14px "Cinzel", Georgia, serif'
      : '700 12px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const displayName = prov.isCapital ? `★ ${prov.name.toUpperCase()}` : prov.name.toUpperCase();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = 'rgba(16, 18, 22, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.strokeText(displayName, lx, ly);
    ctx.fillStyle = '#F7EAD0';
    ctx.fillText(displayName, lx, ly);
    ctx.restore();
  }
}
