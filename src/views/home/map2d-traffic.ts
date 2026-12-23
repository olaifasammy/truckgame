// Collision-free directed traffic simulation engine for the 2D Logistics HQ Compound.
// Enforces strict bumper-to-bumper headway spacing on the 4-lane East Interstate Highway,
// right-hand separated lanes inside the compound, gate weighbridge holds, safe highway
// merge gap checks, and real one-shot player truck departures from warehouse dock doors.

import {
  CAMPUS_RIGHT,
  CITY_AVE_NORTH_Y,
  CITY_AVE_SOUTH_Y,
  CITY_FRONTAGE_X,
  DOCK_APRON_RECT,
  DOCK_STOP_X,
  DOCK_WAREHOUSE_RECT,
  GATE_IN_Y,
  GATE_OUT_Y,
  H_HAUL_LANES,
  HW_CENTER_X,
  HW_WIDTH,
  ISLAND_BOTTOM,
  ISLAND_LEFT,
  ISLAND_RIGHT,
  ISLAND_TOP,
  RING_RIGHT,
  V_HAUL_LANES,
  WORLD_H,
  YardStall,
} from './map2d-city-data';
import { VehicleBodyKind, drawArticulatedVehicle, normalizeTrailerKind } from './map2d-vehicles';

export interface BumperExtents {
  front: number;
  rear: number;
}

/** Exact distance from vehicle pivot (x, y) to front and rear bumpers in world px. */
export function getBumperExtents(kind: VehicleBodyKind): BumperExtents {
  switch (kind) {
    case 'double_box':
      return { front: 8.5, rear: 37.5 };
    case 'box':
    case 'flatbed':
    case 'reefer':
    case 'tanker':
    case 'container':
    case 'curtain':
    case 'lowboy':
      return { front: 8.5, rear: 22.0 };
    case 'bobtail':
      return { front: 8.5, rear: 7.5 };
    case 'spotter':
      return { front: 7.0, rear: 6.0 };
    case 'van':
    case 'pickup':
      return { front: 6.8, rear: 6.8 };
    case 'sedan':
      return { front: 5.8, rear: 5.8 };
  }
}

/**
 * Pure car-following speed controller (IDM-inspired).
 * Smoothly slows a trailing vehicle as it approaches a leader and stops at minGapPx
 * so two vehicles in the same lane never collide or overlap.
 */
export function computeSafeFollowSpeed(
  baseSpeed: number,
  gapPx: number,
  minGapPx: number,
  slowZonePx: number,
  leaderSpeed: number
): number {
  if (gapPx <= minGapPx) return 0;
  if (gapPx >= slowZonePx) return baseSpeed;
  const t = (gapPx - minGapPx) / Math.max(1, slowZonePx - minGapPx);
  const eased = t * t * (3 - 2 * t);
  const ceiling = Math.max(leaderSpeed * 0.92, 0);
  return Math.min(baseSpeed, ceiling + (baseSpeed - ceiling) * eased);
}

/** Pure highway merge gap checker used before releasing outbound gate traffic onto the interstate. */
export function checkHighwayMergeClear(
  mergeY: number,
  highwayLaneYs: ReadonlyArray<{ y: number; front: number; rear: number; dir: 'N' | 'S' }>,
  mergingHalfLength: number,
  bufferPx = 22
): boolean {
  const clearMin = mergeY - mergingHalfLength - bufferPx - 28; // upstream approaching traffic
  const clearMax = mergeY + mergingHalfLength + bufferPx;
  for (const veh of highwayLaneYs) {
    if (veh.dir !== 'S') continue;
    const vRear = veh.y - veh.rear;
    const vFront = veh.y + veh.front;
    if (vFront > clearMin && vRear < clearMax) {
      return false;
    }
  }
  return true;
}

interface HighwayAgent {
  dir: 'N' | 'S';
  lane: 0 | 1; // 0 outer slow lane, 1 inner fast lane
  pos: number; // pivot y
  speed: number;
  baseSpeed: number;
  kind: VehicleBodyKind;
  cabColor: string;
  trailerColor: string;
  braking: boolean;
}

interface Waypoint {
  x: number;
  y: number;
  speed: number;
  reverse?: boolean;
  pauseSec?: number;
  requiresMergeCheck?: boolean;
  isDockLoad?: boolean;
}

interface YardTripAgent {
  id: string;
  kind: VehicleBodyKind;
  cabColor: string;
  trailerColor: string;
  isPlayerDeparture: boolean;
  playerTruckId?: number;
  dockBayIdx: number;
  x: number;
  y: number;
  cabAngle: number;
  trailerAngle: number;
  speed: number;
  braking: boolean;
  reversing: boolean;
  waypoints: Waypoint[];
  wpIdx: number;
  pauseTimer: number;
  loadTotalSec: number;
  done: boolean;
}

interface YardSpotterAgent {
  x: number;
  y: number;
  dir: 'N' | 'S';
  speed: number;
  baseSpeed: number;
  cabColor: string;
  braking: boolean;
}

interface UrbanVehicleAgent {
  road: 'north_ave' | 'south_ave' | 'frontage';
  dir: 1 | -1;
  pos: number; // x for horizontal avenues, y for vertical frontage street
  speed: number;
  kind: 'sedan' | 'pickup' | 'van';
  color: string;
}

const HW_MIN_Y = -460;
const HW_MAX_Y = WORLD_H + 460;
const HW_SPAN = HW_MAX_Y - HW_MIN_Y;
const HW_SOUTH_OUTER_X = HW_CENTER_X - HW_WIDTH * 0.36;
const HW_SOUTH_INNER_X = HW_CENTER_X - HW_WIDTH * 0.14;
const HW_NORTH_INNER_X = HW_CENTER_X + HW_WIDTH * 0.14;
const HW_NORTH_OUTER_X = HW_CENTER_X + HW_WIDTH * 0.36;
const LANE_OFF = 6.5;

const AMBIENT_COMPANY_FLEET: ReadonlyArray<{ kind: VehicleBodyKind; cabColor: string; trailerColor: string }> = [
  { kind: 'double_box', cabColor: '#facc15', trailerColor: '#f1f5f9' },
  { kind: 'flatbed', cabColor: '#0284c7', trailerColor: '#78350f' },
  { kind: 'reefer', cabColor: '#f8fafc', trailerColor: '#f8fafc' },
  { kind: 'container', cabColor: '#dc2626', trailerColor: '#0369a1' },
  { kind: 'tanker', cabColor: '#334155', trailerColor: '#cbd5e1' },
  { kind: 'double_box', cabColor: '#10b981', trailerColor: '#e2e8f0' },
  { kind: 'flatbed', cabColor: '#f97316', trailerColor: '#78350f' },
  { kind: 'curtain', cabColor: '#1e3a8a', trailerColor: '#e2e8f0' },
];

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

function normalizeAngleDiff(a: number, b: number): number {
  return ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

function highwayLaneX(dir: 'N' | 'S', lane: 0 | 1): number {
  if (dir === 'S') return lane === 0 ? HW_SOUTH_OUTER_X : HW_SOUTH_INNER_X;
  return lane === 0 ? HW_NORTH_OUTER_X : HW_NORTH_INNER_X;
}

function buildInboundToDockWaypoints(dockY: number): Waypoint[] {
  const spineSouthX = V_HAUL_LANES[1] - LANE_OFF;
  const eastSouthX = RING_RIGHT - LANE_OFF;
  const inboundWestY = H_HAUL_LANES[1] - LANE_OFF;
  const pullOutX = DOCK_APRON_RECT.x + DOCK_APRON_RECT.w - 18;
  return [
    { x: eastSouthX, y: GATE_IN_Y, speed: 10.5, pauseSec: 2.0 }, // Stop briefly at Inbound Security Gate / Scale
    { x: eastSouthX, y: inboundWestY, speed: 13.0 },
    { x: spineSouthX, y: inboundWestY, speed: 12.5 },
    { x: spineSouthX, y: dockY, speed: 11.5 },
    { x: pullOutX, y: dockY, speed: 8.5 }, // Pull nose-east on apron to line up straight with dock door
    { x: DOCK_STOP_X, y: dockY, speed: 5.2, reverse: true, pauseSec: 6.5, isDockLoad: true },
  ];
}

function buildDockToHighwayWaypoints(dockY: number): Waypoint[] {
  const spineSouthX = V_HAUL_LANES[1] - LANE_OFF;
  const outEastY = H_HAUL_LANES[2] + LANE_OFF;
  const eastSouthX = RING_RIGHT - LANE_OFF;
  return [
    { x: spineSouthX, y: dockY, speed: 9.0 }, // Pull straight forward off dock door
    { x: spineSouthX, y: outEastY, speed: 12.0 },
    { x: eastSouthX, y: outEastY, speed: 13.0 },
    { x: eastSouthX, y: GATE_OUT_Y, speed: 13.0 },
    { x: CAMPUS_RIGHT - 4, y: GATE_OUT_Y, speed: 10.0, pauseSec: 1.8, requiresMergeCheck: true },
    { x: HW_SOUTH_OUTER_X, y: GATE_OUT_Y, speed: 14.5 },
    { x: HW_SOUTH_OUTER_X, y: WORLD_H + 340, speed: 22.0 },
  ];
}

export interface PlayerDepartureRequest {
  truckId: number;
  dockBayIdx: number;
  cabColor: string;
  trailerType: string | null;
}

export interface CityTrafficController {
  tick: (
    dt: number,
    now: number,
    dockBays: ReadonlyArray<YardStall>,
    reservedPlayerDockIndices: ReadonlySet<number>
  ) => void;
  drawInternal: (c: CanvasRenderingContext2D, now: number, headlightBeam?: number) => void;
  drawHighway: (c: CanvasRenderingContext2D, now: number, headlightBeam?: number) => void;
  drawUrban: (c: CanvasRenderingContext2D, now: number, headlightBeam?: number) => void;
  launchPlayerDeparture: (req: PlayerDepartureRequest, dockBays: ReadonlyArray<YardStall>) => void;
  isPlayerDeparting: (truckId: number) => boolean;
  getOccupiedAmbientDockIndices: () => Set<number>;
}

export function createCityTrafficController(): CityTrafficController {
  const highwayAgents: HighwayAgent[] = [
    // Northbound Outer (slow freight lane — diverse mix including double box & flatbed!)
    { dir: 'N', lane: 0, pos: -260, speed: 19, baseSpeed: 19, kind: 'double_box', cabColor: '#facc15', trailerColor: '#f1f5f9', braking: false },
    { dir: 'N', lane: 0, pos: 140, speed: 22, baseSpeed: 22, kind: 'flatbed', cabColor: '#0284c7', trailerColor: '#78350f', braking: false },
    { dir: 'N', lane: 0, pos: 520, speed: 21, baseSpeed: 21, kind: 'reefer', cabColor: '#f8fafc', trailerColor: '#f8fafc', braking: false },
    { dir: 'N', lane: 0, pos: 890, speed: 20, baseSpeed: 20, kind: 'tanker', cabColor: '#334155', trailerColor: '#cbd5e1', braking: false },
    { dir: 'N', lane: 0, pos: 1260, speed: 21, baseSpeed: 21, kind: 'container', cabColor: '#dc2626', trailerColor: '#059669', braking: false },
    { dir: 'N', lane: 0, pos: 1620, speed: 22, baseSpeed: 22, kind: 'curtain', cabColor: '#1e3a8a', trailerColor: '#e2e8f0', braking: false },

    // Northbound Inner (faster box/vans/pickups)
    { dir: 'N', lane: 1, pos: -80, speed: 29, baseSpeed: 29, kind: 'van', cabColor: '#e2e8f0', trailerColor: '', braking: false },
    { dir: 'N', lane: 1, pos: 410, speed: 30, baseSpeed: 30, kind: 'pickup', cabColor: '#0284c7', trailerColor: '', braking: false },
    { dir: 'N', lane: 1, pos: 960, speed: 28, baseSpeed: 28, kind: 'van', cabColor: '#f8fafc', trailerColor: '', braking: false },
    { dir: 'N', lane: 1, pos: 1460, speed: 31, baseSpeed: 31, kind: 'pickup', cabColor: '#f97316', trailerColor: '', braking: false },

    // Southbound Outer (slow freight lane — leaves clear gaps for outbound gate merges!)
    { dir: 'S', lane: 0, pos: -220, speed: 20, baseSpeed: 20, kind: 'flatbed', cabColor: '#f97316', trailerColor: '#78350f', braking: false },
    { dir: 'S', lane: 0, pos: 260, speed: 18, baseSpeed: 18, kind: 'double_box', cabColor: '#1d4ed8', trailerColor: '#f1f5f9', braking: false },
    { dir: 'S', lane: 0, pos: 740, speed: 21, baseSpeed: 21, kind: 'container', cabColor: '#dc2626', trailerColor: '#ea580c', braking: false },
    { dir: 'S', lane: 0, pos: 1240, speed: 20, baseSpeed: 20, kind: 'reefer', cabColor: '#10b981', trailerColor: '#f8fafc', braking: false },
    { dir: 'S', lane: 0, pos: 1680, speed: 21, baseSpeed: 21, kind: 'box', cabColor: '#475569', trailerColor: '#f1f5f9', braking: false },

    // Southbound Inner (faster light traffic)
    { dir: 'S', lane: 1, pos: 80, speed: 30, baseSpeed: 30, kind: 'pickup', cabColor: '#eab308', trailerColor: '', braking: false },
    { dir: 'S', lane: 1, pos: 640, speed: 29, baseSpeed: 29, kind: 'van', cabColor: '#34d399', trailerColor: '', braking: false },
    { dir: 'S', lane: 1, pos: 1180, speed: 30, baseSpeed: 30, kind: 'pickup', cabColor: '#38bdf8', trailerColor: '', braking: false },
  ];

  // Slow internal yard spotter running solely along West Perimeter Road (separated from dock flow!)
  const spotters: YardSpotterAgent[] = [
    { x: V_HAUL_LANES[0] + LANE_OFF, y: 820, dir: 'N', speed: 10.5, baseSpeed: 10.5, cabColor: '#f97316', braking: false },
    { x: V_HAUL_LANES[0] - LANE_OFF, y: 520, dir: 'S', speed: 10.0, baseSpeed: 10.0, cabColor: '#f97316', braking: false },
  ];

  // Surrounding urban city sedans, pickups, & delivery vans along avenues & overpass bridges
  const urbanAgents: UrbanVehicleAgent[] = [
    { road: 'north_ave', dir: 1, pos: 180, speed: 24, kind: 'sedan', color: '#e2e8f0' },
    { road: 'north_ave', dir: 1, pos: 540, speed: 22, kind: 'van', color: '#f8fafc' },
    { road: 'north_ave', dir: -1, pos: 880, speed: 25, kind: 'pickup', color: '#0284c7' },
    { road: 'north_ave', dir: -1, pos: 380, speed: 23, kind: 'sedan', color: '#334155' },
    { road: 'south_ave', dir: 1, pos: 240, speed: 24, kind: 'pickup', color: '#f59e0b' },
    { road: 'south_ave', dir: 1, pos: 710, speed: 21, kind: 'van', color: '#cbd5e1' },
    { road: 'south_ave', dir: -1, pos: 900, speed: 25, kind: 'sedan', color: '#f1f5f9' },
    { road: 'south_ave', dir: -1, pos: 460, speed: 23, kind: 'sedan', color: '#38bdf8' },
    { road: 'frontage', dir: 1, pos: 180, speed: 22, kind: 'van', color: '#f8fafc' },
    { road: 'frontage', dir: 1, pos: 640, speed: 24, kind: 'sedan', color: '#0f172a' },
    { road: 'frontage', dir: 1, pos: 1080, speed: 23, kind: 'pickup', color: '#10b981' },
    { road: 'frontage', dir: -1, pos: 1320, speed: 25, kind: 'sedan', color: '#e2e8f0' },
    { road: 'frontage', dir: -1, pos: 860, speed: 22, kind: 'van', color: '#38bdf8' },
    { road: 'frontage', dir: -1, pos: 400, speed: 24, kind: 'pickup', color: '#ef4444' },
  ];

  const yardTrips: YardTripAgent[] = [];
  let fleetCursor = 0;
  let spawnCooldown = 1.6;
  let tripCounter = 1;

  function isAreaClear(x: number, y: number, radius: number): boolean {
    for (const t of yardTrips) {
      if (Math.hypot(t.x - x, t.y - y) < radius) return false;
    }
    return true;
  }

  function maybeSpawnAmbientTrip(
    dockBays: ReadonlyArray<YardStall>,
    reservedPlayerDockIndices: ReadonlySet<number>
  ) {
    const activeAmbient = yardTrips.filter((t) => !t.isPlayerDeparture);
    if (activeAmbient.length >= 2) return;
    if (spawnCooldown > 0) return;

    // Pick a dock bay NOT occupied by a player truck OR another ambient truck (prefer higher bay indices 5, 4, 3 first so player sees Bays 01..03 cleanest!)
    const usedByTrips = new Set(yardTrips.map((t) => t.dockBayIdx));
    let chosenIdx = -1;
    for (let i = dockBays.length - 1; i >= 0; i--) {
      if (!reservedPlayerDockIndices.has(i) && !usedByTrips.has(i)) {
        chosenIdx = i;
        break;
      }
    }
    if (chosenIdx < 0) return;

    // Ensure inbound gate throat is completely clear before spawning
    const spawnX = CAMPUS_RIGHT + 20;
    const spawnY = GATE_IN_Y;
    if (!isAreaClear(spawnX, spawnY, 64) || !isAreaClear(RING_RIGHT - LANE_OFF, GATE_IN_Y, 52)) {
      return;
    }

    const spec = AMBIENT_COMPANY_FLEET[fleetCursor % AMBIENT_COMPANY_FLEET.length];
    fleetCursor++;
    const dockY = dockBays[chosenIdx].cy;
    const inbound = buildInboundToDockWaypoints(dockY);
    const outbound = buildDockToHighwayWaypoints(dockY);

    yardTrips.push({
      id: `amb-${tripCounter++}`,
      kind: spec.kind,
      cabColor: spec.cabColor,
      trailerColor: spec.trailerColor,
      isPlayerDeparture: false,
      dockBayIdx: chosenIdx,
      x: spawnX,
      y: spawnY,
      cabAngle: Math.PI,
      trailerAngle: Math.PI,
      speed: 8.5,
      braking: false,
      reversing: false,
      waypoints: [...inbound, ...outbound],
      wpIdx: 0,
      pauseTimer: 0,
      loadTotalSec: 6.5,
      done: false,
    });
    spawnCooldown = 6.5;
  }

  function launchPlayerDeparture(req: PlayerDepartureRequest, dockBays: ReadonlyArray<YardStall>) {
    if (yardTrips.some((t) => t.isPlayerDeparture && t.playerTruckId === req.truckId)) return;
    const bay = dockBays[req.dockBayIdx] || dockBays[0];
    if (!bay) return;

    const kind: VehicleBodyKind = normalizeTrailerKind(req.trailerType) || 'bobtail';
    const wps = buildDockToHighwayWaypoints(bay.cy);

    yardTrips.push({
      id: `plr-${req.truckId}-${tripCounter++}`,
      kind,
      cabColor: req.cabColor,
      trailerColor: kind === 'container' ? '#0284c7' : kind === 'flatbed' ? '#78350f' : '#f8fafc',
      isPlayerDeparture: true,
      playerTruckId: req.truckId,
      dockBayIdx: req.dockBayIdx,
      x: bay.cx,
      y: bay.cy,
      cabAngle: 0,
      trailerAngle: 0,
      speed: 0,
      braking: false,
      reversing: false,
      waypoints: wps,
      wpIdx: 0,
      pauseTimer: 0.4,
      loadTotalSec: 0,
      done: false,
    });
  }

  function computeCompoundBlocked(self: YardTripAgent): boolean {
    const extSelf = getBumperExtents(self.kind);
    const travelAng = self.reversing ? self.cabAngle + Math.PI : self.cabAngle;
    const fwdX = Math.cos(travelAng);
    const fwdY = Math.sin(travelAng);
    const selfLead = self.reversing ? extSelf.rear : extSelf.front;

    for (const other of yardTrips) {
      if (other.id === self.id || other.done) continue;
      // Don't block on another truck parked stationary in a different dock bay lane
      const dx = other.x - self.x;
      const dy = other.y - self.y;
      const along = dx * fwdX + dy * fwdY;
      if (along <= 0) continue;
      const lateral = Math.abs(-dx * fwdY + dy * fwdX);
      if (lateral > 12.5) continue;

      const extOther = getBumperExtents(other.kind);
      const otherMax = Math.max(extOther.front, extOther.rear);
      if (along < selfLead + otherMax + 10) {
        return true;
      }
    }
    return false;
  }

  function tickHighway(dt: number) {
    const lanes: ReadonlyArray<{ dir: 'N' | 'S'; lane: 0 | 1 }> = [
      { dir: 'N', lane: 0 },
      { dir: 'N', lane: 1 },
      { dir: 'S', lane: 0 },
      { dir: 'S', lane: 1 },
    ];

    for (const ln of lanes) {
      const group = highwayAgents.filter((a) => a.dir === ln.dir && a.lane === ln.lane);
      if (!group.length) continue;

      // Sort front-to-back along travel direction
      group.sort((a, b) => (ln.dir === 'S' ? b.pos - a.pos : a.pos - b.pos));

      for (let i = 0; i < group.length; i++) {
        const cur = group[i];
        const leader = group[(i - 1 + group.length) % group.length];
        if (leader === cur) {
          cur.speed += (cur.baseSpeed - cur.speed) * Math.min(1, dt * 4);
          cur.braking = false;
        } else {
          const rawDist =
            ln.dir === 'S'
              ? (leader.pos - cur.pos + HW_SPAN) % HW_SPAN
              : (cur.pos - leader.pos + HW_SPAN) % HW_SPAN;
          const extCur = getBumperExtents(cur.kind);
          const extLead = getBumperExtents(leader.kind);
          const gap = rawDist - extCur.front - extLead.rear;
          const safeSpeed = computeSafeFollowSpeed(cur.baseSpeed, gap, 14, 62, leader.speed);
          cur.braking = safeSpeed < cur.speed - 0.8 || gap < 18;
          cur.speed += (safeSpeed - cur.speed) * Math.min(1, dt * 5.2);
          if (gap <= 14) cur.speed = 0;
        }

        const delta = cur.speed * dt;
        let next = ln.dir === 'S' ? cur.pos + delta : cur.pos - delta;
        if (next > HW_MAX_Y) next -= HW_SPAN;
        if (next < HW_MIN_Y) next += HW_SPAN;
        cur.pos = next;
      }
    }
  }

  function tickYardTrips(dt: number) {
    const southOuter = highwayAgents
      .filter((a) => a.dir === 'S' && a.lane === 0)
      .map((a) => {
        const ext = getBumperExtents(a.kind);
        return { y: a.pos, front: ext.front, rear: ext.rear, dir: a.dir };
      });

    for (const t of yardTrips) {
      if (t.done) continue;
      const wp = t.waypoints[t.wpIdx];
      if (!wp) {
        t.done = true;
        continue;
      }

      if (t.pauseTimer > 0) {
        t.speed = 0;
        t.braking = !wp.isDockLoad;
        t.reversing = !!wp.reverse;
        // If this pause gates the outbound highway merge, wait until highway outer lane has a clean gap!
        if (wp.requiresMergeCheck && t.pauseTimer <= dt) {
          const ext = getBumperExtents(t.kind);
          if (!checkHighwayMergeClear(GATE_OUT_Y, southOuter, Math.max(ext.front, ext.rear), 24)) {
            t.pauseTimer = 0.25;
            continue;
          }
        }
        t.pauseTimer = Math.max(0, t.pauseTimer - dt);
        if (t.pauseTimer <= 0) {
          t.wpIdx++;
          if (t.wpIdx >= t.waypoints.length) t.done = true;
        }
        continue;
      }

      const dx = wp.x - t.x;
      const dy = wp.y - t.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 1.2) {
        t.x = wp.x;
        t.y = wp.y;
        t.reversing = !!wp.reverse;
        if (wp.pauseSec && wp.pauseSec > 0) {
          t.pauseTimer = wp.pauseSec;
          t.speed = 0;
          t.braking = !wp.isDockLoad;
        } else {
          t.wpIdx++;
          if (t.wpIdx >= t.waypoints.length) t.done = true;
        }
        continue;
      }

      // Check collision clearance ahead before moving
      const blocked = computeCompoundBlocked(t);
      t.braking = blocked;
      const targetSpeed = blocked ? 0 : wp.speed;
      t.speed += (targetSpeed - t.speed) * Math.min(1, dt * 6);
      if (blocked && t.speed < 0.8) t.speed = 0;

      const step = Math.min(dist, t.speed * dt);
      if (step > 0) {
        t.x += (dx / dist) * step;
        t.y += (dy / dist) * step;
      }

      t.reversing = !!wp.reverse;
      const desiredHeading = wp.reverse ? 0 : Math.atan2(dy, dx);
      if (wp.reverse) {
        // Backing straight west into dock door — keep tractor & trailer cleanly aligned east
        t.cabAngle = lerpAngle(t.cabAngle, 0, Math.min(1, dt * 7));
        t.trailerAngle = lerpAngle(t.trailerAngle, 0, Math.min(1, dt * 5));
      } else {
        t.cabAngle = lerpAngle(t.cabAngle, desiredHeading, Math.min(1, dt * 7.5));
        const hitchLag = Math.min(1, dt * (3.6 + Math.abs(normalizeAngleDiff(t.cabAngle, t.trailerAngle)) * 1.4));
        t.trailerAngle = lerpAngle(t.trailerAngle, t.cabAngle, hitchLag);
      }
    }

    // Remove finished trips
    for (let i = yardTrips.length - 1; i >= 0; i--) {
      if (yardTrips[i].done) yardTrips.splice(i, 1);
    }
  }

  function tickSpotters(dt: number) {
    for (const sp of spotters) {
      const targetY = sp.dir === 'N' ? 310 : 1180;
      let blocked = false;
      for (const tr of yardTrips) {
        if (Math.abs(tr.x - sp.x) < 16) {
          const along = sp.dir === 'N' ? sp.y - tr.y : tr.y - sp.y;
          if (along > 0 && along < 36) blocked = true;
        }
      }
      sp.braking = blocked;
      const targetSpd = blocked ? 0 : sp.baseSpeed;
      sp.speed += (targetSpd - sp.speed) * Math.min(1, dt * 5);
      const next = sp.dir === 'N' ? sp.y - sp.speed * dt : sp.y + sp.speed * dt;
      sp.y = next;
      if ((sp.dir === 'N' && sp.y <= targetY) || (sp.dir === 'S' && sp.y >= targetY)) {
        sp.dir = sp.dir === 'N' ? 'S' : 'N';
        sp.x = sp.dir === 'N' ? V_HAUL_LANES[0] + LANE_OFF : V_HAUL_LANES[0] - LANE_OFF;
      }
    }
  }

  function tickUrban(dt: number) {
    const hMin = ISLAND_LEFT + 40;
    const hMax = ISLAND_RIGHT - 24;
    const vMin = ISLAND_TOP + 32;
    const vMax = ISLAND_BOTTOM - 32;

    for (const ua of urbanAgents) {
      ua.pos += ua.dir * ua.speed * dt;
      if (ua.road === 'frontage') {
        if (ua.dir > 0 && ua.pos > vMax) ua.pos = vMin;
        if (ua.dir < 0 && ua.pos < vMin) ua.pos = vMax;
      } else {
        if (ua.dir > 0 && ua.pos > hMax) ua.pos = hMin;
        if (ua.dir < 0 && ua.pos < hMin) ua.pos = hMax;
      }
    }
  }

  function tick(
    dt: number,
    _now: number,
    dockBays: ReadonlyArray<YardStall>,
    reservedPlayerDockIndices: ReadonlySet<number>
  ) {
    spawnCooldown = Math.max(0, spawnCooldown - dt);
    maybeSpawnAmbientTrip(dockBays, reservedPlayerDockIndices);
    tickHighway(dt);
    tickYardTrips(dt);
    tickSpotters(dt);
    tickUrban(dt);
  }

  function drawInternal(c: CanvasRenderingContext2D, now: number, headlightBeam = 0) {
    const blink = Math.floor(now / 260) % 2 === 0;

    for (const sp of spotters) {
      const ang = sp.dir === 'N' ? -Math.PI / 2 : Math.PI / 2;
      drawArticulatedVehicle(c, sp.x, sp.y, ang, ang, 'spotter', sp.cabColor, {
        braking: sp.braking,
        showHeadlights: true,
        headlightBeam,
      });
    }

    for (const t of yardTrips) {
      drawArticulatedVehicle(c, t.x, t.y, t.cabAngle, t.trailerAngle, t.kind, t.cabColor, {
        trailerColor: t.trailerColor,
        reversing: t.reversing,
        braking: t.braking,
        blink,
        showHeadlights: true,
        headlightBeam,
      });

      // Live dock door loading progress bar for ambient trucks loading at a dock door
      const wp = t.waypoints[t.wpIdx];
      if (wp && wp.isDockLoad && t.pauseTimer > 0 && t.loadTotalSec > 0) {
        const prog = Math.max(0, Math.min(1, 1 - t.pauseTimer / t.loadTotalSec));
        const barX = DOCK_WAREHOUSE_RECT.x + DOCK_WAREHOUSE_RECT.w - 6;
        c.save();
        c.fillStyle = 'rgba(15, 23, 42, 0.88)';
        c.fillRect(barX, t.y - 7, 4, 14);
        c.fillStyle = prog > 0.8 ? '#22c55e' : '#f59e0b';
        c.fillRect(barX + 0.5, t.y - 6 + 12 * (1 - prog), 3, 12 * prog);
        c.restore();
      }
    }
  }

  function drawHighway(c: CanvasRenderingContext2D, _now: number, headlightBeam = 0) {
    for (const ag of highwayAgents) {
      const x = highwayLaneX(ag.dir, ag.lane);
      const ang = ag.dir === 'N' ? -Math.PI / 2 : Math.PI / 2;
      drawArticulatedVehicle(c, x, ag.pos, ang, ang, ag.kind, ag.cabColor, {
        trailerColor: ag.trailerColor,
        braking: ag.braking,
        showHeadlights: true,
        headlightBeam,
      });
    }
  }

  function drawUrban(c: CanvasRenderingContext2D, _now: number, headlightBeam = 0) {
    for (const ua of urbanAgents) {
      let x = 0;
      let y = 0;
      let ang = 0;
      if (ua.road === 'frontage') {
        x = ua.dir > 0 ? CITY_FRONTAGE_X - 5.2 : CITY_FRONTAGE_X + 5.2;
        y = ua.pos;
        ang = ua.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        const baseY = ua.road === 'north_ave' ? CITY_AVE_NORTH_Y : CITY_AVE_SOUTH_Y;
        x = ua.pos;
        y = ua.dir > 0 ? baseY + 5.5 : baseY - 5.5;
        ang = ua.dir > 0 ? 0 : Math.PI;
      }
      drawArticulatedVehicle(c, x, y, ang, ang, ua.kind, ua.color, {
        showHeadlights: true,
        headlightBeam: headlightBeam * 0.7,
      });
    }
  }

  function isPlayerDeparting(truckId: number): boolean {
    return yardTrips.some((t) => t.isPlayerDeparture && t.playerTruckId === truckId);
  }

  function getOccupiedAmbientDockIndices(): Set<number> {
    const out = new Set<number>();
    for (const t of yardTrips) {
      if (!t.isPlayerDeparture) out.add(t.dockBayIdx);
    }
    return out;
  }

  return {
    tick,
    drawInternal,
    drawHighway,
    drawUrban,
    launchPlayerDeparture,
    isPlayerDeparting,
    getOccupiedAmbientDockIndices,
  };
}
