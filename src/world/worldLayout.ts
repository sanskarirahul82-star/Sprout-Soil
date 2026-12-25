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
}

export interface AabbCollider {
  kind: 'aabb';
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export type WorldCollider = CircleCollider | AabbCollider;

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

// ---------- Authoritative Expanded Valley Bounds & Spawn ----------
export const WORLD_BOUNDS: RectBounds = {
  minX: -66,
  maxX: 66,
  minZ: -74,
  maxZ: 34,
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

// ---------- Zone Registry (Spread Across Sunlit Pastoral Valley) ----------
export const ZONES: Record<ZoneId, ZoneDef> = {
  homestead: {
    id: 'homestead',
    name: "Rowan's Homestead",
    center: { x: 0, z: 0 },
    radius: 16,
  },
  market: {
    id: 'market',
    name: 'Oakhaven Market Square',
    center: { x: 44, z: 2 },
    radius: 14.5,
  },
  workshop: {
    id: 'workshop',
    name: "Barnaby's Timber Workshop",
    center: { x: -42, z: -3 },
    radius: 13.5,
  },
  heart_tree: {
    id: 'heart_tree',
    name: 'Ancient Heart-Tree & Pond',
    center: { x: 0, z: -52 },
    radius: 16,
  },
};

// ---------- Zone 1: Rowan's Homestead ----------
export const FARMHOUSE_POS: Vec2 = { x: 0, z: -8.8 };
export const GARDEN_ORIGIN: Vec2 = { x: 0, z: 0 };
export const WINDMILL_POS: Vec2 = { x: 10.6, z: -7.2 };
export const WELL_POS: Vec2 = { x: -7.8, z: 4.2 };
export const COMPOST_POS: Vec2 = { x: 5.8, z: 4.2 };
export const BEEHIVE_POSITIONS: Vec2[] = [
  { x: -6.2, z: -0.6 },
  { x: -6.2, z: 1.8 },
];
export const MAILBOX_POS: Vec2 = { x: 3.8, z: 6.6 };
export const HOMESTEAD_SIGN_POS: Vec2 = { x: -2.6, z: 7.2 };

// ---------- Zone 2: Oakhaven Market Square ----------
export const MARKET_PLAZA_CENTER: Vec2 = { x: 44, z: 2 };
export const MARKET_PLAZA_RADIUS = 7.4;
export const MARKET_STALL_POS: Vec2 = { x: 44.5, z: -2.5 };
export const MARKET_INTERACT_POS: Vec2 = { x: 44.5, z: -0.3 };
export const MARKET_SIGN_POS: Vec2 = { x: 34.0, z: 5.2 };

// Side stalls framing the plaza perimeter (clear of center & main road)
export const MARKET_SIDE_STALL_EAST: Vec2 = { x: 49.8, z: -0.2 };
export const MARKET_SIDE_STALL_WEST: Vec2 = { x: 39.2, z: -2.2 };

// ---------- Zone 3: Barnaby's Timber Workshop ----------
export const WORKSHOP_BUILDING_POS: Vec2 = { x: -42.8, z: -7.2 };
export const WORKSHOP_INTERACT_POS: Vec2 = { x: -42.0, z: -3.2 };
export const WORKSHOP_SIGN_POS: Vec2 = { x: -31.8, z: 2.0 };
export const WORKSHOP_LUMBER_POS: Vec2 = { x: -48.2, z: -4.4 };

// ---------- Zone 4: Ancient Heart-Tree & Pond ----------
export const HEART_TREE_POS: Vec2 = { x: 0, z: -55.5 };
export const HEART_TREE_INTERACT_POS: Vec2 = { x: 0, z: -51.0 };
export const POND_POS: Vec2 = { x: -9.0, z: -48.5 };
export const POND_RADIUS = 5.0;
export const BRIDGE_RECT: RectBounds = {
  minX: -6.0,
  maxX: -2.8,
  minZ: -49.2,
  maxZ: -43.8,
};
export const HEART_TREE_SIGN_POS: Vec2 = { x: 3.4, z: -41.5 };

// ---------- Scenic Meadow Brook & Wooden Bridge (on East Market Road) ----------
export const BROOK_X_CENTER = 24.5;
export const BROOK_HALF_WIDTH = 2.05;
export const BROOK_Z_MIN = -22;
export const BROOK_Z_MAX = 26;
export const EAST_BRIDGE_RECT: RectBounds = {
  minX: 21.3,
  maxX: 27.7,
  minZ: 1.5,
  maxZ: 5.5,
};

/** Returns the meandering X centerline of the sunlit meadow brook at coordinate `z`. */
export function getBrookCenterX(z: number): number {
  return BROOK_X_CENTER + Math.sin((z - 3.5) * 0.14) * 2.2;
}

// ---------- Villager Anchors ----------
export const VILLAGER_SPOTS: Record<VillagerId, VillagerSpot> = {
  sora: { x: 44.5, z: -1.1, yaw: 0 },
  barnaby: { x: -40.4, z: -3.8, yaw: 0.45 },
  mei: { x: 4.2, z: -50.2, yaw: -0.68 },
  kiki: { x: -4.2, z: -43.0, yaw: 0.55 },
};

// ---------- Connected Scenic Paths Linking All 4 Zones ----------
export const PATH_SEGMENTS: PathSegmentDef[] = [
  {
    id: 'homestead_entry',
    surface: 'cobble',
    width: 2.7,
    points: [
      { x: 0, z: 4.6 },
      { x: 0, z: 6.8 },
      { x: 0, z: 9.8 },
    ],
  },
  {
    id: 'homestead_to_market',
    surface: 'cobble',
    width: 2.6,
    points: [
      { x: 0, z: 5.8 },
      { x: 3.4, z: 5.2 },
      { x: 8.6, z: 5.4 },
      { x: 15.6, z: 4.2 },
      { x: 21.5, z: 3.5 },
      { x: 27.5, z: 3.5 },
      { x: 33.4, z: 3.1 },
      { x: 39.2, z: 2.4 },
      { x: 44.0, z: 2.0 },
    ],
  },
  {
    id: 'homestead_to_workshop',
    surface: 'dirt',
    width: 2.5,
    points: [
      { x: 0, z: 5.8 },
      { x: -6.2, z: 6.6 },
      { x: -13.0, z: 5.8 },
      { x: -19.8, z: 3.6 },
      { x: -26.5, z: 1.5 },
      { x: -33.2, z: -0.4 },
      { x: -38.8, z: -2.2 },
      { x: -42.0, z: -3.0 },
    ],
  },
  {
    id: 'homestead_to_heart_tree_east',
    surface: 'cobble',
    width: 2.5,
    points: [
      { x: 8.6, z: 5.4 },
      { x: 13.0, z: 1.8 },
      { x: 15.2, z: -4.2 },
      { x: 15.0, z: -12.0 },
      { x: 12.6, z: -20.0 },
      { x: 8.2, z: -28.0 },
      { x: 3.4, z: -35.8 },
      { x: 0.8, z: -43.2 },
      { x: 0, z: -50.2 },
    ],
  },
  {
    id: 'homestead_to_heart_tree_west',
    surface: 'dirt',
    width: 2.1,
    points: [
      { x: -7.8, z: 1.0 },
      { x: -11.5, z: -6.0 },
      { x: -12.8, z: -15.5 },
      { x: -11.2, z: -26.5 },
      { x: -7.8, z: -35.8 },
      { x: -4.4, z: -43.0 },
      { x: -4.4, z: -46.6 },
      { x: -2.2, z: -49.2 },
      { x: 0, z: -50.6 },
    ],
  },
  {
    id: 'meadow_south_loop',
    surface: 'dirt',
    width: 1.9,
    points: [
      { x: -13.0, z: 5.8 },
      { x: -6.4, z: 11.8 },
      { x: 0, z: 9.8 },
      { x: 7.5, z: 12.4 },
      { x: 15.6, z: 10.6 },
      { x: 21.5, z: 3.5 },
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
  // Roads & brook bridge
  { x: 10.8, z: 2.2, zone: 'homestead' },
  { x: 20.6, z: 1.4, zone: 'market' },
  { x: 28.4, z: 1.4, zone: 'market' },
  { x: 35.8, z: 1.4, zone: 'market' },
  { x: -15.2, z: 2.8, zone: 'workshop' },
  { x: -26.8, z: -0.4, zone: 'workshop' },
  { x: 13.4, z: -16.8, zone: 'heart_tree' },
  { x: 7.2, z: -29.8, zone: 'heart_tree' },
  { x: 2.6, z: -41.0, zone: 'heart_tree' },
  // Oakhaven Market Square
  { x: 40.4, z: -0.2, zone: 'market' },
  { x: 48.0, z: -0.2, zone: 'market' },
  { x: 41.2, z: 6.0, zone: 'market' },
  { x: 47.4, z: 5.4, zone: 'market' },
  // Barnaby's Timber Workshop
  { x: -38.0, z: 0.4, zone: 'workshop' },
  { x: -45.8, z: -2.4, zone: 'workshop' },
  { x: -41.4, z: 2.2, zone: 'workshop' },
  // Ancient Heart-Tree & Pond
  { x: -2.6, z: -50.8, zone: 'heart_tree' },
  { x: 3.6, z: -48.6, zone: 'heart_tree' },
  { x: -1.8, z: -43.4, zone: 'heart_tree' },
  { x: 5.6, z: -53.8, zone: 'heart_tree' },
];

// ---------- Wooden Signposts (Zones + Scenic Crossroads) ----------
export const SIGNPOSTS: SignpostDef[] = [
  {
    id: 'sign_homestead',
    x: HOMESTEAD_SIGN_POS.x,
    z: HOMESTEAD_SIGN_POS.z,
    yaw: 0.14,
    title: "Rowan's Homestead",
    text: 'East across the meadow bridge: Oakhaven Market Square · West: Barnaby’s Timber Workshop · North: Ancient Heart-Tree & Pond.',
  },
  {
    id: 'sign_crossroads_east',
    x: 17.8,
    z: 6.2,
    yaw: -0.28,
    title: 'Meadow Brook Crossing',
    text: 'Cross the arched footbridge east to reach Oakhaven Market Square, or wander north through the wildflowers toward the Heart-Tree.',
  },
  {
    id: 'sign_crossroads_west',
    x: -18.2,
    z: 5.8,
    yaw: 0.3,
    title: 'Timberline Trail',
    text: 'Follow the warm dirt lane west through open clover meadows to Barnaby’s Timber Workshop.',
  },
  {
    id: 'sign_crossroads_north',
    x: 11.4,
    z: -24.4,
    yaw: -0.42,
    title: 'Heart-Tree Path',
    text: 'Continue north along the stone path past the meadow flowers to visit Mei, Kiki, and the Ancient Heart-Tree.',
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

// ---------- Wandering Background Townsfolk ----------
export const TOWNSFOLK_ROUTES: TownsfolkRouteDef[] = [
  {
    id: 'town_pip',
    name: 'Pip',
    coat: '#d98a4e',
    accent: '#fff3d6',
    hair: '#6b422a',
    skin: '#f8dbc4',
    hat: 'cap',
    speed: 1.55,
    pauseSeconds: 3.4,
    waypoints: [
      { x: 42.2, z: 0.4 },
      { x: 47.6, z: 0.8 },
      { x: 46.8, z: 4.8 },
      { x: 41.2, z: 4.2 },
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
    speed: 1.35,
    pauseSeconds: 4.2,
    waypoints: [
      { x: 39.0, z: 2.6 },
      { x: 32.0, z: 3.2 },
      { x: 24.5, z: 3.5 },
      { x: 18.0, z: 3.9 },
      { x: 24.5, z: 3.5 },
      { x: 32.0, z: 3.2 },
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
    speed: 1.45,
    pauseSeconds: 3.8,
    waypoints: [
      { x: -37.2, z: -1.8 },
      { x: -29.0, z: 0.8 },
      { x: -20.5, z: 3.3 },
      { x: -29.0, z: 0.8 },
    ],
  },
  {
    id: 'town_lina',
    name: 'Lina',
    coat: '#b8769c',
    accent: '#f7efd8',
    hair: '#3e3338',
    skin: '#fbe4d4',
    hat: 'kerchief',
    speed: 1.3,
    pauseSeconds: 4.5,
    waypoints: [
      { x: 14.8, z: -4.2 },
      { x: 12.6, z: -19.8 },
      { x: 7.4, z: -29.4 },
      { x: 1.2, z: -41.2 },
      { x: 7.4, z: -29.4 },
      { x: 12.6, z: -19.8 },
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
    speed: 1.9,
    pauseSeconds: 2.6,
    waypoints: [
      { x: 5.5, z: 6.2 },
      { x: 11.4, z: 5.0 },
      { x: 15.2, z: 9.8 },
      { x: 7.2, z: 11.8 },
      { x: 0.4, z: 9.4 },
      { x: -5.8, z: 10.6 },
      { x: -11.6, z: 6.2 },
      { x: -5.8, z: 6.5 },
    ],
  },
];

// ---------- Static Colliders ----------
// Individual garden beds are intentionally non-colliding so Rowan glides cleanly across the 4x4 plot.
export const COLLIDERS: WorldCollider[] = [
  // Homestead structures
  { kind: 'aabb', id: 'farmhouse', x: FARMHOUSE_POS.x, z: FARMHOUSE_POS.z, halfW: 3.55, halfD: 2.35 },
  { kind: 'circle', id: 'windmill', x: WINDMILL_POS.x, z: WINDMILL_POS.z, radius: 1.85 },
  { kind: 'circle', id: 'well', x: WELL_POS.x, z: WELL_POS.z, radius: 0.94 },
  { kind: 'aabb', id: 'compost', x: COMPOST_POS.x, z: COMPOST_POS.z, halfW: 0.7, halfD: 0.54 },
  { kind: 'aabb', id: 'beehive_0', x: BEEHIVE_POSITIONS[0].x, z: BEEHIVE_POSITIONS[0].z, halfW: 0.54, halfD: 0.54 },
  { kind: 'aabb', id: 'beehive_1', x: BEEHIVE_POSITIONS[1].x, z: BEEHIVE_POSITIONS[1].z, halfW: 0.54, halfD: 0.54 },
  { kind: 'circle', id: 'mailbox', x: MAILBOX_POS.x, z: MAILBOX_POS.z, radius: 0.36 },

  // Oakhaven Market Square
  { kind: 'aabb', id: 'market_stall', x: MARKET_STALL_POS.x, z: MARKET_STALL_POS.z, halfW: 1.85, halfD: 1.05 },
  { kind: 'aabb', id: 'market_side_east', x: MARKET_SIDE_STALL_EAST.x, z: MARKET_SIDE_STALL_EAST.z, halfW: 1.15, halfD: 1.45 },
  { kind: 'aabb', id: 'market_side_west', x: MARKET_SIDE_STALL_WEST.x, z: MARKET_SIDE_STALL_WEST.z, halfW: 1.25, halfD: 1.05 },

  // Barnaby's Timber Workshop
  { kind: 'aabb', id: 'workshop_building', x: WORKSHOP_BUILDING_POS.x, z: WORKSHOP_BUILDING_POS.z, halfW: 3.45, halfD: 2.55 },
  { kind: 'aabb', id: 'workshop_lumber', x: WORKSHOP_LUMBER_POS.x, z: WORKSHOP_LUMBER_POS.z, halfW: 1.25, halfD: 1.45 },

  // Ancient Heart-Tree & Pond
  { kind: 'circle', id: 'heart_tree_trunk', x: HEART_TREE_POS.x, z: HEART_TREE_POS.z, radius: 2.25 },
  { kind: 'circle', id: 'pond_water', x: POND_POS.x, z: POND_POS.z, radius: POND_RADIUS - 0.15, exemptBridge: true },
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
  // Oakhaven Market Square plaza + stalls
  if (Math.hypot(x - MARKET_PLAZA_CENTER.x, z - MARKET_PLAZA_CENTER.z) <= MARKET_PLAZA_RADIUS + 2.2 + margin) {
    return true;
  }
  if (Math.abs(x - MARKET_STALL_POS.x) <= 5.6 + margin && z >= -6.4 - margin && z <= 2.0 + margin) return true;
  // Barnaby's Timber Workshop clearing + porch + lumber
  if (Math.hypot(x - ZONES.workshop.center.x, z - ZONES.workshop.center.z) <= 9.0 + margin) return true;
  if (x >= -51.0 - margin && x <= -36.5 + margin && z >= -11.5 - margin && z <= -1.2 + margin) return true;
  // Heart-Tree clearing + pond + bridge
  if (Math.hypot(x - HEART_TREE_POS.x, z - (HEART_TREE_POS.z + 2.5)) <= 10.6 + margin) return true;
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
  return false;
}

/**
 * Valley elevation in meters (Y-up).
 * Perfectly flat (0) across the sunlit walkable pastoral valley bowl so roads, beds, and buildings
 * sit grounded with zero floating, sweeping smoothly up into wide rolling green meadows & hills
 * around the perimeter.
 */
export function getTerrainHeight(x: number, z: number): number {
  const flatMinX = WORLD_BOUNDS.minX + 8; // -58
  const flatMaxX = WORLD_BOUNDS.maxX - 8; //  58
  const flatMinZ = WORLD_BOUNDS.minZ + 8; // -66
  const flatMaxZ = WORLD_BOUNDS.maxZ - 8; //  26

  const dx = x < flatMinX ? flatMinX - x : x > flatMaxX ? x - flatMaxX : 0;
  const dz = z < flatMinZ ? flatMinZ - z : z > flatMaxZ ? z - flatMaxZ : 0;
  const rimDist = Math.hypot(dx, dz);
  if (rimDist <= 0.001) return 0;

  // Sweeping S-curve rolling pastoral hills rising smoothly over 34m
  const t = Math.min(1, rimDist / 34);
  const smooth = t * t * (3 - 2 * t);
  const secondary = Math.min(1, Math.max(0, (rimDist - 12) / 36));
  const undulation =
    1.0 +
    0.32 * Math.sin(x * 0.062 + 0.7) +
    0.26 * Math.cos(z * 0.068 - 0.5) +
    0.16 * Math.sin((x + z) * 0.044);
  return (smooth * 9.8 + secondary * secondary * 6.5) * Math.max(0.5, undulation);
}

/** Returns ground surface type for procedural footstep audio. */
export function getSurfaceAt(x: number, z: number): 'grass' | 'stone' | 'wood' {
  if (isOnBridge(x, z)) return 'wood';
  // Farmhouse & Workshop porch aprons
  if (Math.abs(x - FARMHOUSE_POS.x) <= 3.6 && z >= -6.5 && z <= -5.2) return 'wood';
  if (Math.abs(x - WORKSHOP_BUILDING_POS.x) <= 3.5 && z >= -4.8 && z <= -3.2) return 'wood';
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
  return 'grass';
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

/**
 * Resolves circle-vs-world-bounds, circle-vs-circle, and circle-vs-AABB collisions,
 * keeping Rowan cleanly outside buildings, props, pond water (unless on bridge), and valley bounds.
 * Returns a fresh `{ x, z }` object (callers outside hot loops may safely store it).
 */
export function resolveCollisions(x: number, z: number, radius = 0.48): Vec2 {
  let rx = x;
  let rz = z;
  const r = Math.max(0.1, radius);

  for (let pass = 0; pass < 2; pass++) {
    const onBridge = isOnBridge(rx, rz);

    for (let i = 0; i < COLLIDERS.length; i++) {
      const c = COLLIDERS[i];
      if (c.kind === 'circle') {
        if (c.exemptBridge && onBridge) continue;
        const dx = rx - c.x;
        const dz = rz - c.z;
        const dist = Math.hypot(dx, dz);
        const minDist = c.radius + r;
        if (dist < minDist) {
          if (dist > 1e-5) {
            const push = minDist - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            rz += minDist;
          }
        }
      } else {
        const clampedX = Math.max(c.x - c.halfW, Math.min(rx, c.x + c.halfW));
        const clampedZ = Math.max(c.z - c.halfD, Math.min(rz, c.z + c.halfD));
        const dx = rx - clampedX;
        const dz = rz - clampedZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < r * r) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = r - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            const left = Math.abs(rx - (c.x - c.halfW));
            const right = Math.abs(c.x + c.halfW - rx);
            const top = Math.abs(rz - (c.z - c.halfD));
            const bottom = Math.abs(c.z + c.halfD - rz);
            const m = Math.min(left, right, top, bottom);
            if (m === left) rx = c.x - c.halfW - r;
            else if (m === right) rx = c.x + c.halfW + r;
            else if (m === top) rz = c.z - c.halfD - r;
            else rz = c.z + c.halfD + r;
          }
        }
      }
    }

    // Clamp cleanly inside walkable valley perimeter
    rx = Math.max(WORLD_BOUNDS.minX + r, Math.min(WORLD_BOUNDS.maxX - r, rx));
    rz = Math.max(WORLD_BOUNDS.minZ + r, Math.min(WORLD_BOUNDS.maxZ - r, rz));
  }

  resolvedOut.x = rx;
  resolvedOut.z = rz;
  return resolvedOut;
}
