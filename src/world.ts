import * as THREE from 'three';
import { AABB, NestSiteData, ThermalZone, UpdraftThermal } from './types';
import { createStoreTextures, StoreTextures } from './textures';

export const STORE_BOUNDS = {
  minX: -84,
  maxX: 84,
  minZ: -64,
  backroomZ: -42,
  doorZ: 44,
  outsideMaxZ: 82,
  ceilingY: 15.6,
};

export interface ZamboniState {
  mesh: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  delta: THREE.Vector3;
  aabb: AABB;
}

export interface StoreWorld {
  group: THREE.Group;
  textures: StoreTextures;
  colliders: AABB[];
  thermalZones: ThermalZone[];
  updrafts: UpdraftThermal[];
  nestSites: NestSiteData[];
  tvConsolePos: THREE.Vector3;
  tvBlastTimer: number;
  zamboni: ZamboniState;
  doorOpenAmount: number;
  doorHoldTimer: number;
  snowPoints: THREE.Points;
  update: (dt: number, timeOfDay: number, doorRequested: boolean, wantedLevel: number) => void;
  triggerTvBlast: () => void;
  getZoneInfo: (pos: THREE.Vector3) => { name: string; warmthDelta: number; tempC: number; isOutside: boolean };
  getUpdraftLift: (pos: THREE.Vector3) => UpdraftThermal | null;
  isDoorPassable: (x: number, y: number) => boolean;
}

export function createStoreWorld(scene: THREE.Scene): StoreWorld {
  const group = new THREE.Group();
  const textures = createStoreTextures();
  const colliders: AABB[] = [];
  const thermalZones: ThermalZone[] = [];
  const updrafts: UpdraftThermal[] = [];
  const wantedPosterMeshes: THREE.Mesh[] = [];
  const tvScreenMeshes: THREE.Mesh[] = [];

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material | THREE.Material[],
    opts?: { collide?: boolean; perchable?: boolean; label?: string; castShadow?: boolean; receiveShadow?: boolean }
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (opts?.castShadow) mesh.castShadow = true;
    if (opts?.receiveShadow !== false) mesh.receiveShadow = true;
    group.add(mesh);
    if (opts?.collide !== false) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        perchable: opts?.perchable ?? false,
        label: opts?.label,
      });
    }
    return mesh;
  };

  // ==================== LIGHTING ====================
  const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x8d8274, 0.98);
  scene.add(hemiLight);

  const mainSun = new THREE.DirectionalLight(0xfff3de, 0.85);
  mainSun.position.set(30, 42, 34);
  mainSun.castShadow = true;
  mainSun.shadow.mapSize.set(2048, 2048);
  mainSun.shadow.camera.left = -95;
  mainSun.shadow.camera.right = 95;
  mainSun.shadow.camera.top = 95;
  mainSun.shadow.camera.bottom = -95;
  mainSun.shadow.camera.near = 2;
  mainSun.shadow.camera.far = 160;
  mainSun.shadow.bias = -0.0005;
  scene.add(mainSun);

  const interiorLights: Array<{ light: THREE.PointLight; base: number }> = [];
  const lightSpecs: Array<[number, number, number, number, number, number]> = [
    [-64, 10.5, -28, 0xffb35c, 2.5, 62], // Warm Bakery
    [-64, 10.5, 2, 0xfff0d4, 1.7, 56], // Produce
    [-68, 9.5, 28, 0x60c5ff, 1.9, 50], // Electronics
    [-16, 12.0, -14, 0xfff5e2, 2.0, 68], // Center Grocery West
    [16, 12.0, -14, 0xfff5e2, 2.0, 68], // Center Grocery East
    [0, 12.0, 26, 0xfff4e0, 2.0, 68], // Grand Checkouts
    [45, 9.5, 14, 0x9ce6ff, 1.9, 48], // Frozen Tundra
    [70, 11.5, 0, 0xd9f9d6, 2.1, 64], // Garden Center Greenhouse
    [0, 12.0, -53, 0xffe4b8, 2.0, 75], // Backroom Warehouse
  ];
  for (const [lx, ly, lz, color, intensity, dist] of lightSpecs) {
    const pl = new THREE.PointLight(color, intensity, dist, 1.35);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    interiorLights.push({ light: pl, base: intensity });
  }

  const winterLight = new THREE.PointLight(0x88c0ff, 1.8, 90, 1.15);
  winterLight.position.set(0, 15, 62);
  scene.add(winterLight);

  // ==================== FLOORS & EXTERIOR GROUND ====================
  // Main sales floor (X: -84..+56, Z: -42..+44)
  const floorMat = new THREE.MeshStandardMaterial({ map: textures.floorTile, roughness: 0.35, metalness: 0.05 });
  const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(140, 86), floorMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(-14, 0, 1);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // Garden Center stone paver floor (X: +56..+84, Z: -42..+44)
  const gardenFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 86),
    new THREE.MeshStandardMaterial({ map: textures.gardenPaver, roughness: 0.78 })
  );
  gardenFloor.rotation.x = -Math.PI / 2;
  gardenFloor.position.set(70, 0.01, 1);
  gardenFloor.receiveShadow = true;
  group.add(gardenFloor);

  // Backroom Warehouse concrete floor (X: -84..+84, Z: -64..-42)
  const backroomFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(168, 22),
    new THREE.MeshStandardMaterial({ map: textures.backroomConcrete, roughness: 0.75 })
  );
  backroomFloor.rotation.x = -Math.PI / 2;
  backroomFloor.position.set(0, 0.01, -53);
  backroomFloor.receiveShadow = true;
  group.add(backroomFloor);

  // Snowy winter parking lot outside (Z: +44..+90)
  const outsideFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(210, 56),
    new THREE.MeshStandardMaterial({ map: textures.snowGround, roughness: 0.85 })
  );
  outsideFloor.rotation.x = -Math.PI / 2;
  outsideFloor.position.set(0, -0.02, 72);
  outsideFloor.receiveShadow = true;
  group.add(outsideFloor);

  // Entrance doormats (Main + Garden)
  const matDark = new THREE.MeshStandardMaterial({ color: 0x323840, roughness: 0.95 });
  addBox(8.0, 0.04, 3.2, 0, 0.02, 42.1, matDark, { collide: false });
  addBox(6.0, 0.04, 3.0, 62, 0.02, 42.1, matDark, { collide: false });

  // ==================== OUTER SHELL WALLS & SOARING CEILING ====================
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xefe7da, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.55 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.45 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x38404a, roughness: 0.45, metalness: 0.55 });
  const lightMetal = new THREE.MeshStandardMaterial({ color: 0xbac4cf, roughness: 0.35, metalness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8f0ff,
    transparent: true,
    opacity: 0.32,
    roughness: 0.08,
    metalness: 0.1,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.4, metalness: 0.65 });

  // North back wall (Z = -64)
  addBox(168.8, 16, 0.9, 0, 8, -64.45, wallMat, { label: 'North Warehouse Wall' });
  // West wall (X = -84)
  addBox(0.9, 16, 109, -84.45, 8, -10, wallMat, { label: 'West Wall' });
  // East Greenhouse Glass Wall (X = +84) — lets you see snowy blizzard right beside the Garden Center!
  addBox(0.6, 16, 109, 84.3, 8, -10, glassMat, { label: 'Greenhouse Glass Wall' });
  // Supercenter blue-and-gold upper wall accent stripe
  addBox(168, 1.3, 0.12, 0, 12.6, -63.95, trimMat, { collide: false });
  addBox(0.12, 1.3, 108, -83.95, 12.6, -10, trimMat, { collide: false });
  addBox(0.12, 0.35, 108, -83.93, 11.8, -10, goldTrimMat, { collide: false });

  // Main Warehouse Ceiling (X: -84..+56) + Greenhouse Glass Roof Skylight (X: +56..+84)!
  const mainCeil = new THREE.Mesh(
    new THREE.PlaneGeometry(140.8, 109),
    new THREE.MeshStandardMaterial({ map: textures.ceilingPanel, roughness: 0.85 })
  );
  mainCeil.rotation.x = Math.PI / 2;
  mainCeil.position.set(-14, 15.6, -10);
  group.add(mainCeil);

  const gardenSkyRoof = new THREE.Mesh(new THREE.PlaneGeometry(28.4, 109), glassMat);
  gardenSkyRoof.rotation.x = Math.PI / 2;
  gardenSkyRoof.position.set(70, 15.6, -10);
  group.add(gardenSkyRoof);

  // ==================== SOUTH GLASS STOREFRONT & AUTOMATIC DOORS (Z = +44) ====================
  // Secret open warm louver vent at X = -22, Y = 4.4..6.2, Z = 44!
  addBox(60.4, 15.8, 0.5, -53.8, 7.9, 44, glassMat, { label: 'Storefront Glass' }); // -84..-23.6
  addBox(3.2, 4.4, 0.5, -22, 2.2, 44, glassMat, { label: 'Storefront Glass' }); // below vent
  addBox(3.2, 9.6, 0.5, -22, 11.0, 44, glassMat, { label: 'Storefront Glass' }); // above vent
  const ventFrameMat = new THREE.MeshStandardMaterial({ color: 0xe6a742, emissive: 0x6b430a, roughness: 0.35 });
  addBox(3.4, 0.2, 0.72, -22, 4.4, 44, ventFrameMat, { perchable: true, label: 'Warm Louver Vent Sill' });
  addBox(3.4, 0.2, 0.72, -22, 6.2, 44, ventFrameMat, { collide: false });
  addBox(0.2, 1.8, 0.72, -23.6, 5.3, 44, ventFrameMat, { collide: false });
  addBox(0.2, 1.8, 0.72, -20.4, 5.3, 44, ventFrameMat, { collide: false });

  addBox(16.8, 15.8, 0.5, -12.0, 7.9, 44, glassMat, { label: 'Storefront Glass' }); // -20.4..-3.6
  addBox(7.2, 11.8, 0.5, 0, 9.9, 44, glassMat, { label: 'Main Door Transom' }); // above main doors (-3.6..+3.6)
  addBox(55.4, 15.8, 0.5, 31.3, 7.9, 44, glassMat, { label: 'Storefront Glass' }); // +3.6..+59.0
  addBox(6.0, 11.8, 0.5, 62, 9.9, 44, glassMat, { label: 'Garden Door Transom' }); // above garden doors (+59..+65)
  addBox(19.0, 15.8, 0.5, 74.5, 7.9, 44, glassMat, { label: 'Garden Glass' }); // +65..+84
  // Horizontal transom ledge & vertical mullions
  addBox(168, 0.38, 0.65, 0, 4.05, 44, frameMat, { perchable: true, label: 'Storefront Ledge' });
  for (let mx = -80; mx <= 80; mx += 8) {
    if (Math.abs(mx) < 4 || Math.abs(mx - 62) < 3.4 || Math.abs(mx + 22) < 2) continue;
    addBox(0.24, 15.8, 0.58, mx, 7.9, 44, frameMat, { collide: false });
  }

  // Animated Main Sliding Doors (X = 0) + Garden Doors (X = +62)
  const doorGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xb7e4ff, transparent: true, opacity: 0.45, roughness: 0.1 });
  const makeDoorPair = (centerX: number, halfW: number) => {
    const left = new THREE.Group();
    const right = new THREE.Group();
    for (const grp of [left, right]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.05, 3.85, 0.14), doorGlassMat);
      pane.position.y = 1.925;
      grp.add(pane);
      const top = new THREE.Mesh(new THREE.BoxGeometry(halfW, 0.2, 0.2), frameMat);
      top.position.y = 3.82;
      grp.add(top);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(halfW, 0.14, 0.16), goldTrimMat);
      stripe.position.y = 1.55;
      grp.add(stripe);
    }
    left.position.set(centerX - halfW / 2, 0, 44);
    right.position.set(centerX + halfW / 2, 0, 44);
    group.add(left, right);
    return { left, right, centerX, halfW };
  };
  const mainDoorPair = makeDoorPair(0, 3.6);
  const gardenDoorPair = makeDoorPair(62, 3.0);

  // Grand Overhead "MEGA SUPERCENTER" Banner at Z = 35
  const megaBannerMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('MEGA SUPERCENTER', 'OPEN 24 HOURS • GROCERY • GARDEN • ELECTRONICS', '#163f6b', '#ffd166'),
    emissive: 0x1a202c,
    roughness: 0.4,
  });
  addBox(18, 2.5, 0.5, 0, 9.6, 35, megaBannerMat, { perchable: true, label: 'Grand Mega Banner' });

  // ==================== EMPLOYEES-ONLY BACKROOM DIVIDER WALL (Z = -42) ====================
  // 3 wide archways at X = -48, X = 0, X = +44 (each 8m wide, 4.8m tall) + open top above Y = 9.5m for birds!
  const backWallMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.85 });
  const dividerSegments: Array<[number, number]> = [
    [-84, -52],
    [-44, -4],
    [4, 40],
    [48, 84],
  ];
  for (const [x1, x2] of dividerSegments) {
    const w = x2 - x1;
    addBox(w, 9.2, 0.65, (x1 + x2) / 2, 4.6, -42, backWallMat, { perchable: true, label: 'Backroom Divider Top' });
  }
  const empSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('EMPLOYEES ONLY', 'RECEIVING & WAREHOUSE', '#991b1b', '#fde047'),
    emissive: 0x290c0c,
  });
  for (const ax of [-48, 0, 44]) {
    addBox(8.4, 1.3, 0.72, ax, 5.45, -42, empSignMat, { perchable: true, label: 'Backroom Archway' });
    // Red flexible strip-curtain accent flaps (non-colliding so birds & guards swoop straight through!)
    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 4.6, 0.08),
      new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.22 })
    );
    flap.position.set(ax, 2.3, -42);
    group.add(flap);
  }

  // Backroom Towering Industrial Steel Pallet Racks (Z = -58..-48)
  const rackOrange = new THREE.MeshStandardMaterial({ color: 0xd95f18, roughness: 0.5, metalness: 0.3 });
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.8 });
  const rackXs = [-66, -34, -14, 14, 34, 62];
  for (const rx of rackXs) {
    addBox(14, 8.2, 3.0, rx, 4.1, -55, [crateMat, crateMat, rackOrange, rackOrange, crateMat, crateMat], {
      perchable: true,
      label: 'Warehouse Pallet Rack',
      castShadow: true,
    });
  }
  // Parked Yellow Warehouse Forklift (perchable!)
  const forkYellow = new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.45 });
  addBox(2.2, 1.5, 3.4, -2, 0.75, -51, forkYellow, { perchable: true, label: 'Warehouse Forklift' });
  addBox(1.8, 1.4, 1.6, -2, 2.2, -51.3, darkMetal, { perchable: true, label: 'Forklift Roll Cage' });
  addBox(0.18, 3.4, 0.18, -2.6, 1.7, -49.1, darkMetal, { collide: false });
  addBox(0.18, 3.4, 0.18, -1.4, 1.7, -49.1, darkMetal, { collide: false });

  // ==================== OVERHEAD RAFTER HIGHWAY & WARM HVAC DUCTS ====================
  const rafterZs = [-52, -32, -16, 0, 16, 32];
  for (const rz of rafterZs) {
    addBox(166, 0.48, 0.54, 0, 11.2, rz, darkMetal, { perchable: true, label: 'High Steel Rafter' });
    for (let hx = -72; hx <= 72; hx += 24) {
      addBox(0.18, 4.4, 0.18, hx, 13.4, rz, darkMetal, { collide: false });
    }
    for (let lx = -68; lx <= 68; lx += 22) {
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.85, 0.46, 10), darkMetal);
      shade.position.set(lx, 10.65, rz);
      group.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff5d6 }));
      bulb.position.set(lx, 10.35, rz);
      group.add(bulb);
    }
  }
  // 3 Massive Warm HVAC Ducts running North-South
  for (const dx of [-58, 0, 52]) {
    addBox(1.8, 1.15, 102, dx, 11.8, -10, lightMetal, { perchable: true, label: 'Warm HVAC Highway' });
  }

  // ==================== WARM BAKERY & ROTISSERIE HEARTH (NORTHWEST) ====================
  const brickMat = new THREE.MeshStandardMaterial({ map: textures.bakeryBrick, roughness: 0.85 });
  const woodCounterMat = new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.65 });
  const pastryCaseGlass = new THREE.MeshPhysicalMaterial({ color: 0xfff5e4, transparent: true, opacity: 0.38, roughness: 0.1 });

  addBox(30, 8.2, 0.6, -68, 4.1, -41.4, brickMat, { collide: false });
  addBox(9.0, 4.0, 3.0, -72, 2.0, -38.5, brickMat, { perchable: true, label: 'Brick Oven Top' });
  const ovenGlow = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 0.2), new THREE.MeshBasicMaterial({ color: 0xff8c2b }));
  ovenGlow.position.set(-72, 1.9, -36.9);
  group.add(ovenGlow);

  addBox(18, 1.3, 2.4, -64, 0.65, -28, woodCounterMat, { perchable: true, label: 'Bakery Counter' });
  addBox(17, 1.0, 1.8, -64, 1.8, -28, pastryCaseGlass, { perchable: true, label: 'Pastry Case Top' });
  const breadMat = new THREE.MeshStandardMaterial({ color: 0xd8933b, roughness: 0.7 });
  for (let bx = -71; bx <= -57; bx += 2.0) {
    const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.56, 6, 10), breadMat);
    loaf.rotation.z = Math.PI / 2;
    loaf.position.set(bx, 1.5, -28);
    group.add(loaf);
  }
  const bakerySignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('FRESH BAKERY & HEARTH', 'WARM CROISSANTS • ROTISSERIE', '#8c3b1e', '#ffd073'),
    emissive: 0x3b220d,
  });
  addBox(9.2, 1.6, 0.5, -62, 6.8, -20, bakerySignMat, { perchable: true, label: 'Bakery Sign' });

  // ==================== PRODUCE MARKET & PERGOLA (WEST) ====================
  const produceSpots: Array<[number, number, number]> = [
    [-72, -10, 0xd93829],
    [-62, -10, 0xf28c28],
    [-72, -1, 0x5aa444],
    [-62, -1, 0x7b3fa0],
    [-72, 8, 0xf4cf3b],
    [-62, 8, 0xd6456b],
    [-52, -5, 0x84cc16],
    [-52, 5, 0xef4444],
  ];
  for (const [px, pz, fCol] of produceSpots) {
    addBox(3.8, 1.15, 3.2, px, 0.575, pz, crateMat, { perchable: true, label: 'Produce Crate', castShadow: true });
    const fMat = new THREE.MeshStandardMaterial({ color: fCol, roughness: 0.45 });
    for (let k = 0; k < 8; k++) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 7), fMat);
      fruit.position.set(px - 1.2 + (k % 4) * 0.8, 1.28, pz - 0.65 + Math.floor(k / 4) * 1.3);
      group.add(fruit);
    }
  }
  const pergolaWood = new THREE.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.78 });
  for (const [px, pz] of [
    [-78, -14],
    [-48, -14],
    [-78, 12],
    [-48, 12],
  ]) {
    addBox(0.42, 5.2, 0.42, px, 2.6, pz, pergolaWood, { label: 'Pergola Post' });
  }
  addBox(30.6, 0.35, 0.48, -63, 5.2, -14, pergolaWood, { perchable: true, label: 'Produce Pergola' });
  addBox(30.6, 0.35, 0.48, -63, 5.2, 12, pergolaWood, { perchable: true, label: 'Produce Pergola' });
  for (let bz = -8; bz <= 6; bz += 7) {
    addBox(30.2, 0.26, 0.32, -63, 5.22, bz, pergolaWood, { perchable: true, label: 'Pergola Beam' });
  }

  // ==================== ELECTRONICS & 4K TV WALL (SOUTHWEST) ====================
  const elecBlue = new THREE.MeshStandardMaterial({ color: 0x162b47, roughness: 0.4, metalness: 0.35 });
  const tvMat = new THREE.MeshStandardMaterial({ map: textures.tvScreen, emissive: 0x1e4d6b, emissiveIntensity: 0.75 });
  // Huge 4K TV Wall along West Wall (X = -83, Z = 18..38)
  addBox(0.6, 6.2, 22, -83.2, 3.6, 28, elecBlue, { label: 'TV Wall Backing' });
  for (let tz = 20; tz <= 36; tz += 5.2) {
    const tv1 = addBox(0.25, 2.2, 4.2, -82.7, 2.4, tz, tvMat, { collide: false });
    const tv2 = addBox(0.25, 2.2, 4.2, -82.7, 5.1, tz, tvMat, { collide: false });
    tvScreenMeshes.push(tv1, tv2);
  }
  // Demo TV Master Remote Console (interactive distraction!)
  const tvConsolePos = new THREE.Vector3(-70, 1.35, 28);
  addBox(4.4, 1.25, 2.6, tvConsolePos.x, 0.625, tvConsolePos.z, elecBlue, {
    perchable: true,
    label: 'TV Demo Console',
  });
  const remoteBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.42, 0.16, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  remoteBtn.position.set(tvConsolePos.x, 1.32, tvConsolePos.z);
  group.add(remoteBtn);
  const elecSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('ELECTRONICS', '4K TVS • AUDIO • GAMING', '#0f294a', '#38bdf8'),
    emissive: 0x0c2440,
  });
  addBox(8.6, 1.6, 0.45, -66, 7.6, 28, elecSignMat, { perchable: true, label: 'Electronics Sign' });

  // ==================== DELI & CHEESE COUNTER (NORTH CENTER) ====================
  const deliMat = new THREE.MeshStandardMaterial({ map: textures.deliCheck, roughness: 0.7 });
  addBox(26, 1.35, 2.5, -14, 0.675, -37.5, deliMat, { perchable: true, label: 'Deli Counter' });
  addBox(25, 0.95, 1.8, -14, 1.8, -37.5, pastryCaseGlass, { perchable: true, label: 'Deli Display Top' });

  // ==================== 6 CENTER GROCERY & TOY AISLES ====================
  const aisleXs = [-32, -20, -8, 4, 16, 28];
  const aisleConfigs: Array<[string, string, string, string, THREE.CanvasTexture]> = [
    ['AISLE 1', 'CEREAL & OATS', '#265c4b', '#f2c14e', textures.shelfProducts],
    ['AISLE 2', 'BAKERY & PASTA', '#9c3d28', '#f6d17a', textures.shelfSnacks],
    ['AISLE 3', 'CHIPS & NUTS', '#274c77', '#ffd166', textures.shelfSnacks],
    ['AISLE 4', 'SOUPS & CANS', '#1e4e5f', '#7dd3fc', textures.shelfProducts],
    ['AISLE 5', 'HOME & PAPER', '#5c3c6b', '#f4a261', textures.shelfProducts],
    ['AISLE 6', 'TOYS & SPORTS', '#b91c4c', '#fde047', textures.shelfToys],
  ];
  const shelfTopMat = new THREE.MeshStandardMaterial({ color: 0xd9d3c7, roughness: 0.7 });
  const shelfEndMat = new THREE.MeshStandardMaterial({ color: 0xc24933, roughness: 0.6 });

  aisleXs.forEach((ax, i) => {
    const [title, sub, bg, acc, tex] = aisleConfigs[i];
    const sideMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
    const mats = [sideMat, sideMat, shelfTopMat, shelfTopMat, shelfEndMat, shelfEndMat];
    // North half (Z = -28..-10)
    addBox(2.5, 4.5, 17.5, ax, 2.25, -19, mats, { perchable: true, label: `${title} Top Shelf`, castShadow: true });
    // South half (Z = +2..+20)
    addBox(2.5, 4.5, 17.5, ax, 2.25, 11, mats, { perchable: true, label: `${title} Top Shelf`, castShadow: true });

    // Glowing hanging aisle sign over the Central Action Alley (Z = -4)
    const signMat = new THREE.MeshStandardMaterial({
      map: textures.makeSignTexture(title, sub, bg, acc),
      emissive: 0x262012,
    });
    const signMats = [darkMetal, darkMetal, darkMetal, darkMetal, signMat, signMat];
    addBox(4.4, 1.2, 0.36, ax, 7.2, -4, signMats, { perchable: true, label: `${title} Hanging Sign` });
    addBox(0.06, 8.2, 0.06, ax - 1.8, 11.4, -4, darkMetal, { collide: false });
    addBox(0.06, 8.2, 0.06, ax + 1.8, 11.4, -4, darkMetal, { collide: false });
  });

  // Toys & Sporting Goods Pop-Up Camping Tent + Bouncy Ball Cage + Hanging Bikes!
  const tentMat = new THREE.MeshStandardMaterial({ color: 0x2a9d8f, roughness: 0.85, side: THREE.DoubleSide });
  const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 4), tentMat);
  tent.position.set(34, 1.1, 22);
  tent.rotation.y = Math.PI / 4;
  group.add(tent);
  colliders.push({ minX: 32.2, maxX: 35.8, minY: 0, maxY: 2.1, minZ: 20.2, maxZ: 23.8, perchable: true, label: 'Display Tent' });

  // Bouncy ball cage
  addBox(2.6, 2.8, 2.6, 22, 1.4, 24.5, new THREE.MeshStandardMaterial({ color: 0xef476f, wireframe: true }), {
    perchable: true,
    label: 'Bouncy Ball Cage',
  });
  const ballColors = [0xffd166, 0x06d6a0, 0x118ab2, 0xef476f];
  for (let b = 0; b < 8; b++) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshStandardMaterial({ color: ballColors[b % ballColors.length], roughness: 0.3 })
    );
    ball.position.set(22 + ((b % 2) - 0.5) * 0.9, 0.6 + Math.floor(b / 2) * 0.55, 24.5 + (((b >> 1) % 2) - 0.5) * 0.9);
    group.add(ball);
  }
  // Hanging Bicycle perch above Toys
  addBox(3.4, 0.25, 0.7, 28, 7.6, 16, new THREE.MeshStandardMaterial({ color: 0xe63946 }), {
    perchable: true,
    label: 'Hanging Display Bike',
  });

  // ==================== PET AISLE (EAST NORTH) ====================
  const petShelfMat = new THREE.MeshStandardMaterial({ map: textures.shelfPets, roughness: 0.65 });
  addBox(2.6, 4.5, 17, 42, 2.25, -19, [petShelfMat, petShelfMat, shelfTopMat, shelfTopMat, crateMat, crateMat], {
    perchable: true,
    label: 'Pet Aisle Top Shelf',
    castShadow: true,
  });
  const petSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('PET AISLE', 'WILD BIRDSEED • TREATS', '#2a6f68', '#f9c74f'),
    emissive: 0x143632,
  });
  addBox(6.8, 1.4, 0.4, 42, 7.2, -19, petSignMat, { perchable: true, label: 'Pet Aisle Sign' });

  // ==================== FROZEN FOODS & DAIRY TUNDRA (EAST SOUTH) ====================
  const freezerBodyMat = new THREE.MeshStandardMaterial({ color: 0xd9e6ef, roughness: 0.35, metalness: 0.2 });
  const freezerFrontMat = new THREE.MeshStandardMaterial({ map: textures.freezerGlass, emissive: 0x1e4c66, roughness: 0.2 });
  addBox(3.0, 3.4, 20, 48, 1.7, 12, [freezerBodyMat, freezerFrontMat, freezerBodyMat, freezerBodyMat, freezerBodyMat, freezerBodyMat], {
    perchable: true,
    label: 'Freezer Case Top',
    castShadow: true,
  });
  addBox(3.2, 1.2, 15, 40, 0.6, 12, freezerBodyMat, { perchable: true, label: 'Frozen Island Bunker' });

  // ==================== GARDEN CENTER / GREENHOUSE ANNEX (FAR EAST WING X = 56..82) ====================
  const gardenSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('GARDEN CENTER', 'LIVE TREES • MOSS • TWINE', '#1f5c34', '#a3e635'),
    emissive: 0x10301b,
  });
  addBox(9.2, 1.6, 0.45, 70, 7.4, 24, gardenSignMat, { perchable: true, label: 'Garden Center Sign' });

  // Live 3D Potted Trees (perchable leafy canopies!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.8 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.8 });
  const treeCoords: Array<[number, number]> = [
    [64, -26],
    [76, -24],
    [64, -8],
    [76, -6],
    [64, 10],
    [76, 12],
    [75, 28],
  ];
  treeCoords.forEach(([tx, tz], idx) => {
    addBox(1.5, 1.1, 1.5, tx, 0.55, tz, crateMat, { perchable: true, label: 'Tree Planter' });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.4, 8), trunkMat);
    trunk.position.set(tx, 2.7, tz);
    group.add(trunk);
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), idx % 2 === 0 ? leafMatA : leafMatB);
    canopy.position.set(tx, 5.2, tz);
    canopy.castShadow = true;
    group.add(canopy);
    colliders.push({
      minX: tx - 1.6,
      maxX: tx + 1.6,
      minY: 4.0,
      maxY: 6.8,
      minZ: tz - 1.6,
      maxZ: tz + 1.6,
      perchable: true,
      label: 'Greenhouse Tree Canopy',
    });
  });
  // Greenhouse Nursery Tables
  for (const nz of [-32, -16, 2, 20]) {
    addBox(3.4, 1.0, 5.4, 70, 0.5, nz, crateMat, { perchable: true, label: 'Nursery Table' });
  }

  // ==================== GRAND CHECKOUT BANK (8 LANES) ====================
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.8 });
  const laneBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e5a85, roughness: 0.5 });
  for (let c = 0; c < 8; c++) {
    const cx = -35 + c * 10;
    addBox(1.8, 1.05, 4.8, cx, 0.525, 32, laneBodyMat, { perchable: true, label: `Checkout ${c + 1}` });
    addBox(1.1, 0.08, 3.4, cx, 1.08, 32.2, beltMat, { collide: false });
    addBox(0.12, 2.6, 0.12, cx - 0.55, 2.3, 30.2, lightMetal, { collide: false });
    const laneLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.58, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xffd265, emissive: 0x5c4208 })
    );
    laneLamp.position.set(cx - 0.55, 3.7, 30.2);
    group.add(laneLamp);
    colliders.push({
      minX: cx - 0.9,
      maxX: cx - 0.2,
      minY: 3.4,
      maxY: 4.0,
      minZ: 29.85,
      maxZ: 30.55,
      perchable: true,
      label: `Lane ${c + 1} Lamp`,
    });
  }

  // ==================== DYNAMIC 3D "WANTED: CROISSANT BANDIT" POSTERS ====================
  const posterMat = new THREE.MeshStandardMaterial({ map: textures.wantedPoster, roughness: 0.65 });
  const pillarSpots: Array<[number, number]> = [
    [-16, 38],
    [16, 38],
    [-46, 22],
    [46, 22],
    [-46, -18],
    [54, -2],
  ];
  for (const [px, pz] of pillarSpots) {
    addBox(0.95, 11.2, 0.95, px, 5.6, pz, wallMat, { label: 'Store Pillar' });
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.45), posterMat);
    poster.position.set(px, 2.5, pz + 0.5);
    poster.visible = false;
    group.add(poster);
    wantedPosterMeshes.push(poster);
  }

  // ==================== RISING WARM UPDRAFT THERMALS ====================
  updrafts.push(
    { name: 'Bakery Oven Thermal', x: -68, z: -34, radius: 4.5, minY: 0.5, maxY: 13.8, liftStrength: 10.5 },
    { name: 'Rotisserie Warm Updraft', x: -56, z: -24, radius: 4.2, minY: 0.5, maxY: 13.5, liftStrength: 9.8 },
    { name: 'Center HVAC Exhaust Updraft', x: 0, z: -4, radius: 4.8, minY: 0.5, maxY: 14.0, liftStrength: 10.2 },
    { name: 'Garden Greenhouse Sunbeam', x: 70, z: 0, radius: 4.6, minY: 0.5, maxY: 14.2, liftStrength: 9.6 }
  );

  // Visible swirling rising golden thermal rings!
  const thermalRings: Array<{ mesh: THREE.Mesh; u: UpdraftThermal; phase: number }> = [];
  for (const u of updrafts) {
    for (let r = 0; r < 4; r++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(u.radius * 0.52, 0.06, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.32 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(u.x, u.minY + (r / 4) * (u.maxY - u.minY), u.z);
      group.add(ring);
      thermalRings.push({ mesh: ring, u, phase: r / 4 });
    }
  }

  // ==================== RIDE-ON FLOOR ZAMBONI (MOVING PERCH!) ====================
  const zamboniGroup = new THREE.Group();
  const zamYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });
  const zamDark = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.6 });
  const zamBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 3.0), zamYellow);
  zamBody.position.y = 0.72;
  zamBody.castShadow = true;
  zamboniGroup.add(zamBody);
  const zamCab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 1.5), zamDark);
  zamCab.position.set(0, 1.48, -0.35);
  zamboniGroup.add(zamCab);
  const zamBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffa726 }));
  zamBeacon.position.set(0, 1.95, -0.35);
  zamboniGroup.add(zamBeacon);
  const zamBrush = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.22, 14),
    new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.8 })
  );
  zamBrush.position.set(0, 0.14, 1.15);
  zamboniGroup.add(zamBrush);

  const zamboniRoute: Array<[number, number]> = [
    [-42, -4],
    [34, -4],
    [34, 26],
    [-42, 26],
  ];
  let zamboniWp = 1;
  const zamboniPos = new THREE.Vector3(-42, 0, -4);
  zamboniGroup.position.copy(zamboniPos);
  group.add(zamboniGroup);

  const zamboniAabb: AABB = {
    minX: zamboniPos.x - 1.15,
    maxX: zamboniPos.x + 1.15,
    minY: 0,
    maxY: 1.85,
    minZ: zamboniPos.z - 1.55,
    maxZ: zamboniPos.z + 1.55,
    perchable: true,
    label: 'Floor Zamboni',
  };
  colliders.push(zamboniAabb);

  const zamboni: ZamboniState = {
    mesh: zamboniGroup,
    position: zamboniPos,
    yaw: Math.PI / 2,
    delta: new THREE.Vector3(),
    aabb: zamboniAabb,
  };

  // ==================== WINTER PARKING LOT PROPS (Z = 44..82) ====================
  const driftMat = new THREE.MeshStandardMaterial({ color: 0xe6f1fa, roughness: 0.9 });
  addBox(36, 1.6, 4.2, -46, 0.8, 78, driftMat, { perchable: true, label: 'Snowbank' });
  addBox(36, 1.6, 4.2, 46, 0.8, 78, driftMat, { perchable: true, label: 'Snowbank' });
  colliders.push(
    { minX: -94, maxX: -90, minY: 0, maxY: 18, minZ: 42, maxZ: 84 },
    { minX: 90, maxX: 94, minY: 0, maxY: 18, minZ: 42, maxZ: 84 },
    { minX: -94, maxX: 94, minY: 0, maxY: 18, minZ: 81.5, maxZ: 84 }
  );

  // Two Shopping Cart Corrals outside
  for (const cx of [-18, 22]) {
    addBox(4.4, 0.18, 6.4, cx, 2.35, 58, darkMetal, { perchable: true, label: 'Cart Corral Roof' });
    for (const [ox, oz] of [
      [-2.0, -3.0],
      [2.0, -3.0],
      [-2.0, 3.0],
      [2.0, 3.0],
    ]) {
      addBox(0.14, 2.35, 0.14, cx + ox, 1.175, 58 + oz, lightMetal, { collide: false });
    }
  }

  // Towering Outdoor MEGA SUPERCENTER Pylon Sign
  addBox(0.9, 10.5, 0.9, -32, 5.25, 68, darkMetal, { label: 'Sign Pole' });
  const pylonSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('MEGA SUPERCENTER', 'GROCERY • BAKERY • GARDEN', '#163f6b', '#ffcf5c'),
    emissive: 0x202634,
  });
  addBox(10.5, 2.8, 0.8, -32, 10.8, 68, pylonSignMat, { perchable: true, label: 'Outdoor Supercenter Sign' });

  // Snow-dusted parked cars
  const carColors = [0x3d5a80, 0x8d3b3b, 0x4a5560, 0x3b6e5c, 0x7a5c3a, 0x2b4162];
  const carPos: Array<[number, number]> = [
    [-48, 56],
    [-58, 66],
    [-36, 60],
    [36, 58],
    [48, 66],
    [60, 58],
  ];
  carPos.forEach(([cx, cz], idx) => {
    const cMat = new THREE.MeshStandardMaterial({ color: carColors[idx % carColors.length], roughness: 0.45 });
    addBox(2.2, 0.9, 4.4, cx, 0.55, cz, cMat, { perchable: true, label: 'Snowy Car' });
    addBox(1.85, 0.7, 2.2, cx, 1.32, cz - 0.1, cMat, { perchable: true, label: 'Car Roof' });
    addBox(1.75, 0.16, 2.0, cx, 1.72, cz - 0.1, driftMat, { collide: false });
  });

  // ==================== BLOWING WINTER SNOW PARTICLES ====================
  const snowCount = 1000;
  const snowGeo = new THREE.BufferGeometry();
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 180;
    snowPositions[i * 3 + 1] = Math.random() * 17;
    snowPositions[i * 3 + 2] = 44.5 + Math.random() * 38;
    snowSpeeds[i] = 1.8 + Math.random() * 2.4;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.88 })
  );
  group.add(snowPoints);

  // ==================== THERMAL ZONES ====================
  thermalZones.push(
    { name: 'Warm Bakery & Hearth', minX: -84, maxX: -46, minY: 0, maxY: 16, minZ: -42, maxZ: -14, warmthDelta: 5.8 },
    { name: 'West HVAC Rafter Highway', minX: -62, maxX: -54, minY: 10, maxY: 16, minZ: -60, maxZ: 40, warmthDelta: 4.5 },
    { name: 'Center HVAC Highway', minX: -5, maxX: 5, minY: 10, maxY: 16, minZ: -60, maxZ: 40, warmthDelta: 4.0 },
    { name: 'East HVAC Highway', minX: 48, maxX: 56, minY: 10, maxY: 16, minZ: -60, maxZ: 40, warmthDelta: 4.0 },
    { name: 'Frozen Tundra & Dairy', minX: 36, maxX: 54, minY: 0, maxY: 5.5, minZ: 0, maxZ: 26, warmthDelta: -2.0 },
    { name: 'Garden Center Draft', minX: 56, maxX: 84, minY: 0, maxY: 4.5, minZ: 34, maxZ: 44, warmthDelta: -1.6 },
    { name: 'Main Entrance Draft', minX: -12, maxX: 12, minY: 0, maxY: 5.2, minZ: 38, maxZ: 44, warmthDelta: -1.3 }
  );

  // ==================== 10 ELEVATED SHELTER / NEST SITES ACROSS ALL BIOMES ====================
  const nestSites: NestSiteData[] = [
    { id: 'bakery-sign', name: 'Bakery Sign Alcove', x: -62, y: 7.62, z: -20, baseWarmth: 6.0, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'hvac-west', name: 'West HVAC Duct Ledge', x: -58, y: 12.4, z: 0, baseWarmth: 5.8, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'produce-pergola', name: 'Produce Pergola Corner', x: -63, y: 5.4, z: -1, baseWarmth: 2.2, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'electronics-sign', name: 'Electronics Sign Perch', x: -66, y: 8.42, z: 28, baseWarmth: 3.0, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'aisle2-sign', name: 'Aisle 2 Hanging Sign', x: -20, y: 7.82, z: -4, baseWarmth: 2.5, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'aisle4-sign', name: 'Aisle 4 Hanging Sign', x: 4, y: 7.82, z: -4, baseWarmth: 2.5, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'pet-sign', name: 'Pet Aisle Birdseed Perch', x: 42, y: 7.92, z: -19, baseWarmth: 3.2, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'garden-canopy', name: 'Greenhouse Tree Canopy', x: 64, y: 6.82, z: -8, baseWarmth: 3.0, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'backroom-rack', name: 'Backroom High Pallet Rack', x: 14, y: 8.22, z: -55, baseWarmth: 3.8, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
    { id: 'mega-banner', name: 'Grand Mega Banner Ledge', x: 0, y: 10.88, z: 35, baseWarmth: 2.8, materials: 0, shinies: 0, tier: 0, foodStash: [], compromised: false },
  ];

  scene.add(group);

  const world: StoreWorld = {
    group,
    textures,
    colliders,
    thermalZones,
    updrafts,
    nestSites,
    tvConsolePos,
    tvBlastTimer: 0,
    zamboni,
    doorOpenAmount: 0,
    doorHoldTimer: 0,
    snowPoints,

    triggerTvBlast() {
      world.tvBlastTimer = 9.0;
    },

    isDoorPassable(x: number, y: number): boolean {
      // Main sliding doors
      if (Math.abs(x) < 3.4 && y < 3.85 && world.doorOpenAmount > 0.42) return true;
      // Garden Center sliding doors
      if (Math.abs(x - 62) < 2.8 && y < 3.85 && world.doorOpenAmount > 0.42) return true;
      // Secret always-ajar warm exhaust louver vent at X = -22, Y = 4.45..6.15!
      if (x > -23.5 && x < -20.5 && y > 4.45 && y < 6.15) return true;
      return false;
    },

    getUpdraftLift(pos: THREE.Vector3): UpdraftThermal | null {
      for (const u of updrafts) {
        if (pos.y >= u.minY && pos.y <= u.maxY) {
          const d = Math.hypot(pos.x - u.x, pos.z - u.z);
          if (d <= u.radius) return u;
        }
      }
      return null;
    },

    update(dt: number, timeOfDay: number, doorRequested: boolean, wantedLevel: number) {
      // 1. Sliding glass doors (both Main & Garden Center)
      if (doorRequested) {
        world.doorHoldTimer = Math.max(world.doorHoldTimer, 2.4);
      } else {
        world.doorHoldTimer = Math.max(0, world.doorHoldTimer - dt);
      }
      const targetOpen = world.doorHoldTimer > 0 ? 1 : 0;
      const spd = targetOpen > world.doorOpenAmount ? 2.4 : 1.3;
      world.doorOpenAmount += Math.sign(targetOpen - world.doorOpenAmount) * Math.min(Math.abs(targetOpen - world.doorOpenAmount), spd * dt);
      for (const pair of [mainDoorPair, gardenDoorPair]) {
        pair.left.position.x = pair.centerX - pair.halfW / 2 - world.doorOpenAmount * (pair.halfW - 0.3);
        pair.right.position.x = pair.centerX + pair.halfW / 2 + world.doorOpenAmount * (pair.halfW - 0.3);
      }

      // 2. Animate swirling golden thermal updraft rings
      for (const tr of thermalRings) {
        tr.phase = (tr.phase + dt * 0.42) % 1;
        tr.mesh.position.y = tr.u.minY + tr.phase * (tr.u.maxY - tr.u.minY);
        const s = 0.72 + Math.sin(tr.phase * Math.PI) * 0.45;
        tr.mesh.scale.set(s, s, 1);
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(tr.phase * Math.PI) * 0.38;
      }

      // 3. Drive the Ride-On Floor Zamboni around the wide Action Alley boulevard!
      const isNight = timeOfDay >= 20.5 || timeOfDay < 6.5;
      const zamSpeed = isNight ? 5.2 : 3.4;
      const targetPt = zamboniRoute[zamboniWp];
      const zdx = targetPt[0] - zamboni.position.x;
      const zdz = targetPt[1] - zamboni.position.z;
      const zdist = Math.hypot(zdx, zdz);
      zamboni.delta.set(0, 0, 0);
      if (zdist < 0.8) {
        zamboniWp = (zamboniWp + 1) % zamboniRoute.length;
      } else {
        const mx = (zdx / zdist) * zamSpeed * dt;
        const mz = (zdz / zdist) * zamSpeed * dt;
        zamboni.position.x += mx;
        zamboni.position.z += mz;
        zamboni.delta.set(mx, 0, mz);
        zamboni.yaw = Math.atan2(zdx, zdz);
      }
      zamboni.mesh.position.copy(zamboni.position);
      zamboni.mesh.rotation.y = zamboni.yaw;
      zamBrush.rotation.y += dt * 12;
      zamBeacon.visible = Math.floor(performance.now() / 280) % 2 === 0;
      zamboni.aabb.minX = zamboni.position.x - 1.2;
      zamboni.aabb.maxX = zamboni.position.x + 1.2;
      zamboni.aabb.minZ = zamboni.position.z - 1.55;
      zamboni.aabb.maxZ = zamboni.position.z + 1.55;

      // 4. Electronics TV Blast pulse effect
      if (world.tvBlastTimer > 0) {
        world.tvBlastTimer = Math.max(0, world.tvBlastTimer - dt);
        const pulse = 0.7 + Math.abs(Math.sin(world.tvBlastTimer * 16)) * 1.4;
        for (const tv of tvScreenMeshes) {
          (tv.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
        }
      } else {
        for (const tv of tvScreenMeshes) {
          (tv.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.65;
        }
      }

      // 5. Dynamic Wanted Posters appear as your Mischief Rep / Wanted Level climbs!
      const showCount = wantedLevel >= 3 ? wantedPosterMeshes.length : wantedLevel === 2 ? 4 : wantedLevel === 1 ? 2 : 0;
      for (let i = 0; i < wantedPosterMeshes.length; i++) {
        wantedPosterMeshes[i].visible = i < showCount;
      }

      // 6. Animate blizzard snow particles
      const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let sx = posAttr.getX(i) + dt * 3.1;
        let sy = posAttr.getY(i) - dt * snowSpeeds[i];
        let sz = posAttr.getZ(i) + Math.sin(i + sy) * dt * 0.65;
        if (sy < 0) {
          sy = 16.5;
          sx = (Math.random() - 0.5) * 180;
          sz = 44.5 + Math.random() * 38;
        }
        if (sx > 90) sx = -90;
        posAttr.setXYZ(i, sx, sy, sz);
      }
      posAttr.needsUpdate = true;

      // 7. Day / Night lighting
      let dayFactor = 1;
      if (timeOfDay >= 20 && timeOfDay < 22) dayFactor = 1 - (timeOfDay - 20) / 2;
      else if (timeOfDay >= 22 || timeOfDay < 6) dayFactor = 0.24;
      else if (timeOfDay >= 6 && timeOfDay < 8) dayFactor = 0.24 + ((timeOfDay - 6) / 2) * 0.76;

      hemiLight.intensity = 0.44 + dayFactor * 0.56;
      mainSun.intensity = 0.22 + dayFactor * 0.68;
      for (const entry of interiorLights) {
        entry.light.intensity = entry.base * (0.45 + dayFactor * 0.62);
      }
      const skyColor = new THREE.Color().setHSL(0.59, 0.34, 0.14 + dayFactor * 0.45);
      scene.background = skyColor;
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(skyColor);
      }
    },

    getZoneInfo(pos: THREE.Vector3) {
      if (pos.z > STORE_BOUNDS.doorZ) {
        return { name: 'Freezing Winter Parking Lot', warmthDelta: -7.5, tempC: -12, isOutside: true };
      }
      if (pos.z < STORE_BOUNDS.backroomZ) {
        return { name: 'Employees-Only Backroom Warehouse', warmthDelta: 1.5, tempC: 18, isOutside: false };
      }
      for (const tz of thermalZones) {
        if (
          pos.x >= tz.minX &&
          pos.x <= tz.maxX &&
          pos.y >= tz.minY &&
          pos.y <= tz.maxY &&
          pos.z >= tz.minZ &&
          pos.z <= tz.maxZ
        ) {
          let wd = tz.warmthDelta;
          let tempC = 20;
          if (tz.name.includes('Draft')) {
            wd = -0.9 - world.doorOpenAmount * 4.2;
            tempC = Math.round(15 - world.doorOpenAmount * 14);
          } else if (tz.warmthDelta > 3) {
            tempC = 27;
          } else if (tz.warmthDelta < 0) {
            tempC = -3;
          }
          return { name: tz.name, warmthDelta: wd, tempC, isOutside: false };
        }
      }
      if (pos.y > 10.0) return { name: 'Supercenter Rafter Highway', warmthDelta: 1.8, tempC: 23, isOutside: false };
      if (pos.x > 55) return { name: 'Garden Center Greenhouse', warmthDelta: 0.9, tempC: 16, isOutside: false };
      if (pos.x > 35 && pos.z < -4) return { name: 'Pet Aisle', warmthDelta: 1.5, tempC: 21, isOutside: false };
      if (pos.x < -46 && pos.z > 15) return { name: 'Electronics & 4K TV Wall', warmthDelta: 1.6, tempC: 22, isOutside: false };
      if (pos.x < -46 && pos.z > -15) return { name: 'Produce Market', warmthDelta: 1.2, tempC: 20, isOutside: false };
      if (pos.x > 18 && pos.z > 0 && pos.z < 28) return { name: 'Toys & Sporting Goods', warmthDelta: 1.4, tempC: 21, isOutside: false };
      if (pos.z < -32) return { name: 'Deli & Cheese Counter', warmthDelta: 1.9, tempC: 22, isOutside: false };
      if (pos.z > 27) return { name: 'Grand Checkout Bank', warmthDelta: 1.0, tempC: 19, isOutside: false };
      return { name: 'Supercenter Grocery Aisles', warmthDelta: 1.4, tempC: 21, isOutside: false };
    },
  };

  return world;
}
