import type { VillagerId, ZoneId } from '../systems/types';

export interface Vec2 {
  x: number;
  z: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  center: Vec2;
  radius: number;
}

export interface VillagerSpot {
  x: number;
  z: number;
  yaw: number;
}

export interface SignpostDef {
  id: string;
  x: number;
  z: number;
  yaw: number;
  title: string;
  text: string;
}

export interface LanternDef {
  x: number;
  z: number;
  zone: ZoneId;
}

export interface RectBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  kind: 'circle';
  id: string;
  x: number;
  z: number;
  radius: number;
  exemptBridge?: boolean;
  jumpable?: boolean;
  height?: number;
}

export interface AabbCollider {
  kind: 'aabb';
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  active?: boolean;
  jumpable?: boolean;
  height?: number;
}

export interface CapsuleCollider {
  kind: 'capsule';
  id: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  radius: number;
  jumpable?: boolean;
  height?: number;
}

export interface FenceSegmentDef {
  x: number;
  z: number;
  rotY: number;
}

export interface BenchDef {
  id: string;
  x: number;
  z: number;
  yaw: number;
  label: string;
}

export interface PuddleDef {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rotY: number;
}

export type WorldCollider = CircleCollider | AabbCollider | CapsuleCollider;

export interface PathSegmentDef {
  id: string;
  surface: 'cobble' | 'dirt';
  width: number;
  points: Vec2[];
}

export interface TownsfolkRouteDef {
  id: string;
  name: string;
  coat: string;
  accent: string;
  hair: string;
  skin: string;
  hat: 'straw' | 'cap' | 'bonnet' | 'kerchief' | 'none';
  speed: number;
  pauseSeconds: number;
  waypoints: Vec2[];
}

export interface CottageDef {
  id: string;
  x: number;
  z: number;
  yaw: number;
  roofColor: string;
  trimColor: string;
}

// ---------- Authoritative Wide Valley Bounds & Spawn ----------
export const WORLD_BOUNDS: RectBounds = {
  minX: -124,
  maxX: 124,
  minZ: -136,
  maxZ: 56,
};

/**
 * Character convention: local mesh forward is +Z.
 * Facing north (-Z) = Math.PI, south (+Z) = 0, east (+X) = Math.PI/2, west (-X) = -Math.PI/2.
 */
export const PLAYER_SPAWN: VillagerSpot = {
  x: 0,
  z: 5.8,
  yaw: Math.PI,
};

// ---------- Garden Grid (4x4 Raised Beds at Homestead) ----------
export const GRID_SPACING = 2.05;
export const GRID_OFFSET = -3.075;

// ---------- Zone Registry (Spread ~95-115m Apart: ~17-20s Walking!) ----------
export const ZONES: Record<ZoneId, ZoneDef> = {
  homestead: {
    id: 'homestead',
    name: "Rowan's Homestead",
    center: { x: 0, z: 0 },
    radius: 17,
  },
  market: {
    id: 'market',
    name: 'Oakhaven Market Square',
    center: { x: 94, z: 4 },
    radius: 16,
  },
  workshop: {
    id: 'workshop',
    name: "Barnaby's Timber Workshop",
    center: { x: -86, z: -8 },
    radius: 15,
  },
  heart_tree: {
    id: 'heart_tree',
    name: 'Ancient Heart-Tree & Pond',
    center: { x: 0, z: -104 },
    radius: 17,
  },
};

// ---------- Zone 1: Rowan's Homestead ----------
export const FARMHOUSE_POS: Vec2 = { x: 0, z: -8.8 };
export const FARMHOUSE_DOOR_POS: Vec2 = { x: 0, z: -6.1 };
export const GARDEN_ORIGIN: Vec2 = { x: 0, z: 0 };
export const WINDMILL_POS: Vec2 = { x: 10.6, z: -7.2 };
export const WELL_POS: Vec2 = { x: -7.8, z: 4.2 };
export const COMPOST_POS: Vec2 = { x: 5.8, z: 4.2 };
export const BEEHIVE_POSITIONS: Vec2[] = [
  { x: -10.2, z: -2.0 },
  { x: -10.2, z: 0.6 },
];
export const SCARECROW_POS: Vec2 = { x: 4.4, z: -3.8 };
export const FLOWER_ARCH_POS: Vec2 = { x: 0, z: 7.4 };
export const EAST_DEED_SIGN_POS: Vec2 = { x: 6.15, z: 0.0 };
export const WEST_DEED_SIGN_POS: Vec2 = { x: -6.15, z: 0.0 };
export const MAILBOX_POS: Vec2 = { x: 3.8, z: 6.6 };
export const HOMESTEAD_SIGN_POS: Vec2 = { x: -2.6, z: 7.2 };

export interface ArtisanStationAnchor {
  id: 'jam_maker' | 'tea_dryer' | 'flour_mill' | 'seed_maker';
  x: number;
  z: number;
  yaw: number;
}
export const ARTISAN_STATIONS: ArtisanStationAnchor[] = [
  { id: 'jam_maker', x: 7.8, z: 3.8, yaw: -0.35 },
  { id: 'tea_dryer', x: 9.6, z: 3.8, yaw: -0.25 },
  { id: 'flour_mill', x: 9.8, z: 1.2, yaw: -Math.PI * 0.5 },
  { id: 'seed_maker', x: 9.8, z: -1.4, yaw: -Math.PI * 0.5 },
];

export const ORCHARD_POSITIONS: Vec2[] = [
  { x: -12.6, z: 4.2 },
  { x: -10.8, z: -7.2 },
  { x: 14.8, z: -7.8 },
];

export interface ForageNodeDef {
  id: number;
  kind: 'berry' | 'mushroom' | 'herb';
  itemId: 'wild_berry' | 'mushroom' | 'meadow_herb';
  name: string;
  x: number;
  z: number;
}
export const FORAGE_NODES: ForageNodeDef[] = [
  { id: 0, kind: 'berry', itemId: 'wild_berry', name: 'Wild Blackberry Bush', x: -26.0, z: 14.2 },
  { id: 1, kind: 'berry', itemId: 'wild_berry', name: 'Wild Blackberry Bush', x: 26.0, z: 16.8 },
  { id: 2, kind: 'berry', itemId: 'wild_berry', name: 'Wild Blackberry Bush', x: -15.5, z: -34.0 },
  { id: 3, kind: 'mushroom', itemId: 'mushroom', name: 'Chanterelle Cluster', x: -43.0, z: -1.5 },
  { id: 4, kind: 'mushroom', itemId: 'mushroom', name: 'Chanterelle Cluster', x: 18.2, z: -46.0 },
  { id: 5, kind: 'mushroom', itemId: 'mushroom', name: 'Chanterelle Cluster', x: -12.2, z: -79.0 },
  { id: 6, kind: 'herb', itemId: 'meadow_herb', name: 'Meadow Thyme Patch', x: 15.5, z: 4.8 },
  { id: 7, kind: 'herb', itemId: 'meadow_herb', name: 'Meadow Thyme Patch', x: 68.5, z: 1.8 },
];

// ---------- Zone 2: Oakhaven Market Square (~100m winding walk east) ----------
export const MARKET_PLAZA_CENTER: Vec2 = { x: 94, z: 4 };
export const MARKET_PLAZA_RADIUS = 7.8;
export const MARKET_STALL_POS: Vec2 = { x: 94.5, z: -0.5 };
export const MARKET_INTERACT_POS: Vec2 = { x: 94.5, z: 1.7 };
export const MARKET_SIGN_POS: Vec2 = { x: 82.0, z: 4.4 };

// Side stalls framing the plaza perimeter (clear of center & main road)
export const MARKET_SIDE_STALL_EAST: Vec2 = { x: 100.2, z: 2.0 };
export const MARKET_SIDE_STALL_WEST: Vec2 = { x: 88.8, z: 0.0 };

// Scenic background cottages between the bridge, winding road & Market Square
export const VILLAGE_COTTAGES: CottageDef[] = [
  { id: 'cottage_brook', x: 35.5, z: 17.8, yaw: 2.85, roofColor: '#b85c44', trimColor: '#7a5236' },
  { id: 'cottage_east_road', x: 64.5, z: -8.6, yaw: -0.24, roofColor: '#5c7c8e', trimColor: '#6f4c32' },
  { id: 'cottage_market_south', x: 96.5, z: 15.2, yaw: -2.75, roofColor: '#c27b48', trimColor: '#6d472e' },
];

// ---------- Zone 3: Barnaby's Timber Workshop (~95m winding walk west) ----------
export const WORKSHOP_BUILDING_POS: Vec2 = { x: -86.8, z: -12.2 };
export const WORKSHOP_INTERACT_POS: Vec2 = { x: -86.0, z: -8.2 };
export const WORKSHOP_SIGN_POS: Vec2 = { x: -72.5, z: -2.2 };
export const WORKSHOP_LUMBER_POS: Vec2 = { x: -92.4, z: -9.4 };

// ---------- Zone 4: Ancient Heart-Tree & Pond (~110m winding walk north) ----------
export const HEART_TREE_POS: Vec2 = { x: 0, z: -107.5 };
export const HEART_TREE_INTERACT_POS: Vec2 = { x: 0, z: -103.0 };
export const POND_POS: Vec2 = { x: -9.5, z: -100.5 };
export const POND_RADIUS = 5.4;
export const BRIDGE_RECT: RectBounds = {
  minX: -6.2,
  maxX: -2.8,
  minZ: -101.2,
  maxZ: -95.4,
};
export const HEART_TREE_SIGN_POS: Vec2 = { x: 3.6, z: -91.5 };

// ---------- Phase 1 Cozy Spots & Landmarks ----------
export const CAMPFIRE_POS: Vec2 = { x: -8.0, z: -4.0 };
export const DELIVERY_PORT_POS: Vec2 = { x: 55.2, z: 16.0 };
export const DELIVERY_PORT_PIER_CENTER: Vec2 = { x: 52.8, z: 16.0 };
export const DELIVERY_PORT_INTERACT_POS: Vec2 = { x: 54.0, z: 16.0 };

export const SHRINE_POS: Vec2 = { x: -38.0, z: -56.0 };
export const SHRINE_INTERACT_POS: Vec2 = { x: -38.0, z: -52.8 };

export const WATERFALL_POS: Vec2 = { x: 42.0, z: -108.0 };
export const WATERFALL_INTERACT_POS: Vec2 = { x: 41.0, z: -101.8 };

export const PICNIC_POS: Vec2 = { x: -58.0, z: -58.0 };
export const PICNIC_INTERACT_POS: Vec2 = { x: -56.2, z: -56.8 };

export const VILLAGE_BENCHES: BenchDef[] = [
  { id: 'bench_homestead', x: 6.4, z: -3.2, yaw: -Math.PI / 2, label: 'Garden Bench' },
  { id: 'bench_market', x: 94.0, z: 10.6, yaw: Math.PI, label: 'Market Plaza Bench' },
  { id: 'bench_pond', x: -3.8, z: -105.6, yaw: -Math.PI * 0.65, label: 'Pondside Bench' },
  { id: 'bench_overlook', x: 37.8, z: -101.6, yaw: -Math.PI * 0.85, label: 'Waterfall Bench' },
];

export const ROAD_PUDDLES: PuddleDef[] = [
  { x: 0.4, z: 8.6, rx: 1.05, rz: 0.72, rotY: 0.3 },
  { x: 11.2, z: 7.4, rx: 1.25, rz: 0.8, rotY: -0.2 },
  { x: 22.8, z: 11.0, rx: 1.15, rz: 0.76, rotY: 0.5 },
  { x: 33.4, z: 11.2, rx: 1.35, rz: 0.88, rotY: -0.35 },
  { x: 41.8, z: 6.4, rx: 1.0, rz: 0.65, rotY: 0.1 },
  { x: 58.2, z: 0.4, rx: 1.2, rz: 0.74, rotY: 0.6 },
  { x: 74.2, z: -2.2, rx: 1.18, rz: 0.78, rotY: -0.25 },
  { x: 89.2, z: 3.4, rx: 0.95, rz: 0.68, rotY: 0.4 },
  { x: -12.6, z: 8.8, rx: 1.15, rz: 0.75, rotY: -0.4 },
  { x: -28.0, z: 10.2, rx: 1.28, rz: 0.82, rotY: 0.25 },
  { x: -49.5, z: 2.2, rx: 1.1, rz: 0.7, rotY: -0.5 },
  { x: -69.0, z: -5.4, rx: 1.22, rz: 0.8, rotY: 0.15 },
  { x: 18.6, z: -12.5, rx: 1.05, rz: 0.72, rotY: 0.35 },
  { x: 15.2, z: -40.5, rx: 1.12, rz: 0.76, rotY: -0.2 },
  { x: 11.6, z: -69.5, rx: 1.0, rz: 0.68, rotY: 0.45 },
  { x: 1.8, z: -93.8, rx: 1.15, rz: 0.72, rotY: -0.1 },
];

// ---------- Scenic Meadow Brook & Wooden Bridge (Halfway on East Market Road) ----------
export const BROOK_X_CENTER = 49.0;
export const BROOK_HALF_WIDTH = 2.2;
export const BROOK_Z_MIN = -44;
export const BROOK_Z_MAX = 42;
export const EAST_BRIDGE_RECT: RectBounds = {
  minX: 45.6,
  maxX: 52.4,
  minZ: 1.8,
  maxZ: 5.8,
};

/** Returns the meandering X centerline of the sunlit meadow brook at coordinate `z`. */
export function getBrookCenterX(z: number): number {
  return BROOK_X_CENTER + Math.sin((z - 3.8) * 0.11) * 2.8;
}

/** Returns true if (x, z) is within a road puddle footprint. */
export function isInPuddle(x: number, z: number): boolean {
  for (let i = 0; i < ROAD_PUDDLES.length; i++) {
    const p = ROAD_PUDDLES[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const r = Math.max(p.rx, p.rz);
    if (dx * dx + dz * dz <= r * r) return true;
  }
  return false;
}

// ---------- Villager Anchors ----------
export const VILLAGER_SPOTS: Record<VillagerId, VillagerSpot> = {
  sora: { x: 94.5, z: 0.9, yaw: 0 },
  barnaby: { x: -84.4, z: -8.8, yaw: 0.45 },
  mei: { x: 4.4, z: -102.2, yaw: -0.68 },
  kiki: { x: -4.2, z: -94.6, yaw: 0.55 },
};

// ---------- Connected Scenic Winding Roads Linking All 4 Zones ----------
export const PATH_SEGMENTS: PathSegmentDef[] = [
  {
    id: 'homestead_entry',
    surface: 'cobble',
    width: 2.7,
    points: [
      { x: 0, z: 4.6 },
      { x: 0, z: 6.8 },
      { x: 0, z: 11.0 },
    ],
  },
  {
    // Winding ~100m scenic road from Homestead (0,5.8) to Oakhaven Market (94,4) ≈ 18.5s walk
    id: 'homestead_to_market',
    surface: 'cobble',
    width: 2.8,
    points: [
      { x: 0, z: 5.8 },
      { x: 8, z: 6.2 },
      { x: 18, z: 9.6 },
      { x: 28, z: 12.2 },
      { x: 38, z: 9.0 },
      { x: 45.8, z: 3.8 },
      { x: 52.2, z: 3.8 },
      { x: 61, z: -0.8 },
      { x: 71, z: -3.2 },
      { x: 81, z: 0.2 },
      { x: 88, z: 2.8 },
      { x: 94, z: 4.0 },
    ],
  },
  {
    // Winding ~95m scenic dirt road west to Barnaby's Workshop (-86,-8) ≈ 17.5s walk
    id: 'homestead_to_workshop',
    surface: 'dirt',
    width: 2.6,
    points: [
      { x: 0, z: 5.8 },
      { x: -10, z: 8.2 },
      { x: -22, z: 11.4 },
      { x: -35, z: 8.4 },
      { x: -48, z: 3.0 },
      { x: -60, z: -2.6 },
      { x: -72, z: -6.2 },
      { x: -81, z: -7.8 },
      { x: -86, z: -8.0 },
    ],
  },
  {
    // Winding ~113m cobblestone trail north to the Ancient Heart-Tree & Pond ≈ 20s walk
    id: 'homestead_to_heart_tree_east',
    surface: 'cobble',
    width: 2.6,
    points: [
      { x: 8, z: 6.2 },
      { x: 15, z: 0.8 },
      { x: 20, z: -8.5 },
      { x: 22, z: -20.5 },
      { x: 18, z: -34.0 },
      { x: 11, z: -48.0 },
      { x: 14, z: -62.0 },
      { x: 10, z: -76.0 },
      { x: 3, z: -89.5 },
      { x: 0, z: -99.5 },
    ],
  },
  {
    // Scenic dirt western meadow path curving up to the Heart-Tree pond bridge
    id: 'homestead_to_heart_tree_west',
    surface: 'dirt',
    width: 2.2,
    points: [
      { x: -7.8, z: 1.0 },
      { x: -14, z: -10.5 },
      { x: -19, z: -24.5 },
      { x: -18, z: -40.5 },
      { x: -14, z: -56.5 },
      { x: -11, z: -72.0 },
      { x: -6.5, z: -86.0 },
      { x: -4.5, z: -94.2 },
      { x: -4.5, z: -99.0 },
      { x: -2.2, z: -101.2 },
      { x: 0, z: -101.6 },
    ],
  },
  {
    // Southern clover loop linking west road, homestead entry, brook cottage & bridge
    id: 'meadow_south_loop',
    surface: 'dirt',
    width: 2.0,
    points: [
      { x: -10, z: 8.2 },
      { x: -6.4, z: 12.6 },
      { x: 0, z: 11.0 },
      { x: 10, z: 14.2 },
      { x: 24, z: 16.5 },
      { x: 34, z: 15.0 },
      { x: 38, z: 9.0 },
    ],
  },
  {
    // Short lane from Oakhaven Market Square to the southern market cottage
    id: 'market_cottage_lane',
    surface: 'cobble',
    width: 2.2,
    points: [
      { x: 94, z: 4.0 },
      { x: 95.5, z: 9.8 },
      { x: 96.0, z: 12.2 },
    ],
  },
  {
    // Scenic dirt spur south from the east meadow brook bridge to the Delivery Port Pier
    id: 'delivery_port_spur',
    surface: 'dirt',
    width: 2.1,
    points: [
      { x: 52.8, z: 4.2 },
      { x: 55.2, z: 8.8 },
      { x: 56.2, z: 13.0 },
      { x: 55.2, z: 16.0 },
    ],
  },
];

// ---------- Lantern Anchors (Warm Dusk/Night Glow Along Roads & Zones) ----------
export const LANTERN_POSITIONS: LanternDef[] = [
  // Homestead
  { x: -4.8, z: 4.5, zone: 'homestead' },
  { x: 4.8, z: 7.2, zone: 'homestead' },
  { x: -4.8, z: -4.6, zone: 'homestead' },
  { x: 5.0, z: -4.6, zone: 'homestead' },
  // East Market road & brook bridge
  { x: 14.6, z: 4.4, zone: 'homestead' },
  { x: 30.0, z: 9.0, zone: 'homestead' },
  { x: 44.2, z: 1.4, zone: 'market' },
  { x: 53.8, z: 1.4, zone: 'market' },
  { x: 64.5, z: -4.4, zone: 'market' },
  { x: 77.5, z: -3.4, zone: 'market' },
  // West Workshop road
  { x: -19.5, z: 7.8, zone: 'workshop' },
  { x: -39.0, z: 4.4, zone: 'workshop' },
  { x: -58.0, z: -4.8, zone: 'workshop' },
  { x: -75.0, z: -8.6, zone: 'workshop' },
  // North Heart-Tree road
  { x: 20.5, z: -18.5, zone: 'heart_tree' },
  { x: 12.8, z: -45.5, zone: 'heart_tree' },
  { x: 12.0, z: -72.0, zone: 'heart_tree' },
  { x: 2.8, z: -90.5, zone: 'heart_tree' },
  // Oakhaven Market Square
  { x: 90.0, z: 1.2, zone: 'market' },
  { x: 98.4, z: 1.2, zone: 'market' },
  { x: 90.6, z: 8.6, zone: 'market' },
  { x: 98.0, z: 8.2, zone: 'market' },
  // Barnaby's Timber Workshop
  { x: -81.8, z: -4.4, zone: 'workshop' },
  { x: -90.0, z: -7.4, zone: 'workshop' },
  { x: -85.4, z: -2.4, zone: 'workshop' },
  // Ancient Heart-Tree & Pond
  { x: -2.8, z: -102.8, zone: 'heart_tree' },
  { x: 3.8, z: -100.6, zone: 'heart_tree' },
  { x: -1.8, z: -94.8, zone: 'heart_tree' },
  { x: 5.6, z: -105.8, zone: 'heart_tree' },
];

// ---------- Wooden Signposts (Zones + Scenic Crossroads) ----------
export const SIGNPOSTS: SignpostDef[] = [
  {
    id: 'sign_homestead',
    x: HOMESTEAD_SIGN_POS.x,
    z: HOMESTEAD_SIGN_POS.z,
    yaw: 0.14,
    title: "Rowan's Homestead",
    text: 'East along the winding brook road: Oakhaven Market Square · West: Barnaby’s Timber Workshop · North: Ancient Heart-Tree & Pond.',
  },
  {
    id: 'sign_crossroads_east',
    x: 42.2,
    z: 6.4,
    yaw: -0.35,
    title: 'Meadow Brook Crossing',
    text: 'Cross the arched footbridge east past the wayside cottage to reach Oakhaven Market Square.',
  },
  {
    id: 'sign_crossroads_west',
    x: -44.0,
    z: 6.2,
    yaw: 0.34,
    title: 'Timberline Trail',
    text: 'Continue west through the rolling clover meadows to Barnaby’s Timber Workshop.',
  },
  {
    id: 'sign_crossroads_north',
    x: 15.8,
    z: -56.0,
    yaw: -0.45,
    title: 'Heart-Tree Path',
    text: 'Follow the winding stone lane north toward the tranquil pond, Mei, Kiki, and the Ancient Heart-Tree.',
  },
  {
    id: 'sign_market',
    x: MARKET_SIGN_POS.x,
    z: MARKET_SIGN_POS.z,
    yaw: -0.32,
    title: 'Oakhaven Market Square',
    text: 'Visit Sora’s Seed & Produce Stall just ahead to buy seeds, sell harvests, and check daily town contracts.',
  },
  {
    id: 'sign_workshop',
    x: WORKSHOP_SIGN_POS.x,
    z: WORKSHOP_SIGN_POS.z,
    yaw: 0.35,
    title: "Barnaby's Timber Workshop",
    text: 'Walk up to the workbench ahead to commission raised garden beds, copper sprinklers, beehives, and the greenhouse.',
  },
  {
    id: 'sign_heart_tree',
    x: HEART_TREE_SIGN_POS.x,
    z: HEART_TREE_SIGN_POS.z,
    yaw: -0.15,
    title: 'Ancient Heart-Tree & Pond',
    text: 'A sunlit sanctuary where Mei studies the valley’s fading magic. Step across the pond bridge or inspect the glowing roots.',
  },
];

// ---------- 6 Visible Wandering Townsfolk Walking Between Market, Bridge & Houses ----------
export const TOWNSFOLK_ROUTES: TownsfolkRouteDef[] = [
  {
    id: 'town_pip',
    name: 'Pip',
    coat: '#d98a4e',
    accent: '#fff3d6',
    hair: '#6b422a',
    skin: '#f8dbc4',
    hat: 'cap',
    speed: 2.0,
    pauseSeconds: 0.9,
    waypoints: [
      { x: 91.0, z: 2.0 },
      { x: 98.2, z: 2.4 },
      { x: 96.2, z: 9.8 },
      { x: 89.6, z: 7.4 },
    ],
  },
  {
    id: 'town_mabel',
    name: 'Mabel',
    coat: '#7e9e5c',
    accent: '#f5d98a',
    hair: '#8a5a3a',
    skin: '#fae2cf',
    hat: 'bonnet',
    speed: 1.85,
    pauseSeconds: 1.0,
    waypoints: [
      { x: 88.0, z: 2.8 },
      { x: 71.0, z: -3.2 },
      { x: 61.0, z: -0.8 },
      { x: 52.2, z: 3.8 },
      { x: 45.8, z: 3.8 },
      { x: 52.2, z: 3.8 },
      { x: 61.0, z: -0.8 },
      { x: 71.0, z: -3.2 },
    ],
  },
  {
    id: 'town_toby',
    name: 'Toby',
    coat: '#4f9c8e',
    accent: '#ffd875',
    hair: '#965c33',
    skin: '#f6d4bc',
    hat: 'cap',
    speed: 2.2,
    pauseSeconds: 0.8,
    waypoints: [
      { x: 8.0, z: 6.2 },
      { x: 18.0, z: 9.6 },
      { x: 28.0, z: 12.2 },
      { x: 38.0, z: 9.0 },
      { x: 45.8, z: 3.8 },
      { x: 38.0, z: 9.0 },
      { x: 28.0, z: 12.2 },
      { x: 18.0, z: 9.6 },
    ],
  },
  {
    id: 'town_wren',
    name: 'Wren',
    coat: '#d16d78',
    accent: '#fff5de',
    hair: '#4d3629',
    skin: '#fae1cf',
    hat: 'kerchief',
    speed: 1.9,
    pauseSeconds: 0.8,
    waypoints: [
      { x: -5.6, z: 6.8 },
      { x: 0.0, z: 5.8 },
      { x: 7.4, z: 6.5 },
      { x: 10.0, z: 14.2 },
      { x: 0.0, z: 11.0 },
      { x: -10.0, z: 8.2 },
    ],
  },
  {
    id: 'town_bram',
    name: 'Bram',
    coat: '#5c7c9e',
    accent: '#e8d7b9',
    hair: '#4f3a2e',
    skin: '#f0cdb2',
    hat: 'straw',
    speed: 1.95,
    pauseSeconds: 1.0,
    waypoints: [
      { x: -81.0, z: -7.8 },
      { x: -60.0, z: -2.6 },
      { x: -48.0, z: 3.0 },
      { x: -35.0, z: 8.4 },
      { x: -48.0, z: 3.0 },
      { x: -60.0, z: -2.6 },
    ],
  },
  {
    id: 'town_lina',
    name: 'Lina',
    coat: '#b8769c',
    accent: '#f7efd8',
    hair: '#3e3338',
    skin: '#fbe4d4',
    hat: 'bonnet',
    speed: 1.85,
    pauseSeconds: 1.0,
    waypoints: [
      { x: 14.0, z: -62.0 },
      { x: 10.0, z: -76.0 },
      { x: 3.0, z: -89.5 },
      { x: 0.0, z: -98.5 },
      { x: 3.0, z: -89.5 },
      { x: 10.0, z: -76.0 },
    ],
  },
  {
    id: 'town_clover',
    name: 'Clover',
    coat: '#e09a6c',
    accent: '#fff3da',
    hair: '#5c3c28',
    skin: '#f9e0cc',
    hat: 'straw',
    speed: 1.95,
    pauseSeconds: 1.4,
    waypoints: [
      { x: 7.4, z: 3.4 },
      { x: 11.2, z: 7.2 },
      { x: 21.5, z: 10.8 },
      { x: 33.0, z: 11.2 },
      { x: 43.2, z: 4.8 },
      { x: 33.0, z: 11.2 },
      { x: 21.5, z: 10.8 },
      { x: 11.2, z: 7.2 },
    ],
  },
  {
    id: 'town_theo',
    name: 'Theo',
    coat: '#5a8ab0',
    accent: '#ffe08a',
    hair: '#4a3529',
    skin: '#f2d0b4',
    hat: 'cap',
    speed: 2.05,
    pauseSeconds: 1.5,
    waypoints: [
      { x: 93.2, z: 8.6 },
      { x: 86.2, z: 2.2 },
      { x: 73.5, z: -2.4 },
      { x: 58.2, z: 0.8 },
      { x: 49.0, z: 3.8 },
      { x: 58.2, z: 0.8 },
      { x: 73.5, z: -2.4 },
      { x: 86.2, z: 2.2 },
    ],
  },
];

// ---------- Cozy Roadside Props Between Homestead, Bridge & Oakhaven Market ----------
export interface LowStoneWallDef {
  x: number;
  z: number;
  rotY: number;
  length: number;
}

export interface RoadsidePropDef {
  x: number;
  z: number;
  rotY?: number;
  scale?: number;
}

export interface MarketAwningDef {
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  stripeA: string;
  stripeB: string;
}

export interface PennantLineDef {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  height?: number;
  sag?: number;
  flags?: number;
}

export interface DirectionalSignDef {
  x: number;
  z: number;
  rotY: number;
  arrows: Array<{ dir: 'left' | 'right'; y: number; color?: string }>;
}

/** Low mossy dry-stone walls lining bends from Homestead -> Brook Bridge -> Market. */
export const LOW_STONE_WALLS: LowStoneWallDef[] = [
  { x: 11.4, z: 3.8, rotY: -0.22, length: 3.6 },
  { x: 16.4, z: 12.6, rotY: -0.34, length: 4.0 },
  { x: 24.4, z: 14.8, rotY: -0.14, length: 3.8 },
  { x: 35.8, z: 5.4, rotY: 0.42, length: 3.4 },
  { x: 41.2, z: 1.6, rotY: 0.56, length: 3.0 },
  { x: 56.2, z: 6.4, rotY: -0.44, length: 3.4 },
  { x: 64.2, z: 2.2, rotY: -0.22, length: 3.8 },
  { x: 71.2, z: -6.4, rotY: 0.14, length: 4.0 },
  { x: 80.2, z: 4.2, rotY: -0.36, length: 3.6 },
  { x: 86.4, z: -1.8, rotY: -0.28, length: 3.2 },
];

/** Wooden oak barrels clustered near gates, bridge landings, cottages & market road. */
export const ROADSIDE_BARRELS: RoadsidePropDef[] = [
  { x: 7.4, z: 9.2, scale: 1.0 },
  { x: 8.2, z: 9.6, scale: 0.92 },
  { x: 21.8, z: 6.8, scale: 1.02 },
  { x: 22.6, z: 6.5, scale: 0.88 },
  { x: 34.4, z: 14.4, scale: 1.0 },
  { x: 43.8, z: 6.8, scale: 1.02 },
  { x: 44.5, z: 7.3, scale: 0.9 },
  { x: 54.4, z: 6.2, scale: 1.04 },
  { x: 60.8, z: -5.4, scale: 0.98 },
  { x: 61.6, z: -5.2, scale: 0.86 },
  { x: 76.2, z: 1.8, scale: 1.0 },
  { x: 84.4, z: 5.2, scale: 1.02 },
  { x: 85.2, z: 5.6, scale: 0.9 },
];

/** Cozy wooden flower boxes overflowing with blooms flanking roads and benches. */
export const ROADSIDE_FLOWER_BOXES: RoadsidePropDef[] = [
  { x: 3.6, z: 9.2, rotY: 0.12 },
  { x: 12.2, z: 10.6, rotY: -0.34 },
  { x: 19.6, z: 12.8, rotY: -0.22 },
  { x: 29.8, z: 15.2, rotY: 0.08 },
  { x: 38.6, z: 12.6, rotY: 0.48 },
  { x: 43.8, z: 0.4, rotY: 0.52 },
  { x: 54.6, z: 0.6, rotY: -0.42 },
  { x: 63.0, z: -3.6, rotY: -0.22 },
  { x: 69.6, z: 0.8, rotY: 0.18 },
  { x: 78.6, z: -2.6, rotY: -0.3 },
  { x: 84.8, z: -0.8, rotY: -0.26 },
  { x: 90.6, z: 10.2, rotY: 0.35 },
  { x: 97.4, z: 10.2, rotY: -0.35 },
];

/** Warm golden cylindrical hay bales tucked in the sunny pastures along the road. */
export const ROADSIDE_HAY_BALES: RoadsidePropDef[] = [
  { x: 15.8, z: 2.8, rotY: 0.4 },
  { x: 17.2, z: 2.2, rotY: -0.25 },
  { x: 25.4, z: 7.4, rotY: 0.72 },
  { x: 27.0, z: 7.0, rotY: 0.15 },
  { x: 31.8, z: 6.4, rotY: -0.5 },
  { x: 66.8, z: -6.8, rotY: 0.32 },
  { x: 68.4, z: -6.4, rotY: -0.4 },
  { x: 74.2, z: -6.8, rotY: 0.55 },
  { x: 81.2, z: -4.4, rotY: 0.18 },
];

/** Flat mossy stepping stones linking the road to cottages, bridge banks & benches. */
export const STEPPING_STONES: RoadsidePropDef[] = [
  // Spur to garden bench
  { x: 3.4, z: -3.2, scale: 0.85 },
  { x: 4.5, z: -3.1, scale: 0.92 },
  { x: 5.4, z: -3.2, scale: 0.82 },
  // Brook cottage garden path
  { x: 34.4, z: 13.8, scale: 0.9 },
  { x: 34.9, z: 15.0, scale: 0.95 },
  { x: 35.3, z: 16.0, scale: 0.86 },
  // East road cottage garden path
  { x: 63.0, z: -2.4, scale: 0.88 },
  { x: 63.6, z: -4.0, scale: 0.94 },
  { x: 64.1, z: -5.4, scale: 0.86 },
  // West bridge overlook steps
  { x: 43.2, z: 2.6, scale: 0.88 },
  { x: 44.1, z: 1.8, scale: 0.84 },
  // Market plaza bench trail
  { x: 93.8, z: 7.4, scale: 0.9 },
  { x: 94.0, z: 8.6, scale: 0.95 },
  { x: 94.0, z: 9.6, scale: 0.86 },
  // Cozy pasture shortcut stones along Homestead -> Market bend
  { x: 12.8, z: 7.6, scale: 0.78 },
  { x: 14.0, z: 8.2, scale: 0.82 },
  { x: 23.0, z: 10.6, scale: 0.8 },
  { x: 24.4, z: 11.2, scale: 0.84 },
  { x: 57.6, z: 1.8, scale: 0.82 },
  { x: 59.0, z: 1.2, scale: 0.86 },
];

/** Draped cloth market awnings framing the wayside rest spot & Market entrance. */
export const MARKET_CLOTH_AWNINGS: MarketAwningDef[] = [
  { x: 31.8, z: 15.6, rotY: -0.35, width: 3.4, depth: 2.0, stripeA: '#df7857', stripeB: '#fff4df' },
  { x: 60.4, z: -6.8, rotY: 0.25, width: 3.2, depth: 1.9, stripeA: '#5f9e7e', stripeB: '#fff4df' },
  { x: 84.2, z: 4.8, rotY: -0.28, width: 3.4, depth: 2.0, stripeA: '#5b8fb9', stripeB: '#fff4df' },
];

/** Hanging festival pennant flag lines strung overhead across key valley thresholds. */
export const PENNANT_LINES: PennantLineDef[] = [
  // Homestead east exit arch
  { ax: 8.4, az: 3.8, bx: 10.4, bz: 8.8, height: 3.4, sag: 0.45, flags: 7 },
  // West side of Meadow Brook Bridge
  { ax: 44.2, az: 1.4, bx: 44.2, bz: 6.2, height: 3.4, sag: 0.4, flags: 7 },
  // East side of Meadow Brook Bridge
  { ax: 53.8, az: 1.4, bx: 53.8, bz: 6.2, height: 3.4, sag: 0.4, flags: 7 },
  // Oakhaven Market Square welcome banner
  { ax: 85.4, az: -0.2, bx: 87.2, bz: 5.4, height: 3.6, sag: 0.48, flags: 8 },
];

/** Directional wooden arrow signposts along the Homestead -> Bridge -> Market road. */
export const DIRECTIONAL_SIGNPOSTS: DirectionalSignDef[] = [
  {
    x: 11.8,
    z: 8.8,
    rotY: -0.3,
    arrows: [
      { dir: 'right', y: 1.32, color: '#e6be7e' },
      { dir: 'left', y: 0.98, color: '#cfa266' },
    ],
  },
  {
    x: 34.8,
    z: 7.4,
    rotY: 0.35,
    arrows: [
      { dir: 'right', y: 1.35, color: '#e6be7e' },
      { dir: 'left', y: 1.0, color: '#d4a86e' },
    ],
  },
  {
    x: 56.2,
    z: 2.2,
    rotY: -0.35,
    arrows: [
      { dir: 'right', y: 1.34, color: '#e6be7e' },
      { dir: 'left', y: 1.0, color: '#d4a86e' },
    ],
  },
  {
    x: 78.6,
    z: 2.4,
    rotY: -0.22,
    arrows: [
      { dir: 'right', y: 1.32, color: '#e6be7e' },
    ],
  },
];

// ---------- Split-Rail Pastoral Fences (Single Source of Truth for Mesh & Colliders) ----------
export const FENCE_SEGMENTS: FenceSegmentDef[] = [
  // Homestead flanking rails
  { x: -3.9, z: -4.95, rotY: 0 },
  { x: 3.9, z: -4.95, rotY: 0 },
  { x: -3.9, z: 5.15, rotY: 0 },
  // East winding road pasture border
  { x: 14.5, z: 5.2, rotY: -0.32 },
  { x: 17.0, z: 6.1, rotY: -0.32 },
  { x: 26.5, z: 9.2, rotY: -0.14 },
  { x: 29.2, z: 9.4, rotY: 0.08 },
  { x: 56.5, z: -2.0, rotY: 0.45 },
  { x: 75.0, z: -5.2, rotY: -0.22 },
  { x: 77.5, z: -4.6, rotY: -0.22 },
  // West winding meadow road border
  { x: -16.0, z: 6.8, rotY: -0.25 },
  { x: -18.5, z: 7.4, rotY: -0.25 },
  { x: -34.0, z: 4.8, rotY: 0.34 },
  { x: -55.0, z: -3.4, rotY: 0.38 },
  { x: -67.0, z: -7.8, rotY: 0.24 },
];

const FENCE_HALF_SPAN = 1.08;
const FENCE_COLLIDER_RADIUS = 0.095;
const GARDEN_BED_HALF_SIZE = 0.86; // Matches BED_SIZE = 1.72 in crops/gardenBed.ts

export const EXPANSION_BED_COORDS: { row: number; col: number }[] = [
  // East deed (16..19)
  { row: 1, col: 4 },
  { row: 1, col: 5 },
  { row: 2, col: 4 },
  { row: 2, col: 5 },
  // West deed (20..23)
  { row: 1, col: -2 },
  { row: 1, col: -1 },
  { row: 2, col: -2 },
  { row: 2, col: -1 },
];

export function getBedWorldCoords(bedId: number): Vec2 {
  if (bedId < 16) {
    const row = Math.floor(bedId / 4);
    const col = bedId % 4;
    return {
      x: GARDEN_ORIGIN.x + GRID_OFFSET + col * GRID_SPACING,
      z: GARDEN_ORIGIN.z + GRID_OFFSET + row * GRID_SPACING,
    };
  }
  const rc = EXPANSION_BED_COORDS[bedId - 16];
  if (!rc) return { x: GARDEN_ORIGIN.x, z: GARDEN_ORIGIN.z };
  return {
    x: GARDEN_ORIGIN.x + GRID_OFFSET + rc.col * GRID_SPACING,
    z: GARDEN_ORIGIN.z + GRID_OFFSET + rc.row * GRID_SPACING,
  };
}

// Pre-allocated 24 raised garden bed AABB colliders (toggled active when unlocked)
const gardenBedColliders: AabbCollider[] = [];
for (let i = 0; i < 24; i++) {
  const pos = getBedWorldCoords(i);
  gardenBedColliders.push({
    kind: 'aabb',
    id: `garden_bed_${i}`,
    x: pos.x,
    z: pos.z,
    halfW: GARDEN_BED_HALF_SIZE,
    halfD: GARDEN_BED_HALF_SIZE,
    active: false,
  });
}

// Dynamic Phase 2 optional colliders (toggled when built/planted)
const scarecrowCollider: CircleCollider & { active?: boolean } = {
  kind: 'circle',
  id: 'homestead_scarecrow',
  x: SCARECROW_POS.x,
  z: SCARECROW_POS.z,
  radius: 0.42,
};
const orchardColliders: CircleCollider[] = ORCHARD_POSITIONS.map((p, i) => ({
  kind: 'circle',
  id: `orchard_tree_${i}`,
  x: p.x,
  z: p.z,
  radius: 0.56,
}));
const artisanColliders: AabbCollider[] = ARTISAN_STATIONS.map((s) => ({
  kind: 'aabb',
  id: `artisan_${s.id}`,
  x: s.x,
  z: s.z,
  halfW: 0.62,
  halfD: 0.58,
  active: true,
}));
const archPostColliders: CircleCollider[] = [
  { kind: 'circle', id: 'decor_arch_w', x: FLOWER_ARCH_POS.x - 1.32, z: FLOWER_ARCH_POS.z, radius: 0.28 },
  { kind: 'circle', id: 'decor_arch_e', x: FLOWER_ARCH_POS.x + 1.32, z: FLOWER_ARCH_POS.z, radius: 0.28 },
];

const fenceColliders: CapsuleCollider[] = FENCE_SEGMENTS.map((s, idx) => {
  const cosR = Math.cos(s.rotY);
  const sinR = Math.sin(s.rotY);
  return {
    kind: 'capsule',
    id: `fence_${idx}`,
    ax: s.x - FENCE_HALF_SPAN * cosR,
    az: s.z + FENCE_HALF_SPAN * sinR,
    bx: s.x + FENCE_HALF_SPAN * cosR,
    bz: s.z - FENCE_HALF_SPAN * sinR,
    radius: FENCE_COLLIDER_RADIUS,
    jumpable: true,
    height: 0.72,
  };
});

// Dynamic tree trunk colliders registered by TerrainAndProps after instanced grove generation
let treeColliders: CircleCollider[] = [];

/** Registers the generated tree trunk circle colliders (replaces any previous list). */
export function setTreeColliders(colliders: CircleCollider[]): void {
  treeColliders = colliders;
}

/** Toggles whether a specific raised garden bed (0..23) blocks movement (active when built/unlocked). */
export function setGardenBedActiveById(bedId: number, active: boolean): void {
  if (bedId < 0 || bedId >= gardenBedColliders.length) return;
  gardenBedColliders[bedId].active = active;
}

/** Backward-compatible 4x4 helper. */
export function setGardenBedActive(row: number, col: number, active: boolean): void {
  if (row < 0 || row >= 4 || col < 0 || col >= 4) return;
  gardenBedColliders[row * 4 + col].active = active;
}

/** Syncs dynamic Phase 2 solid colliders when structures/trees change. */
export function setPhase2ColliderActive(
  scarecrowBuilt: boolean,
  orchardPlanted: boolean[],
  flowerArchBuilt: boolean
): void {
  // CircleCollider doesn't have an active flag in resolveCollisions — keep scarecrow/arch active safely via radius or tiny offset
  scarecrowCollider.radius = scarecrowBuilt ? 0.44 : 0.0;
  for (let i = 0; i < orchardColliders.length; i++) {
    orchardColliders[i].radius = orchardPlanted[i] ? 0.56 : 0.0;
  }
  archPostColliders[0].radius = flowerArchBuilt ? 0.28 : 0.0;
  archPostColliders[1].radius = flowerArchBuilt ? 0.28 : 0.0;
}

// ---------- Static Colliders ----------
export const COLLIDERS: WorldCollider[] = [
  // Homestead structures
  { kind: 'aabb', id: 'farmhouse', x: FARMHOUSE_POS.x, z: FARMHOUSE_POS.z, halfW: 3.55, halfD: 2.35 },
  { kind: 'circle', id: 'windmill', x: WINDMILL_POS.x, z: WINDMILL_POS.z, radius: 1.85 },
  { kind: 'circle', id: 'well', x: WELL_POS.x, z: WELL_POS.z, radius: 0.94 },
  { kind: 'aabb', id: 'compost', x: COMPOST_POS.x, z: COMPOST_POS.z, halfW: 0.7, halfD: 0.54 },
  { kind: 'aabb', id: 'beehive_0', x: BEEHIVE_POSITIONS[0].x, z: BEEHIVE_POSITIONS[0].z, halfW: 0.54, halfD: 0.54 },
  { kind: 'aabb', id: 'beehive_1', x: BEEHIVE_POSITIONS[1].x, z: BEEHIVE_POSITIONS[1].z, halfW: 0.54, halfD: 0.54 },
  { kind: 'circle', id: 'mailbox', x: MAILBOX_POS.x, z: MAILBOX_POS.z, radius: 0.36 },
  { kind: 'circle', id: 'campfire_ring', x: CAMPFIRE_POS.x, z: CAMPFIRE_POS.z, radius: 0.85 },
  scarecrowCollider,
  ...orchardColliders,
  ...artisanColliders,
  ...archPostColliders,

  // Raised garden beds (4x4 main grid + 2 expansion deeds = 24 beds)
  ...gardenBedColliders,

  // Split-rail pastoral fences (low enough to jump cleanly over!)
  ...fenceColliders,

  // Sittable village benches
  ...VILLAGE_BENCHES.map((b) => ({
    kind: 'circle' as const,
    id: b.id,
    x: b.x,
    z: b.z,
    radius: 0.82,
  })),

  // Delivery Port pier crate stack & mooring post
  { kind: 'aabb', id: 'delivery_crates', x: DELIVERY_PORT_POS.x + 1.4, z: DELIVERY_PORT_POS.z - 1.2, halfW: 0.95, halfD: 0.85 },
  { kind: 'circle', id: 'delivery_post', x: DELIVERY_PORT_POS.x + 0.9, z: DELIVERY_PORT_POS.z + 1.6, radius: 0.35 },

  // Abandoned Stone Shrine pillars & altar pedestal
  { kind: 'circle', id: 'shrine_altar', x: SHRINE_POS.x, z: SHRINE_POS.z, radius: 1.05 },
  { kind: 'circle', id: 'shrine_pillar_w', x: SHRINE_POS.x - 2.3, z: SHRINE_POS.z + 1.2, radius: 0.45 },
  { kind: 'circle', id: 'shrine_pillar_e', x: SHRINE_POS.x + 2.3, z: SHRINE_POS.z + 1.2, radius: 0.45 },

  // Waterfall Overlook cliff wall & basin
  { kind: 'aabb', id: 'waterfall_cliff', x: WATERFALL_POS.x, z: WATERFALL_POS.z - 1.4, halfW: 5.2, halfD: 2.6 },
  { kind: 'circle', id: 'waterfall_basin', x: WATERFALL_POS.x, z: WATERFALL_POS.z + 2.2, radius: 3.1 },

  // Cliffside Picnic Spot basket & framing boulder
  { kind: 'circle', id: 'picnic_basket', x: PICNIC_POS.x - 0.55, z: PICNIC_POS.z - 0.45, radius: 0.45 },
  { kind: 'circle', id: 'picnic_boulder', x: PICNIC_POS.x - 2.8, z: PICNIC_POS.z - 1.8, radius: 1.15 },

  // Oakhaven Market Square
  { kind: 'aabb', id: 'market_stall', x: MARKET_STALL_POS.x, z: MARKET_STALL_POS.z, halfW: 1.85, halfD: 1.05 },
  { kind: 'aabb', id: 'market_side_east', x: MARKET_SIDE_STALL_EAST.x, z: MARKET_SIDE_STALL_EAST.z, halfW: 1.15, halfD: 1.45 },
  { kind: 'aabb', id: 'market_side_west', x: MARKET_SIDE_STALL_WEST.x, z: MARKET_SIDE_STALL_WEST.z, halfW: 1.25, halfD: 1.05 },

  // Scenic Village Cottages
  ...VILLAGE_COTTAGES.map((c) => ({
    kind: 'aabb' as const,
    id: c.id,
    x: c.x,
    z: c.z,
    halfW: 2.9,
    halfD: 2.1,
  })),

  // Barnaby's Timber Workshop
  { kind: 'aabb', id: 'workshop_building', x: WORKSHOP_BUILDING_POS.x, z: WORKSHOP_BUILDING_POS.z, halfW: 3.45, halfD: 2.55 },
  { kind: 'aabb', id: 'workshop_lumber', x: WORKSHOP_LUMBER_POS.x, z: WORKSHOP_LUMBER_POS.z, halfW: 1.25, halfD: 1.45 },

  // Ancient Heart-Tree & Pond shoreline
  { kind: 'circle', id: 'heart_tree_trunk', x: HEART_TREE_POS.x, z: HEART_TREE_POS.z, radius: 2.25 },
  { kind: 'circle', id: 'pond_water', x: POND_POS.x, z: POND_POS.z, radius: POND_RADIUS, exemptBridge: true },

  // Cozy roadside low stone walls (capsule, low & jumpable)
  ...LOW_STONE_WALLS.map((w, idx) => {
    const half = w.length * 0.5;
    const c = Math.cos(w.rotY);
    const s = Math.sin(w.rotY);
    return {
      kind: 'capsule' as const,
      id: `stone_wall_${idx}`,
      ax: w.x - half * c,
      az: w.z + half * s,
      bx: w.x + half * c,
      bz: w.z - half * s,
      radius: 0.34,
      jumpable: true,
      height: 0.72,
    };
  }),

  // Roadside wooden barrels
  ...ROADSIDE_BARRELS.map((b, idx) => ({
    kind: 'circle' as const,
    id: `road_barrel_${idx}`,
    x: b.x,
    z: b.z,
    radius: 0.36 * (b.scale ?? 1),
    jumpable: true,
    height: 0.78,
  })),

  // Roadside flower boxes
  ...ROADSIDE_FLOWER_BOXES.map((f, idx) => ({
    kind: 'circle' as const,
    id: `road_flowerbox_${idx}`,
    x: f.x,
    z: f.z,
    radius: 0.56,
    jumpable: true,
    height: 0.62,
  })),

  // Roadside hay bales
  ...ROADSIDE_HAY_BALES.map((h, idx) => ({
    kind: 'circle' as const,
    id: `road_hay_${idx}`,
    x: h.x,
    z: h.z,
    radius: 0.68,
    jumpable: true,
    height: 0.92,
  })),

  // Market cloth awning corner posts
  ...MARKET_CLOTH_AWNINGS.flatMap((a, idx) => {
    const c = Math.cos(a.rotY);
    const s = Math.sin(a.rotY);
    const hw = a.width * 0.5 - 0.14;
    const hd = a.depth * 0.5 - 0.14;
    const corners: Array<[number, number]> = [
      [-hw, -hd],
      [hw, -hd],
      [-hw, hd],
      [hw, hd],
    ];
    return corners.map(([lx, lz], ci) => ({
      kind: 'circle' as const,
      id: `awning_${idx}_post_${ci}`,
      x: a.x + lx * c + lz * s,
      z: a.z - lx * s + lz * c,
      radius: 0.16,
    }));
  }),

  // Hanging pennant line end poles
  ...PENNANT_LINES.flatMap((p, idx) => [
    { kind: 'circle' as const, id: `pennant_${idx}_a`, x: p.ax, z: p.az, radius: 0.14 },
    { kind: 'circle' as const, id: `pennant_${idx}_b`, x: p.bx, z: p.bz, radius: 0.14 },
  ]),

  // Directional wooden arrow signposts
  ...DIRECTIONAL_SIGNPOSTS.map((d, idx) => ({
    kind: 'circle' as const,
    id: `dir_sign_${idx}`,
    x: d.x,
    z: d.z,
    radius: 0.22,
  })),
];

// ---------- Math Helpers ----------

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-6) return wx * wx + wz * wz;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return dx * dx + dz * dz;
}

function minPathEdgeDistance(x: number, z: number, surfaceFilter?: 'cobble' | 'dirt'): number {
  let best = Infinity;
  for (let s = 0; s < PATH_SEGMENTS.length; s++) {
    const seg = PATH_SEGMENTS[s];
    if (surfaceFilter && seg.surface !== surfaceFilter) continue;
    const pts = seg.points;
    const halfW = seg.width * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = Math.sqrt(distToSegmentSq(x, z, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z)) - halfW;
      if (d < best) best = d;
    }
  }
  return best;
}

/** True when (x, z) is on the meadow brook water channel (excluding the east wooden bridge). */
export function isInBrook(x: number, z: number, margin = 0): boolean {
  if (z < BROOK_Z_MIN - margin || z > BROOK_Z_MAX + margin) return false;
  const cx = getBrookCenterX(z);
  return Math.abs(x - cx) <= BROOK_HALF_WIDTH + margin;
}

/** True when (x, z) is on either the Heart-Tree pond bridge or the east meadow brook bridge. */
export function isOnBridge(x: number, z: number): boolean {
  const onPondBridge =
    x >= BRIDGE_RECT.minX &&
    x <= BRIDGE_RECT.maxX &&
    z >= BRIDGE_RECT.minZ &&
    z <= BRIDGE_RECT.maxZ;
  if (onPondBridge) return true;
  return (
    x >= EAST_BRIDGE_RECT.minX &&
    x <= EAST_BRIDGE_RECT.maxX &&
    z >= EAST_BRIDGE_RECT.minZ &&
    z <= EAST_BRIDGE_RECT.maxZ
  );
}

/** Returns true when (x, z) lies within `margin` meters of any road/path edge. */
export function isNearPath(x: number, z: number, margin = 0.8): boolean {
  return minPathEdgeDistance(x, z) <= margin;
}

/**
 * Returns true when (x, z) is inside any cleared gameplay space (garden plot, plazas,
 * building footprints, brook, pond, Heart-Tree shrine, or interact anchors) so trees/props
 * never crowd sightlines or spawn in the player's way.
 */
export function isInsideClearZone(x: number, z: number, margin = 0.8): boolean {
  // Wide open homestead meadow clearing (keeps farmhouse, garden & windmill bright and sunlit)
  if (Math.abs(x) <= 7.2 + margin && Math.abs(z) <= 6.2 + margin) return true;
  if (Math.abs(x) <= 8.6 + margin && z >= -13.5 - margin && z <= 9.2 + margin) return true;
  // Windmill, well, compost, beehives, mailbox
  if (Math.hypot(x - WINDMILL_POS.x, z - WINDMILL_POS.z) <= 5.2 + margin) return true;
  if (Math.hypot(x - WELL_POS.x, z - WELL_POS.z) <= 2.8 + margin) return true;
  if (Math.hypot(x - COMPOST_POS.x, z - COMPOST_POS.z) <= 2.5 + margin) return true;
  if (Math.hypot(x - BEEHIVE_POSITIONS[0].x, z - BEEHIVE_POSITIONS[0].z) <= 2.4 + margin) return true;
  if (Math.hypot(x - BEEHIVE_POSITIONS[1].x, z - BEEHIVE_POSITIONS[1].z) <= 2.4 + margin) return true;
  if (Math.hypot(x - MAILBOX_POS.x, z - MAILBOX_POS.z) <= 1.8 + margin) return true;
  // Scenic meadow brook & east bridge
  if (isInBrook(x, z, 1.4 + margin)) return true;
  if (
    x >= EAST_BRIDGE_RECT.minX - 1.5 - margin &&
    x <= EAST_BRIDGE_RECT.maxX + 1.5 + margin &&
    z >= EAST_BRIDGE_RECT.minZ - 1.5 - margin &&
    z <= EAST_BRIDGE_RECT.maxZ + 1.5 + margin
  ) {
    return true;
  }
  // Scenic background cottages
  for (const c of VILLAGE_COTTAGES) {
    if (Math.hypot(x - c.x, z - c.z) <= 5.2 + margin) return true;
  }
  // Oakhaven Market Square plaza + stalls
  if (Math.hypot(x - MARKET_PLAZA_CENTER.x, z - MARKET_PLAZA_CENTER.z) <= MARKET_PLAZA_RADIUS + 2.4 + margin) {
    return true;
  }
  if (Math.abs(x - MARKET_STALL_POS.x) <= 5.8 + margin && z >= MARKET_STALL_POS.z - 4.0 - margin && z <= MARKET_STALL_POS.z + 4.5 + margin) {
    return true;
  }
  // Barnaby's Timber Workshop clearing + porch + lumber
  if (Math.hypot(x - ZONES.workshop.center.x, z - ZONES.workshop.center.z) <= 9.6 + margin) return true;
  if (x >= WORKSHOP_LUMBER_POS.x - 2.8 - margin && x <= WORKSHOP_BUILDING_POS.x + 6.0 + margin && z >= WORKSHOP_BUILDING_POS.z - 4.5 - margin && z <= WORKSHOP_BUILDING_POS.z + 6.0 + margin) {
    return true;
  }
  // Heart-Tree clearing + pond + bridge
  if (Math.hypot(x - HEART_TREE_POS.x, z - (HEART_TREE_POS.z + 2.5)) <= 10.8 + margin) return true;
  if (Math.hypot(x - POND_POS.x, z - POND_POS.z) <= POND_RADIUS + 2.4 + margin) return true;
  if (
    x >= BRIDGE_RECT.minX - 1.4 - margin &&
    x <= BRIDGE_RECT.maxX + 1.4 + margin &&
    z >= BRIDGE_RECT.minZ - 1.4 - margin &&
    z <= BRIDGE_RECT.maxZ + 1.4 + margin
  ) {
    return true;
  }
  // Keep villager spots & signposts unobstructed
  for (const spot of Object.values(VILLAGER_SPOTS)) {
    if (Math.hypot(x - spot.x, z - spot.z) <= 2.2 + margin) return true;
  }
  for (const sign of SIGNPOSTS) {
    if (Math.hypot(x - sign.x, z - sign.z) <= 1.8 + margin) return true;
  }
  // Phase 1 cozy spots & landmarks
  if (Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) <= 2.6 + margin) return true;
  if (Math.hypot(x - DELIVERY_PORT_POS.x, z - DELIVERY_PORT_POS.z) <= 5.2 + margin) return true;
  if (Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z) <= 6.8 + margin) return true;
  if (Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z) <= 8.2 + margin) return true;
  if (Math.hypot(x - PICNIC_POS.x, z - PICNIC_POS.z) <= 6.0 + margin) return true;
  for (const b of VILLAGE_BENCHES) {
    if (Math.hypot(x - b.x, z - b.z) <= 1.8 + margin) return true;
  }
  return false;
}

/**
 * Valley elevation in meters (Y-up).
 * Perfectly flat (0) across the sunlit walkable pastoral valley bowl so roads, beds, and buildings
 * sit grounded with zero floating, sweeping smoothly up into wide rolling green meadows & hills
 * around the perimeter.
 */
export function getTerrainHeight(x: number, z: number): number {
  const flatMinX = WORLD_BOUNDS.minX + 10; // -114
  const flatMaxX = WORLD_BOUNDS.maxX - 10; //  114
  const flatMinZ = WORLD_BOUNDS.minZ + 10; // -126
  const flatMaxZ = WORLD_BOUNDS.maxZ - 10; //   46

  const dx = x < flatMinX ? flatMinX - x : x > flatMaxX ? x - flatMaxX : 0;
  const dz = z < flatMinZ ? flatMinZ - z : z > flatMaxZ ? z - flatMaxZ : 0;
  const rimDist = Math.hypot(dx, dz);
  if (rimDist <= 0.001) return 0;

  // Sweeping S-curve rolling pastoral hills rising smoothly over 42m
  const t = Math.min(1, rimDist / 42);
  const smooth = t * t * (3 - 2 * t);
  const secondary = Math.min(1, Math.max(0, (rimDist - 16) / 40));
  const undulation =
    1.0 +
    0.32 * Math.sin(x * 0.055 + 0.7) +
    0.26 * Math.cos(z * 0.06 - 0.5) +
    0.16 * Math.sin((x + z) * 0.038);
  return (smooth * 12.5 + secondary * secondary * 8.5) * Math.max(0.5, undulation);
}

/** Returns ground surface type for procedural footstep audio. */
export function getSurfaceAt(x: number, z: number): 'grass' | 'stone' | 'wood' {
  if (isOnBridge(x, z)) return 'wood';
  // Farmhouse & Workshop porch aprons
  if (Math.abs(x - FARMHOUSE_POS.x) <= 3.6 && z >= FARMHOUSE_POS.z + 2.3 && z <= FARMHOUSE_POS.z + 3.6) return 'wood';
  if (Math.abs(x - WORKSHOP_BUILDING_POS.x) <= 3.5 && z >= WORKSHOP_BUILDING_POS.z + 2.4 && z <= WORKSHOP_BUILDING_POS.z + 4.0) return 'wood';
  // Oakhaven Market Square cobble plaza
  if (Math.hypot(x - MARKET_PLAZA_CENTER.x, z - MARKET_PLAZA_CENTER.z) <= MARKET_PLAZA_RADIUS) {
    return 'stone';
  }
  // Heart-Tree mossy shrine apron
  if (Math.hypot(x - HEART_TREE_INTERACT_POS.x, z - HEART_TREE_INTERACT_POS.z) <= 4.2) {
    return 'stone';
  }
  // Cobblestone village lanes
  if (minPathEdgeDistance(x, z, 'cobble') <= 0.15) return 'stone';
  // Delivery Port wooden pier
  if (Math.abs(x - DELIVERY_PORT_PIER_CENTER.x) <= 2.6 && Math.abs(z - DELIVERY_PORT_PIER_CENTER.z) <= 1.8) {
    return 'wood';
  }
  return 'grass';
}

/** Returns 0..1 spatialized river/bridge/pond/waterfall ambient volume based on proximity. */
export function getWaterAmbienceVolume(x: number, z: number): number {
  let best = 0;
  // Meadow brook & east bridge
  if (z >= BROOK_Z_MIN - 14 && z <= BROOK_Z_MAX + 14) {
    const cx = getBrookCenterX(Math.max(BROOK_Z_MIN, Math.min(BROOK_Z_MAX, z)));
    const dz = z < BROOK_Z_MIN ? BROOK_Z_MIN - z : z > BROOK_Z_MAX ? z - BROOK_Z_MAX : 0;
    const d = Math.hypot(x - cx, dz);
    if (d < 22) best = Math.max(best, Math.pow(1 - d / 22, 1.4));
  }
  // Heart-Tree Pond
  const pondDist = Math.hypot(x - POND_POS.x, z - POND_POS.z);
  if (pondDist < 16) {
    best = Math.max(best, Math.pow(1 - pondDist / 16, 1.5) * 0.72);
  }
  // Waterfall Overlook (stronger rushing cascade sound)
  const fallDist = Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z);
  if (fallDist < 24) {
    best = Math.max(best, Math.pow(1 - fallDist / 24, 1.3) * 1.15);
  }
  return Math.min(1, best);
}

/** Returns the zone containing (x, z), picking the closest center if radii overlap. */
export function getZoneAt(x: number, z: number): ZoneDef | null {
  let best: ZoneDef | null = null;
  let bestScore = Infinity;
  for (const zone of Object.values(ZONES)) {
    const d = Math.hypot(x - zone.center.x, z - zone.center.z);
    if (d <= zone.radius && d < bestScore) {
      bestScore = d;
      best = zone;
    }
  }
  return best;
}

const resolvedOut: Vec2 = { x: 0, z: 0 };

function resolveAgainstColliderList(
  list: WorldCollider[],
  rx: number,
  rz: number,
  r: number,
  onBridge: boolean,
  jumpY: number
): void {
  let x = rx;
  let z = rz;

  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.jumpable && jumpY >= (c.height ?? 0.72)) continue;
    if (c.kind === 'circle') {
      if (c.radius <= 0) continue;
      if (c.exemptBridge && onBridge) continue;
      const dx = x - c.x;
      const dz = z - c.z;
      const distSq = dx * dx + dz * dz;
      const minDist = c.radius + r;
      if (distSq < minDist * minDist) {
        if (distSq > 1e-10) {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          z += minDist;
        }
      }
    } else if (c.kind === 'aabb') {
      if (c.active === false) continue;
      const clampedX = Math.max(c.x - c.halfW, Math.min(x, c.x + c.halfW));
      const clampedZ = Math.max(c.z - c.halfD, Math.min(z, c.z + c.halfD));
      const dx = x - clampedX;
      const dz = z - clampedZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = r - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          const left = Math.abs(x - (c.x - c.halfW));
          const right = Math.abs(c.x + c.halfW - x);
          const top = Math.abs(z - (c.z - c.halfD));
          const bottom = Math.abs(c.z + c.halfD - z);
          const m = Math.min(left, right, top, bottom);
          if (m === left) x = c.x - c.halfW - r;
          else if (m === right) x = c.x + c.halfW + r;
          else if (m === top) z = c.z - c.halfD - r;
          else z = c.z + c.halfD + r;
        }
      }
    } else {
      // Capsule segment vs circle (exact rotated split-rail fences)
      const vx = c.bx - c.ax;
      const vz = c.bz - c.az;
      const lenSq = vx * vx + vz * vz;
      const t =
        lenSq > 1e-6
          ? Math.max(0, Math.min(1, ((x - c.ax) * vx + (z - c.az) * vz) / lenSq))
          : 0;
      const cx = c.ax + t * vx;
      const cz = c.az + t * vz;
      const dx = x - cx;
      const dz = z - cz;
      const distSq = dx * dx + dz * dz;
      const minDist = c.radius + r;
      if (distSq < minDist * minDist) {
        if (distSq > 1e-10) {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          // Normal perpendicular to segment when centered directly on rail
          const segLen = Math.sqrt(lenSq) || 1;
          x += (-vz / segLen) * minDist;
          z += (vx / segLen) * minDist;
        }
      }
    }
  }

  resolvedOut.x = x;
  resolvedOut.z = z;
}

/**
 * Resolves circle-vs-world-bounds, circle-vs-circle (props, pond shoreline, tree trunks),
 * circle-vs-AABB (buildings, stalls, raised garden beds), and circle-vs-capsule (fences).
 * When `jumpY` clears a low `jumpable` collider's height, it is skipped cleanly.
 * Reuses a shared `{ x, z }` result object to avoid per-frame allocations.
 */
export function resolveCollisions(x: number, z: number, radius = 0.48, jumpY = 0): Vec2 {
  let rx = x;
  let rz = z;
  const r = Math.max(0.1, radius);

  for (let pass = 0; pass < 3; pass++) {
    const onBridge = isOnBridge(rx, rz);

    resolveAgainstColliderList(COLLIDERS, rx, rz, r, onBridge, jumpY);
    rx = resolvedOut.x;
    rz = resolvedOut.z;

    if (treeColliders.length > 0) {
      resolveAgainstColliderList(treeColliders, rx, rz, r, onBridge, jumpY);
      rx = resolvedOut.x;
      rz = resolvedOut.z;
    }

    // Clamp cleanly inside walkable valley perimeter
    rx = Math.max(WORLD_BOUNDS.minX + r, Math.min(WORLD_BOUNDS.maxX - r, rx));
    rz = Math.max(WORLD_BOUNDS.minZ + r, Math.min(WORLD_BOUNDS.maxZ - r, rz));
  }

  resolvedOut.x = rx;
  resolvedOut.z = rz;
  return resolvedOut;
}

/**
 * Moves a circle from `(fromX, fromZ)` by `(dx, dz)` using separate X then Z collision
 * resolution for smooth, snag-free wall-sliding along fences, buildings, stalls, raised beds,
 * tree trunks, and the pond shoreline.
 */
export function resolveMovement(
  fromX: number,
  fromZ: number,
  dx: number,
  dz: number,
  radius = 0.48,
  jumpY = 0
): Vec2 {
  let rx = fromX;
  let rz = fromZ;

  if (Math.abs(dx) > 1e-6) {
    const stepX = resolveCollisions(rx + dx, rz, radius, jumpY);
    rx = stepX.x;
    rz = stepX.z;
  }
  if (Math.abs(dz) > 1e-6) {
    const stepZ = resolveCollisions(rx, rz + dz, radius, jumpY);
    rx = stepZ.x;
    rz = stepZ.z;
  }
  if (Math.abs(dx) <= 1e-6 && Math.abs(dz) <= 1e-6) {
    return resolveCollisions(rx, rz, radius, jumpY);
  }

  resolvedOut.x = rx;
  resolvedOut.z = rz;
  return resolvedOut;
}
