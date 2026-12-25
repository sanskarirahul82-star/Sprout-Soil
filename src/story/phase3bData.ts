import { getDominantTrait, seasonLabel } from '../systems/state';
import type { CoupleOutfitId, EndingId, GameState } from '../systems/types';
import type { DialogueScript } from './storyEngine';

export interface CoupleOutfitColors {
  outfit: string;
  accent: string;
  trousers: string;
  boots: string;
  hatColor: string;
}

export interface CoupleOutfitDef {
  id: CoupleOutfitId;
  name: string;
  description: string;
  unlockHint: string;
  swatchA: string;
  swatchB: string;
  rowan: CoupleOutfitColors;
  mei: CoupleOutfitColors;
  isUnlocked: (state: GameState) => boolean;
}

export const COUPLE_OUTFITS: CoupleOutfitDef[] = [
  {
    id: 'classic',
    name: 'Classic Farm',
    description: 'Rowan’s cream linen shirt & Mei’s mossy botanist dress.',
    unlockHint: 'Available from the start.',
    swatchA: '#f7eed9',
    swatchB: '#619e72',
    rowan: {
      outfit: '#f7eed9',
      accent: '#c95c44',
      trousers: '#486688',
      boots: '#694025',
      hatColor: '#e6c572',
    },
    mei: {
      outfit: '#619e72',
      accent: '#f5efe0',
      trousers: '#51735a',
      boots: '#6c4732',
      hatColor: '#f2cb68',
    },
    isUnlocked: () => true,
  },
  {
    id: 'meadow',
    name: 'Meadow Linen',
    description: 'Sun-bleached oat & soft sage matching weaves for market walks.',
    unlockHint: 'Reach ♥2 with Mei.',
    swatchA: '#dce6cf',
    swatchB: '#86b58f',
    rowan: {
      outfit: '#eef2e4',
      accent: '#7ca36e',
      trousers: '#596b59',
      boots: '#705137',
      hatColor: '#ebd498',
    },
    mei: {
      outfit: '#86b58f',
      accent: '#fcf7e8',
      trousers: '#5f8266',
      boots: '#75533a',
      hatColor: '#f7d58d',
    },
    isUnlocked: (state) => state.villagers.mei.hearts >= 2,
  },
  {
    id: 'rainy',
    name: 'Rainy Day',
    description: 'Warm honey raincoat & slate blue knitwear made for sharing an umbrella.',
    unlockHint: 'Walk together with Mei or finish Ch 3.',
    swatchA: '#e8b95b',
    swatchB: '#56789c',
    rowan: {
      outfit: '#e6b85c',
      accent: '#4e6f91',
      trousers: '#3e5266',
      boots: '#3d3028',
      hatColor: '#d9a441',
    },
    mei: {
      outfit: '#5f86ad',
      accent: '#f5e19f',
      trousers: '#3d5670',
      boots: '#47362b',
      hatColor: '#f0cc6e',
    },
    isUnlocked: (state) =>
      Boolean(state.storyFlags.walked_in_rain || state.storyFlags.romance_ch3_done) ||
      state.villagers.mei.hearts >= 3,
  },
  {
    id: 'starlight',
    name: 'Starlight Gala',
    description: 'Midnight indigo & champagne gold stitched for stargazing pond dates.',
    unlockHint: 'Complete the Stargazing Date or reach ♥4 with Mei.',
    swatchA: '#2e3a5e',
    swatchB: '#e6c57a',
    rowan: {
      outfit: '#344169',
      accent: '#e8c776',
      trousers: '#232b45',
      boots: '#2d2320',
      hatColor: '#e8c776',
    },
    mei: {
      outfit: '#45548a',
      accent: '#f7dfb0',
      trousers: '#2e385c',
      boots: '#3d2c27',
      hatColor: '#ffe299',
    },
    isUnlocked: (state) =>
      Boolean(state.storyFlags.stargazing_date_done || state.storyFlags.romance_ch4_done) ||
      state.villagers.mei.hearts >= 4,
  },
  {
    id: 'autumn',
    name: 'Autumn Harvest',
    description: 'Cinnamon wool & cranberry apron inspired by fresh berry pies.',
    unlockHint: 'Bake a pie together with Mei or reach ♥5.',
    swatchA: '#b85c42',
    swatchB: '#d99a4e',
    rowan: {
      outfit: '#bf6c45',
      accent: '#f0d8a8',
      trousers: '#523c31',
      boots: '#3e291d',
      hatColor: '#d99a4e',
    },
    mei: {
      outfit: '#9e4750',
      accent: '#f7e5c3',
      trousers: '#593338',
      boots: '#4a2e22',
      hatColor: '#f0b865',
    },
    isUnlocked: (state) =>
      state.piesBaked >= 1 ||
      Boolean(state.storyFlags.mei_confession_done) ||
      state.villagers.mei.hearts >= 5,
  },
];

export function getCoupleOutfit(id: CoupleOutfitId): CoupleOutfitDef {
  return COUPLE_OUTFITS.find((o) => o.id === id) ?? COUPLE_OUTFITS[0];
}

export interface MemoryPolaroidDef {
  id: string;
  title: string;
  caption: string;
  hint: string;
  accent: string;
  svgArt: string;
  isUnlocked: (state: GameState) => boolean;
}

export const MEMORY_POLAROIDS: MemoryPolaroidDef[] = [
  {
    id: 'first_sprout',
    title: 'First Green Sprout',
    caption: 'The afternoon the overgrown bed woke up — and Mei smiled without hiding behind her notes.',
    hint: 'Harvest your first crop.',
    accent: '#68a66e',
    svgArt: `<svg viewBox="0 0 220 150" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="p1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff0c9"/><stop offset="100%" stop-color="#cbe7c7"/></linearGradient></defs>
      <rect width="220" height="150" fill="url(#p1)"/>
      <circle cx="172" cy="36" r="22" fill="#ffe18c" opacity="0.9"/>
      <ellipse cx="110" cy="138" rx="120" ry="36" fill="#7c563d"/>
      <path d="M110 120 Q108 92 110 72" stroke="#4f8c50" stroke-width="6" fill="none" stroke-linecap="round"/>
      <ellipse cx="94" cy="74" rx="18" ry="10" transform="rotate(-24 94 74)" fill="#70b868"/>
      <ellipse cx="126" cy="72" rx="18" ry="10" transform="rotate(24 126 72)" fill="#8ad177"/>
      <circle cx="62" cy="108" r="3.5" fill="#fff7c2"/><circle cx="156" cy="96" r="4" fill="#fff7c2"/>
    </svg>`,
    isUnlocked: (state) => state.stats.totalHarvests >= 1,
  },
  {
    id: 'rainy_umbrella',
    title: 'Two Under One Umbrella',
    caption: 'The rain rolled straight over Cloverhollow, and neither of us hurried home.',
    hint: 'Walk together with Mei in the rain (or complete Ch 3).',
    accent: '#5f84a8',
    svgArt: `<svg viewBox="0 0 220 150" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="p2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6b849e"/><stop offset="100%" stop-color="#b6cbd9"/></linearGradient></defs>
      <rect width="220" height="150" fill="url(#p2)"/>
      <path d="M35 20 L25 55 M70 12 L60 47 M155 18 L145 53 M190 28 L180 63" stroke="#e4f2ff" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
      <path d="M44 76 Q110 18 176 76 Z" fill="#e57a6e"/>
      <path d="M44 76 Q110 66 176 76" stroke="#fff2db" stroke-width="3" fill="none"/>
      <line x1="110" y1="72" x2="110" y2="128" stroke="#5c3d28" stroke-width="4"/>
      <circle cx="90" cy="104" r="14" fill="#fae2cf"/><circle cx="130" cy="106" r="13.5" fill="#f6d5ba"/>
      <path d="M74 100 Q90 84 106 100 Z" fill="#3a5244"/><path d="M115 100 Q130 85 145 100 Z" fill="#5c3b28"/>
      <ellipse cx="110" cy="144" rx="115" ry="22" fill="#4f6d7d" opacity="0.5"/>
    </svg>`,
    isUnlocked: (state) =>
      Boolean(state.storyFlags.walked_in_rain || state.storyFlags.romance_ch3_done),
  },
  {
    id: 'stargazing_date',
    title: 'Under the Gardener’s Cup',
    caption: 'Fireflies drifted across the Heart-Tree Pond while our hands refused to let go.',
    hint: 'Go on the Stargazing Date with Mei.',
    accent: '#4a5a94',
    svgArt: `<svg viewBox="0 0 220 150" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="p3" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e2747"/><stop offset="65%" stop-color="#3a4c80"/><stop offset="100%" stop-color="#27405c"/></linearGradient></defs>
      <rect width="220" height="150" fill="url(#p3)"/>
      <circle cx="38" cy="28" r="2" fill="#fff7c9"/><circle cx="80" cy="22" r="2.4" fill="#fff"/>
      <circle cx="112" cy="36" r="2" fill="#fff7c9"/><circle cx="148" cy="24" r="2.8" fill="#ffe69e"/>
      <circle cx="176" cy="42" r="1.8" fill="#fff"/>
      <path d="M80 22 L112 36 L148 24 L176 42" stroke="#ffe8a6" stroke-width="1" stroke-dasharray="3 3" opacity="0.7" fill="none"/>
      <circle cx="164" cy="36" r="18" fill="#fff0b8" opacity="0.22"/>
      <ellipse cx="110" cy="128" rx="115" ry="26" fill="#2c536e"/>
      <circle cx="72" cy="110" r="3.5" fill="#ffe484"/><circle cx="142" cy="102" r="3" fill="#a8ffe6"/><circle cx="118" cy="90" r="2.5" fill="#ffe484"/>
      <ellipse cx="110" cy="126" rx="46" ry="5" fill="#ffe6a6" opacity="0.35"/>
    </svg>`,
    isUnlocked: (state) =>
      Boolean(state.storyFlags.stargazing_date_done || state.storyFlags.romance_ch4_done),
  },
  {
    id: 'berry_pie',
    title: 'Warm Kitchen Flour',
    caption: 'A little flour on both our noses and the sweetest golden berry pie in Cloverhollow.',
    hint: 'Bake a pie with Mei in the Pie-Baking scene.',
    accent: '#c97b42',
    svgArt: `<svg viewBox="0 0 220 150" xmlns="http://www.w3.org/2000/svg">
      <rect width="220" height="150" fill="#fcecd2"/>
      <rect x="0" y="96" width="220" height="54" fill="#c79565"/>
      <ellipse cx="110" cy="102" rx="58" ry="18" fill="#fff7e8"/>
      <ellipse cx="110" cy="94" rx="48" ry="16" fill="#d99445"/>
      <path d="M72 92 Q110 74 148 92" stroke="#f0be73" stroke-width="5" fill="none"/>
      <path d="M84 82 L136 102 M136 82 L84 102" stroke="#b56733" stroke-width="3" opacity="0.7"/>
      <path d="M90 66 Q94 52 88 42 M110 62 Q116 46 108 36 M130 66 Q136 52 128 42" stroke="#fff9eb" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="52" cy="86" r="6" fill="#c94b63"/><circle cx="62" cy="91" r="5" fill="#4b64a6"/>
    </svg>`,
    isUnlocked: (state) => state.piesBaked >= 1,
  },
  {
    id: 'valley_stands',
    title: 'Cloverhollow Stands Together',
    caption: 'When the developer tried to buy the meadow, the whole village raised teacups and said no.',
    hint: 'Resolve the Town Developer drama subplot.',
    accent: '#c95c44',
    svgArt: `<svg viewBox="0 0 220 150" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="p5" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffdcb0"/><stop offset="100%" stop-color="#f2b994"/></linearGradient></defs>
      <rect width="220" height="150" fill="url(#p5)"/>
      <circle cx="110" cy="64" r="34" fill="#fff0b5" opacity="0.75"/>
      <ellipse cx="110" cy="138" rx="125" ry="38" fill="#6a9e60"/>
      <rect x="78" y="88" width="64" height="32" rx="4" fill="#fff5df" stroke="#855b3c" stroke-width="2.5"/>
      <line x1="88" y1="98" x2="132" y2="98" stroke="#c95c44" stroke-width="3"/>
      <line x1="88" y1="108" x2="122" y2="108" stroke="#619e72" stroke-width="3"/>
      <circle cx="50" cy="108" r="10" fill="#bf7239"/><circle cx="170" cy="108" r="10" fill="#e2b254"/>
    </svg>`,
    isUnlocked: (state) => Boolean(state.storyFlags.developer_drama_resolved),
  },
  {
    id: 'heart_tree_vow',
    title: 'Beneath the Golden Canopy',
    caption: 'The Heart-Tree bloomed emerald and rose again, right as we promised every season together.',
    hint: 'Restore the Heart-Tree and hear Mei’s confession.',
    accent: '#d97a9c',
    svgArt: `<svg viewBox="0 0 220 150" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="p6" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffe8d6"/><stop offset="100%" stop-color="#f5c9d8"/></linearGradient></defs>
      <rect width="220" height="150" fill="url(#p6)"/>
      <rect x="96" y="72" width="28" height="62" rx="6" fill="#7a583f"/>
      <circle cx="110" cy="54" r="38" fill="#7fc289"/><circle cx="76" cy="60" r="24" fill="#f5b8cf"/><circle cx="144" cy="58" r="26" fill="#f5b8cf"/>
      <circle cx="110" cy="96" r="8" fill="#a8ffe6"/>
      <circle cx="64" cy="98" r="3" fill="#ffe699"/><circle cx="158" cy="108" r="3.5" fill="#ffe699"/><circle cx="128" cy="36" r="3" fill="#fff"/>
      <ellipse cx="110" cy="142" rx="120" ry="20" fill="#5e9968"/>
    </svg>`,
    isUnlocked: (state) =>
      Boolean(state.storyFlags.heart_tree_restored || state.storyFlags.mei_confession_done),
  },
];

export function checkAndUnlockPolaroids(state: GameState): MemoryPolaroidDef[] {
  if (!Array.isArray(state.unlockedPolaroids)) state.unlockedPolaroids = [];
  if (!state.polaroidDates || typeof state.polaroidDates !== 'object') state.polaroidDates = {};
  const newly: MemoryPolaroidDef[] = [];
  const stamp = `Y${state.year} ${seasonLabel(state.season)} ${state.dayInSeason}`;
  for (const p of MEMORY_POLAROIDS) {
    if (!state.unlockedPolaroids.includes(p.id) && p.isUnlocked(state)) {
      state.unlockedPolaroids.push(p.id);
      state.polaroidDates[p.id] = stamp;
      newly.push(p);
    }
  }
  return newly;
}

export const STARGAZING_DATE_SCRIPT: DialogueScript = {
  id: 'stargazing_date_special',
  title: 'Signature Date · Stargazing by the Pond',
  start: 'sd1',
  nodes: {
    sd1: {
      speaker: 'mei',
      expression: 'warm',
      text: 'I brought the checkered quilt and two warm mugs of chamomile tea. Look how clearly the sky sits inside the Heart-Tree Pond tonight, Rowan.',
      next: 'sd2',
    },
    sd2: {
      speaker: 'mei',
      expression: 'shy',
      text: 'The fireflies always gather right above the moss stones when it’s quiet like this. It feels like the whole valley slowed down just to let us breathe together.',
      choices: [
        {
          label: 'Trace the Gardener’s Cup constellation together',
          next: 'sd3a',
          trait: 'shy',
          effects: { hearts: { mei: 65 }, trait: 'shy', flag: 'stargazing_date_done' },
        },
        {
          label: 'Pull the quilt around both our shoulders',
          next: 'sd3b',
          trait: 'bold',
          effects: { hearts: { mei: 75 }, trait: 'bold', flag: 'stargazing_date_done' },
        },
        {
          label: 'Tease her that the stars look jealous of her smile',
          next: 'sd3c',
          trait: 'teasing',
          effects: { hearts: { mei: 70 }, trait: 'teasing', flag: 'stargazing_date_done' },
        },
      ],
    },
    sd3a: {
      speaker: 'mei',
      expression: 'warm',
      text: 'Three bright ones for the curve of the handle... and one soft gold star right over our homestead. *smiles gently* I’m keeping this snapshot in our Polaroid album forever.',
      effects: { coins: 30 },
    },
    sd3b: {
      speaker: 'mei',
      expression: 'blush',
      text: 'Eep — so warm! *rests her head lightly against your shoulder* Okay, maybe I don’t even need the tea anymore. Stay right here until the stars fade.',
      effects: { coins: 30 },
    },
    sd3c: {
      speaker: 'mei',
      expression: 'blush',
      text: 'R-Rowan! You can’t drop lines like that under a million fireflies! *hides her grin behind her mug* ...Take my hand anyway, you menace.',
      effects: { coins: 30 },
    },
  },
};

export const DEVELOPER_DRAMA_SCRIPT: DialogueScript = {
  id: 'town_developer_drama',
  title: 'Subplot · The Developer’s Proposal',
  start: 'dd1',
  nodes: {
    dd1: {
      speaker: 'barnaby',
      expression: 'surprised',
      text: 'Rowan! Mei! Smooth-talking suit from Vance Development just marched past the Timber Workshop waving a blueprint — wants to buy the Heart-Tree meadow and pave a glass resort right through it!',
      next: 'dd2',
    },
    dd2: {
      speaker: 'sora',
      expression: 'thoughtful',
      text: 'He offered plenty of coins, starlight... enough to make folks pause. But Oakhaven Market isn’t a souvenir brochure. If those ancient roots go under concrete, Cloverhollow loses its soul.',
      next: 'dd3',
    },
    dd3: {
      speaker: 'kiki',
      expression: 'proud',
      text: 'The frogs are FURIOUS! I told him the only hotel we need is mossy logs and firefly lanterns! What do we tell him, Rowan?',
      next: 'dd4',
    },
    dd4: {
      speaker: 'mei',
      expression: 'shy',
      text: 'Everyone’s looking at you, Rowan... You’re the one who woke the soil back up. How should we answer Vance Development?',
      choices: [
        {
          label: 'Rally the whole town & present our signed Valley Charter',
          next: 'dd5a',
          trait: 'bold',
          effects: {
            hearts: { mei: 75, barnaby: 55, sora: 55, kiki: 55 },
            coins: 110,
            trait: 'bold',
            flag: 'developer_choice_unity',
          },
        },
        {
          label: 'Lead them to the glowing Heart-Tree so the valley speaks for itself',
          next: 'dd5b',
          trait: 'shy',
          effects: {
            hearts: { mei: 85, barnaby: 45, sora: 45, kiki: 45 },
            seeds: { moonberry: 1 },
            trait: 'shy',
            flag: 'developer_choice_heart',
          },
        },
      ],
    },
    dd5a: {
      speaker: 'barnaby',
      expression: 'proud',
      text: 'Ha! Every carpenter, merchant, botanist, and forager signed right on the dotted line! Vance’s jaw hit the cobbles — packed his shiny briefcase and caught the evening coach straight back to the city!',
      next: 'dd6',
    },
    dd5b: {
      speaker: 'mei',
      expression: 'warm',
      text: 'When the wind chimed through the blossoms and lit up the mossy runes, even that city surveyor went completely quiet... He folded his blueprints away and whispered, "Some places aren’t meant to be bought."',
      next: 'dd6',
    },
    dd6: {
      speaker: 'mei',
      expression: 'happy',
      text: 'We saved Cloverhollow together! *squeezes your hand warmly* Let’s keep a Polaroid of this day so we never forget who we’re protecting.',
      effects: { flag: 'developer_drama_resolved' },
    },
  },
};

export interface RomanceEndingDef {
  id: EndingId;
  title: string;
  subtitle: string;
  badge: string;
  color: string;
  epilogue: string;
}

export const ROMANCE_ENDINGS: Record<EndingId, RomanceEndingDef> = {
  lantern_lit_forever: {
    id: 'lantern_lit_forever',
    title: 'Lantern-Lit Forever',
    subtitle: 'Bold Romance Ending',
    badge: '🔥',
    color: '#c95c44',
    epilogue:
      'Every evening at dusk, two warm lanterns sway down the cobblestone path from the homestead to the Heart-Tree Pond. You never hesitated to reach for Mei’s hand — and because you were brave enough to lead with your heart, Cloverhollow blooms brighter than any city skyline.',
  },
  quiet_roots: {
    id: 'quiet_roots',
    title: 'Quiet Roots',
    subtitle: 'Gentle Soul Ending',
    badge: '🌿',
    color: '#4f8c5e',
    epilogue:
      'You built a love the way Grandmother taught you to tend soil: patiently, softly, and without rushing a single season. Pressed clovers fill the blank page of the journal, and morning tea tastes like peace shared between two quiet hearts who finally found home.',
  },
  wildflower_mischief: {
    id: 'wildflower_mischief',
    title: 'Wildflower & Mischief',
    subtitle: 'Playful Romance Ending',
    badge: '🌸',
    color: '#c96285',
    epilogue:
      'Sora still laughs about the berry pies, the flour smudges, and how easily a single grin turns the village botanist strawberry-red. Years from now, Cloverhollow will still tell stories about the farmer who stole Mei’s heart with terrible jokes and rare glowing flowers.',
  },
  heart_of_the_valley: {
    id: 'heart_of_the_valley',
    title: 'Heart of the Valley',
    subtitle: 'True Community Ending',
    badge: '✨',
    color: '#b88b35',
    epilogue:
      'Not only did you restore the Ancient Heart-Tree and win Mei’s love — you stood shoulder to shoulder with Barnaby, Sora, and Kiki to save Cloverhollow from concrete and glass. Beneath the golden canopy, the entire valley celebrates its forever guardians.',
  },
};

export function determineEnding(state: GameState): RomanceEndingDef {
  if (
    state.storyFlags.developer_drama_resolved &&
    state.villagers.barnaby.hearts >= 2 &&
    state.villagers.sora.hearts >= 2 &&
    state.villagers.kiki.hearts >= 2
  ) {
    return ROMANCE_ENDINGS.heart_of_the_valley;
  }
  const trait = getDominantTrait(state);
  if (trait === 'bold') return ROMANCE_ENDINGS.lantern_lit_forever;
  if (trait === 'teasing') return ROMANCE_ENDINGS.wildflower_mischief;
  return ROMANCE_ENDINGS.quiet_roots;
}

export function buildMeiFarmVisitScript(state: GameState): DialogueScript {
  const trait = getDominantTrait(state);
  const line =
    trait === 'teasing'
      ? 'Good morning, troublemaker! I brewed honey-ginger tea and checked your raised beds before you even stretched. Try not to splash mud on my apron today!'
      : trait === 'bold'
        ? 'I couldn’t wait until noon to see you, Rowan. I brought warm mugs straight to your porch — want to walk the valley together after you check the sprouts?'
        : 'Good morning, Rowan... The dew looked so pretty on your flowers that I just had to stop by. I left a little compost by the garden rail for us.';
  return {
    id: `mei_farm_visit_${state.totalDays}`,
    title: 'Cozy Life · Morning Visit',
    start: 'fv1',
    nodes: {
      fv1: {
        speaker: 'mei',
        expression: 'warm',
        text: line,
        choices: [
          {
            label: 'Walk together around the valley!',
            next: 'fv2a',
            effects: { hearts: { mei: 25 }, flag: 'request_walk_together' },
          },
          {
            label: 'Share a quiet mug right here on the porch',
            next: 'fv2b',
            effects: { hearts: { mei: 20 }, coins: 20 },
          },
        ],
      },
      fv2a: {
        speaker: 'mei',
        expression: 'happy',
        text: 'Yes! I’ll stay right beside you — and if it starts to rain, we’ll share an umbrella!',
      },
      fv2b: {
        speaker: 'mei',
        expression: 'blush',
        text: 'My favorite way to start any morning... right here with you.',
      },
    },
  };
}
