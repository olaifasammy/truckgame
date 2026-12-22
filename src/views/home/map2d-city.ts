import { CityBuilding3D, getCityBuildings } from './map3d-scene';
import {
  CityWorldData,
  H_HAUL_LANES,
  HW_CENTER_X,
  HW_WIDTH,
  RING_BOTTOM,
  RING_LEFT,
  RING_RIGHT,
  RING_TOP,
  V_HAUL_LANES,
  WORLD_H,
  WORLD_W,
  generateCityWorldData,
} from './map2d-city-data';
import { drawInfiniteEastHighway, drawRealisticOcean, renderStaticCityCanvas } from './map2d-city-draw';
import { DEFAULT_YARD_SNAPSHOT, YardSnapshot, drawLiveYardStaging } from './map2d-yard-draw';

export type { YardSnapshot };

export interface City2DController {
  mount: (container: HTMLElement, companyName: string, onSelectBuilding: (b: CityBuilding3D) => void) => void;
  updateState: (activeCount: number, selectedId: string | null, yard?: YardSnapshot) => void;
  resetCamera: () => void;
  dispose: () => void;
}

interface TrafficAgent {
  dir: 'N' | 'S' | 'E' | 'W';
  road: number; // world px centerline
  isHighway: boolean;
  lane: number; // 0 outer, 1 inner
  pos: number;  // world px coordinate along travel axis
  speed: number;
  baseSpeed: number;
  kind: 'semi' | 'spotter' | 'pickup' | 'van';
  color: string;
  trailerColor: string;
  braking: boolean;
}

export function createCity2DController(): City2DController {
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let hostEl: HTMLElement | null = null;
  let animId: number | null = null;
  let buildings: CityBuilding3D[] = [];
  let selectedId: string | null = 'COMPANY_HQ';
  let activeCount = 0;
  let yardSnapshot: YardSnapshot = { ...DEFAULT_YARD_SNAPSHOT };
  let onSelectCb: ((b: CityBuilding3D) => void) | null = null;

  let worldData: CityWorldData | null = null;
  let baseCanvas: HTMLCanvasElement | null = null;

  let zoom = 1.0;
  let panX = 0;
  let panY = 0;
  let initializedCam = false;

  const agents: TrafficAgent[] = [
    // East Interstate Freight Highway (runs continuously past reachable north/south bounds)
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 0, pos: -220, speed: 44, baseSpeed: 44, kind: 'semi', color: '#f8fafc', trailerColor: '#e2e8f0', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 260, speed: 44, baseSpeed: 44, kind: 'semi', color: '#0284c7', trailerColor: '#f8fafc', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 540, speed: 56, baseSpeed: 56, kind: 'pickup', color: '#0284c7', trailerColor: '', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 840, speed: 42, baseSpeed: 42, kind: 'semi', color: '#facc15', trailerColor: '#f8fafc', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 1120, speed: 52, baseSpeed: 52, kind: 'van', color: '#e2e8f0', trailerColor: '', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 1420, speed: 43, baseSpeed: 43, kind: 'semi', color: '#475569', trailerColor: '#cbd5e1', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 0, pos: -180, speed: 42, baseSpeed: 42, kind: 'semi', color: '#1d4ed8', trailerColor: '#f1f5f9', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 410, speed: 55, baseSpeed: 55, kind: 'pickup', color: '#eab308', trailerColor: '', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 680, speed: 41, baseSpeed: 41, kind: 'semi', color: '#dc2626', trailerColor: '#f1f5f9', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 950, speed: 54, baseSpeed: 54, kind: 'van', color: '#34d399', trailerColor: '', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 1320, speed: 41, baseSpeed: 41, kind: 'semi', color: '#f97316', trailerColor: '#e2e8f0', braking: false },

    // Internal Terminal Haulway Fleet (yard spotter & shuttle pickups inside the compound)
    { dir: 'N', road: V_HAUL_LANES[0], isHighway: false, lane: 0, pos: 440, speed: 22, baseSpeed: 22, kind: 'spotter', color: '#f97316', trailerColor: '#e2e8f0', braking: false },
    { dir: 'S', road: V_HAUL_LANES[0], isHighway: false, lane: 0, pos: 820, speed: 21, baseSpeed: 21, kind: 'spotter', color: '#f97316', trailerColor: '', braking: false },
    { dir: 'N', road: V_HAUL_LANES[2], isHighway: false, lane: 0, pos: 615, speed: 24, baseSpeed: 24, kind: 'van', color: '#f8fafc', trailerColor: '', braking: false },
    { dir: 'E', road: H_HAUL_LANES[3], isHighway: false, lane: 0, pos: 295, speed: 23, baseSpeed: 23, kind: 'pickup', color: '#38bdf8', trailerColor: '', braking: false },
  ];

  function ensureWorld() {
    if (!worldData) worldData = generateCityWorldData();
    if (!baseCanvas) baseCanvas = renderStaticCityCanvas(worldData);
  }

  function getTransform(w: number, h: number) {
    const isPortrait = h >= w;
    const baseFit = isPortrait
      ? Math.max(w / WORLD_W, h / (WORLD_H * 1.06))
      : Math.min(w / WORLD_W, h / (WORLD_H * 0.78));
    const drawScale = baseFit * zoom;
    const originX = w * 0.5 - WORLD_W * 0.5 * drawScale + panX;
    const originY = h * 0.5 - WORLD_H * 0.54 * drawScale + panY;
    return { drawScale, originX, originY };
  }

  function clampPan(w: number, h: number) {
    const { drawScale } = getTransform(w, h);
    const maxPanX = Math.max(36, (WORLD_W * drawScale - w * 0.65) * 0.5 + 48);
    const maxPanY = Math.max(56, (WORLD_H * drawScale - h * 0.55) * 0.5 + 56);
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
    const cx = 42;
    const bob = Math.sin(now * 0.0014) * 1.2;
    c.save();
    c.translate(cx, 540 + bob);

    c.fillStyle = 'rgba(6, 18, 28, 0.35)';
    c.beginPath();
    c.moveTo(4, -112);
    c.quadraticCurveTo(25, -62, 24, 96);
    c.lineTo(18, 118);
    c.lineTo(-14, 118);
    c.lineTo(-20, 96);
    c.quadraticCurveTo(-21, -62, 4, -112);
    c.fill();

    c.fillStyle = '#b91c1c';
    c.beginPath();
    c.moveTo(0, -116);
    c.quadraticCurveTo(21, -64, 20, 96);
    c.lineTo(14, 116);
    c.lineTo(-14, 116);
    c.lineTo(-20, 96);
    c.quadraticCurveTo(-21, -64, 0, -116);
    c.fill();

    c.fillStyle = '#223347';
    c.beginPath();
    c.moveTo(0, -108);
    c.quadraticCurveTo(17, -60, 16, 94);
    c.lineTo(12, 111);
    c.lineTo(-12, 111);
    c.lineTo(-16, 94);
    c.quadraticCurveTo(-17, -60, 0, -108);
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
    ];
    for (let r = 0; r < rowCols.length; r++) {
      c.fillStyle = rowCols[r][0];
      c.fillRect(-13, -72 + r * 14, 12, 11.5);
      c.fillStyle = rowCols[r][1];
      c.fillRect(1, -72 + r * 14, 12, 11.5);
    }

    c.fillStyle = '#f8fafc';
    c.fillRect(-13, 62, 26, 36);
    c.fillStyle = '#1e293b';
    c.fillRect(-11, 66, 22, 6);
    c.fillStyle = '#ea580c';
    c.fillRect(-5, 80, 10, 11);
    c.restore();

    for (const cy of [474, 514, 558, 608]) {
      c.save();
      c.fillStyle = 'rgba(6, 20, 32, 0.25)';
      c.fillRect(24, cy + 4, 62, 5);
      c.fillStyle = '#f97316';
      c.fillRect(22, cy, 62, 4.5);
      c.fillStyle = '#f8fafc';
      c.fillRect(36, cy - 1.5, 8, 7.5);
      c.fillRect(62, cy - 1.5, 6, 7.5);
      c.restore();
    }
  }

  function drawTankerShip(c: CanvasRenderingContext2D, now: number) {
    const cx = 42;
    const bob = Math.sin(now * 0.0012 + 1.8) * 1.1;
    c.save();
    c.translate(cx, 780 + bob);

    c.fillStyle = 'rgba(6, 18, 28, 0.34)';
    c.beginPath();
    c.moveTo(4, -104);
    c.quadraticCurveTo(22, -54, 21, 86);
    c.lineTo(14, 104);
    c.lineTo(-14, 104);
    c.lineTo(-20, 86);
    c.quadraticCurveTo(-20, -54, 4, -104);
    c.fill();

    c.fillStyle = '#475569';
    c.beginPath();
    c.moveTo(0, -106);
    c.quadraticCurveTo(19, -56, 18, 86);
    c.lineTo(12, 102);
    c.lineTo(-12, 102);
    c.lineTo(-18, 86);
    c.quadraticCurveTo(-19, -56, 0, -106);
    c.fill();

    c.fillStyle = '#2d3b4e';
    c.beginPath();
    c.moveTo(0, -98);
    c.quadraticCurveTo(14, -52, 13, 82);
    c.lineTo(10, 96);
    c.lineTo(-10, 96);
    c.lineTo(-13, 82);
    c.quadraticCurveTo(-14, -52, 0, -98);
    c.fill();

    c.strokeStyle = '#f59e0b';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-4, -76);
    c.lineTo(-4, 56);
    c.moveTo(4, -76);
    c.lineTo(4, 56);
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 1;
    for (let y = -58; y < 52; y += 22) {
      c.beginPath();
      c.moveTo(-12, y);
      c.lineTo(12, y);
      c.stroke();
    }

    c.fillStyle = '#f8fafc';
    c.fillRect(-11, 56, 22, 32);
    c.fillStyle = '#dc2626';
    c.fillRect(-5, 68, 10, 10);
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
    drawTinyBoat(22 + bob1 * 0.4, 424, true);
    drawTinyBoat(19, 868 + bob1 * 0.5, false);
  }

  function drawFuelBunkerGauge(c: CanvasRenderingContext2D) {
    const ratio = Math.max(0.05, Math.min(1, yardSnapshot.fuelRatio));
    const col = ratio > 0.35 ? '#22c55e' : ratio > 0.15 ? '#f59e0b' : '#ef4444';
    const tanks: ReadonlyArray<[number, number, number]> = [
      [382, 518, 11.2],
      [403, 518, 11.2],
      [392, 548, 11.9],
    ];
    c.save();
    c.lineWidth = 1.8;
    c.strokeStyle = col;
    for (const [tx, ty, r] of tanks) {
      c.beginPath();
      c.arc(tx, ty, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      c.stroke();
    }
    c.restore();
  }

  function drawVehicle(c: CanvasRenderingContext2D, x: number, y: number, a: TrafficAgent) {
    c.save();
    c.translate(x, y);
    const angle = a.dir === 'N' ? -Math.PI / 2 : a.dir === 'S' ? Math.PI / 2 : a.dir === 'W' ? Math.PI : 0;
    c.rotate(angle);

    const len = a.kind === 'semi' ? 28 : a.kind === 'spotter' ? 19 : 12.5;
    const wid = a.kind === 'semi' || a.kind === 'spotter' ? 7 : 5.6;

    c.fillStyle = 'rgba(0, 0, 0, 0.32)';
    c.fillRect(-len * 0.5 + 1.4, -wid * 0.5 + 1.6, len, wid);

    if (a.trailerColor && (a.kind === 'semi' || a.kind === 'spotter')) {
      c.fillStyle = a.trailerColor;
      c.fillRect(-len * 0.52, -wid * 0.5, len * 0.7, wid);
      c.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      c.lineWidth = 0.7;
      c.strokeRect(-len * 0.52, -wid * 0.5, len * 0.7, wid);
      c.fillStyle = a.color;
      c.fillRect(len * 0.2, -wid * 0.46, len * 0.29, wid * 0.92);
      c.fillStyle = '#0f172a';
      c.fillRect(len * 0.36, -wid * 0.34, len * 0.09, wid * 0.68);
    } else if (a.kind === 'spotter') {
      // Compact orange yard spotter tractor without trailer
      c.fillStyle = '#1e293b';
      c.fillRect(-len * 0.35, -wid * 0.35, len * 0.32, wid * 0.7);
      c.fillStyle = a.color;
      c.fillRect(-len * 0.02, -wid * 0.42, len * 0.42, wid * 0.84);
    } else {
      c.fillStyle = a.color;
      c.beginPath();
      c.roundRect(-len * 0.5, -wid * 0.5, len, wid, 1.8);
      c.fill();
      c.fillStyle = '#0f172a';
      c.fillRect(len * 0.08, -wid * 0.36, len * 0.22, wid * 0.72);
      if (a.kind === 'pickup') {
        c.fillStyle = '#334155';
        c.fillRect(-len * 0.42, -wid * 0.36, len * 0.36, wid * 0.72);
      }
    }

    if (a.braking) {
      c.fillStyle = '#ef4444';
      c.fillRect(-len * 0.55, -wid * 0.42, 1.8, wid * 0.84);
    }
    c.restore();
  }

  function shouldYieldAtGateOrJunction(a: TrafficAgent, gateOpenCycle: boolean): boolean {
    if (a.isHighway) return false;
    // Brief weighbridge/security gate pause near North & South campus perimeter gates
    if (a.dir === 'N' || a.dir === 'S') {
      const nearNorthGate = Math.abs(a.pos - RING_TOP) < 18;
      const nearSouthGate = Math.abs(a.pos - RING_BOTTOM) < 18;
      if ((nearNorthGate || nearSouthGate) && !gateOpenCycle) return true;
    }
    return false;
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

    c.save();
    c.translate(originX, originY);
    c.scale(drawScale, drawScale);

    // 1. Realistic boundless ocean across the entire reachable & visible viewport
    drawRealisticOcean(c, visMinX, visMinY, visMaxX, visMaxY, now);

    // 2. Freight terminal island, docks, gated compound & internal haulways
    c.drawImage(baseCanvas, 0, 0);

    // 3. Elevated 4-lane East Highway disappearing smoothly beyond top/bottom bounds
    drawInfiniteEastHighway(c, visMinY, visMaxY);

    // Breakwater navigation beacons
    const pulse = 0.65 + 0.35 * Math.sin(now * 0.004);
    const beacon = (x: number, y: number, glow: string, core: string) => {
      c.fillStyle = glow.replace('{a}', (0.36 * pulse).toFixed(2));
      c.beginPath();
      c.arc(x, y, 11 * (0.9 + 0.18 * pulse), 0, Math.PI * 2);
      c.fill();
      c.fillStyle = core;
      c.beginPath();
      c.arc(x, y, 3.8, 0, Math.PI * 2);
      c.fill();
    };
    beacon(12, 354, 'rgba(34,197,94,{a})', '#4ade80');
    beacon(12, 882, 'rgba(239,68,68,{a})', '#f87171');

    // Ro-Ro harbor ships & cranes
    drawContainerShip(c, now);
    drawTankerShip(c, now);
    drawTugBoats(c, now);

    // Live Fuel Terminal Tank Gauge Rings + Dynamic Yard Staging (owned tractors, trailers, repair bays)
    drawFuelBunkerGauge(c);
    drawLiveYardStaging(
      c,
      yardSnapshot,
      worldData.tractorStalls,
      worldData.trailerStalls,
      worldData.dockBays,
      worldData.serviceBays,
      worldData.showroomStalls,
      now
    );

    // Selected facility subtle perimeter highlight on canvas
    if (selectedId && worldData.landmarks[selectedId]) {
      const lm = worldData.landmarks[selectedId];
      c.save();
      c.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      c.lineWidth = 2;
      c.setLineDash([5, 3]);
      c.beginPath();
      c.roundRect(lm.x - 2, lm.y - 2, lm.w + 4, lm.h + 4, 6);
      c.stroke();
      c.restore();
    }

    // Internal haulway rigs & yard spotters first, elevated interstate on top
    const haulOff = 5.5;
    const drawAgent = (ag: TrafficAgent) => {
      let x = 0;
      let y = 0;
      if (ag.isHighway) {
        const laneOff =
          ag.dir === 'S' && ag.lane === 0
            ? -HW_WIDTH * 0.36
            : ag.dir === 'S'
              ? -HW_WIDTH * 0.14
              : ag.dir === 'N' && ag.lane === 0
                ? HW_WIDTH * 0.36
                : HW_WIDTH * 0.14;
        x = ag.road + laneOff;
        y = ag.pos;
      } else if (ag.dir === 'N' || ag.dir === 'S') {
        x = ag.road + (ag.dir === 'N' ? -haulOff : haulOff);
        y = ag.pos;
      } else {
        x = ag.pos;
        y = ag.road + (ag.dir === 'E' ? haulOff : -haulOff);
      }
      drawVehicle(c, x, y, ag);
    };

    agents.filter((a) => !a.isHighway).forEach(drawAgent);
    agents.filter((a) => a.isHighway).forEach(drawAgent);

    // Active dispatched company fleet marker(s) cruising on Interstate Freight Corridor
    const activeMarkers = Math.min(3, Math.max(0, activeCount));
    for (let i = 0; i < activeMarkers; i++) {
      const span = WORLD_H + 600;
      const fy = (WORLD_H + 300) - ((now * 0.045 + i * 420) % span);
      const fx = i % 2 === 0 ? HW_CENTER_X + HW_WIDTH * 0.36 : HW_CENTER_X - HW_WIDTH * 0.36;
      c.strokeStyle = 'rgba(255, 215, 0, 0.88)';
      c.lineWidth = 2.1;
      c.beginPath();
      c.arc(fx, fy, 11 + 2.2 * Math.sin(now * 0.006 + i), 0, Math.PI * 2);
      c.stroke();
    }

    c.restore();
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
          zoom = Math.max(0.95, Math.min(2.8, zoom * factor));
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
          selectedId = hit.id;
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
        zoom = Math.max(0.95, Math.min(2.8, zoom * factor));
        clampPan(canvas.clientWidth || 390, canvas.clientHeight || 720);
      },
      { passive: false }
    );

    let lastT = performance.now();
    let lastDraw = 0;
    let gateTimer = 0;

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
      gateTimer = (gateTimer + dt) % 10;
      const gateOpenCycle = gateTimer < 7.5;

      for (const ag of agents) {
        const braking = shouldYieldAtGateOrJunction(ag, gateOpenCycle);
        ag.braking = braking;
        const targetSpeed = braking ? 0 : ag.baseSpeed;
        ag.speed += (targetSpeed - ag.speed) * Math.min(1, dt * 6);
        const delta = ag.speed * dt;
        let next = ag.dir === 'S' || ag.dir === 'E' ? ag.pos + delta : ag.pos - delta;
        const minB = ag.isHighway ? -450 : ag.dir === 'E' || ag.dir === 'W' ? RING_LEFT : RING_TOP;
        const maxB = ag.isHighway ? WORLD_H + 450 : ag.dir === 'E' || ag.dir === 'W' ? RING_RIGHT : RING_BOTTOM;
        if (next > maxB) next = minB;
        if (next < minB) next = maxB;
        ag.pos = next;
      }

      renderFrame(now);
    };

    animId = requestAnimationFrame(tick);
  }

  function updateState(nextActiveCount: number, nextSelectedId: string | null, nextYard?: YardSnapshot) {
    activeCount = nextActiveCount;
    selectedId = nextSelectedId;
    if (nextYard) {
      yardSnapshot = nextYard;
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

  return { mount, updateState, resetCamera, dispose };
}
