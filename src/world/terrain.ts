import * as THREE from 'three';
import { HILLS, getTerrainHeightAt } from '../shared/chaosCityData';
import { getPondBedHeightAt, getPondWaveHeightAt, POND_SURFACE_Y } from '../shared/waterPhysics';
import { getCircuitTerrainBlend } from '../shared/kartTrackData';
import { getRapidsTerrainBlend } from '../shared/rapidsData';
import { createWaterTexture } from '../game/textures';
import { createWaterNormalTexture, createSidewalkTexture, createGrassTexture, createGrassBumpTexture } from './textures';
import { BatchCollector, RenderCache } from './renderCache';

export interface TerrainRefs {
  waterTex: THREE.CanvasTexture;
  waterNormalTex: THREE.CanvasTexture;
  updatePondWater: (elapsedSec: number) => void;
  addPondRipple: (x: number, z: number, strength: number, elapsedSec: number) => void;
}

export function buildTerrain(scene: THREE.Scene, maxAniso: number, cache?: RenderCache): TerrainRefs {
  const structTarget: THREE.Object3D = cache ? cache.zones.cityStructures : scene;
  const detailTarget: THREE.Group = cache ? cache.zones.cityDetails : (scene as unknown as THREE.Group);
  const grassTex = createGrassTexture(maxAniso);
  grassTex.repeat.set(68, 68);
  const grassBump = createGrassBumpTexture(maxAniso);
  grassBump.repeat.set(68, 68);
  const sideTex = createSidewalkTexture(maxAniso, 6, 6);
  const waterTex = createWaterTexture(maxAniso);
  const waterNormalTex = createWaterNormalTexture(maxAniso);

  // Continuous 980m x 980m terrain centered at (165, 0) covering Chaos City + entire 2.25km Mega Circuit
  const geo = new THREE.PlaneGeometry(980, 980, 245, 245);
  geo.rotateX(-Math.PI / 2);
  geo.translate(165, 0, 0);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cMeadow = new THREE.Color(0xffffff);
  const cSand = new THREE.Color(0xdccaa2);
  const cGravel = new THREE.Color(0x9ca3af);
  const cPondBed = new THREE.Color(0x475569);
  const cHillTop = new THREE.Color(0xd9e8b8);
  const cRockCliff = new THREE.Color(0x6b7280);
  const cMountain = new THREE.Color(0x52755f);
  const cWork = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getTerrainHeightAt(x, z);

    const insideCity = Math.abs(x) <= 55 && Math.abs(z) <= 59;
    const circuitBlend = insideCity ? null : getCircuitTerrainBlend(x, z);
    const rapidsBlend = insideCity ? null : getRapidsTerrainBlend(x, z);

    if (!insideCity) {
      const outEdge = Math.max(0, x - 430, -255 - x, Math.abs(z) - 310);
      const wave = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 3.8 + Math.sin((x + z) * 0.028) * 2.6;
      const tunnelRidgeDx = Math.abs(x - 386);
      const tunnelRidgeDz = Math.max(0, Math.abs(z - 15) - 74);
      const tunnelHillDist = Math.hypot(tunnelRidgeDx, tunnelRidgeDz);
      const tunnelHillBoost = tunnelHillDist < 42 ? Math.pow(1 - tunnelHillDist / 42, 2) * 14.5 : 0;
      const envY = Math.max(-0.2, wave) + Math.min(28, outEdge * 0.28) + tunnelHillBoost;

      if (circuitBlend && circuitBlend.nearTrack) {
        if (circuitBlend.nearBridge) {
          y = Math.min(0, circuitBlend.safeClearY);
        } else if (circuitBlend.dist <= 14.2) {
          y = circuitBlend.safeClearY;
        } else {
          const tRaw = (circuitBlend.dist - 14.2) / (34.0 - 14.2);
          const smoothT = tRaw * tRaw * (3 - 2 * tRaw);
          const blended = THREE.MathUtils.lerp(circuitBlend.safeClearY, envY, smoothT);
          const maxSlopeY = circuitBlend.safeClearY + (circuitBlend.dist - 14.2) * 0.55;
          y = circuitBlend.dist < 21 ? Math.min(blended, maxSlopeY) : blended;
        }
      } else if (rapidsBlend && rapidsBlend.nearRapids) {
        if (rapidsBlend.inPlaza) {
          y = rapidsBlend.safeClearY;
        } else if (rapidsBlend.dist <= 9.2) {
          y = rapidsBlend.safeClearY;
        } else {
          const tRaw = Math.min(1, (rapidsBlend.dist - 9.2) / (24.0 - 9.2));
          const smoothT = tRaw * tRaw * (3 - 2 * tRaw);
          // Canyon embankments gently rise along sides of rapids while dipping cleanly beneath channel
          const canyonRimY = Math.max(envY, rapidsBlend.safeClearY + 3.2);
          y = THREE.MathUtils.lerp(rapidsBlend.safeClearY, canyonRimY, smoothT);
        }
      } else {
        y = envY;
      }
    } else if (x >= 5.5 && x <= 20.5 && z >= -42.5 && z <= -27.5) {
      // Slightly recess coarse 4m terrain grid beneath the high-res 32x32 sculpted pond basin mesh
      y -= 0.22;
    }
    pos.setY(i, y);

    // Realistic biome vertex color blending
    cWork.copy(cMeadow);

    // City Park pond shoreline sand & bed (pond bounds x: 6.5..19.5, z: -41.5..-28.5)
    const pdx = Math.max(0, Math.abs(x - 13) - 6.5);
    const pdz = Math.max(0, Math.abs(z + 35) - 6.5);
    const pondEdgeDist = Math.hypot(pdx, pdz);
    if (y < -0.15) {
      cWork.lerp(cPondBed, 0.78);
    } else if (pondEdgeDist < 2.2) {
      const sandT = 1 - pondEdgeDist / 2.2;
      cWork.lerp(cSand, sandT * 0.85);
    }

    if (insideCity && y > 0.25) {
      let hillNorm = 0;
      for (const h of HILLS) {
        const d = Math.hypot(x - h.x, z - h.z);
        if (d < h.radius) {
          hillNorm = Math.max(hillNorm, 1 - d / h.radius);
        }
      }
      cWork.lerp(cHillTop, hillNorm * 0.38);
    }

    // Circuit gravel runoff shoulders (realistic pebble border beside track kerbs)
    if (circuitBlend && circuitBlend.nearTrack && !circuitBlend.nearBridge && circuitBlend.dist > 8.5 && circuitBlend.dist < 16.5) {
      const gravT = 1 - Math.abs(circuitBlend.dist - 12.2) / 4.2;
      cWork.lerp(cGravel, Math.max(0, gravT) * 0.62);
    }

    if (rapidsBlend && rapidsBlend.nearRapids && !rapidsBlend.inPlaza) {
      if (rapidsBlend.dist <= 9.5) {
        cWork.lerp(cPondBed, 0.72);
      } else if (rapidsBlend.dist <= 16.5) {
        cWork.lerp(cRockCliff, 0.48);
      }
    }

    if (!insideCity && y > 3.5) {
      const mT = Math.min(1, (y - 3.5) / 14);
      cWork.lerp(cMountain, mT * 0.62);
      if (y > 9.5) {
        cWork.lerp(cRockCliff, Math.min(0.75, (y - 9.5) / 11));
      }
    }

    colors[i * 3] = cWork.r;
    colors[i * 3 + 1] = cWork.g;
    colors[i * 3 + 2] = cWork.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    bumpMap: grassBump,
    bumpScale: 0.055,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  cache?.registerBumpMat(groundMat, 0.055);
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true;
  structTarget.add(ground);

  // District Paved Ground Pads (offset >= 0.025 on Y to prevent Z-fighting)
  const indConcrete = new THREE.Mesh(
    cache ? cache.planeGeo(54, 34) : new THREE.PlaneGeometry(54, 34),
    new THREE.MeshStandardMaterial({ map: sideTex, color: 0x94a3b8, roughness: 0.86 })
  );
  indConcrete.rotation.x = -Math.PI / 2;
  indConcrete.position.set(0, 0.025, 39);
  indConcrete.receiveShadow = true;
  structTarget.add(indConcrete);

  const marketPaving = new THREE.Mesh(
    cache ? cache.planeGeo(34, 40) : new THREE.PlaneGeometry(34, 40),
    new THREE.MeshStandardMaterial({ map: sideTex, color: 0xe2d6be, roughness: 0.8 })
  );
  marketPaving.rotation.x = -Math.PI / 2;
  marketPaving.position.set(37, 0.025, 0);
  marketPaving.receiveShadow = true;
  structTarget.add(marketPaving);

  // === CITY PARK POND: SCULPTED CAUSTIC BED, PBR WAVE WATER, BRIDGE PILINGS & SHORELINE ===
  const pondTimeUniform = { value: 0 };
  const pondRipples = [
    new THREE.Vector4(0, 0, -99, 0),
    new THREE.Vector4(0, 0, -99, 0),
    new THREE.Vector4(0, 0, -99, 0),
    new THREE.Vector4(0, 0, -99, 0),
  ];
  let pondRippleCursor = 0;

  // High-res 32x32 sculpted sandy/pebble pond basin matching getPondBedHeightAt()
  const pondBedGeo = new THREE.PlaneGeometry(15.4, 15.4, 32, 32);
  pondBedGeo.rotateX(-Math.PI / 2);
  pondBedGeo.translate(13, 0, -35);
  const bedPos = pondBedGeo.attributes.position;
  const bedColors = new Float32Array(bedPos.count * 3);
  const cBedShore = new THREE.Color(0xdcc38e);
  const cBedSlope = new THREE.Color(0x52736d);
  const cBedDeep = new THREE.Color(0x164a5e);
  const cBedWork = new THREE.Color();

  for (let i = 0; i < bedPos.count; i++) {
    const bx = bedPos.getX(i);
    const bz = bedPos.getZ(i);
    const dx = Math.abs(bx - 13);
    const dz = Math.abs(bz + 35);
    const outDist = Math.max(0, dx - 6.5, dz - 6.5);
    let by: number;
    if (outDist > 0) {
      // Gently tuck outer apron under surrounding grass terrain to avoid seam gaps
      by = -0.02 - outDist * 0.14;
      cBedWork.copy(cBedShore).lerp(cMeadow, 0.25);
    } else {
      by = getPondBedHeightAt(bx, bz);
      const depthNorm = THREE.MathUtils.clamp((-by - 0.14) / 1.42, 0, 1);
      if (depthNorm < 0.4) {
        cBedWork.copy(cBedShore).lerp(cBedSlope, depthNorm / 0.4);
      } else {
        cBedWork.copy(cBedSlope).lerp(cBedDeep, (depthNorm - 0.4) / 0.6);
      }
    }
    bedPos.setY(i, by);
    bedColors[i * 3] = cBedWork.r;
    bedColors[i * 3 + 1] = cBedWork.g;
    bedColors[i * 3 + 2] = cBedWork.b;
  }
  pondBedGeo.setAttribute('color', new THREE.BufferAttribute(bedColors, 3));
  pondBedGeo.computeVertexNormals();

  const pondBedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });
  pondBedMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = pondTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBedWorldPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBedWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vBedWorldPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vBedWorldPos.y < -0.09) {
          float c1 = sin(vBedWorldPos.x * 3.1 + sin(vBedWorldPos.z * 2.4 + uTime * 2.0) + uTime * 1.6);
          float c2 = cos(vBedWorldPos.z * 3.4 - sin(vBedWorldPos.x * 2.7 - uTime * 1.8) - uTime * 1.3);
          float caustic = pow(clamp(0.5 + 0.5 * c1 * c2, 0.0, 1.0), 4.0) * smoothstep(-0.08, -0.38, vBedWorldPos.y);
          diffuseColor.rgb += vec3(0.22, 0.46, 0.52) * caustic;
        }`
      );
  };
  const pondBedMesh = new THREE.Mesh(pondBedGeo, pondBedMat);
  pondBedMesh.receiveShadow = true;
  structTarget.add(pondBedMesh);

  // Subdivided PBR Pond Water Surface with wave displacement, analytical normals, depth color, foam & interactive ripples
  const pondWaterMat = new THREE.MeshPhysicalMaterial({
    map: waterTex,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.52, 0.52),
    color: 0xffffff,
    transparent: true,
    opacity: 0.86,
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.55,
    depthWrite: false,
  });
  pondWaterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = pondTimeUniform;
    shader.uniforms.uRipple0 = { value: pondRipples[0] };
    shader.uniforms.uRipple1 = { value: pondRipples[1] };
    shader.uniforms.uRipple2 = { value: pondRipples[2] };
    shader.uniforms.uRipple3 = { value: pondRipples[3] };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec4 uRipple0;
        uniform vec4 uRipple1;
        uniform vec4 uRipple2;
        uniform vec4 uRipple3;
        varying vec3 vWaterWorldPos;
        float pondRippleDisp(vec2 xz, vec4 rp, float t) {
          float age = t - rp.z;
          if (age < 0.0 || age > 1.8 || rp.w <= 0.0) return 0.0;
          float dist = length(xz - rp.xy);
          float front = 0.25 + age * 2.8;
          float env = exp(-abs(dist - front) * 3.8) * (1.0 - age / 1.8);
          return sin((dist - front) * 14.0) * 0.032 * env * rp.w;
        }`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float wxN = position.x + 13.0;
        float wzN = position.z - 35.0;
        float dhdx = 0.022 * 1.15 * cos(wxN * 1.15 + uTime * 2.1) * cos(wzN * 1.05 - uTime * 1.7)
                   + 0.014 * 1.8 * cos((wxN - wzN) * 1.8 + uTime * 2.9);
        float dhdz = -0.022 * 1.05 * sin(wxN * 1.15 + uTime * 2.1) * sin(wzN * 1.05 - uTime * 1.7)
                   - 0.014 * 1.8 * cos((wxN - wzN) * 1.8 + uTime * 2.9);
        objectNormal = normalize(vec3(-dhdx * 2.2, 1.0, -dhdz * 2.2));`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float wx = transformed.x + 13.0;
        float wz = transformed.z - 35.0;
        float w1 = 0.022 * sin(wx * 1.15 + uTime * 2.1) * cos(wz * 1.05 - uTime * 1.7);
        float w2 = 0.014 * sin((wx - wz) * 1.8 + uTime * 2.9);
        float rDisp = pondRippleDisp(vec2(wx, wz), uRipple0, uTime)
                    + pondRippleDisp(vec2(wx, wz), uRipple1, uTime)
                    + pondRippleDisp(vec2(wx, wz), uRipple2, uTime)
                    + pondRippleDisp(vec2(wx, wz), uRipple3, uTime);
        transformed.y += w1 + w2 + rDisp;
        vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec4 uRipple0;
        uniform vec4 uRipple1;
        uniform vec4 uRipple2;
        uniform vec4 uRipple3;
        varying vec3 vWaterWorldPos;
        float pondRippleRing(vec2 xz, vec4 rp, float t) {
          float age = t - rp.z;
          if (age < 0.0 || age > 1.8 || rp.w <= 0.0) return 0.0;
          float dist = length(xz - rp.xy);
          float front = 0.25 + age * 2.8;
          return exp(-abs(dist - front) * 7.2) * (1.0 - age / 1.8) * rp.w;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float margin = min(6.5 - abs(vWaterWorldPos.x - 13.0), 6.5 - abs(vWaterWorldPos.z + 35.0));
        float bedT = clamp(margin / 2.4, 0.0, 1.0);
        float bedSmooth = bedT * bedT * (3.0 - 2.0 * bedT);
        float bedY = -(0.14 + bedSmooth * 1.42);
        float depth = max(0.02, vWaterWorldPos.y - bedY);

        vec3 shallowCol = vec3(0.28, 0.84, 0.94);
        vec3 midCol = vec3(0.05, 0.56, 0.80);
        vec3 deepCol = vec3(0.02, 0.26, 0.44);
        vec3 waterTint = mix(shallowCol, midCol, smoothstep(0.08, 0.65, depth));
        waterTint = mix(waterTint, deepCol, smoothstep(0.65, 1.45, depth));

        // Subtle texture shimmer from scrolling waterTex
        float texLuma = dot(diffuseColor.rgb, vec3(0.333));
        waterTint *= 0.86 + texLuma * 0.28;

        // Shoreline & bridge-piling contact foam
        float shoreWave = 0.65 + 0.35 * sin(vWaterWorldPos.x * 3.4 + vWaterWorldPos.z * 3.1 - uTime * 3.2);
        float shoreFoam = (1.0 - smoothstep(0.03, 0.36, margin)) * shoreWave;

        float pilFoam = 0.0;
        pilFoam += 1.0 - smoothstep(0.18, 0.48, length(vWaterWorldPos.xz - vec2(8.5, -36.2)));
        pilFoam += 1.0 - smoothstep(0.18, 0.48, length(vWaterWorldPos.xz - vec2(8.5, -33.8)));
        pilFoam += 1.0 - smoothstep(0.18, 0.48, length(vWaterWorldPos.xz - vec2(17.5, -36.2)));
        pilFoam += 1.0 - smoothstep(0.18, 0.48, length(vWaterWorldPos.xz - vec2(17.5, -33.8)));
        float geyserGlow = (1.0 - smoothstep(0.3, 1.35, length(vWaterWorldPos.xz - vec2(10.0, -31.0))))
                         * (0.5 + 0.5 * sin(uTime * 5.0));

        float rMask = pondRippleRing(vWaterWorldPos.xz, uRipple0, uTime)
                    + pondRippleRing(vWaterWorldPos.xz, uRipple1, uTime)
                    + pondRippleRing(vWaterWorldPos.xz, uRipple2, uTime)
                    + pondRippleRing(vWaterWorldPos.xz, uRipple3, uTime);

        float foam = clamp(shoreFoam * 0.72 + pilFoam * 0.65 + rMask * 0.85 + geyserGlow * 0.42, 0.0, 1.0);
        diffuseColor.rgb = mix(waterTint, vec3(0.92, 0.98, 1.0), foam);
        diffuseColor.a = clamp(mix(0.42, 0.88, smoothstep(0.05, 1.1, depth)) + foam * 0.42, 0.36, 0.96);`
      );
  };
  cache?.registerNormalMat(pondWaterMat, 0.52);
  cache?.registerClearcoatMat(pondWaterMat, 1.0);

  const pondWaterGeo = new THREE.PlaneGeometry(13.2, 13.2, 34, 34);
  pondWaterGeo.rotateX(-Math.PI / 2);
  const pondWater = new THREE.Mesh(pondWaterGeo, pondWaterMat);
  pondWater.position.set(13, POND_SURFACE_Y, -35);
  structTarget.add(pondWater);

  // Wooden Support Pilings beneath Park Pond Bridge extending to the deep pond bed
  const pilingGeo = cache ? cache.cylGeo(0.16, 0.19, 1.65, 8) : new THREE.CylinderGeometry(0.16, 0.19, 1.65, 8);
  const pilingMat = cache ? cache.stdMat(0x78350f, { roughness: 0.82 }) : new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
  const pilingBatch = cache ? cache.createBatch() : new BatchCollector();
  for (const px of [8.5, 17.5]) {
    for (const pz of [-36.2, -33.8]) {
      pilingBatch.add(pilingGeo, pilingMat, px, -0.78, pz, 0, 0, 0, 1, 1, 1, { castShadow: true });
    }
  }
  const pilingObjs = pilingBatch.flushTo(structTarget as THREE.Group);
  for (const o of pilingObjs) cache?.registerDetailShadowCaster(o);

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
  detailTarget.add(pebbles);

  // Cattail reeds along shallow pond corners
  const reedSpots: Array<[number, number]> = [
    [7.4, -40.8], [7.9, -40.2], [7.2, -39.5],
    [18.6, -40.6], [18.1, -40.0], [18.9, -39.3],
    [7.5, -29.2], [8.1, -29.7], [7.3, -30.4],
    [18.5, -29.3], [17.9, -29.9], [18.7, -30.5],
  ];
  const stalkGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.35, 5);
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  const headGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.28, 6);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const reedStalks = new THREE.InstancedMesh(stalkGeo, stalkMat, reedSpots.length);
  const reedHeads = new THREE.InstancedMesh(headGeo, headMat, reedSpots.length);
  reedSpots.forEach(([rx, rz], i) => {
    const tilt = ((i % 3) - 1) * 0.08;
    const baseY = getPondBedHeightAt(rx, rz);
    dummy.position.set(rx, baseY + 0.58, rz);
    dummy.rotation.set(tilt, i * 0.9, -tilt);
    dummy.scale.set(1, 0.9 + (i % 3) * 0.12, 1);
    dummy.updateMatrix();
    reedStalks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(rx - tilt * 0.35, baseY + 1.05, rz + tilt * 0.35);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    reedHeads.setMatrixAt(i, dummy.matrix);
  });
  reedStalks.computeBoundingSphere();
  reedHeads.computeBoundingSphere();
  detailTarget.add(reedStalks, reedHeads);

  // Floating Lily Pads & Lotus Flowers on pond surface (animated gently in updatePondWater)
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
  const updateLilyPads = (tSec: number) => {
    let fi = 0;
    for (let i = 0; i < lilyCoords.length; i++) {
      const [lx, lz, lr, hasFlower] = lilyCoords[i];
      const wy = getPondWaveHeightAt(lx, lz, tSec);
      const tiltX = Math.sin(tSec * 2.2 + i) * 0.04;
      const tiltZ = Math.cos(tSec * 1.9 + i) * 0.04;
      dummy.position.set(lx, wy + 0.015, lz);
      dummy.rotation.set(tiltX, i * 1.7, tiltZ);
      dummy.scale.set(lr, 1, lr);
      dummy.updateMatrix();
      pads.setMatrixAt(i, dummy.matrix);
      if (hasFlower) {
        dummy.position.set(lx, wy + 0.095, lz);
        dummy.rotation.set(tiltX, i * 0.8, tiltZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lotuses.setMatrixAt(fi++, dummy.matrix);
      }
    }
    pads.instanceMatrix.needsUpdate = true;
    lotuses.instanceMatrix.needsUpdate = true;
  };
  updateLilyPads(0);
  pads.computeBoundingSphere();
  lotuses.computeBoundingSphere();
  detailTarget.add(pads, lotuses);

  // Wooden Side Handrails on Park Pond Bridge (batched into InstancedMeshes)
  const bridgeRailMat = cache ? cache.stdMat(0x92400e, { roughness: 0.72 }) : new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const bridgePostGeo = cache ? cache.boxGeo(0.16, 0.85, 0.16) : new THREE.BoxGeometry(0.16, 0.85, 0.16);
  const bridgeRailGeo = cache ? cache.boxGeo(14.3, 0.11, 0.14) : new THREE.BoxGeometry(14.3, 0.11, 0.14);
  const bridgeBatch = cache ? cache.createBatch() : new BatchCollector();
  for (const rz of [-36.38, -33.62]) {
    bridgeBatch.add(bridgeRailGeo, bridgeRailMat, 13, 0.92, rz, 0, 0, 0, 1, 1, 1, { castShadow: true });
    for (const px of [6.2, 9.6, 13.0, 16.4, 19.8]) {
      bridgeBatch.add(bridgePostGeo, bridgeRailMat, px, 0.52, rz, 0, 0, 0, 1, 1, 1, { castShadow: true });
    }
  }
  const bridgeObjs = bridgeBatch.flushTo(detailTarget);
  for (const o of bridgeObjs) cache?.registerDetailShadowCaster(o);

  // Boundary Fences around playable perimeter (±58.6m) using InstancedMesh + spherical post caps
  const postGeo = cache ? cache.boxGeo(0.28, 1.4, 0.28) : new THREE.BoxGeometry(0.28, 1.4, 0.28);
  const postMat = cache ? cache.stdMat(0xf8fafc, { roughness: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const railGeo = cache ? cache.boxGeo(4.0, 0.16, 0.12) : new THREE.BoxGeometry(4.0, 0.16, 0.12);
  const railMat = cache ? cache.stdMat(0xe2e8f0, { roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
  const capGeo = cache ? cache.sphereGeo(0.18, 8, 6) : new THREE.SphereGeometry(0.18, 8, 6);
  const capMat = cache ? cache.stdMat(0xcbd5e1, { roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 });

  const postPositions: Array<{ x: number; z: number; rotY: number }> = [];
  for (let t = -56; t <= 56; t += 4) {
    postPositions.push({ x: t, z: -58.6, rotY: 0 });
    postPositions.push({ x: t, z: 58.6, rotY: 0 });
    // Leave 10m open gateways at East Kart Gate & West Water Rapids Gate (z = -4.5..4.5)
    if (Math.abs(t) > 4.5) {
      postPositions.push({ x: -58.6, z: t, rotY: Math.PI / 2 });
      postPositions.push({ x: 58.6, z: t, rotY: Math.PI / 2 });
    }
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
  structTarget.add(posts, rails, caps);

  return {
    waterTex,
    waterNormalTex,
    updatePondWater(elapsedSec: number) {
      pondTimeUniform.value = elapsedSec;
      if (pads.visible) {
        updateLilyPads(elapsedSec);
      }
    },
    addPondRipple(x: number, z: number, strength: number, elapsedSec: number) {
      pondRipples[pondRippleCursor].set(x, z, elapsedSec, Math.min(1.6, Math.max(0.3, strength)));
      pondRippleCursor = (pondRippleCursor + 1) % pondRipples.length;
    },
  };
}
