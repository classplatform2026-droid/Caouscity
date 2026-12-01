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
import { BatchCollector, RenderCache } from './renderCache';

import { FOUNTAIN_SURFACE_Y, POND_SURFACE_Y } from '../shared/waterPhysics';

export interface AnimatedWorldProps {
  movingPlatformMeshes: Array<{ def: (typeof MOVING_PLATFORMS)[number]; mesh: THREE.Mesh }>;
  jumpPadMeshes: THREE.Group[];
  crateMeshes: Array<{ def: (typeof WEAPON_CRATES)[number]; group: THREE.Group }>;
  bumperMeshes: THREE.Group[];
  duckMeshes: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }>;
  fountainJet: THREE.Mesh;
  updateFountainWater: (elapsedSec: number, burstActive: boolean) => void;
  roundabout: THREE.Group;
  statueTop: THREE.Group;
}

const _pObj = new THREE.Object3D();
const _cObj = new THREE.Object3D();
const _wMat = new THREE.Matrix4();

function addPart(
  batch: BatchCollector,
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  lx: number,
  ly: number,
  lz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  opts?: { castShadow?: boolean; receiveShadow?: boolean; color?: number }
) {
  _cObj.position.set(lx, ly, lz);
  _cObj.rotation.set(rx, ry, rz);
  _cObj.scale.set(1, 1, 1);
  _cObj.updateMatrix();
  _wMat.multiplyMatrices(parent.matrix, _cObj.matrix);
  batch.addMatrix(geo, mat, _wMat, opts);
}

function createCartoonCar(colorHex: number, rotY = 0, cache?: RenderCache): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.25,
    metalness: 0.15,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });
  cache?.registerClearcoatMat(bodyMat, 0.85);
  const glassMat = cache ? cache.stdMat(0x38bdf8, { roughness: 0.08, metalness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.5 });
  const tireMat = cache ? cache.stdMat(0x1e293b, { roughness: 0.88 }) : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
  const chromeMat = cache ? cache.stdMat(0xe2e8f0, { roughness: 0.22, metalness: 0.85 }) : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
  const headMat = cache ? cache.stdMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 0.7 }) : new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.7 });
  const tailMat = cache ? cache.stdMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.65 });

  const chassis = new THREE.Mesh(cache ? cache.boxGeo(3.8, 0.85, 1.95) : new THREE.BoxGeometry(3.8, 0.85, 1.95), bodyMat);
  chassis.position.y = 0.65;
  chassis.castShadow = true;
  const cabin = new THREE.Mesh(cache ? cache.boxGeo(2.1, 0.72, 1.65) : new THREE.BoxGeometry(2.1, 0.72, 1.65), bodyMat);
  cabin.position.set(-0.15, 1.38, 0);
  cabin.castShadow = true;
  const windshield = new THREE.Mesh(cache ? cache.boxGeo(2.16, 0.52, 1.48) : new THREE.BoxGeometry(2.16, 0.52, 1.48), glassMat);
  windshield.position.set(-0.15, 1.38, 0);

  const bumperGeo = cache ? cache.boxGeo(0.16, 0.22, 1.98) : new THREE.BoxGeometry(0.16, 0.22, 1.98);
  const frontBumper = new THREE.Mesh(bumperGeo, chromeMat);
  frontBumper.position.set(1.92, 0.42, 0);
  const rearBumper = new THREE.Mesh(bumperGeo, chromeMat);
  rearBumper.position.set(-1.92, 0.42, 0);

  const lightGeo = cache ? cache.boxGeo(0.08, 0.22, 0.34) : new THREE.BoxGeometry(0.08, 0.22, 0.34);
  for (const lz of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(1.9, 0.74, lz);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(-1.9, 0.74, lz);
    g.add(hl, tl);
  }

  const mirGeo = cache ? cache.boxGeo(0.16, 0.14, 0.22) : new THREE.BoxGeometry(0.16, 0.14, 0.22);
  for (const mz of [-0.94, 0.94]) {
    const mir = new THREE.Mesh(mirGeo, bodyMat);
    mir.position.set(0.6, 1.15, mz);
    g.add(mir);
  }
  const rack = new THREE.Mesh(cache ? cache.boxGeo(1.5, 0.08, 1.2) : new THREE.BoxGeometry(1.5, 0.08, 1.2), chromeMat);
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

function createGiantGnome(cache?: RenderCache): THREE.Group {
  const g = new THREE.Group();
  const coat = cache ? cache.stdMat(0x2563eb, { roughness: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 });
  const hat = cache ? cache.stdMat(0xef4444, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
  const beard = cache ? cache.stdMat(0xf8fafc, { roughness: 0.7 }) : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const skin = cache ? cache.stdMat(0xffd7b5, { roughness: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0xffd7b5, roughness: 0.65 });

  const body = new THREE.Mesh(cache ? cache.cylGeo(0.55, 0.75, 1.4, 10) : new THREE.CylinderGeometry(0.55, 0.75, 1.4, 10), coat);
  body.position.y = 0.7;
  body.castShadow = true;
  const head = new THREE.Mesh(cache ? cache.sphereGeo(0.45, 12, 10) : new THREE.SphereGeometry(0.45, 12, 10), skin);
  head.position.y = 1.65;
  const beardMesh = new THREE.Mesh(cache ? cache.coneGeo(0.42, 0.75, 8) : new THREE.ConeGeometry(0.42, 0.75, 8), beard);
  beardMesh.rotation.x = Math.PI;
  beardMesh.position.set(0, 1.25, 0.28);
  const coneHat = new THREE.Mesh(cache ? cache.coneGeo(0.52, 1.2, 10) : new THREE.ConeGeometry(0.52, 1.2, 10), hat);
  coneHat.position.y = 2.45;
  coneHat.castShadow = true;
  g.add(body, head, beardMesh, coneHat);
  return g;
}

export function buildPropsAndLandmarks(
  scene: THREE.Scene,
  maxAniso: number,
  shadowTex?: THREE.CanvasTexture,
  cache?: RenderCache
): AnimatedWorldProps {
  const structTarget: THREE.Object3D = cache ? cache.zones.cityStructures : scene;
  const detailTarget: THREE.Group = cache ? cache.zones.cityDetails : (scene as unknown as THREE.Group);
  const parkTarget: THREE.Object3D = cache ? cache.zones.parkGroup : scene;

  const detailBatch = cache ? cache.createBatch() : new BatchCollector();
  const parkBatch = cache ? cache.createBatch() : new BatchCollector();

  const contactShadowGroup = new THREE.Group();
  contactShadowGroup.name = 'contact-shadows';
  detailTarget.add(contactShadowGroup);
  cache?.registerContactShadowGroup(contactShadowGroup);

  const contactShadowMat = shadowTex
    ? new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    : null;
  const unitPlaneGeo = cache ? cache.planeGeo(1, 1) : new THREE.PlaneGeometry(1, 1);
  const addContactShadow = (x: number, y: number, z: number, sx: number, sz: number) => {
    if (!contactShadowMat) return;
    const plane = new THREE.Mesh(unitPlaneGeo, contactShadowMat);
    plane.scale.set(sx, sz, 1);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, y + 0.025, z);
    contactShadowGroup.add(plane);
  };

  const hazardTex = createHazardStripeTexture(maxAniso);

  // === 1. RIDICULOUS GOLDEN BANANA-DUCK STATUE FOUNTAIN (Central Square 0, 0) ===
  const fountainTimeUniform = { value: 0 };
  const fountainBurstUniform = { value: 0 };

  const rimStoneMat = cache ? cache.stdMat(0xcbd5e1, { roughness: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
  const rimBevel = new THREE.Mesh(
    cache ? cache.torusGeo(3.25, 0.25, 10, 32) : new THREE.TorusGeometry(3.25, 0.25, 10, 32),
    rimStoneMat
  );
  rimBevel.rotation.x = Math.PI / 2;
  rimBevel.position.set(0, 0.85, 0);
  structTarget.add(rimBevel);

  // Dark mosaic tiled fountain basin floor beneath water
  const basinFloorGeo = new THREE.CircleGeometry(3.05, 32);
  basinFloorGeo.rotateX(-Math.PI / 2);
  const basinFloorMat = new THREE.MeshStandardMaterial({ color: 0x1e4e68, roughness: 0.35, metalness: 0.12 });
  basinFloorMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = fountainTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vBasinXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBasinXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec2 vBasinXZ;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float bRad = length(vBasinXZ);
        float tileCheck = step(0.0, sin(bRad * 14.0) * sin(atan(vBasinXZ.y, vBasinXZ.x) * 18.0));
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.82, vec3(0.14, 0.45, 0.58), tileCheck * 0.35);
        float caust = pow(0.5 + 0.5 * sin(bRad * 9.0 - uTime * 4.5) * cos(atan(vBasinXZ.y, vBasinXZ.x) * 6.0 + uTime * 2.5), 3.0);
        diffuseColor.rgb += vec3(0.20, 0.44, 0.52) * caust;`
      );
  };
  const basinFloor = new THREE.Mesh(basinFloorGeo, basinFloorMat);
  basinFloor.position.set(0, 0.785, 0);
  basinFloor.receiveShadow = true;
  structTarget.add(basinFloor);

  // Animated concentric PBR fountain water surface
  const fountainWaterGeo = new THREE.RingGeometry(0.92, 3.06, 40, 10);
  fountainWaterGeo.rotateX(-Math.PI / 2);
  const fountainWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.8,
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.5,
    depthWrite: false,
  });
  cache?.registerClearcoatMat(fountainWaterMat, 1.0);
  fountainWaterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = fountainTimeUniform;
    shader.uniforms.uBurst = fountainBurstUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uBurst;\nvarying vec2 vFWPos;')
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float fR_n = max(0.001, length(position.xz));
        float fAmpN = mix(0.015, 0.042, uBurst);
        float dHdr = fAmpN * 7.5 * cos(fR_n * 7.5 - uTime * 6.5);
        objectNormal = normalize(vec3(-(position.x / fR_n) * dHdr * 1.8, 1.0, -(position.z / fR_n) * dHdr * 1.8));`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float fR = length(transformed.xz);
        float fAmp = mix(0.015, 0.042, uBurst);
        transformed.y += fAmp * sin(fR * 7.5 - uTime * 6.5);
        vFWPos = transformed.xz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uBurst;\nvarying vec2 vFWPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float rDist = length(vFWPos);
        float ang = atan(vFWPos.y, vFWPos.x);
        float ringWave = 0.5 + 0.5 * sin(rDist * 11.0 - uTime * 7.5 + sin(ang * 4.0) * 0.6);
        float pedFoam = (1.0 - smoothstep(1.05, 1.55, rDist)) * (0.6 + 0.4 * ringWave);
        float arcHit = 0.0;
        for (int k = 0; k < 4; k++) {
          float aK = float(k) * 1.570796;
          vec2 hitPt = vec2(cos(aK), sin(aK)) * 2.15;
          arcHit += 1.0 - smoothstep(0.12, 0.56, length(vFWPos - hitPt));
        }
        float rimFoam = (1.0 - smoothstep(0.0, 0.25, 3.06 - rDist)) * 0.65;
        float foam = clamp(pedFoam * 0.8 + arcHit * (0.55 + 0.35 * sin(uTime * 11.0)) + rimFoam + uBurst * 0.28 * ringWave, 0.0, 1.0);
        vec3 baseWater = mix(vec3(0.05, 0.58, 0.85), vec3(0.28, 0.84, 0.96), ringWave * 0.55);
        diffuseColor.rgb = mix(baseWater, vec3(0.94, 0.99, 1.0), foam);
        diffuseColor.a = clamp(0.62 + foam * 0.34, 0.58, 0.95);`
      );
  };
  const waterDisc = new THREE.Mesh(fountainWaterGeo, fountainWaterMat);
  waterDisc.position.set(0, FOUNTAIN_SURFACE_Y, 0);
  structTarget.add(waterDisc);

  const upperBowl = new THREE.Mesh(
    cache ? cache.cylGeo(1.55, 1.1, 0.26, 16) : new THREE.CylinderGeometry(1.55, 1.1, 0.26, 16),
    rimStoneMat
  );
  upperBowl.position.set(0, 2.75, 0);
  structTarget.add(upperBowl);

  const fountainStreamMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: fountainTimeUniform,
      uBurst: fountainBurstUniform,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBurst;
      varying vec2 vUv;
      void main() {
        float flow = sin(vUv.x * 16.0 - uTime * (10.0 + uBurst * 6.0)) * 0.5 + 0.5;
        float streak = sin(vUv.y * 18.0 + uTime * 3.0) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.32, 0.82, 0.98), vec3(0.93, 0.99, 1.0), flow * 0.65 + streak * 0.25);
        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(col, (0.58 + flow * 0.3) * endFade);
      }
    `,
  });

  // 4 Graceful parabolic water streams cascading from upper bowl to lower basin
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ca * 1.38, 2.76, sa * 1.38),
      new THREE.Vector3(ca * 2.02, 2.38, sa * 2.02),
      new THREE.Vector3(ca * 2.15, FOUNTAIN_SURFACE_Y + 0.02, sa * 2.15)
    );
    const arcGeo = new THREE.TubeGeometry(curve, 12, 0.09, 6, false);
    const arcMesh = new THREE.Mesh(arcGeo, fountainStreamMat);
    structTarget.add(arcMesh);
  }

  const fountainJet = new THREE.Mesh(
    cache ? cache.cylGeo(0.28, 0.66, 2.25, 12, 1, true) : new THREE.CylinderGeometry(0.28, 0.66, 2.25, 12, 1, true),
    fountainStreamMat
  );
  fountainJet.position.set(0, 3.62, 0);
  structTarget.add(fountainJet);

  const statueTop = new THREE.Group();
  statueTop.position.set(0, 2.9, 0);
  const goldMat = cache ? cache.stdMat(0xfacc15, { roughness: 0.22, metalness: 0.72 }) : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.72 });
  const duckBody = createRubberDuck();
  duckBody.scale.setScalar(1.65);
  duckBody.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      (obj as THREE.Mesh).material = goldMat;
    }
  });
  const bananaCrown = new THREE.Mesh(
    cache ? cache.torusGeo(0.45, 0.12, 8, 12, Math.PI) : new THREE.TorusGeometry(0.45, 0.12, 8, 12, Math.PI),
    goldMat
  );
  bananaCrown.position.set(0, 1.55, 0.35);
  statueTop.add(duckBody, bananaCrown);
  structTarget.add(statueTop);

  // Market Stalls canopies & produce crates in Central Square (batched!)
  const stallPostMat = cache ? cache.stdMat(0x78350f, { roughness: 0.75 }) : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const stallPostGeo = cache ? cache.cylGeo(0.06, 0.06, 1.35, 6) : new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6);
  const canopyBaseMat = cache ? cache.stdMat(0xffffff, { roughness: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const canopySegGeo = cache ? cache.boxGeo(3.4 / 6, 0.14, 2.45) : new THREE.BoxGeometry(3.4 / 6, 0.14, 2.45);
  const stallCrateMat = cache ? cache.stdMat(0xb45309, { roughness: 0.78 }) : new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const stallCrateGeo = cache ? cache.boxGeo(0.85, 0.28, 0.6) : new THREE.BoxGeometry(0.85, 0.28, 0.6);
  const fruitMat = cache ? cache.stdMat(0xffffff, { roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const fruitGeo = cache ? cache.sphereGeo(0.14, 8, 6) : new THREE.SphereGeometry(0.14, 8, 6);
  const produceColors = [0xfacc15, 0xef4444, 0x22c55e];

  const addStallCanopy = (x: number, z: number, c1: number, c2: number) => {
    for (const [px, pz] of [
      [-1.48, -0.98],
      [1.48, -0.98],
      [-1.48, 0.98],
      [1.48, 0.98],
    ]) {
      detailBatch.add(stallPostGeo, stallPostMat, x + px, 2.08, z + pz);
    }
    const segW = 3.4 / 6;
    for (let i = 0; i < 6; i++) {
      detailBatch.add(canopySegGeo, canopyBaseMat, x - 1.7 + segW * (i + 0.5), 2.78, z, 0, 0, 0, 1, 1, 1, {
        castShadow: true,
        color: i % 2 === 0 ? c1 : c2,
      });
    }
    detailBatch.add(stallCrateGeo, stallCrateMat, x - 0.65, 1.56, z);
    for (let i = 0; i < 4; i++) {
      detailBatch.add(
        fruitGeo,
        fruitMat,
        x - 0.85 + (i % 2) * 0.35,
        1.72,
        z - 0.14 + Math.floor(i / 2) * 0.28,
        0,
        0,
        0,
        1,
        1,
        1,
        { color: produceColors[i % produceColors.length] }
      );
    }
  };
  addStallCanopy(-9.5, -9.5, 0xf43f5e, 0xf8fafc);
  addStallCanopy(9.5, -9.5, 0x0ea5e9, 0xf8fafc);
  addStallCanopy(-9.5, 9.5, 0x10b981, 0xfef3c7);
  addStallCanopy(9.5, 9.5, 0xf59e0b, 0xfef3c7);

  // === 2. BENCHES, STREET LAMPS & FIRE HYDRANTS (batched) ===
  const benchWoodMat = cache ? cache.stdMat(0xd97706, { roughness: 0.72 }) : new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
  const benchIronMat = cache ? cache.stdMat(0x1e293b, { roughness: 0.35, metalness: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 });
  const seatGeo = cache ? cache.boxGeo(2.1, 0.14, 0.7) : new THREE.BoxGeometry(2.1, 0.14, 0.7);
  const backGeo = cache ? cache.boxGeo(2.1, 0.48, 0.12) : new THREE.BoxGeometry(2.1, 0.48, 0.12);
  const legGeo = cache ? cache.boxGeo(0.14, 0.48, 0.62) : new THREE.BoxGeometry(0.14, 0.48, 0.62);
  const armGeo = cache ? cache.boxGeo(0.12, 0.08, 0.64) : new THREE.BoxGeometry(0.12, 0.08, 0.64);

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
    _pObj.position.set(bx, by, bz);
    _pObj.rotation.set(0, rot, 0);
    _pObj.scale.set(1, 1, 1);
    _pObj.updateMatrix();
    addPart(detailBatch, _pObj, seatGeo, benchWoodMat, 0, 0.48, 0, 0, 0, 0, { castShadow: true });
    addPart(detailBatch, _pObj, backGeo, benchWoodMat, 0, 0.8, -0.28, -0.15, 0, 0, { castShadow: true });
    addPart(detailBatch, _pObj, legGeo, benchIronMat, -0.85, 0.24, 0);
    addPart(detailBatch, _pObj, legGeo, benchIronMat, 0.85, 0.24, 0);
    addPart(detailBatch, _pObj, armGeo, benchIronMat, -0.92, 0.66, 0);
    addPart(detailBatch, _pObj, armGeo, benchIronMat, 0.92, 0.66, 0);
    addContactShadow(bx, by, bz, 2.4, 1.2);
  }

  // Streetlamps (batched + registered halo instanced mesh)
  const poleMat = cache ? cache.stdMat(0x334155, { roughness: 0.35, metalness: 0.68 }) : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.68 });
  const bulbMat = cache ? cache.stdMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.95 }) : new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.95 });
  const haloMat = cache ? cache.basicMat(0xfef08a, { transparent: true, opacity: 0.22, depthWrite: false }) : new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, depthWrite: false });
  const collarGeo = cache ? cache.cylGeo(0.22, 0.28, 0.45, 8) : new THREE.CylinderGeometry(0.22, 0.28, 0.45, 8);
  const poleGeo = cache ? cache.cylGeo(0.1, 0.14, 4.2, 8) : new THREE.CylinderGeometry(0.1, 0.14, 4.2, 8);
  const armBarGeo = cache ? cache.boxGeo(0.9, 0.12, 0.12) : new THREE.BoxGeometry(0.9, 0.12, 0.12);
  const hoodGeo = cache ? cache.coneGeo(0.38, 0.22, 8) : new THREE.ConeGeometry(0.38, 0.22, 8);
  const lampBulbGeo = cache ? cache.sphereGeo(0.26, 10, 8) : new THREE.SphereGeometry(0.26, 10, 8);
  const haloGeo = cache ? cache.sphereGeo(0.46, 10, 8) : new THREE.SphereGeometry(0.46, 10, 8);
  const haloBatch = cache ? cache.createBatch() : new BatchCollector();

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
    detailBatch.add(collarGeo, poleMat, lx, 0.225, lz);
    detailBatch.add(poleGeo, poleMat, lx, 2.1, lz, 0, 0, 0, 1, 1, 1, { castShadow: true });
    detailBatch.add(armBarGeo, poleMat, lx + 0.35, 4.15, lz);
    detailBatch.add(hoodGeo, poleMat, lx + 0.75, 4.28, lz);
    detailBatch.add(lampBulbGeo, bulbMat, lx + 0.75, 4.02, lz);
    haloBatch.add(haloGeo, haloMat, lx + 0.75, 4.02, lz);
  }
  const haloObjs = haloBatch.flushTo(detailTarget);
  for (const h of haloObjs) cache?.registerHaloMesh(h);

  // Fire Hydrants (batched)
  const hydRedMat = cache ? cache.stdMat(0xdc2626, { roughness: 0.35, metalness: 0.25 }) : new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.25 });
  const hydSilverMat = cache ? cache.stdMat(0xcbd5e1, { roughness: 0.3, metalness: 0.7 }) : new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.7 });
  const hydBaseGeo = cache ? cache.cylGeo(0.2, 0.24, 0.16, 10) : new THREE.CylinderGeometry(0.2, 0.24, 0.16, 10);
  const hydBodyGeo = cache ? cache.cylGeo(0.15, 0.17, 0.56, 10) : new THREE.CylinderGeometry(0.15, 0.17, 0.56, 10);
  const hydDomeGeo = cache ? cache.sphereGeo(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5) : new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const hydNutGeo = cache ? cache.cylGeo(0.05, 0.05, 0.1, 6) : new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6);
  const hydNozGeo = cache ? cache.cylGeo(0.06, 0.06, 0.42, 8) : new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8);
  for (const [hx, hz] of [
    [-4.3, -20.5],
    [4.3, 20.5],
    [20.5, -4.3],
    [-20.5, 4.3],
  ]) {
    detailBatch.add(hydBaseGeo, hydRedMat, hx, 0.08, hz);
    detailBatch.add(hydBodyGeo, hydRedMat, hx, 0.42, hz, 0, 0, 0, 1, 1, 1, { castShadow: true });
    detailBatch.add(hydDomeGeo, hydRedMat, hx, 0.7, hz);
    detailBatch.add(hydNutGeo, hydSilverMat, hx, 0.85, hz);
    detailBatch.add(hydNozGeo, hydSilverMat, hx, 0.52, hz, 0, 0, Math.PI / 2);
  }

  // === 3. TRAFFIC LIGHTS, TRASH BINS, MAILBOXES & UTILITY POLES (batched) ===
  const tlPoleMat = cache ? cache.stdMat(0x475569, { roughness: 0.4, metalness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.6 });
  const tlPoleGeo = cache ? cache.cylGeo(0.11, 0.13, 3.6, 8) : new THREE.CylinderGeometry(0.11, 0.13, 3.6, 8);
  const tlHeadGeo = cache ? cache.boxGeo(0.55, 1.25, 0.45) : new THREE.BoxGeometry(0.55, 1.25, 0.45);
  const tlLightGeo = cache ? cache.sphereGeo(0.13, 8, 8) : new THREE.SphereGeometry(0.13, 8, 8);
  const tlColors = [0xef4444, 0xfacc15, 0x22c55e];
  const tlMats = tlColors.map((col) =>
    cache ? cache.stdMat(col, { emissive: col, emissiveIntensity: 0.9 }) : new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9 })
  );
  for (const [tx, tz, rotY] of [
    [-14.2, -14.2, 0],
    [14.2, 14.2, Math.PI],
  ]) {
    _pObj.position.set(tx, 0, tz);
    _pObj.rotation.set(0, rotY, 0);
    _pObj.scale.set(1, 1, 1);
    _pObj.updateMatrix();
    addPart(detailBatch, _pObj, tlPoleGeo, tlPoleMat, 0, 1.8, 0, 0, 0, 0, { castShadow: true });
    addPart(detailBatch, _pObj, tlHeadGeo, tlPoleMat, 0, 3.8, 0);
    for (let i = 0; i < 3; i++) {
      addPart(detailBatch, _pObj, tlLightGeo, tlMats[i], 0, 4.18 - i * 0.36, 0.24);
    }
  }

  const binGeo = cache ? cache.cylGeo(0.32, 0.28, 0.9, 10) : new THREE.CylinderGeometry(0.32, 0.28, 0.9, 10);
  const binRimGeo = new THREE.TorusGeometry(0.32, 0.04, 6, 12);
  binRimGeo.rotateX(Math.PI / 2);
  const binMat = cache ? cache.stdMat(0x059669, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.5 });
  const binRimMat = cache ? cache.stdMat(0x1e293b, { roughness: 0.4 }) : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
  const mailMat = cache ? cache.stdMat(0x2563eb, { roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  const mailBoxGeo = cache ? cache.boxGeo(0.45, 1.1, 0.45) : new THREE.BoxGeometry(0.45, 1.1, 0.45);
  const mailRoofGeo = cache ? cache.cylGeo(0.24, 0.24, 0.46, 8) : new THREE.CylinderGeometry(0.24, 0.24, 0.46, 8);

  for (const [tx, tz] of [
    [-11, -11],
    [11, 11],
    [26, -7.2],
    [-25, -8.5],
  ]) {
    detailBatch.add(binGeo, binMat, tx, 0.45, tz);
    detailBatch.add(binRimGeo, binRimMat, tx, 0.9, tz);
  }
  for (const [mx, mz] of [
    [-24, -8.5],
    [-40, -8.5],
    [-24, 8.5],
  ]) {
    detailBatch.add(mailBoxGeo, mailMat, mx, 0.55, mz);
    detailBatch.add(mailRoofGeo, mailMat, mx, 1.1, mz, 0, 0, Math.PI / 2);
  }

  // === 4. PARKED CARTOON CARS (aligned with Market Street colliders + contact shadows) ===
  const car1 = createCartoonCar(0xef4444, 0, cache);
  car1.position.set(25, 0, 3.8);
  addContactShadow(25, 0.03, 3.8, 4.6, 2.7);
  const car2 = createCartoonCar(0x10b981, Math.PI, cache);
  car2.position.set(42, 0, -3.8);
  addContactShadow(42, 0.03, -3.8, 4.6, 2.7);
  const car3 = createCartoonCar(0xfacc15, 0, cache);
  car3.position.set(50, 0, 3.8);
  addContactShadow(50, 0.03, 3.8, 4.6, 2.7);
  detailTarget.add(car1, car2, car3);

  // === 5. CITY PARK PLAYGROUND (Swings frame, Roundabout, Pond Ducks) -> parkGroup ===
  const swingFrameMat = cache ? cache.stdMat(0xef4444, { roughness: 0.4 }) : new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const swingGroup = new THREE.Group();
  swingGroup.position.set(-16, 0, -33);
  const swTop = new THREE.Mesh(cache ? cache.cylGeo(0.1, 0.1, 4.2, 8) : new THREE.CylinderGeometry(0.1, 0.1, 4.2, 8), swingFrameMat);
  swTop.rotation.z = Math.PI / 2;
  swTop.position.y = 3.0;
  swingGroup.add(swTop);
  const swLegGeo = cache ? cache.cylGeo(0.08, 0.08, 3.2, 8) : new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8);
  for (const sx of [-1.9, 1.9]) {
    for (const sz of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(swLegGeo, swingFrameMat);
      leg.position.set(sx, 1.5, sz);
      leg.rotation.x = sz > 0 ? -0.28 : 0.28;
      swingGroup.add(leg);
    }
  }
  parkTarget.add(swingGroup);

  const roundabout = new THREE.Group();
  roundabout.position.set(-7.5, 0.15, -33);
  const disc = new THREE.Mesh(
    cache ? cache.cylGeo(1.9, 1.9, 0.2, 16) : new THREE.CylinderGeometry(1.9, 1.9, 0.2, 16),
    cache ? cache.stdMat(0xfacc15, { roughness: 0.35 }) : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
  );
  roundabout.add(disc);
  const barMat = cache ? cache.stdMat(0x3b82f6, { roughness: 0.3 }) : new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3 });
  const barGeo = cache ? cache.cylGeo(0.06, 0.06, 1.1, 6) : new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(Math.cos(a) * 1.4, 0.65, Math.sin(a) * 1.4);
    roundabout.add(bar);
  }
  parkTarget.add(roundabout);

  const duckMeshes: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  for (const [dx, dz, ph] of [
    [9.5, -38, 0.4],
    [16.5, -32, 2.2],
    [15, -39, 4.1],
  ]) {
    const d = createRubberDuck();
    d.position.set(dx, POND_SURFACE_Y - 0.05, dz);
    d.rotation.y = ph;
    parkTarget.add(d);
    duckMeshes.push({ group: d, baseX: dx, baseZ: dz, phase: ph });
  }

  // === 6. FUNNY DECORATIVE DETAILS ===
  const bbTex = createSignTexture('DRINK BANANA JUICE', 'SLIPPER-FREE GUARANTEED!', '#1E293B', '#FACC15', '#38BDF8', maxAniso);
  const bbPost = new THREE.Mesh(
    cache ? cache.cylGeo(0.25, 0.3, 6.5, 8) : new THREE.CylinderGeometry(0.25, 0.3, 6.5, 8),
    cache ? cache.stdMat(0x475569) : new THREE.MeshStandardMaterial({ color: 0x475569 })
  );
  bbPost.position.set(53, 3.25, -24);
  const bbBoard = new THREE.Mesh(
    cache ? cache.boxGeo(8.5, 4.2, 0.4) : new THREE.BoxGeometry(8.5, 4.2, 0.4),
    new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.35 })
  );
  bbBoard.position.set(53, 6.2, -24);
  bbBoard.rotation.y = -Math.PI * 0.25;
  detailTarget.add(bbPost, bbBoard);

  const warnTex = createSignTexture('CAUTION', 'FLYING SLIPPERS AHEAD', '#FACC15', '#0F172A', '#EF4444', maxAniso);
  const warnPost = new THREE.Mesh(
    cache ? cache.cylGeo(0.07, 0.07, 2.4, 6) : new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6),
    cache ? cache.stdMat(0x475569) : new THREE.MeshStandardMaterial({ color: 0x475569 })
  );
  warnPost.position.set(15.5, 1.2, 5.5);
  const warnBoard = new THREE.Mesh(
    cache ? cache.boxGeo(1.8, 1.0, 0.1) : new THREE.BoxGeometry(1.8, 1.0, 0.1),
    new THREE.MeshStandardMaterial({ map: warnTex })
  );
  warnBoard.position.set(15.5, 2.3, 5.5);
  warnBoard.rotation.y = -Math.PI * 0.35;
  detailTarget.add(warnPost, warnBoard);

  const gnome = createGiantGnome(cache);
  gnome.position.set(-6.5, 0.12, 6.5);
  gnome.rotation.y = Math.PI * 0.25;
  detailTarget.add(gnome);
  addContactShadow(-6.5, 0.12, 6.5, 2.1, 2.1);

  // Giant Red Mushroom in City Park
  parkBatch.add(
    cache ? cache.cylGeo(0.35, 0.45, 1.4, 10) : new THREE.CylinderGeometry(0.35, 0.45, 1.4, 10),
    cache ? cache.stdMat(0xfef3c7) : new THREE.MeshStandardMaterial({ color: 0xfef3c7 }),
    3.5,
    0.7,
    -45
  );
  parkBatch.add(
    cache ? cache.sphereGeo(1.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5) : new THREE.SphereGeometry(1.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    cache ? cache.stdMat(0xef4444, { roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }),
    3.5,
    1.35,
    -45
  );
  const spotMat = cache ? cache.stdMat(0xffffff, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const spotGeo = cache ? cache.sphereGeo(0.18, 6, 5) : new THREE.SphereGeometry(0.18, 6, 5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parkBatch.add(spotGeo, spotMat, 3.5 + Math.cos(a) * 0.78, 1.92, -45 + Math.sin(a) * 0.78);
  }
  addContactShadow(3.5, 0, -45, 2.6, 2.6);

  const detailObjs = detailBatch.flushTo(detailTarget);
  for (const obj of detailObjs) {
    if (obj.castShadow) cache?.registerDetailShadowCaster(obj);
  }
  parkBatch.flushTo(parkTarget as THREE.Group);

  // === 7. INTERACTIVE ARENA PROPS (Moving Platforms, Jump Pads, Traps, Weapon Crates) ===
  const movingPlatformMeshes: AnimatedWorldProps['movingPlatformMeshes'] = [];
  for (const mp of MOVING_PLATFORMS) {
    const mesh = new THREE.Mesh(
      cache ? cache.boxGeo(mp.w, mp.h, mp.d) : new THREE.BoxGeometry(mp.w, mp.h, mp.d),
      cache ? cache.stdMat(typeof mp.color === 'number' ? mp.color : new THREE.Color(mp.color).getHex(), { roughness: 0.4, metalness: 0.2 }) : new THREE.MeshStandardMaterial({ color: mp.color, roughness: 0.4, metalness: 0.2 })
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(mp.baseX, mp.baseY + mp.h * 0.5, mp.baseZ);
    structTarget.add(mesh);
    movingPlatformMeshes.push({ def: mp, mesh });
  }

  const jumpPadMeshes: THREE.Group[] = [];
  for (const jp of JUMP_PADS) {
    const pad = createJumpPad(hazardTex);
    pad.position.set(jp.x, jp.y, jp.z);
    structTarget.add(pad);
    jumpPadMeshes.push(pad);
  }

  const crateMeshes: AnimatedWorldProps['crateMeshes'] = [];
  for (const wc of WEAPON_CRATES) {
    const crate = createWeaponCrate(wc.weapon);
    crate.position.set(wc.x, wc.y, wc.z);
    structTarget.add(crate);
    crateMeshes.push({ def: wc, group: crate });
  }

  const bumperMeshes: THREE.Group[] = [];
  for (const trap of TRAPS) {
    if (trap.kind === 'banana_peel') {
      const peel = createBananaPeelTrap();
      peel.position.set(trap.x, trap.y, trap.z);
      structTarget.add(peel);
    } else if (trap.kind === 'bumper') {
      const b = createBumperTotem();
      b.position.set(trap.x, trap.y, trap.z);
      structTarget.add(b);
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
    updateFountainWater(elapsedSec: number, burstActive: boolean) {
      fountainTimeUniform.value = elapsedSec;
      const target = burstActive ? 1 : 0;
      fountainBurstUniform.value += (target - fountainBurstUniform.value) * 0.14;
    },
    roundabout,
    statueTop,
  };
}
