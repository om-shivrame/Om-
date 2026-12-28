import * as THREE from 'three';
import type { InteriorDef, InteriorId } from '../types/game';
import { createIndianNpc } from './models';
import { createSignboardTexture } from './textures';

export interface InteriorInteractSpot {
  x: number;
  z: number;
  radius: number;
  type: 'exit_building' | 'gun_shop' | 'hospital_heal' | 'mansion_bed';
  title: string;
  marathi: string;
  actionLabel: string;
}

export interface BuiltInterior {
  group: THREE.Group;
  spots: InteriorInteractSpot[];
  exitX: number;
  exitZ: number;
  spawnX: number;
  spawnZ: number;
}

function makeFloorMat(color: number, roughness = 0.25, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function makeWallMat(color: number, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 });
}

function addGlowStrip(group: THREE.Group, x: number, y: number, z: number, w: number, d: number, color: number) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.1, d),
    new THREE.MeshBasicMaterial({ color })
  );
  m.position.set(x, y, z);
  group.add(m);
}

function addFloorRing(group: THREE.Group, x: number, z: number, r: number, color: number) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r - 0.18, r, 28),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.04, z);
  group.add(ring);
}

function addSign(
  group: THREE.Group,
  mr: string,
  en: string,
  bg: string,
  fg: string,
  accent: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  maxAnisotropy: number
) {
  const tex = createSignboardTexture(mr, en, bg, fg, accent, maxAnisotropy);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.16),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 })
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  group.add(mesh);
}

/**
 * Builds richly furnished 3D interiors for Wagh Nagar Smart Mansion,
 * street Gun Shops, Civil Hospital, Smart School, Police HQ & Khandesh Mall.
 */
export function buildInteriorRoom(
  def: InteriorDef,
  maxAnisotropy: number,
  shadowTex: THREE.Texture
): BuiltInterior {
  const group = new THREE.Group();
  const spots: InteriorInteractSpot[] = [];
  const { halfW, halfD, height } = def;
  const W = halfW * 2;
  const D = halfD * 2;

  // Lighting inside interior
  const hemi = new THREE.HemisphereLight(0xfffbeb, 0x334155, 1.35);
  group.add(hemi);
  const key = new THREE.PointLight(0xfff8e7, 2.2, 42, 1.1);
  key.position.set(0, height - 0.8, 0);
  group.add(key);

  const exitX = 0;
  const exitZ = halfD - 1.9;
  const spawnX = 0;
  const spawnZ = Math.max(0, halfD - 5.2);

  // Style palette per interior type
  const palette: Record<InteriorId, { floor: number; wall: number; trim: number; led: number; rough: number }> = {
    mansion: { floor: 0xe7dfd1, wall: 0xf8fafc, trim: 0x334155, led: 0xfbbf24, rough: 0.22 },
    gunshop: { floor: 0x1e293b, wall: 0x0f172a, trim: 0xf97316, led: 0x38bdf8, rough: 0.35 },
    hospital: { floor: 0xe6f4f1, wall: 0xf8fafc, trim: 0x0f766e, led: 0x34d399, rough: 0.18 },
    school: { floor: 0xd6cfc2, wall: 0xfef3c7, trim: 0x78350f, led: 0xfde68a, rough: 0.45 },
    police: { floor: 0xcbd5e1, wall: 0xe2e8f0, trim: 0x1d4ed8, led: 0x60a5fa, rough: 0.35 },
    mall: { floor: 0xf1f5f9, wall: 0xe2e8f0, trim: 0x0284c7, led: 0x38bdf8, rough: 0.16 },
  };
  const pal = palette[def.interiorId];

  // Floor & Ceiling
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(W + 1, 0.3, D + 1),
    makeFloorMat(pal.floor, pal.rough, def.interiorId === 'mall' || def.interiorId === 'mansion' ? 0.16 : 0.06)
  );
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(W + 1, 0.3, D + 1),
    makeWallMat(0x1f2937, 0.85)
  );
  ceiling.position.y = height + 0.15;
  group.add(ceiling);

  // Subtle decorative grid strips on ceiling
  addGlowStrip(group, -halfW * 0.45, height - 0.08, 0, 0.35, D * 0.72, pal.led);
  addGlowStrip(group, halfW * 0.45, height - 0.08, 0, 0.35, D * 0.72, pal.led);

  // 4 Solid Perimeter Walls
  const wallMat = makeWallMat(pal.wall);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, height, 0.5), wallMat);
  backW.position.set(0, height / 2, -halfD);
  const frontW = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, height, 0.5), wallMat);
  frontW.position.set(0, height / 2, halfD);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.5, height, D + 0.8), wallMat);
  leftW.position.set(-halfW, height / 2, 0);
  const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.5, height, D + 0.8), wallMat);
  rightW.position.set(halfW, height / 2, 0);
  group.add(backW, frontW, leftW, rightW);

  // Baseboard trim
  const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.45 });
  const baseBack = new THREE.Mesh(new THREE.BoxGeometry(W, 0.35, 0.6), trimMat);
  baseBack.position.set(0, 0.175, -halfD + 0.15);
  group.add(baseBack);

  // Glowing EXIT Doorway on South Wall
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.2, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
  );
  doorFrame.position.set(0, 1.6, halfD - 0.22);
  const doorGlow = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.8, 0.32),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35 })
  );
  doorGlow.position.set(0, 1.5, halfD - 0.22);
  group.add(doorFrame, doorGlow);
  addSign(group, 'बाहेर जा', 'EXIT TO CITY', '#14532d', '#ecfdf5', '#4ade80', 3.4, 0.85, 0, 3.65, halfD - 0.35, Math.PI, maxAnisotropy);
  addFloorRing(group, exitX, exitZ, 1.65, 0x4ade80);
  spots.push({
    x: exitX,
    z: exitZ,
    radius: 3.4,
    type: 'exit_building',
    title: `Exit ${def.title}`,
    marathi: 'शहरात बाहेर जा',
    actionLabel: 'Exit to Jalgaon (E)',
  });

  // Interior-specific rich furniture & interactive stations
  if (def.interiorId === 'mansion') {
    // Luxury Smart Mansion in Wagh Nagar!
    addSign(group, 'ओम स्मार्ट बंगला · वाघ नगर', 'OM SMART MANSION', '#0f172a', '#fef3c7', '#f59e0b', 7.4, 1.6, 0, height - 1.2, -halfD + 0.38, 0, maxAnisotropy);

    // Panoramic smart window backdrop wall on left
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 3.4, 11),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 })
    );
    win.position.set(-halfW + 0.36, 2.8, -1.5);
    group.add(win);

    // L-Shaped Luxury Sofa + Coffee Table + Big Smart OLED TV
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
    const sofa1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.9, 2.0), sofaMat);
    sofa1.position.set(-5.2, 0.45, -1.5);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, 0.45), sofaMat);
    sofaBack.position.set(-5.2, 1.0, -0.7);
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.55, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.35 })
    );
    table.position.set(-5.2, 0.28, -4.1);
    const tvWall = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 3.1, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x090d14, emissive: 0x0284c7, emissiveIntensity: 0.48 })
    );
    tvWall.position.set(-5.2, 2.5, -halfD + 0.42);
    group.add(sofa1, sofaBack, table, tvWall);

    // Modern Rug
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.04, 6.4),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.95 })
    );
    rug.position.set(-5.2, 0.02, -3.4);
    group.add(rug);

    // Kitchen Island (right front)
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 1.05, 2.0),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.1 })
    );
    island.position.set(7.5, 0.52, 2.5);
    group.add(island);

    // Master King Bed (right back — Heal & Save!)
    const bedFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.6, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5 })
    );
    bedFrame.position.set(8.2, 0.3, -6.5);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.45, 4.8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 })
    );
    mattress.position.set(8.2, 0.82, -6.5);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.24, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
    );
    pillow.position.set(7.2, 1.12, -8.1);
    const pillow2 = pillow.clone();
    pillow2.position.x = 9.2;
    group.add(bedFrame, mattress, pillow, pillow2);

    addFloorRing(group, 8.2, -3.0, 1.8, 0xfbbf24);
    spots.push({
      x: 8.2,
      z: -3.0,
      radius: 4.0,
      type: 'mansion_bed',
      title: 'Rest & Full Heal (Free)',
      marathi: 'विश्रांती आणि पूर्ण ऊर्जा',
      actionLabel: 'Heal & Save Home (E)',
    });

    // Private Mansion Gear Locker (Open Armory!)
    const locker = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.0, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
    );
    locker.position.set(0.5, 1.5, -halfD + 0.9);
    group.add(locker);
    addGlowStrip(group, 0.5, 2.9, -halfD + 1.5, 2.8, 0.14, 0xf97316);
    addFloorRing(group, 0.5, -halfD + 3.0, 1.6, 0xf97316);
    spots.push({
      x: 0.5,
      z: -halfD + 3.0,
      radius: 3.8,
      type: 'gun_shop',
      title: 'Private Armory Locker',
      marathi: 'वैयक्तिक गियर लॉकर',
      actionLabel: 'Open Gear Locker (E)',
    });
  } else if (def.interiorId === 'gunshop') {
    addSign(group, def.marathi, def.title.toUpperCase(), '#0f172a', '#fed7aa', '#f97316', 6.8, 1.5, 0, height - 1.1, -halfD + 0.38, 0, maxAnisotropy);

    // Tactical Counter + Glass Display Case
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 1.15, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.4 })
    );
    counter.position.set(0, 0.58, -1.8);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(9.4, 0.4, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, roughness: 0.1 })
    );
    glass.position.set(0, 1.35, -1.8);
    group.add(counter, glass);

    // Wall Weapon Display Racks (stylized dark steel silhouettes)
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.28 });
    for (let i = -3; i <= 3; i++) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.18), gunMat);
      rack.position.set(i * 2.1, 2.5 + (i % 2) * 0.8, -halfD + 0.48);
      group.add(rack);
    }

    // Ammo crates
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.82 });
    [-7, -5.6, 6.2].forEach((cx) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.0), crateMat);
      crate.position.set(cx, 0.45, -3.8);
      group.add(crate);
    });

    // Armory Shopkeeper NPC behind counter
    const dealer = createIndianNpc('kurta_pajama', 101, shadowTex);
    dealer.root.position.set(0, 0, -3.6);
    group.add(dealer.root);

    addFloorRing(group, 0, 0.5, 1.85, 0xf97316);
    spots.push({
      x: 0,
      z: 0.5,
      radius: 4.5,
      type: 'gun_shop',
      title: `${def.title} Counter`,
      marathi: 'गन आणि आर्मर खरेदी करा',
      actionLabel: 'Browse Weapons & Armor (E)',
    });
  } else if (def.interiorId === 'hospital') {
    addSign(group, 'जिल्हा रुग्णालय · आपत्कालीन कक्ष', 'CIVIL HOSPITAL JALGAON', '#064e3b', '#ecfdf5', '#34d399', 8.0, 1.5, 0, height - 1.15, -halfD + 0.38, 0, maxAnisotropy);

    // Big Glowing Medical Cross
    const crossMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.16), crossMat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.6, 0.16), crossMat);
    c1.position.set(0, 3.0, -halfD + 0.4);
    c2.position.set(0, 3.0, -halfD + 0.4);
    group.add(c1, c2);

    // Reception desk
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 1.15, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.3 })
    );
    desk.position.set(0, 0.58, 1.5);
    group.add(desk);

    // 4 Hospital Beds along both wings
    const bedMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6 });
    [-9.5, -5.5, 5.5, 9.5].forEach((bx) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 3.8), frameMat);
      f.position.set(bx, 0.28, -5.5);
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 3.5), bedMat);
      m.position.set(bx, 0.72, -5.5);
      group.add(f, m);
    });

    const doc = createIndianNpc('dhoti_kurta', 102, shadowTex);
    doc.root.position.set(0, 0, -0.3);
    group.add(doc.root);

    addFloorRing(group, 0, 3.8, 1.8, 0x34d399);
    spots.push({
      x: 0,
      z: 3.8,
      radius: 4.5,
      type: 'hospital_heal',
      title: 'Emergency Medical Desk',
      marathi: 'पूर्ण उपचार (₹100)',
      actionLabel: 'Restore 100% Health (₹100)',
    });
  } else if (def.interiorId === 'school') {
    addSign(group, def.marathi, def.title.toUpperCase(), '#1e3a8a', '#fef9c3', '#38bdf8', 7.4, 1.5, 0, height - 1.1, -halfD + 0.38, 0, maxAnisotropy);

    // Giant Green Chalkboard
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 2.8, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 })
    );
    board.position.set(0, 2.7, -halfD + 0.42);
    group.add(board);

    // Teacher Desk + 12 Student Desks
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
    const tDesk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.5), woodMat);
    tDesk.position.set(0, 0.45, -5.5);
    group.add(tDesk);

    for (let row = 0; row < 3; row++) {
      for (let col = -2; col <= 2; col++) {
        if (col === 0) continue; // center walkway aisle
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.78, 1.1), woodMat);
        desk.position.set(col * 3.8, 0.39, -1.8 + row * 3.1);
        group.add(desk);
      }
    }

    const teacher = createIndianNpc('dhoti_kurta', 103, shadowTex);
    teacher.root.position.set(0, 0, -7.2);
    const s1 = createIndianNpc('kurta_pajama', 104, shadowTex);
    s1.root.position.set(-4.0, 0, -0.4);
    const s2 = createIndianNpc('salwar_kameez', 105, shadowTex);
    s2.root.position.set(4.0, 0, 2.6);
    group.add(teacher.root, s1.root, s2.root);
  } else if (def.interiorId === 'police') {
    addSign(group, 'सिटी कोतवाली पोलीस नियंत्रण कक्ष', 'CITY KOTWALI POLICE HQ', '#1e3a8a', '#f8fafc', '#facc15', 7.8, 1.5, 0, height - 1.1, -halfD + 0.38, 0, maxAnisotropy);

    // Booking desk
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.15, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    desk.position.set(-2.5, 0.58, -1.0);
    group.add(desk);

    // Holding Cell Steel Bars (right side)
    const barMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.3 });
    for (let b = 0; b < 8; b++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height - 0.5, 6), barMat);
      bar.position.set(4.5 + b * 0.9, height / 2, -2.5);
      group.add(bar);
    }

    const officer = createIndianNpc('kurta_pajama', 106, shadowTex);
    officer.root.position.set(-2.5, 0, -2.6);
    group.add(officer.root);
  } else if (def.interiorId === 'mall') {
    addSign(group, 'खान्देश सेंट्रल मॉल · टेक अ‍ॅट्रियम', 'KHANDESH CENTRAL MALL', '#0c4a6e', '#ffffff', '#38bdf8', 8.4, 1.6, 0, height - 1.3, -halfD + 0.4, 0, maxAnisotropy);

    // Glossy Futuristic Tech Kiosks + Coffee Bar
    const kMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.6 });
    [
      [-7.5, -2.5],
      [7.5, -2.5],
      [-7.5, 3.8],
      [7.5, 3.8],
    ].forEach(([kx, kz], i) => {
      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 2.6), kMat);
      kiosk.position.set(kx, 1.1, kz);
      group.add(kiosk);
      addGlowStrip(group, kx, 2.35, kz, 3.8, 2.2, i % 2 === 0 ? 0x38bdf8 : 0xf59e0b);
    });

    const c1 = createIndianNpc('kurta_pajama', 107, shadowTex);
    c1.root.position.set(-2.5, 0, -2.0);
    const c2 = createIndianNpc('nauvari_saree', 108, shadowTex);
    c2.root.position.set(2.5, 0, 1.2);
    group.add(c1.root, c2.root);
  }

  return { group, spots, exitX, exitZ, spawnX, spawnZ };
}
