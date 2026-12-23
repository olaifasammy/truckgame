import * as THREE from 'three';

/**
 * Builds a crisp multi-part 3D articulated semi-truck + trailer mesh (Group of 6 parts)
 * oriented with +Z forward and +Y up so lookAt aligns it tangentially along route arcs.
 * Includes a subtle razor-thin selection ring (visible only when actively selected for GPS)
 * and a generous invisible raycast proxy so tapping moving trucks on mobile is effortless.
 */
export function createGlobeTruckGroup(isDeadhead: boolean, truckId: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `globe-truck-${truckId}`;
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

  const tag = (mesh: THREE.Object3D) => {
    mesh.userData = { truckId };
    group.add(mesh);
  };

  // 1. Chassis rail
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.0036, 0.040), chassisMat);
  chassis.position.set(0, 0.0028, -0.002);
  tag(chassis);

  // 2. Cargo Trailer Box (rear)
  const trailer = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.011, 0.0255), trailerMat);
  trailer.position.set(0, 0.009, -0.0085);
  tag(trailer);

  // 3. Trailer Branding Accent Strip
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.0125, 0.0022, 0.024), stripeMat);
  stripe.position.set(0, 0.0132, -0.0085);
  tag(stripe);

  // 4. Tractor Sleeper & Cab Body (front +Z)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.0115, 0.0105, 0.0115), cabMat);
  cab.position.set(0, 0.0086, 0.0115);
  tag(cab);

  // 5. Aerodynamic Cab Nose / Hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.0068, 0.006), cabMat);
  hood.position.set(0, 0.0065, 0.019);
  tag(hood);

  // 6. Tinted Windshield Visor
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.0106, 0.0038, 0.002), glassMat);
  windshield.position.set(0, 0.0112, 0.0172);
  tag(windshield);

  // Hairline selection ring (1px WebGL LineLoop, hidden unless this truck's GPS card is open)
  const ringPts: THREE.Vector3[] = [];
  const segs = 32;
  const ringRadius = 0.028;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * ringRadius, 0.002, Math.sin(a) * ringRadius));
  }
  const selRing = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(ringPts),
    new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  selRing.name = 'truck-select-ring';
  selRing.visible = false;
  group.add(selRing);

  // Invisible raycast sphere proxy so tapping a moving truck on mobile is effortless
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.046, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.userData = { truckId };
  group.add(hitProxy);

  return group;
}
