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

// ---------- Authoritative Valley Bounds & Spawn ----------
export const WORLD_BOUNDS: RectBounds = {
  minX: -40,
  maxX: 40,
  minZ: -44,
  maxZ: 20,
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

// ---------- Zone Registry ----------
export const ZONES: Record<ZoneId, ZoneDef> = {
  homestead: {
    id: 'homestead',
    name: "Rowan's Homestead",
    center: { x: 0, z: 0 },
    radius: 14,
  },
  market: {
    id: 'market',
    name: 'Oakhaven Market Square',
    center: { x: 26, z: 1 },
    radius: 12,
  },
  workshop: {
    id: 'workshop',
    name: "Barnaby's Timber Workshop",
    center: { x: -25, z: -2 },
    radius: 11.5,
  },
  heart_tree: {
    id: 'heart_tree',
    name: 'Ancient Heart-Tree & Pond',
    center: { x: 0, z: -30 },
    radius: 13,
  },
};

// ---------- Zone 1: Rowan's Homestead ----------
export const FARMHOUSE_POS: Vec2 = { x: 0, z: -8.6 };
export const GARDEN_ORIGIN: Vec2 = { x: 0, z: 0 };
export const WINDMILL_POS: Vec2 = { x: 8.6, z: -6.8 };
export const WELL_POS: Vec2 = { x: -7.2, z: 4.0 };
export const COMPOST_POS: Vec2 = { x: 5.4, z: 4.0 };
export const BEEHIVE_POSITIONS: Vec2[] = [
  { x: -5.8, z: -0.6 },
  { x: -5.8, z: 1.8 },
];
export const MAILBOX_POS: Vec2 = { x: 3.6, z: 6.4 };
export const HOMESTEAD_SIGN_POS: Vec2 = { x: -2.4, z: 6.8 };

// ---------- Zone 2: Oakhaven Market Square ----------
export const MARKET_PLAZA_CENTER: Vec2 = { x: 26, z: 1 };
export const MARKET_PLAZA_RADIUS = 6.8;
export const MARKET_STALL_POS: Vec2 = { x: 26.5, z: -3.2 };
export const MARKET_INTERACT_POS: Vec2 = { x: 26.5, z: -1.1 };
export const MARKET_SIGN_POS: Vec2 = { x: 17.5, z: 3.6 };

// Side stalls framing the plaza perimeter (clear of center & main road)
export const MARKET_SIDE_STALL_EAST: Vec2 = { x: 31.6, z: -1.2 };
export const MARKET_SIDE_STALL_WEST: Vec2 = { x: 21.4, z: -3.2 };

// ---------- Zone 3: Barnaby's Timber Workshop ----------
export const WORKSHOP_BUILDING_POS: Vec2 = { x: -25.8, z: -6.2 };
export const WORKSHOP_INTERACT_POS: Vec2 = { x: -25.0, z: -2.2 };
export const WORKSHOP_SIGN_POS: Vec2 = { x: -16.8, z: 2.8 };
export const WORKSHOP_LUMBER_POS: Vec2 = { x: -30.8, z: -3.4 };

// ---------- Zone 4: Ancient Heart-Tree & Pond ----------
export const HEART_TREE_POS: Vec2 = { x: 0, z: -33.5 };
export const HEART_TREE_INTERACT_POS: Vec2 = { x: 0, z: -29.2 };
export const POND_POS: Vec2 = { x: -7.8, z: -27.5 };
export const POND_RADIUS = 4.6;
export const BRIDGE_RECT: RectBounds = {
  minX: -5.2,
  maxX: -2.2,
  minZ: -28.0,
  maxZ: -23.0,
};
export const HEART_TREE_SIGN_POS: Vec2 = { x: 3.0, z: -21.0 };

// ---------- Villager Anchors ----------
export const VILLAGER_SPOTS: Record<VillagerId, VillagerSpot> = {
  sora: { x: 26.5, z: -1.9, yaw: 0 },
  barnaby: { x: -23.4, z: -2.8, yaw: 0.4 },
  mei: { x: 4.0, z: -28.6, yaw: -0.65 },
  kiki: { x: -3.4, z: -22.8, yaw: 0.5 },
};

// ---------- Connected Paths Linking All 4 Zones ----------
export const PATH_SEGMENTS: PathSegmentDef[] = [
  {
    id: 'homestead_entry',
    surface: 'cobble',
    width: 2.6,
    points: [
      { x: 0, z: 4.6 },
      { x: 0, z: 6.4 },
      { x: 0, z: 8.4 },
    ],
  },
  {
    id: 'homestead_to_market',
    surface: 'cobble',
    width: 2.5,
    points: [
      { x: 0, z: 5.8 },
      { x: 2.2, z: 5.1 },
      { x: 5.2, z: 5.1 },
      { x: 7.4, z: 5.5 },
      { x: 14.0, z: 3.0 },
      { x: 21.0, z: 1.8 },
      { x: 26.0, z: 1.0 },
    ],
  },
  {
    id: 'homestead_to_workshop',
    surface: 'dirt',
    width: 2.4,
    points: [
      { x: 0, z: 5.8 },
      { x: -5.4, z: 6.4 },
      { x: -9.8, z: 5.2 },
      { x: -13.2, z: 3.0 },
      { x: -17.0, z: 1.2 },
      { x: -22.0, z: -1.0 },
      { x: -25.0, z: -2.0 },
    ],
  },
  {
    id: 'homestead_to_heart_tree_east',
    surface: 'cobble',
    width: 2.4,
    points: [
      { x: 7.4, z: 5.5 },
      { x: 10.6, z: 2.4 },
      { x: 12.2, z: -3.0 },
      { x: 12.0, z: -8.8 },
      { x: 9.8, z: -13.4 },
      { x: 4.6, z: -17.6 },
      { x: 0.6, z: -22.8 },
      { x: 0, z: -28.2 },
    ],
  },
  {
    id: 'homestead_to_heart_tree_west',
    surface: 'dirt',
    width: 2.0,
    points: [
      { x: -7.2, z: 1.0 },
      { x: -8.8, z: -4.2 },
      { x: -8.8, z: -11.5 },
      { x: -6.2, z: -18.2 },
      { x: -3.8, z: -22.2 },
      { x: -3.8, z: -25.4 },
      { x: -1.8, z: -27.4 },
      { x: 0, z: -28.6 },
    ],
  },
];

// ---------- Lantern Anchors (Dusk/Night Glow) ----------
export const LANTERN_POSITIONS: LanternDef[] = [
  // Homestead
  { x: -4.6, z: 4.3, zone: 'homestead' },
  { x: 4.6, z: 7.1, zone: 'homestead' },
  { x: -4.6, z: -4.4, zone: 'homestead' },
  { x: 4.8, z: -4.4, zone: 'homestead' },
  // Roads & junctions
  { x: 7.6, z: 1.8, zone: 'homestead' },
  { x: 15.8, z: 1.0, zone: 'market' },
  { x: -12.8, z: 1.2, zone: 'workshop' },
  { x: 8.6, z: -12.0, zone: 'heart_tree' },
  { x: 4.2, z: -21.2, zone: 'heart_tree' },
  // Oakhaven Market Square
  { x: 22.8, z: -0.6, zone: 'market' },
  { x: 29.8, z: -0.6, zone: 'market' },
  { x: 23.6, z: 4.8, zone: 'market' },
  { x: 29.2, z: 4.2, zone: 'market' },
  // Barnaby's Timber Workshop
  { x: -21.2, z: 1.4, zone: 'workshop' },
  { x: -28.6, z: -1.6, zone: 'workshop' },
  { x: -24.4, z: 2.8, zone: 'workshop' },
  // Ancient Heart-Tree & Pond
  { x: -2.4, z: -29.2, zone: 'heart_tree' },
  { x: 3.4, z: -27.2, zone: 'heart_tree' },
  { x: -1.6, z: -22.6, zone: 'heart_tree' },
  { x: 5.4, z: -31.8, zone: 'heart_tree' },
];

// ---------- Wooden Signposts ----------
export const SIGNPOSTS: SignpostDef[] = [
  {
    id: 'sign_homestead',
    x: HOMESTEAD_SIGN_POS.x,
    z: HOMESTEAD_SIGN_POS.z,
    yaw: 0.15,
    title: "Rowan's Homestead",
    text: 'East: Oakhaven Market Square · West: Barnaby’s Timber Workshop · North: Ancient Heart-Tree & Pond.',
  },
  {
    id: 'sign_market',
    x: MARKET_SIGN_POS.x,
    z: MARKET_SIGN_POS.z,
    yaw: -0.35,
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
    text: 'A hushed northern clearing where Mei studies the valley’s fading magic. Step across the pond bridge or inspect the roots.',
  },
];

// ---------- Static Colliders ----------
// Individual garden beds are intentionally non-colliding so Rowan glides cleanly across the 4x4 plot.
export const COLLIDERS: WorldCollider[] = [
  // Homestead structures
  { kind: 'aabb', id: 'farmhouse', x: FARMHOUSE_POS.x, z: FARMHOUSE_POS.z, halfW: 3.55, halfD: 2.35 },
  { kind: 'circle', id: 'windmill', x: WINDMILL_POS.x, z: WINDMILL_POS.z, radius: 1.75 },
  { kind: 'circle', id: 'well', x: WELL_POS.x, z: WELL_POS.z, radius: 0.92 },
  { kind: 'aabb', id: 'compost', x: COMPOST_POS.x, z: COMPOST_POS.z, halfW: 0.68, halfD: 0.52 },
  { kind: 'aabb', id: 'beehive_0', x: BEEHIVE_POSITIONS[0].x, z: BEEHIVE_POSITIONS[0].z, halfW: 0.52, halfD: 0.52 },
  { kind: 'aabb', id: 'beehive_1', x: BEEHIVE_POSITIONS[1].x, z: BEEHIVE_POSITIONS[1].z, halfW: 0.52, halfD: 0.52 },
  { kind: 'circle', id: 'mailbox', x: MAILBOX_POS.x, z: MAILBOX_POS.z, radius: 0.34 },

  // Oakhaven Market Square
  { kind: 'aabb', id: 'market_stall', x: MARKET_STALL_POS.x, z: MARKET_STALL_POS.z, halfW: 1.85, halfD: 1.05 },
  { kind: 'aabb', id: 'market_side_east', x: MARKET_SIDE_STALL_EAST.x, z: MARKET_SIDE_STALL_EAST.z, halfW: 1.15, halfD: 1.4 },
  { kind: 'aabb', id: 'market_side_west', x: MARKET_SIDE_STALL_WEST.x, z: MARKET_SIDE_STALL_WEST.z, halfW: 1.25, halfD: 1.0 },

  // Barnaby's Timber Workshop
  { kind: 'aabb', id: 'workshop_building', x: WORKSHOP_BUILDING_POS.x, z: WORKSHOP_BUILDING_POS.z, halfW: 3.4, halfD: 2.55 },
  { kind: 'aabb', id: 'workshop_lumber', x: WORKSHOP_LUMBER_POS.x, z: WORKSHOP_LUMBER_POS.z, halfW: 1.25, halfD: 1.45 },

  // Ancient Heart-Tree & Pond
  { kind: 'circle', id: 'heart_tree_trunk', x: HEART_TREE_POS.x, z: HEART_TREE_POS.z, radius: 2.15 },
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

/** True when (x, z) is on the wooden footbridge crossing the south-east edge of the pond. */
export function isOnBridge(x: number, z: number): boolean {
  return (
    x >= BRIDGE_RECT.minX &&
    x <= BRIDGE_RECT.maxX &&
    z >= BRIDGE_RECT.minZ &&
    z <= BRIDGE_RECT.maxZ
  );
}

/** Returns true when (x, z) lies within `margin` meters of any road/path edge. */
export function isNearPath(x: number, z: number, margin = 0.8): boolean {
  return minPathEdgeDistance(x, z) <= margin;
}

/**
 * Returns true when (x, z) is inside any cleared gameplay space (garden plot, plazas,
 * building footprints, pond, Heart-Tree shrine, or interact anchors) so trees/wildflowers
 * never spawn in the player's way.
 */
export function isInsideClearZone(x: number, z: number, margin = 0.8): boolean {
  // Raised garden beds + surrounding apron
  if (Math.abs(x) <= 4.7 + margin && Math.abs(z) <= 4.7 + margin) return true;
  // Homestead spawn/porch/farmhouse courtyard
  if (Math.abs(x) <= 5.6 + margin && z >= -12.0 - margin && z <= 7.8 + margin) return true;
  // Windmill, well, compost, beehives
  if (Math.hypot(x - WINDMILL_POS.x, z - WINDMILL_POS.z) <= 3.6 + margin) return true;
  if (Math.hypot(x - WELL_POS.x, z - WELL_POS.z) <= 2.4 + margin) return true;
  if (Math.hypot(x - COMPOST_POS.x, z - COMPOST_POS.z) <= 2.2 + margin) return true;
  if (Math.hypot(x - BEEHIVE_POSITIONS[0].x, z - BEEHIVE_POSITIONS[0].z) <= 2.1 + margin) return true;
  if (Math.hypot(x - BEEHIVE_POSITIONS[1].x, z - BEEHIVE_POSITIONS[1].z) <= 2.1 + margin) return true;
  if (Math.hypot(x - MAILBOX_POS.x, z - MAILBOX_POS.z) <= 1.4 + margin) return true;
  // Oakhaven Market Square plaza + stalls
  if (Math.hypot(x - MARKET_PLAZA_CENTER.x, z - MARKET_PLAZA_CENTER.z) <= MARKET_PLAZA_RADIUS + 0.8 + margin) {
    return true;
  }
  if (Math.abs(x - MARKET_STALL_POS.x) <= 4.8 + margin && z >= -5.6 - margin && z <= 1.5 + margin) return true;
  // Barnaby's Timber Workshop clearing + porch + lumber
  if (Math.hypot(x - ZONES.workshop.center.x, z - ZONES.workshop.center.z) <= 7.6 + margin) return true;
  if (x >= -33.2 - margin && x <= -20.6 + margin && z >= -9.8 - margin && z <= -1.2 + margin) return true;
  // Heart-Tree clearing + pond + bridge
  if (Math.hypot(x - HEART_TREE_POS.x, z - (HEART_TREE_POS.z + 2.5)) <= 8.8 + margin) return true;
  if (Math.hypot(x - POND_POS.x, z - POND_POS.z) <= POND_RADIUS + 1.8 + margin) return true;
  if (
    x >= BRIDGE_RECT.minX - 1.2 - margin &&
    x <= BRIDGE_RECT.maxX + 1.2 + margin &&
    z >= BRIDGE_RECT.minZ - 1.2 - margin &&
    z <= BRIDGE_RECT.maxZ + 1.2 + margin
  ) {
    return true;
  }
  // Keep villager spots & signposts unobstructed
  for (const spot of Object.values(VILLAGER_SPOTS)) {
    if (Math.hypot(x - spot.x, z - spot.z) <= 1.8 + margin) return true;
  }
  for (const sign of SIGNPOSTS) {
    if (Math.hypot(x - sign.x, z - sign.z) <= 1.6 + margin) return true;
  }
  return false;
}

/**
 * Valley elevation in meters (Y-up).
 * Perfectly flat (0) on all playable zones, plazas, paths, pond, and clearings,
 * rising gently into scenic rolling hills beyond the walkable valley bowl.
 */
export function getTerrainHeight(x: number, z: number): number {
  const flatMinX = WORLD_BOUNDS.minX + 6; // -34
  const flatMaxX = WORLD_BOUNDS.maxX - 6; //  34
  const flatMinZ = WORLD_BOUNDS.minZ + 5; // -39
  const flatMaxZ = WORLD_BOUNDS.maxZ - 6; //  14

  const dx = x < flatMinX ? flatMinX - x : x > flatMaxX ? x - flatMaxX : 0;
  const dz = z < flatMinZ ? flatMinZ - z : z > flatMaxZ ? z - flatMaxZ : 0;
  const rimDist = Math.hypot(dx, dz);
  if (rimDist <= 0.001) return 0;

  // Smooth S-curve rise into gentle Ghibli hills around the perimeter
  const t = Math.min(1, rimDist / 16);
  const smooth = t * t * (3 - 2 * t);
  const undulation =
    1.0 +
    0.26 * Math.sin(x * 0.095 + 0.6) +
    0.22 * Math.cos(z * 0.105 - 0.4) +
    0.14 * Math.sin((x + z) * 0.07);
  return smooth * 6.8 * Math.max(0.55, undulation);
}

/** Returns ground surface type for procedural footstep audio. */
export function getSurfaceAt(x: number, z: number): 'grass' | 'stone' | 'wood' {
  if (isOnBridge(x, z)) return 'wood';
  // Farmhouse & Workshop porch aprons
  if (Math.abs(x - FARMHOUSE_POS.x) <= 3.6 && z >= -6.3 && z <= -5.2) return 'wood';
  if (Math.abs(x - WORKSHOP_BUILDING_POS.x) <= 3.4 && z >= -3.8 && z <= -2.3) return 'wood';
  // Oakhaven Market Square cobble plaza
  if (Math.hypot(x - MARKET_PLAZA_CENTER.x, z - MARKET_PLAZA_CENTER.z) <= MARKET_PLAZA_RADIUS) {
    return 'stone';
  }
  // Heart-Tree mossy shrine apron
  if (Math.hypot(x - HEART_TREE_INTERACT_POS.x, z - HEART_TREE_INTERACT_POS.z) <= 3.8) {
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

/**
 * Resolves circle-vs-world-bounds, circle-vs-circle, and circle-vs-AABB collisions,
 * keeping Rowan cleanly outside buildings, props, pond water (unless on bridge), and cliff bounds.
 */
export function resolveCollisions(x: number, z: number, radius = 0.48): Vec2 {
  let rx = x;
  let rz = z;
  const r = Math.max(0.1, radius);

  // Two passes stabilize corner contacts between adjacent colliders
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
            // Inside AABB: push out along nearest face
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

  return { x: rx, z: rz };
}
