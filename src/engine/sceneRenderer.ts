import { BANKNOTE_THEMES } from './catalog';
import { drawPlayBanknote } from './drawBanknote';
import { drawProductArtwork } from './drawProducts';
import { getGridDimensions, getTimelineSnapshot } from './gameLogic';
import { createRng } from './rng';
import {
  ActiveTimelineSnapshot,
  BanknoteValue,
  MachineRoundResult,
  MachineSide,
  MatchPlan,
  ProductItem,
  RoundPlan,
} from './types';

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

export interface SceneAssets {
  backdropImage: HTMLImageElement | null;
}

// Machine geometry constants (perfectly symmetrical around x = 960)
const MACHINE_W = 610;
const MACHINE_H = 820;
const MACHINE_Y = 195;
const BLUE_X = 95;
const YELLOW_X = STAGE_WIDTH - 95 - MACHINE_W; // 1215
const CENTER_X = STAGE_WIDTH / 2; // 960

// Easing helpers
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeOutBack = (t: number, s = 1.7) => {
  const x = clamp01(t) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
};
const easeOutBounce = (t: number) => {
  let x = clamp01(t);
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
};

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

function drawStar(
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

interface ConfettiPiece {
  x0: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  rot0: number;
  vrot: number;
  flutterFreq: number;
  flutterAmp: number;
  color: string;
  delay: number;
}

let cachedConfetti: ConfettiPiece[] | null = null;
function getConfettiPool(): ConfettiPiece[] {
  if (cachedConfetti) return cachedConfetti;
  const rng = createRng('INCRIVELMENTE-CONFETTI-2026');
  const palette = [
    '#3B82F6',
    '#FACC15',
    '#EC4899',
    '#10B981',
    '#F97316',
    '#A855F7',
    '#38BDF8',
    '#FFFFFF',
  ];
  const pool: ConfettiPiece[] = [];
  for (let i = 0; i < 190; i++) {
    pool.push({
      x0: rng.next() * STAGE_WIDTH,
      vx: (rng.next() - 0.5) * 140,
      vy: 150 + rng.next() * 260,
      size: 10 + rng.next() * 14,
      aspect: 0.45 + rng.next() * 0.45,
      rot0: rng.next() * Math.PI * 2,
      vrot: (rng.next() - 0.5) * 8,
      flutterFreq: 2.5 + rng.next() * 4.5,
      flutterAmp: 20 + rng.next() * 45,
      color: rng.pick(palette),
      delay: rng.next() * 1.4,
    });
  }
  cachedConfetti = pool;
  return pool;
}

/**
 * Draws the toy-shop animation studio backdrop (uses generated Pixar-style
 * backdrop image when loaded, with a rich procedural fallback).
 */
function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  time: number,
  assets?: SceneAssets
) {
  const img = assets?.backdropImage;
  if (img && img.complete && img.naturalWidth > 0) {
    // Cover fit 1920x1080
    const scale = Math.max(
      STAGE_WIDTH / img.naturalWidth,
      STAGE_HEIGHT / img.naturalHeight
    );
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (STAGE_WIDTH - dw) / 2, (STAGE_HEIGHT - dh) / 2, dw, dh);

    // Subtle soft atmospheric wash in the middle so central banknote & title pop cleanly
    const veil = ctx.createRadialGradient(
      CENTER_X,
      480,
      90,
      CENTER_X,
      540,
      960
    );
    veil.addColorStop(0, 'rgba(255, 253, 240, 0.22)');
    veil.addColorStop(0.55, 'rgba(224, 242, 254, 0.08)');
    veil.addColorStop(1, 'rgba(15, 23, 42, 0.16)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  } else {
    // Procedural colorful candy-shop studio fallback
    const sky = ctx.createLinearGradient(0, 0, 0, 760);
    sky.addColorStop(0, '#7DD3FC');
    sky.addColorStop(0.55, '#BAE6FD');
    sky.addColorStop(1, '#CCFBF1');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE_WIDTH, 760);

    // Arched sunlit center window
    ctx.fillStyle = 'rgba(255, 251, 235, 0.85)';
    ctx.beginPath();
    ctx.arc(CENTER_X, 680, 290, Math.PI, 0);
    ctx.fill();

    // Checkered pastel studio floor
    const floorGrad = ctx.createLinearGradient(0, 720, 0, STAGE_HEIGHT);
    floorGrad.addColorStop(0, '#FEFCE8');
    floorGrad.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 720, STAGE_WIDTH, STAGE_HEIGHT - 720);

    const tileCols = 14;
    const tileW = STAGE_WIDTH / tileCols;
    for (let row = 0; row < 5; row++) {
      const y1 = 720 + row * 72;
      for (let col = 0; col < tileCols; col++) {
        if ((row + col) % 2 === 0) {
          ctx.fillStyle = 'rgba(153, 246, 228, 0.38)';
          ctx.fillRect(col * tileW, y1, tileW, 72);
        }
      }
    }
  }

  // Subtle animated studio sparkle motes
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 217 + 80) % (STAGE_WIDTH - 160)) + 80;
    const sy = 70 + ((i * 131) % 340) + Math.sin(time * 1.4 + i) * 10;
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.8 + i * 1.7));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#FFFFFF';
    drawStar(ctx, sx, sy, 4, 5 + (i % 3) * 2.5, 1.8);
    ctx.fill();
  }
  ctx.restore();

  // Floor stage rug / subtle podium oval anchoring both machines visually
  ctx.save();
  const rug = ctx.createLinearGradient(0, 960, 0, 1055);
  rug.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  rug.addColorStop(1, 'rgba(186, 230, 253, 0.25)');
  ctx.fillStyle = rug;
  ctx.beginPath();
  ctx.ellipse(CENTER_X, 1018, 860, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Returns the exact bill acceptor slot center in stage coordinates (1920x1080)
 * for each machine (positioned on the INNER edge facing the central banknote!).
 */
function getMachineLayout(side: MachineSide) {
  const x = side === 'blue' ? BLUE_X : YELLOW_X;
  const y = MACHINE_Y;
  const w = MACHINE_W;
  const h = MACHINE_H;

  const panelW = 136;
  const innerPad = 24;
  const gap = 16;
  const windowW = w - innerPad * 2 - panelW - gap; // 410
  const windowH = 516;
  const windowY = y + 108;

  // Inner-facing control panels for super intuitive bill flow from the center arena!
  const windowX = side === 'blue' ? x + innerPad : x + innerPad + panelW + gap;
  const panelX = side === 'blue' ? windowX + windowW + gap : x + innerPad;

  const acceptorX = panelX + 14;
  const acceptorY = windowY + 132;
  const acceptorW = panelW - 28;
  const acceptorH = 56;

  const trayX = windowX + 10;
  const trayY = windowY + windowH + 34;
  const trayW = windowW - 20;
  const trayH = 114;

  return {
    x,
    y,
    w,
    h,
    windowX,
    windowY,
    windowW,
    windowH,
    panelX,
    panelY: windowY,
    panelW,
    panelH: windowH,
    acceptorX,
    acceptorY,
    acceptorW,
    acceptorH,
    acceptorCenterX: acceptorX + acceptorW / 2,
    acceptorCenterY: acceptorY + acceptorH / 2,
    trayX,
    trayY,
    trayW,
    trayH,
  };
}

/**
 * Computes shelf slot position inside a machine's transparent glass showcase.
 */
function getSlotRect(
  layout: ReturnType<typeof getMachineLayout>,
  slotIndex: number,
  totalProducts: number
) {
  const { cols, rows } = getGridDimensions(totalProducts);
  const padX = 16;
  const padTop = 18;
  const padBottom = 14;
  const availW = layout.windowW - padX * 2;
  const availH = layout.windowH - padTop - padBottom;

  const row = Math.floor(slotIndex / cols);
  const rowStart = row * cols;
  const itemsInThisRow = Math.min(cols, totalProducts - rowStart);
  const colInRow = slotIndex - rowStart;

  const cellW = availW / cols;
  const rowOffset = ((cols - itemsInThisRow) * cellW) / 2;
  const cellH = availH / rows;

  const cx = layout.windowX + padX + rowOffset + colInRow * cellW + cellW / 2;
  const topY = layout.windowY + padTop + row * cellH;
  const shelfY = topY + cellH - 22;

  return {
    cx,
    topY,
    cellW,
    cellH,
    shelfY,
    productSize: Math.min(cellW * 0.72, (cellH - 32) * 0.86),
  };
}

interface MachinePalette {
  name: string;
  bodyTop: string;
  bodyMid: string;
  bodyDark: string;
  sideExtrude: string;
  bezel: string;
  rimLight: string;
  marqueeBg: string;
  barStart: string;
  barEnd: string;
  badgeText: string;
  accentLed: string;
}

const PALETTES: Record<MachineSide, MachinePalette> = {
  blue: {
    name: 'MÁQUINA AZUL',
    bodyTop: '#38BDF8',
    bodyMid: '#2563EB',
    bodyDark: '#1E3A8A',
    sideExtrude: '#1D4ED8',
    bezel: '#60A5FA',
    rimLight: '#BAE6FD',
    marqueeBg: '#0C4A6E',
    barStart: '#38BDF8',
    barEnd: '#2563EB',
    badgeText: '#FFFFFF',
    accentLed: '#7DD3FC',
  },
  yellow: {
    name: 'MÁQUINA AMARELA',
    bodyTop: '#FDE047',
    bodyMid: '#F59E0B',
    bodyDark: '#B45309',
    sideExtrude: '#D97706',
    bezel: '#FEF08A',
    rimLight: '#FEF9C3',
    marqueeBg: '#78350F',
    barStart: '#FDE047',
    barEnd: '#F59E0B',
    badgeText: '#451A03',
    accentLed: '#FEF08A',
  },
};

/**
 * Draws the metallic rotating spiral coil behind a vending slot.
 */
function drawSpiralCoil(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  spinAngle: number,
  active: boolean
) {
  ctx.save();
  ctx.strokeStyle = active ? '#FDE047' : '#94A3B8';
  ctx.lineWidth = active ? 4 : 3;
  // Back coil rings
  for (let ring = 0; ring < 3; ring++) {
    const phase = spinAngle + ring * 2.1;
    const rx = radius * (0.72 + ring * 0.14);
    const ry = radius * (0.45 + Math.abs(Math.sin(phase)) * 0.15);
    const oy = -ring * 3;
    ctx.globalAlpha = 0.45 + ring * 0.22;
    ctx.beginPath();
    ctx.ellipse(cx, cy + oy, rx, ry, Math.sin(phase) * 0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Rotating spiral tip hook
  const tipX = cx + Math.cos(spinAngle) * radius * 0.92;
  const tipY = cy + Math.sin(spinAngle) * radius * 0.52;
  ctx.globalAlpha = 1;
  ctx.fillStyle = active ? '#FACC15' : '#CBD5E1';
  ctx.beginPath();
  ctx.arc(tipX, tipY, active ? 5.5 : 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the chunky, high-contrast progress bar floating directly above each machine.
 */
function drawMachineProgressHeader(
  ctx: CanvasRenderingContext2D,
  side: MachineSide,
  layout: ReturnType<typeof getMachineLayout>,
  sold: number,
  total: number,
  displayRatio: number,
  pulse: number,
  isWinner: boolean
) {
  const pal = PALETTES[side];
  const cardW = layout.w - 20;
  const cardH = 88;
  const cardX = layout.x + 10;
  const cardY = 82;

  ctx.save();
  if (pulse > 0) {
    const sc = 1 + pulse * 0.05;
    ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
    ctx.scale(sc, sc);
    ctx.translate(-(cardX + cardW / 2), -(cardY + cardH / 2));
  }

  // Soft shadow
  ctx.shadowColor = isWinner
    ? 'rgba(250, 204, 21, 0.7)'
    : 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = isWinner ? 28 : 16;
  ctx.shadowOffsetY = 6;

  rrect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.lineWidth = isWinner ? 5 : 4;
  ctx.strokeStyle = isWinner ? '#FACC15' : pal.bodyMid;
  ctx.stroke();

  // Machine title & numeric count
  ctx.font = '700 24px Fredoka, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = side === 'blue' ? '#1E3A8A' : '#92400E';
  ctx.fillText(pal.name, cardX + 24, cardY + 29);

  ctx.textAlign = 'right';
  ctx.font = '700 26px Fredoka, sans-serif';
  ctx.fillStyle = side === 'blue' ? '#2563EB' : '#D97706';
  ctx.fillText(`VENDIDOS: ${sold}/${total}`, cardX + cardW - 24, cardY + 29);

  // Track
  const barX = cardX + 22;
  const barY = cardY + 51;
  const barW = cardW - 44;
  const barH = 22;

  rrect(ctx, barX, barY, barW, barH, 11);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();

  // Animated fill
  const fillW = Math.max(displayRatio > 0 ? 22 : 0, barW * clamp01(displayRatio));
  if (fillW > 0) {
    const fg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    if (isWinner) {
      fg.addColorStop(0, '#22C55E');
      fg.addColorStop(0.5, '#FACC15');
      fg.addColorStop(1, '#10B981');
    } else {
      fg.addColorStop(0, pal.barStart);
      fg.addColorStop(1, pal.barEnd);
    }
    rrect(ctx, barX, barY, fillW, barH, 11);
    ctx.fillStyle = fg;
    ctx.fill();

    // Candy gloss highlight strip on bar
    rrect(ctx, barX + 6, barY + 3, Math.max(0, fillW - 12), 6, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fill();
  }

  // Subtle step notch dividers (grouped cleanly when many stacked layers exist)
  const stepDiv = total <= 16 ? 1 : total <= 36 ? 3 : 5;
  const maxDivs = Math.min(12, Math.floor(total / stepDiv));
  if (maxDivs > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 2;
    for (let i = 1; i < maxDivs; i++) {
      const nx = barX + (barW * (i * stepDiv)) / total;
      if (nx >= barX + barW - 4) break;
      ctx.beginPath();
      ctx.moveTo(nx, barY + 2);
      ctx.lineTo(nx, barY + barH - 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws one full glossy 2.5D toy vending machine including rotating spiral coils,
 * products, price tags, falling bouncing physics items, LED marquee, LCD screen,
 * glowing keypad, and bill acceptor mouth!
 */
function drawVendingMachine(
  ctx: CanvasRenderingContext2D,
  side: MachineSide,
  plan: MatchPlan,
  snapshot: ActiveTimelineSnapshot,
  time: number
) {
  const pal = PALETTES[side];
  const layout = getMachineLayout(side);
  const { x, y, w, h } = layout;

  const isVictory = snapshot.kind === 'victory';
  const isWinner =
    isVictory &&
    (plan.victory.winner === side || plan.victory.winner === 'tie');
  const round = snapshot.round;
  const subPhase = snapshot.subPhase;
  const subT = snapshot.subPhaseT;
  const roundRes: MachineRoundResult | null = round
    ? side === 'blue'
      ? round.blue
      : round.yellow
    : null;

  // Base inventory before this round's sale lands
  const prevInventory =
    snapshot.kind === 'intro'
      ? side === 'blue'
        ? plan.initialBlue
        : plan.initialYellow
      : snapshot.kind === 'round' && snapshot.roundIndex > 0
        ? side === 'blue'
          ? plan.rounds[snapshot.roundIndex - 1].blue.inventoryAfter
          : plan.rounds[snapshot.roundIndex - 1].yellow.inventoryAfter
        : snapshot.kind === 'round'
          ? side === 'blue'
            ? plan.initialBlue
            : plan.initialYellow
          : side === 'blue'
            ? snapshot.blueInventory
            : snapshot.yellowInventory;

  const selectedSet = new Set(roundRes?.selectedIds ?? []);

  // Subtle squash/bounce/shake transforms on the whole machine body
  let offsetX = 0;
  let offsetY = 0;
  let scaleX = 1;
  let scaleY = 1;

  if (snapshot.kind === 'intro') {
    const enterDelay = side === 'blue' ? 0.08 : 0.2;
    const et = clamp01((snapshot.time - enterDelay) / 0.75);
    const pop = easeOutBack(et, 1.3);
    offsetY = (1 - pop) * 90;
    scaleX = 0.88 + 0.12 * pop;
    scaleY = 0.88 + 0.12 * pop;
  } else if (round && roundRes) {
    if (subPhase === 'dispense' && !roundRes.success) {
      // Friendly playful "OPS!" horizontal wiggle
      const wiggleT = clamp01(subT / 0.55);
      offsetX = Math.sin(wiggleT * Math.PI * 5) * 11 * (1 - wiggleT);
    } else if (subPhase === 'dispense' && roundRes.success && subT > 0.65) {
      // Happy subtle jump when item lands!
      const jt = clamp01((subT - 0.65) / 0.3);
      const bump = Math.sin(jt * Math.PI);
      offsetY = -bump * 10;
      scaleX = 1 + bump * 0.015;
      scaleY = 1 - bump * 0.012;
    }
  } else if (isWinner) {
    // Joyful celebratory bounce rhythm
    const bounce = Math.abs(Math.sin((time - plan.victory.startTime) * 5.2));
    offsetY = -bounce * 18;
    scaleX = 1 + (1 - bounce) * 0.018;
    scaleY = 1 + bounce * 0.016;
  }

  // Smooth interpolated progress ratio across all stacked product layers
  const slotCount = prevInventory.length;
  const prevSold = prevInventory.reduce(
    (acc, i) => acc + (i.initialQuantity - i.quantity),
    0
  );
  const totalCount = prevInventory.reduce(
    (acc, i) => acc + i.initialQuantity,
    0
  );
  let displayRatio = totalCount > 0 ? prevSold / totalCount : 0;
  let displaySold = prevSold;
  let headerPulse = 0;

  if (snapshot.kind === 'round' && roundRes && roundRes.success) {
    if (subPhase === 'dispense' && subT >= 0.62) {
      const pt = easeOutCubic((subT - 0.62) / 0.28);
      const targetRatio = roundRes.progressAfter.ratio;
      displayRatio = displayRatio + (targetRatio - displayRatio) * pt;
      if (subT >= 0.68) displaySold = roundRes.progressAfter.sold;
      headerPulse = Math.sin(pt * Math.PI);
    } else if (subPhase === 'interval') {
      displayRatio = roundRes.progressAfter.ratio;
      displaySold = roundRes.progressAfter.sold;
    }
  } else if (isVictory) {
    const p = side === 'blue' ? plan.victory.blueProgress : plan.victory.yellowProgress;
    displayRatio = p.ratio;
    displaySold = p.sold;
    if (isWinner) {
      headerPulse = 0.5 * (0.5 + 0.5 * Math.sin(time * 7));
    }
  }

  // Draw progress header card directly above machine
  drawMachineProgressHeader(
    ctx,
    side,
    layout,
    displaySold,
    totalCount,
    displayRatio,
    headerPulse,
    isWinner
  );

  // Floor contact shadow (shrinks slightly when machine hops!)
  ctx.save();
  const shadowScale = 1 - Math.abs(offsetY) * 0.004;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.beginPath();
  ctx.ellipse(
    x + w / 2,
    y + h + 18,
    (w / 2 - 10) * shadowScale,
    24 * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Apply machine bounce/shake transform anchored at bottom center
  ctx.save();
  ctx.translate(x + w / 2 + offsetX, y + h + offsetY);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-(x + w / 2), -(y + h));

  // Rubber toy feet
  ctx.fillStyle = '#1E293B';
  rrect(ctx, x + 44, y + h - 10, 74, 26, 12);
  ctx.fill();
  rrect(ctx, x + w - 118, y + h - 10, 74, 26, 12);
  ctx.fill();

  // 2.5D side depth extrusion (outward facing away from center for symmetrical perspective!)
  const extrudeDx = side === 'blue' ? -18 : 18;
  rrect(ctx, x + extrudeDx, y + 12, w, h - 14, 48);
  ctx.fillStyle = pal.bodyDark;
  ctx.fill();

  // Main glossy rounded plastic cabinet
  const bodyGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  bodyGrad.addColorStop(0, pal.bodyTop);
  bodyGrad.addColorStop(0.5, pal.bodyMid);
  bodyGrad.addColorStop(1, pal.bodyDark);
  rrect(ctx, x, y, w, h, 46);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Thick glossy rim stroke
  ctx.lineWidth = 6;
  ctx.strokeStyle = isWinner ? '#FEF08A' : pal.rimLight;
  ctx.stroke();

  // Specular top-edge plastic sheen
  ctx.save();
  rrect(ctx, x + 28, y + 10, w - 56, 22, 11);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fill();
  ctx.restore();

  // === TOP ILLUMINATED MARQUEE HEADER ===
  const mqX = x + 30;
  const mqY = y + 26;
  const mqW = w - 60;
  const mqH = 62;
  rrect(ctx, mqX, mqY, mqW, mqH, 24);
  ctx.fillStyle = pal.marqueeBg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = isWinner ? '#FACC15' : pal.bezel;
  ctx.stroke();

  // Animated chaser marquee LED bulbs
  const ledCount = 12;
  const fastFlash =
    isWinner ||
    (roundRes?.success && (subPhase === 'dispense' || subPhase === 'interval'));
  for (let i = 0; i < ledCount; i++) {
    const lx = mqX + 26 + ((mqW - 52) * i) / (ledCount - 1);
    const lyTop = mqY + 9;
    const lyBot = mqY + mqH - 9;
    const on =
      Math.floor(time * (fastFlash ? 14 : 5) + i) % (fastFlash ? 2 : 3) === 0;
    const bulbColor = isWinner
      ? ['#FACC15', '#4ADE80', '#38BDF8', '#F472B6'][i % 4]
      : on
        ? '#FEF08A'
        : 'rgba(255,255,255,0.22)';
    ctx.fillStyle = bulbColor;
    ctx.beginPath();
    ctx.arc(lx, lyTop, on ? 4.2 : 3, 0, Math.PI * 2);
    ctx.arc(lx, lyBot, on ? 4.2 : 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isWinner ? `★ ${pal.name} ★` : pal.name,
    mqX + mqW / 2,
    mqY + mqH / 2 + 1
  );

  // === TRANSPARENT SHOWCASE WINDOW ===
  const { windowX, windowY, windowW, windowH } = layout;

  // Outer recessed metallic bevel
  rrect(ctx, windowX - 6, windowY - 6, windowW + 12, windowH + 12, 28);
  ctx.fillStyle = pal.bodyDark;
  ctx.fill();

  // Warm illuminated interior cabinet background
  const innerGrad = ctx.createLinearGradient(
    windowX,
    windowY,
    windowX,
    windowY + windowH
  );
  innerGrad.addColorStop(0, '#F0F9FF');
  innerGrad.addColorStop(0.55, '#E2E8F0');
  innerGrad.addColorStop(1, '#CBD5E1');
  rrect(ctx, windowX, windowY, windowW, windowH, 22);
  ctx.fillStyle = innerGrad;
  ctx.fill();

  // Soft overhead interior LED strip glow
  ctx.save();
  rrect(ctx, windowX, windowY, windowW, windowH, 22);
  ctx.clip();

  const topGlow = ctx.createLinearGradient(windowX, windowY, windowX, windowY + 80);
  topGlow.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  topGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(windowX, windowY, windowW, 80);

  // Subtle side depth shadow inside showcase
  const sideSh = ctx.createLinearGradient(windowX, 0, windowX + windowW, 0);
  sideSh.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
  sideSh.addColorStop(0.08, 'rgba(15, 23, 42, 0)');
  sideSh.addColorStop(0.92, 'rgba(15, 23, 42, 0)');
  sideSh.addColorStop(1, 'rgba(15, 23, 42, 0.14)');
  ctx.fillStyle = sideSh;
  ctx.fillRect(windowX, windowY, windowW, windowH);

  // Determine shelves count & draw horizontal shelves + coils + items
  const { rows } = getGridDimensions(slotCount);
  const availH = windowH - 32;
  const rowH = availH / rows;

  for (let r = 0; r < rows; r++) {
    const shelfY = windowY + 18 + r * rowH + rowH - 22;
    // Metallic shelf ledge
    const sg = ctx.createLinearGradient(0, shelfY, 0, shelfY + 14);
    sg.addColorStop(0, '#94A3B8');
    sg.addColorStop(0.4, '#E2E8F0');
    sg.addColorStop(1, '#475569');
    ctx.fillStyle = sg;
    ctx.fillRect(windowX + 6, shelfY, windowW - 12, 13);

    // Dark shelf underside shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(windowX + 6, shelfY + 13, windowW - 12, 8);
  }

  // Intro showcase twinkle wave
  const introSweepIdx =
    snapshot.kind === 'intro' ? snapshot.subPhaseT * (slotCount + 3) - 1 : -10;

  // Scanning beam index during `scan` subphase
  const scanOrderIdx =
    subPhase === 'scan'
      ? Math.floor(subT * slotCount * 1.4) % slotCount
      : -1;

  // Falling products to render AFTER shelves so they fall visibly in front of glass!
  const fallingDrawQueue: Array<{
    item: ProductItem;
    x: number;
    y: number;
    size: number;
    rot: number;
    sx: number;
    sy: number;
    alpha: number;
    sparkleT: number;
  }> = [];

  for (let idx = 0; idx < prevInventory.length; idx++) {
    const item = prevInventory[idx];
    const slot = getSlotRect(layout, idx, slotCount);
    const isSelected = selectedSet.has(item.id);

    // Collect every unit index selected from this slot (supports 1 or multiple layers in one round!)
    const selOrders: number[] = [];
    if (roundRes) {
      for (let k = 0; k < roundRes.selectedIds.length; k++) {
        if (roundRes.selectedIds[k] === item.id) selOrders.push(k);
      }
    }
    const selCount = roundRes ? roundRes.selectedIds.length : 0;

    // Spin & stacked-layer advance state
    let spinAngle = 0.4 + idx * 0.7;
    let coilActive = false;
    let visibleQty = item.quantity;
    let backAdvance = 0; // 0..1 smooth slide-forward of remaining back layers
    let shelfHighlight = false;
    let shelfPushScale = 1;
    let shelfBobY = 0;

    // If intro sweep passes this slot, give a cheerful bounce!
    if (snapshot.kind === 'intro') {
      const dist = Math.abs(idx - introSweepIdx);
      if (dist < 1.1) {
        const b = Math.cos((dist / 1.1) * (Math.PI / 2));
        shelfBobY = -b * 9;
        shelfPushScale = 1 + b * 0.12;
        shelfHighlight = true;
      }
    }

    // Victory cleared cleanup: ensure winner's showcase stays sparkling empty
    if (isVictory && isWinner && plan.victory.reason === 'sold_out') {
      visibleQty = 0;
    }

    if (round && roundRes && item.quantity > 0) {
      if (subPhase === 'scan') {
        if (idx === scanOrderIdx) {
          shelfHighlight = true;
        }
        if (isSelected && subT > 0.55) {
          shelfHighlight = true;
          shelfPushScale = 1 + Math.sin(((subT - 0.55) / 0.45) * Math.PI) * 0.1;
        }
      } else if (subPhase === 'dispense' && selOrders.length > 0 && roundRes.success) {
        const staggerSpan = selCount > 1 ? Math.min(0.42, 0.22 + selCount * 0.03) : 0;
        let droppedSoFar = 0;

        for (const selOrder of selOrders) {
          const startT = selCount > 1 ? (selOrder / (selCount - 1)) * staggerSpan : 0;
          const localT = clamp01((subT - startT) / (1 - staggerSpan));

          if (localT > 0 && localT < 0.34) {
            // Spiral spins & pushes current front layer forward!
            const p = localT / 0.34;
            spinAngle += p * Math.PI * 4;
            coilActive = true;
            shelfHighlight = true;
            shelfPushScale = Math.max(shelfPushScale, 1 + p * 0.16);
            shelfBobY = Math.sin(p * Math.PI * 3) * 2.5 + p * 5;
            backAdvance = Math.max(backAdvance, easeOutCubic(p) * 0.45);
          } else if (localT >= 0.34) {
            droppedSoFar++;
            spinAngle += Math.PI * 4 + (localT - 0.34) * 2;
            const dropT = clamp01((localT - 0.34) / 0.46);
            const settleT = clamp01((localT - 0.8) / 0.2);

            // Back layers finish smoothly gliding forward into the front slot!
            const slideT = easeOutCubic(clamp01((localT - 0.34) / 0.28));
            backAdvance = 1 - slideT; // eases back to 0 at new reduced quantity

            const traySpread = Math.min(
              76,
              (layout.trayW - 64) / Math.max(1, selCount)
            );
            const targetX =
              layout.trayX +
              layout.trayW / 2 +
              (selOrder - (selCount - 1) / 2) * traySpread;
            const targetY = layout.trayY + layout.trayH * 0.58;

            const startX = slot.cx;
            const startY = slot.shelfY - slot.productSize * 0.44;

            const fx = startX + (targetX - startX) * easeInOutCubic(dropT);
            const fy = startY + (targetY - startY) * easeOutBounce(dropT);

            const rot = Math.sin(dropT * Math.PI * 1.5) * 0.18 * (1 - settleT);
            const impact =
              dropT > 0.33 && dropT < 0.42
                ? Math.sin(((dropT - 0.33) / 0.09) * Math.PI) * 0.16
                : dropT > 0.68 && dropT < 0.78
                  ? Math.sin(((dropT - 0.68) / 0.1) * Math.PI) * 0.09
                  : 0;

            fallingDrawQueue.push({
              item,
              x: fx,
              y: fy,
              size:
                slot.productSize *
                (selCount > 4 ? 0.88 : 1.04 - settleT * 0.05),
              rot,
              sx: 1 + impact,
              sy: 1 - impact * 0.85,
              alpha: 1,
              sparkleT: dropT > 0.34 ? clamp01((dropT - 0.34) / 0.5) : -1,
            });
          }
        }

        visibleQty = Math.max(0, item.quantity - droppedSoFar);
      } else if (subPhase === 'interval' && selOrders.length > 0 && roundRes.success) {
        visibleQty = Math.max(0, item.quantity - selOrders.length);
        const traySpread = Math.min(76, (layout.trayW - 64) / Math.max(1, selCount));
        const fadeOut = subT > 0.65 ? 1 - (subT - 0.65) / 0.35 : 1;
        for (const selOrder of selOrders) {
          const targetX =
            layout.trayX +
            layout.trayW / 2 +
            (selOrder - (selCount - 1) / 2) * traySpread;
          const targetY = layout.trayY + layout.trayH * 0.58;
          fallingDrawQueue.push({
            item,
            x: targetX,
            y: targetY,
            size: slot.productSize * (selCount > 4 ? 0.84 : 0.96),
            rot: 0,
            sx: 1,
            sy: 1,
            alpha: fadeOut,
            sparkleT: -1,
          });
        }
      }
    }

    const itemOnShelf = visibleQty > 0;

    // Highlight halo box behind selected shelf slot
    if (shelfHighlight && itemOnShelf) {
      rrect(
        ctx,
        slot.cx - slot.cellW * 0.44,
        slot.topY + 4,
        slot.cellW * 0.88,
        slot.cellH - 26,
        14
      );
      ctx.fillStyle =
        isSelected && (subPhase === 'dispense' || (subPhase === 'scan' && subT > 0.55))
          ? 'rgba(74, 222, 128, 0.38)'
          : 'rgba(254, 240, 138, 0.42)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle =
        isSelected && (subPhase === 'dispense' || (subPhase === 'scan' && subT > 0.55))
          ? '#22C55E'
          : '#FACC15';
      ctx.stroke();
    }

    // Metallic spiral coil behind every slot
    drawSpiralCoil(
      ctx,
      slot.cx,
      slot.shelfY - 12,
      Math.min(20, slot.cellW * 0.19),
      spinAngle,
      coilActive
    );

    // 2.5D stacked product layers (drawn back-to-front for crisp vending depth!)
    if (itemOnShelf) {
      const depthDirX = side === 'blue' ? -1 : 1;
      const baseCenterY = slot.shelfY - slot.productSize * 0.44;
      const maxDrawLayers = Math.min(visibleQty, 5);

      for (let layer = maxDrawLayers - 1; layer >= 0; layer--) {
        const isFront = layer === 0;
        // Floating depth smoothly slides remaining stack forward along the spiral coil
        const effectiveDepth = isFront
          ? coilActive
            ? 0
            : backAdvance * 0.85
          : Math.max(0.15, layer + (coilActive ? -backAdvance : backAdvance * 0.85));

        const depthScale = Math.max(0.66, 1 - effectiveDepth * 0.075);
        const dx = depthDirX * effectiveDepth * 5.2;
        const dy = -effectiveDepth * 5.4 + (isFront ? shelfBobY : 0);
        const layerAlpha = Math.max(0.46, 1 - effectiveDepth * 0.14);

        ctx.save();
        ctx.globalAlpha = layerAlpha;
        ctx.translate(slot.cx + dx, baseCenterY + dy);
        ctx.scale(
          depthScale * (isFront ? shelfPushScale : 1),
          depthScale * (isFront ? shelfPushScale : 1)
        );
        drawProductArtwork(ctx, item, 0, 0, slot.productSize, {
          shadow: isFront,
          highlight: isFront && shelfHighlight,
        });

        // Soft interior cabinet depth shade on back layers so front product pops cleanly
        if (!isFront) {
          ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.28, effectiveDepth * 0.065)})`;
          ctx.beginPath();
          ctx.arc(0, 0, slot.productSize * 0.34, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else {
      // Soft empty slot sold badge
      ctx.save();
      rrect(ctx, slot.cx - 34, slot.shelfY - 46, 68, 28, 9);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.38)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#059669';
      ctx.font = '700 11px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VENDIDO ✓', slot.cx, slot.shelfY - 32);
      ctx.restore();
    }

    // Price tag plaque mounted on the metallic shelf front edge
    const tagW = Math.min(76, slot.cellW * 0.78);
    const tagH = 24;
    const tagX = slot.cx - tagW / 2;
    const tagY = slot.shelfY - 4;

    const tagSelected =
      isSelected &&
      roundRes?.success &&
      ((subPhase === 'scan' && subT > 0.55) || subPhase === 'dispense');

    rrect(ctx, tagX, tagY, tagW, tagH, 8);
    ctx.fillStyle = !itemOnShelf
      ? '#CBD5E1'
      : tagSelected
        ? '#16A34A'
        : '#0F172A';
    ctx.fill();
    ctx.lineWidth = tagSelected ? 2.5 : 1.8;
    ctx.strokeStyle = tagSelected ? '#FEF08A' : '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = !itemOnShelf ? '#64748B' : tagSelected ? '#FFFFFF' : '#FEF08A';
    ctx.font = '700 14.5px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`R$ ${item.price}`, slot.cx, tagY + tagH / 2 + 0.5);

    // Tiny slot code label top-left
    ctx.fillStyle = 'rgba(51, 65, 85, 0.55)';
    ctx.font = '700 10px Fredoka, sans-serif';
    ctx.fillText(item.slotCode, slot.cx - slot.cellW * 0.32, slot.topY + 13);

    // Crisp layer count badge top-right when stacked mode (>1 layer) is active
    if (item.initialQuantity > 1 && itemOnShelf) {
      const bx = slot.cx + slot.cellW * 0.31;
      const by = slot.topY + 13;
      const badgeW = 27;
      const badgeH = 18;
      rrect(ctx, bx - badgeW / 2, by - badgeH / 2, badgeW, badgeH, 6);
      ctx.fillStyle = tagSelected
        ? '#16A34A'
        : visibleQty === 1
          ? '#F97316'
          : side === 'blue'
            ? '#1D4ED8'
            : '#B45309';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 11px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`×${visibleQty}`, bx, by + 0.5);
    }
  }

  // Glossy diagonal transparent glass reflection over showcase
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(windowX - 20, windowY + 120);
  ctx.lineTo(windowX + 160, windowY - 20);
  ctx.lineTo(windowX + 235, windowY - 20);
  ctx.lineTo(windowX - 20, windowY + 215);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.moveTo(windowX + 255, windowY - 20);
  ctx.lineTo(windowX + 285, windowY - 20);
  ctx.lineTo(windowX - 20, windowY + 265);
  ctx.lineTo(windowX - 20, windowY + 235);
  ctx.closePath();
  ctx.fill();

  ctx.restore(); // end showcase clip

  // === LOWER PICKUP TRAY ===
  const { trayX, trayY, trayW, trayH } = layout;

  rrect(ctx, trayX - 8, trayY - 8, trayW + 16, trayH + 16, 24);
  ctx.fillStyle = pal.bodyDark;
  ctx.fill();

  // Dark recessed cavity inside tray
  const trayGrad = ctx.createLinearGradient(0, trayY, 0, trayY + trayH);
  trayGrad.addColorStop(0, '#0F172A');
  trayGrad.addColorStop(0.65, '#1E293B');
  trayGrad.addColorStop(1, '#334155');
  rrect(ctx, trayX, trayY, trayW, trayH, 18);
  ctx.fillStyle = trayGrad;
  ctx.fill();

  // Soft celebration glow inside tray when products land!
  const trayGlowing =
    roundRes?.success &&
    ((subPhase === 'dispense' && subT > 0.45) || subPhase === 'interval');
  if (trayGlowing) {
    const glowGrad = ctx.createRadialGradient(
      trayX + trayW / 2,
      trayY + trayH * 0.6,
      10,
      trayX + trayW / 2,
      trayY + trayH * 0.6,
      trayW * 0.48
    );
    glowGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    glowGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glowGrad;
    rrect(ctx, trayX, trayY, trayW, trayH, 18);
    ctx.fill();
  }

  // Push flap bar (swings up slightly while items arrive!)
  const flapOpen = trayGlowing ? 0.55 : 0;
  rrect(ctx, trayX + 12, trayY + 8, trayW - 24, 24 * (1 - flapOpen * 0.5), 8);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fill();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.font = '700 12px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!trayGlowing) {
    ctx.fillText('RETIRAR PRODUTO', trayX + trayW / 2, trayY + trayH / 2 + 6);
  }

  // Draw falling / landed bouncing products right across the chute into the tray!
  for (const fp of fallingDrawQueue) {
    ctx.save();
    ctx.globalAlpha = fp.alpha;
    ctx.translate(fp.x, fp.y);
    ctx.rotate(fp.rot);
    ctx.scale(fp.sx, fp.sy);
    drawProductArtwork(ctx, fp.item, 0, 0, fp.size, {
      shadow: false,
      highlight: true,
    });
    ctx.restore();

    // Sparkle burst when item hits the tray!
    if (fp.sparkleT >= 0 && fp.sparkleT < 1) {
      const r = 18 + fp.sparkleT * 44;
      const a = 1 - fp.sparkleT;
      ctx.save();
      ctx.globalAlpha = a;
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2 + 0.3;
        ctx.fillStyle = s % 2 === 0 ? '#FEF08A' : '#FFFFFF';
        drawStar(
          ctx,
          fp.x + Math.cos(ang) * r,
          fp.y + Math.sin(ang) * r * 0.65,
          4,
          9 * (1 - fp.sparkleT * 0.5),
          3
        );
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Subtle metallic lower tray lip over bottom edge of landed items
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  rrect(ctx, trayX + 4, trayY + trayH - 11, trayW - 8, 8, 4);
  ctx.fill();

  // === INNER SIDE CONTROL PANEL ===
  const { panelX, panelY, panelW, panelH } = layout;
  rrect(ctx, panelX, panelY, panelW, panelH, 24);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fill();
  rrect(ctx, panelX + 3, panelY + 3, panelW - 6, panelH - 6, 21);
  ctx.fillStyle = pal.bodyDark;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 1) Digital LCD Display Screen
  const lcdX = panelX + 12;
  const lcdY = panelY + 18;
  const lcdW = panelW - 24;
  const lcdH = 92;
  rrect(ctx, lcdX, lcdY, lcdW, lcdH, 14);
  const lcdStateColor = isWinner
    ? '#065F46'
    : roundRes && (subPhase === 'dispense' || subPhase === 'interval')
      ? roundRes.success
        ? '#065F46'
        : '#7F1D1D'
      : '#0F172A';
  ctx.fillStyle = lcdStateColor;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isWinner
    ? '#FACC15'
    : roundRes?.success && (subPhase === 'dispense' || subPhase === 'interval')
      ? '#4ADE80'
      : '#38BDF8';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (isWinner) {
    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 18px Fredoka, sans-serif';
    ctx.fillText('CAMPEÃ!', lcdX + lcdW / 2, lcdY + 33);
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.fillText('★ ★ ★', lcdX + lcdW / 2, lcdY + 62);
  } else if (isVictory) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 15px Fredoka, sans-serif';
    ctx.fillText('VENDIDOS', lcdX + lcdW / 2, lcdY + 30);
    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 24px Fredoka, sans-serif';
    ctx.fillText(`${displaySold}/${totalCount}`, lcdX + lcdW / 2, lcdY + 60);
  } else if (round && roundRes) {
    if (subPhase === 'draw' || subPhase === 'slide') {
      ctx.fillStyle = '#7DD3FC';
      ctx.font = '700 12px Fredoka, sans-serif';
      ctx.fillText('NOTA', lcdX + lcdW / 2, lcdY + 26);
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 30px Fredoka, sans-serif';
      ctx.fillText(`R$ ${round.noteValue}`, lcdX + lcdW / 2, lcdY + 58);
    } else if (subPhase === 'scan') {
      const dots = '.'.repeat(1 + (Math.floor(time * 7) % 3));
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 13px Fredoka, sans-serif';
      ctx.fillText(`SOMANDO${dots}`, lcdX + lcdW / 2, lcdY + 28);
      ctx.fillStyle = '#38BDF8';
      ctx.font = '700 26px Fredoka, sans-serif';
      ctx.fillText(`= R$ ${round.noteValue}`, lcdX + lcdW / 2, lcdY + 60);
    } else if (roundRes.success) {
      ctx.fillStyle = '#86EFAC';
      ctx.font = '700 12px Fredoka, sans-serif';
      ctx.fillText('EXATO! ✓', lcdX + lcdW / 2, lcdY + 22);
      const compactEq = roundRes.selectedProducts
        .map((p) => p.price)
        .join('+');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${compactEq.length > 7 ? 15 : 19}px Fredoka, sans-serif`;
      ctx.fillText(compactEq, lcdX + lcdW / 2, lcdY + 46);
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 18px Fredoka, sans-serif';
      ctx.fillText(`= R$ ${round.noteValue}`, lcdX + lcdW / 2, lcdY + 70);
    } else {
      ctx.fillStyle = '#FCA5A5';
      ctx.font = '700 22px Fredoka, sans-serif';
      ctx.fillText('OPS! ✗', lcdX + lcdW / 2, lcdY + 34);
      ctx.fillStyle = '#FECACA';
      ctx.font = '700 11.5px Fredoka, sans-serif';
      ctx.fillText('SEM COMBO', lcdX + lcdW / 2, lcdY + 62);
    }
  } else {
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '700 14px Fredoka, sans-serif';
    ctx.fillText('PRONTA!', lcdX + lcdW / 2, lcdY + 34);
    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 20px Fredoka, sans-serif';
    ctx.fillText(`${totalCount} ITENS`, lcdX + lcdW / 2, lcdY + 62);
  }

  // 2) Bill Acceptor Slot (glows green while receiving note, red when rejecting)
  const { acceptorX, acceptorY, acceptorW, acceptorH } = layout;
  rrect(ctx, acceptorX, acceptorY, acceptorW, acceptorH, 12);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.lineWidth = 3;
  const accepting = subPhase === 'slide' || subPhase === 'draw';
  const rejecting = subPhase === 'dispense' && roundRes && !roundRes.success;
  ctx.strokeStyle = rejecting
    ? '#EF4444'
    : accepting
      ? '#4ADE80'
      : '#64748B';
  ctx.stroke();

  // Dark mouth slit
  rrect(ctx, acceptorX + 10, acceptorY + 26, acceptorW - 20, 14, 5);
  ctx.fillStyle = '#020617';
  ctx.fill();

  // Blinking indicator chevrons above slit
  const ledPulse = 0.5 + 0.5 * Math.sin(time * 10);
  ctx.fillStyle = rejecting
    ? `rgba(248, 113, 113, ${0.5 + ledPulse * 0.5})`
    : accepting
      ? `rgba(74, 222, 128, ${0.5 + ledPulse * 0.5})`
      : 'rgba(148, 163, 184, 0.5)';
  ctx.font = '700 10.5px Fredoka, sans-serif';
  ctx.fillText(
    rejecting ? 'DEVOLVER ▲' : 'INSIRA R$ ▼',
    acceptorX + acceptorW / 2,
    acceptorY + 14
  );

  // 3) Colorful Tactile Kids Keypad Buttons
  const kpX = panelX + 14;
  const kpY = acceptorY + acceptorH + 26;
  const btnColors = [
    '#F43F5E',
    '#FACC15',
    '#38BDF8',
    '#22C55E',
    '#A855F7',
    '#FB923C',
    '#EC4899',
    '#14B8A6',
    '#60A5FA',
    '#F59E0B',
    '#10B981',
    '#E11D48',
  ];
  const btnCols = 3;
  const btnRows = 4;
  const btnGap = 7;
  const btnW = (panelW - 28 - btnGap * (btnCols - 1)) / btnCols;
  const btnH = 29;
  const activeBtnIdx =
    subPhase === 'scan' ? Math.floor(time * 11) % (btnCols * btnRows) : -1;

  for (let r = 0; r < btnRows; r++) {
    for (let c = 0; c < btnCols; c++) {
      const bi = r * btnCols + c;
      const bx = kpX + c * (btnW + btnGap);
      const by = kpY + r * (btnH + btnGap);
      const pressed = bi === activeBtnIdx;

      rrect(ctx, bx, by + (pressed ? 2 : 0), btnW, btnH - 2, 8);
      ctx.fillStyle = pressed ? '#FFFFFF' : btnColors[bi % btnColors.length];
      ctx.fill();
      if (!pressed) {
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        rrect(ctx, bx + 4, by + 3, btnW - 8, 6, 3);
        ctx.fill();
      }
      ctx.fillStyle = pressed ? '#0F172A' : '#FFFFFF';
      ctx.font = '700 12px Fredoka, sans-serif';
      ctx.fillText(
        bi < 9 ? `${bi + 1}` : bi === 9 ? '★' : bi === 10 ? '0' : '✓',
        bx + btnW / 2,
        by + btnH / 2 + (pressed ? 1 : 0)
      );
    }
  }

  // 4) Fun glowing OK lever / speaker grille at bottom of panel
  const spkY = kpY + btnRows * (btnH + btnGap) + 22;
  for (let i = 0; i < 4; i++) {
    rrect(ctx, panelX + 24, spkY + i * 11, panelW - 48, 5, 2.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.fill();
  }

  // Status indicator orb near bottom of panel
  const orbY = panelY + panelH - 36;
  ctx.beginPath();
  ctx.arc(panelX + panelW / 2, orbY, 18, 0, Math.PI * 2);
  ctx.fillStyle = isWinner
    ? '#FACC15'
    : roundRes && (subPhase === 'dispense' || subPhase === 'interval')
      ? roundRes.success
        ? '#22C55E'
        : '#EF4444'
      : '#38BDF8';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(panelX + panelW / 2 - 5, orbY - 5, 5, 0, Math.PI * 2);
  ctx.fill();

  // Bottom decorative star emblem under side panel
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  drawStar(ctx, panelX + panelW / 2, trayY + trayH / 2, 5, 34, 17);
  ctx.fill();

  // === "OPS! NÃO TEM COMBINAÇÃO!" Bouncy Comic Bubble ===
  if (
    round &&
    roundRes &&
    !roundRes.success &&
    (subPhase === 'dispense' || (subPhase === 'interval' && subT < 0.55))
  ) {
    const enterT = subPhase === 'dispense' ? easeOutBack(clamp01(subT / 0.28), 1.6) : 1;
    const exitA = subPhase === 'interval' ? 1 - clamp01(subT / 0.55) : 1;
    const bx = windowX + windowW / 2;
    const by = windowY + windowH * 0.48;

    ctx.save();
    ctx.globalAlpha = exitA;
    ctx.translate(bx, by);
    ctx.scale(enterT, enterT);
    ctx.rotate(side === 'blue' ? -0.04 : 0.04);

    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;

    rrect(ctx, -184, -64, 368, 128, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#F43F5E';
    ctx.stroke();

    ctx.fillStyle = '#E11D48';
    ctx.font = '700 34px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPS!', 0, -24);

    ctx.fillStyle = '#1E293B';
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.fillText('NÃO TEM COMBINAÇÃO!', 0, 14);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 15px Fredoka, sans-serif';
    ctx.fillText(`Sem soma exata para R$ ${round.noteValue}`, 0, 42);
    ctx.restore();
  }

  // === "VENDA REALIZADA!" Crisp equation ribbon on winning round ===
  if (
    round &&
    roundRes &&
    roundRes.success &&
    ((subPhase === 'dispense' && subT > 0.6) || subPhase === 'interval')
  ) {
    const enterT =
      subPhase === 'dispense'
        ? easeOutBack(clamp01((subT - 0.6) / 0.25), 1.4)
        : 1;
    const exitA = subPhase === 'interval' && subT > 0.7 ? 1 - (subT - 0.7) / 0.3 : 1;
    const bx = windowX + windowW / 2;
    const by = windowY + windowH - 36;

    ctx.save();
    ctx.globalAlpha = exitA;
    ctx.translate(bx, by);
    ctx.scale(enterT, enterT);

    rrect(ctx, -172, -26, 344, 52, 26);
    ctx.fillStyle = '#16A34A';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FEF08A';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${roundRes.equationText.length > 22 ? 17 : 20}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✓ ${roundRes.equationText}`, 0, 1);
    ctx.restore();
  }

  // === CHAMPION RIBBON SASH & GOLDEN CROWN ON WINNER ===
  if (isWinner) {
    const vt = clamp01((time - plan.victory.startTime) / 0.65);
    const pop = easeOutBack(vt, 1.5);

    // Floating golden crown above machine top
    ctx.save();
    ctx.translate(x + w / 2, y - 10 + Math.sin(time * 5) * 6);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-58, 22);
    ctx.lineTo(-68, -28);
    ctx.lineTo(-24, -4);
    ctx.lineTo(0, -44);
    ctx.lineTo(24, -4);
    ctx.lineTo(68, -28);
    ctx.lineTo(58, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const [gx, gy, gc] of [
      [-32, 4, '#EF4444'],
      [0, -4, '#38BDF8'],
      [32, 4, '#22C55E'],
    ] as [number, number, string][]) {
      ctx.fillStyle = gc;
      ctx.beginPath();
      ctx.arc(gx, gy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Angled champion banner sash across center of machine
    ctx.save();
    ctx.translate(x + w / 2, y + h * 0.44);
    ctx.rotate(side === 'blue' ? -0.14 : 0.14);
    ctx.scale(pop, pop);
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 20;

    const sg = ctx.createLinearGradient(-240, 0, 240, 0);
    sg.addColorStop(0, '#F59E0B');
    sg.addColorStop(0.5, '#FEF08A');
    sg.addColorStop(1, '#F59E0B');
    rrect(ctx, -238, -42, 476, 84, 22);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    ctx.font = '700 44px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      plan.victory.winner === 'tie' ? '★ EMPATE! ★' : '★ CAMPEÃ! ★',
      0,
      2
    );
    ctx.restore();
  }

  ctx.restore(); // end machine transform
}

/**
 * Draws the remaining deck stack pedestal in the bottom center arena.
 */
function drawNoteDeckPedestal(
  ctx: CanvasRenderingContext2D,
  remainingCount: number,
  totalDeck: number,
  nextPreviewValue: BanknoteValue | null
) {
  const cx = CENTER_X;
  const cy = 835;

  ctx.save();
  // Cute round studio pedestal disc
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 56, 132, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const pedGrad = ctx.createLinearGradient(cx - 120, cy + 20, cx + 120, cy + 56);
  pedGrad.addColorStop(0, '#FFFFFF');
  pedGrad.addColorStop(1, '#CBD5E1');
  rrect(ctx, cx - 118, cy + 22, 236, 36, 18);
  ctx.fillStyle = pedGrad;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Visual stacked cards representing remaining bills
  const layers = Math.min(6, Math.max(0, Math.ceil(remainingCount / 3)));
  for (let i = 0; i < layers; i++) {
    const ly = cy + 16 - i * 6;
    rrect(ctx, cx - 84, ly - 44, 168, 72, 12);
    ctx.fillStyle = i % 2 === 0 ? '#6366F1' : '#818CF8';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }

  if (remainingCount > 0) {
    const topY = cy + 16 - Math.max(0, layers - 1) * 6;
    const themeColor = nextPreviewValue
      ? BANKNOTE_THEMES[nextPreviewValue].bgStart
      : '#6366F1';
    rrect(ctx, cx - 84, topY - 44, 168, 72, 12);
    ctx.fillStyle = '#4F46E5';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    drawStar(ctx, cx, topY - 8, 5, 19, 9);
    ctx.fill();
    ctx.fillStyle = themeColor;
    ctx.beginPath();
    ctx.arc(cx, topY - 8, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1E293B';
  ctx.font = '700 17px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    remainingCount > 0
      ? `BARALHO: ${remainingCount} / ${totalDeck}`
      : 'BARALHO VAZIO',
    cx,
    cy + 40
  );
  ctx.restore();
}

/**
 * Draws the central arena: round indicator, glowing spotlight,
 * giant animated banknote with 3D flip & shine sweep, dual flying copies
 * sliding into the Blue and Yellow bill acceptors, and live combo readout.
 */
function drawCentralArena(
  ctx: CanvasRenderingContext2D,
  plan: MatchPlan,
  snapshot: ActiveTimelineSnapshot,
  time: number
) {
  const blueLayout = getMachineLayout('blue');
  const yellowLayout = getMachineLayout('yellow');

  // Top compact VS / Round header pill in center
  if (snapshot.kind === 'round' && snapshot.round) {
    const r = snapshot.round;
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    rrect(ctx, CENTER_X - 148, 86, 296, 62, 31);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 28px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`RODADA ${r.roundNumber}`, CENTER_X, 118);
    ctx.restore();

    // Draw deck stack at bottom center
    const nextRound = plan.rounds[snapshot.roundIndex + 1];
    drawNoteDeckPedestal(
      ctx,
      r.remainingNotesAfter,
      plan.config.noteCount,
      nextRound?.noteValue ?? null
    );

    drawActiveRoundBanknotes(ctx, r, snapshot, blueLayout, yellowLayout, time);
  } else if (snapshot.kind === 'intro') {
    drawNoteDeckPedestal(
      ctx,
      plan.config.noteCount,
      plan.config.noteCount,
      plan.rounds[0]?.noteValue ?? null
    );
  }
}

function drawActiveRoundBanknotes(
  ctx: CanvasRenderingContext2D,
  round: RoundPlan,
  snapshot: ActiveTimelineSnapshot,
  blueLayout: ReturnType<typeof getMachineLayout>,
  yellowLayout: ReturnType<typeof getMachineLayout>,
  time: number
) {
  const sub = snapshot.subPhase!;
  const t = snapshot.subPhaseT;
  const noteY = 470;
  const noteW = 415;
  const noteH = 224;
  const theme = BANKNOTE_THEMES[round.noteValue];

  // Glowing rotating sunburst halo behind central banknote
  const haloAlpha =
    sub === 'draw'
      ? easeOutCubic(t) * 0.9
      : sub === 'slide'
        ? 0.65
        : sub === 'scan' || sub === 'dispense'
          ? 0.45
          : 0.45 * (1 - t);

  if (haloAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = haloAlpha;
    ctx.translate(CENTER_X, noteY);

    const rg = ctx.createRadialGradient(0, 0, 20, 0, 0, 240);
    rg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    rg.addColorStop(0.45, `${theme.accent}66`);
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 240, 0, Math.PI * 2);
    ctx.fill();

    // Slowly rotating rays
    ctx.rotate(time * 0.45);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -210);
      ctx.lineTo(22, -210);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Label above central banknote
  if (sub === 'draw' || sub === 'slide' || sub === 'scan' || sub === 'dispense') {
    const labelA = sub === 'draw' ? easeOutCubic(t * 1.4) : 1;
    ctx.save();
    ctx.globalAlpha = labelA;
    rrect(ctx, CENTER_X - 134, 294, 268, 44, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = theme.bgStart;
    ctx.stroke();

    ctx.fillStyle = theme.textDark;
    ctx.font = '700 20px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NOTA SORTEADA', CENTER_X, 317);
    ctx.restore();
  }

  if (sub === 'draw') {
    // Rise from deck with dramatic 3D flip!
    const rise = easeOutBack(clamp01(t / 0.65), 1.35);
    const cy = 800 + (noteY - 800) * rise + Math.sin(time * 4) * 5;
    const flipPhase = clamp01(t / 0.58);
    // Flip from -1 (card back) through 0 to +1 (front face)
    const sx = Math.cos((1 - flipPhase) * Math.PI);
    const scale = 0.48 + 0.52 * easeOutCubic(clamp01(t / 0.55));
    const shine = t > 0.55 ? (t - 0.55) / 0.42 : -1;

    drawPlayBanknote(ctx, {
      cx: CENTER_X,
      cy,
      width: noteW * scale,
      height: noteH * scale,
      value: round.noteValue,
      serial: round.noteSerial,
      rotation: Math.sin(t * Math.PI) * 0.08,
      scaleX: sx,
      scaleY: 1,
      shineT: shine,
      glow: 0.85,
    });
  } else if (sub === 'slide') {
    // Keep slightly smaller ghost reference bill glowing in center so kids ALWAYS remember the value!
    const refScale = 1 - 0.18 * easeInOutCubic(t);
    drawPlayBanknote(ctx, {
      cx: CENTER_X,
      cy: noteY - 12 * easeInOutCubic(t),
      width: noteW * refScale,
      height: noteH * refScale,
      value: round.noteValue,
      serial: round.noteSerial,
      alpha: 0.94,
      glow: 0.55,
    });

    // Dual flying banknote copies sliding smoothly INTO both machines' bill acceptors!
    const flyT = easeInOutCubic(clamp01(t / 0.72));
    const insertT = clamp01((t - 0.72) / 0.28); // clipped as it slips into the slit!

    for (const side of ['blue', 'yellow'] as MachineSide[]) {
      const target = side === 'blue' ? blueLayout : yellowLayout;
      const fx = CENTER_X + (target.acceptorCenterX - CENTER_X) * flyT;
      const arcY = -Math.sin(flyT * Math.PI) * 75;
      const fy = noteY + (target.acceptorCenterY + 20 - noteY) * flyT + arcY;
      const fw = noteW * (0.65 - flyT * 0.41);
      const fh = noteH * (0.65 - flyT * 0.41);

      ctx.save();
      if (insertT > 0) {
        // Clip above the mouth slit so the bill genuinely disappears INSIDE the slot!
        ctx.beginPath();
        ctx.rect(
          target.acceptorX - 40,
          target.acceptorY + 26,
          target.acceptorW + 80,
          200
        );
        ctx.clip();
      }
      drawPlayBanknote(ctx, {
        cx: fx,
        cy: fy - insertT * (fh * 0.95),
        width: fw,
        height: fh,
        value: round.noteValue,
        serial: round.noteSerial,
        rotation:
          (side === 'blue' ? -1 : 1) *
          (Math.sin(flyT * Math.PI) * 0.22 + (1 - insertT) * 0),
        alpha: 1 - insertT * 0.25,
        glow: 0.4,
      });
      ctx.restore();
    }
  } else {
    // scan / dispense / interval: Keep crisp reference banknote in center!
    const exitAlpha = sub === 'interval' ? 1 - easeInOutCubic(clamp01((t - 0.35) / 0.65)) : 1;
    const bob = Math.sin(time * 3.5) * 6;
    drawPlayBanknote(ctx, {
      cx: CENTER_X,
      cy: noteY - 12 + bob,
      width: noteW * 0.82,
      height: noteH * 0.82,
      value: round.noteValue,
      serial: round.noteSerial,
      alpha: exitAlpha,
      glow: 0.45 * exitAlpha,
      shineT: sub === 'dispense' && t < 0.4 ? t / 0.4 : -1,
    });

    // If a machine REJECTED the bill (no exact combo), gently slide bill back out and fade!
    if (sub === 'dispense' && t > 0.28 && t < 0.92) {
      const rejT = clamp01((t - 0.28) / 0.64);
      for (const side of ['blue', 'yellow'] as MachineSide[]) {
        const res = side === 'blue' ? round.blue : round.yellow;
        if (res.success) continue;
        const target = side === 'blue' ? blueLayout : yellowLayout;
        const outY = target.acceptorY + 28 + rejT * 62;
        ctx.save();
        ctx.beginPath();
        ctx.rect(
          target.acceptorX - 40,
          target.acceptorY + 26,
          target.acceptorW + 80,
          140
        );
        ctx.clip();
        drawPlayBanknote(ctx, {
          cx: target.acceptorCenterX,
          cy: outY,
          width: 96,
          height: 52,
          value: round.noteValue,
          serial: round.noteSerial,
          rotation: Math.sin(rejT * Math.PI * 3) * 0.1,
          alpha: 1 - clamp01((rejT - 0.45) / 0.55),
        });
        ctx.restore();
      }
    }

    // Compact live equation status card under the central bill during dispense & interval
    if (sub === 'dispense' || sub === 'interval') {
      const cardA =
        sub === 'dispense'
          ? easeOutCubic(clamp01(t / 0.25))
          : 1 - clamp01((t - 0.55) / 0.45);
      drawCenterComparisonCard(ctx, round, cardA);
    }
  }
}

function drawCenterComparisonCard(
  ctx: CanvasRenderingContext2D,
  round: RoundPlan,
  alpha: number
) {
  if (alpha <= 0.02) return;
  const cw = 390;
  const ch = 104;
  const cx = CENTER_X - cw / 2;
  const cy = 594;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  rrect(ctx, cx, cy, cw, ch, 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  const rows: Array<{ label: string; color: string; res: MachineRoundResult; y: number }> = [
    { label: 'AZUL', color: '#2563EB', res: round.blue, y: cy + 31 },
    { label: 'AMARELA', color: '#D97706', res: round.yellow, y: cy + 73 },
  ];

  for (const row of rows) {
    rrect(ctx, cx + 14, row.y - 15, 96, 30, 10);
    ctx.fillStyle = row.color;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 13.5px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.label, cx + 62, row.y + 0.5);

    ctx.textAlign = 'left';
    ctx.fillStyle = row.res.success ? '#15803D' : '#E11D48';
    ctx.font = '700 15.5px Fredoka, sans-serif';
    const txt = row.res.success
      ? `✓ ${row.res.equationText}`
      : '✗ Sem combinação';
    ctx.fillText(txt, cx + 122, row.y + 0.5, cw - 136);
  }

  ctx.restore();
}

/**
 * Draws the animated glossy title overlay during the Intro sequence.
 */
function drawIntroOverlay(
  ctx: CanvasRenderingContext2D,
  plan: MatchPlan,
  snapshot: ActiveTimelineSnapshot
) {
  const t = snapshot.subPhaseT;
  const enter = easeOutBack(clamp01(t / 0.28), 1.4);
  const exit = t > 0.78 ? 1 - easeInOutCubic((t - 0.78) / 0.22) : 1;
  const scale = enter * (0.9 + 0.1 * exit);

  ctx.save();
  ctx.globalAlpha = clamp01(exit);
  ctx.translate(CENTER_X, 455);
  ctx.scale(scale, scale);

  // Soft radial light behind title
  const rg = ctx.createRadialGradient(0, 0, 40, 0, 0, 480);
  rg.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
  rg.addColorStop(0.6, 'rgba(254, 240, 138, 0.28)');
  rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(0, 0, 480, 0, Math.PI * 2);
  ctx.fill();

  // Giant rounded badge card
  ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;

  const cardGrad = ctx.createLinearGradient(-460, -140, 460, 140);
  cardGrad.addColorStop(0, '#1D4ED8');
  cardGrad.addColorStop(0.5, '#7C3AED');
  cardGrad.addColorStop(1, '#EA580C');
  rrect(ctx, -470, -142, 940, 284, 48);
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.lineWidth = 10;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // Inner yellow dashed trim
  rrect(ctx, -450, -122, 900, 244, 36);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FEF08A';
  ctx.stroke();

  // Studio kicker ribbon
  rrect(ctx, -205, -168, 410, 46, 23);
  ctx.fillStyle = '#FACC15';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.fillStyle = '#78350F';
  ctx.font = '700 18px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ INCRÍVELMENTE ANIMATION STUDIO ★', 0, -144);

  // Main headline
  ctx.font = '700 66px Fredoka, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#0F172A';
  ctx.strokeText('BATALHA DAS', 0, -40);
  ctx.fillStyle = '#FEF08A';
  ctx.fillText('BATALHA DAS', 0, -40);

  ctx.font = '700 58px Fredoka, sans-serif';
  ctx.strokeText('MÁQUINAS AUTOMÁTICAS!', 0, 38);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('MÁQUINAS AUTOMÁTICAS!', 0, 38);

  // Friendly kids rule subtext
  ctx.fillStyle = '#E0F2FE';
  ctx.font = '600 21px Fredoka, sans-serif';
  const layers = Math.max(1, plan.config.unitsPerSlot ?? 1);
  const totalPerMachine = plan.config.productCount * layers;
  const stockSummary =
    layers > 1
      ? `${plan.config.productCount} ESPAÇOS × ${layers} CAMADAS (${totalPerMachine} ITENS)`
      : `${plan.config.productCount} PRODUTOS`;
  ctx.fillText(
    `AZUL vs AMARELA  •  ${stockSummary}  •  VALOR EXATO!`,
    0,
    98
  );

  ctx.restore();
}

/**
 * Draws celebratory volumetric beams, stylized fireworks, fluttering 3D confetti,
 * and the crisp final victory banner. Never auto-restarts!
 */
function drawVictoryCelebration(
  ctx: CanvasRenderingContext2D,
  plan: MatchPlan,
  time: number
) {
  const v = plan.victory;
  const elapsed = Math.max(0, time - v.startTime);

  // 1) Golden volumetric spotlight over winning machine(s)
  const beamTargets =
    v.winner === 'blue'
      ? [BLUE_X + MACHINE_W / 2]
      : v.winner === 'yellow'
        ? [YELLOW_X + MACHINE_W / 2]
        : [BLUE_X + MACHINE_W / 2, YELLOW_X + MACHINE_W / 2];

  for (const bx of beamTargets) {
    ctx.save();
    const bg = ctx.createLinearGradient(bx, 0, bx, STAGE_HEIGHT);
    bg.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
    bg.addColorStop(0.65, 'rgba(254, 240, 138, 0.14)');
    bg.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(bx - 120, 0);
    ctx.lineTo(bx + 120, 0);
    ctx.lineTo(bx + 410, STAGE_HEIGHT);
    ctx.lineTo(bx - 410, STAGE_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2) Stylized bursting kids fireworks (loop smoothly during celebration)
  const bursts = [
    { x: 320, y: 210, period: 1.8, offset: 0.05, color: '#38BDF8' },
    { x: 1600, y: 210, period: 1.9, offset: 0.45, color: '#FACC15' },
    { x: 960, y: 250, period: 1.65, offset: 0.22, color: '#F472B6' },
    { x: 740, y: 170, period: 2.1, offset: 0.85, color: '#4ADE80' },
    { x: 1180, y: 175, period: 2.0, offset: 1.15, color: '#FB923C' },
  ];
  for (const b of bursts) {
    const bt = ((elapsed + b.offset) % b.period) / b.period;
    if (bt > 0.72) continue;
    const prog = bt / 0.72;
    const rad = easeOutCubic(prog) * 145;
    const alpha = 1 - Math.pow(prog, 1.7);
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const x1 = b.x + Math.cos(a) * rad * 0.55;
      const y1 = b.y + Math.sin(a) * rad * 0.55 + prog * prog * 28;
      const x2 = b.x + Math.cos(a) * rad;
      const y2 = b.y + Math.sin(a) * rad + prog * prog * 36;
      ctx.strokeStyle = k % 2 === 0 ? b.color : '#FEF08A';
      ctx.lineWidth = 6 * (1 - prog * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x2, y2, 4.5 * (1 - prog * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3) 3D fluttering confetti rain
  const confetti = getConfettiPool();
  for (const c of confetti) {
    const ct = elapsed - c.delay * 0.45;
    if (ct < 0) continue;
    const loopH = STAGE_HEIGHT + 160;
    const y = ((ct * c.vy) % loopH) - 80;
    const x =
      (c.x0 +
        c.vx * ct +
        Math.sin(ct * c.flutterFreq + c.rot0) * c.flutterAmp +
        STAGE_WIDTH) %
      STAGE_WIDTH;
    const tilt = Math.cos(ct * c.flutterFreq * 1.4 + c.rot0);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(c.rot0 + ct * c.vrot);
    ctx.scale(1, Math.max(0.22, Math.abs(tilt)));
    ctx.fillStyle = c.color;
    rrect(
      ctx,
      -c.size / 2,
      (-c.size * c.aspect) / 2,
      c.size,
      c.size * c.aspect,
      2
    );
    ctx.fill();
    ctx.restore();
  }

  // 4) Central crisp Victory Result Card (never obscures the losing machine's remaining stock!)
  const pop = easeOutBack(clamp01(elapsed / 0.55), 1.4);
  ctx.save();
  ctx.translate(CENTER_X, 505);
  ctx.scale(pop, pop);

  ctx.shadowColor = 'rgba(15, 23, 42, 0.36)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;

  const grad = ctx.createLinearGradient(-240, -170, 240, 170);
  if (v.winner === 'blue') {
    grad.addColorStop(0, '#0284C7');
    grad.addColorStop(1, '#1E3A8A');
  } else if (v.winner === 'yellow') {
    grad.addColorStop(0, '#F59E0B');
    grad.addColorStop(1, '#B45309');
  } else {
    grad.addColorStop(0, '#7C3AED');
    grad.addColorStop(1, '#EC4899');
  }

  rrect(ctx, -238, -195, 476, 390, 40);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.lineWidth = 8;
  ctx.strokeStyle = '#FEF08A';
  ctx.stroke();

  // Giant golden trophy icon
  ctx.save();
  ctx.translate(0, -106 + Math.sin(time * 5) * 4);
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-42, -38);
  ctx.lineTo(42, -38);
  ctx.quadraticCurveTo(36, 16, 0, 18);
  ctx.quadraticCurveTo(-36, 16, -42, -38);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-10, 16, 20, 22);
  rrect(ctx, -30, 34, 60, 14, 6);
  ctx.fill();
  drawStar(ctx, 0, -12, 5, 14, 7);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#FEF08A';
  ctx.font = '700 32px Fredoka, sans-serif';
  ctx.fillText(v.winner === 'tie' ? 'EMPATE!' : 'PARABÉNS!', 0, -28);

  // Wrapped headline lines inside central card
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px Fredoka, sans-serif';
  if (v.outcome === 'blue_cleared') {
    ctx.fillText('MÁQUINA AZUL', 0, 16);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('VENDEU TUDO!', 0, 52);
  } else if (v.outcome === 'yellow_cleared') {
    ctx.fillText('MÁQUINA AMARELA', 0, 16);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('VENDEU TUDO!', 0, 52);
  } else if (v.outcome === 'tie_cleared') {
    ctx.fillText('AS DUAS MÁQUINAS', 0, 16);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('VENDERAM TUDO!', 0, 52);
  } else if (v.winner === 'blue') {
    ctx.fillText('MÁQUINA AZUL', 0, 16);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('VENCEU!', 0, 52);
  } else if (v.winner === 'yellow') {
    ctx.fillText('MÁQUINA AMARELA', 0, 16);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('VENCEU!', 0, 52);
  } else {
    ctx.fillText('BATALHA', 0, 16);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('EQUILIBRADA!', 0, 52);
  }

  // Clean final score comparison box
  rrect(ctx, -196, 86, 392, 76, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();

  ctx.fillStyle = '#2563EB';
  ctx.font = '700 18px Fredoka, sans-serif';
  ctx.fillText('AZUL', -96, 110);
  ctx.font = '700 30px Fredoka, sans-serif';
  ctx.fillText(
    `${v.blueProgress.sold}/${v.blueProgress.total}`,
    -96,
    139
  );

  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(-1.5, 100, 3, 48);

  ctx.fillStyle = '#D97706';
  ctx.font = '700 18px Fredoka, sans-serif';
  ctx.fillText('AMARELA', 96, 110);
  ctx.font = '700 30px Fredoka, sans-serif';
  ctx.fillText(
    `${v.yellowProgress.sold}/${v.yellowProgress.total}`,
    96,
    139
  );

  ctx.restore();

  // Top giant celebratory ribbon matching the exact requested phrase!
  ctx.save();
  ctx.translate(CENTER_X, 42);
  ctx.scale(pop, pop);
  rrect(ctx, -430, -26, 860, 52, 26);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FACC15';
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.font = '700 24px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★  ${v.headline}  ★`, 0, 1);
  ctx.restore();
}

/**
 * Subtle studio logo bug in the upper corner (clean YouTube Kids channel branding)
 * and optional bottom narration caption strip.
 */
function drawChannelOverlay(
  ctx: CanvasRenderingContext2D,
  plan: MatchPlan,
  snapshot: ActiveTimelineSnapshot
) {
  // Subtle rounded channel title badge top center during rounds
  if (snapshot.kind === 'round') {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    rrect(ctx, CENTER_X - 185, 22, 370, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 15px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BATALHA DAS MÁQUINAS AUTOMÁTICAS!', CENTER_X, 40.5);
    ctx.restore();
  }

  // Kids-friendly narration caption strip along the bottom edge
  if (plan.config.subtitlesEnabled && snapshot.subtitle) {
    ctx.save();
    ctx.font = '700 23px Fredoka, sans-serif';
    const textW = Math.min(1380, ctx.measureText(snapshot.subtitle).width);
    const pillW = Math.max(420, textW + 64);
    const pillH = 44;
    const px = CENTER_X - pillW / 2;
    const py = STAGE_HEIGHT - 56;

    rrect(ctx, px, py, pillW, pillH, 22);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(snapshot.subtitle, CENTER_X, py + pillH / 2 + 1, pillW - 44);
    ctx.restore();
  }
}

/**
 * Master deterministic frame renderer: renders the exact 1920x1080 16:9 YouTube Kids frame
 * at `timeSec` for live playback, scrubbing, or offline 30/60 FPS MP4 export.
 */
export function renderMatchFrame(
  ctx: CanvasRenderingContext2D,
  plan: MatchPlan,
  timeSec: number,
  assets?: SceneAssets
) {
  ctx.save();
  ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  const snapshot = getTimelineSnapshot(plan, timeSec);

  // 1) Candy-shop studio backdrop + twinkling lights
  drawBackdrop(ctx, snapshot.time, assets);

  // 2) Both symmetrical 2.5D glossy toy vending machines
  drawVendingMachine(ctx, 'blue', plan, snapshot, snapshot.time);
  drawVendingMachine(ctx, 'yellow', plan, snapshot, snapshot.time);

  // 3) Central banknote presentation arena & flying bills
  drawCentralArena(ctx, plan, snapshot, snapshot.time);

  // 4) Intro glossy title banner
  if (snapshot.kind === 'intro') {
    drawIntroOverlay(ctx, plan, snapshot);
  }

  // 5) Victory celebration (spotlights, fireworks, confetti, trophy card)
  if (snapshot.kind === 'victory') {
    drawVictoryCelebration(ctx, plan, snapshot.time);
  }

  // 6) Channel header & optional kids narration captions
  drawChannelOverlay(ctx, plan, snapshot);

  ctx.restore();
}
