import * as THREE from 'three';
import { HILLS, getTerrainHeightAt } from '../shared/chaosCityData';
import { createWaterTexture } from '../game/textures';
import { createGrassBumpTexture, createGrassTexture, createSidewalkTexture } from './textures';

export interface TerrainRefs {
  waterTex: THREE.CanvasTexture;
}

export function buildTerrain(scene: THREE.Scene, maxAniso: number): TerrainRefs {
  const grassTex = createGrassTexture(maxAniso);
  const grassBump = createGrassBumpTexture(maxAniso);
  const sideTex = createSidewalkTexture(maxAniso, 6, 6);
  const waterTex = createWaterTexture(maxAniso);

  // Continuous 240m x 240m terrain with sculpted hills, pond depression & biome vertex shading
  const geo = new THREE.PlaneGeometry(240, 240, 160, 160);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cMeadow = new THREE.Color(0xffffff);
  const cSand = new THREE.Color(0xf6dfaa);
  const cPondBed = new THREE.Color(0x64748b);
  const cHillTop = new THREE.Color(0xecfccb);
  const cMountain = new THREE.Color(0x649e82);
  const cWork = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getTerrainHeightAt(x, z);

    // Outer rolling landscape hills beyond playable boundary (±60m)
    const outX = Math.max(0, Math.abs(x) - 60);
    const outZ = Math.max(0, Math.abs(z) - 60);
    const outDist = Math.hypot(outX, outZ);
    if (outDist > 0) {
      const wave = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 3.5 + Math.sin((x + z) * 0.05) * 2.5;
      y += Math.min(18, outDist * 0.24) + Math.max(0, wave);
    }
    pos.setY(i, y);

    // Biome vertex color blending
    cWork.copy(cMeadow);

    // City Park pond shoreline sand & bed (pond bounds x: 6.5..19.5, z: -41.5..-28.5)
    const pdx = Math.max(0, Math.abs(x - 13) - 6.5);
    const pdz = Math.max(0, Math.abs(z + 35) - 6.5);
    const pondEdgeDist = Math.hypot(pdx, pdz);
    if (y < -0.15) {
      cWork.lerp(cPondBed, 0.72);
    } else if (pondEdgeDist < 2.2) {
      const sandT = 1 - pondEdgeDist / 2.2;
      cWork.lerp(cSand, sandT * 0.85);
    }

    // Gentle sunlit highlight on hilltops
    if (outDist === 0 && y > 0.25) {
      let hillNorm = 0;
      for (const h of HILLS) {
        const d = Math.hypot(x - h.x, z - h.z);
        if (d < h.radius) {
          hillNorm = Math.max(hillNorm, 1 - d / h.radius);
        }
      }
      cWork.lerp(cHillTop, hillNorm * 0.45);
    }

    // Cooler deeper pine shade on distant outskirts hills
    if (outDist > 0) {
      const mT = Math.min(1, outDist / 28);
      cWork.lerp(cMountain, mT * 0.72);
    }

    colors[i * 3] = cWork.r;
    colors[i * 3 + 1] = cWork.g;
    colors[i * 3 + 2] = cWork.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: grassTex,
      bumpMap: grassBump,
      bumpScale: 0.04,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // District Paved Ground Pads (offset >= 0.025 on Y to prevent Z-fighting)
  const indConcrete = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 34),
    new THREE.MeshStandardMaterial({ map: sideTex, color: 0xcbd5e1, roughness: 0.82 })
  );
  indConcrete.rotation.x = -Math.PI / 2;
  indConcrete.position.set(0, 0.025, 39);
  indConcrete.receiveShadow = true;
  scene.add(indConcrete);

  const marketPaving = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 40),
    new THREE.MeshStandardMaterial({ map: sideTex, color: 0xfef3c7, roughness: 0.76 })
  );
  marketPaving.rotation.x = -Math.PI / 2;
  marketPaving.position.set(37, 0.025, 0);
  marketPaving.receiveShadow = true;
  scene.add(marketPaving);

  // === CITY PARK POND WATER & SHORELINE DETAILS (x: 6..20, z: -42..-28) ===
  const pondWater = new THREE.Mesh(
    new THREE.PlaneGeometry(13.6, 13.6),
    new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.82,
      roughness: 0.12,
      metalness: 0.25,
    })
  );
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(13, -0.14, -35);
  scene.add(pondWater);

  // Shoreline pebble boulders (InstancedMesh, skipping bridge approaches at z = -35 ± 2.0)
  const pebbleCoords: Array<[number, number, number]> = [];
  for (let t = -6.2; t <= 6.2; t += 1.55) {
    pebbleCoords.push([13 + t, -41.9 + ((Math.abs(t) * 1.7) % 0.5), 0.7 + ((Math.abs(t) * 0.4) % 0.4)]);
    pebbleCoords.push([13 + t, -28.1 - ((Math.abs(t) * 1.3) % 0.5), 0.65 + ((Math.abs(t) * 0.5) % 0.4)]);
    if (Math.abs(t) > 2.2) {
      pebbleCoords.push([6.2 + ((Math.abs(t) * 0.7) % 0.4), -35 + t, 0.68 + ((Math.abs(t) * 0.3) % 0.35)]);
      pebbleCoords.push([19.8 - ((Math.abs(t) * 0.6) % 0.4), -35 + t, 0.72 + ((Math.abs(t) * 0.35) % 0.35)]);
    }
  }
  const pebbleGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, flatShading: true });
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCoords.length);
  const dummy = new THREE.Object3D();
  const pColor = new THREE.Color();
  pebbleCoords.forEach(([px, pz, ps], i) => {
    dummy.position.set(px, -0.05, pz);
    dummy.rotation.set(i * 0.6, i * 1.4, i * 0.3);
    dummy.scale.set(ps * 1.25, ps * 0.65, ps);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    pColor.setHex(i % 3 === 0 ? 0x94a3b8 : i % 3 === 1 ? 0x78716c : 0xcbd5e1);
    pebbles.setColorAt(i, pColor);
  });
  pebbles.computeBoundingSphere();
  scene.add(pebbles);

  // Cattail reeds along shallow pond corners
  const reedSpots: Array<[number, number]> = [
    [7.4, -40.8], [7.9, -40.2], [7.2, -39.5],
    [18.6, -40.6], [18.1, -40.0], [18.9, -39.3],
    [7.5, -29.2], [8.1, -29.7], [7.3, -30.4],
    [18.5, -29.3], [17.9, -29.9], [18.7, -30.5],
  ];
  const stalkGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.15, 5);
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  const headGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.28, 6);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const reedStalks = new THREE.InstancedMesh(stalkGeo, stalkMat, reedSpots.length);
  const reedHeads = new THREE.InstancedMesh(headGeo, headMat, reedSpots.length);
  reedSpots.forEach(([rx, rz], i) => {
    const tilt = ((i % 3) - 1) * 0.08;
    dummy.position.set(rx, 0.18, rz);
    dummy.rotation.set(tilt, i * 0.9, -tilt);
    dummy.scale.set(1, 0.9 + (i % 3) * 0.12, 1);
    dummy.updateMatrix();
    reedStalks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(rx - tilt * 0.35, 0.62, rz + tilt * 0.35);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    reedHeads.setMatrixAt(i, dummy.matrix);
  });
  reedStalks.computeBoundingSphere();
  reedHeads.computeBoundingSphere();
  scene.add(reedStalks, reedHeads);

  // Floating Lily Pads & Lotus Flowers on pond surface
  const lilyCoords: Array<[number, number, number, boolean]> = [
    [8.6, -38.8, 0.45, true],
    [9.4, -39.5, 0.35, false],
    [17.4, -38.4, 0.48, true],
    [16.6, -39.2, 0.32, false],
    [8.8, -31.2, 0.42, true],
    [9.6, -30.4, 0.34, false],
    [17.2, -31.0, 0.46, false],
    [16.3, -30.2, 0.38, true],
  ];
  const padGeo = new THREE.CylinderGeometry(1, 1, 0.03, 12, 1, false, 0.25, Math.PI * 1.85);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
  const pads = new THREE.InstancedMesh(padGeo, padMat, lilyCoords.length);
  const flowerCount = lilyCoords.filter((l) => l[3]).length;
  const lotusGeo = new THREE.ConeGeometry(0.16, 0.18, 6);
  lotusGeo.rotateX(Math.PI);
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
  const lotuses = new THREE.InstancedMesh(lotusGeo, lotusMat, flowerCount);
  let fIdx = 0;
  lilyCoords.forEach(([lx, lz, lr, hasFlower], i) => {
    dummy.position.set(lx, -0.125, lz);
    dummy.rotation.set(0, i * 1.7, 0);
    dummy.scale.set(lr, 1, lr);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
    if (hasFlower) {
      dummy.position.set(lx, -0.04, lz);
      dummy.rotation.set(0, i * 0.8, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lotuses.setMatrixAt(fIdx++, dummy.matrix);
    }
  });
  pads.computeBoundingSphere();
  lotuses.computeBoundingSphere();
  scene.add(pads, lotuses);

  // Wooden Side Handrails on Park Pond Bridge (park-bridge-1: x 5.75..20.25, z -36.5..-33.5)
  const bridgeRailMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const bridgePostGeo = new THREE.BoxGeometry(0.16, 0.85, 0.16);
  const bridgeRailGeo = new THREE.BoxGeometry(14.3, 0.11, 0.14);
  for (const rz of [-36.38, -33.62]) {
    const topRail = new THREE.Mesh(bridgeRailGeo, bridgeRailMat);
    topRail.position.set(13, 0.92, rz);
    topRail.castShadow = true;
    scene.add(topRail);
    for (const px of [6.2, 9.6, 13.0, 16.4, 19.8]) {
      const post = new THREE.Mesh(bridgePostGeo, bridgeRailMat);
      post.position.set(px, 0.52, rz);
      post.castShadow = true;
      scene.add(post);
    }
  }

  // Boundary Fences around playable perimeter (±58.6m) using InstancedMesh + spherical post caps
  const postGeo = new THREE.BoxGeometry(0.28, 1.4, 0.28);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const railGeo = new THREE.BoxGeometry(4.0, 0.16, 0.12);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
  const capGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 });

  const postPositions: Array<{ x: number; z: number; rotY: number }> = [];
  for (let t = -56; t <= 56; t += 4) {
    postPositions.push({ x: t, z: -58.6, rotY: 0 });
    postPositions.push({ x: t, z: 58.6, rotY: 0 });
    postPositions.push({ x: -58.6, z: t, rotY: Math.PI / 2 });
    postPositions.push({ x: 58.6, z: t, rotY: Math.PI / 2 });
  }

  const posts = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  const rails = new THREE.InstancedMesh(railGeo, railMat, postPositions.length);
  const caps = new THREE.InstancedMesh(capGeo, capMat, postPositions.length);

  postPositions.forEach((p, idx) => {
    const gy = getTerrainHeightAt(p.x, p.z);
    dummy.position.set(p.x, gy + 0.7, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, gy + 1.05, p.z);
    dummy.updateMatrix();
    rails.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, gy + 1.46, p.z);
    dummy.updateMatrix();
    caps.setMatrixAt(idx, dummy.matrix);
  });
  posts.computeBoundingSphere();
  rails.computeBoundingSphere();
  caps.computeBoundingSphere();
  scene.add(posts, rails, caps);

  return { waterTex };
}
