import { getCrop } from '../crops/cropData';
import type { GameState, VillagerId } from '../systems/types';
import type { Character2DId, FaceExpression } from './characters2d';

export type OrderKind = 'bouquet' | 'potted' | 'tea';

export interface CounterOrder {
  id: string;
  customerId: Character2DId;
  villagerId?: VillagerId;
  expression: FaceExpression;
  kind: OrderKind;
  title: string;
  greeting: string;
  orderLine: string;
  requestedCrops: string[];
  requestedRibbon?: string;
  requiresSoil?: boolean;
  requiresWater?: boolean;
  requiresHoney?: boolean;
  rewardCoins: number;
  tipMax: number;
  heartXp: number;
  isRomanceVisit?: boolean;
}

export interface CraftState {
  mode: OrderKind;
  hasSoil: boolean;
  watered: boolean;
  items: string[];
  ribbonColor: string;
  hasHoney: boolean;
}

export function createEmptyCraft(mode: OrderKind = 'bouquet'): CraftState {
  return {
    mode,
    hasSoil: false,
    watered: false,
    items: [],
    ribbonColor: '#E07272',
    hasHoney: false,
  };
}

let orderSeq = 1;

const VILLAGER_ORDER_TEMPLATES: Omit<CounterOrder, 'id'>[] = [
  {
    customerId: 'mei',
    villagerId: 'mei',
    expression: 'warm',
    kind: 'bouquet',
    title: 'Mei’s Pressed-Flower Bouquet',
    greeting: 'Oh! Your window looks so cozy today, Rowan...',
    orderLine: 'Could I have a bouquet with Lavender & a Berry Ribbon? It calms me when I sketch by the Heart-Tree.',
    requestedCrops: ['lavender'],
    requestedRibbon: '#E07272',
    rewardCoins: 42,
    tipMax: 16,
    heartXp: 28,
    isRomanceVisit: true,
  },
  {
    customerId: 'sora',
    villagerId: 'sora',
    expression: 'happy',
    kind: 'bouquet',
    title: 'Market Display Bouquet',
    greeting: 'Morning, neighbor! Business is humming in Oakhaven!',
    orderLine: 'Wrap up a sunny Sunflower bouquet with a Honey Ribbon — it’ll brighten my whole stall!',
    requestedCrops: ['sunflower'],
    requestedRibbon: '#F0C052',
    rewardCoins: 48,
    tipMax: 18,
    heartXp: 20,
  },
  {
    customerId: 'barnaby',
    villagerId: 'barnaby',
    expression: 'proud',
    kind: 'tea',
    title: 'Timber Crew Kettle Tea',
    greeting: 'Whew! Plane-shavings everywhere at the workshop.',
    orderLine: 'Brew me a warm cup of Lavender Tea with a drop of honey, would ya?',
    requestedCrops: ['lavender'],
    requiresHoney: true,
    rewardCoins: 40,
    tipMax: 14,
    heartXp: 20,
  },
  {
    customerId: 'kiki',
    villagerId: 'kiki',
    expression: 'happy',
    kind: 'potted',
    title: 'Kiki’s Windowsill Sprout',
    greeting: 'I found the shiniest acorn on the mossy bridge!',
    orderLine: 'Can you pot a Meadow Berry plant for my cabin? Don’t forget soil and a good splash of water!',
    requestedCrops: ['strawberry'],
    requiresSoil: true,
    requiresWater: true,
    rewardCoins: 46,
    tipMax: 15,
    heartXp: 22,
  },
  {
    customerId: 'baker',
    expression: 'warm',
    kind: 'tea',
    title: 'Pip’s Bakery Berry Tea',
    greeting: 'The morning scones are just coming out of the oven!',
    orderLine: 'A steaming cup of Meadow Berry Tea with honey, please. Perfect for my break!',
    requestedCrops: ['strawberry'],
    requiresHoney: true,
    rewardCoins: 36,
    tipMax: 12,
    heartXp: 0,
  },
  {
    customerId: 'beekeeper',
    expression: 'happy',
    kind: 'potted',
    title: 'Nora’s Pollinator Pot',
    greeting: 'The bees are buzzing extra cheerfully this morning!',
    orderLine: 'I need a potted Sunflower — fresh soil and plenty of water so the bees love it.',
    requestedCrops: ['sunflower'],
    requiresSoil: true,
    requiresWater: true,
    rewardCoins: 44,
    tipMax: 15,
    heartXp: 0,
  },
  {
    customerId: 'postman',
    expression: 'warm',
    kind: 'bouquet',
    title: 'Toby’s Thank-You Bundle',
    greeting: 'Special delivery route today — lots of happy letters!',
    orderLine: 'Could you bundle a Honey Carrot and a Turnip with a Sage Ribbon? My mum loves garden gifts.',
    requestedCrops: ['carrot', 'turnip'],
    requestedRibbon: '#78AD76',
    rewardCoins: 38,
    tipMax: 12,
    heartXp: 0,
  },
];

export function createNextCounterOrder(state: GameState, servedCount: number): CounterOrder {
  // Always open the very first visit with Mei so the heart of the game shines immediately
  if (servedCount === 0) {
    return {
      ...VILLAGER_ORDER_TEMPLATES[0],
      id: `order_${orderSeq++}`,
    };
  }
  const idx = (servedCount + state.totalDays) % VILLAGER_ORDER_TEMPLATES.length;
  const tpl = VILLAGER_ORDER_TEMPLATES[idx];
  const bonusScale = 1 + Math.min(0.8, (state.year - 1) * 0.25 + state.villagers.sora.hearts * 0.04);
  return {
    ...tpl,
    id: `order_${orderSeq++}`,
    rewardCoins: Math.round(tpl.rewardCoins * bonusScale),
    tipMax: Math.round(tpl.tipMax * bonusScale),
  };
}

export interface DeliveryEvaluation {
  perfect: boolean;
  score: number; // 0..1
  coins: number;
  tip: number;
  heartXp: number;
  reaction: FaceExpression;
  reply: string;
}

export function evaluateOrder(order: CounterOrder, craft: CraftState): DeliveryEvaluation {
  let score = 0;

  if (craft.mode === order.kind) score += 0.35;

  const requiredSet = new Set(order.requestedCrops);
  let matched = 0;
  for (const cropId of requiredSet) {
    if (craft.items.includes(cropId)) matched += 1;
  }
  if (requiredSet.size > 0) {
    score += 0.45 * (matched / requiredSet.size);
  }

  if (order.kind === 'bouquet') {
    if (!order.requestedRibbon || craft.ribbonColor === order.requestedRibbon) score += 0.2;
  } else if (order.kind === 'potted') {
    if (craft.hasSoil) score += 0.1;
    if (craft.watered) score += 0.1;
  } else if (order.kind === 'tea') {
    if (!order.requiresHoney || craft.hasHoney) score += 0.2;
  }

  const clamped = Math.max(0, Math.min(1, score));
  const perfect = clamped >= 0.98;
  const good = clamped >= 0.65;
  const coins = Math.max(8, Math.round(order.rewardCoins * (0.4 + 0.6 * clamped)));
  const tip = perfect ? order.tipMax : good ? Math.round(order.tipMax * 0.5) : 0;
  const heartXp = perfect ? order.heartXp : good ? Math.round(order.heartXp * 0.6) : Math.round(order.heartXp * 0.25);

  const wantedNames = order.requestedCrops.map((id) => getCrop(id)?.name ?? id).join(' & ');

  if (perfect) {
    return {
      perfect: true,
      score: clamped,
      coins,
      tip,
      heartXp,
      reaction: order.isRomanceVisit ? 'blush' : 'proud',
      reply: order.isRomanceVisit
        ? `It’s perfect, Rowan... I’m going to keep this right beside my sketchbook!`
        : `Oh, wonderful! That’s the exact ${order.kind} I dreamed of! Here’s a generous tip!`,
    };
  }
  if (good) {
    return {
      perfect: false,
      score: clamped,
      coins,
      tip,
      heartXp,
      reaction: 'happy',
      reply: `Lovely work! Maybe next time add ${wantedNames}, and it’ll be spotless.`,
    };
  }
  return {
    perfect: false,
    score: clamped,
    coins,
    tip: 0,
    heartXp,
    reaction: 'worried',
    reply: `Hmm, not quite what I asked for (${wantedNames}) — thank you for trying, though!`,
  };
}
