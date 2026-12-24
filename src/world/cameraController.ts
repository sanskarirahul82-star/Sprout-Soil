import * as THREE from 'three';

export interface TapEvent {
  clientX: number;
  clientY: number;
}

/**
 * Touch-friendly orbit, pan, and pinch-to-zoom camera controller
 * clamped neatly inside the cottage homestead bounds.
 * Distinguishes clean taps from drags so tapping garden beds feels effortless.
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private readonly dom: HTMLElement;
  private readonly onTap: (ev: TapEvent) => void;

  private readonly target = new THREE.Vector3(0.4, 0.3, 0.8);
  private readonly desiredTarget = new THREE.Vector3(0.4, 0.3, 0.8);

  private theta = 0.58;
  private desiredTheta = 0.58;
  private phi = 0.92;
  private desiredPhi = 0.92;
  private radius = 14.5;
  private desiredRadius = 14.5;

  private readonly pointers = new Map<number, { x: number; y: number }>();
  private downPos = { x: 0, y: 0, time: 0 };
  private movedDist = 0;
  private lastPinchDist = 0;
  private isPanMode = false;
  private autoRotateIdle = true;
  private userHasMoved = false;

  constructor(camera: THREE.PerspectiveCamera, dom: HTMLElement, onTap: (ev: TapEvent) => void) {
    this.camera = camera;
    this.dom = dom;
    this.onTap = onTap;

    this.dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    this.dom.addEventListener('wheel', this.handleWheel, { passive: false });
    this.dom.addEventListener('contextmenu', this.handleContextMenu);

    this.applyCameraImmediate();
  }

  public setTitleMode(active: boolean): void {
    this.autoRotateIdle = active;
    if (!active && !this.userHasMoved) {
      this.desiredTheta = 0.52;
      this.desiredPhi = 0.86;
      this.desiredRadius = window.innerWidth < 640 ? 15.8 : 13.8;
      this.desiredTarget.set(0.2, 0.25, 0.6);
    }
  }

  public focusOn(worldPos: THREE.Vector3, radius = 10.5): void {
    this.autoRotateIdle = false;
    this.desiredTarget.set(
      THREE.MathUtils.clamp(worldPos.x, -6.5, 6.5),
      0.35,
      THREE.MathUtils.clamp(worldPos.z, -5.5, 6.0)
    );
    this.desiredRadius = THREE.MathUtils.clamp(radius, 7.2, 22);
  }

  public resetView(): void {
    this.desiredTarget.set(0.2, 0.25, 0.6);
    this.desiredTheta = 0.52;
    this.desiredPhi = 0.86;
    this.desiredRadius = window.innerWidth < 640 ? 15.8 : 13.8;
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.dom.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) {
      this.downPos = { x: e.clientX, y: e.clientY, time: performance.now() };
      this.movedDist = 0;
      this.isPanMode = e.button === 2 || e.shiftKey;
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

    if (this.pointers.size === 1) {
      if (this.movedDist > 7) {
        this.userHasMoved = true;
        this.autoRotateIdle = false;
      }
      if (this.isPanMode) {
        this.pan(dx, dy);
      } else {
        this.desiredTheta -= dx * 0.0068;
        this.desiredPhi = THREE.MathUtils.clamp(this.desiredPhi - dy * 0.0055, 0.44, 1.24);
      }
    } else if (this.pointers.size === 2) {
      const dist = this.getPinchDistance();
      if (this.lastPinchDist > 0) {
        const delta = this.lastPinchDist - dist;
        this.desiredRadius = THREE.MathUtils.clamp(this.desiredRadius + delta * 0.045, 7.0, 23.0);
      }
      this.lastPinchDist = dist;
      this.pan(dx * 0.5, dy * 0.5);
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
      this.onTap({ clientX: e.clientX, clientY: e.clientY });
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.userHasMoved = true;
    this.autoRotateIdle = false;
    this.desiredRadius = THREE.MathUtils.clamp(this.desiredRadius + e.deltaY * 0.012, 7.0, 23.0);
  };

  private getPinchDistance(): number {
    const pts = Array.from(this.pointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private pan(dx: number, dy: number): void {
    const speed = this.radius * 0.00145;
    const forward = new THREE.Vector3(-Math.sin(this.theta), 0, -Math.cos(this.theta));
    const right = new THREE.Vector3(Math.cos(this.theta), 0, -Math.sin(this.theta));
    this.desiredTarget.addScaledVector(right, -dx * speed);
    this.desiredTarget.addScaledVector(forward, dy * speed);
    this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -7.2, 7.2);
    this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -6.5, 6.5);
  }

  private applyCameraImmediate(): void {
    this.theta = this.desiredTheta;
    this.phi = this.desiredPhi;
    this.radius = this.desiredRadius;
    this.target.copy(this.desiredTarget);
    this.syncCameraTransform();
  }

  private syncCameraTransform(): void {
    const sinPhi = Math.sin(this.phi);
    this.camera.position.set(
      this.target.x + this.radius * sinPhi * Math.sin(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sinPhi * Math.cos(this.theta)
    );
    this.camera.lookAt(this.target);
  }

  public update(dt: number): void {
    if (this.autoRotateIdle) {
      this.desiredTheta += dt * 0.095;
      this.desiredPhi = 0.88;
      this.desiredRadius = window.innerWidth < 640 ? 17.5 : 15.2;
    }
    const damp = 1 - Math.exp(-8 * dt);
    this.theta += (this.desiredTheta - this.theta) * damp;
    this.phi += (this.desiredPhi - this.phi) * damp;
    this.radius += (this.desiredRadius - this.radius) * damp;
    this.target.lerp(this.desiredTarget, damp);
    this.syncCameraTransform();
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
