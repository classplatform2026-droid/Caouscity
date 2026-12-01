import { getRapidsWaterSurfaceY, queryRapidsChannel } from './rapidsData.ts';

export type WaterBodyKind = 'pond' | 'fountain' | 'rapids';

export const POND_CENTER_X = 13.0;
export const POND_CENTER_Z = -35.0;
export const POND_HALF_W = 6.5;
export const POND_HALF_D = 6.5;
export const POND_SURFACE_Y = -0.08;
export const POND_SHALLOW_DEPTH = 0.14;
export const POND_MAX_EXTRA_DEPTH = 1.42;

export const FOUNTAIN_CENTER_X = 0.0;
export const FOUNTAIN_CENTER_Z = 0.0;
export const FOUNTAIN_INNER_R = 1.05;
export const FOUNTAIN_OUTER_R = 3.05;
export const FOUNTAIN_FLOOR_Y = 0.77;
export const FOUNTAIN_SURFACE_Y = 0.96;

export interface WaterQueryResult {
  inZoneXZ: boolean;
  inWater: boolean;
  body: WaterBodyKind | null;
  surfaceY: number;
  bedY: number;
  depth: number;
  submergedDepth: number;
  submersion: number;
  flowVx: number;
  flowVy: number;
  flowVz: number;
}

export interface WaterBodyPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Smoothly sloped underwater bed for the City Park Pond (x: 6.5..19.5, z: -41.5..-28.5).
 * Matches both server/client collision terrain height and the 3D pond basin geometry.
 */
export function getPondBedHeightAt(x: number, z: number): number {
  const dx = Math.abs(x - POND_CENTER_X);
  const dz = Math.abs(z - POND_CENTER_Z);
  if (dx > POND_HALF_W || dz > POND_HALF_D) return 0;

  const margin = Math.min(POND_HALF_W - dx, POND_HALF_D - dz);
  const t = clamp(margin / 2.4, 0, 1);
  const smooth = t * t * (3 - 2 * t);
  return -(POND_SHALLOW_DEPTH + smooth * POND_MAX_EXTRA_DEPTH);
}

/**
 * Analytical surface wave height for the City Park Pond (matches vertex shader).
 */
export function getPondWaveHeightAt(x: number, z: number, timeSec: number): number {
  const w1 = 0.022 * Math.sin(x * 1.15 + timeSec * 2.1) * Math.cos(z * 1.05 - timeSec * 1.7);
  const w2 = 0.014 * Math.sin((x - z) * 1.8 + timeSec * 2.9);
  return POND_SURFACE_Y + w1 + w2;
}

/**
 * Analytical surface ripple height for the Central Plaza Fountain basin.
 */
export function getFountainWaveHeightAt(
  x: number,
  z: number,
  timeSec: number,
  burstActive = false
): number {
  const r = Math.hypot(x - FOUNTAIN_CENTER_X, z - FOUNTAIN_CENTER_Z);
  const amp = burstActive ? 0.042 : 0.015;
  return FOUNTAIN_SURFACE_Y + amp * Math.sin(r * 7.5 - timeSec * 6.5);
}

export function createEmptyWaterQuery(): WaterQueryResult {
  return {
    inZoneXZ: false,
    inWater: false,
    body: null,
    surfaceY: 0,
    bedY: 0,
    depth: 0,
    submergedDepth: 0,
    submersion: 0,
    flowVx: 0,
    flowVy: 0,
    flowVz: 0,
  };
}

const _defaultWaterOut = createEmptyWaterQuery();

/**
 * Queries any water body (City Park Pond, Central Plaza Fountain, or West Water Rapids)
 * at world point `(x, yFeet, z)` at `timeSec`. Supports passing a pre-allocated `out` object for zero-GC loops.
 */
export function queryWaterAt(
  x: number,
  yFeet: number,
  z: number,
  timeSec: number,
  fountainBurstActive = false,
  out: WaterQueryResult = _defaultWaterOut
): WaterQueryResult {
  out.inZoneXZ = false;
  out.inWater = false;
  out.body = null;
  out.surfaceY = 0;
  out.bedY = 0;
  out.depth = 0;
  out.submergedDepth = 0;
  out.submersion = 0;
  out.flowVx = 0;
  out.flowVy = 0;
  out.flowVz = 0;

  // 1. City Park Pond (x: 6.5..19.5, z: -41.5..-28.5)
  const pondDx = x - POND_CENTER_X;
  const pondDz = z - POND_CENTER_Z;
  if (Math.abs(pondDx) <= POND_HALF_W && Math.abs(pondDz) <= POND_HALF_D) {
    const bedY = getPondBedHeightAt(x, z);
    const surfaceY = getPondWaveHeightAt(x, z, timeSec);
    // Keep players/objects walking dry on top of the bridge (y >= 0.25) unaffected
    out.inZoneXZ = true;
    out.body = 'pond';
    out.surfaceY = surfaceY;
    out.bedY = bedY;
    out.depth = Math.max(0, surfaceY - bedY);

    // Gentle clockwise circulation + soft upwelling near the geyser vent at (10, -31)
    const r = Math.hypot(pondDx, pondDz);
    if (r > 0.35) {
      out.flowVx = (-pondDz / r) * 0.45;
      out.flowVz = (pondDx / r) * 0.45;
    }
    const geyserDist = Math.hypot(x - 10.0, z + 31.0);
    if (geyserDist < 1.8) {
      out.flowVy = (1 - geyserDist / 1.8) * 1.4;
    }

    const subDepth = Math.max(0, surfaceY - yFeet);
    out.submergedDepth = subDepth;
    out.inWater = subDepth > 0.025;
    out.submersion = clamp(subDepth / 1.45, 0, 1);
    return out;
  }

  // 2. Central Town Square Banana-Duck Fountain (x=0, z=0, r <= 3.05, basin floor y=0.77)
  const fDx = x - FOUNTAIN_CENTER_X;
  const fDz = z - FOUNTAIN_CENTER_Z;
  const fR = Math.hypot(fDx, fDz);
  if (fR <= FOUNTAIN_OUTER_R && yFeet >= 0.45 && yFeet <= 3.6) {
    const surfaceY = getFountainWaveHeightAt(x, z, timeSec, fountainBurstActive);
    out.inZoneXZ = true;
    out.body = 'fountain';
    out.surfaceY = surfaceY;
    out.bedY = FOUNTAIN_FLOOR_Y;
    out.depth = Math.max(0, surfaceY - FOUNTAIN_FLOOR_Y);

    if (fR > 0.2) {
      const radialSpd = fountainBurstActive ? 2.4 : 0.85;
      out.flowVx = (fDx / fR) * radialSpd;
      out.flowVz = (fDz / fR) * radialSpd;
    }
    if (fountainBurstActive) {
      out.flowVy = 9.5;
    }

    const subDepth = Math.max(0, surfaceY - yFeet);
    out.submergedDepth = subDepth;
    out.inWater = subDepth > 0.015;
    out.submersion = clamp(subDepth / 1.25, 0, 1);
    return out;
  }

  // 3. Extreme Water Rapids River Channel (x <= -78.5)
  if (x <= -78.5) {
    const q = queryRapidsChannel(x, z);
    if (
      Math.abs(q.lateralOffset) <= q.halfWidth + 0.35 &&
      yFeet <= q.centerY + 2.8 &&
      yFeet >= q.centerY - 3.2
    ) {
      const surfaceY = getRapidsWaterSurfaceY(q.centerY, q.s, q.lateralOffset, q.waveAmp, timeSec);
      const bedY = q.centerY - 1.85;
      out.inZoneXZ = true;
      out.body = 'rapids';
      out.surfaceY = surfaceY;
      out.bedY = bedY;
      out.depth = Math.max(0, surfaceY - bedY);

      let fVx = q.tangentX * q.flowSpeed;
      let fVy = q.tangentY * q.flowSpeed;
      let fVz = q.tangentZ * q.flowSpeed;
      if (q.whirlpool > 0.1) {
        const swirl = q.whirlpool * 3.8;
        fVx += q.rightX * Math.sin(timeSec * 2.5 + q.s * 30) * swirl;
        fVz += q.rightZ * Math.sin(timeSec * 2.5 + q.s * 30) * swirl;
      }
      out.flowVx = fVx;
      out.flowVy = fVy;
      out.flowVz = fVz;

      const subDepth = Math.max(0, surfaceY - yFeet);
      out.submergedDepth = subDepth;
      out.inWater = subDepth > 0.025;
      out.submersion = clamp(subDepth / 1.45, 0, 1);
      return out;
    }
  }

  return out;
}

/**
 * Applies realistic buoyancy, fluid damping, water current push, and swim/surface-exit thrust
 * to a player PhysicsState for one sub-step `dt`.
 */
export function applyPlayerWaterPhysics(
  state: WaterBodyPhysicsState,
  water: WaterQueryResult,
  dt: number,
  gravity: number,
  jumpHeld: boolean,
  fountainBurstActive: boolean
): void {
  if (!water.inWater) return;

  // 1. Archimedian buoyancy proportional to submerged body height (~1.12m neutral chest draft)
  const draftRatio = clamp(water.submergedDepth / 1.12, 0, 1.55);
  const buoyantAccel = gravity * draftRatio;
  state.vy += buoyantAccel * dt;

  // 2. Vertical fluid damping (prevents harsh fall spikes & bouncy bobbing)
  const vertDamp = Math.exp(-(2.4 + water.submersion * 4.2) * dt);
  state.vy *= vertDamp;

  // 3. Horizontal hydrodynamic drag & gentle wave-surface coupling
  const horizDamp = Math.exp(-1.55 * water.submersion * dt);
  state.vx *= horizDamp;
  state.vz *= horizDamp;

  // 4. Water current push (pond eddy, fountain outward jet, or rapids river current)
  const currentCoupling = water.body === 'rapids' ? 4.2 : 2.0;
  const blend = Math.min(1, currentCoupling * dt);
  state.vx += water.flowVx * blend * Math.max(0.35, water.submersion);
  state.vz += water.flowVz * blend * Math.max(0.35, water.submersion);

  if (water.body === 'fountain' && fountainBurstActive) {
    state.vy = Math.max(state.vy, 10.5);
    state.grounded = false;
  } else if (water.flowVy > 0.2) {
    state.vy += water.flowVy * dt * 2.5;
  }

  // 5. Swimming upward / jumping out onto shore, bridge, or fountain rim
  if (jumpHeld) {
    if (water.submergedDepth < 0.78) {
      // Near surface / shallow wading: crisp leap to climb out over rim/shore/bridge
      state.vy = Math.max(state.vy, 9.6);
      state.grounded = false;
    } else {
      // Deep swimming: smooth buoyant swim stroke upward toward surface
      state.vy = Math.min(5.6, state.vy + 22.0 * dt);
      state.grounded = false;
    }
  }
}
