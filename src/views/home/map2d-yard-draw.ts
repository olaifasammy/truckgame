// Exact 1-to-1 player fleet parking, warehouse dock loading telemetry,
// maintenance bay staging, drop-and-hook trailer yard, and overflow annex signage
// for the 2D Logistics Headquarters Compound.

import { DOCK_WAREHOUSE_RECT, FLEET_LOT_RECT, YardStall } from './map2d-city-data';
import {
  drawArticulatedVehicle,
  drawTopDownTractor,
  drawTopDownTrailer,
  normalizeTrailerKind,
} from './map2d-vehicles';

export type YardTruckPhase = 'idle' | 'loading' | 'driving_out' | 'on_road' | 'unloading' | 'repair';

export interface YardTruckRecord {
  id: number;
  code: string;
  name: string;
  modelId?: string;
  cabColor: string;
  trailerType: string | null;
  phase: YardTruckPhase;
  loadingProgress: number; // 0..1 while loading or unloading
  jobKey?: string;
}

export interface YardSnapshot {
  totalTrucks: number;
  idleTrucks: number;
  activeTrucks: number;
  repairTrucks: number;
  trailerTypes: string[];
  fuelRatio: number; // 0..1
  trucks: YardTruckRecord[];
  simulationDay?: number;
  lastAccountingDayTimestamp?: number;
}

export const DEFAULT_YARD_SNAPSHOT: YardSnapshot = {
  totalTrucks: 0,
  idleTrucks: 0,
  activeTrucks: 0,
  repairTrucks: 0,
  trailerTypes: [],
  fuelRatio: 0.4,
  trucks: [],
};

/**
 * Computes which dock bays (0..dockCount-1) are assigned to currently loading/unloading
 * player trucks. Uses stable insertion ordering so a truck stays glued to the same door
 * throughout its loading telemetry before pulling straight out to the highway.
 */
export function syncPlayerDockAssignments(
  trucks: ReadonlyArray<YardTruckRecord>,
  dockCount: number,
  dockMap: Map<number, number>
): Set<number> {
  const activeDockerIds = new Set<number>();
  for (const t of trucks) {
    if (t.phase === 'loading' || t.phase === 'unloading') {
      activeDockerIds.add(t.id);
    }
  }

  // Release bays for trucks that finished loading/unloading (caller handles departure launch before clearing!)
  for (const [truckId] of Array.from(dockMap.entries())) {
    if (!activeDockerIds.has(truckId)) {
      dockMap.delete(truckId);
    }
  }

  const occupied = new Set<number>(dockMap.values());
  for (const t of trucks) {
    if (!activeDockerIds.has(t.id)) continue;
    if (dockMap.has(t.id)) continue;
    // Prefer bays 0..dockCount-1 left-to-right (top-to-bottom on warehouse wall)
    for (let i = 0; i < dockCount; i++) {
      if (!occupied.has(i)) {
        dockMap.set(t.id, i);
        occupied.add(i);
        break;
      }
    }
  }

  return occupied;
}

function drawFleetLotHeaderSign(
  c: CanvasRenderingContext2D,
  idleCount: number,
  capacity: number
) {
  const fl = FLEET_LOT_RECT;
  const shown = Math.min(capacity, idleCount);
  const overflow = Math.max(0, idleCount - capacity);

  const label =
    overflow > 0
      ? `ANNEX +${overflow} IDLE · ${shown}/${capacity} FULL`
      : idleCount === 0
        ? `FLEET LOT · 0/${capacity} EMPTY`
        : `FLEET LOT · ${shown}/${capacity}`;

  c.save();
  const boxW = overflow > 0 ? 196 : 126;
  const boxH = 14;
  const bx = fl.x + fl.w * 0.5 - boxW * 0.5;
  const by = fl.y + 7;

  c.fillStyle = overflow > 0 ? 'rgba(120, 53, 15, 0.94)' : 'rgba(15, 23, 42, 0.88)';
  c.strokeStyle = overflow > 0 ? '#f59e0b' : 'rgba(250, 204, 21, 0.65)';
  c.lineWidth = overflow > 0 ? 1.4 : 1.0;
  c.beginPath();
  c.roundRect(bx, by, boxW, boxH, 3);
  c.fill();
  c.stroke();

  c.fillStyle = overflow > 0 ? '#fef08a' : '#f8fafc';
  c.font = 'bold 6.2px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, fl.x + fl.w * 0.5, by + boxH * 0.5 + 0.3);
  c.restore();

  // Secondary overflow badge along south curb when lot overflows so it's unmistakable zoomed in or out
  if (overflow > 0) {
    c.save();
    const sW = 148;
    const sH = 13;
    const sx = fl.x + fl.w * 0.5 - sW * 0.5;
    const sy = fl.y + fl.h - 21;
    c.fillStyle = 'rgba(15, 23, 42, 0.92)';
    c.strokeStyle = '#f59e0b';
    c.lineWidth = 1.2;
    c.beginPath();
    c.roundRect(sx, sy, sW, sH, 3);
    c.fill();
    c.stroke();
    c.fillStyle = '#fbbf24';
    c.font = 'bold 5.6px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(`+${overflow} MORE STAGED IN GARAGE`, fl.x + fl.w * 0.5, sy + sH * 0.5 + 0.3);
    c.restore();
  }
}

export function drawLiveYardStaging(
  c: CanvasRenderingContext2D,
  yard: YardSnapshot,
  tractorStalls: ReadonlyArray<YardStall>,
  trailerStalls: ReadonlyArray<YardStall>,
  dockBays: ReadonlyArray<YardStall>,
  serviceBays: ReadonlyArray<YardStall>,
  showroomStalls: ReadonlyArray<YardStall>,
  playerDockMap: ReadonlyMap<number, number>,
  now: number,
  headlightBeam = 0
) {
  const idleList = yard.trucks.filter((t) => t.phase === 'idle');
  const repairList = yard.trucks.filter((t) => t.phase === 'repair');
  const dockList = yard.trucks.filter((t) => t.phase === 'loading' || t.phase === 'unloading');

  // 1. EXACT 1-to-1 Idle Player Trucks parked in the 24-stall Fleet Parking District (P-01..P-24)
  // Zero fake filler trucks: 1 idle truck in garage = exactly 1 matching truck in stall P-01.
  const parkedCount = Math.min(tractorStalls.length, idleList.length);
  for (let i = 0; i < parkedCount; i++) {
    const truck = idleList[i];
    const st = tractorStalls[i];
    const trailerKind = normalizeTrailerKind(truck.trailerType);

    if (trailerKind) {
      // Shift pivot forward toward the aisle so the whole tractor+trailer sits cleanly inside the 46px stall
      const fwdX = Math.cos(st.angle);
      const fwdY = Math.sin(st.angle);
      const offset = trailerKind === 'double_box' ? 12 : 6.5;
      drawArticulatedVehicle(
        c,
        st.cx + fwdX * offset,
        st.cy + fwdY * offset,
        st.angle,
        st.angle,
        trailerKind,
        truck.cabColor,
        { showHeadlights: false }
      );
    } else {
      drawTopDownTractor(c, st.cx, st.cy, st.angle, truck.cabColor);
    }
  }

  // Diegetic lot capacity / overflow signage
  drawFleetLotHeaderSign(c, idleList.length, tractorStalls.length);

  // 2. EXACT 1-to-1 Trucks undergoing repair in Maintenance Garage Bays (S-01..S-04)
  const repairCount = Math.min(serviceBays.length, repairList.length);
  for (let i = 0; i < repairCount; i++) {
    const truck = repairList[i];
    const st = serviceBays[i];
    drawTopDownTractor(c, st.cx, st.cy, st.angle, truck.cabColor, { repairPulse: now });
  }

  // 3. EXACT owned uncoupled trailers staged in Drop-and-Hook Yard (T-01..T-10)
  const yardTrailers = Math.min(trailerStalls.length, yard.trailerTypes.length);
  for (let i = 0; i < yardTrailers; i++) {
    const st = trailerStalls[i];
    drawTopDownTrailer(c, st.cx, st.cy, st.angle, yard.trailerTypes[i]);
  }

  // 4. Dealership display tractors in front showroom bays (strictly inside Dealership lot)
  const showroomColors = ['#38bdf8', '#f8fafc', '#475569'];
  for (let i = 0; i < showroomStalls.length; i++) {
    const st = showroomStalls[i];
    drawTopDownTractor(c, st.cx, st.cy, st.angle, showroomColors[i % showroomColors.length], {
      showroom: true,
    });
  }

  // 5. Real Active Player Trucks currently in LOADING or UNLOADING telemetry stage at warehouse dock doors!
  const blink = Math.floor(now / 320) % 2 === 0;
  for (const truck of dockList) {
    const bayIdx = playerDockMap.get(truck.id);
    if (bayIdx === undefined || !dockBays[bayIdx]) continue;
    const bay = dockBays[bayIdx];
    const bodyKind = normalizeTrailerKind(truck.trailerType) || 'curtain';
    drawArticulatedVehicle(c, bay.cx, bay.cy, 0, 0, bodyKind, truck.cabColor, {
      reversing: truck.phase === 'loading' && truck.loadingProgress < 0.08,
      blink,
      showHeadlights: true,
      headlightBeam: headlightBeam * 0.65,
    });

    // Live loading/unloading telemetry progress bar beside the roll-up dock door
    const prog = Math.max(0, Math.min(1, truck.loadingProgress));
    const barX = DOCK_WAREHOUSE_RECT.x + DOCK_WAREHOUSE_RECT.w - 6;
    c.save();
    c.fillStyle = 'rgba(15, 23, 42, 0.9)';
    c.fillRect(barX, bay.cy - 7, 4, 14);
    c.fillStyle = truck.phase === 'unloading' ? '#38bdf8' : prog > 0.8 ? '#22c55e' : '#f59e0b';
    c.fillRect(barX + 0.5, bay.cy - 6 + 12 * (1 - prog), 3, 12 * prog);
    c.restore();
  }
}
