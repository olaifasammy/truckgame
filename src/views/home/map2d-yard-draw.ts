// Top-down vehicle, live yard staging, and animated dock-to-highway truck cycle
// for the 2D Logistics Headquarters Compound.

import { GATE_IN_Y, GATE_OUT_Y, HW_CENTER_X, HW_WIDTH, RING_RIGHT } from './map2d-city-data';

export interface YardSnapshot {
  totalTrucks: number;
  idleTrucks: number;
  activeTrucks: number;
  repairTrucks: number;
  trailerTypes: string[];
  fuelRatio: number; // 0..1
}

export const DEFAULT_YARD_SNAPSHOT: YardSnapshot = {
  totalTrucks: 1,
  idleTrucks: 1,
  activeTrucks: 0,
  repairTrucks: 0,
  trailerTypes: ['curtain'],
  fuelRatio: 0.4,
};

const TRACTOR_LIVERIES = ['#f8fafc', '#facc15', '#38bdf8', '#dc2626', '#10b981', '#cbd5e1'];

export function drawTopDownTractor(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  cabColor: string,
  opts?: { repairPulse?: number; showroom?: boolean }
) {
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);

  c.fillStyle = 'rgba(2, 6, 23, 0.34)';
  c.fillRect(-7.5, -3.5, 16, 8.6);

  c.fillStyle = '#1e293b';
  c.fillRect(-7.5, -2.8, 7.5, 5.6);
  c.fillStyle = '#0f172a';
  c.fillRect(-6.8, -4.0, 4.8, 1.3);
  c.fillRect(-6.8, 2.7, 4.8, 1.3);
  c.fillStyle = '#64748b';
  c.beginPath();
  c.arc(-4.5, 0, 1.7, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = cabColor;
  c.beginPath();
  c.roundRect(-1.0, -3.7, 9.2, 7.4, 1.8);
  c.fill();
  c.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  c.lineWidth = 0.7;
  c.stroke();

  c.fillStyle = '#0f172a';
  c.fillRect(4.8, -2.7, 1.8, 5.4);
  if (opts?.showroom) {
    c.fillStyle = '#38bdf8';
    c.fillRect(0.2, -2.1, 3.2, 4.2);
  }

  if (opts?.repairPulse !== undefined) {
    const a = 0.45 + 0.55 * Math.sin(opts.repairPulse * 0.008);
    c.fillStyle = `rgba(245, 158, 11, ${a.toFixed(2)})`;
    c.beginPath();
    c.arc(2.5, 0, 3.1, 0, Math.PI * 2);
    c.fill();
  }

  c.restore();
}

export function drawTopDownTrailer(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  trailerType: string
) {
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);

  const len = 24;
  const wid = 7.4;

  c.fillStyle = 'rgba(2, 6, 23, 0.28)';
  c.fillRect(-len / 2 + 1.2, -wid / 2 + 1.4, len, wid);

  const kind = (trailerType || 'curtain').toLowerCase();
  if (kind.includes('reefer') || kind.includes('cold')) {
    c.fillStyle = '#f8fafc';
    c.fillRect(-len / 2, -wid / 2, len, wid);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 0.7;
    c.strokeRect(-len / 2, -wid / 2, len, wid);
    c.fillStyle = '#0284c7';
    c.fillRect(-len / 2, -wid / 2, len, 1.3);
    c.fillRect(-len / 2, wid / 2 - 1.3, len, 1.3);
    c.fillStyle = '#cbd5e1';
    c.fillRect(len / 2 - 2.6, -wid * 0.36, 2.4, wid * 0.72);
  } else if (kind.includes('tank')) {
    c.fillStyle = '#475569';
    c.fillRect(-len / 2, -wid * 0.38, len, wid * 0.76);
    const tg = c.createLinearGradient(0, -wid / 2, 0, wid / 2);
    tg.addColorStop(0, '#94a3b8');
    tg.addColorStop(0.45, '#f8fafc');
    tg.addColorStop(1, '#64748b');
    c.fillStyle = tg;
    c.beginPath();
    c.roundRect(-len / 2 + 0.6, -wid * 0.44, len - 1.2, wid * 0.88, 3);
    c.fill();
    c.fillStyle = '#334155';
    for (const hx of [-6, 0, 6]) {
      c.beginPath();
      c.arc(hx, 0, 1.1, 0, Math.PI * 2);
      c.fill();
    }
  } else if (kind.includes('flat') || kind.includes('low') || kind.includes('heavy')) {
    c.fillStyle = '#78350f';
    c.fillRect(-len / 2, -wid / 2, len, wid);
    c.strokeStyle = '#d97706';
    c.lineWidth = 0.8;
    c.strokeRect(-len / 2, -wid / 2, len, wid);
    c.fillStyle = '#64748b';
    c.fillRect(-7, -2.1, 14, 4.2);
    c.fillStyle = '#facc15';
    c.fillRect(-5, -wid / 2, 1, wid);
    c.fillRect(4, -wid / 2, 1, wid);
  } else if (kind.includes('container') || kind.includes('iso')) {
    c.fillStyle = '#0369a1';
    c.fillRect(-len / 2, -wid / 2, len, wid);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 0.6;
    for (let sx = -len / 2 + 2; sx < len / 2 - 1; sx += 3) {
      c.beginPath();
      c.moveTo(sx, -wid / 2 + 0.5);
      c.lineTo(sx, wid / 2 - 0.5);
      c.stroke();
    }
  } else {
    c.fillStyle = '#e2e8f0';
    c.fillRect(-len / 2, -wid / 2, len, wid);
    c.strokeStyle = '#64748b';
    c.lineWidth = 0.7;
    c.strokeRect(-len / 2, -wid / 2, len, wid);
    c.fillStyle = '#1d4ed8';
    c.fillRect(-len / 2 + 2, -1.2, len - 4, 2.4);
  }

  c.restore();
}

function drawArticulatedRig(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  cabAngle: number,
  trailerAngle: number,
  cabColor: string,
  trailerColor: string,
  opts?: { reversing?: boolean; braking?: boolean; blink?: boolean }
) {
  // Trailer pivots behind the fifth-wheel pin located slightly behind tractor center
  c.save();
  c.translate(x, y);

  // Trailer segment
  c.save();
  c.rotate(trailerAngle);
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(-20, -3.5 + 1.5, 22, 7.2);
  c.fillStyle = trailerColor;
  c.fillRect(-20, -3.6, 21.5, 7.2);
  c.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  c.lineWidth = 0.7;
  c.strokeRect(-20, -3.6, 21.5, 7.2);
  // Roof stripe
  c.fillStyle = '#1d4ed8';
  c.fillRect(-18, -1.1, 17, 2.2);

  // Reverse hazards / backup lights when backing into dock door
  if (opts?.reversing && opts.blink) {
    c.fillStyle = '#f59e0b';
    c.beginPath();
    c.arc(-20, -3.2, 1.5, 0, Math.PI * 2);
    c.arc(-20, 3.2, 1.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillRect(-20.6, -1.5, 1.2, 3);
  } else if (opts?.braking) {
    c.fillStyle = '#ef4444';
    c.fillRect(-20.5, -3.2, 1.3, 6.4);
  }
  c.restore();

  // Tractor cab segment
  c.save();
  c.rotate(cabAngle);
  c.fillStyle = 'rgba(0,0,0,0.32)';
  c.fillRect(-2, -3.4 + 1.4, 10, 7.2);
  c.fillStyle = cabColor;
  c.beginPath();
  c.roundRect(-2, -3.6, 10, 7.2, 1.8);
  c.fill();
  c.fillStyle = '#0f172a';
  c.fillRect(5.1, -2.6, 1.8, 5.2);
  // Headlights
  c.fillStyle = '#fef08a';
  c.fillRect(7.6, -2.8, 0.9, 1.4);
  c.fillRect(7.6, 1.4, 0.9, 1.4);
  c.restore();

  c.restore();
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

/**
 * Animates a realistic company semi-truck performing a full terminal workflow:
 * 1) Exits East Highway via North-East off-ramp -> pauses at Inbound Gate Scale
 * 2) Drives inside the private compound to the Cross-Dock Apron
 * 3) Swings around and REVERSES (backs up with hazard lights) into Dock Door 04
 * 4) Loads freight at Door 04 (with live dock loading progress indicator)
 * 5) Pulls forward, clears Outbound Scale Gate, and merges back onto the East Highway!
 */
export function drawDockToHighwayCycle(c: CanvasRenderingContext2D, now: number) {
  const hwLaneX = HW_CENTER_X - HW_WIDTH * 0.36; // ~479.3
  const spineX = 278;
  const eastRoadX = RING_RIGHT; // 434
  const dockBayY = 562; // Dock Door 04 centerline
  const dockStopX = 219; // Trailer rear kisses Door 04 at x=199

  // Two staggered rigs on a 24-second loop so the yard feels continuously alive
  const cycleSec = 24;
  const rigs = [
    { offset: 0, cabColor: '#facc15', trailerColor: '#f8fafc' },
    { offset: 12, cabColor: '#38bdf8', trailerColor: '#e2e8f0' },
  ];

  for (let idx = 0; idx < rigs.length; idx++) {
    const r = rigs[idx];
    const t = ((now / 1000 + r.offset) % cycleSec) / cycleSec; // 0..1

    let x = hwLaneX;
    let y = 0;
    let cabAng = Math.PI / 2;
    let trlAng = Math.PI / 2;
    let reversing = false;
    let braking = false;
    let loadingProgress: number | null = null;

    if (t < 0.08) {
      // 1. Cruise straight South along East Highway from beyond north viewport to Inbound Gate Y
      const p = t / 0.08;
      x = hwLaneX;
      y = lerp(-320, GATE_IN_Y, p);
      cabAng = Math.PI / 2;
      trlAng = Math.PI / 2;
    } else if (t < 0.14) {
      // 2. Crisp 90-degree turn straight West onto Inbound Gate Road, pause at Scale, enter compound
      const p = (t - 0.08) / 0.06;
      if (p < 0.35) {
        const sub = p / 0.35;
        x = lerp(hwLaneX, 454, sub);
        y = GATE_IN_Y;
        cabAng = lerpAngle(Math.PI / 2, Math.PI, Math.min(1, sub * 1.8));
        trlAng = lerpAngle(Math.PI / 2, Math.PI, Math.min(1, sub * 1.3));
      } else if (p < 0.55) {
        x = 454;
        y = GATE_IN_Y;
        cabAng = Math.PI;
        trlAng = Math.PI;
        braking = true;
      } else {
        const sub = (p - 0.55) / 0.45;
        x = lerp(454, eastRoadX, sub);
        y = GATE_IN_Y;
        cabAng = Math.PI;
        trlAng = Math.PI;
      }
    } else if (t < 0.23) {
      // 3. Drive south on East Road to y=472, then West across Haulway to Central Spine x=278
      const p = (t - 0.14) / 0.09;
      if (p < 0.42) {
        const sub = p / 0.42;
        x = eastRoadX;
        y = lerp(GATE_IN_Y, 472, sub);
        cabAng = Math.PI / 2;
        trlAng = Math.PI / 2;
      } else {
        const sub = (p - 0.42) / 0.58;
        x = lerp(eastRoadX, spineX, sub);
        y = 472;
        cabAng = Math.PI;
        trlAng = Math.PI;
      }
    } else if (t < 0.31) {
      // 4. Turn south onto Spine & position nose-East on Cross-Dock Apron ready to back into Door 04
      const p = (t - 0.23) / 0.08;
      if (p < 0.55) {
        const sub = p / 0.55;
        x = spineX;
        y = lerp(472, dockBayY, sub);
        cabAng = Math.PI / 2;
        trlAng = Math.PI / 2;
      } else {
        const sub = (p - 0.55) / 0.45;
        x = lerp(spineX, 256, sub);
        y = dockBayY;
        cabAng = lerpAngle(Math.PI / 2, 0, sub);
        trlAng = lerpAngle(Math.PI / 2, 0, Math.max(0, sub - 0.15) / 0.85);
      }
    } else if (t < 0.41) {
      // 5. BACK UP WEST straight into Cross-Dock Door 04 (with blinking reverse hazards!)
      const p = (t - 0.31) / 0.1;
      x = lerp(256, dockStopX, p);
      y = dockBayY;
      cabAng = 0;
      trlAng = 0;
      reversing = true;
    } else if (t < 0.62) {
      // 6. Docked & Loading Freight at Door 04
      x = dockStopX;
      y = dockBayY;
      cabAng = 0;
      trlAng = 0;
      loadingProgress = (t - 0.41) / 0.21;
    } else if (t < 0.70) {
      // 7. Pull forward out of Door 04 onto Central Spine & head south to y=668
      const p = (t - 0.62) / 0.08;
      if (p < 0.45) {
        const sub = p / 0.45;
        x = lerp(dockStopX, spineX, sub);
        y = dockBayY;
        cabAng = 0;
        trlAng = 0;
      } else {
        const sub = (p - 0.45) / 0.55;
        x = spineX;
        y = lerp(dockBayY, 668, sub);
        cabAng = lerpAngle(0, Math.PI / 2, Math.min(1, sub * 2.2));
        trlAng = lerpAngle(0, Math.PI / 2, Math.min(1, sub * 1.6));
      }
    } else if (t < 0.82) {
      // 8. Drive East along y=668 & South down East Road to Outbound Scale Gate (y=892)
      const p = (t - 0.70) / 0.12;
      if (p < 0.45) {
        const sub = p / 0.45;
        x = lerp(spineX, eastRoadX, sub);
        y = 668;
        cabAng = 0;
        trlAng = 0;
      } else {
        const sub = (p - 0.45) / 0.55;
        x = eastRoadX;
        y = lerp(668, GATE_OUT_Y, sub);
        cabAng = Math.PI / 2;
        trlAng = Math.PI / 2;
      }
    } else if (t < 0.89) {
      // 9. Turn 90-degrees East onto straight Outbound Gate Road, pause at Scale, drive to Highway
      const p = (t - 0.82) / 0.07;
      if (p < 0.3) {
        x = eastRoadX;
        y = GATE_OUT_Y;
        cabAng = lerpAngle(Math.PI / 2, 0, p / 0.3);
        trlAng = cabAng;
        braking = true;
      } else {
        const sub = (p - 0.3) / 0.7;
        x = lerp(eastRoadX, hwLaneX, sub);
        y = GATE_OUT_Y;
        cabAng = 0;
        trlAng = 0;
      }
    } else {
      // 10. Turn 90-degrees South onto East Highway and drive straight past south viewport edge
      const p = (t - 0.89) / 0.11;
      x = hwLaneX;
      y = lerp(GATE_OUT_Y, 1460, p);
      cabAng = lerpAngle(0, Math.PI / 2, Math.min(1, p * 6));
      trlAng = lerpAngle(0, Math.PI / 2, Math.min(1, p * 4.5));
    }

    const blink = Math.floor(now / 260) % 2 === 0;
    drawArticulatedRig(c, x, y, cabAng, trlAng, r.cabColor, r.trailerColor, {
      reversing,
      braking,
      blink,
    });

    // Live dock door loading progress bar above Door 04 while loading
    if (loadingProgress !== null) {
      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.85)';
      c.fillRect(191, dockBayY - 7, 4, 14);
      c.fillStyle = loadingProgress > 0.8 ? '#22c55e' : '#f59e0b';
      c.fillRect(191.5, dockBayY - 6 + 12 * (1 - loadingProgress), 3, 12 * loadingProgress);
      c.restore();
    }
  }
}

export function drawLiveYardStaging(
  c: CanvasRenderingContext2D,
  yard: YardSnapshot,
  tractorStalls: ReadonlyArray<{ cx: number; cy: number; angle: number }>,
  trailerStalls: ReadonlyArray<{ cx: number; cy: number; angle: number }>,
  dockBays: ReadonlyArray<{ cx: number; cy: number; angle: number }>,
  serviceBays: ReadonlyArray<{ cx: number; cy: number; angle: number }>,
  showroomStalls: ReadonlyArray<{ cx: number; cy: number; angle: number }>,
  now: number
) {
  // 1. Idle tractors parked in South-West Bobtail Staging Pad
  const parkedTractors = Math.min(tractorStalls.length, Math.max(0, yard.idleTrucks));
  for (let i = 0; i < parkedTractors; i++) {
    const st = tractorStalls[i];
    drawTopDownTractor(c, st.cx, st.cy, st.angle, TRACTOR_LIVERIES[i % TRACTOR_LIVERIES.length]);
  }

  // 2. Trucks undergoing repair in Maintenance Garage Bays
  const inRepair = Math.min(serviceBays.length, Math.max(0, yard.repairTrucks));
  for (let i = 0; i < inRepair; i++) {
    const st = serviceBays[i];
    drawTopDownTractor(c, st.cx, st.cy, st.angle, '#f97316', { repairPulse: now });
  }

  // 3. Owned trailers staged in Drop-and-Hook Yard + Dock Doors 01..03 (Bay 04 stays open for live backup cycle!)
  const trailers = yard.trailerTypes.length ? yard.trailerTypes : ['curtain'];
  const yardTrailers = Math.min(trailerStalls.length, trailers.length);
  for (let i = 0; i < yardTrailers; i++) {
    const st = trailerStalls[i];
    drawTopDownTrailer(c, st.cx, st.cy, st.angle, trailers[i]);
  }

  const staticDockSlots = dockBays.slice(0, 3);
  const dockCount = Math.min(staticDockSlots.length, Math.max(1, trailers.length));
  for (let i = 0; i < dockCount; i++) {
    const st = staticDockSlots[i];
    drawTopDownTrailer(c, st.cx, st.cy, st.angle, trailers[i % trailers.length]);
  }

  // 4. Dealership display tractors in front showroom bays
  const showroomColors = ['#38bdf8', '#f8fafc', '#475569'];
  for (let i = 0; i < showroomStalls.length; i++) {
    const st = showroomStalls[i];
    drawTopDownTractor(c, st.cx, st.cy, st.angle, showroomColors[i % showroomColors.length], {
      showroom: true,
    });
  }

  // 5. Live animated trucks backing into Dock Door 04, loading, and driving out to the highway
  drawDockToHighwayCycle(c, now);
}
