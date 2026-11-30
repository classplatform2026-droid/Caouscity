import * as THREE from 'three';
import {
  createAsphaltBumpTexture,
  createCrosswalkTexture,
  createRoadTexture,
  createSidewalkTexture,
} from './textures';

export function buildRoadNetwork(scene: THREE.Scene, maxAniso: number) {
  const roadNS = createRoadTexture(maxAniso, 1, 9);
  const roadEW = createRoadTexture(maxAniso, 1, 9);
  const roadRing = createRoadTexture(maxAniso, 1, 6);
  const bumpNS = createAsphaltBumpTexture(maxAniso, 1, 9);
  const bumpRing = createAsphaltBumpTexture(maxAniso, 1, 6);
  const sidewalkTex = createSidewalkTexture(maxAniso, 2, 10);
  const crosswalkTex = createCrosswalkTexture(maxAniso);

  const makeRoadMat = (tex: THREE.CanvasTexture, bump: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.05,
    });

  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.8 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
  const crosswalkMat = new THREE.MeshStandardMaterial({
    map: crosswalkTex,
    roughness: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 4 Cardinal Avenues (width 6m)
  const northAve = new THREE.Mesh(new THREE.PlaneGeometry(6, 36), makeRoadMat(roadNS, bumpNS));
  northAve.rotation.x = -Math.PI / 2;
  northAve.position.set(0, 0.04, -38);
  northAve.receiveShadow = true;
  scene.add(northAve);

  const southAve = new THREE.Mesh(new THREE.PlaneGeometry(6, 36), makeRoadMat(roadNS, bumpNS));
  southAve.rotation.x = -Math.PI / 2;
  southAve.position.set(0, 0.04, 38);
  southAve.receiveShadow = true;
  scene.add(southAve);

  const westAve = new THREE.Mesh(new THREE.PlaneGeometry(6, 36), makeRoadMat(roadEW, bumpNS));
  westAve.rotation.x = -Math.PI / 2;
  westAve.rotation.z = Math.PI / 2;
  westAve.position.set(-38, 0.04, 0);
  westAve.receiveShadow = true;
  scene.add(westAve);

  const eastAve = new THREE.Mesh(new THREE.PlaneGeometry(6, 36), makeRoadMat(roadEW, bumpNS));
  eastAve.rotation.x = -Math.PI / 2;
  eastAve.rotation.z = Math.PI / 2;
  eastAve.position.set(38, 0.04, 0);
  eastAve.receiveShadow = true;
  scene.add(eastAve);

  // Ring Road around Central Town Square
  const ringSegments = [
    { x: 0, z: -17, w: 6, d: 40, rotZ: Math.PI / 2 },
    { x: 0, z: 17, w: 6, d: 40, rotZ: Math.PI / 2 },
    { x: -17, z: 0, w: 6, d: 28, rotZ: 0 },
    { x: 17, z: 0, w: 6, d: 28, rotZ: 0 },
  ];
  for (const r of ringSegments) {
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), makeRoadMat(roadRing, bumpRing));
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = r.rotZ;
    seg.position.set(r.x, 0.045, r.z);
    seg.receiveShadow = true;
    scene.add(seg);
  }

  // Sidewalks bordering main avenues + raised concrete curbs
  const sidewalks = [
    { x: -4.2, z: -38, w: 2.2, d: 34, curbX: -3.15, curbZ: -38, cw: 0.16, cd: 34 },
    { x: 4.2, z: -38, w: 2.2, d: 34, curbX: 3.15, curbZ: -38, cw: 0.16, cd: 34 },
    { x: -4.2, z: 38, w: 2.2, d: 34, curbX: -3.15, curbZ: 38, cw: 0.16, cd: 34 },
    { x: 4.2, z: 38, w: 2.2, d: 34, curbX: 3.15, curbZ: 38, cw: 0.16, cd: 34 },
    { x: -38, z: -4.2, w: 34, d: 2.2, curbX: -38, curbZ: -3.15, cw: 34, cd: 0.16 },
    { x: -38, z: 4.2, w: 34, d: 2.2, curbX: -38, curbZ: 3.15, cw: 34, cd: 0.16 },
    { x: 38, z: -4.2, w: 34, d: 2.2, curbX: 38, curbZ: -3.15, cw: 34, cd: 0.16 },
    { x: 38, z: 4.2, w: 34, d: 2.2, curbX: 38, curbZ: 3.15, cw: 34, cd: 0.16 },
  ];
  for (const sw of sidewalks) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sw.w, 0.07, sw.d), sidewalkMat);
    mesh.position.set(sw.x, 0.035, sw.z);
    mesh.receiveShadow = true;
    scene.add(mesh);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(sw.cw, 0.1, sw.cd), curbMat);
    curb.position.set(sw.curbX, 0.05, sw.curbZ);
    curb.receiveShadow = true;
    scene.add(curb);
  }

  // Pedestrian Zebra Crosswalks & White Stop Lines at all 4 Town Square entrances
  const crosswalks = [
    { x: 0, z: -17, rotZ: 0, sx: 0, sz: -20.4, sw: 5.4, sd: 0.42 },
    { x: 0, z: 17, rotZ: 0, sx: 0, sz: 20.4, sw: 5.4, sd: 0.42 },
    { x: -17, z: 0, rotZ: Math.PI / 2, sx: -20.4, sz: 0, sw: 0.42, sd: 5.4 },
    { x: 17, z: 0, rotZ: Math.PI / 2, sx: 20.4, sz: 0, sw: 0.42, sd: 5.4 },
  ];
  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const cw of crosswalks) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.4), crosswalkMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = cw.rotZ;
    mesh.position.set(cw.x, 0.055, cw.z);
    scene.add(mesh);

    const stopBar = new THREE.Mesh(new THREE.PlaneGeometry(cw.sw, cw.sd), paintMat);
    stopBar.rotation.x = -Math.PI / 2;
    stopBar.position.set(cw.sx, 0.056, cw.sz);
    scene.add(stopBar);
  }

  // City Park curved/branching gravel walking paths with stone edging
  const parkPaths = [
    { x: -11, z: -32, w: 16, d: 2.4 },
    { x: 6, z: -35, w: 12, d: 2.4 },
    { x: -12, z: -43, w: 2.4, d: 12 },
  ];
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 });
  const borderMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  for (const pp of parkPaths) {
    const border = new THREE.Mesh(new THREE.BoxGeometry(pp.w + 0.24, 0.035, pp.d + 0.24), borderMat);
    border.position.set(pp.x, 0.018, pp.z);
    border.receiveShadow = true;
    scene.add(border);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(pp.w, 0.05, pp.d), gravelMat);
    mesh.position.set(pp.x, 0.025, pp.z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // Drainage Grates & Round Cast-Iron Manhole Covers along roads
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
  const grateCoords = [
    [-2.4, -24],
    [2.4, 24],
    [-26, 2.4],
    [26, -2.4],
  ];
  for (const [gx, gz] of grateCoords) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.6), ironMat);
    g.position.set(gx, 0.05, gz);
    scene.add(g);
  }

  const manholeGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.025, 14);
  for (const [mx, mz] of [
    [1.1, -30],
    [-1.1, 30],
    [-31, -1.1],
    [31, 1.1],
    [0, -17],
    [0, 17],
  ]) {
    const mh = new THREE.Mesh(manholeGeo, ironMat);
    mh.position.set(mx, 0.052, mz);
    scene.add(mh);
  }

  // Stone-bordered Flower Planter Rings around the 4 Plaza corner streetlamps (±12.5, ±12.5)
  const planterStoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
  const planterSoilMat = new THREE.MeshStandardMaterial({ color: 0x573b26, roughness: 0.95 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.6 });
  const flowerAltMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });

  for (const [px, pz] of [
    [-12.5, -12.5],
    [12.5, -12.5],
    [-12.5, 12.5],
    [12.5, 12.5],
  ]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.94, 0.22, 10), planterStoneMat);
    ring.position.set(px, 0.23, pz);
    ring.receiveShadow = true;
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.24, 10), planterSoilMat);
    soil.position.set(px, 0.235, pz);
    scene.add(ring, soil);

    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const fl = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.14, 0),
        k % 2 === 0 ? flowerMat : flowerAltMat
      );
      fl.position.set(px + Math.cos(a) * 0.52, 0.42, pz + Math.sin(a) * 0.52);
      scene.add(fl);
    }
  }
}
