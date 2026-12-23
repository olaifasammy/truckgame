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
  FUEL_TANKS,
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
import { drawPublicCityStreets, drawSurroundingCityDistricts } from './map2d-surrounding-city';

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
  const shelf = c.createRadialGradient(cx, cy, 180, cx, cy, 780);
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
  drawJetty(ISLAND_LEFT, 286, 14, 336);
  drawJetty(ISLAND_LEFT, 1244, 14, 1170);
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
  c.fillStyle = 'rgba(15, 23, 42, 0.34)';
  c.beginPath();
  c.arc(x + r * 0.35, y + r * 0.42, r * 1.02, 0, Math.PI * 2);
  c.fill();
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
  const glow = c.createRadialGradient(x, y, 1, x, y, 16);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
  glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x, y, 16, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#e2e8f0';
  c.beginPath();
  c.arc(x, y, 1.7, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawTerminalIslandBase(
  c: CanvasRenderingContext2D,
  asphaltPat: CanvasPattern | string
) {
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
  c.lineTo(88, 1086);
  c.lineTo(88, 404);
  c.lineTo(ISLAND_LEFT, 384);
  c.lineTo(ISLAND_LEFT, ISLAND_TOP + 16);
  c.quadraticCurveTo(ISLAND_LEFT, ISLAND_TOP, ISLAND_LEFT + 16, ISLAND_TOP);
  c.closePath();

  // Base urban peninsula asphalt & concrete deck
  const baseGrad = c.createLinearGradient(ISLAND_LEFT, ISLAND_TOP, ISLAND_RIGHT, ISLAND_BOTTOM);
  baseGrad.addColorStop(0, '#909aa5');
  baseGrad.addColorStop(0.5, '#86909c');
  baseGrad.addColorStop(1, '#7c8794');
  c.fillStyle = baseGrad;
  c.fill();

  c.fillStyle = createNoisePattern(c, 138, 147, 158, 16, 96);
  c.globalAlpha = 0.28;
  c.fill();
  c.globalAlpha = 1;

  c.strokeStyle = '#64748b';
  c.lineWidth = 3.5;
  c.stroke();

  c.clip();

  // Green coastal buffer along outer peninsula margins & highway sound-berm outside the fence
  const grassPat = createNoisePattern(c, 80, 110, 72, 22, 64);
  c.fillStyle = grassPat;
  c.fillRect(ISLAND_LEFT, ISLAND_TOP, ISLAND_RIGHT - ISLAND_LEFT, 26);
  c.fillRect(ISLAND_LEFT, ISLAND_BOTTOM - 22, ISLAND_RIGHT - ISLAND_LEFT, 22);
  c.fillRect(ISLAND_RIGHT - 20, ISLAND_TOP, 20, ISLAND_BOTTOM - ISLAND_TOP);
  c.fillRect(CAMPUS_RIGHT + 2, CAMPUS_TOP - 10, HW_CENTER_X - HW_WIDTH / 2 - CAMPUS_RIGHT - 4, CAMPUS_BOTTOM - CAMPUS_TOP + 20);

  // Unified Private Reinforced Concrete Slab inside the HQ Compound (122..602, 266..1236)
  const yardGrad = c.createLinearGradient(CAMPUS_LEFT, CAMPUS_TOP, CAMPUS_RIGHT, CAMPUS_BOTTOM);
  yardGrad.addColorStop(0, '#b6bfc8');
  yardGrad.addColorStop(0.5, '#acb6c0');
  yardGrad.addColorStop(1, '#a2acb7');
  c.fillStyle = yardGrad;
  c.fillRect(CAMPUS_LEFT, CAMPUS_TOP, CAMPUS_RIGHT - CAMPUS_LEFT, CAMPUS_BOTTOM - CAMPUS_TOP);

  c.fillStyle = createNoisePattern(c, 174, 183, 192, 16, 96);
  c.globalAlpha = 0.36;
  c.fillRect(CAMPUS_LEFT, CAMPUS_TOP, CAMPUS_RIGHT - CAMPUS_LEFT, CAMPUS_BOTTOM - CAMPUS_TOP);
  c.globalAlpha = 1;

  // Jointed Concrete Expansion Grid strictly inside the HQ Yard
  c.strokeStyle = 'rgba(51, 65, 85, 0.16)';
  c.lineWidth = 0.85;
  for (let gx = CAMPUS_LEFT; gx <= CAMPUS_RIGHT; gx += 28) {
    c.beginPath();
    c.moveTo(gx, CAMPUS_TOP);
    c.lineTo(gx, CAMPUS_BOTTOM);
    c.stroke();
  }
  for (let gy = CAMPUS_TOP; gy <= CAMPUS_BOTTOM; gy += 28) {
    c.beginPath();
    c.moveTo(CAMPUS_LEFT, gy);
    c.lineTo(CAMPUS_RIGHT, gy);
    c.stroke();
  }

  // Public City Streets & Sidewalks outside the HQ Compound
  drawPublicCityStreets(c, asphaltPat);

  c.restore();

  // Landscaped Greenbelt Berm Trees separating HQ East Fence from Interstate Highway
  for (let ty = CAMPUS_TOP + 16; ty < CAMPUS_BOTTOM - 16; ty += 56) {
    if (Math.abs(ty - GATE_IN_Y) > 30 && Math.abs(ty - GATE_OUT_Y) > 30) {
      drawTreeCluster(c, CAMPUS_RIGHT + 14, ty, 7.2 + (ty % 3));
    }
  }
  for (const tx of [145, 225, 315, 415, 515, 790, 910]) {
    drawTreeCluster(c, tx, ISLAND_TOP + 12, 6.2);
    drawTreeCluster(c, tx, ISLAND_BOTTOM - 11, 6.4);
  }

  // Harbor Breakwater Apron Pads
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
  drawPortApronPad(72, 294, 40, 78);
  drawPortApronPad(72, 1140, 40, 92);
}

function drawPortQuayDetails(c: CanvasRenderingContext2D) {
  c.save();
  c.fillStyle = '#6f7985';
  c.fillRect(84, 404, 15, 682);
  c.fillStyle = '#eab308';
  c.fillRect(84, 406, 2.5, 678);

  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(97, 418, 16, 86);
  c.fillStyle = '#334155';
  c.fillRect(94, 416, 17, 86);
  c.strokeStyle = '#475569';
  c.lineWidth = 1;
  for (let y = 421; y < 498; y += 6) {
    c.beginPath();
    c.moveTo(95, y);
    c.lineTo(110, y);
    c.stroke();
  }

  const stackCols: ReadonlyArray<string> = [
    '#0284c7', '#1d4ed8', '#eab308', '#ea580c', '#dc2626', '#059669', '#0ea5e9', '#ef4444',
  ];
  for (let r = 0; r < 15; r++) {
    c.fillStyle = stackCols[r % stackCols.length];
    c.fillRect(94, 514 + r * 14, 16, 11);
    c.strokeStyle = 'rgba(255,255,255,0.28)';
    c.lineWidth = 0.6;
    c.strokeRect(94, 514 + r * 14, 16, 11);
  }

  for (const sy of [782, 838, 894, 950]) {
    const sx = 101;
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

function drawYardTaxiwaysAndFence(c: CanvasRenderingContext2D) {
  c.save();

  // Gate Access Connectors bridging East HQ Fence across the Berm to Interstate Highway
  const hwWestEdge = HW_CENTER_X - HW_WIDTH / 2;
  const drawGateConnector = (gy: number) => {
    c.fillStyle = '#9aa4b0';
    c.fillRect(CAMPUS_RIGHT - 4, gy - 14, hwWestEdge - CAMPUS_RIGHT + 6, 28);
    c.fillStyle = '#475569';
    c.fillRect(CAMPUS_RIGHT - 2, gy - 10, hwWestEdge - CAMPUS_RIGHT + 6, 20);
    c.fillStyle = '#363b42';
    c.fillRect(hwWestEdge - 4, gy - 15, 6, 30);
    c.fillStyle = 'rgba(248, 250, 252, 0.78)';
    c.fillRect(hwWestEdge - 3, gy - 10, 2, 20);
  };
  drawGateConnector(GATE_IN_Y);
  drawGateConnector(GATE_OUT_Y);

  // Flat Painted Concrete Yard Taxiways inside the HQ Compound (NO dashed city centerlines, NO curbs, NO crosswalks)
  c.fillStyle = 'rgba(71, 85, 105, 0.34)';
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
  // Connect East Gate apron smoothly onto East Yard Taxiway
  c.fillRect(RING_RIGHT - HAUL_V_WIDTH / 2, GATE_IN_Y - 12, CAMPUS_RIGHT - RING_RIGHT + HAUL_V_WIDTH / 2, 24);
  c.fillRect(RING_RIGHT - HAUL_V_WIDTH / 2, GATE_OUT_Y - 12, CAMPUS_RIGHT - RING_RIGHT + HAUL_V_WIDTH / 2, 24);

  // Subtle rubber tire-wear darkening tracks on the concrete taxiway
  c.fillStyle = 'rgba(15, 23, 42, 0.11)';
  for (const hy of H_HAUL_LANES) {
    c.fillRect(RING_LEFT, hy - 6, RING_RIGHT - RING_LEFT, 2.5);
    c.fillRect(RING_LEFT, hy + 3.5, RING_RIGHT - RING_LEFT, 2.5);
  }
  for (const vx of V_HAUL_LANES) {
    c.fillRect(vx - 6, RING_TOP, 2.5, RING_BOTTOM - RING_TOP);
    c.fillRect(vx + 3.5, RING_TOP, 2.5, RING_BOTTOM - RING_TOP);
  }

  // Painted Yard Taxiway Outer Safety Borders (solid muted amber lines along taxiway edges)
  c.strokeStyle = 'rgba(250, 204, 21, 0.56)';
  c.lineWidth = 1.1;
  for (const hy of H_HAUL_LANES) {
    c.beginPath();
    c.moveTo(RING_LEFT - HAUL_V_WIDTH / 2, hy - HAUL_H_WIDTH / 2);
    c.lineTo(RING_RIGHT + HAUL_V_WIDTH / 2, hy - HAUL_H_WIDTH / 2);
    c.moveTo(RING_LEFT - HAUL_V_WIDTH / 2, hy + HAUL_H_WIDTH / 2);
    c.lineTo(RING_RIGHT + HAUL_V_WIDTH / 2, hy + HAUL_H_WIDTH / 2);
    c.stroke();
  }
  for (const vx of V_HAUL_LANES) {
    c.beginPath();
    c.moveTo(vx - HAUL_V_WIDTH / 2, RING_TOP);
    c.lineTo(vx - HAUL_V_WIDTH / 2, RING_BOTTOM);
    c.moveTo(vx + HAUL_V_WIDTH / 2, RING_TOP);
    c.lineTo(vx + HAUL_V_WIDTH / 2, RING_BOTTOM);
    c.stroke();
  }

  // Industrial Yard Stencils & Directional Flow Arrows
  c.fillStyle = 'rgba(250, 204, 21, 0.72)';
  c.font = 'bold 5.5px sans-serif';
  c.textAlign = 'center';
  c.fillText('10 MPH YARD', V_HAUL_LANES[1], 430);
  c.fillText('CAT SCALE', 540, GATE_IN_Y - 15);
  c.fillText('OUTBOUND', 540, GATE_OUT_Y - 15);

  c.fillStyle = 'rgba(241, 245, 249, 0.48)';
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
  for (const vy of [440, 560, 770, 1010]) {
    for (const vx of V_HAUL_LANES) {
      drawArrow(vx - 6.5, vy + 16, Math.PI / 2);
      drawArrow(vx + 6.5, vy, -Math.PI / 2);
    }
  }
  for (const hx of [214, 444]) {
    drawArrow(hx, H_HAUL_LANES[1] + 6.5, 0);
    drawArrow(hx + 22, H_HAUL_LANES[1] - 6.5, Math.PI);
    drawArrow(hx, H_HAUL_LANES[2] + 6.5, 0);
    drawArrow(hx + 22, H_HAUL_LANES[2] - 6.5, Math.PI);
  }

  // Continuous Perimeter Security Chain-Link Fence enclosing the Unified HQ Compound
  c.strokeStyle = '#334155';
  c.lineWidth = 3.0;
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
  const apronZone = (x: number, y: number, w: number, h: number, fill = 'rgba(148, 163, 184, 0.25)', stripe = 'rgba(100, 116, 139, 0.55)') => {
    roundedRect(c, x, y, w, h, 4);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = stripe;
    c.lineWidth = 1.1;
    c.stroke();
  };

  // ================= NORTH COMPOUND ZONE: YARD OPS & DISPATCH COMMAND TOWER =================
  // NW Yard Operations Annex & Container Staging Buffer
  apronZone(158, 288, 148, 90);
  drawShadowBox(c, 164, 296, 94, 52, '#334155', '#64748b', 3);
  drawHvacUnit(c, 174, 306, 12, 12);
  drawHvacUnit(c, 194, 306, 12, 12);
  drawSolarArray(c, 214, 304, 36, 34, 3, 2);
  // 20ft/40ft container yard staging rack south of yard office
  const bufCols = ['#0284c7', '#f59e0b', '#059669', '#334155'];
  for (let i = 0; i < 4; i++) {
    c.fillStyle = bufCols[i];
    c.fillRect(166 + i * 33, 358, 28, 12);
    c.strokeStyle = 'rgba(255,255,255,0.3)';
    c.lineWidth = 0.6;
    c.strokeRect(166 + i * 33, 358, 28, 12);
  }

  // Central North Helipad & Staging Buffer
  apronZone(346, 288, 56, 86, 'rgba(71, 85, 105, 0.42)', 'rgba(250, 204, 21, 0.48)');
  c.strokeStyle = '#facc15';
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(374, 331, 14, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#facc15';
  c.font = 'bold 12px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('H', 374, 332);

  // DISPATCH_HUB Command Tower & Executive Parking Wing (416, 288, 122, 122)
  apronZone(416, 288, 122, 122, 'rgba(15, 23, 42, 0.14)', '#22c55e');
  drawShadowBox(c, 424, 296, 90, 78, '#1e293b', '#22c55e', 4);
  c.fillStyle = '#334155';
  roundedRect(c, 430, 302, 78, 66, 2);
  c.fill();
  const towerG = c.createRadialGradient(468, 334, 3, 469, 335, 18);
  towerG.addColorStop(0, '#bae6fd');
  towerG.addColorStop(0.65, '#0284c7');
  towerG.addColorStop(1, '#0f172a');
  c.fillStyle = towerG;
  c.beginPath();
  c.arc(469, 335, 16, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#22c55e';
  c.lineWidth = 1.4;
  c.stroke();
  // Executive visitor parking strip along east facade (cars sit at x=526)
  c.fillStyle = '#3f4752';
  roundedRect(c, 517, 300, 18, 68, 2);
  c.fill();

  // ================= MID COMPOUND ZONE: 6-BAY CROSS-DOCK, FUEL TERMINAL & WASH =================
  // COMPANY_HQ: Cross-Dock Warehouse & Concrete Loading Apron (open directly to spine x=326)
  apronZone(154, 460, 152, 186, 'rgba(71, 85, 105, 0.16)', '#facc15');
  c.fillStyle = '#475569';
  roundedRect(c, DOCK_APRON_RECT.x, DOCK_APRON_RECT.y, DOCK_APRON_RECT.w, DOCK_APRON_RECT.h, 2);
  c.fill();
  drawYardApronStalls(c, world.dockBays, 38, 15, 'rgba(250, 204, 21, 0.72)', { concretePad: true });

  const dw = DOCK_WAREHOUSE_RECT;
  drawShadowBox(c, dw.x, dw.y, dw.w, dw.h, '#4b5563', '#cbd5e1', 3);
  c.fillStyle = '#64748b';
  for (let i = 0; i < 4; i++) {
    c.fillRect(dw.x + 4 + i * 12, dw.y + 5, 9, dw.h - 10);
  }
  drawSolarArray(c, dw.x + 6, dw.y + 8, 44, 28, 3, 2);
  drawHvacUnit(c, dw.x + 11, dw.y + 42, 12, 12);
  drawHvacUnit(c, dw.x + 31, dw.y + 42, 12, 12);
  drawSolarArray(c, dw.x + 6, dw.y + 84, 44, 28, 3, 2);

  c.fillStyle = 'rgba(226, 232, 240, 0.48)';
  c.save();
  c.translate(dw.x + 28, dw.y + dw.h / 2);
  c.rotate(-Math.PI / 2);
  c.font = 'bold 7px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('CROSS-DOCK TERMINAL', 0, 0);
  c.restore();

  // 6 Overhead Dock Doors (01..06) along east warehouse wall (x = 216)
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

  // Dock Dispatch Office Annex south of Cross-Dock
  drawShadowBox(c, 162, 612, 108, 28, '#334155', '#94a3b8', 3);

  // Diesel & DEF Fuel Terminal + Fleet Wash Tunnel (East Mid Compound)
  apronZone(358, 476, 178, 152, 'rgba(71, 85, 105, 0.22)', '#f97316');
  c.fillStyle = '#64748b';
  roundedRect(c, 368, 486, 98, 76, 3);
  c.fill();
  c.strokeStyle = '#f97316';
  c.lineWidth = 1.2;
  c.stroke();
  for (const tk of FUEL_TANKS) {
    c.fillStyle = 'rgba(15, 23, 42, 0.25)';
    c.beginPath();
    c.arc(tk.x + 2, tk.y + 2.5, tk.r, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(tk.x - tk.r * 0.3, tk.y - tk.r * 0.3, 1.5, tk.x, tk.y, tk.r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#cbd5e1');
    g.addColorStop(1, '#64748b');
    c.fillStyle = g;
    c.beginPath();
    c.arc(tk.x, tk.y, tk.r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#475569';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#f97316';
    c.beginPath();
    c.arc(tk.x, tk.y, 2.2, 0, Math.PI * 2);
    c.fill();
  }
  // Fueling Canopy & Fleet Wash Bay
  drawShadowBox(c, 368, 572, 72, 38, '#f8fafc', '#f97316', 2);
  c.fillStyle = '#f97316';
  c.fillRect(374, 589, 60, 3);
  drawShadowBox(c, 452, 572, 74, 38, '#475569', '#38bdf8', 2);
  c.fillStyle = '#0ea5e9';
  c.fillRect(464, 588, 50, 4);

  // ================= SOUTH-MID COMPOUND: MAINTENANCE GARAGE & TRAILER STAGING YARD =================
  // Heavy Fleet Maintenance Garage (S-01..S-04)
  apronZone(158, 694, 146, 178, 'rgba(71, 85, 105, 0.2)', '#f59e0b');
  drawShadowBox(c, 164, 702, 136, 90, '#475569', '#f59e0b', 3);
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 === 0 ? '#64748b' : '#334155';
    c.fillRect(172 + i * 12.2, 708, 9, 78);
  }
  // 4 Overhead Service Bay Doors at y = 791 matching S-01..S-04 cx = [180, 210, 240, 270]
  for (const bx of [180, 210, 240, 270]) {
    c.fillStyle = '#0f172a';
    c.fillRect(bx - 7, 789, 14, 4);
    c.fillStyle = '#facc15';
    c.fillRect(bx - 8.5, 790, 2, 3);
    c.fillRect(bx + 6.5, 790, 2, 3);
  }
  c.fillStyle = '#3f4752';
  roundedRect(c, 160, 806, 140, 60, 3);
  c.fill();
  drawYardApronStalls(c, world.serviceBays, 38, 16, 'rgba(245, 158, 11, 0.78)');

  // Drop-and-Hook Trailer Staging Yard (T-01..T-10)
  apronZone(358, 694, 178, 178, 'rgba(71, 85, 105, 0.2)', '#a855f7');
  drawShadowBox(c, 364, 702, 166, 34, '#3b2d54', '#a855f7', 3);
  c.fillStyle = '#5b477e';
  roundedRect(c, 372, 708, 150, 22, 2);
  c.fill();
  c.fillStyle = '#3f4752';
  roundedRect(c, 362, 742, 170, 120, 3);
  c.fill();
  drawYardApronStalls(c, world.trailerStalls, 34, 13, 'rgba(241, 245, 249, 0.55)', { concretePad: true });

  // ================= SOUTH COMPOUND: DEDICATED 24-STALL PLAYER FLEET LOT & EV SPUR =================
  const fl = FLEET_LOT_RECT;
  apronZone(fl.x, fl.y, fl.w, fl.h, '#374151', '#facc15');

  // Wide Heavy-Duty Maneuvering Aisles inside Fleet Lot (y = 1006, 1146)
  c.fillStyle = '#2d3540';
  c.fillRect(fl.x + 2, FLEET_LOT_AISLE_Y[0] - 18, fl.w - 4, 36);
  c.fillRect(fl.x + 2, FLEET_LOT_AISLE_Y[1] - 18, fl.w - 4, 36);

  // Subtle dashed aisle guide lines inside parking court
  c.save();
  c.strokeStyle = 'rgba(250, 204, 21, 0.40)';
  c.lineWidth = 1.1;
  c.setLineDash([7, 7]);
  for (const ay of FLEET_LOT_AISLE_Y) {
    c.beginPath();
    c.moveTo(fl.x + 12, ay);
    c.lineTo(fl.x + fl.w - 12, ay);
    c.stroke();
  }
  c.restore();

  // Drive-in curb aprons connecting the fleet lot to West & East Yard Taxiways
  c.fillStyle = '#2d3540';
  c.fillRect(fl.x - 10, FLEET_LOT_AISLE_Y[0] - 12, 14, 24);
  c.fillRect(fl.x - 10, FLEET_LOT_AISLE_Y[1] - 12, 14, 24);
  c.fillRect(fl.x + fl.w - 4, FLEET_LOT_AISLE_Y[0] - 12, 18, 24);
  c.fillRect(fl.x + fl.w - 4, FLEET_LOT_AISLE_Y[1] - 12, 18, 24);

  // 24 Real Full-Length Heavy Truck Parking Stalls (P-01..P-24)
  drawYardApronStalls(c, world.tractorStalls, 46, 17, 'rgba(250, 204, 21, 0.72)', { label: true });

  // Concrete wheel stops separating back-to-back Row B (cy=1052) and Row C (cy=1102)
  c.fillStyle = '#94a3b8';
  c.fillRect(fl.x + 30, 1076, 290, 2.5);

  // East-Edge EV Megawatt Fast-Charging Spur inside Fleet Lot
  c.fillStyle = 'rgba(14, 165, 233, 0.14)';
  roundedRect(c, 488, 944, 40, 224, 3);
  c.fill();
  c.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  c.lineWidth = 1;
  c.stroke();
  for (const cy of [968, 1044, 1110, 1152]) {
    c.fillStyle = '#0f172a';
    c.fillRect(496, cy - 5, 10, 10);
    c.fillStyle = '#38bdf8';
    c.fillRect(498, cy - 2, 6, 4);
  }
  c.fillStyle = 'rgba(125, 211, 252, 0.72)';
  c.font = 'bold 4.8px sans-serif';
  c.textAlign = 'center';
  c.fillText('EV MW', 508, 954);

  // High-mast light-pole islands along corners of fleet lot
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

  // Yard Light Poles along Compound Taxiways & Cross-Dock
  for (const lx of [140, 326, 566]) {
    for (const ly of [280, 464, 680, 900, 1180]) {
      drawYardLightPole(c, lx, ly);
    }
  }

  // Courtyard Landscaping Shrubs (HQ Command Wing + Exterior City Plazas)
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

  const asphaltPat = createNoisePattern(c, 50, 55, 63, 18, 96);

  drawBreakwaterJetties(c);
  drawTerminalIslandBase(c, asphaltPat);
  drawPortQuayDetails(c);
  drawYardTaxiwaysAndFence(c);
  drawSurroundingCityDistricts(c, world);
  drawHqCompoundFacilities(c, world);

  for (const v of world.supportVehicles) {
    drawSupportVehicle(c, v);
  }

  return off;
}
