import * as THREE from 'three';
import {
  KART_BARRIER_HALF_WIDTH,
  KART_TRACK_HALF_WIDTH,
  TRACK_SAMPLES,
  TRACK_SAMPLE_COUNT,
  TRACK_TOTAL_LENGTH,
  KartTrackSample,
} from '../shared/kartTrackData';
import {
  KART_COLLAPSING_PANELS,
  KART_CRUSHERS,
  KART_FALLING_ROCKS,
  KART_FIRE_GRATES,
  KART_JUMP_RAMPS,
  KART_LASER_GATES,
  KART_MOVING_BRIDGES,
  KART_MOVING_PLATFORMS,
  KART_MOVING_PLATFORM_CHASM,
  KART_PENDULUMS,
  KART_ROLLING_BARRELS,
  KART_ROTATORS,
  KART_WARNING_SIGNS,
  KART_WATER_SLICKS,
  KartObstaclesSnapshot,
  TRACK_GAP_SAMPLE_RANGES,
  evalCrusherBayAt,
  evalFallingRockAt,
  evalFireGrateAt,
  evalLaserGateAt,
  evalMovingBridgeAt,
  evalMovingPlatformAt,
  evalPendulumAt,
  evalRollingBarrelAt,
  evalRotatorAt,
} from '../shared/kartObstacles';
import type { RenderCache } from './renderCache';

export interface KartObstacles3DHandle {
  update: (simTimeSec: number, snapshot: KartObstaclesSnapshot | undefined, skipAmbient?: boolean) => void;
}

function getSampleAtS(s: number): KartTrackSample {
  const w = s >= 0 && s < 1 ? s : ((s % 1) + 1) % 1;
  return TRACK_SAMPLES[Math.floor(w * TRACK_SAMPLE_COUNT + 1e-9) % TRACK_SAMPLE_COUNT];
}

function createHazardStripeTexture(c1: string, c2: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = c2;
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i - 112, 128);
    ctx.lineTo(i - 128, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRampChevronTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 18, 256);
  ctx.fillRect(238, 0, 18, 256);
  for (let i = 0; i < 4; i++) {
    const y = 26 + i * 58;
    ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#fb923c';
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.lineTo(206, y + 36);
    ctx.lineTo(176, y + 36);
    ctx.lineTo(128, y + 14);
    ctx.lineTo(80, y + 36);
    ctx.lineTo(50, y + 36);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWaterSlickTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 128);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
  grad.addColorStop(0.6, 'rgba(14, 165, 233, 0.72)');
  grad.addColorStop(1, 'rgba(2, 132, 199, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(40 + ((i * 53) % 170), 36 + ((i * 79) % 180), 32, 16, 0.2 * i, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWarningSignTexture(title: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = fg;
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStripOverSamples(
  startS: number,
  endS: number,
  latMin: number,
  latMax: number,
  yOffsetAtU: (u: number) => number,
  steps = 8,
  uvRepeatV = 1
): THREE.BufferGeometry {
  const positions = new Float32Array((steps + 1) * 2 * 3);
  const uvs = new Float32Array((steps + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const s = startS + (endS - startS) * u;
    const smp = getSampleAtS(s);
    const yOff = yOffsetAtU(u);

    const lx = smp.x + smp.rx * latMin + smp.ux * yOff;
    const ly = smp.y + smp.ry * latMin + smp.uy * yOff;
    const lz = smp.z + smp.rz * latMin + smp.uz * yOff;

    const rx = smp.x + smp.rx * latMax + smp.ux * yOff;
    const ry = smp.y + smp.ry * latMax + smp.uy * yOff;
    const rz = smp.z + smp.rz * latMax + smp.uz * yOff;

    const pv = i * 6;
    positions[pv] = lx;
    positions[pv + 1] = ly;
    positions[pv + 2] = lz;
    positions[pv + 3] = rx;
    positions[pv + 4] = ry;
    positions[pv + 5] = rz;

    const uv = i * 4;
    uvs[uv] = 0;
    uvs[uv + 1] = u * uvRepeatV;
    uvs[uv + 2] = 1;
    uvs[uv + 3] = u * uvRepeatV;

    if (i < steps) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _pendEval = { pivotX: 0, pivotY: 0, pivotZ: 0, headX: 0, headY: 0, headZ: 0, angle: 0, omegaCurr: 0 };
const _barrelEval = { x: 0, y: 0, z: 0, lat: 0, latVel: 0, rollAngle: 0 };
const _rockEval = { phase: 'idle' as const, x: 0, y: 0, z: 0, scale: 0, warningIntensity: 0, groundDistY: 0 };
const _platEval = { x: 0, y: 0, z: 0, lat: 0, latVel: 0 };

export function buildKartObstacles3D(
  mainTarget: THREE.Object3D,
  detailTarget: THREE.Object3D,
  maxAniso: number,
  cache?: RenderCache
): KartObstacles3DHandle {
  const hazardTex = createHazardStripeTexture('#facc15', '#0f172a', maxAniso);
  const redHazardTex = createHazardStripeTexture('#ef4444', '#f8fafc', maxAniso);
  const rampTex = createRampChevronTexture(maxAniso);
  const waterSlickTex = createWaterSlickTexture(maxAniso);

  // Shared PBR Materials
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
  const steelLightMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.78 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.5, metalness: 0.15 });
  const redHazardMat = new THREE.MeshStandardMaterial({ map: redHazardTex, roughness: 0.5, metalness: 0.15 });
  const catwalkMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.45, side: THREE.DoubleSide });
  const rescueNetMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.52, side: THREE.DoubleSide });
  const pitWallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, side: THREE.DoubleSide });

  // -----------------------------------------------------------------------
  // 0. Warning Signs + Pit Rescue Nets under ALL physical gaps
  // -----------------------------------------------------------------------
  const signPostGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.6, 6);
  const signBoardGeo = new THREE.BoxGeometry(0.24, 1.45, 5.4);
  for (const ws of KART_WARNING_SIGNS) {
    const smp = getSampleAtS(ws.s);
    const g = new THREE.Group();
    const lat = ws.side * (KART_BARRIER_HALF_WIDTH + 1.05);
    g.position.set(smp.x + smp.rx * lat, smp.y + smp.ry * lat, smp.z + smp.rz * lat);
    g.rotation.y = smp.yaw + (ws.side === 1 ? -0.35 : 0.35);
    const post = new THREE.Mesh(signPostGeo, steelDarkMat);
    post.position.y = 1.8;
    const board = new THREE.Mesh(
      signBoardGeo,
      new THREE.MeshStandardMaterial({
        map: createWarningSignTexture(ws.title, ws.bg, ws.fg),
        roughness: 0.38,
      })
    );
    board.position.y = 3.2;
    g.add(post, board);
    detailTarget.add(g);
  }

  for (const [startIdx, endIdx] of TRACK_GAP_SAMPLE_RANGES) {
    const netGeo = buildStripOverSamples(
      startIdx / TRACK_SAMPLE_COUNT,
      endIdx / TRACK_SAMPLE_COUNT,
      -KART_TRACK_HALF_WIDTH,
      KART_TRACK_HALF_WIDTH,
      () => -3.3,
      6,
      2
    );
    const netMesh = new THREE.Mesh(netGeo, rescueNetMat);
    mainTarget.add(netMesh);
  }

  // -----------------------------------------------------------------------
  // 1. Swinging Pendulums
  // -----------------------------------------------------------------------
  const pendulumRefs: Array<{
    def: (typeof KART_PENDULUMS)[number];
    smp: KartTrackSample;
    armPivot: THREE.Group;
  }> = [];
  const pColGeo = new THREE.BoxGeometry(0.85, 10.2, 0.85);
  const pBeamGeo = new THREE.BoxGeometry(KART_BARRIER_HALF_WIDTH * 2 + 2.2, 1.0, 1.0);
  const pRodGeo = new THREE.CylinderGeometry(0.16, 0.22, 1, 8);
  const pBallGeo = new THREE.SphereGeometry(1.55, 14, 10);
  const pSpikeGeo = new THREE.ConeGeometry(0.28, 0.65, 6);

  for (const pd of KART_PENDULUMS) {
    const smp = getSampleAtS(pd.s);
    const root = new THREE.Group();
    root.position.set(smp.x, smp.y, smp.z);
    root.rotation.order = 'YXZ';
    root.rotation.y = smp.yaw;
    root.rotation.z = -smp.bankRad;

    const colL = new THREE.Mesh(pColGeo, steelDarkMat);
    colL.position.set(-KART_BARRIER_HALF_WIDTH - 0.5, 5.1, 0);
    const colR = new THREE.Mesh(pColGeo, steelDarkMat);
    colR.position.set(KART_BARRIER_HALF_WIDTH + 0.5, 5.1, 0);
    const topBeam = new THREE.Mesh(pBeamGeo, hazardMat);
    topBeam.position.set(0, pd.pivotHeight + 0.5, 0);
    root.add(colL, colR, topBeam);

    const armPivot = new THREE.Group();
    armPivot.position.set(0, pd.pivotHeight, 0);
    const rod = new THREE.Mesh(pRodGeo, steelLightMat);
    rod.scale.y = pd.armLength;
    rod.position.y = -pd.armLength * 0.5;
    const headGroup = new THREE.Group();
    headGroup.position.y = -pd.armLength;
    const ball = new THREE.Mesh(pBallGeo, hazardMat);
    ball.castShadow = true;
    headGroup.add(ball);
    for (let sp = 0; sp < 6; sp++) {
      const ang = (sp / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(pSpikeGeo, steelLightMat);
      spike.position.set(Math.cos(ang) * 1.55, 0, Math.sin(ang) * 1.55);
      spike.rotation.z = -Math.PI / 2;
      spike.rotation.y = -ang;
      headGroup.add(spike);
    }
    armPivot.add(rod, headGroup);
    root.add(armPivot);
    mainTarget.add(root);

    pendulumRefs.push({ def: pd, smp, armPivot });
  }

  // -----------------------------------------------------------------------
  // 2. Rotating Barriers
  // -----------------------------------------------------------------------
  const rotatorRefs: Array<{
    def: (typeof KART_ROTATORS)[number];
    armGroup: THREE.Group;
    beaconMat: THREE.MeshBasicMaterial;
  }> = [];
  const rotBaseGeo = new THREE.CylinderGeometry(0.95, 1.15, 1.35, 12);
  const rotCapGeo = new THREE.CylinderGeometry(0.55, 0.75, 0.35, 10);

  for (const rot of KART_ROTATORS) {
    const smp = getSampleAtS(rot.s);
    const root = new THREE.Group();
    root.position.set(smp.x + smp.rx * rot.lat, smp.y + smp.ry * rot.lat, smp.z + smp.rz * rot.lat);
    root.rotation.order = 'YXZ';
    root.rotation.y = smp.yaw;
    root.rotation.z = -smp.bankRad;

    const hub = new THREE.Mesh(rotBaseGeo, steelDarkMat);
    hub.position.y = 0.68;
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), beaconMat);
    beacon.position.y = 1.65;
    root.add(hub, beacon);

    const armGroup = new THREE.Group();
    armGroup.position.y = 0.72;
    const barGeo = new THREE.BoxGeometry(rot.armHalfLen * 2, 0.62, rot.armHalfThick * 2);
    const bar = new THREE.Mesh(barGeo, redHazardMat);
    bar.castShadow = true;
    const capL = new THREE.Mesh(rotCapGeo, steelLightMat);
    capL.rotation.z = Math.PI / 2;
    capL.position.x = -rot.armHalfLen;
    const capR = new THREE.Mesh(rotCapGeo, steelLightMat);
    capR.rotation.z = Math.PI / 2;
    capR.position.x = rot.armHalfLen;
    armGroup.add(bar, capL, capR);
    root.add(armGroup);

    mainTarget.add(root);
    rotatorRefs.push({ def: rot, armGroup, beaconMat });
  }

  // -----------------------------------------------------------------------
  // 3. Jump Ramps & Physical Gaps + Safe Emergency Catwalks
  // -----------------------------------------------------------------------
  const rampMat = new THREE.MeshStandardMaterial({ map: rampTex, roughness: 0.55, side: THREE.DoubleSide });
  for (const jr of KART_JUMP_RAMPS) {
    const rampTopGeo = buildStripOverSamples(
      jr.sStart,
      jr.sLip,
      jr.rampLatMin,
      jr.rampLatMax,
      (u) => jr.rampHeight * Math.pow(u, 1.35) + 0.04,
      10,
      1
    );
    const rampMesh = new THREE.Mesh(rampTopGeo, rampMat);
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    mainTarget.add(rampMesh);

    // Side emergency steel bypass catwalk along the entire ramp + chasm
    const catGeo = buildStripOverSamples(
      jr.sStart,
      jr.sGapEnd,
      jr.catwalkLatMin,
      jr.catwalkLatMax,
      () => 0.05,
      10,
      4
    );
    const catMesh = new THREE.Mesh(catGeo, catwalkMat);
    catMesh.receiveShadow = true;
    mainTarget.add(catMesh);

    // Lip glowing chevron crossbar
    const lipSmp = getSampleAtS(jr.sLip);
    const lipCenterLat = (jr.rampLatMin + jr.rampLatMax) * 0.5;
    const lipBar = new THREE.Mesh(
      new THREE.BoxGeometry(jr.rampLatMax - jr.rampLatMin, 0.25, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    lipBar.position.set(
      lipSmp.x + lipSmp.rx * lipCenterLat + lipSmp.ux * jr.rampHeight,
      lipSmp.y + lipSmp.ry * lipCenterLat + lipSmp.uy * jr.rampHeight,
      lipSmp.z + lipSmp.rz * lipCenterLat + lipSmp.uz * jr.rampHeight
    );
    lipBar.rotation.y = lipSmp.yaw;
    mainTarget.add(lipBar);
  }

  // -----------------------------------------------------------------------
  // 4. Moving Bridges (Tilting Drawbridge & Vertical Lift Bridge)
  // -----------------------------------------------------------------------
  const movingBridgeRefs: Array<{
    def: (typeof KART_MOVING_BRIDGES)[number];
    pivot: THREE.Group;
    signalMat: THREE.MeshBasicMaterial;
  }> = [];

  for (const mb of KART_MOVING_BRIDGES) {
    const startSmp = getSampleAtS(mb.sStart);
    const lenM = (mb.sEnd - mb.sStart) * TRACK_TOTAL_LENGTH;
    const widthM = mb.bridgeLatMax - mb.bridgeLatMin;
    const centerLat = (mb.bridgeLatMin + mb.bridgeLatMax) * 0.5;

    // Safe narrow steel catwalk beside bridge
    const catGeo = buildStripOverSamples(mb.sStart, mb.sEnd, mb.catwalkLatMin, mb.catwalkLatMax, () => 0.05, 8, 3);
    mainTarget.add(new THREE.Mesh(catGeo, catwalkMat));

    const root = new THREE.Group();
    root.position.set(startSmp.x + startSmp.rx * centerLat, startSmp.y + startSmp.ry * centerLat, startSmp.z + startSmp.rz * centerLat);
    root.rotation.order = 'YXZ';
    root.rotation.y = startSmp.yaw;
    root.rotation.z = -startSmp.bankRad;

    const pivot = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(widthM, 0.52, lenM), catwalkMat);
    deck.position.set(0, -0.22, -lenM * 0.5);
    deck.castShadow = true;
    deck.receiveShadow = true;
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.66, lenM), hazardMat);
    trimL.position.set(-widthM * 0.5 + 0.25, 0.08, -lenM * 0.5);
    const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.66, lenM), hazardMat);
    trimR.position.set(widthM * 0.5 - 0.25, 0.08, -lenM * 0.5);
    pivot.add(deck, trimL, trimR);
    root.add(pivot);

    const signalMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    if (mb.kind === 'lift') {
      // 4 guide towers for vertical lift bridge
      const towerGeo = new THREE.BoxGeometry(0.75, 7.2, 0.75);
      for (const tx of [-widthM * 0.5 - 0.1, widthM * 0.5 + 0.1]) {
        for (const tz of [-0.6, -lenM + 0.6]) {
          const tMesh = new THREE.Mesh(towerGeo, steelDarkMat);
          tMesh.position.set(tx, 3.6, tz);
          root.add(tMesh);
        }
      }
      const sigOrb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), signalMat);
      sigOrb.position.set(-widthM * 0.5 - 0.1, 7.4, -0.6);
      root.add(sigOrb);
    } else {
      const sigOrb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), signalMat);
      sigOrb.position.set(-widthM * 0.5 - 0.4, 3.2, -0.5);
      const sigPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.0, 6), steelDarkMat);
      sigPole.position.set(-widthM * 0.5 - 0.4, 1.5, -0.5);
      root.add(sigOrb, sigPole);
    }

    mainTarget.add(root);
    movingBridgeRefs.push({ def: mb, pivot, signalMat });
  }

  // -----------------------------------------------------------------------
  // 5. Rolling Barrels
  // -----------------------------------------------------------------------
  const barrelRefs: Array<{
    def: (typeof KART_ROLLING_BARRELS)[number];
    smp: KartTrackSample;
    group: THREE.Group;
  }> = [];
  const barrelBodyGeo = new THREE.CylinderGeometry(0.95, 0.95, 2.9, 14);
  barrelBodyGeo.rotateX(Math.PI / 2);
  const barrelRimGeo = new THREE.TorusGeometry(0.96, 0.08, 6, 14);

  for (const rb of KART_ROLLING_BARRELS) {
    const smp = getSampleAtS(rb.s);
    const group = new THREE.Group();
    const drum = new THREE.Mesh(barrelBodyGeo, redHazardMat);
    drum.castShadow = true;
    const rimF = new THREE.Mesh(barrelRimGeo, steelDarkMat);
    rimF.position.z = 1.35;
    const rimB = new THREE.Mesh(barrelRimGeo, steelDarkMat);
    rimB.position.z = -1.35;
    group.add(drum, rimF, rimB);
    group.rotation.order = 'YXZ';
    group.rotation.y = smp.yaw;
    mainTarget.add(group);
    barrelRefs.push({ def: rb, smp, group });
  }

  // -----------------------------------------------------------------------
  // 6. Slippery Water Zones
  // -----------------------------------------------------------------------
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: waterSlickTex,
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  cache?.registerClearcoatMat(waterMat, 1.0);
  for (const ws of KART_WATER_SLICKS) {
    const slickGeo = buildStripOverSamples(
      ws.sCenter - ws.halfS,
      ws.sCenter + ws.halfS,
      ws.latMin,
      ws.latMax,
      () => 0.072,
      8,
      2
    );
    const slickMesh = new THREE.Mesh(slickGeo, waterMat);
    mainTarget.add(slickMesh);
  }

  // -----------------------------------------------------------------------
  // 7. Falling Rocks
  // -----------------------------------------------------------------------
  const rockRefs: Array<{
    def: (typeof KART_FALLING_ROCKS)[number];
    smp: KartTrackSample;
    rockMesh: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    ringMesh: THREE.Mesh;
  }> = [];
  const rockGeo = new THREE.DodecahedronGeometry(1.65, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9, flatShading: true });
  const targetRingGeo = new THREE.RingGeometry(1.4, 2.05, 22);
  targetRingGeo.rotateX(-Math.PI / 2);

  for (const fr of KART_FALLING_ROCKS) {
    const smp = getSampleAtS(fr.s);
    const rockMesh = new THREE.Mesh(rockGeo, rockMat);
    rockMesh.castShadow = true;
    mainTarget.add(rockMesh);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const ringMesh = new THREE.Mesh(targetRingGeo, ringMat);
    ringMesh.position.set(smp.x + smp.rx * fr.lat, smp.y + smp.ry * fr.lat + 0.08, smp.z + smp.rz * fr.lat);
    ringMesh.rotation.order = 'YXZ';
    ringMesh.rotation.y = smp.yaw;
    ringMesh.rotation.z = -smp.bankRad;
    mainTarget.add(ringMesh);

    rockRefs.push({ def: fr, smp, rockMesh, ringMat, ringMesh });
  }

  // -----------------------------------------------------------------------
  // 8. Collapsing Roads
  // -----------------------------------------------------------------------
  const collapsingRefs: Array<{
    id: string;
    basePos: THREE.Vector3;
    group: THREE.Group;
    stripMat: THREE.MeshBasicMaterial;
  }> = [];

  for (const cp of KART_COLLAPSING_PANELS) {
    const midS = (cp.sStart + cp.sEnd) * 0.5;
    const smp = getSampleAtS(midS);
    const lenM = (cp.sEnd - cp.sStart) * TRACK_TOTAL_LENGTH;
    const widthM = cp.latMax - cp.latMin;
    const centerLat = (cp.latMin + cp.latMax) * 0.5;

    const basePos = new THREE.Vector3(
      smp.x + smp.rx * centerLat,
      smp.y + smp.ry * centerLat,
      smp.z + smp.rz * centerLat
    );
    const group = new THREE.Group();
    group.position.copy(basePos);
    group.rotation.order = 'YXZ';
    group.rotation.y = smp.yaw;
    group.rotation.z = -smp.bankRad;

    const plate = new THREE.Mesh(new THREE.BoxGeometry(widthM - 0.14, 0.36, lenM - 0.14), pitWallMat);
    plate.position.y = -0.14;
    plate.receiveShadow = true;
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const borderStrip = new THREE.Mesh(new THREE.BoxGeometry(widthM - 0.3, 0.08, 0.35), stripMat);
    borderStrip.position.set(0, 0.06, lenM * 0.42);
    const borderStripB = new THREE.Mesh(new THREE.BoxGeometry(widthM - 0.3, 0.08, 0.35), stripMat);
    borderStripB.position.set(0, 0.06, -lenM * 0.42);
    group.add(plate, borderStrip, borderStripB);
    mainTarget.add(group);

    collapsingRefs.push({ id: cp.id, basePos, group, stripMat });
  }

  // -----------------------------------------------------------------------
  // 9. Laser Gates
  // -----------------------------------------------------------------------
  const laserRefs: Array<{
    def: (typeof KART_LASER_GATES)[number];
    leftBeams: THREE.Mesh[];
    rightBeams: THREE.Mesh[];
    leftMat: THREE.MeshBasicMaterial;
    rightMat: THREE.MeshBasicMaterial;
  }> = [];
  const lPylonGeo = new THREE.BoxGeometry(0.65, 3.4, 0.65);
  const lBeamGeo = new THREE.CylinderGeometry(0.11, 0.11, KART_TRACK_HALF_WIDTH + 0.1, 8);
  lBeamGeo.rotateZ(Math.PI / 2);

  for (const lg of KART_LASER_GATES) {
    const smp = getSampleAtS(lg.s);
    const root = new THREE.Group();
    root.position.set(smp.x, smp.y, smp.z);
    root.rotation.order = 'YXZ';
    root.rotation.y = smp.yaw;
    root.rotation.z = -smp.bankRad;

    for (const px of [-KART_BARRIER_HALF_WIDTH + 0.3, 0, KART_BARRIER_HALF_WIDTH - 0.3]) {
      const pylon = new THREE.Mesh(lPylonGeo, steelDarkMat);
      pylon.position.set(px, px === 0 ? 3.5 : 1.7, 0);
      if (px === 0) pylon.scale.set(0.7, 0.4, 0.7);
      root.add(pylon);
    }
    const topCross = new THREE.Mesh(new THREE.BoxGeometry(KART_BARRIER_HALF_WIDTH * 2, 0.45, 0.45), steelDarkMat);
    topCross.position.y = 3.55;
    root.add(topCross);

    const leftMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9 });
    const rightMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.0 });
    const leftBeams: THREE.Mesh[] = [];
    const rightBeams: THREE.Mesh[] = [];

    for (const by of [0.55, 1.15, 1.75]) {
      const lb = new THREE.Mesh(lBeamGeo, leftMat);
      lb.position.set(-KART_TRACK_HALF_WIDTH * 0.5, by, 0);
      const rb = new THREE.Mesh(lBeamGeo, rightMat);
      rb.position.set(KART_TRACK_HALF_WIDTH * 0.5, by, 0);
      root.add(lb, rb);
      leftBeams.push(lb);
      rightBeams.push(rb);
    }

    mainTarget.add(root);
    laserRefs.push({ def: lg, leftBeams, rightBeams, leftMat, rightMat });
  }

  // -----------------------------------------------------------------------
  // 10. Crusher Machines
  // -----------------------------------------------------------------------
  const crusherRefs: Array<{
    def: (typeof KART_CRUSHERS)[number];
    blockGroup: THREE.Group;
    piston: THREE.Mesh;
  }> = [];

  const crusherGantriesAdded = new Set<number>();
  for (const cr of KART_CRUSHERS) {
    const smp = getSampleAtS(cr.s);
    if (!crusherGantriesAdded.has(cr.s)) {
      crusherGantriesAdded.add(cr.s);
      const gRoot = new THREE.Group();
      gRoot.position.set(smp.x, smp.y, smp.z);
      gRoot.rotation.order = 'YXZ';
      gRoot.rotation.y = smp.yaw;
      gRoot.rotation.z = -smp.bankRad;
      const gL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.6, 1.4), steelDarkMat);
      gL.position.set(-KART_BARRIER_HALF_WIDTH - 0.3, 4.3, 0);
      const gR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.6, 1.4), steelDarkMat);
      gR.position.set(KART_BARRIER_HALF_WIDTH + 0.3, 4.3, 0);
      const gTop = new THREE.Mesh(new THREE.BoxGeometry(KART_BARRIER_HALF_WIDTH * 2 + 1.8, 1.15, 3.8), steelDarkMat);
      gTop.position.set(0, 8.1, 0);
      gRoot.add(gL, gR, gTop);
      mainTarget.add(gRoot);
    }

    const bayRoot = new THREE.Group();
    bayRoot.position.set(smp.x + smp.rx * cr.lat, smp.y + smp.ry * cr.lat, smp.z + smp.rz * cr.lat);
    bayRoot.rotation.order = 'YXZ';
    bayRoot.rotation.y = smp.yaw;
    bayRoot.rotation.z = -smp.bankRad;

    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(cr.halfW * 2, cr.halfD * 2),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.28,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.08;
    bayRoot.add(pad);

    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 10), steelLightMat);
    bayRoot.add(piston);

    const blockGroup = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(cr.halfW * 2, 2.2, cr.halfD * 2), hazardMat);
    block.position.y = 1.1;
    block.castShadow = true;
    const bottomPlate = new THREE.Mesh(
      new THREE.BoxGeometry(cr.halfW * 2 - 0.15, 0.16, cr.halfD * 2 - 0.15),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    bottomPlate.position.y = 0.08;
    blockGroup.add(block, bottomPlate);
    bayRoot.add(blockGroup);

    mainTarget.add(bayRoot);
    crusherRefs.push({ def: cr, blockGroup, piston });
  }

  // -----------------------------------------------------------------------
  // 11. Fire Zones
  // -----------------------------------------------------------------------
  const fireRefs: Array<{
    def: (typeof KART_FIRE_GRATES)[number];
    ringMat: THREE.MeshBasicMaterial;
    flameGroup: THREE.Group;
  }> = [];
  const grateGeo = new THREE.CylinderGeometry(1.75, 1.85, 0.12, 16);
  const flameOuterGeo = new THREE.ConeGeometry(1.15, 3.8, 10);
  flameOuterGeo.translate(0, 1.9, 0);
  const flameInnerGeo = new THREE.ConeGeometry(0.65, 2.5, 8);
  flameInnerGeo.translate(0, 1.25, 0);
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });

  for (const fg of KART_FIRE_GRATES) {
    const smp = getSampleAtS(fg.s);
    const root = new THREE.Group();
    root.position.set(smp.x + smp.rx * fg.lat, smp.y + smp.ry * fg.lat, smp.z + smp.rz * fg.lat);
    root.rotation.order = 'YXZ';
    root.rotation.y = smp.yaw;
    root.rotation.z = -smp.bankRad;

    const grate = new THREE.Mesh(grateGeo, steelDarkMat);
    grate.position.y = 0.06;
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.25 });
    const warnRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.9, 18), ringMat);
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.y = 0.13;
    root.add(grate, warnRing);

    const flameGroup = new THREE.Group();
    const fOut = new THREE.Mesh(flameOuterGeo, flameOuterMat);
    const fIn = new THREE.Mesh(flameInnerGeo, flameInnerMat);
    flameGroup.add(fOut, fIn);
    flameGroup.visible = false;
    root.add(flameGroup);

    mainTarget.add(root);
    fireRefs.push({ def: fg, ringMat, flameGroup });
  }

  // -----------------------------------------------------------------------
  // 12. Moving Platforms over Chasm Gap + Side Catwalk
  // -----------------------------------------------------------------------
  const pc = KART_MOVING_PLATFORM_CHASM;
  const platCatGeo = buildStripOverSamples(pc.sGapStart, pc.sGapEnd, pc.catwalkLatMin, pc.catwalkLatMax, () => 0.05, 10, 4);
  mainTarget.add(new THREE.Mesh(platCatGeo, catwalkMat));

  const platRefs: Array<{
    def: (typeof KART_MOVING_PLATFORMS)[number];
    smp: KartTrackSample;
    group: THREE.Group;
  }> = [];
  for (const mp of KART_MOVING_PLATFORMS) {
    const smp = getSampleAtS(mp.sCenter);
    const lenM = mp.halfS * 2 * TRACK_TOTAL_LENGTH;
    const widthM = mp.halfW * 2;
    const group = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(widthM, 0.54, lenM), catwalkMat);
    deck.position.y = -0.22;
    deck.receiveShadow = true;
    const trimF = new THREE.Mesh(new THREE.BoxGeometry(widthM + 0.1, 0.18, 0.36), hazardMat);
    trimF.position.set(0, 0.02, -lenM * 0.5);
    const trimB = new THREE.Mesh(new THREE.BoxGeometry(widthM + 0.1, 0.18, 0.36), hazardMat);
    trimB.position.set(0, 0.02, lenM * 0.5);
    const underGlow = new THREE.Mesh(
      new THREE.BoxGeometry(widthM * 0.7, 0.18, lenM * 0.7),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    underGlow.position.y = -0.52;
    group.add(deck, trimF, trimB, underGlow);
    group.rotation.order = 'YXZ';
    group.rotation.y = smp.yaw;
    group.rotation.z = -smp.bankRad;
    mainTarget.add(group);
    platRefs.push({ def: mp, smp, group });
  }

  return {
    update: (simTimeSec, snapshot, skipAmbient = false) => {
      if (!skipAmbient) {
        waterSlickTex.offset.y = -(simTimeSec * 0.35) % 1;
        waterSlickTex.offset.x = Math.sin(simTimeSec * 0.7) * 0.06;
      }

      // 1. Pendulums
      for (let i = 0; i < pendulumRefs.length; i++) {
        const pr = pendulumRefs[i];
        const ev = evalPendulumAt(pr.def, pr.smp, simTimeSec, _pendEval);
        pr.armPivot.rotation.z = ev.angle;
      }

      // 2. Rotators
      for (let i = 0; i < rotatorRefs.length; i++) {
        const rr = rotatorRefs[i];
        const ev = evalRotatorAt(rr.def, simTimeSec);
        rr.armGroup.rotation.y = ev.angle;
        if (!skipAmbient) {
          rr.beaconMat.color.setHex(Math.sin(simTimeSec * 8 + i) > 0 ? 0xfacc15 : 0xef4444);
        }
      }

      // 3. Moving Bridges
      for (let i = 0; i < movingBridgeRefs.length; i++) {
        const br = movingBridgeRefs[i];
        const ev = evalMovingBridgeAt(br.def, simTimeSec);
        if (br.def.kind === 'tilt') {
          br.pivot.rotation.x = ev.tiltRad;
          br.signalMat.color.setHex(ev.tiltRad > 0.04 ? 0xf59e0b : 0x22c55e);
        } else {
          br.pivot.position.y = ev.liftOffsetY;
          br.signalMat.color.setHex(ev.liftOffsetY > 0.65 ? 0xef4444 : 0x22c55e);
        }
      }

      // 4. Rolling Barrels
      for (let i = 0; i < barrelRefs.length; i++) {
        const bRef = barrelRefs[i];
        const ev = evalRollingBarrelAt(bRef.def, bRef.smp, simTimeSec, _barrelEval);
        bRef.group.position.set(ev.x, ev.y, ev.z);
        bRef.group.rotation.z = ev.rollAngle;
      }

      // 5. Falling Rocks
      for (let i = 0; i < rockRefs.length; i++) {
        const rr = rockRefs[i];
        const ev = evalFallingRockAt(rr.def, rr.smp, simTimeSec, _rockEval);
        rr.ringMat.opacity = ev.warningIntensity * 0.85;
        if (ev.phase === 'idle') {
          rr.rockMesh.visible = false;
        } else {
          rr.rockMesh.visible = true;
          rr.rockMesh.position.set(ev.x, ev.y, ev.z);
          rr.rockMesh.scale.setScalar(ev.scale);
          rr.rockMesh.rotation.x = simTimeSec * 1.4 + i;
          rr.rockMesh.rotation.z = simTimeSec * 0.9 + i;
        }
      }

      // 6. Collapsing Roads (synced from server snapshot)
      for (let i = 0; i < collapsingRefs.length; i++) {
        const cr = collapsingRefs[i];
        const pSnap = snapshot?.collapsingPlates[i];
        const pState = pSnap?.state ?? 'solid';
        if (pState === 'solid') {
          cr.group.visible = true;
          cr.group.position.copy(cr.basePos);
          cr.group.rotation.x = 0;
          cr.stripMat.color.setHex(0x22c55e);
        } else if (pState === 'warning') {
          cr.group.visible = true;
          const shake = Math.sin(simTimeSec * 45 + i) * 0.09;
          cr.group.position.set(cr.basePos.x, cr.basePos.y + shake - 0.08, cr.basePos.z);
          cr.group.rotation.x = shake * 0.4;
          cr.stripMat.color.setHex(Math.sin(simTimeSec * 24) > 0 ? 0xf59e0b : 0xef4444);
        } else {
          cr.group.visible = true;
          cr.group.position.set(cr.basePos.x, cr.basePos.y - 2.9, cr.basePos.z);
          cr.group.rotation.x = 0.55;
          cr.stripMat.color.setHex(0xef4444);
        }
      }

      // 7. Laser Gates
      for (let i = 0; i < laserRefs.length; i++) {
        const lr = laserRefs[i];
        const ev = evalLaserGateAt(lr.def, simTimeSec);
        const lActive = ev.activeLane === 'left';
        const rActive = ev.activeLane === 'right';
        if (ev.phase === 'warning') {
          lr.leftMat.color.setHex(0xf59e0b);
          lr.rightMat.color.setHex(0xf59e0b);
          lr.leftMat.opacity = lActive ? 0.25 + ev.pulse * 0.25 : 0;
          lr.rightMat.opacity = rActive ? 0.25 + ev.pulse * 0.25 : 0;
        } else {
          lr.leftMat.color.setHex(0xef4444);
          lr.rightMat.color.setHex(0xef4444);
          lr.leftMat.opacity = lActive ? 0.92 : 0;
          lr.rightMat.opacity = rActive ? 0.92 : 0;
        }
        for (let b = 0; b < 3; b++) {
          lr.leftBeams[b].visible = lActive;
          lr.rightBeams[b].visible = rActive;
        }
      }

      // 8. Crusher Machines
      for (let i = 0; i < crusherRefs.length; i++) {
        const cr = crusherRefs[i];
        const ev = evalCrusherBayAt(cr.def, simTimeSec);
        cr.blockGroup.position.y = ev.heightOffset;
        const topY = 8.1;
        const blockTop = ev.heightOffset + 2.2;
        const pistonLen = Math.max(0.2, topY - blockTop);
        cr.piston.scale.y = pistonLen;
        cr.piston.position.y = blockTop + pistonLen * 0.5;
      }

      // 9. Fire Zones
      for (let i = 0; i < fireRefs.length; i++) {
        const fr = fireRefs[i];
        const ev = evalFireGrateAt(fr.def, simTimeSec);
        if (ev.phase === 'idle') {
          fr.flameGroup.visible = false;
          fr.ringMat.color.setHex(0x475569);
          fr.ringMat.opacity = 0.25;
        } else if (ev.phase === 'warning') {
          fr.flameGroup.visible = false;
          fr.ringMat.color.setHex(0xf59e0b);
          fr.ringMat.opacity = 0.35 + ev.intensity * 0.55;
        } else {
          fr.flameGroup.visible = true;
          fr.ringMat.color.setHex(0xef4444);
          fr.ringMat.opacity = 0.9;
          const flicker = 0.85 + Math.sin(simTimeSec * 32 + i * 2) * 0.22;
          fr.flameGroup.scale.set(1.0, flicker, 1.0);
          fr.flameGroup.rotation.y = simTimeSec * 4.5 + i;
        }
      }

      // 10. Moving Platforms
      for (let i = 0; i < platRefs.length; i++) {
        const pr = platRefs[i];
        const ev = evalMovingPlatformAt(pr.def, pr.smp, simTimeSec, _platEval);
        pr.group.position.set(ev.x, ev.y, ev.z);
      }
    },
  };
}
