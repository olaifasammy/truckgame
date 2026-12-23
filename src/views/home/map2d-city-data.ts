// Unified Private Freight Compound + Surrounding Industrial Port City (1040 x 1520 world).
// Inside the fenced HQ perimeter: continuous jointed concrete logistics apron, painted yard taxiways,
// 6 cross-dock doors, diesel/DEF fuel terminal, 4 maintenance bays, 10 trailer stalls, and 24 fleet stalls.
// Outside the perimeter fence: 4-lane elevated interstate highway, urban frontage avenues, civic/commercial
// districts (Gov. Transport Dept, Bank, Bid House, Dealership, Trailer Market, Driver Hall, Spare Parts),
// and surrounding port-city warehouses, cold-storage terminals, and mid-rise offices.

export const WORLD_W = 1040;
export const WORLD_H = 1520;

// Elevated 4-lane Interstate Freight Highway separating the Port/HQ Zone from East City Blocks
export const HW_CENTER_X = 660;
export const HW_WIDTH = 56;

// Unified Private Fenced HQ Freight Compound Perimeter
export const CAMPUS_LEFT = 122;
export const CAMPUS_RIGHT = 602;
export const CAMPUS_TOP = 266;
export const CAMPUS_BOTTOM = 1236;

// Security Gate / Weighbridge Y coordinates along the East Compound Fence
export const GATE_IN_Y = 390;
export const GATE_OUT_Y = 1130;

// Painted Concrete Yard Taxiway Spines inside the Unified HQ Compound (not city streets)
export const V_HAUL_LANES = [140, 326, 566] as const;
export const H_HAUL_LANES = [390, 668, 890, 1204] as const;

export const HAUL_V_WIDTH = 24;
export const HAUL_H_WIDTH = 24;

export const RING_TOP = H_HAUL_LANES[0];
export const RING_BOTTOM = H_HAUL_LANES[3];
export const RING_LEFT = V_HAUL_LANES[0];
export const RING_RIGHT = V_HAUL_LANES[2];

// Coastal Port-City Peninsula Boundaries
export const ISLAND_LEFT = 72;
export const ISLAND_RIGHT = 1016;
export const ISLAND_TOP = 32;
export const ISLAND_BOTTOM = 1488;

// Surrounding Public City Avenues (Outside HQ Fence)
export const CITY_AVE_NORTH_Y = 226;
export const CITY_AVE_SOUTH_Y = 1280;
export const CITY_FRONTAGE_X = 720;
export const CITY_OUTER_BLVD_X = 986;
export const CITY_SIDE_STREET_YS = [456, 674, 900, 1106] as const;

// Dedicated 24-Stall Player Fleet Parking District inside HQ Compound (P-01..P-24)
export const FLEET_LOT_RECT = { x: 158, y: 916, w: 380, h: 274 } as const;
export const FLEET_LOT_AISLE_Y = [1006, 1146] as const;

// Cross-Dock Warehouse & Loading Apron inside HQ Compound
export const DOCK_WAREHOUSE_RECT = { x: 158, y: 470, w: 58, h: 132 } as const;
export const DOCK_APRON_RECT = { x: 216, y: 464, w: 84, h: 144 } as const;
export const DOCK_STOP_X = 239; // Trailer rear aligns cleanly against east dock wall (x = 216)

// Diesel & DEF Fuel Bunker Tanks (single source of truth for static draw, gauge rings & shadows)
export const FUEL_TANKS: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: 396, y: 508, r: 13 },
  { x: 438, y: 508, r: 13 },
  { x: 417, y: 544, r: 14 },
];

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
  pinX: number;
  pinY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  isExternalCity?: boolean;
}

export interface ShadowCasterBox {
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
}

export interface NightLampSpot {
  x: number;
  y: number;
  r: number;
  warm: boolean;
}

export interface WindowGlowStrip {
  x: number;
  y: number;
  w: number;
  h: number;
  cool?: boolean;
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
  shadowCasters: ShadowCasterBox[];
  nightLamps: NightLampSpot[];
  windowStrips: WindowGlowStrip[];
}

export function generateCityWorldData(): CityWorldData {
  // Interactive pins separated cleanly:
  // - Inside Fenced Compound & Harbor: DISPATCH_HUB, COMPANY_HQ, FREIGHT_PORT
  // - Outside in Surrounding Industrial Port City: GOVERNMENT, BANK, BID_HOUSE, DEALERSHIP, TRAILER_MARKET, DRIVER_HALL, SPARE_PARTS
  const landmarks: Record<string, LandmarkBox> = {
    // Internal HQ Compound & Port
    DISPATCH_HUB:   { id: 'DISPATCH_HUB',   pinX: 477, pinY: 349, x: 416, y: 288, w: 122, h: 122 },
    COMPANY_HQ:     { id: 'COMPANY_HQ',     pinX: 187, pinY: 536, x: 158, y: 470, w: 148, h: 162 },
    FREIGHT_PORT:   { id: 'FREIGHT_PORT',   pinX: 90,  pinY: 620, x: 68,  y: 440, w: 42,  h: 390 },

    // Relocated External Civic & Commercial City Blocks
    GOVERNMENT:     { id: 'GOVERNMENT',     pinX: 230, pinY: 132, x: 132, y: 66,   w: 196, h: 132, isExternalCity: true },
    BANK:           { id: 'BANK',           pinX: 857, pinY: 349, x: 750, y: 268,  w: 214, h: 162, isExternalCity: true },
    BID_HOUSE:      { id: 'BID_HOUSE',      pinX: 857, pinY: 565, x: 750, y: 482,  w: 214, h: 166, isExternalCity: true },
    DEALERSHIP:     { id: 'DEALERSHIP',     pinX: 857, pinY: 787, x: 750, y: 700,  w: 214, h: 174, isExternalCity: true },
    TRAILER_MARKET: { id: 'TRAILER_MARKET', pinX: 857, pinY: 1005, x: 750, y: 926, w: 214, h: 158, isExternalCity: true },
    DRIVER_HALL:    { id: 'DRIVER_HALL',    pinX: 857, pinY: 1191, x: 750, y: 1126, w: 214, h: 130, isExternalCity: true },
    SPARE_PARTS:    { id: 'SPARE_PARTS',    pinX: 244, pinY: 1387, x: 132, y: 1316, w: 224, h: 142, isExternalCity: true },
  };

  // Courtyard shrubs at HQ Executive Wing and exterior civic/commercial setbacks
  const landscapeShrubs: Array<{ x: number; y: number; r: number }> = [
    // Inside HQ Command Plaza
    { x: 424, y: 300, r: 3.0 }, { x: 424, y: 318, r: 2.8 }, { x: 424, y: 336, r: 3.0 },
    // North Gov Plaza & Customs
    { x: 144, y: 184, r: 3.2 }, { x: 164, y: 184, r: 3.0 }, { x: 298, y: 184, r: 3.1 },
    // East Commercial City Plazas
    { x: 760, y: 280, r: 3.0 }, { x: 760, y: 300, r: 3.0 },
    { x: 760, y: 500, r: 2.9 }, { x: 760, y: 520, r: 2.9 },
    { x: 760, y: 1142, r: 3.0 }, { x: 760, y: 1162, r: 2.9 },
    { x: 760, y: 1334, r: 3.2 }, { x: 760, y: 1356, r: 3.0 },
  ];

  // Executive & visitor passenger cars at HQ Command curb and external city lots (never inside truck stalls)
  const supportVehicles: ParkedSupportVehicle[] = [
    // HQ Command executive curb
    { cx: 526, cy: 314, angle: 0, color: '#e2e8f0', kind: 'sedan' },
    { cx: 526, cy: 332, angle: 0, color: '#1e3a8a', kind: 'pickup' },
    { cx: 526, cy: 350, angle: 0, color: '#f8fafc', kind: 'van' },
    // Gov. Transport Dept public lot
    { cx: 292, cy: 96, angle: 0, color: '#f8fafc', kind: 'sedan' },
    { cx: 292, cy: 114, angle: 0, color: '#334155', kind: 'sedan' },
    { cx: 292, cy: 132, angle: 0, color: '#0284c7', kind: 'van' },
    // Account Office customer parking
    { cx: 938, cy: 304, angle: 0, color: '#0f172a', kind: 'sedan' },
    { cx: 938, cy: 322, angle: 0, color: '#cbd5e1', kind: 'sedan' },
    { cx: 938, cy: 340, angle: 0, color: '#10b981', kind: 'pickup' },
    // Driver Hall commuter curb
    { cx: 800, cy: 1236, angle: Math.PI / 2, color: '#f8fafc', kind: 'sedan' },
    { cx: 822, cy: 1236, angle: Math.PI / 2, color: '#38bdf8', kind: 'pickup' },
    { cx: 844, cy: 1236, angle: Math.PI / 2, color: '#cbd5e1', kind: 'van' },
    { cx: 866, cy: 1236, angle: Math.PI / 2, color: '#e2e8f0', kind: 'sedan' },
    // South Waterfront Hotel curb
    { cx: 938, cy: 1356, angle: 0, color: '#f1f5f9', kind: 'sedan' },
    { cx: 938, cy: 1376, angle: 0, color: '#475569', kind: 'sedan' },
  ];

  // Dedicated Player Fleet Parking District (24 full-length heavy-truck stalls: P-01..P-24)
  // 3 rows x 8 stalls separated by 36px horizontally and wide 44px drive aisles
  const tractorStalls: YardStall[] = [];
  const stallXs = [206, 242, 278, 314, 350, 386, 422, 458];
  const rowConfigs: ReadonlyArray<{ cy: number; angle: number }> = [
    { cy: 964, angle: Math.PI / 2 },   // Row A (faces south into Aisle 1)
    { cy: 1052, angle: -Math.PI / 2 }, // Row B (faces north into Aisle 1)
    { cy: 1102, angle: Math.PI / 2 },  // Row C (faces south into Aisle 2)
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

  // Drop-and-Hook Trailer Staging Yard inside HQ Compound (T-01..T-10)
  const trailerStalls: YardStall[] = [];
  const trlXs = [378, 412, 446, 480, 514];
  let tIdx = 1;
  for (const ty of [766, 830]) {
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

  // 6-Bay Cross-Dock Loading Doors (east wall of HQ Warehouse at x = 216)
  const dockBays: YardStall[] = [
    { id: 'D-01', cx: DOCK_STOP_X, cy: 486, angle: 0, kind: 'dock' },
    { id: 'D-02', cx: DOCK_STOP_X, cy: 505, angle: 0, kind: 'dock' },
    { id: 'D-03', cx: DOCK_STOP_X, cy: 524, angle: 0, kind: 'dock' },
    { id: 'D-04', cx: DOCK_STOP_X, cy: 543, angle: 0, kind: 'dock' },
    { id: 'D-05', cx: DOCK_STOP_X, cy: 562, angle: 0, kind: 'dock' },
    { id: 'D-06', cx: DOCK_STOP_X, cy: 581, angle: 0, kind: 'dock' },
  ];

  // Maintenance Garage Service Bays inside HQ Compound (S-01..S-04)
  const serviceBays: YardStall[] = [
    { id: 'S-01', cx: 180, cy: 842, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-02', cx: 210, cy: 842, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-03', cx: 240, cy: 842, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-04', cx: 270, cy: 842, angle: -Math.PI / 2, kind: 'service' },
  ];

  // External Dealership Display Stalls (N-01..N-03) relocated onto East Commercial Strip
  const showroomStalls: YardStall[] = [
    { id: 'N-01', cx: 786, cy: 844, angle: -Math.PI / 2, kind: 'showroom' },
    { id: 'N-02', cx: 818, cy: 844, angle: -Math.PI / 2, kind: 'showroom' },
    { id: 'N-03', cx: 850, cy: 844, angle: -Math.PI / 2, kind: 'showroom' },
  ];

  // Unified Shadow Casters (Internal HQ structures + Relocated Landmarks + Surrounding Port City blocks)
  const shadowCasters: ShadowCasterBox[] = [
    // Inside HQ Compound
    { x: 164, y: 296, w: 94, h: 52, height: 9 },    // NW Yard Ops Office
    { x: 424, y: 296, w: 90, h: 78, height: 17 },   // NexHaul HQ Command Tower
    { x: DOCK_WAREHOUSE_RECT.x, y: DOCK_WAREHOUSE_RECT.y, w: DOCK_WAREHOUSE_RECT.w, h: DOCK_WAREHOUSE_RECT.h, height: 12 }, // Cross-Dock Warehouse
    { x: 368, y: 572, w: 72, h: 38, height: 8 },    // Fueling Canopy
    { x: 452, y: 572, w: 74, h: 38, height: 8 },    // Fleet Wash Bay
    { x: 164, y: 702, w: 136, h: 90, height: 11 },  // Maintenance Garage
    { x: 364, y: 702, w: 166, h: 34, height: 8 },   // Trailer Control Office
    // North Port District
    { x: 146, y: 76, w: 126, h: 96, height: 14 },   // Gov. Transport Dept
    { x: 358, y: 76, w: 168, h: 108, height: 13 },  // Harbor Customs & Cold-Storage Terminal
    { x: 760, y: 76, w: 116, h: 106, height: 19 },  // Port Authority Mid-Rise Tower
    // East Commercial & Civic Frontage Blocks
    { x: 762, y: 280, w: 136, h: 134, height: 18 }, // Account Office Tower
    { x: 762, y: 494, w: 138, h: 138, height: 13 }, // Freight Bid House
    { x: 762, y: 710, w: 140, h: 96, height: 12 },  // Truck Dealership Showroom
    { x: 762, y: 936, w: 140, h: 48, height: 10 },  // Trailer Market Sales Hall
    { x: 762, y: 1136, w: 148, h: 86, height: 11 }, // Driver Hall & CDL Center
    // South Industrial & Maritime Blocks
    { x: 144, y: 1326, w: 198, h: 110, height: 12 }, // Spare Parts Warehouse
    { x: 386, y: 1326, w: 196, h: 110, height: 12 }, // Intermodal Rail-Truck Transload Depot
    { x: 762, y: 1326, w: 154, h: 114, height: 16 }, // Coastal Commercial Hotel & Offices
  ];

  // Practical Night Illumination (HQ Yard Floodlights + External City Streetlights & Plazas)
  const nightLamps: NightLampSpot[] = [
    // HQ Fleet Lot High-Mast Floodlights
    { x: FLEET_LOT_RECT.x + 14, y: FLEET_LOT_RECT.y + 18, r: 115, warm: true },
    { x: FLEET_LOT_RECT.x + FLEET_LOT_RECT.w - 14, y: FLEET_LOT_RECT.y + 18, r: 115, warm: true },
    { x: FLEET_LOT_RECT.x + 14, y: FLEET_LOT_RECT.y + FLEET_LOT_RECT.h - 14, r: 115, warm: true },
    { x: FLEET_LOT_RECT.x + FLEET_LOT_RECT.w - 14, y: FLEET_LOT_RECT.y + FLEET_LOT_RECT.h - 14, r: 115, warm: true },
    // Cross-Dock Apron & Fuel Island
    { x: 224, y: 492, r: 70, warm: false },
    { x: 224, y: 536, r: 70, warm: false },
    { x: 224, y: 580, r: 70, warm: false },
    { x: 404, y: 590, r: 70, warm: false },
    { x: 417, y: 526, r: 62, warm: true },
    // Maintenance & Trailer Yard
    { x: 196, y: 806, r: 58, warm: true },
    { x: 256, y: 806, r: 58, warm: true },
    { x: 446, y: 798, r: 82, warm: false },
    // HQ Command & East Gates
    { x: 470, y: 392, r: 64, warm: true },
    { x: 594, y: GATE_IN_Y, r: 58, warm: true },
    { x: 594, y: GATE_OUT_Y, r: 58, warm: true },
    // Harbor Cranes
    { x: 86, y: 548, r: 64, warm: true },
    { x: 86, y: 640, r: 64, warm: true },
    { x: 86, y: 730, r: 58, warm: true },
    // External City Streetlamps & Plazas
    { x: CITY_FRONTAGE_X, y: 140, r: 62, warm: true },
    { x: CITY_FRONTAGE_X, y: 340, r: 62, warm: true },
    { x: CITY_FRONTAGE_X, y: 560, r: 62, warm: true },
    { x: CITY_FRONTAGE_X, y: 780, r: 62, warm: false },
    { x: CITY_FRONTAGE_X, y: 1000, r: 62, warm: true },
    { x: CITY_FRONTAGE_X, y: 1200, r: 62, warm: true },
    { x: CITY_FRONTAGE_X, y: 1380, r: 62, warm: true },
    { x: 230, y: CITY_AVE_NORTH_Y, r: 64, warm: true },
    { x: 460, y: CITY_AVE_NORTH_Y, r: 64, warm: true },
    { x: 860, y: CITY_AVE_NORTH_Y, r: 64, warm: true },
    { x: 230, y: CITY_AVE_SOUTH_Y, r: 64, warm: true },
    { x: 460, y: CITY_AVE_SOUTH_Y, r: 64, warm: true },
    { x: 860, y: CITY_AVE_SOUTH_Y, r: 64, warm: true },
    { x: 830, y: 350, r: 68, warm: false },
    { x: 830, y: 790, r: 74, warm: false },
  ];

  // Illuminated Windows across HQ Command and Surrounding City Buildings
  const windowStrips: WindowGlowStrip[] = [
    { x: 432, y: 318, w: 72, h: 4 },
    { x: 432, y: 334, w: 72, h: 4 },
    { x: 162, y: 92, w: 92, h: 4 },    // Gov Dept
    { x: 162, y: 112, w: 92, h: 4 },
    { x: 774, y: 96, w: 84, h: 5, cool: true }, // Port Authority Tower
    { x: 774, y: 124, w: 84, h: 5, cool: true },
    { x: 778, y: 304, w: 96, h: 88, cool: true }, // Account Office glass atrium
    { x: 778, y: 516, w: 76, h: 5 },  // Bid House
    { x: 778, y: 536, w: 76, h: 5 },
    { x: 774, y: 724, w: 114, h: 54, cool: true }, // Dealership showroom glass
    { x: 780, y: 1164, w: 92, h: 16, cool: true }, // Driver Hall lounge
    { x: 782, y: 1352, w: 110, h: 6 }, // Coastal Hotel
    { x: 782, y: 1384, w: 110, h: 6 },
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
    shadowCasters,
    nightLamps,
    windowStrips,
  };
}
