import * as THREE from 'three';
import { getTerrainHeightAt } from '../shared/chaosCityData';

export function buildVegetation(scene: THREE.Scene) {
  // 1. Multi-Lobe Organic Oak Trees (InstancedMesh trunks, root flares & 3-cluster canopies)
  const oakCoords: Array<[number, number, number]> = [
    [-22, -28, 1.1],
    [-22, -46, 1.2],
    [-6, -52, 1.15],
    [6, -52, 1.1],
    [23, -32, 1.0],
    [24, -46, 1.25],
    [-52, -26, 1.15],
    [-52, 26, 1.15],
    [-46, -44, 1.3],
    [46, -44, 1.2],
    [-48, 44, 1.25],
    [48, 44, 1.2],
    [35, 28, 1.05],
    [-26, 51, 1.15],
    [26, 51, 1.15],
    // Outer ring landscape trees beyond boundary
    [-68, -50, 1.4],
    [-72, 10, 1.5],
    [68, -32, 1.4],
    [70, 22, 1.45],
    [-18, -70, 1.5],
    [22, -72, 1.4],
    [-28, 70, 1.4],
    [32, 72, 1.5],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 2.8, 7);
  const rootGeo = new THREE.CylinderGeometry(0.45, 0.72, 0.55, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
  const crownGeo = new THREE.DodecahedronGeometry(1.35, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74 });

  const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCoords.length);
  const oakRoots = new THREE.InstancedMesh(rootGeo, trunkMat, oakCoords.length);
  const oakCrowns = new THREE.InstancedMesh(crownGeo, crownMat, oakCoords.length * 3);
  oakTrunks.castShadow = true;
  oakCrowns.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const canopyPalette = [0x22c55e, 0x4ade80, 0x16a34a, 0x34d399];

  oakCoords.forEach(([x, z, s], i) => {
    const y = getTerrainHeightAt(x, z);
    dummy.position.set(x, y + 1.4 * s, z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 0.25 * s, z);
    dummy.updateMatrix();
    oakRoots.setMatrixAt(i, dummy.matrix);

    // 3 overlapping foliage lobes per tree for natural silhouette
    const lobes: Array<[number, number, number, number, number, number]> = [
      [0, 3.6, 0, 1.25, 1.05, 1.25],
      [0.65, 3.1, 0.45, 0.95, 0.85, 0.95],
      [-0.6, 3.2, -0.4, 0.98, 0.88, 0.98],
    ];
    lobes.forEach(([ox, oy, oz, sx, sy, sz], lIdx) => {
      dummy.position.set(x + ox * s, y + oy * s, z + oz * s);
      dummy.rotation.set(lIdx * 0.4, i * 1.1 + lIdx, 0);
      dummy.scale.set(s * sx, s * sy, s * sz);
      dummy.updateMatrix();
      const idx = i * 3 + lIdx;
      oakCrowns.setMatrixAt(idx, dummy.matrix);
      tint.setHex(canopyPalette[(i + lIdx) % canopyPalette.length]);
      oakCrowns.setColorAt(idx, tint);
    });
  });
  oakTrunks.computeBoundingSphere();
  oakRoots.computeBoundingSphere();
  oakCrowns.computeBoundingSphere();
  scene.add(oakTrunks, oakRoots, oakCrowns);

  // 2. 3-Tier Layered Alpine Pine Trees (InstancedMesh)
  const pineCoords: Array<[number, number, number]> = [
    [-18, -54, 1.1],
    [18, -54, 1.15],
    [-55, -52, 1.3],
    [55, -52, 1.3],
    [-55, 52, 1.25],
    [55, 52, 1.25],
    [-66, -18, 1.4],
    [66, -6, 1.35],
    [66, 48, 1.4],
    [-66, 42, 1.4],
    [0, -68, 1.5],
    [0, 70, 1.45],
  ];
  const pineTrunk = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCoords.length);
  const pineCone = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.45, 2.3, 7),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
    pineCoords.length * 3
  );
  pineCone.castShadow = true;

  pineCoords.forEach(([x, z, s], i) => {
    const y = getTerrainHeightAt(x, z);
    dummy.position.set(x, y + 1.1 * s, z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineTrunk.setMatrixAt(i, dummy.matrix);

    const tiers: Array<[number, number, number]> = [
      [2.65, 1.08, 1.0],
      [3.75, 0.86, 0.9],
      [4.75, 0.62, 0.8],
    ];
    tiers.forEach(([ty, radScale, hScale], tIdx) => {
      dummy.position.set(x, y + ty * s, z);
      dummy.rotation.set(0, i * 0.7 + tIdx * 0.5, 0);
      dummy.scale.set(s * radScale, s * hScale, s * radScale);
      dummy.updateMatrix();
      const idx = i * 3 + tIdx;
      pineCone.setMatrixAt(idx, dummy.matrix);
      tint.setHex(tIdx === 0 ? 0x166534 : tIdx === 1 ? 0x15803d : 0x22c55e);
      pineCone.setColorAt(idx, tint);
    });
  });
  pineTrunk.computeBoundingSphere();
  pineCone.computeBoundingSphere();
  scene.add(pineTrunk, pineCone);

  // 3. Bushes & Hedges (InstancedMesh)
  const bushCoords: Array<[number, number]> = [
    [-12.5, -12.5],
    [12.5, -12.5],
    [-12.5, 12.5],
    [12.5, 12.5],
    [-23, -10],
    [-34, -10],
    [-39, 10],
    [-23, 10],
    [-4, -26],
    [4, -26],
    [4, -42],
    [21, -36],
    [-20, -34],
    [22, -20],
    [22, 20],
    [-40, -39],
    [-40, 39],
    [40, -39],
    [40, 39],
    [-52, -8],
    [-52, 8],
  ];
  const bushes = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.75, 1),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }),
    bushCoords.length
  );
  bushCoords.forEach(([x, z], i) => {
    const y = getTerrainHeightAt(x, z);
    dummy.position.set(x, y + 0.45, z);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(1.1 + (i % 3) * 0.2, 0.85, 1.0);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
  });
  bushes.computeBoundingSphere();
  scene.add(bushes);

  // 4. Colorful Outskirts Rocks (InstancedMesh)
  const rockCoords: Array<[number, number, number]> = [
    [-54, -46, 1.4],
    [-46, -54, 1.1],
    [52, -48, 1.3],
    [54, 46, 1.5],
    [-53, 49, 1.2],
    [18, -42, 0.8],
    [6, -28, 0.7],
    [-64, -36, 2.0],
    [65, 12, 2.2],
    [14, 65, 2.0],
  ];
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.1, 0),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, flatShading: true }),
    rockCoords.length
  );
  rockCoords.forEach(([x, z, s], i) => {
    const y = getTerrainHeightAt(x, z);
    dummy.position.set(x, y + 0.4 * s, z);
    dummy.rotation.set(i * 0.4, i * 1.3, 0);
    dummy.scale.set(s * 1.3, s * 0.8, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  });
  rocks.computeBoundingSphere();
  scene.add(rocks);

  // 5. Meadow Tall Grass Tufts & Wildflower Clusters (InstancedMesh, zero physics collision)
  const meadowSpots: Array<[number, number]> = [];
  const zones = [
    { cx: -16, cz: -40, rx: 8, rz: 10, n: 36 },
    { cx: 22, cz: -46, rx: 10, rz: 8, n: 32 },
    { cx: -48, cz: -38, rx: 10, rz: 12, n: 36 },
    { cx: 48, cz: -42, rx: 8, rz: 10, n: 28 },
    { cx: -48, cz: 38, rx: 10, rz: 12, n: 32 },
    { cx: 46, cz: 44, rx: 10, rz: 10, n: 32 },
  ];
  zones.forEach((zn, zi) => {
    for (let k = 0; k < zn.n; k++) {
      const rx = ((Math.sin(k * 12.9898 + zi * 78.233) * 43758.5453) % 1 + 1) % 1;
      const rz = ((Math.sin(k * 93.989 + zi * 19.13) * 24634.6345) % 1 + 1) % 1;
      const x = zn.cx + (rx * 2 - 1) * zn.rx;
      const z = zn.cz + (rz * 2 - 1) * zn.rz;
      if (getTerrainHeightAt(x, z) >= -0.05) {
        meadowSpots.push([x, z]);
      }
    }
  });

  const tuftGeo = new THREE.ConeGeometry(0.14, 0.42, 4);
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85 });
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, meadowSpots.length);

  const flowerCount = Math.floor(meadowSpots.length / 2);
  const flowerGeo = new THREE.DodecahedronGeometry(0.1, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [0xfef08a, 0xf472b6, 0xf8fafc, 0x38bdf8, 0xfb7185];

  meadowSpots.forEach(([x, z], i) => {
    const y = getTerrainHeightAt(x, z);
    dummy.position.set(x, y + 0.16, z);
    dummy.rotation.set(0.08 * ((i % 3) - 1), i * 1.2, 0.08 * ((i % 2) - 0.5));
    dummy.scale.set(1, 0.85 + (i % 4) * 0.15, 1);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);

    if (i < flowerCount) {
      dummy.position.set(x + 0.06, y + 0.34, z - 0.04);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(1, 0.75, 1);
      dummy.updateMatrix();
      flowers.setMatrixAt(i, dummy.matrix);
      tint.setHex(flowerPalette[i % flowerPalette.length]);
      flowers.setColorAt(i, tint);
    }
  });
  tufts.computeBoundingSphere();
  flowers.computeBoundingSphere();
  scene.add(tufts, flowers);

  // 6. Short Decorative Residential Picket Fences flush beside front cottage facades (clear of doors/walkways)
  const picketMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const picketStrips: Array<{ x1: number; x2: number; z: number }> = [
    { x1: -33.7, x2: -31.1, z: -9.15 },
    { x1: -26.9, x2: -24.3, z: -9.15 },
    { x1: -49.7, x2: -47.1, z: -9.15 },
    { x1: -42.9, x2: -40.3, z: -9.15 },
  ];
  for (const ps of picketStrips) {
    const len = ps.x2 - ps.x1;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), picketMat);
    rail.position.set((ps.x1 + ps.x2) * 0.5, 0.48, ps.z);
    scene.add(rail);
    for (let px = ps.x1 + 0.15; px <= ps.x2 - 0.1; px += 0.36) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.75, 0.08), picketMat);
      slat.position.set(px, 0.375, ps.z);
      scene.add(slat);
    }
  }
}
