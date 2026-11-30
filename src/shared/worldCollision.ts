import {
  ARENA_HALF_SIZE,
  CYLINDER_COLLIDERS,
  DOORS,
  MAP_BOXES,
  MOVING_PLATFORMS,
  PROP_BOX_COLLIDERS,
  PYRAMID_ROOF_COLLIDERS,
  RAMPS,
  getMovingPlatformBox,
  getTerrainHeightAt,
} from './chaosCityData.ts';
import type {
  BoxCollider,
  CylinderCollider,
  PyramidRoofCollider,
  RampCollider,
} from './chaosCityData.ts';
import {
  RIDE_STATIC_BOXES,
  RIDE_STATIC_CYLINDERS,
  RIDE_STATIC_RAMPS,
} from './ridesData.ts';

export const COLLIDER_PLAYER_RADIUS = 0.55;
export const COLLIDER_PLAYER_HEIGHT = 1.85;

export const ALL_STATIC_BOXES: BoxCollider[] = [
  ...MAP_BOXES,
  ...PROP_BOX_COLLIDERS,
  ...RIDE_STATIC_BOXES,
];
export const ALL_RAMPS: RampCollider[] = [...RAMPS, ...RIDE_STATIC_RAMPS];
export const ALL_CYLINDERS: CylinderCollider[] = [...CYLINDER_COLLIDERS, ...RIDE_STATIC_CYLINDERS];

export interface ActorCylinder {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
}

export interface PhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
}

export interface StepPhysicsOptions {
  worldTimeSec: number;
  dt: number;
  doorClosedMask: Record<string, boolean>;
  actors?: ActorCylinder[];
  bounceFactor?: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function circleIntersectsBoxXZ(px: number, pz: number, r: number, box: BoxCollider): boolean {
  const halfW = box.w * 0.5;
  const halfD = box.d * 0.5;
  const cx = clamp(px, box.x - halfW, box.x + halfW);
  const cz = clamp(pz, box.z - halfD, box.z + halfD);
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz < r * r;
}

export function getRampHeightAt(px: number, pz: number, r: RampCollider): number {
  let t = 0;
  if (r.dir === '+x') t = (px - (r.x - r.w * 0.5)) / r.w;
  else if (r.dir === '-x') t = (r.x + r.w * 0.5 - px) / r.w;
  else if (r.dir === '+z') t = (pz - (r.z - r.d * 0.5)) / r.d;
  else t = (r.z + r.d * 0.5 - pz) / r.d;
  return r.y + clamp(t, 0, 1) * r.height;
}

export function getPyramidRoofHeightAt(px: number, pz: number, p: PyramidRoofCollider): number | null {
  const halfW = p.w * 0.44;
  const halfD = p.d * 0.44;
  const nx = Math.abs(px - p.x) / halfW;
  const nz = Math.abs(pz - p.z) / halfD;
  const u = Math.max(nx, nz);
  if (u > 1) return null;
  return p.y + (1 - u) * p.h;
}

export function buildFrameColliders(
  worldTimeSec: number,
  doorClosedMask: Record<string, boolean>
): { boxes: BoxCollider[]; movingMap: Map<string, BoxCollider> } {
  const boxes: BoxCollider[] = [...ALL_STATIC_BOXES];
  const movingMap = new Map<string, BoxCollider>();

  for (const mp of MOVING_PLATFORMS) {
    const box = getMovingPlatformBox(mp, worldTimeSec);
    boxes.push(box);
    movingMap.set(mp.id, box);
  }

  for (const d of DOORS) {
    // Closed by default if undefined or true
    const closed = doorClosedMask[d.id] !== false;
    if (closed) {
      boxes.push({
        id: d.id,
        x: d.x,
        y: d.y,
        z: d.z,
        w: d.w,
        h: d.h,
        d: d.d,
        kind: 'building',
      });
    }
  }

  return { boxes, movingMap };
}

function getStepUpLimit(box: BoxCollider): number {
  if (box.kind === 'step') return 0.78;
  if (box.kind === 'ground' || box.kind === 'roof') return 0.38;
  return 0;
}

function hasHeadroom(
  px: number,
  targetY: number,
  pz: number,
  radius: number,
  height: number,
  boxes: BoxCollider[],
  ignoreBoxId?: string
): boolean {
  const headTop = targetY + height;
  for (const b of boxes) {
    if (b.id === ignoreBoxId || b.kind === 'ground' || b.kind === 'waterbed') continue;
    if (b.y + b.h <= targetY + 0.08 || b.y >= headTop - 0.04) continue;
    if (circleIntersectsBoxXZ(px, pz, radius, b)) {
      return false;
    }
  }
  return true;
}

function resolveCircleVsBoxXZ(
  state: PhysicsState,
  box: BoxCollider,
  radius: number
): boolean {
  const minX = box.x - box.w * 0.5;
  const maxX = box.x + box.w * 0.5;
  const minZ = box.z - box.d * 0.5;
  const maxZ = box.z + box.d * 0.5;

  const cx = clamp(state.x, minX, maxX);
  const cz = clamp(state.z, minZ, maxZ);
  const dx = state.x - cx;
  const dz = state.z - cz;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const push = radius - dist;
    state.x += nx * push;
    state.z += nz * push;
    // Remove inward velocity component without bouncing
    const vn = state.vx * nx + state.vz * nz;
    if (vn < 0) {
      state.vx -= vn * nx;
      state.vz -= vn * nz;
    }
  } else {
    // Center is inside the box (e.g. door closed on player or corner overlap): push out nearest edge
    const leftPen = state.x - minX;
    const rightPen = maxX - state.x;
    const topPen = state.z - minZ;
    const bottomPen = maxZ - state.z;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
    if (minPen === leftPen) {
      state.x = minX - radius;
      if (state.vx > 0) state.vx = 0;
    } else if (minPen === rightPen) {
      state.x = maxX + radius;
      if (state.vx < 0) state.vx = 0;
    } else if (minPen === topPen) {
      state.z = minZ - radius;
      if (state.vz > 0) state.vz = 0;
    } else {
      state.z = maxZ + radius;
      if (state.vz < 0) state.vz = 0;
    }
  }
  return true;
}

function resolveCircleVsCylinderXZ(
  state: PhysicsState,
  cx: number,
  cz: number,
  combinedRadius: number
): boolean {
  const dx = state.x - cx;
  const dz = state.z - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= combinedRadius * combinedRadius) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const push = combinedRadius - dist;
    state.x += nx * push;
    state.z += nz * push;
    const vn = state.vx * nx + state.vz * nz;
    if (vn < 0) {
      state.vx -= vn * nx;
      state.vz -= vn * nz;
    }
  } else {
    state.x += combinedRadius;
    if (state.vx < 0) state.vx = 0;
  }
  return true;
}

/**
 * Advances one sub-step of authoritative player physics & collision.
 * Callers should split large dt into substeps so displacement per step stays <= ~0.22m.
 */
export function stepPlayerSubstep(state: PhysicsState, opts: StepPhysicsOptions): void {
  const { worldTimeSec, dt, doorClosedMask, actors } = opts;
  const { boxes, movingMap } = buildFrameColliders(worldTimeSec, doorClosedMask);
  const wasGrounded = state.grounded;
  const prevY = state.y;

  // 0. Carry player horizontally & vertically when standing on a moving platform
  if (wasGrounded) {
    for (const mp of MOVING_PLATFORMS) {
      const boxNow = movingMap.get(mp.id);
      if (!boxNow) continue;
      const boxTop = boxNow.y + boxNow.h;
      if (
        Math.abs(state.y - boxTop) <= 0.14 &&
        circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS * 0.85, boxNow)
      ) {
        const boxPrev = getMovingPlatformBox(mp, worldTimeSec - dt);
        state.x += boxNow.x - boxPrev.x;
        state.y += boxNow.y - boxPrev.y;
        state.z += boxNow.z - boxPrev.z;
        break;
      }
    }
  }

  // 1. Horizontal movement
  state.x += state.vx * dt;
  state.z += state.vz * dt;

  // 2. Multi-pass XZ circle-vs-world separation + valid step-up
  for (let pass = 0; pass < 3; pass++) {
    for (const box of boxes) {
      if (box.kind === 'ground' || box.kind === 'waterbed') continue;
      const boxTop = box.y + box.h;
      if (state.y >= boxTop - 0.04 || state.y + COLLIDER_PLAYER_HEIGHT <= box.y + 0.04) {
        continue;
      }

      if (!circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS, box)) {
        continue;
      }

      // If walking along a ramp whose top meets this box's top surface, allow seamless slope transition
      let onConnectingRamp = false;
      for (const r of ALL_RAMPS) {
        if (Math.abs(boxTop - (r.y + r.height)) > 0.15) continue;
        const halfRW = r.w * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
        const halfRD = r.d * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
        if (Math.abs(state.x - r.x) <= halfRW && Math.abs(state.z - r.z) <= halfRD) {
          const rampSurfY = getRampHeightAt(state.x, state.z, r);
          if (state.y >= rampSurfY - 0.68 && boxTop - rampSurfY <= 0.9) {
            onConnectingRamp = true;
            break;
          }
        }
      }
      if (onConnectingRamp) {
        continue;
      }

      const stepLimit = getStepUpLimit(box);
      const stepDelta = boxTop - state.y;
      if (
        pass === 0 &&
        stepLimit > 0 &&
        stepDelta > 0 &&
        stepDelta <= stepLimit &&
        state.vy <= 2.5 &&
        hasHeadroom(state.x, boxTop, state.z, COLLIDER_PLAYER_RADIUS * 0.72, COLLIDER_PLAYER_HEIGHT, boxes, box.id)
      ) {
        state.y = boxTop;
        if (state.vy < 0) state.vy = 0;
        state.grounded = true;
        continue;
      }

      resolveCircleVsBoxXZ(state, box, COLLIDER_PLAYER_RADIUS);
    }

    // Solid side/back walls for ramps when player is underneath/below ramp surface
    for (const r of ALL_RAMPS) {
      if (state.y + COLLIDER_PLAYER_HEIGHT <= r.y + 0.05) continue;
      const rampBox: BoxCollider = {
        id: r.id,
        x: r.x,
        y: r.y,
        z: r.z,
        w: r.w,
        h: r.height,
        d: r.d,
        kind: 'building',
      };
      if (!circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS, rampBox)) continue;
      const rampSurfY = getRampHeightAt(state.x, state.z, r);
      if (state.y < rampSurfY - 0.65) {
        resolveCircleVsBoxXZ(state, rampBox, COLLIDER_PLAYER_RADIUS);
      }
    }

    // Solid cylindrical props, tree trunks, rocks, silo, gazebo pillars, tower spine
    for (const cyl of ALL_CYLINDERS) {
      const cylTop = cyl.y + cyl.h;
      if (state.y >= cylTop - 0.04 || state.y + COLLIDER_PLAYER_HEIGHT <= cyl.y + 0.04) {
        continue;
      }
      const distSq = (state.x - cyl.x) * (state.x - cyl.x) + (state.z - cyl.z) * (state.z - cyl.z);
      const comb = cyl.r + COLLIDER_PLAYER_RADIUS;
      if (distSq >= comb * comb) continue;

      if (pass === 0 && cyl.walkable && cylTop - state.y <= 0.35 && state.vy <= 2.5) {
        if (hasHeadroom(state.x, cylTop, state.z, COLLIDER_PLAYER_RADIUS * 0.72, COLLIDER_PLAYER_HEIGHT, boxes)) {
          state.y = cylTop;
          if (state.vy < 0) state.vy = 0;
          state.grounded = true;
          continue;
        }
      }

      resolveCircleVsCylinderXZ(state, cyl.x, cyl.z, comb);
    }

    // Player-to-player & player-to-dummy solid separation
    if (actors) {
      for (const actor of actors) {
        if (state.y >= actor.y + actor.h - 0.1 || state.y + COLLIDER_PLAYER_HEIGHT <= actor.y + 0.1) {
          continue;
        }
        resolveCircleVsCylinderXZ(state, actor.x, actor.z, COLLIDER_PLAYER_RADIUS + actor.r);
      }
    }
  }

  // Clamp strictly inside playable perimeter fences (±58.5m)
  const bound = ARENA_HALF_SIZE - COLLIDER_PLAYER_RADIUS - 0.25;
  if (state.x < -bound) {
    state.x = -bound;
    if (state.vx < 0) state.vx = 0;
  } else if (state.x > bound) {
    state.x = bound;
    if (state.vx > 0) state.vx = 0;
  }
  if (state.z < -bound) {
    state.z = -bound;
    if (state.vz < 0) state.vz = 0;
  } else if (state.z > bound) {
    state.z = bound;
    if (state.vz > 0) state.vz = 0;
  }

  // 3. Vertical movement & swept landing / ceiling resolution
  state.y += state.vy * dt;
  state.grounded = false;

  // Ceiling collision when rising
  if (state.vy > 0) {
    const prevTop = prevY + COLLIDER_PLAYER_HEIGHT;
    const nextTop = state.y + COLLIDER_PLAYER_HEIGHT;
    for (const box of boxes) {
      if (box.kind === 'ground' || box.kind === 'waterbed') continue;
      if (prevTop <= box.y + 0.16 && nextTop >= box.y) {
        if (circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS * 0.78, box)) {
          state.y = box.y - COLLIDER_PLAYER_HEIGHT - 0.005;
          state.vy = 0;
          break;
        }
      }
    }
  }

  // Compute highest valid supporting floor at (x, z)
  let supportY = getTerrainHeightAt(state.x, state.z);

  for (const r of ALL_RAMPS) {
    const halfW = r.w * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
    const halfD = r.d * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
    if (Math.abs(state.x - r.x) <= halfW && Math.abs(state.z - r.z) <= halfD) {
      const rampSurfY = getRampHeightAt(state.x, state.z, r);
      if (prevY >= rampSurfY - 0.68 && rampSurfY > supportY) {
        supportY = rampSurfY;
      }
    }
  }

  for (const box of boxes) {
    if (!circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS * 0.85, box)) continue;
    const boxTop = box.y + box.h;
    const stepLimit = getStepUpLimit(box);
    const canLand = prevY >= boxTop - 0.2 || (state.vy <= 0 && boxTop - prevY <= stepLimit);
    if (canLand && boxTop > supportY) {
      supportY = boxTop;
    }
  }

  for (const cyl of ALL_CYLINDERS) {
    if (!cyl.walkable) continue;
    const comb = cyl.r + COLLIDER_PLAYER_RADIUS * 0.72;
    const dx = state.x - cyl.x;
    const dz = state.z - cyl.z;
    if (dx * dx + dz * dz <= comb * comb) {
      const cylTop = cyl.y + cyl.h;
      if (prevY >= cylTop - 0.2 && cylTop > supportY) {
        supportY = cylTop;
      }
    }
  }

  for (const pyr of PYRAMID_ROOF_COLLIDERS) {
    const pyrH = getPyramidRoofHeightAt(state.x, state.z, pyr);
    if (pyrH !== null && prevY >= pyrH - 0.55 && pyrH > supportY) {
      supportY = pyrH;
    }
  }

  // Ground landing + downhill/ramp slope stick (prevents micro-bouncing down hills/ramps/stairs)
  if (state.vy <= 0 && state.y <= supportY + 0.04) {
    state.y = supportY;
    state.vy = 0;
    state.grounded = true;
  } else if (wasGrounded && state.vy <= 0 && state.y > supportY && state.y - supportY <= 0.42) {
    state.y = supportY;
    state.vy = 0;
    state.grounded = true;
  }

  // Absolute floor safety guarantee: never fall beneath terrain mesh
  const minTerrain = getTerrainHeightAt(state.x, state.z);
  if (state.y < minTerrain) {
    state.y = minTerrain;
    if (state.vy < 0) state.vy = 0;
    state.grounded = true;
  }
}

/**
 * Push a player smoothly out of any solid walls/doors/terrain if an external event
 * (like a closing door or network state) leaves them overlapping geometry.
 */
export function resolveStaticOverlap(
  x: number,
  y: number,
  z: number,
  worldTimeSec: number,
  doorClosedMask: Record<string, boolean>
): { x: number; y: number; z: number } {
  const tmp: PhysicsState = { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false };
  const { boxes } = buildFrameColliders(worldTimeSec, doorClosedMask);

  for (let pass = 0; pass < 3; pass++) {
    for (const box of boxes) {
      if (box.kind === 'ground' || box.kind === 'waterbed') continue;
      if (tmp.y >= box.y + box.h - 0.05 || tmp.y + COLLIDER_PLAYER_HEIGHT <= box.y + 0.05) continue;
      if (circleIntersectsBoxXZ(tmp.x, tmp.z, COLLIDER_PLAYER_RADIUS, box)) {
        resolveCircleVsBoxXZ(tmp, box, COLLIDER_PLAYER_RADIUS);
      }
    }
    for (const cyl of ALL_CYLINDERS) {
      if (tmp.y >= cyl.y + cyl.h - 0.05 || tmp.y + COLLIDER_PLAYER_HEIGHT <= cyl.y + 0.05) continue;
      resolveCircleVsCylinderXZ(tmp, cyl.x, cyl.z, cyl.r + COLLIDER_PLAYER_RADIUS);
    }
  }

  const bound = ARENA_HALF_SIZE - COLLIDER_PLAYER_RADIUS - 0.25;
  tmp.x = clamp(tmp.x, -bound, bound);
  tmp.z = clamp(tmp.z, -bound, bound);
  const floor = getTerrainHeightAt(tmp.x, tmp.z);
  if (tmp.y < floor) tmp.y = floor;

  return { x: tmp.x, y: tmp.y, z: tmp.z };
}

/**
 * Shared point collision check for projectiles against terrain, ramps, buildings, props, doors, and trees.
 */
export function checkWorldHitPoint(
  px: number,
  py: number,
  pz: number,
  worldTimeSec: number,
  doorClosedMask: Record<string, boolean>
): boolean {
  if (py <= getTerrainHeightAt(px, pz) + 0.05) {
    return true;
  }

  for (const r of ALL_RAMPS) {
    if (
      Math.abs(px - r.x) <= r.w * 0.5 &&
      Math.abs(pz - r.z) <= r.d * 0.5 &&
      py >= r.y &&
      py <= getRampHeightAt(px, pz, r) + 0.08
    ) {
      return true;
    }
  }

  const { boxes } = buildFrameColliders(worldTimeSec, doorClosedMask);
  for (const box of boxes) {
    const halfW = box.w * 0.5 + 0.05;
    const halfD = box.d * 0.5 + 0.05;
    if (
      px >= box.x - halfW &&
      px <= box.x + halfW &&
      pz >= box.z - halfD &&
      pz <= box.z + halfD &&
      py >= box.y - 0.05 &&
      py <= box.y + box.h + 0.05
    ) {
      return true;
    }
  }

  for (const cyl of ALL_CYLINDERS) {
    if (py >= cyl.y && py <= cyl.y + cyl.h) {
      const dx = px - cyl.x;
      const dz = pz - cyl.z;
      if (dx * dx + dz * dz <= (cyl.r + 0.05) * (cyl.r + 0.05)) {
        return true;
      }
    }
  }

  for (const pyr of PYRAMID_ROOF_COLLIDERS) {
    const pyrH = getPyramidRoofHeightAt(px, pz, pyr);
    if (pyrH !== null && py >= pyr.y && py <= pyrH + 0.05) {
      return true;
    }
  }

  return false;
}
