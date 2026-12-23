import { CityBuilding3D, getCityBuildings } from './map3d-scene';
import {
  CityWorldData,
  FUEL_TANKS,
  HW_CENTER_X,
  HW_WIDTH,
  WORLD_H,
  WORLD_W,
  generateCityWorldData,
} from './map2d-city-data';
import { drawInfiniteEastHighway, drawRealisticOcean, renderStaticCityCanvas } from './map2d-city-draw';
import { drawCityOverpassBridges } from './map2d-surrounding-city';
import { createCityTrafficController } from './map2d-traffic';
import {
  DEFAULT_YARD_SNAPSHOT,
  YardSnapshot,
  YardTruckPhase,
  drawLiveYardStaging,
  syncPlayerDockAssignments,
} from './map2d-yard-draw';
import { computeDaylightState, computeGameSimClock } from '../../domain/simulation/solar';
import {
  drawCompoundAtmosphereAndLights,
  drawDynamicBuildingShadows,
  drawOceanLightShimmer,
} from './map2d-daylight';

export type { YardSnapshot };

export interface City2DController {
  mount: (container: HTMLElement, companyName: string, onSelectBuilding: (b: CityBuilding3D) => void) => void;
  updateState: (activeCount: number, selectedId: string | null, yard?: YardSnapshot) => void;
  setSnapshotProvider: (provider: (() => YardSnapshot) | null) => void;
  resetCamera: () => void;
  dispose: () => void;
}

export function createCity2DController(): City2DController {
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let hostEl: HTMLElement | null = null;
  let animId: number | null = null;
  let buildings: CityBuilding3D[] = [];
  let selectedId: string | null = null;
  let activeCount = 0;
  let yardSnapshot: YardSnapshot = { ...DEFAULT_YARD_SNAPSHOT };
  let onSelectCb: ((b: CityBuilding3D) => void) | null = null;
  let snapshotProvider: (() => YardSnapshot) | null = null;

  let worldData: CityWorldData | null = null;
  let baseCanvas: HTMLCanvasElement | null = null;
  const trafficCtrl = createCityTrafficController();
  const playerDockMap = new Map<number, number>(); // truckId -> dockBayIndex
  const prevTruckPhases = new Map<number, YardTruckPhase>();

  let zoom = 1.0;
  let panX = 0;
  let panY = 0;
  let initializedCam = false;

  function ensureWorld() {
    if (!worldData) worldData = generateCityWorldData();
    if (!baseCanvas) baseCanvas = renderStaticCityCanvas(worldData);
  }

  function reconcilePlayerDockTransitions(nextYard: YardSnapshot) {
    ensureWorld();
    const dockBays = worldData?.dockBays || [];

    // 1. Detect trucks that just transitioned from 'loading' -> 'driving_out' (or 'on_road' while leaving)
    for (const truck of nextYard.trucks) {
      const prev = prevTruckPhases.get(truck.id);
      const justFinishedLoading =
        prev === 'loading' && (truck.phase === 'driving_out' || truck.phase === 'on_road');
      if (justFinishedLoading) {
        const bayIdx = playerDockMap.get(truck.id) ?? 0;
        trafficCtrl.launchPlayerDeparture(
          {
            truckId: truck.id,
            dockBayIdx: bayIdx,
            cabColor: truck.cabColor,
            trailerType: truck.trailerType,
          },
          dockBays
        );
      }
      prevTruckPhases.set(truck.id, truck.phase);
    }

    // Drop removed/sold trucks from phase memory
    const liveIds = new Set(nextYard.trucks.map((t) => t.id));
    for (const id of Array.from(prevTruckPhases.keys())) {
      if (!liveIds.has(id)) {
        prevTruckPhases.delete(id);
        playerDockMap.delete(id);
      }
    }

    // 2. Sync stable bay assignments for currently loading/unloading player trucks
    syncPlayerDockAssignments(nextYard.trucks, dockBays.length, playerDockMap);
  }

  function getTransform(w: number, h: number) {
    const isPortrait = h >= w;
    const baseFit = isPortrait
      ? Math.max(w / WORLD_W, h / (WORLD_H * 1.06))
      : Math.min(w / (WORLD_W * 0.96), h / (WORLD_H * 0.88));
    const drawScale = baseFit * zoom;
    const originX = w * 0.5 - WORLD_W * 0.49 * drawScale + panX;
    const originY = h * 0.5 - WORLD_H * 0.5 * drawScale + panY;
    return { drawScale, originX, originY };
  }

  function clampPan(w: number, h: number) {
    const { drawScale } = getTransform(w, h);
    const maxPanX = Math.max(80, (WORLD_W * drawScale - w * 0.55) * 0.5 + 110);
    const maxPanY = Math.max(100, (WORLD_H * drawScale - h * 0.5) * 0.5 + 110);
    panX = Math.max(-maxPanX, Math.min(maxPanX, panX));
    panY = Math.max(-maxPanY, Math.min(maxPanY, panY));
  }

  function worldToScreen(wx: number, wy: number, w: number, h: number) {
    const { drawScale, originX, originY } = getTransform(w, h);
    return {
      x: originX + wx * drawScale,
      y: originY + wy * drawScale,
    };
  }

  function resetCamera() {
    zoom = 1.0;
    panX = 0;
    panY = 0;
  }

  function drawContainerShip(c: CanvasRenderingContext2D, now: number) {
    const cx = 46;
    const bob = Math.sin(now * 0.0014) * 1.2;
    c.save();
    c.translate(cx, 620 + bob);

    c.fillStyle = 'rgba(6, 18, 28, 0.35)';
    c.beginPath();
    c.moveTo(4, -124);
    c.quadraticCurveTo(25, -70, 24, 108);
    c.lineTo(18, 130);
    c.lineTo(-14, 130);
    c.lineTo(-20, 108);
    c.quadraticCurveTo(-21, -70, 4, -124);
    c.fill();

    c.fillStyle = '#b91c1c';
    c.beginPath();
    c.moveTo(0, -128);
    c.quadraticCurveTo(21, -72, 20, 108);
    c.lineTo(14, 128);
    c.lineTo(-14, 128);
    c.lineTo(-20, 108);
    c.quadraticCurveTo(-21, -72, 0, -128);
    c.fill();

    c.fillStyle = '#223347';
    c.beginPath();
    c.moveTo(0, -120);
    c.quadraticCurveTo(17, -68, 16, 106);
    c.lineTo(12, 123);
    c.lineTo(-12, 123);
    c.lineTo(-16, 106);
    c.quadraticCurveTo(-17, -68, 0, -120);
    c.fill();

    const rowCols: ReadonlyArray<ReadonlyArray<string>> = [
      ['#0284c7', '#ea580c'],
      ['#1d4ed8', '#f59e0b'],
      ['#059669', '#dc2626'],
      ['#0ea5e9', '#1d4ed8'],
      ['#059669', '#0284c7'],
      ['#ea580c', '#059669'],
      ['#dc2626', '#eab308'],
      ['#0284c7', '#ea580c'],
      ['#059669', '#1d4ed8'],
      ['#ea580c', '#0284c7'],
    ];
    for (let r = 0; r < rowCols.length; r++) {
      c.fillStyle = rowCols[r][0];
      c.fillRect(-13, -84 + r * 14, 12, 11.5);
      c.fillStyle = rowCols[r][1];
      c.fillRect(1, -84 + r * 14, 12, 11.5);
    }

    c.fillStyle = '#f8fafc';
    c.fillRect(-13, 68, 26, 38);
    c.fillStyle = '#1e293b';
    c.fillRect(-11, 72, 22, 6);
    c.fillStyle = '#ea580c';
    c.fillRect(-5, 86, 10, 11);
    c.restore();

    for (const cy of [548, 594, 640, 690]) {
      c.save();
      c.fillStyle = 'rgba(6, 20, 32, 0.25)';
      c.fillRect(28, cy + 4, 62, 5);
      c.fillStyle = '#f97316';
      c.fillRect(26, cy, 62, 4.5);
      c.fillStyle = '#f8fafc';
      c.fillRect(40, cy - 1.5, 8, 7.5);
      c.fillRect(66, cy - 1.5, 6, 7.5);
      c.restore();
    }
  }

  function drawTankerShip(c: CanvasRenderingContext2D, now: number) {
    const cx = 46;
    const bob = Math.sin(now * 0.0012 + 1.8) * 1.1;
    c.save();
    c.translate(cx, 916 + bob);

    c.fillStyle = 'rgba(6, 18, 28, 0.34)';
    c.beginPath();
    c.moveTo(4, -110);
    c.quadraticCurveTo(22, -58, 21, 92);
    c.lineTo(14, 110);
    c.lineTo(-14, 110);
    c.lineTo(-20, 92);
    c.quadraticCurveTo(-20, -58, 4, -110);
    c.fill();

    c.fillStyle = '#475569';
    c.beginPath();
    c.moveTo(0, -112);
    c.quadraticCurveTo(19, -60, 18, 92);
    c.lineTo(12, 108);
    c.lineTo(-12, 108);
    c.lineTo(-18, 92);
    c.quadraticCurveTo(-19, -60, 0, -112);
    c.fill();

    c.fillStyle = '#2d3b4e';
    c.beginPath();
    c.moveTo(0, -104);
    c.quadraticCurveTo(14, -56, 13, 88);
    c.lineTo(10, 102);
    c.lineTo(-10, 102);
    c.lineTo(-13, 88);
    c.quadraticCurveTo(-14, -56, 0, -104);
    c.fill();

    c.strokeStyle = '#f59e0b';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-4, -80);
    c.lineTo(-4, 60);
    c.moveTo(4, -80);
    c.lineTo(4, 60);
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 1;
    for (let y = -62; y < 56; y += 22) {
      c.beginPath();
      c.moveTo(-12, y);
      c.lineTo(12, y);
      c.stroke();
    }

    c.fillStyle = '#f8fafc';
    c.fillRect(-11, 60, 22, 34);
    c.fillStyle = '#dc2626';
    c.fillRect(-5, 72, 10, 10);
    c.restore();
  }

  function drawTugBoats(c: CanvasRenderingContext2D, now: number) {
    const bob1 = Math.sin(now * 0.002) * 1.4;
    const drawTinyBoat = (x: number, y: number, horizontal: boolean) => {
      c.save();
      c.translate(x, y);
      if (horizontal) c.rotate(Math.PI / 2);
      c.fillStyle = '#b91c1c';
      c.beginPath();
      c.roundRect(-4.5, -10, 9, 20, 4);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.fillRect(-2.8, -5, 5.6, 10);
      c.restore();
    };
    drawTinyBoat(24 + bob1 * 0.4, 430, true);
    drawTinyBoat(21, 1094 + bob1 * 0.5, false);
  }

  function drawFuelBunkerGauge(c: CanvasRenderingContext2D) {
    const ratio = Math.max(0.05, Math.min(1, yardSnapshot.fuelRatio));
    const col = ratio > 0.35 ? '#22c55e' : ratio > 0.15 ? '#f59e0b' : '#ef4444';
    c.save();
    c.lineWidth = 2.0;
    c.strokeStyle = col;
    for (const tk of FUEL_TANKS) {
      c.beginPath();
      c.arc(tk.x, tk.y, tk.r + 1.8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      c.stroke();
    }
    c.restore();
  }

  function renderFrame(now: number) {
    if (!canvas || !ctx) return;
    ensureWorld();
    if (!baseCanvas || !worldData) return;

    const c = ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = canvas.clientWidth || 390;
    const h = canvas.clientHeight || 720;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    c.save();
    c.scale(dpr, dpr);

    const { drawScale, originX, originY } = getTransform(w, h);
    const visMinX = -originX / drawScale - 60;
    const visMinY = -originY / drawScale - 60;
    const visMaxX = (w - originX) / drawScale + 60;
    const visMaxY = (h - originY) / drawScale + 60;

    const simClock = computeGameSimClock(yardSnapshot, Date.now());
    const daylight = computeDaylightState(simClock.simHour);
    const beamIntensity = daylight.nightFactor;

    c.save();
    c.translate(originX, originY);
    c.scale(drawScale, drawScale);

    // 1. Boundless animated ocean + sun/moon reflection shimmer
    drawRealisticOcean(c, visMinX, visMinY, visMaxX, visMaxY, now);
    drawOceanLightShimmer(c, daylight, visMinX, visMinY, visMaxX, visMaxY, now);

    // 2. Expanded HQ terminal island, 6-bay cross-dock, 24-stall fleet lot & haulways
    c.drawImage(baseCanvas, 0, 0);

    // 2.5 Moving sun-driven directional cast shadows across compound buildings, tanks & city blocks
    drawDynamicBuildingShadows(c, daylight, worldData);

    // 3. Elevated 4-lane East Highway
    drawInfiniteEastHighway(c, visMinY, visMaxY);

    // Breakwater navigation beacons (brighter halo bloom during dusk/night)
    const pulse = 0.65 + 0.35 * Math.sin(now * 0.004);
    const beaconBoost = 1 + daylight.nightFactor * 0.85;
    const beacon = (x: number, y: number, glow: string, core: string) => {
      c.fillStyle = glow.replace('{a}', Math.min(0.75, 0.36 * pulse * beaconBoost).toFixed(2));
      c.beginPath();
      c.arc(x, y, 11 * (0.9 + 0.18 * pulse) * (1 + daylight.nightFactor * 0.55), 0, Math.PI * 2);
      c.fill();
      c.fillStyle = core;
      c.beginPath();
      c.arc(x, y, 3.8, 0, Math.PI * 2);
      c.fill();
    };
    beacon(14, 336, 'rgba(34,197,94,{a})', '#4ade80');
    beacon(14, 1170, 'rgba(239,68,68,{a})', '#f87171');

    // Ro-Ro harbor ships & cranes
    drawContainerShip(c, now);
    drawTankerShip(c, now);
    drawTugBoats(c, now);

    // Fuel bunker tank gauge rings + exact 1-to-1 player yard staging + dock loading telemetry
    drawFuelBunkerGauge(c);
    drawLiveYardStaging(
      c,
      yardSnapshot,
      worldData.tractorStalls,
      worldData.trailerStalls,
      worldData.dockBays,
      worldData.serviceBays,
      worldData.showroomStalls,
      playerDockMap,
      now,
      beamIntensity
    );

    // Selected facility perimeter highlight
    if (selectedId && worldData.landmarks[selectedId]) {
      const lm = worldData.landmarks[selectedId];
      c.save();
      c.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      c.lineWidth = 2.2;
      c.setLineDash([6, 3]);
      c.beginPath();
      c.roundRect(lm.x - 2, lm.y - 2, lm.w + 4, lm.h + 4, 6);
      c.stroke();
      c.restore();
    }

    // Directed collision-free compound traffic, highway traffic, then overpass bridges & city cars
    trafficCtrl.drawInternal(c, now, beamIntensity);
    trafficCtrl.drawHighway(c, now, beamIntensity);
    drawCityOverpassBridges(c);
    trafficCtrl.drawUrban(c, now, beamIntensity);

    // Subtle gold indicator halo for active en-route company trucks passing along the highway
    const activeMarkers = Math.min(3, Math.max(0, activeCount));
    for (let i = 0; i < activeMarkers; i++) {
      const span = WORLD_H + 640;
      const fy = (WORLD_H + 320) - ((now * 0.022 + i * 480) % span);
      const fx = i % 2 === 0 ? HW_CENTER_X + HW_WIDTH * 0.36 : HW_CENTER_X - HW_WIDTH * 0.36;
      c.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(fx, fy, 9 + 1.5 * Math.sin(now * 0.005 + i), 0, Math.PI * 2);
      c.stroke();
    }

    c.restore();

    // Screen-wide simulation time-of-day atmospheric color grading + night yard/highway lights
    drawCompoundAtmosphereAndLights(
      c,
      daylight,
      worldData,
      { drawScale, originX, originY },
      w,
      h,
      visMinY,
      visMaxY
    );
    c.restore();

    // Sync HTML interactive facility pins
    for (const b of buildings) {
      const pinEl = document.getElementById(`pin3d-${b.id}`);
      if (!pinEl) continue;
      const lm = worldData.landmarks[b.id];
      const sp = worldToScreen(lm ? lm.pinX : b.nx * WORLD_W, lm ? lm.pinY : b.nz * WORLD_H, w, h);
      if (sp.x < -40 || sp.x > w + 40 || sp.y < -40 || sp.y > h + 40) {
        pinEl.style.display = 'none';
      } else {
        pinEl.style.display = 'flex';
        pinEl.style.transform = `translate3d(${sp.x}px, ${sp.y}px, 0) translate(-50%, -50%)`;
      }
    }
  }

  function mount(container: HTMLElement, companyName: string, onSelectBuilding: (b: CityBuilding3D) => void) {
    if (hostEl === container && canvas && canvas.isConnected) return;
    dispose();
    hostEl = container;
    onSelectCb = onSelectBuilding;
    buildings = getCityBuildings(companyName);
    ensureWorld();
    container.innerHTML = '';

    canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);
    ctx = canvas.getContext('2d');

    if (!initializedCam) {
      resetCamera();
      initializedCam = true;
    }

    const pointers = new Map<number, { x: number; y: number }>();
    let prevDist = 0;
    let prevMid: { x: number; y: number } | null = null;
    let dragDist = 0;

    canvas.addEventListener('pointerdown', (e) => {
      canvas?.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragDist = 0;
      prevDist = 0;
      prevMid = null;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId) || !canvas) return;
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragDist += Math.abs(dx) + Math.abs(dy);

      const w = canvas.clientWidth || 390;
      const h = canvas.clientHeight || 720;
      if (pointers.size === 1) {
        panX += dx;
        panY += dy;
        clampPan(w, h);
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        if (prevDist > 0 && prevMid) {
          const factor = dist / Math.max(10, prevDist);
          zoom = Math.max(0.85, Math.min(3.6, zoom * factor));
          panX += mid.x - prevMid.x;
          panY += mid.y - prevMid.y;
          clampPan(w, h);
        }
        prevDist = dist;
        prevMid = mid;
      }
    });

    canvas.addEventListener('pointerup', (e) => {
      if (pointers.size === 1 && dragDist < 10 && canvas && worldData) {
        const rect = canvas.getBoundingClientRect();
        const tx = e.clientX - rect.left;
        const ty = e.clientY - rect.top;
        const w = rect.width;
        const h = rect.height;
        let hit: CityBuilding3D | null = null;
        let bestD = 38;
        for (const b of buildings) {
          const lm = worldData.landmarks[b.id];
          const sp = worldToScreen(lm ? lm.pinX : b.nx * WORLD_W, lm ? lm.pinY : b.nz * WORLD_H, w, h);
          const d = Math.hypot(sp.x - tx, sp.y - ty);
          if (d < bestD) {
            bestD = d;
            hit = b;
          }
        }
        if (hit && onSelectCb) {
          onSelectCb(hit);
        }
      }
      pointers.delete(e.pointerId);
      if (pointers.size < 2) {
        prevDist = 0;
        prevMid = null;
      }
    });

    canvas.addEventListener('pointercancel', (e) => {
      pointers.delete(e.pointerId);
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (!canvas) return;
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        zoom = Math.max(0.85, Math.min(3.6, zoom * factor));
        clampPan(canvas.clientWidth || 390, canvas.clientHeight || 720);
      },
      { passive: false }
    );

    let lastT = performance.now();
    let lastDraw = 0;
    let lastSnapPoll = 0;

    const tick = (now: number) => {
      if (!canvas || !canvas.isConnected) {
        animId = null;
        return;
      }
      animId = requestAnimationFrame(tick);
      if (now - lastDraw < 28) return;
      lastDraw = now;

      const dt = Math.min(0.08, (now - lastT) / 1000);
      lastT = now;

      if (snapshotProvider && now - lastSnapPoll >= 400) {
        lastSnapPoll = now;
        const fresh = snapshotProvider();
        yardSnapshot = fresh;
        activeCount = fresh.activeTrucks;
        reconcilePlayerDockTransitions(fresh);
      }

      if (worldData) {
        const reservedBays = new Set<number>(playerDockMap.values());
        trafficCtrl.tick(dt, now, worldData.dockBays, reservedBays);
      }

      renderFrame(now);
    };

    animId = requestAnimationFrame(tick);
  }

  function setSnapshotProvider(provider: (() => YardSnapshot) | null) {
    snapshotProvider = provider;
  }

  function updateState(nextActiveCount: number, nextSelectedId: string | null, nextYard?: YardSnapshot) {
    activeCount = nextActiveCount;
    selectedId = nextSelectedId;
    if (nextYard) {
      yardSnapshot = nextYard;
      reconcilePlayerDockTransitions(nextYard);
    }
  }

  function dispose() {
    if (animId !== null) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    canvas = null;
    ctx = null;
    hostEl = null;
  }

  return { mount, updateState, setSnapshotProvider, resetCamera, dispose };
}
