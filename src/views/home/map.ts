import * as THREE from 'three';
import { get, set, refresh } from '../../core/store';
import { action } from '../../core/ui';
import { ic } from '../../core/icons';
import { homeState } from './state';
import { buildCity3DScene, getCityBuildings, CityBuilding3D, CitySceneHandle } from './map3d-scene';
import { createGlobeController, GlobeController } from './map3d-globe';
import { renderGlobeGpsCard } from './globe/globeGpsCard';
import { createCity2DController, City2DController, YardSnapshot } from './map2d-city';
import { YardTruckPhase, YardTruckRecord } from './map2d-yard-draw';
import { resolveTruckCabColor } from './map2d-vehicles';
import { renderCentralOpsLog } from '../../components/shared/centralOpsLog';
import { computeDaylightState, computeGameSimClock } from '../../domain/simulation/solar';

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let sceneHandle: CitySceneHandle | null = null;
let animFrameId: number | null = null;
let lastContainerEl: HTMLElement | null = null;
let lastRenderedMapMode: '2d' | 'globe' | 'city' | null = null;
let globeCtrl: GlobeController | null = null;
let city2dCtrl: City2DController | null = null;
let cityHemiLight: THREE.HemisphereLight | null = null;
let citySunLight: THREE.DirectionalLight | null = null;
let lastCityLightSyncMs = 0;

// Interactive Camera Orbit / Pan / Zoom State
const camState = {
  targetX: -2,
  targetZ: 2,
  distance: 86,
  yaw: -0.45,
  pitch: 0.72,
};

let selectedBuildingId: string | null = null;
let selectedGlobeHub: { id: string; name: string; region: string; owned: boolean } | null = null;
let selectedGlobeTruckId: number | null = null;
let selectedGlobeTruckCluster: number[] = [];
let latestCompanyName = 'NexHaul HQ';

function syncBuildingPinStyles() {
  const buildings = getCityBuildings(latestCompanyName);
  buildings.forEach((item) => {
    const el = document.getElementById(`pin3d-${item.id}`);
    if (!el) return;
    const isSel = item.id === selectedBuildingId;
    const circle = el.querySelector('.pin-circle') as HTMLElement | null;
    if (!circle) return;
    circle.style.width = isSel ? '36px' : '32px';
    circle.style.height = isSel ? '36px' : '32px';
    circle.style.background = isSel ? '#facc15' : 'rgba(13, 21, 34, 0.92)';
    circle.style.color = isSel ? '#0b1120' : item.pinColor;
    circle.style.borderColor = isSel ? '#fde047' : item.pinColor;
    const oldPtr = circle.querySelector('.pin-ptr');
    if (oldPtr) oldPtr.remove();
    if (isSel) {
      const ptr = document.createElement('span');
      ptr.className = 'pin-ptr';
      ptr.style.cssText = 'position:absolute; bottom:-6px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:5px solid transparent; border-right:5px solid transparent; border-top:6px solid #facc15;';
      circle.appendChild(ptr);
    }
  });
}

export function resetMapUiSelection() {
  selectedBuildingId = null;
  selectedGlobeHub = null;
  selectedGlobeTruckId = null;
  selectedGlobeTruckCluster = [];
  homeState.showCentralLog = false;
  globeCtrl?.setSelectedTruck(null);
  syncBuildingPinStyles();
  if (city2dCtrl) {
    const S = get();
    city2dCtrl.updateState(Array.isArray(S?.active) ? S.active.length : 0, null);
  }
}

if (typeof window !== 'undefined') {
  window.__selectGlobeHub = (hubInfo) => {
    selectedGlobeHub = hubInfo;
    refresh();
  };
  window.__selectGlobeTruck = (truckId) => {
    if (truckId === null) {
      selectedGlobeTruckId = null;
      selectedGlobeTruckCluster = [];
    } else {
      selectedGlobeTruckId = selectedGlobeTruckId === truckId ? null : truckId;
      selectedGlobeTruckCluster = [];
      selectedGlobeHub = null;
    }
    globeCtrl?.setSelectedTruck(selectedGlobeTruckId);
    refresh();
  };
  window.__selectGlobeTruckCluster = (truckIds) => {
    const uniqueIds = Array.from(new Set(truckIds.filter((id) => typeof id === 'number' && Number.isFinite(id))));
    if (uniqueIds.length === 0) {
      selectedGlobeTruckId = null;
      selectedGlobeTruckCluster = [];
    } else if (uniqueIds.length === 1) {
      const only = uniqueIds[0];
      selectedGlobeTruckId = selectedGlobeTruckId === only ? null : only;
      selectedGlobeTruckCluster = [];
      selectedGlobeHub = null;
    } else {
      // Keep stable sorted cluster order so repeated taps cycle smoothly through every overlapping truck
      const sorted = [...uniqueIds].sort((a, b) => a - b);
      const curIdx = selectedGlobeTruckId !== null ? sorted.indexOf(selectedGlobeTruckId) : -1;
      selectedGlobeTruckId = curIdx >= 0 ? sorted[(curIdx + 1) % sorted.length] : sorted[0];
      selectedGlobeTruckCluster = sorted;
      selectedGlobeHub = null;
    }
    globeCtrl?.setSelectedTruck(selectedGlobeTruckId);
    refresh();
  };
}

function updateCameraPosition() {
  if (!camera) return;
  const sinP = Math.sin(camState.pitch);
  const cosP = Math.cos(camState.pitch);
  camera.position.set(
    camState.targetX + camState.distance * cosP * Math.sin(camState.yaw),
    camState.distance * sinP,
    camState.targetZ + camState.distance * cosP * Math.cos(camState.yaw)
  );
  camera.lookAt(camState.targetX, 0.8, camState.targetZ);
}

function updateBuildingMarkers() {
  if (!camera || !sceneHandle) return;
  const overlay = document.getElementById('map3d-pins-layer');
  if (!overlay) return;

  const width = overlay.clientWidth;
  const height = overlay.clientHeight;
  if (!width || !height) return;

  const buildings = getCityBuildings(latestCompanyName);
  const v = new THREE.Vector3();

  buildings.forEach((b) => {
    const pinEl = document.getElementById(`pin3d-${b.id}`);
    if (!pinEl) return;
    const wp = sceneHandle!.toWorld(b.nx, b.nz);
    v.set(wp.x, 4.6, wp.z);
    v.project(camera!);

    if (v.z > 1) {
      pinEl.style.display = 'none';
      return;
    }

    const sx = (v.x * 0.5 + 0.5) * width;
    const sy = (-v.y * 0.5 + 0.5) * height;
    pinEl.style.display = 'flex';
    pinEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
  });
}

function startLoop() {
  if (animFrameId !== null) cancelAnimationFrame(animFrameId);
  let lastT = performance.now();
  let lastRenderT = 0;

  const tick = (now: number) => {
    if (!renderer || !renderer.domElement.isConnected) {
      animFrameId = null;
      return;
    }
    animFrameId = requestAnimationFrame(tick);

    // Throttle to ~30fps on mobile WebView to keep UI snappy
    if (now - lastRenderT < 32) return;
    lastRenderT = now;

    const dt = Math.min(0.08, (now - lastT) / 1000);
    lastT = now;

    if (!scene || !camera || !sceneHandle) return;

    // Animate 3D traffic vehicles along highway & avenues
    sceneHandle.agents.forEach((ag) => {
      ag.progress = (ag.progress + ag.dir * ag.speed * dt + 1) % 1;
      const span = ag.max - ag.min;
      const coord = ag.min + ag.progress * span;
      if (ag.axis === 'z') {
        ag.mesh.position.z = coord;
      } else {
        ag.mesh.position.x = coord;
      }
    });

    // Pulse harbor lighthouse beacons
    const pulse = 0.8 + 0.25 * Math.sin(now * 0.004);
    sceneHandle.beacons.forEach((b) => b.scale.setScalar(pulse));

    // Sync 3D City daylight rig with game simulation clock (every ~1s)
    if (now - lastCityLightSyncMs >= 1000) {
      lastCityLightSyncMs = now;
      applyCity3DDaylight(get());
    }

    renderer.render(scene, camera);
    updateBuildingMarkers();
  };

  animFrameId = requestAnimationFrame(tick);
}

function applyCity3DDaylight(S: any) {
  if (!scene || !cityHemiLight || !citySunLight) return;
  const clock = computeGameSimClock(S, Date.now());
  const d = computeDaylightState(clock.simHour);
  citySunLight.color.setHex(d.sunColorHex);
  citySunLight.intensity = d.sunIntensity;
  citySunLight.position.set(d.sunVec[0] * 92, d.sunVec[1] * 92, d.sunVec[2] * 92);
  cityHemiLight.color.setHex(d.hemiSkyHex);
  cityHemiLight.groundColor.setHex(d.hemiGroundHex);
  cityHemiLight.intensity = d.hemiIntensity;
  if (scene.background instanceof THREE.Color) {
    scene.background.setHex(d.skyBgHex);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.setHex(d.fogHex);
  }
}

function attachPointerControls(canvas: HTMLCanvasElement) {
  let activePointers = new Map<number, { x: number; y: number }>();
  let prevDist = 0;
  let prevMid: { x: number; y: number } | null = null;
  let dragStart: { x: number; y: number } | null = null;
  let isOrbiting = false;

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY };
      isOrbiting = e.shiftKey || e.button === 2;
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      prevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      prevMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1 && dragStart) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      dragStart = { x: e.clientX, y: e.clientY };

      if (isOrbiting) {
        camState.yaw -= dx * 0.007;
        camState.pitch = Math.max(0.35, Math.min(1.38, camState.pitch + dy * 0.006));
      } else {
        // Pan relative to camera yaw
        const panScale = camState.distance * 0.0018;
        const cosY = Math.cos(camState.yaw);
        const sinY = Math.sin(camState.yaw);
        camState.targetX = Math.max(-42, Math.min(42, camState.targetX - (dx * cosY + dy * sinY) * panScale));
        camState.targetZ = Math.max(-35, Math.min(35, camState.targetZ - (-dx * sinY + dy * cosY) * panScale));
      }
      updateCameraPosition();
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };

      if (prevDist > 0) {
        const ratio = prevDist / Math.max(10, dist);
        camState.distance = Math.max(20, Math.min(135, camState.distance * ratio));
      }
      if (prevMid) {
        const dx = mid.x - prevMid.x;
        const dy = mid.y - prevMid.y;
        camState.yaw -= dx * 0.005;
        camState.pitch = Math.max(0.35, Math.min(1.38, camState.pitch + dy * 0.004));
      }
      prevDist = dist;
      prevMid = mid;
      updateCameraPosition();
    }
  });

  const endPtr = (e: PointerEvent) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      prevDist = 0;
      prevMid = null;
    }
    if (activePointers.size === 0) {
      dragStart = null;
    }
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camState.distance = Math.max(20, Math.min(135, camState.distance + e.deltaY * 0.04));
    updateCameraPosition();
  }, { passive: false });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

function pinIconSvg(id: string): string {
  switch (id) {
    case 'DISPATCH_HUB':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="11" height="18" rx="1"/><path d="M15 9h5v12h-5"/><path d="M8 7h3M8 11h3M8 15h3M17 13h1M17 17h1"/></svg>`;
    case 'CITY_HALL':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/></svg>`;
    case 'GOVERNMENT':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 18h18M2 21h20"/></svg>`;
    case 'BANK':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14h2"/></svg>`;
    case 'SPARE_PARTS':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
    case 'DEALERSHIP':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4h14v11H1z"/><path d="M15 8h4l3 3v4h-7V8z"/><circle cx="5.5" cy="17.5" r="2.2"/><circle cx="17.5" cy="17.5" r="2.2"/></svg>`;
    case 'FUEL_DEPOT':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15"/><path d="M4 20h10M14 9h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-3-3"/><rect x="7" y="6" width="4" height="4"/></svg>`;
    case 'TRAILER_MARKET':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="15" height="10" rx="1"/><path d="M17 10h3l2 3v3h-5M2 12h15"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="13.5" cy="17.5" r="1.8"/></svg>`;
    case 'FREIGHT_PORT':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><path d="M4 15l1.5-5h13L20 15M8 10V6h8v4M12 6V3"/></svg>`;
    case 'BID_HOUSE':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4l6 6-2 2-6-6 2-2zM8 10l6 6-2 2-6-6 2-2zM4 20l6-6M13 7l-6 6"/></svg>`;
    case 'COMPANY_HQ':
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H12a3 3 0 0 0 3-3V9a3 3 0 0 1 3-3"/></svg>`;
    default:
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>`;
  }
}

function createPinsOverlay(container: HTMLElement) {
  const pinsLayer = document.createElement('div');
  pinsLayer.id = 'map3d-pins-layer';
  pinsLayer.style.cssText = 'position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:5;';

  const buildings = getCityBuildings(latestCompanyName);
  buildings.forEach((b) => {
    const btn = document.createElement('button');
    btn.id = `pin3d-${b.id}`;
    btn.title = b.name;
    btn.setAttribute('aria-label', b.name);
    btn.setAttribute('data-act', 'selectBuilding3D');
    btn.setAttribute('data-id', b.id);
    const isSelected = selectedBuildingId === b.id;
    btn.style.cssText = `
      position:absolute; left:0; top:0; pointer-events:auto; cursor:pointer;
      display:flex; align-items:center; justify-content:center; gap:0; padding:0;
      min-width:44px; min-height:44px; background:transparent; border:none;
    `;
    const circleStyle = `
      width:${isSelected ? 36 : 32}px; height:${isSelected ? 36 : 32}px; border-radius:999px;
      display:grid; place-items:center; position:relative;
      background:${isSelected ? '#facc15' : 'rgba(13, 21, 34, 0.92)'};
      color:${isSelected ? '#0b1120' : b.pinColor};
      border:2px solid ${isSelected ? '#fde047' : b.pinColor};
      box-shadow:0 4px 12px rgba(0,0,0,0.48), 0 0 0 2px rgba(11,17,32,0.55);
      transition:transform 0.14s ease, background 0.14s ease;
    `;
    const badgeDot = b.hasNotification
      ? `<span class="pin-notif" style="position:absolute; top:50%; right:6px; transform:translateY(-50%); width:6px; height:6px; border-radius:50%; background:#f97316; box-shadow:0 0 0 1.5px rgba(13,21,34,0.85);"></span>`
      : '';
    const ptr = isSelected
      ? `<span class="pin-ptr" style="position:absolute; bottom:-6px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:5px solid transparent; border-right:5px solid transparent; border-top:6px solid #facc15;"></span>`
      : '';
    const pillWrap = b.hasNotification
      ? `padding:3px 16px 3px 3px; border-radius:999px; background:rgba(13,21,34,0.78); box-shadow:0 3px 10px rgba(0,0,0,0.35);`
      : '';
    btn.innerHTML = `<span class="pin-shell" style="position:relative; display:inline-flex; align-items:center; ${pillWrap}"><span class="pin-circle" style="${circleStyle}">${pinIconSvg(b.id)}${ptr}</span>${badgeDot}</span>`;
    pinsLayer.appendChild(btn);
  });
  container.appendChild(pinsLayer);
}

function computeYardSnapshot(S: any): YardSnapshot {
  const fleet = Array.isArray(S?.fleet) ? S.fleet : [];
  const active = Array.isArray(S?.active) ? S.active : [];
  const repairs = Array.isArray(S?.repairs) ? S.repairs : [];
  const now = Date.now();

  const activeByTruckId = new Map<number, any>();
  for (const a of active) {
    const tid = Number(a?.truck ?? a?.truckId);
    if (Number.isFinite(tid) && tid > 0) activeByTruckId.set(tid, a);
  }

  const repairIds = new Set<number>();
  for (const r of repairs) {
    const tid = Number(r?.truckId ?? r?.truck);
    if (Number.isFinite(tid) && tid > 0) repairIds.add(tid);
  }
  if (S?.repairTruckId) repairIds.add(Number(S.repairTruckId));

  const trucks: YardTruckRecord[] = [];
  let idleTrucks = 0;
  let repairTrucks = 0;

  for (let i = 0; i < fleet.length; i++) {
    const t = fleet[i];
    const id = Number(t?.id ?? i + 1);
    const job = activeByTruckId.get(id);
    const inRepair = repairIds.has(id) || t?.status === 'repair';

    let phase: YardTruckPhase = 'idle';
    let loadingProgress = 0;
    let jobKey: string | undefined;

    if (inRepair) {
      phase = 'repair';
      repairTrucks++;
    } else if (job) {
      const stage = String(job.stage || 'driving');
      const startMs = Number(job.stageStartedAt ?? job.start ?? now);
      const endMs = Number(job.stageEndsAt ?? job.end ?? now + 1);
      jobKey = job.id ? String(job.id) : `${id}-${startMs}`;

      if (stage === 'loading') {
        phase = 'loading';
        loadingProgress = Math.max(0, Math.min(1, (now - startMs) / Math.max(1, endMs - startMs)));
      } else if (stage === 'unloading') {
        phase = 'unloading';
        loadingProgress = Math.max(0, Math.min(1, (now - startMs) / Math.max(1, endMs - startMs)));
      } else if (stage === 'driving') {
        const kmDone = Number(job.kmTravelled || 0);
        const totalKm = Math.max(1, Number(job.km || 100));
        phase = kmDone < Math.min(8, totalKm * 0.08) ? 'driving_out' : 'on_road';
      } else {
        phase = 'on_road';
      }
    } else {
      phase = 'idle';
      idleTrucks++;
    }

    const trailerType = job?.trailer || t?.trailer || null;
    trucks.push({
      id,
      code: String(t?.code || `TRK-${id}`),
      name: String(t?.name || t?.model || `Truck ${id}`),
      modelId: t?.modelId ? String(t.modelId) : undefined,
      cabColor: resolveTruckCabColor(t?.modelId ? String(t.modelId) : String(t?.name || ''), id),
      trailerType: trailerType ? String(trailerType) : null,
      phase,
      loadingProgress,
      jobKey,
    });
  }

  const trailerTypes = Array.isArray(S?.trailers)
    ? S.trailers.map((t: any) => (typeof t === 'string' ? t : t?.type || 'curtain'))
    : [];

  const curL = Number(S?.fuelBunker?.currentLiters ?? 4500);
  const maxL = Math.max(1, Number(S?.fuelBunker?.maxCapacity ?? 12000));

  return {
    totalTrucks: fleet.length,
    idleTrucks,
    activeTrucks: active.length,
    repairTrucks,
    trailerTypes,
    fuelRatio: Math.max(0, Math.min(1, curL / maxL)),
    trucks,
    simulationDay: S?.simulationDay,
    lastAccountingDayTimestamp: S?.lastAccountingDayTimestamp,
  };
}

export function syncLeafletMap(S: any) {
  latestCompanyName = S?.company ? `${S.company} HQ` : 'NexHaul HQ';
  if (homeState.showCentralLog) {
    if (animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    scene = null;
    camera = null;
    sceneHandle = null;
    if (globeCtrl) globeCtrl.dispose();
    if (city2dCtrl) city2dCtrl.dispose();
    lastContainerEl = null;
    lastRenderedMapMode = null;
    return;
  }
  const container = document.getElementById('leaflet-map-container');
  if (!container) return;

  const preferredBase = S?.settings?.mapMode === 'city' || S?.settings?.mapMode === 'globe' ? S.settings.mapMode : '2d';
  const mode = homeState.mapViewMode || preferredBase;
  const yardSnapshot = computeYardSnapshot(S);

  const teardown3DCity = () => {
    if (animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    scene = null;
    camera = null;
    sceneHandle = null;
    cityHemiLight = null;
    citySunLight = null;
  };

  // Tear down previous renderer if container or mode changed
  if (lastContainerEl !== container || lastRenderedMapMode !== mode) {
    lastContainerEl = container;
    lastRenderedMapMode = mode;

    if (mode !== 'city') teardown3DCity();
    if (mode !== 'globe' && globeCtrl) globeCtrl.dispose();
    if (mode !== '2d' && city2dCtrl) city2dCtrl.dispose();

    if (mode === '2d') {
      if (!city2dCtrl) city2dCtrl = createCity2DController();
      city2dCtrl.setSnapshotProvider(() => computeYardSnapshot(get()));
      city2dCtrl.mount(container, latestCompanyName, (b) => {
        selectedBuildingId = selectedBuildingId === b.id ? null : b.id;
        const st = get();
        city2dCtrl?.updateState(Array.isArray(st?.active) ? st.active.length : 0, selectedBuildingId, computeYardSnapshot(st));
        syncBuildingPinStyles();
        refresh();
      });
      createPinsOverlay(container);
      city2dCtrl.updateState((S?.active || []).length, selectedBuildingId, yardSnapshot);
      return;
    }

    if (mode === 'globe') {
      if (!globeCtrl) globeCtrl = createGlobeController();
      globeCtrl.mount(container);
      globeCtrl.setSelectedTruck(selectedGlobeTruckId);
      globeCtrl.updateData(S);
      return;
    }
  }

  if (mode === '2d') {
    if (city2dCtrl) {
      city2dCtrl.updateState((S?.active || []).length, selectedBuildingId, yardSnapshot);
    }
    return;
  }

  if (mode === 'globe') {
    if (globeCtrl) {
      globeCtrl.resize(container.clientWidth, container.clientHeight);
      globeCtrl.setSelectedTruck(selectedGlobeTruckId);
      globeCtrl.updateData(S);
    }
    return;
  }

  if (!renderer) {
    container.innerHTML = '';

    const w = container.clientWidth || 360;
    const h = container.clientHeight || 300;

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    createPinsOverlay(container);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    scene.fog = new THREE.FogExp2(0x0b1120, 0.0042);

    camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 300);
    updateCameraPosition();

    // Lighting (Dynamic game-simulation Sun + Sky Hemisphere)
    cityHemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.95);
    scene.add(cityHemiLight);

    citySunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    citySunLight.position.set(42, 65, 34);
    scene.add(citySunLight);
    applyCity3DDaylight(S);
    lastCityLightSyncMs = performance.now();

    sceneHandle = buildCity3DScene(scene);
    attachPointerControls(renderer.domElement);
    startLoop();
  } else if (renderer && camera) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w && h) {
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    if (animFrameId === null) startLoop();
  }
}

action('selectBuilding3D', (d) => {
  if (!d.id) return;
  const nextId = selectedBuildingId === d.id ? null : d.id;
  selectedBuildingId = nextId;
  if (nextId && sceneHandle) {
    const buildings = getCityBuildings(latestCompanyName);
    const b = buildings.find((x) => x.id === nextId);
    if (b) {
      const wp = sceneHandle.toWorld(b.nx, b.nz);
      camState.targetX = wp.x;
      camState.targetZ = wp.z;
      updateCameraPosition();
    }
  }
  const st = get();
  if (city2dCtrl) {
    city2dCtrl.updateState(Array.isArray(st?.active) ? st.active.length : 0, selectedBuildingId, computeYardSnapshot(st));
  }
  syncBuildingPinStyles();
  refresh();
});

action('enterBuilding3D', (d) => {
  const buildings = getCityBuildings(latestCompanyName);
  const b = buildings.find((x) => x.id === d.id);
  if (b) {
    set((s) => {
      s.tab = b.targetTab;
    });
  }
});

action('setMapViewMode', (d) => {
  const S = (window as any).__getStore?.();
  const preferredBase = S?.settings?.mapMode === 'city' ? 'city' : '2d';
  const nextMode = d.mode === 'globe' ? 'globe' : d.mode === 'city' ? 'city' : d.mode === '2d' ? '2d' : preferredBase;
  homeState.mapViewMode = nextMode;
  homeState.showCentralLog = false;
  selectedGlobeHub = null;
  selectedGlobeTruckId = null;
  globeCtrl?.setSelectedTruck(null);
  lastRenderedMapMode = null;
  refresh();
});

action('toggleCentralLog', () => {
  homeState.showCentralLog = !homeState.showCentralLog;
  if (!homeState.showCentralLog) {
    lastContainerEl = null;
    lastRenderedMapMode = null;
  }
  refresh();
});

action('closeGlobeTruckGps', () => {
  selectedGlobeTruckId = null;
  selectedGlobeTruckCluster = [];
  globeCtrl?.setSelectedTruck(null);
  refresh();
});

action('selectGlobeTruckFromCluster', (d) => {
  const nextId = Number((d as any)?.id);
  if (!Number.isFinite(nextId)) return;
  selectedGlobeTruckId = nextId;
  selectedGlobeHub = null;
  globeCtrl?.setSelectedTruck(selectedGlobeTruckId);
  refresh();
});

action('closeGlobeHubCard', () => {
  selectedGlobeHub = null;
  refresh();
});

action('openGlobeHubAction', () => {
  selectedGlobeHub = null;
  set((s) => {
    s.tab = 'network';
  });
});

action('globeFocusRegion', (d) => {
  if (d.region && globeCtrl) {
    homeState.selectedRegion = d.region as any;
    selectedGlobeHub = null;
    globeCtrl.focusRegion(d.region);
    refresh();
  }
});

action('map3dResetCam', () => {
  if (homeState.mapViewMode === 'globe' && globeCtrl) {
    globeCtrl.reset();
    return;
  }
  if (homeState.mapViewMode === '2d' && city2dCtrl) {
    city2dCtrl.resetCamera();
    return;
  }
  camState.targetX = -2;
  camState.targetZ = 2;
  camState.distance = 86;
  camState.yaw = -0.45;
  camState.pitch = 0.72;
  updateCameraPosition();
});

action('map3dZoomIn', () => {
  if (homeState.mapViewMode === 'globe' && globeCtrl) {
    globeCtrl.zoom(1);
    return;
  }
  camState.distance = Math.max(20, camState.distance - 8);
  updateCameraPosition();
});

action('map3dZoomOut', () => {
  if (homeState.mapViewMode === 'globe' && globeCtrl) {
    globeCtrl.zoom(-1);
    return;
  }
  camState.distance = Math.min(105, camState.distance + 8);
  updateCameraPosition();
});

action('map3dOrbitLeft', () => {
  camState.yaw -= 0.35;
  updateCameraPosition();
});

action('map3dOrbitRight', () => {
  camState.yaw += 0.35;
  updateCameraPosition();
});

action('openWelcomeHome', () => {
  (window as any).__openWelcomeHome?.();
});

action('toggleMapExpand', () => {
  homeState.mapExpanded = !homeState.mapExpanded;
  refresh();
});

action('openDispatchFromHud', () => {
  set((s) => {
    s.tab = 'dispatch';
  });
});

action('openTownHallFromHud', () => {
  set((s) => {
    s.tab = 'townhall';
  });
});

export function renderMap(S: any): string {
  latestCompanyName = S?.company ? `${S.company} HQ` : 'NexHaul HQ';
  const preferredBase = S?.settings?.mapMode === 'city' ? 'city' : '2d';
  const mode = homeState.mapViewMode || preferredBase;
  const toggleTarget = mode === 'globe' ? preferredBase : 'globe';
  const toggleLabel = mode === 'globe' ? (preferredBase === 'city' ? '3D City' : '2D HQ') : '3D Globe';
  const buildings = getCityBuildings(latestCompanyName);
  const selected: CityBuilding3D | undefined = selectedBuildingId
    ? buildings.find((b) => b.id === selectedBuildingId)
    : undefined;

  const activeArr = Array.isArray(S?.active) ? S.active : [];
  if (selectedGlobeTruckCluster.length > 0) {
    selectedGlobeTruckCluster = selectedGlobeTruckCluster.filter((id) =>
      activeArr.some((a: any) => Number(a?.truck ?? a?.truckId) === id)
    );
  }
  if (
    selectedGlobeTruckId !== null &&
    !activeArr.some((a: any) => Number(a?.truck ?? a?.truckId) === selectedGlobeTruckId)
  ) {
    selectedGlobeTruckId = selectedGlobeTruckCluster[0] ?? null;
    globeCtrl?.setSelectedTruck(selectedGlobeTruckId);
  }
  const globeGpsHtml =
    mode === 'globe' && selectedGlobeTruckId !== null
      ? renderGlobeGpsCard(S, selectedGlobeTruckId, selectedGlobeTruckCluster)
      : '';

  const showLog = Boolean(homeState.showCentralLog);
  setTimeout(() => syncLeafletMap(S), 30);

  return `
    <div style="position:relative; width:100%; height:calc(100dvh - 104px); min-height:460px; background:${showLog ? 'var(--bg)' : mode === 'globe' ? '#020b1f' : '#0e3346'}; border-radius:14px; overflow:hidden; border:1px solid var(--line); box-shadow:var(--shadow-md);">
      ${showLog ? `
        <!-- Central Operations Log Board (replaces map while toggled open) -->
        <div style="position:absolute; inset:0; z-index:10; padding:56px 12px 12px; display:flex; flex-direction:column; min-height:0; background:var(--bg);">
          ${renderCentralOpsLog(S, { fillHeight: true, closeAction: 'toggleCentralLog' })}
        </div>
      ` : `
        <!-- Full-bleed Interactive Map Viewport (2D City / 3D City / 3D Globe) -->
        <div id="leaflet-map-container" style="width:100%; height:100%; position:relative; overflow:hidden;"></div>
      `}

      <!-- Floating Top Command Strip (Solid translucent surfaces for fast WebGL compositing) -->
      <div style="position:absolute; top:10px; left:10px; right:10px; z-index:12; display:flex; flex-direction:column; gap:7px; pointer-events:none;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:7px; pointer-events:auto;">
          <!-- Switch City Map <-> 3D Globe (icon-only) -->
          <button
            data-act="setMapViewMode"
            data-mode="${toggleTarget}"
            title="${toggleLabel}"
            aria-label="${toggleLabel}"
            style="display:inline-flex; align-items:center; justify-content:center; width:38px; height:38px; padding:0; border-radius:999px; background:rgba(8,17,36,0.92); border:1px solid rgba(56,189,248,0.55); color:#38bdf8; cursor:pointer; box-shadow:0 4px 14px rgba(0,0,0,0.45);"
          >
            <span style="display:inline-flex;">${ic(toggleTarget === 'globe' ? 'online' : 'map')}</span>
          </button>

          <div style="display:flex; align-items:center; gap:6px;">
            ${!showLog && mode === 'globe' ? `
              <button class="btn alt" style="width:36px; height:36px; padding:0; font-size:14px; font-weight:900; border-radius:999px; background:rgba(8,17,36,0.92); border:1px solid rgba(148,163,184,0.3); box-shadow:0 4px 12px rgba(0,0,0,0.4);" data-act="map3dZoomIn" title="Zoom In">+</button>
              <button class="btn alt" style="width:36px; height:36px; padding:0; font-size:14px; font-weight:900; border-radius:999px; background:rgba(8,17,36,0.92); border:1px solid rgba(148,163,184,0.3); box-shadow:0 4px 12px rgba(0,0,0,0.4);" data-act="map3dZoomOut" title="Zoom Out">&minus;</button>
            ` : ''}
            <button
              class="btn ${showLog ? 'gold' : 'alt'}"
              style="width:36px; height:36px; padding:0; font-size:11px; font-weight:900; border-radius:999px; ${showLog ? '' : 'background:rgba(8,17,36,0.92); border:1px solid rgba(148,163,184,0.35);'} box-shadow:0 4px 12px rgba(0,0,0,0.4);"
              data-act="toggleCentralLog"
              title="${showLog ? 'Close Central Log' : 'Central Operations Log'}"
              aria-label="${showLog ? 'Close Central Operations Log' : 'Open Central Operations Log'}"
              aria-pressed="${showLog}"
            >${ic('activity')}</button>
            <button class="btn alt" style="width:36px; height:36px; padding:0; font-size:11px; font-weight:900; border-radius:999px; background:rgba(8,17,36,0.92); box-shadow:0 4px 12px rgba(0,0,0,0.4);" data-act="tab" data-id="settings" title="Map & App Settings">${ic('settings')}</button>
            <button class="btn gold" style="width:36px; height:36px; padding:0; font-size:11px; font-weight:900; border-radius:999px; box-shadow:0 4px 12px rgba(0,0,0,0.4);" data-act="openWelcomeHome" title="Home">${ic('home')}</button>
          </div>
        </div>

        ${!showLog && mode === 'globe' ? `
          <div style="display:flex; gap:6px; overflow-x:auto; pointer-events:auto; padding-bottom:2px;">
            ${['All', 'Africa', 'Europe', 'America', 'Asia'].map((r) => `
              <button class="btn ${homeState.selectedRegion === r ? 'gold' : 'alt'}" style="min-height:34px; padding:5px 12px; font-size:10.5px; font-weight:800; flex-shrink:0; border-radius:999px; background:${homeState.selectedRegion === r ? 'var(--gold)' : 'rgba(8,17,36,0.90)'}; color:${homeState.selectedRegion === r ? '#090d16' : '#e2e8f0'};" data-act="globeFocusRegion" data-region="${r}">
                ${r}
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Fixed Bottom Building / Globe Hub Inspector Card -->
      ${showLog ? '' : mode !== 'globe' && selected ? `
        <div style="position:fixed; left:50%; transform:translateX(-50%); bottom:calc(10px + env(safe-area-inset-bottom)); width:calc(100% - 20px); max-width:700px; z-index:45; padding:11px 13px; background:rgba(15,23,42,0.96); border:1px solid var(--line); border-radius:14px; display:flex; justify-content:space-between; align-items:center; gap:10px; box-shadow:0 10px 28px rgba(0,0,0,0.6);">
          <div style="min-width:0; flex:1;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="width:8px; height:8px; border-radius:50%; background:${selected.pinColor}; flex-shrink:0;"></span>
              <span style="font-size:13px; font-weight:800; color:var(--tx); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${selected.name}</span>
              <span style="font-size:9px; font-family:var(--font-mono); color:var(--gold); text-transform:uppercase; flex-shrink:0;">${selected.district}</span>
            </div>
            <div style="font-size:11px; color:var(--mu); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${selected.description}
            </div>
          </div>
          <button class="btn gold" style="padding:9px 14px; font-size:11px; font-weight:900; flex-shrink:0; border-radius:10px;" data-act="enterBuilding3D" data-id="${selected.id}">
            Open &rarr;
          </button>
        </div>
      ` : globeGpsHtml ? globeGpsHtml : mode === 'globe' && selectedGlobeHub ? `
        <div style="position:fixed; left:50%; transform:translateX(-50%); bottom:calc(10px + env(safe-area-inset-bottom)); width:calc(100% - 20px); max-width:700px; z-index:45; padding:11px 13px; background:rgba(8,17,36,0.95); border:1px solid rgba(56,189,248,0.4); border-radius:14px; display:flex; justify-content:space-between; align-items:center; gap:10px; box-shadow:0 10px 28px rgba(0,0,0,0.65);">
          <div style="min-width:0; flex:1;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:13px; font-weight:800; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${selectedGlobeHub.name}</span>
              <span style="font-size:10px; font-weight:800; color:${selectedGlobeHub.owned ? '#facc15' : '#38bdf8'}; flex-shrink:0;">${selectedGlobeHub.owned ? 'Owned Hub' : selectedGlobeHub.region}</span>
            </div>
            <div style="font-size:11px; color:#94a3b8; margin-top:2px;">
              ${selectedGlobeHub.owned ? 'Active logistics terminal connected to your network.' : 'Available regional hub terminal in network directory.'}
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
            <button class="btn gold" style="min-height:38px; padding:8px 12px; font-size:11px; font-weight:900; border-radius:10px;" data-act="openGlobeHubAction">
              Network &rarr;
            </button>
            <button class="btn alt" style="width:36px; height:36px; padding:0; font-size:12px; border-radius:10px;" data-act="closeGlobeHubCard" aria-label="Dismiss">&times;</button>
          </div>
        </div>
      ` : ''}
    </div>
    <div style="height:68px;"></div>
  `;
}
