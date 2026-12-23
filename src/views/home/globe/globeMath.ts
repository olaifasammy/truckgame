import * as THREE from 'three';
import { LOCATIONS, LocationInfo } from '../../../data/world';

export function latLonToVec3(lat: number, lon: number, radius: number, out?: THREE.Vector3): THREE.Vector3 {
  const safeLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 0;
  const safeLon = typeof lon === 'number' && Number.isFinite(lon) ? lon : 0;
  const safeR = typeof radius === 'number' && Number.isFinite(radius) ? radius : 1;
  const phi = ((90 - safeLat) * Math.PI) / 180;
  const theta = ((safeLon + 180) * Math.PI) / 180;
  const x = -safeR * Math.sin(phi) * Math.cos(theta);
  const y = safeR * Math.cos(phi);
  const z = safeR * Math.sin(phi) * Math.sin(theta);
  if (out) return out.set(x, y, z);
  return new THREE.Vector3(x, y, z);
}

export function findLocation(city: string): LocationInfo | null {
  if (!city) return null;
  if (LOCATIONS[city]) return LOCATIONS[city];
  const upper = city.toUpperCase().replace(/\s+/g, '_');
  if (LOCATIONS[upper]) return LOCATIONS[upper];
  const lower = city.toLowerCase();
  return Object.values(LOCATIONS).find((l) => l.name.toLowerCase() === lower) || null;
}

const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();

/**
 * Evaluates a point along a great-circle spherical arc lifted cleanly off the globe surface.
 */
export function evaluateGreatCirclePoint(
  v1: THREE.Vector3,
  v2: THREE.Vector3,
  omega: number,
  sinOmega: number,
  t: number,
  baseRadius: number,
  peakLift: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const clampedT = Math.max(0, Math.min(1, t));
  if (!Number.isFinite(sinOmega) || Math.abs(sinOmega) < 0.001) {
    out.copy(v1).lerp(v2, clampedT);
    if (out.lengthSq() < 1e-8) out.copy(v1);
    out.normalize();
  } else {
    const a = Math.sin((1 - clampedT) * omega) / sinOmega;
    const b = Math.sin(clampedT * omega) / sinOmega;
    _tmpA.copy(v1).multiplyScalar(a);
    _tmpB.copy(v2).multiplyScalar(b);
    out.copy(_tmpA).add(_tmpB);
    if (out.lengthSq() < 1e-8) out.copy(v1);
    out.normalize();
  }
  const r = baseRadius + Math.sin(clampedT * Math.PI) * peakLift;
  return out.multiplyScalar(r);
}

export function normalizeLonDelta(fromLon: number, toLon: number): number {
  let d = ((toLon - fromLon + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}
