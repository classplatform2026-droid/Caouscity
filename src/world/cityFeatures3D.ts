import * as THREE from 'three';
import {
  ARCADE_MACHINES,
  ARCADE_ROOM_POS,
  CityFeaturesStateSnapshot,
  MINI_SHOP_POS,
  SKATE_PLAZA_POS,
  SKATE_RAILS,
} from '../shared/cityFeaturesData';
import { createSignTexture } from './textures';

export interface CityFeatures3DHandle {
  update: (state: CityFeaturesStateSnapshot, elapsedSec: number, dt: number) => void;
}

function createShopItemMesh(catalogId: string): THREE.Group {
  const g = new THREE.Group();
  if (catalogId === 'banana-chips') {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    bag.position.y = 0.18;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.29, 0.12, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 })
    );
    stripe.position.y = 0.2;
    g.add(bag, stripe);
  } else if (catalogId === 'chaos-cola') {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.45 })
    );
    can.position.y = 0.15;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.8 })
    );
    rim.position.y = 0.29;
    g.add(can, rim);
  } else if (catalogId === 'mega-donut') {
    const dough = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.065, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
    );
    dough.rotation.x = Math.PI / 2;
    dough.position.y = 0.1;
    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.055, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 })
    );
    icing.rotation.x = Math.PI / 2;
    icing.position.y = 0.125;
    g.add(dough, icing);
  } else if (catalogId === 'hot-sauce') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 })
    );
    bottle.position.y = 0.13;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.055, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 })
    );
    neck.position.y = 0.31;
    g.add(bottle, neck);
  } else if (catalogId === 'rubber-chicken') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.45 })
    );
    body.scale.set(0.85, 1.35, 0.85);
    body.position.y = 0.18;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.06, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.45 })
    );
    neck.position.y = 0.36;
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.43, 0.08);
    g.add(body, neck, beak);
  } else {
    // Confetti Party Horn
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.35 })
    );
    cone.rotation.z = -0.35;
    cone.position.y = 0.2;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.025, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })
    );
    ring.position.set(0.07, 0.34, 0);
    g.add(cone, ring);
  }
  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
    }
  });
  return g;
}

function createSkateboardMesh(deckHex: string, stripeHex: string): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: deckHex, roughness: 0.45 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.4 });
  const truckMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  // Main deck + top grip tape + racing stripe
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 1.24), deckMat);
  deck.position.y = 0.11;
  deck.castShadow = true;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.015, 1.18), gripMat);
  grip.position.y = 0.136;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 1.16), stripeMat);
  stripe.position.y = 0.138;

  // Kicktails nose & tail
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), deckMat);
  nose.position.set(0, 0.145, -0.7);
  nose.rotation.x = 0.28;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), deckMat);
  tail.position.set(0, 0.145, 0.7);
  tail.rotation.x = -0.28;

  g.add(deck, grip, stripe, nose, tail);

  // Metal Trucks & 4 Wheels
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10);
  wheelGeo.rotateZ(Math.PI / 2);

  for (const tz of [-0.42, 0.42]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6), truckMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.058, tz);
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), truckMat);
    hanger.position.set(0, 0.082, tz);
    g.add(axle, hanger);

    for (const tx of [-0.21, 0.21]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(tx, 0.058, tz);
      g.add(w);
      wheels.push(w);
    }
  }

  return { group: g, wheels };
}

export function buildCityFeatures3D(scene: THREE.Scene, maxAniso: number): CityFeatures3DHandle {
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const shelfBoardMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.7 });
  const regScreenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.7,
  });

  // ==========================================================
  // 1. MINI SHOP INTERIOR (inside Banana Shop at 29, -13)
  // ==========================================================
  const buildShelfUnit = (sx: number, sz: number, w: number, d: number) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0.04, sz);
    // 4 Corner uprights
    for (const cx of [-w * 0.46, w * 0.46]) {
      for (const cz of [-d * 0.46, d * 0.46]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.08), woodMat);
        post.position.set(cx, 0.875, cz);
        sg.add(post);
      }
    }
    // 3 Shelf tiers
    for (const sy of [0.35, 1.05, 1.65]) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), shelfBoardMat);
      tier.position.y = sy;
      tier.castShadow = true;
      tier.receiveShadow = true;
      sg.add(tier);
    }
    // Price strip accent
    const tagStrip = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.02, 0.05, d + 0.02),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
    );
    tagStrip.position.y = 1.02;
    sg.add(tagStrip);
    scene.add(sg);
  };

  buildShelfUnit(25.4, -13.0, 0.95, 4.1);
  buildShelfUnit(32.0, -15.7, 2.1, 0.85);

  // Cash Register on the counter (prop-table-banana at 31.5, 0.99, -13)
  const regGroup = new THREE.Group();
  regGroup.position.set(MINI_SHOP_POS.registerX, MINI_SHOP_POS.registerY, MINI_SHOP_POS.registerZ);
  regGroup.rotation.y = -Math.PI * 0.5;
  const regDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.52), metalMat);
  regDrawer.position.y = 0.07;
  const regBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.36), metalMat);
  regBody.position.set(0, 0.24, -0.05);
  const regDisplayPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 6), metalMat);
  regDisplayPole.position.set(0.16, 0.44, -0.14);
  const regDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.05), regScreenMat);
  regDisplay.position.set(0.16, 0.56, -0.14);
  const regKeys = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.05, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  regKeys.position.set(-0.08, 0.35, 0.06);
  regKeys.rotation.x = 0.3;
  regGroup.add(regDrawer, regBody, regDisplayPole, regDisplay, regKeys);
  scene.add(regGroup);

  // Shop "MINI MART" Banner inside shop wall
  const shopMenuTex = createSignTexture('CHAOS MINI SHOP', 'SNACKS · DRINKS · TOYS', '#FEF08A', '#1E293B', '#EA580C', maxAniso);
  const shopMenu = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1.1, 3.0),
    new THREE.MeshStandardMaterial({ map: shopMenuTex, roughness: 0.4 })
  );
  shopMenu.position.set(24.9, 2.75, -13);
  scene.add(shopMenu);

  // Dynamic Shop World Items (meshes map keyed by uid)
  const itemMeshMap = new Map<string, THREE.Group>();

  // ==========================================================
  // 2. ARCADE ROOM INTERIOR (inside Pixel Arcade at 45, 13)
  // ==========================================================
  const arcNeonCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.0,
  });
  const arcNeonPink = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 0.9,
  });
  const arcCabMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.3 });

  // Neon ceiling strip & Back Wall Arcade Marquee
  const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 0.18), arcNeonCyan);
  neonStrip.position.set(ARCADE_ROOM_POS.centerX, 3.85, ARCADE_ROOM_POS.centerZ);
  const wallBoardTex = createSignTexture('ARCADE LEGENDS', '4 PLAYABLE CABINETS', '#0F172A', '#38BDF8', '#EC4899', maxAniso);
  const wallBoard = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.35, 0.12),
    new THREE.MeshStandardMaterial({ map: wallBoardTex, roughness: 0.3 })
  );
  wallBoard.position.set(45, 2.75, 17.05);
  scene.add(neonStrip, wallBoard);

  // Build 4 Distinct 3D Arcade Machines + Animated Air Hockey Paddles & Puck
  let ahPuckMesh: THREE.Mesh | null = null;
  let ahPad0Mesh: THREE.Mesh | null = null;
  let ahPad1Mesh: THREE.Mesh | null = null;
  const ahOrigin = { x: 48.2, y: 0.96, z: 11.4 };

  for (const m of ARCADE_MACHINES) {
    const cab = new THREE.Group();
    cab.position.set(m.x, 0.04, m.z);
    cab.rotation.y = m.rotY;

    const accentMat = new THREE.MeshStandardMaterial({
      color: m.accent,
      emissive: m.accent,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });

    if (m.id === 'airhockey') {
      // Air Hockey Table
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 1.15), arcCabMat);
      base.position.y = 0.39;
      base.castShadow = true;
      const playfield = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.08, 1.02),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.15, emissive: 0x0284c7, emissiveIntensity: 0.25 })
      );
      playfield.position.y = 0.84;
      const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.085, 1.0), arcNeonPink);
      centerLine.position.y = 0.842;
      // Side rails
      for (const rz of [-0.52, 0.52]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 0.08), accentMat);
        rail.position.set(0, 0.88, rz);
        cab.add(rail);
      }
      cab.add(base, playfield, centerLine);

      // Live synced 3D Puck + Paddles in world space
      ahPuckMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.035, 12),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.6 })
      );
      ahPuckMesh.position.set(ahOrigin.x, ahOrigin.y, ahOrigin.z);
      ahPad0Mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.3 })
      );
      ahPad0Mesh.position.set(ahOrigin.x, ahOrigin.y, ahOrigin.z + 0.55);
      ahPad1Mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 })
      );
      ahPad1Mesh.position.set(ahOrigin.x, ahOrigin.y, ahOrigin.z - 0.55);
      scene.add(ahPuckMesh, ahPad0Mesh, ahPad1Mesh);
    } else if (m.id === 'pinball') {
      // Pinball Machine
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.1), arcCabMat);
      body.position.y = 0.55;
      body.rotation.z = -0.1;
      body.castShadow = true;
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.05, 1.0),
        new THREE.MeshStandardMaterial({ color: 0xc084fc, transparent: true, opacity: 0.45, roughness: 0.1 })
      );
      glass.position.y = 1.0;
      glass.rotation.z = -0.1;
      const backbox = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, 1.1), accentMat);
      backbox.position.set(-0.58, 1.35, 0);
      // Legs
      for (const [lx, lz] of [[-0.6, -0.45], [-0.6, 0.45], [0.6, -0.45], [0.6, 0.45]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.65, 6), metalMat);
        leg.position.set(lx, 0.32, lz);
        cab.add(leg);
      }
      cab.add(body, glass, backbox);
    } else {
      // Upright Racing or Hoops Cabinet
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.95, 1.1), arcCabMat);
      lower.position.y = 0.975;
      lower.castShadow = true;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.84), accentMat);
      screen.position.set(0.52, 1.38, 0);
      screen.rotation.z = 0.22;
      const marquee = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 1.08), accentMat);
      marquee.position.set(0.45, 1.88, 0);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 1.06), arcCabMat);
      deck.position.set(0.68, 0.95, 0);
      cab.add(lower, screen, marquee, deck);

      if (m.id === 'racing') {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), arcNeonCyan);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(0.78, 1.08, 0);
        cab.add(wheel);
      } else {
        // Mini arcade basketball hoop
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), accentMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0.65, 1.55, 0);
        cab.add(rim);
      }
    }
    scene.add(cab);
  }

  // ==========================================================
  // 3. CHAOS SKATE PLAZA & SKATEBOARDS (35, 0, -30)
  // ==========================================================
  const skateConcrete = new THREE.Mesh(
    new THREE.BoxGeometry(SKATE_PLAZA_POS.w, 0.06, SKATE_PLAZA_POS.d),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 })
  );
  skateConcrete.position.set(SKATE_PLAZA_POS.centerX, 0.03, SKATE_PLAZA_POS.centerZ);
  skateConcrete.receiveShadow = true;
  scene.add(skateConcrete);

  // Painted yellow coping stripes on skate pad
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
  for (const sz of [-23.4, -36.6]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.07, 0.22), stripeMat);
    line.position.set(SKATE_PLAZA_POS.centerX, 0.035, sz);
    scene.add(line);
  }

  // Steel Grind Rails
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.88 });
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });
  for (const r of SKATE_RAILS) {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const midX = (r.x1 + r.x2) * 0.5;
    const midZ = (r.z1 + r.z2) * 0.5;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 10), railMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(midX, r.y, midZ);
    bar.castShadow = true;
    scene.add(bar);

    for (const px of [r.x1 + 0.3, r.x2 - 0.3]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, r.y, 8), stanchionMat);
      leg.position.set(px, r.y * 0.5, midZ);
      scene.add(leg);
    }
  }

  // Skate Plaza Arch Sign
  const skateSignTex = createSignTexture('CHAOS SKATE PLAZA', 'OLLIE · FLIP · GRIND', '#0EA5E9', '#FFFFFF', '#FACC15', maxAniso);
  const skateSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.4, 0.22),
    new THREE.MeshStandardMaterial({ map: skateSignTex, roughness: 0.4 })
  );
  skateSign.position.set(35, 2.75, -36.8);
  const sPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.75, 8), stanchionMat);
  sPostL.position.set(32.5, 1.375, -36.8);
  const sPostR = sPostL.clone();
  sPostR.position.x = 37.5;
  scene.add(skateSign, sPostL, sPostR);

  // Dynamic Skateboard Visuals Map
  const boardMeshMap = new Map<string, { group: THREE.Group; wheels: THREE.Mesh[] }>();

  return {
    update: (state, elapsedSec, dt) => {
      // Update 3D Shop Items
      for (const item of state.shopItems) {
        let mesh = itemMeshMap.get(item.uid);
        if (!mesh) {
          mesh = createShopItemMesh(item.catalogId);
          itemMeshMap.set(item.uid, mesh);
          scene.add(mesh);
        }
        const bob = !item.holderId && Math.hypot(item.vx, item.vz) < 0.05 ? Math.sin(elapsedSec * 2.5 + item.homeX) * 0.03 : 0;
        mesh.position.set(item.x, item.y + bob, item.z);
        if (!item.holderId) {
          mesh.rotation.y += dt * 0.8;
        }
      }

      // Update 3D Skateboards
      for (const b of state.skateboards) {
        let entry = boardMeshMap.get(b.id);
        if (!entry) {
          entry = createSkateboardMesh(b.color, b.stripeColor);
          boardMeshMap.set(b.id, entry);
          scene.add(entry.group);
        }
        entry.group.position.set(b.x, b.y, b.z);
        entry.group.rotation.order = 'YXZ';
        entry.group.rotation.y = b.yaw;
        entry.group.rotation.x = b.trickPitch || 0;
        entry.group.rotation.z = b.trickRoll || 0;

        const speed = Math.hypot(b.vx, b.vz);
        if (speed > 0.2) {
          for (const w of entry.wheels) {
            w.rotation.x += speed * dt * 3.5;
          }
        }
      }

      // Update live 3D Air Hockey Paddles & Puck on the Arcade table
      const ah = state.arcade.airHockey;
      if (ahPuckMesh && ahPad0Mesh && ahPad1Mesh) {
        // Table oriented along X (length 1.75) / Z (width 1.02) rotated -PI/2 -> X maps to Z, Y maps to X
        ahPuckMesh.position.set(ahOrigin.x + ah.puckY * 0.42, ahOrigin.y, ahOrigin.z - ah.puckX * 0.44);
        ahPad0Mesh.position.set(ahOrigin.x + ah.p0y * 0.42, ahOrigin.y, ahOrigin.z - ah.p0x * 0.44);
        ahPad1Mesh.position.set(ahOrigin.x + ah.p1y * 0.42, ahOrigin.y, ahOrigin.z - ah.p1x * 0.44);
      }
    },
  };
}
