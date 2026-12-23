import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  latLonToVec3,
  findLocation,
  evaluateGreatCirclePoint,
  normalizeLonDelta,
} from './globe/globeMath';
import {
  createSpaceBackdropTexture,
  createStarSpriteTexture,
  createEarthCoronaTexture,
  createNightLightsTexture,
} from './globe/globeTextures';
import {
  DEFAULT_SUN_DIR,
  createEarthSurfaceMaterial,
  createOuterAtmosphereMaterial,
} from './globe/globeMaterials';
import { createGlobeTruckGroup } from './globe/globeTruckMesh';

declare global {
  interface Window {
    EARTH_TEXTURE_DATA?: string;
    __openTelem?: (truckId: number) => void;
    __selectGlobeHub?: (hubInfo: { id: string; name: string; region: string; owned: boolean } | null) => void;
    __selectGlobeTruck?: (truckId: number | null) => void;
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
  group: THREE.Group;
  selectRing: THREE.Object3D | null;
  v1: THREE.Vector3;
  v2: THREE.Vector3;
  omega: number;
  sinOmega: number;
  peakLift: number;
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
const _trackPos = new THREE.Vector3();
const _trackNext = new THREE.Vector3();
const _trackUp = new THREE.Vector3();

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
  let earthTex: THREE.Texture | null = null;
  let nightTex: THREE.CanvasTexture | null = null;
  let spaceTex: THREE.CanvasTexture | null = null;
  let starSpriteTex: THREE.CanvasTexture | null = null;
  let coronaTex: THREE.CanvasTexture | null = null;
  let envTex: THREE.Texture | null = null;

  let animId: number | null = null;
  let hostEl: HTMLElement | null = null;
  let activeTracks: ActiveTruckTrack[] = [];
  let latestActiveJobs = new Map<number, any>();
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

    // Lighting rig for 3D truck meshes (Earth uses analytical shader sun)
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.85));
    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
    sunLight.position.copy(DEFAULT_SUN_DIR).multiplyScalar(10);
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

    // Outer Atmospheric Turquoise-Cyan Rim Shell
    const atmoShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.062, 64, 48),
      createOuterAtmosphereMaterial()
    );
    scene.add(atmoShell);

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
        pointerNdc.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(overlayGroup.children, true);

        let hitTruckId: number | null = null;
        for (let i = 0; i < hits.length; i++) {
          let node: THREE.Object3D | null = hits[i].object;
          while (node) {
            const tid = node.userData?.truckId;
            if (typeof tid === 'number' && Number.isFinite(tid)) {
              hitTruckId = tid;
              break;
            }
            node = node.parent;
          }
          if (hitTruckId !== null) break;
        }

        if (hitTruckId !== null) {
          if (window.__selectGlobeTruck) {
            window.__selectGlobeTruck(hitTruckId);
          } else if (window.__openTelem) {
            window.__openTelem(hitTruckId);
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

      if (activeTracks.length > 0) {
        const epochNow = Date.now();
        const truckScale = THREE.MathUtils.clamp((camDist - 0.55) * 0.36, 0.34, 1.05);
        for (let i = 0; i < activeTracks.length; i++) {
          const tr = activeTracks[i];
          const liveJob = latestActiveJobs.get(tr.truckId);
          let pct = Math.max(0, Math.min(1, (epochNow - tr.start) / tr.duration));
          if (liveJob && liveJob.stage && ((liveJob.km || 0) > 0 || (liveJob.dh || 0) > 0)) {
            const totalKm = Math.max(1, (liveJob.dh || 0) + (liveJob.km || 1));
            const doneKm = (liveJob.dhTravelled || 0) + (liveJob.kmTravelled || 0);
            pct = Math.max(0, Math.min(1, doneKm / totalKm));
          }
          evaluateGreatCirclePoint(tr.v1, tr.v2, tr.omega, tr.sinOmega, pct, 1.0018, tr.peakLift, _trackPos);
          const nextPct = pct < 0.985 ? pct + 0.015 : Math.max(0, pct - 0.015);
          evaluateGreatCirclePoint(tr.v1, tr.v2, tr.omega, tr.sinOmega, nextPct, 1.0018, tr.peakLift, _trackNext);
          if (pct >= 0.985) {
            _trackNext.copy(_trackPos).sub(_trackNext).add(_trackPos);
          }

          tr.group.position.copy(_trackPos);
          tr.group.scale.setScalar(truckScale);
          _trackUp.copy(_trackPos).normalize();
          tr.group.up.copy(_trackUp);
          tr.group.lookAt(_trackNext);
          if (tr.selectRing) {
            tr.selectRing.visible = selectedTruckId === tr.truckId;
          }
        }
        needsRender = true;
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
      if (tr.selectRing) {
        tr.selectRing.visible = selectedTruckId === tr.truckId;
      }
    }
    needsRender = true;
  }

  function updateData(S: any) {
    if (!overlayGroup) return;
    if (!S) return;

    const activeArr = Array.isArray(S.active) ? S.active : [];
    const nextJobsMap = new Map<number, any>();
    for (let i = 0; i < activeArr.length; i++) {
      const j = activeArr[i];
      const tid = Number(j?.truck ?? j?.truckId);
      if (Number.isFinite(tid)) nextJobsMap.set(tid, j);
    }
    latestActiveJobs = nextJobsMap;

    const renderKey = activeArr
      .map((j: any) => `${j?.truck ?? j?.truckId}:${j.from}->${j.to}:${j.start}:${j.end}:${j.isDeadhead ? 1 : 0}`)
      .join(';');
    if (renderKey === lastRenderJobKey && (overlayGroup.children.length > 0 || activeArr.length === 0)) {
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
    // Only razor-thin 1px route hairlines and live articulated 3D trucks moving along them.
    const now = Date.now();
    const initialScale = THREE.MathUtils.clamp((camDist - 0.55) * 0.36, 0.34, 1.05);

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

      const v1 = latLonToVec3(fromLat, fromLon, 1.0).normalize();
      const v2 = latLonToVec3(toLat, toLon, 1.0).normalize();
      const dot = Math.min(1, Math.max(-1, v1.dot(v2)));
      const omega = Number.isFinite(dot) ? Math.acos(dot) : 0;
      const sinOmega = Math.sin(omega);
      const peakLift = Math.min(0.045, Math.max(0.0025, omega * 0.025));

      const pts: THREE.Vector3[] = [];
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const pt = new THREE.Vector3();
        evaluateGreatCirclePoint(v1, v2, omega, sinOmega, i / steps, 1.0018, peakLift, pt);
        if (Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.z)) {
          pts.push(pt);
        }
      }

      if (pts.length >= 2) {
        // True razor-thin 1px WebGL hairline arc (never turns into a fat bar when zoomed in)
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: job.isDeadhead ? 0x94a3b8 : 0xe2f3ff,
          transparent: true,
          opacity: job.isDeadhead ? 0.42 : 0.62,
          depthWrite: false,
        });
        overlayGroup!.add(new THREE.Line(lineGeo, lineMat));
      }

      const duration = Math.max(1, (job.end || now) - (job.start || now));
      const start = job.start || now;
      let pct = Math.max(0, Math.min(1, (now - start) / duration));
      if (job.stage && ((job.km || 0) > 0 || (job.dh || 0) > 0)) {
        const totalKm = Math.max(1, (job.dh || 0) + (job.km || 1));
        const doneKm = (job.dhTravelled || 0) + (job.kmTravelled || 0);
        pct = Math.max(0, Math.min(1, doneKm / totalKm));
      }

      const truckGroup = createGlobeTruckGroup(Boolean(job.isDeadhead), truckId);
      const selectRing = truckGroup.getObjectByName('truck-select-ring') || null;
      if (selectRing) {
        selectRing.visible = selectedTruckId === truckId;
      }

      evaluateGreatCirclePoint(v1, v2, omega, sinOmega, pct, 1.0018, peakLift, _trackPos);
      const nextPct = pct < 0.985 ? pct + 0.015 : Math.max(0, pct - 0.015);
      evaluateGreatCirclePoint(v1, v2, omega, sinOmega, nextPct, 1.0018, peakLift, _trackNext);
      if (pct >= 0.985) {
        _trackNext.copy(_trackPos).sub(_trackNext).add(_trackPos);
      }

      truckGroup.position.copy(_trackPos);
      truckGroup.scale.setScalar(initialScale);
      truckGroup.up.copy(_trackPos).normalize();
      truckGroup.lookAt(_trackNext);
      overlayGroup!.add(truckGroup);

      activeTracks.push({
        truckId,
        group: truckGroup,
        selectRing,
        v1,
        v2,
        omega,
        sinOmega,
        peakLift,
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

    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    camera = null;
    overlayGroup = null;
    hostEl = null;
    activeTracks = [];
    latestActiveJobs.clear();
    selectedTruckId = null;
    lastRenderJobKey = '';
  }

  return { mount, updateData, setSelectedTruck, focusRegion, zoom, reset, resize, dispose };
}
