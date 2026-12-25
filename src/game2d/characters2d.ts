import type { CoupleOutfitId, Expression, VillagerId } from '../systems/types';
import { getCoupleOutfit } from '../story/phase3bData';

export type Character2DId = VillagerId | 'rowan' | 'baker' | 'beekeeper' | 'postman';
export type FaceExpression = Expression | 'shy' | 'warm' | 'worried';

interface CharStyle {
  name: string;
  skin: string;
  hair: string;
  hairShade: string;
  eye: string;
  shirt: string;
  apron: string;
  accent: string;
  hat?: 'straw' | 'beret' | 'headband' | 'cap' | 'baker' | 'beekeeper' | 'mail';
  hatColor?: string;
  hairStyle: 'mei_bob' | 'rowan_shaggy' | 'sora_bun' | 'barnaby_short' | 'kiki_tufts' | 'baker_curl' | 'bee_braid' | 'post_neat';
  mustache?: boolean;
  glasses?: boolean;
  flowerPin?: boolean;
}

const CHAR_STYLES: Record<Character2DId, CharStyle> = {
  mei: {
    name: 'Mei',
    skin: '#FDE4CE',
    hair: '#5A3A2E',
    hairShade: '#3E251C',
    eye: '#426B4E',
    shirt: '#6BA67A',
    apron: '#FAF2E1',
    accent: '#E8A598',
    hairStyle: 'mei_bob',
    flowerPin: true,
  },
  rowan: {
    name: 'Rowan',
    skin: '#F7D8BC',
    hair: '#6B4631',
    hairShade: '#4B2F20',
    eye: '#4A342E',
    shirt: '#F4EBDA',
    apron: '#C95F47',
    accent: '#5A7B9C',
    hat: 'straw',
    hatColor: '#ECCD7A',
    hairStyle: 'rowan_shaggy',
  },
  sora: {
    name: 'Sora',
    skin: '#F9DEC5',
    hair: '#3E3E5C',
    hairShade: '#28283E',
    eye: '#485B9E',
    shirt: '#5C74B3',
    apron: '#FCF3DF',
    accent: '#F0BC4E',
    hairStyle: 'sora_bun',
    glasses: true,
  },
  barnaby: {
    name: 'Barnaby',
    skin: '#F1C9A6',
    hair: '#874D2E',
    hairShade: '#5E341D',
    eye: '#5C3B28',
    shirt: '#C87846',
    apron: '#6D4B36',
    accent: '#E6B85C',
    hat: 'cap',
    hatColor: '#7B5439',
    hairStyle: 'barnaby_short',
    mustache: true,
  },
  kiki: {
    name: 'Kiki',
    skin: '#FBE0C8',
    hair: '#B84A5E',
    hairShade: '#873041',
    eye: '#6E3F4B',
    shirt: '#DF7489',
    apron: '#FFF4E6',
    accent: '#78A86E',
    hat: 'beret',
    hatColor: '#D64D5A',
    hairStyle: 'kiki_tufts',
  },
  baker: {
    name: 'Pip (Baker)',
    skin: '#F6D7BC',
    hair: '#C48A47',
    hairShade: '#96642D',
    eye: '#5B3E2B',
    shirt: '#E7B46E',
    apron: '#FFF8EB',
    accent: '#C96F56',
    hat: 'baker',
    hatColor: '#FFF9F0',
    hairStyle: 'baker_curl',
  },
  beekeeper: {
    name: 'Nora (Apiarist)',
    skin: '#ECC4A0',
    hair: '#4D3B2F',
    hairShade: '#34261D',
    eye: '#4E5B3C',
    shirt: '#F0C75E',
    apron: '#F9F2E2',
    accent: '#6E5037',
    hat: 'beekeeper',
    hatColor: '#EBD39A',
    hairStyle: 'bee_braid',
  },
  postman: {
    name: 'Toby (Courier)',
    skin: '#F3CFAF',
    hair: '#4B5768',
    hairShade: '#313946',
    eye: '#3C4B60',
    shirt: '#698EB5',
    apron: '#A8744B',
    accent: '#F1C65D',
    hat: 'mail',
    hatColor: '#4E7299',
    hairStyle: 'post_neat',
  },
};

const INK = '#4A342E';

function renderFace(expr: FaceExpression, eyeColor: string): string {
  // Subtle blush cheeks for warm/happy/blush/shy expressions
  const blushOpacity =
    expr === 'blush' ? 0.72 : expr === 'shy' ? 0.58 : expr === 'warm' || expr === 'happy' || expr === 'proud' ? 0.34 : 0.16;

  const cheeks = `
    <ellipse cx="69" cy="116" rx="10" ry="5.5" fill="#F294A4" opacity="${blushOpacity}" />
    <ellipse cx="131" cy="116" rx="10" ry="5.5" fill="#F294A4" opacity="${blushOpacity}" />
  `;

  if (expr === 'blush' || expr === 'shy') {
    return `
      ${cheeks}
      <path d="M74 96 q8 ${expr === 'shy' ? '-2' : '-6'} 14 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M112 96 q6 ${expr === 'shy' ? '-2' : '-6'} 14 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <g class="char-eyes-blink">
        <path d="M75 106 q7 -6 14 0" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M111 106 q7 -6 14 0" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      </g>
      <path d="M94 123 q6 5 12 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      ${expr === 'blush' ? '<path d="M63 115 l4 3 M133 115 l4 3" stroke="#E06C82" stroke-width="1.8" stroke-linecap="round" opacity="0.6"/>' : ''}
    `;
  }

  if (expr === 'surprised') {
    return `
      ${cheeks}
      <path d="M72 88 q9 -7 18 -1" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M110 87 q9 -6 18 1" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <g class="char-eyes-blink">
        <ellipse cx="82" cy="105" rx="7.5" ry="9" fill="#FFF" stroke="${INK}" stroke-width="2.4"/>
        <circle cx="82" cy="106" r="4.5" fill="${eyeColor}"/>
        <circle cx="80" cy="102.5" r="2" fill="#FFF"/>
        <ellipse cx="118" cy="105" rx="7.5" ry="9" fill="#FFF" stroke="${INK}" stroke-width="2.4"/>
        <circle cx="118" cy="106" r="4.5" fill="${eyeColor}"/>
        <circle cx="116" cy="102.5" r="2" fill="#FFF"/>
      </g>
      <ellipse cx="100" cy="124" rx="5.5" ry="6.5" fill="#D4746E" stroke="${INK}" stroke-width="2.3"/>
    `;
  }

  if (expr === 'worried') {
    return `
      ${cheeks}
      <path d="M73 95 q8 -2 16 -6" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M111 89 q8 4 16 6" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
      <g class="char-eyes-blink">
        <ellipse cx="82" cy="106" rx="6.8" ry="7.6" fill="#FFF" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="82" cy="107" r="4.2" fill="${eyeColor}"/>
        <circle cx="80" cy="104" r="1.8" fill="#FFF"/>
        <ellipse cx="118" cy="106" rx="6.8" ry="7.6" fill="#FFF" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="118" cy="107" r="4.2" fill="${eyeColor}"/>
        <circle cx="116" cy="104" r="1.8" fill="#FFF"/>
      </g>
      <path d="M93 125 q7 -4 14 0" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }

  if (expr === 'thoughtful') {
    return `
      ${cheeks}
      <path d="M73 93 q9 -2 16 2" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M111 95 q9 -3 16 -1" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
      <g class="char-eyes-blink">
        <ellipse cx="82" cy="106" rx="6.8" ry="7" fill="#FFF" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="84" cy="106" r="4" fill="${eyeColor}"/>
        <circle cx="82" cy="103.5" r="1.7" fill="#FFF"/>
        <ellipse cx="118" cy="106" rx="6.8" ry="7" fill="#FFF" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="120" cy="106" r="4" fill="${eyeColor}"/>
        <circle cx="118" cy="103.5" r="1.7" fill="#FFF"/>
      </g>
      <path d="M95 124 h10" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }

  // happy / warm / proud
  const smilePath =
    expr === 'proud'
      ? 'M90 121 q10 10 20 0 z'
      : expr === 'warm'
        ? 'M92 122 q8 6 16 0'
        : 'M90 120 q10 11 20 0';

  return `
    ${cheeks}
    <path d="M73 92 q8 -5 16 -1" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M111 91 q8 -4 16 1" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <g class="char-eyes-blink">
      <ellipse cx="82" cy="106" rx="7" ry="8.2" fill="#FFF" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="82" cy="106.8" r="4.5" fill="${eyeColor}"/>
      <circle cx="79.8" cy="103.5" r="2" fill="#FFF"/>
      <ellipse cx="118" cy="106" rx="7" ry="8.2" fill="#FFF" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="118" cy="106.8" r="4.5" fill="${eyeColor}"/>
      <circle cx="115.8" cy="103.5" r="2" fill="#FFF"/>
    </g>
    <path d="${smilePath}" fill="${expr === 'proud' ? '#E48980' : 'none'}" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  `;
}

function renderHairBack(style: CharStyle): string {
  switch (style.hairStyle) {
    case 'mei_bob':
      return `<path d="M52 104 C48 64 70 42 100 42 C130 42 152 64 148 104 C148 134 140 150 130 152 L70 152 C60 150 52 134 52 104 Z" fill="${style.hair}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    case 'sora_bun':
      return `
        <circle cx="100" cy="36" r="20" fill="${style.hair}" stroke="${INK}" stroke-width="3"/>
        <path d="M78 46 q22 10 44 0" fill="none" stroke="${style.accent}" stroke-width="5" stroke-linecap="round"/>
        <path d="M54 96 C54 58 74 44 100 44 C126 44 146 58 146 96 C146 124 140 136 132 136 L68 136 C60 136 54 124 54 96 Z" fill="${style.hair}" stroke="${INK}" stroke-width="3"/>
      `;
    case 'kiki_tufts':
      return `
        <ellipse cx="52" cy="112" rx="16" ry="22" fill="${style.hair}" stroke="${INK}" stroke-width="3"/>
        <ellipse cx="148" cy="112" rx="16" ry="22" fill="${style.hair}" stroke="${INK}" stroke-width="3"/>
        <path d="M55 96 C55 60 75 44 100 44 C125 44 145 60 145 96 Z" fill="${style.hair}" stroke="${INK}" stroke-width="3"/>
      `;
    case 'bee_braid':
      return `
        <path d="M136 118 Q154 138 144 166" fill="none" stroke="${style.hair}" stroke-width="18" stroke-linecap="round"/>
        <path d="M136 118 Q154 138 144 166" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="1 2" opacity="0.25"/>
        <path d="M54 98 C54 58 74 44 100 44 C126 44 146 58 146 98 L142 130 L58 130 Z" fill="${style.hair}" stroke="${INK}" stroke-width="3"/>
      `;
    default:
      return `<path d="M54 98 C54 56 75 42 100 42 C125 42 146 56 146 98 L142 126 L58 126 Z" fill="${style.hair}" stroke="${INK}" stroke-width="3"/>`;
  }
}

function renderHairFront(style: CharStyle): string {
  switch (style.hairStyle) {
    case 'mei_bob':
      return `
        <path d="M58 92 C60 58 78 48 100 48 C122 48 140 58 142 92 C132 76 118 76 108 88 C98 72 82 72 70 86 C65 88 61 90 58 92 Z" fill="${style.hair}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M62 84 C68 62 85 55 100 55" fill="none" stroke="#8C6250" stroke-width="3" stroke-linecap="round" opacity="0.45"/>
      `;
    case 'rowan_shaggy':
      return `<path d="M58 88 C62 56 78 48 100 48 C122 48 138 56 142 88 L130 76 L116 86 L100 72 L86 86 L72 74 Z" fill="${style.hair}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>`;
    case 'sora_bun':
      return `<path d="M58 90 C64 56 86 48 106 50 C126 52 138 66 142 90 C128 74 114 70 100 72 C84 74 70 80 58 90 Z" fill="${style.hair}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>`;
    default:
      return `<path d="M58 88 C62 58 80 50 100 50 C120 50 138 58 142 88 C128 74 114 72 100 72 C86 72 72 74 58 88 Z" fill="${style.hair}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>`;
  }
}

function renderHat(style: CharStyle, overrideHatColor?: string): string {
  const c = overrideHatColor ?? style.hatColor ?? '#ECCD7A';
  switch (style.hat) {
    case 'straw':
      return `
        <ellipse cx="100" cy="56" rx="64" ry="15" fill="${c}" stroke="${INK}" stroke-width="3"/>
        <path d="M62 56 C62 24 138 24 138 56 Z" fill="${c}" stroke="${INK}" stroke-width="3"/>
        <path d="M64 49 q36 10 72 0" fill="none" stroke="${style.apron}" stroke-width="7" stroke-linecap="round"/>
      `;
    case 'beret':
      return `
        <path d="M56 62 C52 28 142 20 148 56 C138 66 66 68 56 62 Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="80" cy="40" r="6" fill="#FFF7EC"/>
        <circle cx="118" cy="36" r="5" fill="#FFF7EC"/>
        <circle cx="102" cy="50" r="4.5" fill="#FFF7EC"/>
      `;
    case 'cap':
      return `
        <path d="M58 60 C60 28 140 28 142 60 Z" fill="${c}" stroke="${INK}" stroke-width="3"/>
        <path d="M54 58 Q100 70 146 58 Q138 68 100 68 Q62 68 54 58 Z" fill="${style.hairShade}" stroke="${INK}" stroke-width="2.6"/>
      `;
    case 'baker':
      return `
        <path d="M64 56 C48 40 62 18 82 26 C92 10 112 10 120 26 C140 18 154 40 136 56 Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="64" y="48" width="72" height="14" rx="5" fill="${c}" stroke="${INK}" stroke-width="2.8"/>
      `;
    case 'beekeeper':
      return `
        <ellipse cx="100" cy="56" rx="58" ry="13" fill="${c}" stroke="${INK}" stroke-width="3"/>
        <path d="M66 56 C66 28 134 28 134 56 Z" fill="${c}" stroke="${INK}" stroke-width="3"/>
        <path d="M66 49 q34 8 68 0" fill="none" stroke="${style.shirt}" stroke-width="5"/>
      `;
    case 'mail':
      return `
        <path d="M62 56 L68 32 L132 32 L138 56 Z" fill="${c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M58 56 Q100 68 142 56 Q100 72 58 56 Z" fill="#37516E" stroke="${INK}" stroke-width="2.6"/>
        <circle cx="100" cy="44" r="5" fill="${style.accent}" stroke="${INK}" stroke-width="2"/>
      `;
    default:
      return '';
  }
}

export function renderCharacter2DSvg(
  id: Character2DId,
  expression: FaceExpression = 'happy',
  options?: {
    className?: string;
    outfitId?: CoupleOutfitId;
    flip?: boolean;
    compact?: boolean;
  }
): string {
  const base = CHAR_STYLES[id];
  const outfit =
    options?.outfitId && (id === 'rowan' || id === 'mei') ? getCoupleOutfit(options.outfitId) : null;
  const shirt =
    outfit && id === 'rowan'
      ? outfit.rowan.outfit
      : outfit && id === 'mei'
        ? outfit.mei.outfit
        : base.shirt;
  const apron =
    outfit && id === 'rowan'
      ? outfit.rowan.accent
      : outfit && id === 'mei'
        ? outfit.mei.accent
        : base.apron;
  const hatColor =
    outfit && id === 'rowan'
      ? outfit.rowan.hatColor
      : outfit && id === 'mei'
        ? outfit.mei.hatColor
        : base.hatColor;

  const transform = options?.flip ? 'transform="scale(-1,1) translate(-200,0)"' : '';
  const viewBox = options?.compact ? '36 16 128 146' : '0 0 200 220';

  return `
    <svg viewBox="${viewBox}" class="char-2d-svg ${options?.className ?? ''}" aria-label="${base.name}">
      <g ${transform} class="char-breathe">
        <!-- Shoulders & torso -->
        <path d="M44 220 C46 172 68 156 100 156 C132 156 154 172 156 220 Z" fill="${shirt}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Apron / overalls -->
        <path d="M72 162 L128 162 L134 220 L66 220 Z" fill="${apron}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M74 162 L68 148 M126 162 L132 148" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
        <!-- Apron pocket / detail -->
        <path d="M84 188 h32 v20 a6 6 0 0 1 -6 6 h-20 a6 6 0 0 1 -6 -6 z" fill="rgba(255,255,255,0.45)" stroke="${INK}" stroke-width="2.2"/>
        <!-- Neck -->
        <rect x="88" y="138" width="24" height="24" rx="8" fill="${base.skin}" stroke="${INK}" stroke-width="2.8"/>
        <!-- Hair Back -->
        ${renderHairBack(base)}
        <!-- Ears -->
        <circle cx="56" cy="108" r="10" fill="${base.skin}" stroke="${INK}" stroke-width="2.8"/>
        <circle cx="144" cy="108" r="10" fill="${base.skin}" stroke="${INK}" stroke-width="2.8"/>
        <!-- Face Head -->
        <path d="M58 96 C58 64 76 52 100 52 C124 52 142 64 142 96 C142 128 124 145 100 145 C76 145 58 128 58 96 Z" fill="${base.skin}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <!-- Facial Expression -->
        ${renderFace(expression, base.eye)}
        ${
          base.mustache
            ? `<path d="M82 117 Q92 111 100 116 Q108 111 118 117 Q108 124 100 120 Q92 124 82 117 Z" fill="${base.hairShade}" stroke="${INK}" stroke-width="2"/>`
            : ''
        }
        ${
          base.glasses
            ? `
            <circle cx="82" cy="106" r="11" fill="rgba(255,255,255,0.18)" stroke="${INK}" stroke-width="2.3"/>
            <circle cx="118" cy="106" r="11" fill="rgba(255,255,255,0.18)" stroke="${INK}" stroke-width="2.3"/>
            <path d="M93 106 h14" stroke="${INK}" stroke-width="2.3"/>
          `
            : ''
        }
        <!-- Front Bangs -->
        ${renderHairFront(base)}
        <!-- Flower Pin (Mei) -->
        ${
          base.flowerPin
            ? `
            <g transform="translate(128,74)">
              <circle cx="0" cy="-6" r="5" fill="#FDE8EE" stroke="${INK}" stroke-width="1.8"/>
              <circle cx="6" cy="0" r="5" fill="#FDE8EE" stroke="${INK}" stroke-width="1.8"/>
              <circle cx="0" cy="6" r="5" fill="#FDE8EE" stroke="${INK}" stroke-width="1.8"/>
              <circle cx="-6" cy="0" r="5" fill="#FDE8EE" stroke="${INK}" stroke-width="1.8"/>
              <circle cx="0" cy="0" r="4" fill="#F4C553" stroke="${INK}" stroke-width="1.6"/>
            </g>
          `
            : ''
        }
        <!-- Hat -->
        ${renderHat(base, hatColor)}
      </g>
    </svg>
  `;
}

export function getCharacterDisplayName(id: Character2DId): string {
  return CHAR_STYLES[id].name;
}
