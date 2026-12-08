import { BANKNOTE_THEMES } from './catalog';
import { BanknoteValue } from './types';

function rrect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

function drawPlaySymbol(
  ctx: CanvasRenderingContext2D,
  mascot: 'star' | 'heart' | 'crown' | 'rocket' | 'trophy',
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;

  if (mascot === 'star') {
    drawStarPath(ctx, 0, 0, 5, r, r * 0.48);
    ctx.fill();
  } else if (mascot === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.72);
    ctx.bezierCurveTo(-r * 1.1, r * 0.05, -r * 0.95, -r * 0.85, 0, -r * 0.25);
    ctx.bezierCurveTo(r * 0.95, -r * 0.85, r * 1.1, r * 0.05, 0, r * 0.72);
    ctx.fill();
  } else if (mascot === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, r * 0.55);
    ctx.lineTo(-r * 0.95, -r * 0.45);
    ctx.lineTo(-r * 0.35, r * 0.05);
    ctx.lineTo(0, -r * 0.72);
    ctx.lineTo(r * 0.35, r * 0.05);
    ctx.lineTo(r * 0.95, -r * 0.45);
    ctx.lineTo(r * 0.85, r * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (mascot === 'rocket') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95);
    ctx.quadraticCurveTo(r * 0.6, -r * 0.2, r * 0.45, r * 0.55);
    ctx.lineTo(-r * 0.45, r * 0.55);
    ctx.quadraticCurveTo(-r * 0.6, -r * 0.2, 0, -r * 0.95);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, r * 0.2);
    ctx.lineTo(-r * 0.85, r * 0.72);
    ctx.lineTo(-r * 0.35, r * 0.58);
    ctx.closePath();
    ctx.moveTo(r * 0.42, r * 0.2);
    ctx.lineTo(r * 0.85, r * 0.72);
    ctx.lineTo(r * 0.35, r * 0.58);
    ctx.closePath();
    ctx.fill();
  } else {
    // Trophy
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.65);
    ctx.lineTo(r * 0.7, -r * 0.65);
    ctx.quadraticCurveTo(r * 0.6, r * 0.25, 0, r * 0.28);
    ctx.quadraticCurveTo(-r * 0.6, r * 0.25, -r * 0.7, -r * 0.65);
    ctx.fill();
    ctx.fillRect(-r * 0.16, r * 0.22, r * 0.32, r * 0.38);
    ctx.fillRect(-r * 0.52, r * 0.54, r * 1.04, r * 0.24);
  }
  ctx.restore();
}

export interface BanknoteDrawOptions {
  cx: number;
  cy: number;
  width: number;
  height: number;
  value: BanknoteValue;
  serial?: string;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  alpha?: number;
  shineT?: number; // 0..1 diagonal gloss sweep
  glow?: number; // 0..1 soft outer halo
  showBackIfFlipped?: boolean;
}

/**
 * Renders a vibrant, clearly fictional kids play-money banknote.
 * Zero official/real banking details — uses playful stars, crowns, smiles & "BRINCADEIRA".
 */
export function drawPlayBanknote(
  ctx: CanvasRenderingContext2D,
  opts: BanknoteDrawOptions
) {
  const {
    cx,
    cy,
    width,
    height,
    value,
    serial = 'IM ★ 123',
    rotation = 0,
    scaleX = 1,
    scaleY = 1,
    alpha = 1,
    shineT = -1,
    glow = 0,
    showBackIfFlipped = true,
  } = opts;

  if (alpha <= 0.005 || Math.abs(scaleX) < 0.005 || Math.abs(scaleY) < 0.005) {
    return;
  }

  const theme = BANKNOTE_THEMES[value];
  const isBack = showBackIfFlipped && scaleX < 0;
  const hw = width / 2;
  const hh = height / 2;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.scale(Math.abs(scaleX), scaleY);

  // Soft outer aura glow
  if (glow > 0.01) {
    ctx.save();
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 42 * glow;
    rrect(ctx, -hw, -hh, width, height, 24 * (width / 360));
    ctx.fillStyle = theme.bgStart;
    ctx.fill();
    ctx.restore();
  }

  // Drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
  ctx.shadowBlur = 22 * (width / 360);
  ctx.shadowOffsetY = 10 * (width / 360);
  rrect(ctx, -hw, -hh, width, height, 24 * (width / 360));
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  const rad = 22 * (width / 360);
  const s = width / 360;

  if (isBack) {
    // Playful card back during 3D flip
    const bg = ctx.createLinearGradient(-hw, -hh, hw, hh);
    bg.addColorStop(0, '#6366F1');
    bg.addColorStop(1, '#EC4899');
    rrect(ctx, -hw, -hh, width, height, rad);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 7 * s;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    rrect(ctx, -hw + 14 * s, -hh + 14 * s, width - 28 * s, height - 28 * s, 14 * s);
    ctx.lineWidth = 3 * s;
    ctx.setLineDash([8 * s, 6 * s]);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#FEF08A';
    drawStarPath(ctx, 0, 0, 5, 42 * s, 20 * s);
    ctx.fill();
    ctx.fillStyle = '#4F46E5';
    ctx.font = `700 ${34 * s}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2 * s);
    ctx.restore();
    return;
  }

  // Front face gradient
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(1, theme.bgEnd);

  rrect(ctx, -hw, -hh, width, height, rad);
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip interior patterns
  ctx.save();
  rrect(ctx, -hw, -hh, width, height, rad);
  ctx.clip();

  // Subtle decorative radial sunburst lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 12; i++) {
    const a1 = (i / 12) * Math.PI * 2;
    const a2 = a1 + Math.PI / 24;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a1) * width, Math.sin(a1) * width);
    ctx.lineTo(Math.cos(a2) * width, Math.sin(a2) * width);
    ctx.closePath();
    ctx.fill();
  }

  // Playful floating polka circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (const [px, py, pr] of [
    [-115, -45, 24],
    [120, 48, 28],
    [-125, 55, 16],
    [118, -50, 18],
  ]) {
    ctx.beginPath();
    ctx.arc(px * s, py * s, pr * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal glossy shine sweep
  if (shineT >= 0 && shineT <= 1) {
    const sx = -hw - 120 * s + shineT * (width + 240 * s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(sx, -hh - 10);
    ctx.lineTo(sx + 58 * s, -hh - 10);
    ctx.lineTo(sx - 12 * s, hh + 10);
    ctx.lineTo(sx - 70 * s, hh + 10);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Outer crisp white toy frame
  rrect(ctx, -hw, -hh, width, height, rad);
  ctx.lineWidth = 7 * s;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // Inner scalloped/dashed playful border
  rrect(ctx, -hw + 14 * s, -hh + 14 * s, width - 28 * s, height - 28 * s, 14 * s);
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  // Center luminous oval medallion
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 94 * s, 58 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4 * s;
  ctx.strokeStyle = theme.accent;
  ctx.stroke();

  // Side fun mascot emblems
  drawPlaySymbol(ctx, theme.mascot, -124 * s, 2 * s, 21 * s, theme.accent);
  drawPlaySymbol(ctx, theme.mascot, 124 * s, 2 * s, 21 * s, theme.accent);

  // Corner value badges
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${24 * s}px Fredoka, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`R$${value}`, -hw + 24 * s, -hh + 21 * s);

  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`R$${value}`, hw - 24 * s, hh - 19 * s);

  // Playful top label (clearly fictional!)
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `700 ${11.5 * s}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('★ DINHEIRINHO DE BRINCADEIRA ★', 0, -hh + 22 * s);

  // Playful serial bottom left
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `600 ${11 * s}px Fredoka, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(serial, -hw + 25 * s, hh - 21 * s);

  // GIANT bold center amount
  ctx.fillStyle = theme.textDark;
  ctx.font = `700 ${value >= 10 ? 54 * s : 60 * s}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`R$ ${value}`, 0, -2 * s);

  // Written value beneath amount inside medallion
  ctx.fillStyle = theme.bgEnd;
  ctx.font = `700 ${13 * s}px Fredoka, sans-serif`;
  ctx.fillText(theme.word, 0, 34 * s);

  ctx.restore();
}
