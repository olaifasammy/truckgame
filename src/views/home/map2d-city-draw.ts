import {
  AVE_H_WIDTH,
  AVE_V_WIDTH,
  CityWorldData,
  H_AVENUES,
  HW_CENTER_X,
  HW_WIDTH,
  ISLAND_BOTTOM,
  ISLAND_LEFT,
  ISLAND_RIGHT,
  ISLAND_TOP,
  ParkedCarSpec,
  RING_BOTTOM,
  RING_LEFT,
  RING_RIGHT,
  RING_TOP,
  V_AVENUES,
  WORLD_H,
  WORLD_W,
} from './map2d-city-data';

function roundedRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function drawOceanAndJetties(c: CanvasRenderingContext2D) {
  const grad = c.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, '#19546f');
  grad.addColorStop(0.35, '#1d5e7a');
  grad.addColorStop(0.7, '#1a5671');
  grad.addColorStop(1, '#123e54');
  c.fillStyle = grad;
  c.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle horizontal wave streaks (matches screenshot ocean texture)
  c.strokeStyle = 'rgba(176, 224, 245, 0.12)';
  c.lineWidth = 2;
  const streaks: ReadonlyArray<[number, number, number]> = [
    [18, 92, 62], [350, 128, 70], [440, 185, 58], [26, 242, 48],
    [18, 1020, 68], [395, 1045, 76], [110, 1085, 62], [445, 1095, 52],
  ];
  for (const [sx, sy, len] of streaks) {
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + len, sy);
    c.stroke();
  }

  // Angled breakwater jetties on west harbor mouth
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
  drawJetty(64, 306, 12, 355);
  drawJetty(64, 956, 12, 882);
}

function drawIslandBase(c: CanvasRenderingContext2D) {
  // Island drop shadow in water
  c.save();
  roundedRect(c, ISLAND_LEFT + 4, ISLAND_TOP + 6, ISLAND_RIGHT - ISLAND_LEFT, ISLAND_BOTTOM - ISLAND_TOP, 22);
  c.fillStyle = 'rgba(6, 20, 32, 0.35)';
  c.fill();
  c.restore();

  // Outer stepped concrete peninsula with west harbor basin notch
  c.save();
  c.beginPath();
  c.moveTo(ISLAND_LEFT + 18, ISLAND_TOP);
  c.lineTo(ISLAND_RIGHT - 22, ISLAND_TOP);
  c.quadraticCurveTo(ISLAND_RIGHT, ISLAND_TOP, ISLAND_RIGHT, ISLAND_TOP + 22);
  c.lineTo(ISLAND_RIGHT, ISLAND_BOTTOM - 22);
  c.quadraticCurveTo(ISLAND_RIGHT, ISLAND_BOTTOM, ISLAND_RIGHT - 22, ISLAND_BOTTOM);
  c.lineTo(ISLAND_LEFT + 18, ISLAND_BOTTOM);
  c.quadraticCurveTo(ISLAND_LEFT, ISLAND_BOTTOM, ISLAND_LEFT, ISLAND_BOTTOM - 18);
  c.lineTo(ISLAND_LEFT, 888);
  c.lineTo(80, 864);
  c.lineTo(80, 412);
  c.lineTo(ISLAND_LEFT, 392);
  c.lineTo(ISLAND_LEFT, ISLAND_TOP + 18);
  c.quadraticCurveTo(ISLAND_LEFT, ISLAND_TOP, ISLAND_LEFT + 18, ISLAND_TOP);
  c.closePath();

  const concrete = c.createLinearGradient(ISLAND_LEFT, ISLAND_TOP, ISLAND_RIGHT, ISLAND_BOTTOM);
  concrete.addColorStop(0, '#cfd6dc');
  concrete.addColorStop(0.5, '#c4cbd2');
  concrete.addColorStop(1, '#b8c0c8');
  c.fillStyle = concrete;
  c.fill();

  c.strokeStyle = '#9aa4ae';
  c.lineWidth = 3;
  c.stroke();

  c.restore();

  // Two lush rounded green corner parks at NW & SW quay corners
  const drawCornerPark = (x: number, y: number, w: number, h: number, flip: boolean) => {
    c.save();
    roundedRect(c, x, y, w, h, 8);
    c.fillStyle = '#77ac5c';
    c.fill();
    c.strokeStyle = '#5c8f43';
    c.lineWidth = 1.5;
    c.stroke();
    // Diagonal white walking path
    c.strokeStyle = '#e5e9ed';
    c.lineWidth = 3;
    c.beginPath();
    if (flip) {
      c.moveTo(x + 6, y + h - 8);
      c.lineTo(x + w - 8, y + 10);
    } else {
      c.moveTo(x + 6, y + h - 8);
      c.lineTo(x + w - 6, y + 12);
    }
    c.stroke();
    c.restore();
  };
  drawCornerPark(63, 314, 42, 74, false);
  drawCornerPark(63, 886, 42, 72, true);
}

function drawPortQuayDetails(c: CanvasRenderingContext2D) {
  c.save();
  // Dark concrete dockside edge
  c.fillStyle = '#7b858f';
  c.fillRect(76, 404, 14, 464);

  // Upper port corrugated dark warehouse beside container ship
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

  // Quay ISO container stacks beside container ship (matching screenshot colors)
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

  // 3 circular silver dockside silos beside tanker ship (lower west quay)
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
    c.fillStyle = '#475569';
    c.beginPath();
    c.arc(sx, sy, 2.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawRoads(c: CanvasRenderingContext2D) {
  c.save();

  // Horizontal & Vertical concrete sidewalks
  c.fillStyle = '#d3d8de';
  for (const hy of H_AVENUES) {
    c.fillRect(RING_LEFT - AVE_V_WIDTH / 2 - 4, hy - AVE_H_WIDTH / 2 - 4, RING_RIGHT - RING_LEFT + AVE_V_WIDTH + 8, AVE_H_WIDTH + 8);
  }
  for (const vx of V_AVENUES) {
    c.fillRect(vx - AVE_V_WIDTH / 2 - 4, RING_TOP - AVE_H_WIDTH / 2 - 4, AVE_V_WIDTH + 8, RING_BOTTOM - RING_TOP + AVE_H_WIDTH + 8);
  }

  // Asphalt roadbeds
  c.fillStyle = '#3e4249';
  for (const hy of H_AVENUES) {
    c.fillRect(RING_LEFT - AVE_V_WIDTH / 2, hy - AVE_H_WIDTH / 2, RING_RIGHT - RING_LEFT + AVE_V_WIDTH, AVE_H_WIDTH);
  }
  for (const vx of V_AVENUES) {
    c.fillRect(vx - AVE_V_WIDTH / 2, RING_TOP - AVE_H_WIDTH / 2, AVE_V_WIDTH, RING_BOTTOM - RING_TOP + AVE_H_WIDTH);
  }

  // Dashed white lane centerlines
  c.strokeStyle = 'rgba(241, 245, 249, 0.78)';
  c.lineWidth = 1.4;
  c.setLineDash([7, 7]);
  for (const hy of H_AVENUES) {
    c.beginPath();
    c.moveTo(RING_LEFT + 14, hy);
    c.lineTo(RING_RIGHT - 14, hy);
    c.stroke();
  }
  for (const vx of V_AVENUES) {
    c.beginPath();
    c.moveTo(vx, RING_TOP + 14);
    c.lineTo(vx, RING_BOTTOM - 14);
    c.stroke();
  }
  c.setLineDash([]);

  // Crisp white zebra crosswalks at every intersection
  c.fillStyle = 'rgba(248, 250, 252, 0.85)';
  for (const vx of V_AVENUES) {
    for (const hy of H_AVENUES) {
      for (let s = -8; s <= 8; s += 4) {
        c.fillRect(vx + s - 1, hy - AVE_H_WIDTH / 2 - 5, 2, 4);
        c.fillRect(vx + s - 1, hy + AVE_H_WIDTH / 2 + 1, 2, 4);
        c.fillRect(vx - AVE_V_WIDTH / 2 - 5, hy + s - 1, 4, 2);
        c.fillRect(vx + AVE_V_WIDTH / 2 + 1, hy + s - 1, 4, 2);
      }
    }
  }

  // Tiny white directional lane arrows along major avenues
  c.fillStyle = 'rgba(248,250,252,0.68)';
  const drawArrow = (x: number, y: number, dir: 'U' | 'D' | 'L' | 'R') => {
    c.save();
    c.translate(x, y);
    const a = dir === 'U' ? -Math.PI / 2 : dir === 'D' ? Math.PI / 2 : dir === 'L' ? Math.PI : 0;
    c.rotate(a);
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
  for (const vy of [390, 566, 758, 906]) {
    drawArrow(V_AVENUES[0] - 5, vy, 'U');
    drawArrow(V_AVENUES[0] + 5, vy + 18, 'D');
    drawArrow(V_AVENUES[1] - 5, vy, 'U');
    drawArrow(V_AVENUES[1] + 5, vy + 18, 'D');
    drawArrow(V_AVENUES[2] - 5, vy, 'U');
    drawArrow(V_AVENUES[2] + 5, vy + 18, 'D');
  }
  c.restore();
}

function drawElevatedHighway(c: CanvasRenderingContext2D) {
  const x = HW_CENTER_X - HW_WIDTH / 2;
  c.save();

  // Drop shadow over water & cross-avenues
  c.fillStyle = 'rgba(6, 18, 28, 0.34)';
  c.fillRect(x + 6, 0, HW_WIDTH, WORLD_H);

  // Outer concrete bridge deck barriers
  c.fillStyle = '#dce2e8';
  c.fillRect(x - 3, 0, HW_WIDTH + 6, WORLD_H);
  c.fillStyle = '#8b95a0';
  c.fillRect(x - 1, 0, 2, WORLD_H);
  c.fillRect(x + HW_WIDTH - 1, 0, 2, WORLD_H);

  // Dark 4-lane asphalt carriageway
  c.fillStyle = '#3b3f46';
  c.fillRect(x, 0, HW_WIDTH, WORLD_H);

  // Concrete overpass expansion joints across horizontal avenues
  for (const hy of H_AVENUES) {
    c.fillStyle = 'rgba(220, 226, 232, 0.25)';
    c.fillRect(x - 3, hy - 14, HW_WIDTH + 6, 2);
    c.fillRect(x - 3, hy + 12, HW_WIDTH + 6, 2);
  }
  // Subtle structural bridge joints over water
  for (const by of [95, 195, 1020, 1090]) {
    c.fillStyle = 'rgba(148, 163, 184, 0.35)';
    c.fillRect(x - 3, by, HW_WIDTH + 6, 2);
  }

  // White dashed lane dividers (2 NB + 2 SB lanes)
  c.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  c.lineWidth = 1.6;
  c.setLineDash([10, 9]);
  c.beginPath();
  c.moveTo(x + HW_WIDTH * 0.25, 0);
  c.lineTo(x + HW_WIDTH * 0.25, WORLD_H);
  c.moveTo(x + HW_WIDTH * 0.75, 0);
  c.lineTo(x + HW_WIDTH * 0.75, WORLD_H);
  c.stroke();
  c.setLineDash([]);

  // Center golden median barrier + spine
  c.fillStyle = '#eab308';
  c.fillRect(HW_CENTER_X - 2.6, 0, 5.2, WORLD_H);
  c.fillStyle = '#64748b';
  c.fillRect(HW_CENTER_X - 0.8, 0, 1.6, WORLD_H);
  c.restore();
}

function drawParkingStrip(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vertical: boolean,
  step: number
) {
  c.save();
  c.fillStyle = '#636c76';
  roundedRect(c, x, y, w, h, 3);
  c.fill();
  c.strokeStyle = 'rgba(241, 245, 249, 0.42)';
  c.lineWidth = 0.8;
  if (vertical) {
    for (let sy = y + step; sy < y + h - 3; sy += step) {
      c.beginPath();
      c.moveTo(x + 2, sy);
      c.lineTo(x + w - 2, sy);
      c.stroke();
    }
  } else {
    for (let sx = x + step; sx < x + w - 3; sx += step) {
      c.beginPath();
      c.moveTo(sx, y + 2);
      c.lineTo(sx, y + h - 2);
      c.stroke();
    }
  }
  c.restore();
}

function drawParkedCar(c: CanvasRenderingContext2D, car: ParkedCarSpec) {
  c.save();
  c.translate(car.cx, car.cy);
  c.rotate(car.angle);
  const len = car.isTruck ? 24 : 11;
  const wid = car.isTruck ? 7 : 5.4;
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.fillRect(-len / 2 + 1, -wid / 2 + 1.2, len, wid);
  c.fillStyle = car.color;
  roundedRect(c, -len / 2, -wid / 2, len, wid, 1.4);
  c.fill();
  if (!car.isTruck) {
    c.fillStyle = '#1e293b';
    c.fillRect(-len * 0.12, -wid * 0.34, len * 0.32, wid * 0.68);
  } else {
    c.fillStyle = '#e5e7eb';
    c.fillRect(-len / 2, -wid / 2, len * 0.72, wid);
    c.fillStyle = '#f59e0b';
    c.fillRect(len * 0.25, -wid * 0.45, len * 0.24, wid * 0.9);
  }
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
  c.fillStyle = 'rgba(15, 23, 42, 0.26)';
  roundedRect(c, x + 3, y + 4, w, h, radius);
  c.fill();
  c.fillStyle = fill;
  roundedRect(c, x, y, w, h, radius);
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1.6;
    c.stroke();
  }
  c.restore();
}

function drawCityBlocks(c: CanvasRenderingContext2D) {
  // Block inner surfaces
  const blockBg = (x: number, y: number, w: number, h: number, col = '#b2bac2', stroke?: string) => {
    roundedRect(c, x, y, w, h, 7);
    c.fillStyle = col;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1.6;
      c.stroke();
    }
  };

  // ================= ROW 1 =================
  // Col 1: Town Hall Civic Park (Lush green lawn + silver dome + blue fountain + parking strip)
  blockBg(140, 328, 90, 126, '#76ab5b', '#5e9145');
  drawShadowBox(c, 150, 344, 48, 86, '#adb6bf', '#85909b', 5);
  // Inner rotunda dome roof
  c.fillStyle = '#9aa4ae';
  roundedRect(c, 156, 354, 36, 66, 3);
  c.fill();
  const domeG = c.createRadialGradient(170, 384, 2, 174, 388, 13);
  domeG.addColorStop(0, '#ffffff');
  domeG.addColorStop(0.6, '#d8e0e8');
  domeG.addColorStop(1, '#8c96a0');
  c.fillStyle = domeG;
  c.beginPath();
  c.arc(174, 388, 11, 0, Math.PI * 2);
  c.fill();
  // Blue fountain pond bottom-right
  c.fillStyle = '#d1d5db';
  c.beginPath();
  c.arc(204, 434, 7.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#38bdf8';
  c.beginPath();
  c.arc(204, 434, 5.5, 0, Math.PI * 2);
  c.fill();
  // East parking strip
  drawParkingStrip(c, 211, 350, 18, 98, true, 16);

  // Col 2: Gov. Transport Dept (Dark slate tower + yellow H helipad + green strip + parking)
  blockBg(308, 328, 74, 126, '#b8c0c8', '#98a2ac');
  drawShadowBox(c, 314, 342, 42, 98, '#555d6d', '#3b4252', 5);
  c.fillStyle = '#687182';
  roundedRect(c, 320, 350, 30, 82, 3);
  c.fill();
  // Yellow Helipad H
  c.strokeStyle = '#facc15';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(335, 392, 9.5, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#facc15';
  c.font = 'bold 11px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('H', 335, 392.5);
  // Green hedge strip + parking
  c.fillStyle = '#6ca354';
  roundedRect(c, 359, 412, 8, 34, 3);
  c.fill();
  drawParkingStrip(c, 366, 342, 14, 102, true, 17);

  // Col 3: NE Dispatch / Office Block
  blockBg(416, 328, 66, 126, '#b8c0c8', '#98a2ac');
  drawShadowBox(c, 424, 340, 48, 56, '#5c6672', '#475569', 4);
  c.fillStyle = '#737d89';
  roundedRect(c, 430, 347, 36, 42, 2);
  c.fill();
  // Bottom parking bays
  drawParkingStrip(c, 422, 405, 52, 38, false, 26);

  // ================= ROW 2 =================
  // Col 1: Company HQ Compound (Bright Gold perimeter!)
  blockBg(140, 488, 90, 162, '#aab3bc', '#facc15');
  // Dual top grey warehouses
  drawShadowBox(c, 148, 502, 46, 32, '#64707c', '#475569', 3);
  drawShadowBox(c, 148, 540, 46, 26, '#64707c', '#475569', 3);
  c.fillStyle = '#8b959e';
  for (let i = 0; i < 4; i++) c.fillRect(152 + i * 10, 506, 6, 24);
  // Lower-left executive blue glass wing
  drawShadowBox(c, 148, 578, 38, 60, '#2a4d69', '#38bdf8', 4);
  c.fillStyle = '#3d698c';
  roundedRect(c, 154, 586, 26, 44, 2);
  c.fill();
  // White square logistics shed bottom-right
  drawShadowBox(c, 192, 604, 30, 34, '#f1f5f9', '#cbd5e1', 3);
  // Staging pad & green hedge
  c.fillStyle = '#78b062';
  c.fillRect(223, 594, 5, 42);
  drawParkingStrip(c, 196, 536, 26, 52, false, 13);

  // Col 2: Metro Bank (Glowing emerald stepped glass tower + parking strip)
  blockBg(308, 488, 74, 162, '#b4bcc4', '#10b981');
  drawShadowBox(c, 314, 514, 44, 96, '#065f46', '#10b981', 5);
  c.fillStyle = '#047857';
  roundedRect(c, 321, 523, 30, 78, 4);
  c.fill();
  c.fillStyle = '#0d9488';
  roundedRect(c, 328, 532, 16, 60, 2);
  c.fill();
  // Diagonal glass reflection
  c.strokeStyle = 'rgba(167, 243, 208, 0.35)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(318, 565);
  c.lineTo(352, 526);
  c.stroke();
  // White courtyard block + green garden + parking
  drawShadowBox(c, 312, 616, 28, 26, '#f1f5f9', '#cbd5e1', 3);
  c.fillStyle = '#6ba353';
  roundedRect(c, 344, 618, 16, 24, 3);
  c.fill();
  drawParkingStrip(c, 365, 538, 15, 102, true, 18);

  // Col 3: Diesel Fuel Terminal & Fleet Garage (3 silver tanks + orange trim)
  blockBg(416, 488, 66, 162, '#b4bcc4', '#94a3b8');
  const drawTank = (tx: number, ty: number, r: number) => {
    c.fillStyle = 'rgba(15, 23, 42, 0.24)';
    c.beginPath();
    c.arc(tx + 2.5, ty + 3, r, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(tx - r * 0.3, ty - r * 0.3, 1.5, tx, ty, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#cbd5e1');
    g.addColorStop(1, '#7c8794');
    c.fillStyle = g;
    c.beginPath();
    c.arc(tx, ty, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#64748b';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#334155';
    c.beginPath();
    c.arc(tx, ty, 2.2, 0, Math.PI * 2);
    c.fill();
  };
  drawTank(435, 550, 12.5);
  drawTank(463, 550, 12.5);
  drawTank(444, 580, 12.5);
  // Orange-trimmed corrugated shed + white canopy
  drawShadowBox(c, 422, 602, 22, 36, '#64748b', '#f97316', 3);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = '#94a3b8';
    c.fillRect(425 + i * 6, 606, 3.5, 28);
  }
  drawShadowBox(c, 450, 602, 24, 36, '#f8fafc', '#f97316', 3);

  // ================= ROW 3 =================
  // Col 1: Spare Parts & Service (Corrugated repair hall + orange containers + parking)
  blockBg(140, 686, 90, 152, '#b4bcc4', '#94a3b8');
  drawShadowBox(c, 148, 704, 52, 82, '#64707d', '#f59e0b', 4);
  // Ribbed sawtooth roof stripes
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 === 0 ? '#7d8895' : '#586472';
    c.fillRect(152 + i * 7.5, 709, 6, 72);
  }
  // 2 bright orange parts containers along east edge
  c.fillStyle = '#f97316';
  roundedRect(c, 206, 718, 16, 26, 2);
  c.fill();
  roundedRect(c, 206, 750, 16, 26, 2);
  c.fill();
  // Bottom parking lot
  drawParkingStrip(c, 178, 796, 48, 36, false, 12);

  // Col 2: Truck Dealership (Blue glass showroom + east strip + front display row)
  blockBg(308, 686, 74, 152, '#b8c0c8', '#94a3b8');
  drawShadowBox(c, 314, 704, 42, 86, '#1e3a5f', '#38bdf8', 5);
  c.fillStyle = '#336699';
  roundedRect(c, 320, 712, 30, 70, 3);
  c.fill();
  c.strokeStyle = 'rgba(186,230,253,0.38)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(318, 748);
  c.lineTo(352, 714);
  c.stroke();
  drawParkingStrip(c, 364, 738, 14, 58, true, 16);
  // Bottom display lot strip
  c.fillStyle = '#cbd5e1';
  roundedRect(c, 308, 804, 70, 28, 3);
  c.fill();

  // Col 3: Trailer Market (Purple-trimmed office + 3 parked trailers)
  blockBg(416, 686, 66, 152, '#b4bcc4', '#94a3b8');
  drawShadowBox(c, 422, 698, 52, 56, '#4c3f6e', '#a855f7', 4);
  c.fillStyle = '#68598a';
  roundedRect(c, 428, 706, 40, 40, 2);
  c.fill();
  drawParkingStrip(c, 420, 780, 58, 48, false, 19);

  // ================= ROW 4 =================
  // Col 1: South West Waterfront Industrial
  blockBg(140, 874, 90, 72, '#b4bcc4', '#94a3b8');
  drawShadowBox(c, 148, 886, 30, 48, '#6b7580', '#475569', 3);
  c.fillStyle = '#75aa5c';
  roundedRect(c, 181, 886, 9, 48, 2);
  c.fill();
  drawShadowBox(c, 194, 886, 30, 48, '#4f5d6b', '#334155', 3);
  c.fillStyle = '#38bdf8';
  c.fillRect(204, 916, 10, 10);

  // Col 2: Freight Bid House (Gold-trimmed hall + lot)
  blockBg(308, 874, 74, 72, '#b8c0c8', '#94a3b8');
  drawShadowBox(c, 314, 884, 38, 52, '#78716c', '#eab308', 4);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 === 0 ? '#a8a29e' : '#57534e';
    c.fillRect(318 + i * 8, 890, 6, 40);
  }
  drawParkingStrip(c, 355, 886, 22, 42, true, 14);

  // Col 3: Driver Hall (Modern dark slate building + skylight + green border)
  blockBg(416, 874, 66, 72, '#b4bcc4', '#94a3b8');
  c.fillStyle = '#75aa5c';
  roundedRect(c, 420, 882, 58, 56, 4);
  c.fill();
  drawShadowBox(c, 425, 886, 48, 48, '#4b5563', '#334155', 4);
  c.fillStyle = '#64748b';
  roundedRect(c, 431, 892, 36, 36, 2);
  c.fill();
  c.fillStyle = '#38bdf8';
  c.fillRect(450, 914, 10, 9);
}

function drawBoulevardTrees(c: CanvasRenderingContext2D, world: CityWorldData) {
  for (const t of world.trees) {
    c.fillStyle = 'rgba(15, 23, 42, 0.25)';
    c.beginPath();
    c.arc(t.x + 1, t.y + 1.5, t.r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3d8b40';
    c.beginPath();
    c.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#66b963';
    c.beginPath();
    c.arc(t.x - t.r * 0.28, t.y - t.r * 0.28, t.r * 0.55, 0, Math.PI * 2);
    c.fill();
  }
}

export function renderStaticCityCanvas(world: CityWorldData): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = WORLD_W;
  off.height = WORLD_H;
  const c = off.getContext('2d');
  if (!c) return off;

  drawOceanAndJetties(c);
  drawIslandBase(c);
  drawPortQuayDetails(c);
  drawRoads(c);
  drawCityBlocks(c);

  for (const car of world.parkedCars) {
    drawParkedCar(c, car);
  }

  drawElevatedHighway(c);
  drawBoulevardTrees(c, world);

  return off;
}
