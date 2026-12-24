import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  latLonToVec3,
  findLocation,
  normalizeLonDelta,
} from './globe/globeMath';
import {
  createSpaceBackdropTexture,
  createStarSpriteTexture,
  createEarthCoronaTexture,
  createNightLightsTexture,
} from './globe/globeTextures';
import {
  createEarthSurfaceMaterial,
  createOuterAtmosphereMaterial,
} from './globe/globeMaterials';
import { computeRealTimeSolarCoords } from '../../domain/simulation/solar';
import { applyGlobeTruckSelectionStyle, createGlobeTruckGroup } from './globe/globeTruckMesh';
import { TRUCK_MODELS } from '../../domain/trucks/trucks.data';
import { isElectricTruckModel } from '../../domain/trucks/ev-charging';
import { isCityUnlockedHub } from '../../domain/hubs/hub-facility';
import {
  RoadRouteCurve,
  applyRouteSelectionStyle,
  buildOpenedRouteRibbonMesh,
  buildRoadRibbonMesh,
  buildRoadRouteCurve,
  evaluateRoadPoint,
} from './globe/globeRoadMesh';

declare global {
  interface Window {
    EARTH_TEXTURE_DATA?: string;
    __openTelem?: (truckId: number) => void;
    __selectGlobeHub?: (hubInfo: { id: string; name: string; region: string; owned: boolean } | null) => void;
    __selectGlobeTruck?: (truckId: number | null) => void;
    __selectGlobeTruckCluster?: (truckIds: number[]) => void;
  }
}

export interface GlobeController {
  mount: (container: HTMLElement) => void;
  updateData: (S: any) => void;
  setSelectedTruck: (truckId: number | null) => void;
  focusRegion: (region: string) => void;
  zoom: (delta: number) => void;
  reset: () => void;
  resize: (w: number, h: number) => void;
  dispose: () => void;
}

interface ActiveTruckTrack {
  truckId: number;
  isDeadhead: boolean;
  group: THREE.Group;
  selectRing: THREE.Object3D | null;
  roadMesh: THREE.Mesh | null;
  curve: RoadRouteCurve;
  start: number;
  duration: number;
}

const GLOBE_FOV_DEG = 40;
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(GLOBE_FOV_DEG * 0.5));
const MIN_ZOOM_DIST = 1.42;

/**
 * Computes the camera distance so the entire Earth sphere + cyan halo sits comfortably
 * inside the viewport on BOTH narrow portrait phones and widescreen desktops.
 */
function computeFitDistance(aspect: number, paddingFactor = 1.24): number {
  const safeAspect = Math.max(0.35, Number.isFinite(aspect) ? aspect : 1);
  const distForHeight = paddingFactor / TAN_HALF_FOV;
  const distForWidth = paddingFactor / (TAN_HALF_FOV * safeAspect);
  return Math.max(distForHeight, distForWidth);
}

// Reusable scratch math objects (zero GC in animation loop)
const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _trackPos = new THREE.Vector3();
const _trackNext = new THREE.Vector3();
const _trackUp = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _sunDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export function createGlobeController(): GlobeController {
  const isSoftwareGl = detectSoftwareWebGL();

  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let overlayGroup: THREE.Group | null = null;
  let earthMat: THREE.ShaderMaterial | null = null;
  let atmoMat: THREE.ShaderMaterial | null = null;
  let sunLight: THREE.DirectionalLight | null = null;
  let earthTex: THREE.Texture | null = null;
  let nightTex: THREE.CanvasTexture | null = null;
  let spaceTex: THREE.CanvasTexture | null = null;
  let starSpriteTex: THREE.CanvasTexture | null = null;
  let coronaTex: THREE.CanvasTexture | null = null;
  let envTex: THREE.Texture | null = null;
  let lastSunUpdateMs = 0;

  let animId: number | null = null;
  let hostEl: HTMLElement | null = null;
  let activeTracks: ActiveTruckTrack[] = [];
  let latestActiveJobs = new Map<number, any>();
  let latestFleetById = new Map<number, any>();
  let selectedTruckId: number | null = null;

  let fitDist = 3.85;
  let maxZoomDist = 7.2;
  let camDist = 3.85;
  let targetLat = 16.0;
  let targetLon = 12.0;

  let hasCameraGoal = false;
  let goalDist = 3.85;
  let goalLat = 16.0;
  let goalLon = 12.0;

  let isDragging = false;
  let totalDragPx = 0;
  let prevX = 0;
  let prevY = 0;
  let velLat = 0;
  let velLon = 0;
  let pinchStartDist = 0;
  let pinchStartCam = 0;
  let needsRender = true;
  let lastFrameMs = 0;
  let lastRenderJobKey = '';

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function syncCameraPosition() {
    if (!camera) return;
    latLonToVec3(targetLat, targetLon, camDist, _camPos);
    camera.position.copy(_camPos);
    camera.lookAt(0, 0, 0);
    needsRender = true;
  }

  /**
   * Aligns Earth shader terminator, outer atmosphere scatter, and truck key sunlight
   * to the real-world UTC subsolar coordinate right now.
   */
  function applyRealTimeSun(epochMs: number) {
    const sub = computeRealTimeSolarCoords(epochMs);
    latLonToVec3(sub.lat, sub.lon, 1.0, _sunDir).normalize();
    if (earthMat) {
      earthMat.uniforms.uSunDir.value.copy(_sunDir);
    }
    if (atmoMat) {
      atmoMat.uniforms.uSunDir.value.copy(_sunDir);
    }
    if (sunLight) {
      sunLight.position.copy(_sunDir).multiplyScalar(10);
    }
    lastSunUpdateMs = epochMs;
    needsRender = true;
  }

  function setCameraGoal(lat: number, lon: number, dist?: number) {
    hasCameraGoal = true;
    velLat = 0;
    velLon = 0;
    goalLat = Math.max(-75, Math.min(75, lat));
    goalLon = lon;
    if (dist !== undefined) {
      goalDist = Math.max(MIN_ZOOM_DIST, Math.min(maxZoomDist, dist));
    } else {
      goalDist = camDist;
    }
    needsRender = true;
  }

  function scheduleAfterDraw(cb: () => void) {
    if (!renderer) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      animId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!renderer || !renderer.domElement.isConnected) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        animId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        animId = window.setTimeout(cb, 80);
      }
    };
    animId = window.setTimeout(poll, 5);
  }

  function mount(container: HTMLElement) {
    if (hostEl === container && renderer) return;
    dispose();
    hostEl = container;
    container.innerHTML = '';

    const w = container.clientWidth || 360;
    const h = container.clientHeight || 300;
    const aspect = w / h;

    fitDist = computeFitDistance(aspect, 1.24);
    maxZoomDist = Math.max(7.2, fitDist * 1.45);
    camDist = fitDist;
    goalDist = fitDist;

    scene = new THREE.Scene();
    spaceTex = createSpaceBackdropTexture();
    scene.background = spaceTex;

    camera = new THREE.PerspectiveCamera(GLOBE_FOV_DEG, aspect, 0.1, 100);
    syncCameraPosition();

    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    // Procedural Studio Environment for crisp metallic 3D semi-trucks
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Crisp multi-tier deep-space pinhole starfield (matching reference sky)
    starSpriteTex = createStarSpriteTexture();
    const buildStarLayer = (count: number, size: number, opacity: number, minR: number, maxR: number, seedInit: number) => {
      let seed = seedInit;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const u = rand();
        const v = rand();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const r = minR + rand() * (maxR - minR);
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.cos(phi);
        pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        const tint = rand();
        if (tint > 0.86) {
          colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.95; colors[i * 3 + 2] = 0.82;
        } else if (tint > 0.45) {
          colors[i * 3] = 0.82; colors[i * 3 + 1] = 0.93; colors[i * 3 + 2] = 1.0;
        } else {
          colors[i * 3] = 0.96; colors[i * 3 + 1] = 0.98; colors[i * 3 + 2] = 1.0;
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({
        map: starSpriteTex,
        size,
        vertexColors: true,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      return new THREE.Points(geo, mat);
    };
    scene.add(buildStarLayer(900, 0.16, 0.82, 18, 30, 101));
    scene.add(buildStarLayer(220, 0.28, 0.94, 20, 32, 909));

    // Lighting rig for 3D truck meshes (synced to real-time UTC astronomical sun)
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.92));
    sunLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
    scene.add(sunLight);

    // Earth Texture (sRGB + Max Anisotropy) + Crisp 2048px Night City Pinpoints
    earthTex = new THREE.Texture();
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    earthTex.minFilter = THREE.LinearMipmapLinearFilter;
    earthTex.magFilter = THREE.LinearFilter;

    nightTex = createNightLightsTexture();
    earthMat = createEarthSurfaceMaterial(earthTex, nightTex);

    const earthImg = new Image();
    earthImg.onload = () => {
      if (!earthTex || !earthMat) return;
      earthTex.image = earthImg;
      earthTex.needsUpdate = true;
      earthMat.uniforms.uHasTex.value = 1.0;
      needsRender = true;
    };
    earthImg.src = window.EARTH_TEXTURE_DATA || '';

    const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 96, 64), earthMat);
    scene.add(earthMesh);

    // Outer Atmospheric Turquoise-Cyan Rim Shell with real-time terminator scattering
    atmoMat = createOuterAtmosphereMaterial();
    const atmoShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.062, 64, 48),
      atmoMat
    );
    scene.add(atmoShell);
    applyRealTimeSun(Date.now());

    // Tight Luminous Outer Cyan Halo Corona Sprite
    coronaTex = createEarthCoronaTexture();
    const coronaSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coronaTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    coronaSprite.scale.set(2.58, 2.58, 1);
    scene.add(coronaSprite);

    overlayGroup = new THREE.Group();
    scene.add(overlayGroup);

    // Pointer, Inertia Spin, Pinch-Zoom & Raycast Tapping
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      dom.setPointerCapture(e.pointerId);
      isDragging = true;
      hasCameraGoal = false;
      totalDragPx = 0;
      prevX = e.clientX;
      prevY = e.clientY;
      velLat = 0;
      velLon = 0;
    });

    dom.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      totalDragPx += Math.abs(dx) + Math.abs(dy);
      prevX = e.clientX;
      prevY = e.clientY;
      const sens = 0.12 * (camDist / 3.0);
      velLon = -dx * sens;
      velLat = dy * sens;
      targetLon += velLon;
      targetLat = Math.max(-75, Math.min(75, targetLat + velLat));
      syncCameraPosition();
    });

    dom.addEventListener('pointerup', (e) => {
      if (isDragging && totalDragPx < 10 && overlayGroup && camera && hostEl) {
        const rect = hostEl.getBoundingClientRect();
        const tapX = e.clientX - rect.left;
        const tapY = e.clientY - rect.top;
        pointerNdc.set(
          (tapX / rect.width) * 2 - 1,
          -(tapY / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(pointerNdc, camera);
        _camDir.copy(camera.position).normalize();

        // 1. Prioritize ALL front-hemisphere trucks overlapping the tap point (screen-space + raycast)
        const OVERLAP_RADIUS_PX = 28;
        const candidates = new Map<number, { pxDist: number; camDist: number }>();

        for (let i = 0; i < activeTracks.length; i++) {
          const tr = activeTracks[i];
          _trackUp.copy(tr.group.position).normalize();
          if (_trackUp.dot(_camDir) < 0.02) continue;

          _projVec.copy(tr.group.position).project(camera);
          if (_projVec.z < -1 || _projVec.z > 1) continue;
          const sx = (_projVec.x * 0.5 + 0.5) * rect.width;
          const sy = (-_projVec.y * 0.5 + 0.5) * rect.height;
          const pxDist = Math.hypot(sx - tapX, sy - tapY);
          if (pxDist <= OVERLAP_RADIUS_PX) {
            const camD = camera.position.distanceTo(tr.group.position);
            candidates.set(tr.truckId, { pxDist, camDist: camD });
          }
        }

        // Also include direct raycast hits against truck hit proxies / meshes
        const truckRoots = activeTracks.map((tr) => tr.group);
        const truckHits = truckRoots.length > 0 ? raycaster.intersectObjects(truckRoots, true) : [];
        for (let i = 0; i < truckHits.length; i++) {
          let node: THREE.Object3D | null = truckHits[i].object;
          let tid: number | null = null;
          while (node) {
            if (typeof node.userData?.truckId === 'number' && Number.isFinite(node.userData.truckId)) {
              tid = node.userData.truckId;
              break;
            }
            node = node.parent;
          }
          if (tid !== null && !candidates.has(tid)) {
            const tr = activeTracks.find((t) => t.truckId === tid);
            if (!tr) continue;
            _trackUp.copy(tr.group.position).normalize();
            if (_trackUp.dot(_camDir) < 0.02) continue;
            candidates.set(tid, { pxDist: OVERLAP_RADIUS_PX * 0.9, camDist: truckHits[i].distance });
          }
        }

        let hitTruckIds: number[] = Array.from(candidates.entries())
          .sort((a, b) => a[1].pxDist - b[1].pxDist || a[1].camDist - b[1].camDist || a[0] - b[0])
          .map(([id]) => id);

        // 2. Fallback: raycast route filaments only when tap wasn't on/near any truck
        if (hitTruckIds.length === 0) {
          const roadMeshes = activeTracks.map((tr) => tr.roadMesh).filter((m): m is THREE.Mesh => m !== null);
          const routeHits = roadMeshes.length > 0 ? raycaster.intersectObjects(roadMeshes, false) : [];
          const seenRoutes = new Set<number>();
          for (let i = 0; i < routeHits.length; i++) {
            const ptNormal = _trackUp.copy(routeHits[i].point).normalize();
            if (ptNormal.dot(_camDir) < 0.02) continue;
            const tid = routeHits[i].object.userData?.truckId;
            if (typeof tid === 'number' && Number.isFinite(tid) && !seenRoutes.has(tid)) {
              seenRoutes.add(tid);
              hitTruckIds.push(tid);
            }
          }
        }

        if (hitTruckIds.length > 0) {
          if (window.__selectGlobeTruckCluster) {
            window.__selectGlobeTruckCluster(hitTruckIds);
          } else if (window.__selectGlobeTruck) {
            window.__selectGlobeTruck(hitTruckIds[0]);
          } else if (window.__openTelem) {
            window.__openTelem(hitTruckIds[0]);
          }
        } else {
          window.__selectGlobeTruck?.(null);
          window.__selectGlobeHub?.(null);
        }
      }
      isDragging = false;
    });

    dom.addEventListener('pointercancel', () => {
      isDragging = false;
    });

    dom.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          isDragging = false;
          hasCameraGoal = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy);
          pinchStartCam = camDist;
        }
      },
      { passive: true }
    );

    dom.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && pinchStartDist > 0) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const scale = pinchStartDist / Math.max(10, dist);
          camDist = Math.max(MIN_ZOOM_DIST, Math.min(maxZoomDist, pinchStartCam * scale));
          syncCameraPosition();
        }
      },
      { passive: true }
    );

    dom.addEventListener('touchend', () => {
      pinchStartDist = 0;
    });

    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        hasCameraGoal = false;
        camDist = Math.max(MIN_ZOOM_DIST, Math.min(maxZoomDist, camDist + e.deltaY * 0.002));
        syncCameraPosition();
      },
      { passive: false }
    );

    lastFrameMs = performance.now();
    needsRender = true;

    const tick = (nowMs: number) => {
      if (!renderer || !renderer.domElement.isConnected || !scene || !camera) {
        animId = null;
        return;
      }

      const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      if (hasCameraGoal) {
        const prevLat = targetLat;
        const prevLon = targetLon;
        const prevDist = camDist;

        const lonDelta = normalizeLonDelta(targetLon, goalLon);
        targetLon += lonDelta * (1 - Math.exp(-7.5 * dt));
        targetLat = THREE.MathUtils.damp(targetLat, goalLat, 7.5, dt);
        camDist = THREE.MathUtils.damp(camDist, goalDist, 8.5, dt);

        if (
          Math.abs(targetLat - prevLat) < 0.005 &&
          Math.abs(targetLon - prevLon) < 0.005 &&
          Math.abs(camDist - prevDist) < 0.001
        ) {
          targetLat = goalLat;
          targetLon = goalLon;
          camDist = goalDist;
          hasCameraGoal = false;
        }
        syncCameraPosition();
      } else if (!isDragging && (Math.abs(velLon) > 0.01 || Math.abs(velLat) > 0.01)) {
        const decay = Math.pow(0.92, dt * 60);
        targetLon += velLon * dt * 60;
        targetLat = Math.max(-75, Math.min(75, targetLat + velLat * dt * 60));
        velLon *= decay;
        velLat *= decay;
        syncCameraPosition();
      }

      const epochNow = Date.now();
      if (epochNow - lastSunUpdateMs >= 5000) {
        applyRealTimeSun(epochNow);
      }

      if (activeTracks.length > 0) {
        const truckScale = THREE.MathUtils.clamp((camDist - 0.55) * 0.32, 0.30, 0.90);
        for (let i = 0; i < activeTracks.length; i++) {
          const tr = activeTracks[i];
          const liveJob = latestActiveJobs.get(tr.truckId);
          let pct = Math.max(0, Math.min(1, (epochNow - tr.start) / tr.duration));
          if (liveJob && liveJob.stage && ((liveJob.km || 0) > 0 || (liveJob.dh || 0) > 0)) {
            const totalKm = Math.max(1, (liveJob.dh || 0) + (liveJob.km || 1));
            const doneKm = (liveJob.dhTravelled || 0) + (liveJob.kmTravelled || 0);
            pct = Math.max(0, Math.min(1, doneKm / totalKm));
          }
          // Ride squarely along the ultra-fine curved route filament
          evaluateRoadPoint(tr.curve, pct, _trackPos, 0);
          const nextPct = pct < 0.985 ? pct + 0.015 : Math.max(0, pct - 0.015);
          evaluateRoadPoint(tr.curve, nextPct, _trackNext, 0);
          if (pct >= 0.985) {
            _trackNext.copy(_trackPos).sub(_trackNext).add(_trackPos);
          }

          const isSel = selectedTruckId === tr.truckId;
          _trackUp.copy(_trackPos).normalize();
          // Lift selected truck slightly above overlapping siblings so it stands cleanly on top
          if (isSel) {
            _trackPos.addScaledVector(_trackUp, 0.006);
          }
          tr.group.position.copy(_trackPos);
          tr.group.scale.setScalar(isSel ? truckScale * 1.12 : truckScale);
          tr.group.up.copy(_trackUp);
          tr.group.lookAt(_trackNext);
          if (tr.selectRing) {
            tr.selectRing.visible = isSel;
          }
        }
        needsRender = true;
      }

      if (activeTracks.length > 0) {
        const ringPulse = 1.0 + 0.14 * Math.sin(nowMs * 0.006);
        for (let i = 0; i < activeTracks.length; i++) {
          const tr = activeTracks[i];
          if (tr.selectRing && tr.selectRing.visible) {
            tr.selectRing.scale.setScalar(ringPulse);
            needsRender = true;
          }
        }
      }

      if (needsRender) {
        renderer.render(scene, camera);
        needsRender = false;
      }

      if (isSoftwareGl) {
        scheduleAfterDraw(() => tick(performance.now()));
      } else {
        animId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    animId = requestAnimationFrame(tick);
  }

  function setSelectedTruck(truckId: number | null) {
    selectedTruckId = truckId;
    for (let i = 0; i < activeTracks.length; i++) {
      const tr = activeTracks[i];
      const isSel = selectedTruckId === tr.truckId;
      if (tr.selectRing) {
        tr.selectRing.visible = isSel;
      }
      applyGlobeTruckSelectionStyle(tr.group, isSel);
      if (tr.roadMesh) {
        applyRouteSelectionStyle(tr.roadMesh, tr.isDeadhead, isSel);
      }
    }
    needsRender = true;
  }

  function updateData(S: any) {
    if (!overlayGroup) return;
    if (!S) return;

    const fleetArr = Array.isArray(S.fleet) ? S.fleet : [];
    const nextFleetMap = new Map<number, any>();
    for (let i = 0; i < fleetArr.length; i++) {
      const f = fleetArr[i];
      const fid = Number(f?.id);
      if (Number.isFinite(fid)) nextFleetMap.set(fid, f);
    }
    latestFleetById = nextFleetMap;

    const activeArr = Array.isArray(S.active) ? S.active : [];
    const nextJobsMap = new Map<number, any>();
    for (let i = 0; i < activeArr.length; i++) {
      const j = activeArr[i];
      const tid = Number(j?.truck ?? j?.truckId);
      if (Number.isFinite(tid)) nextJobsMap.set(tid, j);
    }
    latestActiveJobs = nextJobsMap;

    const allOpenedRoutes = Object.values(S.hubRoutes || {}).flat() as any[];
    const hubRoutesKey = allOpenedRoutes
      .map((r: any) => `${r?.originCity}->${r?.destCity}:${r?.level || 1}`)
      .join('|');
    const activeKey = activeArr
      .map((j: any) => `${j?.truck ?? j?.truckId}:${j.from}->${j.to}:${j.start}:${j.end}:${j.isDeadhead ? 1 : 0}`)
      .join(';');
    const renderKey = `${activeKey}__${hubRoutesKey}`;
    if (renderKey === lastRenderJobKey && (overlayGroup.children.length > 0 || (activeArr.length === 0 && allOpenedRoutes.length === 0))) {
      return;
    }
    lastRenderJobKey = renderKey;

    while (overlayGroup.children.length > 0) {
      const ch = overlayGroup.children[0];
      overlayGroup.remove(ch);
      disposeObjectTree(ch);
    }
    activeTracks = [];

    // Ultra-clean globe: NO hub/terminal circles, dots, or halos.
    // Subtle baseline filaments for opened trade routes + bright yellow active truck corridors.
    const activeLaneSet = new Set<string>();
    for (let i = 0; i < activeArr.length; i++) {
      const j = activeArr[i];
      if (j?.from && j?.to) {
        activeLaneSet.add(`${String(j.from).toUpperCase()}->${String(j.to).toUpperCase()}`);
      }
    }

    const renderedBaselineSet = new Set<string>();
    for (let i = 0; i < allOpenedRoutes.length; i++) {
      const r = allOpenedRoutes[i];
      if (!r?.originCity || !r?.destCity) continue;
      const laneKey = `${String(r.originCity).toUpperCase()}->${String(r.destCity).toUpperCase()}`;
      if (activeLaneSet.has(laneKey) || renderedBaselineSet.has(laneKey)) continue;
      renderedBaselineSet.add(laneKey);

      const fromLoc = findLocation(r.originCity);
      const toLoc = findLocation(r.destCity);
      if (!fromLoc?.latLng || !toLoc?.latLng) continue;
      const [fromLat, fromLon] = fromLoc.latLng;
      const [toLat, toLon] = toLoc.latLng;
      if (![fromLat, fromLon, toLat, toLon].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;

      const v1 = latLonToVec3(fromLat, fromLon, 1.0).normalize();
      const v2 = latLonToVec3(toLat, toLon, 1.0).normalize();
      const seed = Math.abs(Math.round((fromLat + toLon) * 17)) + i * 37;
      const curve = buildRoadRouteCurve(v1, v2, seed);
      const isInterHub = isCityUnlockedHub(S, r.destCity);
      overlayGroup!.add(buildOpenedRouteRibbonMesh(curve, laneKey, isInterHub));
    }

    const now = Date.now();
    const initialScale = THREE.MathUtils.clamp((camDist - 0.55) * 0.32, 0.30, 0.90);

    activeArr.forEach((job: any) => {
      const truckId = Number(job?.truck ?? job?.truckId);
      if (!Number.isFinite(truckId)) return;

      const fromLoc = findLocation(job.from);
      const toLoc = findLocation(job.to);
      if (!fromLoc || !toLoc) return;
      if (!Array.isArray(fromLoc.latLng) || !Array.isArray(toLoc.latLng)) return;
      const [fromLat, fromLon] = fromLoc.latLng;
      const [toLat, toLon] = toLoc.latLng;
      if (![fromLat, fromLon, toLat, toLon].every((n) => typeof n === 'number' && Number.isFinite(n))) return;

      const isDeadhead = Boolean(job.isDeadhead);
      const isSelected = selectedTruckId === truckId;
      const v1 = latLonToVec3(fromLat, fromLon, 1.0).normalize();
      const v2 = latLonToVec3(toLat, toLon, 1.0).normalize();
      const seed = Number(job.id) || truckId * 131 + Math.round((fromLat + toLon) * 10);
      const curve = buildRoadRouteCurve(v1, v2, seed);

      const roadMesh = buildRoadRibbonMesh(curve, isDeadhead, isSelected, truckId);
      overlayGroup!.add(roadMesh);

      const duration = Math.max(1, (job.end || now) - (job.start || now));
      const start = job.start || now;
      let pct = Math.max(0, Math.min(1, (now - start) / duration));
      if (job.stage && ((job.km || 0) > 0 || (job.dh || 0) > 0)) {
        const totalKm = Math.max(1, (job.dh || 0) + (job.km || 1));
        const doneKm = (job.dhTravelled || 0) + (job.kmTravelled || 0);
        pct = Math.max(0, Math.min(1, doneKm / totalKm));
      }

      const truckRec = latestFleetById.get(truckId);
      const isEv = truckRec ? isElectricTruckModel(TRUCK_MODELS[truckRec.modelId]) : false;
      const truckGroup = createGlobeTruckGroup(isDeadhead, truckId, isEv);
      const selectRing = truckGroup.getObjectByName('truck-select-ring') || null;
      if (selectRing) {
        selectRing.visible = isSelected;
      }
      applyGlobeTruckSelectionStyle(truckGroup, isSelected);

      evaluateRoadPoint(curve, pct, _trackPos, 0);
      const nextPct = pct < 0.985 ? pct + 0.015 : Math.max(0, pct - 0.015);
      evaluateRoadPoint(curve, nextPct, _trackNext, 0);
      if (pct >= 0.985) {
        _trackNext.copy(_trackPos).sub(_trackNext).add(_trackPos);
      }

      _trackUp.copy(_trackPos).normalize();
      if (isSelected) {
        _trackPos.addScaledVector(_trackUp, 0.006);
      }
      truckGroup.position.copy(_trackPos);
      truckGroup.scale.setScalar(isSelected ? initialScale * 1.12 : initialScale);
      truckGroup.up.copy(_trackUp);
      truckGroup.lookAt(_trackNext);
      overlayGroup!.add(truckGroup);

      activeTracks.push({
        truckId,
        isDeadhead,
        group: truckGroup,
        selectRing,
        roadMesh,
        curve,
        start,
        duration,
      });
    });

    needsRender = true;
  }

  function focusRegion(region: string) {
    if (region === 'Africa') {
      setCameraGoal(6.5, 16.0, Math.max(2.65, fitDist * 0.78));
    } else if (region === 'Europe') {
      setCameraGoal(49.5, 11.0, Math.max(2.35, fitDist * 0.68));
    } else if (region === 'America') {
      setCameraGoal(38.5, -96.0, Math.max(2.65, fitDist * 0.78));
    } else if (region === 'Asia') {
      setCameraGoal(30.0, 102.0, Math.max(2.65, fitDist * 0.78));
    } else {
      setCameraGoal(16.0, 12.0, fitDist);
    }
  }

  function zoom(delta: number) {
    const base = hasCameraGoal ? goalDist : camDist;
    setCameraGoal(hasCameraGoal ? goalLat : targetLat, hasCameraGoal ? goalLon : targetLon, base - delta * 0.55);
  }

  function reset() {
    window.__selectGlobeHub?.(null);
    window.__selectGlobeTruck?.(null);
    setCameraGoal(16.0, 12.0, fitDist);
  }

  function resize(w: number, h: number) {
    if (!renderer || !camera || !w || !h) return;
    const aspect = w / h;
    fitDist = computeFitDistance(aspect, 1.24);
    maxZoomDist = Math.max(7.2, fitDist * 1.45);
    if (camDist > maxZoomDist) {
      camDist = maxZoomDist;
      syncCameraPosition();
    }
    renderer.setSize(w, h);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    needsRender = true;
  }

  function dispose() {
    if (animId !== null) {
      cancelAnimationFrame(animId);
      clearTimeout(animId);
      animId = null;
    }
    if (scene) {
      disposeObjectTree(scene);
      scene = null;
    }
    earthTex?.dispose();
    nightTex?.dispose();
    spaceTex?.dispose();
    starSpriteTex?.dispose();
    coronaTex?.dispose();
    envTex?.dispose();
    earthTex = null;
    nightTex = null;
    spaceTex = null;
    starSpriteTex = null;
    coronaTex = null;
    envTex = null;
    earthMat = null;
    atmoMat = null;
    sunLight = null;

    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    camera = null;
    overlayGroup = null;
    hostEl = null;
    activeTracks = [];
    latestActiveJobs.clear();
    latestFleetById.clear();
    selectedTruckId = null;
    lastRenderJobKey = '';
  }

  return { mount, updateData, setSelectedTruck, focusRegion, zoom, reset, resize, dispose };
}
