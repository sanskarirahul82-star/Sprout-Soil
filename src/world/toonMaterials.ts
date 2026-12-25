import * as THREE from 'three';

export type ProceduralTextureId =
  | 'grass'
  | 'cobble'
  | 'dirt'
  | 'timber'
  | 'mossStone'
  | 'roofTile'
  | 'soilDry'
  | 'soilWet'
  | 'bark'
  | 'foliage'
  | 'plaster';

export interface ToonMatOptions {
  color: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  rimStrength?: number;
  rimColor?: THREE.ColorRepresentation;
}

const DEFAULT_RIM_COLOR = '#ffe8b8';

let cachedGradientMap: THREE.DataTexture | null = null;
const canvasCache = new Map<ProceduralTextureId, HTMLCanvasElement>();
const textureCache = new Map<string, THREE.CanvasTexture>();

/** Deterministic PRNG (Mulberry32) so procedural art stays crisp and reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draw callback wrapped across all 3x3 periodic offsets for seamless tiling. */
function drawWrapped(
  size: number,
  drawFn: (ox: number, oy: number) => void,
  x: number,
  y: number,
  pad: number
): void {
  const oxList = [0];
  const oyList = [0];
  if (x - pad < 0) oxList.push(size);
  if (x + pad > size) oxList.push(-size);
  if (y - pad < 0) oyList.push(size);
  if (y + pad > size) oyList.push(-size);
  for (let i = 0; i < oxList.length; i++) {
    for (let j = 0; j < oyList.length; j++) {
      drawFn(oxList[i], oyList[j]);
    }
  }
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function paintGrass(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(1042);

  // Warm meadow base coat
  ctx.fillStyle = '#7dae5b';
  ctx.fillRect(0, 0, S, S);

  // Soft painterly dappled patches (sunlit golden-green & cooler sage shade)
  const patchColors = ['#8ec064', '#9bc96b', '#6d9d52', '#64924c', '#a2cf70'];
  for (let i = 0; i < 64; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 28 + rand() * 58;
    const ry = 20 + rand() * 44;
    const rot = rand() * Math.PI;
    const col = patchColors[Math.floor(rand() * patchColors.length)];
    const alpha = 0.22 + rand() * 0.2;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      Math.max(rx, ry) + 2
    );
  }

  // Visible curved brushstroke grass blades
  const bladeColors = ['#578342', '#6a9b4c', '#82b658', '#a3ce6b', '#b5da78', '#4f7a3c'];
  for (let i = 0; i < 540; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const h = 11 + rand() * 16;
    const lean = (rand() - 0.5) * 14;
    const lw = 1.6 + rand() * 2.2;
    const col = bladeColors[Math.floor(rand() * bladeColors.length)];
    const alpha = 0.45 + rand() * 0.35;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.quadraticCurveTo(x + ox + lean * 0.45, y + oy - h * 0.55, x + ox + lean, y + oy - h);
        ctx.stroke();
        ctx.restore();
      },
      x,
      y,
      h + Math.abs(lean) + 4
    );
  }

  // Tiny painted clover tufts & sunlit flower flecks
  for (let i = 0; i < 58; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const isDaisy = rand() < 0.24;
    const r = isDaisy ? 2.4 + rand() * 1.4 : 2.8 + rand() * 2.2;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        const cx = x + ox;
        const cy = y + oy;
        if (isDaisy) {
          ctx.fillStyle = rand() < 0.55 ? '#fff8df' : '#ffe384';
          ctx.globalAlpha = 0.82;
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#f2b84b';
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = rand() < 0.5 ? '#5c8c45' : '#85ba5c';
          ctx.globalAlpha = 0.52;
          for (let p = 0; p < 3; p++) {
            const a = (p / 3) * Math.PI * 2 + 0.4;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8, r * 0.72, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      },
      x,
      y,
      r * 2 + 2
    );
  }

  return canvas;
}

function paintCobble(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(2087);

  // Warm mossy mortar bed
  ctx.fillStyle = '#8b846d';
  ctx.fillRect(0, 0, S, S);

  // Soft moss creeping inside mortar seams
  for (let i = 0; i < 95; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 10 + rand() * 24;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.globalAlpha = 0.3 + rand() * 0.25;
        ctx.fillStyle = rand() < 0.5 ? '#759153' : '#6c804e';
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      r + 2
    );
  }

  // Offset cobblestone courses — warm cream, taupe, sandstone & ochre
  const stonePalette = ['#d8ccb4', '#cbbca0', '#dfd2ba', '#bfa98d', '#d3be9c', '#c6b59f', '#e5dac3'];
  const rows = 8;
  const rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 6;
    const cellW = S / cols;
    const rowShift = row % 2 === 1 ? cellW * 0.5 : 0;
    for (let col = 0; col < cols; col++) {
      const jitterX = (rand() - 0.5) * 8;
      const jitterY = (rand() - 0.5) * 6;
      const cx = (col * cellW + cellW * 0.5 + rowShift + jitterX + S) % S;
      const cy = (row * rowH + rowH * 0.5 + jitterY + S) % S;
      const w = cellW * (0.76 + rand() * 0.14);
      const h = rowH * (0.72 + rand() * 0.14);
      const rot = (rand() - 0.5) * 0.16;
      const baseCol = stonePalette[Math.floor(rand() * stonePalette.length)];
      const hasMossEdge = rand() < 0.28;

      drawWrapped(
        S,
        (ox, oy) => {
          ctx.save();
          ctx.translate(cx + ox, cy + oy);
          ctx.rotate(rot);

          // Dark mortar rim shadow
          ctx.fillStyle = 'rgba(72, 62, 48, 0.42)';
          roundRect(ctx, -w * 0.5 + 1, -h * 0.5 + 3, w, h, Math.min(w, h) * 0.3);
          ctx.fill();

          // Stone body
          ctx.fillStyle = baseCol;
          roundRect(ctx, -w * 0.5, -h * 0.5, w, h, Math.min(w, h) * 0.3);
          ctx.fill();

          // Painterly top sunlit highlight brush
          ctx.fillStyle = 'rgba(255, 248, 228, 0.42)';
          roundRect(ctx, -w * 0.38, -h * 0.38, w * 0.68, h * 0.34, Math.min(w, h) * 0.22);
          ctx.fill();

          // Subtle lower bevel shading
          ctx.fillStyle = 'rgba(110, 92, 70, 0.2)';
          roundRect(ctx, -w * 0.42, h * 0.08, w * 0.84, h * 0.32, Math.min(w, h) * 0.18);
          ctx.fill();

          // Faint speckle texture
          ctx.fillStyle = 'rgba(96, 84, 68, 0.16)';
          ctx.beginPath();
          ctx.arc(-w * 0.15, h * 0.08, 2.2, 0, Math.PI * 2);
          ctx.arc(w * 0.22, -h * 0.05, 1.8, 0, Math.PI * 2);
          ctx.fill();

          if (hasMossEdge) {
            ctx.fillStyle = 'rgba(108, 142, 68, 0.42)';
            ctx.beginPath();
            ctx.ellipse(-w * 0.32, h * 0.3, w * 0.22, h * 0.16, -0.3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        },
        cx,
        cy,
        Math.max(w, h) * 0.7 + 4
      );
    }
  }

  return canvas;
}

function paintDirt(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(3191);

  ctx.fillStyle = '#c8a675';
  ctx.fillRect(0, 0, S, S);

  // Warm ochre & umber mottling
  const blotches = ['#d7b887', '#b89462', '#cca97a', '#dec194', '#ae8a5a'];
  for (let i = 0; i < 84; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 24 + rand() * 54;
    const ry = 16 + rand() * 34;
    const rot = rand() * Math.PI;
    const col = blotches[Math.floor(rand() * blotches.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.globalAlpha = 0.24 + rand() * 0.2;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      Math.max(rx, ry) + 2
    );
  }

  // Brushed packed-trail strokes
  for (let i = 0; i < 190; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const len = 18 + rand() * 44;
    const ang = (rand() - 0.5) * 0.35;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(ang);
        ctx.strokeStyle = rand() < 0.5 ? 'rgba(138, 102, 62, 0.24)' : 'rgba(240, 218, 178, 0.28)';
        ctx.lineWidth = 2 + rand() * 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.lineTo(len * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      },
      x,
      y,
      len * 0.6 + 4
    );
  }

  // Tiny warm pebbles
  const pebbles = ['#e1d1b4', '#b49a79', '#998062', '#cbb593'];
  for (let i = 0; i < 130; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 2.5 + rand() * 4.5;
    const ry = rx * (0.65 + rand() * 0.3);
    const col = pebbles[Math.floor(rand() * pebbles.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      rx + 2
    );
  }

  return canvas;
}

function paintTimber(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(4217);

  ctx.fillStyle = '#a4774c';
  ctx.fillRect(0, 0, S, S);

  const plankCount = 8;
  const plankH = S / plankCount;
  const plankColors = ['#a87a50', '#9d6f45', '#b5865a', '#966941', '#b08256', '#a17349'];

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = plankColors[Math.floor(rand() * plankColors.length)];
    ctx.fillRect(0, y0, S, plankH);

    // Subtle sunlit top edge & bottom shadow edge
    ctx.fillStyle = 'rgba(246, 214, 168, 0.22)';
    ctx.fillRect(0, y0 + 2, S, plankH * 0.2);
    ctx.fillStyle = 'rgba(74, 46, 24, 0.2)';
    ctx.fillRect(0, y0 + plankH - 8, S, 8);

    // Painted wood grain curves
    for (let g = 0; g < 14; g++) {
      const gy = y0 + 6 + rand() * (plankH - 12);
      const wave = (rand() - 0.5) * 7;
      ctx.strokeStyle = rand() < 0.65 ? 'rgba(84, 52, 26, 0.24)' : 'rgba(235, 198, 148, 0.2)';
      ctx.lineWidth = 1.2 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(S * 0.33, gy + wave, S * 0.66, gy - wave, S, gy);
      ctx.stroke();
    }

    // Occasional cozy knot
    if (rand() < 0.6) {
      const kx = 50 + rand() * (S - 100);
      const ky = y0 + plankH * (0.3 + rand() * 0.4);
      const krx = 12 + rand() * 10;
      const kry = 6 + rand() * 4;
      ctx.strokeStyle = 'rgba(76, 48, 22, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(kx, ky, krx, kry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(72, 44, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, krx * 0.42, kry * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Horizontal seam
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(0, y0, S, 3);

    // Vertical end joint + twin iron nail dots
    const jx = ((p * 173 + 90) % (S - 60)) + 30;
    ctx.fillStyle = 'rgba(66, 42, 22, 0.65)';
    ctx.fillRect(jx, y0, 3, plankH);
    ctx.fillStyle = 'rgba(62, 54, 48, 0.65)';
    ctx.beginPath();
    ctx.arc(jx - 9, y0 + plankH * 0.3, 2.5, 0, Math.PI * 2);
    ctx.arc(jx - 9, y0 + plankH * 0.72, 2.5, 0, Math.PI * 2);
    ctx.arc(jx + 12, y0 + plankH * 0.3, 2.5, 0, Math.PI * 2);
    ctx.arc(jx + 12, y0 + plankH * 0.72, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function paintMossStone(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(5309);

  // Dark mossy mortar
  ctx.fillStyle = '#5a6350';
  ctx.fillRect(0, 0, S, S);

  const stoneColors = ['#9c9c92', '#8f9086', '#a8a599', '#8a8c84', '#b0aa9c', '#95988b'];
  const rows = 6;
  const rowH = S / rows;

  for (let row = 0; row < rows; row++) {
    const cols = 4;
    const cellW = S / cols;
    const shift = row % 2 === 1 ? cellW * 0.45 : 0;
    for (let col = 0; col < cols; col++) {
      const cx = (col * cellW + cellW * 0.5 + shift) % S;
      const cy = row * rowH + rowH * 0.5;
      const w = cellW * (0.86 + rand() * 0.08);
      const h = rowH * (0.8 + rand() * 0.1);
      const base = stoneColors[Math.floor(rand() * stoneColors.length)];
      const mossy = rand() < 0.6;

      drawWrapped(
        S,
        (ox, oy) => {
          ctx.save();
          ctx.translate(cx + ox, cy + oy);
          ctx.fillStyle = base;
          roundRect(ctx, -w * 0.5, -h * 0.5, w, h, 14);
          ctx.fill();

          // Warm top highlight
          ctx.fillStyle = 'rgba(242, 240, 224, 0.25)';
          roundRect(ctx, -w * 0.44, -h * 0.42, w * 0.88, h * 0.3, 10);
          ctx.fill();

          // Lower cool shadow
          ctx.fillStyle = 'rgba(54, 58, 52, 0.25)';
          roundRect(ctx, -w * 0.44, h * 0.12, w * 0.88, h * 0.3, 10);
          ctx.fill();

          // Painterly moss patches creeping from edges
          if (mossy) {
            ctx.fillStyle = rand() < 0.5 ? 'rgba(98, 138, 66, 0.58)' : 'rgba(116, 152, 72, 0.48)';
            const mx = (rand() - 0.5) * w * 0.5;
            const my = rand() < 0.5 ? -h * 0.35 : h * 0.34;
            ctx.beginPath();
            ctx.ellipse(mx, my, 18 + rand() * 18, 9 + rand() * 10, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        },
        cx,
        cy,
        Math.max(w, h) * 0.6 + 6
      );
    }
  }

  return canvas;
}

function paintRoofTile(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(6421);

  ctx.fillStyle = '#9c4e36';
  ctx.fillRect(0, 0, S, S);

  const rows = 8;
  const cols = 8;
  const tileH = S / rows;
  const tileW = S / cols;
  const palette = ['#c96949', '#be5e41', '#d47452', '#b5563b', '#cc6f4e', '#c06246'];

  for (let row = 0; row < rows; row++) {
    const y = row * tileH;
    const shift = row % 2 === 1 ? tileW * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * tileW + shift;
      const colHex = palette[Math.floor(rand() * palette.length)];

      // Drop shadow under scallop edge
      ctx.fillStyle = 'rgba(72, 28, 18, 0.45)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tileW, y);
      ctx.lineTo(x + tileW, y + tileH * 0.72 + 5);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.18 + 5, x, y + tileH * 0.72 + 5);
      ctx.closePath();
      ctx.fill();

      // Terracotta shingle body
      ctx.fillStyle = colHex;
      ctx.beginPath();
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + tileW - 1, y);
      ctx.lineTo(x + tileW - 1, y + tileH * 0.72);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.16, x + 1, y + tileH * 0.72);
      ctx.closePath();
      ctx.fill();

      // Painted sunlit rim stroke along scallop
      ctx.strokeStyle = 'rgba(255, 224, 182, 0.32)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + tileH * 0.66);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.02, x + tileW - 6, y + tileH * 0.66);
      ctx.stroke();

      // Soft moss fleck on occasional roof tile
      if (rand() < 0.14) {
        ctx.fillStyle = 'rgba(116, 148, 70, 0.42)';
        ctx.beginPath();
        ctx.ellipse(x + tileW * (0.3 + rand() * 0.4), y + tileH * 0.56, 8, 5, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return canvas;
}

function paintSoil(wet: boolean): HTMLCanvasElement {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(wet ? 7717 : 7517);

  ctx.fillStyle = wet ? '#4d3221' : '#855c3d';
  ctx.fillRect(0, 0, S, S);

  // Horizontal tilled garden furrows
  const furrows = 6;
  const fh = S / furrows;
  for (let i = 0; i < furrows; i++) {
    const y = i * fh;
    const g = ctx.createLinearGradient(0, y, 0, y + fh);
    if (wet) {
      g.addColorStop(0, '#362115');
      g.addColorStop(0.28, '#5a3a26');
      g.addColorStop(0.55, '#68462f');
      g.addColorStop(0.84, '#452b1c');
      g.addColorStop(1, '#362115');
    } else {
      g.addColorStop(0, '#6a462b');
      g.addColorStop(0.32, '#966b48');
      g.addColorStop(0.58, '#a07450');
      g.addColorStop(0.85, '#764e32');
      g.addColorStop(1, '#6a462b');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, y, S, fh);
  }

  // Painted loam clods
  for (let i = 0; i < 180; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 2.5 + rand() * 5.5;
    const ry = rx * 0.62;
    const dark = rand() < 0.52;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.fillStyle = wet
          ? dark
            ? 'rgba(34, 20, 12, 0.5)'
            : 'rgba(138, 102, 74, 0.28)'
          : dark
          ? 'rgba(84, 52, 30, 0.42)'
          : 'rgba(198, 152, 108, 0.34)';
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      rx + 2
    );
  }

  // Soft glossy sheen streaks when freshly watered
  if (wet) {
    for (let i = 0; i < 18; i++) {
      const y = (i % furrows) * fh + fh * (0.34 + rand() * 0.22);
      const x = rand() * S;
      const w = 18 + rand() * 32;
      drawWrapped(
        S,
        (ox, oy) => {
          ctx.save();
          ctx.strokeStyle = 'rgba(196, 178, 156, 0.22)';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x + ox - w * 0.5, y + oy);
          ctx.lineTo(x + ox + w * 0.5, y + oy);
          ctx.stroke();
          ctx.restore();
        },
        x,
        y,
        w * 0.55 + 2
      );
    }
  }

  return canvas;
}

function paintBark(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(8831);

  ctx.fillStyle = '#6f4e37';
  ctx.fillRect(0, 0, S, S);

  // Stylized vertical bark ridges and deep mossy crevices
  const stripes = ['#5b3e2b', '#7b583e', '#866246', '#4f3524', '#725138'];
  for (let i = 0; i < 110; i++) {
    const x = rand() * S;
    const w = 6 + rand() * 14;
    const y0 = rand() * S;
    const h = 80 + rand() * 180;
    const col = stripes[Math.floor(rand() * stripes.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.55;
        roundRect(ctx, x + ox, y0 + oy, w, h, w * 0.45);
        ctx.fill();
        ctx.restore();
      },
      x + w * 0.5,
      y0 + h * 0.5,
      Math.max(w, h) * 0.55
    );
  }

  // Painted dark crack strokes
  for (let i = 0; i < 72; i++) {
    const x = rand() * S;
    const y0 = rand() * S;
    const h = 45 + rand() * 110;
    const wobble = (rand() - 0.5) * 14;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(42, 26, 16, 0.52)';
        ctx.lineWidth = 2.4 + rand() * 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + ox, y0 + oy);
        ctx.quadraticCurveTo(x + ox + wobble, y0 + oy + h * 0.5, x + ox, y0 + oy + h);
        ctx.stroke();
        ctx.restore();
      },
      x,
      y0 + h * 0.5,
      h * 0.55 + Math.abs(wobble)
    );
  }

  // Soft green moss creeping in crevices
  for (let i = 0; i < 24; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 5 + rand() * 8;
    const ry = 18 + rand() * 28;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.fillStyle = 'rgba(102, 138, 68, 0.36)';
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      Math.max(rx, ry) + 2
    );
  }

  return canvas;
}

function paintFoliage(): HTMLCanvasElement {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(9907);

  // Neutral-warm leafy base so vertex/material color tints cleanly
  ctx.fillStyle = '#a4c48a';
  ctx.fillRect(0, 0, S, S);

  const leafShades = ['#82ab68', '#95bc78', '#b2d48f', '#c6e29f', '#729b5b', '#d3ebad'];
  for (let i = 0; i < 210; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 10 + rand() * 16;
    const ry = rx * (0.56 + rand() * 0.25);
    const rot = rand() * Math.PI;
    const col = leafShades[Math.floor(rand() * leafShades.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tiny warm leaf highlight
        ctx.fillStyle = 'rgba(255, 252, 232, 0.22)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.2, -ry * 0.2, rx * 0.48, ry * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      rx + 4
    );
  }

  return canvas;
}

function paintPlaster(): HTMLCanvasElement {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(11177);

  ctx.fillStyle = '#f3ead8';
  ctx.fillRect(0, 0, S, S);

  // Faint cross-brushed lime-plaster mottling
  const tones = ['#efe2cb', '#f7f1e3', '#e8d9c0', '#fcf7ec'];
  for (let i = 0; i < 65; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 18 + rand() * 34;
    const ry = 12 + rand() * 24;
    const col = tones[Math.floor(rand() * tones.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      Math.max(rx, ry) + 2
    );
  }

  // Tiny warm straw/sand flecks authentic to cottage plaster
  for (let i = 0; i < 110; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(176, 152, 118, 0.22)' : 'rgba(255, 252, 240, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + rand() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getOrPaintCanvas(id: ProceduralTextureId): HTMLCanvasElement {
  const existing = canvasCache.get(id);
  if (existing) return existing;

  let canvas: HTMLCanvasElement;
  switch (id) {
    case 'grass':
      canvas = paintGrass();
      break;
    case 'cobble':
      canvas = paintCobble();
      break;
    case 'dirt':
      canvas = paintDirt();
      break;
    case 'timber':
      canvas = paintTimber();
      break;
    case 'mossStone':
      canvas = paintMossStone();
      break;
    case 'roofTile':
      canvas = paintRoofTile();
      break;
    case 'soilDry':
      canvas = paintSoil(false);
      break;
    case 'soilWet':
      canvas = paintSoil(true);
      break;
    case 'bark':
      canvas = paintBark();
      break;
    case 'foliage':
      canvas = paintFoliage();
      break;
    case 'plaster':
      canvas = paintPlaster();
      break;
  }
  canvasCache.set(id, canvas);
  return canvas;
}

/** Shared crisp 3-tone gradient map for cohesive cel-shading (Three.js 0.188 compatible). */
export function getToonGradientMap(): THREE.DataTexture {
  if (cachedGradientMap) return cachedGradientMap;
  // 3 stepped warm bands read via .r in gradientmap_pars_fragment (RGBAFormat for universal GPU safety)
  const data = new Uint8Array([
    126, 126, 126, 255, // cozy shadow step
    198, 198, 198, 255, // soft midtone step
    255, 255, 255, 255, // warm sunlit highlight step
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

/** Returns a cached seamless hand-painted procedural CanvasTexture with SRGBColorSpace. */
export function getProceduralTexture(
  id: ProceduralTextureId,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const key = `${id}:${repeatX}:${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = getOrPaintCanvas(id);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Creates a stylized MeshToonMaterial sharing the global 3-tone gradient map.
 * Supports optional warm sunlit Fresnel rim light injected cleanly into Three.js 0.188 shader chunks.
 */
export function createToonMaterial(opts: ToonMatOptions): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    color: opts.color,
    gradientMap: getToonGradientMap(),
    map: opts.map ?? undefined,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : undefined,
    emissiveIntensity: opts.emissiveIntensity ?? (opts.emissive !== undefined ? 1 : 0),
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });

  const rimStrength = opts.rimStrength ?? 0;
  if (rimStrength > 0) {
    const rimColor = new THREE.Color(opts.rimColor ?? DEFAULT_RIM_COLOR);
    mat.customProgramCacheKey = () => 'sprout_toon_rim_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimColor };
      shader.uniforms.uRimStrength = { value: rimStrength };

      if (shader.fragmentShader.includes('#include <common>')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
uniform vec3 uRimColor;
uniform float uRimStrength;`
        );
      }

      if (shader.fragmentShader.includes('#include <opaque_fragment>')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{
	vec3 _rimViewDir = normalize( vViewPosition );
	float _rimNdotV = clamp( dot( normal, _rimViewDir ), 0.0, 1.0 );
	float _rimBand = smoothstep( 0.54, 0.86, 1.0 - _rimNdotV );
	outgoingLight += uRimColor * ( _rimBand * uRimStrength );
}
#include <opaque_fragment>`
        );
      }
    };
  }

  return mat;
}

export function createFlatToonMaterial(
  color: THREE.ColorRepresentation,
  extra?: Omit<ToonMatOptions, 'color'>
): THREE.MeshToonMaterial {
  return createToonMaterial({ ...extra, color });
}

let cachedBlobShadowTex: THREE.CanvasTexture | null = null;
let cachedBlobShadowMat: THREE.MeshBasicMaterial | null = null;

/** Shared soft dark radial blob-shadow CanvasTexture for shadow-map-free mobile rendering. */
export function getBlobShadowTexture(): THREE.CanvasTexture {
  if (cachedBlobShadowTex) return cachedBlobShadowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(24, 34, 18, 0.52)');
  grad.addColorStop(0.45, 'rgba(24, 34, 18, 0.30)');
  grad.addColorStop(0.78, 'rgba(24, 34, 18, 0.08)');
  grad.addColorStop(1.0, 'rgba(24, 34, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedBlobShadowTex = tex;
  return tex;
}

/** Shared unlit soft blob-shadow plane material (zero real-time shadow-map cost). */
export function getBlobShadowMaterial(): THREE.MeshBasicMaterial {
  if (cachedBlobShadowMat) return cachedBlobShadowMat;
  cachedBlobShadowMat = new THREE.MeshBasicMaterial({
    map: getBlobShadowTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return cachedBlobShadowMat;
}

/** Disposes all cached procedural textures, shared blob shadow, and the shared gradient map. */
export function disposeToonCaches(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
  canvasCache.clear();
  if (cachedBlobShadowMat) {
    cachedBlobShadowMat.dispose();
    cachedBlobShadowMat = null;
  }
  if (cachedBlobShadowTex) {
    cachedBlobShadowTex.dispose();
    cachedBlobShadowTex = null;
  }
  if (cachedGradientMap) {
    cachedGradientMap.dispose();
    cachedGradientMap = null;
  }
}
