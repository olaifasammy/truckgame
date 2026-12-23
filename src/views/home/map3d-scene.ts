import * as THREE from 'three';

export interface CityBuilding3D {
  id: string;
  name: string;
  district: string;
  description: string;
  nx: number; // 0..1 normalized X (left..right)
  nz: number; // 0..1 normalized Z (north..south)
  pinColor: string;
  targetTab: string;
  hasNotification?: boolean;
}

export function getCityBuildings(companyName: string): CityBuilding3D[] {
  return [
    {
      id: 'COMPANY_HQ',
      name: 'Dispatch & Garage',
      district: 'Cross-Dock Terminal · West Gate',
      description: 'Fleet garage, active truck dispatch, route assignments, fuel bunkers, and 6-bay cross-dock loading.',
      nx: 0.343,
      nz: 0.500,
      pinColor: '#22c55e',
      targetTab: 'garage',
      hasNotification: true,
    },
    {
      id: 'CITY_HALL',
      name: 'Town Hall',
      district: 'Civic Square · VIP Bids',
      description: 'VIP freight auctions, municipal operating permits, and driver licensing.',
      nx: 0.343,
      nz: 0.342,
      pinColor: '#3b82f6',
      targetTab: 'townhall',
    },
    {
      id: 'GOVERNMENT',
      name: 'Gov. Transport Dept',
      district: 'North Civic Block',
      description: 'Interstate DOT compliance, safety inspections, and government freight tenders.',
      nx: 0.644,
      nz: 0.342,
      pinColor: '#8b5cf6',
      targetTab: 'government',
    },
    {
      id: 'BANK',
      name: 'Metro Bank',
      district: 'Financial Plaza',
      description: 'Fleet expansion loans, credit lines, insurance, and commercial accounts.',
      nx: 0.644,
      nz: 0.500,
      pinColor: '#10b981',
      targetTab: 'finance',
    },
    {
      id: 'SPARE_PARTS',
      name: 'Spare Parts Market',
      district: 'South Industrial',
      description: 'Wholesale OEM parts, tires, filters, and lubricants stocked to your hub warehouses.',
      nx: 0.343,
      nz: 0.670,
      pinColor: '#f59e0b',
      targetTab: 'parts',
    },
    {
      id: 'DEALERSHIP',
      name: 'Truck Dealership',
      district: 'South Highway Row',
      description: 'Factory-new Class 8 aero linehaul, cabover urban, and heavy mountain tractors.',
      nx: 0.644,
      nz: 0.670,
      pinColor: '#38bdf8',
      targetTab: 'dealership',
    },
    {
      id: 'TRAILER_MARKET',
      name: 'Trailer Market',
      district: 'East Logistics Row',
      description: 'Dry van, refrigerated, flatbed, and heavy lowboy trailers delivered to hub yards.',
      nx: 0.830,
      nz: 0.670,
      pinColor: '#a855f7',
      targetTab: 'trailers',
      hasNotification: true,
    },
    {
      id: 'FREIGHT_PORT',
      name: 'Deep-Water Port',
      district: 'West Harbor Quay',
      description: 'Global hub network, Ro-Ro sea shipping, and international freight corridors.',
      nx: 0.160,
      nz: 0.508,
      pinColor: '#06b6d4',
      targetTab: 'network',
    },
    {
      id: 'BID_HOUSE',
      name: 'Freight Bid House',
      district: 'South Waterfront',
      description: 'Live reverse freight auctions and high-margin spot contracts.',
      nx: 0.644,
      nz: 0.798,
      pinColor: '#ffd700',
      targetTab: 'townhall',
      hasNotification: true,
    },
    {
      id: 'DISPATCH_HUB',
      name: companyName || 'NexHaul HQ',
      district: 'Northeast Command Center',
      description: 'Your trucking company headquarters and logistics compound. Manage fleet, corporate progression, and operating regions.',
      nx: 0.830,
      nz: 0.342,
      pinColor: '#ffd700',
      targetTab: 'company',
    },
    {
      id: 'DRIVER_HALL',
      name: 'Driver Hall',
      district: 'Southeast Transit Block',
      description: 'Hire licensed drivers, review rosters, ELD hours, safety, and training.',
      nx: 0.830,
      nz: 0.798,
      pinColor: '#ec4899',
      targetTab: 'drivers',
    },
  ];
}

export interface TrafficAgent3D {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  lanePos: number;
  progress: number;
  min: number;
  max: number;
  speed: number;
  isHighway: boolean;
  isPlayerFleet?: boolean;
}

export interface CitySceneHandle {
  worldGroup: THREE.Group;
  waterMesh: THREE.Mesh;
  beacons: THREE.Mesh[];
  agents: TrafficAgent3D[];
  mapW: number;
  mapH: number;
  toWorld: (nx: number, nz: number) => { x: number; z: number };
}

export function buildCity3DScene(scene: THREE.Scene): CitySceneHandle {
  const mapW = 100;
  const mapH = 84;
  const toWorld = (nx: number, nz: number) => ({
    x: (nx - 0.5) * mapW,
    z: (nz - 0.5) * mapH,
  });

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // 1. Ocean Water Plane
  const waterGeo = new THREE.PlaneGeometry(240, 220, 24, 24);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1d5f7a,
    roughness: 0.32,
    metalness: 0.18,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.35;
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);

  // 2. Coastal Peninsula Landmass (x: 0.10..0.97, z: 0.17..0.84) with Harbor Basin notch
  const landShape = new THREE.Shape();
  const lp = (nx: number, nz: number) => {
    const p = toWorld(nx, nz);
    return [p.x, -p.z] as [number, number];
  };
  const pts: [number, number][] = [
    lp(0.11, 0.17),
    lp(0.95, 0.17),
    lp(0.97, 0.21),
    lp(0.97, 0.80),
    lp(0.93, 0.84),
    lp(0.11, 0.84),
    lp(0.09, 0.78),
    lp(0.115, 0.73),
    lp(0.115, 0.27),
    lp(0.09, 0.22),
  ];
  landShape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) landShape.lineTo(pts[i][0], pts[i][1]);
  landShape.closePath();

  const landGeo = new THREE.ExtrudeGeometry(landShape, { depth: 0.85, bevelEnabled: false });
  landGeo.rotateX(-Math.PI / 2);
  const landMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c2, roughness: 0.88 });
  const landMesh = new THREE.Mesh(landGeo, landMat);
  landMesh.position.y = -0.35;
  landMesh.receiveShadow = true;
  landMesh.castShadow = true;
  worldGroup.add(landMesh);

  // Helper to place boxes at normalized coords
  const addBox = (
    nx: number,
    nz: number,
    nw: number,
    nh: number,
    height: number,
    color: number,
    yBase = 0.5,
    opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number }
  ) => {
    const pos = toWorld(nx + nw / 2, nz + nh / 2);
    const geo = new THREE.BoxGeometry(nw * mapW, height, nh * mapH);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: opts?.roughness ?? 0.65,
      metalness: opts?.metalness ?? 0.12,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos.x, yBase + height / 2, pos.z);
    m.castShadow = true;
    m.receiveShadow = true;
    worldGroup.add(m);
    return m;
  };

  // 3. Harbor Breakwater Jetties & Lighthouse Beacons
  const beacons: THREE.Mesh[] = [];
  const jettyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  [
    { x1: 0.01, z1: 0.24, x2: 0.10, z2: 0.19, beaconCol: 0x4ade80 },
    { x1: 0.01, z1: 0.74, x2: 0.10, z2: 0.79, beaconCol: 0xf87171 },
  ].forEach((j) => {
    const p1 = toWorld(j.x1, j.z1);
    const p2 = toWorld(j.x2, j.z2);
    const len = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const jMesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.7, 1.4), jettyMat);
    jMesh.position.set((p1.x + p2.x) / 2, 0.05, (p1.z + p2.z) / 2);
    jMesh.rotation.y = -Math.atan2(p2.z - p1.z, p2.x - p1.x);
    jMesh.castShadow = true;
    worldGroup.add(jMesh);

    const bMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 10),
      new THREE.MeshBasicMaterial({ color: j.beaconCol })
    );
    bMesh.position.set(p1.x, 0.75, p1.z);
    worldGroup.add(bMesh);
    beacons.push(bMesh);
  });

  // 4. Deep-Water Concrete Quay & Panamax Container Ship + Gantry Cranes
  addBox(0.112, 0.275, 0.095, 0.45, 0.35, 0x94a3b8, 0.5);
  // Panamax Ship Hull
  const shipPos = toWorld(0.068, 0.50);
  const shipGroup = new THREE.Group();
  shipGroup.position.set(shipPos.x, 0.15, shipPos.z);
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.2, 26),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 })
  );
  hull.castShadow = true;
  shipGroup.add(hull);
  const bow = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 4.2, 4),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 })
  );
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0, -15.0);
  shipGroup.add(bow);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 0.3, 24.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  deck.position.y = 0.65;
  shipGroup.add(deck);
  // Bridge Superstructure
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 2.4, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  bridge.position.set(0, 1.8, 9.2);
  bridge.castShadow = true;
  shipGroup.add(bridge);
  // ISO Container Stacks
  const containerColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x0ea5e9];
  for (let row = -8; row <= 5; row += 2.6) {
    for (let col = -1; col <= 1; col += 2) {
      const cMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.1, 2.2),
        new THREE.MeshStandardMaterial({
          color: containerColors[Math.abs(Math.round(row + col)) % containerColors.length],
          roughness: 0.5,
        })
      );
      cMesh.position.set(col * 0.85, 1.25, row);
      cMesh.castShadow = true;
      shipGroup.add(cMesh);
    }
  }
  worldGroup.add(shipGroup);

  // Port Gantry Cranes
  [0.36, 0.50, 0.63].forEach((cz) => {
    const cp = toWorld(0.145, cz);
    const crane = new THREE.Group();
    crane.position.set(cp.x, 0.85, cp.z);
    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 4.2, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })
    );
    legs.position.y = 2.1;
    legs.castShadow = true;
    crane.add(legs);
    const boom = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.65, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    boom.position.set(-2.6, 4.4, 0);
    boom.castShadow = true;
    crane.add(boom);
    worldGroup.add(crane);
  });

  // 5. Road Network: Perimeter Ring + Interior Avenues + Elevated 4-Lane Interstate
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.85 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const goldLineMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });

  const hAvenues = [0.21, 0.365, 0.545, 0.72, 0.81];
  const vAvenues = [0.235, 0.755, 0.938];
  const hwXNorm = 0.49;

  hAvenues.forEach((az) => {
    const pStart = toWorld(0.235, az);
    const pEnd = toWorld(0.938, az);
    const len = pEnd.x - pStart.x;
    const road = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 2.5), roadMat);
    road.position.set((pStart.x + pEnd.x) / 2, 0.54, pStart.z);
    road.receiveShadow = true;
    worldGroup.add(road);
  });

  vAvenues.forEach((ax) => {
    const pStart = toWorld(ax, 0.21);
    const pEnd = toWorld(ax, 0.81);
    const len = pEnd.z - pStart.z;
    const road = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, len), roadMat);
    road.position.set(pStart.x, 0.54, (pStart.z + pEnd.z) / 2);
    road.receiveShadow = true;
    worldGroup.add(road);
  });

  // Elevated 4-Lane Interstate Highway (North-South across water + city)
  const hwPos = toWorld(hwXNorm, 0.5);
  const hwDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 190), roadMat);
  hwDeck.position.set(hwPos.x, 1.35, 0);
  hwDeck.castShadow = true;
  hwDeck.receiveShadow = true;
  worldGroup.add(hwDeck);

  // Jersey Median Barrier
  const median = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 190), goldLineMat);
  median.position.set(hwPos.x, 1.65, 0);
  worldGroup.add(median);

  // Dashed lane markers on highway
  for (let z = -88; z <= 88; z += 4.5) {
    [-1.4, 1.4].forEach((lx) => {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 1.9), lineMat);
      dash.position.set(hwPos.x + lx, 1.54, z);
      worldGroup.add(dash);
    });
  }

  // Bridge Piers in Water
  [-48, -38, 38, 48].forEach((pz) => {
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 2.0, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 })
    );
    pier.position.set(hwPos.x, 0.2, pz);
    pier.castShadow = true;
    worldGroup.add(pier);
  });

  // 6. City Districts & 3D Buildings
  // Company HQ Compound (West Gate)
  addBox(0.272, 0.388, 0.153, 0.134, 0.12, 0x94a3b8, 0.5, { emissive: 0xffd700, emissiveIntensity: 0.06 });
  addBox(0.278, 0.394, 0.068, 0.038, 1.9, 0x475569, 0.62); // Heavy Garage
  addBox(0.352, 0.394, 0.066, 0.038, 1.6, 0x64748b, 0.62); // Warehouse
  addBox(0.278, 0.476, 0.064, 0.038, 3.2, 0x1e293b, 0.62, { metalness: 0.5, roughness: 0.25 }); // Exec Office
  addBox(0.292, 0.482, 0.026, 0.024, 4.4, 0x0f172a, 0.62, { emissive: 0xffd700, emissiveIntensity: 0.18 }); // Tower
  addBox(0.360, 0.478, 0.056, 0.030, 1.1, 0xf1f5f9, 0.62); // Fuel Canopy

  // City Hall & Civic Plaza
  addBox(0.272, 0.232, 0.153, 0.110, 0.1, 0x4d7c49, 0.5); // Park
  addBox(0.286, 0.242, 0.068, 0.078, 2.6, 0x94a3b8, 0.6); // Main Hall
  addBox(0.358, 0.244, 0.030, 0.044, 1.7, 0x64748b, 0.6); // Annex
  const domePos = toWorld(0.32, 0.281);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.3 })
  );
  dome.position.set(domePos.x, 3.2, domePos.z);
  worldGroup.add(dome);

  // Gov Transport Dept (Helipad)
  addBox(0.554, 0.232, 0.164, 0.110, 0.12, 0x94a3b8, 0.5);
  addBox(0.560, 0.240, 0.086, 0.092, 2.8, 0x475569, 0.62);
  addBox(0.652, 0.242, 0.024, 0.044, 1.4, 0x64748b, 0.62);
  const heliPos = toWorld(0.603, 0.286);
  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 0.12, 20),
    new THREE.MeshStandardMaterial({ color: 0x635bff, roughness: 0.4 })
  );
  helipad.position.set(heliPos.x, 3.46, heliPos.z);
  worldGroup.add(helipad);

  // Metro Bank Financial Plaza
  addBox(0.554, 0.388, 0.164, 0.134, 0.12, 0xa2acb6, 0.5);
  addBox(0.562, 0.396, 0.096, 0.088, 5.2, 0x1e293b, 0.62, { metalness: 0.65, roughness: 0.2 });
  addBox(0.580, 0.416, 0.058, 0.048, 6.8, 0x334155, 0.62, { metalness: 0.7, roughness: 0.18, emissive: 0x10b981, emissiveIntensity: 0.12 });
  addBox(0.564, 0.492, 0.054, 0.022, 1.1, 0xf1f5f9, 0.62);

  // Spare Parts Dealer
  addBox(0.272, 0.568, 0.153, 0.134, 0.12, 0x94a3b8, 0.5);
  addBox(0.280, 0.576, 0.096, 0.072, 2.1, 0x475569, 0.62, { emissive: 0xf59e0b, emissiveIntensity: 0.08 });
  addBox(0.280, 0.654, 0.042, 0.022, 1.3, 0x64748b, 0.62);

  // Truck Dealership
  addBox(0.554, 0.568, 0.164, 0.134, 0.12, 0x9ea7b2, 0.5);
  addBox(0.562, 0.576, 0.068, 0.064, 2.5, 0x334155, 0.62, { metalness: 0.5, roughness: 0.22, emissive: 0x38bdf8, emissiveIntensity: 0.12 });
  addBox(0.635, 0.576, 0.032, 0.064, 1.8, 0x64748b, 0.62);

  // Diesel Fuel Terminal (4 Cylindrical Bulk Tanks)
  addBox(0.786, 0.388, 0.128, 0.134, 0.12, 0x94a3b8, 0.5);
  [
    [0.815, 0.418],
    [0.856, 0.418],
    [0.815, 0.456],
    [0.856, 0.456],
  ].forEach(([tx, tz]) => {
    const tp = toWorld(tx, tz);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 2.3, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.35 })
    );
    tank.position.set(tp.x, 1.75, tp.z);
    tank.castShadow = true;
    worldGroup.add(tank);
  });
  addBox(0.796, 0.484, 0.038, 0.028, 1.4, 0xf97316, 0.62);

  // Trailer Market Lot
  addBox(0.786, 0.568, 0.128, 0.132, 0.12, 0x9ea7b2, 0.5);
  addBox(0.794, 0.576, 0.044, 0.042, 2.0, 0x475569, 0.62, { emissive: 0xa855f7, emissiveIntensity: 0.1 });

  // South Waterfront Bid House & Warehouses
  addBox(0.268, 0.736, 0.160, 0.058, 0.12, 0x9ea7b2, 0.5);
  addBox(0.274, 0.742, 0.046, 0.046, 2.0, 0x64748b, 0.62);
  addBox(0.354, 0.742, 0.068, 0.046, 1.8, 0x334155, 0.62, { emissive: 0xffd700, emissiveIntensity: 0.08 });
  addBox(0.554, 0.738, 0.164, 0.054, 1.9, 0x475569, 0.62);
  addBox(0.786, 0.738, 0.128, 0.054, 2.1, 0x64748b, 0.62);

  // East Commercial Block
  addBox(0.784, 0.228, 0.132, 0.114, 0.12, 0xa2acb6, 0.5);
  addBox(0.790, 0.234, 0.064, 0.052, 2.8, 0x64748b, 0.62);
  addBox(0.864, 0.234, 0.046, 0.060, 2.4, 0x475569, 0.62);

  // 7. Live 3D Traffic Vehicles (Semis & Cars on Interstate + City Grid)
  const agents: TrafficAgent3D[] = [];
  const createVehicleMesh = (isSemi: boolean, cabColor: number, trailerColor = 0xf1f5f9, isPlayer = false) => {
    const g = new THREE.Group();
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.75, 0.95),
      new THREE.MeshStandardMaterial({
        color: cabColor,
        roughness: 0.35,
        emissive: isPlayer ? 0xffd700 : 0x000000,
        emissiveIntensity: isPlayer ? 0.35 : 0,
      })
    );
    cab.position.set(0, 0.45, isSemi ? -0.95 : 0);
    cab.castShadow = true;
    g.add(cab);

    if (isSemi) {
      const tr = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 0.88, 2.2),
        new THREE.MeshStandardMaterial({ color: trailerColor, roughness: 0.45 })
      );
      tr.position.set(0, 0.52, 0.75);
      tr.castShadow = true;
      g.add(tr);
    }
    return g;
  };

  // Highway Traffic (Northbound & Southbound)
  const hwConfigs: Array<{ dir: 1 | -1; lane: number; prog: number; spd: number; semi: boolean; col: number }> = [
    { dir: -1, lane: -1.8, prog: 0.15, spd: 0.06, semi: true, col: 0xffd700 },
    { dir: -1, lane: -0.7, prog: 0.55, spd: 0.08, semi: false, col: 0x38bdf8 },
    { dir: -1, lane: -1.8, prog: 0.78, spd: 0.06, semi: true, col: 0xef4444 },
    { dir: 1, lane: 1.8, prog: 0.22, spd: 0.06, semi: true, col: 0x10b981 },
    { dir: 1, lane: 0.7, prog: 0.48, spd: 0.085, semi: false, col: 0xfacc15 },
    { dir: 1, lane: 1.8, prog: 0.82, spd: 0.055, semi: true, col: 0x3b82f6 },
  ];
  hwConfigs.forEach((c) => {
    const mesh = createVehicleMesh(c.semi, c.col);
    mesh.position.set(hwPos.x + c.lane, 1.54, -46 + c.prog * 92);
    mesh.rotation.y = c.dir === 1 ? Math.PI : 0;
    worldGroup.add(mesh);
    agents.push({
      mesh,
      axis: 'z',
      dir: c.dir,
      lanePos: hwPos.x + c.lane,
      progress: c.prog,
      min: -46,
      max: 46,
      speed: c.spd,
      isHighway: true,
    });
  });

  // City Avenue Traffic
  [0.21, 0.365, 0.545, 0.72, 0.81].forEach((az, i) => {
    const pStart = toWorld(0.235, az);
    const pEnd = toWorld(0.938, az);
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const mesh = createVehicleMesh(i % 2 === 0, i % 2 === 0 ? 0xffd700 : 0x38bdf8);
    mesh.position.set(pStart.x, 0.6, pStart.z + dir * 0.55);
    mesh.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    worldGroup.add(mesh);
    agents.push({
      mesh,
      axis: 'x',
      dir,
      lanePos: pStart.z + dir * 0.55,
      progress: (i * 0.23) % 1,
      min: pStart.x,
      max: pEnd.x,
      speed: 0.045,
      isHighway: false,
    });
  });

  return {
    worldGroup,
    waterMesh,
    beacons,
    agents,
    mapW,
    mapH,
    toWorld,
  };
}
