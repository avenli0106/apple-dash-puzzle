import { useEffect, useRef } from 'react';
import { Tile } from '../engine/types.ts';
import type { GameState, Pos, ThemeMode } from '../engine/types.ts';
import {
  drawApple,
  drawBrick,
  drawCoin,
  drawFlag,
  drawFloorTile,
  drawPlayer,
} from '../renderer/sprites.ts';

interface GameBoardProps {
  game: GameState;
  prevPlayer: Pos;
  theme: ThemeMode;
  moveSeq: number;
  onMove?: (dr: number, dc: number) => void;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export function GameBoard({
  game,
  prevPlayer,
  theme,
  moveSeq,
  onMove,
}: GameBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const playerRef = useRef(game.player);
  playerRef.current = game.player;
  const swipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    didSwipe: boolean;
  } | null>(null);
  const animStateRef = useRef({
    moveStart: 0,
    fromPlayer: game.player,
    dust: [] as DustPuff[],
    popups: [] as FloatingText[],
  });

  // Compute responsive tile size so 10x10 looks generous and 24x24 stays crisp
  const maxBoardPx = 560;
  const tileSize = Math.max(
    22,
    Math.min(48, Math.floor(maxBoardPx / Math.max(game.rows, game.cols)))
  );
  const logicalW = game.cols * tileSize;
  const logicalH = game.rows * tileSize;

  useEffect(() => {
    const now = performance.now();
    const anim = animStateRef.current;
    anim.moveStart = now;
    anim.fromPlayer = prevPlayer;

    // Spawn subtle landing dust for falling bricks
    for (const f of game.lastFalls) {
      const cx = (f.col + 0.5) * tileSize;
      const cy = (f.toRow + 0.92) * tileSize;
      for (const dir of [-1, 1]) {
        anim.dust.push({
          x: cx + dir * 4,
          y: cy,
          vx: dir * (0.45 + Math.random() * 0.45),
          vy: -(0.25 + Math.random() * 0.35),
          life: 0,
          maxLife: 280,
        });
      }
    }

    // Spawn floating pickup text
    if (game.lastAte === 'coin') {
      anim.popups.push({
        x: (game.player.c + 0.5) * tileSize,
        y: (game.player.r + 0.2) * tileSize,
        text: '+100',
        color: theme === 'dark' ? '#fde047' : '#b45309',
        life: 0,
        maxLife: 620,
      });
    } else if (game.lastAte === 'apple') {
      anim.popups.push({
        x: (game.player.c + 0.5) * tileSize,
        y: (game.player.r + 0.2) * tileSize,
        text: `🍎 ${game.applesCollected}/${game.totalApples}`,
        color: theme === 'dark' ? '#fda4af' : '#be123c',
        life: 0,
        maxLife: 760,
      });
    }
  }, [moveSeq, game, prevPlayer, tileSize, theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.max(2, window.devicePixelRatio || 2);
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    canvas.style.width = `${logicalW}px`;
    canvas.style.maxWidth = '100%';
    canvas.style.aspectRatio = `${game.cols} / ${game.rows}`;
    canvas.style.height = 'auto';

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastNow = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min(40, now - lastNow);
      lastNow = now;
      const anim = animStateRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, logicalW, logicalH);

      const moveElapsed = now - anim.moveStart;
      const moveDuration = 135;
      const fallDuration = 210;
      const moveT = moveSeq === 0 ? 1 : Math.min(1, moveElapsed / moveDuration);
      const fallT = moveSeq === 0 ? 1 : Math.min(1, moveElapsed / fallDuration);
      const fallEase = fallT * fallT;

      const activated = game.applesCollected >= game.totalApples;

      // Map animated falling bricks so we draw them smoothly in flight
      const fallDestSet = new Set<string>();
      if (fallT < 1) {
        for (const f of game.lastFalls) {
          fallDestSet.add(`${f.toRow},${f.col}`);
        }
      }

      // 1. Floor + static items/bricks
      for (let r = 0; r < game.rows; r++) {
        for (let c = 0; c < game.cols; c++) {
          const x = c * tileSize;
          const y = r * tileSize;
          drawFloorTile(ctx, x, y, tileSize, theme);

          const v = game.grid[r][c];
          if (v === Tile.COIN) {
            drawCoin(ctx, x, y, tileSize, theme);
          } else if (v === Tile.APPLE) {
            drawApple(ctx, x, y, tileSize, theme);
          } else if (v === Tile.FLAG) {
            drawFlag(ctx, x, y, tileSize, theme, activated, now);
          } else if (v === Tile.BRICK && !fallDestSet.has(`${r},${c}`)) {
            // If player was crushed at this cell, draw the brick slightly raised so player remains visible beneath
            if (
              game.status === 'failed' &&
              game.failureReason === 'crushed' &&
              game.crushedPos &&
              game.crushedPos.r === r &&
              game.crushedPos.c === c
            ) {
              continue;
            }
            drawBrick(ctx, x, y, tileSize, theme);
          }
        }
      }

      // 2. Animated falling bricks
      if (fallT < 1) {
        for (const f of game.lastFalls) {
          let startR = f.fromRow;
          let startC = f.col;
          if (
            game.lastPush &&
            game.lastPush.toC === f.col &&
            game.lastPush.fallToR === f.toRow
          ) {
            // Pushed brick slides horizontally first, then falls
            const slideT = Math.min(1, fallT * 2.1);
            const dropT = Math.max(0, (fallT - 0.35) / 0.65);
            const curC =
              game.lastPush.fromC +
              (game.lastPush.toC - game.lastPush.fromC) * slideT;
            const curR =
              game.lastPush.fromR +
              (f.toRow - game.lastPush.fromR) * (dropT * dropT);
            drawBrick(ctx, curC * tileSize, curR * tileSize, tileSize, theme);
            continue;
          }
          const curR = startR + (f.toRow - startR) * fallEase;
          drawBrick(ctx, startC * tileSize, curR * tileSize, tileSize, theme);
        }
      }

      // 3. Player (with smooth slide + hop)
      const smoothT = 1 - Math.pow(1 - moveT, 2);
      const pr = anim.fromPlayer.r + (game.player.r - anim.fromPlayer.r) * smoothT;
      const pc = anim.fromPlayer.c + (game.player.c - anim.fromPlayer.c) * smoothT;
      const hopOffset = moveT < 1 ? Math.sin(moveT * Math.PI) * 5.5 : 0;

      const isCrushed =
        game.status === 'failed' && game.failureReason === 'crushed';
      drawPlayer(
        ctx,
        pc * tileSize,
        pr * tileSize,
        tileSize,
        theme,
        hopOffset,
        isCrushed
      );

      // If crushed & fall completed, show the offending brick resting right above/on head with impact tint
      if (isCrushed && fallT >= 1 && game.crushedPos) {
        ctx.save();
        ctx.globalAlpha = 0.84;
        drawBrick(
          ctx,
          game.crushedPos.c * tileSize,
          (game.crushedPos.r - 0.35) * tileSize,
          tileSize,
          theme
        );
        ctx.restore();
      }

      // 4. Dust puffs
      anim.dust = anim.dust.filter((d) => {
        d.life += dt;
        if (d.life >= d.maxLife) return false;
        d.x += d.vx;
        d.y += d.vy;
        const alpha = 1 - d.life / d.maxLife;
        ctx.fillStyle =
          theme === 'dark'
            ? `rgba(203, 213, 225, ${alpha * 0.45})`
            : `rgba(146, 118, 86, ${alpha * 0.4})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.5 + (d.life / d.maxLife) * 2, 0, Math.PI * 2);
        ctx.fill();
        return true;
      });

      // 5. Floating score / apple popups
      anim.popups = anim.popups.filter((p) => {
        p.life += dt;
        if (p.life >= p.maxLife) return false;
        const prog = p.life / p.maxLife;
        const py = p.y - prog * 18;
        ctx.save();
        ctx.globalAlpha = 1 - prog * prog;
        ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = theme === 'dark' ? '#0f172a' : '#fffaf0';
        ctx.strokeText(p.text, p.x, py);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, py);
        ctx.restore();
        return true;
      });

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [game, theme, logicalW, logicalH, tileSize, moveSeq]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onMoveRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    swipeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      didSwipe: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = swipeRef.current;
    const move = onMoveRef.current;
    if (!s || s.pointerId !== e.pointerId || !move) return;
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;
    const threshold = s.didSwipe ? 28 : 22;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    if (Math.abs(dx) >= Math.abs(dy)) {
      move(0, dx > 0 ? 1 : -1);
    } else {
      move(dy > 0 ? 1 : -1, 0);
    }
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.didSwipe = true;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = swipeRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    swipeRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const move = onMoveRef.current;
    if (!move || s.didSwipe) return;

    const totalDx = e.clientX - s.startX;
    const totalDy = e.clientY - s.startY;
    if (Math.hypot(totalDx, totalDy) >= 14) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * game.cols);
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * game.rows);
    const p = playerRef.current;
    const dr = r - p.r;
    const dc = c - p.c;
    if (dr === 0 && dc === 0) return;

    if (Math.abs(dc) >= Math.abs(dr)) {
      move(0, dc > 0 ? 1 : -1);
    } else {
      move(dr > 0 ? 1 : -1, 0);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (swipeRef.current?.pointerId === e.pointerId) {
      swipeRef.current = null;
    }
  };

  return (
    <div className="board-frame">
      <canvas
        ref={canvasRef}
        className="board-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      />
    </div>
  );
}
