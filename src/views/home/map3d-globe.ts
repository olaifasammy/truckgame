import * as THREE from 'three';
import { LOCATIONS } from '../../data/world';
import { REGIONAL_HUBS } from '../../domain/logistics/network';

declare global {
  interface Window {
    EARTH_TEXTURE_DATA?: string;
    __openTelem?: (truckId: number) => void;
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

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const safeLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 0;
  const safeLon = typeof lon === 'number' && Number.isFinite(lon) ? lon : 0;
  const safeR = typeof radius === 'number' && Number.isFinite(radius) ? radius : 1;
  const phi = ((90 - safeLat) * Math.PI) / 180;
  const theta = ((safeLon + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -safeR * Math.sin(phi) * Math.cos(theta),
    safeR * Math.cos(phi),
    safeR * Math.sin(phi) * Math.sin(theta)
  );
}

export function createGlobeController(): GlobeController {
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let overlayGroup: THREE.Group | null = null;
  let animId: number | null = null;
  let hostEl: HTMLElement | null = null;

  let camDist = 4.25;
  let targetLat = 12.0;
  let targetLon = 14.0;
  let isDragging = false;
  let totalDragPx = 0;
  let prevX = 0;
  let prevY = 0;
  let velLat = 0;
  let velLon = 0;
  let pinchStartDist = 0;
  let pinchStartCam = 0;
  let needsRender = true;

  const raycaster = new THREE.Raycaster();

  function updateCamera() {
    if (!camera) return;
    const pos = latLonToVec3(targetLat, targetLon, camDist);
    camera.position.copy(pos);
    camera.lookAt(0, 0, 0);
    needsRender = true;
  }

  function mount(container: HTMLElement) {
    if (hostEl === container && renderer) return;
    dispose();
    hostEl = container;
    container.innerHTML = '';

    const w = container.clientWidth || 360;
    const h = container.clientHeight || 300;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x031024);

    camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    updateCamera();

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(w, h);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    // Starfield
    const starGeo = new THREE.BufferGeometry();
    const starCount = 450;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i++) {
      starPos[i] = (Math.random() - 0.5) * 45;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: 0x99ccff, size: 0.08, transparent: true, opacity: 0.7 })
      )
    );

    // Lighting
    scene.add(new THREE.AmbientLight(0xd8ecff, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 0.6);
    sun.position.set(5, 3, 5);
    scene.add(sun);

    // Earth Sphere using TrucklingManager's embedded Data-URI Earth texture
    const earthTex = new THREE.Texture();
    const earthImg = new Image();
    earthImg.onload = () => {
      earthTex.image = earthImg;
      earthTex.needsUpdate = true;
      needsRender = true;
    };
    earthImg.src = window.EARTH_TEXTURE_DATA || '';
    const earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 64, 48),
      new THREE.MeshPhongMaterial({
        map: earthTex,
        specular: new THREE.Color(0x1a4d80),
        shininess: 10,
      })
    );
    scene.add(earthMesh);

    // Playrion-style Cyan Atmospheric Rim Glow
    const atmosMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(0.22, 0.74, 0.97, 1.0) * intensity * 1.15;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 48, 32), atmosMat));

    overlayGroup = new THREE.Group();
    scene.add(overlayGroup);

    // Touch & Pointer spin / pinch-zoom / truck raycast tap
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      dom.setPointerCapture(e.pointerId);
      isDragging = true;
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
      const sens = 0.14 * (camDist / 2.8);
      velLon = -dx * sens;
      velLat = dy * sens;
      targetLon += velLon;
      targetLat = Math.max(-75, Math.min(75, targetLat + velLat));
      updateCamera();
    });

    dom.addEventListener('pointerup', (e) => {
      if (isDragging && totalDragPx < 10 && overlayGroup && camera && hostEl) {
        const rect = hostEl.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(overlayGroup.children, false);
        const truckHit = hits.find((h) => h.object?.userData?.truckId);
        if (truckHit && window.__openTelem) {
          window.__openTelem(Number(truckHit.object.userData.truckId));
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
          camDist = Math.max(1.45, Math.min(6.2, pinchStartCam * scale));
          updateCamera();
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
        camDist = Math.max(1.45, Math.min(6.2, camDist + e.deltaY * 0.002));
        updateCamera();
      },
      { passive: false }
    );

    const animate = () => {
      if (!renderer || !renderer.domElement.isConnected) {
        animId = null;
        return;
      }
      animId = requestAnimationFrame(animate);
      if (!isDragging && (Math.abs(velLon) > 0.01 || Math.abs(velLat) > 0.01)) {
        targetLon += velLon;
        targetLat = Math.max(-75, Math.min(75, targetLat + velLat));
        velLon *= 0.92;
        velLat *= 0.92;
        updateCamera();
      }
      if (needsRender && renderer && scene && camera) {
        renderer.render(scene, camera);
        needsRender = false;
      }
    };
    needsRender = true;
    animId = requestAnimationFrame(animate);
  }

  function updateData(S: any) {
    if (!overlayGroup) return;
    while (overlayGroup.children.length > 0) {
      const ch = overlayGroup.children[0] as THREE.Mesh;
      overlayGroup.remove(ch);
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material && !Array.isArray(ch.material)) ch.material.dispose();
    }
    if (!S) return;

    const findLoc = (city: string) => {
      if (!city) return null;
      if (LOCATIONS[city]) return LOCATIONS[city];
      const upper = city.toUpperCase().replace(/\s+/g, '_');
      if (LOCATIONS[upper]) return LOCATIONS[upper];
      return Object.values(LOCATIONS).find((l) => l.name.toLowerCase() === city.toLowerCase()) || null;
    };

    // Hub Markers (Owned Gold vs Network Cyan)
    const ownedHubs = new Set<string>(S.depots || []);
    REGIONAL_HUBS.forEach((hub) => {
      const l = findLoc(hub.city);
      if (!l) return;
      const isOwned = ownedHubs.has(hub.id);
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(isOwned ? 0.018 : 0.011, 10, 10),
        new THREE.MeshBasicMaterial({ color: isOwned ? 0xffd700 : 0x38bdf8 })
      );
      dot.position.copy(latLonToVec3(l.latLng[0], l.latLng[1], 1.008));
      overlayGroup!.add(dot);
    });

    // Active 3D Route Arcs + Live Truck Cones
    const now = Date.now();
    (S.active || []).forEach((job: any) => {
      const fromLoc = findLoc(job.from);
      const toLoc = findLoc(job.to);
      if (!fromLoc || !toLoc) return;
      if (!Array.isArray(fromLoc.latLng) || !Array.isArray(toLoc.latLng)) return;
      const fromLat = fromLoc.latLng[0];
      const fromLon = fromLoc.latLng[1];
      const toLat = toLoc.latLng[0];
      const toLon = toLoc.latLng[1];
      if (![fromLat, fromLon, toLat, toLon].every((n) => typeof n === 'number' && Number.isFinite(n))) return;

      const pts: THREE.Vector3[] = [];
      const steps = 28;
      const v1 = latLonToVec3(fromLat, fromLon, 1.004).normalize();
      const v2 = latLonToVec3(toLat, toLon, 1.004).normalize();
      const dot = Math.min(1, Math.max(-1, v1.dot(v2)));
      const omega = Number.isFinite(dot) ? Math.acos(dot) : 0;
      const sinOmega = Math.sin(omega);

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        let dir: THREE.Vector3;
        if (!Number.isFinite(sinOmega) || Math.abs(sinOmega) < 0.001) {
          dir = v1.clone().lerp(v2, t);
          if (dir.lengthSq() < 1e-8) dir.copy(v1);
          dir.normalize();
        } else {
          const a = Math.sin((1 - t) * omega) / sinOmega;
          const b = Math.sin(t * omega) / sinOmega;
          dir = v1.clone().multiplyScalar(a).add(v2.clone().multiplyScalar(b));
          if (dir.lengthSq() < 1e-8) dir.copy(v1);
          dir.normalize();
        }
        const arcLift = 1.005 + Math.sin(t * Math.PI) * Math.min(0.06, omega * 0.05);
        const pt = dir.multiplyScalar(arcLift);
        if (Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.z)) {
          pts.push(pt);
        }
      }

      if (pts.length >= 2) {
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: job.isDeadhead ? 0x94a3b8 : 0x10b981,
          transparent: true,
          opacity: 0.9,
        });
        overlayGroup!.add(new THREE.Line(geo, mat));
      }

      // Moving truck marker along arc
      const duration = Math.max(1, (job.end || now) - (job.start || now));
      const pct = Math.max(0, Math.min(1, (now - (job.start || now)) / duration));
      const curLat = fromLat + (toLat - fromLat) * pct;
      const curLon = fromLon + (toLon - fromLon) * pct;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.022, 0.048, 8),
        new THREE.MeshBasicMaterial({ color: job.isDeadhead ? 0x94a3b8 : 0xffd700 })
      );
      const pos = latLonToVec3(curLat, curLon, 1.018);
      cone.position.copy(pos);
      cone.lookAt(pos.clone().multiplyScalar(2));
      cone.userData = { truckId: job.truckId };
      overlayGroup!.add(cone);
    });
    needsRender = true;
  }

  function focusRegion(region: string) {
    if (region === 'Africa') {
      targetLat = 6.5;
      targetLon = 16.0;
    } else if (region === 'Europe') {
      targetLat = 49.5;
      targetLon = 11.0;
    } else if (region === 'America') {
      targetLat = 38.5;
      targetLon = -96.0;
    } else if (region === 'Asia') {
      targetLat = 30.0;
      targetLon = 102.0;
    } else {
      targetLat = 16.0;
      targetLon = 12.0;
    }
    updateCamera();
  }

  function zoom(delta: number) {
    camDist = Math.max(1.45, Math.min(6.2, camDist - delta * 0.45));
    updateCamera();
  }

  function reset() {
    camDist = 4.25;
    targetLat = 12.0;
    targetLon = 14.0;
    updateCamera();
  }

  function resize(w: number, h: number) {
    if (!renderer || !camera || !w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
  }

  function dispose() {
    if (animId !== null) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    scene = null;
    camera = null;
    overlayGroup = null;
    hostEl = null;
  }

  return { mount, updateData, focusRegion, zoom, reset, resize, dispose };
}
