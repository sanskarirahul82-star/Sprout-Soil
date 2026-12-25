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

  // Cozy storybook sage-meadow base coat (Good Pizza, Great Pizza warmth)
  ctx.fillStyle = '#8db36e';
  ctx.fillRect(0, 0, S, S);

  // Broad airy painterly light/shade washes in soft sage & butter-green
  const patchColors = ['#9cc07a', '#a8c982', '#7ea562', '#759b5a', '#b2cf89'];
  for (let i = 0; i < 40; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 56 + rand() * 88;
    const ry = 42 + rand() * 64;
    const rot = rand() * Math.PI;
    const col = patchColors[Math.floor(rand() * patchColors.length)];
    const alpha = 0.24 + rand() * 0.14;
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
      Math.max(rx, ry) + 4
    );
  }

  // Soft curved hand-painted grass blade tufts
  const bladeColors = ['#6b9150', '#7ca45e', '#a1c479', '#bad68e'];
  for (let i = 0; i < 180; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const h = 13 + rand() * 14;
    const lean = (rand() - 0.5) * 12;
    const lw = 2.0 + rand() * 1.8;
    const col = bladeColors[Math.floor(rand() * bladeColors.length)];
    const alpha = 0.4 + rand() * 0.24;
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

  // Painted clover clusters & warm cream/butter storybook daisies
  for (let i = 0; i < 36; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const isDaisy = rand() < 0.28;
    const r = isDaisy ? 2.8 + rand() * 1.2 : 3.4 + rand() * 2.0;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        const cx = x + ox;
        const cy = y + oy;
        if (isDaisy) {
          ctx.fillStyle = rand() < 0.62 ? '#fff6e3' : '#fbe39e';
          ctx.globalAlpha = 0.92;
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.62, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#e5a74a';
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = rand() < 0.5 ? '#6d9452' : '#96bb70';
          ctx.globalAlpha = 0.48;
          for (let p = 0; p < 3; p++) {
            const a = (p / 3) * Math.PI * 2 + 0.4;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78, r * 0.7, 0, Math.PI * 2);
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

  // Richer mossy mortar bed for crisp figure-ground contrast
  ctx.fillStyle = '#6c7356';
  ctx.fillRect(0, 0, S, S);

  // Lush moss washes tucked along seams
  for (let i = 0; i < 82; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 12 + rand() * 24;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.globalAlpha = 0.42 + rand() * 0.25;
        ctx.fillStyle = rand() < 0.55 ? '#6d9949' : '#7ea854';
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

  // Offset warm cream/sandstone cobblestones with crisp cel-shaded bevels & mossy edges
  const stonePalette = ['#ece2ce', '#e0d3b9', '#f2ead7', '#d4c3a5', '#e4d3b6', '#dacab0', '#f0e7d4'];
  const rows = 8;
  const rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 6;
    const cellW = S / cols;
    const rowShift = row % 2 === 1 ? cellW * 0.5 : 0;
    for (let col = 0; col < cols; col++) {
      const jitterX = (rand() - 0.5) * 6;
      const jitterY = (rand() - 0.5) * 5;
      const cx = (col * cellW + cellW * 0.5 + rowShift + jitterX + S) % S;
      const cy = (row * rowH + rowH * 0.5 + jitterY + S) % S;
      const w = cellW * (0.78 + rand() * 0.12);
      const h = rowH * (0.74 + rand() * 0.12);
      const rot = (rand() - 0.5) * 0.12;
      const baseCol = stonePalette[Math.floor(rand() * stonePalette.length)];
      const hasMossEdge = rand() < 0.46;

      drawWrapped(
        S,
        (ox, oy) => {
          ctx.save();
          ctx.translate(cx + ox, cy + oy);
          ctx.rotate(rot);

          // Crisp mortar bevel shadow under stone
          ctx.fillStyle = 'rgba(58, 52, 38, 0.58)';
          roundRect(ctx, -w * 0.5 + 1, -h * 0.5 + 3.5, w, h, Math.min(w, h) * 0.28);
          ctx.fill();

          // Main clean stone face
          ctx.fillStyle = baseCol;
          roundRect(ctx, -w * 0.5, -h * 0.5, w, h, Math.min(w, h) * 0.28);
          ctx.fill();

          // Crisp painted cel-shaded top sunlit rim highlight
          ctx.fillStyle = 'rgba(255, 252, 240, 0.62)';
          roundRect(ctx, -w * 0.42, -h * 0.42, w * 0.78, h * 0.34, Math.min(w, h) * 0.2);
          ctx.fill();

          // Lower warm bevel shadow band
          ctx.fillStyle = 'rgba(130, 108, 82, 0.22)';
          roundRect(ctx, -w * 0.42, h * 0.12, w * 0.84, h * 0.28, Math.min(w, h) * 0.16);
          ctx.fill();

          // Subtle dark-brown storybook ink outline
          ctx.strokeStyle = 'rgba(77, 48, 29, 0.42)';
          ctx.lineWidth = 2.0;
          roundRect(ctx, -w * 0.5, -h * 0.5, w, h, Math.min(w, h) * 0.28);
          ctx.stroke();

          // Creeping mossy cobblestone edge accents
          if (hasMossEdge) {
            ctx.fillStyle = 'rgba(104, 152, 62, 0.68)';
            const side = rand() < 0.5 ? -1 : 1;
            ctx.beginPath();
            ctx.ellipse(side * w * 0.34, h * 0.3, w * 0.22, h * 0.18, side * 0.28, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(154, 198, 92, 0.55)';
            ctx.beginPath();
            ctx.ellipse(side * w * 0.3, h * 0.26, w * 0.11, h * 0.09, side * 0.2, 0, Math.PI * 2);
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

  ctx.fillStyle = '#d4b282';
  ctx.fillRect(0, 0, S, S);

  // Clean broad warm ochre & golden-sand washes
  const blotches = ['#e0c294', '#c6a270', '#d8b686', '#e7cea3', '#be9a68'];
  for (let i = 0; i < 46; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 40 + rand() * 72;
    const ry = 26 + rand() * 44;
    const rot = rand() * Math.PI;
    const col = blotches[Math.floor(rand() * blotches.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.globalAlpha = 0.24 + rand() * 0.16;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      Math.max(rx, ry) + 4
    );
  }

  // Soft packed-trail sweeps
  for (let i = 0; i < 95; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const len = 26 + rand() * 52;
    const ang = (rand() - 0.5) * 0.26;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(ang);
        ctx.strokeStyle = rand() < 0.5 ? 'rgba(154, 114, 70, 0.2)' : 'rgba(248, 229, 192, 0.28)';
        ctx.lineWidth = 2.6 + rand() * 3;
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

  // Sparse crisp warm pebbles
  const pebbles = ['#ede0c7', '#c5ab87', '#aa8f6c', '#d8c3a2'];
  for (let i = 0; i < 54; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 2.8 + rand() * 4.2;
    const ry = rx * (0.65 + rand() * 0.25);
    const col = pebbles[Math.floor(rand() * pebbles.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.78;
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

  // Cozy warm honey-oak storybook timber base
  ctx.fillStyle = '#c98c54';
  ctx.fillRect(0, 0, S, S);

  const plankCount = 8;
  const plankH = S / plankCount;
  const plankColors = ['#cf935a', '#c0844c', '#d89d63', '#b87c45', '#d3975e', '#c78b52'];

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = plankColors[Math.floor(rand() * plankColors.length)];
    ctx.fillRect(0, y0, S, plankH);

    // Crisp sunlit butter-cream top bevel & warm lower shade band
    ctx.fillStyle = 'rgba(255, 236, 194, 0.38)';
    ctx.fillRect(0, y0 + 4, S, plankH * 0.22);
    ctx.fillStyle = 'rgba(77, 48, 29, 0.22)';
    ctx.fillRect(0, y0 + plankH - 11, S, 11);

    // Clean warm sweeping wood grain strokes
    for (let g = 0; g < 10; g++) {
      const gy = y0 + 8 + rand() * (plankH - 16);
      const wave = (rand() - 0.5) * 6;
      ctx.strokeStyle = rand() < 0.6 ? 'rgba(92, 52, 24, 0.28)' : 'rgba(255, 224, 174, 0.3)';
      ctx.lineWidth = 1.6 + rand() * 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(S * 0.33, gy + wave, S * 0.66, gy - wave, S, gy);
      ctx.stroke();
    }

    // Occasional clean stylized knot
    if (rand() < 0.5) {
      const kx = 60 + rand() * (S - 120);
      const ky = y0 + plankH * (0.35 + rand() * 0.3);
      const krx = 12 + rand() * 9;
      const kry = 6 + rand() * 3.5;
      ctx.strokeStyle = 'rgba(77, 44, 22, 0.42)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(kx, ky, krx, kry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(77, 44, 22, 0.32)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, krx * 0.42, kry * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp dark-brown storybook ink horizontal seam
    ctx.fillStyle = '#4d301d';
    ctx.fillRect(0, y0, S, 4.0);

    // Vertical end joint + dark-brown iron nail dots
    const jx = ((p * 173 + 90) % (S - 60)) + 30;
    ctx.fillStyle = 'rgba(77, 48, 29, 0.8)';
    ctx.fillRect(jx, y0, 3.8, plankH);
    ctx.fillStyle = 'rgba(58, 38, 24, 0.82)';
    ctx.beginPath();
    ctx.arc(jx - 9, y0 + plankH * 0.3, 3.0, 0, Math.PI * 2);
    ctx.arc(jx - 9, y0 + plankH * 0.72, 3.0, 0, Math.PI * 2);
    ctx.arc(jx + 12, y0 + plankH * 0.3, 3.0, 0, Math.PI * 2);
    ctx.arc(jx + 12, y0 + plankH * 0.72, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function paintMossStone(): HTMLCanvasElement {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S);
  const rand = mulberry32(5309);

  // Crisp mossy mortar
  ctx.fillStyle = '#536048';
  ctx.fillRect(0, 0, S, S);

  const stoneColors = ['#aba99d', '#9c9b90', '#b8b3a5', '#95978d', '#beb7a8', '#a3a697'];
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
      const mossy = rand() < 0.58;

      drawWrapped(
        S,
        (ox, oy) => {
          ctx.save();
          ctx.translate(cx + ox, cy + oy);
          ctx.fillStyle = base;
          roundRect(ctx, -w * 0.5, -h * 0.5, w, h, 14);
          ctx.fill();

          // Crisp sunlit top bevel
          ctx.fillStyle = 'rgba(255, 252, 238, 0.36)';
          roundRect(ctx, -w * 0.44, -h * 0.42, w * 0.88, h * 0.3, 10);
          ctx.fill();

          // Clean cool lower shade
          ctx.fillStyle = 'rgba(48, 52, 46, 0.28)';
          roundRect(ctx, -w * 0.44, h * 0.14, w * 0.88, h * 0.28, 10);
          ctx.fill();

          // Vibrant moss cushions creeping from edges
          if (mossy) {
            ctx.fillStyle = rand() < 0.5 ? 'rgba(98, 148, 62, 0.68)' : 'rgba(118, 166, 70, 0.56)';
            const mx = (rand() - 0.5) * w * 0.5;
            const my = rand() < 0.5 ? -h * 0.35 : h * 0.34;
            ctx.beginPath();
            ctx.ellipse(mx, my, 20 + rand() * 18, 10 + rand() * 10, (rand() - 0.5) * 0.45, 0, Math.PI * 2);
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

  ctx.fillStyle = '#99462f';
  ctx.fillRect(0, 0, S, S);

  const rows = 8;
  const cols = 8;
  const tileH = S / rows;
  const tileW = S / cols;
  const palette = ['#d86f4c', '#cb6242', '#e07a55', '#c1593c', '#d46c4a', '#c96144'];

  for (let row = 0; row < rows; row++) {
    const y = row * tileH;
    const shift = row % 2 === 1 ? tileW * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * tileW + shift;
      const colHex = palette[Math.floor(rand() * palette.length)];

      // Clean shadow under scallop edge
      ctx.fillStyle = 'rgba(66, 24, 14, 0.52)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tileW, y);
      ctx.lineTo(x + tileW, y + tileH * 0.72 + 5.5);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.18 + 5.5, x, y + tileH * 0.72 + 5.5);
      ctx.closePath();
      ctx.fill();

      // Rich terracotta shingle body
      ctx.fillStyle = colHex;
      ctx.beginPath();
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + tileW - 1, y);
      ctx.lineTo(x + tileW - 1, y + tileH * 0.72);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.16, x + 1, y + tileH * 0.72);
      ctx.closePath();
      ctx.fill();

      // Crisp sunlit rim stroke along scallop
      ctx.strokeStyle = 'rgba(255, 232, 194, 0.48)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + tileH * 0.65);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.0, x + tileW - 6, y + tileH * 0.65);
      ctx.stroke();

      // Subtle dark-brown storybook ink outline on shingle lip
      ctx.strokeStyle = 'rgba(77, 36, 22, 0.46)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + tileH * 0.72);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.16, x + tileW - 1, y + tileH * 0.72);
      ctx.stroke();

      // Occasional subtle moss fleck
      if (rand() < 0.14) {
        ctx.fillStyle = 'rgba(116, 158, 72, 0.5)';
        ctx.beginPath();
        ctx.ellipse(x + tileW * (0.3 + rand() * 0.4), y + tileH * 0.56, 8.5, 5, 0.2, 0, Math.PI * 2);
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

  // Rich warm-chestnut bark base
  ctx.fillStyle = '#755036';
  ctx.fillRect(0, 0, S, S);

  // Bold stylized vertical cel-shaded bark plates
  const stripes = ['#875d3f', '#946847', '#63422b', '#7d563a', '#593b27'];
  for (let i = 0; i < 62; i++) {
    const x = rand() * S;
    const w = 14 + rand() * 20;
    const y0 = rand() * S;
    const h = 96 + rand() * 190;
    const col = stripes[Math.floor(rand() * stripes.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.72;
        roundRect(ctx, x + ox, y0 + oy, w, h, w * 0.44);
        ctx.fill();
        // Crisp warm highlight ridge along plate left edge
        ctx.fillStyle = 'rgba(222, 174, 126, 0.24)';
        roundRect(ctx, x + ox + 2, y0 + oy + 8, w * 0.34, h - 16, w * 0.2);
        ctx.fill();
        ctx.restore();
      },
      x + w * 0.5,
      y0 + h * 0.5,
      Math.max(w, h) * 0.55
    );
  }

  // Crisp deep crevice lines separating bark slabs
  for (let i = 0; i < 48; i++) {
    const x = rand() * S;
    const y0 = rand() * S;
    const h = 60 + rand() * 120;
    const wobble = (rand() - 0.5) * 10;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(42, 24, 14, 0.62)';
        ctx.lineWidth = 3.0 + rand() * 1.8;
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

  // Clean sunlit moss cushions tucked into bark hollows
  for (let i = 0; i < 16; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 7 + rand() * 9;
    const ry = 18 + rand() * 26;
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.fillStyle = 'rgba(108, 152, 68, 0.52)';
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

  ctx.fillStyle = '#f8f1e2';
  ctx.fillRect(0, 0, S, S);

  // Broad warm sunlit lime-plaster washes
  const tones = ['#f3e7d1', '#fcf7ec', '#ede0c8', '#fffbf2'];
  for (let i = 0; i < 36; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 28 + rand() * 44;
    const ry = 20 + rand() * 34;
    const col = tones[Math.floor(rand() * tones.length)];
    drawWrapped(
      S,
      (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.34;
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

  // Subtle warm sand flecks
  for (let i = 0; i < 42; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(186, 160, 124, 0.18)' : 'rgba(255, 253, 245, 0.36)';
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + rand() * 1.1, 0, Math.PI * 2);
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
