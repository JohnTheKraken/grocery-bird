# GROCERY BIRD

**3D third-person supermarket bird survival game** built with Three.js, Vite, TypeScript, and procedural Web Audio.

![Grocery Bird](./grocery-bird.jpg)

## Core Fantasy

It’s **-12°C** outside in a howling winter blizzard. Somehow you slipped through the sliding glass doors into **Mega Mart**—a towering, warmly lit supermarket packed with fresh bakery croissants, produce berries, deli cheese, cozy high steel rafters, and warm HVAC ducts.

Choose your species—**House Sparrow**, **City Pigeon**, **Clever Crow**, or **Bold Seagull**—then soar through the aisles, forage and stash snacks, charm nice shoppers for crumbs, weave a 4-tier hidden shelter nest high in the rafters, and outsmart grumpy shoppers and security guards armed with bird-catcher nets trying to shoo you back out into the cold world.

## Key Features

- **4 Playable Bird Species** with distinct procedural 3D plumage, audio calls, flight agility, stealth, warmth insulation, and special perks:
  - **House Sparrow** (*Nimble Scavenger*): Tiny hitbox, highest stealth, tight aisle turns.
  - **City Pigeon** (*Cozy Survivor*): Plump cold-resistant feathers; nice shoppers toss generous snacks.
  - **Clever Crow** (*Rafter Hoarder*): Largest carry pouch, soaring glide, loud caw (`[Q]`) lures security away.
  - **Bold Seagull** (*Bakery Bandit*): Fastest swooper; can snatch snacks straight out of shoppers' carts (`[E]`).
- **Full 3D Supermarket + Freezing Winter Parking Lot**:
  - **Warm Bakery & Ovens**, **Produce Market** with wooden pergola, **Deli & Cheese Counter**, **4 double-sided Grocery Aisles** with illuminated hanging signs, **Chilled Frozen Foods** aisle, **Floral & Craft Corner**, **Checkout Lanes**, **Upper Steel Rafters & Warm HVAC Ducts**, and **Automatic Sliding Glass Doors** (plus a secret high warm louver vent!) opening out onto a snowy winter lot.
- **4-Tier Elevated Nest & Shelter Building**:
  - Haul **Soft Tissue, Butcher Twine, Floral Twigs, Cardboard Strips, Cotton Fluff**, and **Shiny Coins/Foil Stars** up to 6 elevated Shelter Sites to build from a **Scrappy Roost** all the way up to a **Grand Rafter Sanctuary** with food pantry storage, guard concealment, warmth recovery, and night sleeping (`[T]`).
- **Dynamic Shoppers & Security Guard AI**:
  - **Nice Shoppers** smile and toss treats when you land nearby or chirp (`[Q]`).
  - **Mean Shoppers** yell, swat if you get too close, and call Security.
  - **Security Guards** patrol with flashlights and long bird-catcher nets; if they catch you, they **shoo you straight out the front sliding doors into the freezing blizzard**, forcing you to find your way back inside before your warmth drops to zero!

## Controls

| Key | Action |
|---|---|
| `WASD` | Hop on shelves / Steer flight |
| `Space` | Take off / Flap wings upward |
| `Shift` | Tuck wings & Dive / Swoop fast |
| `Mouse` / `Arrows` | Look & bank third-person camera |
| `E` | Eat food / Grab nest material / Build nest / Snatch cart (Seagull) |
| `R` | Carry food in beak / Eat carried snack |
| `Q` / `Right-Click` | Chirp (charm nice shoppers) or Caw (lure guards) |
| `T` / `F` (at Nest) | Sleep until morning / Eat from nest food stash |
| `M` / `ESC` | Mute audio / Pause |

## Development

```bash
npm install
npm run dev      # Starts dev server on http://localhost:5182
npm test         # Runs Vitest survival simulation tests
npm run build    # Typechecks and builds production bundle
```
