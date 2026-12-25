import * as THREE from 'three';
import { createFlatToonMaterial, createToonMaterial, getProceduralTexture } from './toonMaterials';

function createLanternHaloTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 232, 168, 0.92)');
  grad.addColorStop(0.35, 'rgba(255, 192, 92, 0.45)');
  grad.addColorStop(0.75, 'rgba(255, 146, 56, 0.10)');
  grad.addColorStop(1, 'rgba(255, 146, 56, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stylized Ghibli-inspired playable 3D character: Rowan.
 * Local forward is +Z (so yaw = Math.PI faces north -Z, yaw = 0 faces south +Z).
 */
export class PlayerCharacter {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public yaw = Math.PI;

  private readonly bodyPivot = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly hatPivot = new THREE.Group();
  private readonly backpackPivot = new THREE.Group();
  private readonly scarfTailPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly shadowDisc: THREE.Mesh;

  private readonly lanternBulbMat: THREE.MeshToonMaterial;
  private readonly lanternHalo: THREE.Sprite;
  private readonly lanternHaloTex: THREE.CanvasTexture;
  private readonly lanternLight: THREE.PointLight;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private elapsed = 0;
  private stridePhase = 0;
  private smoothSpeedRatio = 0;
  private interactTimer = 0;
  private readonly interactDuration = 0.36;

  constructor() {
    this.group.name = 'player_rowan';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    // Cohesive cel-shaded palette with warm golden-hour rim lighting
    const skinMat = trackMat(createFlatToonMaterial('#fbdcc4', { rimStrength: 0.34, rimColor: '#fff0d4' }));
    const cheekMat = trackMat(createFlatToonMaterial('#f29c9b', { transparent: true, opacity: 0.72 }));
    const hairMat = trackMat(createFlatToonMaterial('#6b422a', { rimStrength: 0.25, rimColor: '#ffd8a8' }));
    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#2b201c' }));
    const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));

    const shirtMat = trackMat(createFlatToonMaterial('#fbf1dc', { rimStrength: 0.28 }));
    const denimMat = trackMat(createFlatToonMaterial('#4b6c94', { rimStrength: 0.32, rimColor: '#cfe2ff' }));
    const denimDarkMat = trackMat(createFlatToonMaterial('#385478', { rimStrength: 0.22 }));
    const brassMat = trackMat(createFlatToonMaterial('#e8bd55', { rimStrength: 0.35 }));
    const scarfMat = trackMat(createFlatToonMaterial('#cc543f', { rimStrength: 0.32, rimColor: '#ffd2a6' }));
    const strawMat = trackMat(
      createToonMaterial({
        color: '#e6c26e',
        map: getProceduralTexture('timber', 1.4, 0.7),
        rimStrength: 0.38,
        rimColor: '#fff2c2',
      })
    );
    const ribbonMat = trackMat(createFlatToonMaterial('#bf5a44', { rimStrength: 0.24 }));
    const ribbonSageMat = trackMat(createFlatToonMaterial('#739c68', { rimStrength: 0.24 }));
    const leatherMat = trackMat(createFlatToonMaterial('#824e2d', { rimStrength: 0.26 }));
    const leatherLightMat = trackMat(createFlatToonMaterial('#a66c41', { rimStrength: 0.24 }));
    const bedrollMat = trackMat(createFlatToonMaterial('#6f9663', { rimStrength: 0.28 }));
    const bootSoleMat = trackMat(createFlatToonMaterial('#d9c7a8'));
    const metalMat = trackMat(createFlatToonMaterial('#6d7278', { rimStrength: 0.3 }));
    const ironMat = trackMat(createFlatToonMaterial('#3b322c'));

    // Soft ground contact shadow disc
    this.shadowDisc = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.42, 18)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x22301b,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      )
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.025;
    this.group.add(this.shadowDisc);

    // Body pivot at hip height so walking bounce & lean look lively
    this.bodyPivot.position.y = 0.44;
    this.group.add(this.bodyPivot);

    // ---------- Articulated Legs + Explorer Boots ----------
    const thighGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.072, 0.25, 10));
    const cuffGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.055, 10));
    const bootBodyGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.125, 0.205));
    const bootToeGeo = trackGeo(new THREE.SphereGeometry(0.076, 10, 8));
    const bootSoleGeo = trackGeo(new THREE.BoxGeometry(0.155, 0.036, 0.245));

    const buildLeg = (pivot: THREE.Group, xOffset: number): void => {
      pivot.position.set(xOffset, 0.44, 0);
      const leg = new THREE.Mesh(thighGeo, denimMat);
      leg.position.y = -0.14;
      leg.castShadow = true;
      pivot.add(leg);

      const cuff = new THREE.Mesh(cuffGeo, denimDarkMat);
      cuff.position.y = -0.26;
      pivot.add(cuff);

      const boot = new THREE.Mesh(bootBodyGeo, leatherMat);
      boot.position.set(0, -0.355, 0.02);
      boot.castShadow = true;
      pivot.add(boot);

      const toe = new THREE.Mesh(bootToeGeo, leatherMat);
      toe.position.set(0, -0.36, 0.1);
      toe.scale.set(0.96, 0.78, 1.08);
      pivot.add(toe);

      const sole = new THREE.Mesh(bootSoleGeo, bootSoleMat);
      sole.position.set(0, -0.422, 0.035);
      pivot.add(sole);

      this.group.add(pivot);
    };
    buildLeg(this.leftLegPivot, -0.115);
    buildLeg(this.rightLegPivot, 0.115);

    // ---------- Torso (Cream Shirt + Denim Overalls) ----------
    const pelvis = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.215, 0.225, 0.19, 12)), denimMat);
    pelvis.position.y = 0.08;
    pelvis.scale.set(1.0, 1.0, 0.84);
    pelvis.castShadow = true;
    this.bodyPivot.add(pelvis);

    const chest = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.185, 0.21, 0.34, 12)), shirtMat);
    chest.position.y = 0.28;
    chest.scale.set(1.0, 1.0, 0.82);
    chest.castShadow = true;
    this.bodyPivot.add(chest);

    // Overalls bib front + back panel
    const bibFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.23, 0.24, 0.045)), denimMat);
    bibFront.position.set(0, 0.27, 0.155);
    bibFront.rotation.x = -0.06;
    this.bodyPivot.add(bibFront);

    const pocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.1, 0.025)), denimDarkMat);
    pocket.position.set(0, 0.245, 0.182);
    this.bodyPivot.add(pocket);

    const belt = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.21, 0.028, 6, 14)), leatherMat);
    belt.position.y = 0.165;
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.0, 0.84, 1.0);
    this.bodyPivot.add(belt);

    const beltBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.062, 0.026)), brassMat);
    beltBuckle.position.set(0, 0.165, 0.182);
    this.bodyPivot.add(beltBuckle);

    // Overalls shoulder straps + brass button discs
    const strapGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.24, 0.036));
    const buttonGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 10));
    for (const side of [-1, 1]) {
      const strapFront = new THREE.Mesh(strapGeo, denimMat);
      strapFront.position.set(side * 0.088, 0.39, 0.135);
      strapFront.rotation.x = -0.35;
      this.bodyPivot.add(strapFront);

      const strapTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.032, 0.22)), denimMat);
      strapTop.position.set(side * 0.088, 0.452, 0.01);
      this.bodyPivot.add(strapTop);

      const strapBack = new THREE.Mesh(strapGeo, denimMat);
      strapBack.position.set(side * 0.088, 0.35, -0.145);
      strapBack.rotation.x = 0.22;
      this.bodyPivot.add(strapBack);

      const btn = new THREE.Mesh(buttonGeo, brassMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(side * 0.088, 0.345, 0.18);
      this.bodyPivot.add(btn);
    }

    // Cozy terracotta bandana / scarf + trailing tail
    const scarfRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.155, 0.048, 8, 14)), scarfMat);
    scarfRing.position.set(0, 0.445, 0.01);
    scarfRing.rotation.x = Math.PI / 2 + 0.08;
    scarfRing.scale.set(1.02, 0.9, 1.0);
    scarfRing.castShadow = true;
    this.bodyPivot.add(scarfRing);

    const knotFront = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.085, 0.14, 5)), scarfMat);
    knotFront.position.set(0, 0.39, 0.175);
    knotFront.rotation.x = Math.PI - 0.38;
    knotFront.scale.set(1.15, 1.0, 0.55);
    this.bodyPivot.add(knotFront);

    this.scarfTailPivot.position.set(0.06, 0.43, -0.13);
    const tailA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.18, 0.025)), scarfMat);
    tailA.position.set(0.01, -0.08, -0.04);
    tailA.rotation.set(0.32, 0.1, -0.2);
    this.scarfTailPivot.add(tailA);
    const tailB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.14, 0.022)), scarfMat);
    tailB.position.set(-0.045, -0.06, -0.05);
    tailB.rotation.set(0.45, -0.12, 0.25);
    this.scarfTailPivot.add(tailB);
    this.bodyPivot.add(this.scarfTailPivot);

    // ---------- Articulated Arms ----------
    const sleeveGeo = trackGeo(new THREE.CylinderGeometry(0.074, 0.084, 0.13, 10));
    const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.048, 0.17, 10));
    const handGeo = trackGeo(new THREE.SphereGeometry(0.056, 8, 7));

    const buildArm = (pivot: THREE.Group, side: -1 | 1): void => {
      pivot.position.set(side * 0.245, 0.39, 0.0);
      const sleeve = new THREE.Mesh(sleeveGeo, shirtMat);
      sleeve.position.set(side * 0.018, -0.05, 0);
      sleeve.rotation.z = side * 0.16;
      sleeve.castShadow = true;
      pivot.add(sleeve);

      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.position.set(side * 0.032, -0.17, 0.015);
      forearm.rotation.z = side * 0.1;
      forearm.rotation.x = -0.12;
      forearm.castShadow = true;
      pivot.add(forearm);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(side * 0.038, -0.265, 0.028);
      pivot.add(hand);

      this.bodyPivot.add(pivot);
    };
    buildArm(this.leftArmPivot, -1);
    buildArm(this.rightArmPivot, 1);

    // ---------- Chunky Leather Explorer Backpack ----------
    this.backpackPivot.position.set(0, 0.27, -0.195);
    const packBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.32, 0.17)), leatherMat);
    packBody.castShadow = true;
    this.backpackPivot.add(packBody);

    const packFlap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.335, 0.14, 0.185)), leatherLightMat);
    packFlap.position.set(0, 0.105, -0.005);
    this.backpackPivot.add(packFlap);

    const packBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.065, 0.024)), brassMat);
    packBuckle.position.set(0, 0.02, -0.095);
    this.backpackPivot.add(packBuckle);

    // Front pocket on pack
    const packPocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.12, 0.05)), leatherLightMat);
    packPocket.position.set(0, -0.085, -0.098);
    this.backpackPivot.add(packPocket);

    // Rolled sage bedroll lashed across top
    const bedroll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.38, 12)), bedrollMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.215, -0.015);
    bedroll.castShadow = true;
    this.backpackPivot.add(bedroll);

    for (const sx of [-0.11, 0.11]) {
      const lash = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.086, 0.014, 6, 12)), leatherMat);
      lash.rotation.y = Math.PI / 2;
      lash.position.set(sx, 0.215, -0.015);
      this.backpackPivot.add(lash);
    }

    // Wooden trowel peeking out right pocket
    const trowelHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.018, 0.16, 7)), leatherLightMat);
    trowelHandle.position.set(0.185, 0.08, -0.01);
    trowelHandle.rotation.z = -0.22;
    this.backpackPivot.add(trowelHandle);
    const trowelBlade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.09, 4)), metalMat);
    trowelBlade.position.set(0.205, 0.165, -0.01);
    trowelBlade.rotation.z = -0.22;
    trowelBlade.scale.set(1.0, 1.0, 0.45);
    this.backpackPivot.add(trowelBlade);

    // Canteen peeking out left pocket
    const canteen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.055, 10)), ribbonSageMat);
    canteen.rotation.z = Math.PI / 2;
    canteen.position.set(-0.19, -0.02, 0.0);
    this.backpackPivot.add(canteen);
    const cork = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.016, 0.036, 7)), strawMat);
    cork.position.set(-0.19, 0.055, 0.0);
    this.backpackPivot.add(cork);

    this.bodyPivot.add(this.backpackPivot);

    // ---------- Belt Lantern (Glows warmly when nightGlow > 0.2) ----------
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(0.235, 0.105, 0.045);

    const lanternCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.048, 0.028, 6)), ironMat);
    lanternCap.position.y = 0.042;
    lanternGroup.add(lanternCap);

    this.lanternBulbMat = trackMat(
      createFlatToonMaterial('#ffe6a3', {
        emissive: '#ffaa3d',
        emissiveIntensity: 0.2,
      })
    );
    const lanternGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.032, 0.072, 6)), this.lanternBulbMat);
    lanternGroup.add(lanternGlass);

    const lanternBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.02, 6)), ironMat);
    lanternBase.position.y = -0.042;
    lanternGroup.add(lanternBase);

    this.lanternHaloTex = createLanternHaloTexture();
    const haloMat = trackMat(
      new THREE.SpriteMaterial({
        map: this.lanternHaloTex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.lanternHalo = new THREE.Sprite(haloMat);
    this.lanternHalo.scale.set(0.65, 0.65, 1);
    lanternGroup.add(this.lanternHalo);

    this.lanternLight = new THREE.PointLight(0xffb55c, 0, 3.8, 2);
    this.lanternLight.position.set(0.06, 0.05, 0.08);
    this.lanternLight.visible = false;
    lanternGroup.add(this.lanternLight);

    this.bodyPivot.add(lanternGroup);

    // ---------- Expressive Chibi/Anime Head ----------
    this.headPivot.position.set(0, 0.46, 0);
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.265, 16, 14)), skinMat);
    head.position.y = 0.24;
    head.scale.set(1.04, 0.96, 1.0);
    head.castShadow = true;
    this.headPivot.add(head);

    // Ears
    const earGeo = trackGeo(new THREE.SphereGeometry(0.048, 8, 7));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(side * 0.26, 0.22, -0.01);
      ear.scale.set(0.65, 1.0, 0.85);
      this.headPivot.add(ear);
    }

    // Little nose
    const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.025, 6, 6)), skinMat);
    nose.position.set(0, 0.205, 0.258);
    this.headPivot.add(nose);

    // Eyes with crisp white highlight glints
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 8));
    const glintGeo = trackGeo(new THREE.SphereGeometry(0.013, 6, 6));
    const cheekGeo = trackGeo(new THREE.CircleGeometry(0.046, 10));
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.095, 0.23, 0.225);
      eye.scale.set(0.88, 1.15, 0.55);
      this.headPivot.add(eye);

      const glintTop = new THREE.Mesh(glintGeo, glintMat);
      glintTop.position.set(side * 0.095 + 0.012, 0.25, 0.246);
      this.headPivot.add(glintTop);

      const glintLow = new THREE.Mesh(glintGeo, glintMat);
      glintLow.position.set(side * 0.095 - 0.01, 0.215, 0.244);
      glintLow.scale.setScalar(0.55);
      this.headPivot.add(glintLow);

      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.position.set(side * 0.148, 0.18, 0.218);
      cheek.rotation.y = side * 0.45;
      cheek.scale.set(1.15, 0.72, 1.0);
      this.headPivot.add(cheek);
    }

    // Cozy gentle smile
    const smile = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.035, 0.007, 5, 10, Math.PI)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#6b3e30' }))
    );
    smile.position.set(0, 0.172, 0.242);
    smile.rotation.x = Math.PI - 0.15;
    this.headPivot.add(smile);

    // Cozy chestnut-brown hair tufts peeking out under straw hat
    const hairBack = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.285, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      hairMat
    );
    hairBack.position.set(0, 0.265, -0.025);
    hairBack.rotation.x = -0.35;
    hairBack.castShadow = true;
    this.headPivot.add(hairBack);

    const tuftGeo = trackGeo(new THREE.ConeGeometry(0.068, 0.15, 6));
    const tuftSpecs: Array<[number, number, number, number, number]> = [
      [-0.14, 0.34, 0.18, 0.45, 0.35],
      [-0.04, 0.35, 0.22, 0.52, 0.12],
      [0.06, 0.35, 0.21, 0.5, -0.18],
      [0.15, 0.33, 0.17, 0.42, -0.38],
      [-0.22, 0.24, 0.11, 0.18, 0.5],
      [0.22, 0.24, 0.11, 0.18, -0.5],
    ];
    for (const [tx, ty, tz, rx, rz] of tuftSpecs) {
      const tuft = new THREE.Mesh(tuftGeo, hairMat);
      tuft.position.set(tx, ty, tz);
      tuft.rotation.set(rx + Math.PI * 0.72, 0, rz);
      tuft.scale.set(0.95, 1.0, 0.6);
      this.headPivot.add(tuft);
    }

    // ---------- Wide Woven Straw Hat + Terracotta/Sage Ribbon & Bow ----------
    this.hatPivot.position.set(0, 0.41, -0.02);
    this.hatPivot.rotation.set(-0.12, 0, 0.04);

    // Thick painterly brim
    const brimOuter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.49, 0.52, 0.04, 22)), strawMat);
    brimOuter.position.y = 0.0;
    brimOuter.scale.set(1.06, 1.0, 1.02);
    brimOuter.castShadow = true;
    brimOuter.receiveShadow = true;
    this.hatPivot.add(brimOuter);

    const brimLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.495, 0.028, 7, 24)), strawMat);
    brimLip.rotation.x = Math.PI / 2;
    brimLip.position.y = -0.008;
    brimLip.scale.set(1.06, 1.02, 0.72);
    this.hatPivot.add(brimLip);

    // Crown dome
    const crownBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.245, 0.29, 0.18, 18)), strawMat);
    crownBase.position.y = 0.095;
    crownBase.castShadow = true;
    this.hatPivot.add(crownBase);

    const crownTop = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.245, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      strawMat
    );
    crownTop.position.y = 0.175;
    crownTop.scale.set(1.0, 0.52, 1.0);
    crownTop.castShadow = true;
    this.hatPivot.add(crownTop);

    // Terracotta + sage ribbon band
    const ribbonMain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.278, 0.294, 0.068, 18)), ribbonMat);
    ribbonMain.position.y = 0.05;
    this.hatPivot.add(ribbonMain);

    const ribbonAccent = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.281, 0.286, 0.022, 18)), ribbonSageMat);
    ribbonAccent.position.y = 0.082;
    this.hatPivot.add(ribbonAccent);

    // Tiny trailing bow on back-right (-Z, +X)
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0.11, 0.05, -0.275);
    bowGroup.rotation.y = -0.35;
    const bowLoopGeo = trackGeo(new THREE.SphereGeometry(0.052, 8, 6));
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(bowLoopGeo, ribbonMat);
      loop.position.set(side * 0.048, 0.008, 0);
      loop.scale.set(1.25, 0.72, 0.5);
      loop.rotation.z = side * -0.25;
      bowGroup.add(loop);

      const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.14, 0.015)), ribbonMat);
      tail.position.set(side * 0.032, -0.075, -0.015);
      tail.rotation.set(0.26, 0, side * 0.28);
      bowGroup.add(tail);
    }
    const bowKnot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.026, 7, 6)), ribbonSageMat);
    bowGroup.add(bowKnot);
    this.hatPivot.add(bowGroup);

    this.headPivot.add(this.hatPivot);
    this.bodyPivot.add(this.headPivot);
  }

  public setPose(x: number, y: number, z: number, yaw: number): void {
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.group.position.copy(this.position);
    this.group.rotation.y = yaw;
  }

  public triggerInteractAnim(): void {
    this.interactTimer = this.interactDuration;
  }

  /**
   * Animates idle breathing, walk/run gait, interact reach/pour swing, and dusk belt lantern glow.
   * Returns true when crossing a footstep stride threshold so callers trigger audio.playFootstep().
   */
  public update(dt: number, moveSpeed: number, maxSpeed: number, nightGlow: number): boolean {
    const safeDt = Math.min(dt, 0.08);
    this.elapsed += safeDt;

    const targetRatio = maxSpeed > 0.01 ? THREE.MathUtils.clamp(moveSpeed / maxSpeed, 0, 1.35) : 0;
    const blend = 1 - Math.exp(-12 * safeDt);
    this.smoothSpeedRatio += (targetRatio - this.smoothSpeedRatio) * blend;

    const moving = moveSpeed > 0.3;
    const prevPhase = this.stridePhase;
    let stepped = false;

    if (moving || this.smoothSpeedRatio > 0.06) {
      const freq = 6.2 + this.smoothSpeedRatio * 5.6;
      this.stridePhase += safeDt * freq;
      if (moving && Math.floor(prevPhase / Math.PI) !== Math.floor(this.stridePhase / Math.PI)) {
        stepped = true;
      }
    }

    const r = this.smoothSpeedRatio;
    const swing = Math.sin(this.stridePhase);
    const bounce = Math.abs(Math.sin(this.stridePhase));
    const idleBreath = Math.sin(this.elapsed * 2.3);

    // Legs alternating swing scaled by speed
    const legAmp = 0.72 * Math.min(1.15, r);
    this.leftLegPivot.rotation.x = swing * legAmp;
    this.rightLegPivot.rotation.x = -swing * legAmp;

    // Torso bounce, breathing & cozy forward run lean
    this.bodyPivot.position.y = 0.44 + bounce * 0.075 * r + idleBreath * 0.012 * (1 - Math.min(1, r));
    this.bodyPivot.rotation.x = 0.14 * r;
    this.bodyPivot.rotation.z = Math.cos(this.stridePhase) * 0.045 * r;

    // Shadow gently shrinks when bouncing slightly off ground
    const shadowScale = 1 - bounce * 0.09 * r;
    this.shadowDisc.scale.setScalar(shadowScale);

    // Left arm swing
    this.leftArmPivot.rotation.x = -swing * 0.78 * Math.min(1.15, r) + idleBreath * 0.03;
    this.leftArmPivot.rotation.z = -0.06 - 0.06 * r;

    // Right arm swing + interact wave/reach/pour override (~0.36s)
    if (this.interactTimer > 0) {
      this.interactTimer = Math.max(0, this.interactTimer - safeDt);
      const t = 1 - this.interactTimer / this.interactDuration;
      const reach = Math.sin(t * Math.PI);
      this.rightArmPivot.rotation.x = -1.35 * reach;
      this.rightArmPivot.rotation.z = 0.22 + 0.35 * Math.sin(t * Math.PI * 2);
      this.bodyPivot.rotation.x += 0.12 * reach;
      this.headPivot.rotation.x = 0.1 * reach;
    } else {
      this.rightArmPivot.rotation.x = swing * 0.78 * Math.min(1.15, r) - idleBreath * 0.03;
      this.rightArmPivot.rotation.z = 0.06 + 0.06 * r;
      this.headPivot.rotation.x = -0.04 * r + Math.sin(this.elapsed * 1.4) * 0.025;
    }

    // Playful head bob, hat lag tilt, backpack sway & scarf flutter
    this.headPivot.position.y = 0.46 + idleBreath * 0.01;
    this.headPivot.rotation.z = -Math.cos(this.stridePhase) * 0.04 * r;

    this.hatPivot.rotation.x = -0.12 - bounce * 0.065 * r + Math.sin(this.elapsed * 1.6) * 0.015;
    this.hatPivot.rotation.z = 0.04 + Math.sin(this.stridePhase + 0.6) * 0.045 * r;

    this.backpackPivot.rotation.z = Math.sin(this.stridePhase - 0.5) * 0.065 * r;
    this.backpackPivot.rotation.x = -0.05 - bounce * 0.05 * r;

    this.scarfTailPivot.rotation.x = 0.18 + r * 0.48 + Math.sin(this.elapsed * 5.2 + this.stridePhase * 0.5) * (0.1 + 0.14 * r);
    this.scarfTailPivot.rotation.z = Math.cos(this.elapsed * 3.4) * 0.09;

    // Warm belt lantern glow ramping smoothly when nightGlow > 0.2
    const glowFactor = THREE.MathUtils.clamp((nightGlow - 0.15) / 0.65, 0, 1);
    const flicker = 0.92 + Math.sin(this.elapsed * 7.5) * 0.08;
    this.lanternBulbMat.emissiveIntensity = 0.18 + glowFactor * 1.45 * flicker;
    const haloMat = this.lanternHalo.material as THREE.SpriteMaterial;
    haloMat.opacity = glowFactor * 0.72 * flicker;
    const haloScale = 0.58 + glowFactor * 0.36 * flicker;
    this.lanternHalo.scale.set(haloScale, haloScale, 1);

    this.lanternLight.visible = nightGlow > 0.2;
    if (this.lanternLight.visible) {
      this.lanternLight.intensity = glowFactor * 2.2 * flicker;
    }

    return stepped;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.lanternHaloTex.dispose();
  }
}
