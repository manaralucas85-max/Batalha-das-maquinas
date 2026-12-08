import { ProductItem } from './types';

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

function drawGloss(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 6
) {
  ctx.save();
  rrect(ctx, x, y, w, h, r);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fill();
  ctx.restore();
}

function drawCuteEyes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spread: number,
  size: number
) {
  ctx.save();
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(cx - spread, cy, size, 0, Math.PI * 2);
  ctx.arc(cx + spread, cy, size, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx - spread - size * 0.25, cy - size * 0.28, size * 0.36, 0, Math.PI * 2);
  ctx.arc(cx + spread - size * 0.25, cy - size * 0.28, size * 0.36, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = Math.max(1.5, size * 0.55);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + size * 0.4, spread * 0.45, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a vibrant, glossy 2.5D toy-styled product illustration centered at (cx, cy)
 * fitting comfortably inside a box of `size x size`.
 */
export function drawProductArtwork(
  ctx: CanvasRenderingContext2D,
  item: Pick<
    ProductItem,
    'artwork' | 'primaryColor' | 'secondaryColor' | 'accentColor' | 'shortName'
  >,
  cx: number,
  cy: number,
  size: number,
  options?: { shadow?: boolean; highlight?: boolean }
) {
  const s = size / 100; // normalize art to 100x100 coordinate box (-50..+50)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  if (options?.shadow !== false) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.20)';
    ctx.beginPath();
    ctx.ellipse(0, 42, 30, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (options?.highlight) {
    ctx.shadowColor = 'rgba(254, 240, 138, 0.95)';
    ctx.shadowBlur = 18;
  }

  const p = item.primaryColor;
  const sec = item.secondaryColor;
  const acc = item.accentColor;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (item.artwork) {
    case 'pirulito': {
      // Stick
      rrect(ctx, -4.5, 4, 9, 40, 4);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Candy circle
      ctx.beginPath();
      ctx.arc(0, -14, 28, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-10, -24, 4, 0, -14, 30);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.25, p);
      grad.addColorStop(1, p);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Swirl stripes
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -14, 25, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = sec;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5.2; a += 0.22) {
        const r = a * 1.65;
        const x = Math.cos(a) * r;
        const y = -14 + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.5; a += 0.22) {
        const r = a * 1.65 + 4;
        const x = Math.cos(a + 2.2) * r;
        const y = -14 + Math.sin(a + 2.2) * r;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Glossy highlight arc
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-10, -25, 10, 5.5, -0.55, 0, Math.PI * 2);
      ctx.fill();

      // Cute bow on stick
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.moveTo(0, 15);
      ctx.lineTo(-11, 9);
      ctx.lineTo(-11, 21);
      ctx.closePath();
      ctx.moveTo(0, 15);
      ctx.lineTo(11, 9);
      ctx.lineTo(11, 21);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 15, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      break;
    }

    case 'chocolate': {
      // Exposed cocoa bar top
      rrect(ctx, -24, -40, 48, 36, 6);
      ctx.fillStyle = sec;
      ctx.fill();
      ctx.strokeStyle = '#3B1A08';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Cocoa squares
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const sx = -20 + col * 14;
          const sy = -36 + row * 14;
          rrect(ctx, sx, sy, 12, 11, 2.5);
          ctx.fillStyle = '#8B4513';
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(sx + 1.5, sy + 1.5, 9, 2.5);
        }
      }

      // Foil trim
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(-10, -18);
      ctx.lineTo(10, -10);
      ctx.lineTo(26, -15);
      ctx.lineTo(26, -4);
      ctx.lineTo(-26, -4);
      ctx.closePath();
      ctx.fill();

      // Colorful wrapper body
      rrect(ctx, -26, -10, 52, 50, 7);
      const g = ctx.createLinearGradient(-26, -10, 26, 40);
      g.addColorStop(0, p);
      g.addColorStop(1, '#4C1D95');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Gold diagonal band
      ctx.fillStyle = acc;
      ctx.fillRect(-24, 9, 48, 13);
      ctx.fillStyle = '#3B1A08';
      ctx.font = '700 9.5px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CHOCO', 0, 16);

      drawGloss(ctx, -21, -5, 7, 38, 3);
      break;
    }

    case 'suco': {
      // Bent straw
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(10, -24);
      ctx.lineTo(10, -40);
      ctx.lineTo(23, -44);
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Box side 3D edge
      rrect(ctx, 14, -22, 13, 62, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fill();

      // Main juice carton
      rrect(ctx, -25, -24, 48, 64, 8);
      const g = ctx.createLinearGradient(-25, -24, 23, 40);
      g.addColorStop(0, p);
      g.addColorStop(1, sec);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // White splash label
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      rrect(ctx, -20, -10, 38, 34, 8);
      ctx.fill();

      // Fruit circle inside
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.arc(-1, 7, 12, 0, Math.PI * 2);
      ctx.fill();
      // Leaf
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.ellipse(5, -5, 6, 3.2, -0.5, 0, Math.PI * 2);
      ctx.fill();

      drawCuteEyes(ctx, -1, 7, 4, 1.8);
      drawGloss(ctx, -21, -20, 6, 52, 3);
      break;
    }

    case 'biscoito': {
      // Peeking cookie behind pack
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.arc(0, -24, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Choco chips
      ctx.fillStyle = '#451A03';
      for (const [x, y] of [
        [-8, -28],
        [6, -30],
        [0, -20],
        [-11, -18],
        [10, -20],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crinkled cookie wrapper
      rrect(ctx, -28, -16, 56, 54, 10);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Inner badge
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.ellipse(0, 12, 22, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mini cookie icon on badge
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.arc(0, 12, 10, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEyes(ctx, 0, 11, 3.5, 1.5);
      drawGloss(ctx, -23, -11, 7, 42, 3);
      break;
    }

    case 'refrigerante': {
      // Metallic top rim
      ctx.fillStyle = '#E2E8F0';
      rrect(ctx, -21, -36, 42, 10, 5);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Pull tab
      ctx.fillStyle = '#CBD5E1';
      rrect(ctx, -7, -41, 14, 6, 3);
      ctx.fill();

      // Can body
      rrect(ctx, -23, -29, 46, 68, 11);
      const g = ctx.createLinearGradient(-23, 0, 23, 0);
      g.addColorStop(0, p);
      g.addColorStop(0.35, '#FF7A7A');
      g.addColorStop(0.55, p);
      g.addColorStop(1, '#991B1B');
      ctx.fillStyle = item.primaryColor === '#0EA5E9' ? '#0EA5E9' : g;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Dynamic ribbon wave
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.moveTo(-22, 2);
      ctx.quadraticCurveTo(-5, -14, 22, -2);
      ctx.lineTo(22, 14);
      ctx.quadraticCurveTo(-5, 2, -22, 18);
      ctx.closePath();
      ctx.fill();

      // Fizzy bubbles
      ctx.fillStyle = acc;
      for (const [bx, by, br] of [
        [-11, -16, 3.5],
        [9, -19, 2.5],
        [13, 25, 3],
        [-12, 27, 2.5],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = p;
      ctx.font = '700 11px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('POP!', 0, 6);

      drawGloss(ctx, -18, -24, 6.5, 55, 3);
      break;
    }

    case 'sorvete': {
      // Waffle cone
      ctx.beginPath();
      ctx.moveTo(-21, -2);
      ctx.lineTo(21, -2);
      ctx.lineTo(0, 42);
      ctx.closePath();
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Waffle cross lines
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-13, 6);
      ctx.lineTo(8, 22);
      ctx.moveTo(-6, 18);
      ctx.lineTo(4, 30);
      ctx.moveTo(13, 6);
      ctx.lineTo(-8, 22);
      ctx.stroke();

      // Bottom left & right scoops
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.arc(-11, -10, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.arc(11, -10, 16, 0, Math.PI * 2);
      ctx.fill();

      // Top scoop
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.arc(0, -23, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Cherry on top
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -40, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-2, -42, 2, 0, Math.PI * 2);
      ctx.fill();

      drawCuteEyes(ctx, 0, -23, 5, 2);
      break;
    }

    case 'bolinho': {
      // Cupcake liner
      ctx.beginPath();
      ctx.moveTo(-24, 2);
      ctx.lineTo(24, 2);
      ctx.lineTo(18, 38);
      ctx.lineTo(-18, 38);
      ctx.closePath();
      ctx.fillStyle = sec;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Liner pleats
      ctx.strokeStyle = 'rgba(180,83,9,0.35)';
      ctx.lineWidth = 2.2;
      for (const lx of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(lx * 1.15, 4);
        ctx.lineTo(lx * 0.85, 36);
        ctx.stroke();
      }

      // Frosted swirl layers
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -13, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -25, 13, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Rainbow sprinkles
      const spColors = ['#FDE047', '#38BDF8', '#4ADE80', '#FFFFFF', acc];
      const spPos = [
        [-14, -4],
        [13, -6],
        [-7, -17],
        [8, -16],
        [0, -29],
        [-1, -5],
      ];
      spPos.forEach(([sx, sy], i) => {
        ctx.fillStyle = spColors[i % spColors.length];
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });

      drawCuteEyes(ctx, 0, 20, 6, 2.1);
      break;
    }

    case 'salgadinho': {
      // Zigzag top and bottom bag crimp
      ctx.fillStyle = sec;
      rrect(ctx, -28, -38, 56, 8, 2);
      ctx.fill();
      rrect(ctx, -28, 32, 56, 8, 2);
      ctx.fill();

      // Puffed chips bag
      rrect(ctx, -29, -32, 58, 66, 12);
      const g = ctx.createLinearGradient(-29, 0, 29, 0);
      g.addColorStop(0, p);
      g.addColorStop(0.45, '#FDE047');
      g.addColorStop(1, p);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Red emblem ribbon
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.ellipse(0, -2, 23, 18, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Chip wave inside
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.ellipse(0, 1, 14, 9, 0.25, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEyes(ctx, 0, 1, 4.5, 1.7);

      drawGloss(ctx, -24, -26, 7, 52, 3);
      break;
    }

    case 'leite': {
      // Carton roof triangle
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.moveTo(-24, -18);
      ctx.lineTo(0, -38);
      ctx.lineTo(24, -18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      rrect(ctx, -24, -40, 48, 7, 3);
      ctx.fillStyle = acc;
      ctx.fill();

      // Carton body
      rrect(ctx, -24, -19, 48, 58, 7);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = p;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Blue band
      ctx.fillStyle = p;
      ctx.fillRect(-22, 6, 44, 18);

      // Cute milk droplet
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.quadraticCurveTo(10, -2, 0, 3);
      ctx.quadraticCurveTo(-10, -2, 0, -14);
      ctx.fill();

      drawCuteEyes(ctx, 0, 15, 6, 2);
      drawGloss(ctx, -20, -15, 5.5, 48, 2.5);
      break;
    }

    case 'bala': {
      ctx.save();
      ctx.rotate(-0.35);
      // Twisted ends
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(-40, -15);
      ctx.lineTo(-36, 0);
      ctx.lineTo(-40, 15);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(40, -15);
      ctx.lineTo(36, 0);
      ctx.lineTo(40, 15);
      ctx.closePath();
      ctx.fill();

      // Center candy pillow
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 20, 0, 0, Math.PI * 2);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Stripes
      ctx.fillStyle = sec;
      rrect(ctx, -11, -18, 8, 36, 4);
      ctx.fill();
      rrect(ctx, 5, -18, 8, 36, 4);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-5, -9, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'caixa_doces': {
      // Ribbon bow on top
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.ellipse(-12, -30, 12, 8, -0.35, 0, Math.PI * 2);
      ctx.ellipse(12, -30, 12, 8, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Box body
      rrect(ctx, -30, -18, 60, 56, 9);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Lid
      rrect(ctx, -33, -24, 66, 15, 6);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Vertical & horizontal gold ribbons
      ctx.fillStyle = sec;
      ctx.fillRect(-6.5, -24, 13, 62);
      ctx.fillRect(-30, 4, 60, 11);

      // Center star seal
      drawStar(ctx, 0, 9.5, 5, 11, 5.5);
      ctx.fillStyle = acc;
      ctx.fill();
      ctx.strokeStyle = p;
      ctx.lineWidth = 2;
      ctx.stroke();

      drawGloss(ctx, -26, -21, 16, 4, 2);
      break;
    }

    case 'kit_guloseimas': {
      // Handle
      ctx.strokeStyle = sec;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -24, 14, Math.PI, 0);
      ctx.stroke();

      // Golden treasure pack
      rrect(ctx, -32, -24, 64, 62, 12);
      const g = ctx.createLinearGradient(-32, -24, 32, 38);
      g.addColorStop(0, p);
      g.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = item.primaryColor === '#F59E0B' ? '#F59E0B' : g;
      ctx.fill();
      ctx.strokeStyle = sec;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Star emblem
      drawStar(ctx, 0, 5, 5, 22, 11);
      ctx.fillStyle = sec;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#7C2D12';
      ctx.font = '700 10px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VIP', 0, 6);

      // Corner sparkles
      ctx.fillStyle = '#FFFFFF';
      drawStar(ctx, -22, -13, 4, 5, 1.8);
      ctx.fill();
      drawStar(ctx, 22, -13, 4, 5, 1.8);
      ctx.fill();
      break;
    }

    case 'donut': {
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.fillStyle = sec;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Frosting
      ctx.beginPath();
      ctx.arc(0, -2, 28, 0, Math.PI * 2);
      ctx.fillStyle = p;
      ctx.fill();

      // Donut hole
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#E0F2FE';
      ctx.fill();
      ctx.strokeStyle = sec;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sprinkles
      const cols = ['#FEF08A', '#FFFFFF', acc, '#4ADE80'];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.save();
        ctx.translate(Math.cos(a) * 19, Math.sin(a) * 19 - 2);
        ctx.rotate(a + 0.8);
        rrect(ctx, -4, -1.8, 8, 3.6, 1.8);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'algodao_doce': {
      // Cone stick
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-6, 10);
      ctx.lineTo(6, 10);
      ctx.lineTo(2, 42);
      ctx.lineTo(-2, 42);
      ctx.closePath();
      ctx.fill();

      // Fluffy cloud puffs
      const puffs: [number, number, number, string][] = [
        [-16, -2, 16, p],
        [16, -2, 16, sec],
        [-12, -20, 16, sec],
        [12, -20, 16, p],
        [0, -28, 17, p],
        [0, -8, 20, p],
      ];
      for (const [px, py, pr, col] of puffs) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      drawCuteEyes(ctx, 0, -10, 6, 2.2);
      break;
    }

    case 'marshmallow': {
      // Clear pouch
      rrect(ctx, -28, -32, 56, 70, 12);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Marshmallow pillows inside
      for (const [mx, my, mc] of [
        [-10, -10, '#FFFFFF'],
        [10, -12, sec],
        [-8, 10, sec],
        [10, 10, '#FFFFFF'],
      ] as [number, number, string][]) {
        rrect(ctx, mx - 11, my - 9, 22, 18, 7);
        ctx.fillStyle = mc;
        ctx.fill();
      }
      drawCuteEyes(ctx, 0, -1, 6, 2);
      drawGloss(ctx, -23, -26, 7, 56, 3);
      break;
    }

    case 'chiclete': {
      // Mini gumball box
      rrect(ctx, -26, -32, 52, 68, 12);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Window showing colorful balls
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -4, 20, 0, Math.PI * 2);
      ctx.fill();

      const balls: [number, number, string][] = [
        [-7, -9, '#EF4444'],
        [7, -9, sec],
        [0, -2, acc],
        [-8, 6, '#4ADE80'],
        [8, 6, '#A855F7'],
      ];
      for (const [bx, by, bc] of balls) {
        ctx.fillStyle = bc;
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(bx - 2, by - 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'vitamina':
    case 'limonada': {
      // Straw
      ctx.strokeStyle = acc;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(6, -24);
      ctx.lineTo(14, -44);
      ctx.stroke();

      // Domed lid
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(0, -18, 23, Math.PI, 0);
      ctx.fill();

      // Tapered smoothie cup
      ctx.beginPath();
      ctx.moveTo(-24, -18);
      ctx.lineTo(24, -18);
      ctx.lineTo(17, 38);
      ctx.lineTo(-17, 38);
      ctx.closePath();
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Swirl band
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.ellipse(0, 8, 19, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      drawCuteEyes(ctx, 0, 8, 5, 2);
      drawGloss(ctx, -18, -14, 5.5, 45, 2.5);
      break;
    }

    case 'achocolatado':
    case 'agua_coco': {
      // Straw
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-8, -24);
      ctx.lineTo(-8, -42);
      ctx.lineTo(-20, -38);
      ctx.stroke();

      rrect(ctx, -24, -24, 48, 64, 9);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.arc(0, 8, 16, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEyes(ctx, 0, 8, 5, 2);
      drawGloss(ctx, -20, -20, 6, 52, 3);
      break;
    }

    case 'pipoca': {
      // Popcorn cloud top
      for (const [px, py, pr] of [
        [-16, -20, 11],
        [-4, -27, 12],
        [10, -25, 11],
        [18, -17, 10],
        [0, -14, 12],
      ]) {
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Striped cinema bucket
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(26, -12);
      ctx.lineTo(19, 38);
      ctx.lineTo(-19, 38);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = p;
      for (const sx of [-26, -6, 14]) {
        ctx.fillRect(sx, -14, 11, 56);
      }
      ctx.restore();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.ellipse(0, 14, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      drawCuteEyes(ctx, 0, 14, 4.5, 1.8);
      break;
    }

    case 'pretzel': {
      ctx.strokeStyle = p;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(-13, -6, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(13, -6, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 10, 18, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();

      // Salt crystals
      ctx.fillStyle = '#FFFFFF';
      for (const [sx, sy] of [
        [-16, -18],
        [15, -18],
        [-24, -2],
        [24, -2],
        [0, 26],
      ]) {
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      break;
    }

    case 'sanduiche': {
      // Triangular club sandwich
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(34, 24);
      ctx.lineTo(-34, 24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Lettuce, tomato, cheese layers
      ctx.fillStyle = p;
      rrect(ctx, -31, 18, 62, 8, 4);
      ctx.fill();
      ctx.fillStyle = acc;
      rrect(ctx, -28, 24, 56, 6, 3);
      ctx.fill();
      ctx.fillStyle = sec;
      rrect(ctx, -32, 29, 64, 9, 4);
      ctx.fill();

      drawCuteEyes(ctx, 0, 2, 6, 2.2);
      break;
    }

    case 'muffin': {
      ctx.beginPath();
      ctx.moveTo(-22, 4);
      ctx.lineTo(22, 4);
      ctx.lineTo(17, 38);
      ctx.lineTo(-17, 38);
      ctx.closePath();
      ctx.fillStyle = acc;
      ctx.fill();

      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.arc(0, -4, 26, Math.PI, 0);
      ctx.quadraticCurveTo(28, 10, 0, 10);
      ctx.quadraticCurveTo(-28, 10, -26, -4);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = sec;
      for (const [cx2, cy2] of [
        [-11, -12],
        [10, -14],
        [0, -21],
        [14, -2],
        [-13, -1],
      ]) {
        ctx.beginPath();
        ctx.arc(cx2, cy2, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
      drawCuteEyes(ctx, 0, 20, 5.5, 2);
      break;
    }

    case 'ovo_surpresa': {
      ctx.beginPath();
      ctx.ellipse(0, 2, 26, 35, 0, 0, Math.PI * 2);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Zigzag ribbon
      ctx.fillStyle = sec;
      ctx.fillRect(-25, -4, 50, 12);

      // Question mark star
      drawStar(ctx, 0, 2, 5, 13, 6.5);
      ctx.fillStyle = acc;
      ctx.fill();
      ctx.fillStyle = p;
      ctx.font = '700 13px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 3);

      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(-10, -17, 6, 11, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cubo_magico': {
      rrect(ctx, -27, -27, 54, 54, 8);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      const colors = [
        '#EF4444',
        '#FACC15',
        '#38BDF8',
        '#22C55E',
        '#FFFFFF',
        '#F97316',
        '#38BDF8',
        '#EC4899',
        '#FACC15',
      ];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          rrect(ctx, -22 + c * 15.5, -22 + r * 15.5, 13, 13, 2.5);
          ctx.fillStyle = colors[r * 3 + c];
          ctx.fill();
        }
      }
      break;
    }

    case 'mini_robo': {
      // Antenna
      ctx.strokeStyle = acc;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(0, -40);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -41, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Head
      rrect(ctx, -22, -28, 44, 28, 9);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Visor
      rrect(ctx, -16, -21, 32, 14, 5);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-7, -14, 3.5, 0, Math.PI * 2);
      ctx.arc(7, -14, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Body
      rrect(ctx, -18, 4, 36, 30, 8);
      ctx.fillStyle = sec;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Chest heart/button
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.arc(0, 19, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pelucia': {
      // Ears
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.arc(-18, -24, 10, 0, Math.PI * 2);
      ctx.arc(18, -24, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.arc(-18, -24, 5.5, 0, Math.PI * 2);
      ctx.arc(18, -24, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.ellipse(0, 18, 22, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.ellipse(0, 20, 13, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.fillStyle = p;
      ctx.beginPath();
      ctx.arc(0, -9, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Snout
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.ellipse(0, -3, 10, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      drawCuteEyes(ctx, 0, -13, 7, 2.4);
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(0, -5, 3, 0, Math.PI * 2);
      ctx.fill();

      // Red bowtie
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(-9, 3);
      ctx.lineTo(-9, 11);
      ctx.closePath();
      ctx.moveTo(0, 7);
      ctx.lineTo(9, 3);
      ctx.lineTo(9, 11);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}
