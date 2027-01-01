import * as THREE from 'three';
import { ITEM_SPECS, ItemKind } from './types';

export interface WorldItem {
  id: number;
  kind: ItemKind;
  position: THREE.Vector3;
  baseY: number;
  mesh: THREE.Group;
  collected: boolean;
  phase: number;
}

interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  pool: ItemKind[];
}

const SUPERCENTER_SPAWN_POINTS: SpawnPoint[] = [
  // Bakery & Hearth (warm croissants, baguettes, crumbs)
  { x: -70, y: 2.4, z: -28, pool: ['croissant', 'baguette'] },
  { x: -64, y: 2.4, z: -28, pool: ['croissant', 'crumbs'] },
  { x: -58, y: 2.4, z: -28, pool: ['baguette', 'croissant'] },
  { x: -64, y: 0.12, z: -22, pool: ['crumbs', 'pretzel'] },
  { x: -72, y: 4.1, z: -38.5, pool: ['croissant', 'twine'] },
  // Produce Market
  { x: -72, y: 1.4, z: -10, pool: ['berries', 'seeds'] },
  { x: -62, y: 1.4, z: -10, pool: ['berries'] },
  { x: -72, y: 1.4, z: -1, pool: ['seeds', 'berries'] },
  { x: -62, y: 1.4, z: -1, pool: ['berries', 'crumbs'] },
  { x: -72, y: 1.4, z: 8, pool: ['berries', 'twig'] },
  { x: -52, y: 1.4, z: 5, pool: ['berries', 'seeds'] },
  // Electronics & 4K TV Wall (shinies & foil!)
  { x: -75, y: 0.12, z: 22, pool: ['coin', 'foil_star'] },
  { x: -70, y: 0.12, z: 34, pool: ['foil_star', 'pretzel'] },
  { x: -60, y: 0.12, z: 26, pool: ['coin', 'crumbs'] },
  // Deli & Cheese Counter
  { x: -22, y: 2.38, z: -37.5, pool: ['cheese', 'pretzel'] },
  { x: -14, y: 2.38, z: -37.5, pool: ['cheese', 'baguette'] },
  { x: -6, y: 2.38, z: -37.5, pool: ['cheese', 'crumbs'] },
  { x: -14, y: 0.12, z: -33, pool: ['crumbs', 'cheese'] },
  // 6 Center Grocery & Toy Aisles (floor + high top-shelves!)
  { x: -38, y: 0.12, z: -18, pool: ['crumbs', 'seeds', 'pretzel'] },
  { x: -26, y: 0.12, z: -16, pool: ['pretzel', 'crumbs', 'tissue'] },
  { x: -14, y: 0.12, z: -18, pool: ['seeds', 'crumbs', 'coin'] },
  { x: -2, y: 0.12, z: -16, pool: ['tissue', 'cardboard', 'pretzel'] },
  { x: 10, y: 0.12, z: -18, pool: ['crumbs', 'tissue', 'cotton'] },
  { x: 22, y: 0.12, z: -16, pool: ['cardboard', 'twine', 'pretzel'] },
  { x: -26, y: 0.12, z: 12, pool: ['crumbs', 'pretzel', 'coin'] },
  { x: -14, y: 0.12, z: 10, pool: ['seeds', 'tissue', 'crumbs'] },
  { x: -2, y: 0.12, z: 12, pool: ['tissue', 'cotton', 'cardboard'] },
  { x: 10, y: 0.12, z: 10, pool: ['pretzel', 'coin', 'crumbs'] },
  { x: 22, y: 0.12, z: 12, pool: ['foil_star', 'cotton', 'tissue'] },
  // High Top-Shelf Loot (4.6m up!)
  { x: -32, y: 4.6, z: -14, pool: ['seeds', 'cardboard', 'coin'] },
  { x: -32, y: 4.6, z: 14, pool: ['pretzel', 'tissue'] },
  { x: -20, y: 4.6, z: -22, pool: ['croissant', 'foil_star'] },
  { x: -20, y: 4.6, z: 6, pool: ['cardboard', 'twine'] },
  { x: -8, y: 4.6, z: -14, pool: ['cotton', 'coin'] },
  { x: -8, y: 4.6, z: 14, pool: ['pretzel', 'foil_star'] },
  { x: 4, y: 4.6, z: -22, pool: ['tissue', 'cotton', 'twine'] },
  { x: 4, y: 4.6, z: 6, pool: ['cardboard', 'tissue'] },
  { x: 16, y: 4.6, z: -14, pool: ['coin', 'twine'] },
  { x: 16, y: 4.6, z: 14, pool: ['foil_star', 'cotton'] },
  { x: 28, y: 4.6, z: -20, pool: ['foil_star', 'cardboard'] },
  { x: 28, y: 4.6, z: 16, pool: ['coin', 'cotton'] },
  // Pet Aisle (Gourmet Birdseed Jackpot!)
  { x: 42, y: 4.6, z: -22, pool: ['birdseed_mix', 'seeds'] },
  { x: 42, y: 4.6, z: -14, pool: ['birdseed_mix', 'cotton'] },
  { x: 37, y: 0.12, z: -18, pool: ['birdseed_mix', 'seeds'] },
  { x: 47, y: 0.12, z: -22, pool: ['birdseed_mix', 'twine'] },
  // Frozen Tundra & Dairy (Shinies & Cheese)
  { x: 48, y: 3.5, z: 6, pool: ['foil_star', 'cardboard'] },
  { x: 48, y: 3.5, z: 18, pool: ['coin', 'cotton'] },
  { x: 40, y: 1.32, z: 12, pool: ['foil_star', 'cheese'] },
  // Garden Center Greenhouse (Nest-building paradise: Moss, Twigs, Twine, Birdseed!)
  { x: 70, y: 1.12, z: -32, pool: ['moss', 'twig'] },
  { x: 70, y: 1.12, z: -16, pool: ['moss', 'twine'] },
  { x: 70, y: 1.12, z: 2, pool: ['twig', 'birdseed_mix'] },
  { x: 70, y: 1.12, z: 20, pool: ['moss', 'cotton'] },
  { x: 64, y: 0.12, z: -18, pool: ['twig', 'moss'] },
  { x: 76, y: 0.12, z: 4, pool: ['twine', 'birdseed_mix'] },
  { x: 76, y: 0.12, z: -14, pool: ['moss', 'foil_star'] },
  // Employees-Only Backroom Warehouse (Bulk high-value loot!)
  { x: -66, y: 8.3, z: -55, pool: ['croissant', 'cardboard'] },
  { x: -34, y: 8.3, z: -55, pool: ['baguette', 'twine'] },
  { x: -14, y: 8.3, z: -55, pool: ['birdseed_mix', 'foil_star'] },
  { x: 34, y: 8.3, z: -55, pool: ['moss', 'coin'] },
  { x: 62, y: 8.3, z: -55, pool: ['cardboard', 'foil_star'] },
  { x: -2, y: 3.0, z: -51.3, pool: ['coin', 'croissant'] },
  { x: -24, y: 0.12, z: -48, pool: ['cardboard', 'twine'] },
  { x: 24, y: 0.12, z: -48, pool: ['birdseed_mix', 'pretzel'] },
  // Grand Checkout Bank (Dropped coins, pretzels, tissues)
  { x: -35, y: 1.2, z: 32, pool: ['coin', 'pretzel'] },
  { x: -15, y: 1.2, z: 32, pool: ['crumbs', 'tissue'] },
  { x: 5, y: 1.2, z: 32, pool: ['coin', 'foil_star'] },
  { x: 25, y: 1.2, z: 32, pool: ['pretzel', 'tissue'] },
  { x: 35, y: 1.2, z: 32, pool: ['coin', 'crumbs'] },
  // Outdoor Snowy Parking Lot (emergency crumbs & twigs)
  { x: 22, y: 2.55, z: 58, pool: ['twig', 'coin'] },
  { x: -18, y: 2.55, z: 58, pool: ['crumbs', 'twig'] },
];

export class ItemManager {
  public readonly group = new THREE.Group();
  public items: WorldItem[] = [];
  private nextId = 1;
  private restockTimer = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.populateInitial();
  }

  public reset(): void {
    for (const item of this.items) {
      this.group.remove(item.mesh);
    }
    this.items = [];
    this.restockTimer = 0;
    this.populateInitial();
  }

  private populateInitial(): void {
    for (const sp of SUPERCENTER_SPAWN_POINTS) {
      const kind = sp.pool[Math.floor(Math.random() * sp.pool.length)];
      this.spawnItem(kind, sp.x + (Math.random() - 0.5) * 0.8, sp.y, sp.z + (Math.random() - 0.5) * 0.8);
    }
  }

  public spawnItem(kind: ItemKind, x: number, y: number, z: number): WorldItem {
    const mesh = buildItemMesh(kind);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    const item: WorldItem = {
      id: this.nextId++,
      kind,
      position: new THREE.Vector3(x, y, z),
      baseY: y,
      mesh,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    };
    this.items.push(item);
    return item;
  }

  public spawnEventBurst(zone: 'bakery' | 'aisle' | 'garden'): void {
    if (zone === 'bakery') {
      this.spawnItem('croissant', -66, 2.45, -28);
      this.spawnItem('croissant', -61, 2.45, -28);
      this.spawnItem('baguette', -58, 0.14, -24);
    } else if (zone === 'aisle') {
      this.spawnItem('berries', -8, 0.14, -4);
      this.spawnItem('pretzel', -5, 0.14, -3);
      this.spawnItem('crumbs', -10, 0.14, -5);
      this.spawnItem('seeds', -6, 0.14, -6);
    } else {
      this.spawnItem('moss', 70, 1.15, -15);
      this.spawnItem('twig', 70, 1.15, 3);
      this.spawnItem('birdseed_mix', 68, 0.14, -4);
    }
  }

  public removeItem(item: WorldItem): void {
    if (item.collected) return;
    item.collected = true;
    this.group.remove(item.mesh);
    const idx = this.items.indexOf(item);
    if (idx >= 0) this.items.splice(idx, 1);
  }

  public findNearest(pos: THREE.Vector3, maxDist: number): WorldItem | null {
    let best: WorldItem | null = null;
    let bestSq = maxDist * maxDist;
    for (const item of this.items) {
      if (item.collected) continue;
      const dSq = item.position.distanceToSquared(pos);
      if (dSq < bestSq) {
        bestSq = dSq;
        best = item;
      }
    }
    return best;
  }

  public update(dt: number): void {
    for (const item of this.items) {
      item.phase += dt * 2.6;
      item.mesh.rotation.y += dt * (ITEM_SPECS[item.kind].category === 'shiny' ? 2.4 : 0.9);
      item.mesh.position.y = item.baseY + Math.sin(item.phase) * 0.08 + 0.1;
    }

    this.restockTimer += dt;
    if (this.restockTimer >= 16) {
      this.restockTimer = 0;
      if (this.items.length < 55) {
        for (let k = 0; k < 7; k++) {
          const sp = SUPERCENTER_SPAWN_POINTS[Math.floor(Math.random() * SUPERCENTER_SPAWN_POINTS.length)];
          const occupied = this.items.some((it) => Math.hypot(it.position.x - sp.x, it.position.z - sp.z) < 1.8);
          if (!occupied) {
            const kind = sp.pool[Math.floor(Math.random() * sp.pool.length)];
            this.spawnItem(kind, sp.x, sp.y, sp.z);
          }
        }
      }
    }
  }
}

function buildItemMesh(kind: ItemKind): THREE.Group {
  const g = new THREE.Group();
  const spec = ITEM_SPECS[kind];
  const isShiny = spec.category === 'shiny';
  const mainMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: isShiny ? 0.15 : 0.6,
    metalness: isShiny ? 0.85 : 0.06,
    emissive: isShiny ? spec.color : 0x000000,
    emissiveIntensity: isShiny ? 0.25 : 0,
  });
  const accMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.55 });

  const ringColor = spec.category === 'food' ? 0xffb84d : spec.category === 'nest' ? 0x6ee7b7 : 0x7dd3fc;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.3, 16),
    new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide, transparent: true, opacity: 0.64 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.05;
  g.add(ring);

  if (kind === 'croissant') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.08, 8, 14, Math.PI * 1.15), mainMat);
    arc.rotation.x = Math.PI / 2;
    g.add(arc);
  } else if (kind === 'baguette') {
    const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 6, 10), mainMat);
    loaf.rotation.z = Math.PI / 2;
    g.add(loaf);
  } else if (kind === 'birdseed_mix') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.16), accMat);
    bag.position.y = 0.14;
    g.add(bag);
    const spill = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.06, 10), mainMat);
    g.add(spill);
  } else if (kind === 'berries') {
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mainMat);
      b.position.set(Math.cos((i * Math.PI) / 2) * 0.085, 0.04, Math.sin((i * Math.PI) / 2) * 0.085);
      g.add(b);
    }
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.07), accMat);
    leaf.position.y = 0.14;
    g.add(leaf);
  } else if (kind === 'cheese') {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.15, 3), mainMat));
  } else if (kind === 'pretzel') {
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.13, 0.04, 28, 6, 2, 3), mainMat);
    knot.rotation.x = Math.PI / 2;
    g.add(knot);
  } else if (kind === 'crumbs' || kind === 'seeds') {
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), i % 2 === 0 ? mainMat : accMat);
      c.position.set(Math.cos(i * 1.3) * 0.12, 0.02 + (i % 2) * 0.03, Math.sin(i * 1.3) * 0.12);
      g.add(c);
    }
  } else if (kind === 'twig' || kind === 'twine') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.48, 6), mainMat);
    stick.rotation.z = Math.PI / 2;
    g.add(stick);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), accMat);
    branch.rotation.z = 0.8;
    branch.position.set(0.05, 0.06, 0);
    g.add(branch);
  } else if (kind === 'tissue' || kind === 'cotton' || kind === 'moss') {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 1), mainMat);
    puff.scale.set(1.25, 0.62, 1.15);
    g.add(puff);
  } else if (kind === 'cardboard') {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.26), mainMat);
    strip.rotation.y = 0.3;
    g.add(strip);
  } else if (kind === 'coin') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 16), mainMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.1;
    g.add(disc);
  } else {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mainMat);
    star.position.y = 0.1;
    g.add(star);
  }

  return g;
}
