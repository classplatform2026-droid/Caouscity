export type ShopItemCategory = 'snack' | 'drink' | 'funny';

export interface ShopCatalogItem {
  id: string;
  name: string;
  category: ShopItemCategory;
  price: number;
  heal: number;
  speedSec: number;
  jumpBoostSec: number;
  color: string;
  accent: string;
  desc: string;
}

export interface ShopWorldItemState {
  uid: string;
  catalogId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  holderId: string | null;
  purchasedBy: string | null;
  homeX: number;
  homeY: number;
  homeZ: number;
}

export type ArcadeGameId = 'racing' | 'hoops' | 'airhockey' | 'pinball';

export interface ArcadeMachineDef {
  id: ArcadeGameId;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  accent: string;
}

export interface ArcadeHighScore {
  score: number;
  playerName: string;
}

export interface AirHockeyState {
  seat0: string | null;
  seat0Name: string | null;
  seat1: string | null;
  seat1Name: string | null;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  puckX: number;
  puckY: number;
  puckVx: number;
  puckVy: number;
  score0: number;
  score1: number;
  winner: string | null;
}

export interface ArcadeStateSnapshot {
  highScores: Record<ArcadeGameId, ArcadeHighScore>;
  activePlayers: Record<ArcadeGameId, string[]>;
  airHockey: AirHockeyState;
}

export interface SkateboardState {
  id: string;
  color: string;
  stripeColor: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  riderId: string | null;
  trickPitch: number;
  trickRoll: number;
  homeX: number;
  homeZ: number;
}

export interface SkateRailDef {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  y: number;
}

export interface CityFeaturesStateSnapshot {
  shopItems: ShopWorldItemState[];
  arcade: ArcadeStateSnapshot;
  skateboards: SkateboardState[];
}

export const MINI_SHOP_POS = {
  centerX: 29,
  centerZ: -13,
  registerX: 31.3,
  registerY: 1.0,
  registerZ: -13.2,
};

export const ARCADE_ROOM_POS = {
  centerX: 45,
  centerZ: 13,
};

export const SKATE_PLAZA_POS = {
  centerX: 35,
  centerZ: -30,
  w: 18,
  d: 14,
};

export const SHOP_CATALOG: ShopCatalogItem[] = [
  {
    id: 'banana-chips',
    name: 'Banana Crunch Chips',
    category: 'snack',
    price: 10,
    heal: 25,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#FACC15',
    accent: '#B45309',
    desc: 'Crispy potassium snack. Restores +25 HP.',
  },
  {
    id: 'chaos-cola',
    name: 'Fizz-Pop Chaos Cola',
    category: 'drink',
    price: 15,
    heal: 20,
    speedSec: 7,
    jumpBoostSec: 0,
    color: '#38BDF8',
    accent: '#0284C7',
    desc: 'Sparkling boost soda. +20 HP and 7s Speed Boost.',
  },
  {
    id: 'mega-donut',
    name: 'Frosted Mega Donut',
    category: 'snack',
    price: 20,
    heal: 40,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#F472B6',
    accent: '#BE185D',
    desc: 'Glazed arena pastry. Restores +40 HP.',
  },
  {
    id: 'hot-sauce',
    name: 'Rocket Hot Sauce',
    category: 'drink',
    price: 25,
    heal: 10,
    speedSec: 8,
    jumpBoostSec: 6,
    color: '#EF4444',
    accent: '#F97316',
    desc: 'Super spicy! 8s Speed + 6s High Jump boost.',
  },
  {
    id: 'rubber-chicken',
    name: 'Squeaky Chicken',
    category: 'funny',
    price: 15,
    heal: 0,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#FB923C',
    accent: '#DC2626',
    desc: 'Honks loudly & bounces wildly when thrown!',
  },
  {
    id: 'party-horn',
    name: 'Confetti Party Horn',
    category: 'funny',
    price: 20,
    heal: 0,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#A855F7',
    accent: '#FACC15',
    desc: 'Pop colorful confetti & sound effects anywhere!',
  },
];

export const ARCADE_MACHINES: ArcadeMachineDef[] = [
  {
    id: 'racing',
    title: 'Turbo Drift 99',
    subtitle: 'Highway Lane Racer',
    x: 41.6,
    y: 0,
    z: 11.4,
    rotY: Math.PI * 0.5,
    accent: '#EF4444',
  },
  {
    id: 'hoops',
    title: 'Hoop Shot Pro',
    subtitle: 'Timed Shot Challenge',
    x: 41.6,
    y: 0,
    z: 14.8,
    rotY: Math.PI * 0.5,
    accent: '#F97316',
  },
  {
    id: 'airhockey',
    title: 'Neon Air Hockey',
    subtitle: '1P AI or 2P Multiplayer',
    x: 48.2,
    y: 0,
    z: 11.4,
    rotY: -Math.PI * 0.5,
    accent: '#38BDF8',
  },
  {
    id: 'pinball',
    title: 'Chaos Pinball',
    subtitle: 'Bumpers & Flippers',
    x: 48.2,
    y: 0,
    z: 14.8,
    rotY: -Math.PI * 0.5,
    accent: '#A855F7',
  },
];

export const SKATE_RAILS: SkateRailDef[] = [
  { id: 'rail-north', x1: 31.5, z1: -34.6, x2: 38.5, z2: -34.6, y: 0.58 },
  { id: 'rail-south', x1: 31.5, z1: -25.4, x2: 38.5, z2: -25.4, y: 0.58 },
  { id: 'rail-funbox', x1: 33.2, z1: -30.0, x2: 36.8, z2: -30.0, y: 1.08 },
];

export function createInitialCityFeaturesState(): CityFeaturesStateSnapshot {
  const shopItems: ShopWorldItemState[] = [
    { uid: 'shop-item-1', catalogId: 'banana-chips', x: 25.5, y: 1.15, z: -14.4, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 25.5, homeY: 1.15, homeZ: -14.4 },
    { uid: 'shop-item-2', catalogId: 'chaos-cola', x: 25.5, y: 1.15, z: -13.0, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 25.5, homeY: 1.15, homeZ: -13.0 },
    { uid: 'shop-item-3', catalogId: 'mega-donut', x: 25.5, y: 1.15, z: -11.6, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 25.5, homeY: 1.15, homeZ: -11.6 },
    { uid: 'shop-item-4', catalogId: 'hot-sauce', x: 31.5, y: 1.15, z: -15.6, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 31.5, homeY: 1.15, homeZ: -15.6 },
    { uid: 'shop-item-5', catalogId: 'rubber-chicken', x: 31.5, y: 1.08, z: -12.1, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 31.5, homeY: 1.08, homeZ: -12.1 },
    { uid: 'shop-item-6', catalogId: 'party-horn', x: 32.5, y: 1.15, z: -15.6, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 32.5, homeY: 1.15, homeZ: -15.6 },
  ];

  const skateboards: SkateboardState[] = [
    { id: 'board-1', color: '#F43F5E', stripeColor: '#FDE047', x: 8.5, y: 0.14, z: -13.5, yaw: 0.4, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: 8.5, homeZ: -13.5 },
    { id: 'board-2', color: '#38BDF8', stripeColor: '#FFFFFF', x: -8.5, y: 0.14, z: 13.5, yaw: -2.4, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: -8.5, homeZ: 13.5 },
    { id: 'board-3', color: '#FACC15', stripeColor: '#1E293B', x: 32.5, y: 0.06, z: -26.5, yaw: 0, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: 32.5, homeZ: -26.5 },
    { id: 'board-4', color: '#10B981', stripeColor: '#FDE047', x: 37.5, y: 0.06, z: -26.5, yaw: Math.PI, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: 37.5, homeZ: -26.5 },
  ];

  return {
    shopItems,
    arcade: {
      highScores: {
        racing: { score: 350, playerName: 'TurboBot' },
        hoops: { score: 18, playerName: 'SwishKing' },
        airhockey: { score: 5, playerName: 'NeonPro' },
        pinball: { score: 1200, playerName: 'FlipWizard' },
      },
      activePlayers: {
        racing: [],
        hoops: [],
        airhockey: [],
        pinball: [],
      },
      airHockey: {
        seat0: null,
        seat0Name: null,
        seat1: null,
        seat1Name: null,
        p0x: 0,
        p0y: 1.05,
        p1x: 0,
        p1y: -1.05,
        puckX: 0,
        puckY: 0,
        puckVx: 0,
        puckVy: 0,
        score0: 0,
        score1: 0,
        winner: null,
      },
    },
    skateboards,
  };
}

export function getShopItemCatalog(catalogId: string): ShopCatalogItem | undefined {
  return SHOP_CATALOG.find((c) => c.id === catalogId);
}

/**
 * Finds the nearest grind rail point if player on skateboard is horizontally within snap radius
 * and vertically near/just above the rail surface while descending.
 */
export function findGrindRailSnap(
  px: number,
  py: number,
  pz: number,
  vy: number
): { rail: SkateRailDef; snapX: number; snapY: number; snapZ: number; dirX: number; dirZ: number } | null {
  if (vy > 3.5) return null;
  for (const r of SKATE_RAILS) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - r.x1) * dx + (pz - r.z1) * dz) / lenSq));
    const cx = r.x1 + dx * t;
    const cz = r.z1 + dz * t;
    const horizDist = Math.hypot(px - cx, pz - cz);
    if (horizDist <= 0.65 && Math.abs(py - r.y) <= 0.45) {
      const len = Math.sqrt(lenSq);
      return {
        rail: r,
        snapX: cx,
        snapY: r.y,
        snapZ: cz,
        dirX: dx / len,
        dirZ: dz / len,
      };
    }
  }
  return null;
}

export interface CitySimEvents {
  airHockeyGoal?: 0 | 1;
  airHockeyBounce?: boolean;
}

export function stepCityFeaturesSimulation(
  state: CityFeaturesStateSnapshot,
  dt: number,
  actors: Array<{ id: string; x: number; y: number; z: number; alive: boolean }>,
  airHockeyInputs: Record<string, { x: number; y: number }>,
  nowMs: number
): CitySimEvents {
  const events: CitySimEvents = {};
  const actorMap = new Map<string, { id: string; x: number; y: number; z: number; alive: boolean }>();
  for (const a of actors) actorMap.set(a.id, a);

  // 1. Loose Shop World Items physics (only drop/throw items with velocity or off-shelf)
  for (const item of state.shopItems) {
    if (item.holderId) {
      const holder = actorMap.get(item.holderId);
      if (!holder || !holder.alive) {
        item.holderId = null;
        item.vy = 2.0;
      }
      continue;
    }

    const isAtHome =
      Math.hypot(item.x - item.homeX, item.z - item.homeZ) < 0.15 && Math.abs(item.y - item.homeY) < 0.15;
    if (isAtHome && Math.abs(item.vx) < 0.01 && Math.abs(item.vy) < 0.01 && Math.abs(item.vz) < 0.01) {
      continue;
    }

    item.vy -= 19.5 * dt;
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    item.z += item.vz * dt;

    if (item.y < 0.22) {
      item.y = 0.22;
      item.vy = Math.abs(item.vy) * 0.45;
      if (item.vy < 0.6) item.vy = 0;
      item.vx *= 0.85;
      item.vz *= 0.85;
    }
    item.x = Math.max(-56, Math.min(56, item.x));
    item.z = Math.max(-56, Math.min(56, item.z));
  }

  // 2. Unmounted Skateboards coast friction
  for (const board of state.skateboards) {
    if (board.riderId) {
      const rider = actorMap.get(board.riderId);
      if (!rider || !rider.alive) {
        board.riderId = null;
        board.trickPitch = 0;
        board.trickRoll = 0;
      }
      continue;
    }
    if (Math.abs(board.vx) > 0.02 || Math.abs(board.vz) > 0.02) {
      board.x += board.vx * dt;
      board.z += board.vz * dt;
      board.vx *= Math.max(0, 1 - 3.2 * dt);
      board.vz *= Math.max(0, 1 - 3.2 * dt);
      board.x = Math.max(-56, Math.min(56, board.x));
      board.z = Math.max(-56, Math.min(56, board.z));
    }
    board.trickPitch = 0;
    board.trickRoll = 0;
  }

  // 3. Air Hockey Physics (1P vs AI or 2P head-to-head inside Pixel Arcade)
  const ah = state.arcade.airHockey;
  if (ah.seat0 || ah.seat1) {
    if (!ah.winner) {
      // Update player 0 striker
      if (ah.seat0 && airHockeyInputs[ah.seat0]) {
        const inp = airHockeyInputs[ah.seat0];
        ah.p0x = Math.max(-0.84, Math.min(0.84, inp.x));
        ah.p0y = Math.max(0.16, Math.min(1.32, inp.y));
      }
      // Update player 1 striker (human or smart AI when seat1 is null)
      if (ah.seat1 && airHockeyInputs[ah.seat1]) {
        const inp = airHockeyInputs[ah.seat1];
        ah.p1x = Math.max(-0.84, Math.min(0.84, inp.x));
        ah.p1y = Math.max(-1.32, Math.min(-0.16, inp.y));
      } else if (!ah.seat1) {
        const targetX = Math.max(-0.82, Math.min(0.82, ah.puckX * 0.92 + Math.sin(nowMs * 0.002) * 0.06));
        const targetY = ah.puckY < 0.05 ? Math.max(-1.26, Math.min(-0.22, ah.puckY - 0.12)) : -1.08;
        ah.p1x += (targetX - ah.p1x) * Math.min(1, dt * 6.5);
        ah.p1y += (targetY - ah.p1y) * Math.min(1, dt * 5.5);
      }

      // Kickoff nudge if puck is completely stationary
      if (Math.hypot(ah.puckVx, ah.puckVy) < 0.02 && ah.puckX === 0 && ah.puckY === 0) {
        ah.puckVx = 0.35;
        ah.puckVy = 0.75;
      }

      const subSteps = 3;
      const sdt = dt / subSteps;
      const puckR = 0.085;
      const padR = 0.13;

      for (let s = 0; s < subSteps; s++) {
        ah.puckX += ah.puckVx * sdt;
        ah.puckY += ah.puckVy * sdt;
        ah.puckVx *= 1 - 0.18 * sdt;
        ah.puckVy *= 1 - 0.18 * sdt;

        // Side walls
        if (ah.puckX < -0.96 + puckR) {
          ah.puckX = -0.96 + puckR;
          ah.puckVx = Math.abs(ah.puckVx) * 0.94;
          events.airHockeyBounce = true;
        } else if (ah.puckX > 0.96 - puckR) {
          ah.puckX = 0.96 - puckR;
          ah.puckVx = -Math.abs(ah.puckVx) * 0.94;
          events.airHockeyBounce = true;
        }

        // Top & Bottom walls with center Goal slots (|x| < 0.36)
        if (ah.puckY < -1.46 + puckR) {
          if (Math.abs(ah.puckX) < 0.36) {
            // Goal for Player 0 (bottom)
            ah.score0 += 1;
            events.airHockeyGoal = 0;
            ah.puckX = 0;
            ah.puckY = 0;
            ah.puckVx = (Math.random() - 0.5) * 0.4;
            ah.puckVy = -0.7;
            if (ah.score0 >= 5) {
              ah.winner = ah.seat0Name || 'Player 1';
            }
            break;
          } else {
            ah.puckY = -1.46 + puckR;
            ah.puckVy = Math.abs(ah.puckVy) * 0.94;
            events.airHockeyBounce = true;
          }
        } else if (ah.puckY > 1.46 - puckR) {
          if (Math.abs(ah.puckX) < 0.36) {
            // Goal for Player 1 / AI (top)
            ah.score1 += 1;
            events.airHockeyGoal = 1;
            ah.puckX = 0;
            ah.puckY = 0;
            ah.puckVx = (Math.random() - 0.5) * 0.4;
            ah.puckVy = 0.7;
            if (ah.score1 >= 5) {
              ah.winner = ah.seat1Name || 'Neon AI';
            }
            break;
          } else {
            ah.puckY = 1.46 - puckR;
            ah.puckVy = -Math.abs(ah.puckVy) * 0.94;
            events.airHockeyBounce = true;
          }
        }

        // Paddle collisions
        for (const [px, py] of [
          [ah.p0x, ah.p0y],
          [ah.p1x, ah.p1y],
        ]) {
          const dx = ah.puckX - px;
          const dy = ah.puckY - py;
          const dist = Math.hypot(dx, dy);
          const minD = puckR + padR;
          if (dist < minD) {
            const nx = dist > 0.001 ? dx / dist : 0;
            const ny = dist > 0.001 ? dy / dist : 1;
            ah.puckX = px + nx * (minD + 0.01);
            ah.puckY = py + ny * (minD + 0.01);
            const speed = Math.min(3.4, Math.max(1.85, Math.hypot(ah.puckVx, ah.puckVy) * 1.12));
            ah.puckVx = nx * speed;
            ah.puckVy = ny * speed;
            events.airHockeyBounce = true;
          }
        }
      }
    }
  }

  return events;
}
