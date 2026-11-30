import * as THREE from 'three';
import { DOORS, DoorDef, MAP_BOXES, RAMPS } from '../shared/chaosCityData';
import {
  createCrateTexture,
  createHazardStripeTexture,
  createPlazaTileTexture,
  createStuccoTexture,
} from '../game/textures';
import {
  createCorrugatedBumpTexture,
  createCorrugatedMetalTexture,
  createRoofTileBumpTexture,
  createRoofTileTexture,
  createSidewalkTexture,
  createSignTexture,
} from './textures';

export interface DoorVisual {
  def: DoorDef;
  mesh: THREE.Group;
  openProgress: number; // 0 = closed, 1 = open
  isOpen: boolean;
}

export interface BuildingsBuildResult {
  doors: DoorVisual[];
  exhaustFan: THREE.Group;
}

function addWindowTrim(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  shutterColor = 0x334155,
  withFlowerBox = true
) {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.45,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.12,
  });
  const shutterMat = new THREE.MeshStandardMaterial({ color: shutterColor, roughness: 0.6 });
  const g = new THREE.Group();

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.36, 0.16), frameMat);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.04, 0.2), glassMat);
  // Window cross mullions
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.06, 0.22), frameMat);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.22), frameMat);
  // Bottom stone sill
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 0.26), frameMat);
  sill.position.set(0, -0.7, 0.04);

  // Side shutters
  const shutL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.28, 0.12), shutterMat);
  shutL.position.set(-0.94, 0, 0.02);
  const shutR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.28, 0.12), shutterMat);
  shutR.position.set(0.94, 0, 0.02);

  g.add(frame, pane, mullionV, mullionH, sill, shutL, shutR);

  if (withFlowerBox) {
    const pot = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.22, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 })
    );
    pot.position.set(0, -0.82, 0.12);
    g.add(pot);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
    const petalColors = [0xf43f5e, 0xfacc15, 0xf472b6];
    for (let i = -2; i <= 2; i++) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), leafMat);
      tuft.position.set(i * 0.25, -0.68, 0.14);
      g.add(tuft);
      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 6, 5),
        new THREE.MeshStandardMaterial({ color: petalColors[Math.abs(i) % petalColors.length], roughness: 0.5 })
      );
      bloom.position.set(i * 0.25, -0.58, 0.16);
      g.add(bloom);
    }
  }

  g.position.set(x, y, z);
  g.rotation.y = rotY;
  scene.add(g);
}

function addChimney(scene: THREE.Scene, x: number, y: number, z: number) {
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 });
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.9), brickMat);
  chim.position.set(x, y + 0.9, z);
  chim.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.18), capMat);
  cap.position.set(x, y + 1.85, z);
  scene.add(chim, cap);

  // Stylized cartoon smoke puffs floating gently above chimney
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.7,
    roughness: 1.0,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + i * 0.1, 1), smokeMat);
    puff.position.set(x + i * 0.28, y + 2.35 + i * 0.65, z - i * 0.18);
    scene.add(puff);
  }
}

function addStripedAwning(scene: THREE.Scene, x: number, y: number, z: number, w: number, rotY: number, c1: number, c2: number) {
  const g = new THREE.Group();
  const count = 6;
  const segW = w / count;
  for (let i = 0; i < count; i++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(segW, 0.14, 1.55),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? c1 : c2, roughness: 0.55 })
    );
    seg.position.set(-w * 0.5 + segW * (i + 0.5), 0, 0);
    seg.rotation.x = 0.28;
    seg.castShadow = true;
    g.add(seg);
  }
  // Metal awning support struts
  const strutMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 });
  for (const sx of [-w * 0.46, w * 0.46]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), strutMat);
    strut.rotation.x = Math.PI * 0.35;
    strut.position.set(sx, -0.25, -0.1);
    g.add(strut);
  }
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  scene.add(g);
}

function addStairHandrails(
  scene: THREE.Scene,
  startX: number,
  startZ: number,
  dir: '+z' | '-z',
  totalH: number,
  steps: number,
  width: number,
  stepRun: number,
  railColor: number
) {
  const runLen = steps * stepRun;
  const hyp = Math.hypot(runLen, totalH);
  const angle = Math.atan2(totalH, runLen);
  const mat = new THREE.MeshStandardMaterial({ color: railColor, roughness: 0.45, metalness: 0.45 });
  const signZ = dir === '+z' ? 1 : -1;
  const midZ = startZ + signZ * runLen * 0.5;
  const midY = totalH * 0.5;

  for (const side of [-1, 1]) {
    const rx = startX + side * (width * 0.5 + 0.05);
    // Sloped side handrail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, hyp), mat);
    rail.position.set(rx, midY + 0.88, midZ);
    rail.rotation.x = dir === '+z' ? -angle : angle;
    rail.castShadow = true;
    scene.add(rail);

    // Stringer base beam
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, hyp), mat);
    stringer.position.set(rx, midY - 0.05, midZ);
    stringer.rotation.x = dir === '+z' ? -angle : angle;
    scene.add(stringer);

    // 3 Vertical balusters along rail
    for (const frac of [0.1, 0.5, 0.9]) {
      const bz = startZ + signZ * runLen * frac;
      const by = totalH * frac;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 6), mat);
      post.position.set(rx, by + 0.44, bz);
      scene.add(post);
    }
  }
}

function addEdgeGuardrail(
  scene: THREE.Scene,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y: number,
  color = 0x334155
) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const midX = (x1 + x2) * 0.5;
  const midZ = (z1 + z2) * 0.5;
  const rotY = Math.atan2(x2 - x1, z2 - z1);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.55 });

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), mat);
  topRail.position.set(midX, y + 0.85, midZ);
  topRail.rotation.y = rotY;
  scene.add(topRail);

  const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, len), mat);
  midRail.position.set(midX, y + 0.45, midZ);
  midRail.rotation.y = rotY;
  scene.add(midRail);

  const postCount = Math.max(2, Math.round(len / 2.0) + 1);
  for (let i = 0; i < postCount; i++) {
    const t = i / (postCount - 1);
    const px = THREE.MathUtils.lerp(x1, x2, t);
    const pz = THREE.MathUtils.lerp(z1, z2, t);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.88, 6), mat);
    post.position.set(px, y + 0.44, pz);
    scene.add(post);
  }
}

export function buildBuildingsAndDoors(scene: THREE.Scene, maxAniso: number): BuildingsBuildResult {
  const plazaTex = createPlazaTileTexture(maxAniso);
  const crateTex = createCrateTexture(maxAniso);
  const woodDeckTex = createSidewalkTexture(maxAniso, 3, 2);
  const roofBump = createRoofTileBumpTexture(maxAniso);
  const corrugatedBump = createCorrugatedBumpTexture(maxAniso);
  const hazardTex = createHazardStripeTexture(maxAniso);

  const stuccoCache = new Map<string, THREE.MeshStandardMaterial>();
  const metalCache = new Map<string, THREE.MeshStandardMaterial>();
  const roofCache = new Map<string, THREE.MeshStandardMaterial>();

  const getStucco = (hex: string) => {
    if (!stuccoCache.has(hex)) {
      stuccoCache.set(hex, new THREE.MeshStandardMaterial({ map: createStuccoTexture(hex, maxAniso), roughness: 0.74 }));
    }
    return stuccoCache.get(hex)!;
  };
  const getMetal = (hex: string) => {
    if (!metalCache.has(hex)) {
      metalCache.set(
        hex,
        new THREE.MeshStandardMaterial({
          map: createCorrugatedMetalTexture(hex, maxAniso),
          bumpMap: corrugatedBump,
          bumpScale: 0.045,
          roughness: 0.42,
          metalness: 0.48,
        })
      );
    }
    return metalCache.get(hex)!;
  };
  const getRoofTile = (hex: string) => {
    if (!roofCache.has(hex)) {
      roofCache.set(
        hex,
        new THREE.MeshStandardMaterial({
          map: createRoofTileTexture(hex, maxAniso),
          bumpMap: roofBump,
          bumpScale: 0.055,
          roughness: 0.68,
        })
      );
    }
    return roofCache.get(hex)!;
  };

  const plazaMat = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.65 });
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.78 });
  const bridgeWoodMat = new THREE.MeshStandardMaterial({ map: woodDeckTex, color: 0xd97706, roughness: 0.75 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });

  const addPitchedRoofPeak = (x: number, y: number, z: number, w: number, h: number, d: number, colorHex: string) => {
    const geo = new THREE.ConeGeometry(Math.max(w, d) * 0.62, h, 4);
    geo.rotateY(Math.PI / 4);
    const mesh = new THREE.Mesh(geo, getRoofTile(colorHex));
    mesh.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    mesh.position.set(x, y + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Fascia eave trim ring around pitched roof base
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    trim.position.set(x, y + 0.04, z);
    scene.add(trim);
  };

  // Render all MAP_BOXES colliders with appropriate stylized architectural materials
  for (const box of MAP_BOXES) {
    if (box.kind === 'fence') continue; // Fence posts are rendered via InstancedMesh in terrain.ts
    const geo = new THREE.BoxGeometry(box.w, box.h, box.d);
    let mat: THREE.Material;
    if (box.id === 'sq-plaza-pad') {
      mat = plazaMat;
    } else if (box.id.includes('crate')) {
      mat = crateMat;
    } else if (box.id === 'park-bridge-1' || box.id === 'park-gazebo-deck') {
      mat = bridgeWoodMat;
    } else if (box.kind === 'container' || box.id.startsWith('ind-warehouse') || box.id.startsWith('mkt-bridge')) {
      mat = getMetal(box.color || '#64748B');
    } else if (box.kind === 'roof' && !box.id.includes('balcony') && !box.id.includes('slide')) {
      mat = getRoofTile(box.color || '#64748B');
    } else {
      mat = getStucco(box.color || '#94A3B8');
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(box.x, box.y + box.h * 0.5, box.z);
    mesh.receiveShadow = true;
    mesh.castShadow = box.kind !== 'ground';
    scene.add(mesh);
  }

  // Stone foundation plinths around solid buildings & side walls (flush <0.05m trim, never blocking doors)
  const solidPlinthSpecs = [
    { x: -35, z: -31, w: 11.08, d: 8.08 }, // Sky Bungalow
    { x: -45, z: 14, w: 10.08, d: 9.08 },  // Lavender Loft
    { x: -35, z: 31, w: 11.08, d: 8.08 },  // Peach Cabin
    { x: 45, z: -13, w: 10.08, d: 9.08 },  // Retro Diner
  ];
  for (const sp of solidPlinthSpecs) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 0.24, sp.d), plinthMat);
    plinth.position.set(sp.x, 0.12, sp.z);
    plinth.receiveShadow = true;
    scene.add(plinth);
  }
  // West/East side wall plinth strips for enterable buildings
  const enterableSidePlinths = [
    { cx: -29, cz: -14, w: 10, d: 9 },
    { cx: -45, cz: -14, w: 10, d: 9 },
    { cx: -29, cz: 14, w: 10, d: 9 },
    { cx: 29, cz: -13, w: 10, d: 9 },
    { cx: 29, cz: 13, w: 10, d: 9 },
    { cx: 45, cz: 13, w: 10, d: 9 },
    { cx: -12, cz: 38, w: 16, d: 12 },
  ];
  for (const ep of enterableSidePlinths) {
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, ep.d + 0.08), plinthMat);
      strip.position.set(ep.cx + side * (ep.w * 0.5 - 0.3), 0.12, ep.cz);
      strip.receiveShadow = true;
      scene.add(strip);
    }
  }

  // Render Ramps with non-slip tread ribs
  for (const r of RAMPS) {
    if (r.id === 'ramp-slide-chute') continue; // Rendered with side rails in parkInteractive.ts
    const len = r.dir === '+x' || r.dir === '-x' ? r.w : r.d;
    const width = r.dir === '+x' || r.dir === '-x' ? r.d : r.w;
    const hyp = Math.hypot(len, r.height);
    const angle = Math.atan2(r.height, len);
    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(r.dir === '+x' || r.dir === '-x' ? hyp : width, 0.28, r.dir === '+x' || r.dir === '-x' ? width : hyp),
      new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.6 })
    );
    rampMesh.position.set(r.x, r.y + r.height * 0.5 - 0.1, r.z);
    if (r.dir === '+x') rampMesh.rotation.z = angle;
    else if (r.dir === '-x') rampMesh.rotation.z = -angle;
    else if (r.dir === '+z') rampMesh.rotation.x = -angle;
    else rampMesh.rotation.x = angle;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    scene.add(rampMesh);
  }

  // === STAIRCASE HANDRAILS & BALCONY / SKYBRIDGE GUARDRAILS ===
  addStairHandrails(scene, -39.1, -18.2, '+z', 4.4, 7, 1.8, 1.15, 0x0f766e);
  addStairHandrails(scene, -35.0, 18.2, '-z', 4.4, 7, 1.8, 1.15, 0xb45309);
  addStairHandrails(scene, 23.0, -17.0, '+z', 4.6, 7, 1.8, 1.15, 0x92400e);
  addStairHandrails(scene, 23.0, 17.0, '-z', 4.6, 7, 1.8, 1.15, 0xc2410c);
  addStairHandrails(scene, -3.0, 43.2, '-z', 5.4, 8, 2.0, 1.25, 0x334155);

  // Sunny Duplex Balcony front railing (leaves ends open)
  addEdgeGuardrail(scene, -33.1, 7.28, -24.9, 7.28, 4.15, 0x78350f);
  // North & South Market Skybridge side guardrails (leaves West/East rooftop walk-on ends open)
  addEdgeGuardrail(scene, 33.9, -14.52, 40.1, -14.52, 4.85, 0x334155);
  addEdgeGuardrail(scene, 33.9, -11.48, 40.1, -11.48, 4.85, 0x334155);
  addEdgeGuardrail(scene, 33.9, 11.48, 40.1, 11.48, 4.85, 0x334155);
  addEdgeGuardrail(scene, 33.9, 14.52, 40.1, 14.52, 4.85, 0x334155);

  // === ARCHITECTURAL DETAILS: ROOFS, WINDOWS, CHIMNEYS, INTERIORS & SIGNS ===
  addPitchedRoofPeak(-29, 4.45, -14, 10.6, 2.2, 9.6, '#BE123C');
  addChimney(scene, -26, 4.6, -16);
  addPitchedRoofPeak(-35, 4.45, -31, 11.8, 2.4, 8.8, '#0369A1');
  addChimney(scene, -32, 4.7, -32);
  addPitchedRoofPeak(-45, 4.9, 14, 10.6, 2.1, 9.6, '#5B21B6');
  addPitchedRoofPeak(-35, 4.25, 31, 11.6, 2.2, 8.6, '#C2410C');
  addChimney(scene, -38, 4.4, 32);

  // Windows with Shutters & Flower Window-Boxes
  addWindowTrim(scene, -32.2, 2.2, -9.45, 0, 0x9f1239, true);
  addWindowTrim(scene, -25.8, 2.2, -9.45, 0, 0x9f1239, true);
  addWindowTrim(scene, -48.2, 2.2, -9.45, 0, 0x065f46, true);
  addWindowTrim(scene, -41.8, 2.2, -9.45, 0, 0x065f46, true);
  addWindowTrim(scene, -32.2, 2.2, 9.45, 0, 0x92400e, true);
  addWindowTrim(scene, -25.8, 2.2, 9.45, 0, 0x92400e, true);
  addWindowTrim(scene, -45, 2.2, 9.45, 0, 0x5b21b6, true);
  addWindowTrim(scene, -35, 2.2, -26.9, 0, 0x0369a1, true);
  addWindowTrim(scene, -35, 2.2, 26.9, 0, 0xc2410c, true);
  // Market Shop Front Windows
  addWindowTrim(scene, 25.8, 2.1, -8.45, 0, 0xca8a04, false);
  addWindowTrim(scene, 32.2, 2.1, -8.45, 0, 0xca8a04, false);
  addWindowTrim(scene, 45.0, 2.1, -8.45, 0, 0x9f1239, false);
  addWindowTrim(scene, 25.8, 2.1, 8.45, 0, 0xc2410c, false);
  addWindowTrim(scene, 32.2, 2.1, 8.45, 0, 0xc2410c, false);
  addWindowTrim(scene, 41.8, 2.1, 8.45, 0, 0x1e40af, false);
  addWindowTrim(scene, 48.2, 2.1, 8.45, 0, 0x1e40af, false);

  // Interior hardwood floors & simple furniture inside enterable houses/shops
  const woodFloorMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
  const arcadeFloorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.15 });
  const enterables = [
    { x: -29, z: -14, w: 9.0, d: 8.0 },
    { x: -45, z: -14, w: 9.0, d: 8.0 },
    { x: -29, z: 14, w: 9.0, d: 8.0 },
    { x: 29, z: -13, w: 9.0, d: 8.0 },
    { x: 29, z: 13, w: 9.0, d: 8.0 },
    { x: 45, z: 13, w: 9.0, d: 8.0 },
    { x: -12, z: 38, w: 14.8, d: 10.8 },
  ];
  for (const e of enterables) {
    const fl = new THREE.Mesh(
      new THREE.BoxGeometry(e.w, 0.08, e.d),
      e.x === 45 && e.z === 13 ? arcadeFloorMat : woodFloorMat
    );
    fl.position.set(e.x, 0.04, e.z);
    fl.receiveShadow = true;
    scene.add(fl);
  }

  // Interior decorative tables + warm overhead ceiling pendant lamps inside enterables
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 1.1), tableMat);
  t1.position.set(-26.5, 0.46, -14);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 1.0), tableMat);
  t2.position.set(31.5, 0.5, -13);
  scene.add(t1, t2);

  const ceilingBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.9,
  });
  for (const e of enterables) {
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    shade.position.set(e.x, e.x === -12 ? 4.8 : 3.7, e.z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), ceilingBulbMat);
    bulb.position.set(e.x, (e.x === -12 ? 4.8 : 3.7) - 0.14, e.z);
    scene.add(shade, bulb);
  }

  // Market Street Awnings & Colorful Shop Signs
  addStripedAwning(scene, 29, 3.1, -7.8, 7.6, 0, 0xfacc15, 0xf8fafc);
  addStripedAwning(scene, 45, 3.1, -7.8, 7.6, 0, 0xf43f5e, 0xf8fafc);
  addStripedAwning(scene, 29, 3.1, 7.8, 7.6, Math.PI, 0xf97316, 0xfef3c7);
  addStripedAwning(scene, 45, 3.1, 7.8, 7.6, Math.PI, 0x3b82f6, 0xe0f2fe);

  // Shop Signboards
  const signSpecs = [
    { x: 29, y: 5.5, z: -8.6, rotY: 0, title: 'BANANA SHOP', sub: '100% POTASSIUM', bg: '#FACC15', fg: '#1E293B', ac: '#B45309' },
    { x: 45, y: 5.5, z: -8.6, rotY: 0, title: 'CHAOS DINER', sub: 'OPEN 24 HOURS', bg: '#E11D48', fg: '#FFFFFF', ac: '#FDE047' },
    { x: 29, y: 5.5, z: 8.6, rotY: Math.PI, title: 'SUNNY BAKERY', sub: 'FRESH MUFFINS', bg: '#EA580C', fg: '#FFFFFF', ac: '#FEF08A' },
    { x: 45, y: 5.5, z: 8.6, rotY: Math.PI, title: 'PIXEL ARCADE', sub: 'INSERT COINS', bg: '#1D4ED8', fg: '#FFFFFF', ac: '#38BDF8' },
    { x: -12, y: 6.4, z: 32.0, rotY: 0, title: 'CHAOS LOGISTICS', sub: 'WAREHOUSE 01', bg: '#334155', fg: '#FACC15', ac: '#F97316' },
  ];
  for (const s of signSpecs) {
    const tex = createSignTexture(s.title, s.sub, s.bg, s.fg, s.ac, maxAniso);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.0, 0.28),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
    );
    sign.position.set(s.x, s.y, s.z);
    sign.rotation.y = s.rotY;
    scene.add(sign);
  }

  // Giant 3D Banana Sculpture on Banana Shop Roof!
  const bananaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.3, 0, 0),
    new THREE.Vector3(0, 0.8, 0),
    new THREE.Vector3(1.3, 0, 0),
  ]);
  const giantBanana = new THREE.Mesh(
    new THREE.TubeGeometry(bananaCurve, 12, 0.38, 10, false),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })
  );
  giantBanana.position.set(29, 5.5, -13);
  scene.add(giantBanana);

  // Rooftop AC units with louvered side grills
  const acMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.4 });
  const grillMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const acCoords = [
    [43, 4.9, -15],
    [47, 4.9, 15],
    [-16, 5.65, 41],
  ];
  for (const [ax, ay, az] of acCoords) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.4), acMat);
    ac.position.set(ax, ay + 0.45, az);
    ac.castShadow = true;
    const fanGrill = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 12), grillMat);
    fanGrill.position.set(ax, ay + 0.92, az);
    scene.add(ac, fanGrill);
  }

  // Warehouse Rooftop Spinning Exhaust Vent Fan
  const exhaustHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.05, 0.55, 14),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.55 })
  );
  exhaustHousing.position.set(-10, 5.92, 39);
  scene.add(exhaustHousing);

  const exhaustFan = new THREE.Group();
  exhaustFan.position.set(-10, 6.2, 39);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.24), bladeMat);
    b.rotation.y = (i * Math.PI) / 4;
    exhaustFan.add(b);
  }
  scene.add(exhaustFan);

  // Warehouse Hazard Loading Bay Apron on ground in front of Bay Door
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dockStrip = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.4), hazardMat);
  dockStrip.rotation.x = -Math.PI / 2;
  dockStrip.position.set(-12, 0.04, 31.1);
  scene.add(dockStrip);

  // Park Gazebo Pillars & Pitched Roof Peak
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  for (const [px, pz] of [
    [-15.1, -51.1],
    [-8.9, -51.1],
    [-15.1, -44.9],
    [-8.9, -44.9],
  ]) {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 8), pillarMat);
    pil.position.set(px, 2.0, pz);
    pil.castShadow = true;
    scene.add(pil);
  }
  addPitchedRoofPeak(-12, 4.1, -48, 7.6, 2.1, 7.6, '#047857');

  // Industrial Pipes & Silos next to Warehouse (with flanged joints & cap dome)
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.55 });
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 6.2, 16), getMetal('#475569'));
  silo.position.set(-23, 3.1, 41);
  silo.castShadow = true;
  const siloCap = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.05, 0.35, 16), getMetal('#334155'));
  siloCap.position.set(-23, 6.25, 41);
  scene.add(silo, siloCap);

  const pipeBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 7.5, 10), pipeMat);
  pipeBridge.rotation.z = Math.PI / 2;
  pipeBridge.position.set(-20.5, 4.4, 41);
  scene.add(pipeBridge);

  for (const fx of [-22.4, -20.5, -18.6]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 10), pipeMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(fx, 4.4, 41);
    scene.add(flange);
  }

  // === INTERACTIVE OPENABLE DOORS & ARCHITECTURAL DOOR JAMB FRAMES ===
  const jambMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const thresholdMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 });
  const doorVisuals: DoorVisual[] = [];

  for (const def of DOORS) {
    // Stationary door frame jambs & threshold (placed cleanly outside the def.w clear opening)
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.18, def.h + 0.14, def.d + 0.22), jambMat);
    jambL.position.set(def.x - def.w * 0.5 - 0.09, def.y + def.h * 0.5 + 0.05, def.z);
    const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.18, def.h + 0.14, def.d + 0.22), jambMat);
    jambR.position.set(def.x + def.w * 0.5 + 0.09, def.y + def.h * 0.5 + 0.05, def.z);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.38, 0.2, def.d + 0.26), jambMat);
    lintel.position.set(def.x, def.y + def.h + 0.08, def.z);
    const thresh = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.2, 0.04, def.d + 0.45), thresholdMat);
    thresh.position.set(def.x, def.y + 0.02, def.z);
    scene.add(jambL, jambR, lintel, thresh);

    // Movable door panel
    const doorGroup = new THREE.Group();
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(def.w, def.h, def.d),
      new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.45, metalness: 0.15 })
    );
    panel.position.y = def.h * 0.5;
    panel.castShadow = true;
    doorGroup.add(panel);

    // Door handle / window accent
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, def.d + 0.12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.7 })
    );
    handle.position.set(def.w * 0.35, 1.2, 0);
    doorGroup.add(handle);

    // Small glazed porthole window on residential/shop doors
    if (def.id !== 'door-ind-1') {
      const doorWin = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.65, def.d + 0.06),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.1, metalness: 0.35 })
      );
      doorWin.position.set(0, 1.85, 0);
      doorGroup.add(doorWin);
    }

    doorGroup.position.set(def.x, def.y, def.z);
    scene.add(doorGroup);
    doorVisuals.push({ def, mesh: doorGroup, openProgress: 0, isOpen: false });
  }

  return { doors: doorVisuals, exhaustFan };
}
