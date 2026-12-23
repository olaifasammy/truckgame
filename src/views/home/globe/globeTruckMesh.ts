import * as THREE from 'three';

/**
 * Builds a crisp multi-part 3D articulated semi-truck + trailer mesh (Group of 6 parts)
 * oriented with +Z forward and +Y up so lookAt aligns it tangentially along route arcs.
 */
export function createGlobeTruckGroup(isDeadhead: boolean, truckId: number): THREE.Group {
  const group = new THREE.Group();
  group.userData = { truckId };

  const cabMat = new THREE.MeshStandardMaterial({
    color: isDeadhead ? 0x94a3b8 : 0xfacc15,
    roughness: 0.35,
    metalness: 0.45,
    emissive: isDeadhead ? 0x1e293b : 0x5c4300,
    emissiveIntensity: 0.45,
  });

  const trailerMat = new THREE.MeshStandardMaterial({
    color: isDeadhead ? 0xcbd5e1 : 0xf8fafc,
    roughness: 0.48,
    metalness: 0.18,
    emissive: 0x1e293b,
    emissiveIntensity: 0.32,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.85,
  });

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.3,
  });

  const stripeMat = new THREE.MeshBasicMaterial({
    color: isDeadhead ? 0x64748b : 0x38bdf8,
  });

  // 1. Chassis rail
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.004, 0.044), chassisMat);
  chassis.position.set(0, 0.003, -0.002);
  group.add(chassis);

  // 2. Cargo Trailer Box (rear)
  const trailer = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.012, 0.028), trailerMat);
  trailer.position.set(0, 0.010, -0.009);
  group.add(trailer);

  // 3. Trailer Branding Accent Strip (top-side highlight for silhouette pop against dark oceans)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.0136, 0.0025, 0.026), stripeMat);
  stripe.position.set(0, 0.0145, -0.009);
  group.add(stripe);

  // 4. Tractor Sleeper & Cab Body (front +Z)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.0125, 0.0115, 0.0125), cabMat);
  cab.position.set(0, 0.0095, 0.0125);
  group.add(cab);

  // 5. Aerodynamic Cab Nose / Hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.0075, 0.0065), cabMat);
  hood.position.set(0, 0.0072, 0.0205);
  group.add(hood);

  // 6. Tinted Windshield Visor
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.0116, 0.0042, 0.0022), glassMat);
  windshield.position.set(0, 0.0122, 0.0185);
  group.add(windshield);

  // Invisible raycast sphere proxy so tapping a moving truck on mobile is effortless
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.userData = { truckId };
  group.add(hitProxy);

  return group;
}
