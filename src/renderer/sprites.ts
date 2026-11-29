import type { ThemeMode } from '../engine/types.ts';

const BASE_TILE = 40;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: boolean,
  stroke: boolean
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  theme: ThemeMode
) {
  const s = tileSize / BASE_TILE;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  if (theme === 'dark') {
    ctx.fillStyle = '#22304a';
    ctx.fillRect(0, 0, BASE_TILE, BASE_TILE);
    ctx.fillStyle = '#2b3c5c';
    ctx.fillRect(1, 1, BASE_TILE - 2, 1.5);
    ctx.fillRect(1, 1, 1.5, BASE_TILE - 2);
    ctx.fillStyle = '#1b263c';
    ctx.fillRect(1, BASE_TILE - 2.5, BASE_TILE - 2, 1.5);
    ctx.fillRect(BASE_TILE - 2.5, 1, 1.5, BASE_TILE - 2);
    ctx.strokeStyle = '#33486b';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, BASE_TILE - 1, BASE_TILE - 1);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(10, 12, 2, 2);
    ctx.fillRect(26, 27, 2, 2);
  } else {
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, BASE_TILE, BASE_TILE);
    ctx.fillStyle = '#fbf9f4';
    ctx.fillRect(1, 1, BASE_TILE - 2, 1.5);
    ctx.fillRect(1, 1, 1.5, BASE_TILE - 2);
    ctx.fillStyle = '#e5dccb';
    ctx.fillRect(1, BASE_TILE - 2.5, BASE_TILE - 2, 1.5);
    ctx.fillRect(BASE_TILE - 2.5, 1, 1.5, BASE_TILE - 2);
    ctx.strokeStyle = '#dfd6c5';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, BASE_TILE - 1, BASE_TILE - 1);
    ctx.fillStyle = 'rgba(130,110,85,0.08)';
    ctx.fillRect(10, 12, 2, 2);
    ctx.fillRect(26, 27, 2, 2);
  }

  ctx.restore();
}

export function drawBrick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  theme: ThemeMode
) {
  const s = tileSize / BASE_TILE;
  const isDark = theme === 'dark';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const p = 2;
  const w = BASE_TILE - p * 2;
  const r = 4;

  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(65,45,30,0.22)';
  roundRect(ctx, p, p + 2, w, w, r, true, false);

  const g = ctx.createLinearGradient(0, p, 0, BASE_TILE - p);
  g.addColorStop(0, '#d96b52');
  g.addColorStop(1, '#a9422f');
  ctx.fillStyle = g;
  roundRect(ctx, p, p, w, w, r, true, false);

  ctx.fillStyle = '#f0a08d';
  ctx.fillRect(p + 3, p + 1, w - 6, 2);
  ctx.fillStyle = '#7c281a';
  ctx.fillRect(p + 3, BASE_TILE - p - 3, w - 6, 2);

  ctx.fillStyle = isDark ? '#541f18' : '#73291e';
  ctx.fillRect(p + 1, BASE_TILE / 2 - 1, w - 2, 2);
  ctx.fillRect(BASE_TILE / 2 - 1, p + 3, 2, BASE_TILE / 2 - p - 4);
  ctx.fillRect(12, BASE_TILE / 2 + 1, 2, BASE_TILE / 2 - p - 4);
  ctx.fillRect(27, BASE_TILE / 2 + 1, 2, BASE_TILE / 2 - p - 4);

  ctx.strokeStyle = '#5c1e14';
  ctx.lineWidth = 1.25;
  roundRect(ctx, p + 0.5, p + 0.5, w - 1, w - 1, r, false, true);

  ctx.restore();
}

export function drawCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  theme: ThemeMode
) {
  const s = tileSize / BASE_TILE;
  const isDark = theme === 'dark';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const cx = BASE_TILE / 2;
  const cy = BASE_TILE / 2 - 1;
  const rx = 8.2;
  const ry = 12.6;

  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(110,80,30,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx + 0.8, BASE_TILE - 5.5, 9.2, 3.0, 0, 0, Math.PI * 2);
  ctx.fill();

  const edgeGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
  edgeGrad.addColorStop(0, '#f59e0b');
  edgeGrad.addColorStop(0.5, '#d97706');
  edgeGrad.addColorStop(1, '#92400e');
  ctx.fillStyle = edgeGrad;
  ctx.beginPath();
  ctx.ellipse(cx + 2.6, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const faceGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  faceGrad.addColorStop(0, '#fef9c3');
  faceGrad.addColorStop(0.32, '#fde047');
  faceGrad.addColorStop(0.75, '#f59e0b');
  faceGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(cx - 0.8, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx - 0.8, cy, rx - 1.4, ry - 1.4, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy - 1);
  ctx.lineTo(cx + 3, cy - 14);
  ctx.lineTo(cx + 7, cy - 10);
  ctx.lineTo(cx - 6, cy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const barW = 3.4;
  const barH = 11;
  const bx = cx - 0.8 - barW / 2;
  const by = cy - barH / 2;
  ctx.fillStyle = '#d97706';
  roundRect(ctx, bx, by, barW, barH, 1.2, true, false);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(bx, by + 1, 1.2, barH - 2);
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(bx + barW - 1.1, by + 1, 1.1, barH - 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 4.2, cy - 6.8, 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawApple(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  theme: ThemeMode
) {
  const s = tileSize / BASE_TILE;
  const isDark = theme === 'dark';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const cx = BASE_TILE / 2;
  const cy = BASE_TILE / 2 + 2;

  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.42)' : 'rgba(120,40,40,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, BASE_TILE - 6, 10.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 9);
  ctx.quadraticCurveTo(cx + 1, cy - 14, cx + 3.5, cy - 15);
  ctx.stroke();

  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx + 1, cy - 11.5);
  ctx.quadraticCurveTo(cx + 8, cy - 17, cx + 10.5, cy - 11.5);
  ctx.quadraticCurveTo(cx + 6, cy - 8.5, cx + 1, cy - 11.5);
  ctx.fill();
  ctx.stroke();

  const grad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 14);
  grad.addColorStop(0, '#ff6b7a');
  grad.addColorStop(0.35, '#ef233c');
  grad.addColorStop(1, '#9b111e');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 9);
  ctx.bezierCurveTo(cx - 5, cy - 12.5, cx - 13, cy - 9, cx - 12.5, cy - 1);
  ctx.bezierCurveTo(cx - 12, cy + 7.5, cx - 5.5, cy + 12, cx - 1.5, cy + 10.5);
  ctx.quadraticCurveTo(cx, cy + 9.5, cx + 1.5, cy + 10.5);
  ctx.bezierCurveTo(cx + 5.5, cy + 12, cx + 12, cy + 7.5, cx + 12.5, cy - 1);
  ctx.bezierCurveTo(cx + 13, cy - 9, cx + 5, cy - 12.5, cx, cy - 9);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#6b0f1a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - 4.8, cy - 2.5, 4.5, Math.PI * 1.05, Math.PI * 1.48);
  ctx.stroke();

  ctx.restore();
}

export function drawFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  theme: ThemeMode,
  activated: boolean,
  timeMs = 0
) {
  const s = tileSize / BASE_TILE;
  const isDark = theme === 'dark';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const cx = BASE_TILE / 2;
  const poleX = 10.5;
  const baseY = BASE_TILE - 5;
  const pulse = activated ? 0.5 + 0.5 * Math.sin(timeMs * 0.0055) : 0;
  const wave = activated ? Math.sin(timeMs * 0.0065) * 1.4 : 0;

  // Activation aura: high-contrast warm amber ring on Light theme; golden radial aura on Dark theme
  if (activated) {
    if (isDark) {
      const aura = ctx.createRadialGradient(cx + 1, 17, 3, cx + 1, 17, 21);
      aura.addColorStop(0, `rgba(250, 204, 21, ${0.55 + pulse * 0.2})`);
      aura.addColorStop(0.55, 'rgba(245, 158, 11, 0.25)');
      aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx + 1, 17, 21, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Warm amber backlit fill + crisp pulsing amber outer ring (high contrast on cream floor!)
      const aura = ctx.createRadialGradient(cx + 1, 18, 2, cx + 1, 18, 19);
      aura.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
      aura.addColorStop(0.7, 'rgba(217, 119, 6, 0.16)');
      aura.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx + 1, 18, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(217, 119, 6, ${0.55 + pulse * 0.38})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3.5, 2.5]);
      ctx.beginPath();
      ctx.arc(cx + 1, 18, 15.5 + pulse * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Ground shadow
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.46)' : 'rgba(60,50,40,0.24)';
  ctx.beginPath();
  ctx.ellipse(poleX + 1.8, baseY + 0.5, 9.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chunky stone pedestal
  const pedW = 14;
  const pedH = 6.5;
  const pedX = poleX + 1.8 - pedW / 2;
  const pedY = baseY - pedH + 1;
  const pedGrad = ctx.createLinearGradient(pedX, pedY, pedX, pedY + pedH);
  pedGrad.addColorStop(0, '#94a3b8');
  pedGrad.addColorStop(1, '#475569');
  ctx.fillStyle = pedGrad;
  roundRect(ctx, pedX, pedY, pedW, pedH, 2, true, false);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(pedX + 2, pedY + 1, pedW - 4, 1.3);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.3;
  roundRect(ctx, pedX, pedY, pedW, pedH, 2, false, true);

  // Crimson-red triangular pennant
  const flagGrad = ctx.createLinearGradient(poleX + 3, 7, poleX + 23, 19);
  flagGrad.addColorStop(0, activated ? '#fb7185' : '#f87171');
  flagGrad.addColorStop(0.45, '#ef4444');
  flagGrad.addColorStop(1, '#b91c1c');
  ctx.fillStyle = flagGrad;
  ctx.beginPath();
  ctx.moveTo(poleX + 2.5, 7.5);
  ctx.quadraticCurveTo(poleX + 13, 10 + wave * 0.5, poleX + 24, 14 + wave);
  ctx.quadraticCurveTo(poleX + 13, 18 + wave * 0.5, poleX + 2.5, 20.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(254, 202, 202, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(poleX + 4, 9);
  ctx.quadraticCurveTo(poleX + 12, 11 + wave * 0.4, poleX + 20, 13.5 + wave * 0.8);
  ctx.stroke();

  // Keep dark crimson outline on Light theme even when activated so flag stays razor-sharp!
  ctx.strokeStyle = activated && isDark ? '#fde047' : '#7f1d1d';
  ctx.lineWidth = activated && isDark ? 1.8 : 1.55;
  ctx.beginPath();
  ctx.moveTo(poleX + 2.5, 7.5);
  ctx.quadraticCurveTo(poleX + 13, 10 + wave * 0.5, poleX + 24, 14 + wave);
  ctx.quadraticCurveTo(poleX + 13, 18 + wave * 0.5, poleX + 2.5, 20.5);
  ctx.closePath();
  ctx.stroke();

  // Golden 5-point star inside pennant
  drawStar(ctx, poleX + 10.2, 14 + wave * 0.35, 3.8, 1.65, 5);
  ctx.fillStyle = '#fef08a';
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Metallic silver pole
  const poleGrad = ctx.createLinearGradient(poleX, 6, poleX + 3.6, 6);
  poleGrad.addColorStop(0, '#f8fafc');
  poleGrad.addColorStop(0.55, '#cbd5e1');
  poleGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = poleGrad;
  roundRect(ctx, poleX, 6, 3.6, pedY - 5.5, 1.5, true, false);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.25;
  roundRect(ctx, poleX, 6, 3.6, pedY - 5.5, 1.5, false, true);

  // Golden finial orb
  const orbGrad = ctx.createRadialGradient(poleX + 0.8, 4.3, 0.5, poleX + 1.8, 5.2, 3.4);
  orbGrad.addColorStop(0, '#fef9c3');
  orbGrad.addColorStop(0.5, '#fbbf24');
  orbGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(poleX + 1.8, 5.2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Dark-outlined golden sparkles so they shine on BOTH Light & Dark themes
  if (activated) {
    const spScale = 0.85 + pulse * 0.28;
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 0.9;

    drawStar(ctx, poleX + 24.5, 7.5 - pulse * 1.2, 3.0 * spScale, 1.1 * spScale, 4);
    ctx.fill();
    if (!isDark) ctx.stroke();

    drawStar(ctx, poleX - 2.2, 11.5 + pulse * 1.0, 2.3 * spScale, 0.85 * spScale, 4);
    ctx.fill();
    if (!isDark) ctx.stroke();
  }

  ctx.restore();
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  theme: ThemeMode,
  hopOffset = 0,
  crushed = false
) {
  const s = tileSize / BASE_TILE;
  const isDark = theme === 'dark';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const cx = BASE_TILE / 2;
  const cy = BASE_TILE / 2 - hopOffset;

  const pal = {
    capTop: '#ff6b7a',
    capMid: '#ef233c',
    capBot: '#b91c1c',
    capStroke: '#6b0f1a',
    brimFill: '#991b1b',
    shirtColor: '#ef233c',
    shirtStroke: '#7f1d1d',
    badgeDot: '#ef233c',
  };

  // Ground shadow
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.48)' : 'rgba(50,60,90,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, BASE_TILE - 4.5, Math.max(4, 10 - hopOffset * 0.3), 3.1, 0, 0, Math.PI * 2);
  ctx.fill();

  if (crushed) {
    ctx.translate(cx, cy + 5);
    ctx.scale(1.12, 0.82);
    ctx.translate(-cx, -(cy + 5));
  }

  // Chestnut-brown boots
  const bootGrad = ctx.createLinearGradient(cx, cy + 9, cx, cy + 15);
  bootGrad.addColorStop(0, '#f59e0b');
  bootGrad.addColorStop(0.55, '#b45309');
  bootGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = bootGrad;
  ctx.strokeStyle = '#291509';
  ctx.lineWidth = 1.4;
  roundRect(ctx, cx - 7.8, cy + 9.0, 6.6, 5.2, 2.5, true, true);
  roundRect(ctx, cx + 1.2, cy + 9.0, 6.6, 5.2, 2.5, true, true);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(cx - 6.0, cy + 10.0, 3.0, 1.2);
  ctx.fillRect(cx + 3.0, cy + 10.0, 3.0, 1.2);

  // Red shirt shoulders + blue overalls with gold buttons
  ctx.fillStyle = pal.shirtColor;
  ctx.strokeStyle = pal.shirtStroke;
  ctx.lineWidth = 1.25;
  roundRect(ctx, cx - 8.4, cy + 1.8, 16.8, 5.2, 2.5, true, true);

  const bodyGrad = ctx.createLinearGradient(cx, cy + 2, cx, cy + 11);
  bodyGrad.addColorStop(0, '#3b82f6');
  bodyGrad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 1.4;
  roundRect(ctx, cx - 7.0, cy + 2.4, 14, 8.4, 3.8, true, true);

  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(cx - 3.0, cy + 6.0, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 3.0, cy + 6.0, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // White gloves
  const gloveGrad = ctx.createRadialGradient(cx, cy + 5, 0.5, cx, cy + 6, 4);
  gloveGrad.addColorStop(0, '#ffffff');
  gloveGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = gloveGrad;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx - 9.4, cy + 6.0, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 9.4, cy + 6.0, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  const headCy = cy - 4.0;
  const faceGrad = ctx.createRadialGradient(cx - 1.5, headCy - 1.5, 1.5, cx, headCy, 10);
  faceGrad.addColorStop(0, '#ffedd5');
  faceGrad.addColorStop(0.68, '#fed7aa');
  faceGrad.addColorStop(1, '#fdba74');
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, headCy, 9.0, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Temple hair tufts
  ctx.fillStyle = '#5c2810';
  ctx.strokeStyle = '#2e1205';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(cx - 7.8, headCy - 1.4, 1.8, 2.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 7.8, headCy - 1.4, 1.8, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snug Mario-style red cap
  const capY = headCy - 3.6;
  const capGrad = ctx.createRadialGradient(cx - 3, capY - 5, 1.5, cx, capY - 2, 11);
  capGrad.addColorStop(0, pal.capTop);
  capGrad.addColorStop(0.45, pal.capMid);
  capGrad.addColorStop(1, pal.capBot);
  ctx.fillStyle = capGrad;
  ctx.strokeStyle = pal.capStroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, capY, 9.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - 2.6, capY - 2.6, 4.4, Math.PI * 1.12, Math.PI * 1.48);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = pal.capStroke;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(cx, capY - 4.4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.badgeDot;
  ctx.beginPath();
  ctx.arc(cx, capY - 4.4, 1.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.brimFill;
  ctx.strokeStyle = pal.capStroke;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - 9.8, capY + 0.3);
  ctx.quadraticCurveTo(cx, capY - 2.1, cx + 9.8, capY + 0.3);
  ctx.quadraticCurveTo(cx, capY + 1.5, cx - 9.8, capY + 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes (normal or dizzy X_X if crushed)
  if (crushed) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    [-3.3, 3.3].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(cx + dx - 1.3, headCy - 2.0);
      ctx.lineTo(cx + dx + 1.3, headCy + 0.4);
      ctx.moveTo(cx + dx + 1.3, headCy - 2.0);
      ctx.lineTo(cx + dx - 1.3, headCy + 0.4);
      ctx.stroke();
    });
  } else {
    [-3.3, 3.3].forEach((dx) => {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(cx + dx, headCy - 0.8, 1.35, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx - 0.4, headCy - 1.5, 0.72, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Scalloped mustache
  ctx.fillStyle = '#3f1a08';
  ctx.strokeStyle = '#1c0a03';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - 5.8, headCy + 2.4);
  ctx.quadraticCurveTo(cx, headCy + 0.8, cx + 5.8, headCy + 2.4);
  ctx.quadraticCurveTo(cx + 6.2, headCy + 4.9, cx + 3.2, headCy + 4.5);
  ctx.quadraticCurveTo(cx + 1.8, headCy + 5.4, cx, headCy + 4.5);
  ctx.quadraticCurveTo(cx - 1.8, headCy + 5.4, cx - 3.2, headCy + 4.5);
  ctx.quadraticCurveTo(cx - 6.2, headCy + 4.9, cx - 5.8, headCy + 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Plump round nose
  const noseGrad = ctx.createRadialGradient(
    cx - 0.8,
    headCy + 0.7,
    0.4,
    cx,
    headCy + 1.5,
    3.4
  );
  noseGrad.addColorStop(0, '#ffedd5');
  noseGrad.addColorStop(0.55, '#fdba74');
  noseGrad.addColorStop(1, '#ea580c');
  ctx.fillStyle = noseGrad;
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, headCy + 1.5, 3.0, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(cx - 0.9, headCy + 0.8, 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
