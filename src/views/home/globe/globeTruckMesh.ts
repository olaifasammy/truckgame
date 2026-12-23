import * as THREE from 'three';

/**
 * Builds a realistic composite 3D articulated semi-truck + trailer mesh (+Z forward, +Y up)
 * seated flush on y=0 with grounded wheelsets, enclosed tractor & trailer aero side skirts,
 * deep lower bumper air dam, rear ICC underride bar, chrome grille, tinted windshield,
 * headlights, and red rear taillights.
 *
 * High-contrast livery ensures moving trucks stand out clearly against the yellow route
 * filaments, deep oceans, green/tan continents, and night city lights:
 *  - Active freight: Vibrant Signal Coral-Orange cab + Pearl-White trailer + Cyan/Mint stripe
 *  - Deadhead: Cool Steel-Blue cab + Silver-Slate trailer + Soft Sky stripe
 */
export function createGlobeTruckGroup(
  isDeadhead: boolean,
  truckId: number,
  isEv: boolean = false
): THREE.Group {
  const group = new THREE.Group();
  group.name = `globe-truck-${truckId}`;
  group.userData = { truckId, isDeadhead, isEv };

  const cabBaseColor = isDeadhead ? 0x64748b : 0xf97316;
  const cabBaseEmissive = isDeadhead ? 0x1e293b : 0x7c2d12;
  const cabBaseEmissiveIntensity = isDeadhead ? 0.35 : 0.48;

  const cabMat = new THREE.MeshStandardMaterial({
    color: cabBaseColor,
    roughness: 0.30,
    metalness: 0.38,
    emissive: cabBaseEmissive,
    emissiveIntensity: cabBaseEmissiveIntensity,
  });
  cabMat.userData = { baseColor: cabBaseColor, baseEmissive: cabBaseEmissive, baseIntensity: cabBaseEmissiveIntensity };

  const trailerBaseColor = isDeadhead ? 0xdbeafe : 0xffffff;
  const trailerBaseEmissive = isDeadhead ? 0x1e3a5f : 0x334155;
  const trailerMat = new THREE.MeshStandardMaterial({
    color: trailerBaseColor,
    roughness: 0.44,
    metalness: 0.14,
    emissive: trailerBaseEmissive,
    emissiveIntensity: isDeadhead ? 0.24 : 0.32,
  });

  const skirtMat = new THREE.MeshStandardMaterial({
    color: isDeadhead ? 0x334155 : 0x1e293b,
    roughness: 0.68,
    metalness: 0.28,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.88,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.20,
    metalness: 0.86,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f1216,
    roughness: 0.9,
    metalness: 0.08,
  });

  const stripeMat = new THREE.MeshBasicMaterial({
    color: isDeadhead ? 0x93c5fd : isEv ? 0x10b981 : 0x06b6d4,
  });

  const lampMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
  });

  const tailLampMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
  });

  const tag = (mesh: THREE.Object3D) => {
    mesh.userData = { truckId };
    group.add(mesh);
  };

  // 1. Solid enclosed underbody belly pan & chassis apron (no exposed floating rail)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.0114, 0.0038, 0.0425), skirtMat);
  chassis.position.set(0, 0.0038, -0.0005);
  tag(chassis);

  // 2. Cargo Trailer Box (rear)
  const trailer = new THREE.Mesh(new THREE.BoxGeometry(0.0124, 0.0108, 0.0255), trailerMat);
  trailer.name = 'truck-trailer';
  trailer.position.set(0, 0.0102, -0.0095);
  tag(trailer);

  // 3. Trailer Aero Side Skirts enclosing under-trailer void between drive & trailer axles
  const trailerSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.0126, 0.0044, 0.0138), skirtMat);
  trailerSkirt.position.set(0, 0.0036, -0.0052);
  tag(trailerSkirt);

  // 4. Trailer Branding Accent Strip
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.0128, 0.0022, 0.0242), stripeMat);
  stripe.position.set(0, 0.0136, -0.0095);
  tag(stripe);

  // 5. Rear ICC Underride Bumper Bar + Glowing Red Taillight Bar
  const iccBumper = new THREE.Mesh(new THREE.BoxGeometry(0.0118, 0.0032, 0.0022), chromeMat);
  iccBumper.position.set(0, 0.0032, -0.0222);
  tag(iccBumper);

  const tailLights = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.0014, 0.0009), tailLampMat);
  tailLights.position.set(0, 0.0068, -0.0224);
  tag(tailLights);

  // 6. Tractor Sleeper & Cab Body (front +Z)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.0118, 0.0106, 0.0116), cabMat);
  cab.name = 'truck-cab';
  cab.position.set(0, 0.0096, 0.011);
  tag(cab);

  // 7. Tractor Full-Depth Aero Side Chassis Fairing Skirts (between steer & drive axles)
  const cabSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.0121, 0.0046, 0.0072), cabMat);
  cabSkirt.position.set(0, 0.0037, 0.0118);
  tag(cabSkirt);

  // 8. Aerodynamic Cab Nose / Hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.0106, 0.0068, 0.0064), cabMat);
  hood.position.set(0, 0.0071, 0.0185);
  tag(hood);

  // 9. Deep Front Bumper & Chin Air-Dam Spoiler sealing nose toward road
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.0118, 0.004, 0.0028), skirtMat);
  frontBumper.position.set(0, 0.0035, 0.0209);
  tag(frontBumper);

  // 10. Chrome Front Grille & Headlight Bar
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.0062, 0.0038, 0.001), chromeMat);
  grille.position.set(0, 0.0066, 0.0218);
  tag(grille);

  const headlights = new THREE.Mesh(new THREE.BoxGeometry(0.0104, 0.0014, 0.0008), lampMat);
  headlights.position.set(0, 0.0052, 0.0221);
  tag(headlights);

  // 11. Tinted Windshield Visor
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.0036, 0.0022), glassMat);
  windshield.position.set(0, 0.0118, 0.0166);
  tag(windshield);

  // 12. Grounded Wheelsets seated flush on y=0 (tire bottom = 0.0)
  const wheelR = 0.0026;
  const wheelW = 0.0026;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const axleZs = [0.0172, 0.007, 0.0018, -0.014, -0.0192];
  for (const z of axleZs) {
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(side * 0.0051, wheelR, z);
      tag(wheel);
    }
  }

  // Hairline selection ring (1px WebGL LineLoop, hidden unless this truck's GPS card is open)
  const ringPts: THREE.Vector3[] = [];
  const segs = 32;
  const ringRadius = 0.029;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * ringRadius, 0.002, Math.sin(a) * ringRadius));
  }
  const selRing = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(ringPts),
    new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
  );
  selRing.name = 'truck-select-ring';
  selRing.visible = false;
  group.add(selRing);

  // Invisible raycast sphere proxy so tapping a moving truck on mobile is effortless
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.name = 'truck-hit-proxy';
  hitProxy.userData = { truckId };
  group.add(hitProxy);

  return group;
}

/**
 * Emits a subtle luminous highlight on the currently selected truck cab so it reads
 * unmistakably inside tight overlapping clusters.
 */
export function applyGlobeTruckSelectionStyle(group: THREE.Group, isSelected: boolean): void {
  const cab = group.getObjectByName('truck-cab') as THREE.Mesh | undefined;
  const mat = cab?.material as THREE.MeshStandardMaterial | undefined;
  if (!mat) return;
  const baseColor = mat.userData?.baseColor as number | undefined;
  const baseEmissive = mat.userData?.baseEmissive as number | undefined;
  const baseIntensity = mat.userData?.baseIntensity as number | undefined;
  if (typeof baseColor !== 'number' || typeof baseEmissive !== 'number' || typeof baseIntensity !== 'number') {
    return;
  }
  if (isSelected) {
    mat.color.setHex(0x38bdf8);
    mat.emissive.setHex(0x0284c7);
    mat.emissiveIntensity = 0.65;
  } else {
    mat.color.setHex(baseColor);
    mat.emissive.setHex(baseEmissive);
    mat.emissiveIntensity = baseIntensity;
  }
}
