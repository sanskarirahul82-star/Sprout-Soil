import { seasonLabel } from '../systems/state';
import type { Expression, GameState, LetterEntry, VillagerId } from '../systems/types';
import type { DialogueScript } from './storyEngine';

const OPENINGS: Record<VillagerId, string[]> = {
  mei: [
    'I walked past your homestead beds before sunrise and left two warm teacups steaming on the cedar rail.',
    'The morning dew shimmered softly beneath the Ancient Heart-Tree’s breeze — it reminded me of our walk to Oakhaven.',
    'I pressed another clover petal into our field journal right beside the sketch of your very first Turnip.',
  ],
  barnaby: [
    'My Timber Workshop west of your garden caught a crisp cedar breeze before breakfast!',
    'I sanded an extra peg on my workbench while grinning at you and Mei strolling past the beds.',
    'Nothing beats a warm mug of cider after framing cedar planks over at the workshop.',
  ],
  sora: [
    'Two traveling bakers stopped by Oakhaven Market Square asking about Rowan’s produce — and the cute tea-table rumors!',
    'The stall ledger is buzzing in Oakhaven today — stroll east whenever trend arrows climb.',
    'I saved two clean ceramic mugs and a fresh sprig of chamomile under the striped awning just in case.',
  ],
  kiki: [
    'I chased a pastel butterfly all the way along the mossy trail from the Heart-Tree Pond!',
    'Found the fluffiest moss cushion beside the little wooden footbridge — big enough for two stargazers!',
    'The frogs near the Heart-Tree Pond swore tonight will be wonderful for fireflies!',
  ],
};

const CLOSINGS: Record<VillagerId, string[]> = {
  mei: [
    'Walk over whenever you want a break — I always save my warmest smile for you, Rowan.',
    'May the Heart-Tree glow softly over us both today.',
    'Here is to every quiet morning still waiting in our garden.',
  ],
  barnaby: ['Walk west to the Timber Workshop anytime you want another upgrade raised!', 'Keep up the grand work, Rowan.'],
  sora: ['Stroll over to my stall in Oakhaven Market Square for tea anytime.', 'Here’s to golden coins and sunset chats, Rowan.'],
  kiki: ['Save me a peek at your prettiest bloom today!', 'High-five from the mossy Heart-Tree trail!'],
};

const SUBJECTS: Record<VillagerId, string[]> = {
  mei: ['Morning Tea by the Fence', 'Pressed Petal Postcard', 'A Quiet Note From Mei'],
  barnaby: ['Timber Workshop Notes', 'Windmill Tune-Up', 'Morning Cider Note'],
  sora: ['Oakhaven Caravan Rumors', 'Tea for Two?', 'A Small Merchant Gift'],
  kiki: ['Heart-Tree Pond Report!', 'Forager’s Pocket Find', 'Firefly Trail Update!'],
};

function getMeiLetterProgressLine(state: GameState): string {
  const ch = state.villagers.mei.chapter;
  if (state.storyFlags.mei_partner || ch >= 6) {
    return `Every morning beside you in Year ${state.year} feels softer than the last. I left a little keepsake tucked in this envelope for our garden today!`;
  }
  if (state.storyFlags.mei_confession_done || ch >= 5) {
    return `I still blush thinking about the Heart-Tree blooming over us... Come visit me whenever you have a moment for our next morning date!`;
  }
  if (state.stats.hybridsDiscovered > 0) {
    return `The Heart-Tree hummed warmly after the ${state.stats.hybridsDiscovered} rare hybrid${state.stats.hybridsDiscovered > 1 ? 's' : ''} you coaxed into bloom, Rowan! Come sit with me by the pond soon.`;
  }
  if (ch >= 3) {
    return `I still smile remembering us huddled under my cloak in the rain. Try planting Strawberry next to Blueberry or Sunflower next to Lavender when you can!`;
  }
  if (ch >= 2) {
    return `That honey-ginger tea at Oakhaven Market really warmed my hands — meet me north by the Heart-Tree Pond before the next cloud rolls in!`;
  }
  return `You've already gathered ${state.stats.totalHarvests} cozy harvest${state.stats.totalHarvests === 1 ? '' : 's'}! Walk east to Oakhaven Market with me soon for honey tea.`;
}

/**
 * Generates cozy endless letters referencing the player's actual Year, Season,
 * harvests, hybrids discovered, weather, and Rowan & Mei's romance stage.
 */
export function generateDailyLetter(state: GameState): LetterEntry {
  const vids: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];
  const from = vids[(state.totalDays + state.year) % vids.length];
  const open = OPENINGS[from][state.totalDays % OPENINGS[from].length];
  const close = CLOSINGS[from][(state.totalDays + 1) % CLOSINGS[from].length];
  const subject = SUBJECTS[from][state.totalDays % SUBJECTS[from].length];

  const weatherLine =
    state.weather === 'rain'
      ? from === 'mei'
        ? 'Listen to this gentle rain pattering on the awning — it sounds just like the day we sheltered under the Heart-Tree.'
        : 'This soft rain is doing half the watering for us — listen to it pattering on the awning!'
      : `The ${state.season} sky is shining softly over Year ${state.year}.`;

  const progressLine =
    from === 'mei'
      ? getMeiLetterProgressLine(state)
      : state.stats.hybridsDiscovered > 0
        ? `The Ancient Heart-Tree pulsed warmer after the ${state.stats.hybridsDiscovered} rare hybrid${state.stats.hybridsDiscovered > 1 ? 's' : ''} you coaxed into bloom, Rowan!`
        : `You've already gathered ${state.stats.totalHarvests} cozy harvests — Cloverhollow Valley feels brighter every day.`;

  const giftRoll = Math.random();
  const reward: LetterEntry['reward'] =
    giftRoll < 0.4
      ? { coins: 25 + state.year * 15, hearts: 20 }
      : giftRoll < 0.72
        ? { compost: 1, hearts: 20 }
        : {
            seeds: {
              [state.year >= 2 ? 'sunflower' : state.stats.totalHarvests >= 5 ? 'strawberry' : 'carrot']: 1,
            },
            hearts: 20,
          };

  return {
    id: `letter_${state.totalDays}_${Date.now()}`,
    from,
    subject,
    body: `${open} ${weatherLine} ${progressLine} ${close}`,
    dayStamp: `Year ${state.year} · ${seasonLabel(state.season)} ${state.dayInSeason}`,
    read: false,
    reward,
    rewardClaimed: false,
  };
}

/**
 * Generates endless dynamic romantic dates & morning garden visits for Mei
 * after Chapter 5/6 (and warm slow-burn visits during earlier chapters).
 */
function generateMeiRomanceChat(state: GameState): DialogueScript {
  const season = seasonLabel(state.season);
  const weatherNote =
    state.weather === 'rain'
      ? 'This gentle rain always reminds me of hiding under the Heart-Tree roots together.'
      : `Isn’t ${season} Day ${state.dayInSeason} of Year ${state.year} peaceful, Rowan?`;

  const isPostConfession =
    Boolean(state.storyFlags.mei_confession_done) ||
    Boolean(state.storyFlags.mei_partner) ||
    state.villagers.mei.chapter >= 5;

  if (!isPostConfession) {
    const ch = state.villagers.mei.chapter;
    const hints = [
      'Try tending your homestead bed and raising our bond to ♥2 — then let’s walk east to Oakhaven Market Square for honey-ginger tea!',
      'Walk north toward the Ancient Heart-Tree & Pond once we reach ♥3 — rain clouds have been drifting over the ridge.',
      'Plant compatible neighbors like Meadow Berry beside Cobalt Berry or Sunbeam Bloom beside Calm Lavender to wake our first rare hybrid!',
      'Keep tending those glowing blooms until ♥5 — the Heart-Tree feels so close to waking completely.',
    ];
    const hint = hints[Math.min(hints.length - 1, Math.max(0, ch - 1))];

    const earlyPool: Array<{ expr: Expression; text: string }> = [
      {
        expr: 'shy',
        text: `${weatherNote} Oh — I wasn’t nervously fixing my hairpin just because I saw you coming, I promise! ${hint}`,
      },
      {
        expr: 'warm',
        text: `You’ve logged ${state.discoveredCrops.length} crops in the Almanac already! Being around your garden makes my notebooks feel alive again. ${hint}`,
      },
      {
        expr: 'blush',
        text: `I accidentally packed two lunches again today... um, would you mind sharing the quiet half-hour with me? ${hint}`,
      },
    ];
    const pick = earlyPool[(state.totalDays + state.stats.totalHarvests) % earlyPool.length];

    return {
      id: `mei_slowburn_${state.totalDays}`,
      title: `Slow-Burn Visit · Ch ${Math.min(5, ch + 1)}`,
      start: 'e1',
      nodes: {
        e1: {
          speaker: 'mei',
          expression: pick.expr,
          text: pick.text,
          choices: [
            {
              label: 'Walk with Mei for a quiet minute',
              next: 'e2a',
              effects: { hearts: { mei: 35 } },
            },
            {
              label: 'Ask for a gentle gardening tip',
              next: 'e2b',
              effects: { hearts: { mei: 25 } },
            },
          ],
        },
        e2a: {
          speaker: 'mei',
          expression: 'blush',
          text: 'Every quiet minute with you makes the whole valley hum softer. See you again soon, Rowan!',
        },
        e2b: {
          speaker: 'mei',
          expression: 'happy',
          text: 'Watered beds love friendly neighbors! Meadow Berry beside Cobalt Berry can spark glowing Moonberries when bees visit.',
        },
      },
    };
  }

  // Chapter 6+: Endless cozy life together — morning garden visits, tea dates, pond stargazing!
  const dateEvents: Array<{
    title: string;
    expr: Expression;
    opening: string;
    choiceA: { label: string; replyExpr: Expression; reply: string; bonus?: { coins?: number; compost?: number } };
    choiceB: { label: string; replyExpr: Expression; reply: string; bonus?: { coins?: number; compost?: number } };
  }> = [
    {
      title: 'Ch 6+ · Morning Garden Visit',
      expr: 'warm',
      opening: `${weatherNote} I snuck down to your beds early with two warm mugs of honey-ginger tea and tucked a tiny clover leaf under your watering can.`,
      choiceA: {
        label: 'Share a quiet sip beside the flowers',
        replyExpr: 'blush',
        reply: 'Look how golden the light sits on your collar... I never get tired of waking up to this view with you, Rowan.',
      },
      choiceB: {
        label: 'Kiss Mei gently on the forehead',
        replyExpr: 'shy',
        reply: 'Eep! My glasses fogged up before breakfast! Here — I brought fresh leaf-mold compost for our morning row.',
        bonus: { compost: 1 },
      },
    },
    {
      title: 'Ch 6+ · Oakhaven Tea Date',
      expr: 'happy',
      opening: `Sora waved at us from Oakhaven Market Square and insisted our corner tea table is permanently reserved! Want to wander east together for chamomile and scones?`,
      choiceA: {
        label: 'Take Mei’s hand and stroll east',
        replyExpr: 'warm',
        reply: 'Walking down the stone path together still gives me butterflies — just softer, happier ones now.',
        bonus: { coins: 20 },
      },
      choiceB: {
        label: 'Promise to bring home fresh berries for two',
        replyExpr: 'blush',
        reply: 'Heehee, you always spoil me! Save the sweetest one to split at sunset.',
      },
    },
    {
      title: 'Ch 6+ · Firefly Pond Stargazing',
      expr: 'shy',
      opening: `The pond water looks like polished ink tonight, and ${state.stats.hybridsDiscovered} rare hybrid${state.stats.hybridsDiscovered === 1 ? '' : 's'} keep the Heart-Tree humming softly. Ready for our mossy blanket?`,
      choiceA: {
        label: 'Lean back and count constellations together',
        replyExpr: 'warm',
        reply: 'See the Gardener’s Cup? I still think it tipped all its starlight straight onto us the night we met.',
      },
      choiceB: {
        label: 'Hold Mei close beneath the cloak',
        replyExpr: 'blush',
        reply: 'Warmest place in all of Cloverhollow Valley... right here beside you.',
      },
    },
    {
      title: 'Ch 6+ · Pressed Flower Keepsake',
      expr: 'surprised',
      opening: `Look, Rowan! I opened my field journal to the blank page I used to leave empty — now it’s bursting with ${state.discoveredCrops.length} sketches, pressed petals, and notes from our life together!`,
      choiceA: {
        label: 'Ask Mei to save a page for next season',
        replyExpr: 'happy',
        reply: 'I saved a hundred pages! One for every Spring blossom, Summer lantern, Autumn scarf, and Winter cocoa night ahead.',
      },
      choiceB: {
        label: 'Whisper that she is the best part of every harvest',
        replyExpr: 'blush',
        reply: 'Oh, Rowan... you still turn my ears Strawberry-red after all this time.',
        bonus: { compost: 1 },
      },
    },
  ];

  const picked = dateEvents[(state.totalDays + state.stats.totalHarvests) % dateEvents.length];

  return {
    id: `mei_date_${state.totalDays}`,
    title: picked.title,
    start: 'd1',
    nodes: {
      d1: {
        speaker: 'mei',
        expression: picked.expr,
        text: picked.opening,
        choices: [
          {
            label: picked.choiceA.label,
            next: 'd2a',
            effects: { hearts: { mei: 40 }, ...(picked.choiceA.bonus ?? {}) },
          },
          {
            label: picked.choiceB.label,
            next: 'd2b',
            effects: { hearts: { mei: 45 }, ...(picked.choiceB.bonus ?? {}) },
          },
        ],
      },
      d2a: {
        speaker: 'mei',
        expression: picked.choiceA.replyExpr,
        text: picked.choiceA.reply,
      },
      d2b: {
        speaker: 'mei',
        expression: picked.choiceB.replyExpr,
        text: picked.choiceB.reply,
      },
    },
  };
}

/**
 * Generates endless dynamic villager visit dialogue after their main story chapters.
 */
export function generateEndlessChat(id: VillagerId, state: GameState): DialogueScript {
  if (id === 'mei') {
    return generateMeiRomanceChat(state);
  }

  const weatherNote =
    state.weather === 'rain'
      ? 'I love how glossy the tilled soil looks under the rain!'
      : `Isn’t ${seasonLabel(state.season)} Day ${state.dayInSeason} of Year ${state.year} just dreamy, Rowan?`;

  const meiNote = state.storyFlags.mei_confession_done
    ? ' You and Mei look straight out of a storybook these days!'
    : ' Mei keeps sneaking glances toward your homestead beds, you know.';

  const lines: Record<Exclude<VillagerId, 'mei'>, Array<{ expr: Expression; text: string }>> = {
    barnaby: [
      { expr: 'proud', text: `${weatherNote} Every bed we build at the homestead makes Cloverhollow Valley ring with life again.` },
      { expr: 'happy', text: state.greenhouseUnlocked ? `That Glass Greenhouse shines like a jewel from my Timber Workshop porch, doesn’t it?${meiNote}` : `Stroll west to my Timber Workshop whenever you’re ready for the Glass Greenhouse!` },
      { expr: 'blush', text: `Here’s a fresh smile and a little boost to keep those tools swinging happy.` },
    ],
    sora: [
      { expr: 'happy', text: `${weatherNote} Oakhaven Market Square just posted fresh prices — step up to the stall counter for surge arrows!` },
      { expr: 'warm', text: `With ${state.heirloomSeeds} Golden Heirloom Seed${state.heirloomSeeds === 1 ? '' : 's'}, traders from the coast are whispering about Rowan.${meiNote}` },
      { expr: 'blush', text: `Always my favorite regular in Oakhaven, starlight — tea mugs are clean whenever you two visit!` },
    ],
    kiki: [
      { expr: 'surprised', text: `${weatherNote} I saw two butterflies racing along the mossy trail to the Heart-Tree Pond just now!` },
      { expr: 'happy', text: `Keep up the cozy work! ${state.villagers.kiki.hearts >= 2 ? 'I’ll sneak water to any thirsty plot I spot!' : 'Let’s hang out more and I’ll help water dry beds!'}` },
      { expr: 'warm', text: `Want to watch the fireflies wake up beside the Heart-Tree tonight?${meiNote}` },
    ],
  };

  const pool = lines[id];
  const pick = pool[(state.totalDays + state.stats.totalHarvests) % pool.length];

  return {
    id: `endless_${id}_${state.totalDays}`,
    title: 'A Cozy Visit',
    start: 'e1',
    nodes: {
      e1: {
        speaker: id,
        expression: pick.expr,
        text: pick.text,
        choices: [
          {
            label: 'Thanks for visiting today!',
            next: 'e2',
            effects: { hearts: { [id]: 25 } },
          },
          {
            label: 'Tell me a little secret!',
            next: 'e2b',
            effects: { hearts: { [id]: 20 }, compost: id === 'kiki' ? 1 : 0, coins: id === 'sora' ? 15 : 0 },
          },
        ],
      },
      e2: {
        speaker: id,
        expression: 'happy',
        text: 'Anytime! May your soil stay rich and your watering can never run dry.',
      },
      e2b: {
        speaker: id,
        expression: 'blush',
        text:
          id === 'barnaby'
            ? 'Secret? Copper Sprinklers from my Timber Workshop water their own bed AND all four touching neighbors.'
            : id === 'sora'
              ? 'Secret? Oakhaven Bulk Contracts always beat regular stall prices — I tucked 15 coins in your tip jar!'
              : 'Secret? I hid an extra scoop of fluffy Heart-Tree moss compost in your backpack!',
      },
    },
  };
}
