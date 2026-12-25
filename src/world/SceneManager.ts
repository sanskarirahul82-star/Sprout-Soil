import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GardenBedView } from '../crops/gardenBed';
import { ParticleSystem } from '../crops/particles';
import type { GameState, VillagerId } from '../systems/types';
import { CameraController, type TapEvent } from './cameraController';
import { InteractionSystem, type InteractTarget } from './interactionSystem';
import { PlayerCharacter } from './playerCharacter';
import { SkyWeatherSystem, getTimePhase } from './skyWeather';
import { TerrainAndProps } from './terrainAndProps';
import { disposeToonCaches } from './toonMaterials';
import { VillagerFigures } from './villagerFigures';
import {
  GARDEN_ORIGIN,
  GRID_OFFSET,
  GRID_SPACING,
  HEART_TREE_POS,
  PLAYER_SPAWN,
  getTerrainHeight,
  resolveCollisions,
} from './worldLayout';

export type WorldTapTarget =
  | { type: 'bed'; bedId: number }
  | { type: 'villager'; villagerId: VillagerId }
  | { type: 'market' }
  | { type: 'workshop' }
  | { type: 'heart_tree' }
  | { type: 'mailbox' };

const HEART_THRESHOLDS = [1, 2, 3, 5];

export class SceneManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly composer: EffectComposer;
  public readonly particles: ParticleSystem;
  public readonly cameraController: CameraController;
  public readonly player: PlayerCharacter;
  public readonly villagers: VillagerFigures;
  public readonly skyWeather: SkyWeatherSystem;
  public readonly terrain: TerrainAndProps;
  public readonly interactionSystem: InteractionSystem;

  private readonly bloomPass: UnrealBloomPass;
  private readonly bedViews: GardenBedView[] = [];
  private readonly bedPositions: { bedId: number; pos: THREE.Vector3 }[] = [];
  private readonly villagerPositions: { id: VillagerId; pos: THREE.Vector3 }[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hitTargets: THREE.Object3D[] = [];
  private readonly onWorldTap: (target: WorldTapTarget) => void;
  private readonly heartTreeFocusPos: THREE.Vector3;

  private useBloom = true;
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    // Far plane MUST exceed the 185m sky dome radius so the horizon never clips
    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.25, 260);

    // Post-processing composer with subtle cozy bloom
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.22,
      0.55,
      0.86
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // World systems
    this.skyWeather = new SkyWeatherSystem(this.scene, initialState.settings.highQuality ? 1024 : 512);
    this.scene.add(this.skyWeather.group);

    this.terrain = new TerrainAndProps();
    this.scene.add(this.terrain.group);
    this.hitTargets.push(
      this.terrain.marketHitMesh,
      this.terrain.workshopHitMesh,
      this.terrain.heartTreeHitMesh,
      this.terrain.mailboxHitMesh
    );

    this.villagers = new VillagerFigures();
    this.scene.add(this.villagers.group);
    this.hitTargets.push(...this.villagers.hitMeshes);
    this.villagerPositions.push(...this.villagers.getVillagerPositions());

    // 4x4 grid of 16 raised garden beds aligned with GARDEN_ORIGIN & greenhouse row 0
    for (const bed of initialState.beds) {
      const wx = GARDEN_ORIGIN.x + GRID_OFFSET + bed.col * GRID_SPACING;
      const wz = GARDEN_ORIGIN.z + GRID_OFFSET + bed.row * GRID_SPACING;
      const pos = new THREE.Vector3(wx, getTerrainHeight(wx, wz), wz);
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

    this.particles = new ParticleSystem(200);
    this.scene.add(this.particles.group);

    this.heartTreeFocusPos = new THREE.Vector3(
      HEART_TREE_POS.x,
      getTerrainHeight(HEART_TREE_POS.x, HEART_TREE_POS.z) + 1.3,
      HEART_TREE_POS.z + 1.3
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
    this.useBloom = high;
    const dpr = Math.min(window.devicePixelRatio || 1, high ? 2 : 1.35);
    this.renderer.setPixelRatio(dpr);
    this.composer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = true;
    this.bloomPass.strength = high ? 0.22 : 0.0;
    this.skyWeather.setQuality(high);
  }

  public setPlayerPose(x: number, z: number, yaw: number): void {
    const y = getTerrainHeight(x, z);
    this.player.setPose(x, y, z, yaw);
    this.cameraController.setFollowTarget(this.player.position, this.player.yaw);
    this.skyWeather.setFocusPosition(this.player.position);
  }

  public getPlayerPosition(): THREE.Vector3 {
    return this.player.position;
  }

  public emitFootstepDust(): void {
    this.particles.emitFootstepDust(this.player.position);
  }

  public emitHeartTreeMagic(): void {
    this.particles.emitHybridMagic(this.heartTreeFocusPos);
  }

  public getHeartTreeFocusPos(): THREE.Vector3 {
    return this.heartTreeFocusPos;
  }

  public syncState(state: GameState): void {
    for (const bed of state.beds) {
      const view = this.bedViews[bed.id];
      if (view) view.sync(bed);
    }
    this.terrain.syncUpgrades(state);

    // Show floating event bubble on villagers with unread daily chat or ready chapter
    (['mei', 'barnaby', 'sora', 'kiki'] as VillagerId[]).forEach((vid) => {
      const vs = state.villagers[vid];
      const chapterReady =
        vs.chapter < HEART_THRESHOLDS.length &&
        vs.hearts >= (HEART_THRESHOLDS[vs.chapter] ?? 1);
      this.villagers.setBubbleVisible(vid, !vs.talkedToday || chapterReady);
    });
  }

  public updateInteractTarget(state: GameState): InteractTarget | null {
    return this.interactionSystem.findBestTarget(
      this.player.position,
      this.player.yaw,
      state,
      this.bedPositions,
      this.villagerPositions
    );
  }

  public getBedWorldPos(bedId: number): THREE.Vector3 {
    return this.bedViews[bedId]?.getWorldCenter() ?? new THREE.Vector3();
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
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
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

    this.terrain.update(dt, elapsed, phase, nightGlow, state.weather);
    const didFootstep = this.player.update(dt, moveSpeed, maxSpeed, nightGlow);
    this.villagers.update(elapsed);

    const emitMist = elapsed - this.lastSprinklerBurst > 0.22;
    if (emitMist) this.lastSprinklerBurst = elapsed;

    for (const bv of this.bedViews) {
      const spinAngle = bv.update(elapsed, dt);
      if (spinAngle >= 0 && emitMist) {
        this.particles.emitSprinklerMist(bv.getSprinklerWorldPos(), spinAngle);
      }
    }

    this.particles.update(dt);
    this.interactionSystem.update(dt, interactTarget);

    this.cameraController.setFollowTarget(this.player.position, this.player.yaw);
    this.cameraController.update(dt);

    if (this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    return didFootstep;
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.cameraController.dispose();
    this.terrain.dispose();
    this.skyWeather.dispose();
    this.player.dispose?.();
    disposeToonCaches();
    this.renderer.dispose();
  }
}
