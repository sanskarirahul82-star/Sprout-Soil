import * as THREE from 'three';

interface ParticleItem {
  active: boolean;
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  scaleStart: number;
  scaleEnd: number;
  spin: number;
}

/**
 * Lightweight pooled 3D particle system for mobile 60 FPS performance.
 * Handles water splashes, soil clods, weed leaves, compost puffs,
 * golden harvest sparkles, sprinkler mist, hybrid pollination orbs,
 * unlock dust, and Rowan footstep dust puffs.
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private readonly pool: ParticleItem[] = [];
  private readonly sphereGeo = new THREE.SphereGeometry(0.06, 6, 5);
  private readonly boxGeo = new THREE.BoxGeometry(0.075, 0.055, 0.075);
  private readonly tmpOrigin = new THREE.Vector3();
  private searchCursor = 0;

  constructor(maxParticles = 200) {
    this.group.name = 'particles';
    for (let i = 0; i < maxParticles; i++) {
      const geo = i % 3 === 0 ? this.boxGeo : this.sphereGeo;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({
        active: false,
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 5,
        life: 0,
        maxLife: 1,
        scaleStart: 1,
        scaleEnd: 0,
        spin: 0,
      });
    }
  }

  private spawn(
    origin: THREE.Vector3,
    color: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    maxLife: number,
    scaleStart: number,
    scaleEnd: number
  ): void {
    const len = this.pool.length;
    let item: ParticleItem | null = null;
    for (let i = 0; i < len; i++) {
      const idx = (this.searchCursor + i) % len;
      if (!this.pool[idx].active) {
        item = this.pool[idx];
        this.searchCursor = (idx + 1) % len;
        break;
      }
    }
    if (!item) return;
    item.active = true;
    item.mesh.visible = true;
    item.mesh.position.copy(origin);
    (item.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    (item.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
    item.mesh.scale.setScalar(scaleStart);
    item.vx = vx;
    item.vy = vy;
    item.vz = vz;
    item.gravity = gravity;
    item.life = 0;
    item.maxLife = maxLife;
    item.scaleStart = scaleStart;
    item.scaleEnd = scaleEnd;
    item.spin = (Math.random() - 0.5) * 8;
  }

  public emitWaterSplash(pos: THREE.Vector3): void {
    const colors = [0x6fd3ff, 0x9ce5ff, 0xdcf7ff];
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 0.9;
      this.tmpOrigin.set(
        pos.x + (Math.random() - 0.5) * 0.5,
        pos.y + 0.35,
        pos.z + (Math.random() - 0.5) * 0.5
      );
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        1.5 + Math.random() * 1.4,
        Math.sin(ang) * spd,
        6.2,
        0.45 + Math.random() * 0.25,
        0.7 + Math.random() * 0.4,
        0.1
      );
    }
  }

  public emitSprinklerMist(pos: THREE.Vector3, angle: number): void {
    this.tmpOrigin.set(pos.x, pos.y + 0.52, pos.z);
    for (let i = 0; i < 2; i++) {
      const a = angle + i * Math.PI;
      this.spawn(
        this.tmpOrigin,
        0xb3ecff,
        Math.cos(a) * (1.2 + Math.random() * 0.5),
        0.9 + Math.random() * 0.4,
        Math.sin(a) * (1.2 + Math.random() * 0.5),
        4.2,
        0.42,
        0.45,
        0.05
      );
    }
  }

  public emitSoilTill(pos: THREE.Vector3): void {
    const colors = [0x6e4a31, 0x875c3c, 0x4f3421];
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.4 + Math.random() * 0.85;
      this.tmpOrigin.set(
        pos.x + (Math.random() - 0.5) * 0.6,
        pos.y + 0.32,
        pos.z + (Math.random() - 0.5) * 0.6
      );
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        1.3 + Math.random() * 1.1,
        Math.sin(ang) * spd,
        7.0,
        0.5 + Math.random() * 0.2,
        0.9,
        0.2
      );
    }
  }

  public emitWeedClear(pos: THREE.Vector3): void {
    const colors = [0x599442, 0x7cb85a, 0x9bd16d, 0x6e4a31];
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.0;
      this.tmpOrigin.set(
        pos.x + (Math.random() - 0.5) * 0.6,
        pos.y + 0.4,
        pos.z + (Math.random() - 0.5) * 0.6
      );
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        1.6 + Math.random() * 1.4,
        Math.sin(ang) * spd,
        5.5,
        0.55 + Math.random() * 0.3,
        1.0,
        0.15
      );
    }
  }

  public emitCompost(pos: THREE.Vector3): void {
    const colors = [0x99d96f, 0xe8c96b, 0x7b5636];
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.3 + Math.random() * 0.6;
      this.tmpOrigin.set(
        pos.x + (Math.random() - 0.5) * 0.7,
        pos.y + 0.36,
        pos.z + (Math.random() - 0.5) * 0.7
      );
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        0.9 + Math.random() * 1.1,
        Math.sin(ang) * spd,
        -0.6,
        0.7 + Math.random() * 0.4,
        0.8,
        0.0
      );
    }
  }

  public emitHarvestBurst(pos: THREE.Vector3, accentHex = 0xffd166): void {
    const colors = [0xffdf73, 0xfff6c9, accentHex, 0x9ce37d];
    this.tmpOrigin.set(pos.x, pos.y + 0.55, pos.z);
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.5;
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        2.0 + Math.random() * 1.9,
        Math.sin(ang) * spd,
        3.6,
        0.75 + Math.random() * 0.35,
        1.15,
        0.05
      );
    }
  }

  public emitHybridMagic(pos: THREE.Vector3): void {
    const colors = [0xb3d4ff, 0xf2b5ff, 0xfff2a8, 0xffffff];
    this.tmpOrigin.set(pos.x, pos.y + 0.5, pos.z);
    for (let i = 0; i < 26; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 1.2;
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        1.6 + Math.random() * 1.8,
        Math.sin(ang) * spd,
        -0.4,
        1.1 + Math.random() * 0.5,
        1.0,
        0.0
      );
    }
  }

  public emitUnlockDust(pos: THREE.Vector3): void {
    const colors = [0xf5ebd8, 0xd8b182, 0xffdf73];
    this.tmpOrigin.set(pos.x, pos.y + 0.25, pos.z);
    for (let i = 0; i < 22; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.4;
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        1.4 + Math.random() * 1.3,
        Math.sin(ang) * spd,
        2.5,
        0.7 + Math.random() * 0.4,
        1.2,
        0.0
      );
    }
  }

  /** Cozy little puff cloud triggered under Rowan's boots when walking/running. */
  public emitFootstepDust(pos: THREE.Vector3): void {
    const colors = [0xf2e6d0, 0xdfd0b4, 0xcab897];
    for (let i = 0; i < 3; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.2 + Math.random() * 0.35;
      this.tmpOrigin.set(
        pos.x + (Math.random() - 0.5) * 0.22,
        pos.y + 0.08,
        pos.z + (Math.random() - 0.5) * 0.22
      );
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        0.35 + Math.random() * 0.28,
        Math.sin(ang) * spd,
        0.9,
        0.34 + Math.random() * 0.14,
        0.65,
        0.08
      );
    }
  }

  /** Soft ring of dust puffs when Rowan lands from a jump. */
  public emitLandingDust(pos: THREE.Vector3): void {
    const colors = [0xf5ebd8, 0xe2d3b8, 0xd1be9e];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = 0.7 + Math.random() * 0.65;
      this.tmpOrigin.set(pos.x, pos.y + 0.06, pos.z);
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        0.42 + Math.random() * 0.35,
        Math.sin(ang) * spd,
        1.4,
        0.38 + Math.random() * 0.16,
        0.85,
        0.08
      );
    }
  }

  /** Crisp droplet splashes when stepping or landing in puddles or water edges. */
  public emitWaterRipple(pos: THREE.Vector3): void {
    const colors = [0x8ee2ff, 0xc9f2ff, 0xffffff];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.55 + Math.random() * 0.5;
      this.tmpOrigin.set(pos.x, pos.y + 0.06, pos.z);
      this.spawn(
        this.tmpOrigin,
        colors[i % colors.length],
        Math.cos(ang) * spd,
        1.05 + Math.random() * 0.6,
        Math.sin(ang) * spd,
        5.5,
        0.36 + Math.random() * 0.12,
        0.55,
        0.06
      );
    }
  }

  public update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;

      const t = p.life / p.maxLife;
      const s = p.scaleStart + (p.scaleEnd - p.scaleStart) * t;
      p.mesh.scale.setScalar(Math.max(0.01, s));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * t);
    }
  }
}
