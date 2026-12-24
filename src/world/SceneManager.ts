import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GardenBedView } from '../crops/gardenBed';
import { ParticleSystem } from '../crops/particles';
import type { GameState, VillagerId } from '../systems/types';
import { CameraController, type TapEvent } from './cameraController';
import { SkyWeatherSystem } from './skyWeather';
import { TerrainAndProps } from './terrainAndProps';
import { VillagerFigures } from './villagerFigures';

export type WorldTapTarget =
  | { type: 'bed'; bedId: number }
  | { type: 'villager'; villagerId: VillagerId }
  | { type: 'market' };

const GRID_SPACING = 1.98;
const GRID_OFFSET = -((3 * GRID_SPACING) / 2);

export class SceneManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly composer: EffectComposer;
  public readonly particles: ParticleSystem;
  public readonly cameraController: CameraController;

  private readonly bloomPass: UnrealBloomPass;
  private readonly skyWeather: SkyWeatherSystem;
  private readonly terrain: TerrainAndProps;
  private readonly villagers: VillagerFigures;
  private readonly bedViews: GardenBedView[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hitTargets: THREE.Object3D[] = [];
  private readonly onWorldTap: (target: WorldTapTarget) => void;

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
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.25, 160);

    // Post-processing composer with subtle cozy bloom
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.24,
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
    this.hitTargets.push(this.terrain.refs.marketHitMesh);

    this.villagers = new VillagerFigures();
    this.scene.add(this.villagers.group);
    this.hitTargets.push(...this.villagers.hitMeshes);

    // 4x4 grid of 16 raised garden beds
    for (const bed of initialState.beds) {
      const pos = new THREE.Vector3(
        GRID_OFFSET + bed.col * GRID_SPACING,
        0,
        GRID_OFFSET + bed.row * GRID_SPACING
      );
      const bv = new GardenBedView(bed, pos);
      this.bedViews.push(bv);
      this.scene.add(bv.group);
      this.hitTargets.push(bv.hitMesh);
    }

    this.particles = new ParticleSystem(200);
    this.scene.add(this.particles.group);

    this.cameraController = new CameraController(this.camera, canvas, (ev) => this.handleTap(ev));
    this.cameraController.setTitleMode(!initialState.started);

    this.setQuality(initialState.settings.highQuality);
    this.syncState(initialState);

    window.addEventListener('resize', this.handleResize);
  }

  public setQuality(high: boolean): void {
    this.useBloom = high;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, high ? 2 : 1.35));
    this.renderer.shadowMap.enabled = true;
    this.bloomPass.strength = high ? 0.24 : 0.0;
  }

  public syncState(state: GameState): void {
    for (const bed of state.beds) {
      const view = this.bedViews[bed.id];
      if (view) view.sync(bed);
    }
    this.terrain.syncUpgrades(
      state.greenhouseUnlocked,
      state.beehives,
      state.cosmetics,
      state.season
    );
    // Show floating event bubble on villagers with unread story/talk available
    (['mei', 'barnaby', 'sora', 'kiki'] as VillagerId[]).forEach((vid) => {
      const vs = state.villagers[vid];
      this.villagers.setBubbleVisible(vid, !vs.talkedToday);
    });
  }

  public getBedWorldPos(bedId: number): THREE.Vector3 {
    return this.bedViews[bedId]?.getWorldCenter() ?? new THREE.Vector3();
  }

  public getVillagerWorldPos(id: VillagerId): THREE.Vector3 {
    return this.villagers.getPosition(id);
  }

  private handleTap(ev: TapEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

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

  public renderFrame(elapsed: number, dt: number, state: GameState): void {
    this.skyWeather.update(
      elapsed,
      dt,
      state.timeOfDay,
      state.weather,
      state.season,
      state.cosmetics.auroraFireflies
    );
    this.terrain.update(elapsed, dt, this.skyWeather.nightGlow);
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
    this.cameraController.update(dt);

    if (this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.cameraController.dispose();
    this.renderer.dispose();
  }
}
