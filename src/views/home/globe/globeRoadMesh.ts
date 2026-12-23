import * as THREE from 'three';
import { evaluateGreatCirclePoint } from './globeMath';

export interface RoadRouteCurve {
  v1: THREE.Vector3;
  v2: THREE.Vector3;
  omega: number;
  sinOmega: number;
  baseRadius: number;
  peakLift: number;
  lateralAmp1: number;
  lateralAmp2: number;
  width: number;
  arcLength: number;
  /** Perpendicular axis to the great-circle plane for smooth lateral route curvature. */
  sideAxis: THREE.Vector3;
}

const ROUTE_BASE_RADIUS = 1.0022;
/** Full ribbon width including soft anti-aliased edge falloff; tight Gaussian core reads ~0.3–0.5 px. */
const ROUTE_ACTIVE_WIDTH = 0.0052;
const ROUTE_SELECTED_WIDTH = 0.0072;
const ROUTE_DEADHEAD_WIDTH = 0.0042;

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _side = new THREE.Vector3();
const _prev = new THREE.Vector3();
const _next = new THREE.Vector3();

function hashSeed(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * Builds deterministic curved route parameters along a great-circle corridor.
 * Hugs closely to the globe with a slight clean lift (like fine spherical filaments)
 * and gentle lateral curvature that vanishes cleanly at origin and destination.
 */
export function buildRoadRouteCurve(
  v1: THREE.Vector3,
  v2: THREE.Vector3,
  seed: number,
  width: number = ROUTE_ACTIVE_WIDTH
): RoadRouteCurve {
  const n1 = v1.clone().normalize();
  const n2 = v2.clone().normalize();
  const dot = Math.min(1, Math.max(-1, n1.dot(n2)));
  const omega = Number.isFinite(dot) ? Math.acos(dot) : 0;
  const sinOmega = Math.sin(omega);

  const sideAxis = new THREE.Vector3().crossVectors(n1, n2);
  if (sideAxis.lengthSq() < 1e-8) {
    sideAxis.set(0, 1, 0).cross(n1);
    if (sideAxis.lengthSq() < 1e-8) sideAxis.set(1, 0, 0).cross(n1);
  }
  sideAxis.normalize();

  const r1 = hashSeed(seed * 31 + 7);
  const r2 = hashSeed(seed * 97 + 19);
  const sign = r1 >= 0.5 ? 1 : -1;
  const maxBend = Math.min(0.038, omega * 0.10);
  const lateralAmp1 = sign * maxBend * (0.4 + 0.6 * r1);
  const lateralAmp2 = -sign * maxBend * 0.25 * r2;

  // Clean spherical arc lift so thin lines never clip/z-fight near horizon limbs
  const peakLift = Math.min(0.016, Math.max(0.0018, omega * 0.011));
  const arcLength = Math.max(0.02, omega * ROUTE_BASE_RADIUS);

  return {
    v1: n1,
    v2: n2,
    omega,
    sinOmega,
    baseRadius: ROUTE_BASE_RADIUS,
    peakLift,
    lateralAmp1,
    lateralAmp2,
    width,
    arcLength,
    sideAxis,
  };
}

/**
 * Evaluates a point along the curved route centerline.
 */
export function evaluateRoadPoint(
  curve: RoadRouteCurve,
  t: number,
  out: THREE.Vector3,
  laneOffsetFraction: number = 0
): THREE.Vector3 {
  const clampedT = Math.max(0, Math.min(1, t));
  evaluateGreatCirclePoint(
    curve.v1,
    curve.v2,
    curve.omega,
    curve.sinOmega,
    clampedT,
    curve.baseRadius,
    curve.peakLift,
    out
  );

  const env = Math.sin(clampedT * Math.PI);
  const bend =
    env *
    (curve.lateralAmp1 * Math.sin(clampedT * Math.PI) +
      curve.lateralAmp2 * Math.sin(clampedT * Math.PI * 2));

  const targetRadius = curve.baseRadius + Math.sin(clampedT * Math.PI) * curve.peakLift;
  out.addScaledVector(curve.sideAxis, bend);
  if (out.lengthSq() < 1e-8) out.copy(curve.v1);
  out.normalize().multiplyScalar(targetRadius);

  if (laneOffsetFraction !== 0) {
    const eps = 0.005;
    evaluateRoadPoint(curve, Math.max(0, clampedT - eps), _prev, 0);
    evaluateRoadPoint(curve, Math.min(1, clampedT + eps), _next, 0);
    _tan.copy(_next).sub(_prev);
    if (_tan.lengthSq() > 1e-10) {
      _tan.normalize();
      _normal.copy(out).normalize();
      _side.crossVectors(_tan, _normal).normalize();
      out.addScaledVector(_side, laneOffsetFraction * curve.width);
      out.normalize().multiplyScalar(targetRadius);
    }
  }

  return out;
}

const ROUTE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ROUTE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSharpness;
  varying vec2 vUv;
  void main() {
    // Soft Gaussian filament across ribbon width: ultra-crisp bright core without blocky edges
    float d = abs(vUv.x - 0.5) * 2.0;
    float profile = exp(-d * d * uSharpness);
    float edgeFade = smoothstep(1.0, 0.72, d);
    float alpha = profile * edgeFade * uOpacity;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createRouteLineMaterial(
  isDeadhead: boolean,
  isSelected: boolean
): THREE.ShaderMaterial {
  const color = isDeadhead
    ? new THREE.Color(0xcbd5e1)
    : isSelected
    ? new THREE.Color(0xfef08a)
    : new THREE.Color(0xfacc15);

  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color },
      uOpacity: { value: isDeadhead ? 0.45 : isSelected ? 0.96 : 0.80 },
      uSharpness: { value: isSelected ? 5.2 : 6.8 },
    },
    vertexShader: ROUTE_VERT,
    fragmentShader: ROUTE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

export function applyRouteSelectionStyle(
  mesh: THREE.Mesh,
  isDeadhead: boolean,
  isSelected: boolean
): void {
  const mat = mesh.material as THREE.ShaderMaterial;
  if (!mat?.uniforms) return;
  if (isDeadhead) {
    mat.uniforms.uColor.value.setHex(isSelected ? 0xe2e8f0 : 0xcbd5e1);
    mat.uniforms.uOpacity.value = isSelected ? 0.72 : 0.45;
    mat.uniforms.uSharpness.value = isSelected ? 5.4 : 6.8;
  } else {
    mat.uniforms.uColor.value.setHex(isSelected ? 0xfef08a : 0xfacc15);
    mat.uniforms.uOpacity.value = isSelected ? 0.96 : 0.80;
    mat.uniforms.uSharpness.value = isSelected ? 5.2 : 6.8;
  }
  mesh.renderOrder = isSelected ? 4 : isDeadhead ? 2 : 3;
}

/**
 * Builds an ultra-fine feathered route-line ribbon along the curved corridor
 * (zero textures, sub-pixel visual crispness like delicate curved globe arcs).
 */
export function buildRoadRibbonMesh(
  curve: RoadRouteCurve,
  isDeadhead: boolean,
  isSelected: boolean,
  truckId: number
): THREE.Mesh {
  const width = isDeadhead
    ? ROUTE_DEADHEAD_WIDTH
    : isSelected
    ? ROUTE_SELECTED_WIDTH
    : ROUTE_ACTIVE_WIDTH;
  const halfWidth = width * 0.5;
  const segments = Math.max(48, Math.min(128, Math.round(curve.arcLength * 110)));
  const vertexCount = (segments + 1) * 2;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = new Uint16Array(segments * 6);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    evaluateRoadPoint(curve, t, _pt, 0);

    const eps = 0.004;
    evaluateRoadPoint(curve, Math.max(0, t - eps), _prev, 0);
    evaluateRoadPoint(curve, Math.min(1, t + eps), _next, 0);
    _tan.copy(_next).sub(_prev);
    if (_tan.lengthSq() < 1e-10) _tan.set(1, 0, 0);
    else _tan.normalize();

    _normal.copy(_pt).normalize();
    _side.crossVectors(_tan, _normal).normalize();

    const vIdx = i * 6;
    positions[vIdx] = _pt.x - _side.x * halfWidth;
    positions[vIdx + 1] = _pt.y - _side.y * halfWidth;
    positions[vIdx + 2] = _pt.z - _side.z * halfWidth;
    positions[vIdx + 3] = _pt.x + _side.x * halfWidth;
    positions[vIdx + 4] = _pt.y + _side.y * halfWidth;
    positions[vIdx + 5] = _pt.z + _side.z * halfWidth;

    const uvIdx = i * 4;
    uvs[uvIdx] = 0;
    uvs[uvIdx + 1] = t;
    uvs[uvIdx + 2] = 1;
    uvs[uvIdx + 3] = t;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      const ii = i * 6;
      indices[ii] = a;
      indices[ii + 1] = b;
      indices[ii + 2] = c;
      indices[ii + 3] = b;
      indices[ii + 4] = d;
      indices[ii + 5] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = createRouteLineMaterial(isDeadhead, isSelected);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `globe-route-${truckId}`;
  mesh.userData = { truckId, isDeadhead };
  mesh.renderOrder = isSelected ? 4 : isDeadhead ? 2 : 3;
  return mesh;
}

/**
 * Builds a subtle thin trade-route filament for an opened hub concession (idle baseline).
 */
export function buildOpenedRouteRibbonMesh(
  curve: RoadRouteCurve,
  routeKey: string,
  isInterHub: boolean
): THREE.Mesh {
  const halfWidth = 0.0014;
  const segments = Math.max(36, Math.min(96, Math.round(curve.arcLength * 90)));
  const vertexCount = (segments + 1) * 2;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = new Uint16Array(segments * 6);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    evaluateRoadPoint(curve, t, _pt, 0);

    const eps = 0.004;
    evaluateRoadPoint(curve, Math.max(0, t - eps), _prev, 0);
    evaluateRoadPoint(curve, Math.min(1, t + eps), _next, 0);
    _tan.copy(_next).sub(_prev);
    if (_tan.lengthSq() < 1e-10) _tan.set(1, 0, 0);
    else _tan.normalize();

    _normal.copy(_pt).normalize();
    _side.crossVectors(_tan, _normal).normalize();

    const vIdx = i * 6;
    positions[vIdx] = _pt.x - _side.x * halfWidth;
    positions[vIdx + 1] = _pt.y - _side.y * halfWidth;
    positions[vIdx + 2] = _pt.z - _side.z * halfWidth;
    positions[vIdx + 3] = _pt.x + _side.x * halfWidth;
    positions[vIdx + 4] = _pt.y + _side.y * halfWidth;
    positions[vIdx + 5] = _pt.z + _side.z * halfWidth;

    const uvIdx = i * 4;
    uvs[uvIdx] = 0;
    uvs[uvIdx + 1] = t;
    uvs[uvIdx + 2] = 1;
    uvs[uvIdx + 3] = t;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      const ii = i * 6;
      indices[ii] = a;
      indices[ii + 1] = b;
      indices[ii + 2] = c;
      indices[ii + 3] = b;
      indices[ii + 4] = d;
      indices[ii + 5] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(isInterHub ? 0x38bdf8 : 0x94a3b8) },
      uOpacity: { value: isInterHub ? 0.30 : 0.18 },
      uSharpness: { value: 7.4 },
    },
    vertexShader: ROUTE_VERT,
    fragmentShader: ROUTE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `globe-concession-${routeKey}`;
  mesh.renderOrder = 1;
  return mesh;
}
