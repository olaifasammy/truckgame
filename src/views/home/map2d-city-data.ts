// Expanded Gated Logistics Company Headquarters Compound (700 x 1380 portrait world).
// The 4-lane elevated interstate highway runs OUTSIDE the east compound fence with
// dedicated inbound/outbound security gates, CAT weighbridges, 6 cross-dock loading doors,
// a 24-stall real player fleet parking district, and a 10-stall drop-and-hook trailer yard.

export const WORLD_W = 700;
export const WORLD_H = 1380;

// Elevated 4-lane Interstate Freight Highway along the EAST border (outside the compound)
export const HW_CENTER_X = 648;
export const HW_WIDTH = 56;

// Unified Private HQ Compound perimeter (no highway cutting through the yard)
export const CAMPUS_LEFT = 108;
export const CAMPUS_RIGHT = 594;
export const CAMPUS_TOP = 260;
export const CAMPUS_BOTTOM = 1268;

// Gate center Y coordinates along the East Perimeter (connecting compound to highway)
export const GATE_IN_Y = 368;
export const GATE_OUT_Y = 1148;

// Internal yard haulway centerlines inside the unified compound
export const V_HAUL_LANES = [126, 300, 574] as const;
export const H_HAUL_LANES = [282, 466, 678, 902, 1244] as const;

export const HAUL_V_WIDTH = 26;
export const HAUL_H_WIDTH = 26;

export const RING_TOP = H_HAUL_LANES[0];
export const RING_BOTTOM = H_HAUL_LANES[4];
export const RING_LEFT = V_HAUL_LANES[0];
export const RING_RIGHT = V_HAUL_LANES[2];

// Coastal peninsula boundaries (includes west Ro-Ro port & east highway embankment)
export const ISLAND_LEFT = 58;
export const ISLAND_RIGHT = 688;
export const ISLAND_TOP = 244;
export const ISLAND_BOTTOM = 1284;

// Dedicated Fleet Parking District bounds (Row 4 West/Center: P-01..P-24)
export const FLEET_LOT_RECT = { x: 146, y: 922, w: 282, h: 302 } as const;
export const FLEET_LOT_AISLE_Y = [1018, 1170] as const;

// Cross-Dock Warehouse & Loading Apron geometry (Row 2 West)
export const DOCK_WAREHOUSE_RECT = { x: 146, y: 492, w: 54, h: 120 } as const;
export const DOCK_APRON_RECT = { x: 200, y: 488, w: 84, h: 128 } as const;
export const DOCK_STOP_X = 223; // Trailer rear kisses east dock wall at x=200

export interface YardStall {
  id: string;
  cx: number;
  cy: number;
  angle: number; // radians — heading direction the truck faces when parked
  kind: 'tractor' | 'trailer' | 'dock' | 'service' | 'showroom';
}

export interface ParkedSupportVehicle {
  cx: number;
  cy: number;
  angle: number;
  color: string;
  kind: 'pickup' | 'van' | 'sedan';
}

export interface LandmarkBox {
  id: string;
  pinX: number; // pin anchor center X (world px)
  pinY: number; // pin anchor center Y (world px)
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CityWorldData {
  landmarks: Record<string, LandmarkBox>;
  landscapeShrubs: Array<{ x: number; y: number; r: number }>;
  supportVehicles: ParkedSupportVehicle[];
  tractorStalls: YardStall[];
  trailerStalls: YardStall[];
  dockBays: YardStall[];
  serviceBays: YardStall[];
  showroomStalls: YardStall[];
}

export function generateCityWorldData(): CityWorldData {
  // Interactive pins positioned squarely over each facility inside the expanded HQ compound
  const landmarks: Record<string, LandmarkBox> = {
    CITY_HALL:      { id: 'CITY_HALL',      pinX: 213, pinY: 373, x: 146, y: 302, w: 134, h: 144 },
    GOVERNMENT:     { id: 'GOVERNMENT',     pinX: 374, pinY: 373, x: 320, y: 302, w: 108, h: 144 },
    DISPATCH_HUB:   { id: 'DISPATCH_HUB',   pinX: 497, pinY: 373, x: 440, y: 302, w: 114, h: 144 },

    COMPANY_HQ:     { id: 'COMPANY_HQ',     pinX: 213, pinY: 572, x: 146, y: 486, w: 134, h: 172 },
    BANK:           { id: 'BANK',           pinX: 374, pinY: 572, x: 320, y: 486, w: 108, h: 172 },

    SPARE_PARTS:    { id: 'SPARE_PARTS',    pinX: 213, pinY: 790, x: 146, y: 698, w: 134, h: 184 },
    DEALERSHIP:     { id: 'DEALERSHIP',     pinX: 374, pinY: 790, x: 320, y: 698, w: 108, h: 184 },
    TRAILER_MARKET: { id: 'TRAILER_MARKET', pinX: 497, pinY: 790, x: 440, y: 698, w: 114, h: 184 },

    FREIGHT_PORT:   { id: 'FREIGHT_PORT',   pinX: 88,  pinY: 620, x: 64,  y: 440, w: 42,  h: 390 },
    BID_HOUSE:      { id: 'BID_HOUSE',      pinX: 497, pinY: 974, x: 440, y: 922, w: 114, h: 104 },
    DRIVER_HALL:    { id: 'DRIVER_HALL',    pinX: 497, pinY: 1094, x: 440, y: 1042, w: 114, h: 104 },
  };

  // Perimeter shrubs around Executive Annex & Driver Lounge courtyard
  const landscapeShrubs: Array<{ x: number; y: number; r: number }> = [
    { x: 154, y: 312, r: 3.1 }, { x: 154, y: 330, r: 2.9 }, { x: 154, y: 348, r: 3.1 },
    { x: 154, y: 626, r: 3.0 }, { x: 154, y: 644, r: 3.0 },
    { x: 328, y: 626, r: 2.8 }, { x: 328, y: 642, r: 2.8 },
    { x: 448, y: 1054, r: 2.9 }, { x: 448, y: 1074, r: 2.8 }, { x: 448, y: 1094, r: 2.9 },
  ];

  // Small executive/visitor cars strictly confined to office visitor curbs (NEVER in truck stalls!)
  const supportVehicles: ParkedSupportVehicle[] = [
    { cx: 266, cy: 332, angle: 0, color: '#e2e8f0', kind: 'sedan' },
    { cx: 266, cy: 350, angle: 0, color: '#1e3a8a', kind: 'pickup' },
    { cx: 266, cy: 368, angle: 0, color: '#f8fafc', kind: 'van' },
    { cx: 414, cy: 556, angle: 0, color: '#0f172a', kind: 'sedan' },
    { cx: 414, cy: 574, angle: 0, color: '#cbd5e1', kind: 'sedan' },
    { cx: 414, cy: 592, angle: 0, color: '#10b981', kind: 'van' },
    { cx: 462, cy: 1188, angle: Math.PI / 2, color: '#f8fafc', kind: 'sedan' },
    { cx: 482, cy: 1188, angle: Math.PI / 2, color: '#38bdf8', kind: 'pickup' },
    { cx: 502, cy: 1188, angle: Math.PI / 2, color: '#cbd5e1', kind: 'van' },
    { cx: 522, cy: 1188, angle: Math.PI / 2, color: '#e2e8f0', kind: 'sedan' },
  ];

  // Dedicated Player Fleet Parking District (24 full-length heavy-truck stalls: P-01..P-24)
  // 3 rows x 8 wide stalls (26px spacing x 48px deep) separated by wide 44px drive aisles!
  // Every stall fits either a bobtail tractor OR a tractor coupled with a 40ft semi-trailer.
  const tractorStalls: YardStall[] = [];
  const stallXs = [196, 222, 248, 274, 300, 326, 352, 378];
  const rowConfigs: ReadonlyArray<{ cy: number; angle: number }> = [
    { cy: 974, angle: Math.PI / 2 },   // Row A (faces south into Aisle 1)
    { cy: 1068, angle: -Math.PI / 2 }, // Row B (faces north into Aisle 1)
    { cy: 1122, angle: Math.PI / 2 },  // Row C (faces south into Aisle 2, back-to-back with Row B)
  ];
  let pIdx = 1;
  for (const row of rowConfigs) {
    for (const sx of stallXs) {
      tractorStalls.push({
        id: `P-${String(pIdx).padStart(2, '0')}`,
        cx: sx,
        cy: row.cy,
        angle: row.angle,
        kind: 'tractor',
      });
      pIdx++;
    }
  }

  // Drop-and-Hook Trailer Staging Yard (T-01..T-10 in 2 rows x 5 stalls)
  const trailerStalls: YardStall[] = [];
  const trlXs = [458, 478, 498, 518, 538];
  let tIdx = 1;
  for (const ty of [776, 840]) {
    for (const tx of trlXs) {
      trailerStalls.push({
        id: `T-${String(tIdx).padStart(2, '0')}`,
        cx: tx,
        cy: ty,
        angle: Math.PI / 2,
        kind: 'trailer',
      });
      tIdx++;
    }
  }

  // 6-Bay Cross-Dock Loading Warehouse (doors on east face of HQ Warehouse at x=200; trucks back in facing east!)
  const dockBays: YardStall[] = [
    { id: 'D-01', cx: DOCK_STOP_X, cy: 504, angle: 0, kind: 'dock' },
    { id: 'D-02', cx: DOCK_STOP_X, cy: 523, angle: 0, kind: 'dock' },
    { id: 'D-03', cx: DOCK_STOP_X, cy: 542, angle: 0, kind: 'dock' },
    { id: 'D-04', cx: DOCK_STOP_X, cy: 561, angle: 0, kind: 'dock' },
    { id: 'D-05', cx: DOCK_STOP_X, cy: 580, angle: 0, kind: 'dock' },
    { id: 'D-06', cx: DOCK_STOP_X, cy: 599, angle: 0, kind: 'dock' },
  ];

  // Maintenance Shop Service Bays (S-01..S-04)
  const serviceBays: YardStall[] = [
    { id: 'S-01', cx: 170, cy: 848, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-02', cx: 198, cy: 848, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-03', cx: 226, cy: 848, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-04', cx: 254, cy: 848, angle: -Math.PI / 2, kind: 'service' },
  ];

  // Dealership New Tractor Showcase Stalls (N-01..N-03)
  const showroomStalls: YardStall[] = [
    { id: 'N-01', cx: 344, cy: 848, angle: -Math.PI / 2, kind: 'showroom' },
    { id: 'N-02', cx: 374, cy: 848, angle: -Math.PI / 2, kind: 'showroom' },
    { id: 'N-03', cx: 404, cy: 848, angle: -Math.PI / 2, kind: 'showroom' },
  ];

  return {
    landmarks,
    landscapeShrubs,
    supportVehicles,
    tractorStalls,
    trailerStalls,
    dockBays,
    serviceBays,
    showroomStalls,
  };
}
