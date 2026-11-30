import React, { useRef, useState } from 'react';
import { Crosshair, RotateCw, ArrowUp, Zap, Repeat, Hand, Sparkles, Video, Rocket } from 'lucide-react';
import { WeaponId, WEAPONS } from '../shared/gameConfig';

interface MobileControlsProps {
  visible: boolean;
  exploreMode: boolean;
  nearbyDoorLabel: string | null;
  interactActionLabel: string | null;
  holdingBall: boolean;
  ridingSkateboard: boolean;
  holdingItem: boolean;
  isRiding: boolean;
  ridePhase: string | null;
  rideThirdPerson: boolean;
  currentWeapon: WeaponId;
  onJoystick: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onShootChange: (shooting: boolean) => void;
  onShootBall: () => void;
  onSkateTrick: () => void;
  onUseHeldItem: () => void;
  onToggleRideCamera: () => void;
  onLaunchRide: () => void;
  onJump: () => void;
  onReload: () => void;
  onCycleWeapon: () => void;
  onSprintChange: (sprinting: boolean) => void;
  onInteractDoor: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  exploreMode,
  nearbyDoorLabel,
  interactActionLabel,
  holdingBall,
  ridingSkateboard,
  holdingItem,
  isRiding,
  ridePhase,
  rideThirdPerson,
  currentWeapon,
  onJoystick,
  onLookDelta,
  onShootChange,
  onShootBall,
  onSkateTrick,
  onUseHeldItem,
  onToggleRideCamera,
  onLaunchRide,
  onJump,
  onReload,
  onCycleWeapon,
  onSprintChange,
  onInteractDoor,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [sprintOn, setSprintOn] = useState(false);
  const [shooting, setShooting] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  if (!visible) return null;

  const maxRadius = 46;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const dx = cx - joyOrigin.current.x;
    const dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky, active: true });
    onJoystick(kx / maxRadius, ky / maxRadius);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onJoystick(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx * 1.4, dy * 1.4);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none touch-none">
      {/* Right-half invisible look swipe surface */}
      <div
        className="absolute top-0 right-0 bottom-0 w-1/2 pointer-events-auto touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Left Virtual Movement Joystick */}
      <div
        className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] sm:bottom-6 sm:left-6 w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-white/30 bg-slate-950/45 flex items-center justify-center pointer-events-auto touch-none"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
      >
        <div
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-amber-400 border-2 border-white shadow-lg transition-transform duration-75"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px) scale(${knob.active ? 1.08 : 1})`,
          }}
        />
      </div>

      {/* Right Action Cluster */}
      <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] sm:bottom-5 sm:right-5 max-w-[60vw] flex flex-col items-end gap-2 sm:gap-3 pointer-events-none">
        <div className="flex flex-wrap justify-end items-center gap-1.5 sm:gap-2.5 pointer-events-auto">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              const next = !sprintOn;
              setSprintOn(next);
              onSprintChange(next);
            }}
            className={`h-12 px-3.5 rounded-xl border-2 font-bold text-xs flex items-center gap-1.5 active:scale-95 ${
              sprintOn
                ? 'bg-emerald-500 border-white text-slate-950'
                : 'bg-slate-900/80 border-white/30 text-white'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>Sprint</span>
          </button>

          {(interactActionLabel || nearbyDoorLabel) && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onInteractDoor();
              }}
              className="h-12 px-3.5 rounded-xl border-2 border-white bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 active:scale-95 shadow-lg"
            >
              <Hand className="w-4 h-4" />
              <span>{interactActionLabel || 'Door'}</span>
            </button>
          )}

          {holdingItem && !isRiding && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onUseHeldItem();
              }}
              className="h-12 px-3.5 rounded-xl border-2 border-white bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 active:scale-95 shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              <span>Use Item</span>
            </button>
          )}

          {isRiding && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleRideCamera();
              }}
              className="h-12 px-3.5 rounded-xl border-2 border-white bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 active:scale-95 shadow-lg"
            >
              <Video className="w-4 h-4" />
              <span>{rideThirdPerson ? '1st View' : '3rd View'}</span>
            </button>
          )}

          {isRiding && ridePhase === 'boarding' && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onLaunchRide();
              }}
              className="h-12 px-3.5 rounded-xl border-2 border-white bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 active:scale-95 shadow-lg"
            >
              <Rocket className="w-4 h-4" />
              <span>Launch</span>
            </button>
          )}

          {ridingSkateboard && !isRiding && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSkateTrick();
              }}
              className="h-12 px-3.5 rounded-xl border-2 border-white bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 active:scale-95 shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              <span>Flip</span>
            </button>
          )}

          {!exploreMode && !isRiding && (
            <>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleWeapon();
                }}
                className="h-12 px-3.5 rounded-xl border-2 border-white/30 bg-slate-900/80 text-white font-bold text-xs flex items-center gap-1.5 active:scale-95"
              >
                <Repeat className="w-4 h-4" />
                <span>{WEAPONS[currentWeapon].shortName}</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onReload();
                }}
                className="w-12 h-12 rounded-xl border-2 border-amber-300/60 bg-amber-500/85 text-slate-950 font-bold flex items-center justify-center active:scale-95"
                aria-label="Reload"
              >
                <RotateCw className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {!isRiding && (
          <div className="flex items-end gap-2 sm:gap-3 pointer-events-auto">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 border-white/60 bg-sky-500/90 text-white font-display font-bold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95"
            >
              <ArrowUp className="w-5 h-5 sm:w-6 sm:h-6" />
              <span>{ridingSkateboard ? 'Ollie' : 'Jump'}</span>
            </button>

            {holdingBall ? (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onShootBall();
                }}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-4 border-white font-display font-bold text-xs sm:text-sm flex flex-col items-center justify-center shadow-xl bg-orange-500 text-white active:scale-95"
              >
                <Crosshair className="w-6 h-6 sm:w-7 sm:h-7" />
                <span>Shoot</span>
              </button>
            ) : (
              !exploreMode && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setShooting(true);
                    onShootChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    setShooting(false);
                    onShootChange(false);
                  }}
                  onPointerCancel={() => {
                    setShooting(false);
                    onShootChange(false);
                  }}
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-4 border-white font-display font-bold text-xs sm:text-sm flex flex-col items-center justify-center shadow-xl transition-transform ${
                    shooting ? 'bg-rose-600 scale-95' : 'bg-rose-500'
                  }`}
                >
                  <Crosshair className="w-6 h-6 sm:w-7 sm:h-7" />
                  <span>Fire</span>
                </button>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};
