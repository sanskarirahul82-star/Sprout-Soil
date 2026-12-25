import type { Expression, VillagerId } from '../systems/types';

function renderEyesAndBrows(expr: Expression, eyeColor: string, browColor: string): string {
  switch (expr) {
    case 'blush':
      return `
        <path d="M84 114q8-7 16 0" stroke="${browColor}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M136 114q8-7 16 0" stroke="${browColor}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M85 130q7-8 14 0" stroke="${eyeColor}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
        <path d="M137 130q7-8 14 0" stroke="${eyeColor}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
        <ellipse cx="80" cy="144" rx="11" ry="6" fill="#ff99ad" opacity="0.58"/>
        <ellipse cx="156" cy="144" rx="11" ry="6" fill="#ff99ad" opacity="0.58"/>
      `;
    case 'surprised':
      return `
        <path d="M82 108q9-7 18-1" stroke="${browColor}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
        <path d="M136 107q9-6 18 1" stroke="${browColor}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
        <ellipse cx="92" cy="130" rx="9" ry="11" fill="#ffffff" stroke="${eyeColor}" stroke-width="2.5"/>
        <ellipse cx="92" cy="131" rx="5.5" ry="7" fill="${eyeColor}"/>
        <circle cx="89" cy="126.5" r="2.6" fill="#ffffff"/>
        <ellipse cx="144" cy="130" rx="9" ry="11" fill="#ffffff" stroke="${eyeColor}" stroke-width="2.5"/>
        <ellipse cx="144" cy="131" rx="5.5" ry="7" fill="${eyeColor}"/>
        <circle cx="141" cy="126.5" r="2.6" fill="#ffffff"/>
        <ellipse cx="80" cy="145" rx="8" ry="4" fill="#ffaab8" opacity="0.3"/>
        <ellipse cx="156" cy="145" rx="8" ry="4" fill="#ffaab8" opacity="0.3"/>
      `;
    case 'thoughtful':
      return `
        <path d="M82 114q9-2 18 2" stroke="${browColor}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
        <path d="M136 116q9-4 18-2" stroke="${browColor}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
        <ellipse cx="92" cy="130" rx="8.5" ry="8.5" fill="#ffffff" stroke="${eyeColor}" stroke-width="2.2"/>
        <ellipse cx="94" cy="131" rx="5.4" ry="6" fill="${eyeColor}"/>
        <circle cx="91.5" cy="128" r="2.1" fill="#ffffff"/>
        <ellipse cx="144" cy="130" rx="8.5" ry="8.5" fill="#ffffff" stroke="${eyeColor}" stroke-width="2.2"/>
        <ellipse cx="146" cy="131" rx="5.4" ry="6" fill="${eyeColor}"/>
        <circle cx="143.5" cy="128" r="2.1" fill="#ffffff"/>
      `;
    case 'proud':
      return `
        <path d="M82 112q9-5 18-1" stroke="${browColor}" stroke-width="2.9" fill="none" stroke-linecap="round"/>
        <path d="M136 111q9-4 18 1" stroke="${browColor}" stroke-width="2.9" fill="none" stroke-linecap="round"/>
        <path d="M84 130q8-9 16 0" stroke="${eyeColor}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M136 130q8-9 16 0" stroke="${eyeColor}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <ellipse cx="78" cy="144" rx="9" ry="4.8" fill="#ff9fb0" opacity="0.38"/>
        <ellipse cx="158" cy="144" rx="9" ry="4.8" fill="#ff9fb0" opacity="0.38"/>
      `;
    case 'happy':
    default:
      return `
        <path d="M83 114q9-5 17-1" stroke="${browColor}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M136 113q9-4 17 1" stroke="${browColor}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <ellipse cx="92" cy="130" rx="8.5" ry="10" fill="#ffffff" stroke="${eyeColor}" stroke-width="2.2"/>
        <ellipse cx="92" cy="131" rx="5.8" ry="7.2" fill="${eyeColor}"/>
        <circle cx="89" cy="127" r="2.5" fill="#ffffff"/>
        <circle cx="94" cy="134.5" r="1.2" fill="#ffffff"/>
        <ellipse cx="144" cy="130" rx="8.5" ry="10" fill="#ffffff" stroke="${eyeColor}" stroke-width="2.2"/>
        <ellipse cx="144" cy="131" rx="5.8" ry="7.2" fill="${eyeColor}"/>
        <circle cx="141" cy="127" r="2.5" fill="#ffffff"/>
        <circle cx="146" cy="134.5" r="1.2" fill="#ffffff"/>
        <ellipse cx="79" cy="144" rx="8.5" ry="4.5" fill="#ff9fb0" opacity="0.34"/>
        <ellipse cx="157" cy="144" rx="8.5" ry="4.5" fill="#ff9fb0" opacity="0.34"/>
      `;
  }
}

function renderExpressionAccents(expr: Expression): string {
  switch (expr) {
    case 'blush':
      return `
        <g stroke="#e86f88" stroke-width="2.1" stroke-linecap="round" opacity="0.72">
          <path d="M73 141l-2.5 5M78 142l-2.5 5M83 142l-2.5 5"/>
          <path d="M153 142l-2.5 5M158 142l-2.5 5M163 141l-2.5 5"/>
        </g>
        <g fill="#ff8aa2" opacity="0.9">
          <path d="M188 94c0-5 5-8 8-4 3-4 8-1 8 4 0 5-8 10-8 10s-8-5-8-10z"/>
        </g>
      `;
    case 'surprised':
      return `
        <g stroke="#f0a830" stroke-width="3.2" stroke-linecap="round">
          <path d="M184 56l10-16"/>
          <path d="M196 68l16-8"/>
          <path d="M198 84l16 2"/>
        </g>
      `;
    case 'thoughtful':
      return `
        <g fill="#fff8ea" stroke="#8d7258" stroke-width="1.8">
          <circle cx="184" cy="96" r="4"/>
          <circle cx="195" cy="83" r="6"/>
          <ellipse cx="208" cy="64" rx="14" ry="10"/>
        </g>
        <g fill="#8d7258">
          <circle cx="203" cy="64" r="1.8"/>
          <circle cx="208" cy="64" r="1.8"/>
          <circle cx="213" cy="64" r="1.8"/>
        </g>
      `;
    case 'proud':
      return `
        <g fill="#ffe16b" stroke="#c78b18" stroke-width="1.3" stroke-linejoin="round">
          <path d="M46 72l2.6 6.8 6.8 2.6-6.8 2.6-2.6 6.8-2.6-6.8-6.8-2.6 6.8-2.6z"/>
          <path d="M190 76l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
          <path d="M174 44l1.5 3.6 3.6 1.5-3.6 1.5-1.5 3.6-1.5-3.6-3.6-1.5 3.6-1.5z"/>
        </g>
      `;
    case 'happy':
    default:
      return `
        <g fill="#ffe68c" opacity="0.88">
          <path d="M188 68l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6z"/>
        </g>
      `;
  }
}

function renderMouth(expr: Expression): string {
  switch (expr) {
    case 'surprised':
      return `<ellipse cx="118" cy="155" rx="5.5" ry="6.5" fill="#cf6c72" stroke="#783e3b" stroke-width="1.8"/>`;
    case 'thoughtful':
      return `<path d="M111 154q7 2 14-1" stroke="#804e46" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    case 'blush':
      return `<path d="M110 152q8 7 16 0" stroke="#99524c" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    case 'proud':
      return `<path d="M108 151q10 12 20 0z" fill="#e67e82" stroke="#7d413d" stroke-width="2" stroke-linejoin="round"/>`;
    case 'happy':
    default:
      return `<path d="M109 151q9 9 18 0" stroke="#854a44" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  }
}

/**
 * Generates crisp, layered, expressive anime/cottagecore SVG character portraits
 * for DDLC-style dialogue overlays and villager profile cards.
 */
export function renderPortraitSvg(id: VillagerId, expression: Expression): string {
  if (id === 'mei') {
    return `
      <svg viewBox="0 0 236 270" class="vn-portrait-svg" aria-label="Mei portrait">
        <defs>
          <linearGradient id="meiHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4e7059"/><stop offset="100%" stop-color="#2e4a38"/></linearGradient>
          <linearGradient id="meiSkin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fde8d8"/><stop offset="100%" stop-color="#f7cfb8"/></linearGradient>
        </defs>
        <!-- Back hair -->
        <path d="M56 112c-8 44-10 88-2 118 28-6 114-6 130 0 8-32 4-76-4-118-8-46-28-72-62-72s-54 26-62 72z" fill="url(#meiHair)"/>
        <!-- Side braid -->
        <path d="M68 156c-12 22-8 56 0 76 8-6 14-14 14-34 0-18-4-30-14-42z" fill="#3a5c46"/>
        <!-- Body & botanist apron -->
        <path d="M58 270c6-52 24-76 60-76s54 24 60 76H58z" fill="#fbf3e4" stroke="#8a6c52" stroke-width="2"/>
        <path d="M78 270l8-62h64l8 62H78z" fill="#6ca879" stroke="#3f6e49" stroke-width="2.2"/>
        <path d="M88 195l12 26h36l12-26" fill="none" stroke="#3f6e49" stroke-width="4" stroke-linecap="round"/>
        <rect x="108" y="232" width="20" height="16" rx="4" fill="#e6f5df" stroke="#3f6e49" stroke-width="1.8"/>
        <!-- Neck -->
        <rect x="104" y="168" width="28" height="32" rx="10" fill="#f3c5ac"/>
        <!-- Head -->
        <ellipse cx="118" cy="126" rx="54" ry="56" fill="url(#meiSkin)" stroke="#c79579" stroke-width="1.8"/>
        <!-- Expressions -->
        ${renderEyesAndBrows(expression, '#3c6e4c', '#2d4736')}
        ${renderMouth(expression)}
        <!-- Round botanist glasses -->
        <g stroke="#c9a14d" stroke-width="3" fill="rgba(255,255,255,0.14)">
          <circle cx="92" cy="130" r="17"/>
          <circle cx="144" cy="130" r="17"/>
          <path d="M109 130h18" fill="none"/>
        </g>
        <!-- Soft bangs -->
        <path d="M62 114c2-46 28-72 56-72s54 26 56 72c-10-18-24-28-36-26 2 10 0 18-6 26-8-14-18-22-30-26-4 12-12 20-22 26-4-12-8-16-18 0z" fill="url(#meiHair)"/>
        <!-- Leaf hairpin -->
        <path d="M150 76c14-18 32-18 34-6-6 14-20 18-34 6z" fill="#8ad169" stroke="#3f7836" stroke-width="2"/>
        <path d="M150 76l26-4" stroke="#3f7836" stroke-width="1.6" stroke-linecap="round"/>
        ${renderExpressionAccents(expression)}
      </svg>
    `;
  }

  if (id === 'barnaby') {
    return `
      <svg viewBox="0 0 236 270" class="vn-portrait-svg" aria-label="Barnaby portrait">
        <defs>
          <linearGradient id="barSkin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f5d4bc"/><stop offset="100%" stop-color="#e8b899"/></linearGradient>
        </defs>
        <!-- Hair back -->
        <path d="M58 122c0-50 26-78 60-78s60 28 60 78l-10 34H68l-10-34z" fill="#70452b"/>
        <!-- Broad flannel shoulders & leather apron -->
        <path d="M40 270c10-58 32-84 78-84s68 26 78 84H40z" fill="#d97b38" stroke="#7d3f18" stroke-width="2.2"/>
        <path d="M74 270l8-76h72l8 76H74z" fill="#8c5832" stroke="#52321b" stroke-width="2.2"/>
        <path d="M84 190v32M152 190v32" stroke="#e8c382" stroke-width="6" stroke-linecap="round"/>
        <circle cx="84" cy="218" r="4" fill="#f2c14e"/>
        <circle cx="152" cy="218" r="4" fill="#f2c14e"/>
        <!-- Collar -->
        <path d="M90 192l28 24 28-24" fill="#f7ebd2" stroke="#7d3f18" stroke-width="2"/>
        <!-- Neck -->
        <rect x="102" y="166" width="32" height="34" rx="10" fill="#e0ad8d"/>
        <!-- Head -->
        <ellipse cx="118" cy="126" rx="56" ry="56" fill="url(#barSkin)" stroke="#b88467" stroke-width="1.8"/>
        <!-- Warm freckles -->
        <circle cx="78" cy="140" r="1.8" fill="#b87654" opacity="0.5"/>
        <circle cx="85" cy="143" r="1.6" fill="#b87654" opacity="0.5"/>
        <circle cx="151" cy="143" r="1.6" fill="#b87654" opacity="0.5"/>
        <circle cx="158" cy="140" r="1.8" fill="#b87654" opacity="0.5"/>
        <!-- Pencil tucked behind ear -->
        <path d="M168 122l18-24 6 5-18 24z" fill="#f5c742" stroke="#855a14" stroke-width="1.5"/>
        ${renderEyesAndBrows(expression, '#6e4526', '#54321a')}
        ${renderMouth(expression)}
        <!-- Bangs -->
        <path d="M62 112c2-42 28-64 56-64s54 22 56 64c-14-14-28-20-44-16-8 6-18 6-26-2-16 0-28 6-42 18z" fill="#7a4c30"/>
        <!-- Carpenter flat cap -->
        <path d="M56 84c4-32 34-46 66-46 34 0 58 18 60 44-24-8-88-8-126 2z" fill="#594635" stroke="#36281c" stroke-width="2.2"/>
        <path d="M54 84c28-10 92-12 132 0-12 10-38 14-66 12-26 0-50-4-66-12z" fill="#453629"/>
        ${renderExpressionAccents(expression)}
      </svg>
    `;
  }

  if (id === 'sora') {
    return `
      <svg viewBox="0 0 236 270" class="vn-portrait-svg" aria-label="Sora portrait">
        <defs>
          <linearGradient id="soraHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6b7ec2"/><stop offset="100%" stop-color="#3f4c85"/></linearGradient>
          <linearGradient id="soraSkin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef0e4"/><stop offset="100%" stop-color="#f5d4c2"/></linearGradient>
        </defs>
        <!-- Flowing hair -->
        <path d="M54 114c-10 42-12 86-2 126 30-10 116-10 132 0 10-40 8-84-2-126-10-48-30-72-64-72s-54 24-64 72z" fill="url(#soraHair)"/>
        <!-- Merchant vest & scarf -->
        <path d="M54 270c8-54 28-80 64-80s56 26 64 80H54z" fill="#fff4e0" stroke="#7d644c" stroke-width="2"/>
        <path d="M68 270l10-72h26l14 48 14-48h26l10 72H68z" fill="#4c5d99" stroke="#2d3866" stroke-width="2.2"/>
        <path d="M84 196c22 22 46 22 68 0-8 16-20 26-34 26s-26-10-34-26z" fill="#f0bf54" stroke="#9c6f19" stroke-width="2"/>
        <circle cx="118" cy="212" r="7" fill="#fff5d6" stroke="#9c6f19" stroke-width="2"/>
        <!-- Neck -->
        <rect x="104" y="166" width="28" height="32" rx="10" fill="#f0c8b4"/>
        <!-- Head -->
        <ellipse cx="118" cy="126" rx="53" ry="55" fill="url(#soraSkin)" stroke="#c79780" stroke-width="1.8"/>
        ${renderEyesAndBrows(expression, '#a86b18', '#3e4a80')}
        ${renderMouth(expression)}
        <!-- Bangs -->
        <path d="M63 114c4-46 28-72 55-72s51 26 55 72c-10-16-22-24-32-24 4 12 0 22-8 28-6-12-16-20-26-26-2 10-8 20-18 26-6-12-16-16-26-4z" fill="url(#soraHair)"/>
        <!-- Golden fox-ear hairpins -->
        <path d="M74 62L62 28l30 22z" fill="#f0bf54" stroke="#8f6315" stroke-width="2" stroke-linejoin="round"/>
        <path d="M74 56l-6-16 14 10z" fill="#fff0c2"/>
        <path d="M162 62l12-34-30 22z" fill="#f0bf54" stroke="#8f6315" stroke-width="2" stroke-linejoin="round"/>
        <path d="M162 56l6-16-14 10z" fill="#fff0c2"/>
        ${renderExpressionAccents(expression)}
      </svg>
    `;
  }

  // Kiki (The Forager)
  return `
    <svg viewBox="0 0 236 270" class="vn-portrait-svg" aria-label="Kiki portrait">
      <defs>
        <linearGradient id="kikiHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c95972"/><stop offset="100%" stop-color="#8f364c"/></linearGradient>
        <linearGradient id="kikiSkin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fce5d4"/><stop offset="100%" stop-color="#f5cbb0"/></linearGradient>
      </defs>
      <!-- Bouncy bob hair back -->
      <path d="M54 120c-12 36-8 68 8 84 22-8 90-8 112 0 16-16 20-48 8-84-8-46-30-70-64-70s-56 24-64 70z" fill="url(#kikiHair)"/>
      <!-- Forest tunic & cream scarf -->
      <path d="M56 270c8-54 26-78 62-78s54 24 62 78H56z" fill="#e06f86" stroke="#873446" stroke-width="2.2"/>
      <path d="M76 196c14 20 70 20 84 0-6 22-24 32-42 32s-36-10-42-32z" fill="#fff2d6" stroke="#a68154" stroke-width="2"/>
      <path d="M138 220l14 42-16 4-10-38z" fill="#fff2d6" stroke="#a68154" stroke-width="1.8"/>
      <!-- Neck -->
      <rect x="104" y="166" width="28" height="32" rx="10" fill="#f0c3a8"/>
      <!-- Head -->
      <ellipse cx="118" cy="128" rx="53" ry="54" fill="url(#kikiSkin)" stroke="#c28e72" stroke-width="1.8"/>
      ${renderEyesAndBrows(expression, '#8c2d49', '#7d2f45')}
      ${renderMouth(expression)}
      <!-- Playful bangs -->
      <path d="M64 114c4-40 26-62 54-62s50 22 54 62c-10-14-20-20-32-18 2 10-2 18-8 22-8-10-18-16-28-18-2 8-8 16-18 20-4-10-12-14-22-6z" fill="url(#kikiHair)"/>
      <!-- Signature spotted mushroom beret -->
      <path d="M44 92C52 38 92 22 122 22c34 0 66 20 72 68-28 8-124 8-150 2z" fill="#d94d5b" stroke="#7d232c" stroke-width="2.4"/>
      <circle cx="84" cy="58" r="11" fill="#fff6e6"/>
      <circle cx="136" cy="48" r="13" fill="#fff6e6"/>
      <circle cx="164" cy="72" r="8" fill="#fff6e6"/>
      <circle cx="108" cy="76" r="7" fill="#fff6e6"/>
      ${renderExpressionAccents(expression)}
    </svg>
  `;
}
