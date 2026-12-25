import { getCrop } from '../crops/cropData';
import type { BedState } from '../systems/types';

const INK = '#4A342E';

/**
 * Hand-illustrated 2D SVG crop sprite for both garden beds (stages 0..4)
 * and workbench ingredient trays / crafted orders.
 */
export function renderCropSvg(cropId: string, size = 48): string {
  const crop = getCrop(cropId);
  const p = crop?.primaryColor ?? '#E87E34';
  const s = crop?.secondaryColor ?? '#F6B162';
  const f = crop?.foliageColor ?? '#5FA852';
  const a = crop?.accentColor ?? '#FFE488';
  const arch = crop?.archetype ?? 'turnip';

  let body = '';
  if (arch === 'sunflower' || arch === 'sunblossom' || arch === 'trufflerose' || arch === 'lavender' || arch === 'starlight') {
    if (arch === 'lavender') {
      body = `
        <path d="M32 54 L32 22" stroke="${f}" stroke-width="4" stroke-linecap="round"/>
        <path d="M32 48 L22 38 M32 48 L42 38" stroke="${f}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="32" cy="18" rx="6" ry="9" fill="${p}" stroke="${INK}" stroke-width="2.4"/>
        <ellipse cx="26" cy="24" rx="5" ry="7" fill="${s}" stroke="${INK}" stroke-width="2.2"/>
        <ellipse cx="38" cy="24" rx="5" ry="7" fill="${s}" stroke="${INK}" stroke-width="2.2"/>
        <ellipse cx="32" cy="11" rx="4" ry="5" fill="${a}" stroke="${INK}" stroke-width="2"/>
      `;
    } else {
      body = `
        <path d="M32 54 L32 32" stroke="${f}" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="22" cy="44" rx="8" ry="4.5" transform="rotate(-24 22 44)" fill="${f}" stroke="${INK}" stroke-width="2.2"/>
        <ellipse cx="42" cy="44" rx="8" ry="4.5" transform="rotate(24 42 44)" fill="${f}" stroke="${INK}" stroke-width="2.2"/>
        <g transform="translate(32,24)">
          <circle cx="0" cy="-12" r="6.5" fill="${p}" stroke="${INK}" stroke-width="2.2"/>
          <circle cx="10" cy="-7" r="6.5" fill="${p}" stroke="${INK}" stroke-width="2.2"/>
          <circle cx="12" cy="4" r="6.5" fill="${p}" stroke="${INK}" stroke-width="2.2"/>
          <circle cx="5" cy="12" r="6.5" fill="${p}" stroke="${INK}" stroke-width="2.2"/>
          <circle cx="-5" cy="12" r="6.5" fill="${p}" stroke="${INK}" stroke-width="2.2"/>
          <circle cx="-12" cy="4" r="6.5" fill="${p}" stroke="${INK}" stroke-width="2.2"/>
          <circle cx="-10" cy="-7" r="6.5" fill="${p}" stroke="${INK}" stroke-width="2.2"/>
          <circle cx="0" cy="0" r="8" fill="${s}" stroke="${INK}" stroke-width="2.4"/>
          <circle cx="-2.5" cy="-2.5" r="2.2" fill="${a}" opacity="0.8"/>
        </g>
      `;
    }
  } else if (arch === 'strawberry' || arch === 'blueberry' || arch === 'moonberry') {
    body = `
      <path d="M22 20 Q32 8 42 20" fill="${f}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M18 28 C18 16 46 16 46 28 C46 42 36 52 32 54 C28 52 18 42 18 28 Z" fill="${p}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="26" cy="29" r="2" fill="${a}"/>
      <circle cx="38" cy="29" r="2" fill="${a}"/>
      <circle cx="32" cy="36" r="2" fill="${a}"/>
      <circle cx="27" cy="42" r="1.8" fill="${a}"/>
      <circle cx="37" cy="42" r="1.8" fill="${a}"/>
      <path d="M24 22 q4 -4 8 0 q4 -4 8 0" fill="none" stroke="${f}" stroke-width="4" stroke-linecap="round"/>
      <path d="M22 25 q3 -3 7 -2" fill="none" stroke="#FFF" stroke-width="2.5" stroke-linecap="round" opacity="0.45"/>
    `;
  } else if (arch === 'carrot') {
    body = `
      <path d="M32 22 L20 9 M32 22 L32 6 M32 22 L44 9" stroke="${f}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M20 24 C20 18 44 18 44 24 L35 53 C34 56 30 56 29 53 Z" fill="${p}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M25 32 h8 M30 41 h7" stroke="${s}" stroke-width="2.6" stroke-linecap="round"/>
    `;
  } else if (arch === 'pumpkin' || arch === 'ambersquash') {
    body = `
      <path d="M32 18 Q35 9 41 11" fill="none" stroke="${f}" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="22" cy="36" rx="11" ry="15" fill="${p}" stroke="${INK}" stroke-width="2.6"/>
      <ellipse cx="42" cy="36" rx="11" ry="15" fill="${p}" stroke="${INK}" stroke-width="2.6"/>
      <ellipse cx="32" cy="36" rx="10" ry="16" fill="${s}" stroke="${INK}" stroke-width="2.8"/>
      <ellipse cx="28" cy="29" rx="3" ry="6" fill="#FFF" opacity="0.3"/>
    `;
  } else {
    // turnip / radish / tomato / apple / peach / melon / lettuce / corn
    body = `
      <path d="M32 22 Q22 10 17 16 M32 22 Q32 7 32 12 M32 22 Q42 10 47 16" fill="none" stroke="${f}" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="32" cy="36" rx="16" ry="15" fill="${p}" stroke="${INK}" stroke-width="2.8"/>
      <path d="M18 39 C22 49 42 49 46 39 C40 44 24 44 18 39 Z" fill="${s}" opacity="0.85"/>
      <ellipse cx="25" cy="30" rx="4.5" ry="3" transform="rotate(-25 25 30)" fill="#FFF" opacity="0.5"/>
    `;
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="crop-2d-svg" aria-hidden="true">${body}</svg>`;
}

export function renderGardenBedPlantSvg(state: BedState, cropId: string | null, progress: number): string {
  if (state === 'overgrown') {
    return `
      <svg viewBox="0 0 80 64" class="bed-plant-svg">
        <path d="M22 52 Q16 32 12 28 Q26 30 30 50" fill="#6F8C4F" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M40 52 Q36 22 40 16 Q46 28 46 52" fill="#5D7B42" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M58 52 Q64 34 68 30 Q54 32 50 50" fill="#7D9955" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="28" cy="36" r="4" fill="#D9A84E" stroke="${INK}" stroke-width="1.8"/>
        <circle cx="52" cy="38" r="3.5" fill="#E8E1CF" stroke="${INK}" stroke-width="1.8"/>
      </svg>
    `;
  }
  if (state === 'growing' && cropId) {
    if (progress < 0.34) {
      return `
        <svg viewBox="0 0 80 64" class="bed-plant-svg">
          <path d="M40 52 L40 36" stroke="#5EA352" stroke-width="4" stroke-linecap="round"/>
          <ellipse cx="32" cy="34" rx="8" ry="4.5" transform="rotate(-24 32 34)" fill="#89C96E" stroke="${INK}" stroke-width="2.4"/>
          <ellipse cx="48" cy="34" rx="8" ry="4.5" transform="rotate(24 48 34)" fill="#89C96E" stroke="${INK}" stroke-width="2.4"/>
        </svg>
      `;
    }
    if (progress < 0.72) {
      const crop = getCrop(cropId);
      const fc = crop?.foliageColor ?? '#5FA852';
      return `
        <svg viewBox="0 0 80 64" class="bed-plant-svg">
          <path d="M40 52 L40 28" stroke="${fc}" stroke-width="4.5" stroke-linecap="round"/>
          <ellipse cx="26" cy="40" rx="12" ry="6.5" transform="rotate(-22 26 40)" fill="${fc}" stroke="${INK}" stroke-width="2.5"/>
          <ellipse cx="54" cy="40" rx="12" ry="6.5" transform="rotate(22 54 40)" fill="${fc}" stroke="${INK}" stroke-width="2.5"/>
          <ellipse cx="32" cy="27" rx="9" ry="5" transform="rotate(-14 32 27)" fill="#94CE78" stroke="${INK}" stroke-width="2.3"/>
          <ellipse cx="48" cy="27" rx="9" ry="5" transform="rotate(14 48 27)" fill="#94CE78" stroke="${INK}" stroke-width="2.3"/>
        </svg>
      `;
    }
    return `<div class="bed-crop-budding">${renderCropSvg(cropId, 52)}</div>`;
  }
  if (state === 'ready' && cropId) {
    return `<div class="bed-crop-ready">${renderCropSvg(cropId, 60)}</div>`;
  }
  return '';
}

export function renderBouquetSvg(cropIds: string[], ribbonColor = '#E87B7B', size = 120): string {
  const safe = cropIds.length > 0 ? cropIds.slice(0, 3) : ['lavender'];
  const spots =
    safe.length === 1
      ? [{ x: 38, y: 18, r: 0 }]
      : safe.length === 2
        ? [
            { x: 24, y: 20, r: -14 },
            { x: 52, y: 20, r: 14 },
          ]
        : [
            { x: 18, y: 24, r: -18 },
            { x: 38, y: 10, r: 0 },
            { x: 58, y: 24, r: 18 },
          ];
  return `
    <div class="crafted-bouquet" style="width:${size}px;height:${size}px;">
      <svg viewBox="0 0 120 120" class="bouquet-paper-svg">
        <!-- Wrapping paper cone -->
        <path d="M22 48 L98 48 L72 110 L48 110 Z" fill="#F8E9CE" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M18 44 Q60 64 102 44 L92 60 Q60 76 28 60 Z" fill="#EFE0C2" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- Ribbon -->
        <rect x="46" y="80" width="28" height="10" rx="5" fill="${ribbonColor}" stroke="${INK}" stroke-width="2.5"/>
        <path d="M56 85 Q42 74 42 88 Q42 96 56 85 Z" fill="${ribbonColor}" stroke="${INK}" stroke-width="2.3"/>
        <path d="M64 85 Q78 74 78 88 Q78 96 64 85 Z" fill="${ribbonColor}" stroke="${INK}" stroke-width="2.3"/>
        <circle cx="60" cy="85" r="4.5" fill="#FFF3DC" stroke="${INK}" stroke-width="2"/>
      </svg>
      <div class="bouquet-blooms">
        ${safe
          .map((id, i) => {
            const sp = spots[i];
            return `<div class="bouquet-bloom" style="left:${sp.x}%;top:${sp.y}%;transform:rotate(${sp.r}deg);">${renderCropSvg(id, Math.round(size * 0.44))}</div>`;
          })
          .join('')}
      </div>
    </div>
  `;
}

export function renderPottedPlantSvg(cropId: string | null, hasSoil: boolean, watered: boolean, size = 120): string {
  return `
    <div class="crafted-pot" style="width:${size}px;height:${size}px;">
      ${cropId ? `<div class="pot-crop-slot">${renderCropSvg(cropId, Math.round(size * 0.56))}</div>` : ''}
      <svg viewBox="0 0 120 120" class="pot-base-svg">
        <!-- Terracotta Pot -->
        <path d="M28 66 L92 66 L82 110 L38 110 Z" fill="#D57B52" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
        <rect x="22" y="56" width="76" height="14" rx="6" fill="#E38E63" stroke="${INK}" stroke-width="3"/>
        ${
          hasSoil
            ? `<ellipse cx="60" cy="60" rx="31" ry="8" fill="${watered ? '#563928' : '#8A6141'}" stroke="${INK}" stroke-width="2.2"/>`
            : `<ellipse cx="60" cy="60" rx="31" ry="8" fill="#B57552" opacity="0.55"/>`
        }
        ${watered ? `<circle cx="48" cy="59" r="2.2" fill="#8CD0F5"/><circle cx="72" cy="61" r="2" fill="#8CD0F5"/>` : ''}
        <path d="M36 74 h48" stroke="#F0AE8A" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
      </svg>
    </div>
  `;
}

export function renderTeaCupSvg(teaId: string | null, hasHoney = false, size = 120): string {
  const teaColor =
    teaId === 'lavender'
      ? '#B494E0'
      : teaId === 'strawberry'
        ? '#E67A89'
        : teaId === 'blueberry'
          ? '#6E85D0'
          : teaId === 'sunflower'
            ? '#F0C055'
            : teaId === 'carrot'
              ? '#E8964A'
              : '#9FC276';
  return `
    <div class="crafted-tea" style="width:${size}px;height:${size}px;">
      <svg viewBox="0 0 120 120">
        <!-- Steam curls -->
        ${
          teaId
            ? `<path class="tea-steam" d="M44 46 Q40 34 46 24 M60 44 Q64 30 58 20 M76 46 Q72 34 78 24" fill="none" stroke="#FFFDF6" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>`
            : ''
        }
        <!-- Saucer -->
        <ellipse cx="60" cy="100" rx="44" ry="11" fill="#FBF2E1" stroke="${INK}" stroke-width="3"/>
        <!-- Handle -->
        <path d="M88 64 C108 62 108 86 84 86" fill="none" stroke="#FBF2E1" stroke-width="9" stroke-linecap="round"/>
        <path d="M88 64 C108 62 108 86 84 86" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        <!-- Cup Body -->
        <path d="M26 56 L94 56 C94 92 78 100 60 100 C42 100 26 92 26 56 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Tea Surface -->
        <ellipse cx="60" cy="56" rx="34" ry="9" fill="${teaId ? teaColor : '#EDE1CA'}" stroke="${INK}" stroke-width="2.6"/>
        ${hasHoney ? `<circle cx="60" cy="56" r="10" fill="#F5C042" opacity="0.7"/>` : ''}
        <!-- Leaf motif -->
        <path d="M48 78 Q60 68 72 78 Q60 88 48 78 Z" fill="#7FB573" stroke="${INK}" stroke-width="2"/>
      </svg>
    </div>
  `;
}

export const RIBBON_OPTIONS = [
  { id: 'coral', name: 'Berry Ribbon', color: '#E07272' },
  { id: 'sage', name: 'Sage Ribbon', color: '#78AD76' },
  { id: 'butter', name: 'Honey Ribbon', color: '#F0C052' },
  { id: 'sky', name: 'Periwinkle', color: '#729AD4' },
] as const;
