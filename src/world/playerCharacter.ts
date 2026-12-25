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
 * Refined Ghibli-inspired playable 3D character: Rowan.
 * Smooth CapsuleGeometry limbs, contoured LatheGeometry straw hat, rounded explorer pack,
 * cohesive sunlit palette, and soft expressive face.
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

    // Cohesive warm pastoral palette with gentle golden rim lights
    const skinMat = trackMat(createFlatToonMaterial('#fbdcc4', { rimStrength: 0.32, rimColor: '#fff0d4' }));
    const cheekMat = trackMat(createFlatToonMaterial('#f29c9b', { transparent: true, opacity: 0.68 }));
    const hairMat = trackMat(createFlatToonMaterial('#6d432b', { rimStrength: 0.24, rimColor: '#ffd9ad' }));
    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#2b201c' }));
    const browMat = trackMat(new THREE.MeshBasicMaterial({ color: '#593622' }));
    const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));

    const shirtMat = trackMat(createFlatToonMaterial('#fcf2de', { rimStrength: 0.26 }));
    const denimMat = trackMat(createFlatToonMaterial('#4d7098', { rimStrength: 0.3, rimColor: '#cfe2ff' }));
    const denimDarkMat = trackMat(createFlatToonMaterial('#38557a', { rimStrength: 0.2 }));
    const brassMat = trackMat(createFlatToonMaterial('#ecc158', { rimStrength: 0.32 }));
    const scarfMat = trackMat(createFlatToonMaterial('#cf5640', { rimStrength: 0.3, rimColor: '#ffd4a8' }));
    const strawMat = trackMat(
      createToonMaterial({
        color: '#e8c670',
        map: getProceduralTexture('timber', 1.4, 0.7),
        rimStrength: 0.36,
        rimColor: '#fff3c4',
      })
    );
    const ribbonMat = trackMat(createFlatToonMaterial('#bf5a44', { rimStrength: 0.24 }));
    const ribbonSageMat = trackMat(createFlatToonMaterial('#719c66', { rimStrength: 0.24 }));
    const leatherMat = trackMat(createFlatToonMaterial('#824e2d', { rimStrength: 0.24 }));
    const leatherLightMat = trackMat(createFlatToonMaterial('#a86e42', { rimStrength: 0.22 }));
    const bedrollMat = trackMat(createFlatToonMaterial('#6e9661', { rimStrength: 0.26 }));
    const bootSoleMat = trackMat(createFlatToonMaterial('#dbc9aa'));
    const metalMat = trackMat(createFlatToonMaterial('#6d7278', { rimStrength: 0.28 }));
    const ironMat = trackMat(createFlatToonMaterial('#3b322c'));

    // Soft ground contact shadow disc
    this.shadowDisc = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.44, 18)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x22301b,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        })
      )
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.025;
    this.group.add(this.shadowDisc);

    // Body pivot at hip height
    this.bodyPivot.position.y = 0.44;
    this.group.add(this.bodyPivot);

    // ---------- Smooth Capsule Legs + Rounded Explorer Boots ----------
    const legGeo = trackGeo(new THREE.CapsuleGeometry(0.078, 0.16, 6, 10));
    const cuffGeo = trackGeo(new THREE.TorusGeometry(0.076, 0.022, 6, 12));
    const bootGeo = trackGeo(new THREE.CapsuleGeometry(0.072, 0.1, 6, 10));
    const soleGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.095, 0.036, 12));

    const buildLeg = (pivot: THREE.Group, xOffset: number): void => {
      pivot.position.set(xOffset, 0.44, 0);
      const leg = new THREE.Mesh(legGeo, denimMat);
      leg.position.y = -0.14;
      leg.castShadow = true;
      pivot.add(leg);

      const cuff = new THREE.Mesh(cuffGeo, denimDarkMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.26;
      pivot.add(cuff);

      const boot = new THREE.Mesh(bootGeo, leatherMat);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(0, -0.355, 0.045);
      boot.scale.set(0.95, 1.0, 0.92);
      boot.castShadow = true;
      pivot.add(boot);

      const sole = new THREE.Mesh(soleGeo, bootSoleMat);
      sole.position.set(0, -0.415, 0.045);
      sole.scale.set(0.92, 1.0, 1.4);
      pivot.add(sole);

      this.group.add(pivot);
    };
    buildLeg(this.leftLegPivot, -0.11);
    buildLeg(this.rightLegPivot, 0.11);

    // ---------- Smooth Lathe Torso (Cream Shirt + Overalls) ----------
    const torsoPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.18, 0.01),
      new THREE.Vector2(0.225, 0.1),
      new THREE.Vector2(0.215, 0.22),
      new THREE.Vector2(0.2, 0.34),
      new THREE.Vector2(0.155, 0.44),
      new THREE.Vector2(0, 0.46),
    ];
    const chest = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(torsoPts, 14)), shirtMat);
    chest.scale.set(1.02, 1.0, 0.85);
    chest.castShadow = true;
    this.bodyPivot.add(chest);

    // Rounded overalls lower shorts/pelvis
    const pelvisPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.195, 0.01),
      new THREE.Vector2(0.232, 0.1),
      new THREE.Vector2(0.222, 0.2),
      new THREE.Vector2(0, 0.21),
    ];
    const pelvis = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(pelvisPts, 14)), denimMat);
    pelvis.position.y = -0.02;
    pelvis.scale.set(1.03, 1.0, 0.88);
    pelvis.castShadow = true;
    this.bodyPivot.add(pelvis);

    // Curved overalls bib front + rounded pocket
    const bibFront = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.11, 0.08, 5, 10)), denimMat);
    bibFront.position.set(0, 0.26, 0.15);
    bibFront.scale.set(1.05, 1.0, 0.32);
    bibFront.rotation.x = -0.08;
    this.bodyPivot.add(bibFront);

    const pocket = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.03, 4, 8)), denimDarkMat);
    pocket.rotation.z = Math.PI / 2;
    pocket.position.set(0, 0.24, 0.184);
    pocket.scale.set(0.85, 1.0, 0.32);
    this.bodyPivot.add(pocket);

    // Belt & rounded brass buckle
    const belt = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.218, 0.026, 6, 16)), leatherMat);
    belt.position.y = 0.165;
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.02, 0.88, 1.0);
    this.bodyPivot.add(belt);

    const beltBuckle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 8)), brassMat);
    beltBuckle.rotation.x = Math.PI / 2;
    beltBuckle.position.set(0, 0.165, 0.195);
    this.bodyPivot.add(beltBuckle);

    // Contoured overalls straps + brass buttons
    const strapCurveGeo = trackGeo(new THREE.CapsuleGeometry(0.026, 0.22, 4, 8));
    const buttonGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 10));
    for (const side of [-1, 1]) {
      const sf = new THREE.Mesh(strapCurveGeo, denimMat);
      sf.position.set(side * 0.086, 0.38, 0.125);
      sf.rotation.x = -0.34;
      this.bodyPivot.add(sf);

      const sb = new THREE.Mesh(strapCurveGeo, denimMat);
      sb.position.set(side * 0.086, 0.34, -0.14);
      sb.rotation.x = 0.24;
      this.bodyPivot.add(sb);

      const btn = new THREE.Mesh(buttonGeo, brassMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(side * 0.086, 0.34, 0.184);
      this.bodyPivot.add(btn);
    }

    // Soft draped terracotta bandana / scarf + trailing rounded tails
    const scarfRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.15, 0.052, 8, 16)), scarfMat);
    scarfRing.position.set(0, 0.445, 0.01);
    scarfRing.rotation.x = Math.PI / 2 + 0.08;
    scarfRing.scale.set(1.04, 0.92, 1.0);
    scarfRing.castShadow = true;
    this.bodyPivot.add(scarfRing);

    const knotFront = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.09, 0.15, 7)), scarfMat);
    knotFront.position.set(0, 0.38, 0.175);
    knotFront.rotation.x = Math.PI - 0.38;
    knotFront.scale.set(1.18, 1.0, 0.48);
    this.bodyPivot.add(knotFront);

    this.scarfTailPivot.position.set(0.05, 0.43, -0.13);
    const tailGeo = trackGeo(new THREE.CapsuleGeometry(0.032, 0.14, 4, 8));
    const tailA = new THREE.Mesh(tailGeo, scarfMat);
    tailA.position.set(0.015, -0.09, -0.045);
    tailA.rotation.set(0.35, 0.1, -0.2);
    tailA.scale.set(1.1, 1.0, 0.45);
    const tailB = new THREE.Mesh(tailGeo, scarfMat);
    tailB.position.set(-0.045, -0.07, -0.055);
    tailB.rotation.set(0.45, -0.12, 0.28);
    tailB.scale.set(0.95, 0.85, 0.45);
    this.scarfTailPivot.add(tailA, tailB);
    this.bodyPivot.add(this.scarfTailPivot);

    // ---------- Smooth Capsule Arms ----------
    const sleeveGeo = trackGeo(new THREE.CapsuleGeometry(0.072, 0.06, 6, 10));
    const forearmGeo = trackGeo(new THREE.CapsuleGeometry(0.048, 0.13, 6, 10));
    const handGeo = trackGeo(new THREE.SphereGeometry(0.054, 9, 7));

    const buildArm = (pivot: THREE.Group, side: -1 | 1): void => {
      pivot.position.set(side * 0.235, 0.39, 0.0);
      const sleeve = new THREE.Mesh(sleeveGeo, shirtMat);
      sleeve.position.set(side * 0.018, -0.045, 0);
      sleeve.rotation.z = side * 0.22;
      sleeve.castShadow = true;
      pivot.add(sleeve);

      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.position.set(side * 0.034, -0.17, 0.018);
      forearm.rotation.z = side * 0.12;
      forearm.rotation.x = -0.14;
      forearm.castShadow = true;
      pivot.add(forearm);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(side * 0.042, -0.265, 0.032);
      pivot.add(hand);

      this.bodyPivot.add(pivot);
    };
    buildArm(this.leftArmPivot, -1);
    buildArm(this.rightArmPivot, 1);

    // ---------- Rounded Leather Explorer Backpack ----------
    this.backpackPivot.position.set(0, 0.27, -0.195);
    const packBody = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.145, 0.14, 6, 12)), leatherMat);
    packBody.scale.set(1.16, 1.0, 0.68);
    packBody.castShadow = true;
    this.backpackPivot.add(packBody);

    const packFlap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)), leatherLightMat);
    packFlap.position.set(0, 0.06, -0.01);
    packFlap.scale.set(1.06, 0.72, 0.68);
    this.backpackPivot.add(packFlap);

    const packBuckle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 8)), brassMat);
    packBuckle.rotation.x = Math.PI / 2;
    packBuckle.position.set(0, 0.015, -0.115);
    this.backpackPivot.add(packBuckle);

    // Rolled sage bedroll lashed across top
    const bedroll = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.076, 0.24, 6, 10)), bedrollMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.22, -0.015);
    bedroll.castShadow = true;
    this.backpackPivot.add(bedroll);

    const lashGeo = trackGeo(new THREE.TorusGeometry(0.08, 0.013, 6, 12));
    for (const sx of [-0.1, 0.1]) {
      const lash = new THREE.Mesh(lashGeo, leatherMat);
      lash.rotation.y = Math.PI / 2;
      lash.position.set(sx, 0.22, -0.015);
      this.backpackPivot.add(lash);
    }

    // Wooden trowel peeking out right pocket
    const trowelHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.019, 0.017, 0.15, 7)), leatherLightMat);
    trowelHandle.position.set(0.18, 0.08, -0.01);
    trowelHandle.rotation.z = -0.22;
    const trowelBlade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.09, 5)), metalMat);
    trowelBlade.position.set(0.2, 0.165, -0.01);
    trowelBlade.rotation.z = -0.22;
    trowelBlade.scale.set(1.0, 1.0, 0.42);
    this.backpackPivot.add(trowelHandle, trowelBlade);

    // Sage canteen on left side
    const canteen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.052, 10)), ribbonSageMat);
    canteen.rotation.z = Math.PI / 2;
    canteen.position.set(-0.185, -0.02, 0);
    const cork = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.017, 0.015, 0.034, 7)), strawMat);
    cork.position.set(-0.185, 0.05, 0);
    this.backpackPivot.add(canteen, cork);

    this.bodyPivot.add(this.backpackPivot);

    // ---------- Warm Belt Lantern ----------
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(0.23, 0.105, 0.05);

    const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.052, 0.036, 7)), ironMat);
    lanternCap.position.y = 0.044;
    this.lanternBulbMat = trackMat(
      createFlatToonMaterial('#ffe6a3', { emissive: '#ffaa3d', emissiveIntensity: 0.2 })
    );
    const lanternGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.031, 0.072, 7)), this.lanternBulbMat);
    const lanternBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.035, 0.02, 7)), ironMat);
    lanternBase.position.y = -0.042;
    lanternGroup.add(lanternCap, lanternGlass, lanternBase);

    this.lanternHaloTex = createLanternHaloTexture();
    this.lanternHalo = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: this.lanternHaloTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      )
    );
    this.lanternHalo.scale.set(0.65, 0.65, 1);
    lanternGroup.add(this.lanternHalo);

    this.lanternLight = new THREE.PointLight(0xffb55c, 0, 3.8, 2);
    this.lanternLight.position.set(0.06, 0.05, 0.08);
    this.lanternLight.visible = false;
    lanternGroup.add(this.lanternLight);

    this.bodyPivot.add(lanternGroup);

    // ---------- Expressive Anime Head ----------
    this.headPivot.position.set(0, 0.455, 0);
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.268, 16, 14)), skinMat);
    head.position.y = 0.235;
    head.scale.set(1.04, 0.96, 1.0);
    head.castShadow = true;
    this.headPivot.add(head);

    const earGeo = trackGeo(new THREE.SphereGeometry(0.046, 8, 7));
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.035, 8, 8));
    const glintGeo = trackGeo(new THREE.SphereGeometry(0.013, 6, 6));
    const cheekGeo = trackGeo(new THREE.CircleGeometry(0.046, 10));
    const browGeo = trackGeo(new THREE.CapsuleGeometry(0.008, 0.042, 3, 5));

    const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.023, 6, 6)), skinMat);
    nose.position.set(0, 0.2, 0.26);
    this.headPivot.add(nose);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(side * 0.262, 0.215, -0.01);
      ear.scale.set(0.62, 1.0, 0.85);
      this.headPivot.add(ear);

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.095, 0.228, 0.228);
      eye.scale.set(0.86, 1.16, 0.55);
      this.headPivot.add(eye);

      const brow = new THREE.Mesh(browGeo, browMat);
      brow.rotation.z = Math.PI / 2 + side * -0.14;
      brow.position.set(side * 0.095, 0.292, 0.232);
      this.headPivot.add(brow);

      const glintTop = new THREE.Mesh(glintGeo, glintMat);
      glintTop.position.set(side * 0.095 + 0.012, 0.248, 0.25);
      const glintLow = new THREE.Mesh(glintGeo, glintMat);
      glintLow.position.set(side * 0.095 - 0.01, 0.212, 0.246);
      glintLow.scale.setScalar(0.55);
      this.headPivot.add(glintTop, glintLow);

      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.position.set(side * 0.148, 0.175, 0.22);
      cheek.rotation.y = side * 0.45;
      cheek.scale.set(1.15, 0.72, 1.0);
      this.headPivot.add(cheek);
    }

    const smile = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.034, 0.007, 5, 10, Math.PI)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#6b3e30' }))
    );
    smile.position.set(0, 0.168, 0.246);
    smile.rotation.x = Math.PI - 0.15;
    this.headPivot.add(smile);

    // Chestnut hair dome + softly swept bangs
    const hairBack = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.288, 15, 12, 0, Math.PI * 2, 0, Math.PI * 0.64)),
      hairMat
    );
    hairBack.position.set(0, 0.26, -0.025);
    hairBack.rotation.x = -0.35;
    hairBack.castShadow = true;
    this.headPivot.add(hairBack);

    const tuftGeo = trackGeo(new THREE.CapsuleGeometry(0.038, 0.08, 4, 7));
    const tuftSpecs: Array<[number, number, number, number, number]> = [
      [-0.14, 0.34, 0.19, 0.42, 0.42],
      [-0.04, 0.355, 0.225, 0.48, 0.14],
      [0.06, 0.35, 0.215, 0.46, -0.18],
      [0.15, 0.33, 0.175, 0.4, -0.4],
      [-0.225, 0.23, 0.11, 0.16, 0.5],
      [0.225, 0.23, 0.11, 0.16, -0.5],
    ];
    for (const [tx, ty, tz, rx, rz] of tuftSpecs) {
      const tuft = new THREE.Mesh(tuftGeo, hairMat);
      tuft.position.set(tx, ty, tz);
      tuft.rotation.set(rx + Math.PI * 0.72, 0, rz);
      tuft.scale.set(1.05, 1.0, 0.55);
      this.headPivot.add(tuft);
    }

    // ---------- Smooth LatheGeometry Woven Straw Hat ----------
    this.hatPivot.position.set(0, 0.41, -0.02);
    this.hatPivot.rotation.set(-0.12, 0, 0.04);

    const hatPts = [
      new THREE.Vector2(0, 0.255),
      new THREE.Vector2(0.14, 0.25),
      new THREE.Vector2(0.245, 0.21),
      new THREE.Vector2(0.285, 0.07),
      new THREE.Vector2(0.32, 0.025),
      new THREE.Vector2(0.47, -0.012),
      new THREE.Vector2(0.545, -0.045),
      new THREE.Vector2(0.535, -0.068),
      new THREE.Vector2(0.44, -0.036),
      new THREE.Vector2(0.26, -0.005),
      new THREE.Vector2(0.22, 0.03),
    ];
    const hatMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(hatPts, 24)), strawMat);
    hatMesh.scale.set(1.06, 1.0, 1.02);
    hatMesh.castShadow = true;
    hatMesh.receiveShadow = true;
    this.hatPivot.add(hatMesh);

    const ribbonMain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.278, 0.296, 0.068, 22)), ribbonMat);
    ribbonMain.position.y = 0.06;
    ribbonMain.scale.set(1.04, 1.0, 1.01);
    const ribbonAccent = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.286, 0.02, 22)), ribbonSageMat);
    ribbonAccent.position.y = 0.095;
    ribbonAccent.scale.set(1.04, 1.0, 1.01);
    this.hatPivot.add(ribbonMain, ribbonAccent);

    // Trailing ribbon bow on back-right
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0.12, 0.06, -0.285);
    bowGroup.rotation.y = -0.35;
    const bowLoopGeo = trackGeo(new THREE.SphereGeometry(0.052, 8, 6));
    const bowTailGeo = trackGeo(new THREE.CapsuleGeometry(0.017, 0.11, 3, 6));
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(bowLoopGeo, ribbonMat);
      loop.position.set(side * 0.048, 0.008, 0);
      loop.scale.set(1.25, 0.72, 0.5);
      loop.rotation.z = side * -0.25;
      const tail = new THREE.Mesh(bowTailGeo, ribbonMat);
      tail.position.set(side * 0.032, -0.075, -0.015);
      tail.rotation.set(0.26, 0, side * 0.28);
      tail.scale.set(1.1, 1.0, 0.4);
      bowGroup.add(loop, tail);
    }
    bowGroup.add(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.026, 7, 6)), ribbonSageMat));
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

    const legAmp = 0.72 * Math.min(1.15, r);
    this.leftLegPivot.rotation.x = swing * legAmp;
    this.rightLegPivot.rotation.x = -swing * legAmp;

    this.bodyPivot.position.y = 0.44 + bounce * 0.075 * r + idleBreath * 0.012 * (1 - Math.min(1, r));
    this.bodyPivot.rotation.x = 0.14 * r;
    this.bodyPivot.rotation.z = Math.cos(this.stridePhase) * 0.042 * r;

    this.shadowDisc.scale.setScalar(1 - bounce * 0.09 * r);

    this.leftArmPivot.rotation.x = -swing * 0.78 * Math.min(1.15, r) + idleBreath * 0.03;
    this.leftArmPivot.rotation.z = -0.06 - 0.06 * r;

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

    this.headPivot.position.y = 0.455 + idleBreath * 0.01;
    this.headPivot.rotation.z = -Math.cos(this.stridePhase) * 0.038 * r;

    this.hatPivot.rotation.x = -0.12 - bounce * 0.06 * r + Math.sin(this.elapsed * 1.6) * 0.015;
    this.hatPivot.rotation.z = 0.04 + Math.sin(this.stridePhase + 0.6) * 0.042 * r;

    this.backpackPivot.rotation.z = Math.sin(this.stridePhase - 0.5) * 0.06 * r;
    this.backpackPivot.rotation.x = -0.05 - bounce * 0.045 * r;

    this.scarfTailPivot.rotation.x =
      0.18 + r * 0.48 + Math.sin(this.elapsed * 5.2 + this.stridePhase * 0.5) * (0.1 + 0.14 * r);
    this.scarfTailPivot.rotation.z = Math.cos(this.elapsed * 3.4) * 0.09;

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
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.lanternHaloTex.dispose();
  }
}
