import React from 'react';
import { Volume2, VolumeX, Trophy, LogOut, RotateCcw, Coins } from 'lucide-react';
import {
  GAME_MODES,
  GameMode,
  KillFeedItem,
  MatchPhase,
  PlayerSnapshot,
  WEAPON_ORDER,
  WEAPONS,
  WeaponId,
} from '../shared/gameConfig';
import { LocalHudSnapshot } from '../game/ChaosEngine';

interface GameHUDProps {
  mode: 'multiplayer' | 'practice' | 'explore';
  phase: MatchPhase;
  gameMode: GameMode;
  roomCode?: string;
  timeRemaining: number;
  countdownRemaining: number;
  teamScores: [number, number];
  players: PlayerSnapshot[];
  localPlayerId: string;
  hud: LocalHudSnapshot;
  killFeed: KillFeedItem[];
  hitFlash: boolean;
  damageFlash: boolean;
  muted: boolean;
  scoreboardOpen: boolean;
  isTouchLayout: boolean;
  onToggleMute: () => void;
  onToggleScoreboard: () => void;
  onSwitchWeapon: (w: WeaponId) => void;
  onLeaveMatch: () => void;
  onRequestAim: () => void;
  onToggleRideCamera?: () => void;
  onLaunchRide?: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  mode,
  phase,
  gameMode,
  roomCode,
  timeRemaining,
  countdownRemaining,
  teamScores,
  players,
  localPlayerId,
  hud,
  killFeed,
  hitFlash,
  damageFlash,
  muted,
  scoreboardOpen,
  isTouchLayout,
  onToggleMute,
  onToggleScoreboard,
  onSwitchWeapon,
  onLeaveMatch,
  onRequestAim,
  onToggleRideCamera,
  onLaunchRide,
}) => {
  const localPlayer = players.find((p) => p.id === localPlayerId);
  const spec = WEAPONS[hud.weapon];
  const sortedPlayers = [...players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const healthPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Damage Vignette Flash */}
      {damageFlash && (
        <div
          className="absolute inset-0 pointer-events-none border-[14px] border-rose-500/75"
          style={{ boxShadow: 'inset 0 0 80px rgba(244, 63, 94, 0.6)' }}
        />
      )}

      {/* Top Bar Cluster */}
      <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] left-[max(0.5rem,env(safe-area-inset-left))] right-[max(0.5rem,env(safe-area-inset-right))] sm:top-3 sm:left-3 sm:right-3 flex items-start justify-between gap-1.5 sm:gap-3">
        {/* Top-Left: Quick Actions + Kill Feed */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={onLeaveMatch}
              className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg bg-slate-900/85 border border-white/20 text-[11px] sm:text-xs font-semibold text-white hover:bg-slate-800 flex items-center gap-1 sm:gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Leave</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-900/85 border border-white/20 text-white hover:bg-slate-800 flex items-center justify-center"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            {mode === 'multiplayer' && (
              <button
                type="button"
                onClick={onToggleScoreboard}
                className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg bg-slate-900/85 border border-white/20 text-[11px] sm:text-xs font-semibold text-white hover:bg-slate-800 flex items-center gap-1 sm:gap-1.5"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Scores</span>
              </button>
            )}
          </div>

          {/* Kill Feed */}
          {killFeed.length > 0 && (
            <div className="flex flex-col gap-1">
              {killFeed.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md bg-slate-950/75 border border-white/10 text-[10px] sm:text-xs font-medium text-white flex items-center gap-1 sm:gap-1.5 w-fit"
                >
                  <span className="font-bold text-amber-300">{item.killerName}</span>
                  <span className="text-slate-400">ko&apos;d</span>
                  <span className="font-bold text-rose-300">{item.victimName}</span>
                  <span className="text-slate-400 hidden sm:inline">· {item.weapon}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center: Match Timer, District Landmark & Score Summary */}
        <div className="flex flex-col items-center gap-1 min-w-0">
          <div className="px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-xl bg-slate-950/85 border border-white/20 flex items-center gap-1.5 sm:gap-3 shadow-lg max-w-full">
            {mode === 'explore' ? (
              <>
                <span className="text-[11px] sm:text-xs font-bold text-emerald-300 hidden sm:inline">Explore Chaos City</span>
                <span className="text-slate-500 hidden sm:inline">·</span>
                <span className="text-[11px] sm:text-xs font-bold text-white truncate">{hud.districtName}</span>
              </>
            ) : mode === 'practice' ? (
              <>
                <span className="text-[11px] sm:text-xs font-bold text-amber-300 hidden sm:inline">Target Range</span>
                <span className="text-slate-500 hidden sm:inline">·</span>
                <span className="font-mono-nums text-xs sm:text-base font-bold text-white">Hits: {hud.practiceScore}</span>
              </>
            ) : (
              <>
                <span className="text-[11px] sm:text-xs font-bold text-sky-300 hidden sm:inline">{GAME_MODES[gameMode].name}</span>
                <span className="text-slate-500 hidden sm:inline">·</span>
                <span className="font-mono-nums text-sm sm:text-lg font-bold text-white">{formatClock(timeRemaining)}</span>
                {roomCode && (
                  <>
                    <span className="text-slate-500 hidden sm:inline">·</span>
                    <span className="font-mono-nums text-xs text-slate-300 hidden sm:inline">{roomCode}</span>
                  </>
                )}
              </>
            )}
          </div>

          {mode !== 'explore' && (
            <div className="px-2 sm:px-2.5 py-0.5 rounded-md bg-slate-950/75 border border-white/10 text-[10px] sm:text-[11px] font-semibold text-slate-200 truncate max-w-[150px] sm:max-w-none">
              {hud.districtName}
            </div>
          )}

          {mode === 'multiplayer' && gameMode === 'team' && (
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold bg-slate-950/80 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-lg border border-white/15">
              <span className="text-rose-400 tabular-nums">Coral {teamScores[0]}</span>
              <span className="text-slate-500">vs</span>
              <span className="text-sky-400 tabular-nums">Sky {teamScores[1]}</span>
            </div>
          )}
        </div>

        {/* Top-Right: Local Kill Counter / Park Score & Chaos Coins */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-slate-950/85 border border-amber-400/40 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold text-amber-300">
            <Coins className="w-3.5 h-3.5" />
            <span className="tabular-nums">{hud.coins}</span>
          </div>
          <div className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-950/85 border border-white/20 text-right">
            {mode === 'explore' ? (
              <div className="text-[11px] sm:text-xs font-semibold text-emerald-300">
                <span className="sm:hidden">{hud.hoopScore > 0 ? `Hoops ${hud.hoopScore}` : 'Roam'}</span>
                <span className="hidden sm:inline">Free Roam · E Interact{hud.hoopScore > 0 ? ` · Hoops ${hud.hoopScore}` : ''}</span>
              </div>
            ) : mode === 'practice' ? (
              <div className="text-[11px] sm:text-xs font-semibold text-slate-300">
                <span className="sm:hidden">4 Guns</span>
                <span className="hidden sm:inline">All 4 Weapons Ready</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold">
                <span className="text-amber-300 tabular-nums">KO {localPlayer?.kills ?? 0}</span>
                <span className="text-slate-500">/</span>
                <span className="text-slate-300 tabular-nums">D {localPlayer?.deaths ?? 0}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Center Crosshair */}
      {phase === 'playing' && hud.alive && !hud.isRiding && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-8 h-8 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
            <div className="absolute top-0 w-0.5 h-2 bg-white/80" />
            <div className="absolute bottom-0 w-0.5 h-2 bg-white/80" />
            <div className="absolute left-0 h-0.5 w-2 bg-white/80" />
            <div className="absolute right-0 h-0.5 w-2 bg-white/80" />
            {hitFlash && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-5 h-0.5 bg-amber-400 rotate-45 absolute" />
                <div className="w-5 h-0.5 bg-amber-400 -rotate-45 absolute" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Unified Context Interaction Prompt (Doors, Park Rides, Ball, Vending, Seats) */}
      {phase === 'playing' && hud.alive && hud.interactPrompt && (
        <div className="absolute bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-slate-950/90 border border-amber-400/60 text-[11px] sm:text-xs font-bold text-amber-300 shadow-lg whitespace-nowrap max-w-[92vw] truncate">
          {isTouchLayout && hud.interactActionLabel
            ? hud.interactPrompt.replace(/^Press E to /i, `Tap ${hud.interactActionLabel} to `)
            : hud.interactPrompt}
        </div>
      )}

      {/* Skate Trick / Shop Item Toast */}
      {phase === 'playing' && hud.alive && hud.trickLabel && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-sky-500 text-slate-950 font-display font-bold text-sm shadow-xl whitespace-nowrap">
          {hud.trickLabel}
        </div>
      )}

      {/* Skateboard Speedometer, Held Item & Active Ride Status Chip */}
      {phase === 'playing' && hud.alive && (hud.ridingSkateboard || hud.heldItemName || hud.isRiding) && (
        <div className="absolute bottom-38 left-1/2 -translate-x-1/2 flex items-center gap-2 pointer-events-auto">
          {hud.ridingSkateboard && (
            <div className="px-3 py-1 rounded-lg bg-slate-950/85 border border-sky-400/50 text-xs font-bold text-sky-300 tabular-nums">
              Skate · {hud.skateSpeed.toFixed(1)} m/s
            </div>
          )}
          {hud.heldItemName && (
            <div className="px-3 py-1 rounded-lg bg-slate-950/85 border border-indigo-400/50 text-xs font-bold text-indigo-200">
              Holding: {hud.heldItemName}
            </div>
          )}
          {hud.isRiding && hud.rideName && (
            <div className="px-3 py-1.5 rounded-xl bg-slate-950/90 border border-orange-400/60 text-xs font-bold text-white flex items-center gap-2.5 shadow-lg">
              <span className="text-orange-300">{hud.rideName}</span>
              <span className="text-slate-400">·</span>
              <span className="uppercase text-amber-300 tabular-nums">
                {hud.ridePhase === 'boarding'
                  ? `Departing ${Math.ceil(hud.rideCountdown)}s`
                  : hud.ridePhase === 'top_pause'
                    ? 'TOP SUMMIT!'
                    : hud.ridePhase === 'dropping'
                      ? 'FREE FALL!'
                      : hud.ridePhase}
              </span>
              {!isTouchLayout && (
                <>
                  {hud.ridePhase === 'boarding' && onLaunchRide && (
                    <button
                      type="button"
                      onClick={onLaunchRide}
                      className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 font-bold hover:bg-emerald-300"
                    >
                      Launch [F]
                    </button>
                  )}
                  {onToggleRideCamera && (
                    <button
                      type="button"
                      onClick={onToggleRideCamera}
                      className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 font-bold hover:bg-sky-300"
                    >
                      {hud.rideThirdPerson ? '1st Cam [V]' : '3rd Cam [V]'}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Desktop Click-to-Aim Prompt */}
      {!isTouchLayout && phase === 'playing' && hud.alive && !hud.pointerLocked && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onRequestAim}
            className="px-3.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs shadow-lg hover:bg-amber-300"
          >
            Click arena to lock mouse aim · E Interact · Tab Scores
          </button>
        </div>
      )}

      {/* Match Countdown Overlay */}
      {phase === 'countdown' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35">
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-amber-300 mb-1">Get Ready</p>
            <div className="font-display text-8xl font-bold text-white drop-shadow-lg tabular-nums">
              {Math.max(1, Math.ceil(countdownRemaining))}
            </div>
          </div>
        </div>
      )}

      {/* Respawn Overlay */}
      {phase === 'playing' && !hud.alive && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45">
          <div className="px-6 py-4 rounded-2xl bg-slate-900/95 border-2 border-rose-400/60 text-center shadow-2xl">
            <div className="font-display text-2xl font-bold text-rose-400 mb-1">Knocked Out!</div>
            <p className="text-sm text-slate-200">Respawning in Chaos City...</p>
          </div>
        </div>
      )}

      {/* Bottom-Left Health & Buffs */}
      {mode !== 'explore' && (
        <div
          className={`absolute ${
            isTouchLayout
              ? 'bottom-36 sm:bottom-40 left-[max(0.75rem,env(safe-area-inset-left))]'
              : 'bottom-5 left-5'
          } flex flex-col gap-1.5`}
        >
          {(hud.soaked || hud.sodaBoost || hud.jumpBoost || hud.stuckPlungers > 0) && (
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-bold">
              {hud.sodaBoost && <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950">Speed Boost!</span>}
              {hud.jumpBoost && <span className="px-2 py-0.5 rounded bg-orange-400 text-slate-950">High Jump!</span>}
              {hud.soaked && <span className="px-2 py-0.5 rounded bg-sky-500 text-slate-950">Soaked!</span>}
              {hud.stuckPlungers > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-500 text-white">Plungered x{hud.stuckPlungers}</span>
              )}
            </div>
          )}
          <div className="w-40 sm:w-56 p-2 sm:p-2.5 rounded-xl bg-slate-950/85 border border-white/20 shadow-lg">
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span className="text-slate-300">Health</span>
              <span className="font-mono-nums text-white">{Math.ceil(hud.health)} / {hud.maxHealth}</span>
            </div>
            <div className="h-3 rounded-md bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  healthPct > 50 ? 'bg-emerald-400' : healthPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${healthPct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Right Weapon & Ammo Bar */}
      {!isTouchLayout && mode !== 'explore' && (
        <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2">
          <div className="px-4 py-2.5 rounded-xl bg-slate-950/85 border border-white/20 text-right shadow-lg min-w-[170px]">
            <div className="text-xs font-bold text-amber-300">{spec.name}</div>
            {hud.reloading ? (
              <div className="mt-1.5">
                <div className="text-xs text-slate-300 flex items-center justify-end gap-1 mb-1">
                  <RotateCcw className="w-3 h-3 animate-spin" />
                  <span>Reloading...</span>
                </div>
                <div className="h-2 rounded bg-slate-800 overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${hud.reloadProgress * 100}%` }} />
                </div>
              </div>
            ) : (
              <div className="font-mono-nums text-2xl font-bold text-white">
                {hud.weapon === 'slipper' ? 'MELEE' : `${hud.ammo} / ${hud.maxAmmo}`}
              </div>
            )}
          </div>

          {gameMode !== 'slipper' && (
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {WEAPON_ORDER.map((wId, idx) => {
                const unlocked = hud.unlockedWeapons.includes(wId);
                const active = hud.weapon === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSwitchWeapon(wId)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                      active
                        ? 'bg-amber-400 border-white text-slate-950'
                        : unlocked
                          ? 'bg-slate-900/85 border-white/20 text-white hover:bg-slate-800'
                          : 'bg-slate-950/60 border-white/10 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {idx + 1} · {WEAPONS[wId].shortName}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Mobile Compact Ammo Counter */}
      {isTouchLayout && (
        <div className="absolute top-14 right-3 px-3 py-1 rounded-lg bg-slate-950/80 border border-white/20 text-right">
          <div className="text-[11px] font-bold text-amber-300">{spec.shortName}</div>
          <div className="font-mono-nums text-sm font-bold text-white">
            {hud.reloading ? 'Reload...' : hud.weapon === 'slipper' ? 'SLAP' : `${hud.ammo}/${hud.maxAmmo}`}
          </div>
        </div>
      )}

      {/* Scoreboard Overlay */}
      {scoreboardOpen && mode === 'multiplayer' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 pointer-events-auto p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border-2 border-white/20 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-xl font-bold text-white">Match Scoreboard</h2>
              <button
                type="button"
                onClick={onToggleScoreboard}
                className="px-3 py-1 rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Close
              </button>
            </div>
            <div className="divide-y divide-white/10">
              {sortedPlayers.map((p, idx) => (
                <div key={p.id} className="py-2 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-nums text-slate-400 w-5">#{idx + 1}</span>
                    <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: p.color }} />
                    <span className={`font-semibold ${p.id === localPlayerId ? 'text-amber-300' : 'text-white'}`}>
                      {p.name}
                    </span>
                    {!p.connected && <span className="text-xs text-rose-400">(reconnecting)</span>}
                  </div>
                  <div className="font-mono-nums text-xs flex items-center gap-4 text-slate-200">
                    <span>KO {p.kills}</span>
                    <span className="text-slate-400">Deaths {p.deaths}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
