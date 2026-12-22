// Gated Logistics Company Headquarters Compound (540 x 1140 portrait world).
// The interstate highway runs OUTSIDE the east compound fence with dedicated
// inbound/outbound security gates, weighbridges, and cross-dock loading doors.

export const WORLD_W = 540;
export const WORLD_H = 1140;

// Elevated 4-lane Interstate Freight Highway along the EAST border (outside the compound)
export const HW_CENTER_X = 498;
export const HW_WIDTH = 52;

// Unified Private HQ Compound perimeter (no highway cutting through the yard)
export const CAMPUS_LEFT = 108;
export const CAMPUS_RIGHT = 452;
export const CAMPUS_TOP = 290;
export const CAMPUS_BOTTOM = 968;

// Gate center Y coordinates along the East Perimeter (connecting compound to highway)
export const GATE_IN_Y = 384;
export const GATE_OUT_Y = 892;

// Internal yard haulway centerlines inside the unified compound
export const V_HAUL_LANES = [122, 278, 434] as const;
export const H_HAUL_LANES = [308, 472, 668, 862, 952] as const;

export const HAUL_V_WIDTH = 20;
export const HAUL_H_WIDTH = 20;

export const RING_TOP = H_HAUL_LANES[0];
export const RING_BOTTOM = H_HAUL_LANES[4];
export const RING_LEFT = V_HAUL_LANES[0];
export const RING_RIGHT = V_HAUL_LANES[2];

// Coastal peninsula boundaries (includes west Ro-Ro port & east highway shoulder)
export const ISLAND_LEFT = 58;
export const ISLAND_RIGHT = 532;
export const ISLAND_TOP = 278;
export const ISLAND_BOTTOM = 980;

export interface YardStall {
  id: string;
  cx: number;
  cy: number;
  angle: number; // radians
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
  // Interactive pins positioned squarely over each facility inside the unified HQ compound
  const landmarks: Record<string, LandmarkBox> = {
    CITY_HALL:      { id: 'CITY_HALL',      pinX: 198, pinY: 386, x: 136, y: 322, w: 128, h: 132 },
    GOVERNMENT:     { id: 'GOVERNMENT',     pinX: 326, pinY: 386, x: 292, y: 322, w: 66,  h: 132 },
    DISPATCH_HUB:   { id: 'DISPATCH_HUB',   pinX: 392, pinY: 386, x: 364, y: 322, w: 56,  h: 132 },

    COMPANY_HQ:     { id: 'COMPANY_HQ',     pinX: 198, pinY: 568, x: 136, y: 486, w: 128, h: 164 },
    BANK:           { id: 'BANK',           pinX: 326, pinY: 568, x: 292, y: 486, w: 66,  h: 164 },

    SPARE_PARTS:    { id: 'SPARE_PARTS',    pinX: 198, pinY: 760, x: 136, y: 682, w: 128, h: 160 },
    DEALERSHIP:     { id: 'DEALERSHIP',     pinX: 326, pinY: 760, x: 292, y: 682, w: 66,  h: 160 },
    TRAILER_MARKET: { id: 'TRAILER_MARKET', pinX: 392, pinY: 760, x: 364, y: 682, w: 56,  h: 160 },

    FREIGHT_PORT:   { id: 'FREIGHT_PORT',   pinX: 88,  pinY: 540, x: 64,  y: 410, w: 42,  h: 258 },
    BID_HOUSE:      { id: 'BID_HOUSE',      pinX: 326, pinY: 906, x: 292, y: 876, w: 66,  h: 64 },
    DRIVER_HALL:    { id: 'DRIVER_HALL',    pinX: 392, pinY: 906, x: 364, y: 876, w: 56,  h: 64 },
  };

  // Perimeter shrubs around Executive Annex & Driver Lounge courtyard
  const landscapeShrubs: Array<{ x: number; y: number; r: number }> = [
    { x: 143, y: 332, r: 2.9 }, { x: 143, y: 348, r: 2.7 }, { x: 143, y: 364, r: 2.9 },
    { x: 143, y: 590, r: 3.0 }, { x: 143, y: 608, r: 3.0 }, { x: 143, y: 626, r: 2.9 },
    { x: 298, y: 628, r: 2.7 }, { x: 298, y: 640, r: 2.7 },
    { x: 370, y: 886, r: 2.8 }, { x: 370, y: 904, r: 2.7 }, { x: 370, y: 922, r: 2.8 },
  ];

  // Staff pickups, service vans & crew vehicles at offices
  const supportVehicles: ParkedSupportVehicle[] = [
    { cx: 248, cy: 350, angle: 0, color: '#e2e8f0', kind: 'sedan' },
    { cx: 248, cy: 368, angle: 0, color: '#1e3a8a', kind: 'pickup' },
    { cx: 248, cy: 386, angle: 0, color: '#f8fafc', kind: 'van' },
    { cx: 347, cy: 560, angle: 0, color: '#0f172a', kind: 'sedan' },
    { cx: 347, cy: 578, angle: 0, color: '#cbd5e1', kind: 'sedan' },
    { cx: 347, cy: 596, angle: 0, color: '#10b981', kind: 'van' },
    { cx: 380, cy: 422, angle: Math.PI / 2, color: '#f8fafc', kind: 'pickup' },
    { cx: 398, cy: 422, angle: Math.PI / 2, color: '#eab308', kind: 'van' },
    { cx: 410, cy: 896, angle: 0, color: '#f8fafc', kind: 'van' },
    { cx: 410, cy: 916, angle: 0, color: '#38bdf8', kind: 'pickup' },
  ];

  // South-West Tractor Bobtail Staging Pad (B-01..B-06)
  const tractorStalls: YardStall[] = [
    { id: 'B-01', cx: 152, cy: 896, angle: -Math.PI / 2, kind: 'tractor' },
    { id: 'B-02', cx: 170, cy: 896, angle: -Math.PI / 2, kind: 'tractor' },
    { id: 'B-03', cx: 188, cy: 896, angle: -Math.PI / 2, kind: 'tractor' },
    { id: 'B-04', cx: 206, cy: 896, angle: -Math.PI / 2, kind: 'tractor' },
    { id: 'B-05', cx: 224, cy: 896, angle: -Math.PI / 2, kind: 'tractor' },
    { id: 'B-06', cx: 152, cy: 924, angle: Math.PI / 2, kind: 'tractor' },
  ];

  // South-East Drop-and-Hook Trailer Staging Yard (T-01..T-06)
  const trailerStalls: YardStall[] = [
    { id: 'T-01', cx: 374, cy: 760, angle: Math.PI / 2, kind: 'trailer' },
    { id: 'T-02', cx: 391, cy: 760, angle: Math.PI / 2, kind: 'trailer' },
    { id: 'T-03', cx: 408, cy: 760, angle: Math.PI / 2, kind: 'trailer' },
    { id: 'T-04', cx: 374, cy: 814, angle: Math.PI / 2, kind: 'trailer' },
    { id: 'T-05', cx: 391, cy: 814, angle: Math.PI / 2, kind: 'trailer' },
    { id: 'T-06', cx: 408, cy: 814, angle: Math.PI / 2, kind: 'trailer' },
  ];

  // Cross-Dock Loading Bays (doors on east face of HQ Warehouse; trucks back in facing east!)
  // Bays 1..3 hold static staged trailers; Bay 4 (cy: 562) is active animated backup/load bay!
  const dockBays: YardStall[] = [
    { id: 'D-01', cx: 215, cy: 505, angle: 0, kind: 'dock' },
    { id: 'D-02', cx: 215, cy: 524, angle: 0, kind: 'dock' },
    { id: 'D-03', cx: 215, cy: 543, angle: 0, kind: 'dock' },
    { id: 'D-04', cx: 215, cy: 562, angle: 0, kind: 'dock' },
  ];

  // Maintenance Shop Service Bays (S-01..S-03)
  const serviceBays: YardStall[] = [
    { id: 'S-01', cx: 196, cy: 814, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-02', cx: 216, cy: 814, angle: -Math.PI / 2, kind: 'service' },
    { id: 'S-03', cx: 236, cy: 814, angle: -Math.PI / 2, kind: 'service' },
  ];

  // Dealership New Tractor Showcase Stalls (N-01..N-03)
  const showroomStalls: YardStall[] = [
    { id: 'N-01', cx: 304, cy: 814, angle: -Math.PI / 2, kind: 'showroom' },
    { id: 'N-02', cx: 322, cy: 814, angle: -Math.PI / 2, kind: 'showroom' },
    { id: 'N-03', cx: 340, cy: 814, angle: -Math.PI / 2, kind: 'showroom' },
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
