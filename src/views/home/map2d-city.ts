import { CityBuilding3D, getCityBuildings } from './map3d-scene';

export interface City2DController {
  mount: (container: HTMLElement, companyName: string, onSelectBuilding: (b: CityBuilding3D) => void) => void;
  updateState: (activeCount: number, selectedId: string | null) => void;
  resetCamera: () => void;
  dispose: () => void;
}

interface TrafficAgent {
  dir: 'N' | 'S' | 'E' | 'W';
  road: number;
  isHighway: boolean;
  lane: number;
  progress: number;
  speed: number;
  kind: 'semi' | 'bus' | 'sedan' | 'suv';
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
  let onSelectCb: ((b: CityBuilding3D) => void) | null = null;

  // Camera state: zoomed-out default (1.08) showing the whole peninsula cleanly
  let scale = 1.08;
  let panX = 0;
  let panY = 0;
  let initializedCam = false;

  const ringNorthY = 0.21;
  const ringSouthY = 0.81;
  const westRingX = 0.235;
  const eastRingX = 0.938;
  const hAvenues = [0.21, 0.365, 0.545, 0.72, 0.81];
  const vAvenues = [0.235, 0.755, 0.938];
  const highwayCenterX = 0.49;

  const agents: TrafficAgent[] = [
    { dir: 'N', road: highwayCenterX, isHighway: true, lane: 0, progress: 0.14, speed: 0.024, kind: 'semi', color: '#ffd700', trailerColor: '#e2e8f0', braking: false },
    { dir: 'N', road: highwayCenterX, isHighway: true, lane: 0, progress: 0.62, speed: 0.024, kind: 'bus', color: '#0284c7', trailerColor: '', braking: false },
    { dir: 'N', road: highwayCenterX, isHighway: true, lane: 1, progress: 0.35, speed: 0.031, kind: 'sedan', color: '#e2e8f0', trailerColor: '', braking: false },
    { dir: 'S', road: highwayCenterX, isHighway: true, lane: 0, progress: 0.24, speed: 0.023, kind: 'semi', color: '#dc2626', trailerColor: '#cbd5e1', braking: false },
    { dir: 'S', road: highwayCenterX, isHighway: true, lane: 0, progress: 0.76, speed: 0.023, kind: 'semi', color: '#6b7280', trailerColor: '#f1f5f9', braking: false },
    { dir: 'S', road: highwayCenterX, isHighway: true, lane: 1, progress: 0.52, speed: 0.031, kind: 'suv', color: '#34d399', trailerColor: '', braking: false },
    { dir: 'N', road: 0.235, isHighway: false, lane: 0, progress: 0.3, speed: 0.017, kind: 'suv', color: '#93c5fd', trailerColor: '', braking: false },
    { dir: 'S', road: 0.235, isHighway: false, lane: 0, progress: 0.62, speed: 0.016, kind: 'semi', color: '#ffd700', trailerColor: '#e2e8f0', braking: false },
    { dir: 'N', road: 0.755, isHighway: false, lane: 0, progress: 0.45, speed: 0.018, kind: 'sedan', color: '#fca5a5', trailerColor: '', braking: false },
    { dir: 'S', road: 0.755, isHighway: false, lane: 0, progress: 0.27, speed: 0.017, kind: 'bus', color: '#10b981', trailerColor: '', braking: false },
    { dir: 'E', road: 0.365, isHighway: false, lane: 0, progress: 0.34, speed: 0.015, kind: 'semi', color: '#4b5563', trailerColor: '#e2e8f0', braking: false },
    { dir: 'W', road: 0.365, isHighway: false, lane: 0, progress: 0.82, speed: 0.018, kind: 'sedan', color: '#fbbf24', trailerColor: '', braking: false },
    { dir: 'E', road: 0.545, isHighway: false, lane: 0, progress: 0.28, speed: 0.018, kind: 'suv', color: '#f87171', trailerColor: '', braking: false },
    { dir: 'W', road: 0.545, isHighway: false, lane: 0, progress: 0.64, speed: 0.016, kind: 'bus', color: '#38bdf8', trailerColor: '', braking: false },
    { dir: 'E', road: 0.72, isHighway: false, lane: 0, progress: 0.44, speed: 0.016, kind: 'semi', color: '#f97316', trailerColor: '#e2e8f0', braking: false },
    { dir: 'W', road: 0.81, isHighway: false, lane: 0, progress: 0.79, speed: 0.017, kind: 'semi', color: '#ffd700', trailerColor: '#e2e8f0', braking: false },
  ];

  function resetCamera() {
    if (!hostEl) return;
    scale = 1.08;
    panX = 0;
    panY = 0;
  }

  function toScreen(nx: number, ny: number, w: number, h: number) {
    const worldW = w * 1.04;
    const worldH = h * 0.96;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const wx = (nx - 0.5) * worldW;
    const wy = (ny - 0.5) * worldH;
    return {
      x: cx + wx * scale + panX,
      y: cy + wy * scale + panY,
    };
  }

  function drawVehicle(c: CanvasRenderingContext2D, x: number, y: number, dir: 'N' | 'S' | 'E' | 'W', a: TrafficAgent, s: number) {
    c.save();
    c.translate(x, y);
    const angle = dir === 'N' ? -Math.PI / 2 : dir === 'S' ? Math.PI / 2 : dir === 'W' ? Math.PI : 0;
    c.rotate(angle);
    const len = (a.kind === 'semi' ? 14 : a.kind === 'bus' ? 11 : 7) * s;
    const wid = (a.kind === 'semi' || a.kind === 'bus' ? 4.4 : 3.6) * s;
    if (a.kind === 'semi' && a.trailerColor) {
      c.fillStyle = a.trailerColor;
      c.fillRect(-len * 0.55, -wid * 0.5, len * 0.68, wid);
      c.fillStyle = a.color;
      c.fillRect(len * 0.16, -wid * 0.48, len * 0.32, wid * 0.96);
    } else {
      c.fillStyle = a.color;
      c.fillRect(-len * 0.5, -wid * 0.5, len, wid);
    }
    if (a.braking) {
      c.fillStyle = '#ef4444';
      c.fillRect(-len * 0.55, -wid * 0.4, 1.5 * s, wid * 0.8);
    }
    c.restore();
  }

  function renderFrame(now: number, signalPhase: string) {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth || 360;
    const h = canvas.clientHeight || 460;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const uiScale = scale * Math.max(0.85, w / 400);
    const p = (nx: number, ny: number) => toScreen(nx, ny, w, h);
    const tl = p(0, 0);
    const br = p(1, 1);
    const mapW = br.x - tl.x;
    const mapH = br.y - tl.y;

    // 1. Deep-Water Ocean Background
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0, '#14445a');
    oceanGrad.addColorStop(0.5, '#1a526b');
    oceanGrad.addColorStop(1, '#123a4d');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle animated water ripples
    const waveShift = ((now * 0.015) % 40);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.10)';
    ctx.lineWidth = 1.2;
    for (let wy = -40 + waveShift; wy < h + 40; wy += 36) {
      ctx.beginPath();
      ctx.moveTo(0, wy);
      ctx.lineTo(w, wy + 8);
      ctx.stroke();
    }

    // 2. Breakwater Jetties + Lighthouse Beacons
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    let pt = p(0.01, 0.235); ctx.moveTo(pt.x, pt.y);
    pt = p(0.098, 0.18); ctx.lineTo(pt.x, pt.y);
    pt = p(0.108, 0.195); ctx.lineTo(pt.x, pt.y);
    pt = p(0.02, 0.25); ctx.lineTo(pt.x, pt.y);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    pt = p(0.01, 0.745); ctx.moveTo(pt.x, pt.y);
    pt = p(0.098, 0.795); ctx.lineTo(pt.x, pt.y);
    pt = p(0.108, 0.78); ctx.lineTo(pt.x, pt.y);
    pt = p(0.02, 0.73); ctx.lineTo(pt.x, pt.y);
    ctx.closePath();
    ctx.fill();

    const pulse = 0.55 + 0.35 * Math.sin(now * 0.004);
    const nb = p(0.015, 0.242);
    ctx.fillStyle = `rgba(34, 197, 94, ${0.3 * pulse})`;
    ctx.beginPath(); ctx.arc(nb.x, nb.y, 7 * uiScale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(nb.x, nb.y, 2.3 * uiScale, 0, Math.PI * 2); ctx.fill();

    const sb = p(0.015, 0.738);
    ctx.fillStyle = `rgba(239, 68, 68, ${0.3 * pulse})`;
    ctx.beginPath(); ctx.arc(sb.x, sb.y, 7 * uiScale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f87171';
    ctx.beginPath(); ctx.arc(sb.x, sb.y, 2.3 * uiScale, 0, Math.PI * 2); ctx.fill();

    // 3. Sculpted Coastal Peninsula + Harbor Turning Basin
    ctx.fillStyle = '#2d3b32';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3 * uiScale;
    ctx.beginPath();
    const coastPts: [number, number][] = [
      [0.115, 0.168], [0.945, 0.172], [0.972, 0.215], [0.972, 0.795], [0.925, 0.838],
      [0.125, 0.832], [0.092, 0.785], [0.092, 0.735], [0.175, 0.735], [0.175, 0.56],
      [0.115, 0.56], [0.115, 0.45], [0.175, 0.45], [0.175, 0.27], [0.092, 0.27], [0.092, 0.21],
    ];
    coastPts.forEach(([nx, ny], idx) => {
      const c = p(nx, ny);
      if (idx === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Panamax Container Ship in Harbor Basin
    const shipP = p(0.135, 0.36);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(shipP.x - 10 * uiScale, shipP.y - 24 * uiScale, 20 * uiScale, 48 * uiScale);
    const stackCols = ['#3b82f6', '#f59e0b', '#10b981', '#e2e8f0'];
    for (let r = 0; r < 4; r++) {
      ctx.fillStyle = stackCols[r % stackCols.length];
      ctx.fillRect(shipP.x - 7 * uiScale, shipP.y - 18 * uiScale + r * 9 * uiScale, 14 * uiScale, 6 * uiScale);
    }

    // 4. City Block Pavement
    const inset = 10 * uiScale;
    const xBounds = [vAvenues[0], highwayCenterX, vAvenues[1], vAvenues[2]];
    const tints = ['#b4bcc4', '#aab3bc', '#a2abb5'];
    for (let xi = 0; xi < xBounds.length - 1; xi++) {
      for (let yi = 0; yi < hAvenues.length - 1; yi++) {
        const left = tl.x + mapW * xBounds[xi] + (xi !== 1 ? inset : 0);
        const right = tl.x + mapW * xBounds[xi + 1] - (xi !== 0 ? inset : 0);
        const top = tl.y + mapH * hAvenues[yi] + inset;
        const bottom = tl.y + mapH * hAvenues[yi + 1] - inset;
        if (right <= left || bottom <= top) continue;
        ctx.fillStyle = tints[xi % tints.length];
        ctx.fillRect(left, top, right - left, bottom - top);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(left, top, right - left, bottom - top);
      }
    }

    // 5. Rail Spur behind Port
    const railX = tl.x + mapW * 0.212;
    const railTop = tl.y + mapH * 0.285;
    const railBot = tl.y + mapH * 0.77;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3 * uiScale;
    ctx.beginPath();
    ctx.moveTo(railX, railTop);
    ctx.lineTo(railX, railBot);
    ctx.stroke();

    // 6. Road Network (Ring + Interior Avenues + Harbor Loop)
    const roadThick = 15 * uiScale;
    const sidewalkThick = roadThick + 4.5 * uiScale;
    const ringLeft = tl.x + mapW * westRingX;
    const ringRight = tl.x + mapW * eastRingX;
    const ringTop = tl.y + mapH * ringNorthY;
    const ringBottom = tl.y + mapH * ringSouthY;

    // Horizontal Avenues
    hAvenues.forEach((ny) => {
      const y = tl.y + mapH * ny;
      ctx.fillStyle = '#c8d0d8';
      ctx.fillRect(ringLeft, y - sidewalkThick / 2, ringRight - ringLeft, sidewalkThick);
      ctx.fillStyle = '#464d56';
      ctx.fillRect(ringLeft, y - roadThick / 2, ringRight - ringLeft, roadThick);
      ctx.strokeStyle = 'rgba(241,245,249,0.7)';
      ctx.lineWidth = 1.1 * uiScale;
      ctx.setLineDash([7 * uiScale, 6 * uiScale]);
      ctx.beginPath();
      ctx.moveTo(ringLeft + 6, y);
      ctx.lineTo(ringRight - 6, y);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Vertical Avenues
    vAvenues.forEach((nx) => {
      const x = tl.x + mapW * nx;
      ctx.fillStyle = '#c8d0d8';
      ctx.fillRect(x - sidewalkThick / 2, ringTop, sidewalkThick, ringBottom - ringTop);
      ctx.fillStyle = '#464d56';
      ctx.fillRect(x - roadThick / 2, ringTop, roadThick, ringBottom - ringTop);
      ctx.strokeStyle = 'rgba(241,245,249,0.7)';
      ctx.lineWidth = 1.1 * uiScale;
      ctx.setLineDash([7 * uiScale, 6 * uiScale]);
      ctx.beginPath();
      ctx.moveTo(x, ringTop + 6);
      ctx.lineTo(x, ringBottom - 6);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // 7. 4-Lane LHT Interstate Highway
    const hwX = tl.x + mapW * highwayCenterX;
    const hwW = 36 * uiScale;
    ctx.fillStyle = '#374151';
    ctx.fillRect(hwX - hwW / 2, 0, hwW, h);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(hwX - 1.5 * uiScale, 0, 3 * uiScale, h);

    // 8. Buildings on Peninsula
    buildings.forEach((b) => {
      const bp = p(b.nx, b.nz);
      const isSel = b.id === selectedId;
      const bw = (b.id === 'COMPANY_HQ' ? 32 : 24) * uiScale;
      const bh = (b.id === 'COMPANY_HQ' ? 24 : 18) * uiScale;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(bp.x - bw / 2 + 3 * uiScale, bp.y - bh / 2 + 3 * uiScale, bw, bh);
      ctx.fillStyle = b.id === 'COMPANY_HQ' ? '#1e293b' : '#334155';
      ctx.fillRect(bp.x - bw / 2, bp.y - bh / 2, bw, bh);
      ctx.strokeStyle = isSel ? '#ffd700' : b.pinColor;
      ctx.lineWidth = (isSel ? 2.4 : 1.4) * uiScale;
      ctx.strokeRect(bp.x - bw / 2, bp.y - bh / 2, bw, bh);
    });

    // 9. Traffic Agents
    agents.forEach((ag) => {
      const aveOff = roadThick * 0.25;
      let pos: { x: number; y: number };
      if (ag.isHighway) {
        const laneOff =
          ag.dir === 'N' && ag.lane === 0
            ? -hwW * 0.34
            : ag.dir === 'N'
              ? -hwW * 0.15
              : ag.dir === 'S' && ag.lane === 0
                ? hwW * 0.34
                : hwW * 0.15;
        const c = p(ag.road, ag.progress);
        pos = { x: c.x + laneOff, y: c.y };
      } else if (ag.dir === 'N' || ag.dir === 'S') {
        const c = p(ag.road, ag.progress);
        pos = { x: c.x + (ag.dir === 'N' ? -aveOff : aveOff), y: c.y };
      } else {
        const c = p(ag.progress, ag.road);
        pos = { x: c.x, y: c.y + (ag.dir === 'E' ? -aveOff : aveOff) };
      }
      drawVehicle(ctx!, pos.x, pos.y, ag.dir, ag, uiScale * 0.72);
    });

    // Highlight active company dispatch halo
    if (activeCount > 0) {
      const fleetPhase = (now * 0.00018) % 1;
      const fp = p(highwayCenterX, 1 - fleetPhase);
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fp.x - hwW * 0.34, fp.y, 10 * uiScale, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Update HTML Building Pin Positions
    buildings.forEach((b) => {
      const pinEl = document.getElementById(`pin3d-${b.id}`);
      if (!pinEl) return;
      const bp = p(b.nx, b.nz);
      pinEl.style.display = 'flex';
      pinEl.style.transform = `translate3d(${bp.x}px, ${bp.y - 12 * uiScale}px, 0) translate(-50%, -100%)`;
    });
  }

  function mount(container: HTMLElement, companyName: string, onSelectBuilding: (b: CityBuilding3D) => void) {
    if (hostEl === container && canvas && canvas.isConnected) return;
    dispose();
    hostEl = container;
    onSelectCb = onSelectBuilding;
    buildings = getCityBuildings(companyName);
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

    // Touch / Pointer pan + pinch-zoom + tap building
    let pointers = new Map<number, { x: number; y: number }>();
    let prevDist = 0;
    let prevMid: { x: number; y: number } | null = null;
    let dragDist = 0;

    canvas.addEventListener('pointerdown', (e) => {
      canvas!.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragDist = 0;
      prevDist = 0;
      prevMid = null;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId)!;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragDist += Math.abs(dx) + Math.abs(dy);

      if (pointers.size === 1) {
        panX += dx;
        panY += dy;
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        if (prevDist > 0 && prevMid) {
          const factor = dist / Math.max(10, prevDist);
          scale = Math.max(0.65, Math.min(2.8, scale * factor));
          panX += mid.x - prevMid.x;
          panY += mid.y - prevMid.y;
        }
        prevDist = dist;
        prevMid = mid;
      }
    });

    canvas.addEventListener('pointerup', (e) => {
      if (pointers.size === 1 && dragDist < 10 && canvas) {
        const rect = canvas.getBoundingClientRect();
        const tx = e.clientX - rect.left;
        const ty = e.clientY - rect.top;
        const w = rect.width;
        const h = rect.height;
        let hit: CityBuilding3D | null = null;
        let bestD = 36;
        buildings.forEach((b) => {
          const bp = toScreen(b.nx, b.nz, w, h);
          const d = Math.hypot(bp.x - tx, bp.y - ty);
          if (d < bestD) {
            bestD = d;
            hit = b;
          }
        });
        if (hit && onSelectCb) {
          selectedId = (hit as CityBuilding3D).id;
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
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        scale = Math.max(0.65, Math.min(2.8, scale * factor));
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
      if (now - lastDraw < 32) return;
      lastDraw = now;

      const dt = Math.min(0.08, (now - lastT) / 1000);
      lastT = now;
      sigT = (sigT + dt) % 14;
      const sigPhase = sigT < 5.5 ? 'NS_GREEN' : sigT < 7 ? 'NS_AMBER' : sigT < 12.5 ? 'EW_GREEN' : 'EW_AMBER';

      agents.forEach((ag) => {
        const delta = ag.speed * dt;
        let next = ag.dir === 'S' || ag.dir === 'E' ? ag.progress + delta : ag.progress - delta;
        const minB = ag.isHighway ? 0 : ag.dir === 'E' || ag.dir === 'W' ? westRingX : ringNorthY;
        const maxB = ag.isHighway ? 1 : ag.dir === 'E' || ag.dir === 'W' ? eastRingX : ringSouthY;
        if (next > maxB) next = minB;
        if (next < minB) next = maxB;
        ag.progress = next;
      });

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
