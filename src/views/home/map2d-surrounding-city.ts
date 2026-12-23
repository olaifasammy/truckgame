// Renders the surrounding Industrial Port City outside the fenced HQ compound:
// - Public urban boulevards, sidewalks, and pedestrian crosswalks
// - Relocated civic & commercial landmarks (Gov. Transport Dept, Account Office, Bid House,
//   Truck Dealership, Trailer Market, Driver Hall, Spare Parts Market)
// - Surrounding port-city context blocks (Cold Storage & Customs Terminal, Port Authority Tower,
//   Intermodal Rail-Truck Transload Depot, Coastal Commercial Hotel & Offices)
// - City highway overpass bridge decks spanning the 4-lane East Freight Arterial

import {
  CITY_AVE_NORTH_Y,
  CITY_AVE_SOUTH_Y,
  CITY_FRONTAGE_X,
  CITY_OUTER_BLVD_X,
  CITY_SIDE_STREET_YS,
  CityWorldData,
  HW_CENTER_X,
  HW_WIDTH,
  ISLAND_LEFT,
  ISLAND_RIGHT,
  ISLAND_TOP,
  ISLAND_BOTTOM,
  YardStall,
} from './map2d-city-data';

function roundedRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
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
  c.fillStyle = 'rgba(15, 23, 42, 0.30)';
  roundedRect(c, x + 3, y + 4, w, h, radius);
  c.fill();
  c.fillStyle = fill;
  roundedRect(c, x, y, w, h, radius);
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1.3;
    c.stroke();
  }
  c.restore();
}

function drawRoofHvac(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.save();
  c.fillStyle = 'rgba(15, 23, 42, 0.25)';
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

function drawSolarPanelGrid(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cols: number, rows: number) {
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
    }
  }
  c.restore();
}

function drawCityTree(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save();
  c.fillStyle = 'rgba(15, 23, 42, 0.32)';
  c.beginPath();
  c.arc(x + r * 0.35, y + r * 0.4, r, 0, Math.PI * 2);
  c.fill();
  const g = c.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.15, x, y, r);
  g.addColorStop(0, '#5a8f49');
  g.addColorStop(0.65, '#3b6b33');
  g.addColorStop(1, '#234521');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawCityShowroomStalls(c: CanvasRenderingContext2D, stalls: ReadonlyArray<YardStall>) {
  c.save();
  for (const st of stalls) {
    c.save();
    c.translate(st.cx, st.cy);
    c.rotate(st.angle);
    c.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-18, -8);
    c.lineTo(18, -8);
    c.lineTo(18, 8);
    c.lineTo(-18, 8);
    c.stroke();
    c.restore();
  }
  c.restore();
}

export function drawPublicCityStreets(c: CanvasRenderingContext2D, asphaltPat: CanvasPattern | string) {
  c.save();
  const northX1 = ISLAND_LEFT + 34;
  const eastX2 = ISLAND_RIGHT - 16;

  // Paved Sidewalk Curbs along public city roads (distinct urban curbs outside the private compound)
  c.fillStyle = '#aeb6bf';
  // North Port Blvd & South Harbor Ave
  c.fillRect(northX1, CITY_AVE_NORTH_Y - 16, eastX2 - northX1, 32);
  c.fillRect(northX1, CITY_AVE_SOUTH_Y - 16, eastX2 - northX1, 32);
  // East Commercial Frontage Road & Outer Coastal Blvd
  c.fillRect(CITY_FRONTAGE_X - 15, ISLAND_TOP + 18, 30, ISLAND_BOTTOM - ISLAND_TOP - 36);
  c.fillRect(CITY_OUTER_BLVD_X - 14, ISLAND_TOP + 18, 28, ISLAND_BOTTOM - ISLAND_TOP - 36);
  // East-West Side Streets between Frontage Rd & Outer Blvd
  for (const sy of CITY_SIDE_STREET_YS) {
    c.fillRect(CITY_FRONTAGE_X - 12, sy - 13, CITY_OUTER_BLVD_X - CITY_FRONTAGE_X + 24, 26);
  }

  // Urban Asphalt Roadbeds
  c.fillStyle = asphaltPat;
  c.fillRect(northX1, CITY_AVE_NORTH_Y - 12, eastX2 - northX1, 24);
  c.fillRect(northX1, CITY_AVE_SOUTH_Y - 12, eastX2 - northX1, 24);
  c.fillRect(CITY_FRONTAGE_X - 11, ISLAND_TOP + 22, 22, ISLAND_BOTTOM - ISLAND_TOP - 44);
  c.fillRect(CITY_OUTER_BLVD_X - 10, ISLAND_TOP + 22, 20, ISLAND_BOTTOM - ISLAND_TOP - 44);
  for (const sy of CITY_SIDE_STREET_YS) {
    c.fillRect(CITY_FRONTAGE_X - 10, sy - 9.5, CITY_OUTER_BLVD_X - CITY_FRONTAGE_X + 20, 19);
  }

  // Public Street Dashed Yellow Centerlines (outside compound only!)
  c.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  c.lineWidth = 1.1;
  c.setLineDash([7, 6]);
  for (const ay of [CITY_AVE_NORTH_Y, CITY_AVE_SOUTH_Y]) {
    c.beginPath();
    c.moveTo(northX1 + 10, ay);
    c.lineTo(HW_CENTER_X - HW_WIDTH / 2 - 4, ay);
    c.moveTo(HW_CENTER_X + HW_WIDTH / 2 + 4, ay);
    c.lineTo(eastX2 - 10, ay);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(CITY_FRONTAGE_X, ISLAND_TOP + 28);
  c.lineTo(CITY_FRONTAGE_X, ISLAND_BOTTOM - 28);
  c.moveTo(CITY_OUTER_BLVD_X, ISLAND_TOP + 28);
  c.lineTo(CITY_OUTER_BLVD_X, ISLAND_BOTTOM - 28);
  c.stroke();
  for (const sy of CITY_SIDE_STREET_YS) {
    c.beginPath();
    c.moveTo(CITY_FRONTAGE_X + 14, sy);
    c.lineTo(CITY_OUTER_BLVD_X - 14, sy);
    c.stroke();
  }
  c.setLineDash([]);

  // Pedestrian Zebra Crosswalks at Public Urban Intersections
  c.fillStyle = 'rgba(248, 250, 252, 0.68)';
  for (const cy of [CITY_AVE_NORTH_Y, ...CITY_SIDE_STREET_YS, CITY_AVE_SOUTH_Y]) {
    for (let s = -8; s <= 8; s += 4) {
      c.fillRect(CITY_FRONTAGE_X + 13, cy + s - 1, 5, 2);
      c.fillRect(CITY_FRONTAGE_X - 18, cy + s - 1, 5, 2);
    }
  }
  for (const cx of [336, 608]) {
    for (const cy of [CITY_AVE_NORTH_Y, CITY_AVE_SOUTH_Y]) {
      for (let s = -8; s <= 8; s += 4) {
        c.fillRect(cx, cy + s - 1, 5, 2);
      }
    }
  }

  // Urban Avenue Boulevard Street Trees
  for (const ty of [110, 175, 315, 405, 535, 615, 745, 845, 965, 1055, 1175, 1365, 1435]) {
    drawCityTree(c, CITY_FRONTAGE_X + 18, ty, 5.2);
    drawCityTree(c, CITY_OUTER_BLVD_X - 16, ty, 5.2);
  }
  for (const tx of [180, 270, 410, 510, 800, 910]) {
    drawCityTree(c, tx, CITY_AVE_NORTH_Y - 19, 5.2);
    drawCityTree(c, tx, CITY_AVE_SOUTH_Y + 19, 5.2);
  }

  c.restore();
}

export function drawCityOverpassBridges(c: CanvasRenderingContext2D) {
  c.save();
  const hwLeft = HW_CENTER_X - HW_WIDTH / 2 - 6;
  const deckW = HW_WIDTH + 12;

  for (const ay of [CITY_AVE_NORTH_Y, CITY_AVE_SOUTH_Y]) {
    // Bridge shadow falling onto the 4-lane highway below
    c.fillStyle = 'rgba(15, 23, 42, 0.42)';
    c.fillRect(hwLeft + 2, ay + 12, deckW - 4, 8);

    // Concrete bridge parapets & deck
    c.fillStyle = '#cbd5e1';
    c.fillRect(hwLeft, ay - 15, deckW, 30);
    c.fillStyle = '#363b42';
    c.fillRect(hwLeft, ay - 12, deckW, 24);

    // Bridge guardrails
    c.fillStyle = '#94a3b8';
    c.fillRect(hwLeft, ay - 15, deckW, 2.5);
    c.fillRect(hwLeft, ay + 12.5, deckW, 2.5);

    // Bridge centerline
    c.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    c.lineWidth = 1.2;
    c.setLineDash([6, 5]);
    c.beginPath();
    c.moveTo(hwLeft + 2, ay);
    c.lineTo(hwLeft + deckW - 2, ay);
    c.stroke();
    c.setLineDash([]);
  }
  c.restore();
}

export function drawSurroundingCityDistricts(c: CanvasRenderingContext2D, world: CityWorldData) {
  const cityLot = (x: number, y: number, w: number, h: number, bg = '#8893a0', border = '#64748b') => {
    roundedRect(c, x, y, w, h, 5);
    c.fillStyle = bg;
    c.fill();
    c.strokeStyle = border;
    c.lineWidth = 1.2;
    c.stroke();
  };

  // ================= NORTH PORT CIVIC & LOGISTICS DISTRICT (y: 66..198) =================
  // 1. Gov. Transport Dept (Interactive landmark: GOVERNMENT)
  cityLot(132, 66, 196, 132, '#8b95a2', '#8b5cf6');
  drawShadowBox(c, 146, 76, 126, 96, '#334155', '#8b5cf6', 4);
  c.fillStyle = '#475569';
  roundedRect(c, 156, 86, 106, 76, 2);
  c.fill();
  c.fillStyle = '#64748b';
  roundedRect(c, 174, 100, 70, 48, 2);
  c.fill();
  c.fillStyle = '#a855f7';
  c.fillRect(184, 106, 50, 4);
  // DOT inspection apron lane
  c.fillStyle = '#3f4752';
  roundedRect(c, 280, 78, 36, 108, 2);
  c.fill();
  c.fillStyle = '#facc15';
  c.fillRect(284, 84, 28, 2);

  // 2. Harbor Customs & Bonded Cold-Storage Terminal (Port City Context Block)
  cityLot(348, 66, 248, 132, '#838e9b', '#64748b');
  drawShadowBox(c, 358, 76, 168, 108, '#cbd5e1', '#94a3b8', 3);
  c.fillStyle = '#e2e8f0';
  for (let i = 0; i < 6; i++) {
    c.fillRect(366 + i * 26, 84, 20, 92);
  }
  drawRoofHvac(c, 378, 96, 16, 16);
  drawRoofHvac(c, 412, 96, 16, 16);
  drawRoofHvac(c, 446, 96, 16, 16);
  drawSolarPanelGrid(c, 372, 132, 136, 38, 6, 2);
  // Neighboring truck loading apron
  c.fillStyle = '#3f4752';
  roundedRect(c, 534, 78, 52, 106, 2);
  c.fill();
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 === 0 ? '#f8fafc' : '#cbd5e1';
    c.fillRect(542, 86 + i * 24, 34, 13);
  }

  // 3. Port Authority Mid-Rise & Maritime Logistics Tower (North-East Skyline)
  cityLot(750, 66, 214, 132, '#8893a0', '#64748b');
  drawShadowBox(c, 760, 76, 116, 106, '#1e293b', '#475569', 4);
  c.fillStyle = '#334155';
  roundedRect(c, 770, 86, 96, 86, 3);
  c.fill();
  c.fillStyle = '#0f172a';
  roundedRect(c, 784, 102, 68, 54, 2);
  c.fill();
  drawRoofHvac(c, 800, 112, 14, 14);
  drawRoofHvac(c, 822, 112, 14, 14);
  // Landscaped civic corner plaza
  c.fillStyle = '#4f7a49';
  roundedRect(c, 886, 78, 68, 106, 4);
  c.fill();
  c.fillStyle = '#cbd5e1';
  roundedRect(c, 898, 96, 44, 70, 3);
  c.fill();

  // ================= EAST COMMERCIAL FRONTAGE DISTRICT (x: 750..964) =================
  // 4. Account Office Tower (Interactive landmark: BANK)
  cityLot(750, 268, 214, 162, '#8c96a3', '#10b981');
  drawShadowBox(c, 762, 280, 136, 134, '#064e3b', '#10b981', 4);
  c.fillStyle = '#047857';
  roundedRect(c, 772, 290, 116, 114, 3);
  c.fill();
  c.fillStyle = '#0d9488';
  roundedRect(c, 786, 306, 88, 82, 2);
  c.fill();
  c.strokeStyle = 'rgba(167, 243, 208, 0.36)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(772, 372);
  c.lineTo(882, 294);
  c.stroke();
  c.fillStyle = '#3f4752';
  roundedRect(c, 908, 284, 46, 126, 2);
  c.fill();

  // 5. Freight Bid House (Interactive landmark: BID_HOUSE)
  cityLot(750, 482, 214, 166, '#8c96a3', '#eab308');
  drawShadowBox(c, 762, 494, 138, 138, '#57534e', '#eab308', 4);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 === 0 ? '#a8a29e' : '#44403c';
    c.fillRect(772 + i * 15, 504, 11, 118);
  }
  c.fillStyle = '#1e293b';
  c.beginPath();
  c.arc(831, 563, 22, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#facc15';
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = '#3f4752';
  roundedRect(c, 910, 500, 44, 128, 2);
  c.fill();

  // 6. Truck Dealership (Interactive landmark: DEALERSHIP + N-01..N-03 Showroom Stalls)
  cityLot(750, 700, 214, 174, '#929ca8', '#38bdf8');
  drawShadowBox(c, 762, 710, 140, 96, '#1e3a5f', '#38bdf8', 4);
  c.fillStyle = '#2d5a88';
  roundedRect(c, 772, 720, 120, 76, 2);
  c.fill();
  c.strokeStyle = 'rgba(186, 230, 253, 0.45)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(768, 778);
  c.lineTo(886, 718);
  c.stroke();
  c.fillStyle = '#3f4752';
  roundedRect(c, 762, 814, 190, 52, 3);
  c.fill();
  drawCityShowroomStalls(c, world.showroomStalls);
  // Service/prep annex building on east side of dealer lot
  drawShadowBox(c, 912, 710, 42, 96, '#475569', '#64748b', 3);

  // 7. Trailer Market (Interactive landmark: TRAILER_MARKET)
  cityLot(750, 926, 214, 158, '#8a94a1', '#a855f7');
  drawShadowBox(c, 762, 936, 140, 48, '#3b2d54', '#a855f7', 3);
  c.fillStyle = '#5b477e';
  roundedRect(c, 772, 944, 120, 32, 2);
  c.fill();
  c.fillStyle = '#3f4752';
  roundedRect(c, 762, 992, 190, 82, 3);
  c.fill();
  // Display new commercial trailers parked neatly on the sales lot
  const marketTrailers = ['#f8fafc', '#cbd5e1', '#0284c7', '#f59e0b'];
  for (let i = 0; i < 4; i++) {
    c.fillStyle = marketTrailers[i];
    c.fillRect(780 + i * 38, 1004, 14, 46);
    c.strokeStyle = '#334155';
    c.lineWidth = 0.8;
    c.strokeRect(780 + i * 38, 1004, 14, 46);
  }

  // 8. Driver Hall & CDL Academy (Interactive landmark: DRIVER_HALL)
  cityLot(750, 1126, 214, 130, '#8d97a4', '#ec4899');
  drawShadowBox(c, 762, 1136, 148, 86, '#334155', '#ec4899', 3);
  c.fillStyle = '#475569';
  roundedRect(c, 772, 1146, 128, 66, 2);
  c.fill();
  c.fillStyle = '#38bdf8';
  c.fillRect(786, 1166, 94, 16);
  c.fillStyle = '#3f4752';
  roundedRect(c, 762, 1226, 190, 24, 2);
  c.fill();

  // ================= SOUTH PORT COMMERCE & TRANSIT DISTRICT (y: 1316..1458) =================
  // 9. Spare Parts Market (Interactive landmark: SPARE_PARTS)
  cityLot(132, 1316, 224, 142, '#8b95a2', '#f59e0b');
  drawShadowBox(c, 144, 1326, 198, 110, '#475569', '#f59e0b', 3);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 === 0 ? '#64748b' : '#334155';
    c.fillRect(152 + i * 23, 1334, 17, 94);
  }
  drawRoofHvac(c, 176, 1352, 14, 14);
  drawRoofHvac(c, 220, 1352, 14, 14);
  drawSolarPanelGrid(c, 260, 1344, 68, 34, 4, 2);

  // 10. Intermodal Rail-Truck Transload Warehouse (Surrounding City Context Block)
  cityLot(376, 1316, 220, 142, '#86909d', '#64748b');
  drawShadowBox(c, 386, 1326, 196, 110, '#334155', '#94a3b8', 3);
  c.fillStyle = '#475569';
  for (let i = 0; i < 5; i++) {
    c.fillRect(394 + i * 36, 1334, 28, 94);
  }
  drawSolarPanelGrid(c, 404, 1346, 84, 34, 4, 2);
  // Rail spur lines along south perimeter edge
  c.strokeStyle = '#64748b';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(384, 1448);
  c.lineTo(590, 1448);
  c.stroke();

  // 11. Coastal Commercial Office & Maritime Hotel (South-East Urban Block)
  cityLot(750, 1316, 214, 142, '#8b95a2', '#64748b');
  drawShadowBox(c, 762, 1326, 154, 114, '#1e293b', '#64748b', 4);
  c.fillStyle = '#334155';
  roundedRect(c, 772, 1336, 134, 94, 3);
  c.fill();
  // L-wing courtyard & rooftop skylight
  c.fillStyle = '#0ea5e9';
  roundedRect(c, 858, 1396, 36, 22, 2);
  c.fill();
  drawRoofHvac(c, 786, 1352, 16, 16);
  drawRoofHvac(c, 816, 1352, 16, 16);
  c.fillStyle = '#3f4752';
  roundedRect(c, 924, 1336, 32, 98, 2);
  c.fill();
}
