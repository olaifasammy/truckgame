// Exact vertical portrait coastal city geometry matching the reference layout.
// World coordinates are 540 x 1140 (~9:19 phone aspect ratio) for crisp edge-to-edge rendering.

export const WORLD_W = 540;
export const WORLD_H = 1140;

// Road centerlines (in world px)
export const HW_CENTER_X = 272;
export const HW_WIDTH = 56;

export const V_AVENUES = [122, 398, 498] as const;
export const H_AVENUES = [310, 472, 668, 858, 958] as const;

export const AVE_V_WIDTH = 22;
export const AVE_H_WIDTH = 22;

export const RING_TOP = H_AVENUES[0];
export const RING_BOTTOM = H_AVENUES[4];
export const RING_LEFT = V_AVENUES[0];
export const RING_RIGHT = V_AVENUES[2];

export const ISLAND_LEFT = 58;
export const ISLAND_RIGHT = 524;
export const ISLAND_TOP = 282;
export const ISLAND_BOTTOM = 978;

export interface ParkedCarSpec {
  cx: number;
  cy: number;
  angle: number;
  color: string;
  isTruck?: boolean;
}

export interface LandmarkBox {
  id: string;
  pinX: number; // pin anchor center X (world px)
  pinY: number; // pin anchor center Y (world px)
  x: number;    // highlight footprint left
  y: number;    // highlight footprint top
  w: number;    // highlight footprint width
  h: number;    // highlight footprint height
}

export interface CityWorldData {
  landmarks: Record<string, LandmarkBox>;
  trees: Array<{ x: number; y: number; r: number }>;
  parkedCars: ParkedCarSpec[];
}

export function generateCityWorldData(): CityWorldData {
  const landmarks: Record<string, LandmarkBox> = {
    CITY_HALL:      { id: 'CITY_HALL',      pinX: 185, pinY: 344, x: 140, y: 328, w: 90, h: 126 },
    GOVERNMENT:     { id: 'GOVERNMENT',     pinX: 348, pinY: 344, x: 308, y: 328, w: 74, h: 126 },
    DISPATCH_HUB:   { id: 'DISPATCH_HUB',   pinX: 448, pinY: 344, x: 416, y: 328, w: 66, h: 126 },

    COMPANY_HQ:     { id: 'COMPANY_HQ',     pinX: 185, pinY: 518, x: 140, y: 488, w: 90, h: 162 },
    BANK:           { id: 'BANK',           pinX: 348, pinY: 518, x: 308, y: 488, w: 74, h: 162 },

    SPARE_PARTS:    { id: 'SPARE_PARTS',    pinX: 185, pinY: 716, x: 140, y: 686, w: 90, h: 152 },
    DEALERSHIP:     { id: 'DEALERSHIP',     pinX: 348, pinY: 716, x: 308, y: 686, w: 74, h: 152 },
    TRAILER_MARKET: { id: 'TRAILER_MARKET', pinX: 448, pinY: 716, x: 416, y: 686, w: 66, h: 152 },

    FREIGHT_PORT:   { id: 'FREIGHT_PORT',   pinX: 86,  pinY: 540, x: 64,  y: 418, w: 42, h: 244 },
    BID_HOUSE:      { id: 'BID_HOUSE',      pinX: 348, pinY: 882, x: 308, y: 874, w: 74, h: 72 },
    DRIVER_HALL:    { id: 'DRIVER_HALL',    pinX: 448, pinY: 882, x: 416, y: 874, w: 66, h: 72 },
  };

  // Evenly spaced green boulevard trees along the vertical sidewalks (matching screenshot!)
  const trees: Array<{ x: number; y: number; r: number }> = [];
  const treeYPositions = [
    330, 355, 380, 405, 430, 452,
    492, 518, 544, 570, 596, 622, 646,
    690, 718, 746, 774, 802, 830,
    880, 908, 936,
  ];
  for (const ty of treeYPositions) {
    // West avenue outer sidewalk
    trees.push({ x: 109, y: ty, r: 3.1 });
    // East-central avenue west sidewalk (beside Col 2 blocks)
    trees.push({ x: 385, y: ty, r: 3.1 });
    // East ring outer sidewalk
    trees.push({ x: 511, y: ty, r: 3.1 });
  }

  // Exact parked vehicle strips matching every parking lot in the screenshot
  const parkedCars: ParkedCarSpec[] = [
    // Col 1 Row 1 (Town Hall east parking strip)
    { cx: 221, cy: 365, angle: 0, color: '#cbd5e1' },
    { cx: 221, cy: 382, angle: 0, color: '#2563eb' },
    { cx: 221, cy: 400, angle: 0, color: '#ef4444' },
    { cx: 221, cy: 418, angle: 0, color: '#eab308' },
    { cx: 221, cy: 436, angle: 0, color: '#64748b' },

    // Col 2 Row 1 (Gov east parking strip)
    { cx: 373, cy: 358, angle: 0, color: '#e2e8f0' },
    { cx: 373, cy: 376, angle: 0, color: '#ef4444' },
    { cx: 373, cy: 394, angle: 0, color: '#f8fafc' },
    { cx: 373, cy: 412, angle: 0, color: '#cbd5e1' },
    { cx: 373, cy: 432, angle: 0, color: '#10b981' },

    // Col 3 Row 1 (Dispatch/NE dual bay)
    { cx: 431, cy: 425, angle: Math.PI / 2, color: '#f8fafc' },
    { cx: 451, cy: 425, angle: Math.PI / 2, color: '#ef4444' },

    // Col 1 Row 2 (HQ yard semi truck)
    { cx: 196, cy: 552, angle: Math.PI, color: '#f8fafc', isTruck: true },

    // Col 2 Row 2 (Bank east parking strip)
    { cx: 373, cy: 560, angle: 0, color: '#38bdf8' },
    { cx: 373, cy: 578, angle: 0, color: '#ef4444' },
    { cx: 373, cy: 596, angle: 0, color: '#eab308' },
    { cx: 373, cy: 616, angle: 0, color: '#f59e0b' },

    // Col 1 Row 3 (Spare Parts bottom parking lot)
    { cx: 192, cy: 815, angle: Math.PI / 2, color: '#f8fafc' },
    { cx: 205, cy: 815, angle: Math.PI / 2, color: '#ef4444' },
    { cx: 218, cy: 815, angle: Math.PI / 2, color: '#10b981' },

    // Col 2 Row 3 (Dealership east strip + bottom display row)
    { cx: 373, cy: 760, angle: 0, color: '#ef4444' },
    { cx: 373, cy: 778, angle: 0, color: '#cbd5e1' },
    { cx: 310, cy: 818, angle: Math.PI / 2, color: '#38bdf8' },
    { cx: 325, cy: 818, angle: Math.PI / 2, color: '#f8fafc' },
    { cx: 340, cy: 818, angle: Math.PI / 2, color: '#475569' },
    { cx: 355, cy: 818, angle: Math.PI / 2, color: '#f8fafc' },
    { cx: 370, cy: 818, angle: Math.PI / 2, color: '#dc2626' },

    // Col 3 Row 3 (Trailer Market 3 parked trailers)
    { cx: 432, cy: 805, angle: Math.PI / 2, color: '#f8fafc', isTruck: true },
    { cx: 452, cy: 805, angle: Math.PI / 2, color: '#38bdf8', isTruck: true },
    { cx: 472, cy: 805, angle: Math.PI / 2, color: '#cbd5e1', isTruck: true },

    // Col 2 Row 4 (Bid House tiny parked cars)
    { cx: 358, cy: 904, angle: 0, color: '#eab308' },
    { cx: 370, cy: 904, angle: 0, color: '#94a3b8' },
  ];

  return { landmarks, trees, parkedCars };
}
