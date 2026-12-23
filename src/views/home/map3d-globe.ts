import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { REGIONAL_HUBS } from '../../domain/logistics/network';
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
  }
}

export interface GlobeController {
  mount: (container: HTMLElement) => void;
  updateData: (S: any) => void;
  focusRegion: (region: string) => void;
  zoom: (delta: number) => void;
  reset: () => void;
  resize: (w: number, h: number) => void;
  dispose: () => void;
}

interface ActiveTruckTrack {
  group: THREE.Group;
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

        const truckHit = hits.find((h) => h.object?.userData?.truckId);
        if (truckHit && window.__openTelem) {
          window.__openTelem(Number(truckHit.object.userData.truckId));
        } else {
          const hubHit = hits.find((h) => h.object?.userData?.hubId);
          if (hubHit) {
            const { hubId, hubName, hubRegion, owned, lat, lon } = hubHit.object.userData;
            if (typeof lat === 'number' && typeof lon === 'number') {
              setCameraGoal(lat, lon, Math.min(camDist, Math.max(2.35, fitDist * 0.65)));
            }
            window.__selectGlobeHub?.({ id: hubId, name: hubName, region: hubRegion, owned });
          } else {
            window.__selectGlobeHub?.(null);
          }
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
        for (let i = 0; i < activeTracks.length; i++) {
          const tr = activeTracks[i];
          const pct = Math.max(0, Math.min(1, (epochNow - tr.start) / tr.duration));
          evaluateGreatCirclePoint(tr.v1, tr.v2, tr.omega, tr.sinOmega, pct, 1.008, tr.peakLift, _trackPos);
          const nextPct = pct < 0.985 ? pct + 0.015 : Math.max(0, pct - 0.015);
          evaluateGreatCirclePoint(tr.v1, tr.v2, tr.omega, tr.sinOmega, nextPct, 1.008, tr.peakLift, _trackNext);
          if (pct >= 0.985) {
            _trackNext.copy(_trackPos).sub(_trackNext).add(_trackPos);
          }

          tr.group.position.copy(_trackPos);
          _trackUp.copy(_trackPos).normalize();
          tr.group.up.copy(_trackUp);
          tr.group.lookAt(_trackNext);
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

  function updateData(S: any) {
    if (!overlayGroup) return;
    if (!S) return;

    const ownedArr = Array.isArray(S.depots) ? S.depots : [];
    const activeArr = Array.isArray(S.active) ? S.active : [];
    const renderKey = `${ownedArr.join(',')}|${activeArr
      .map((j: any) => `${j.truckId}:${j.from}->${j.to}:${j.start}:${j.end}:${j.isDeadhead ? 1 : 0}`)
      .join(';')}`;
    if (renderKey === lastRenderJobKey && overlayGroup.children.length > 0) {
      return;
    }
    lastRenderJobKey = renderKey;

    while (overlayGroup.children.length > 0) {
      const ch = overlayGroup.children[0];
      overlayGroup.remove(ch);
      disposeObjectTree(ch);
    }
    activeTracks = [];

    // 1. Clean Hub Markers (prominent gleaming owned hubs + ultra-subtle network nodes)
    const ownedHubs = new Set<string>(ownedArr);
    const upRef = new THREE.Vector3();
    const ringGeoOwned = new THREE.RingGeometry(0.017, 0.025, 28);
    const haloGeoOwned = new THREE.RingGeometry(0.026, 0.042, 28);
    const networkGeo = new THREE.SphereGeometry(0.0046, 8, 8);
    const hitGeo = new THREE.SphereGeometry(0.020, 6, 6);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const netMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.34,
    });

    REGIONAL_HUBS.forEach((hub) => {
      const l = findLocation(hub.city);
      if (!l || !Array.isArray(l.latLng)) return;
      const isOwned = ownedHubs.has(hub.id);
      const pos = latLonToVec3(l.latLng[0], l.latLng[1], 1.005);
      const hubMeta = {
        hubId: hub.id,
        hubName: hub.name,
        hubRegion: hub.region,
        owned: isOwned,
        lat: l.latLng[0],
        lon: l.latLng[1],
      };

      if (isOwned) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.0125, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        dot.position.copy(pos);
        dot.userData = hubMeta;
        overlayGroup!.add(dot);

        upRef.copy(pos).multiplyScalar(2);
        const ring = new THREE.Mesh(
          ringGeoOwned.clone(),
          new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.95,
          })
        );
        ring.position.copy(pos);
        ring.lookAt(upRef);
        ring.userData = hubMeta;
        overlayGroup!.add(ring);

        const halo = new THREE.Mesh(
          haloGeoOwned.clone(),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.36,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.position.copy(pos);
        halo.lookAt(upRef);
        overlayGroup!.add(halo);
      } else {
        const dot = new THREE.Mesh(networkGeo, netMat);
        dot.position.copy(pos);
        overlayGroup!.add(dot);

        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.position.copy(pos);
        hit.userData = hubMeta;
        overlayGroup!.add(hit);
      }
    });
    ringGeoOwned.dispose();
    haloGeoOwned.dispose();

    // 2. Luminous Great-Circle Route Arcs + Articulated 3D Semi-Trucks
    const now = Date.now();
    activeArr.forEach((job: any) => {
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
      const peakLift = Math.min(0.11, Math.max(0.018, omega * 0.085));

      const pts: THREE.Vector3[] = [];
      const steps = 32;
      for (let i = 0; i <= steps; i++) {
        const pt = new THREE.Vector3();
        evaluateGreatCirclePoint(v1, v2, omega, sinOmega, i / steps, 1.004, peakLift, pt);
        if (Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.z)) {
          pts.push(pt);
        }
      }

      if (pts.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(pts);
        const coreGeo = new THREE.TubeGeometry(curve, 36, job.isDeadhead ? 0.0020 : 0.0030, 5, false);
        const coreMat = new THREE.MeshBasicMaterial({
          color: job.isDeadhead ? 0x94a3b8 : 0xf8fafc,
          transparent: true,
          opacity: job.isDeadhead ? 0.72 : 0.96,
        });
        overlayGroup!.add(new THREE.Mesh(coreGeo, coreMat));

        const glowGeo = new THREE.TubeGeometry(curve, 28, job.isDeadhead ? 0.0042 : 0.0072, 5, false);
        const glowMat = new THREE.MeshBasicMaterial({
          color: job.isDeadhead ? 0x64748b : 0x38bdf8,
          transparent: true,
          opacity: 0.30,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        overlayGroup!.add(new THREE.Mesh(glowGeo, glowMat));
      }

      const duration = Math.max(1, (job.end || now) - (job.start || now));
      const start = job.start || now;
      const pct = Math.max(0, Math.min(1, (now - start) / duration));

      const truckGroup = createGlobeTruckGroup(Boolean(job.isDeadhead), Number(job.truckId));
      evaluateGreatCirclePoint(v1, v2, omega, sinOmega, pct, 1.008, peakLift, _trackPos);
      const nextPct = pct < 0.985 ? pct + 0.015 : Math.max(0, pct - 0.015);
      evaluateGreatCirclePoint(v1, v2, omega, sinOmega, nextPct, 1.008, peakLift, _trackNext);
      if (pct >= 0.985) {
        _trackNext.copy(_trackPos).sub(_trackNext).add(_trackPos);
      }

      truckGroup.position.copy(_trackPos);
      truckGroup.up.copy(_trackPos).normalize();
      truckGroup.lookAt(_trackNext);
      overlayGroup!.add(truckGroup);

      activeTracks.push({
        group: truckGroup,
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
    lastRenderJobKey = '';
  }

  return { mount, updateData, focusRegion, zoom, reset, resize, dispose };
}
