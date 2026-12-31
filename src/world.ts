import * as THREE from 'three';
import { AABB, NestSiteData, ThermalZone } from './types';
import { createStoreTextures, StoreTextures } from './textures';

export const STORE_BOUNDS = {
  minX: -38,
  maxX: 38,
  minZ: -30,
  doorZ: 24,
  outsideMaxZ: 52,
  ceilingY: 12.2,
};

export interface StoreWorld {
  group: THREE.Group;
  textures: StoreTextures;
  colliders: AABB[];
  thermalZones: ThermalZone[];
  nestSites: NestSiteData[];
  doorOpenAmount: number;
  doorHoldTimer: number;
  snowPoints: THREE.Points;
  update: (dt: number, timeOfDay: number, doorRequested: boolean) => void;
  getZoneInfo: (pos: THREE.Vector3) => { name: string; warmthDelta: number; tempC: number; isOutside: boolean };
  isDoorPassable: (x: number, y: number) => boolean;
}

export function createStoreWorld(scene: THREE.Scene): StoreWorld {
  const group = new THREE.Group();
  const textures = createStoreTextures();
  const colliders: AABB[] = [];
  const thermalZones: ThermalZone[] = [];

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
  const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x8d8274, 0.95);
  scene.add(hemiLight);

  const mainSun = new THREE.DirectionalLight(0xfff3de, 0.85);
  mainSun.position.set(16, 26, 18);
  mainSun.castShadow = true;
  mainSun.shadow.mapSize.set(2048, 2048);
  mainSun.shadow.camera.left = -45;
  mainSun.shadow.camera.right = 45;
  mainSun.shadow.camera.top = 45;
  mainSun.shadow.camera.bottom = -45;
  mainSun.shadow.camera.near = 2;
  mainSun.shadow.camera.far = 90;
  mainSun.shadow.bias = -0.0005;
  scene.add(mainSun);

  const interiorWarmLights: THREE.PointLight[] = [];
  const lightPositions: Array<[number, number, number, number, number]> = [
    [-26, 8.2, -18, 0xffb35c, 2.2], // Bakery warm glow
    [-26, 8.2, 4, 0xfff0d4, 1.5], // Produce
    [-6, 9.2, -8, 0xfff4e0, 1.7], // Center aisles
    [10, 9.2, -8, 0xfff4e0, 1.7], // Center aisles east
    [0, 9.2, 14, 0xfff4e0, 1.6], // Checkouts
    [28, 7.2, -4, 0x9ce6ff, 1.5], // Frozen cyan chill
    [26, 8.2, -24, 0xffe8c4, 1.5], // Floral/Home
  ];
  for (const [lx, ly, lz, color, intensity] of lightPositions) {
    const pl = new THREE.PointLight(color, intensity, 42, 1.4);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    interiorWarmLights.push(pl);
  }

  const winterLight = new THREE.PointLight(0x88c0ff, 1.6, 55, 1.2);
  winterLight.position.set(0, 11, 38);
  scene.add(winterLight);

  // ==================== FLOOR & EXTERIOR GROUND ====================
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.floorTile,
    roughness: 0.35,
    metalness: 0.05,
  });
  const storeFloor = new THREE.Mesh(new THREE.PlaneGeometry(76, 54), floorMat);
  storeFloor.rotation.x = -Math.PI / 2;
  storeFloor.position.set(0, 0, -3);
  storeFloor.receiveShadow = true;
  group.add(storeFloor);

  // Snowy exterior parking lot
  const snowMat = new THREE.MeshStandardMaterial({
    map: textures.snowGround,
    roughness: 0.85,
    metalness: 0.02,
  });
  const outsideFloor = new THREE.Mesh(new THREE.PlaneGeometry(110, 44), snowMat);
  outsideFloor.rotation.x = -Math.PI / 2;
  outsideFloor.position.set(0, -0.02, 46);
  outsideFloor.receiveShadow = true;
  group.add(outsideFloor);

  // Entrance doormat
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.04, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.95 })
  );
  matMesh.position.set(0, 0.02, 22.3);
  group.add(matMesh);

  // ==================== SHELL WALLS & CEILING ====================
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xefe7da, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2f5d50, roughness: 0.6 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.45, metalness: 0.55 });
  const lightMetal = new THREE.MeshStandardMaterial({ color: 0xb6c0cb, roughness: 0.35, metalness: 0.65 });

  // Back wall (North, Z = -30)
  addBox(76.8, 12.6, 0.8, 0, 6.3, -30.4, wallMat, { label: 'North Wall' });
  // West wall (X = -38)
  addBox(0.8, 12.6, 55, -38.4, 6.3, -3, wallMat, { label: 'West Wall' });
  // East wall (X = +38)
  addBox(0.8, 12.6, 55, 38.4, 6.3, -3, wallMat, { label: 'East Wall' });
  // Decorative green stripe along walls
  addBox(76, 1.1, 0.1, 0, 9.6, -29.95, trimMat, { collide: false });
  addBox(0.1, 1.1, 54, -37.95, 9.6, -3, trimMat, { collide: false });
  addBox(0.1, 1.1, 54, 37.95, 9.6, -3, trimMat, { collide: false });

  // Ceiling roof
  const ceilMat = new THREE.MeshStandardMaterial({
    map: textures.ceilingPanel,
    roughness: 0.85,
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(76.8, 55), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 12.3, -3);
  group.add(ceiling);

  // ==================== SOUTH GLASS STOREFRONT & SLIDING DOORS (Z = 24) ====================
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8f0ff,
    transparent: true,
    opacity: 0.32,
    roughness: 0.08,
    metalness: 0.1,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2c343d, roughness: 0.4, metalness: 0.65 });

  // Left glass wall segments (with a secret high louver vent opening at X = -14, Y = 4.2..5.8!)
  // Far left: X = -38..-15.4
  addBox(22.6, 12.4, 0.45, -26.7, 6.2, 24, glassMat, { label: 'Storefront Glass' });
  // Under the vent: X = -15.4..-12.6, Y = 0..4.2
  addBox(2.8, 4.2, 0.45, -14, 2.1, 24, glassMat, { label: 'Storefront Glass' });
  // Above the vent: X = -15.4..-12.6, Y = 5.8..12.4
  addBox(2.8, 6.6, 0.45, -14, 9.1, 24, glassMat, { label: 'Storefront Glass' });
  // Glowing golden frame around the secret vent opening so observant birds spot it!
  const ventFrameMat = new THREE.MeshStandardMaterial({
    color: 0xe6a742,
    emissive: 0x5c3a0a,
    roughness: 0.4,
    metalness: 0.5,
  });
  addBox(3.0, 0.18, 0.65, -14, 4.2, 24, ventFrameMat, { perchable: true, label: 'Air Vent Sill' });
  addBox(3.0, 0.18, 0.65, -14, 5.8, 24, ventFrameMat, { collide: false });
  addBox(0.18, 1.6, 0.65, -15.4, 5.0, 24, ventFrameMat, { collide: false });
  addBox(0.18, 1.6, 0.65, -12.6, 5.0, 24, ventFrameMat, { collide: false });

  // Mid-left glass: X = -12.6..-3.2
  addBox(9.4, 12.4, 0.45, -7.9, 6.2, 24, glassMat, { label: 'Storefront Glass' });
  // Right glass wall: X = +3.2..+38
  addBox(34.8, 12.4, 0.45, 20.6, 6.2, 24, glassMat, { label: 'Storefront Glass' });
  // Header above sliding doors: X = -3.2..+3.2, Y = 3.8..12.4
  addBox(6.4, 8.6, 0.45, 0, 8.1, 24, glassMat, { label: 'Door Transom' });
  // Steel horizontal & vertical mullions
  addBox(76, 0.35, 0.6, 0, 3.85, 24, frameMat, { perchable: true, label: 'Storefront Ledge' });
  for (let mx = -36; mx <= 36; mx += 6) {
    if (Math.abs(mx) < 3.1 || Math.abs(mx + 14) < 1.8) continue;
    addBox(0.22, 12.4, 0.55, mx, 6.2, 24, frameMat, { collide: false });
  }

  // Animated Sliding Glass Doors (Left & Right leaves)
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xb7e4ff,
    transparent: true,
    opacity: 0.45,
    roughness: 0.1,
    metalness: 0.15,
  });
  const doorLeft = new THREE.Group();
  const doorRight = new THREE.Group();
  const makeDoorPanel = (target: THREE.Group) => {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(3.15, 3.7, 0.14), doorGlassMat);
    pane.position.y = 1.85;
    target.add(pane);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.2), frameMat);
    topBar.position.y = 3.65;
    target.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.2), frameMat);
    botBar.position.y = 0.11;
    target.add(botBar);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(3.16, 0.14, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xe6a742 })
    );
    stripe.position.y = 1.5;
    target.add(stripe);
  };
  makeDoorPanel(doorLeft);
  makeDoorPanel(doorRight);
  doorLeft.position.set(-1.6, 0, 24);
  doorRight.position.set(1.6, 0, 24);
  group.add(doorLeft, doorRight);

  // Overhead "MEGA MART" interior banner beam at Z = 18.5
  const megaSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('MEGA MART', 'OPEN 24 HOURS • WARM INSIDE', '#1f4e43', '#f4c150'),
    emissive: 0x222014,
    roughness: 0.4,
  });
  addBox(12, 2.2, 0.45, 0, 7.55, 18.5, megaSignMat, { perchable: true, label: 'Mega Mart Banner' });

  // ==================== UPPER RAFTERS, TRUSSES & HVAC DUCTS ====================
  // Longitudinal steel trusses (perchable high sanctuary!)
  const rafterZs = [-22, -10, 2, 14];
  for (const rz of rafterZs) {
    addBox(74, 0.42, 0.48, 0, 8.6, rz, darkMetal, { perchable: true, label: 'Ceiling Rafter' });
    // Vertical hangers to roof
    for (let hx = -30; hx <= 30; hx += 15) {
      addBox(0.16, 3.5, 0.16, hx, 10.5, rz, darkMetal, { collide: false });
    }
    // Pendant lights hanging along trusses
    for (let lx = -28; lx <= 28; lx += 14) {
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.72, 0.42, 12),
        new THREE.MeshStandardMaterial({ color: 0x2c343d, roughness: 0.5 })
      );
      shade.position.set(lx, 8.1, rz);
      group.add(shade);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff5d6 })
      );
      bulb.position.set(lx, 7.85, rz);
      group.add(bulb);
    }
  }

  // Warm Silver HVAC Air Ducts running North-South (cozy warm high perches!)
  for (const dx of [-26, 22]) {
    addBox(1.5, 1.0, 48, dx, 9.0, -3, lightMetal, { perchable: true, label: 'Warm HVAC Duct' });
    // Warm air grates along bottom
    for (let gz = -20; gz <= 16; gz += 9) {
      addBox(1.1, 0.08, 1.6, dx, 8.48, gz, darkMetal, { collide: false });
    }
  }

  // ==================== CENTER GROCERY AISLES (4 DOUBLE-SIDED ROWS) ====================
  const aisleXs = [-12, -3, 6, 15];
  const aisleTitles = [
    ['AISLE 1', 'CEREAL & OATS', '#265c4b', '#f2c14e'],
    ['AISLE 2', 'BAKERY & PASTA', '#9c3d28', '#f6d17a'],
    ['AISLE 3', 'SNACKS & NUTS', '#274c77', '#ffd166'],
    ['AISLE 4', 'PAPER & HOME', '#5c3c6b', '#f4a261'],
  ];

  const shelfTopMat = new THREE.MeshStandardMaterial({ color: 0xd9d3c7, roughness: 0.7 });
  const shelfSideMatA = new THREE.MeshStandardMaterial({ map: textures.shelfProducts, roughness: 0.65 });
  const shelfSideMatB = new THREE.MeshStandardMaterial({ map: textures.shelfSnacks, roughness: 0.65 });
  const shelfEndMat = new THREE.MeshStandardMaterial({ color: 0xc24933, roughness: 0.6 });

  aisleXs.forEach((ax, i) => {
    const sideMat = i % 2 === 0 ? shelfSideMatA : shelfSideMatB;
    const mats = [sideMat, sideMat, shelfTopMat, shelfTopMat, shelfEndMat, shelfEndMat];
    // North half of aisle (Z = -17..-6.5)
    addBox(2.2, 4.2, 10.4, ax, 2.1, -11.7, mats, {
      perchable: true,
      label: `Aisle ${i + 1} Top Shelf`,
      castShadow: true,
    });
    // South half of aisle (Z = -1.5..+9.0)
    addBox(2.2, 4.2, 10.4, ax, 2.1, 3.8, mats, {
      perchable: true,
      label: `Aisle ${i + 1} Top Shelf`,
      castShadow: true,
    });

    // Illuminated Hanging Aisle Sign centered over the cross-walkway (Z = -4)
    const [t, sub, bg, acc] = aisleTitles[i];
    const signTex = textures.makeSignTexture(t, sub, bg, acc);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0x302615,
      roughness: 0.35,
    });
    const signTop = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.5 });
    const signBoxMats = [signTop, signTop, signTop, signTop, signMat, signMat];
    addBox(3.6, 1.05, 0.34, ax, 6.0, -4, signBoxMats, {
      perchable: true,
      label: `${t} Hanging Sign`,
    });
    // Suspension cables up to ceiling
    addBox(0.05, 5.8, 0.05, ax - 1.4, 9.4, -4, darkMetal, { collide: false });
    addBox(0.05, 5.8, 0.05, ax + 1.4, 9.4, -4, darkMetal, { collide: false });
  });

  // ==================== WARM BAKERY & ROTISSERIE (NORTHWEST) ====================
  const brickMat = new THREE.MeshStandardMaterial({ map: textures.bakeryBrick, roughness: 0.85 });
  // Brick accent backing
  addBox(18, 7.5, 0.5, -28, 3.75, -29.6, brickMat, { collide: false });
  // Glowing brick oven block
  addBox(6.4, 3.6, 2.6, -32.5, 1.8, -27.8, brickMat, { perchable: true, label: 'Warm Oven Top' });
  const ovenGlow = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.2, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xff8c2b })
  );
  ovenGlow.position.set(-32.5, 1.7, -26.45);
  group.add(ovenGlow);

  // Bakery counter & pastry display cases
  const woodCounterMat = new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.65 });
  const pastryCaseGlass = new THREE.MeshPhysicalMaterial({
    color: 0xfff5e4,
    transparent: true,
    opacity: 0.38,
    roughness: 0.1,
  });
  addBox(12.5, 1.25, 2.2, -26, 0.625, -21.5, woodCounterMat, { perchable: true, label: 'Bakery Counter' });
  addBox(11.6, 1.0, 1.7, -26, 1.75, -21.5, pastryCaseGlass, { perchable: true, label: 'Pastry Case Top' });
  // Golden bread loaves inside the case
  const breadMat = new THREE.MeshStandardMaterial({ color: 0xd8933b, roughness: 0.7 });
  for (let bx = -30.5; bx <= -21.5; bx += 1.6) {
    const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.5, 6, 10), breadMat);
    loaf.rotation.z = Math.PI / 2;
    loaf.position.set(bx, 1.45, -21.5);
    group.add(loaf);
  }
  // Bakery Hanging Sign (perchable + Nest Site!)
  const bakerySignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('FRESH BAKERY', 'WARM CROISSANTS & BREAD', '#8c3b1e', '#ffd073'),
    emissive: 0x3b220d,
    roughness: 0.35,
  });
  addBox(6.6, 1.4, 0.45, -24, 5.75, -14, bakerySignMat, {
    perchable: true,
    label: 'Bakery Sign',
  });
  addBox(0.06, 6.0, 0.06, -26.8, 9.4, -14, darkMetal, { collide: false });
  addBox(0.06, 6.0, 0.06, -21.2, 9.4, -14, darkMetal, { collide: false });

  // ==================== PRODUCE MARKET (WEST) ====================
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.8 });
  const produceSpots: Array<[number, number, number]> = [
    [-29, -3, 0xd93829], // apples
    [-23, -3, 0xf28c28], // oranges
    [-29, 4.5, 0x5aa444], // greens
    [-23, 4.5, 0x7b3fa0], // grapes
    [-29, 11.5, 0xf4cf3b], // bananas
    [-23, 11.5, 0xd6456b], // berries
  ];
  for (const [px, pz, fruitColor] of produceSpots) {
    addBox(3.4, 1.1, 3.0, px, 0.55, pz, crateMat, { perchable: true, label: 'Produce Bin', castShadow: true });
    // Fruit mound
    const fMat = new THREE.MeshStandardMaterial({ color: fruitColor, roughness: 0.45 });
    for (let k = 0; k < 10; k++) {
      const fx = px - 1.1 + (k % 5) * 0.55;
      const fz = pz - 0.55 + Math.floor(k / 5) * 1.1;
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), fMat);
      fruit.position.set(fx, 1.22 + (k % 2) * 0.08, fz);
      group.add(fruit);
    }
  }
  // Wooden Produce Pergola overhead (cozy mid-height perch!)
  const pergolaWood = new THREE.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.78 });
  for (const post of [
    [-33, -6],
    [-19, -6],
    [-33, 14],
    [-19, 14],
  ]) {
    addBox(0.38, 4.8, 0.38, post[0], 2.4, post[1], pergolaWood, { label: 'Pergola Post' });
  }
  addBox(14.6, 0.32, 0.45, -26, 4.8, -6, pergolaWood, { perchable: true, label: 'Produce Pergola' });
  addBox(14.6, 0.32, 0.45, -26, 4.8, 14, pergolaWood, { perchable: true, label: 'Produce Pergola' });
  addBox(0.45, 0.32, 20.4, -33, 4.8, 4, pergolaWood, { perchable: true, label: 'Produce Pergola' });
  addBox(0.45, 0.32, 20.4, -19, 4.8, 4, pergolaWood, { perchable: true, label: 'Produce Pergola' });
  for (let bz = -2; bz <= 10; bz += 4) {
    addBox(14.2, 0.24, 0.28, -26, 4.82, bz, pergolaWood, { perchable: true, label: 'Pergola Beam' });
  }

  // ==================== DELI & CHEESE COUNTER (NORTH CENTER) ====================
  const deliMat = new THREE.MeshStandardMaterial({ map: textures.deliCheck, roughness: 0.7 });
  addBox(18, 1.3, 2.4, 2, 0.65, -25.8, deliMat, { perchable: true, label: 'Deli Counter' });
  addBox(17.4, 0.9, 1.7, 2, 1.75, -25.8, pastryCaseGlass, { perchable: true, label: 'Deli Display Top' });
  const deliSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('DELI & CHEESE', 'FRESH SLICED DAILY', '#8f2626', '#ffe08a'),
    emissive: 0x261010,
  });
  addBox(7.2, 1.3, 0.3, 2, 5.2, -29.6, deliSignMat, { perchable: true, label: 'Deli Sign' });

  // ==================== HOME, FLORAL & CRAFT CORNER (NORTHEAST) ====================
  addBox(3.8, 4.2, 2.2, 29, 2.1, -24.5, [shelfSideMatA, shelfSideMatA, shelfTopMat, shelfTopMat, crateMat, crateMat], {
    perchable: true,
    label: 'Floral High Shelf',
  });
  // Potted flower display tables
  const flowerColors = [0xe84a7f, 0xffc83d, 0x9b5de5, 0xf15bb5];
  for (let f = 0; f < 4; f++) {
    const fx = 21 + f * 3.8;
    addBox(2.4, 0.95, 2.2, fx, 0.475, -19.5, crateMat, { perchable: true, label: 'Floral Table' });
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.24, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0xb55d3c })
    );
    pot.position.set(fx, 1.15, -19.5);
    group.add(pot);
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: flowerColors[f], roughness: 0.5 })
    );
    bloom.position.set(fx, 1.62, -19.5);
    group.add(bloom);
  }

  // ==================== FROZEN FOODS & DAIRY WALL (EAST) ====================
  const freezerBodyMat = new THREE.MeshStandardMaterial({ color: 0xd9e6ef, roughness: 0.35, metalness: 0.2 });
  const freezerFrontMat = new THREE.MeshStandardMaterial({
    map: textures.freezerGlass,
    emissive: 0x1e4c66,
    roughness: 0.2,
  });
  // Wall of glass-door freezers along X = 35.5
  const freezerMats = [
    freezerBodyMat,
    freezerFrontMat, // -X faces into store
    freezerBodyMat,
    freezerBodyMat,
    freezerBodyMat,
    freezerBodyMat,
  ];
  addBox(2.8, 3.2, 26, 35.8, 1.6, -2, freezerMats, {
    perchable: true,
    label: 'Freezer Top',
    castShadow: true,
  });
  // Island frozen bunker
  addBox(3.0, 1.15, 16, 26.5, 0.575, -2, freezerBodyMat, { perchable: true, label: 'Frozen Bunker' });
  const iceSurface = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.08, 15.2),
    new THREE.MeshStandardMaterial({ color: 0xb5ecff, emissive: 0x164257, roughness: 0.2 })
  );
  iceSurface.position.set(26.5, 1.16, -2);
  group.add(iceSurface);
  const frozenSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('FROZEN & DAIRY', 'KEEP CHILLED -4°C', '#184e77', '#90e0ef'),
    emissive: 0x0c2c40,
  });
  addBox(0.3, 1.3, 8.0, 37.6, 5.4, -2, frozenSignMat, { perchable: true, label: 'Frozen Sign' });

  // ==================== CHECKOUT LANES (SOUTH CENTER) ====================
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.8 });
  const laneBodyMat = new THREE.MeshStandardMaterial({ color: 0x2b6e5d, roughness: 0.5 });
  for (let c = 0; c < 5; c++) {
    const cx = -14 + c * 7;
    addBox(1.6, 1.05, 4.4, cx, 0.525, 16.5, laneBodyMat, { perchable: true, label: `Checkout ${c + 1}` });
    addBox(1.0, 0.08, 3.2, cx, 1.08, 16.8, beltMat, { collide: false });
    // Lane number pole + light box (great low perch!)
    addBox(0.12, 2.5, 0.12, cx - 0.5, 2.25, 15.0, lightMetal, { collide: false });
    const laneLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.55, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xffd265, emissive: 0x5c4208 })
    );
    laneLight.position.set(cx - 0.5, 3.6, 15.0);
    group.add(laneLight);
    colliders.push({
      minX: cx - 0.85,
      maxX: cx - 0.15,
      minY: 3.3,
      maxY: 3.9,
      minZ: 14.65,
      maxZ: 15.35,
      perchable: true,
      label: `Lane ${c + 1} Lamp`,
    });
  }

  // ==================== WINTER PARKING LOT PROPS (Z = 24..52) ====================
  // Snowbanks framing the lot
  const driftMat = new THREE.MeshStandardMaterial({ color: 0xe6f1fa, roughness: 0.9 });
  addBox(18, 1.4, 3.5, -24, 0.7, 49, driftMat, { perchable: true, label: 'Snowbank' });
  addBox(18, 1.4, 3.5, 24, 0.7, 49, driftMat, { perchable: true, label: 'Snowbank' });
  // Invisible outer perimeter bounds so bird stays in playable exterior area
  colliders.push(
    { minX: -46, maxX: -44, minY: 0, maxY: 16, minZ: 23, maxZ: 54 },
    { minX: 44, maxX: 46, minY: 0, maxY: 16, minZ: 23, maxZ: 54 },
    { minX: -46, maxX: 46, minY: 0, maxY: 16, minZ: 51.5, maxZ: 54 }
  );

  // Shopping Cart Corral outside (perchable roof!)
  addBox(4.2, 0.18, 6.2, 11, 2.35, 34, darkMetal, { perchable: true, label: 'Cart Corral Roof' });
  for (const [px, pz] of [
    [9.1, 31.1],
    [12.9, 31.1],
    [9.1, 36.9],
    [12.9, 36.9],
  ]) {
    addBox(0.14, 2.35, 0.14, px, 1.175, pz, lightMetal, { collide: false });
  }

  // Outdoor Tall MEGA MART Pylon Sign (perchable lookout!)
  addBox(0.7, 7.5, 0.7, -14, 3.75, 40, darkMetal, { label: 'Sign Pole' });
  const pylonSignMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTexture('MEGA MART', 'GROCERIES • BAKERY', '#1a4239', '#ffcf5c'),
    emissive: 0x262010,
  });
  addBox(7.2, 2.1, 0.65, -14, 7.8, 40, pylonSignMat, { perchable: true, label: 'Outdoor Store Sign' });

  // Snow-dusted parked cars
  const carColors = [0x3d5a80, 0x8d3b3b, 0x4a5560, 0x3b6e5c];
  const carPos: Array<[number, number]> = [
    [-22, 34],
    [-28, 41],
    [22, 35],
    [28, 42],
  ];
  carPos.forEach(([cx, cz], idx) => {
    const cMat = new THREE.MeshStandardMaterial({ color: carColors[idx], roughness: 0.45 });
    addBox(2.2, 0.9, 4.4, cx, 0.55, cz, cMat, { perchable: true, label: 'Snowy Car' });
    addBox(1.85, 0.7, 2.2, cx, 1.32, cz - 0.1, cMat, { perchable: true, label: 'Car Roof' });
    // Snow cap on roof
    addBox(1.75, 0.16, 2.0, cx, 1.72, cz - 0.1, driftMat, { collide: false });
  });

  // Outdoor streetlamps
  for (const sx of [-18, 18]) {
    addBox(0.22, 8.2, 0.22, sx, 4.1, 31, darkMetal, { collide: false });
    const lampGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xbfe2ff })
    );
    lampGlow.position.set(sx, 8.3, 31);
    group.add(lampGlow);
  }

  // ==================== BLOWING WINTER SNOW PARTICLES ====================
  const snowCount = 650;
  const snowGeo = new THREE.BufferGeometry();
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 86;
    snowPositions[i * 3 + 1] = Math.random() * 14;
    snowPositions[i * 3 + 2] = 24.4 + Math.random() * 28;
    snowSpeeds[i] = 1.6 + Math.random() * 2.2;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.24,
      transparent: true,
      opacity: 0.88,
    })
  );
  group.add(snowPoints);

  // ==================== THERMAL ZONES ====================
  thermalZones.push(
    {
      name: 'Warm Bakery Ovens',
      minX: -38,
      maxX: -16,
      minY: 0,
      maxY: 12,
      minZ: -30,
      maxZ: -11,
      warmthDelta: 5.5,
    },
    {
      name: 'Warm HVAC Rafters',
      minX: -30,
      maxX: -22,
      minY: 7.5,
      maxY: 12,
      minZ: -28,
      maxZ: 20,
      warmthDelta: 4.2,
    },
    {
      name: 'East HVAC Rafters',
      minX: 18,
      maxX: 26,
      minY: 7.5,
      maxY: 12,
      minZ: -28,
      maxZ: 20,
      warmthDelta: 3.6,
    },
    {
      name: 'Frozen Foods Aisle',
      minX: 22,
      maxX: 38,
      minY: 0,
      maxY: 5.2,
      minZ: -18,
      maxZ: 14,
      warmthDelta: -1.8,
    },
    {
      name: 'Chilly Entrance Draft',
      minX: -8,
      maxX: 8,
      minY: 0,
      maxY: 5.0,
      minZ: 19,
      maxZ: 24,
      warmthDelta: -1.2,
    }
  );

  // ==================== 6 ELEVATED SHELTER / NEST SITES ====================
  const nestSites: NestSiteData[] = [
    {
      id: 'bakery-sign',
      name: 'Bakery Sign Alcove',
      x: -24,
      y: 6.46,
      z: -14,
      baseWarmth: 5.5,
      materials: 0,
      shinies: 0,
      tier: 0,
      foodStash: [],
      compromised: false,
    },
    {
      id: 'hvac-west',
      name: 'Warm HVAC Duct Ledge',
      x: -26,
      y: 9.52,
      z: 2,
      baseWarmth: 6.0,
      materials: 0,
      shinies: 0,
      tier: 0,
      foodStash: [],
      compromised: false,
    },
    {
      id: 'aisle2-sign',
      name: 'Aisle 2 Hanging Sign',
      x: -3,
      y: 6.54,
      z: -4,
      baseWarmth: 2.5,
      materials: 0,
      shinies: 0,
      tier: 0,
      foodStash: [],
      compromised: false,
    },
    {
      id: 'produce-pergola',
      name: 'Produce Pergola Corner',
      x: -26,
      y: 4.98,
      z: 6,
      baseWarmth: 2.0,
      materials: 0,
      shinies: 0,
      tier: 0,
      foodStash: [],
      compromised: false,
    },
    {
      id: 'mega-banner',
      name: 'Mega Mart Banner Ledge',
      x: 0,
      y: 8.66,
      z: 18.5,
      baseWarmth: 2.5,
      materials: 0,
      shinies: 0,
      tier: 0,
      foodStash: [],
      compromised: false,
    },
    {
      id: 'floral-nook',
      name: 'Floral High Shelf Nook',
      x: 29,
      y: 4.22,
      z: -24.5,
      baseWarmth: 3.0,
      materials: 0,
      shinies: 0,
      tier: 0,
      foodStash: [],
      compromised: false,
    },
  ];

  scene.add(group);

  const world: StoreWorld = {
    group,
    textures,
    colliders,
    thermalZones,
    nestSites,
    doorOpenAmount: 0,
    doorHoldTimer: 0,
    snowPoints,

    isDoorPassable(x: number, y: number): boolean {
      // Main automatic sliding doors
      if (Math.abs(x) < 2.85 && y < 3.55 && world.doorOpenAmount > 0.42) {
        return true;
      }
      // Secret ajar transom louver vent at X = -14, Y = 4.25..5.75
      if (x > -15.3 && x < -12.7 && y > 4.25 && y < 5.75) {
        return true;
      }
      return false;
    },

    update(dt: number, timeOfDay: number, doorRequested: boolean) {
      // Animate automatic sliding doors
      if (doorRequested) {
        world.doorHoldTimer = Math.max(world.doorHoldTimer, 2.2);
      } else {
        world.doorHoldTimer = Math.max(0, world.doorHoldTimer - dt);
      }
      const targetOpen = world.doorHoldTimer > 0 ? 1 : 0;
      const speed = targetOpen > world.doorOpenAmount ? 2.4 : 1.35;
      world.doorOpenAmount += Math.sign(targetOpen - world.doorOpenAmount) * Math.min(Math.abs(targetOpen - world.doorOpenAmount), speed * dt);
      doorLeft.position.x = -1.6 - world.doorOpenAmount * 2.85;
      doorRight.position.x = 1.6 + world.doorOpenAmount * 2.85;

      // Animate blowing blizzard snow outside
      const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let sx = posAttr.getX(i) + dt * 2.6;
        let sy = posAttr.getY(i) - dt * snowSpeeds[i];
        let sz = posAttr.getZ(i) + Math.sin(i + sy) * dt * 0.6;
        if (sy < 0) {
          sy = 13.5;
          sx = (Math.random() - 0.5) * 86;
          sz = 24.4 + Math.random() * 28;
        }
        if (sx > 43) sx = -43;
        posAttr.setXYZ(i, sx, sy, sz);
      }
      posAttr.needsUpdate = true;

      // Day/Night store lighting cycle
      // Open hours: 7.0..21.0 bright cozy; Night shift: 21.0..7.0 dim warm-blue
      let dayFactor = 1;
      if (timeOfDay >= 20 && timeOfDay < 22) {
        dayFactor = 1 - (timeOfDay - 20) / 2;
      } else if (timeOfDay >= 22 || timeOfDay < 6) {
        dayFactor = 0.22;
      } else if (timeOfDay >= 6 && timeOfDay < 8) {
        dayFactor = 0.22 + ((timeOfDay - 6) / 2) * 0.78;
      }

      hemiLight.intensity = 0.42 + dayFactor * 0.58;
      mainSun.intensity = 0.22 + dayFactor * 0.68;
      for (let i = 0; i < interiorWarmLights.length; i++) {
        const base = i === 0 ? 2.1 : 1.5;
        interiorWarmLights[i].intensity = base * (0.42 + dayFactor * 0.65);
      }
      const skyColor = new THREE.Color().setHSL(0.59, 0.34, 0.14 + dayFactor * 0.45);
      scene.background = skyColor;
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(skyColor);
      }
    },

    getZoneInfo(pos: THREE.Vector3) {
      if (pos.z > STORE_BOUNDS.doorZ) {
        return {
          name: 'Freezing Winter Parking Lot',
          warmthDelta: -7.5,
          tempC: -12,
          isOutside: true,
        };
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
          // Chilly entrance gets much colder when sliding doors are open!
          let wd = tz.warmthDelta;
          let tempC = 20;
          if (tz.name === 'Chilly Entrance Draft') {
            wd = -0.8 - world.doorOpenAmount * 4.0;
            tempC = Math.round(16 - world.doorOpenAmount * 14);
          } else if (tz.warmthDelta > 3) {
            tempC = 27;
          } else if (tz.warmthDelta < 0) {
            tempC = 4;
          }
          return { name: tz.name, warmthDelta: wd, tempC, isOutside: false };
        }
      }
      if (pos.y > 7.5) {
        return { name: 'High Store Rafters', warmthDelta: 1.6, tempC: 23, isOutside: false };
      }
      if (pos.x < -17 && pos.z > -10) {
        return { name: 'Produce Market', warmthDelta: 1.2, tempC: 20, isOutside: false };
      }
      if (pos.x > 17 && pos.z < -15) {
        return { name: 'Floral & Craft Corner', warmthDelta: 1.4, tempC: 21, isOutside: false };
      }
      if (pos.z < -20) {
        return { name: 'Deli & Cheese Counter', warmthDelta: 1.8, tempC: 22, isOutside: false };
      }
      if (pos.z > 12) {
        return { name: 'Checkout Lanes', warmthDelta: 1.0, tempC: 19, isOutside: false };
      }
      return { name: 'Mega Mart Aisles', warmthDelta: 1.4, tempC: 21, isOutside: false };
    },
  };

  return world;
}
