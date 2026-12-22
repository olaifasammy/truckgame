import { CityBuilding3D, getCityBuildings } from './map3d-scene';
import {
  AVE_H_WIDTH,
  AVE_V_WIDTH,
  CityWorldData,
  H_AVENUES,
  HW_CENTER_X,
  HW_WIDTH,
  RING_BOTTOM,
  RING_LEFT,
  RING_RIGHT,
  RING_TOP,
  V_AVENUES,
  WORLD_H,
  WORLD_W,
  generateCityWorldData,
} from './map2d-city-data';
import { renderStaticCityCanvas } from './map2d-city-draw';

export interface City2DController {
  mount: (container: HTMLElement, companyName: string, onSelectBuilding: (b: CityBuilding3D) => void) => void;
  updateState: (activeCount: number, selectedId: string | null) => void;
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
  kind: 'semi' | 'bus' | 'sedan' | 'suv';
  color: string;
  trailerColor: string;
  braking: boolean;
}

type SignalPhase = 'NS_GREEN' | 'NS_AMBER' | 'EW_GREEN' | 'EW_AMBER';

export function createCity2DController(): City2DController {
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let hostEl: HTMLElement | null = null;
  let animId: number | null = null;
  let buildings: CityBuilding3D[] = [];
  let selectedId: string | null = 'COMPANY_HQ';
  let activeCount = 0;
  let onSelectCb: ((b: CityBuilding3D) => void) | null = null;

  let worldData: CityWorldData | null = null;
  let baseCanvas: HTMLCanvasElement | null = null;

  let zoom = 1.0;
  let panX = 0;
  let panY = 0;
  let initializedCam = false;

  const agents: TrafficAgent[] = [
    // Elevated 4-lane highway traffic (never stops)
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 310, speed: 46, baseSpeed: 46, kind: 'sedan', color: '#f8fafc', trailerColor: '', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 540, speed: 58, baseSpeed: 58, kind: 'suv', color: '#0284c7', trailerColor: '', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 840, speed: 42, baseSpeed: 42, kind: 'semi', color: '#ffd700', trailerColor: '#f1f5f9', braking: false },
    { dir: 'N', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 1060, speed: 54, baseSpeed: 54, kind: 'sedan', color: '#e2e8f0', trailerColor: '', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 190, speed: 44, baseSpeed: 44, kind: 'sedan', color: '#e2e8f0', trailerColor: '', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 410, speed: 56, baseSpeed: 56, kind: 'suv', color: '#eab308', trailerColor: '', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 530, speed: 40, baseSpeed: 40, kind: 'semi', color: '#dc2626', trailerColor: '#e2e8f0', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 1, pos: 905, speed: 55, baseSpeed: 55, kind: 'sedan', color: '#34d399', trailerColor: '', braking: false },
    { dir: 'S', road: HW_CENTER_X, isHighway: true, lane: 0, pos: 1020, speed: 43, baseSpeed: 43, kind: 'semi', color: '#475569', trailerColor: '#f1f5f9', braking: false },

    // Inner city avenues (obey traffic signals!)
    { dir: 'N', road: V_AVENUES[0], isHighway: false, lane: 0, pos: 440, speed: 28, baseSpeed: 28, kind: 'suv', color: '#93c5fd', trailerColor: '', braking: false },
    { dir: 'S', road: V_AVENUES[0], isHighway: false, lane: 0, pos: 880, speed: 25, baseSpeed: 25, kind: 'semi', color: '#facc15', trailerColor: '#f1f5f9', braking: false },
    { dir: 'N', road: V_AVENUES[1], isHighway: false, lane: 0, pos: 530, speed: 30, baseSpeed: 30, kind: 'sedan', color: '#10b981', trailerColor: '', braking: false },
    { dir: 'S', road: V_AVENUES[1], isHighway: false, lane: 0, pos: 380, speed: 26, baseSpeed: 26, kind: 'suv', color: '#fca5a5', trailerColor: '', braking: false },
    { dir: 'S', road: V_AVENUES[2], isHighway: false, lane: 0, pos: 785, speed: 24, baseSpeed: 24, kind: 'semi', color: '#dc2626', trailerColor: '#f8fafc', braking: false },
    { dir: 'N', road: V_AVENUES[2], isHighway: false, lane: 0, pos: 615, speed: 29, baseSpeed: 29, kind: 'sedan', color: '#e2e8f0', trailerColor: '', braking: false },

    { dir: 'W', road: H_AVENUES[1], isHighway: false, lane: 0, pos: 255, speed: 25, baseSpeed: 25, kind: 'semi', color: '#475569', trailerColor: '#f1f5f9', braking: false },
    { dir: 'E', road: H_AVENUES[1], isHighway: false, lane: 0, pos: 345, speed: 28, baseSpeed: 28, kind: 'sedan', color: '#93c5fd', trailerColor: '', braking: false },
    { dir: 'E', road: H_AVENUES[2], isHighway: false, lane: 0, pos: 295, speed: 26, baseSpeed: 26, kind: 'bus', color: '#38bdf8', trailerColor: '', braking: false },
    { dir: 'W', road: H_AVENUES[2], isHighway: false, lane: 0, pos: 220, speed: 27, baseSpeed: 27, kind: 'sedan', color: '#f87171', trailerColor: '', braking: false },
    { dir: 'E', road: H_AVENUES[3], isHighway: false, lane: 0, pos: 315, speed: 24, baseSpeed: 24, kind: 'semi', color: '#f97316', trailerColor: '#f1f5f9', braking: false },
  ];

  function ensureWorld() {
    if (!worldData) worldData = generateCityWorldData();
    if (!baseCanvas) baseCanvas = renderStaticCityCanvas(worldData);
  }

  function getTransform(w: number, h: number) {
    // Portrait phones fill width cleanly edge-to-edge; wide screens show full vertical island cleanly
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
    const maxPanX = Math.max(40, WORLD_W * drawScale * 0.42);
    const maxPanY = Math.max(60, WORLD_H * drawScale * 0.42);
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

    // Subtle water shadow
    c.fillStyle = 'rgba(6, 18, 28, 0.35)';
    c.beginPath();
    c.moveTo(4, -112);
    c.quadraticCurveTo(25, -62, 24, 96);
    c.lineTo(18, 118);
    c.lineTo(-14, 118);
    c.lineTo(-20, 96);
    c.quadraticCurveTo(-21, -62, 4, -112);
    c.fill();

    // Red hull waterline outer rim
    c.fillStyle = '#b91c1c';
    c.beginPath();
    c.moveTo(0, -116);
    c.quadraticCurveTo(21, -64, 20, 96);
    c.lineTo(14, 116);
    c.lineTo(-14, 116);
    c.lineTo(-20, 96);
    c.quadraticCurveTo(-21, -64, 0, -116);
    c.fill();

    // Dark navy inner deck
    c.fillStyle = '#223347';
    c.beginPath();
    c.moveTo(0, -108);
    c.quadraticCurveTo(17, -60, 16, 94);
    c.lineTo(12, 111);
    c.lineTo(-12, 111);
    c.lineTo(-16, 94);
    c.quadraticCurveTo(-17, -60, 0, -108);
    c.fill();

    // Packed colorful ISO container deck bays (exact match to screenshot!)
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

    // White stern bridge superstructure
    c.fillStyle = '#f8fafc';
    c.fillRect(-13, 62, 26, 36);
    c.fillStyle = '#1e293b';
    c.fillRect(-11, 66, 22, 6);
    c.fillStyle = '#ea580c';
    c.fillRect(-5, 80, 10, 11);
    c.restore();

    // 4 Bright Orange Ship-to-Shore Gantry Cranes crossing from quay over ship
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

    // Shadow
    c.fillStyle = 'rgba(6, 18, 28, 0.34)';
    c.beginPath();
    c.moveTo(4, -104);
    c.quadraticCurveTo(22, -54, 21, 86);
    c.lineTo(14, 104);
    c.lineTo(-14, 104);
    c.lineTo(-20, 86);
    c.quadraticCurveTo(-20, -54, 4, -104);
    c.fill();

    // Outer hull
    c.fillStyle = '#475569';
    c.beginPath();
    c.moveTo(0, -106);
    c.quadraticCurveTo(19, -56, 18, 86);
    c.lineTo(12, 102);
    c.lineTo(-12, 102);
    c.lineTo(-18, 86);
    c.quadraticCurveTo(-19, -56, 0, -106);
    c.fill();

    // Inner deck + rib frames
    c.fillStyle = '#2d3b4e';
    c.beginPath();
    c.moveTo(0, -98);
    c.quadraticCurveTo(14, -52, 13, 82);
    c.lineTo(10, 96);
    c.lineTo(-10, 96);
    c.lineTo(-13, 82);
    c.quadraticCurveTo(-14, -52, 0, -98);
    c.fill();

    // Longitudinal orange/yellow tanker pipeline manifolds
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

    // White stern bridge with red square hatch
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

  function drawTrafficSignals(c: CanvasRenderingContext2D, phase: SignalPhase) {
    const nsColor = phase === 'NS_GREEN' ? '#22c55e' : phase === 'NS_AMBER' ? '#f59e0b' : '#ef4444';
    const ewColor = phase === 'EW_GREEN' ? '#22c55e' : phase === 'EW_AMBER' ? '#f59e0b' : '#ef4444';
    for (const vx of V_AVENUES) {
      for (const hy of H_AVENUES) {
        // 4 crisp corner signal dots around each intersection
        c.fillStyle = nsColor;
        c.beginPath();
        c.arc(vx - 14, hy - 14, 2.7, 0, Math.PI * 2);
        c.arc(vx + 14, hy + 14, 2.7, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = ewColor;
        c.beginPath();
        c.arc(vx + 14, hy - 14, 2.7, 0, Math.PI * 2);
        c.arc(vx - 14, hy + 14, 2.7, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  function drawVehicle(c: CanvasRenderingContext2D, x: number, y: number, a: TrafficAgent) {
    c.save();
    c.translate(x, y);
    const angle = a.dir === 'N' ? -Math.PI / 2 : a.dir === 'S' ? Math.PI / 2 : a.dir === 'W' ? Math.PI : 0;
    c.rotate(angle);

    const len = a.kind === 'semi' ? 28 : a.kind === 'bus' ? 20 : 12;
    const wid = a.kind === 'semi' || a.kind === 'bus' ? 7 : 5.8;

    // Soft ground shadow
    c.fillStyle = 'rgba(0, 0, 0, 0.32)';
    c.fillRect(-len * 0.5 + 1.4, -wid * 0.5 + 1.6, len, wid);

    if (a.kind === 'semi' && a.trailerColor) {
      c.fillStyle = a.trailerColor;
      c.fillRect(-len * 0.52, -wid * 0.5, len * 0.72, wid);
      c.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      c.lineWidth = 0.7;
      c.strokeRect(-len * 0.52, -wid * 0.5, len * 0.72, wid);
      c.fillStyle = a.color;
      c.fillRect(len * 0.22, -wid * 0.46, len * 0.28, wid * 0.92);
      c.fillStyle = '#0f172a';
      c.fillRect(len * 0.38, -wid * 0.34, len * 0.08, wid * 0.68);
    } else {
      c.fillStyle = a.color;
      c.beginPath();
      c.roundRect(-len * 0.5, -wid * 0.5, len, wid, 2);
      c.fill();
      if (a.kind === 'bus') {
        c.fillStyle = '#e0f2fe';
        c.fillRect(-len * 0.25, -wid * 0.32, len * 0.5, wid * 0.64);
      } else {
        c.fillStyle = '#0f172a';
        c.fillRect(len * 0.06, -wid * 0.36, len * 0.22, wid * 0.72);
        c.fillRect(-len * 0.28, -wid * 0.34, len * 0.16, wid * 0.68);
      }
    }

    if (a.braking) {
      c.fillStyle = '#ef4444';
      c.fillRect(-len * 0.55, -wid * 0.42, 1.8, wid * 0.84);
    }
    c.restore();
  }

  function shouldBrake(a: TrafficAgent, phase: SignalPhase): boolean {
    if (a.isHighway) return false;
    const isNS = a.dir === 'N' || a.dir === 'S';
    const isRed = isNS ? phase !== 'NS_GREEN' : phase !== 'EW_GREEN';
    if (!isRed) return false;
    const stops = isNS ? H_AVENUES : V_AVENUES;
    for (const s of stops) {
      const dist = a.dir === 'S' || a.dir === 'E' ? s - a.pos : a.pos - s;
      if (dist > 16 && dist < 38) return true;
    }
    return false;
  }

  function renderFrame(now: number, signalPhase: SignalPhase) {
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

    c.fillStyle = '#18506a';
    c.fillRect(0, 0, w, h);

    const { drawScale, originX, originY } = getTransform(w, h);
    c.save();
    c.translate(originX, originY);
    c.scale(drawScale, drawScale);

    c.drawImage(baseCanvas, 0, 0);

    // Subtle animated ocean wave shimmer
    const wShift = (now * 0.012) % 60;
    c.strokeStyle = 'rgba(186, 230, 253, 0.08)';
    c.lineWidth = 1.5;
    for (let wy = -60 + wShift; wy < WORLD_H + 60; wy += 54) {
      if (wy > 282 && wy < 978) continue;
      c.beginPath();
      c.moveTo(0, wy);
      c.lineTo(WORLD_W, wy);
      c.stroke();
    }

    // Glowing breakwater beacons (green north, red south)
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
    beacon(12, 355, 'rgba(34,197,94,{a})', '#4ade80');
    beacon(12, 882, 'rgba(239,68,68,{a})', '#f87171');

    // Ships & harbor cranes
    drawContainerShip(c, now);
    drawTankerShip(c, now);
    drawTugBoats(c, now);

    // Live intersection traffic signals
    drawTrafficSignals(c, signalPhase);

    // Traffic agents (avenues first, elevated highway on top!)
    const aveOff = 5.5;
    const drawAgent = (ag: TrafficAgent) => {
      let x = 0;
      let y = 0;
      if (ag.isHighway) {
        const laneOff =
          ag.dir === 'N' && ag.lane === 0
            ? -HW_WIDTH * 0.36
            : ag.dir === 'N'
              ? -HW_WIDTH * 0.14
              : ag.dir === 'S' && ag.lane === 0
                ? HW_WIDTH * 0.36
                : HW_WIDTH * 0.14;
        x = ag.road + laneOff;
        y = ag.pos;
      } else if (ag.dir === 'N' || ag.dir === 'S') {
        x = ag.road + (ag.dir === 'N' ? -aveOff : aveOff);
        y = ag.pos;
      } else {
        x = ag.pos;
        y = ag.road + (ag.dir === 'E' ? aveOff : -aveOff);
      }
      drawVehicle(c, x, y, ag);
    };

    agents.filter((a) => !a.isHighway).forEach(drawAgent);
    agents.filter((a) => a.isHighway).forEach(drawAgent);

    // Subtle pulsing gold indicator for active dispatched fleet on highway
    if (activeCount > 0) {
      const fy = WORLD_H - ((now * 0.045) % WORLD_H);
      c.strokeStyle = 'rgba(255, 215, 0, 0.88)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(HW_CENTER_X - HW_WIDTH * 0.36, fy, 11 + 2.5 * Math.sin(now * 0.006), 0, Math.PI * 2);
      c.stroke();
    }

    c.restore(); // end world transform
    c.restore(); // end dpr

    // Position circular HTML icon pins cleanly over their exact landmark spots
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
          zoom = Math.max(0.85, Math.min(3.2, zoom * factor));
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
        zoom = Math.max(0.85, Math.min(3.2, zoom * factor));
        clampPan(canvas.clientWidth || 390, canvas.clientHeight || 720);
      },
      { passive: false }
    );

    let lastT = performance.now();
    let lastDraw = 0;
    let sigT = 0;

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
      sigT = (sigT + dt) % 14;
      const sigPhase: SignalPhase =
        sigT < 5.5 ? 'NS_GREEN' : sigT < 7 ? 'NS_AMBER' : sigT < 12.5 ? 'EW_GREEN' : 'EW_AMBER';

      for (const ag of agents) {
        const braking = shouldBrake(ag, sigPhase);
        ag.braking = braking;
        const targetSpeed = braking ? 0 : ag.baseSpeed;
        ag.speed += (targetSpeed - ag.speed) * Math.min(1, dt * 6);
        const delta = ag.speed * dt;
        let next = ag.dir === 'S' || ag.dir === 'E' ? ag.pos + delta : ag.pos - delta;
        const minB = ag.isHighway ? -30 : ag.dir === 'E' || ag.dir === 'W' ? RING_LEFT : RING_TOP;
        const maxB = ag.isHighway ? WORLD_H + 30 : ag.dir === 'E' || ag.dir === 'W' ? RING_RIGHT : RING_BOTTOM;
        if (next > maxB) next = minB;
        if (next < minB) next = maxB;
        ag.pos = next;
      }

      renderFrame(now, sigPhase);
    };

    animId = requestAnimationFrame(tick);
  }

  function updateState(nextActiveCount: number, nextSelectedId: string | null) {
    activeCount = nextActiveCount;
    selectedId = nextSelectedId;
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
