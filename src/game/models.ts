import * as THREE from 'three';
import { createSignboardTexture } from './textures';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  weaponMount?: THREE.Group;
}

const SKIN_TONES = [0xc68652, 0xb87644, 0xd49a6a, 0xa8683c, 0xcf915e];
const HAIR_COLORS = [0x1c1714, 0x261e1a, 0x181412];
const SAREE_COLORS = [0x9f1239, 0x0f766e, 0xc2410c, 0x6d28d9, 0xb45309, 0xbe185d, 0x1d4ed8];
const KURTA_COLORS = [0xf8f4e8, 0xf59e0b, 0x0369a1, 0x15803d, 0xd97706, 0x7c2d12, 0xe2e8f0];

function makeMaterial(color: number | string, roughness = 0.72, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function createShadowBlob(radius: number, texture: THREE.Texture): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

/**
 * Main player / remote friend avatar strictly wearing:
 * Crisp WHITE button-up shirt & BLACK jeans!
 */
export function createPlayerCharacter(
  shadowTex: THREE.Texture,
  labelName?: string,
  shirtTint = '#f7f8fa'
): CharacterRig {
  const root = new THREE.Group();
  root.add(createShadowBlob(0.7, shadowTex));

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = makeMaterial(0xc2814d, 0.56, 0.02);
  const whiteShirtMat = new THREE.MeshStandardMaterial({
    color: shirtTint,
    roughness: 0.6,
    metalness: 0.02,
  });
  const collarMat = makeMaterial(0xedeff3, 0.54, 0.02);
  const blackJeansMat = new THREE.MeshStandardMaterial({
    color: 0x13151a,
    roughness: 0.88,
    metalness: 0.04,
  });
  const beltMat = makeMaterial(0x2d1d12, 0.45, 0.25);
  const steelMat = makeMaterial(0xd4d4d8, 0.2, 0.92);
  const buckleMat = makeMaterial(0xc8a344, 0.24, 0.88);
  const shoeMat = makeMaterial(0x23201d, 0.5, 0.14);
  const soleMat = makeMaterial(0xf1f0ec, 0.86, 0.0);
  const hairMat = makeMaterial(0x161210, 0.82, 0.04);
  const beardMat = makeMaterial(0x1e1815, 0.9, 0.02);

  // Athletic waist & hips (Black denim jeans)
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.17, 0.25), blackJeansMat);
  hips.position.y = 0.9;
  hips.castShadow = true;
  bodyGroup.add(hips);

  // Belt & metallic buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.05, 0.268), beltMat);
  belt.position.y = 0.985;
  bodyGroup.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.03), buckleMat);
  buckle.position.set(0, 0.985, 0.135);
  bodyGroup.add(buckle);

  // Lower torso tapering smoothly to broad masculine chest/shoulders (Crisp white shirt)
  const lowerTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.25), whiteShirtMat);
  lowerTorso.position.y = 1.13;
  lowerTorso.castShadow = true;
  bodyGroup.add(lowerTorso);

  const upperChest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.28), whiteShirtMat);
  upperChest.position.y = 1.38;
  upperChest.castShadow = true;
  bodyGroup.add(upperChest);

  // Button placket, buttons, chest pocket & crisp folded collar
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.016), collarMat);
  placket.position.set(0, 1.28, 0.142);
  bodyGroup.add(placket);
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 8), buckleMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 1.44 - i * 0.11, 0.15);
    bodyGroup.add(btn);
  }
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.015), collarMat);
  pocket.position.set(0.14, 1.37, 0.142);
  bodyGroup.add(pocket);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.16, 0.09, 12), collarMat);
  collar.position.y = 1.565;
  bodyGroup.add(collar);

  // Strong male head with defined jaw, beard stubble, mustache, brows & short haircut
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.6, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.12, 10), skinMat);
  neck.position.y = 0.03;
  headGroup.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  skull.scale.set(0.96, 1.06, 0.99);
  skull.position.y = 0.22;
  skull.castShadow = true;
  headGroup.add(skull);

  // Sculpted masculine jawline & chin
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.22), skinMat);
  jaw.position.set(0, 0.135, 0.03);
  headGroup.add(jaw);

  // Neat trimmed beard & jawline shadow
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.248, 0.09, 0.165), beardMat);
  beard.position.set(0, 0.11, 0.068);
  headGroup.add(beard);

  // Ears
  [-0.165, 0.165].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), skinMat);
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(ex, 0.21, 0);
    headGroup.add(ear);
  });

  // Short classic Indian men's hairstyle
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.174, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairTop.position.set(0, 0.24, -0.015);
  hairTop.rotation.x = -0.18;
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.13), hairMat);
  hairBack.position.set(0, 0.2, -0.11);
  headGroup.add(hairBack);

  const hairQuiff = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.1), hairMat);
  hairQuiff.position.set(0, 0.365, 0.08);
  hairQuiff.rotation.x = -0.22;
  headGroup.add(hairQuiff);

  // Eyes, thick eyebrows, nose & crisp mustache
  const eyeMat = makeMaterial(0x111111, 0.25, 0.15);
  [-0.056, 0.056].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), eyeMat);
    eye.position.set(ex, 0.23, 0.152);
    headGroup.add(eye);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.016, 0.018), hairMat);
    brow.position.set(ex, 0.262, 0.154);
    headGroup.add(brow);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.062, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.19, 0.172);
  headGroup.add(nose);

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.022), hairMat);
  mustache.position.set(0, 0.156, 0.16);
  headGroup.add(mustache);

  // Muscular male arms (rolled crisp white shirt sleeves + wristwatch on left wrist)
  const buildArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.33, 1.48, 0);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.3, 10), whiteShirtMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    g.add(upper);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), collarMat);
    cuff.position.y = -0.265;
    g.add(cuff);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.29, 10), skinMat);
    forearm.position.y = -0.42;
    forearm.castShadow = true;
    g.add(forearm);

    if (side === -1) {
      const watchStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.036, 12), steelMat);
      watchStrap.position.y = -0.5;
      g.add(watchStrap);
      const watchDial = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 12), buckleMat);
      watchDial.rotation.x = Math.PI / 2;
      watchDial.position.set(0, -0.5, 0.054);
      g.add(watchDial);
    }

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.095), skinMat);
    hand.position.y = -0.59;
    g.add(hand);

    bodyGroup.add(g);
    return g;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Socket in right hand for visible 3rd-person weapons (baton, pistol, SMG, shotgun)
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.58, 0.08);
  rightArm.add(weaponMount);

  // Legs (black denim jeans + crisp sneakers)
  const buildLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.118, 0.85, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.084, 0.42, 10), blackJeansMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    g.add(thigh);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.38, 10), blackJeansMat);
    calf.position.y = -0.58;
    calf.castShadow = true;
    g.add(calf);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.098, 0.255), shoeMat);
    shoe.position.set(0, -0.79, 0.05);
    shoe.castShadow = true;
    g.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.265), soleMat);
    sole.position.set(0, -0.835, 0.05);
    g.add(sole);

    bodyGroup.add(g);
    return g;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  if (labelName) {
    const sprite = createFloatingNameSprite(labelName);
    sprite.position.set(0, 2.42, 0);
    root.add(sprite);
  }

  return { root, bodyGroup, leftLeg, rightLeg, leftArm, rightArm, headGroup, weaponMount };
}

export interface FirstPersonHandsRig {
  root: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  weaponMount: THREE.Group;
  steeringBar: THREE.Group;
  bikeCockpit: THREE.Group;
  autoCockpit: THREE.Group;
  carCockpit: THREE.Group;
  steeringWheel: THREE.Group;
}

/**
 * Comfortable first-person realistic male hands in rolled crisp white shirt sleeves
 * with silver wristwatch, plus per-vehicle cockpits (Bike handlebar, Auto-rickshaw
 * meter/hood, Car steering wheel) for true 360° "View From Hand" exploration.
 */
export function createFirstPersonHands(): FirstPersonHandsRig {
  const root = new THREE.Group();
  const skinMat = makeMaterial(0xc2814d, 0.56, 0.02);
  const whiteShirtMat = makeMaterial(0xf7f8fa, 0.62, 0.02);
  const cuffMat = makeMaterial(0xe5e7eb, 0.58, 0.02);
  const steelMat = makeMaterial(0xd4d4d8, 0.2, 0.92);
  const dialMat = makeMaterial(0x111827, 0.15, 0.6);
  const gripMat = makeMaterial(0x18181b, 0.85, 0.08);

  const buildFpArm = (side: -1 | 1) => {
    const g = new THREE.Group();

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.22, 10), whiteShirtMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, -0.02, 0.26);
    g.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.042, 10), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.012, 0.15);
    g.add(cuff);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.055, 0.26, 10), skinMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, 0.0, 0.03);
    g.add(forearm);

    if (side === -1) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 12), steelMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.002, -0.06);
      g.add(band);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.014, 12), dialMat);
      face.position.set(0, 0.044, -0.06);
      g.add(face);
    }

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.034, 0.105), skinMat);
    palm.position.set(0, 0.004, -0.13);
    g.add(palm);

    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.011, 0.068, 6), skinMat);
      f.rotation.x = Math.PI / 2 + 0.18;
      f.position.set(-0.03 + i * 0.02, -0.003, -0.2);
      g.add(f);
    }

    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.058, 6), skinMat);
    thumb.rotation.x = Math.PI / 2;
    thumb.rotation.z = side * -0.62;
    thumb.position.set(side * -0.054, 0.006, -0.145);
    g.add(thumb);

    // Lower, wider resting position so center viewport feels spacious and comfortable
    g.position.set(side * 0.36, -0.32, -0.44);
    g.rotation.set(0.16, side * 0.24, side * -0.1);
    root.add(g);
    return g;
  };

  const leftHand = buildFpArm(-1);
  const rightHand = buildFpArm(1);

  // Socket in right first-person hand for crisp visible 3D weapon + scope optic
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.02, 0.04, -0.14);
  rightHand.add(weaponMount);

  const steeringBar = new THREE.Group();
  steeringBar.visible = false;
  root.add(steeringBar);

  // 1. Motorcycle handlebar + speedometer + mirror stems
  const bikeCockpit = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.78, 10), steelMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, -0.28, -0.62);
  const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 8), gripMat);
  gripL.rotation.z = Math.PI / 2;
  gripL.position.set(-0.34, -0.28, -0.62);
  const gripR = gripL.clone();
  gripR.position.x = 0.34;
  const speedo = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.072, 0.055, 12), dialMat);
  speedo.rotation.x = 0.75;
  speedo.position.set(0, -0.23, -0.68);
  const mirrorL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), steelMat);
  mirrorL.position.set(-0.26, -0.18, -0.64);
  mirrorL.rotation.z = 0.35;
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 0.26;
  mirrorR.rotation.z = -0.35;
  bikeCockpit.add(bar, gripL, gripR, speedo, mirrorL, mirrorR);
  bikeCockpit.visible = false;
  steeringBar.add(bikeCockpit);

  // 2. Auto-Rickshaw yellow-black cockpit + handlebar + meter
  const autoCockpit = new THREE.Group();
  const autoHood = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.12, 0.34),
    makeMaterial(0xfacc15, 0.38, 0.18)
  );
  autoHood.position.set(0, -0.34, -0.78);
  const autoBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 8), gripMat);
  autoBar.rotation.z = Math.PI / 2;
  autoBar.position.set(0, -0.27, -0.62);
  const meter = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.07), makeMaterial(0x1e293b, 0.4, 0.5));
  meter.position.set(0.24, -0.23, -0.68);
  autoCockpit.add(autoHood, autoBar, meter);
  autoCockpit.visible = false;
  steeringBar.add(autoCockpit);

  // 3. Car Dashboard + rotating 3-spoke steering wheel
  const carCockpit = new THREE.Group();
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 0.34), makeMaterial(0x18181b, 0.72, 0.1));
  dash.position.set(0, -0.36, -0.74);
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, -0.29, -0.58);
  steeringWheel.rotation.x = -0.35;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 8, 22), gripMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.032, 12), makeMaterial(0x27272a, 0.5, 0.35));
  hub.rotation.x = Math.PI / 2;
  const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.024, 0.018), steelMat);
  spokeL.position.x = -0.08;
  const spokeR = spokeL.clone();
  spokeR.position.x = 0.08;
  const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.15, 0.018), steelMat);
  spokeB.position.y = -0.08;
  steeringWheel.add(rim, hub, spokeL, spokeR, spokeB);
  carCockpit.add(dash, steeringWheel);
  carCockpit.visible = false;
  steeringBar.add(carCockpit);

  root.visible = false;
  return { root, leftHand, rightHand, weaponMount, steeringBar, bikeCockpit, autoCockpit, carCockpit, steeringWheel };
}

/**
 * Detailed metallic 3D weapon meshes oriented pointing toward +Z (local forward)
 * for 3rd-person right hand; rotated 180° around Y when mounted in 1st-person hand.
 */
export function createWeaponMesh(
  id: 'baton' | 'pistol' | 'deagle' | 'uzi' | 'smg' | 'shotgun' | 'ak47' | 'm4a1' | 'scar' | 'sniper' | 'lmg'
): THREE.Group {
  const g = new THREE.Group();
  const gunmetal = makeMaterial(0x1f2937, 0.28, 0.85);
  const darkMetal = makeMaterial(0x0f172a, 0.35, 0.78);
  const steel = makeMaterial(0x94a3b8, 0.22, 0.92);
  const chrome = makeMaterial(0xe2e8f0, 0.14, 0.96);
  const polymer = makeMaterial(0x18181b, 0.72, 0.08);
  const wood = makeMaterial(0x854d0e, 0.65, 0.06);
  const tan = makeMaterial(0xb49768, 0.52, 0.22);
  const olive = makeMaterial(0x365314, 0.55, 0.15);
  const opticGlass = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
  const redDot = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });

  const makeFlash = (zPos: number, yPos: number, scale: number) => {
    const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 * scale, 0), flashMat);
    f.name = 'muzzleFlash';
    f.position.set(0, yPos, zPos);
    f.visible = false;
    return f;
  };

  if (id === 'baton') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 8), polymer);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.06);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 10), steel);
    guard.rotation.x = Math.PI / 2;
    guard.position.set(0, 0, 0.16);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 8), darkMetal);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.44);
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 0.72);
    g.add(handle, guard, shaft, tip);
  } else if (id === 'pistol' || id === 'deagle') {
    const heavy = id === 'deagle';
    const grip = new THREE.Mesh(new THREE.BoxGeometry(heavy ? 0.056 : 0.048, heavy ? 0.18 : 0.16, 0.088), polymer);
    grip.position.set(0, -0.055, 0.01);
    grip.rotation.x = -0.2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(heavy ? 0.058 : 0.05, 0.055, heavy ? 0.34 : 0.26), heavy ? chrome : darkMetal);
    frame.position.set(0, 0.025, heavy ? 0.14 : 0.1);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(heavy ? 0.066 : 0.056, heavy ? 0.068 : 0.055, heavy ? 0.36 : 0.29), heavy ? chrome : gunmetal);
    slide.position.set(0, 0.064, heavy ? 0.15 : 0.11);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(heavy ? 0.021 : 0.016, heavy ? 0.021 : 0.016, 0.11, 8), heavy ? darkMetal : steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.064, heavy ? 0.36 : 0.28);
    const sightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.055), darkMetal);
    sightFrame.position.set(0, 0.112, 0.09);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.008), opticGlass);
    lens.position.set(0, 0.114, 0.1);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), redDot);
    dot.position.set(0, 0.114, 0.105);
    g.add(grip, frame, slide, barrel, sightFrame, lens, dot, makeFlash(heavy ? 0.45 : 0.37, 0.064, heavy ? 1.25 : 0.9));
  } else if (id === 'uzi') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.115, 0.28), gunmetal);
    body.position.set(0, 0.045, 0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.18, 0.075), polymer);
    grip.position.set(0, -0.065, 0.09);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.055), darkMetal);
    mag.position.set(0, -0.11, 0.09);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.18, 8), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.052, 0.31);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, 0.2), steel);
    stock.position.set(0, 0.06, -0.1);
    g.add(body, grip, mag, barrel, stock, makeFlash(0.42, 0.052, 0.95));
  } else if (id === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.12, 0.36), darkMetal);
    body.position.set(0, 0.05, 0.15);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.08), polymer);
    grip.position.set(0, -0.06, 0.03);
    grip.rotation.x = -0.22;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.065), gunmetal);
    mag.position.set(0, -0.095, 0.19);
    mag.rotation.x = 0.08;
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.24, 10), gunmetal);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.055, 0.41);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.16, 8), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.56);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.2), polymer);
    stock.position.set(0, 0.04, -0.1);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.22), steel);
    rail.position.set(0, 0.12, 0.15);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.17, 10), darkMetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.158, 0.16);
    const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10), opticGlass);
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.158, 0.245);
    g.add(body, grip, mag, shroud, barrel, stock, rail, scopeTube, scopeLens, makeFlash(0.68, 0.055, 1.15));
  } else if (id === 'ak47') {
    // Iconic AK-47: Wooden stock, handguard, steel receiver, curved banana mag & front sight post
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.105, 0.28), wood);
    stock.position.set(0, 0.02, -0.14);
    stock.rotation.x = 0.12;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.105, 0.34), darkMetal);
    receiver.position.set(0, 0.055, 0.15);
    const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.035, 0.28), gunmetal);
    dustCover.position.set(0, 0.112, 0.12);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.16, 0.072), wood);
    grip.position.set(0, -0.055, 0.03);
    grip.rotation.x = -0.26;
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.088, 0.24), wood);
    handguard.position.set(0, 0.055, 0.42);
    // Curved banana magazine (2 angled segments)
    const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.15, 0.082), darkMetal);
    mag1.position.set(0, -0.06, 0.22);
    mag1.rotation.x = 0.18;
    const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.078), gunmetal);
    mag2.position.set(0, -0.17, 0.265);
    mag2.rotation.x = 0.42;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.36, 8), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.072, 0.65);
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8), gunmetal);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.105, 0.52);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.065, 0.028), darkMetal);
    frontSight.position.set(0, 0.115, 0.78);
    g.add(stock, receiver, dustCover, grip, handguard, mag1, mag2, barrel, gasTube, frontSight, makeFlash(0.86, 0.072, 1.35));
  } else if (id === 'm4a1' || id === 'scar') {
    const isScar = id === 'scar';
    const bodyMat = isScar ? tan : darkMetal;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.105, 0.26), isScar ? tan : polymer);
    stock.position.set(0, 0.035, -0.12);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.125, 0.38), bodyMat);
    receiver.position.set(0, 0.058, 0.16);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.165, 0.075), polymer);
    grip.position.set(0, -0.055, 0.04);
    grip.rotation.x = -0.22;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.078), isScar ? tan : gunmetal);
    mag.position.set(0, -0.095, 0.21);
    mag.rotation.x = 0.08;
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.26), isScar ? tan : gunmetal);
    handguard.position.set(0, 0.062, 0.45);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.3, 10), isScar ? steel : darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.068, 0.68);
    // Suppressor on M4A1
    if (!isScar) {
      const supp = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 10), polymer);
      supp.rotation.x = Math.PI / 2;
      supp.position.set(0, 0.068, 0.82);
      g.add(supp);
    }
    // Holo / ACOG top scope
    const scopeBase = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.15), darkMetal);
    scopeBase.position.set(0, 0.132, 0.16);
    const scopeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 10), darkMetal);
    scopeBody.rotation.x = Math.PI / 2;
    scopeBody.position.set(0, 0.168, 0.16);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 10), opticGlass);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.168, 0.242);
    g.add(stock, receiver, grip, mag, handguard, barrel, scopeBase, scopeBody, lens, makeFlash(isScar ? 0.85 : 0.94, 0.068, 1.2));
  } else if (id === 'sniper') {
    // AWM Sniper Rifle: Olive body, long fluted barrel, huge telescopic 4.5x scope & bipod
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.34), olive);
    stock.position.set(0, 0.02, -0.18);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.115, 0.56), olive);
    chassis.position.set(0, 0.048, 0.2);
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), steel);
    bolt.position.set(0.055, 0.095, 0.06);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.72, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.088, 0.78);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.09), steel);
    brake.position.set(0, 0.088, 1.16);
    // Large Sniper Scope
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.34, 12), darkMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.165, 0.2);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.09, 12), gunmetal);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.165, 0.38);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 12), opticGlass);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.165, 0.425);
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), steel);
    bipodL.rotation.z = 0.28;
    bipodL.position.set(-0.04, -0.05, 0.52);
    const bipodR = bipodL.clone();
    bipodR.rotation.z = -0.28;
    bipodR.position.x = 0.04;
    g.add(stock, chassis, bolt, barrel, brake, scope, bell, lens, bipodL, bipodR, makeFlash(1.25, 0.088, 1.6));
  } else if (id === 'lmg') {
    // M249 Heavy LMG: Bulky receiver, huge green ammo box, ventilated shroud & bipod
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.13, 0.28), polymer);
    stock.position.set(0, 0.03, -0.14);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.15, 0.46), darkMetal);
    body.position.set(0, 0.06, 0.2);
    const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.18, 0.14), olive);
    ammoBox.position.set(-0.02, -0.105, 0.22);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.1, 0.32), gunmetal);
    shroud.position.set(0, 0.075, 0.56);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.42, 10), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.082, 0.78);
    const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.065, 0.14), steel);
    carryHandle.position.set(0.025, 0.165, 0.36);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.17, 0.08), polymer);
    grip.position.set(0, -0.055, 0.02);
    grip.rotation.x = -0.2;
    g.add(stock, body, ammoBox, shroud, barrel, carryHandle, grip, makeFlash(1.02, 0.082, 1.5));
  } else {
    // Pump-Action Tactical Shotgun
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.11, 0.3), wood);
    stock.position.set(0, 0.0, -0.12);
    stock.rotation.x = 0.14;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.28), darkMetal);
    receiver.position.set(0, 0.06, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.58, 10), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.085, 0.52);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), gunmetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.038, 0.45);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.058, 0.18), wood);
    pump.position.set(0, 0.032, 0.38);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.09), darkMetal);
    sight.position.set(0, 0.125, 0.16);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.01), opticGlass);
    lens.position.set(0, 0.128, 0.17);
    g.add(stock, receiver, barrel, tube, pump, sight, lens, makeFlash(0.86, 0.085, 1.55));
  }
  return g;
}

export function createFloatingNameSprite(text: string, subColor = '#fbbf24'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(15, 18, 24, 0.82)';
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 10);
  ctx.fill();
  ctx.strokeStyle = subColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 18), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.6, 1);
  return sprite;
}

export type IndianOutfitKind = 'nauvari_saree' | 'salwar_kameez' | 'kurta_pajama' | 'dhoti_kurta';

export function createIndianNpc(
  outfit: IndianOutfitKind,
  seed: number,
  shadowTex: THREE.Texture
): CharacterRig {
  const root = new THREE.Group();
  root.add(createShadowBlob(0.58, shadowTex));

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skin = SKIN_TONES[seed % SKIN_TONES.length];
  const hair = HAIR_COLORS[seed % HAIR_COLORS.length];
  const skinMat = makeMaterial(skin, 0.62, 0.02);
  const hairMat = makeMaterial(hair, 0.8, 0.05);
  const goldMat = makeMaterial(0xd99b26, 0.3, 0.8);

  const isFemale = outfit === 'nauvari_saree' || outfit === 'salwar_kameez';
  const mainColor = isFemale
    ? SAREE_COLORS[seed % SAREE_COLORS.length]
    : KURTA_COLORS[seed % KURTA_COLORS.length];
  const mainMat = makeMaterial(mainColor, 0.72, 0.04);
  const accentMat = makeMaterial(isFemale ? 0xf59e0b : 0xf6f1e6, 0.68, 0.06);

  // Lower body
  const hips = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.38 : 0.38, 0.16, 0.24),
    outfit === 'dhoti_kurta' ? makeMaterial(0xf8f5ec, 0.78, 0.02) : mainMat
  );
  hips.position.y = 0.86;
  bodyGroup.add(hips);

  // Torso / Blouse / Kurta
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.24), mainMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  bodyGroup.add(torso);

  if (outfit === 'nauvari_saree') {
    // Flowing saree skirt + diagonal gold-bordered pallu
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.74, 12), mainMat);
    skirt.position.y = 0.52;
    skirt.castShadow = true;
    bodyGroup.add(skirt);

    const border = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.325, 0.09, 12), goldMat);
    border.position.y = 0.18;
    bodyGroup.add(border);

    const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.27), accentMat);
    pallu.position.set(-0.04, 1.2, 0.0);
    pallu.rotation.z = 0.35;
    bodyGroup.add(pallu);
  } else if (outfit === 'salwar_kameez') {
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.28, 0.44, 10), mainMat);
    tunic.position.y = 0.72;
    bodyGroup.add(tunic);

    // Shoulder dupatta
    const dupatta = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.29), accentMat);
    dupatta.position.set(0, 1.38, 0);
    bodyGroup.add(dupatta);
  } else if (outfit === 'kurta_pajama' && seed % 2 === 0) {
    // Nehru jacket overlay
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.265), makeMaterial(0x334155, 0.75, 0.05));
    vest.position.y = 1.19;
    bodyGroup.add(vest);
  }

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
  head.position.y = 0.18;
  head.castShadow = true;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.set(0, 0.195, -0.01);
  headGroup.add(hairCap);

  if (isFemale) {
    // Hair bun + white mogra gajra flowers
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), hairMat);
    bun.position.set(0, 0.14, -0.15);
    headGroup.add(bun);
    const gajra = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.018, 6, 12),
      makeMaterial(0xfffbeb, 0.9, 0)
    );
    gajra.position.set(0, 0.14, -0.13);
    headGroup.add(gajra);
  } else if (outfit === 'dhoti_kurta') {
    // Authentic white Gandhi Topi or saffron Pheta
    const topiMat = seed % 2 === 0 ? makeMaterial(0xffffff, 0.85, 0) : makeMaterial(0xea580c, 0.7, 0);
    const topi = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.1, 10), topiMat);
    topi.position.set(0, 0.31, 0);
    headGroup.add(topi);
  }

  const buildLimb = (x: number, y: number, w: number, h: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.85, h, 8), mat);
    mesh.position.y = -h / 2;
    mesh.castShadow = true;
    g.add(mesh);
    bodyGroup.add(g);
    return g;
  };

  const legMat =
    outfit === 'dhoti_kurta'
      ? makeMaterial(0xf8f5ec, 0.8, 0)
      : outfit === 'kurta_pajama'
      ? makeMaterial(0xf1ece1, 0.8, 0)
      : accentMat;

  const leftLeg = buildLimb(-0.1, 0.82, 0.072, 0.76, outfit === 'nauvari_saree' ? mainMat : legMat);
  const rightLeg = buildLimb(0.1, 0.82, 0.072, 0.76, outfit === 'nauvari_saree' ? mainMat : legMat);
  const leftArm = buildLimb(-0.26, 1.38, 0.056, 0.48, mainMat);
  const rightArm = buildLimb(0.26, 1.38, 0.056, 0.48, mainMat);

  return { root, bodyGroup, leftLeg, rightLeg, leftArm, rightArm, headGroup };
}

export function createMotorcycle(shadowTex: THREE.Texture, bodyColor = 0xb91c1c): THREE.Group {
  const group = new THREE.Group();
  group.add(createShadowBlob(1.15, shadowTex));

  const tireMat = makeMaterial(0x18181b, 0.9, 0.05);
  const chromeMat = makeMaterial(0xd4d4d8, 0.18, 0.92);
  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.25,
    metalness: 0.7,
  });
  const seatMat = makeMaterial(0x1f2024, 0.82, 0.04);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.8,
  });

  // Wheels
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.08, 10, 20);
  const rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.06, 14);
  [-0.78, 0.78].forEach((z) => {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.4, z);
    wheel.castShadow = true;
    group.add(wheel);

    const rim = new THREE.Mesh(rimGeo, chromeMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(0, 0.4, z);
    group.add(rim);
  });

  // Engine block & frame
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.65), makeMaterial(0x3f3f46, 0.42, 0.7));
  engine.position.set(0, 0.56, 0.05);
  group.add(engine);

  // Exhaust pipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.15, 10), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.24, 0.42, -0.35);
  group.add(exhaust);

  // Fuel tank & seat
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.62), paintMat);
  tank.position.set(0, 0.9, 0.28);
  tank.castShadow = true;
  group.add(tank);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.72), seatMat);
  seat.position.set(0, 0.84, -0.38);
  group.add(seat);

  // Front forks & handlebar
  [-0.14, 0.14].forEach((x) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 8), chromeMat);
    fork.rotation.x = 0.28;
    fork.position.set(x, 0.74, 0.68);
    group.add(fork);
  });

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.12, 0.54);
  group.add(bar);

  // Headlamp
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), lampMat);
  lamp.position.set(0, 0.98, 0.72);
  group.add(lamp);

  // Tail fender
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.34), paintMat);
  tail.position.set(0, 0.76, -0.82);
  group.add(tail);

  return group;
}

export function createCar(shadowTex: THREE.Texture, bodyColor = 0xf4f4f5): THREE.Group {
  const group = new THREE.Group();
  group.add(createShadowBlob(2.25, shadowTex));

  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.22,
    metalness: 0.6,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.08,
    metalness: 0.85,
  });
  const tireMat = makeMaterial(0x18181b, 0.9, 0.05);
  const rimMat = makeMaterial(0xe4e4e7, 0.2, 0.9);
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.75,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.7,
  });

  // Lower chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.66, 4.1), paintMat);
  body.position.y = 0.68;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Upper cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.6, 2.25), paintMat);
  cabin.position.set(0, 1.28, -0.18);
  cabin.castShadow = true;
  group.add(cabin);

  // Windshield & windows band
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.44, 2.02), glassMat);
  wind.position.set(0, 1.26, -0.18);
  group.add(wind);

  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.45, 0.08), glassMat);
  frontGlass.position.set(0, 1.26, 0.94);
  frontGlass.rotation.x = -0.25;
  group.add(frontGlass);

  // Bumpers
  const bumperMat = makeMaterial(0x27272a, 0.65, 0.2);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.2, 0.18), bumperMat);
  frontBumper.position.set(0, 0.42, 2.08);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -2.08;
  group.add(frontBumper, rearBumper);

  // Lights
  [-0.64, 0.64].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), headlightMat);
    hl.position.set(x, 0.72, 2.06);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), taillightMat);
    tl.position.set(x, 0.74, -2.06);
    group.add(hl, tl);
  });

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10);
  [
    [-0.92, 1.32],
    [0.92, 1.32],
    [-0.92, -1.32],
    [0.92, -1.32],
  ].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.36, z);
    w.castShadow = true;
    group.add(w);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(x, 0.36, z);
    group.add(hub);
  });

  return group;
}

export function createAutoRickshaw(shadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  group.add(createShadowBlob(1.45, shadowTex));

  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.2 });
  const blackMat = makeMaterial(0x18181b, 0.68, 0.15);
  const canvasRoof = makeMaterial(0x27272a, 0.9, 0.02);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.1, metalness: 0.7 });

  // Lower yellow skirt
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.62, 2.35), yellowMat);
  lower.position.set(0, 0.56, 0);
  lower.castShadow = true;
  group.add(lower);

  // Upper black frame
  const mid = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.26, 2.3), blackMat);
  mid.position.set(0, 0.92, -0.02);
  group.add(mid);

  // Canopy roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.18, 2.2), canvasRoof);
  roof.position.set(0, 1.72, -0.08);
  roof.castShadow = true;
  group.add(roof);

  // Support pillars
  [
    [-0.6, 0.85],
    [0.6, 0.85],
    [-0.6, -0.95],
    [0.6, -0.95],
  ].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 8), blackMat);
    p.position.set(x, 1.32, z);
    group.add(p);
  });

  // Front windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.08), glassMat);
  windshield.position.set(0, 1.3, 1.02);
  windshield.rotation.x = -0.18;
  group.add(windshield);

  // Headlamp
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.7 })
  );
  lamp.position.set(0, 0.66, 1.2);
  group.add(lamp);

  // 3 wheels (1 front, 2 rear)
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12);
  [
    [0, 1.0],
    [-0.62, -0.82],
    [0.62, -0.82],
  ].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, blackMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.24, z);
    group.add(w);
  });

  return group;
}

export function createStBus(shadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  group.add(createShadowBlob(3.4, shadowTex));

  const redMat = makeMaterial(0xb91c1c, 0.42, 0.25);
  const creamMat = makeMaterial(0xf5efe0, 0.5, 0.1);
  const glassMat = makeMaterial(0x1f2937, 0.12, 0.7);
  const tireMat = makeMaterial(0x18181b, 0.9, 0.05);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.3, 7.6), redMat);
  lower.position.y = 1.1;
  lower.castShadow = true;
  group.add(lower);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.25, 7.5), creamMat);
  upper.position.y = 2.35;
  upper.castShadow = true;
  group.add(upper);

  const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.72, 6.7), glassMat);
  winBand.position.y = 2.38;
  group.add(winBand);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.18, 7.4), redMat);
  roof.position.y = 3.05;
  group.add(roof);

  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14);
  [
    [-1.18, 2.35],
    [1.18, 2.35],
    [-1.18, -2.25],
    [1.18, -2.25],
  ].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.48, z);
    group.add(w);
  });

  return group;
}

export function createIndianTrain(): THREE.Group {
  const train = new THREE.Group();

  // Electric Locomotive (Indian Railways WAP style)
  const loco = new THREE.Group();
  const locoBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.3, 12.5),
    makeMaterial(0xdc2626, 0.4, 0.35)
  );
  locoBody.position.y = 2.2;
  locoBody.castShadow = true;
  loco.add(locoBody);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.26, 0.48, 12.56),
    makeMaterial(0xfef3c7, 0.5, 0.1)
  );
  stripe.position.y = 1.9;
  loco.add(stripe);

  const cabGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 0.85, 0.14),
    makeMaterial(0x0f172a, 0.1, 0.8)
  );
  cabGlass.position.set(0, 2.95, 6.26);
  loco.add(cabGlass);

  const locoLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.5 })
  );
  locoLamp.position.set(0, 3.45, 6.25);
  loco.add(locoLamp);

  // Pantograph
  const panto = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.9, 1.2),
    makeMaterial(0x52525b, 0.4, 0.8)
  );
  panto.position.set(0, 4.2, 2.5);
  loco.add(panto);

  train.add(loco);

  // 4 Passenger Coaches (blue Indian Railways livery)
  const coachMat = makeMaterial(0x1e40af, 0.48, 0.25);
  const coachRoofMat = makeMaterial(0x94a3b8, 0.65, 0.3);
  const windowMat = makeMaterial(0xfde68a, 0.4, 0.2);

  for (let i = 1; i <= 4; i++) {
    const coach = new THREE.Group();
    coach.position.z = -i * 14.2;

    const body = new THREE.Mesh(new THREE.BoxGeometry(3.15, 3.1, 13.0), coachMat);
    body.position.y = 2.15;
    body.castShadow = true;
    coach.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.28, 13.1), coachRoofMat);
    roof.position.y = 3.78;
    coach.add(roof);

    const band = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 13.04), makeMaterial(0x60a5fa, 0.5, 0.1));
    band.position.y = 2.95;
    coach.add(band);

    for (let w = -5; w <= 5; w += 2) {
      const winL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 1.05), windowMat);
      winL.position.set(-1.58, 2.35, w);
      const winR = winL.clone();
      winR.position.x = 1.58;
      coach.add(winL, winR);
    }

    train.add(coach);
  }

  return train;
}

export function createStreetFoodCart(
  marathiLabel: string,
  englishLabel: string,
  awningColor: string,
  maxAnisotropy: number,
  shadowTex: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();
  g.add(createShadowBlob(2.1, shadowTex));

  const woodMat = makeMaterial(0x8b5a2b, 0.85, 0.05);
  const steelMat = makeMaterial(0xcbd5e1, 0.25, 0.85);
  const awningMat = makeMaterial(awningColor, 0.82, 0.02);

  // Cart base counter
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.05, 1.45), woodMat);
  base.position.y = 0.72;
  base.castShadow = true;
  g.add(base);

  // Stainless steel serving top
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.12, 1.56), steelMat);
  top.position.y = 1.28;
  g.add(top);

  // 4 spoke wheels
  const wGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 12);
  [
    [-1.2, 0.65],
    [1.2, 0.65],
    [-1.2, -0.65],
    [1.2, -0.65],
  ].forEach(([x, z]) => {
    const wheel = new THREE.Mesh(wGeo, makeMaterial(0x1f2937, 0.8, 0.2));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.24, z);
    g.add(wheel);
  });

  // Cooking tawa / vessel
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.26, 12), steelMat);
  pot.position.set(-0.65, 1.46, 0);
  g.add(pot);

  // 4 canopy poles
  [
    [-1.4, 0.65],
    [1.4, 0.65],
    [-1.4, -0.65],
    [1.4, -0.65],
  ].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.0, 6), steelMat);
    pole.position.set(x, 2.25, z);
    g.add(pole);
  });

  // Canopy roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.14, 2.15), awningMat);
  roof.position.y = 3.25;
  roof.castShadow = true;
  g.add(roof);

  // Bilingual Marathi stall signboard
  const signTex = createSignboardTexture(
    marathiLabel,
    englishLabel,
    '#7c2d12',
    '#fffbeb',
    '#f59e0b',
    maxAnisotropy
  );
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.72, 0.08),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.48 })
  );
  sign.position.set(0, 3.65, 0.92);
  g.add(sign);

  // Warm hanging bulb
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 1.4 })
  );
  bulb.position.set(0, 2.95, 0.2);
  g.add(bulb);

  // Red LPG gas cylinder tucked beside cart
  const gas = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.56, 10),
    makeMaterial(0xb91c1c, 0.58, 0.28)
  );
  gas.position.set(1.25, 0.28, -0.82);
  g.add(gas);

  // Blue plastic tarp sheet draped crookedly off the side
  const tarp = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.06, 2.05),
    makeMaterial(0x1d4ed8, 0.85, 0.02)
  );
  tarp.position.set(-1.95, 2.86, 0.0);
  tarp.rotation.z = 0.62;
  g.add(tarp);

  // Stacked vegetable crate & plastic customer stool
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.36, 0.42),
    makeMaterial(0x0284c7, 0.62, 0.04)
  );
  crate.position.set(-1.15, 0.18, 0.92);
  const stool = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.42, 0.32),
    makeMaterial(0xdc2626, 0.58, 0.02)
  );
  stool.position.set(1.05, 0.21, 1.05);
  stool.rotation.y = 0.35;
  g.add(crate, stool);

  return g;
}

// Shared procedural foliage/bark/prop geometries & materials (ZERO duplicate GPU buffers!)
let _barkPlainMat: THREE.MeshStandardMaterial | null = null;
let _barkWhitewashMat: THREE.MeshStandardMaterial | null = null;
let _leafSprayMats: THREE.MeshStandardMaterial[] | null = null;
let _leafVolumeMats: THREE.MeshStandardMaterial[] | null = null;

const _unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
const _canopyCoreGeo = new THREE.DodecahedronGeometry(1, 0);
const _bananaBladeGeo = new THREE.PlaneGeometry(0.56, 2.15);
const _poleGeo = new THREE.BoxGeometry(0.24, 7.6, 0.22);
const _crossArmGeoA = new THREE.BoxGeometry(1.85, 0.09, 0.12);
const _crossArmGeoB = new THREE.BoxGeometry(1.5, 0.09, 0.12);
const _insulatorGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.18, 6);
const _txBoxGeo = new THREE.BoxGeometry(1.15, 1.35, 0.85);
const _txSupportGeo = new THREE.BoxGeometry(1.6, 0.1, 0.9);
const _lampArmGeo = new THREE.BoxGeometry(1.5, 0.09, 0.09);
const _lampFixGeo = new THREE.BoxGeometry(0.52, 0.12, 0.24);

const _concreteMat = makeMaterial(0x8e8b84, 0.94, 0.02);
const _rustSteelMat = makeMaterial(0x4b433c, 0.72, 0.55);
const _insulatorMat = makeMaterial(0xc8c0b4, 0.3, 0.2);
const _txMat = makeMaterial(0x52616e, 0.74, 0.45);
const _sackMat = makeMaterial(0xa48861, 0.95, 0.0);
const _crateBlueMat = makeMaterial(0x0284c7, 0.6, 0.05);
const _crateRedMat = makeMaterial(0xb91c1c, 0.6, 0.05);
const _drumBlueMat = makeMaterial(0x1d4ed8, 0.48, 0.1);
const _drumGreyMat = makeMaterial(0x334155, 0.6, 0.3);
const _binGreenMat = makeMaterial(0x15803d, 0.65, 0.15);
const _rubbleMat = makeMaterial(0x8e6b54, 0.96, 0.0);
const _bagMat = makeMaterial(0x27272a, 0.72, 0.05);
const _stoolRedMat = makeMaterial(0xdc2626, 0.55, 0.0);
const _stoolBlueMat = makeMaterial(0x0369a1, 0.55, 0.0);
const _bananaStemMat = makeMaterial(0x5a7f34, 0.78, 0.0);
const _bananaLeafMat = new THREE.MeshStandardMaterial({
  color: 0x4c7c2c,
  roughness: 0.65,
  side: THREE.DoubleSide,
});
const _bananaBunchMat = makeMaterial(0x6b8e23, 0.62, 0.05);

const _sackGeo = new THREE.BoxGeometry(0.62, 0.34, 0.44);
const _crateGeo = new THREE.BoxGeometry(0.52, 0.36, 0.38);
const _drumGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.86, 8);
const _binGeo = new THREE.CylinderGeometry(0.34, 0.28, 0.86, 8);
const _rubbleGeo = new THREE.DodecahedronGeometry(0.2, 0);
const _stoolGeo = new THREE.BoxGeometry(0.3, 0.42, 0.3);

const _tankGeo = new THREE.CylinderGeometry(0.95, 0.95, 1.75, 8);
const _standGeo = new THREE.BoxGeometry(1.7, 0.52, 1.7);
const _dishPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 5);
const _dishGeo = new THREE.CylinderGeometry(0.55, 0.18, 0.14, 8);
const _dishPoleMat = makeMaterial(0x64748b, 0.5, 0.7);
const _dishMat = makeMaterial(0x9ca3af, 0.45, 0.4);
const _standMat = makeMaterial(0x8e624a, 0.95, 0.0);
const _hoardMat = makeMaterial(0x3f3f46, 0.6, 0.6);
const _tankMats = [
  makeMaterial(0x171717, 0.58, 0.08),
  makeMaterial(0x0f766e, 0.58, 0.08),
  makeMaterial(0xd6d3cb, 0.58, 0.08),
  makeMaterial(0x1e3a5f, 0.58, 0.08),
];
const _plinthPeepalMat = makeMaterial(0xd6cbb8, 0.92, 0.0);
const _plinthSoilMat = makeMaterial(0x7d6b54, 0.92, 0.0);

export function configureTreeMaterials(
  barkPlainTex: THREE.Texture,
  barkWhitewashTex: THREE.Texture,
  leafTextures: THREE.Texture[]
) {
  _barkPlainMat = new THREE.MeshStandardMaterial({
    map: barkPlainTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  _barkWhitewashMat = new THREE.MeshStandardMaterial({
    map: barkWhitewashTex,
    roughness: 0.92,
    metalness: 0.0,
  });
  _leafSprayMats = leafTextures.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.0,
      })
  );
  const volumeColors = [0x36592c, 0x3e6632, 0x2f4e27, 0x4b7038];
  _leafVolumeMats = volumeColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0.0 })
  );
}

/**
 * Lightweight, high-FPS authentic Jalgaon city trees using shared geometries/materials:
 * 0 -> Neem, 1 -> Banyan / Vad (with hanging aerial roots), 2 -> Peepal, 3 -> Jalgaon Banana Clump
 */
export function createTree(variant: number): THREE.Group {
  const g = new THREE.Group();
  const kind = Math.abs(variant) % 4;
  const seed = Math.abs(variant) + 1;
  const rand = (n: number) => Math.abs(Math.sin(seed * 12.9898 + n * 78.233)) % 1;

  const barkMat =
    kind === 0 || (kind === 1 && variant % 2 === 0)
      ? _barkWhitewashMat || _standMat
      : _barkPlainMat || _standMat;
  const plainBark = _barkPlainMat || _standMat;
  const sprayMat = _leafSprayMats
    ? _leafSprayMats[variant % _leafSprayMats.length]
    : _bananaLeafMat;
  const volMat = _leafVolumeMats
    ? _leafVolumeMats[variant % _leafVolumeMats.length]
    : _bananaLeafMat;

  if (kind === 3) {
    const stems = 2 + (seed % 2);
    for (let s = 0; s < stems; s++) {
      const ang = (s / stems) * Math.PI * 2 + 0.4;
      const ox = stems > 1 ? Math.cos(ang) * 0.52 : 0;
      const oz = stems > 1 ? Math.sin(ang) * 0.52 : 0;
      const h = 2.6 + (s % 2) * 0.65;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, h, 6), _bananaStemMat);
      stem.position.set(ox, h / 2, oz);
      stem.rotation.z = (rand(s) - 0.5) * 0.12;
      g.add(stem);

      for (let l = 0; l < 5; l++) {
        const la = (l / 5) * Math.PI * 2 + s * 0.6;
        const leafGroup = new THREE.Group();
        leafGroup.position.set(ox, h - 0.08, oz);
        leafGroup.rotation.y = la;
        const blade = new THREE.Mesh(_bananaBladeGeo, _bananaLeafMat);
        blade.position.set(0, 0.35, 0.95);
        blade.rotation.x = 1.18 + (l % 2) * 0.16;
        leafGroup.add(blade);
        g.add(leafGroup);
      }

      if (s === 0) {
        const bunch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.68, 6), _bananaBunchMat);
        bunch.position.set(ox + 0.25, h - 0.55, oz);
        bunch.rotation.z = 0.25;
        g.add(bunch);
      }
    }
    return g;
  }

  const trunkH = kind === 1 ? 4.3 + rand(1) * 1.1 : 4.8 + rand(1) * 1.6;
  const baseR = kind === 1 ? 0.72 : kind === 2 ? 0.56 : 0.42;
  const topR = kind === 1 ? 0.44 : 0.28;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(topR, baseR, trunkH, 7), barkMat);
  trunk.position.y = trunkH / 2;
  trunk.rotation.z = (rand(2) - 0.5) * 0.1;
  trunk.rotation.x = (rand(3) - 0.5) * 0.07;
  g.add(trunk);

  if (kind === 1 || kind === 2) {
    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(baseR + 0.78, baseR + 0.92, 0.38, 8),
      kind === 2 ? _plinthPeepalMat : _plinthSoilMat
    );
    baseRing.position.y = 0.19;
    g.add(baseRing);
  }

  const branchCount = kind === 1 ? 4 : 3;
  const branchTips: Array<{ x: number; y: number; z: number; r: number }> = [];
  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + rand(4 + b) * 0.4;
    const len = kind === 1 ? 3.1 + rand(10 + b) * 1.0 : 2.25 + rand(10 + b) * 0.8;
    const tilt = kind === 1 ? 0.85 : 0.62 + rand(20 + b) * 0.18;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, topR * 0.6, len, 5), plainBark);
    const pivot = new THREE.Group();
    pivot.position.set(0, trunkH * 0.86, 0);
    pivot.rotation.y = ang;
    pivot.rotation.z = tilt;
    limb.position.y = len / 2;
    pivot.add(limb);
    g.add(pivot);

    const tipX = Math.sin(tilt) * len * Math.cos(-ang);
    const tipZ = Math.sin(tilt) * len * Math.sin(-ang);
    const tipY = trunkH * 0.86 + Math.cos(tilt) * len;
    branchTips.push({ x: tipX, y: tipY, z: tipZ, r: kind === 1 ? 2.5 : 2.0 });

    if (kind === 1 && b % 2 === 0) {
      const rootLen = tipY * 0.85;
      const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, rootLen, 5), plainBark);
      aerial.position.set(tipX * 0.72, rootLen / 2, tipZ * 0.72);
      g.add(aerial);
    }
  }

  branchTips.push({ x: 0, y: trunkH + (kind === 1 ? 1.85 : 2.25), z: 0, r: kind === 1 ? 2.9 : 2.35 });

  branchTips.forEach((tip, i) => {
    const core = new THREE.Mesh(_canopyCoreGeo, volMat);
    core.scale.set(tip.r * 0.76, tip.r * 0.44, tip.r * 0.74);
    core.position.set(tip.x, tip.y, tip.z);
    g.add(core);

    if (_leafSprayMats) {
      for (let p = 0; p < 2; p++) {
        const card = new THREE.Mesh(_unitPlaneGeo, sprayMat);
        const s = tip.r * (1.82 + p * 0.18);
        card.scale.set(s, s * 0.86, 1);
        card.position.set(
          tip.x + (rand(i * 5 + p) - 0.5) * 0.7,
          tip.y + (p - 0.5) * 0.25,
          tip.z + (rand(i * 7 + p) - 0.5) * 0.7
        );
        card.rotation.y = p * (Math.PI * 0.5) + rand(i + p) * 0.6;
        card.rotation.x = p === 1 ? -0.45 : -0.15;
        g.add(card);
      }
    }
  });

  return g;
}

export function createElectricPole(
  withLamp: boolean,
  withTransformer: boolean,
  lampGlowMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(_poleGeo, _concreteMat);
  pole.position.y = 3.8;
  g.add(pole);

  g.rotation.z = (Math.random() - 0.5) * 0.032;

  [7.0, 6.25].forEach((ay, idx) => {
    const arm = new THREE.Mesh(idx === 0 ? _crossArmGeoA : _crossArmGeoB, _rustSteelMat);
    arm.position.y = ay;
    g.add(arm);

    [-0.72, 0.72].forEach((ix) => {
      const ins = new THREE.Mesh(_insulatorGeo, _insulatorMat);
      ins.position.set(ix, ay + 0.12, 0);
      g.add(ins);
    });
  });

  if (withTransformer) {
    const txBox = new THREE.Mesh(_txBoxGeo, _txMat);
    txBox.position.set(0.65, 3.6, 0);
    const support = new THREE.Mesh(_txSupportGeo, _rustSteelMat);
    support.position.set(0.55, 2.9, 0);
    g.add(txBox, support);
  }

  if (withLamp) {
    const arm = new THREE.Mesh(_lampArmGeo, _rustSteelMat);
    arm.position.set(0.75, 5.75, 0);
    arm.rotation.z = 0.14;
    const fixture = new THREE.Mesh(_lampFixGeo, lampGlowMat || _insulatorMat);
    fixture.position.set(1.42, 5.82, 0);
    g.add(arm, fixture);
  }

  return g;
}

export function createMessyStreetCluster(kind: number, shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const mode = Math.abs(kind) % 5;

  if (mode === 0) {
    for (let i = 0; i < 3; i++) {
      const sack = new THREE.Mesh(_sackGeo, _sackMat);
      sack.position.set(i * 0.45 - 0.35, 0.17 + (i === 2 ? 0.3 : 0), i === 2 ? -0.1 : 0.08);
      sack.rotation.y = (i - 1) * 0.25;
      g.add(sack);
    }
    const c1 = new THREE.Mesh(_crateGeo, _crateBlueMat);
    c1.position.set(0.85, 0.18, 0.05);
    const c2 = new THREE.Mesh(_crateGeo, _crateRedMat);
    c2.position.set(0.88, 0.54, 0.02);
    c2.rotation.y = 0.2;
    g.add(c1, c2);
  } else if (mode === 1) {
    const drum1 = new THREE.Mesh(_drumGeo, _drumBlueMat);
    drum1.position.set(-0.28, 0.43, 0);
    const drum2 = new THREE.Mesh(_drumGeo, _drumGreyMat);
    drum2.position.set(0.36, 0.43, 0.12);
    g.add(drum1, drum2);
  } else if (mode === 2) {
    const colors = [0x1e293b, 0x991b1b, 0x475569, 0x0f766e, 0xd4d4d8];
    const bike = createMotorcycle(shadowTex, colors[kind % colors.length]);
    bike.rotation.y = 0.4 + (kind % 3) * 0.32;
    g.add(bike);
  } else if (mode === 3) {
    const bin = new THREE.Mesh(_binGeo, _binGreenMat);
    bin.position.set(0, 0.43, 0);
    g.add(bin);
    for (let i = 0; i < 3; i++) {
      const piece = new THREE.Mesh(_rubbleGeo, i % 2 === 0 ? _rubbleMat : _bagMat);
      piece.position.set(0.55 + i * 0.26, 0.14, (i % 2 === 0 ? 1 : -1) * 0.16);
      g.add(piece);
    }
  } else {
    [-0.45, 0.15, 0.68].forEach((sx, i) => {
      const s = new THREE.Mesh(_stoolGeo, i % 2 === 0 ? _stoolRedMat : _stoolBlueMat);
      s.position.set(sx, 0.21, (i - 1) * 0.22);
      s.rotation.y = i * 0.5;
      g.add(s);
    });
  }

  return g;
}

export function createRooftopClutter(width: number, depth: number, y: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.y = y;

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(5.2, width * 0.3), 2.7, Math.min(4.4, depth * 0.28)),
    seed % 2 === 0 ? _plinthPeepalMat : _concreteMat
  );
  cabin.position.set(-width * 0.24, 1.35, -depth * 0.16);
  g.add(cabin);

  const count = width > 22 ? 2 : 1;
  for (let t = 0; t < count; t++) {
    const tank = new THREE.Mesh(_tankGeo, _tankMats[(seed + t) % _tankMats.length]);
    tank.position.set(width * 0.22 - t * 2.35, 1.35, -depth * 0.18 + t * 1.6);
    const stand = new THREE.Mesh(_standGeo, _standMat);
    stand.position.set(tank.position.x, 0.26, tank.position.z);
    g.add(tank, stand);
  }

  const dishPole = new THREE.Mesh(_dishPoleGeo, _dishPoleMat);
  dishPole.position.set(width * 0.34, 0.75, depth * 0.24);
  const dish = new THREE.Mesh(_dishGeo, _dishMat);
  dish.position.set(width * 0.34, 1.5, depth * 0.24);
  dish.rotation.x = 0.75;
  dish.rotation.z = (seed % 3) * 0.4;
  g.add(dishPole, dish);

  if (seed % 3 === 0 && width > 18) {
    const pGeo = new THREE.BoxGeometry(0.16, 4.2, 0.16);
    const p1 = new THREE.Mesh(pGeo, _hoardMat);
    p1.position.set(-width * 0.15, 2.1, depth * 0.36);
    const p2 = new THREE.Mesh(pGeo, _hoardMat);
    p2.position.set(width * 0.25, 2.1, depth * 0.36);
    g.add(p1, p2);
  }

  return g;
}


export function createVehicleStationPad(
  types: Array<'bike' | 'car' | 'auto' | 'sports' | 'police'>,
  maxAnisotropy: number,
  shadowTex: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 0.08, 6.2),
    makeMaterial(0x3f434b, 0.88, 0.05)
  );
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  g.add(pad);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.8, 4.15, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.095;
  g.add(ring);

  // Sign pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), makeMaterial(0x475569, 0.4, 0.7));
  pole.position.set(0, 1.8, -2.85);
  g.add(pole);

  const signTex = createSignboardTexture(
    'वाहन स्थानक',
    'BIKE · CAR · AUTO',
    '#0f172a',
    '#f8fafc',
    '#f59e0b',
    maxAnisotropy
  );
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.0, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  board.position.set(0, 3.45, -2.85);
  g.add(board);

  // Parked display vehicles so stations look alive
  if (types.includes('bike')) {
    const bike = createMotorcycle(shadowTex, 0xdc2626);
    bike.position.set(-2.6, 0.08, 0);
    bike.rotation.y = Math.PI * 0.15;
    g.add(bike);
  }
  if (types.includes('car')) {
    const car = createCar(shadowTex, 0xf4f4f5);
    car.position.set(0.5, 0.08, 0.3);
    car.scale.setScalar(0.82);
    g.add(car);
  }
  if (types.includes('auto')) {
    const auto = createAutoRickshaw(shadowTex);
    auto.position.set(3.1, 0.08, -0.2);
    auto.rotation.y = -Math.PI * 0.12;
    auto.scale.setScalar(0.85);
    g.add(auto);
  }
  if (types.includes('sports')) {
    const sp = createSportsCar(shadowTex, 0xea580c);
    sp.position.set(-0.2, 0.08, 0.4);
    sp.scale.setScalar(0.82);
    g.add(sp);
  }
  if (types.includes('police')) {
    const pol = createPoliceCar(shadowTex);
    pol.position.set(0.4, 0.08, 0.4);
    pol.scale.setScalar(0.82);
    g.add(pol);
  }

  return g;
}

export interface StreetSellerRig {
  root: THREE.Group;
  sellerArm: THREE.Group;
  sellerHead: THREE.Mesh;
  basePhase: number;
}

const _sellerProduceGeo = new THREE.SphereGeometry(0.14, 7, 6);
const _sellerBananaGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.34, 6);
const _sellerBowlGeo = new THREE.CylinderGeometry(0.22, 0.14, 0.16, 8);
const _sellerBoxGeo = new THREE.BoxGeometry(0.46, 0.22, 0.34);
const _sellerPoleGeo = new THREE.CylinderGeometry(0.04, 0.045, 2.75, 6);
const _sellerUmbrellaGeo = new THREE.ConeGeometry(1.75, 0.62, 8);

/**
 * Builds an animated real Indian street seller behind either a cart,
 * market umbrella stand, or stacked roadside produce crates.
 */
export function createStreetSellerStall(
  config: {
    sellerName: string;
    stallTitle: string;
    marathi: string;
    kind: 'cart' | 'umbrella' | 'crate';
    awningColor: string;
    outfitColor: string;
    isFemale?: boolean;
    produceType: 'food' | 'banana' | 'veg' | 'chai' | 'flower' | 'spices' | 'cloth' | 'chappal' | 'gold' | 'juice';
  },
  seed: number,
  maxAnisotropy: number,
  shadowTex: THREE.Texture
): StreetSellerRig {
  const root = new THREE.Group();

  if (config.kind === 'cart') {
    const cart = createStreetFoodCart(config.marathi, config.stallTitle, config.awningColor, maxAnisotropy, shadowTex);
    root.add(cart);
  } else {
    root.add(createShadowBlob(1.7, shadowTex));
    const woodMat = makeMaterial(0x8b5a2b, 0.85, 0.04);
    const clothMat = makeMaterial(config.awningColor, 0.78, 0.04);

    if (config.kind === 'umbrella') {
      // Wooden counter table + colorful tilted market umbrella
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.88, 1.25), woodMat);
      table.position.y = 0.44;
      root.add(table);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.08, 1.32), clothMat);
      sheet.position.y = 0.9;
      root.add(sheet);

      const uPole = new THREE.Mesh(_sellerPoleGeo, makeMaterial(0x3f3f46, 0.5, 0.6));
      uPole.position.set(-0.2, 1.55, -0.52);
      root.add(uPole);

      const canopy = new THREE.Mesh(_sellerUmbrellaGeo, clothMat);
      canopy.position.set(-0.2, 2.98, -0.52);
      root.add(canopy);
    } else {
      // Low stacked wooden crates & ground plastic sheet
      const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 1.65), makeMaterial(0x1e3a8a, 0.88, 0.02));
      tarp.position.y = 0.025;
      root.add(tarp);

      for (let i = -1; i <= 1; i++) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.48, 0.76), woodMat);
        crate.position.set(i * 0.88, 0.28, 0.25);
        root.add(crate);
      }
      const uPole = new THREE.Mesh(_sellerPoleGeo, makeMaterial(0x52525b, 0.6, 0.4));
      uPole.position.set(0, 1.38, -0.58);
      root.add(uPole);
      const canopy = new THREE.Mesh(_sellerUmbrellaGeo, clothMat);
      canopy.position.set(0, 2.75, -0.45);
      root.add(canopy);
    }

    // Signboard on umbrella/crate stalls
    const signTex = createSignboardTexture(
      config.marathi,
      config.stallTitle,
      '#451a03',
      '#fffbeb',
      '#fbbf24',
      maxAnisotropy
    );
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.56, 0.07),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.52 })
    );
    sign.position.set(0, 3.22, 0.15);
    root.add(sign);
  }

  // Produce display props on top of counter/crates
  const counterY = config.kind === 'cart' ? 1.36 : config.kind === 'umbrella' ? 0.96 : 0.56;
  const produceGroup = new THREE.Group();
  produceGroup.position.set(0, counterY, 0.22);

  if (config.produceType === 'banana') {
    const yMat = makeMaterial(0xfacc15, 0.62, 0.04);
    for (let i = -2; i <= 2; i++) {
      const bunch = new THREE.Mesh(_sellerBananaGeo, yMat);
      bunch.position.set(i * 0.42, 0.12, 0);
      bunch.rotation.z = 0.25 * (i % 2 === 0 ? 1 : -1);
      produceGroup.add(bunch);
    }
  } else if (config.produceType === 'flower') {
    const mOrange = makeMaterial(0xf97316, 0.85, 0.02);
    const mYellow = makeMaterial(0xfde047, 0.85, 0.02);
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Mesh(_sellerProduceGeo, i % 2 === 0 ? mOrange : mYellow);
      f.position.set(-0.9 + i * 0.26, 0.1, (i % 3) * 0.12 - 0.1);
      produceGroup.add(f);
    }
  } else if (config.produceType === 'spices') {
    const spiceColors = [0x991b1b, 0xca8a04, 0x451a03, 0xea580c];
    for (let i = 0; i < 4; i++) {
      const bowl = new THREE.Mesh(_sellerBowlGeo, makeMaterial(spiceColors[i], 0.88, 0.02));
      bowl.position.set(-0.78 + i * 0.52, 0.08, 0);
      produceGroup.add(bowl);
    }
  } else if (config.produceType === 'cloth') {
    const sareeCols = [0xdb2777, 0x7e22ce, 0xf59e0b, 0x0f766e];
    for (let i = 0; i < 4; i++) {
      const bolt = new THREE.Mesh(_sellerBoxGeo, makeMaterial(sareeCols[i], 0.72, 0.08));
      bolt.position.set(-0.82 + i * 0.55, 0.11 + (i % 2) * 0.08, 0);
      produceGroup.add(bolt);
    }
  } else if (config.produceType === 'chappal') {
    const leatherMat = makeMaterial(0x78350f, 0.76, 0.08);
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(_sellerBoxGeo, leatherMat);
      box.position.set(-0.8 + i * 0.52, 0.1, 0);
      produceGroup.add(box);
    }
  } else if (config.produceType === 'gold') {
    const velvetCase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.6), makeMaterial(0x7f1d1d, 0.6, 0.1));
    velvetCase.position.set(0, 0.09, 0);
    const goldCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12), makeMaterial(0xfbbf24, 0.18, 0.92));
    goldCoin.position.set(0, 0.22, 0);
    produceGroup.add(velvetCase, goldCoin);
  } else if (config.produceType === 'chai') {
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 10), makeMaterial(0xd4d4d8, 0.22, 0.88));
    kettle.position.set(0.3, 0.17, 0);
    const cupMat = makeMaterial(0xfef3c7, 0.6, 0.05);
    for (let i = 0; i < 4; i++) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 8), cupMat);
      cup.position.set(-0.5 + i * 0.18, 0.06, 0.12);
      produceGroup.add(cup);
    }
    produceGroup.add(kettle);
  } else if (config.produceType === 'juice') {
    const stalkMat = makeMaterial(0x65a30d, 0.72, 0.04);
    for (let i = 0; i < 4; i++) {
      const stalk = new THREE.Mesh(_sellerBananaGeo, stalkMat);
      stalk.position.set(0.55 + i * 0.12, 0.35, -0.1);
      stalk.scale.set(0.65, 2.8, 0.65);
      produceGroup.add(stalk);
    }
  } else {
    // Street food steel trays + red tomato/chili garnish
    const t1 = new THREE.Mesh(_sellerBowlGeo, makeMaterial(0xd97706, 0.45, 0.2));
    t1.position.set(0.28, 0.08, 0);
    const t2 = new THREE.Mesh(_sellerBowlGeo, makeMaterial(0xb91c1c, 0.55, 0.1));
    t2.position.set(0.76, 0.08, 0);
    produceGroup.add(t1, t2);
  }
  root.add(produceGroup);

  // Real Indian Street Seller standing behind the stall waving/calling out
  const seller = new THREE.Group();
  seller.position.set(0, 0, -1.05);
  const skinMat = makeMaterial(SKIN_TONES[seed % SKIN_TONES.length], 0.6, 0.02);
  const outfitMat = makeMaterial(config.outfitColor, 0.72, 0.04);
  const bottomMat = makeMaterial(config.isFemale ? 0x9f1239 : 0x334155, 0.78, 0.02);
  const hairMat = makeMaterial(0x18181b, 0.85, 0.04);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.82, 0.26), bottomMat);
  legs.position.y = 0.42;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.3), outfitMat);
  torso.position.y = 1.16;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), skinMat);
  head.position.y = 1.68;
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.3), hairMat);
  hair.position.set(0, 1.82, -0.02);

  // Left resting arm
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.56, 7), outfitMat);
  leftArm.position.set(-0.34, 1.15, 0.08);
  leftArm.rotation.x = -0.35;

  // Animated waving right arm (calls customers to buy!)
  const sellerArm = new THREE.Group();
  sellerArm.position.set(0.34, 1.38, 0.06);
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.54, 7), outfitMat);
  armMesh.position.y = -0.22;
  const handMesh = new THREE.Mesh(new THREE.SphereGeometry(0.072, 7, 6), skinMat);
  handMesh.position.y = -0.5;
  sellerArm.add(armMesh, handMesh);
  sellerArm.rotation.set(-0.9, 0, -0.4);

  seller.add(legs, torso, head, hair, leftArm, sellerArm);
  root.add(seller);

  return {
    root,
    sellerArm,
    sellerHead: head,
    basePhase: seed * 1.3,
  };
}

/**
 * Sleek GTA-style Sports Car with racing stripe, low aero cabin, rear spoiler & chrome rims
 */
export function createSportsCar(shadowTex: THREE.Texture, bodyColor = 0xea580c): THREE.Group {
  const g = new THREE.Group();
  g.add(createShadowBlob(2.35, shadowTex));

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.2,
    metalness: 0.65,
  });
  const stripeMat = makeMaterial(0x111827, 0.4, 0.3);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
  const tireMat = makeMaterial(0x171717, 0.9, 0.05);
  const rimMat = makeMaterial(0xe5e7eb, 0.18, 0.94);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.5, 4.4), bodyMat);
  chassis.position.y = 0.5;
  chassis.castShadow = true;
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 4.35), stripeMat);
  hoodStripe.position.y = 0.505;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.46, 2.0), glassMat);
  cabin.position.set(0, 0.94, -0.15);
  cabin.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 1.55), bodyMat);
  roof.position.set(0, 1.18, -0.2);

  // Rear GT spoiler wing
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.24), stripeMat);
  wingL.position.set(-0.68, 0.9, -1.96);
  const wingR = wingL.clone();
  wingR.position.x = 0.68;
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.46), stripeMat);
  wingBlade.position.set(0, 1.09, -1.98);

  // Headlights & wide taillight bar
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.9 });
  [-0.68, 0.68].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), hlMat);
    hl.position.set(lx, 0.54, 2.2);
    g.add(hl);
  });
  const tlBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 0.12, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.95 })
  );
  tlBar.position.set(0, 0.58, -2.21);

  // Wide sport wheels
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10);
  rimGeo.rotateZ(Math.PI / 2);
  [
    [-0.95, 0.36, 1.38],
    [0.95, 0.36, 1.38],
    [-0.95, 0.36, -1.35],
    [0.95, 0.36, -1.35],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.position.set(wx, wy, wz);
    g.add(w, r);
  });

  // Dual exhaust tips
  [-0.45, 0.45].forEach((ex) => {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), rimMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ex, 0.32, -2.22);
    g.add(tip);
  });

  g.add(chassis, hoodStripe, cabin, roof, wingL, wingR, wingBlade, tlBar);
  return g;
}

/**
 * Authentic Maharashtra Police Patrol SUV (White / Navy / Khaki stripe + flashing red/blue beacon bar!)
 */
export function createPoliceCar(shadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.add(createShadowBlob(2.35, shadowTex));

  const whiteMat = makeMaterial(0xf8fafc, 0.36, 0.18);
  const navyMat = makeMaterial(0x1e3a8a, 0.42, 0.22);
  const redStripe = makeMaterial(0xdc2626, 0.45, 0.15);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.78 });
  const tireMat = makeMaterial(0x171717, 0.9, 0.05);
  const steelMat = makeMaterial(0x475569, 0.4, 0.78);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.66, 4.3), whiteMat);
  lower.position.y = 0.62;
  lower.castShadow = true;

  const band = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 4.24), navyMat);
  band.position.y = 0.62;
  const bandRed = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.07, 4.26), redStripe);
  bandRed.position.y = 0.73;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.76, 2.75), whiteMat);
  cabin.position.set(0, 1.3, -0.32);
  cabin.castShadow = true;
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.44, 2.4), glassMat);
  win.position.set(0, 1.36, -0.3);

  // Heavy black push bumper on front
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.22), steelMat);
  bumper.position.set(0, 0.48, 2.22);

  // Flashing Red/Blue roof siren lightbar
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.26), steelMat);
  barBase.position.set(0, 1.72, -0.05);
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.8 });
  const redLight = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.22), redMat);
  redLight.position.set(-0.34, 1.82, -0.05);
  const blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.22), blueMat);
  blueLight.position.set(0.34, 1.82, -0.05);
  g.userData.redLightMat = redMat;
  g.userData.blueLightMat = blueMat;

  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-0.92, 0.4, 1.32],
    [0.92, 0.4, 1.32],
    [-0.92, 0.4, -1.32],
    [0.92, 0.4, -1.32],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
  });

  // Roof badge sprite
  const policeTag = createFloatingNameSprite('POLICE', '#60a5fa');
  policeTag.position.set(0, 2.35, 0);
  policeTag.scale.set(1.6, 0.45, 1);

  g.add(lower, band, bandRed, cabin, win, bumper, barBase, redLight, blueLight, policeTag);
  return g;
}

/**
 * GTA 5-style overhead Police Helicopter (spawns at 4-5 wanted stars!)
 */
export function createPoliceHelicopter(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMaterial(0x1e293b, 0.38, 0.55);
  const accentMat = makeMaterial(0xf8fafc, 0.45, 0.2);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.85 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 4.4), bodyMat);
  hull.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.28, 4.2), accentMat);
  stripe.position.y = -0.15;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), glassMat);
  nose.scale.set(0.95, 0.72, 1.0);
  nose.position.set(0, -0.05, 2.1);

  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 4.8), bodyMat);
  tailBoom.position.set(0, 0.25, -4.1);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 0.9), accentMat);
  tailFin.position.set(0, 0.65, -6.2);

  // Skids
  [-0.95, 0.95].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.0, 6), accentMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.15, 0.2);
    g.add(skid);
  });

  // Main spinning rotor
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.05, 0.1);
  const bladeA = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 0.36), makeMaterial(0x09090b, 0.5, 0.4));
  const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 9.6), makeMaterial(0x09090b, 0.5, 0.4));
  rotor.add(bladeA, bladeB);
  g.userData.rotor = rotor;

  // Dramatic downward searchlight cone
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(8.5, 34, 16, 1, true), coneMat);
  cone.position.set(0, -17.5, 1.5);
  cone.rotation.x = 0.18;

  g.add(hull, stripe, nose, tailBoom, tailFin, rotor, cone);
  return g;
}

/**
 * Glowing rotating Cash / Armor pickup prop for GTA exploration across Jalgaon
 */
export function createCashPickup(kind: 'cash' | 'armor' | 'health' = 'cash'): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'cash' ? 0x22c55e : kind === 'armor' ? 0x38bdf8 : 0xf43f5e;
  const emissive = kind === 'cash' ? 0x15803d : kind === 'armor' ? 0x0284c7 : 0xbe123c;
  const mat = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.5 });

  const body =
    kind === 'cash'
      ? new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.6), mat)
      : kind === 'armor'
      ? new THREE.Mesh(new THREE.OctahedronGeometry(0.48), mat)
      : new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.35), mat);
  body.position.y = 1.1;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.08, 18),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;

  g.add(body, ring);
  g.userData.spinMesh = body;
  return g;
}

