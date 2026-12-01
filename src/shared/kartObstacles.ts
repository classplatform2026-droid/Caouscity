import type { KartTrackSample } from './kartTrackData.ts';

export type KartHazardKind =
  | 'pendulum'
  | 'rotator'
  | 'barrel'
  | 'rock'
  | 'laser'
  | 'crusher'
  | 'fire'
  | 'gap_rescue';

export interface CollapsingPlateSnapshot {
  id: string;
  state: 'solid' | 'warning' | 'collapsed';
  untilMs: number;
}

export interface KartObstaclesSnapshot {
  epochSec: number;
  collapsingPlates: CollapsingPlateSnapshot[];
}

export interface PendulumDef {
  id: string;
  s: number;
  pivotHeight: number;
  armLength: number;
  headRadius: number;
  maxAngleRad: number;
  omega: number;
  phase: number;
}

export interface RotatorDef {
  id: string;
  s: number;
  lat: number;
  hubRadius: number;
  armHalfLen: number;
  armHalfThick: number;
  omega: number;
  phase: number;
}

export interface JumpRampGapDef {
  id: string;
  sStart: number;
  sLip: number;
  sGapEnd: number;
  rampLatMin: number;
  rampLatMax: number;
  rampHeight: number;
  catwalkSide: 'left' | 'right';
  catwalkLatMin: number;
  catwalkLatMax: number;
}

export interface MovingBridgeDef {
  id: string;
  kind: 'tilt' | 'lift';
  sStart: number;
  sEnd: number;
  bridgeLatMin: number;
  bridgeLatMax: number;
  catwalkLatMin: number;
  catwalkLatMax: number;
  period: number;
  phase: number;
}

export interface RollingBarrelDef {
  id: string;
  s: number;
  radius: number;
  halfLen: number;
  maxLat: number;
  omega: number;
  phase: number;
}

export interface WaterSlickDef {
  id: string;
  sCenter: number;
  halfS: number;
  latMin: number;
  latMax: number;
}

export interface FallingRockDef {
  id: string;
  s: number;
  lat: number;
  radius: number;
  cycleSec: number;
  phaseOffset: number;
  dropHeight: number;
}

export interface CollapsingPanelDef {
  id: string;
  zoneId: string;
  sStart: number;
  sEnd: number;
  latMin: number;
  latMax: number;
}

export interface LaserGateDef {
  id: string;
  s: number;
  cycleSec: number;
  phaseOffset: number;
}

export interface CrusherBayDef {
  id: string;
  s: number;
  lat: number;
  halfW: number;
  halfD: number;
  cycleSec: number;
  phaseOffset: number;
  maxHeight: number;
}

export interface FireGrateDef {
  id: string;
  s: number;
  lat: number;
  radius: number;
  cycleSec: number;
  phaseOffset: number;
}

export interface KartMovingPlatformDef {
  id: string;
  sCenter: number;
  halfS: number;
  halfW: number;
  minLat: number;
  maxLat: number;
  omega: number;
  phase: number;
}

export interface MovingPlatformChasmDef {
  id: string;
  sGapStart: number;
  sGapEnd: number;
  catwalkLatMin: number;
  catwalkLatMax: number;
}

export interface WarningSignDef {
  s: number;
  side: -1 | 1;
  title: string;
  bg: string;
  fg: string;
}

// Physical gap ranges in TRACK_SAMPLES (out of 1000 samples) where static asphalt/deck triangles are omitted
export const TRACK_GAP_SAMPLE_RANGES: Array<[number, number]> = [
  [283, 289], // Moving Bridge #1 (Tilting Hydraulic Drawbridge)
  [330, 335], // Jump Ramp #1 Physical Chasm
  [384, 392], // Collapsing Road #1
  [720, 728], // Moving Platforms Chasm
  [855, 861], // Moving Bridge #2 (Vertical Lift Bridge)
  [895, 901], // Jump Ramp #2 Physical Chasm
  [909, 915], // Collapsing Road #2
];

export const KART_PENDULUMS: PendulumDef[] = [
  { id: 'pend-0', s: 0.262, pivotHeight: 9.2, armLength: 7.45, headRadius: 1.55, maxAngleRad: 0.88, omega: 1.85, phase: 0.2 },
  { id: 'pend-1', s: 0.425, pivotHeight: 9.2, armLength: 7.45, headRadius: 1.55, maxAngleRad: 0.92, omega: 2.05, phase: 1.9 },
  { id: 'pend-2', s: 0.785, pivotHeight: 9.2, armLength: 7.45, headRadius: 1.55, maxAngleRad: 0.92, omega: 2.2, phase: 3.4 },
];

export const KART_ROTATORS: RotatorDef[] = [
  { id: 'rot-0', s: 0.130, lat: 0, hubRadius: 0.95, armHalfLen: 5.4, armHalfThick: 0.42, omega: 1.55, phase: 0.0 },
  { id: 'rot-1', s: 0.755, lat: 0, hubRadius: 0.95, armHalfLen: 5.7, armHalfThick: 0.42, omega: -2.05, phase: 1.1 },
];

export const KART_JUMP_RAMPS: JumpRampGapDef[] = [
  {
    id: 'jump-0',
    sStart: 0.325,
    sLip: 0.330,
    sGapEnd: 0.335,
    rampLatMin: -7.8,
    rampLatMax: 4.1,
    rampHeight: 2.45,
    catwalkSide: 'right',
    catwalkLatMin: 4.2,
    catwalkLatMax: 7.9,
  },
  {
    id: 'jump-1',
    sStart: 0.890,
    sLip: 0.895,
    sGapEnd: 0.901,
    rampLatMin: -4.1,
    rampLatMax: 7.8,
    rampHeight: 2.65,
    catwalkSide: 'left',
    catwalkLatMin: -7.9,
    catwalkLatMax: -4.2,
  },
];

export const KART_MOVING_BRIDGES: MovingBridgeDef[] = [
  {
    id: 'bridge-0',
    kind: 'tilt',
    sStart: 0.283,
    sEnd: 0.289,
    bridgeLatMin: -7.9,
    bridgeLatMax: 4.2,
    catwalkLatMin: 4.3,
    catwalkLatMax: 7.9,
    period: 7.6,
    phase: 0.0,
  },
  {
    id: 'bridge-1',
    kind: 'lift',
    sStart: 0.855,
    sEnd: 0.861,
    bridgeLatMin: -7.9,
    bridgeLatMax: 4.2,
    catwalkLatMin: 4.3,
    catwalkLatMax: 7.9,
    period: 7.2,
    phase: 2.2,
  },
];

export const KART_ROLLING_BARRELS: RollingBarrelDef[] = [
  { id: 'barrel-0', s: 0.186, radius: 0.95, halfLen: 1.45, maxLat: 6.7, omega: 1.85, phase: 0.0 },
  { id: 'barrel-1', s: 0.193, radius: 0.95, halfLen: 1.45, maxLat: 6.7, omega: 1.85, phase: Math.PI },
  { id: 'barrel-2', s: 0.838, radius: 0.95, halfLen: 1.45, maxLat: 6.7, omega: 2.25, phase: 0.6 },
  { id: 'barrel-3', s: 0.846, radius: 0.95, halfLen: 1.45, maxLat: 6.7, omega: 2.25, phase: Math.PI + 0.6 },
];

export const KART_WATER_SLICKS: WaterSlickDef[] = [
  { id: 'slick-0', sCenter: 0.085, halfS: 0.0042, latMin: -7.4, latMax: 7.4 },
  { id: 'slick-1', sCenter: 0.158, halfS: 0.0040, latMin: -7.4, latMax: 7.4 },
  { id: 'slick-2', sCenter: 0.460, halfS: 0.0045, latMin: -7.4, latMax: 7.4 },
];

export const KART_FALLING_ROCKS: FallingRockDef[] = [
  { id: 'rock-0', s: 0.226, lat: -3.6, radius: 1.65, cycleSec: 5.4, phaseOffset: 0.0, dropHeight: 11.5 },
  { id: 'rock-1', s: 0.230, lat: 3.6, radius: 1.65, cycleSec: 5.4, phaseOffset: 2.7, dropHeight: 11.5 },
  { id: 'rock-2', s: 0.698, lat: 3.5, radius: 1.7, cycleSec: 5.0, phaseOffset: 1.1, dropHeight: 12.0 },
  { id: 'rock-3', s: 0.703, lat: -3.5, radius: 1.7, cycleSec: 5.0, phaseOffset: 3.6, dropHeight: 12.0 },
];

export const KART_COLLAPSING_PANELS: CollapsingPanelDef[] = [
  { id: 'col-0a', zoneId: 'col-zone-0', sStart: 0.384, sEnd: 0.388, latMin: -7.8, latMax: -0.15 },
  { id: 'col-0b', zoneId: 'col-zone-0', sStart: 0.384, sEnd: 0.388, latMin: 0.15, latMax: 7.8 },
  { id: 'col-0c', zoneId: 'col-zone-0', sStart: 0.388, sEnd: 0.392, latMin: -7.8, latMax: -0.15 },
  { id: 'col-0d', zoneId: 'col-zone-0', sStart: 0.388, sEnd: 0.392, latMin: 0.15, latMax: 7.8 },

  { id: 'col-1a', zoneId: 'col-zone-1', sStart: 0.909, sEnd: 0.912, latMin: -7.8, latMax: -0.15 },
  { id: 'col-1b', zoneId: 'col-zone-1', sStart: 0.909, sEnd: 0.912, latMin: 0.15, latMax: 7.8 },
  { id: 'col-1c', zoneId: 'col-zone-1', sStart: 0.912, sEnd: 0.915, latMin: -7.8, latMax: -0.15 },
  { id: 'col-1d', zoneId: 'col-zone-1', sStart: 0.912, sEnd: 0.915, latMin: 0.15, latMax: 7.8 },
];

export const KART_LASER_GATES: LaserGateDef[] = [
  { id: 'laser-0', s: 0.545, cycleSec: 4.8, phaseOffset: 0.0 },
  { id: 'laser-1', s: 0.608, cycleSec: 4.2, phaseOffset: 2.1 },
];

export const KART_CRUSHERS: CrusherBayDef[] = [
  { id: 'crush-0', s: 0.505, lat: -3.7, halfW: 2.55, halfD: 1.85, cycleSec: 4.0, phaseOffset: 0.0, maxHeight: 4.6 },
  { id: 'crush-1', s: 0.505, lat: 3.7, halfW: 2.55, halfD: 1.85, cycleSec: 4.0, phaseOffset: 2.0, maxHeight: 4.6 },

  { id: 'crush-2', s: 0.798, lat: -4.8, halfW: 2.15, halfD: 1.8, cycleSec: 3.8, phaseOffset: 0.0, maxHeight: 4.6 },
  { id: 'crush-3', s: 0.798, lat: 0.0, halfW: 2.15, halfD: 1.8, cycleSec: 3.8, phaseOffset: 1.25, maxHeight: 4.6 },
  { id: 'crush-4', s: 0.798, lat: 4.8, halfW: 2.15, halfD: 1.8, cycleSec: 3.8, phaseOffset: 2.5, maxHeight: 4.6 },
];

export const KART_FIRE_GRATES: FireGrateDef[] = [
  { id: 'fire-0', s: 0.640, lat: -4.4, radius: 1.85, cycleSec: 4.6, phaseOffset: 0.0 },
  { id: 'fire-1', s: 0.642, lat: 0.0, radius: 1.85, cycleSec: 4.6, phaseOffset: 1.5 },
  { id: 'fire-2', s: 0.644, lat: 4.4, radius: 1.85, cycleSec: 4.6, phaseOffset: 3.0 },

  { id: 'fire-3', s: 0.820, lat: -4.4, radius: 1.9, cycleSec: 4.4, phaseOffset: 2.2 },
  { id: 'fire-4', s: 0.822, lat: 0.0, radius: 1.9, cycleSec: 4.4, phaseOffset: 0.0 },
  { id: 'fire-5', s: 0.824, lat: 4.4, radius: 1.9, cycleSec: 4.4, phaseOffset: 2.2 },
];

export const KART_MOVING_PLATFORM_CHASM: MovingPlatformChasmDef = {
  id: 'plat-chasm-0',
  sGapStart: 0.720,
  sGapEnd: 0.728,
  catwalkLatMin: 4.5,
  catwalkLatMax: 7.9,
};

export const KART_MOVING_PLATFORMS: KartMovingPlatformDef[] = [
  { id: 'plat-0', sCenter: 0.722, halfS: 0.0020, halfW: 3.2, minLat: -4.3, maxLat: 1.3, omega: 1.35, phase: 0.0 },
  { id: 'plat-1', sCenter: 0.726, halfS: 0.0020, halfW: 3.2, minLat: -4.3, maxLat: 1.3, omega: 1.35, phase: Math.PI },
];

export const KART_WARNING_SIGNS: WarningSignDef[] = [
  { s: 0.074, side: 1, title: '! SLIPPERY WET ZONE !', bg: '#0c4a6e', fg: '#38bdf8' },
  { s: 0.119, side: -1, title: '! ROTATING BARRIER !', bg: '#7f1d1d', fg: '#facc15' },
  { s: 0.175, side: 1, title: '! ROLLING BARRELS !', bg: '#7c2d12', fg: '#fde047' },
  { s: 0.215, side: -1, title: '! FALLING ROCKS !', bg: '#451a03', fg: '#fb923c' },
  { s: 0.251, side: 1, title: '! SWINGING PENDULUM !', bg: '#1e293b', fg: '#facc15' },
  { s: 0.274, side: -1, title: '! MOVING DRAWBRIDGE !', bg: '#0f172a', fg: '#38bdf8' },
  { s: 0.314, side: 1, title: '! MEGA JUMP GAP !', bg: '#b45309', fg: '#ffffff' },
  { s: 0.373, side: -1, title: '! COLLAPSING ROAD !', bg: '#7f1d1d', fg: '#fef08a' },
  { s: 0.493, side: 1, title: '! CRUSHER ZONE !', bg: '#1e293b', fg: '#ef4444' },
  { s: 0.533, side: -1, title: '! LASER GATE AHEAD !', bg: '#581c87', fg: '#f472b6' },
  { s: 0.629, side: 1, title: '! FIRE JETS AHEAD !', bg: '#7c2d12', fg: '#facc15' },
  { s: 0.709, side: -1, title: '! MOVING PLATFORMS !', bg: '#0f172a', fg: '#34d399' },
  { s: 0.844, side: 1, title: '! LIFT BRIDGE AHEAD !', bg: '#0f172a', fg: '#38bdf8' },
  { s: 0.878, side: -1, title: '! FINAL MEGA JUMP !', bg: '#b45309', fg: '#ffffff' },
];

export function createInitialKartObstacles(nowMs = Date.now()): KartObstaclesSnapshot {
  return {
    epochSec: Math.floor(nowMs / 1000),
    collapsingPlates: KART_COLLAPSING_PANELS.map((p) => ({
      id: p.id,
      state: 'solid',
      untilMs: 0,
    })),
  };
}

export function isTrackSampleInGap(sampleIdx: number): boolean {
  for (let i = 0; i < TRACK_GAP_SAMPLE_RANGES.length; i++) {
    const [a, b] = TRACK_GAP_SAMPLE_RANGES[i];
    if (sampleIdx >= a && sampleIdx < b) return true;
  }
  return false;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function wrappedDeltaS(a: number, b: number): number {
  let d = a - b;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

function sampleAtS(samples: KartTrackSample[], s: number): KartTrackSample {
  const w = s >= 0 && s < 1 ? s : ((s % 1) + 1) % 1;
  const idx = Math.floor(w * samples.length + 1e-9) % samples.length;
  return samples[idx];
}

// =========================================================================
// DETERMINISTIC OBSTACLE KINEMATICS
// =========================================================================

export interface PendulumEval {
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  headX: number;
  headY: number;
  headZ: number;
  angle: number;
  omegaCurr: number;
}

export function evalPendulumAt(
  def: PendulumDef,
  smp: KartTrackSample,
  simTimeSec: number,
  out: PendulumEval = { pivotX: 0, pivotY: 0, pivotZ: 0, headX: 0, headY: 0, headZ: 0, angle: 0, omegaCurr: 0 }
): PendulumEval {
  const theta = def.maxAngleRad * Math.sin(simTimeSec * def.omega + def.phase);
  const dTheta = def.maxAngleRad * def.omega * Math.cos(simTimeSec * def.omega + def.phase);
  const lat = Math.sin(theta) * def.armLength;
  const drop = Math.cos(theta) * def.armLength;
  out.pivotX = smp.x + smp.ux * def.pivotHeight;
  out.pivotY = smp.y + smp.uy * def.pivotHeight;
  out.pivotZ = smp.z + smp.uz * def.pivotHeight;
  out.headX = out.pivotX + smp.rx * lat - smp.ux * drop;
  out.headY = out.pivotY + smp.ry * lat - smp.uy * drop;
  out.headZ = out.pivotZ + smp.rz * lat - smp.uz * drop;
  out.angle = theta;
  out.omegaCurr = dTheta;
  return out;
}

export function evalRotatorAt(def: RotatorDef, simTimeSec: number): { angle: number; omega: number } {
  return { angle: simTimeSec * def.omega + def.phase, omega: def.omega };
}

export interface MovingBridgeEval {
  tiltRad: number;
  liftOffsetY: number;
  progress: number;
  surfaceYOffsetAt: (u: number) => number;
  slopeTan: number;
}

export function evalMovingBridgeAt(def: MovingBridgeDef, simTimeSec: number): MovingBridgeEval {
  const p = (((simTimeSec + def.phase) % def.period) + def.period) % def.period / def.period;
  if (def.kind === 'tilt') {
    // 0..0.40 flat (0 deg), 0.40..0.55 rises to 19 deg, 0.55..0.82 holds 19 deg ramp, 0.82..1.0 lowers back
    let frac = 0;
    if (p < 0.40) frac = 0;
    else if (p < 0.55) {
      const t = (p - 0.40) / 0.15;
      frac = t * t * (3 - 2 * t);
    } else if (p < 0.82) {
      frac = 1;
    } else {
      const t = 1 - (p - 0.82) / 0.18;
      frac = t * t * (3 - 2 * t);
    }
    const maxAngle = 0.33; // ~19 deg ramp!
    const tiltRad = frac * maxAngle;
    const bridgeLenM = (def.sEnd - def.sStart) * 2245.5;
    const sinA = Math.sin(tiltRad);
    const slopeTan = Math.tan(tiltRad);
    return {
      tiltRad,
      liftOffsetY: 0,
      progress: frac,
      slopeTan,
      surfaceYOffsetAt: (u: number) => clamp(u, 0, 1) * bridgeLenM * sinA,
    };
  } else {
    // Vertical Lift Bridge: 0..0.44 down at 0m, 0.44..0.58 rises +3.0m, 0.58..0.84 holds up, 0.84..1.0 lowers
    let frac = 0;
    if (p < 0.44) frac = 0;
    else if (p < 0.58) {
      const t = (p - 0.44) / 0.14;
      frac = t * t * (3 - 2 * t);
    } else if (p < 0.84) {
      frac = 1;
    } else {
      const t = 1 - (p - 0.84) / 0.16;
      frac = t * t * (3 - 2 * t);
    }
    const liftOffsetY = frac * 3.1;
    return {
      tiltRad: 0,
      liftOffsetY,
      progress: frac,
      slopeTan: 0,
      surfaceYOffsetAt: () => liftOffsetY,
    };
  }
}

export interface RollingBarrelEval {
  x: number;
  y: number;
  z: number;
  lat: number;
  latVel: number;
  rollAngle: number;
}

export function evalRollingBarrelAt(
  def: RollingBarrelDef,
  smp: KartTrackSample,
  simTimeSec: number,
  out: RollingBarrelEval = { x: 0, y: 0, z: 0, lat: 0, latVel: 0, rollAngle: 0 }
): RollingBarrelEval {
  const s = Math.sin(simTimeSec * def.omega + def.phase);
  const c = Math.cos(simTimeSec * def.omega + def.phase);
  const lat = def.maxLat * s;
  const latVel = def.maxLat * def.omega * c;
  out.x = smp.x + smp.rx * lat + smp.ux * def.radius;
  out.y = smp.y + smp.ry * lat + smp.uy * def.radius;
  out.z = smp.z + smp.rz * lat + smp.uz * def.radius;
  out.lat = lat;
  out.latVel = latVel;
  out.rollAngle = -lat / def.radius;
  return out;
}

export interface FallingRockEval {
  phase: 'idle' | 'warning' | 'falling' | 'landed' | 'shrinking';
  x: number;
  y: number;
  z: number;
  scale: number;
  warningIntensity: number;
  groundDistY: number;
}

export function evalFallingRockAt(
  def: FallingRockDef,
  smp: KartTrackSample,
  simTimeSec: number,
  out: FallingRockEval = { phase: 'idle', x: 0, y: 0, z: 0, scale: 0, warningIntensity: 0, groundDistY: 0 }
): FallingRockEval {
  const t = (((simTimeSec + def.phaseOffset) % def.cycleSec) + def.cycleSec) % def.cycleSec;
  const baseX = smp.x + smp.rx * def.lat;
  const baseY = smp.y + smp.ry * def.lat;
  const baseZ = smp.z + smp.rz * def.lat;

  const tWarnEnd = 1.25;
  const tFallEnd = 1.85;
  const tLandEnd = 3.75;
  const tShrinkEnd = 4.25;

  if (t < tWarnEnd) {
    out.phase = 'warning';
    out.groundDistY = def.dropHeight;
    out.scale = 1.0;
    out.warningIntensity = 0.5 + 0.5 * Math.sin(t * 14);
  } else if (t < tFallEnd) {
    out.phase = 'falling';
    const f = (t - tWarnEnd) / (tFallEnd - tWarnEnd);
    // Accelerating gravity drop with small impact bounce near f=1
    const yNorm = f < 0.82 ? 1 - (f / 0.82) * (f / 0.82) : Math.sin(((f - 0.82) / 0.18) * Math.PI) * 0.11;
    out.groundDistY = Math.max(def.radius * 0.78, yNorm * def.dropHeight + def.radius * 0.78);
    out.scale = 1.0;
    out.warningIntensity = 1.0;
  } else if (t < tLandEnd) {
    out.phase = 'landed';
    out.groundDistY = def.radius * 0.78;
    out.scale = 1.0;
    out.warningIntensity = 0.35;
  } else if (t < tShrinkEnd) {
    out.phase = 'shrinking';
    const f = 1 - (t - tLandEnd) / (tShrinkEnd - tLandEnd);
    out.groundDistY = def.radius * 0.78 * f;
    out.scale = Math.max(0.01, f);
    out.warningIntensity = 0;
  } else {
    out.phase = 'idle';
    out.groundDistY = def.dropHeight;
    out.scale = 0;
    out.warningIntensity = 0;
  }

  out.x = baseX + smp.ux * out.groundDistY;
  out.y = baseY + smp.uy * out.groundDistY;
  out.z = baseZ + smp.uz * out.groundDistY;
  return out;
}

export interface LaserGateEval {
  activeLane: 'left' | 'right';
  phase: 'warning' | 'active';
  pulse: number;
}

export function evalLaserGateAt(def: LaserGateDef, simTimeSec: number): LaserGateEval {
  const halfCycle = def.cycleSec * 0.5;
  const totalPos = (((simTimeSec + def.phaseOffset) % def.cycleSec) + def.cycleSec) % def.cycleSec;
  const activeLane: 'left' | 'right' = totalPos < halfCycle ? 'left' : 'right';
  const localT = totalPos % halfCycle;
  const warnDur = Math.min(0.85, halfCycle * 0.35);
  const phase: 'warning' | 'active' = localT < warnDur ? 'warning' : 'active';
  const pulse = 0.55 + 0.45 * Math.sin(simTimeSec * 22);
  return { activeLane, phase, pulse };
}

export interface CrusherBayEval {
  heightOffset: number;
  phase: 'up' | 'warning' | 'slam' | 'down' | 'retract';
}

export function evalCrusherBayAt(def: CrusherBayDef, simTimeSec: number): CrusherBayEval {
  const t = (((simTimeSec + def.phaseOffset) % def.cycleSec) + def.cycleSec) % def.cycleSec;
  const u = t / def.cycleSec;
  if (u < 0.36) {
    return { heightOffset: def.maxHeight, phase: 'up' };
  }
  if (u < 0.50) {
    const jitter = Math.sin(t * 42) * 0.08;
    return { heightOffset: def.maxHeight - 0.15 + jitter, phase: 'warning' };
  }
  if (u < 0.57) {
    const f = (u - 0.50) / 0.07;
    return { heightOffset: (1 - f * f) * (def.maxHeight - 0.15), phase: 'slam' };
  }
  if (u < 0.77) {
    return { heightOffset: 0, phase: 'down' };
  }
  const f = (u - 0.77) / 0.23;
  const smooth = f * f * (3 - 2 * f);
  return { heightOffset: smooth * def.maxHeight, phase: 'retract' };
}

export interface FireGrateEval {
  phase: 'idle' | 'warning' | 'active';
  intensity: number;
}

export function evalFireGrateAt(def: FireGrateDef, simTimeSec: number): FireGrateEval {
  const u = ((((simTimeSec + def.phaseOffset) % def.cycleSec) + def.cycleSec) % def.cycleSec) / def.cycleSec;
  if (u < 0.38) {
    return { phase: 'idle', intensity: 0 };
  }
  if (u < 0.60) {
    return { phase: 'warning', intensity: 0.4 + 0.6 * Math.sin(simTimeSec * 18) };
  }
  return { phase: 'active', intensity: 0.8 + 0.2 * Math.sin(simTimeSec * 28) };
}

export interface MovingPlatformEval {
  x: number;
  y: number;
  z: number;
  lat: number;
  latVel: number;
}

export function evalMovingPlatformAt(
  def: KartMovingPlatformDef,
  smp: KartTrackSample,
  simTimeSec: number,
  out: MovingPlatformEval = { x: 0, y: 0, z: 0, lat: 0, latVel: 0 }
): MovingPlatformEval {
  const mid = (def.minLat + def.maxLat) * 0.5;
  const amp = (def.maxLat - def.minLat) * 0.5;
  const s = Math.sin(simTimeSec * def.omega + def.phase);
  const c = Math.cos(simTimeSec * def.omega + def.phase);
  const lat = mid + amp * s;
  const latVel = amp * def.omega * c;
  out.x = smp.x + smp.rx * lat;
  out.y = smp.y + smp.ry * lat;
  out.z = smp.z + smp.rz * lat;
  out.lat = lat;
  out.latVel = latVel;
  return out;
}

// =========================================================================
// TRACK OBSTACLE SURFACE SUPPORT & COLLISION RESOLUTION
// =========================================================================

export interface ObstacleSupportQuery {
  supportY: number;
  inGap: boolean;
  launchSlope: number;
  carryVx: number;
  carryVz: number;
  activePlatformId: string | null;
  onWaterSlick: boolean;
  triggeredPlateId: string | null;
}

export function queryObstacleSupportY(
  x: number,
  y: number,
  z: number,
  smp: KartTrackSample,
  lateralOffset: number,
  groundY: number,
  simTimeSec: number,
  obsState: KartObstaclesSnapshot | undefined,
  samples: KartTrackSample[],
  out: ObstacleSupportQuery = {
    supportY: groundY,
    inGap: false,
    launchSlope: 0,
    carryVx: 0,
    carryVz: 0,
    activePlatformId: null,
    onWaterSlick: false,
    triggeredPlateId: null,
  }
): ObstacleSupportQuery {
  out.supportY = groundY;
  out.inGap = false;
  out.launchSlope = 0;
  out.carryVx = 0;
  out.carryVz = 0;
  out.activePlatformId = null;
  out.onWaterSlick = false;
  out.triggeredPlateId = null;

  const s = smp.s;
  const trackLenM = 2245.5;

  // 1. Water Slick Zones
  for (let i = 0; i < KART_WATER_SLICKS.length; i++) {
    const ws = KART_WATER_SLICKS[i];
    if (
      Math.abs(wrappedDeltaS(s, ws.sCenter)) <= ws.halfS &&
      lateralOffset >= ws.latMin &&
      lateralOffset <= ws.latMax &&
      Math.abs(y - groundY) < 0.75
    ) {
      out.onWaterSlick = true;
      break;
    }
  }

  // 2. Jump Ramps & Physical Gaps
  for (let i = 0; i < KART_JUMP_RAMPS.length; i++) {
    const jr = KART_JUMP_RAMPS[i];
    if (s >= jr.sStart && s <= jr.sLip) {
      if (lateralOffset >= jr.rampLatMin && lateralOffset <= jr.rampLatMax) {
        const u = (s - jr.sStart) / (jr.sLip - jr.sStart);
        // Smooth concave upward kicker curve
        const elev = jr.rampHeight * Math.pow(u, 1.35);
        const rampLenM = (jr.sLip - jr.sStart) * trackLenM;
        const slope = (jr.rampHeight * 1.35 * Math.pow(Math.max(0.05, u), 0.35)) / rampLenM;
        const rampY = groundY + elev;
        if (y >= groundY - 0.5 && y <= rampY + 2.2) {
          out.supportY = rampY;
          out.launchSlope = slope;
        }
        return out;
      }
    } else if (s > jr.sLip && s < jr.sGapEnd) {
      if (lateralOffset >= jr.catwalkLatMin && lateralOffset <= jr.catwalkLatMax) {
        out.supportY = groundY;
      } else {
        out.inGap = true;
        out.supportY = groundY - 3.35; // Emergency chasm floor below gap
      }
      return out;
    }
  }

  // 3. Moving Bridges (Tilting Drawbridge & Vertical Lift Bridge)
  for (let i = 0; i < KART_MOVING_BRIDGES.length; i++) {
    const mb = KART_MOVING_BRIDGES[i];
    if (s >= mb.sStart && s <= mb.sEnd) {
      if (lateralOffset >= mb.catwalkLatMin && lateralOffset <= mb.catwalkLatMax) {
        out.supportY = groundY;
        return out;
      }
      if (lateralOffset >= mb.bridgeLatMin && lateralOffset <= mb.bridgeLatMax) {
        const ev = evalMovingBridgeAt(mb, simTimeSec);
        const u = (s - mb.sStart) / (mb.sEnd - mb.sStart);
        const deckY = groundY + ev.surfaceYOffsetAt(u);
        if (mb.kind === 'lift' && ev.liftOffsetY > 0.75 && y < deckY - 0.65) {
          // Bridge is raised high above kart -> open chasm underneath
          out.inGap = true;
          out.supportY = groundY - 3.35;
        } else {
          out.supportY = deckY;
          out.launchSlope = ev.slopeTan;
        }
        return out;
      }
    }
  }

  // 4. Moving Platforms over Chasm Gap
  const pc = KART_MOVING_PLATFORM_CHASM;
  if (s >= pc.sGapStart && s <= pc.sGapEnd) {
    if (lateralOffset >= pc.catwalkLatMin && lateralOffset <= pc.catwalkLatMax) {
      out.supportY = groundY;
      return out;
    }
    for (let i = 0; i < KART_MOVING_PLATFORMS.length; i++) {
      const mp = KART_MOVING_PLATFORMS[i];
      if (Math.abs(wrappedDeltaS(s, mp.sCenter)) <= mp.halfS + 0.0004) {
        const pSmp = sampleAtS(samples, mp.sCenter);
        const ev = evalMovingPlatformAt(mp, pSmp, simTimeSec);
        if (Math.abs(lateralOffset - ev.lat) <= mp.halfW + 0.45) {
          out.supportY = groundY + 0.08;
          out.carryVx = pSmp.rx * ev.latVel;
          out.carryVz = pSmp.rz * ev.latVel;
          out.activePlatformId = mp.id;
          return out;
        }
      }
    }
    out.inGap = true;
    out.supportY = groundY - 3.35;
    return out;
  }

  // 5. Collapsing Road Panels
  for (let i = 0; i < KART_COLLAPSING_PANELS.length; i++) {
    const cp = KART_COLLAPSING_PANELS[i];
    if (s >= cp.sStart && s <= cp.sEnd && lateralOffset >= cp.latMin && lateralOffset <= cp.latMax) {
      const pSnap = obsState?.collapsingPlates.find((p) => p.id === cp.id);
      const pState = pSnap?.state ?? 'solid';
      if (pState === 'collapsed') {
        out.inGap = true;
        out.supportY = groundY - 3.35;
      } else {
        out.supportY = groundY;
        if (pState === 'solid' && Math.abs(y - groundY) < 0.85) {
          out.triggeredPlateId = cp.id;
        }
      }
      return out;
    }
  }

  // Unused x,z suppress lint
  void x;
  void z;
  return out;
}

const _pendEval: PendulumEval = { pivotX: 0, pivotY: 0, pivotZ: 0, headX: 0, headY: 0, headZ: 0, angle: 0, omegaCurr: 0 };
const _barrelEval: RollingBarrelEval = { x: 0, y: 0, z: 0, lat: 0, latVel: 0, rollAngle: 0 };
const _rockEval: FallingRockEval = { phase: 'idle', x: 0, y: 0, z: 0, scale: 0, warningIntensity: 0, groundDistY: 0 };

export interface DynamicObstacleBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  speed: number;
  hitHazard?: KartHazardKind | null;
  hazardSlowUntil?: number;
  spinVel?: number;
}

/**
 * Resolves physical kart collisions against all moving & timed track obstacles for one substep.
 */
export function resolveKartDynamicObstacles(
  body: DynamicObstacleBody,
  samples: KartTrackSample[],
  kartS: number,
  kartLat: number,
  trackGroundY: number,
  simTimeSec: number,
  nowMs: number,
  kartRadius: number
): void {
  const pushOutCircle = (ox: number, oz: number, radiusSum: number, knockVx: number, knockVz: number, hazard: KartHazardKind) => {
    const dx = body.x - ox;
    const dz = body.z - oz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= radiusSum * radiusSum) return false;
    const dist = Math.sqrt(distSq) || 0.01;
    const nx = dx / dist;
    const nz = dz / dist;
    const push = radiusSum - dist;
    body.x += nx * push;
    body.z += nz * push;

    const rvx = body.vx - knockVx;
    const rvz = body.vz - knockVz;
    const vn = rvx * nx + rvz * nz;
    if (vn < 0) {
      body.vx -= 1.35 * vn * nx;
      body.vz -= 1.35 * vn * nz;
    }
    body.vx += knockVx * 0.45;
    body.vz += knockVz * 0.45;
    body.speed = body.vx * -Math.sin(body.yaw) + body.vz * -Math.cos(body.yaw);
    body.hitHazard = hazard;
    body.spinVel = (body.spinVel ?? 0) + (nx * -Math.cos(body.yaw) - nz * -Math.sin(body.yaw)) * 4.5;
    return true;
  };

  // 1. Swinging Pendulums
  for (let i = 0; i < KART_PENDULUMS.length; i++) {
    const pd = KART_PENDULUMS[i];
    if (Math.abs(wrappedDeltaS(kartS, pd.s)) > 0.008) continue;
    const smp = sampleAtS(samples, pd.s);
    const ev = evalPendulumAt(pd, smp, simTimeSec, _pendEval);
    if (Math.abs(body.y + 0.65 - ev.headY) < pd.headRadius + 0.85) {
      const tangSpd = ev.omegaCurr * pd.armLength * Math.cos(ev.angle);
      pushOutCircle(ev.headX, ev.headZ, kartRadius + pd.headRadius, smp.rx * tangSpd, smp.rz * tangSpd, 'pendulum');
    }
  }

  // 2. Rotating Barriers
  for (let i = 0; i < KART_ROTATORS.length; i++) {
    const rot = KART_ROTATORS[i];
    if (Math.abs(wrappedDeltaS(kartS, rot.s)) > 0.009) continue;
    const smp = sampleAtS(samples, rot.s);
    if (Math.abs(body.y - smp.y) > 2.1) continue;
    const cx = smp.x + smp.rx * rot.lat;
    const cz = smp.z + smp.rz * rot.lat;
    const ev = evalRotatorAt(rot, simTimeSec);

    // Check center hub
    pushOutCircle(cx, cz, kartRadius + rot.hubRadius, 0, 0, 'rotator');

    // Check rotating hazard beam in local frame (matching Three.js rotation.y = +ev.angle)
    const dx = body.x - cx;
    const dz = body.z - cz;
    const cosA = Math.cos(ev.angle);
    const sinA = Math.sin(ev.angle);
    const lx = dx * cosA - dz * sinA;
    const lz = dx * sinA + dz * cosA;
    const clx = clamp(lx, -rot.armHalfLen, rot.armHalfLen);
    const clz = clamp(lz, -rot.armHalfThick, rot.armHalfThick);
    const dlx = lx - clx;
    const dlz = lz - clz;
    const dSq = dlx * dlx + dlz * dlz;
    if (dSq < kartRadius * kartRadius) {
      const dist = Math.sqrt(dSq) || 0.01;
      const lnx = dSq > 1e-6 ? dlx / dist : 0;
      const lnz = dSq > 1e-6 ? dlz / dist : (lz >= 0 ? 1 : -1);
      const wnx = lnx * cosA + lnz * sinA;
      const wnz = -lnx * sinA + lnz * cosA;
      const push = kartRadius - dist;
      body.x += wnx * push;
      body.z += wnz * push;

      // Tangential sweep velocity of spinning bar (+Y rotation)
      const sweepVx = ev.omega * dz;
      const sweepVz = -ev.omega * dx;
      const vn = (body.vx - sweepVx) * wnx + (body.vz - sweepVz) * wnz;
      if (vn < 0) {
        body.vx -= 1.25 * vn * wnx;
        body.vz -= 1.25 * vn * wnz;
      }
      body.vx += sweepVx * 0.45;
      body.vz += sweepVz * 0.45;
      body.speed = body.vx * -Math.sin(body.yaw) + body.vz * -Math.cos(body.yaw);
      body.hitHazard = 'rotator';
      body.spinVel = (body.spinVel ?? 0) + Math.sign(ev.omega) * 4.8;
    }
  }

  // 3. Rolling Barrels
  for (let i = 0; i < KART_ROLLING_BARRELS.length; i++) {
    const rb = KART_ROLLING_BARRELS[i];
    if (Math.abs(wrappedDeltaS(kartS, rb.s)) > 0.008) continue;
    const smp = sampleAtS(samples, rb.s);
    const ev = evalRollingBarrelAt(rb, smp, simTimeSec, _barrelEval);
    if (Math.abs(body.y + 0.5 - ev.y) < rb.radius + 0.85) {
      // Oriented box/capsule check along barrel axis (tangent T) vs lateral radius
      const dx = body.x - ev.x;
      const dz = body.z - ev.z;
      const alongT = dx * smp.tx + dz * smp.tz;
      const clampedT = clamp(alongT, -rb.halfLen, rb.halfLen);
      const closestX = ev.x + smp.tx * clampedT;
      const closestZ = ev.z + smp.tz * clampedT;
      pushOutCircle(
        closestX,
        closestZ,
        kartRadius + rb.radius,
        smp.rx * ev.latVel,
        smp.rz * ev.latVel,
        'barrel'
      );
    }
  }

  // 4. Falling Rocks
  for (let i = 0; i < KART_FALLING_ROCKS.length; i++) {
    const fr = KART_FALLING_ROCKS[i];
    if (Math.abs(wrappedDeltaS(kartS, fr.s)) > 0.009) continue;
    const smp = sampleAtS(samples, fr.s);
    const ev = evalFallingRockAt(fr, smp, simTimeSec, _rockEval);
    if (ev.phase === 'falling' || ev.phase === 'landed' || ev.phase === 'shrinking') {
      const effR = fr.radius * ev.scale;
      if (effR > 0.35 && Math.abs(body.y + 0.65 - ev.y) < effR + 0.85) {
        if (pushOutCircle(ev.x, ev.z, kartRadius + effR, 0, 0, 'rock')) {
          body.vx *= 0.68;
          body.vz *= 0.68;
          body.speed *= 0.68;
          body.hazardSlowUntil = Math.max(body.hazardSlowUntil ?? 0, nowMs + 650);
        }
      }
    }
  }

  // 5. Laser Gates
  for (let i = 0; i < KART_LASER_GATES.length; i++) {
    const lg = KART_LASER_GATES[i];
    const ds = wrappedDeltaS(kartS, lg.s);
    if (Math.abs(ds) > 0.0025) continue;
    const smp = sampleAtS(samples, lg.s);
    if (Math.abs(body.y - smp.y) > 2.2) continue;
    const ev = evalLaserGateAt(lg, simTimeSec);
    if (ev.phase === 'active') {
      const inHitLane = ev.activeLane === 'left' ? kartLat < 0.25 : kartLat > -0.25;
      if (inHitLane && (body.hazardSlowUntil ?? 0) < nowMs) {
        body.hazardSlowUntil = nowMs + 750;
        body.vx *= 0.55;
        body.vz *= 0.55;
        body.speed *= 0.55;
        body.spinVel = (body.spinVel ?? 0) + (ev.activeLane === 'left' ? 5.2 : -5.2);
        body.hitHazard = 'laser';
      }
    }
  }

  // 6. Crusher Machines
  for (let i = 0; i < KART_CRUSHERS.length; i++) {
    const cr = KART_CRUSHERS[i];
    if (Math.abs(wrappedDeltaS(kartS, cr.s)) > 0.008) continue;
    const smp = sampleAtS(samples, cr.s);
    const ev = evalCrusherBayAt(cr, simTimeSec);
    const blockBottomY = trackGroundY + ev.heightOffset;
    if (blockBottomY >= body.y + 1.15) continue; // Safe clearance overhead!

    const cx = smp.x + smp.rx * cr.lat;
    const cz = smp.z + smp.rz * cr.lat;
    const dx = body.x - cx;
    const dz = body.z - cz;
    const localLat = dx * smp.rx + dz * smp.rz;
    const localLong = dx * smp.tx + dz * smp.tz;

    const clLat = clamp(localLat, -cr.halfW, cr.halfW);
    const clLong = clamp(localLong, -cr.halfD, cr.halfD);
    const dLat = localLat - clLat;
    const dLong = localLong - clLong;
    const dSq = dLat * dLat + dLong * dLong;

    if (dSq < kartRadius * kartRadius) {
      let nLat = 0;
      let nLong = 0;
      let push = 0;
      if (dSq > 1e-6) {
        const dist = Math.sqrt(dSq);
        nLat = dLat / dist;
        nLong = dLong / dist;
        push = kartRadius - dist;
      } else {
        // Caught directly underneath during slam -> eject laterally to nearest gap between crushers!
        nLat = localLat >= 0 ? 1 : -1;
        push = cr.halfW + kartRadius - Math.abs(localLat) + 0.15;
      }
      const wnx = smp.rx * nLat + smp.tx * nLong;
      const wnz = smp.rz * nLat + smp.tz * nLong;
      body.x += wnx * push;
      body.z += wnz * push;

      const vn = body.vx * wnx + body.vz * wnz;
      if (vn < 0) {
        body.vx -= 1.25 * vn * wnx;
        body.vz -= 1.25 * vn * wnz;
      }
      if (ev.phase === 'slam' || ev.phase === 'down') {
        body.vx *= 0.65;
        body.vz *= 0.65;
        body.hazardSlowUntil = Math.max(body.hazardSlowUntil ?? 0, nowMs + 600);
      }
      body.speed = body.vx * -Math.sin(body.yaw) + body.vz * -Math.cos(body.yaw);
      body.hitHazard = 'crusher';
    }
  }

  // 7. Fire Zones
  for (let i = 0; i < KART_FIRE_GRATES.length; i++) {
    const fg = KART_FIRE_GRATES[i];
    if (Math.abs(wrappedDeltaS(kartS, fg.s)) > 0.008) continue;
    const smp = sampleAtS(samples, fg.s);
    const ev = evalFireGrateAt(fg, simTimeSec);
    if (ev.phase !== 'active') continue;
    const fx = smp.x + smp.rx * fg.lat;
    const fy = smp.y + smp.ry * fg.lat;
    const fz = smp.z + smp.rz * fg.lat;
    if (Math.abs(body.y - fy) < 2.2 && Math.hypot(body.x - fx, body.z - fz) < fg.radius + kartRadius * 0.75) {
      if ((body.hazardSlowUntil ?? 0) < nowMs) {
        body.hazardSlowUntil = nowMs + 800;
        body.vx *= 0.58;
        body.vz *= 0.58;
        body.speed *= 0.58;
        body.spinVel = (body.spinVel ?? 0) + (kartLat >= fg.lat ? 5.5 : -5.5);
        body.hitHazard = 'fire';
      }
    }
  }
}

/**
 * Authoritative collapsing road state machine stepped on server (MP) or locally (Explore/Practice).
 * Returns true if any collapsing panel transitioned state.
 */
export function stepKartObstaclesSimulation(
  obsState: KartObstaclesSnapshot,
  samples: KartTrackSample[],
  karts: ReadonlyArray<{ x: number; y: number; z: number; driverId: string | null; lastSampleIdx?: number }>,
  nowMs: number,
  allowAllDrivers = false
): boolean {
  let changed = false;

  // Advance existing warning / collapsed timers
  for (let i = 0; i < obsState.collapsingPlates.length; i++) {
    const plate = obsState.collapsingPlates[i];
    if (plate.state === 'warning' && nowMs >= plate.untilMs) {
      plate.state = 'collapsed';
      plate.untilMs = nowMs + 2500;
      changed = true;
    } else if (plate.state === 'collapsed' && nowMs >= plate.untilMs) {
      plate.state = 'solid';
      plate.untilMs = 0;
      changed = true;
    }
  }

  // Trigger solid panels when an active kart drives onto them
  for (let k = 0; k < karts.length; k++) {
    const kart = karts[k];
    if (!allowAllDrivers && !kart.driverId) continue;

    for (let i = 0; i < KART_COLLAPSING_PANELS.length; i++) {
      const def = KART_COLLAPSING_PANELS[i];
      const plate = obsState.collapsingPlates[i];
      if (!plate || plate.state !== 'solid') continue;

      const midS = (def.sStart + def.sEnd) * 0.5;
      const smp = sampleAtS(samples, midS);
      if (Math.abs(kart.y - smp.y) > 2.2) continue;

      const dx = kart.x - smp.x;
      const dz = kart.z - smp.z;
      const alongM = dx * smp.tx + dz * smp.tz;
      const halfLenM = (def.sEnd - def.sStart) * 2245.5 * 0.5 + 1.0;
      if (Math.abs(alongM) > halfLenM) continue;

      const lat = dx * smp.rx + dz * smp.rz;
      if (lat >= def.latMin - 0.5 && lat <= def.latMax + 0.5) {
        plate.state = 'warning';
        plate.untilMs = nowMs + 850;
        changed = true;
      }
    }
  }

  return changed;
}
