# GROCERY BIRD

**3D third-person Supercenter bird survival & mischief game** built with Three.js, Vite, TypeScript, and procedural Web Audio.

![Grocery Bird](./grocery-bird.jpg)

## Core Fantasy (v0.2.0 — Supercenter & Mischief Update)

It’s **-12°C** outside in a howling winter blizzard. Somehow you slipped through the sliding glass doors into the colossal **`168m × 108m` Mega Supercenter**—an indoor open world packed with 10 distinct departments, soaring `15.6m` steel truss rafters, rising Bakery thermal updrafts, a cruising Floor Zamboni, and plenty of chaos to cause.

Choose **House Sparrow**, **City Pigeon**, **Clever Crow**, or **Bold Seagull**, forage bakery croissants & Pet Aisle gourmet birdseed, charm nice shoppers for crumbs, weave a 4-tier Grand Rafter Sanctuary, check off your **Bird Bucket List**, dive-bomb guards from the air (`[G]`), knock over soda-can pyramids, blast the 4K TV wall, and dodge 5 patrolling security guards trying to net you and shoo you back out into the cold world.

## Key Features

- **Colossal Super Walmart–Scale Mega Supercenter (`168m × 108m` interior + Winter Lot)**:
  - **10 Distinct Biomes**: Warm Bakery & Hearth, Produce Market & Pergola, Deli & Cheese Counter, 6 Center Grocery/Toy Aisles (with hanging bicycles, bouncy-ball cage & pop-up tent), Pet Aisle (Gourmet Birdseed!), Chilled Frozen Tundra, Garden Center Greenhouse Annex (potted trees & moss), Electronics & 4K TV Wall, Grand 8-Lane Checkout Bank, and the **Employees-Only Backroom Warehouse** (towering pallet racks & forklift!).
  - **Rising Warm Updraft Thermals**: Swirling golden air columns above Bakery ovens, Rotisserie, Center HVAC, and the Greenhouse sunbeam lift you effortlessly to the rafters while restoring stamina.
  - **Ride-On Floor Zamboni**: Cruises the wide Action Alley boulevards—perch on top to hitch a free ride across the store!
- **Chaos & Mischief Systems**:
  - **Aerial Drops (`[G]`)**: Eating snacks fills up to 3 Drop Charges. Dive-bomb Security Guards or Mean Shoppers from above to splat their hats and stun them for 5 seconds!
  - **Knockable Physics Displays**: Dive through or press `[E]` on 6 Soda-Can Pyramids & 8 Top-Shelf Cereal Stacks to scatter cans/boxes with 3D physics, spill free snacks, and lure Security away.
  - **4K TV Wall Distraction**: Peck the Electronics Demo Console (`[E]`) to blast loud commercials and pull up to 3 Security Guards clear across the store.
  - **Live Store PA Intercom Events**: Periodic 3-note chime announcements spawn fresh Bakery croissants, Action Alley spills, and Garden Center shipments.
  - **Bird Bucket List & Wanted Posters**: Complete 8 mischief challenges for bonus score; causing chaos puts **"WANTED: CROISSANT BANDIT"** posters on the pillars across the store!

## Controls

| Key | Action |
|---|---|
| `WASD` | Hop on shelves / Steer flight |
| `Space` | Take off / Flap wings upward |
| `Shift` | Tuck wings & Dive / Smash displays |
| `Mouse` / `Arrows` | Look & bank third-person camera |
| `E` | Eat / Grab / Build Nest / Blast TV Wall / Tip Display / Snatch Cart |
| `G` | Aerial Drop Splat (stuns guards & mean shoppers!) |
| `R` | Carry food in beak / Eat carried snack |
| `Q` / `Right-Click` | Chirp (charm nice shoppers) or Caw (lure guards) |
| `T` / `F` (at Nest) | Sleep until morning / Eat from nest food stash |
| `M` / `ESC` | Mute audio / Pause |

## Development

```bash
npm install
npm run dev      # Starts dev server on http://localhost:5182
npm test         # Runs Vitest simulation test suite
npm run build    # Typechecks and builds production bundle
```
