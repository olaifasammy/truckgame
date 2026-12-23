import {
  CAMPUS_BOTTOM,
  CAMPUS_LEFT,
  CAMPUS_RIGHT,
  CAMPUS_TOP,
  CityWorldData,
  DOCK_APRON_RECT,
  DOCK_WAREHOUSE_RECT,
  FLEET_LOT_AISLE_Y,
  FLEET_LOT_RECT,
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

  const bg = c.createLinearGradient(minX, minY, maxX, maxY);
  bg.addColorStop(0, '#0a2b3e');
  bg.addColorStop(0.42, '#11415a');
  bg.addColorStop(0.75, '#154e6b');
  bg.addColorStop(1, '#0d3449');
  c.fillStyle = bg;
  c.fillRect(minX, minY, w, h);

  const cx = (ISLAND_LEFT + ISLAND_RIGHT) * 0.5;
  const cy = (ISLAND_TOP + ISLAND_BOTTOM) * 0.5;
  const shelf = c.createRadialGradient(cx, cy, 160, cx, cy, 700);
  shelf.addColorStop(0, 'rgba(34, 134, 168, 0.36)');
  shelf.addColorStop(0.55, 'rgba(24, 98, 128, 0.2)');
  shelf.addColorStop(1, 'rgba(10, 43, 62, 0)');
  c.fillStyle = shelf;
  c.fillRect(minX, minY, w, h);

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
  drawJetty(64, 286, 12, 336);
  drawJetty(64, 1244, 12, 1170);
}

function createNoisePattern(
  c: CanvasRenderingContext2D,
  baseR: number,
  baseG: number,
  baseB: number,
  variance: number,
  size = 96
): CanvasPattern | string {
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tc = tile.getContext('2d');
  if (!tc) return `rgb(${baseR},${baseG},${baseB})`;
  const img = tc.createImageData(size, size);
  const d = img.data;
  let seed = (baseR * 73 + baseG * 151 + baseB * 211) | 0;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) | 0;
    const n = ((seed >>> 16) & 0xff) / 255 - 0.5;
    const delta = n * variance;
    d[i] = Math.max(0, Math.min(255, baseR + delta));
    d[i + 1] = Math.max(0, Math.min(255, baseG + delta));
    d[i + 2] = Math.max(0, Math.min(255, baseB + delta));
    d[i + 3] = 255;
  }
  tc.putImageData(img, 0, 0);
  return c.createPattern(tile, 'repeat') || `rgb(${baseR},${baseG},${baseB})`;
}

function drawTreeCluster(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save();
  // Ground shadow
  c.fillStyle = 'rgba(15, 23, 42, 0.34)';
  c.beginPath();
  c.arc(x + r * 0.35, y + r * 0.42, r * 1.02, 0, Math.PI * 2);
  c.fill();
  // Outer canopy
  const g = c.createRadialGradient(x - r * 0.28, y - r * 0.28, r * 0.15, x, y, r);
  g.addColorStop(0, '#5a8f49');
  g.addColorStop(0.65, '#3b6b33');
  g.addColorStop(1, '#234521');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawSolarArray(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cols: number, rows: number) {
  c.save();
  const gap = 2;
  const cw = (w - gap * (cols - 1)) / cols;
  const ch = (h - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const px = x + col * (cw + gap);
      const py = y + r * (ch + gap);
      c.fillStyle = '#0f294a';
      c.fillRect(px, py, cw, ch);
      c.strokeStyle = '#64748b';
      c.lineWidth = 0.6;
      c.strokeRect(px, py, cw, ch);
      c.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      c.beginPath();
      c.moveTo(px + cw * 0.5, py);
      c.lineTo(px + cw * 0.5, py + ch);
      c.stroke();
    }
  }
  c.restore();
}

function drawHvacUnit(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.save();
  c.fillStyle = 'rgba(15, 23, 42, 0.28)';
  c.fillRect(x + 1.5, y + 1.5, w, h);
  c.fillStyle = '#cbd5e1';
  c.fillRect(x, y, w, h);
  c.strokeStyle = '#64748b';
  c.lineWidth = 0.7;
  c.strokeRect(x, y, w, h);
  c.fillStyle = '#334155';
  c.beginPath();
  c.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.32, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawYardLightPole(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save();
  const glow = c.createRadialGradient(x, y, 1, x, y, 18);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.26)');
  glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x, y, 18, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#e2e8f0';
  c.beginPath();
  c.arc(x, y, 1.8, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawTerminalIslandBase(c: CanvasRenderingContext2D) {
  c.save();
  roundedRect(c, ISLAND_LEFT + 4, ISLAND_TOP + 6, ISLAND_RIGHT - ISLAND_LEFT, ISLAND_BOTTOM - ISLAND_TOP, 18);
  c.fillStyle = 'rgba(6, 20, 32, 0.38)';
  c.fill();
  c.restore();

  c.save();
  c.beginPath();
  c.moveTo(ISLAND_LEFT + 16, ISLAND_TOP);
  c.lineTo(ISLAND_RIGHT - 12, ISLAND_TOP);
  c.quadraticCurveTo(ISLAND_RIGHT, ISLAND_TOP, ISLAND_RIGHT, ISLAND_TOP + 14);
  c.lineTo(ISLAND_RIGHT, ISLAND_BOTTOM - 14);
  c.quadraticCurveTo(ISLAND_RIGHT, ISLAND_BOTTOM, ISLAND_RIGHT - 12, ISLAND_BOTTOM);
  c.lineTo(ISLAND_LEFT + 16, ISLAND_BOTTOM);
  c.quadraticCurveTo(ISLAND_LEFT, ISLAND_BOTTOM, ISLAND_LEFT, ISLAND_BOTTOM - 16);
  c.lineTo(ISLAND_LEFT, 1110);
  c.lineTo(80, 1086);
  c.lineTo(80, 404);
  c.lineTo(ISLAND_LEFT, 384);
  c.lineTo(ISLAND_LEFT, ISLAND_TOP + 16);
  c.quadraticCurveTo(ISLAND_LEFT, ISLAND_TOP, ISLAND_LEFT + 16, ISLAND_TOP);
  c.closePath();

  const concrete = c.createLinearGradient(ISLAND_LEFT, ISLAND_TOP, ISLAND_RIGHT, ISLAND_BOTTOM);
  concrete.addColorStop(0, '#aeb7c0');
  concrete.addColorStop(0.5, '#a1abb5');
  concrete.addColorStop(1, '#949fa9');
  c.fillStyle = concrete;
  c.fill();

  // Realistic weathered concrete & tarmac grain overlay
  c.fillStyle = createNoisePattern(c, 162, 171, 180, 18, 96);
  c.globalAlpha = 0.32;
  c.fill();
  c.globalAlpha = 1;

  c.strokeStyle = '#64748b';
  c.lineWidth = 3.5;
  c.stroke();

  c.clip();
  // Concrete expansion slab joints
  c.strokeStyle = 'rgba(51, 65, 85, 0.16)';
  c.lineWidth = 0.85;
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

  // Landscaped green perimeter berms & highway embankment shoulder
  const grassPat = createNoisePattern(c, 84, 114, 74, 24, 64);
  c.fillStyle = grassPat;
  c.fillRect(CAMPUS_RIGHT + 2, ISLAND_TOP, ISLAND_RIGHT - CAMPUS_RIGHT, ISLAND_BOTTOM - ISLAND_TOP);
  c.fillRect(ISLAND_LEFT, ISLAND_TOP, CAMPUS_RIGHT - ISLAND_LEFT, 16);
  c.fillRect(ISLAND_LEFT, CAMPUS_BOTTOM, CAMPUS_RIGHT - ISLAND_LEFT, ISLAND_BOTTOM - CAMPUS_BOTTOM);
  c.restore();

  // Perimeter landscaped trees along highway embankment & north/south berms
  for (let ty = ISLAND_TOP + 24; ty < ISLAND_BOTTOM - 24; ty += 56) {
    if (Math.abs(ty - GATE_IN_Y) > 28 && Math.abs(ty - GATE_OUT_Y) > 28) {
      drawTreeCluster(c, CAMPUS_RIGHT + 14, ty, 7.5 + (ty % 3));
    }
  }
  for (const tx of [165, 235, 315, 395, 485, 550]) {
    drawTreeCluster(c, tx, ISLAND_TOP + 9, 6.5);
    drawTreeCluster(c, tx, ISLAND_BOTTOM - 10, 6.8);
  }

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
  drawPortApronPad(64, 294, 38, 78);
  drawPortApronPad(64, 1140, 38, 92);
}

function drawPortQuayDetails(c: CanvasRenderingContext2D) {
  c.save();
  c.fillStyle = '#6f7985';
  c.fillRect(76, 404, 15, 682);
  c.fillStyle = '#eab308';
  c.fillRect(76, 406, 2.5, 678);

  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(89, 418, 16, 86);
  c.fillStyle = '#334155';
  c.fillRect(86, 416, 17, 86);
  c.strokeStyle = '#475569';
  c.lineWidth = 1;
  for (let y = 421; y < 498; y += 6) {
    c.beginPath();
    c.moveTo(87, y);
    c.lineTo(102, y);
    c.stroke();
  }

  const stackCols: ReadonlyArray<string> = [
    '#0284c7', '#1d4ed8', '#eab308', '#ea580c', '#dc2626', '#059669', '#0ea5e9', '#ef4444',
  ];
  for (let r = 0; r < 15; r++) {
    c.fillStyle = stackCols[r % stackCols.length];
    c.fillRect(86, 514 + r * 14, 16, 11);
    c.strokeStyle = 'rgba(255,255,255,0.28)';
    c.lineWidth = 0.6;
    c.strokeRect(86, 514 + r * 14, 16, 11);
  }

  for (const sy of [782, 838, 894, 950]) {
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

  const hwWestEdge = HW_CENTER_X - HW_WIDTH / 2;
  const drawStraightGateRoad = (gy: number) => {
    c.fillStyle = '#9aa4b0';
    c.fillRect(RING_RIGHT, gy - 14, hwWestEdge - RING_RIGHT + 2, 28);
    c.fillStyle = '#363b42';
    c.fillRect(RING_RIGHT, gy - 10, hwWestEdge - RING_RIGHT + 4, 20);
    c.fillRect(hwWestEdge - 4, gy - 16, 6, 32);
    c.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    c.lineWidth = 1.2;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(RING_RIGHT + 4, gy);
    c.lineTo(hwWestEdge - 2, gy);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(248, 250, 252, 0.78)';
    c.fillRect(hwWestEdge - 3, gy - 10, 2, 20);
  };
  drawStraightGateRoad(GATE_IN_Y);
  drawStraightGateRoad(GATE_OUT_Y);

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

  const asphaltPat = createNoisePattern(c, 50, 55, 63, 18, 96);
  c.fillStyle = asphaltPat;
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

  // Realistic tire-wear darkening tracks in compound haulway lanes
  c.fillStyle = 'rgba(15, 23, 42, 0.18)';
  for (const hy of H_HAUL_LANES) {
    c.fillRect(RING_LEFT, hy - 6, RING_RIGHT - RING_LEFT, 3);
    c.fillRect(RING_LEFT, hy + 3, RING_RIGHT - RING_LEFT, 3);
  }
  for (const vx of V_HAUL_LANES) {
    c.fillRect(vx - 6, RING_TOP, 3, RING_BOTTOM - RING_TOP);
    c.fillRect(vx + 3, RING_TOP, 3, RING_BOTTOM - RING_TOP);
  }

  // Paved compound apron spurs connecting every facility pad directly to the road grid
  c.fillStyle = asphaltPat;
  // Cross-dock truck court & central spine connector
  c.fillRect(272, 492, 32, 166);
  // Fuel island drive-through apron
  c.fillRect(310, 486, 120, 172);
  // Maintenance & truck wash bay aprons
  c.fillRect(148, 808, 134, 72);
  // Pedestrian zebra crosswalks at major compound junctions
  c.fillStyle = 'rgba(248, 250, 252, 0.72)';
  for (const cx of [300, 434]) {
    for (const cy of [462, 678]) {
      for (let s = -9; s <= 9; s += 4.5) {
        c.fillRect(cx + s, cy - 3.5, 2.2, 7);
      }
    }
  }
  // Asphalt ground stencils
  c.fillStyle = 'rgba(250, 204, 21, 0.78)';
  c.font = 'bold 5.5px sans-serif';
  c.textAlign = 'center';
  c.fillText('15 MPH', 300, 430);
  c.fillText('CAT SCALE', 540, GATE_IN_Y - 12);
  c.fillText('OUTBOUND', 540, GATE_OUT_Y - 12);

  c.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  c.lineWidth = 1.25;
  c.setLineDash([8, 6]);
  for (const hy of H_HAUL_LANES) {
    c.beginPath();
    c.moveTo(RING_LEFT + 12, hy);
    c.lineTo(RING_RIGHT - 12, hy);
    c.stroke();
  }
  for (const vx of V_HAUL_LANES) {
    c.beginPath();
    c.moveTo(vx, RING_TOP + 12);
    c.lineTo(vx, RING_BOTTOM - 12);
    c.stroke();
  }
  c.setLineDash([]);

  // Yield stop bars at major haulway junctions
  c.fillStyle = 'rgba(250, 204, 21, 0.74)';
  for (const vx of V_HAUL_LANES) {
    for (const hy of H_HAUL_LANES) {
      c.fillRect(vx - 9, hy - HAUL_H_WIDTH / 2 - 2, 18, 2);
      c.fillRect(vx - 9, hy + HAUL_H_WIDTH / 2, 18, 2);
    }
  }

  // Directional arrows (right-hand drive!)
  c.fillStyle = 'rgba(241, 245, 249, 0.56)';
  const drawArrow = (x: number, y: number, ang: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(4.2, 0);
    c.lineTo(-2, -3.2);
    c.lineTo(-2, -1);
    c.lineTo(-5, -1);
    c.lineTo(-5, 1);
    c.lineTo(-2, 1);
    c.lineTo(-2, 3.2);
    c.closePath();
    c.fill();
    c.restore();
  };
  for (const vy of [372, 570, 790, 1020, 1170]) {
    for (const vx of V_HAUL_LANES) {
      drawArrow(vx - 6.5, vy + 18, Math.PI / 2); // Southbound lane (West side of road? Let's match right-hand traffic: N is +x, S is -x)
      drawArrow(vx + 6.5, vy, -Math.PI / 2);
    }
  }
  for (const hx of [214, 434]) {
    drawArrow(hx, H_HAUL_LANES[1] + 6.5, 0);
    drawArrow(hx + 22, H_HAUL_LANES[1] - 6.5, Math.PI);
    drawArrow(hx, H_HAUL_LANES[3] + 6.5, 0);
    drawArrow(hx + 22, H_HAUL_LANES[3] - 6.5, Math.PI);
  }

  // Perimeter security fence
  c.strokeStyle = '#334155';
  c.lineWidth = 2.8;
  c.beginPath();
  c.moveTo(CAMPUS_RIGHT, CAMPUS_TOP);
  c.lineTo(CAMPUS_LEFT, CAMPUS_TOP);
  c.lineTo(CAMPUS_LEFT, CAMPUS_BOTTOM);
  c.lineTo(CAMPUS_RIGHT, CAMPUS_BOTTOM);
  c.stroke();

  const eastSegs: ReadonlyArray<[number, number]> = [
    [CAMPUS_TOP, GATE_IN_Y - 16],
    [GATE_IN_Y + 16, GATE_OUT_Y - 16],
    [GATE_OUT_Y + 16, CAMPUS_BOTTOM],
  ];
  for (const [y1, y2] of eastSegs) {
    c.beginPath();
    c.moveTo(CAMPUS_RIGHT, y1);
    c.lineTo(CAMPUS_RIGHT, y2);
    c.stroke();
  }

  c.fillStyle = '#facc15';
  for (let fx = CAMPUS_LEFT; fx <= CAMPUS_RIGHT; fx += 24) {
    c.fillRect(fx - 1, CAMPUS_TOP - 1, 2, 2);
    c.fillRect(fx - 1, CAMPUS_BOTTOM - 1, 2, 2);
  }
  for (let fy = CAMPUS_TOP; fy <= CAMPUS_BOTTOM; fy += 24) {
    c.fillRect(CAMPUS_LEFT - 1, fy - 1, 2, 2);
    const inGateGap = Math.abs(fy - GATE_IN_Y) < 16 || Math.abs(fy - GATE_OUT_Y) < 16;
    if (!inGateGap) c.fillRect(CAMPUS_RIGHT - 1, fy - 1, 2, 2);
  }

  const drawSecurityGate = (gy: number, label: string, isInbound: boolean) => {
    const gx = CAMPUS_RIGHT;
    c.fillStyle = '#1e293b';
    roundedRect(c, gx - 16, gy - 11, 30, 22, 2);
    c.fill();
    c.strokeStyle = '#facc15';
    c.lineWidth = 1.1;
    c.stroke();

    c.fillStyle = '#475569';
    c.fillRect(gx - 13, gy - 8, 11, 16);
    c.fillRect(gx + 0, gy - 8, 11, 16);

    c.fillStyle = '#f8fafc';
    c.fillRect(gx - 8, gy - 20, 16, 8);
    c.fillStyle = isInbound ? '#22c55e' : '#38bdf8';
    c.fillRect(gx - 6, gy - 18, 12, 3);

    c.fillStyle = '#facc15';
    c.fillRect(gx - 2, gy - 14, 4, 4);
    c.fillRect(gx - 2, gy + 10, 4, 4);

    c.fillStyle = 'rgba(248, 250, 252, 0.9)';
    c.font = 'bold 5.5px sans-serif';
    c.textAlign = 'center';
    c.fillText(label, gx - 1, gy + 20);
  };
  drawSecurityGate(GATE_IN_Y, 'INBOUND GATE', true);
  drawSecurityGate(GATE_OUT_Y, 'OUTBOUND SCALE', false);

  // West Ro-Ro Port Transfer Gate
  c.fillStyle = '#1e293b';
  c.fillRect(CAMPUS_LEFT - 6, 560, 12, 32);
  c.fillStyle = '#facc15';
  c.fillRect(CAMPUS_LEFT - 3, 560, 6, 3);
  c.fillRect(CAMPUS_LEFT - 3, 589, 6, 3);

  c.restore();
}

export function drawInfiniteEastHighway(c: CanvasRenderingContext2D, minY: number, maxY: number) {
  const x = HW_CENTER_X - HW_WIDTH / 2;
  const yStart = Math.min(-1400, Math.floor(minY / 100) * 100 - 200);
  const yEnd = Math.max(WORLD_H + 1400, Math.ceil(maxY / 100) * 100 + 200);
  const totalH = yEnd - yStart;

  c.save();
  c.fillStyle = 'rgba(6, 18, 28, 0.36)';
  c.fillRect(x - 4, yStart, HW_WIDTH + 8, totalH);

  c.fillStyle = '#d8dee4';
  c.fillRect(x - 3, yStart, HW_WIDTH + 6, totalH);
  c.fillStyle = '#7c8794';
  c.fillRect(x - 1, yStart, 2, totalH);
  c.fillRect(x + HW_WIDTH - 1, yStart, 2, totalH);

  c.fillStyle = '#363b42';
  c.fillRect(x, yStart, HW_WIDTH, totalH);

  for (let by = yStart; by <= yEnd; by += 100) {
    if (by < ISLAND_TOP || by > ISLAND_BOTTOM) {
      c.fillStyle = 'rgba(148, 163, 184, 0.32)';
      c.fillRect(x - 3, by, HW_WIDTH + 6, 2);
    }
  }

  for (const gy of [GATE_IN_Y, GATE_OUT_Y]) {
    c.fillStyle = '#363b42';
    c.fillRect(x - 4, gy - 10, 6, 20);
  }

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
  opts?: { concretePad?: boolean; label?: boolean }
) {
  c.save();
  for (const st of stalls) {
    c.save();
    c.translate(st.cx, st.cy);
    c.rotate(st.angle);
    if (opts?.concretePad) {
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

    if (opts?.label) {
      c.fillStyle = 'rgba(226, 232, 240, 0.36)';
      c.font = 'bold 4.4px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(st.id.replace('P-', ''), st.cx, st.cy);
    }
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
  padZone(146, 302, 134, 144, '#96a0ab', '#64748b');
  drawShadowBox(c, 160, 314, 88, 92, '#334155', '#38bdf8', 4);
  c.fillStyle = '#475569';
  roundedRect(c, 168, 322, 72, 76, 3);
  c.fill();
  c.fillStyle = '#0ea5e9';
  roundedRect(c, 186, 340, 36, 40, 2);
  c.fill();
  c.fillStyle = '#475569';
  roundedRect(c, 256, 318, 19, 66, 2);
  c.fill();
  c.fillStyle = '#64748b';
  roundedRect(c, 160, 414, 112, 22, 2);
  c.fill();
  for (const fx of [184, 210, 236]) {
    c.fillStyle = '#f8fafc';
    c.beginPath();
    c.arc(fx, 425, 2.6, 0, Math.PI * 2);
    c.fill();
  }

  padZone(320, 302, 108, 144, '#8d97a3', '#64748b');
  c.fillStyle = '#334155';
  roundedRect(c, 330, 314, 28, 120, 2);
  c.fill();
  drawShadowBox(c, 326, 344, 36, 62, '#475569', '#a855f7', 3);
  c.fillStyle = '#facc15';
  c.fillRect(334, 322, 20, 2.5);
  c.fillRect(334, 422, 20, 2.5);
  drawShadowBox(c, 372, 320, 46, 108, '#475569', '#8b5cf6', 4);
  c.fillStyle = '#64748b';
  roundedRect(c, 378, 328, 34, 92, 2);
  c.fill();

  padZone(440, 302, 114, 144, '#96a0ab', '#22c55e');
  drawShadowBox(c, 452, 314, 90, 74, '#1e293b', '#22c55e', 4);
  c.fillStyle = '#334155';
  roundedRect(c, 458, 320, 78, 62, 2);
  c.fill();
  const towerG = c.createRadialGradient(495, 348, 3, 497, 351, 18);
  towerG.addColorStop(0, '#bae6fd');
  towerG.addColorStop(0.65, '#0284c7');
  towerG.addColorStop(1, '#0f172a');
  c.fillStyle = towerG;
  c.beginPath();
  c.arc(497, 351, 16, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#22c55e';
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = '#475569';
  roundedRect(c, 452, 398, 90, 38, 3);
  c.fill();

  // ================= ROW 2: HQ COMMAND, 6-BAY CROSS-DOCK & FUEL =================
  padZone(146, 486, 134, 172, '#929ca8', '#facc15');
  // Wide Concrete Backup & Maneuvering Apron (open directly to Central Spine x=300!)
  c.fillStyle = '#475569';
  roundedRect(c, DOCK_APRON_RECT.x, DOCK_APRON_RECT.y, DOCK_APRON_RECT.w, DOCK_APRON_RECT.h, 2);
  c.fill();
  drawYardApronStalls(c, world.dockBays, 38, 15, 'rgba(250, 204, 21, 0.72)', { concretePad: true });

  // Corrugated Cross-Dock Warehouse Building with realistic skylights, HVAC & Solar Array
  const dw = DOCK_WAREHOUSE_RECT;
  drawShadowBox(c, dw.x, dw.y, dw.w, dw.h, '#4b5563', '#cbd5e1', 3);
  c.fillStyle = '#64748b';
  for (let i = 0; i < 4; i++) {
    c.fillRect(dw.x + 4 + i * 11, dw.y + 5, 8, dw.h - 10);
  }
  drawSolarArray(c, dw.x + 6, dw.y + 8, 40, 28, 3, 2);
  drawHvacUnit(c, dw.x + 10, dw.y + 42, 12, 12);
  drawHvacUnit(c, dw.x + 28, dw.y + 42, 12, 12);
  drawSolarArray(c, dw.x + 6, dw.y + 84, 40, 26, 3, 2);

  // Yard Light Poles along Compound Haulways & Dock Apron
  for (const lx of [130, 300, 434, 560]) {
    for (const ly of [280, 464, 680, 900, 1100]) {
      drawYardLightPole(c, lx, ly);
    }
  }
  c.fillStyle = 'rgba(226, 232, 240, 0.48)';
  c.save();
  c.translate(dw.x + 25, dw.y + dw.h / 2);
  c.rotate(-Math.PI / 2);
  c.font = 'bold 7px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('CROSS-DOCK TERMINAL', 0, 0);
  c.restore();

  // 6 Distinct Roll-Up Overhead Dock Doors (01..06)
  for (let i = 0; i < world.dockBays.length; i++) {
    const bay = world.dockBays[i];
    c.fillStyle = '#0f172a';
    c.fillRect(dw.x + dw.w - 3, bay.cy - 6, 4.5, 12);
    c.fillStyle = '#e2e8f0';
    c.fillRect(dw.x + dw.w - 5, bay.cy - 5, 3, 10);
    c.fillStyle = '#facc15';
    c.fillRect(dw.x + dw.w - 1, bay.cy - 7, 2.5, 2);
    c.fillRect(dw.x + dw.w - 1, bay.cy + 5, 2.5, 2);
    c.fillStyle = 'rgba(248, 250, 252, 0.72)';
    c.font = 'bold 4.8px sans-serif';
    c.textAlign = 'center';
    c.fillText(`0${i + 1}`, bay.cx + 28, bay.cy + 1.5);
  }

  // Executive HQ Glass Command Wing + Rooftop Helipad
  drawShadowBox(c, 150, 616, 48, 38, '#1e3a5f', '#facc15', 4);
  c.strokeStyle = '#facc15';
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(174, 635, 9, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#facc15';
  c.font = 'bold 9.5px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('H', 174, 635.5);
  drawShadowBox(c, 210, 620, 62, 32, '#e2e8f0', '#94a3b8', 3);

  // Mid-Central (BANK)
  padZone(320, 486, 108, 172, '#99a3ae', '#10b981');
  drawShadowBox(c, 330, 502, 68, 114, '#064e3b', '#10b981', 4);
  c.fillStyle = '#047857';
  roundedRect(c, 337, 512, 54, 94, 3);
  c.fill();
  c.fillStyle = '#0d9488';
  roundedRect(c, 347, 524, 34, 70, 2);
  c.fill();
  c.strokeStyle = 'rgba(167, 243, 208, 0.35)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(334, 576);
  c.lineTo(392, 520);
  c.stroke();
  c.fillStyle = '#475569';
  roundedRect(c, 405, 536, 18, 86, 2);
  c.fill();

  // Mid-East (Diesel & DEF Fuel Terminal + Fleet Wash)
  padZone(440, 486, 114, 172, '#8f99a5', '#f97316');
  c.fillStyle = '#64748b';
  roundedRect(c, 448, 496, 98, 86, 3);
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
    c.arc(tx, ty, 2.2, 0, Math.PI * 2);
    c.fill();
  };
  drawFuelTank(476, 526, 13);
  drawFuelTank(516, 526, 13);
  drawFuelTank(496, 560, 14);

  c.fillStyle = '#3f4752';
  roundedRect(c, 448, 592, 98, 58, 2);
  c.fill();
  drawShadowBox(c, 456, 600, 38, 42, '#f8fafc', '#f97316', 2);
  c.fillStyle = '#f97316';
  c.fillRect(460, 620, 30, 3);
  drawShadowBox(c, 502, 600, 36, 42, '#475569', '#38bdf8', 2);

  // ================= ROW 3: MAINTENANCE, FLEET SALES & TRAILER YARD =================
  padZone(146, 698, 134, 184, '#909aa6', '#f59e0b');
  drawShadowBox(c, 156, 708, 114, 96, '#475569', '#f59e0b', 3);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i % 2 === 0 ? '#64748b' : '#334155';
    c.fillRect(162 + i * 11.5, 714, 8, 84);
  }
  // 4 Overhead Garage Bay Doors along south edge (y=802)
  for (const bx of [170, 198, 226, 254]) {
    c.fillStyle = '#0f172a';
    c.fillRect(bx - 7, 801, 14, 4);
    c.fillStyle = '#facc15';
    c.fillRect(bx - 8.5, 802, 2, 3);
    c.fillRect(bx + 6.5, 802, 2, 3);
  }
  c.fillStyle = '#3f4752';
  roundedRect(c, 154, 818, 118, 58, 3);
  c.fill();
  drawYardApronStalls(c, world.serviceBays, 38, 16, 'rgba(245, 158, 11, 0.78)');

  padZone(320, 698, 108, 184, '#98a2ad', '#38bdf8');
  drawShadowBox(c, 328, 710, 92, 96, '#1e3a5f', '#38bdf8', 4);
  c.fillStyle = '#2d5a88';
  roundedRect(c, 336, 718, 76, 80, 2);
  c.fill();
  c.strokeStyle = 'rgba(186, 230, 253, 0.42)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(334, 766);
  c.lineTo(410, 718);
  c.stroke();
  c.fillStyle = '#475569';
  roundedRect(c, 328, 818, 92, 58, 3);
  c.fill();
  drawYardApronStalls(c, world.showroomStalls, 36, 16, 'rgba(56, 189, 248, 0.72)');

  // Drop-and-Hook Trailer Staging Yard (T-01..T-10)
  padZone(440, 698, 114, 184, '#8b95a2', '#a855f7');
  drawShadowBox(c, 448, 706, 98, 36, '#3b2d54', '#a855f7', 3);
  c.fillStyle = '#5b477e';
  roundedRect(c, 454, 712, 86, 24, 2);
  c.fill();
  c.fillStyle = '#3f4752';
  roundedRect(c, 446, 748, 102, 128, 3);
  c.fill();
  drawYardApronStalls(c, world.trailerStalls, 34, 13, 'rgba(241, 245, 249, 0.55)', { concretePad: true });

  // ================= ROW 4: DEDICATED 24-STALL PLAYER FLEET PARKING DISTRICT =================
  const fl = FLEET_LOT_RECT;
  padZone(fl.x, fl.y, fl.w, fl.h, '#374151', '#facc15');

  // Top curb & asphalt lane strips / wide maneuvering aisles
  c.fillStyle = '#2d3540';
  c.fillRect(fl.x + 2, FLEET_LOT_AISLE_Y[0] - 20, fl.w - 4, 40);
  c.fillRect(fl.x + 2, FLEET_LOT_AISLE_Y[1] - 20, fl.w - 4, 40);

  // Subtle dashed yellow aisle centerlines inside the fleet parking lot
  c.save();
  c.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  c.lineWidth = 1.2;
  c.setLineDash([7, 7]);
  for (const ay of FLEET_LOT_AISLE_Y) {
    c.beginPath();
    c.moveTo(fl.x + 12, ay);
    c.lineTo(fl.x + fl.w - 12, ay);
    c.stroke();
  }
  c.restore();

  // Drive-in curb aprons connecting the parking aisles cleanly to East & West haulways
  c.fillStyle = '#2d3540';
  c.fillRect(fl.x - 10, FLEET_LOT_AISLE_Y[0] - 12, 14, 24);
  c.fillRect(fl.x - 10, FLEET_LOT_AISLE_Y[1] - 12, 14, 24);

  // 24 Real Full-Length Heavy Truck Parking Stalls (P-01..P-24)
  drawYardApronStalls(c, world.tractorStalls, 46, 17, 'rgba(250, 204, 21, 0.72)', { label: true });

  // Protective concrete center wheel stops between Row B & Row C (back-to-back rows)
  c.fillStyle = '#94a3b8';
  c.fillRect(fl.x + 36, 1094, fl.w - 72, 2.5);

  // Small concrete light-pole islands along corners of fleet lot
  c.fillStyle = '#cbd5e1';
  for (const lx of [fl.x + 14, fl.x + fl.w - 14]) {
    for (const ly of [fl.y + 18, fl.y + fl.h - 14]) {
      c.beginPath();
      c.arc(lx, ly, 3.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(lx, ly, 1.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#cbd5e1';
    }
  }

  // Row 4 East: BID_HOUSE, DRIVER_HALL, and isolated Staff Visitor Curb
  padZone(440, 922, 114, 104, '#959fa9', '#eab308');
  drawShadowBox(c, 450, 934, 68, 80, '#57534e', '#eab308', 3);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 === 0 ? '#a8a29e' : '#44403c';
    c.fillRect(456 + i * 9.5, 942, 7, 64);
  }
  c.fillStyle = '#0f172a';
  c.fillRect(516, 952, 3, 12);
  c.fillRect(516, 982, 3, 12);
  c.fillStyle = '#3f4752';
  roundedRect(c, 522, 936, 24, 76, 2);
  c.fill();

  padZone(440, 1042, 114, 104, '#939da8', '#ec4899');
  drawShadowBox(c, 454, 1054, 86, 80, '#334155', '#ec4899', 3);
  c.fillStyle = '#475569';
  roundedRect(c, 462, 1062, 70, 64, 2);
  c.fill();
  c.fillStyle = '#38bdf8';
  c.fillRect(472, 1094, 50, 14);

  // Executive Staff Visitor Curb (small cars only, completely outside fleet truck lot)
  padZone(440, 1158, 114, 66, '#434b56', '#64748b');
  c.fillStyle = 'rgba(226, 232, 240, 0.55)';
  c.font = 'bold 5px sans-serif';
  c.textAlign = 'center';
  c.fillText('STAFF VISITOR CURB', 497, 1170);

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
