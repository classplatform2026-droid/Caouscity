import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import type { Socket } from 'socket.io';
import {
  ARENA_HALF_SIZE,
  DOORS,
  GAME_MODES,
  MAX_PLAYERS_PER_ROOM,
  PLAYER_COLORS,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  SPAWN_POINTS,
  VOID_DEATH_Y,
  WEAPON_CRATES,
  WEAPONS,
  PARK_HOOP,
  PARK_SEATS,
  PARK_SLIDE,
  PARK_VENDING,
  createInitialParkState,
  getSeatWorldPos,
  stepParkSimulation,
  ARCADE_MACHINES,
  MINI_SHOP_POS,
  SHOP_CATALOG,
  createEmptyMoleHoles,
  createInitialCityFeaturesState,
  getShopItemCatalog,
  recordArcadeLeaderboardScore,
  stepCityFeaturesSimulation,
  COASTER_SEAT_COUNT,
  COASTER_STATION,
  TOWER_POS,
  TOWER_SEAT_COUNT,
  createInitialRidesState,
  getCoasterCarPositions,
  getCoasterSeatTransform,
  getTowerSeatTransform,
  stepRidesSimulation,
} from './src/shared/gameConfig.ts';
import type {
  ArcadeGameId,
  CityFeaturesStateSnapshot,
  GameMode,
  MatchPhase,
  ParkStateSnapshot,
  PlayerSnapshot,
  RidesStateSnapshot,
  RoomSettings,
  RoomStatePayload,
  WeaponId,
} from './src/shared/gameConfig.ts';
import { checkWorldHitPoint, resolveStaticOverlap } from './src/shared/worldCollision.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ServerPlayer extends PlayerSnapshot {
  socketId: string;
  token: string;
  coins: number;
  lastFireAt: number;
  lastMoveAt: number;
  reloadingUntil: number;
  lastAttackerId: string | null;
  lastAttackedAt: number;
  lastAttackWeapon: WeaponId | 'trap' | null;
  spawnProtectedUntil: number;
  disconnectedAt: number | null;
}

interface ServerProjectile {
  id: string;
  ownerId: string;
  weapon: WeaponId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  createdAt: number;
  expiresAt: number;
}

interface ServerRoom {
  code: string;
  isPublic: boolean;
  hostId: string;
  phase: MatchPhase;
  settings: RoomSettings;
  countdownRemaining: number;
  timeRemaining: number;
  players: Map<string, ServerPlayer>;
  projectiles: ServerProjectile[];
  doors: Record<string, boolean>;
  park: ParkStateSnapshot;
  seatInputs: Record<string, number>;
  city: CityFeaturesStateSnapshot;
  airHockeyInputs: Record<string, { x: number; y: number }>;
  rides: RidesStateSnapshot;
  teamScores: [number, number];
  winnerId?: string;
  winnerTeam?: 0 | 1;
  lastTickAt: number;
  autoStartTriggered: boolean;
}

const rooms = new Map<string, ServerRoom>();
const socketToPlayer = new Map<string, { roomCode: string; playerId: string }>();
const coasterHitCooldowns = new Map<string, number>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let attempt = 0; attempt < 20; attempt++) {
    code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `CA${Date.now().toString().slice(-3)}`;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Brawler';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned || 'Brawler';
}

function createInitialAmmo(): Record<WeaponId, number> {
  return {
    banana: WEAPONS.banana.maxAmmo,
    water: WEAPONS.water.maxAmmo,
    rocket: WEAPONS.rocket.maxAmmo,
    plunger: WEAPONS.plunger.maxAmmo,
    slipper: WEAPONS.slipper.maxAmmo,
  };
}

function getUnlockedWeapons(settings: RoomSettings, kills = 0): WeaponId[] {
  if (settings.mode === 'slipper') {
    return ['slipper'];
  }
  if (settings.allWeaponsUnlocked) {
    return ['banana', 'water', 'rocket', 'plunger'];
  }
  const list: WeaponId[] = ['banana', 'water'];
  if (kills >= WEAPONS.rocket.unlockKills) list.push('rocket');
  if (kills >= WEAPONS.plunger.unlockKills) list.push('plunger');
  return list;
}

function getSpawnForPlayer(room: ServerRoom, team: 0 | 1, indexHint: number) {
  const teamSpawns = SPAWN_POINTS.filter((s) => s.team === team);
  const pool = room.settings.mode === 'team' && teamSpawns.length > 0 ? teamSpawns : SPAWN_POINTS;
  return pool[indexHint % pool.length];
}

function resetPlayerForMatch(player: ServerPlayer, room: ServerRoom, idx: number) {
  const spawn = getSpawnForPlayer(room, player.team, idx);
  player.alive = true;
  player.health = 100;
  player.maxHealth = 100;
  player.x = spawn.x;
  player.y = spawn.y;
  player.z = spawn.z;
  player.yaw = spawn.yaw;
  player.pitch = 0;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.kills = 0;
  player.deaths = 0;
  player.stuckPlungers = 0;
  player.soakedUntil = 0;
  player.respawnAt = 0;
  player.lastFireAt = 0;
  player.lastMoveAt = Date.now();
  player.reloadingUntil = 0;
  player.lastAttackerId = null;
  player.lastAttackedAt = 0;
  player.lastAttackWeapon = null;
  player.spawnProtectedUntil = Date.now() + 2000;
  player.ammo = createInitialAmmo();
  player.coins = 100;
  player.unlockedWeapons = getUnlockedWeapons(room.settings, 0);
  player.weapon = room.settings.mode === 'slipper' ? 'slipper' : 'banana';
}

function respawnPlayer(player: ServerPlayer, room: ServerRoom) {
  const idx = Math.floor(Math.random() * SPAWN_POINTS.length);
  const spawn = getSpawnForPlayer(room, player.team, idx);
  player.alive = true;
  player.health = 100;
  player.x = spawn.x;
  player.y = spawn.y;
  player.z = spawn.z;
  player.yaw = spawn.yaw;
  player.pitch = 0;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.stuckPlungers = 0;
  player.soakedUntil = 0;
  player.reloadingUntil = 0;
  player.lastAttackerId = null;
  player.lastAttackedAt = 0;
  player.spawnProtectedUntil = Date.now() + 1800;
  player.ammo = createInitialAmmo();
  if (!player.unlockedWeapons.includes(player.weapon)) {
    player.weapon = room.settings.mode === 'slipper' ? 'slipper' : 'banana';
  }
}

function serializeRoom(room: ServerRoom): RoomStatePayload {
  const players: PlayerSnapshot[] = [];
  for (const p of room.players.values()) {
    players.push({
      id: p.id,
      name: p.name,
      color: p.color,
      team: p.team,
      ready: p.ready,
      connected: p.connected,
      alive: p.alive,
      health: p.health,
      maxHealth: p.maxHealth,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      vx: p.vx,
      vy: p.vy,
      vz: p.vz,
      weapon: p.weapon,
      unlockedWeapons: p.unlockedWeapons,
      ammo: p.ammo,
      kills: p.kills,
      deaths: p.deaths,
      stuckPlungers: p.stuckPlungers,
      soakedUntil: p.soakedUntil,
      respawnAt: p.respawnAt,
      coins: p.coins,
    });
  }
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    countdownRemaining: room.countdownRemaining,
    timeRemaining: Math.ceil(room.timeRemaining),
    players,
    teamScores: room.teamScores,
    winnerId: room.winnerId,
    winnerTeam: room.winnerTeam,
    doors: room.doors,
    park: room.park,
    city: room.city,
    rides: room.rides,
    serverTime: Date.now(),
  };
}

function buildDoorClosedMask(doors: Record<string, boolean>): Record<string, boolean> {
  const mask: Record<string, boolean> = {};
  for (const d of DOORS) {
    mask[d.id] = !doors[d.id];
  }
  return mask;
}

function releasePlayerParkSeat(room: ServerRoom, playerId: string): string | null {
  let found: string | null = null;
  for (const [seatId, pid] of Object.entries(room.park.seats)) {
    if (pid === playerId) {
      delete room.park.seats[seatId];
      found = seatId;
    }
  }
  delete room.seatInputs[playerId];
  return found;
}

function releasePlayerParkClaims(room: ServerRoom, player: ServerPlayer) {
  releasePlayerParkSeat(room, player.id);
  if (room.park.ball.holderId === player.id) {
    room.park.ball.holderId = null;
    room.park.ball.x = player.x;
    room.park.ball.y = Math.max(0.28, player.y + 0.6);
    room.park.ball.z = player.z;
    room.park.ball.vy = 2.5;
  }
  for (const item of room.city.shopItems) {
    if (item.holderId === player.id) {
      item.holderId = null;
      item.x = player.x;
      item.y = Math.max(0.25, player.y + 0.5);
      item.z = player.z;
      item.vy = 2.0;
    }
  }
  for (const board of room.city.skateboards) {
    if (board.riderId === player.id) {
      board.riderId = null;
      board.trickPitch = 0;
      board.trickRoll = 0;
      board.vx = 0;
      board.vz = 0;
    }
  }
  for (const gId of Object.keys(room.city.arcade.activePlayers) as ArcadeGameId[]) {
    room.city.arcade.activePlayers[gId] = room.city.arcade.activePlayers[gId].filter((id) => id !== player.id);
  }
  const ah = room.city.arcade.airHockey;
  if (ah.seat0 === player.id) {
    ah.seat0 = null;
    ah.seat0Name = null;
  }
  if (ah.seat1 === player.id) {
    ah.seat1 = null;
    ah.seat1Name = null;
  }
  delete room.airHockeyInputs[player.id];
  const hoops = room.city.arcade.hoops;
  if (hoops.playerId === player.id) {
    hoops.playerId = null;
    hoops.playerName = null;
    hoops.active = false;
  }
  const mole = room.city.arcade.whackamole;
  if (mole.playerId === player.id) {
    mole.playerId = null;
    mole.playerName = null;
    mole.active = false;
    mole.holes = createEmptyMoleHoles();
  }
  for (const [sid, pid] of Object.entries(room.rides.coaster.seats)) {
    if (pid === player.id) delete room.rides.coaster.seats[sid];
  }
  for (const [sid, pid] of Object.entries(room.rides.tower.seats)) {
    if (pid === player.id) delete room.rides.tower.seats[sid];
  }
}

function checkPointHitsWorld(
  px: number,
  py: number,
  pz: number,
  timeSec: number,
  doors: Record<string, boolean>
): boolean {
  return checkWorldHitPoint(px, py, pz, timeSec, buildDoorClosedMask(doors));
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, uptime: process.uptime() });
  });

  app.get('/api/rooms', (_req, res) => {
    const publicList = [];
    for (const room of rooms.values()) {
      if (room.isPublic && room.players.size < MAX_PLAYERS_PER_ROOM) {
        publicList.push({
          code: room.code,
          mode: room.settings.mode,
          phase: room.phase,
          players: room.players.size,
          maxPlayers: MAX_PLAYERS_PER_ROOM,
        });
      }
    }
    res.json({ rooms: publicList });
  });

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: true,
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 10000,
  });

  function startCountdown(room: ServerRoom) {
    if (room.phase !== 'lobby') return;
    room.phase = 'countdown';
    room.countdownRemaining = 3;
    room.autoStartTriggered = false;
    room.teamScores = [0, 0];
    room.winnerId = undefined;
    room.winnerTeam = undefined;
    room.projectiles = [];
    room.doors = {};
    room.park = createInitialParkState();
    room.seatInputs = {};
    room.city = createInitialCityFeaturesState();
    room.airHockeyInputs = {};
    room.rides = createInitialRidesState();
    let idx = 0;
    for (const p of room.players.values()) {
      resetPlayerForMatch(p, room, idx++);
    }
    io.to(room.code).emit('room:state', serializeRoom(room));
  }

  function finishMatch(room: ServerRoom) {
    room.phase = 'results';
    room.projectiles = [];
    if (room.settings.mode === 'team') {
      room.winnerTeam = room.teamScores[0] >= room.teamScores[1] ? 0 : 1;
    } else {
      let best: ServerPlayer | null = null;
      for (const p of room.players.values()) {
        if (!best || p.kills > best.kills || (p.kills === best.kills && p.deaths < best.deaths)) {
          best = p;
        }
      }
      room.winnerId = best?.id;
    }
    io.to(room.code).emit('room:state', serializeRoom(room));
  }

  function handleElimination(
    room: ServerRoom,
    victim: ServerPlayer,
    killer: ServerPlayer | null,
    weapon: WeaponId | 'void' | 'trap'
  ) {
    if (!victim.alive) return;
    releasePlayerParkClaims(room, victim);
    victim.alive = false;
    victim.health = 0;
    victim.deaths += 1;
    victim.respawnAt = Date.now() + 3000;

    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      killer.coins += 15;
      if (room.settings.mode === 'team') {
        room.teamScores[killer.team] += 1;
      }
      // Unlock milestone weapons on kills
      if (!room.settings.allWeaponsUnlocked && room.settings.mode !== 'slipper') {
        if (killer.kills >= WEAPONS.rocket.unlockKills && !killer.unlockedWeapons.includes('rocket')) {
          killer.unlockedWeapons.push('rocket');
          io.to(killer.socketId).emit('weapon:unlocked', { weapon: 'rocket' });
        }
        if (killer.kills >= WEAPONS.plunger.unlockKills && !killer.unlockedWeapons.includes('plunger')) {
          killer.unlockedWeapons.push('plunger');
          io.to(killer.socketId).emit('weapon:unlocked', { weapon: 'plunger' });
        }
      }
    } else if (room.settings.mode === 'team') {
      const otherTeam: 0 | 1 = victim.team === 0 ? 1 : 0;
      room.teamScores[otherTeam] += 1;
    }

    io.to(room.code).emit('player:eliminated', {
      victimId: victim.id,
      victimName: victim.name,
      killerId: killer?.id ?? null,
      killerName: killer ? killer.name : 'Chaos City',
      weapon,
    });

    const modeLimit = GAME_MODES[room.settings.mode].scoreLimit;
    if (room.settings.mode === 'team') {
      if (room.teamScores[0] >= modeLimit || room.teamScores[1] >= modeLimit) {
        finishMatch(room);
      }
    } else if (killer && killer.kills >= modeLimit) {
      finishMatch(room);
    }
  }

  function applyDamageAndKnockback(
    room: ServerRoom,
    victim: ServerPlayer,
    attacker: ServerPlayer | null,
    damage: number,
    kx: number,
    ky: number,
    kz: number,
    weapon: WeaponId | 'trap'
  ) {
    if (!victim.alive || room.phase !== 'playing') return;
    if (Date.now() < victim.spawnProtectedUntil) return;
    if (attacker && attacker.id !== victim.id && room.settings.mode === 'team' && attacker.team === victim.team) {
      return; // No friendly fire in Team Battle
    }

    const kbMult = GAME_MODES[room.settings.mode].knockbackMult;
    const finalDamage = Math.max(0, Math.round(damage));
    victim.health = Math.max(0, victim.health - finalDamage);

    if (attacker && attacker.id !== victim.id) {
      victim.lastAttackerId = attacker.id;
      victim.lastAttackedAt = Date.now();
      victim.lastAttackWeapon = weapon;
    }

    if (weapon === 'water') {
      victim.soakedUntil = Date.now() + 2200;
    } else if (weapon === 'plunger') {
      victim.stuckPlungers = Math.min(5, victim.stuckPlungers + 1);
    }

    // Send knockback impulse directly to the victim so their local movement feels snappy & responsive
    io.to(victim.socketId).emit('player:knockback', {
      vx: kx * kbMult,
      vy: ky * Math.min(1.5, kbMult),
      vz: kz * kbMult,
      damage: finalDamage,
      attackerId: attacker?.id ?? null,
      weapon,
    });

    if (attacker) {
      io.to(attacker.socketId).emit('player:hitconfirm', {
        victimId: victim.id,
        damage: finalDamage,
        killed: victim.health <= 0,
      });
    }

    if (victim.health <= 0) {
      handleElimination(room, victim, attacker, weapon);
    }
  }

  function detachSocket(socket: Socket, explicitLeave: boolean) {
    const link = socketToPlayer.get(socket.id);
    if (!link) return;
    socketToPlayer.delete(socket.id);
    const room = rooms.get(link.roomCode);
    if (!room) return;
    const player = room.players.get(link.playerId);
    if (!player) return;

    socket.leave(room.code);
    releasePlayerParkClaims(room, player);

    if (explicitLeave || room.phase === 'lobby') {
      room.players.delete(player.id);
    } else {
      player.connected = false;
      player.disconnectedAt = Date.now();
    }

    // Transfer host if needed
    if (room.hostId === player.id) {
      const nextHost = Array.from(room.players.values()).find((p) => p.connected) ?? Array.from(room.players.values())[0];
      if (nextHost) {
        room.hostId = nextHost.id;
      }
    }

    if (room.players.size === 0) {
      rooms.delete(room.code);
    } else {
      io.to(room.code).emit('room:state', serializeRoom(room));
    }
  }

  io.on('connection', (socket) => {
    socket.on('room:create', (payload, ack) => {
      try {
        detachSocket(socket, true);
        const name = sanitizeName(payload?.name);
        const token = typeof payload?.token === 'string' && payload.token.length >= 6 ? payload.token.slice(0, 64) : socket.id;
        const isPublic = Boolean(payload?.isPublic);
        const mode: GameMode =
          payload?.mode && Object.prototype.hasOwnProperty.call(GAME_MODES, payload.mode) ? payload.mode : 'ffa';

        const code = generateRoomCode();
        const settings: RoomSettings = {
          mode,
          allWeaponsUnlocked: Boolean(payload?.allWeaponsUnlocked),
          matchDurationSec: GAME_MODES[mode].matchDurationSec,
        };

        const playerId = token;
        const spawn = SPAWN_POINTS[0];
        const player: ServerPlayer = {
          id: playerId,
          socketId: socket.id,
          token,
          name,
          color: PLAYER_COLORS[0],
          team: 0,
          ready: false,
          connected: true,
          alive: true,
          health: 100,
          maxHealth: 100,
          x: spawn.x,
          y: spawn.y,
          z: spawn.z,
          yaw: spawn.yaw,
          pitch: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          weapon: mode === 'slipper' ? 'slipper' : 'banana',
          unlockedWeapons: getUnlockedWeapons(settings, 0),
          ammo: createInitialAmmo(),
          kills: 0,
          deaths: 0,
          stuckPlungers: 0,
          soakedUntil: 0,
          respawnAt: 0,
          coins: 100,
          lastFireAt: 0,
          lastMoveAt: Date.now(),
          reloadingUntil: 0,
          lastAttackerId: null,
          lastAttackedAt: 0,
          lastAttackWeapon: null,
          spawnProtectedUntil: 0,
          disconnectedAt: null,
        };

        const room: ServerRoom = {
          code,
          isPublic,
          hostId: playerId,
          phase: 'lobby',
          settings,
          countdownRemaining: 0,
          timeRemaining: settings.matchDurationSec,
          players: new Map([[playerId, player]]),
          projectiles: [],
          doors: {},
          park: createInitialParkState(),
          seatInputs: {},
          city: createInitialCityFeaturesState(),
          airHockeyInputs: {},
          rides: createInitialRidesState(),
          teamScores: [0, 0],
          lastTickAt: Date.now(),
          autoStartTriggered: false,
        };

        rooms.set(code, room);
        socketToPlayer.set(socket.id, { roomCode: code, playerId });
        socket.join(code);

        const state = serializeRoom(room);
        io.to(code).emit('room:state', state);
        ack?.({ ok: true, playerId, room: state });
      } catch (err) {
        ack?.({ ok: false, error: 'Failed to create room' });
      }
    });

    socket.on('room:join', (payload, ack) => {
      try {
        const rawCode = typeof payload?.code === 'string' ? payload.code.trim().toUpperCase() : '';
        const room = rooms.get(rawCode);
        if (!room) {
          ack?.({ ok: false, error: 'Room not found. Check the 5-letter code.' });
          return;
        }
        const name = sanitizeName(payload?.name);
        const token = typeof payload?.token === 'string' && payload.token.length >= 6 ? payload.token.slice(0, 64) : socket.id;

        // Reconnect existing player if token matches
        const existing = room.players.get(token);
        if (existing) {
          detachSocket(socket, false);
          existing.socketId = socket.id;
          existing.name = name;
          existing.connected = true;
          existing.disconnectedAt = null;
          socketToPlayer.set(socket.id, { roomCode: room.code, playerId: existing.id });
          socket.join(room.code);
          const state = serializeRoom(room);
          io.to(room.code).emit('room:state', state);
          ack?.({ ok: true, playerId: existing.id, room: state });
          return;
        }

        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          ack?.({ ok: false, error: 'Room is full (8/8 players).' });
          return;
        }

        detachSocket(socket, true);

        const index = room.players.size;
        let team0Count = 0;
        let team1Count = 0;
        for (const p of room.players.values()) {
          if (p.team === 0) team0Count++;
          else team1Count++;
        }
        const team: 0 | 1 = team0Count <= team1Count ? 0 : 1;
        const usedColors = new Set(Array.from(room.players.values()).map((p) => p.color));
        const color = PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[index % PLAYER_COLORS.length];

        const player: ServerPlayer = {
          id: token,
          socketId: socket.id,
          token,
          name,
          color,
          team,
          ready: false,
          connected: true,
          alive: true,
          health: 100,
          maxHealth: 100,
          x: 0,
          y: 0.2,
          z: 0,
          yaw: 0,
          pitch: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          weapon: room.settings.mode === 'slipper' ? 'slipper' : 'banana',
          unlockedWeapons: getUnlockedWeapons(room.settings, 0),
          ammo: createInitialAmmo(),
          kills: 0,
          deaths: 0,
          stuckPlungers: 0,
          soakedUntil: 0,
          respawnAt: 0,
          coins: 100,
          lastFireAt: 0,
          lastMoveAt: Date.now(),
          reloadingUntil: 0,
          lastAttackerId: null,
          lastAttackedAt: 0,
          lastAttackWeapon: null,
          spawnProtectedUntil: 0,
          disconnectedAt: null,
        };
        resetPlayerForMatch(player, room, index);

        room.players.set(player.id, player);
        socketToPlayer.set(socket.id, { roomCode: room.code, playerId: player.id });
        socket.join(room.code);

        const state = serializeRoom(room);
        io.to(room.code).emit('room:state', state);
        ack?.({ ok: true, playerId: player.id, room: state });
      } catch (err) {
        ack?.({ ok: false, error: 'Failed to join room' });
      }
    });

    socket.on('room:quickPlay', (payload, ack) => {
      // Find an open public room in lobby or active match
      let targetRoom: ServerRoom | null = null;
      for (const room of rooms.values()) {
        if (room.isPublic && room.players.size < MAX_PLAYERS_PER_ROOM && room.phase !== 'results') {
          targetRoom = room;
          break;
        }
      }
      if (targetRoom) {
        socket.emit('room:redirectJoin', { code: targetRoom.code });
        ack?.({ ok: true, action: 'join', code: targetRoom.code });
      } else {
        ack?.({ ok: true, action: 'create' });
      }
    });

    socket.on('room:leave', () => {
      detachSocket(socket, true);
    });

    socket.on('room:ready', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'lobby') return;
      const player = room.players.get(link.playerId);
      if (!player) return;

      player.ready = typeof payload?.ready === 'boolean' ? payload.ready : !player.ready;
      io.to(room.code).emit('room:state', serializeRoom(room));

      // Auto-start when at least 2 players and everyone is ready
      const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
      if (activePlayers.length >= 2 && activePlayers.every((p) => p.ready)) {
        startCountdown(room);
      }
    });

    socket.on('room:settings', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.hostId !== link.playerId || room.phase !== 'lobby') return;

      if (payload?.mode && Object.prototype.hasOwnProperty.call(GAME_MODES, payload.mode)) {
        room.settings.mode = payload.mode as GameMode;
        room.settings.matchDurationSec = GAME_MODES[room.settings.mode].matchDurationSec;
        room.timeRemaining = room.settings.matchDurationSec;
      }
      if (typeof payload?.allWeaponsUnlocked === 'boolean') {
        room.settings.allWeaponsUnlocked = payload.allWeaponsUnlocked;
      }

      for (const p of room.players.values()) {
        p.unlockedWeapons = getUnlockedWeapons(room.settings, 0);
        p.weapon = room.settings.mode === 'slipper' ? 'slipper' : 'banana';
      }
      io.to(room.code).emit('room:state', serializeRoom(room));
    });

    socket.on('room:switchTeam', () => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'lobby') return;
      const player = room.players.get(link.playerId);
      if (!player) return;
      player.team = player.team === 0 ? 1 : 0;
      io.to(room.code).emit('room:state', serializeRoom(room));
    });

    socket.on('room:start', () => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.hostId !== link.playerId || room.phase !== 'lobby') return;
      startCountdown(room);
    });

    socket.on('room:playAgain', () => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.hostId !== link.playerId || room.phase !== 'results') return;
      room.phase = 'lobby';
      startCountdown(room);
    });

    socket.on('room:returnLobby', () => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.hostId !== link.playerId) return;
      room.phase = 'lobby';
      room.timeRemaining = room.settings.matchDurationSec;
      room.projectiles = [];
      room.doors = {};
      room.park = createInitialParkState();
      room.seatInputs = {};
      room.city = createInitialCityFeaturesState();
      room.airHockeyInputs = {};
      room.rides = createInitialRidesState();
      let idx = 0;
      for (const p of room.players.values()) {
        p.ready = false;
        resetPlayerForMatch(p, room, idx++);
      }
      io.to(room.code).emit('room:state', serializeRoom(room));
    });

    socket.on('park:interact', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;

      const kind = String(payload?.kind || '');
      const now = Date.now();

      if (kind === 'sit') {
        const seatId = String(payload?.seatId || '');
        const seat = PARK_SEATS.find((s) => s.id === seatId);
        if (!seat) return;
        const occupant = room.park.seats[seat.id];
        if (occupant && occupant !== player.id) return; // Prevent double occupancy
        const seatPos = getSeatWorldPos(seat, room.park);
        if (Math.hypot(player.x - seatPos.x, player.z - seatPos.z) > 4.2) return;
        releasePlayerParkSeat(room, player.id);
        room.park.seats[seat.id] = player.id;
        room.seatInputs[player.id] = 0;
        const wp = getSeatWorldPos(seat, room.park);
        player.x = wp.x;
        player.y = wp.y;
        player.z = wp.z;
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'stand') {
        const seatId = releasePlayerParkSeat(room, player.id);
        if (seatId) {
          const seat = PARK_SEATS.find((s) => s.id === seatId);
          if (seat && seat.kind !== 'swing') {
            player.x = seat.exitX;
            player.z = seat.exitZ;
            player.y = Math.max(0, seat.y - 0.3);
          }
          io.to(room.code).emit('room:state', serializeRoom(room));
        }
      } else if (kind === 'pump') {
        const raw = Number(payload?.input) || 0;
        room.seatInputs[player.id] = Math.max(-1, Math.min(1, raw));
      } else if (kind === 'ball_pickup') {
        if (room.park.ball.holderId) return;
        const dist = Math.hypot(player.x - room.park.ball.x, player.z - room.park.ball.z);
        if (dist > 3.6) return;
        room.park.ball.holderId = player.id;
        room.park.ball.vx = 0;
        room.park.ball.vy = 0;
        room.park.ball.vz = 0;
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'ball_throw') {
        if (room.park.ball.holderId !== player.id) return;
        const rdx = Number(payload?.dx) || 0;
        const rdy = Number(payload?.dy) || 0.25;
        const rdz = Number(payload?.dz) || -1;
        const len = Math.hypot(rdx, rdy, rdz) || 1;
        const power = Math.max(4, Math.min(18, Number(payload?.power) || 13.5));
        room.park.ball.holderId = null;
        room.park.ball.x = player.x + (rdx / len) * 0.7;
        room.park.ball.y = player.y + PLAYER_EYE_HEIGHT - 0.05 + (rdy / len) * 0.7;
        room.park.ball.z = player.z + (rdz / len) * 0.7;
        room.park.ball.vx = (rdx / len) * power;
        room.park.ball.vy = (rdy / len) * power + 2.8;
        room.park.ball.vz = (rdz / len) * power;
        io.to(room.code).emit('park:sfx', { kind: 'bounce', x: room.park.ball.x, y: room.park.ball.y, z: room.park.ball.z });
      } else if (kind === 'fountain_splash') {
        if (Math.hypot(player.x, player.z) > 6.0) return;
        room.park.fountainBurstUntil = now + 3500;
        io.to(room.code).emit('park:sfx', { kind: 'splash', x: 0, y: 1.5, z: 0 });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'vending') {
        if (Math.hypot(player.x - PARK_VENDING.x, player.z - PARK_VENDING.z) > 3.8) return;
        if (now - room.park.vendingLastAt < 1600) return;
        room.park.vendingLastAt = now;
        player.health = Math.min(player.maxHealth, player.health + 20);
        io.to(room.code).emit('park:sfx', { kind: 'vending', x: PARK_VENDING.x, y: 1.2, z: PARK_VENDING.z, playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'bin_kick') {
        const binId = String(payload?.binId || '');
        const bin = room.park.bins.find((b) => b.id === binId);
        if (!bin) return;
        if (Math.hypot(player.x - bin.x, player.z - bin.z) > 3.4) return;
        if (bin.knocked) {
          bin.knocked = false;
          bin.rotX = 0;
          bin.rotZ = 0;
          bin.vx = 0;
          bin.vz = 0;
        } else {
          const dx = bin.x - player.x;
          const dz = bin.z - player.z;
          const len = Math.hypot(dx, dz) || 1;
          bin.vx = (dx / len) * 7.5;
          bin.vz = (dz / len) * 7.5;
          bin.knocked = true;
          bin.rotX = (dz / len) * 1.48;
          bin.rotZ = -(dx / len) * 1.48;
        }
        io.to(room.code).emit('park:sfx', { kind: 'bin', x: bin.x, y: 0.4, z: bin.z });
      } else if (kind === 'slide') {
        if (Math.hypot(player.x - PARK_SLIDE.topX, player.z - (PARK_SLIDE.topZ + 2)) > 9.0) return;
        io.to(room.code).emit('park:sfx', { kind: 'slide', x: PARK_SLIDE.topX, y: 1.5, z: PARK_SLIDE.topZ });
      }
    });

    socket.on('city:interact', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;

      const kind = String(payload?.kind || '');

      if (kind === 'item_pickup') {
        const uid = String(payload?.uid || '');
        const item = room.city.shopItems.find((i) => i.uid === uid);
        if (!item || item.holderId) return;
        if (Math.hypot(player.x - item.x, player.z - item.z) > 4.2) return;
        for (const other of room.city.shopItems) {
          if (other.holderId === player.id) return;
        }
        item.holderId = player.id;
        item.vx = 0;
        item.vy = 0;
        item.vz = 0;
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'item_drop') {
        const item = room.city.shopItems.find((i) => i.holderId === player.id);
        if (!item) return;
        const rdx = Number(payload?.dx) || 0;
        const rdy = Number(payload?.dy) || 0.2;
        const rdz = Number(payload?.dz) || -1;
        const len = Math.hypot(rdx, rdy, rdz) || 1;
        const power = Math.max(0, Math.min(14, Number(payload?.power) || 5.0));
        item.holderId = null;
        item.x = player.x + (rdx / len) * 0.7;
        item.y = player.y + 1.25;
        item.z = player.z + (rdz / len) * 0.7;
        item.vx = (rdx / len) * power;
        item.vy = (rdy / len) * power + 2.0;
        item.vz = (rdz / len) * power;
        const cat = getShopItemCatalog(item.catalogId);
        if (cat?.category === 'funny') {
          io.to(room.code).emit('city:sfx', { kind: 'squeak', x: item.x, y: item.y, z: item.z, playerId: player.id });
        }
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'item_use') {
        const item = room.city.shopItems.find((i) => i.holderId === player.id);
        if (!item) return;
        const cat = getShopItemCatalog(item.catalogId);
        if (!cat) return;
        if (cat.category === 'funny') {
          io.to(room.code).emit('city:sfx', { kind: 'squeak', x: player.x, y: player.y + 1, z: player.z, playerId: player.id });
        } else {
          if (item.purchasedBy !== player.id) {
            if (player.coins < cat.price) return;
            player.coins -= cat.price;
            io.to(room.code).emit('city:sfx', { kind: 'cash', x: player.x, y: player.y + 1, z: player.z, playerId: player.id });
          }
          if (cat.heal > 0) {
            player.health = Math.min(player.maxHealth, player.health + cat.heal);
          }
          // Respawn item back on shelf after consumption
          item.holderId = null;
          item.purchasedBy = null;
          item.x = item.homeX;
          item.y = item.homeY;
          item.z = item.homeZ;
          item.vx = 0;
          item.vy = 0;
          item.vz = 0;
          io.to(room.code).emit('city:sfx', { kind: 'shop_consume', catalogId: cat.id, playerId: player.id });
          io.to(room.code).emit('room:state', serializeRoom(room));
        }
      } else if (kind === 'shop_buy') {
        const catalogId = String(payload?.catalogId || '');
        const cat = SHOP_CATALOG.find((c) => c.id === catalogId);
        if (!cat) return;
        if (Math.hypot(player.x - MINI_SHOP_POS.centerX, player.z - MINI_SHOP_POS.centerZ) > 8.0) return;
        if (player.coins < cat.price) return;

        player.coins -= cat.price;
        if (cat.heal > 0) {
          player.health = Math.min(player.maxHealth, player.health + cat.heal);
        }
        // If buying a funny item, put one in their hand if hands free!
        if (cat.category === 'funny') {
          const alreadyHolding = room.city.shopItems.some((i) => i.holderId === player.id);
          if (!alreadyHolding) {
            const avail = room.city.shopItems.find((i) => i.catalogId === cat.id && !i.holderId);
            if (avail) {
              avail.holderId = player.id;
              avail.purchasedBy = player.id;
            }
          }
        }
        // Also mark held shelf item paid if ringing up at register
        const held = room.city.shopItems.find((i) => i.holderId === player.id);
        if (held && held.catalogId === cat.id) {
          held.purchasedBy = player.id;
        }
        io.to(room.code).emit('city:sfx', {
          kind: 'cash',
          catalogId: cat.id,
          x: MINI_SHOP_POS.registerX,
          y: MINI_SHOP_POS.registerY,
          z: MINI_SHOP_POS.registerZ,
          playerId: player.id,
        });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'skate_mount') {
        const boardId = String(payload?.boardId || '');
        const board = room.city.skateboards.find((b) => b.id === boardId);
        if (!board || board.riderId) return;
        if (Math.hypot(player.x - board.x, player.z - board.z) > 4.2) return;
        for (const b of room.city.skateboards) {
          if (b.riderId === player.id) b.riderId = null;
        }
        board.riderId = player.id;
        board.vx = 0;
        board.vy = 0;
        board.vz = 0;
        io.to(room.code).emit('city:sfx', { kind: 'ollie', x: board.x, y: board.y, z: board.z, playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'skate_dismount') {
        const board = room.city.skateboards.find((b) => b.riderId === player.id);
        if (!board) return;
        board.riderId = null;
        board.trickPitch = 0;
        board.trickRoll = 0;
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'skate_update') {
        const board = room.city.skateboards.find((b) => b.riderId === player.id);
        if (!board) return;
        const bx = Number(payload?.x);
        const by = Number(payload?.y);
        const bz = Number(payload?.z);
        const byaw = Number(payload?.yaw);
        const tp = Number(payload?.trickPitch) || 0;
        const tr = Number(payload?.trickRoll) || 0;
        if (Number.isFinite(bx) && Number.isFinite(by) && Number.isFinite(bz)) {
          if (Math.hypot(bx - player.x, bz - player.z) < 6.0) {
            board.x = bx;
            board.y = by;
            board.z = bz;
            board.yaw = Number.isFinite(byaw) ? byaw : board.yaw;
            board.trickPitch = tp;
            board.trickRoll = tr;
          }
        }
      } else if (kind === 'skate_trick') {
        const board = room.city.skateboards.find((b) => b.riderId === player.id);
        if (!board) return;
        player.coins += 5;
        io.to(room.code).emit('city:sfx', {
          kind: String(payload?.trickType || 'ollie'),
          x: board.x,
          y: board.y,
          z: board.z,
          playerId: player.id,
        });
      } else if (kind === 'arcade_join') {
        const gameId = String(payload?.gameId || '') as ArcadeGameId;
        const machine = ARCADE_MACHINES.find((m) => m.id === gameId);
        if (!machine) return;
        // Must be inside Pixel Arcade (near one of the machines)
        const nearArcade = ARCADE_MACHINES.some((m) => Math.hypot(player.x - m.x, player.z - m.z) <= 5.8);
        if (!nearArcade) return;

        // Remove player from other arcade active lists when switching cabinets
        for (const gId of Object.keys(room.city.arcade.activePlayers) as ArcadeGameId[]) {
          if (gId !== gameId) {
            room.city.arcade.activePlayers[gId] = room.city.arcade.activePlayers[gId].filter((id) => id !== player.id);
          }
        }
        if (!room.city.arcade.activePlayers[gameId].includes(player.id)) {
          room.city.arcade.activePlayers[gameId].push(player.id);
        }

        // Release single-player stations if player switched away from them
        const hoops = room.city.arcade.hoops;
        const mole = room.city.arcade.whackamole;
        const ah = room.city.arcade.airHockey;
        if (gameId !== 'hoops' && hoops.playerId === player.id) {
          hoops.playerId = null;
          hoops.playerName = null;
          hoops.active = false;
        }
        if (gameId !== 'whackamole' && mole.playerId === player.id) {
          mole.playerId = null;
          mole.playerName = null;
          mole.active = false;
          mole.holes = createEmptyMoleHoles();
        }
        if (gameId !== 'airhockey') {
          if (ah.seat0 === player.id) {
            ah.seat0 = null;
            ah.seat0Name = null;
          }
          if (ah.seat1 === player.id) {
            ah.seat1 = null;
            ah.seat1Name = null;
          }
          delete room.airHockeyInputs[player.id];
        }

        if (gameId === 'airhockey') {
          const reqSeat = payload?.seatIndex;
          const resetTable = () => {
            ah.score0 = 0;
            ah.score1 = 0;
            ah.winner = null;
            ah.lastScorer = null;
            ah.servePause = 0.35;
            ah.puckX = 0;
            ah.puckY = 0;
            ah.puckVx = 0.35;
            ah.puckVy = 0.78;
          };
          if (reqSeat === 0) {
            if (!ah.seat0 || ah.seat0 === player.id) {
              if (ah.seat1 === player.id) {
                ah.seat1 = null;
                ah.seat1Name = null;
              }
              ah.seat0 = player.id;
              ah.seat0Name = player.name;
              if (!ah.seat1 || ah.winner) resetTable();
            }
          } else if (reqSeat === 1) {
            if (!ah.seat1 || ah.seat1 === player.id) {
              if (ah.seat0 === player.id) {
                ah.seat0 = null;
                ah.seat0Name = null;
              }
              ah.seat1 = player.id;
              ah.seat1Name = player.name;
              resetTable();
            }
          } else if (reqSeat === -1) {
            // Explicitly step back to spectate
            if (ah.seat0 === player.id) {
              ah.seat0 = null;
              ah.seat0Name = null;
            }
            if (ah.seat1 === player.id) {
              ah.seat1 = null;
              ah.seat1Name = null;
            }
            delete room.airHockeyInputs[player.id];
          } else if (ah.seat0 !== player.id && ah.seat1 !== player.id) {
            if (!ah.seat0) {
              ah.seat0 = player.id;
              ah.seat0Name = player.name;
              if (!ah.seat1 || ah.winner) resetTable();
            } else if (!ah.seat1) {
              ah.seat1 = player.id;
              ah.seat1Name = player.name;
              resetTable();
            }
          }
        } else if (gameId === 'hoops') {
          const wantLeave = payload?.seatIndex === -1;
          if (wantLeave && hoops.playerId === player.id) {
            hoops.playerId = null;
            hoops.playerName = null;
            hoops.active = false;
          } else if (!wantLeave && (!hoops.playerId || hoops.playerId === player.id)) {
            hoops.playerId = player.id;
            hoops.playerName = player.name;
          }
        } else if (gameId === 'whackamole') {
          const wantLeave = payload?.seatIndex === -1;
          if (wantLeave && mole.playerId === player.id) {
            mole.playerId = null;
            mole.playerName = null;
            mole.active = false;
            mole.holes = createEmptyMoleHoles();
          } else if (!wantLeave && (!mole.playerId || mole.playerId === player.id)) {
            mole.playerId = player.id;
            mole.playerName = player.name;
          }
        }

        io.to(room.code).emit('city:sfx', { kind: 'coin', x: machine.x, y: 1.2, z: machine.z, playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'arcade_leave') {
        for (const gId of Object.keys(room.city.arcade.activePlayers) as ArcadeGameId[]) {
          room.city.arcade.activePlayers[gId] = room.city.arcade.activePlayers[gId].filter((id) => id !== player.id);
        }
        const ah = room.city.arcade.airHockey;
        if (ah.seat0 === player.id) {
          ah.seat0 = null;
          ah.seat0Name = null;
        }
        if (ah.seat1 === player.id) {
          ah.seat1 = null;
          ah.seat1Name = null;
        }
        delete room.airHockeyInputs[player.id];
        const hoops = room.city.arcade.hoops;
        if (hoops.playerId === player.id) {
          hoops.playerId = null;
          hoops.playerName = null;
          hoops.active = false;
        }
        const mole = room.city.arcade.whackamole;
        if (mole.playerId === player.id) {
          mole.playerId = null;
          mole.playerName = null;
          mole.active = false;
          mole.holes = createEmptyMoleHoles();
        }
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'arcade_score') {
        const gameId = String(payload?.gameId || '') as ArcadeGameId;
        const score = Math.max(0, Math.min(999999, Math.floor(Number(payload?.score) || 0)));
        if (!room.city.arcade.highScores[gameId]) return;
        const isRecord = recordArcadeLeaderboardScore(room.city.arcade, gameId, player.id, player.name, score);
        if (isRecord) {
          player.coins += 15;
          io.to(room.code).emit('city:sfx', { kind: 'goal', playerId: player.id });
        } else if (score > 0) {
          player.coins += 5;
        }
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'airhockey_input') {
        const ah = room.city.arcade.airHockey;
        if (ah.seat0 !== player.id && ah.seat1 !== player.id) return;
        const x = Number(payload?.x);
        const y = Number(payload?.y);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          room.airHockeyInputs[player.id] = {
            x: Math.max(-0.9, Math.min(0.9, x)),
            y: Math.max(-1.35, Math.min(1.35, y)),
          };
        }
      } else if (kind === 'airhockey_reset') {
        const ah = room.city.arcade.airHockey;
        if (ah.seat0 === player.id || ah.seat1 === player.id) {
          ah.score0 = 0;
          ah.score1 = 0;
          ah.winner = null;
          ah.lastScorer = null;
          ah.servePause = 0.35;
          ah.puckX = 0;
          ah.puckY = 0;
          ah.puckVx = (Math.random() > 0.5 ? 1 : -1) * 0.35;
          ah.puckVy = 0.82;
          io.to(room.code).emit('city:sfx', { kind: 'coin', x: 47.7, y: 1.0, z: 13.4, playerId: player.id });
          io.to(room.code).emit('room:state', serializeRoom(room));
        }
      } else if (kind === 'hoops_start') {
        const hoops = room.city.arcade.hoops;
        if (hoops.playerId && hoops.playerId !== player.id) return;
        hoops.playerId = player.id;
        hoops.playerName = player.name;
        hoops.active = true;
        hoops.finished = false;
        hoops.duration = 45;
        hoops.timeRemaining = 45;
        hoops.score = 0;
        hoops.streak = 0;
        hoops.bestStreak = 0;
        hoops.shotsMade = 0;
        hoops.shotsAttempted = 0;
        hoops.lastGoalAt = 0;
        io.to(room.code).emit('city:sfx', { kind: 'coin', x: 41.7, y: 1.2, z: 11.6, playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'hoops_shot') {
        const hoops = room.city.arcade.hoops;
        if (hoops.playerId !== player.id || !hoops.active) return;
        const made = Boolean(payload?.made);
        const swish = Boolean(payload?.swish);
        hoops.shotsAttempted += 1;
        if (made) {
          hoops.shotsMade += 1;
          hoops.streak += 1;
          if (hoops.streak > hoops.bestStreak) hoops.bestStreak = hoops.streak;
          const pts = (swish ? 3 : 2) + (hoops.streak >= 3 ? 1 : 0);
          hoops.score += pts;
          hoops.lastGoalAt = Date.now();
          recordArcadeLeaderboardScore(room.city.arcade, 'hoops', player.id, player.name, hoops.score);
          io.to(room.code).emit('city:sfx', { kind: 'swish', x: 41.7, y: 1.6, z: 11.6, playerId: player.id });
        } else {
          hoops.streak = 0;
        }
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'mole_start') {
        const mole = room.city.arcade.whackamole;
        if (mole.playerId && mole.playerId !== player.id) return;
        mole.playerId = player.id;
        mole.playerName = player.name;
        mole.active = true;
        mole.finished = false;
        mole.duration = 35;
        mole.timeRemaining = 35;
        mole.score = 0;
        mole.hits = 0;
        mole.misses = 0;
        mole.combo = 0;
        mole.maxCombo = 0;
        mole.level = 1;
        mole.spawnCooldown = 0.25;
        mole.holes = createEmptyMoleHoles();
        io.to(room.code).emit('city:sfx', { kind: 'coin', x: 41.7, y: 1.2, z: 15.0, playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'mole_whack') {
        const mole = room.city.arcade.whackamole;
        if (mole.playerId !== player.id || !mole.active) return;
        const holeIdx = Math.floor(Number(payload?.holeIndex));
        if (!Number.isInteger(holeIdx) || holeIdx < 0 || holeIdx >= mole.holes.length) return;
        const hole = mole.holes[holeIdx];
        if (!hole || hole.whacked) return;

        if (hole.kind === 'normal' || hole.kind === 'gold') {
          const isGold = hole.kind === 'gold';
          hole.whacked = true;
          hole.ttl = 0.16;
          mole.hits += 1;
          mole.combo += 1;
          if (mole.combo > mole.maxCombo) mole.maxCombo = mole.combo;
          const pts = (isGold ? 25 : 10) + Math.min(20, (mole.combo - 1) * 2);
          mole.score += pts;
          recordArcadeLeaderboardScore(room.city.arcade, 'whackamole', player.id, player.name, mole.score);
          io.to(room.code).emit('city:sfx', {
            kind: isGold ? 'mole_gold' : 'mole_hit',
            x: 41.7,
            y: 1.1,
            z: 15.0,
            playerId: player.id,
          });
        } else if (hole.kind === 'bomb') {
          hole.whacked = true;
          hole.ttl = 0.18;
          mole.combo = 0;
          mole.score = Math.max(0, mole.score - 15);
          io.to(room.code).emit('city:sfx', { kind: 'mole_bomb', x: 41.7, y: 1.1, z: 15.0, playerId: player.id });
        } else {
          mole.misses += 1;
          mole.combo = 0;
        }
        io.to(room.code).emit('room:state', serializeRoom(room));
      }
    });

    socket.on('rides:interact', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;

      const kind = String(payload?.kind || '');
      const coaster = room.rides.coaster;
      const tower = room.rides.tower;

      if (kind === 'coaster_board') {
        if (coaster.phase !== 'boarding' && coaster.phase !== 'exiting') return;
        const dist = Math.hypot(player.x - COASTER_STATION.x, player.z - COASTER_STATION.z);
        if (dist > 6.8 || Math.abs(player.y - COASTER_STATION.y) > 2.8) return;
        if (Object.values(coaster.seats).includes(player.id)) return;

        let chosenSeat: string | null = null;
        for (let i = 0; i < COASTER_SEAT_COUNT; i++) {
          const sid = `coaster-${i}`;
          if (!coaster.seats[sid]) {
            chosenSeat = sid;
            break;
          }
        }
        if (!chosenSeat) return;

        releasePlayerParkClaims(room, player);
        coaster.seats[chosenSeat] = player.id;
        if (coaster.phase === 'exiting') {
          coaster.phase = 'boarding';
          coaster.exitingRemaining = 0;
          coaster.boardingRemaining = 4.5;
        } else if (coaster.boardingRemaining <= 0) {
          coaster.boardingRemaining = 4.5;
        }
        const idx = Number(chosenSeat.split('-')[1]) || 0;
        const tf = getCoasterSeatTransform(idx, coaster.s);
        player.x = tf.pos.x;
        player.y = tf.pos.y;
        player.z = tf.pos.z;
        io.to(room.code).emit('rides:sfx', { kind: 'latch', ride: 'coaster', playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'coaster_exit') {
        if (coaster.phase !== 'boarding' && coaster.phase !== 'exiting') return;
        let wasSeated = false;
        for (const [sid, pid] of Object.entries(coaster.seats)) {
          if (pid === player.id) {
            delete coaster.seats[sid];
            wasSeated = true;
          }
        }
        if (!wasSeated) return;
        player.x = COASTER_STATION.exitX;
        player.y = COASTER_STATION.exitY;
        player.z = COASTER_STATION.exitZ;
        player.vx = 0;
        player.vy = 0;
        player.vz = 0;
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'coaster_launch') {
        if (coaster.phase !== 'boarding') return;
        if (!Object.values(coaster.seats).includes(player.id)) return;
        coaster.phase = 'running';
        coaster.boardingRemaining = 0;
        coaster.speed = 6.5;
        io.to(room.code).emit('rides:sfx', { kind: 'coaster_launch', playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'tower_board') {
        if (tower.phase !== 'boarding' && tower.phase !== 'exiting') return;
        const dist = Math.hypot(player.x - TOWER_POS.x, player.z - TOWER_POS.z);
        if (dist > 6.2 || Math.abs(player.y - TOWER_POS.deckY) > 2.8) return;
        if (Object.values(tower.seats).includes(player.id)) return;

        let chosenSeat: string | null = null;
        for (let i = 0; i < TOWER_SEAT_COUNT; i++) {
          const sid = `tower-${i}`;
          if (!tower.seats[sid]) {
            chosenSeat = sid;
            break;
          }
        }
        if (!chosenSeat) return;

        releasePlayerParkClaims(room, player);
        tower.seats[chosenSeat] = player.id;
        if (tower.phase === 'exiting') {
          tower.phase = 'boarding';
          tower.phaseTimer = 4.5;
        } else if (tower.phaseTimer <= 0) {
          tower.phaseTimer = 4.5;
        }
        const idx = Number(chosenSeat.split('-')[1]) || 0;
        const tf = getTowerSeatTransform(idx, tower.height);
        player.x = tf.pos.x;
        player.y = tf.pos.y;
        player.z = tf.pos.z;
        io.to(room.code).emit('rides:sfx', { kind: 'latch', ride: 'tower', playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'tower_exit') {
        if (tower.phase !== 'boarding' && tower.phase !== 'exiting') return;
        let wasSeated = false;
        for (const [sid, pid] of Object.entries(tower.seats)) {
          if (pid === player.id) {
            delete tower.seats[sid];
            wasSeated = true;
          }
        }
        if (!wasSeated) return;
        player.x = TOWER_POS.exitX;
        player.y = TOWER_POS.exitY;
        player.z = TOWER_POS.exitZ;
        player.vx = 0;
        player.vy = 0;
        player.vz = 0;
        io.to(room.code).emit('room:state', serializeRoom(room));
      } else if (kind === 'tower_launch') {
        if (tower.phase !== 'boarding') return;
        if (!Object.values(tower.seats).includes(player.id)) return;
        tower.phase = 'locking';
        tower.phaseTimer = 0.95;
        io.to(room.code).emit('rides:sfx', { kind: 'tower_lock', playerId: player.id });
        io.to(room.code).emit('room:state', serializeRoom(room));
      }
    });

    socket.on('door:toggle', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;
      const door = DOORS.find((d) => d.id === payload?.doorId);
      if (!door) return;
      const dist = Math.hypot(player.x - door.x, player.y - door.y, player.z - door.z);
      if (dist > 5.5) return;

      const nextOpen = !room.doors[door.id];
      room.doors[door.id] = nextOpen;
      if (!nextOpen) {
        const mask = buildDoorClosedMask(room.doors);
        const nowSec = Date.now() / 1000;
        for (const p of room.players.values()) {
          if (!p.alive) continue;
          if (Math.hypot(p.x - door.x, p.z - door.z) < 3.5) {
            const fixed = resolveStaticOverlap(p.x, p.y, p.z, nowSec, mask);
            if (Math.hypot(fixed.x - p.x, fixed.z - p.z) > 0.05) {
              p.x = fixed.x;
              p.y = fixed.y;
              p.z = fixed.z;
              io.to(p.socketId).emit('player:correct', { x: p.x, y: p.y, z: p.z });
            }
          }
        }
      }
      io.to(room.code).emit('room:state', serializeRoom(room));
    });

    socket.on('player:move', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || (room.phase !== 'playing' && room.phase !== 'countdown')) return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;

      const nx = Number(payload?.x);
      const ny = Number(payload?.y);
      const nz = Number(payload?.z);
      const yaw = Number(payload?.yaw);
      const pitch = Number(payload?.pitch);
      const vx = Number(payload?.vx) || 0;
      const vy = Number(payload?.vy) || 0;
      const vz = Number(payload?.vz) || 0;

      if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return;
      if (room.phase === 'countdown') {
        player.yaw = Number.isFinite(yaw) ? yaw : player.yaw;
        player.pitch = Number.isFinite(pitch) ? Math.max(-1.5, Math.min(1.5, pitch)) : player.pitch;
        return;
      }

      // While seated on a park seat, roller coaster, or drop tower, server keeps player anchored to seat pos
      const isSeated =
        Object.values(room.park.seats).includes(player.id) ||
        Object.values(room.rides.coaster.seats).includes(player.id) ||
        Object.values(room.rides.tower.seats).includes(player.id);
      if (isSeated) {
        player.yaw = Number.isFinite(yaw) ? yaw : player.yaw;
        player.pitch = Number.isFinite(pitch) ? Math.max(-1.5, Math.min(1.5, pitch)) : player.pitch;
        return;
      }

      const now = Date.now();
      const dtSec = Math.min(0.5, Math.max(0.02, (now - player.lastMoveAt) / 1000));
      player.lastMoveAt = now;

      // Time-scaled sanity bounds: accommodate sprint, knockback, jump pads & network jitter without deadlocking
      const dx = nx - player.x;
      const dz = nz - player.z;
      const distXZ = Math.hypot(dx, dz);
      const maxDistXZ = Math.max(5.5, dtSec * 42 + 3.0);

      let targetX = nx;
      let targetZ = nz;
      let corrected = false;
      if (distXZ > maxDistXZ) {
        const scale = maxDistXZ / distXZ;
        targetX = player.x + dx * scale;
        targetZ = player.z + dz * scale;
        corrected = true;
      }

      const bound = ARENA_HALF_SIZE - PLAYER_RADIUS - 0.2;
      targetX = Math.max(-bound, Math.min(bound, targetX));
      targetZ = Math.max(-bound, Math.min(bound, targetZ));
      const targetY = Math.max(-15, Math.min(35, ny));

      // Enforce shared solid walls, closed doors, trees, and terrain floor on server
      const resolved = resolveStaticOverlap(
        targetX,
        targetY,
        targetZ,
        now / 1000,
        buildDoorClosedMask(room.doors)
      );

      if (Math.hypot(resolved.x - targetX, resolved.z - targetZ) > 1.2 || resolved.y - targetY > 0.8) {
        corrected = true;
      }

      player.x = resolved.x;
      player.y = resolved.y;
      player.z = resolved.z;
      player.yaw = Number.isFinite(yaw) ? yaw : player.yaw;
      player.pitch = Number.isFinite(pitch) ? Math.max(-1.5, Math.min(1.5, pitch)) : player.pitch;
      player.vx = Math.max(-45, Math.min(45, vx));
      player.vy = Math.max(-45, Math.min(45, vy));
      player.vz = Math.max(-45, Math.min(45, vz));

      if (corrected) {
        io.to(player.socketId).emit('player:correct', { x: player.x, y: player.y, z: player.z });
      }

      // Ring-out / ocean void check
      if (player.y < VOID_DEATH_Y) {
        const recentAttacker =
          player.lastAttackerId && now - player.lastAttackedAt < 6000
            ? room.players.get(player.lastAttackerId) ?? null
            : null;
        handleElimination(room, player, recentAttacker, 'void');
      }
    });

    socket.on('player:switchWeapon', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room) return;
      const player = room.players.get(link.playerId);
      if (!player) return;
      const w = payload?.weapon as WeaponId;
      if (player.unlockedWeapons.includes(w)) {
        player.weapon = w;
        player.reloadingUntil = 0;
      }
    });

    socket.on('player:reload', () => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;
      const spec = WEAPONS[player.weapon];
      if (player.ammo[player.weapon] >= spec.maxAmmo) return;
      const now = Date.now();
      if (player.reloadingUntil > now) return;
      player.reloadingUntil = now + spec.reloadTimeMs;
      setTimeout(() => {
        if (player.reloadingUntil > 0 && Date.now() >= player.reloadingUntil - 50) {
          player.ammo[player.weapon] = spec.maxAmmo;
          player.reloadingUntil = 0;
          io.to(player.socketId).emit('player:reloaded', { weapon: player.weapon, ammo: spec.maxAmmo });
        }
      }, spec.reloadTimeMs);
    });

    socket.on('player:pickupCrate', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing' || room.settings.mode === 'slipper') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;
      const crate = WEAPON_CRATES.find((c) => c.id === payload?.crateId);
      if (!crate) return;
      const dist = Math.hypot(player.x - crate.x, player.y - crate.y, player.z - crate.z);
      if (dist > 4.5) return;

      if (!player.unlockedWeapons.includes(crate.weapon)) {
        player.unlockedWeapons.push(crate.weapon);
        io.to(player.socketId).emit('weapon:unlocked', { weapon: crate.weapon });
      }
      player.ammo[crate.weapon] = WEAPONS[crate.weapon].maxAmmo;
    });

    socket.on('player:trapHit', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;
      if (payload?.kind === 'bumper') {
        const dx = Number(payload?.dx) || 0;
        const dz = Number(payload?.dz) || 0;
        const len = Math.hypot(dx, dz) || 1;
        applyDamageAndKnockback(room, player, null, 8, (dx / len) * 18, 8, (dz / len) * 18, 'trap');
      }
    });

    socket.on('player:shoot', (payload) => {
      const link = socketToPlayer.get(socket.id);
      if (!link) return;
      const room = rooms.get(link.roomCode);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(link.playerId);
      if (!player || !player.alive) return;

      const weaponId = room.settings.mode === 'slipper' ? 'slipper' : player.weapon;
      if (!player.unlockedWeapons.includes(weaponId)) return;

      const spec = WEAPONS[weaponId];
      const now = Date.now();
      if (now < player.reloadingUntil) return;
      if (now - player.lastFireAt < spec.fireRateMs * 0.85) return;
      if (weaponId !== 'slipper' && player.ammo[weaponId] <= 0) return;

      player.lastFireAt = now;
      if (weaponId !== 'slipper') {
        player.ammo[weaponId] -= 1;
      }

      // Normalize direction from payload
      const rawDx = Number(payload?.dx) || 0;
      const rawDy = Number(payload?.dy) || 0;
      const rawDz = Number(payload?.dz) || -1;
      const dLen = Math.hypot(rawDx, rawDy, rawDz) || 1;
      const dx = rawDx / dLen;
      const dy = rawDy / dLen;
      const dz = rawDz / dLen;

      const ox = player.x + dx * 0.65;
      const oy = player.y + PLAYER_EYE_HEIGHT - 0.1 + dy * 0.65;
      const oz = player.z + dz * 0.65;

      // Melee mode (Slipper)
      if (weaponId === 'slipper') {
        io.to(room.code).emit('player:melee', { playerId: player.id, weapon: 'slipper' });
        for (const target of room.players.values()) {
          if (target.id === player.id || !target.alive) continue;
          const tx = target.x - player.x;
          const ty = target.y + 0.9 - (player.y + PLAYER_EYE_HEIGHT);
          const tz = target.z - player.z;
          const dist = Math.hypot(tx, ty, tz);
          if (dist <= spec.meleeRange) {
            const dot = (tx * dx + ty * dy + tz * dz) / (dist || 1);
            if (dot > 0.25 || dist < 1.6) {
              const horizLen = Math.hypot(tx, tz) || 1;
              applyDamageAndKnockback(
                room,
                target,
                player,
                spec.damage,
                (tx / horizLen) * spec.knockback,
                8.5,
                (tz / horizLen) * spec.knockback,
                'slipper'
              );
            }
          }
        }
        return;
      }

      // Authoritative Projectile Spawn
      const projId = `${player.id}-${now}-${Math.floor(Math.random() * 1000)}`;
      const proj: ServerProjectile = {
        id: projId,
        ownerId: player.id,
        weapon: weaponId,
        x: ox,
        y: oy,
        z: oz,
        vx: dx * spec.projectileSpeed,
        vy: dy * spec.projectileSpeed + (weaponId === 'banana' ? 2.2 : 0),
        vz: dz * spec.projectileSpeed,
        gravity: spec.gravity,
        createdAt: now,
        expiresAt: now + 3500,
      };
      room.projectiles.push(proj);

      io.to(room.code).emit('projectile:spawn', {
        id: proj.id,
        ownerId: proj.ownerId,
        weapon: proj.weapon,
        x: proj.x,
        y: proj.y,
        z: proj.z,
        vx: proj.vx,
        vy: proj.vy,
        vz: proj.vz,
        gravity: proj.gravity,
      });
    });

    socket.on('disconnect', () => {
      detachSocket(socket, false);
    });
  });

  // 20Hz Authoritative Simulation Loop for all rooms
  const TICK_MS = 50;
  setInterval(() => {
    const now = Date.now();
    const dt = TICK_MS / 1000;
    const worldTimeSec = now / 1000;

    for (const room of rooms.values()) {
      // Prune long-disconnected players during active match
      for (const [pid, p] of room.players.entries()) {
        if (!p.connected && p.disconnectedAt && now - p.disconnectedAt > 25000) {
          room.players.delete(pid);
        }
      }
      if (room.players.size === 0) {
        rooms.delete(room.code);
        continue;
      }

      if (room.phase === 'countdown') {
        room.countdownRemaining -= dt;
        if (room.countdownRemaining <= 0) {
          room.phase = 'playing';
          room.countdownRemaining = 0;
          room.timeRemaining = room.settings.matchDurationSec;
        }
      } else if (room.phase === 'playing') {
        room.timeRemaining = Math.max(0, room.timeRemaining - dt);
        if (room.timeRemaining <= 0) {
          finishMatch(room);
        }

        // Handle respawns & plunger decay
        for (const p of room.players.values()) {
          if (!p.alive && p.respawnAt > 0 && now >= p.respawnAt) {
            respawnPlayer(p, room);
            io.to(room.code).emit('player:respawned', { playerId: p.id, x: p.x, y: p.y, z: p.z, yaw: p.yaw });
          }
        }

        // Step projectiles with 3 sub-steps to prevent tunneling
        const remainingProjectiles: ServerProjectile[] = [];
        for (const proj of room.projectiles) {
          if (now >= proj.expiresAt) continue;

          const spec = WEAPONS[proj.weapon];
          const attacker = room.players.get(proj.ownerId) ?? null;
          let hit = false;
          let hitPlayer: ServerPlayer | null = null;
          const subSteps = 3;
          const subDt = dt / subSteps;

          for (let s = 0; s < subSteps; s++) {
            proj.vy -= proj.gravity * subDt;
            proj.x += proj.vx * subDt;
            proj.y += proj.vy * subDt;
            proj.z += proj.vz * subDt;

            // Check player hit (capsule check)
            for (const target of room.players.values()) {
              if (!target.alive || target.id === proj.ownerId) continue;
              const dx = proj.x - target.x;
              const dz = proj.z - target.z;
              const horizDist = Math.hypot(dx, dz);
              if (horizDist <= PLAYER_RADIUS + 0.35 && proj.y >= target.y - 0.1 && proj.y <= target.y + PLAYER_HEIGHT + 0.2) {
                hit = true;
                hitPlayer = target;
                break;
              }
            }
            if (hit) break;

            // Check world hit
            if (checkPointHitsWorld(proj.x, proj.y, proj.z, worldTimeSec, room.doors)) {
              hit = true;
              break;
            }
          }

          if (hit) {
            if (proj.weapon === 'rocket') {
              // Explosive splash damage & knockback
              io.to(room.code).emit('projectile:impact', {
                id: proj.id,
                weapon: proj.weapon,
                x: proj.x,
                y: proj.y,
                z: proj.z,
              });
              for (const target of room.players.values()) {
                if (!target.alive) continue;
                const tx = target.x - proj.x;
                const ty = target.y + 0.9 - proj.y;
                const tz = target.z - proj.z;
                const dist = Math.hypot(tx, ty, tz);
                if (dist <= spec.splashRadius) {
                  const falloff = 1 - (dist / spec.splashRadius) * 0.65;
                  const horiz = Math.hypot(tx, tz) || 1;
                  // Allow rocket-jumping yourself with reduced self-damage!
                  const isSelf = target.id === proj.ownerId;
                  const dmg = isSelf ? spec.damage * 0.25 * falloff : spec.damage * falloff;
                  applyDamageAndKnockback(
                    room,
                    target,
                    isSelf ? null : attacker,
                    dmg,
                    (tx / horiz) * spec.knockback * falloff,
                    Math.max(6, 12 * falloff),
                    (tz / horiz) * spec.knockback * falloff,
                    'rocket'
                  );
                }
              }
            } else {
              io.to(room.code).emit('projectile:impact', {
                id: proj.id,
                weapon: proj.weapon,
                x: proj.x,
                y: proj.y,
                z: proj.z,
                hitPlayerId: hitPlayer?.id ?? null,
              });
              if (hitPlayer) {
                const horiz = Math.hypot(proj.vx, proj.vz) || 1;
                applyDamageAndKnockback(
                  room,
                  hitPlayer,
                  attacker,
                  spec.damage,
                  (proj.vx / horiz) * spec.knockback,
                  proj.weapon === 'water' ? 3.5 : 4.5,
                  (proj.vz / horiz) * spec.knockback,
                  proj.weapon
                );
              }
            }
          } else {
            remainingProjectiles.push(proj);
          }
        }
        room.projectiles = remainingProjectiles;

        // Authoritative Park Simulation (Swings, Seesaw, Basketball, Bins)
        const parkActors = Array.from(room.players.values()).map((p) => ({
          id: p.id,
          x: p.x,
          y: p.y,
          z: p.z,
          alive: p.alive,
        }));
        const parkEvents = stepParkSimulation(room.park, dt, parkActors, room.seatInputs, now);
        // Update seated player world coordinates & held basketball position
        for (const [seatId, pid] of Object.entries(room.park.seats)) {
          const sp = room.players.get(pid);
          const seatDef = PARK_SEATS.find((s) => s.id === seatId);
          if (sp && sp.alive && seatDef) {
            const wp = getSeatWorldPos(seatDef, room.park);
            sp.x = wp.x;
            sp.y = wp.y;
            sp.z = wp.z;
          } else {
            delete room.park.seats[seatId];
          }
        }
        if (room.park.ball.holderId) {
          const holder = room.players.get(room.park.ball.holderId);
          if (holder && holder.alive) {
            room.park.ball.x = holder.x - Math.sin(holder.yaw) * 0.85;
            room.park.ball.y = holder.y + 1.25;
            room.park.ball.z = holder.z - Math.cos(holder.yaw) * 0.85;
          } else {
            room.park.ball.holderId = null;
          }
        }
        if (parkEvents.scored) {
          io.to(room.code).emit('park:sfx', { kind: 'swish', x: PARK_HOOP.rimX, y: PARK_HOOP.rimY, z: PARK_HOOP.rimZ });
        } else if (parkEvents.bounced) {
          io.to(room.code).emit('park:sfx', { kind: 'bounce', x: room.park.ball.x, y: room.park.ball.y, z: room.park.ball.z });
        }
        if (parkEvents.binKnockedIds.length > 0) {
          io.to(room.code).emit('park:sfx', { kind: 'bin', x: room.players.values().next().value?.x ?? -6, y: 0.4, z: -28 });
        }

        // Authoritative City Features Simulation (Mini Shop items, Arcade Air Hockey, Skateboards)
        const cityEvents = stepCityFeaturesSimulation(room.city, dt, parkActors, room.airHockeyInputs, now);
        for (const item of room.city.shopItems) {
          if (item.holderId) {
            const holder = room.players.get(item.holderId);
            if (holder && holder.alive) {
              item.x = holder.x - Math.sin(holder.yaw) * 0.75;
              item.y = holder.y + 1.2;
              item.z = holder.z - Math.cos(holder.yaw) * 0.75;
            }
          }
        }
        if (cityEvents.airHockeyGoal !== undefined) {
          io.to(room.code).emit('city:sfx', { kind: 'goal', x: 47.7, y: 1.0, z: 13.4 });
          if (room.city.arcade.airHockey.winner) {
            const ah = room.city.arcade.airHockey;
            const winPid = cityEvents.airHockeyGoal === 0 ? ah.seat0 : ah.seat1;
            const winScore = cityEvents.airHockeyGoal === 0 ? ah.score0 : ah.score1;
            const wp = winPid ? room.players.get(winPid) : null;
            if (wp) {
              wp.coins += 20;
              recordArcadeLeaderboardScore(room.city.arcade, 'airhockey', wp.id, wp.name, winScore);
            }
          }
        }
        if (cityEvents.hoopsFinished) {
          const hf = cityEvents.hoopsFinished;
          const hp = room.players.get(hf.playerId);
          if (hp && hf.score > 0) hp.coins += Math.min(25, Math.max(5, Math.floor(hf.score / 2)));
          recordArcadeLeaderboardScore(room.city.arcade, 'hoops', hf.playerId, hf.playerName, hf.score);
          io.to(room.code).emit('city:sfx', { kind: 'buzzer', x: 41.7, y: 1.5, z: 11.6, playerId: hf.playerId });
        }
        if (cityEvents.moleFinished) {
          const mf = cityEvents.moleFinished;
          const mp = room.players.get(mf.playerId);
          if (mp && mf.score > 0) mp.coins += Math.min(25, Math.max(5, Math.floor(mf.score / 20)));
          recordArcadeLeaderboardScore(room.city.arcade, 'whackamole', mf.playerId, mf.playerName, mf.score);
          io.to(room.code).emit('city:sfx', { kind: 'buzzer', x: 41.7, y: 1.2, z: 15.0, playerId: mf.playerId });
        }

        // Authoritative Extreme Rides Simulation (Mega Roller Coaster & Free Fall Tower)
        const activeRideIds = new Set<string>();
        for (const p of room.players.values()) {
          if (p.alive) activeRideIds.add(p.id);
        }
        const rideEvents = stepRidesSimulation(room.rides, dt, activeRideIds);
        for (const [sid, pid] of Object.entries(room.rides.coaster.seats)) {
          const sp = room.players.get(pid);
          if (sp && sp.alive) {
            const idx = Number(sid.split('-')[1]) || 0;
            const tf = getCoasterSeatTransform(idx, room.rides.coaster.s);
            sp.x = tf.pos.x;
            sp.y = tf.pos.y;
            sp.z = tf.pos.z;
          }
        }
        for (const [sid, pid] of Object.entries(room.rides.tower.seats)) {
          const sp = room.players.get(pid);
          if (sp && sp.alive) {
            const idx = Number(sid.split('-')[1]) || 0;
            const tf = getTowerSeatTransform(idx, room.rides.tower.height);
            sp.x = tf.pos.x;
            sp.y = tf.pos.y;
            sp.z = tf.pos.z;
          }
        }
        if (rideEvents.coasterLaunched) io.to(room.code).emit('rides:sfx', { kind: 'coaster_launch' });
        if (rideEvents.coasterBraked) io.to(room.code).emit('rides:sfx', { kind: 'coaster_brake' });
        if (rideEvents.coasterFinished) io.to(room.code).emit('rides:sfx', { kind: 'coaster_finish' });
        if (rideEvents.towerLocked) io.to(room.code).emit('rides:sfx', { kind: 'tower_lock' });
        if (rideEvents.towerAscending) io.to(room.code).emit('rides:sfx', { kind: 'tower_ascend' });
        if (rideEvents.towerTopPause) io.to(room.code).emit('rides:sfx', { kind: 'tower_top' });
        if (rideEvents.towerDrop) io.to(room.code).emit('rides:sfx', { kind: 'tower_drop' });
        if (rideEvents.towerBraked) io.to(room.code).emit('rides:sfx', { kind: 'tower_brake' });
        if (rideEvents.towerFinished) io.to(room.code).emit('rides:sfx', { kind: 'tower_finish' });

        // Dangerous Coaster Track Collision for Pedestrians
        if (room.rides.coaster.phase === 'running' && room.rides.coaster.speed > 13) {
          const seatedSet = new Set(Object.values(room.rides.coaster.seats));
          const cars = getCoasterCarPositions(room.rides.coaster.s);
          for (const p of room.players.values()) {
            if (!p.alive || seatedSet.has(p.id)) continue;
            const lastHit = coasterHitCooldowns.get(p.id) ?? 0;
            if (now - lastHit < 1200) continue;
            for (const car of cars) {
              const dx = p.x - car.x;
              const dz = p.z - car.z;
              const distXZ = Math.hypot(dx, dz);
              if (distXZ < 1.65 && Math.abs(p.y + 0.9 - car.y) < 1.75) {
                coasterHitCooldowns.set(p.id, now);
                const len = distXZ || 1;
                applyDamageAndKnockback(
                  room,
                  p,
                  null,
                  25,
                  (dx / len) * 24,
                  11.5,
                  (dz / len) * 24,
                  'trap'
                );
                break;
              }
            }
          }
        }
      }

      io.to(room.code).emit('room:state', serializeRoom(room));
    }
  }, TICK_MS);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CHAOS ARENA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
