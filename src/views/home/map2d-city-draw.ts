import {
  CAMPUS_BOTTOM,
  CAMPUS_LEFT,
  CAMPUS_RIGHT,
  CAMPUS_TOP,
  CityWorldData,
  GATE_IN_Y,
  GATE_OUT_Y,
  H_HAUL_LANES,
  HAUL_H_WIDTH,
  HAUL_V_WIDTH,
  HW_CENTER_X,
  HW_WIDTH,
  ISLAND_BOTTOM,
  ISLAND_LEFT,
  ISLAND_RIGHT,
  ISLAND_TOP,
  ParkedSupportVehicle,
  RING_BOTTOM,
  RING_LEFT,
  RING_RIGHT,
  RING_TOP,
  V_HAUL_LANES,
  WORLD_H,
  WORLD_W,
  YardStall,
} from './map2d-city-data';

function roundedRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

export function drawRealisticOcean(
  c: CanvasRenderingContext2D,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  now: number
) {
  const w = maxX - minX;
  const h = maxY - minY;

  // Deep open-sea bathymetry gradient (west deep ocean -> pelagic blue -> coastal sea)
  const bg = c.createLinearGradient(minX, minY, maxX, maxY);
  bg.addColorStop(0, '#0a2b3e');
  bg.addColorStop(0.42, '#11415a');
  bg.addColorStop(0.75, '#154e6b');
  bg.addColorStop(1, '#0d3449');
  c.fillStyle = bg;
  c.fillRect(minX, minY, w, h);

  // Submerged coastal shelf glow around the freight terminal island
  const cx = (ISLAND_LEFT + ISLAND_RIGHT) * 0.5;
  const cy = (ISLAND_TOP + ISLAND_BOTTOM) * 0.5;
  const shelf = c.createRadialGradient(cx, cy, 120, cx, cy, 520);
  shelf.addColorStop(0, 'rgba(34, 134, 168, 0.36)');
  shelf.addColorStop(0.55, 'rgba(24, 98, 128, 0.2)');
  shelf.addColorStop(1, 'rgba(10, 43, 62, 0)');
  c.fillStyle = shelf;
  c.fillRect(minX, minY, w, h);

  // Gentle foaming surf halo hugging the concrete island & harbor basin
  const surfPulse = 0.22 + 0.08 * Math.sin(now * 0.0022);
  c.save();
  roundedRect(
    c,
    ISLAND_LEFT - 5,
    ISLAND_TOP - 5,
    ISLAND_RIGHT - ISLAND_LEFT + 10,
    ISLAND_BOTTOM - ISLAND_TOP + 10,
    22
  );
  c.strokeStyle = `rgba(186, 230, 253, ${surfPulse.toFixed(2)})`;
  c.lineWidth = 4;
  c.stroke();
  c.restore();

  // Tiled multi-scale ocean swells & sunlit wave crests across the ENTIRE visible viewport
  const cellW = 96;
  const cellH = 64;
  const startGX = Math.floor(minX / cellW) * cellW - cellW;
  const endGX = Math.ceil(maxX / cellW) * cellW + cellW;
  const startGY = Math.floor(minY / cellH) * cellH - cellH;
  const endGY = Math.ceil(maxY / cellH) * cellH + cellH;
  const driftX = (now * 0.011) % cellW;
  const driftY = (now * 0.005) % cellH;

  c.save();
  c.lineCap = 'round';
  for (let gx = startGX; gx <= endGX; gx += cellW) {
    for (let gy = startGY; gy <= endGY; gy += cellH) {
      const ix = Math.round(gx / cellW);
      const iy = Math.round(gy / cellH);
      const seed = Math.abs(Math.sin(ix * 12.9898 + iy * 78.233) * 43758.5453) % 1;
      const wx = gx + driftX + (seed - 0.5) * 34;
      const wy = gy + driftY + ((seed * 7) % 1) * 28;
      // Skip interior of island concrete deck
      if (wx > ISLAND_LEFT + 14 && wx < ISLAND_RIGHT - 10 && wy > ISLAND_TOP + 10 && wy < ISLAND_BOTTOM - 10) {
        continue;
      }
      const len = 24 + seed * 36;
      const bob = Math.sin(now * 0.0018 + seed * 6.28) * 1.6;
      c.strokeStyle = seed > 0.55 ? 'rgba(186, 230, 253, 0.14)' : 'rgba(125, 211, 252, 0.08)';
      c.lineWidth = seed > 0.7 ? 1.8 : 1.2;
      c.beginPath();
      c.moveTo(wx, wy + bob);
      c.quadraticCurveTo(wx + len * 0.5, wy - 2.2 + bob, wx + len, wy + bob);
      c.stroke();
    }
  }
  c.restore();
}

function drawBreakwaterJetties(c: CanvasRenderingContext2D) {
  const drawJetty = (x1: number, y1: number, x2: number, y2: number) => {
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(7, 22, 33, 0.45)';
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(x1 + 2, y1 + 3);
    c.lineTo(x2 + 2, y2 + 3);
    c.stroke();

    c.strokeStyle = '#3f4954';
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();

    c.strokeStyle = '#64748b';
    c.lineWidth = 4.5;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    c.restore();
  };
  drawJetty(64, 304, 12, 354);
  drawJetty(64, 956, 12, 882);
}

function drawTerminalIslandBase(c: CanvasRenderingContext2D) {
  // Island drop shadow in water
  c.save();
  roundedRect(c, ISLAND_LEFT + 4, ISLAND_TOP + 6, ISLAND_RIGHT - ISLAND_LEFT, ISLAND_BOTTOM - ISLAND_TOP, 18);
  c.fillStyle = 'rgba(6, 20, 32, 0.38)';
  c.fill();
  c.restore();

  // Continuous reinforced concrete terminal deck + east highway embankment
  c.save();
  c.beginPath();
  c.moveTo(ISLAND_LEFT + 16, ISLAND_TOP);
  c.lineTo(ISLAND_RIGHT - 12, ISLAND_TOP);
  c.quadraticCurveTo(ISLAND_RIGHT, ISLAND_TOP, ISLAND_RIGHT, ISLAND_TOP + 14);
  c.lineTo(ISLAND_RIGHT, ISLAND_BOTTOM - 14);
  c.quadraticCurveTo(ISLAND_RIGHT, ISLAND_BOTTOM, ISLAND_RIGHT - 12, ISLAND_BOTTOM);
  c.lineTo(ISLAND_LEFT + 16, ISLAND_BOTTOM);
  c.quadraticCurveTo(ISLAND_LEFT, ISLAND_BOTTOM, ISLAND_LEFT, ISLAND_BOTTOM - 16);
  c.lineTo(ISLAND_LEFT, 888);
  c.lineTo(80, 864);
  c.lineTo(80, 410);
  c.lineTo(ISLAND_LEFT, 390);
  c.lineTo(ISLAND_LEFT, ISLAND_TOP + 16);
  c.quadraticCurveTo(ISLAND_LEFT, ISLAND_TOP, ISLAND_LEFT + 16, ISLAND_TOP);
  c.closePath();

  const concrete = c.createLinearGradient(ISLAND_LEFT, ISLAND_TOP, ISLAND_RIGHT, ISLAND_BOTTOM);
  concrete.addColorStop(0, '#c8d0d8');
  concrete.addColorStop(0.5, '#bdc6cf');
  concrete.addColorStop(1, '#b1bac4');
  c.fillStyle = concrete;
  c.fill();

  c.strokeStyle = '#8b95a0';
  c.lineWidth = 3;
  c.stroke();

  // Concrete slab expansion seams inside compound
  c.clip();
  c.strokeStyle = 'rgba(71, 85, 105, 0.14)';
  c.lineWidth = 0.8;
  for (let gx = ISLAND_LEFT; gx <= CAMPUS_RIGHT; gx += 28) {
    c.beginPath();
    c.moveTo(gx, ISLAND_TOP);
    c.lineTo(gx, ISLAND_BOTTOM);
    c.stroke();
  }
  for (let gy = ISLAND_TOP; gy <= ISLAND_BOTTOM; gy += 28) {
    c.beginPath();
    c.moveTo(ISLAND_LEFT, gy);
    c.lineTo(CAMPUS_RIGHT, gy);
    c.stroke();
  }

  // Natural highway shoulder embankment outside the east compound fence
  c.fillStyle = '#6f8567';
  c.fillRect(CAMPUS_RIGHT + 2, ISLAND_TOP, ISLAND_RIGHT - CAMPUS_RIGHT, ISLAND_BOTTOM - ISLAND_TOP);
  c.restore();

  // Port buffer aprons (NW & SW)
  const drawPortApronPad = (x: number, y: number, w: number, h: number) => {
    c.save();
    roundedRect(c, x, y, w, h, 4);
    c.fillStyle = '#9aa4af';
    c.fill();
    c.strokeStyle = '#64748b';
    c.lineWidth = 1.2;
    c.stroke();
    c.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    c.lineWidth = 1.4;
    for (let sy = y + 8; sy < y + h - 6; sy += 12) {
      c.beginPath();
      c.moveTo(x + 5, sy);
      c.lineTo(x + w - 5, sy - 4);
      c.stroke();
    }
    c.restore();
  };
  drawPortApronPad(64, 312, 38, 72);
  drawPortApronPad(64, 888, 38, 72);
}

function drawPortQuayDetails(c: CanvasRenderingContext2D) {
  c.save();
  c.fillStyle = '#6f7985';
  c.fillRect(76, 402, 15, 466);
  c.fillStyle = '#eab308';
  c.fillRect(76, 404, 2.5, 462);

  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(89, 412, 16, 78);
  c.fillStyle = '#334155';
  c.fillRect(86, 410, 17, 78);
  c.strokeStyle = '#475569';
  c.lineWidth = 1;
  for (let y = 415; y < 484; y += 6) {
    c.beginPath();
    c.moveTo(87, y);
    c.lineTo(102, y);
    c.stroke();
  }

  const stackCols: ReadonlyArray<string> = [
    '#0284c7', '#1d4ed8', '#eab308', '#ea580c', '#dc2626', '#059669', '#0ea5e9', '#ef4444',
  ];
  for (let r = 0; r < 11; r++) {
    c.fillStyle = stackCols[r % stackCols.length];
    c.fillRect(86, 498 + r * 14, 16, 11);
    c.strokeStyle = 'rgba(255,255,255,0.28)';
    c.lineWidth = 0.6;
    c.strokeRect(86, 498 + r * 14, 16, 11);
  }

  for (const sy of [706, 756, 806]) {
    const sx = 93;
    c.fillStyle = 'rgba(0,0,0,0.24)';
    c.beginPath();
    c.arc(sx + 2, sy + 2.5, 10.5, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(sx - 3, sy - 3, 1.5, sx, sy, 10.5);
    g.addColorStop(0, '#f8fafc');
    g.addColorStop(0.65, '#cbd5e1');
    g.addColorStop(1, '#64748b');
    c.fillStyle = g;
    c.beginPath();
    c.arc(sx, sy, 10.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#64748b';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#334155';
    c.beginPath();
    c.arc(sx, sy, 2.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawHaulwaysAndGates(c: CanvasRenderingContext2D) {
  c.save();

  // Straight 90-degree perpendicular gate access roads between East Highway and Compound Gates
  const hwWestEdge = HW_CENTER_X - HW_WIDTH / 2;
  const drawStraightGateRoad = (gy: number) => {
    // Concrete shoulder curb
    c.fillStyle = '#9aa4b0';
    c.fillRect(RING_RIGHT, gy - 11, hwWestEdge - RING_RIGHT + 2, 22);
    // Perpendicular asphalt access road
    c.fillStyle = '#363b42';
    c.fillRect(RING_RIGHT, gy - 8, hwWestEdge - RING_RIGHT + 4, 16);
    // Clean highway junction merge shoulder pocket (straight along highway edge)
    c.fillRect(hwWestEdge - 4, gy - 14, 6, 28);
    // Yellow dashed center divider
    c.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    c.lineWidth = 1.1;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(RING_RIGHT + 4, gy);
    c.lineTo(hwWestEdge - 2, gy);
    c.stroke();
    c.setLineDash([]);
    // Crisp white highway yield line at junction
    c.fillStyle = 'rgba(248, 250, 252, 0.75)';
    c.fillRect(hwWestEdge - 3, gy - 8, 2, 16);
  };
  drawStraightGateRoad(GATE_IN_Y);
  drawStraightGateRoad(GATE_OUT_Y);

  // Concrete curbs around internal compound haulways
  c.fillStyle = '#aeb6bf';
  for (const hy of H_HAUL_LANES) {
    c.fillRect(
      RING_LEFT - HAUL_V_WIDTH / 2 - 3,
      hy - HAUL_H_WIDTH / 2 - 3,
      RING_RIGHT - RING_LEFT + HAUL_V_WIDTH + 6,
      HAUL_H_WIDTH + 6
    );
  }
  for (const vx of V_HAUL_LANES) {
    c.fillRect(
      vx - HAUL_V_WIDTH / 2 - 3,
      RING_TOP - HAUL_H_WIDTH / 2 - 3,
      HAUL_V_WIDTH + 6,
      RING_BOTTOM - RING_TOP + HAUL_H_WIDTH + 6
    );
  }

  // Internal heavy-duty asphalt truck haulways (continuous across the whole compound!)
  c.fillStyle = '#363b42';
  for (const hy of H_HAUL_LANES) {
    c.fillRect(
      RING_LEFT - HAUL_V_WIDTH / 2,
      hy - HAUL_H_WIDTH / 2,
      RING_RIGHT - RING_LEFT + HAUL_V_WIDTH,
      HAUL_H_WIDTH
    );
  }
  for (const vx of V_HAUL_LANES) {
    c.fillRect(
      vx - HAUL_V_WIDTH / 2,
      RING_TOP - HAUL_H_WIDTH / 2,
      HAUL_V_WIDTH,
      RING_BOTTOM - RING_TOP + HAUL_H_WIDTH
    );
  }

  // Amber industrial haulway centerlines
  c.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  c.lineWidth = 1.2;
  c.setLineDash([8, 6]);
  for (const hy of H_HAUL_LANES) {
    c.beginPath();
    c.moveTo(RING_LEFT + 10, hy);
    c.lineTo(RING_RIGHT - 10, hy);
    c.stroke();
  }
  for (const vx of V_HAUL_LANES) {
    c.beginPath();
    c.moveTo(vx, RING_TOP + 10);
    c.lineTo(vx, RING_BOTTOM - 10);
    c.stroke();
  }
  c.setLineDash([]);

  // Yellow yard-yield stop bars at internal haulway junctions
  c.fillStyle = 'rgba(250, 204, 21, 0.76)';
  for (const vx of V_HAUL_LANES) {
    for (const hy of H_HAUL_LANES) {
      c.fillRect(vx - 7, hy - HAUL_H_WIDTH / 2 - 2, 14, 2);
      c.fillRect(vx - 7, hy + HAUL_H_WIDTH / 2, 14, 2);
    }
  }

  // Directional truck lane arrows inside the compound
  c.fillStyle = 'rgba(241, 245, 249, 0.56)';
  const drawArrow = (x: number, y: number, dir: 'U' | 'D') => {
    c.save();
    c.translate(x, y);
    c.rotate(dir === 'U' ? -Math.PI / 2 : Math.PI / 2);
    c.beginPath();
    c.moveTo(4, 0);
    c.lineTo(-2, -3);
    c.lineTo(-2, -1);
    c.lineTo(-5, -1);
    c.lineTo(-5, 1);
    c.lineTo(-2, 1);
    c.lineTo(-2, 3);
    c.closePath();
    c.fill();
    c.restore();
  };
  for (const vy of [388, 566, 758, 904]) {
    for (const vx of V_HAUL_LANES) {
      drawArrow(vx - 5, vy, 'U');
      drawArrow(vx + 5, vy + 18, 'D');
    }
  }

  // Solid Compound Perimeter Security Wall & Fence (broken ONLY at East Security Gates!)
  c.strokeStyle = '#334155';
  c.lineWidth = 2.6;
  // Top, Left, Bottom walls
  c.beginPath();
  c.moveTo(CAMPUS_RIGHT, CAMPUS_TOP);
  c.lineTo(CAMPUS_LEFT, CAMPUS_TOP);
  c.lineTo(CAMPUS_LEFT, CAMPUS_BOTTOM);
  c.lineTo(CAMPUS_RIGHT, CAMPUS_BOTTOM);
  c.stroke();

  // East wall with clean gate openings around GATE_IN_Y & GATE_OUT_Y
  const eastSegs: ReadonlyArray<[number, number]> = [
    [CAMPUS_TOP, GATE_IN_Y - 14],
    [GATE_IN_Y + 14, GATE_OUT_Y - 14],
    [GATE_OUT_Y + 14, CAMPUS_BOTTOM],
  ];
  for (const [y1, y2] of eastSegs) {
    c.beginPath();
    c.moveTo(CAMPUS_RIGHT, y1);
    c.lineTo(CAMPUS_RIGHT, y2);
    c.stroke();
  }

  // Yellow security fence posts along compound boundary
  c.fillStyle = '#facc15';
  for (let fx = CAMPUS_LEFT; fx <= CAMPUS_RIGHT; fx += 24) {
    c.fillRect(fx - 1, CAMPUS_TOP - 1, 2, 2);
    c.fillRect(fx - 1, CAMPUS_BOTTOM - 1, 2, 2);
  }
  for (let fy = CAMPUS_TOP; fy <= CAMPUS_BOTTOM; fy += 24) {
    c.fillRect(CAMPUS_LEFT - 1, fy - 1, 2, 2);
    const inGateGap = Math.abs(fy - GATE_IN_Y) < 14 || Math.abs(fy - GATE_OUT_Y) < 14;
    if (!inGateGap) c.fillRect(CAMPUS_RIGHT - 1, fy - 1, 2, 2);
  }

  // Realistic East Security Gatehouses, Boom Arms & CAT Weighbridge Scale Platforms
  const drawSecurityGate = (gy: number, label: string, isInbound: boolean) => {
    const gx = CAMPUS_RIGHT;
    // Weighbridge scale pad just inside/at the gate
    c.fillStyle = '#1e293b';
    roundedRect(c, gx - 26, gy - 9, 32, 18, 2);
    c.fill();
    c.strokeStyle = '#facc15';
    c.lineWidth = 1.1;
    c.stroke();

    // Scale deck plates
    c.fillStyle = '#475569';
    c.fillRect(gx - 23, gy - 6, 12, 12);
    c.fillRect(gx - 9, gy - 6, 12, 12);

    // Guardhouse booth beside the lane
    c.fillStyle = '#f8fafc';
    c.fillRect(gx - 12, gy - 18, 16, 8);
    c.fillStyle = isInbound ? '#22c55e' : '#38bdf8';
    c.fillRect(gx - 10, gy - 16, 12, 3);

    // Gate pillar lights & striped barrier housing
    c.fillStyle = '#facc15';
    c.fillRect(gx - 2, gy - 12, 4, 4);
    c.fillRect(gx - 2, gy + 8, 4, 4);

    // Gate label badge on apron
    c.fillStyle = 'rgba(248, 250, 252, 0.85)';
    c.font = 'bold 5.5px sans-serif';
    c.textAlign = 'center';
    c.fillText(label, gx - 12, gy + 18);
  };
  drawSecurityGate(GATE_IN_Y, 'INBOUND GATE', true);
  drawSecurityGate(GATE_OUT_Y, 'OUTBOUND SCALE', false);

  // West Ro-Ro Port Transfer Gate between Freight Quay & Compound
  c.fillStyle = '#1e293b';
  c.fillRect(CAMPUS_LEFT - 6, 526, 12, 28);
  c.fillStyle = '#facc15';
  c.fillRect(CAMPUS_LEFT - 3, 526, 6, 3);
  c.fillRect(CAMPUS_LEFT - 3, 551, 6, 3);

  c.restore();
}

export function drawInfiniteEastHighway(c: CanvasRenderingContext2D, minY: number, maxY: number) {
  const x = HW_CENTER_X - HW_WIDTH / 2;
  const yStart = Math.min(-1400, Math.floor(minY / 100) * 100 - 200);
  const yEnd = Math.max(WORLD_H + 1400, Math.ceil(maxY / 100) * 100 + 200);
  const totalH = yEnd - yStart;

  c.save();

  // Viaduct drop shadow on water & embankment
  c.fillStyle = 'rgba(6, 18, 28, 0.36)';
  c.fillRect(x - 4, yStart, HW_WIDTH + 8, totalH);

  // Concrete highway side guardrails
  c.fillStyle = '#d8dee4';
  c.fillRect(x - 3, yStart, HW_WIDTH + 6, totalH);
  c.fillStyle = '#7c8794';
  c.fillRect(x - 1, yStart, 2, totalH);
  c.fillRect(x + HW_WIDTH - 1, yStart, 2, totalH);

  // Continuous 4-lane asphalt interstate highway
  c.fillStyle = '#363b42';
  c.fillRect(x, yStart, HW_WIDTH, totalH);

  // Subtle repeating concrete bridge expansion joints & piers over water
  for (let by = yStart; by <= yEnd; by += 100) {
    if (by < ISLAND_TOP || by > ISLAND_BOTTOM) {
      c.fillStyle = 'rgba(148, 163, 184, 0.32)';
      c.fillRect(x - 3, by, HW_WIDTH + 6, 2);
    }
  }

  // Open junction throat markings at the two straight gate roads (west edge only)
  for (const gy of [GATE_IN_Y, GATE_OUT_Y]) {
    c.fillStyle = '#363b42';
    c.fillRect(x - 4, gy - 8, 6, 16);
  }

  // White dashed lane dividers
  c.strokeStyle = 'rgba(241, 245, 249, 0.82)';
  c.lineWidth = 1.4;
  c.setLineDash([10, 9]);
  c.beginPath();
  c.moveTo(x + HW_WIDTH * 0.25, yStart);
  c.lineTo(x + HW_WIDTH * 0.25, yEnd);
  c.moveTo(x + HW_WIDTH * 0.75, yStart);
  c.lineTo(x + HW_WIDTH * 0.75, yEnd);
  c.stroke();
  c.setLineDash([]);

  // Center golden jersey median barrier
  c.fillStyle = '#eab308';
  c.fillRect(HW_CENTER_X - 2.4, yStart, 4.8, totalH);
  c.fillStyle = '#64748b';
  c.fillRect(HW_CENTER_X - 0.8, yStart, 1.6, totalH);
  c.restore();
}

function drawShadowBox(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
  radius = 4
) {
  c.save();
  c.fillStyle = 'rgba(15, 23, 42, 0.28)';
  roundedRect(c, x + 3, y + 4, w, h, radius);
  c.fill();
  c.fillStyle = fill;
  roundedRect(c, x, y, w, h, radius);
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1.5;
    c.stroke();
  }
  c.restore();
}

function drawYardApronStalls(
  c: CanvasRenderingContext2D,
  stalls: ReadonlyArray<YardStall>,
  stallW: number,
  stallH: number,
  stripeColor: string,
  concretePad = false
) {
  c.save();
  for (const st of stalls) {
    c.save();
    c.translate(st.cx, st.cy);
    c.rotate(st.angle);
    if (concretePad) {
      c.fillStyle = '#cbd5e1';
      c.fillRect(stallW * 0.14, -stallH * 0.42, 5, stallH * 0.84);
    }
    c.strokeStyle = stripeColor;
    c.lineWidth = 0.95;
    c.beginPath();
    c.moveTo(-stallW / 2, -stallH / 2);
    c.lineTo(stallW / 2, -stallH / 2);
    c.lineTo(stallW / 2, stallH / 2);
    c.lineTo(-stallW / 2, stallH / 2);
    c.stroke();
    c.restore();
  }
  c.restore();
}

function drawSupportVehicle(c: CanvasRenderingContext2D, v: ParkedSupportVehicle) {
  c.save();
  c.translate(v.cx, v.cy);
  c.rotate(v.angle);
  const len = v.kind === 'van' ? 13 : v.kind === 'pickup' ? 12 : 10.5;
  const wid = 5.4;
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.fillRect(-len / 2 + 1, -wid / 2 + 1.2, len, wid);
  c.fillStyle = v.color;
  roundedRect(c, -len / 2, -wid / 2, len, wid, 1.3);
  c.fill();
  c.fillStyle = '#1e293b';
  c.fillRect(-len * 0.1, -wid * 0.34, len * 0.3, wid * 0.68);
  if (v.kind === 'pickup') {
    c.fillStyle = '#334155';
    c.fillRect(-len * 0.45, -wid * 0.36, len * 0.3, wid * 0.72);
  }
  c.restore();
}

function drawHqCompoundFacilities(c: CanvasRenderingContext2D, world: CityWorldData) {
  const padZone = (x: number, y: number, w: number, h: number, bg = '#98a2ad', border = '#74808c') => {
    roundedRect(c, x, y, w, h, 5);
    c.fillStyle = bg;
    c.fill();
    c.strokeStyle = border;
    c.lineWidth = 1.4;
    c.stroke();
  };

  // ================= ROW 1: COMMAND, DOT INSPECTION & DISPATCH =================
  // 1. North-West (CITY_HALL -> Corporate Permits & VIP Tender Annex)
  padZone(136, 322, 128, 132, '#96a0ab', '#64748b');
  drawShadowBox(c, 150, 332, 82, 86, '#334155', '#38bdf8', 4);
  c.fillStyle = '#475569';
  roundedRect(c, 157, 340, 68, 70, 3);
  c.fill();
  c.fillStyle = '#0ea5e9';
  roundedRect(c, 174, 356, 34, 38, 2);
  c.fill();
  // Visitor apron bays
  c.fillStyle = '#475569';
  roundedRect(c, 238, 336, 20, 64, 2);
  c.fill();
  // Flagpole plaza
  c.fillStyle = '#64748b';
  roundedRect(c, 150, 424, 108, 20, 2);
  c.fill();
  for (const fx of [172, 194, 216]) {
    c.fillStyle = '#f8fafc';
    c.beginPath();
    c.arc(fx, 434, 2.5, 0, Math.PI * 2);
    c.fill();
  }

  // 2. North-Central (GOVERNMENT -> DOT Inspection & Axle Scale Bay)
  padZone(292, 322, 66, 132, '#8d97a3', '#64748b');
  c.fillStyle = '#334155';
  roundedRect(c, 298, 330, 22, 114, 2);
  c.fill();
  drawShadowBox(c, 295, 354, 28, 58, '#475569', '#a855f7', 3);
  c.fillStyle = '#facc15';
  c.fillRect(300, 338, 18, 2.5);
  c.fillRect(300, 430, 18, 2.5);
  drawShadowBox(c, 326, 340, 26, 98, '#475569', '#8b5cf6', 4);
  c.fillStyle = '#64748b';
  roundedRect(c, 330, 348, 18, 82, 2);
  c.fill();

  // 3. North-East (DISPATCH_HUB -> Central Dispatch & Yard Control Tower)
  padZone(364, 322, 56, 132, '#96a0ab', '#22c55e');
  drawShadowBox(c, 370, 332, 44, 62, '#1e293b', '#22c55e', 4);
  c.fillStyle = '#334155';
  roundedRect(c, 374, 338, 36, 50, 2);
  c.fill();
  const towerG = c.createRadialGradient(390, 360, 2, 392, 363, 13);
  towerG.addColorStop(0, '#bae6fd');
  towerG.addColorStop(0.65, '#0284c7');
  towerG.addColorStop(1, '#0f172a');
  c.fillStyle = towerG;
  c.beginPath();
  c.arc(392, 363, 11, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#22c55e';
  c.lineWidth = 1.3;
  c.stroke();
  c.fillStyle = '#475569';
  roundedRect(c, 370, 404, 44, 38, 3);
  c.fill();

  // ================= ROW 2: HQ COMMAND, CROSS-DOCK DOORS & FUEL =================
  // 4. Mid-West (COMPANY_HQ -> Executive Command + 4-Bay Cross-Dock Terminal with Doors)
  padZone(136, 486, 128, 164, '#929ca8', '#facc15');
  // Wide Concrete Backup & Maneuvering Apron (east side of warehouse, open to central spine road!)
  c.fillStyle = '#475569';
  roundedRect(c, 198, 494, 62, 86, 2);
  c.fill();
  // Backup stall alignment stripes + dock concrete bumper pads
  drawYardApronStalls(c, world.dockBays, 28, 14, 'rgba(250, 204, 21, 0.78)', true);

  // Main Corrugated Cross-Dock Warehouse Building (x: 146..198, y: 494..578)
  drawShadowBox(c, 146, 494, 52, 84, '#4b5563', '#cbd5e1', 3);
  c.fillStyle = '#64748b';
  for (let i = 0; i < 4; i++) {
    c.fillRect(150 + i * 10, 499, 7, 74);
  }
  // Distinct Roll-Up Overhead Dock Doors (01..04) along the east wall (x = 195..200)
  for (let i = 0; i < world.dockBays.length; i++) {
    const bay = world.dockBays[i];
    // Concrete dock door recess + dark rubber dock seal
    c.fillStyle = '#0f172a';
    c.fillRect(195, bay.cy - 5.5, 4.5, 11);
    // Corrugated roll-up door shutter
    c.fillStyle = '#e2e8f0';
    c.fillRect(193, bay.cy - 4.5, 3, 9);
    // Yellow dock bumpers flanking door
    c.fillStyle = '#facc15';
    c.fillRect(197, bay.cy - 6.5, 2.5, 2);
    c.fillRect(197, bay.cy + 4.5, 2.5, 2);
    // Dock number paint on apron
    c.fillStyle = 'rgba(248, 250, 252, 0.75)';
    c.font = 'bold 5px sans-serif';
    c.textAlign = 'center';
    c.fillText(`0${i + 1}`, 234, bay.cy + 1.5);
  }

  // Executive HQ Glass Command Wing + Rooftop Helipad
  drawShadowBox(c, 150, 584, 56, 58, '#1e3a5f', '#facc15', 4);
  c.fillStyle = '#2b547e';
  roundedRect(c, 155, 590, 46, 46, 2);
  c.fill();
  c.strokeStyle = '#facc15';
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(178, 613, 9.5, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#facc15';
  c.font = 'bold 10px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('H', 178, 613.5);
  // Gate Dispatch & Manifest Office
  drawShadowBox(c, 214, 594, 42, 46, '#e2e8f0', '#94a3b8', 3);

  // 5. Mid-Central (BANK -> Fleet Finance, Leasing & Risk Pavilion)
  padZone(292, 486, 66, 164, '#99a3ae', '#10b981');
  drawShadowBox(c, 298, 502, 38, 102, '#064e3b', '#10b981', 4);
  c.fillStyle = '#047857';
  roundedRect(c, 303, 511, 28, 84, 3);
  c.fill();
  c.fillStyle = '#0d9488';
  roundedRect(c, 309, 520, 16, 66, 2);
  c.fill();
  c.strokeStyle = 'rgba(167, 243, 208, 0.35)';
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(301, 560);
  c.lineTo(333, 518);
  c.stroke();
  c.fillStyle = '#475569';
  roundedRect(c, 340, 536, 14, 86, 2);
  c.fill();

  // 6. Mid-East (UNPINNED Diesel & DEF Fuel Terminal + Fleet Wash)
  padZone(364, 486, 56, 164, '#8f99a5', '#f97316');
  c.fillStyle = '#64748b';
  roundedRect(c, 368, 494, 48, 78, 3);
  c.fill();
  c.strokeStyle = '#f97316';
  c.lineWidth = 1.2;
  c.stroke();
  const drawFuelTank = (tx: number, ty: number, r: number) => {
    c.fillStyle = 'rgba(15, 23, 42, 0.25)';
    c.beginPath();
    c.arc(tx + 2, ty + 2.5, r, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(tx - r * 0.3, ty - r * 0.3, 1.5, tx, ty, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#cbd5e1');
    g.addColorStop(1, '#64748b');
    c.fillStyle = g;
    c.beginPath();
    c.arc(tx, ty, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#475569';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#f97316';
    c.beginPath();
    c.arc(tx, ty, 2, 0, Math.PI * 2);
    c.fill();
  };
  drawFuelTank(382, 518, 9.8);
  drawFuelTank(403, 518, 9.8);
  drawFuelTank(392, 548, 10.5);

  c.fillStyle = '#3f4752';
  roundedRect(c, 368, 580, 48, 62, 2);
  c.fill();
  drawShadowBox(c, 371, 586, 20, 48, '#f8fafc', '#f97316', 2);
  c.fillStyle = '#f97316';
  c.fillRect(373, 608, 16, 3);
  drawShadowBox(c, 395, 586, 18, 48, '#475569', '#38bdf8', 2);

  // ================= ROW 3: MAINTENANCE, FLEET SALES & TRAILER YARD =================
  // 7. South-West (SPARE_PARTS -> Maintenance Garage & OEM Parts Receiving Doors)
  padZone(136, 682, 128, 160, '#909aa6', '#f59e0b');
  drawShadowBox(c, 146, 692, 80, 86, '#475569', '#f59e0b', 3);
  for (let i = 0; i < 7; i++) {
    c.fillStyle = i % 2 === 0 ? '#64748b' : '#334155';
    c.fillRect(152 + i * 10, 697, 7, 76);
  }
  // 3 Overhead Garage Bay Doors along south edge of repair shop (y = 776)
  for (const bx of [196, 216, 236]) {
    if (bx <= 220) {
      c.fillStyle = '#0f172a';
      c.fillRect(bx - 6, 775, 12, 4);
      c.fillStyle = '#facc15';
      c.fillRect(bx - 7, 776, 2, 3);
      c.fillRect(bx + 5, 776, 2, 3);
    }
  }
  // Tire rack & OEM parts crates
  c.fillStyle = '#f97316';
  roundedRect(c, 234, 702, 22, 24, 2);
  c.fill();
  roundedRect(c, 234, 732, 22, 24, 2);
  c.fill();
  c.fillStyle = '#0f172a';
  for (let ty = 762; ty <= 774; ty += 5) {
    c.fillRect(235, ty, 20, 3.2);
  }
  // Service Apron Stalls (S-01..S-03)
  c.fillStyle = '#3f4752';
  roundedRect(c, 182, 790, 74, 44, 3);
  c.fill();
  drawYardApronStalls(c, world.serviceBays, 26, 14, 'rgba(245, 158, 11, 0.78)');

  // 8. South-Central (DEALERSHIP -> Fleet Sales & New Tractor Delivery Pad)
  padZone(292, 682, 66, 160, '#98a2ad', '#38bdf8');
  drawShadowBox(c, 298, 694, 54, 86, '#1e3a5f', '#38bdf8', 4);
  c.fillStyle = '#2d5a88';
  roundedRect(c, 303, 702, 44, 70, 2);
  c.fill();
  c.strokeStyle = 'rgba(186, 230, 253, 0.42)';
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(301, 744);
  c.lineTo(345, 702);
  c.stroke();
  c.fillStyle = '#475569';
  roundedRect(c, 294, 790, 62, 44, 3);
  c.fill();
  drawYardApronStalls(c, world.showroomStalls, 26, 14, 'rgba(56, 189, 248, 0.72)');

  // 9. South-East (TRAILER_MARKET -> Drop-and-Hook Trailer Staging Yard)
  padZone(364, 682, 56, 160, '#8b95a2', '#a855f7');
  drawShadowBox(c, 368, 690, 48, 34, '#3b2d54', '#a855f7', 3);
  c.fillStyle = '#5b477e';
  roundedRect(c, 372, 696, 40, 22, 2);
  c.fill();
  c.fillStyle = '#3f4752';
  roundedRect(c, 366, 730, 52, 108, 3);
  c.fill();
  drawYardApronStalls(c, world.trailerStalls, 28, 12, 'rgba(241, 245, 249, 0.55)', true);

  // ================= ROW 4: BOBTAIL PAD, AUCTION DOCK & DRIVER OPS =================
  // 10. South-West Apron (Bobtail Tractor Staging Pad + CDL Backing Cones)
  padZone(136, 876, 128, 64, '#434b56', '#64748b');
  drawYardApronStalls(c, world.tractorStalls, 22, 13, 'rgba(250, 204, 21, 0.72)');
  c.fillStyle = '#f97316';
  for (const cx of [176, 194, 212, 230, 248]) {
    c.beginPath();
    c.arc(cx, 924, 2, 0, Math.PI * 2);
    c.fill();
  }

  // 11. South-Central (BID_HOUSE -> Freight Auction & Spot Exchange Loading Dock)
  padZone(292, 876, 66, 64, '#959fa9', '#eab308');
  drawShadowBox(c, 297, 882, 40, 52, '#57534e', '#eab308', 3);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 === 0 ? '#a8a29e' : '#44403c';
    c.fillRect(301 + i * 8.5, 888, 6, 40);
  }
  // 2 Freight loading doors on east side
  c.fillStyle = '#0f172a';
  c.fillRect(335, 892, 3, 10);
  c.fillRect(335, 912, 3, 10);
  c.fillStyle = '#3f4752';
  roundedRect(c, 340, 884, 16, 48, 2);
  c.fill();

  // 12. South-East (DRIVER_HALL -> Driver Operations, ELD Lounge & Crew Bunkhouse)
  padZone(364, 876, 56, 64, '#939da8', '#ec4899');
  drawShadowBox(c, 372, 882, 28, 52, '#334155', '#ec4899', 3);
  c.fillStyle = '#475569';
  roundedRect(c, 376, 887, 20, 42, 2);
  c.fill();
  c.fillStyle = '#38bdf8';
  c.fillRect(380, 912, 12, 8);
  c.fillStyle = '#3f4752';
  roundedRect(c, 402, 884, 16, 48, 2);
  c.fill();

  for (const s of world.landscapeShrubs) {
    c.fillStyle = 'rgba(15, 23, 42, 0.24)';
    c.beginPath();
    c.arc(s.x + 1, s.y + 1.4, s.r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3d7a47';
    c.beginPath();
    c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5fa366';
    c.beginPath();
    c.arc(s.x - s.r * 0.25, s.y - s.r * 0.25, s.r * 0.55, 0, Math.PI * 2);
    c.fill();
  }
}

export function renderStaticCityCanvas(world: CityWorldData): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = WORLD_W;
  off.height = WORLD_H;
  const c = off.getContext('2d');
  if (!c) return off;

  // Transparent ocean outside island & jetties so live boundless ocean renders seamlessly beneath
  drawBreakwaterJetties(c);
  drawTerminalIslandBase(c);
  drawPortQuayDetails(c);
  drawHaulwaysAndGates(c);
  drawHqCompoundFacilities(c, world);

  for (const v of world.supportVehicles) {
    drawSupportVehicle(c, v);
  }

  return off;
}
