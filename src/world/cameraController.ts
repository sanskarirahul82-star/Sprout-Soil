import * as THREE from 'three';
import { COLLIDERS, getTerrainHeight } from './worldLayout';

export interface TapEvent {
  ndc: THREE.Vector2;
  clientX: number;
  clientY: number;
}

const DEFAULT_DIST = 8.8;
const MIN_DIST = 5.2;
const MAX_DIST = 13.5;
const DEFAULT_PITCH = 0.44; // ~25.2 deg above horizontal — frames path, crops, NPCs & painted sky horizon
const MIN_PITCH = THREE.MathUtils.degToRad(-15); // -15 deg — free-look UP at sky dome, clouds, moon & stars
const MAX_PITCH = THREE.MathUtils.degToRad(65); // +65 deg — high farm overview
const TARGET_HEIGHT_OFFSET = 1.3;
const MIN_GROUND_CLEARANCE = 0.55;

const COLLIDER_HEIGHTS: Record<string, number> = {
  farmhouse: 5.0,
  windmill: 6.4,
  market_stall: 3.3,
  market_side_east: 2.9,
  market_side_west: 2.9,
  cottage_brook: 4.5,
  cottage_east_road: 4.5,
  cottage_market_south: 4.5,
  workshop_building: 4.8,
  workshop_lumber: 2.4,
  heart_tree_trunk: 9.0,
};

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function isPointBlocked(x: number, y: number, z: number, pad = 0.55): boolean {
  for (let i = 0; i < COLLIDERS.length; i++) {
    const c = COLLIDERS[i];
    if (c.kind === 'circle' && c.exemptBridge) continue; // pond water doesn't block elevated camera
    const maxH = COLLIDER_HEIGHTS[c.id];
    if (maxH === undefined || y > maxH) continue;

    if (c.kind === 'circle') {
      const dx = x - c.x;
      const dz = z - c.z;
      const r = c.radius + pad;
      if (dx * dx + dz * dz < r * r) return true;
    } else if (c.kind === 'aabb') {
      if (
        Math.abs(x - c.x) < c.halfW + pad &&
        Math.abs(z - c.z) < c.halfD + pad
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Smooth spring-damped third-person follow camera for open-world landscape exploration.
 *
 * Orientation convention:
 * - Horizontal camera look direction (forward) is `(-sin(theta), 0, -cos(theta))`.
 * - Horizontal camera right direction is `(cos(theta), 0, -sin(theta))`.
 * - `getCameraYaw()` returns `theta` so WASD/thumbstick input moves relative to the camera view.
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private readonly dom: HTMLElement;
  private readonly onTap: (tap: TapEvent) => void;

  private readonly target = new THREE.Vector3(0, 1.3, 4.5);
  private readonly desiredTarget = new THREE.Vector3(0, 1.3, 4.5);
  private readonly followPos = new THREE.Vector3(0, 0, 5.8);
  private hasFollowTarget = false;
  private playerYaw = Math.PI;

  private theta = 0;
  private desiredTheta = 0;
  private pitch = DEFAULT_PITCH;
  private desiredPitch = DEFAULT_PITCH;
  private dist = DEFAULT_DIST;
  private desiredDist = DEFAULT_DIST;
  private collisionDist = DEFAULT_DIST;

  private titleMode = true;
  private titleElapsed = 0;
  private isFocused = false;
  private readonly focusPos = new THREE.Vector3();
  private focusRadius = 5.6;

  private readonly pointers = new Map<number, { x: number; y: number; canOrbit: boolean }>();
  private readonly lookTarget = new THREE.Vector3();
  private downPos = { x: 0, y: 0, time: 0 };
  private movedDist = 0;
  private lastPinchDist = 0;
  private lastOrbitTime = -10;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    onTap: (tap: TapEvent) => void
  ) {
    this.camera = camera;
    this.dom = domElement;
    this.onTap = onTap;

    this.dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.dom.addEventListener('wheel', this.handleWheel, { passive: false });
    this.dom.addEventListener('contextmenu', this.handleContextMenu);

    this.applyImmediate();
  }

  public setTitleMode(active: boolean): void {
    this.titleMode = active;
    if (active) {
      this.isFocused = false;
      this.desiredTarget.set(1.2, 2.2, -5.5);
      this.desiredPitch = 0.34;
      this.desiredDist = 21.5;
    } else {
      this.resetBehindPlayer();
    }
  }

  public setFollowTarget(pos: THREE.Vector3, playerYaw: number): void {
    const fx = Number.isFinite(pos.x) ? pos.x : this.followPos.x;
    const fy = Number.isFinite(pos.y) ? pos.y : this.followPos.y;
    const fz = Number.isFinite(pos.z) ? pos.z : this.followPos.z;
    this.followPos.set(fx, fy, fz);
    if (Number.isFinite(playerYaw)) {
      this.playerYaw = playerYaw;
    }
    this.hasFollowTarget = true;
  }

  public snapBehindTarget(): void {
    if (!this.hasFollowTarget) return;
    this.isFocused = false;
    this.desiredTheta = this.playerYaw + Math.PI;
    this.theta = this.desiredTheta;
    this.desiredPitch = DEFAULT_PITCH;
    this.pitch = DEFAULT_PITCH;
    this.desiredDist = DEFAULT_DIST;
    this.dist = DEFAULT_DIST;
    this.collisionDist = DEFAULT_DIST;
    this.desiredTarget.set(
      this.followPos.x,
      this.followPos.y + TARGET_HEIGHT_OFFSET,
      this.followPos.z
    );
    this.target.copy(this.desiredTarget);
    this.syncCameraTransform(this.dist);
  }

  public resetBehindPlayer(): void {
    if (!this.hasFollowTarget) return;
    const behind = this.playerYaw + Math.PI;
    this.desiredTheta = this.theta + shortestAngleDiff(this.theta, behind);
    this.desiredPitch = DEFAULT_PITCH;
    this.desiredDist = DEFAULT_DIST;
  }

  public focusOn(pos: THREE.Vector3, radius = 5.6): void {
    this.isFocused = true;
    this.focusPos.copy(pos);
    this.focusRadius = THREE.MathUtils.clamp(radius, 4.0, 12.0);

    // Frame speaker slightly closer and lower so characters shine above the landscape VN box
    if (this.hasFollowTarget) {
      this.desiredTarget.set(
        THREE.MathUtils.lerp(pos.x, this.followPos.x, 0.25),
        Math.max(pos.y, this.followPos.y) + 1.05,
        THREE.MathUtils.lerp(pos.z, this.followPos.z, 0.25)
      );
      const dx = this.followPos.x - pos.x;
      const dz = this.followPos.z - pos.z;
      if (dx * dx + dz * dz > 0.25) {
        const sideAngle = Math.atan2(dx, dz) + 0.42;
        this.desiredTheta = this.theta + shortestAngleDiff(this.theta, sideAngle);
      }
    } else {
      this.desiredTarget.set(pos.x, pos.y + 1.05, pos.z);
    }
    this.desiredPitch = 0.28;
    this.desiredDist = this.focusRadius;
  }

  public clearFocus(): void {
    if (!this.isFocused) return;
    this.isFocused = false;
    this.desiredPitch = DEFAULT_PITCH;
    this.desiredDist = DEFAULT_DIST;
    if (this.hasFollowTarget) {
      this.desiredTarget.set(
        this.followPos.x,
        this.followPos.y + TARGET_HEIGHT_OFFSET,
        this.followPos.z
      );
    }
  }

  /**
   * Returns camera orbit azimuth `theta`.
   * Camera-relative horizontal movement uses:
   * - forward = `(-sin(theta), 0, -cos(theta))`
   * - right   = `(cos(theta), 0, -sin(theta))`
   */
  public getCameraYaw(): number {
    return this.theta;
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    const rect = this.dom.getBoundingClientRect();
    const onRightHalf = e.clientX >= rect.left + rect.width * 0.5;
    this.dom.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, canOrbit: onRightHalf });
    if (this.pointers.size === 1) {
      this.downPos = { x: e.clientX, y: e.clientY, time: performance.now() };
      this.movedDist = 0;
    } else if (this.pointers.size === 2) {
      this.lastPinchDist = this.getPinchDistance();
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    this.movedDist += Math.hypot(dx, dy);

    if (this.titleMode) return;

    if (this.pointers.size === 1) {
      if (!prev.canOrbit) return;
      if (this.movedDist > 5) {
        this.lastOrbitTime = performance.now() * 0.001;
      }
      this.desiredTheta -= dx * 0.0065;
      this.desiredPitch = THREE.MathUtils.clamp(
        this.desiredPitch + dy * 0.0052,
        MIN_PITCH,
        MAX_PITCH
      );
    } else if (this.pointers.size === 2) {
      const d = this.getPinchDistance();
      if (this.lastPinchDist > 0) {
        const delta = this.lastPinchDist - d;
        this.desiredDist = THREE.MathUtils.clamp(
          this.desiredDist + delta * 0.025,
          MIN_DIST,
          MAX_DIST
        );
      }
      this.lastPinchDist = d;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return;
    const wasSingle = this.pointers.size === 1;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) {
      this.lastPinchDist = 0;
    }
    if (wasSingle && this.movedDist < 12 && performance.now() - this.downPos.time < 420) {
      const rect = this.dom.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
      );
      this.onTap({ ndc, clientX: e.clientX, clientY: e.clientY });
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.titleMode || this.isFocused) return;
    e.preventDefault();
    this.desiredDist = THREE.MathUtils.clamp(
      this.desiredDist + e.deltaY * 0.0085,
      MIN_DIST,
      MAX_DIST
    );
  };

  private getPinchDistance(): number {
    if (this.pointers.size < 2) return 0;
    let firstX = 0;
    let firstY = 0;
    let count = 0;
    for (const pt of this.pointers.values()) {
      if (count === 0) {
        firstX = pt.x;
        firstY = pt.y;
        count = 1;
      } else {
        return Math.hypot(firstX - pt.x, firstY - pt.y);
      }
    }
    return 0;
  }

  private computeSafeDistance(rawDist: number): number {
    if (this.titleMode) return rawDist;
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const dirX = cosP * Math.sin(this.theta);
    const dirY = sinP;
    const dirZ = cosP * Math.cos(this.theta);

    let safeDist = rawDist;
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      const t = (i / steps) * rawDist;
      const px = this.target.x + dirX * t;
      const py = this.target.y + dirY * t;
      const pz = this.target.z + dirZ * t;
      if (isPointBlocked(px, py, pz, 0.55)) {
        safeDist = Math.max(2.6, t - 0.55);
        break;
      }
    }
    return safeDist;
  }

  private applyImmediate(): void {
    this.theta = this.desiredTheta;
    this.pitch = this.desiredPitch;
    this.dist = this.desiredDist;
    this.collisionDist = this.dist;
    this.target.copy(this.desiredTarget);
    this.syncCameraTransform(this.dist);
  }

  private syncCameraTransform(effectiveDist: number): void {
    const safeDist = Number.isFinite(effectiveDist) && effectiveDist > 0.1 ? effectiveDist : DEFAULT_DIST;
    const safeTheta = Number.isFinite(this.theta) ? this.theta : 0;
    const safePitch = Number.isFinite(this.pitch)
      ? THREE.MathUtils.clamp(this.pitch, MIN_PITCH, MAX_PITCH)
      : DEFAULT_PITCH;
    const tx = Number.isFinite(this.target.x) ? this.target.x : 0;
    const ty = Number.isFinite(this.target.y) ? this.target.y : TARGET_HEIGHT_OFFSET;
    const tz = Number.isFinite(this.target.z) ? this.target.z : 0;
    this.target.set(tx, ty, tz);

    const cosP = Math.cos(safePitch);
    const sinP = Math.sin(safePitch);
    const camX = tx + safeDist * cosP * Math.sin(safeTheta);
    const rawCamY = ty + safeDist * sinP;
    const camZ = tz + safeDist * cosP * Math.cos(safeTheta);

    // Keep camera safely above terrain & hills while preserving requested upward look angle
    const groundY = getTerrainHeight(camX, camZ);
    const minGroundY = (Number.isFinite(groundY) ? groundY : 0) + MIN_GROUND_CLEARANCE;
    let camY = Number.isFinite(rawCamY) ? rawCamY : minGroundY + 2;
    let lookDeficit = 0;
    if (camY < minGroundY) {
      lookDeficit = minGroundY - camY;
      camY = minGroundY;
    }

    if (
      Number.isFinite(camX) &&
      Number.isFinite(camY) &&
      Number.isFinite(camZ) &&
      Number.isFinite(lookDeficit)
    ) {
      this.lookTarget.set(tx, ty + lookDeficit, tz);
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(this.lookTarget);
    }
  }

  public update(dt: number): void {
    const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.08) : 0.016;

    if (this.titleMode) {
      // Sweeping scenic panorama showcasing Homestead beds, farmhouse & distant Heart-Tree
      this.titleElapsed += safeDt;
      this.desiredTheta = Math.sin(this.titleElapsed * 0.14) * 0.56;
      this.desiredPitch = 0.34 + Math.sin(this.titleElapsed * 0.09) * 0.04;
      this.desiredDist = 17.8;
      this.desiredTarget.set(
        Math.sin(this.titleElapsed * 0.1) * 1.4,
        2.0,
        -6.0
      );
    } else if (!this.isFocused && this.hasFollowTarget) {
      this.desiredTarget.set(
        this.followPos.x,
        this.followPos.y + TARGET_HEIGHT_OFFSET,
        this.followPos.z
      );
    }

    // Spring-like exponential damping
    const targetDamp = 1 - Math.exp(-(this.isFocused ? 6.5 : 8.5) * safeDt);
    const orbitDamp = 1 - Math.exp(-(this.pointers.size > 0 ? 18 : 7.5) * safeDt);
    this.target.lerp(this.desiredTarget, targetDamp);
    this.theta += (this.desiredTheta - this.theta) * orbitDamp;
    this.pitch += (this.desiredPitch - this.pitch) * orbitDamp;
    this.dist += (this.desiredDist - this.dist) * (1 - Math.exp(-7.5 * safeDt));

    const safeDist = this.computeSafeDistance(this.dist);
    const pullRate = safeDist < this.collisionDist ? 14 : 5.5;
    this.collisionDist += (safeDist - this.collisionDist) * (1 - Math.exp(-pullRate * safeDt));

    // Keep unused timer reference clean (helps future auto-recenter tuning)
    void this.lastOrbitTime;
    void this.focusPos;

    this.syncCameraTransform(this.collisionDist);
  }

  public dispose(): void {
    this.dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.dom.removeEventListener('wheel', this.handleWheel);
    this.dom.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
