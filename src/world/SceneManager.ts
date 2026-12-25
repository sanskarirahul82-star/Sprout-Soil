import * as THREE from 'three';
import { GardenBedView } from '../crops/gardenBed';
import { ParticleSystem } from '../crops/particles';
import type { GameState, VillagerId } from '../systems/types';
import { CameraController, type TapEvent } from './cameraController';
import { InteractionSystem, type InteractTarget } from './interactionSystem';
import { LivingWorldSystem } from './livingWorld';
import { Phase2WorldSystem } from './phase2World';
import { PlayerCharacter } from './playerCharacter';
import { SkyWeatherSystem, getTimePhase } from './skyWeather';
import { TerrainAndProps } from './terrainAndProps';
import { disposeToonCaches } from './toonMaterials';
import { ValleyAtmosphereSystem } from './valleyAtmosphere';
import { VillagerFigures } from './villagerFigures';
import {
  HEART_TREE_POS,
  PLAYER_SPAWN,
  getBedWorldCoords,
  getTerrainHeight,
  resolveCollisions,
  setGardenBedActiveById,
  setPhase2ColliderActive,
} from './worldLayout';

export type WorldTapTarget =
  | { type: 'bed'; bedId: number }
  | { type: 'villager'; villagerId: VillagerId }
  | { type: 'market' }
  | { type: 'workshop' }
  | { type: 'heart_tree' }
  | { type: 'mailbox' };

const HEART_THRESHOLDS = [1, 2, 3, 5];
const IS_MOBILE =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ''));
const MAX_PIXEL_RATIO = IS_MOBILE ? 1.0 : 1.25;

export class SceneManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly particles: ParticleSystem;
  public readonly cameraController: CameraController;
  public readonly player: PlayerCharacter;
  public readonly villagers: VillagerFigures;
  public readonly skyWeather: SkyWeatherSystem;
  public readonly terrain: TerrainAndProps;
  public readonly livingWorld: LivingWorldSystem;
  public readonly phase2World: Phase2WorldSystem;
  public readonly valleyAtmosphere: ValleyAtmosphereSystem;
  public readonly interactionSystem: InteractionSystem;

  private readonly bedViews: GardenBedView[] = [];
  private readonly bedPositions: { bedId: number; pos: THREE.Vector3 }[] = [];
  private readonly villagerPositions: { id: VillagerId; pos: THREE.Vector3 }[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hitTargets: THREE.Object3D[] = [];
  private readonly onWorldTap: (target: WorldTapTarget) => void;
  private readonly heartTreeFocusPos: THREE.Vector3;
  private readonly fallbackPos = new THREE.Vector3();
  private readonly villagerIds: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];

  private lastSprinklerBurst = 0;

  constructor(
    canvas: HTMLCanvasElement,
    initialState: GameState,
    onWorldTap: (target: WorldTapTarget) => void
  ) {
    this.onWorldTap = onWorldTap;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    const initW = Math.max(1, window.innerWidth || canvas.clientWidth || 1280);
    const initH = Math.max(1, window.innerHeight || canvas.clientHeight || 720);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    this.renderer.setSize(initW, initH);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;

    this.scene = new THREE.Scene();
    // Far plane exceeds the 320m sky dome radius so expanded valley hills never clip
    this.camera = new THREE.PerspectiveCamera(45, initW / initH, 0.25, 480);

    // Direct shadowless forward rendering (no EffectComposer/bloom/shadow maps) for locked 60 FPS on mobile
    this.skyWeather = new SkyWeatherSystem(this.scene);
    this.scene.add(this.skyWeather.group);

    this.terrain = new TerrainAndProps();
    this.scene.add(this.terrain.group);
    this.hitTargets.push(
      this.terrain.marketHitMesh,
      this.terrain.workshopHitMesh,
      this.terrain.heartTreeHitMesh,
      this.terrain.mailboxHitMesh
    );

    // Phase 1 Living World: Landmarks, Benches, Campfire, Delivery Port, Puddles, Festivals & Wildlife
    this.livingWorld = new LivingWorldSystem();
    this.scene.add(this.livingWorld.group);

    // Phase 2 Homestead & Valley World: Artisan Machines, Orchard Trees, Forage, Scarecrow, Decor & Pets
    this.phase2World = new Phase2WorldSystem();
    this.scene.add(this.phase2World.group);

    // Handcrafted roadside props, pennant flags, market awnings, floating dandelion seeds, butterflies & fence birds
    this.valleyAtmosphere = new ValleyAtmosphereSystem();
    this.scene.add(this.valleyAtmosphere.group);

    this.villagers = new VillagerFigures();
    this.scene.add(this.villagers.group);
    this.hitTargets.push(...this.villagers.hitMeshes);
    this.villagerPositions.push(...this.villagers.getVillagerPositions());

    // 4x4 grid (0..15) + East Deed (16..19) + West Deed (20..23) = 24 raised beds
    for (const bed of initialState.beds) {
      const bc = getBedWorldCoords(bed.id);
      const pos = new THREE.Vector3(bc.x, getTerrainHeight(bc.x, bc.z), bc.z);
      const bv = new GardenBedView(bed, pos);
      this.bedViews.push(bv);
      this.bedPositions.push({ bedId: bed.id, pos: bv.getWorldCenter() });
      this.scene.add(bv.group);
      this.hitTargets.push(bv.hitMesh);
    }

    // Playable character: Rowan
    this.player = new PlayerCharacter();
    this.scene.add(this.player.group);

    // Context-sensitive ground indicator
    this.interactionSystem = new InteractionSystem();
    this.scene.add(this.interactionSystem.indicatorGroup);

    this.particles = new ParticleSystem(180);
    this.scene.add(this.particles.group);

    this.heartTreeFocusPos = new THREE.Vector3(
      HEART_TREE_POS.x,
      getTerrainHeight(HEART_TREE_POS.x, HEART_TREE_POS.z) + 1.5,
      HEART_TREE_POS.z + 1.6
    );

    this.cameraController = new CameraController(this.camera, canvas, (ev) => this.handleTap(ev));

    // Place Rowan at saved pose (clamped cleanly inside world colliders) or default spawn
    const rawPlayer = initialState.player ?? PLAYER_SPAWN;
    const safeStart = resolveCollisions(rawPlayer.x, rawPlayer.z, 0.42);
    this.setPlayerPose(safeStart.x, safeStart.z, rawPlayer.yaw);

    this.cameraController.setTitleMode(!initialState.started);
    this.setQuality(initialState.settings.highQuality);
    this.syncState(initialState);

    window.addEventListener('resize', this.handleResize);
  }

  public setQuality(high: boolean): void {
    const cap = IS_MOBILE ? 1.0 : high ? MAX_PIXEL_RATIO : 1.0;
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = false;
    this.skyWeather.setQuality(high);
  }

  public setPlayerPose(x: number, z: number, yaw: number, jumpHeight = 0): void {
    const sx = Number.isFinite(x) ? x : PLAYER_SPAWN.x;
    const sz = Number.isFinite(z) ? z : PLAYER_SPAWN.z;
    const syaw = Number.isFinite(yaw) ? yaw : this.player.yaw;
    const sjump = Number.isFinite(jumpHeight) ? Math.max(0, jumpHeight) : 0;
    const rawY = getTerrainHeight(sx, sz);
    const y = Number.isFinite(rawY) ? rawY : 0;
    this.player.setPose(sx, y, sz, syaw, sjump);
    this.cameraController.setFollowTarget(this.player.position, this.player.yaw);
    this.skyWeather.setFocusPosition(this.player.position);
  }

  public getPlayerPosition(): THREE.Vector3 {
    return this.player.position;
  }

  public emitFootstepDust(): void {
    this.particles.emitFootstepDust(this.player.position);
  }

  public emitLandingDust(): void {
    this.particles.emitLandingDust(this.player.position);
  }

  public emitWaterRipple(): void {
    this.particles.emitWaterRipple(this.player.position);
  }

  public emitHeartTreeMagic(): void {
    this.particles.emitHybridMagic(this.heartTreeFocusPos);
  }

  public getHeartTreeFocusPos(): THREE.Vector3 {
    return this.heartTreeFocusPos;
  }

  public syncState(state: GameState): void {
    const beds = state.beds;
    for (let i = 0; i < beds.length; i++) {
      const bed = beds[i];
      const view = this.bedViews[bed.id];
      const deedVisible =
        bed.id < 16 || (bed.id < 20 ? state.expansionEast : state.expansionWest);
      if (view) {
        view.group.visible = deedVisible;
        if (deedVisible) view.sync(bed);
      }
      setGardenBedActiveById(bed.id, deedVisible && bed.state !== 'locked');
    }
    this.terrain.syncUpgrades(state);
    this.livingWorld.syncState(state);
    this.phase2World.syncState(state);
    // Post-story cozy life: Mei visits the homestead garden when partnered or ch 6+
    const meiVisitsFarm =
      Boolean(state.storyFlags.mei_partner || state.villagers.mei.chapter >= 6) &&
      !this.villagers.isWalkingTogether();
    this.villagers.setMeiVisitingFarm(meiVisitsFarm);

    setPhase2ColliderActive(
      state.scarecrowBuilt,
      state.orchard.map((o) => o.species !== null),
      state.decor.flowerArch
    );

    // Show floating event bubble on villagers with unread daily chat or ready chapter
    for (let i = 0; i < this.villagerIds.length; i++) {
      const vid = this.villagerIds[i];
      const vs = state.villagers[vid];
      const threshold = HEART_THRESHOLDS[vs.chapter] ?? 1;
      const chapterReady = vs.chapter < HEART_THRESHOLDS.length && vs.hearts >= threshold;
      this.villagers.setBubbleVisible(vid, !vs.talkedToday || chapterReady);
    }
  }

  public setWalkTogether(active: boolean): void {
    this.villagers.setWalkTogether(active);
    if (!active) {
      this.player.setSharedUmbrella(false);
    }
  }

  public isWalkingTogether(): boolean {
    return this.villagers.isWalkingTogether();
  }

  public applyCoupleOutfit(
    rowan: { outfit: string; accent: string; trousers: string; boots: string; hatColor: string },
    mei: { outfit: string; accent: string; trousers: string; boots: string; hatColor: string }
  ): void {
    this.player.setOutfitColors(rowan);
    this.villagers.setMeiOutfitColors(mei);
  }

  public updateInteractTarget(
    state: GameState,
    isSitting = false,
    sittingBenchId: string | null = null
  ): InteractTarget | null {
    return this.interactionSystem.findBestTarget(
      this.player.position,
      this.player.yaw,
      state,
      this.bedPositions,
      this.villagerPositions,
      isSitting,
      sittingBenchId,
      this.phase2World.getActivePetPos()
    );
  }

  public getBedWorldPos(bedId: number): THREE.Vector3 {
    const bv = this.bedViews[bedId];
    return bv ? bv.getWorldCenter() : this.fallbackPos.set(0, 0, 0);
  }

  public getVillagerWorldPos(id: VillagerId): THREE.Vector3 {
    return this.villagers.getPosition(id);
  }

  private handleTap(ev: TapEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.ndc.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (hits.length === 0) return;

    const data = hits[0].object.userData;
    if (data.type === 'bed') {
      this.onWorldTap({ type: 'bed', bedId: data.bedId });
    } else if (data.type === 'villager') {
      this.onWorldTap({ type: 'villager', villagerId: data.villagerId });
    } else if (data.type === 'market') {
      this.onWorldTap({ type: 'market' });
    } else if (data.type === 'workshop') {
      this.onWorldTap({ type: 'workshop' });
    } else if (data.type === 'heart_tree') {
      this.onWorldTap({ type: 'heart_tree' });
    } else if (data.type === 'mailbox') {
      this.onWorldTap({ type: 'mailbox' });
    }
  }

  private handleResize = (): void => {
    const w = Math.max(1, window.innerWidth || this.renderer.domElement.clientWidth || 1);
    const h = Math.max(1, window.innerHeight || this.renderer.domElement.clientHeight || 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public renderFrame(
    dt: number,
    elapsed: number,
    state: GameState,
    moveSpeed: number,
    maxSpeed: number,
    interactTarget: InteractTarget | null
  ): boolean {
    this.skyWeather.setFocusPosition(this.player.position);
    this.skyWeather.update(
      elapsed,
      dt,
      state.timeOfDay,
      state.weather,
      state.season,
      state.cosmetics.auroraFireflies
    );

    const nightGlow = this.skyWeather.getNightGlow();
    const phase = getTimePhase(state.timeOfDay);
    const windMult =
      state.weather === 'breezy'
        ? 1.88
        : state.weather === 'rain'
          ? 1.65
          : state.weather === 'drizzle'
            ? 1.18
            : state.weather === 'mist'
              ? 0.72
              : 1.0;

    this.terrain.update(dt, elapsed, phase, nightGlow, state.weather);
    this.livingWorld.update(dt, elapsed, nightGlow, state.weather, state.puddleWetness);
    this.phase2World.update(dt, elapsed, this.player.position);
    this.valleyAtmosphere.update(dt, elapsed, this.player.position);
    const walkingTogether = this.villagers.isWalkingTogether();
    const isRaining = state.weather === 'rain' || state.weather === 'drizzle';
    this.player.setSharedUmbrella(walkingTogether && isRaining);

    const didFootstep = this.player.update(dt, moveSpeed, maxSpeed, nightGlow);
    this.villagers.update(elapsed, dt, this.player.position, this.player.yaw);

    const emitMist = elapsed - this.lastSprinklerBurst > 0.24;
    if (emitMist) this.lastSprinklerBurst = elapsed;

    for (let i = 0; i < this.bedViews.length; i++) {
      const bv = this.bedViews[i];
      const spinAngle = bv.update(elapsed, dt, windMult, this.player.position);
      if (spinAngle >= 0 && emitMist) {
        this.particles.emitSprinklerMist(bv.getSprinklerWorldPos(), spinAngle);
      }
    }

    this.particles.update(dt);
    this.interactionSystem.update(dt, interactTarget);

    this.cameraController.setFollowTarget(this.player.position, this.player.yaw);
    this.cameraController.update(dt);

    // Direct forward render — crisp, sunlit, and 60 FPS on mobile GPUs
    this.renderer.render(this.scene, this.camera);

    return didFootstep;
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.cameraController.dispose();
    this.terrain.dispose();
    this.livingWorld.dispose();
    this.phase2World.dispose();
    this.valleyAtmosphere.dispose();
    this.skyWeather.dispose();
    this.player.dispose?.();
    this.villagers.dispose?.();
    disposeToonCaches();
    this.renderer.dispose();
  }
}
