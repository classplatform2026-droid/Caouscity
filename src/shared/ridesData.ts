import type { BoxCollider, CylinderCollider, RampCollider } from './chaosCityData.ts';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type CoasterPhase = 'boarding' | 'running' | 'exiting';
export type TowerPhase =
  | 'boarding'
  | 'locking'
  | 'ascending'
  | 'top_pause'
  | 'dropping'
  | 'braking'
  | 'exiting';

export interface CoasterStateSnapshot {
  phase: CoasterPhase;
  s: number; // normalized [0, 1) around closed track
  speed: number; // m/s
  restraintClosed: number; // 0..1
  boardingRemaining: number;
  exitingRemaining: number;
  seats: Record<string, string>; // coaster-0..5 -> playerId
}

export interface TowerStateSnapshot {
  phase: TowerPhase;
  height: number; // gondola platform y in meters (1.1 .. 24.5)
  velY: number; // m/s
  restraintClosed: number; // 0..1
  phaseTimer: number;
  seats: Record<string, string>; // tower-0..5 -> playerId
}

export interface RidesStateSnapshot {
  coaster: CoasterStateSnapshot;
  tower: TowerStateSnapshot;
}

export const COASTER_SEAT_COUNT = 6; // 3 cars x 2 seats per car
export const COASTER_CARS = 3;
export const COASTER_CAR_SPACING_METERS = 2.65;

export const COASTER_STATION = {
  x: 13.0,
  y: 1.15,
  z: -24.0,
  w: 9.2,
  d: 4.0,
  exitX: 13.0,
  exitY: 1.16,
  exitZ: -22.5,
};

export const TOWER_POS = {
  x: 32.0,
  y: 0,
  z: -47.0,
  deckY: 0.65,
  deckSize: 7.4,
  minHeight: 1.1,
  maxHeight: 24.5,
  topHeight: 28.0,
  seatRadius: 1.75,
  exitX: 32.0,
  exitY: 0.66,
  exitZ: -44.2,
};

export const TOWER_SEAT_COUNT = 6;

export const RIDE_STATIC_BOXES: BoxCollider[] = [
  {
    id: 'ride-coaster-station',
    x: COASTER_STATION.x,
    y: 0,
    z: COASTER_STATION.z,
    w: COASTER_STATION.w,
    h: COASTER_STATION.y,
    d: COASTER_STATION.d,
    kind: 'roof',
    color: '#B45309',
  },
  {
    id: 'ride-tower-deck',
    x: TOWER_POS.x,
    y: 0,
    z: TOWER_POS.z,
    w: TOWER_POS.deckSize,
    h: TOWER_POS.deckY,
    d: TOWER_POS.deckSize,
    kind: 'roof',
    color: '#475569',
  },
];

export const RIDE_STATIC_RAMPS: RampCollider[] = [
  {
    id: 'ramp-coaster-board-w',
    x: 10.6,
    y: 0,
    z: -21.1,
    w: 2.8,
    d: 1.8,
    dir: '-z',
    height: COASTER_STATION.y,
    color: '#F59E0B',
  },
  {
    id: 'ramp-coaster-exit-e',
    x: 15.4,
    y: 0,
    z: -21.1,
    w: 2.8,
    d: 1.8,
    dir: '-z',
    height: COASTER_STATION.y,
    color: '#38BDF8',
  },
  {
    id: 'ramp-tower-entry',
    x: TOWER_POS.x,
    y: 0,
    z: -42.4,
    w: 3.2,
    d: 1.8,
    dir: '-z',
    height: TOWER_POS.deckY,
    color: '#F97316',
  },
];

export const RIDE_STATIC_CYLINDERS: CylinderCollider[] = [
  {
    id: 'cyl-tower-core',
    x: TOWER_POS.x,
    y: 0,
    z: TOWER_POS.z,
    r: 1.05,
    h: TOWER_POS.topHeight,
  },
];

// === TRACK SPLINE MATH (Pure TS shared between server & 3D client) ===

interface RawTrackNode {
  x: number;
  y: number;
  z: number;
  bankRad: number;
}

export interface TrackSample {
  pos: Vec3;
  tangent: Vec3;
  up: Vec3;
  right: Vec3;
  dist: number;
  s: number;
  inLoop: boolean;
}

function vSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function vCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function vDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function vNorm(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

function catmullRomValue(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function rotateAroundAxis(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const d = vDot(axis, v);
  const cr = vCross(axis, v);
  return {
    x: v.x * c + cr.x * s + axis.x * d * (1 - c),
    y: v.y * c + cr.y * s + axis.y * d * (1 - c),
    z: v.z * c + cr.z * s + axis.z * d * (1 - c),
  };
}

function buildTrackTable(): { samples: TrackSample[]; totalLength: number } {
  // Section A: Main closed spline from station exit -> lift -> drop -> loop approach (ending at x=21, z=-54.5)
  const mainPreLoop: RawTrackNode[] = [
    { x: 9.5, y: 1.85, z: -24.0, bankRad: 0 }, // station entry
    { x: 13.0, y: 1.85, z: -24.0, bankRad: 0 }, // station stop (index 1 -> s ~ 0)
    { x: 17.5, y: 1.85, z: -24.0, bankRad: 0 },
    { x: 25.5, y: 5.4, z: -23.5, bankRad: 0 },
    { x: 36.5, y: 14.0, z: -23.0, bankRad: 0 },
    { x: 47.0, y: 22.8, z: -26.5, bankRad: -0.25 }, // Lift summit!
    { x: 51.0, y: 14.0, z: -37.0, bankRad: -0.2 }, // Steep Drop!
    { x: 49.0, y: 4.4, z: -49.5, bankRad: -0.45 }, // High-speed valley
    { x: 39.5, y: 4.8, z: -54.5, bankRad: -0.52 }, // Banked NE turn (clear behind Free Fall Tower)
    { x: 24.5, y: 4.4, z: -54.5, bankRad: 0 }, // Loop lead-in
  ];

  // Section B: Exact 360-degree Vertical Clothoid/Teardrop Loop at z = -54.5 -> -56.4
  const loopNodes: RawTrackNode[] = [];
  const loopSteps = 32;
  const loopCenterX = 14.0;
  const loopBaseY = 4.4;
  const loopHeight = 13.2; // Apex y = 17.6m
  const loopRx = 6.2;
  for (let i = 1; i < loopSteps; i++) {
    const u = i / loopSteps;
    const theta = u * Math.PI * 2;
    // Teardrop compression near apex for realistic G-forces
    const x = loopCenterX - Math.sin(theta) * loopRx + (1 - u) * 3.0 - u * 3.0;
    const y = loopBaseY + (1 - Math.cos(theta)) * (loopHeight * 0.5);
    const z = -54.5 - u * 1.9;
    loopNodes.push({ x, y, z, bankRad: 0 });
  }

  // Section C: Post-loop airtime camelback, twisting curves & brake run back to station
  const postLoop: RawTrackNode[] = [
    { x: 5.5, y: 4.4, z: -56.4, bankRad: 0 },
    { x: -5.0, y: 13.4, z: -52.8, bankRad: -0.2 }, // Camelback airtime hill over North Ave
    { x: -18.5, y: 5.2, z: -45.5, bankRad: -0.48 }, // Fast twisty drop
    { x: -22.5, y: 9.6, z: -34.0, bankRad: -0.58 }, // Banked corkscrew over NW Park
    { x: -17.5, y: 4.8, z: -24.5, bankRad: -0.42 }, // Low swoop past playground
    { x: -3.0, y: 6.2, z: -23.5, bankRad: 0 }, // Bunny hop over North Ave
    { x: 5.0, y: 2.0, z: -24.0, bankRad: 0 }, // Magnetic Brake Run
  ];

  // Build dense sampled curve with explicit vertical loop geometry so loop never kinks
  const rawPts: Array<{ pos: Vec3; bankRad: number; inLoop: boolean; loopTheta?: number }> = [];

  // Sample closed spline on outer non-loop nodes, splicing the exact loop between preLoop end & postLoop start
  const preCount = mainPreLoop.length;
  const postCount = postLoop.length;

  const sampleCatmullSegment = (nodes: RawTrackNode[], idx: number, steps: number, inLoop: boolean) => {
    const n = nodes.length;
    const p0 = nodes[(idx - 1 + n) % n];
    const p1 = nodes[idx % n];
    const p2 = nodes[(idx + 1) % n];
    const p3 = nodes[(idx + 2) % n];
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      rawPts.push({
        pos: {
          x: catmullRomValue(p0.x, p1.x, p2.x, p3.x, t),
          y: catmullRomValue(p0.y, p1.y, p2.y, p3.y, t),
          z: catmullRomValue(p0.z, p1.z, p2.z, p3.z, t),
        },
        bankRad: p1.bankRad + (p2.bankRad - p1.bankRad) * t,
        inLoop,
      });
    }
  };

  // Pre-loop spline (indices 0 .. preCount-2, starting from station stop index 1 so s=0 is station!)
  const orderedOuter: RawTrackNode[] = [
    ...mainPreLoop.slice(1), // starts at station (13, 1.85, -24)
    { x: 20.5, y: 4.4, z: -54.5, bankRad: 0 },
  ];
  for (let i = 0; i < orderedOuter.length - 1; i++) {
    const p0 = orderedOuter[Math.max(0, i - 1)];
    const p1 = orderedOuter[i];
    const p2 = orderedOuter[i + 1];
    const p3 = orderedOuter[Math.min(orderedOuter.length - 1, i + 2)];
    const segSteps = 16;
    for (let j = 0; j < segSteps; j++) {
      const t = j / segSteps;
      rawPts.push({
        pos: {
          x: catmullRomValue(p0.x, p1.x, p2.x, p3.x, t),
          y: catmullRomValue(p0.y, p1.y, p2.y, p3.y, t),
          z: catmullRomValue(p0.z, p1.z, p2.z, p3.z, t),
        },
        bankRad: p1.bankRad + (p2.bankRad - p1.bankRad) * t,
        inLoop: false,
      });
    }
  }

  // Exact Vertical Loop starting at (20.5, 4.4, -54.5) going -X -> up -> +X upside down -> -X exit at (5.5, 4.4, -56.4)
  // Parametric smooth loop:
  const loopSegSteps = 72;
  for (let i = 0; i < loopSegSteps; i++) {
    const u = i / loopSegSteps;
    const theta = u * Math.PI * 2; // 0 -> 2PI
    // Smooth entry/exit horizontal progression combined with circular loop radius 6.4
    const baseEntry = 20.5 - u * 15.0;
    const x = baseEntry - Math.sin(theta) * 5.8;
    const y = 4.4 + (1 - Math.cos(theta)) * 6.5;
    const z = -54.5 - u * 1.9;
    rawPts.push({
      pos: { x, y, z },
      bankRad: 0,
      inLoop: true,
      loopTheta: theta,
    });
  }

  // Post-loop spline back to station stop (13, 1.85, -24)
  const orderedPost: RawTrackNode[] = [
    ...postLoop,
    mainPreLoop[0],
    mainPreLoop[1],
  ];
  for (let i = 0; i < orderedPost.length - 1; i++) {
    const p0 = orderedPost[Math.max(0, i - 1)];
    const p1 = orderedPost[i];
    const p2 = orderedPost[i + 1];
    const p3 = orderedPost[Math.min(orderedPost.length - 1, i + 2)];
    const segSteps = 16;
    for (let j = 0; j < segSteps; j++) {
      const t = j / segSteps;
      rawPts.push({
        pos: {
          x: catmullRomValue(p0.x, p1.x, p2.x, p3.x, t),
          y: catmullRomValue(p0.y, p1.y, p2.y, p3.y, t),
          z: catmullRomValue(p0.z, p1.z, p2.z, p3.z, t),
        },
        bankRad: p1.bankRad + (p2.bankRad - p1.bankRad) * t,
        inLoop: false,
      });
    }
  }
  void preCount;
  void postCount;
  void sampleCatmullSegment;

  // Compute arc lengths & parallel-transport + banked up vectors
  const n = rawPts.length;
  const dists: number[] = [0];
  let totalLength = 0;
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(
      rawPts[i].pos.x - rawPts[i - 1].pos.x,
      rawPts[i].pos.y - rawPts[i - 1].pos.y,
      rawPts[i].pos.z - rawPts[i - 1].pos.z
    );
    totalLength += d;
    dists.push(totalLength);
  }
  const closeGap = Math.hypot(
    rawPts[0].pos.x - rawPts[n - 1].pos.x,
    rawPts[0].pos.y - rawPts[n - 1].pos.y,
    rawPts[0].pos.z - rawPts[n - 1].pos.z
  );
  totalLength += closeGap;

  const samples: TrackSample[] = [];
  let prevUp: Vec3 = { x: 0, y: 1, z: 0 };

  for (let i = 0; i < n; i++) {
    const pPrev = rawPts[(i - 1 + n) % n].pos;
    const pNext = rawPts[(i + 1) % n].pos;
    const tangent = vNorm(vSub(pNext, pPrev));

    let baseUp: Vec3;
    if (rawPts[i].inLoop && rawPts[i].loopTheta !== undefined) {
      // Exact radial inward up vector inside vertical loop!
      const th = rawPts[i].loopTheta!;
      const idealUp = vNorm({ x: Math.sin(th), y: Math.cos(th), z: 0 });
      // Orthogonalize against tangent
      const proj = vDot(idealUp, tangent);
      baseUp = vNorm({
        x: idealUp.x - tangent.x * proj,
        y: idealUp.y - tangent.y * proj,
        z: idealUp.z - tangent.z * proj,
      });
    } else {
      // Outside loop: align upright (world Y) orthogonalized smoothly against tangent
      const worldUp = { x: 0, y: 1, z: 0 };
      const dot = vDot(worldUp, tangent);
      if (Math.abs(dot) < 0.96) {
        const ortho = vNorm({
          x: worldUp.x - tangent.x * dot,
          y: worldUp.y - tangent.y * dot,
          z: worldUp.z - tangent.z * dot,
        });
        // Smooth blend with previous up to prevent sudden twist snaps
        baseUp = vNorm({
          x: prevUp.x * 0.45 + ortho.x * 0.55,
          y: prevUp.y * 0.45 + ortho.y * 0.55,
          z: prevUp.z * 0.45 + ortho.z * 0.55,
        });
      } else {
        const proj = vDot(prevUp, tangent);
        baseUp = vNorm({
          x: prevUp.x - tangent.x * proj,
          y: prevUp.y - tangent.y * proj,
          z: prevUp.z - tangent.z * proj,
        });
      }
    }
    prevUp = baseUp;

    const up = rawPts[i].bankRad !== 0 ? vNorm(rotateAroundAxis(baseUp, tangent, rawPts[i].bankRad)) : baseUp;
    const right = vNorm(vCross(tangent, up));

    samples.push({
      pos: rawPts[i].pos,
      tangent,
      up,
      right,
      dist: dists[i],
      s: dists[i] / totalLength,
      inLoop: rawPts[i].inLoop,
    });
  }

  return { samples, totalLength };
}

const TRACK_DATA = buildTrackTable();
export const COASTER_TRACK_SAMPLES = TRACK_DATA.samples;
export const COASTER_TRACK_LENGTH = TRACK_DATA.totalLength;

export function evaluateCoasterTrack(sNorm: number): TrackSample {
  const s = ((sNorm % 1) + 1) % 1;
  const arr = COASTER_TRACK_SAMPLES;
  const targetDist = s * COASTER_TRACK_LENGTH;

  // Binary search in sorted dist array
  let lo = 0;
  let hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (arr[mid].dist <= targetDist) lo = mid;
    else hi = mid - 1;
  }

  const a = arr[lo];
  const b = arr[(lo + 1) % arr.length];
  const bDist = lo + 1 < arr.length ? b.dist : COASTER_TRACK_LENGTH;
  const span = Math.max(0.0001, bDist - a.dist);
  const t = Math.max(0, Math.min(1, (targetDist - a.dist) / span));

  const pos = {
    x: a.pos.x + (b.pos.x - a.pos.x) * t,
    y: a.pos.y + (b.pos.y - a.pos.y) * t,
    z: a.pos.z + (b.pos.z - a.pos.z) * t,
  };
  const tangent = vNorm({
    x: a.tangent.x + (b.tangent.x - a.tangent.x) * t,
    y: a.tangent.y + (b.tangent.y - a.tangent.y) * t,
    z: a.tangent.z + (b.tangent.z - a.tangent.z) * t,
  });
  const up = vNorm({
    x: a.up.x + (b.up.x - a.up.x) * t,
    y: a.up.y + (b.up.y - a.up.y) * t,
    z: a.up.z + (b.up.z - a.up.z) * t,
  });
  const right = vNorm(vCross(tangent, up));

  return {
    pos,
    tangent,
    up,
    right,
    dist: targetDist,
    s,
    inLoop: a.inLoop || b.inLoop,
  };
}

/**
 * Convert orthonormal basis where:
 * +X = right, +Y = up, -Z = forward (tangent)
 * into a unit quaternion compatible with Three.js Camera & Object3D forward (-Z).
 */
export function basisToQuaternion(right: Vec3, up: Vec3, tangent: Vec3): Quat {
  const m00 = right.x;
  const m01 = up.x;
  const m02 = -tangent.x;
  const m10 = right.y;
  const m11 = up.y;
  const m12 = -tangent.y;
  const m20 = right.z;
  const m21 = up.z;
  const m22 = -tangent.z;

  const trace = m00 + m11 + m22;
  let qx = 0;
  let qy = 0;
  let qz = 0;
  let qw = 1;

  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    qw = 0.25 / s;
    qx = (m21 - m12) * s;
    qy = (m02 - m20) * s;
    qz = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  return { x: qx, y: qy, z: qz, w: qw };
}

export function getCoasterSeatTransform(
  seatIndex: number,
  coasterS: number
): {
  pos: Vec3;
  eyePos: Vec3;
  quat: Quat;
  forward: Vec3;
  up: Vec3;
  right: Vec3;
  yaw: number;
} {
  const carIdx = Math.floor(seatIndex / 2); // 0, 1, 2
  const side = seatIndex % 2 === 0 ? -1 : 1; // left/right seat in row
  const sOffset = (carIdx * COASTER_CAR_SPACING_METERS) / COASTER_TRACK_LENGTH;
  const sample = evaluateCoasterTrack(coasterS - sOffset);

  const lateralOffset = side * 0.46;
  const seatHeightOffset = 0.42;
  const eyeHeightOffset = 1.28;

  const pos: Vec3 = {
    x: sample.pos.x + sample.right.x * lateralOffset + sample.up.x * seatHeightOffset,
    y: sample.pos.y + sample.right.y * lateralOffset + sample.up.y * seatHeightOffset,
    z: sample.pos.z + sample.right.z * lateralOffset + sample.up.z * seatHeightOffset,
  };
  const eyePos: Vec3 = {
    x: sample.pos.x + sample.right.x * lateralOffset + sample.up.x * eyeHeightOffset,
    y: sample.pos.y + sample.right.y * lateralOffset + sample.up.y * eyeHeightOffset,
    z: sample.pos.z + sample.right.z * lateralOffset + sample.up.z * eyeHeightOffset,
  };

  return {
    pos,
    eyePos,
    quat: basisToQuaternion(sample.right, sample.up, sample.tangent),
    forward: sample.tangent,
    up: sample.up,
    right: sample.right,
    yaw: Math.atan2(-sample.tangent.x, -sample.tangent.z),
  };
}

export function getTowerSeatTransform(
  seatIndex: number,
  gondolaHeight: number
): {
  pos: Vec3;
  eyePos: Vec3;
  yaw: number;
  forward: Vec3;
} {
  const angle = (seatIndex / TOWER_SEAT_COUNT) * Math.PI * 2;
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const r = TOWER_POS.seatRadius;

  const pos: Vec3 = {
    x: TOWER_POS.x + dirX * r,
    y: gondolaHeight + 0.15,
    z: TOWER_POS.z + dirZ * r,
  };
  const eyePos: Vec3 = {
    x: pos.x + dirX * 0.12,
    y: gondolaHeight + 1.32,
    z: pos.z + dirZ * 0.12,
  };
  const yaw = Math.atan2(-dirX, -dirZ);
  return {
    pos,
    eyePos,
    yaw,
    forward: { x: dirX, y: 0, z: dirZ },
  };
}

export function createInitialRidesState(): RidesStateSnapshot {
  return {
    coaster: {
      phase: 'boarding',
      s: 0,
      speed: 0,
      restraintClosed: 0,
      boardingRemaining: 0,
      exitingRemaining: 0,
      seats: {},
    },
    tower: {
      phase: 'boarding',
      height: TOWER_POS.minHeight,
      velY: 0,
      restraintClosed: 0,
      phaseTimer: 0,
      seats: {},
    },
  };
}

export interface RidesSimEvents {
  coasterLaunched?: boolean;
  coasterBraked?: boolean;
  coasterFinished?: boolean;
  towerLocked?: boolean;
  towerAscending?: boolean;
  towerTopPause?: boolean;
  towerDrop?: boolean;
  towerBraked?: boolean;
  towerFinished?: boolean;
}

export function stepRidesSimulation(
  state: RidesStateSnapshot,
  dt: number,
  activePlayerIds?: Set<string>
): RidesSimEvents {
  const events: RidesSimEvents = {};

  // Clean up disconnected/missing riders if active set supplied
  if (activePlayerIds) {
    for (const [sid, pid] of Object.entries(state.coaster.seats)) {
      if (!activePlayerIds.has(pid)) delete state.coaster.seats[sid];
    }
    for (const [sid, pid] of Object.entries(state.tower.seats)) {
      if (!activePlayerIds.has(pid)) delete state.tower.seats[sid];
    }
  }

  // === 1. MEGA ROLLER COASTER SIMULATION ===
  const c = state.coaster;
  const coasterRiderCount = Object.keys(c.seats).length;

  if (c.phase === 'boarding') {
    c.s = 0;
    c.speed = 0;
    c.restraintClosed = Math.max(0, c.restraintClosed - dt * 2.5);
    if (coasterRiderCount > 0) {
      if (c.boardingRemaining <= 0) {
        c.boardingRemaining = 4.5;
      } else {
        c.boardingRemaining = Math.max(0, c.boardingRemaining - dt);
        if (c.boardingRemaining === 0) {
          c.phase = 'running';
          c.speed = 6.5;
          events.coasterLaunched = true;
        }
      }
    } else {
      c.boardingRemaining = 0;
    }
  } else if (c.phase === 'running') {
    c.restraintClosed = Math.min(1, c.restraintClosed + dt * 3.0);
    const sample = evaluateCoasterTrack(c.s);

    if (c.s < 0.24) {
      // Chain lift hill: steady motorized pull upward
      const targetLift = 7.4;
      c.speed += (targetLift - c.speed) * Math.min(1, dt * 3.5);
    } else if (c.s < 0.91) {
      // Gravity, downhill acceleration, air drag & minimum coaster momentum (clears vertical loop cleanly)
      const gravityAccel = -26.5 * sample.tangent.y;
      const drag = -0.0042 * c.speed * c.speed - 0.08;
      c.speed += (gravityAccel + drag) * dt;
      c.speed = Math.max(10.5, Math.min(36.0, c.speed));
    } else {
      // Magnetic station brake run
      if (c.speed > 14 && c.s < 0.925) {
        events.coasterBraked = true;
      }
      const targetBrake = Math.max(3.6, (1.0 - c.s) * 95);
      c.speed += (targetBrake - c.speed) * Math.min(1, dt * 4.5);
    }

    const nextS = c.s + (c.speed * dt) / COASTER_TRACK_LENGTH;
    if (nextS >= 1.0) {
      c.s = 0;
      c.speed = 0;
      c.phase = 'exiting';
      c.exitingRemaining = 4.5;
      events.coasterFinished = true;
    } else {
      c.s = nextS;
    }
  } else if (c.phase === 'exiting') {
    c.s = 0;
    c.speed = 0;
    c.restraintClosed = Math.max(0, c.restraintClosed - dt * 2.4);
    c.exitingRemaining = Math.max(0, c.exitingRemaining - dt);
    if (coasterRiderCount === 0 || c.exitingRemaining === 0) {
      c.phase = 'boarding';
      c.boardingRemaining = coasterRiderCount > 0 ? 4.5 : 0;
    }
  }

  // === 2. FREE FALL TOWER SIMULATION (7-Phase Cycle) ===
  const t = state.tower;
  const towerRiderCount = Object.keys(t.seats).length;

  if (t.phase === 'boarding') {
    t.height = TOWER_POS.minHeight;
    t.velY = 0;
    t.restraintClosed = Math.max(0, t.restraintClosed - dt * 2.5);
    if (towerRiderCount > 0) {
      if (t.phaseTimer <= 0) {
        t.phaseTimer = 4.5;
      } else {
        t.phaseTimer = Math.max(0, t.phaseTimer - dt);
        if (t.phaseTimer === 0) {
          t.phase = 'locking';
          t.phaseTimer = 0.95;
          events.towerLocked = true;
        }
      }
    } else {
      t.phaseTimer = 0;
    }
  } else if (t.phase === 'locking') {
    t.restraintClosed = Math.min(1, t.restraintClosed + dt * 2.2);
    t.phaseTimer = Math.max(0, t.phaseTimer - dt);
    if (t.phaseTimer === 0) {
      t.phase = 'ascending';
      t.velY = 4.4;
      events.towerAscending = true;
    }
  } else if (t.phase === 'ascending') {
    t.restraintClosed = 1;
    t.velY = 4.4;
    t.height += t.velY * dt;
    if (t.height >= TOWER_POS.maxHeight) {
      t.height = TOWER_POS.maxHeight;
      t.velY = 0;
      t.phase = 'top_pause';
      t.phaseTimer = 2.2;
      events.towerTopPause = true;
    }
  } else if (t.phase === 'top_pause') {
    t.height = TOWER_POS.maxHeight;
    t.velY = 0;
    t.phaseTimer = Math.max(0, t.phaseTimer - dt);
    if (t.phaseTimer === 0) {
      t.phase = 'dropping';
      t.velY = -1.5;
      events.towerDrop = true;
    }
  } else if (t.phase === 'dropping') {
    t.velY -= 25.5 * dt;
    t.height += t.velY * dt;
    if (t.height <= 7.4) {
      t.height = 7.4;
      t.phase = 'braking';
      events.towerBraked = true;
    }
  } else if (t.phase === 'braking') {
    // Magnetic eddy-current braking smoothly slows fall down to TOWER_POS.minHeight
    const remainingDist = Math.max(0.05, t.height - TOWER_POS.minHeight);
    const targetVel = -Math.max(1.8, Math.min(26, remainingDist * 3.8));
    t.velY += (targetVel - t.velY) * Math.min(1, dt * 8.5);
    t.height += t.velY * dt;
    if (t.height <= TOWER_POS.minHeight) {
      t.height = TOWER_POS.minHeight;
      t.velY = 0;
      t.phase = 'exiting';
      t.phaseTimer = 4.5;
      events.towerFinished = true;
    }
  } else if (t.phase === 'exiting') {
    t.height = TOWER_POS.minHeight;
    t.velY = 0;
    t.restraintClosed = Math.max(0, t.restraintClosed - dt * 2.4);
    t.phaseTimer = Math.max(0, t.phaseTimer - dt);
    if (towerRiderCount === 0 || t.phaseTimer === 0) {
      t.phase = 'boarding';
      t.phaseTimer = towerRiderCount > 0 ? 4.5 : 0;
    }
  }

  return events;
}
