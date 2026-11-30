import * as THREE from 'three';
import {
  JUMP_PADS,
  MOVING_PLATFORMS,
  TRAPS,
  WEAPON_CRATES,
  getTerrainHeightAt,
} from '../shared/chaosCityData';
import {
  createBananaPeelTrap,
  createBumperTotem,
  createJumpPad,
  createRubberDuck,
  createWeaponCrate,
} from '../game/models';
import { createHazardStripeTexture } from '../game/textures';
import { createSignTexture } from './textures';

export interface AnimatedWorldProps {
  movingPlatformMeshes: Array<{ def: (typeof MOVING_PLATFORMS)[number]; mesh: THREE.Mesh }>;
  jumpPadMeshes: THREE.Group[];
  crateMeshes: Array<{ def: (typeof WEAPON_CRATES)[number]; group: THREE.Group }>;
  bumperMeshes: THREE.Group[];
  duckMeshes: Array<{ group: THREE.Group; phase: number }>;
  fountainJet: THREE.Mesh;
  roundabout: THREE.Group;
  statueTop: THREE.Group;
}

function addContactShadow(scene: THREE.Scene, shadowTex: THREE.CanvasTexture | undefined, x: number, y: number, z: number, sx: number, sz: number) {
  if (!shadowTex) return;
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(x, y + 0.025, z);
  scene.add(plane);
}

function createBench(rotY = 0): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.7), wood);
  seat.position.y = 0.48;
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.12), wood);
  back.position.set(0, 0.8, -0.28);
  back.rotation.x = -0.15;
  back.castShadow = true;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.62), iron);
  legL.position.set(-0.85, 0.24, 0);
  const legR = legL.clone();
  legR.position.x = 0.85;
  // Armrests
  for (const ax of [-0.92, 0.92]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.64), iron);
    arm.position.set(ax, 0.66, 0);
    g.add(arm);
  }
  g.add(seat, back, legL, legR);
  g.rotation.y = rotY;
  return g;
}

function createStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.68 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.95 });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 8), poleMat);
  collar.position.y = 0.225;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.2, 8), poleMat);
  pole.position.y = 2.1;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), poleMat);
  arm.position.set(0.35, 4.15, 0);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.22, 8), poleMat);
  hood.position.set(0.75, 4.28, 0);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), bulbMat);
  lamp.position.set(0.75, 4.02, 0);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, depthWrite: false })
  );
  halo.position.copy(lamp.position);
  g.add(collar, pole, arm, hood, lamp, halo);
  return g;
}

function createFireHydrant(): THREE.Group {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.25 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 10), red);
  base.position.y = 0.08;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.56, 10), red);
  body.position.y = 0.42;
  body.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), red);
  dome.position.y = 0.7;
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), silver);
  nut.position.y = 0.85;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), silver);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.y = 0.52;
  g.add(base, body, dome, nut, nozzle);
  return g;
}

function createCartoonCar(colorHex: number, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.25,
    metalness: 0.15,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.5 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.7 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.65 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.85, 1.95), bodyMat);
  chassis.position.y = 0.65;
  chassis.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 1.65), bodyMat);
  cabin.position.set(-0.15, 1.38, 0);
  cabin.castShadow = true;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.52, 1.48), glassMat);
  windshield.position.set(-0.15, 1.38, 0);

  // Chrome bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 1.98), chromeMat);
  frontBumper.position.set(1.92, 0.42, 0);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 1.98), chromeMat);
  rearBumper.position.set(-1.92, 0.42, 0);

  // Headlights & Taillights
  for (const lz of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.34), headMat);
    hl.position.set(1.9, 0.74, lz);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.34), tailMat);
    tl.position.set(-1.9, 0.74, lz);
    g.add(hl, tl);
  }

  // Side mirrors & roof rack
  for (const mz of [-0.94, 0.94]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.22), bodyMat);
    mir.position.set(0.6, 1.15, mz);
    g.add(mir);
  }
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.2), chromeMat);
  rack.position.set(-0.15, 1.77, 0);

  g.add(chassis, cabin, windshield, frontBumper, rearBumper, rack);

  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10);
  rimGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [
    [-1.15, 0.95],
    [1.15, 0.95],
    [-1.15, -0.95],
    [1.15, -0.95],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.36, wz);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    rim.position.set(wx, 0.36, wz);
    g.add(w, rim);
  }
  g.rotation.y = rotY;
  return g;
}

function createTrafficLight(rotY = 0): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.6, 8), poleMat);
  pole.position.y = 1.8;
  pole.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 0.45), poleMat);
  head.position.set(0, 3.8, 0);
  g.add(pole, head);

  const colors = [0xef4444, 0xfacc15, 0x22c55e];
  colors.forEach((col, i) => {
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9 })
    );
    light.position.set(0, 4.18 - i * 0.36, 0.24);
    g.add(light);
  });
  g.rotation.y = rotY;
  return g;
}

function createGiantGnome(): THREE.Group {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 });
  const hat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
  const beard = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xffd7b5, roughness: 0.65 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.4, 10), coat);
  body.position.y = 0.7;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), skin);
  head.position.y = 1.65;
  const beardMesh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 8), beard);
  beardMesh.rotation.x = Math.PI;
  beardMesh.position.set(0, 1.25, 0.28);
  const coneHat = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.2, 10), hat);
  coneHat.position.y = 2.45;
  coneHat.castShadow = true;
  g.add(body, head, beardMesh, coneHat);
  return g;
}

function buildMarketStallCanopy(scene: THREE.Scene, x: number, z: number, c1: number, c2: number) {
  const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const g = new THREE.Group();
  // 4 corner posts standing neatly on stall corners (stall size 3.2 x 2.2, top y=1.42)
  for (const [px, pz] of [
    [-1.48, -0.98],
    [1.48, -0.98],
    [-1.48, 0.98],
    [1.48, 0.98],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6), postMat);
    post.position.set(px, 2.08, pz);
    g.add(post);
  }
  // Striped overhead canvas canopy at y = 2.75
  const count = 6;
  const segW = 3.4 / count;
  for (let i = 0; i < count; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(segW, 0.14, 2.45),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? c1 : c2, roughness: 0.55 })
    );
    strip.position.set(-1.7 + segW * (i + 0.5), 2.78, 0);
    strip.castShadow = true;
    g.add(strip);
  }
  // Display goods crates on counter top (y = 1.42..1.72)
  const crateBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.28, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 })
  );
  crateBox.position.set(-0.65, 1.56, 0);
  g.add(crateBox);

  const produceColors = [0xfacc15, 0xef4444, 0x22c55e];
  for (let i = 0; i < 4; i++) {
    const fruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshStandardMaterial({ color: produceColors[i % produceColors.length], roughness: 0.45 })
    );
    fruit.position.set(-0.85 + (i % 2) * 0.35, 1.72, -0.14 + Math.floor(i / 2) * 0.28);
    g.add(fruit);
  }

  g.position.set(x, 0, z);
  scene.add(g);
}

export function buildPropsAndLandmarks(
  scene: THREE.Scene,
  maxAniso: number,
  shadowTex?: THREE.CanvasTexture
): AnimatedWorldProps {
  const hazardTex = createHazardStripeTexture(maxAniso);

  // === 1. RIDICULOUS GOLDEN BANANA-DUCK STATUE FOUNTAIN (Central Square 0, 0) ===
  const rimStoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
  const rimBevel = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.24, 8, 24), rimStoneMat);
  rimBevel.rotation.x = Math.PI / 2;
  rimBevel.position.set(0, 0.77, 0);
  scene.add(rimBevel);

  const waterDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.0, 3.0, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, roughness: 0.12, metalness: 0.25 })
  );
  waterDisc.position.set(0, 0.76, 0);
  scene.add(waterDisc);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.1, 0.26, 16), rimStoneMat);
  upperBowl.position.set(0, 2.75, 0);
  scene.add(upperBowl);

  const fountainJet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.7, 2.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72, emissive: 0x0ea5e9, emissiveIntensity: 0.3 })
  );
  fountainJet.position.set(0, 3.6, 0);
  scene.add(fountainJet);

  const statueTop = new THREE.Group();
  statueTop.position.set(0, 2.9, 0);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.72 });
  const duckBody = createRubberDuck();
  duckBody.scale.setScalar(1.65);
  duckBody.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      (obj as THREE.Mesh).material = goldMat;
    }
  });
  const bananaCrown = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 8, 12, Math.PI), goldMat);
  bananaCrown.position.set(0, 1.55, 0.35);
  statueTop.add(duckBody, bananaCrown);
  scene.add(statueTop);

  // Market Stalls canopies & produce crates in Central Square
  buildMarketStallCanopy(scene, -9.5, -9.5, 0xf43f5e, 0xf8fafc);
  buildMarketStallCanopy(scene, 9.5, -9.5, 0x0ea5e9, 0xf8fafc);
  buildMarketStallCanopy(scene, -9.5, 9.5, 0x10b981, 0xfef3c7);
  buildMarketStallCanopy(scene, 9.5, 9.5, 0xf59e0b, 0xfef3c7);

  // === 2. BENCHES, STREET LAMPS & FIRE HYDRANTS ===
  const benchSpecs: Array<[number, number, number]> = [
    [0, -7.2, 0],
    [0, 7.2, Math.PI],
    [-7.2, 0, Math.PI / 2],
    [7.2, 0, -Math.PI / 2],
    [-5, -34, Math.PI / 2],
    [3, -34, -Math.PI / 2],
    [24, -7.2, 0],
    [40, 7.2, Math.PI],
  ];
  for (const [bx, bz, rot] of benchSpecs) {
    const by = Math.abs(bx) < 13 && Math.abs(bz) < 13 ? 0.12 : 0;
    const b = createBench(rot);
    b.position.set(bx, by, bz);
    scene.add(b);
    addContactShadow(scene, shadowTex, bx, by, bz, 2.4, 1.2);
  }

  const lampCoords: Array<[number, number]> = [
    [-12.5, -12.5],
    [12.5, -12.5],
    [-12.5, 12.5],
    [12.5, 12.5],
    [-4.5, -24],
    [4.5, -42],
    [-4.5, 24],
    [4.5, 42],
    [-25, -4.5],
    [-44, 4.5],
    [25, -4.5],
    [44, 4.5],
  ];
  for (const [lx, lz] of lampCoords) {
    const l = createStreetLamp();
    l.position.set(lx, 0, lz);
    scene.add(l);
  }

  for (const [hx, hz] of [
    [-4.3, -20.5],
    [4.3, 20.5],
    [20.5, -4.3],
    [-20.5, 4.3],
  ]) {
    const h = createFireHydrant();
    h.position.set(hx, 0, hz);
    scene.add(h);
  }

  // === 3. TRAFFIC LIGHTS, TRASH BINS, MAILBOXES & UTILITY POLES ===
  const tl1 = createTrafficLight(0);
  tl1.position.set(-14.2, 0, -14.2);
  const tl2 = createTrafficLight(Math.PI);
  tl2.position.set(14.2, 0, 14.2);
  scene.add(tl1, tl2);

  const binGeo = new THREE.CylinderGeometry(0.32, 0.28, 0.9, 10);
  const binRimGeo = new THREE.TorusGeometry(0.32, 0.04, 6, 12);
  binRimGeo.rotateX(Math.PI / 2);
  const binMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.5 });
  const mailMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  for (const [tx, tz] of [
    [-11, -11],
    [11, 11],
    [26, -7.2],
    [-25, -8.5],
  ]) {
    const bin = new THREE.Mesh(binGeo, binMat);
    bin.position.set(tx, 0.45, tz);
    const rim = new THREE.Mesh(binRimGeo, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));
    rim.position.set(tx, 0.9, tz);
    scene.add(bin, rim);
  }
  for (const [mx, mz] of [
    [-24, -8.5],
    [-40, -8.5],
    [-24, 8.5],
  ]) {
    const mb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 0.45), mailMat);
    mb.position.set(mx, 0.55, mz);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.46, 8), mailMat);
    roof.rotation.z = Math.PI / 2;
    roof.position.set(mx, 1.1, mz);
    scene.add(mb, roof);
  }

  // === 4. PARKED CARTOON CARS (aligned with Market Street colliders + contact shadows) ===
  const car1 = createCartoonCar(0xef4444, 0);
  car1.position.set(25, 0, 3.8);
  addContactShadow(scene, shadowTex, 25, 0.03, 3.8, 4.6, 2.7);
  const car2 = createCartoonCar(0x10b981, Math.PI);
  car2.position.set(42, 0, -3.8);
  addContactShadow(scene, shadowTex, 42, 0.03, -3.8, 4.6, 2.7);
  const car3 = createCartoonCar(0xfacc15, 0);
  car3.position.set(50, 0, 3.8);
  addContactShadow(scene, shadowTex, 50, 0.03, 3.8, 4.6, 2.7);
  scene.add(car1, car2, car3);

  // === 5. CITY PARK PLAYGROUND (Slide, Swings, Roundabout, Pond Ducks) ===
  const swingFrameMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const swingGroup = new THREE.Group();
  swingGroup.position.set(-16, 0, -33);
  const swTop = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.2, 8), swingFrameMat);
  swTop.rotation.z = Math.PI / 2;
  swTop.position.y = 3.0;
  swingGroup.add(swTop);
  for (const sx of [-1.9, 1.9]) {
    for (const sz of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), swingFrameMat);
      leg.position.set(sx, 1.5, sz);
      leg.rotation.x = sz > 0 ? -0.28 : 0.28;
      swingGroup.add(leg);
    }
  }
  scene.add(swingGroup);

  // Spinning Merry-Go-Round (-7.5, -33)
  const roundabout = new THREE.Group();
  roundabout.position.set(-7.5, 0.15, -33);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 1.9, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
  );
  roundabout.add(disc);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3 })
    );
    bar.position.set(Math.cos(a) * 1.4, 0.65, Math.sin(a) * 1.4);
    roundabout.add(bar);
  }
  scene.add(roundabout);

  // Park Pond Ducks
  const duckMeshes: Array<{ group: THREE.Group; phase: number }> = [];
  for (const [dx, dz, ph] of [
    [9.5, -38, 0.4],
    [16.5, -32, 2.2],
    [15, -39, 4.1],
  ]) {
    const d = createRubberDuck();
    d.position.set(dx, -0.2, dz);
    d.rotation.y = ph;
    scene.add(d);
    duckMeshes.push({ group: d, phase: ph });
  }

  // === 6. FUNNY DECORATIVE DETAILS (Billboard, Strange Signs, Giant Gnome, Giant Mushroom) ===
  const bbTex = createSignTexture('DRINK BANANA JUICE', 'SLIPPER-FREE GUARANTEED!', '#1E293B', '#FACC15', '#38BDF8', maxAniso);
  const bbPost = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 6.5, 8), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  bbPost.position.set(53, 3.25, -24);
  const bbBoard = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 0.4), new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.35 }));
  bbBoard.position.set(53, 6.2, -24);
  bbBoard.rotation.y = -Math.PI * 0.25;
  scene.add(bbPost, bbBoard);

  const warnTex = createSignTexture('CAUTION', 'FLYING SLIPPERS AHEAD', '#FACC15', '#0F172A', '#EF4444', maxAniso);
  const warnPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  warnPost.position.set(15.5, 1.2, 5.5);
  const warnBoard = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 0.1), new THREE.MeshStandardMaterial({ map: warnTex }));
  warnBoard.position.set(15.5, 2.3, 5.5);
  warnBoard.rotation.y = -Math.PI * 0.35;
  scene.add(warnPost, warnBoard);

  const gnome = createGiantGnome();
  gnome.position.set(-6.5, 0.12, 6.5);
  gnome.rotation.y = Math.PI * 0.25;
  scene.add(gnome);
  addContactShadow(scene, shadowTex, -6.5, 0.12, 6.5, 2.1, 2.1);

  // Giant Red Mushroom with classic white polka dots in City Park
  const mushStem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.4, 10), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
  mushStem.position.set(3.5, 0.7, -45);
  const mushCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 })
  );
  mushCap.position.set(3.5, 1.35, -45);
  scene.add(mushStem, mushCap);
  const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), spotMat);
    spot.position.set(3.5 + Math.cos(a) * 0.78, 1.92, -45 + Math.sin(a) * 0.78);
    scene.add(spot);
  }
  addContactShadow(scene, shadowTex, 3.5, 0, -45, 2.6, 2.6);

  // === 7. INTERACTIVE ARENA PROPS (Moving Platforms, Jump Pads, Traps, Weapon Crates) ===
  const movingPlatformMeshes: AnimatedWorldProps['movingPlatformMeshes'] = [];
  for (const mp of MOVING_PLATFORMS) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(mp.w, mp.h, mp.d),
      new THREE.MeshStandardMaterial({ color: mp.color, roughness: 0.4, metalness: 0.2 })
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(mp.baseX, mp.baseY + mp.h * 0.5, mp.baseZ);
    scene.add(mesh);
    movingPlatformMeshes.push({ def: mp, mesh });
  }

  const jumpPadMeshes: THREE.Group[] = [];
  for (const jp of JUMP_PADS) {
    const pad = createJumpPad(hazardTex);
    pad.position.set(jp.x, jp.y, jp.z);
    scene.add(pad);
    jumpPadMeshes.push(pad);
  }

  const crateMeshes: AnimatedWorldProps['crateMeshes'] = [];
  for (const wc of WEAPON_CRATES) {
    const crate = createWeaponCrate(wc.weapon);
    crate.position.set(wc.x, wc.y, wc.z);
    scene.add(crate);
    crateMeshes.push({ def: wc, group: crate });
  }

  const bumperMeshes: THREE.Group[] = [];
  for (const trap of TRAPS) {
    if (trap.kind === 'banana_peel') {
      const peel = createBananaPeelTrap();
      peel.position.set(trap.x, trap.y, trap.z);
      scene.add(peel);
    } else if (trap.kind === 'bumper') {
      const b = createBumperTotem();
      b.position.set(trap.x, trap.y, trap.z);
      scene.add(b);
      bumperMeshes.push(b);
    }
  }

  void getTerrainHeightAt;

  return {
    movingPlatformMeshes,
    jumpPadMeshes,
    crateMeshes,
    bumperMeshes,
    duckMeshes,
    fountainJet,
    roundabout,
    statueTop,
  };
}
