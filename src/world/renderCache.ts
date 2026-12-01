import * as THREE from 'three';
import { GraphicsQuality } from '../shared/gameConfig';
import { MAP_BOXES } from '../shared/chaosCityData';

export interface WorldZoneRoots {
  cityStructures: THREE.Group;
  cityDetails: THREE.Group;
  cityInteriors: THREE.Group;
  parkGroup: THREE.Group;
  kartCircuitMain: THREE.Group;
  kartCircuitDetails: THREE.Group;
  rapidsMain: THREE.Group;
  rapidsDetails: THREE.Group;
  allZones: THREE.Group[];
}

interface BatchEntry {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  matrices: THREE.Matrix4[];
  colors?: number[];
  castShadow: boolean;
  receiveShadow: boolean;
}

const _tmpMatrix = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpColor = new THREE.Color();

export class BatchCollector {
  private buckets = new Map<string, BatchEntry>();
  private keyMap = new WeakMap<object, number>();
  private nextId = 1;

  private getObjId(obj: object): number {
    let id = this.keyMap.get(obj);
    if (!id) {
      id = this.nextId++;
      this.keyMap.set(obj, id);
    }
    return id;
  }

  public add(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    opts?: { castShadow?: boolean; receiveShadow?: boolean; color?: number }
  ) {
    const castShadow = Boolean(opts?.castShadow);
    const receiveShadow = Boolean(opts?.receiveShadow);
    const hasColor = opts?.color !== undefined;
    const key = `${this.getObjId(geo)}:${this.getObjId(mat)}:${castShadow ? 1 : 0}${receiveShadow ? 1 : 0}${hasColor ? 1 : 0}`;

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = {
        geo,
        mat,
        matrices: [],
        colors: hasColor ? [] : undefined,
        castShadow,
        receiveShadow,
      };
      this.buckets.set(key, bucket);
    }

    _tmpPos.set(x, y, z);
    _tmpEuler.set(rx, ry, rz, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(sx, sy, sz);
    _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
    bucket.matrices.push(_tmpMatrix.clone());
    if (hasColor && bucket.colors) {
      bucket.colors.push(opts!.color!);
    }
  }

  public addMatrix(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrix: THREE.Matrix4,
    opts?: { castShadow?: boolean; receiveShadow?: boolean; color?: number }
  ) {
    const castShadow = Boolean(opts?.castShadow);
    const receiveShadow = Boolean(opts?.receiveShadow);
    const hasColor = opts?.color !== undefined;
    const key = `${this.getObjId(geo)}:${this.getObjId(mat)}:${castShadow ? 1 : 0}${receiveShadow ? 1 : 0}${hasColor ? 1 : 0}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = {
        geo,
        mat,
        matrices: [],
        colors: hasColor ? [] : undefined,
        castShadow,
        receiveShadow,
      };
      this.buckets.set(key, bucket);
    }
    bucket.matrices.push(matrix.clone());
    if (hasColor && bucket.colors) {
      bucket.colors.push(opts!.color!);
    }
  }

  public flushTo(target: THREE.Group): THREE.Object3D[] {
    const created: THREE.Object3D[] = [];
    for (const bucket of this.buckets.values()) {
      const count = bucket.matrices.length;
      if (count === 0) continue;
      if (count === 1 && !bucket.colors) {
        const mesh = new THREE.Mesh(bucket.geo, bucket.mat);
        mesh.applyMatrix4(bucket.matrices[0]);
        mesh.castShadow = bucket.castShadow;
        mesh.receiveShadow = bucket.receiveShadow;
        target.add(mesh);
        created.push(mesh);
      } else {
        const inst = new THREE.InstancedMesh(bucket.geo, bucket.mat, count);
        inst.castShadow = bucket.castShadow;
        inst.receiveShadow = bucket.receiveShadow;
        for (let i = 0; i < count; i++) {
          inst.setMatrixAt(i, bucket.matrices[i]);
          if (bucket.colors) {
            _tmpColor.setHex(bucket.colors[i]);
            inst.setColorAt(i, _tmpColor);
          }
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        target.add(inst);
        created.push(inst);
      }
    }
    this.buckets.clear();
    return created;
  }
}

export interface StdMatOpts {
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  flatShading?: boolean;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
}

export interface BasicMatOpts {
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
}

export interface CullingStats {
  activeObjects: number;
  culledObjects: number;
  occludedObjects: number;
}

export interface RenderCache {
  zones: WorldZoneRoots;
  maxAniso: number;
  stdMat: (color: number, opts?: StdMatOpts) => THREE.MeshStandardMaterial;
  basicMat: (color: number, opts?: BasicMatOpts) => THREE.MeshBasicMaterial;
  boxGeo: (w: number, h: number, d: number) => THREE.BoxGeometry;
  cylGeo: (
    rt: number,
    rb: number,
    h: number,
    rSegs: number,
    hSegs?: number,
    openEnded?: boolean,
    thetaStart?: number,
    thetaLen?: number
  ) => THREE.CylinderGeometry;
  sphereGeo: (
    r: number,
    wSegs: number,
    hSegs: number,
    phiStart?: number,
    phiLen?: number,
    thetaStart?: number,
    thetaLen?: number
  ) => THREE.SphereGeometry;
  coneGeo: (r: number, h: number, rSegs: number) => THREE.ConeGeometry;
  dodecGeo: (r: number, detail?: number) => THREE.DodecahedronGeometry;
  planeGeo: (w: number, h: number) => THREE.PlaneGeometry;
  torusGeo: (r: number, tube: number, rSegs: number, tSegs: number, arc?: number) => THREE.TorusGeometry;
  registerBumpMat: (mat: THREE.MeshStandardMaterial, baseBumpScale: number) => void;
  registerNormalMat: (mat: THREE.MeshStandardMaterial, baseNormalScale: number) => void;
  registerClearcoatMat: (mat: THREE.MeshPhysicalMaterial, baseClearcoat: number) => void;
  registerDetailShadowCaster: (obj: THREE.Object3D) => void;
  registerContactShadowGroup: (g: THREE.Object3D) => void;
  registerHaloMesh: (m: THREE.Object3D) => void;
  registerDistanceDetail: (obj: THREE.Object3D, baseDist: number, cx?: number, cy?: number, cz?: number) => void;
  registerLodPair: (highObj: THREE.Object3D, lowObj: THREE.Object3D, switchDist: number, cx?: number, cy?: number, cz?: number) => void;
  isPointOccluded: (camX: number, camY: number, camZ: number, tx: number, ty: number, tz: number, targetRadius?: number) => boolean;
  updateVisibilityAndLod: (camera: THREE.PerspectiveCamera, tier: GraphicsQuality) => CullingStats;
  applyQuality: (tier: GraphicsQuality) => void;
  createBatch: () => BatchCollector;
  dispose: () => void;
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(3);
}

export function createRenderCache(scene: THREE.Scene, maxAniso: number): RenderCache {
  const mkZone = (name: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    scene.add(g);
    return g;
  };

  const zones: WorldZoneRoots = {
    cityStructures: mkZone('zone:cityStructures'),
    cityDetails: mkZone('zone:cityDetails'),
    cityInteriors: mkZone('zone:cityInteriors'),
    parkGroup: mkZone('zone:parkGroup'),
    kartCircuitMain: mkZone('zone:kartCircuitMain'),
    kartCircuitDetails: mkZone('zone:kartCircuitDetails'),
    rapidsMain: mkZone('zone:rapidsMain'),
    rapidsDetails: mkZone('zone:rapidsDetails'),
    allZones: [],
  };
  zones.allZones = [
    zones.cityStructures,
    zones.cityDetails,
    zones.cityInteriors,
    zones.parkGroup,
    zones.kartCircuitMain,
    zones.kartCircuitDetails,
    zones.rapidsMain,
    zones.rapidsDetails,
  ];

  const stdMats = new Map<string, THREE.MeshStandardMaterial>();
  const basicMats = new Map<string, THREE.MeshBasicMaterial>();
  const geos = new Map<string, THREE.BufferGeometry>();

  const bumpHandles: Array<{ mat: THREE.MeshStandardMaterial; base: number; map: THREE.Texture | null }> = [];
  const normalHandles: Array<{ mat: THREE.MeshStandardMaterial; base: number; map: THREE.Texture | null }> = [];
  const clearcoatHandles: Array<{ mat: THREE.MeshPhysicalMaterial; base: number }> = [];
  const detailShadowCasters: THREE.Object3D[] = [];
  const contactShadowGroups: THREE.Object3D[] = [];
  const haloMeshes: THREE.Object3D[] = [];

  const distanceDetails: Array<{ obj: THREE.Object3D; baseDist: number; cx: number; cy: number; cz: number; hasCenter: boolean }> = [];
  const lodPairs: Array<{ highObj: THREE.Object3D; lowObj: THREE.Object3D; switchDist: number; cx: number; cy: number; cz: number }> = [];

  // Solid building occluders computed once from MAP_BOXES (walls/buildings >= 4.2m tall and >= 5m span)
  const occluders: Array<{ minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number; cx: number; cy: number; cz: number }> = [];
  for (let i = 0; i < MAP_BOXES.length; i++) {
    const b = MAP_BOXES[i];
    if (b.h >= 4.2 && (b.w >= 4.5 || b.d >= 4.5)) {
      occluders.push({
        minX: b.x - b.w * 0.5,
        maxX: b.x + b.w * 0.5,
        minY: b.y,
        maxY: b.y + b.h,
        minZ: b.z - b.d * 0.5,
        maxZ: b.z + b.d * 0.5,
        cx: b.x,
        cy: b.y + b.h * 0.5,
        cz: b.z,
      });
    }
  }

  const _frustum = new THREE.Frustum();
  const _projScreenMat = new THREE.Matrix4();
  const _box3 = new THREE.Box3();
  const _sphere = new THREE.Sphere();
  const _zoneBounds = new Map<THREE.Object3D, THREE.Box3>();
  let zoneBoundsBuilt = false;

  const isPointOccluded = (
    camX: number,
    camY: number,
    camZ: number,
    tx: number,
    ty: number,
    tz: number,
    targetRadius = 0.8
  ): boolean => {
    const dx = tx - camX;
    const dy = ty - camY;
    const dz = tz - camZ;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq < 196) return false; // < 14m never occluded

    // Check against large building occluders via slab raycast with angular pad check
    for (let i = 0; i < occluders.length; i++) {
      const oc = occluders[i];
      // Skip if camera is inside or right next to this occluder box
      if (
        camX >= oc.minX - 0.8 && camX <= oc.maxX + 0.8 &&
        camZ >= oc.minZ - 0.8 && camZ <= oc.maxZ + 0.8 &&
        camY >= oc.minY - 0.5 && camY <= oc.maxY + 0.8
      ) {
        continue;
      }
      // Shrink occluder slightly by targetRadius so edges never false-occlude wide targets
      const pad = Math.min(1.4, targetRadius * 0.5);
      const minX = oc.minX + pad;
      const maxX = oc.maxX - pad;
      const minY = oc.minY;
      const maxY = oc.maxY - pad * 0.5;
      const minZ = oc.minZ + pad;
      const maxZ = oc.maxZ - pad;
      if (minX >= maxX || minZ >= maxZ || minY >= maxY) continue;

      let tMin = 0;
      let tMax = 0.96; // Strictly in front of target
      if (Math.abs(dx) < 1e-6) {
        if (camX < minX || camX > maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - camX) * inv;
        let t2 = (maxX - camX) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }
      if (Math.abs(dy) < 1e-6) {
        if (camY < minY || camY > maxY) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (minY - camY) * inv;
        let t2 = (maxY - camY) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }
      if (Math.abs(dz) < 1e-6) {
        if (camZ < minZ || camZ > maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - camZ) * inv;
        let t2 = (maxZ - camZ) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }
      if (tMin > 0.02 && tMin <= tMax) return true;
    }
    return false;
  };

  const stdMat = (color: number, opts?: StdMatOpts): THREE.MeshStandardMaterial => {
    const r = opts?.roughness ?? 0.5;
    const m = opts?.metalness ?? 0.0;
    const em = opts?.emissive ?? 0;
    const ei = opts?.emissiveIntensity ?? (em ? 1 : 0);
    const fs = Boolean(opts?.flatShading);
    const tr = Boolean(opts?.transparent);
    const op = opts?.opacity ?? 1;
    const side = opts?.side ?? THREE.FrontSide;
    const dw = opts?.depthWrite ?? true;
    const key = `${color}|${fmt(r)}|${fmt(m)}|${em}|${fmt(ei)}|${fs ? 1 : 0}|${tr ? 1 : 0}|${fmt(op)}|${side}|${dw ? 1 : 0}`;
    let mat = stdMats.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness: r,
        metalness: m,
        emissive: em,
        emissiveIntensity: ei,
        flatShading: fs,
        transparent: tr,
        opacity: op,
        side,
        depthWrite: dw,
      });
      stdMats.set(key, mat);
    }
    return mat;
  };

  const basicMat = (color: number, opts?: BasicMatOpts): THREE.MeshBasicMaterial => {
    const tr = Boolean(opts?.transparent);
    const op = opts?.opacity ?? 1;
    const side = opts?.side ?? THREE.FrontSide;
    const dw = opts?.depthWrite ?? true;
    const key = `b|${color}|${tr ? 1 : 0}|${fmt(op)}|${side}|${dw ? 1 : 0}`;
    let mat = basicMats.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color,
        transparent: tr,
        opacity: op,
        side,
        depthWrite: dw,
      });
      basicMats.set(key, mat);
    }
    return mat;
  };

  const boxGeo = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const key = `box|${fmt(w)}|${fmt(h)}|${fmt(d)}`;
    let g = geos.get(key) as THREE.BoxGeometry | undefined;
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      geos.set(key, g);
    }
    return g;
  };

  const cylGeo = (
    rt: number,
    rb: number,
    h: number,
    rSegs: number,
    hSegs = 1,
    openEnded = false,
    thetaStart = 0,
    thetaLen = Math.PI * 2
  ): THREE.CylinderGeometry => {
    const key = `cyl|${fmt(rt)}|${fmt(rb)}|${fmt(h)}|${rSegs}|${hSegs}|${openEnded ? 1 : 0}|${fmt(thetaStart)}|${fmt(thetaLen)}`;
    let g = geos.get(key) as THREE.CylinderGeometry | undefined;
    if (!g) {
      g = new THREE.CylinderGeometry(rt, rb, h, rSegs, hSegs, openEnded, thetaStart, thetaLen);
      geos.set(key, g);
    }
    return g;
  };

  const sphereGeo = (
    r: number,
    wSegs: number,
    hSegs: number,
    phiStart = 0,
    phiLen = Math.PI * 2,
    thetaStart = 0,
    thetaLen = Math.PI
  ): THREE.SphereGeometry => {
    const key = `sph|${fmt(r)}|${wSegs}|${hSegs}|${fmt(phiStart)}|${fmt(phiLen)}|${fmt(thetaStart)}|${fmt(thetaLen)}`;
    let g = geos.get(key) as THREE.SphereGeometry | undefined;
    if (!g) {
      g = new THREE.SphereGeometry(r, wSegs, hSegs, phiStart, phiLen, thetaStart, thetaLen);
      geos.set(key, g);
    }
    return g;
  };

  const coneGeo = (r: number, h: number, rSegs: number): THREE.ConeGeometry => {
    const key = `cone|${fmt(r)}|${fmt(h)}|${rSegs}`;
    let g = geos.get(key) as THREE.ConeGeometry | undefined;
    if (!g) {
      g = new THREE.ConeGeometry(r, h, rSegs);
      geos.set(key, g);
    }
    return g;
  };

  const dodecGeo = (r: number, detail = 0): THREE.DodecahedronGeometry => {
    const key = `dodec|${fmt(r)}|${detail}`;
    let g = geos.get(key) as THREE.DodecahedronGeometry | undefined;
    if (!g) {
      g = new THREE.DodecahedronGeometry(r, detail);
      geos.set(key, g);
    }
    return g;
  };

  const planeGeo = (w: number, h: number): THREE.PlaneGeometry => {
    const key = `plane|${fmt(w)}|${fmt(h)}`;
    let g = geos.get(key) as THREE.PlaneGeometry | undefined;
    if (!g) {
      g = new THREE.PlaneGeometry(w, h);
      geos.set(key, g);
    }
    return g;
  };

  const torusGeo = (r: number, tube: number, rSegs: number, tSegs: number, arc = Math.PI * 2): THREE.TorusGeometry => {
    const key = `torus|${fmt(r)}|${fmt(tube)}|${rSegs}|${tSegs}|${fmt(arc)}`;
    let g = geos.get(key) as THREE.TorusGeometry | undefined;
    if (!g) {
      g = new THREE.TorusGeometry(r, tube, rSegs, tSegs, arc);
      geos.set(key, g);
    }
    return g;
  };

  const applyQuality = (tier: GraphicsQuality) => {
    const isLow = tier === 'low';
    const allowDetailShadows = tier === 'high' || tier === 'ultra';

    for (const h of bumpHandles) {
      h.mat.bumpScale = isLow ? 0 : h.base;
    }
    for (const h of normalHandles) {
      h.mat.normalScale.setScalar(isLow ? 0 : h.base);
    }
    for (const h of clearcoatHandles) {
      h.mat.clearcoat = isLow ? 0 : h.base;
    }
    for (const obj of detailShadowCasters) {
      obj.castShadow = allowDetailShadows;
    }
    for (const g of contactShadowGroups) {
      g.visible = !isLow;
    }
    for (const m of haloMeshes) {
      m.visible = !isLow;
    }
  };

  const tierDistMult = (tier: GraphicsQuality) =>
    tier === 'low' ? 0.58 : tier === 'medium' ? 0.82 : tier === 'high' ? 1.05 : 1.4;

  const ensureZoneBounds = () => {
    if (zoneBoundsBuilt) return;
    zoneBoundsBuilt = true;
    for (const z of zones.allZones) {
      z.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(z);
      if (!b.isEmpty()) _zoneBounds.set(z, b);
    }
  };

  const updateVisibilityAndLod = (camera: THREE.PerspectiveCamera, tier: GraphicsQuality): CullingStats => {
    ensureZoneBounds();
    _projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMat);

    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    const mult = tierDistMult(tier);

    let activeObjects = 0;
    let culledObjects = 0;
    let occludedObjects = 0;

    // 1. Hierarchical Zone Frustum + Distance + Building Occlusion Culling
    // Interior details (Mini Shop shelves/items, Arcade cabinets/table) cull beyond range or behind walls
    const distShop = Math.hypot(cx - 29, cz + 13);
    const distArcade = Math.hypot(cx - 45, cz - 13);
    const interiorCullRange = 42 * mult;
    const nearAnyInterior = distShop < interiorCullRange || distArcade < interiorCullRange;
    if (!nearAnyInterior) {
      zones.cityInteriors.visible = false;
      culledObjects += zones.cityInteriors.children.length;
    } else {
      const shopVisible = distShop < interiorCullRange && !isPointOccluded(cx, cy, cz, 29, 1.5, -13, 3.2);
      const arcadeVisible = distArcade < interiorCullRange && !isPointOccluded(cx, cy, cz, 45, 1.5, 13, 3.8);
      zones.cityInteriors.visible = shopVisible || arcadeVisible;
      if (!zones.cityInteriors.visible) {
        occludedObjects += zones.cityInteriors.children.length;
      } else {
        activeObjects += zones.cityInteriors.children.length;
      }
    }

    // Distance + Frustum culling for major off-plaza zones (Kart Circuit, Rapids, Park, CityDetails)
    const zoneConfigs: Array<{ group: THREE.Group; maxDist: number; center: [number, number, number]; occRadius: number }> = [
      { group: zones.parkGroup, maxDist: 165 * mult, center: [-4, 1.8, -38], occRadius: 10 },
      { group: zones.kartCircuitDetails, maxDist: 480 * mult, center: [220, 4, 0], occRadius: 0 },
      { group: zones.rapidsDetails, maxDist: 260 * mult, center: [-110, 4, 0], occRadius: 12 },
    ];
    for (let i = 0; i < zoneConfigs.length; i++) {
      const zc = zoneConfigs[i];
      const zb = _zoneBounds.get(zc.group);
      if (zb) {
        if (!_frustum.intersectsBox(zb)) {
          zc.group.visible = false;
          culledObjects += zc.group.children.length;
          continue;
        }
        const d = zb.distanceToPoint(camera.position);
        if (d > zc.maxDist) {
          zc.group.visible = false;
          culledObjects += zc.group.children.length;
          continue;
        }
        if (zc.occRadius > 0 && d > 28 && isPointOccluded(cx, cy, cz, zc.center[0], zc.center[1], zc.center[2], zc.occRadius)) {
          zc.group.visible = false;
          occludedObjects += zc.group.children.length;
          continue;
        }
      }
      zc.group.visible = true;
      activeObjects += zc.group.children.length;
    }

    // Check main structure zones in frustum
    for (const mainZone of [zones.cityStructures, zones.cityDetails, zones.kartCircuitMain, zones.rapidsMain]) {
      const zb = _zoneBounds.get(mainZone);
      if (zb && !_frustum.intersectsBox(zb)) {
        mainZone.visible = false;
        culledObjects += mainZone.children.length;
      } else {
        mainZone.visible = true;
        activeObjects += mainZone.children.length;
      }
    }

    // 2. Registered Fine-Grain Distance Details (meadow tufts, wildflowers, grandstands spectators, canyon clutter)
    for (let i = 0; i < distanceDetails.length; i++) {
      const dd = distanceDetails[i];
      const limit = dd.baseDist * mult;
      let dist = 0;
      if (dd.hasCenter) {
        dist = Math.hypot(cx - dd.cx, cy - dd.cy, cz - dd.cz);
      } else {
        const bs = (dd.obj as THREE.Mesh).geometry?.boundingSphere;
        if (bs) {
          _sphere.copy(bs).applyMatrix4(dd.obj.matrixWorld);
          dist = Math.max(0, _sphere.center.distanceTo(camera.position) - _sphere.radius);
        }
      }
      const vis = dist <= limit;
      dd.obj.visible = vis;
      if (vis) activeObjects++;
      else culledObjects++;
    }

    // 3. Registered LOD Pairs (High-Poly vs Low-Poly Silhouettes)
    for (let i = 0; i < lodPairs.length; i++) {
      const lp = lodPairs[i];
      const dist = Math.hypot(cx - lp.cx, cy - lp.cy, cz - lp.cz);
      const useLow = tier === 'low' || dist > lp.switchDist * mult;
      lp.highObj.visible = !useLow;
      lp.lowObj.visible = useLow;
      activeObjects++;
    }

    return { activeObjects, culledObjects, occludedObjects };
  };

  return {
    zones,
    maxAniso,
    stdMat,
    basicMat,
    boxGeo,
    cylGeo,
    sphereGeo,
    coneGeo,
    dodecGeo,
    planeGeo,
    torusGeo,
    registerBumpMat: (mat, base) => {
      bumpHandles.push({ mat, base, map: mat.bumpMap });
    },
    registerNormalMat: (mat, base) => {
      normalHandles.push({ mat, base, map: mat.normalMap });
    },
    registerClearcoatMat: (mat, base) => {
      clearcoatHandles.push({ mat, base });
    },
    registerDetailShadowCaster: (obj) => {
      detailShadowCasters.push(obj);
    },
    registerContactShadowGroup: (g) => {
      contactShadowGroups.push(g);
    },
    registerHaloMesh: (m) => {
      haloMeshes.push(m);
    },
    registerDistanceDetail: (obj, baseDist, cx = 0, cy = 0, cz = 0) => {
      const hasCenter = cx !== 0 || cy !== 0 || cz !== 0;
      distanceDetails.push({ obj, baseDist, cx, cy, cz, hasCenter });
    },
    registerLodPair: (highObj, lowObj, switchDist, cx = 0, cy = 0, cz = 0) => {
      lodPairs.push({ highObj, lowObj, switchDist, cx, cy, cz });
    },
    isPointOccluded,
    updateVisibilityAndLod,
    applyQuality,
    createBatch: () => new BatchCollector(),
    dispose: () => {
      for (const m of stdMats.values()) m.dispose();
      for (const m of basicMats.values()) m.dispose();
      for (const g of geos.values()) g.dispose();
      stdMats.clear();
      basicMats.clear();
      geos.clear();
      void _box3;
    },
  };
}
