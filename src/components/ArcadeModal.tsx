import React, { useEffect, useRef, useState } from 'react';
import { Coins, Gamepad2, RotateCcw, Trophy, X } from 'lucide-react';
import {
  ARCADE_MACHINES,
  ArcadeGameId,
  ArcadeStateSnapshot,
} from '../shared/gameConfig';
import { sound } from '../game/sound';

interface ArcadeModalProps {
  open: boolean;
  initialGame: ArcadeGameId;
  arcadeState: ArcadeStateSnapshot;
  localPlayerId: string;
  isMultiplayer: boolean;
  coins: number;
  onSelectGame: (gameId: ArcadeGameId) => void;
  onSubmitScore: (gameId: ArcadeGameId, score: number) => void;
  onAirHockeyInput: (x: number, y: number) => void;
  onAirHockeyReset: () => void;
  onClose: () => void;
}

export const ArcadeModal: React.FC<ArcadeModalProps> = ({
  open,
  initialGame,
  arcadeState,
  localPlayerId,
  isMultiplayer,
  coins,
  onSelectGame,
  onSubmitScore,
  onAirHockeyInput,
  onAirHockeyReset,
  onClose,
}) => {
  const [activeGame, setActiveGame] = useState<ArcadeGameId>(initialGame);
  const [hudScore, setHudScore] = useState(0);
  const [hudSub, setHudSub] = useState('');
  const [gameOverMsg, setGameOverMsg] = useState<string | null>(null);
  const [roundKey, setRoundKey] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arcadeStateRef = useRef<ArcadeStateSnapshot>(arcadeState);
  arcadeStateRef.current = arcadeState;
  const keysRef = useRef<Record<string, boolean>>({});
  const touchFlagsRef = useRef({
    left: false,
    right: false,
    action: false,
    leftFlip: false,
    rightFlip: false,
  });

  // Sync when modal opens with a chosen cabinet
  useEffect(() => {
    if (open) {
      setActiveGame(initialGame);
      setGameOverMsg(null);
      setRoundKey((k) => k + 1);
    }
  }, [open, initialGame]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysRef.current = {};
    };
  }, [open, onClose]);

  const switchTab = (g: ArcadeGameId) => {
    setActiveGame(g);
    setGameOverMsg(null);
    setHudScore(0);
    setHudSub('');
    setRoundKey((k) => k + 1);
    onSelectGame(g);
    sound.playArcadeCoin();
  };

  // ========================================================
  // 1. TURBO DRIFT 99 (RACING), 2. HOOP SHOT PRO, 4. PINBALL
  // ========================================================
  useEffect(() => {
    if (!open || activeGame === 'airhockey') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastT = performance.now();
    let ended = false;

    // --- Racing state ---
    let carX = 210;
    let carSpeed = 240;
    let shields = 3;
    let raceScore = 0;
    let roadOffset = 0;
    let invulnUntil = 0;
    const enemies: Array<{ x: number; y: number; color: string; w: number; h: number }> = [];
    let spawnTimer = 0.6;

    // --- Hoops state ---
    let hoopTime = 30;
    let hoopScore = 0;
    let streak = 0;
    let hoopX = 210;
    let hoopDir = 1;
    let aimPhase = 0;
    let ball: { x: number; y: number; vx: number; vy: number; active: boolean } | null = null;
    let actionCooldown = 0;

    // --- Pinball state ---
    let pinScore = 0;
    let ballsLeft = 3;
    let pBall = { x: 382, y: 390, vx: 0, vy: 0, inPlay: false };
    let plungerPull = 0;
    let leftFlipAngle = 0.42;
    let rightFlipAngle = Math.PI - 0.42;
    const bumpers = [
      { x: 140, y: 125, r: 22, flash: 0, color: '#F43F5E' },
      { x: 260, y: 125, r: 22, flash: 0, color: '#38BDF8' },
      { x: 200, y: 195, r: 24, flash: 0, color: '#FACC15' },
    ];

    const finishGame = (finalScore: number, summary: string) => {
      if (ended) return;
      ended = true;
      setGameOverMsg(`${summary} · Score: ${finalScore}`);
      onSubmitScore(activeGame, finalScore);
    };

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - lastT) / 1000);
      lastT = now;
      const keys = keysRef.current;
      const touch = touchFlagsRef.current;
      const W = canvas.width;
      const H = canvas.height;

      if (activeGame === 'racing' && !ended) {
        const left = keys['KeyA'] || keys['ArrowLeft'] || touch.left;
        const right = keys['KeyD'] || keys['ArrowRight'] || touch.right;
        const boost = keys['KeyW'] || keys['ArrowUp'] || keys['Space'] || touch.action;

        if (left) carX -= 230 * dt;
        if (right) carX += 230 * dt;
        carX = Math.max(76, Math.min(W - 76, carX));

        const targetSpd = boost ? 420 : 260;
        carSpeed += (targetSpd - carSpeed) * Math.min(1, dt * 5);
        roadOffset = (roadOffset + carSpeed * dt) % 60;
        raceScore += Math.floor(dt * (boost ? 32 : 18));

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = Math.max(0.38, 0.95 - raceScore * 0.0008);
          const lanes = [110, 210, 310];
          const colors = ['#38BDF8', '#A855F7', '#FACC15', '#10B981'];
          enemies.push({
            x: lanes[Math.floor(Math.random() * lanes.length)],
            y: -50,
            color: colors[Math.floor(Math.random() * colors.length)],
            w: 36,
            h: 58,
          });
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          e.y += (carSpeed * 0.78 + 90) * dt;
          if (now > invulnUntil && Math.abs(e.x - carX) < 32 && Math.abs(e.y - (H - 72)) < 48) {
            shields -= 1;
            invulnUntil = now + 1100;
            enemies.splice(i, 1);
            sound.playBounce(1.2);
            if (shields <= 0) {
              finishGame(raceScore, 'Race Complete');
            }
            continue;
          }
          if (e.y > H + 60) {
            raceScore += 10;
            enemies.splice(i, 1);
          }
        }

        setHudScore(raceScore);
        setHudSub(`Shields: ${'♥'.repeat(Math.max(0, shields))}`);

        // Render Racing
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, W, H);
        // Side grass
        ctx.fillStyle = '#14532D';
        ctx.fillRect(0, 0, 56, H);
        ctx.fillRect(W - 56, 0, 56, H);
        // Asphalt road
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(56, 0, W - 112, H);
        // Lane dividers
        ctx.fillStyle = '#FACC15';
        for (let y = -60 + roadOffset; y < H; y += 60) {
          ctx.fillRect(160, y, 6, 32);
          ctx.fillRect(256, y, 6, 32);
        }
        // Traffic
        for (const e of enemies) {
          ctx.fillStyle = e.color;
          ctx.fillRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(e.x - 12, e.y + 6, 24, 14);
        }
        // Player Car
        if (now > invulnUntil || Math.floor(now / 90) % 2 === 0) {
          ctx.fillStyle = boost ? '#F97316' : '#EF4444';
          ctx.fillRect(carX - 18, H - 100, 36, 56);
          ctx.fillStyle = '#BAE6FD';
          ctx.fillRect(carX - 13, H - 90, 26, 15);
          if (boost) {
            ctx.fillStyle = '#FACC15';
            ctx.fillRect(carX - 10, H - 44, 20, 12);
          }
        }
      } else if (activeGame === 'hoops' && !ended) {
        hoopTime = Math.max(0, hoopTime - dt);
        if (hoopTime <= 0) {
          finishGame(hoopScore, "Time's Up!");
        }
        hoopX += hoopDir * (75 + hoopScore * 3) * dt;
        if (hoopX < 85) {
          hoopX = 85;
          hoopDir = 1;
        } else if (hoopX > W - 85) {
          hoopX = W - 85;
          hoopDir = -1;
        }
        aimPhase += dt * 3.2;
        const aimAngle = Math.sin(aimPhase) * 0.48;
        actionCooldown = Math.max(0, actionCooldown - dt);

        const shootTrigger = keys['Space'] || keys['KeyW'] || keys['ArrowUp'] || touch.action;
        if (shootTrigger && !ball && actionCooldown <= 0) {
          actionCooldown = 0.25;
          ball = {
            x: W / 2,
            y: H - 52,
            vx: Math.sin(aimAngle) * 320,
            vy: -560,
            active: true,
          };
          sound.playBounce(0.9);
        }

        if (ball) {
          ball.vy += 680 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          // Check Rim Score on descent
          if (ball.vy > 0 && Math.abs(ball.y - 122) < 16 && Math.abs(ball.x - hoopX) < 30) {
            streak += 1;
            const pts = streak >= 3 ? 3 : 2;
            hoopScore += pts;
            sound.playSwish();
            ball = null;
          } else if (ball.y > H + 20 || ball.x < -20 || ball.x > W + 20) {
            streak = 0;
            ball = null;
          }
        }

        setHudScore(hoopScore);
        setHudSub(`${Math.ceil(hoopTime)}s · Streak ${streak}x`);

        // Render Hoops
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, W, H);
        // Backboard
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(hoopX - 46, 56, 92, 62);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4;
        ctx.strokeRect(hoopX - 24, 76, 48, 34);
        // Rim
        ctx.fillStyle = '#F97316';
        ctx.fillRect(hoopX - 30, 118, 60, 7);
        // Net lines
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hoopX - 26, 125);
        ctx.lineTo(hoopX - 16, 160);
        ctx.moveTo(hoopX + 26, 125);
        ctx.lineTo(hoopX + 16, 160);
        ctx.moveTo(hoopX, 125);
        ctx.lineTo(hoopX, 160);
        ctx.stroke();

        // Aim arrow
        if (!ball) {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(W / 2, H - 52);
          ctx.lineTo(W / 2 + Math.sin(aimAngle) * 75, H - 52 - Math.cos(aimAngle) * 75);
          ctx.stroke();
        }
        // Ball
        const bx = ball ? ball.x : W / 2;
        const by = ball ? ball.y : H - 52;
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(bx, by, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (activeGame === 'pinball' && !ended) {
        const leftHeld = keys['KeyA'] || keys['ArrowLeft'] || touch.leftFlip;
        const rightHeld = keys['KeyD'] || keys['ArrowRight'] || touch.rightFlip;
        const launchHeld = keys['Space'] || keys['ArrowDown'] || keys['KeyS'] || touch.action;

        leftFlipAngle += ((leftHeld ? -0.55 : 0.42) - leftFlipAngle) * Math.min(1, dt * 20);
        rightFlipAngle += ((rightHeld ? Math.PI + 0.55 : Math.PI - 0.42) - rightFlipAngle) * Math.min(1, dt * 20);

        if (!pBall.inPlay) {
          if (launchHeld) {
            plungerPull = Math.min(1, plungerPull + dt * 1.4);
          } else if (plungerPull > 0.08) {
            pBall.inPlay = true;
            pBall.vy = -560 - plungerPull * 380;
            pBall.vx = -65 - Math.random() * 60;
            plungerPull = 0;
            sound.playJumpPad();
          }
        } else {
          pBall.vy += 430 * dt;
          pBall.x += pBall.vx * dt;
          pBall.y += pBall.vy * dt;

          // Walls
          if (pBall.x < 24) {
            pBall.x = 24;
            pBall.vx = Math.abs(pBall.vx) * 0.85;
          } else if (pBall.x > W - 52 && pBall.y > 120) {
            pBall.x = W - 52;
            pBall.vx = -Math.abs(pBall.vx) * 0.85;
          } else if (pBall.x > W - 22) {
            pBall.x = W - 22;
            pBall.vx = -Math.abs(pBall.vx) * 0.85;
          }
          if (pBall.y < 26) {
            pBall.y = 26;
            pBall.vy = Math.abs(pBall.vy) * 0.85;
            if (pBall.x > W - 64) pBall.vx = -220;
          }

          // Bumpers
          for (const b of bumpers) {
            b.flash = Math.max(0, b.flash - dt * 4);
            const dx = pBall.x - b.x;
            const dy = pBall.y - b.y;
            const dist = Math.hypot(dx, dy);
            if (dist < b.r + 10) {
              const nx = dx / (dist || 1);
              const ny = dy / (dist || 1);
              pBall.x = b.x + nx * (b.r + 11);
              pBall.y = b.y + ny * (b.r + 11);
              pBall.vx = nx * 360;
              pBall.vy = ny * 360 - 60;
              b.flash = 1;
              pinScore += 50;
              sound.playArcadeCoin();
            }
          }

          // Flippers collision
          const checkFlipper = (fx: number, fy: number, angle: number, len: number, held: boolean) => {
            const ex = fx + Math.cos(angle) * len;
            const ey = fy + Math.sin(angle) * len;
            const dx = ex - fx;
            const dy = ey - fy;
            const t = Math.max(0, Math.min(1, ((pBall.x - fx) * dx + (pBall.y - fy) * dy) / (dx * dx + dy * dy)));
            const cx = fx + dx * t;
            const cy = fy + dy * t;
            const d = Math.hypot(pBall.x - cx, pBall.y - cy);
            if (d < 16 && pBall.vy > -120) {
              pBall.y = cy - 17;
              pBall.vy = held ? -520 : -260;
              pBall.vx += (cx - fx) * (held ? 3.2 : 1.0);
              sound.playBounce(0.9);
            }
          };
          checkFlipper(115, H - 55, leftFlipAngle, 72, leftHeld);
          checkFlipper(285, H - 55, rightFlipAngle, 72, rightHeld);

          // Drain check
          if (pBall.y > H + 20) {
            ballsLeft -= 1;
            if (ballsLeft <= 0) {
              finishGame(pinScore, 'Game Over');
            } else {
              pBall = { x: W - 34, y: H - 50, vx: 0, vy: 0, inPlay: false };
            }
          }
        }

        setHudScore(pinScore);
        setHudSub(`Balls Left: ${ballsLeft}`);

        // Render Pinball
        ctx.fillStyle = '#1E1B4B';
        ctx.fillRect(0, 0, W, H);
        // Plunger lane wall
        ctx.fillStyle = '#475569';
        ctx.fillRect(W - 52, 120, 8, H - 120);
        // Bumpers
        for (const b of bumpers) {
          ctx.fillStyle = b.flash > 0 ? '#FFFFFF' : b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r + b.flash * 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        // Flippers
        const drawFlipper = (fx: number, fy: number, angle: number, len: number) => {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 12;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + Math.cos(angle) * len, fy + Math.sin(angle) * len);
          ctx.stroke();
        };
        drawFlipper(115, H - 55, leftFlipAngle, 72);
        drawFlipper(285, H - 55, rightFlipAngle, 72);
        // Plunger bar
        ctx.fillStyle = '#F97316';
        ctx.fillRect(W - 42, H - 30 + plungerPull * 20, 18, 26);
        // Ball
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(pBall.x, pBall.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open, activeGame, roundKey, onSubmitScore]);

  // ========================================================
  // 3. NEON AIR HOCKEY (Multiplayer Synced OR Local AI Mode)
  // ========================================================
  const localAirHockeyRef = useRef({
    p0x: 0,
    p0y: 1.05,
    p1x: 0,
    p1y: -1.05,
    puckX: 0,
    puckY: 0,
    puckVx: 0.45,
    puckVy: 0.9,
    score0: 0,
    score1: 0,
    winner: null as string | null,
  });

  useEffect(() => {
    if (!open || activeGame !== 'airhockey') return;
    if (!isMultiplayer) {
      localAirHockeyRef.current = {
        p0x: 0,
        p0y: 1.05,
        p1x: 0,
        p1y: -1.05,
        puckX: 0,
        puckY: 0,
        puckVx: 0.45,
        puckVy: 0.9,
        score0: 0,
        score1: 0,
        winner: null,
      };
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastT = performance.now();
    let reportedWin = false;

    const renderAh = (now: number) => {
      const dt = Math.min(0.04, (now - lastT) / 1000);
      lastT = now;

      let state: {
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
      } = localAirHockeyRef.current;
      let opponentLabel = 'Neon AI';
      if (isMultiplayer) {
        const mpAh = arcadeStateRef.current.airHockey;
        state = mpAh;
        opponentLabel = mpAh.seat1Name || 'Neon AI';
        const mySeat1 = mpAh.seat1 === localPlayerId;
        const keys = keysRef.current;
        const touch = touchFlagsRef.current;
        const dx = (keys['KeyD'] || keys['ArrowRight'] || touch.right ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] || touch.left ? 1 : 0);
        const dy = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
        if (dx !== 0 || dy !== 0) {
          const curX = mySeat1 ? mpAh.p1x : mpAh.p0x;
          const curY = mySeat1 ? mpAh.p1y : mpAh.p0y;
          onAirHockeyInput(
            Math.max(-0.84, Math.min(0.84, curX + dx * 2.2 * dt)),
            mySeat1
              ? Math.max(-1.32, Math.min(-0.16, curY + dy * 2.2 * dt))
              : Math.max(0.16, Math.min(1.32, curY + dy * 2.2 * dt))
          );
        }
      } else {
        // Offline local simulation
        const ah = localAirHockeyRef.current;
        const keys = keysRef.current;
        const touch = touchFlagsRef.current;
        const dx = (keys['KeyD'] || keys['ArrowRight'] || touch.right ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] || touch.left ? 1 : 0);
        const dy = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
        ah.p0x = Math.max(-0.84, Math.min(0.84, ah.p0x + dx * 2.3 * dt));
        ah.p0y = Math.max(0.16, Math.min(1.32, ah.p0y + dy * 2.3 * dt));

        if (!ah.winner) {
          const tx = Math.max(-0.82, Math.min(0.82, ah.puckX * 0.92));
          const ty = ah.puckY < 0.1 ? Math.max(-1.26, Math.min(-0.22, ah.puckY - 0.1)) : -1.08;
          ah.p1x += (tx - ah.p1x) * Math.min(1, dt * 6);
          ah.p1y += (ty - ah.p1y) * Math.min(1, dt * 5);

          ah.puckX += ah.puckVx * dt;
          ah.puckY += ah.puckVy * dt;
          if (ah.puckX < -0.88) { ah.puckX = -0.88; ah.puckVx = Math.abs(ah.puckVx); sound.playBounce(0.5); }
          if (ah.puckX > 0.88) { ah.puckX = 0.88; ah.puckVx = -Math.abs(ah.puckVx); sound.playBounce(0.5); }
          if (ah.puckY < -1.38) {
            if (Math.abs(ah.puckX) < 0.36) {
              ah.score0 += 1;
              sound.playArcadeGoal();
              ah.puckX = 0; ah.puckY = 0; ah.puckVx = 0.4; ah.puckVy = -0.85;
              if (ah.score0 >= 5) { ah.winner = 'You'; onSubmitScore('airhockey', ah.score0); }
            } else { ah.puckY = -1.38; ah.puckVy = Math.abs(ah.puckVy); }
          } else if (ah.puckY > 1.38) {
            if (Math.abs(ah.puckX) < 0.36) {
              ah.score1 += 1;
              sound.playBounce(1.0);
              ah.puckX = 0; ah.puckY = 0; ah.puckVx = -0.4; ah.puckVy = 0.85;
              if (ah.score1 >= 5) ah.winner = 'Neon AI';
            } else { ah.puckY = 1.38; ah.puckVy = -Math.abs(ah.puckVy); }
          }
          for (const [px, py] of [[ah.p0x, ah.p0y], [ah.p1x, ah.p1y]]) {
            const pdx = ah.puckX - px;
            const pdy = ah.puckY - py;
            const d = Math.hypot(pdx, pdy);
            if (d < 0.215) {
              const nx = pdx / (d || 1);
              const ny = pdy / (d || 1);
              ah.puckX = px + nx * 0.22;
              ah.puckY = py + ny * 0.22;
              const spd = Math.min(3.3, Math.max(1.9, Math.hypot(ah.puckVx, ah.puckVy) * 1.1));
              ah.puckVx = nx * spd;
              ah.puckVy = ny * spd;
              sound.playBounce(0.7);
            }
          }
        }
        state = ah;
      }

      if (state.winner && !reportedWin) {
        reportedWin = true;
        setGameOverMsg(`${state.winner} Wins! (${state.score0} - ${state.score1})`);
      } else if (!state.winner && reportedWin) {
        reportedWin = false;
        setGameOverMsg(null);
      }

      setHudScore(state.score0);
      setHudSub(`P1 ${state.score0} vs ${state.score1} ${opponentLabel}`);

      const W = canvas.width;
      const H = canvas.height;
      const mapX = (wx: number) => W / 2 + (wx / 1.0) * (W / 2 - 14);
      const mapY = (wy: number) => H / 2 + (wy / 1.5) * (H / 2 - 14);

      ctx.fillStyle = '#075985';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0C4A6E';
      ctx.fillRect(10, 10, W - 20, H - 20);
      // Center line & circle
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, H / 2);
      ctx.lineTo(W - 10, H / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 46, 0, Math.PI * 2);
      ctx.stroke();
      // Goals
      ctx.fillStyle = '#020617';
      ctx.fillRect(W / 2 - 66, 4, 132, 14);
      ctx.fillRect(W / 2 - 66, H - 18, 132, 14);

      // P1 & P2 Strikers
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(mapX(state.p1x), mapY(state.p1y), 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(mapX(state.p0x), mapY(state.p0y), 22, 0, Math.PI * 2);
      ctx.fill();
      // Puck
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(mapX(state.puckX), mapY(state.puckY), 14, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(renderAh);
    };

    raf = requestAnimationFrame(renderAh);
    return () => cancelAnimationFrame(raf);
  }, [open, activeGame, roundKey, isMultiplayer, localPlayerId, onAirHockeyInput, onSubmitScore]);

  if (!open) return null;

  const machine = ARCADE_MACHINES.find((m) => m.id === activeGame)!;
  const highScore = arcadeState.highScores[activeGame];

  const handleAirHockeyPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeGame !== 'airhockey') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 3 - 1.5;
    if (isMultiplayer) {
      const amSeat1 = arcadeState.airHockey.seat1 === localPlayerId;
      onAirHockeyInput(
        Math.max(-0.84, Math.min(0.84, nx)),
        amSeat1 ? Math.max(-1.32, Math.min(-0.16, ny)) : Math.max(0.16, Math.min(1.32, ny))
      );
    } else {
      localAirHockeyRef.current.p0x = Math.max(-0.84, Math.min(0.84, nx));
      localAirHockeyRef.current.p0y = Math.max(0.16, Math.min(1.32, ny));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4">
      <div className="w-full max-w-xl max-h-[94vh] overflow-y-auto rounded-2xl bg-slate-900 border-2 border-sky-400/70 shadow-2xl p-3 sm:p-5 text-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-sky-500 text-slate-950 flex items-center justify-center">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-sky-300">Pixel Arcade Room</h2>
              <p className="text-[11px] text-slate-400">{machine.title} · {machine.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-bold tabular-nums flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              <span>{coins}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center"
              aria-label="Close Arcade"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cabinet Switcher Tabs */}
        <div className="grid grid-cols-4 gap-1.5 mb-3">
          {ARCADE_MACHINES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => switchTab(m.id)}
              className={`min-h-[44px] px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                activeGame === m.id
                  ? 'bg-sky-400 text-slate-950 border-white'
                  : 'bg-slate-800 text-slate-300 border-white/10 hover:bg-slate-700'
              }`}
            >
              {m.title.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Live Score & Room High Score Bar */}
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/85 border border-white/10 mb-3 text-xs">
          <div className="font-bold text-white tabular-nums">
            Score: <span className="text-amber-300">{hudScore}</span>
            {hudSub && <span className="text-slate-400 ml-2">({hudSub})</span>}
          </div>
          <div className="flex items-center gap-1.5 text-amber-300 font-bold tabular-nums">
            <Trophy className="w-3.5 h-3.5" />
            <span>Best: {highScore.score} ({highScore.playerName})</span>
          </div>
        </div>

        {/* Mini-Game Canvas */}
        <div className="relative flex justify-center">
          <canvas
            ref={canvasRef}
            width={420}
            height={420}
            onPointerMove={handleAirHockeyPointer}
            onPointerDown={handleAirHockeyPointer}
            className="w-full max-w-[380px] aspect-square rounded-xl border-2 border-white/20 bg-slate-950 touch-none"
          />

          {gameOverMsg && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 rounded-xl p-4 text-center">
              <div className="font-display text-2xl font-bold text-amber-300 mb-2">{gameOverMsg}</div>
              <button
                type="button"
                onClick={() => {
                  setGameOverMsg(null);
                  setRoundKey((k) => k + 1);
                  if (activeGame === 'airhockey' && isMultiplayer) onAirHockeyReset();
                }}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            </div>
          )}
        </div>

        {/* Touch & Keyboard Controls Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {activeGame === 'racing' && (
            <div className="grid grid-cols-3 gap-2 w-full">
              <button
                type="button"
                onPointerDown={() => (touchFlagsRef.current.left = true)}
                onPointerUp={() => (touchFlagsRef.current.left = false)}
                onPointerLeave={() => (touchFlagsRef.current.left = false)}
                className="min-h-[48px] rounded-xl bg-slate-800 active:bg-sky-500 font-bold text-sm border border-white/15"
              >
                Left (A)
              </button>
              <button
                type="button"
                onPointerDown={() => (touchFlagsRef.current.action = true)}
                onPointerUp={() => (touchFlagsRef.current.action = false)}
                onPointerLeave={() => (touchFlagsRef.current.action = false)}
                className="min-h-[48px] rounded-xl bg-amber-400 text-slate-950 active:bg-amber-300 font-bold text-sm"
              >
                Turbo (W)
              </button>
              <button
                type="button"
                onPointerDown={() => (touchFlagsRef.current.right = true)}
                onPointerUp={() => (touchFlagsRef.current.right = false)}
                onPointerLeave={() => (touchFlagsRef.current.right = false)}
                className="min-h-[48px] rounded-xl bg-slate-800 active:bg-sky-500 font-bold text-sm border border-white/15"
              >
                Right (D)
              </button>
            </div>
          )}

          {activeGame === 'hoops' && (
            <button
              type="button"
              onPointerDown={() => (touchFlagsRef.current.action = true)}
              onPointerUp={() => (touchFlagsRef.current.action = false)}
              onPointerLeave={() => (touchFlagsRef.current.action = false)}
              className="w-full min-h-[52px] rounded-xl bg-orange-500 active:bg-orange-400 text-white font-display font-bold text-base shadow-lg"
            >
              Tap / Space to Shoot!
            </button>
          )}

          {activeGame === 'airhockey' && (
            <div className="w-full flex items-center justify-between gap-2 text-xs text-slate-300">
              <span>Drag finger / mouse on table or use WASD to move paddle!</span>
              <button
                type="button"
                onClick={() => {
                  setGameOverMsg(null);
                  setRoundKey((k) => k + 1);
                  if (isMultiplayer) onAirHockeyReset();
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white border border-white/15 shrink-0"
              >
                Reset Match
              </button>
            </div>
          )}

          {activeGame === 'pinball' && (
            <div className="grid grid-cols-3 gap-2 w-full">
              <button
                type="button"
                onPointerDown={() => (touchFlagsRef.current.leftFlip = true)}
                onPointerUp={() => (touchFlagsRef.current.leftFlip = false)}
                onPointerLeave={() => (touchFlagsRef.current.leftFlip = false)}
                className="min-h-[50px] rounded-xl bg-indigo-600 active:bg-indigo-400 font-bold text-sm border border-white/20"
              >
                L Flipper (A)
              </button>
              <button
                type="button"
                onPointerDown={() => (touchFlagsRef.current.action = true)}
                onPointerUp={() => (touchFlagsRef.current.action = false)}
                onPointerLeave={() => (touchFlagsRef.current.action = false)}
                className="min-h-[50px] rounded-xl bg-amber-400 text-slate-950 active:bg-amber-300 font-bold text-sm"
              >
                Launch (Space)
              </button>
              <button
                type="button"
                onPointerDown={() => (touchFlagsRef.current.rightFlip = true)}
                onPointerUp={() => (touchFlagsRef.current.rightFlip = false)}
                onPointerLeave={() => (touchFlagsRef.current.rightFlip = false)}
                className="min-h-[50px] rounded-xl bg-indigo-600 active:bg-indigo-400 font-bold text-sm border border-white/20"
              >
                R Flipper (D)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
