import { seasonLabel } from '../systems/state';
import type { Expression, GameState, LetterEntry, VillagerId } from '../systems/types';
import type { DialogueScript } from './storyEngine';

const OPENINGS: Record<VillagerId, string[]> = {
  mei: [
    'The morning dew on the homestead beds glowed softly beneath the Ancient Heart-Tree’s breeze.',
    'I pressed another clover leaf in my journal while measuring the faint shimmer near the Heart-Tree roots.',
    'The honeybees were humming a gentle tune all the way down from the north pond to row one.',
  ],
  barnaby: [
    'My Timber Workshop west of your garden caught a crisp cedar breeze before breakfast!',
    'I sanded an extra peg on my workbench while admiring how sturdy Rowan’s homestead beds look.',
    'Nothing beats a warm mug of cider after framing cedar planks over at the workshop.',
  ],
  sora: [
    'Two traveling bakers stopped by Oakhaven Market Square asking about Rowan’s produce!',
    'The stall ledger is buzzing in Oakhaven today — stroll east whenever trend arrows climb.',
    'A lantern-maker from the harbor sent compliments on Cloverhollow Valley’s glowing blossoms.',
  ],
  kiki: [
    'I chased a pastel butterfly all the way along the mossy trail from the Heart-Tree Pond!',
    'Found the fluffiest moss cushion beside the little wooden footbridge this morning.',
    'The frogs near the Heart-Tree Pond swore tonight will be wonderful for fireflies!',
  ],
};

const CLOSINGS: Record<VillagerId, string[]> = {
  mei: ['May the Heart-Tree glow brighter with every sprout you tend.', 'Always cheering for your next hybrid, Rowan!'],
  barnaby: ['Walk west to the Timber Workshop anytime you want another upgrade raised!', 'Keep up the grand work, Rowan.'],
  sora: ['Stroll over to my stall in Oakhaven Market Square for tea anytime.', 'Here’s to golden coins and sunset chats, Rowan.'],
  kiki: ['Save me a peek at your prettiest bloom today!', 'High-five from the mossy Heart-Tree trail!'],
};

const SUBJECTS: Record<VillagerId, string[]> = {
  mei: ['Notes From the Heart-Tree', 'Pressed Petal Postcard', 'Fading Glow Readings'],
  barnaby: ['Timber Workshop Notes', 'Windmill Tune-Up', 'Morning Cider Note'],
  sora: ['Oakhaven Caravan Rumors', 'Tea & Market News', 'A Small Merchant Gift'],
  kiki: ['Heart-Tree Pond Report!', 'Forager’s Pocket Find', 'Firefly Trail Update!'],
};

/**
 * Generates cozy endless letters referencing the player's actual Year, Season,
 * harvests, hybrids discovered, and weather so the story never runs dry.
 */
export function generateDailyLetter(state: GameState): LetterEntry {
  const vids: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];
  const from = vids[(state.totalDays + state.year) % vids.length];
  const open = OPENINGS[from][state.totalDays % OPENINGS[from].length];
  const close = CLOSINGS[from][(state.totalDays + 1) % CLOSINGS[from].length];
  const subject = SUBJECTS[from][state.totalDays % SUBJECTS[from].length];

  const weatherLine =
    state.weather === 'rain'
      ? 'This soft rain is doing half the watering for us — listen to it pattering on the awning!'
      : `The ${state.season} sky is shining softly over Year ${state.year}.`;

  const progressLine =
    state.stats.hybridsDiscovered > 0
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
 * Generates endless dynamic villager visit dialogue after their 4 main story chapters.
 */
export function generateEndlessChat(id: VillagerId, state: GameState): DialogueScript {
  const weatherNote =
    state.weather === 'rain'
      ? 'I love how glossy the tilled soil looks under the rain!'
      : `Isn’t ${seasonLabel(state.season)} Day ${state.dayInSeason} of Year ${state.year} just dreamy, Rowan?`;

  const lines: Record<VillagerId, Array<{ expr: Expression; text: string }>> = {
    mei: [
      { expr: 'happy', text: `${weatherNote} The Heart-Tree’s bark hums softly whenever you pair Meadow Berry beside Cobalt Berry!` },
      { expr: 'thoughtful', text: `You’ve recorded ${state.discoveredCrops.length} crops in the Almanac! Each new root seems to slow the valley’s fading magic.` },
      { expr: 'blush', text: `Sharing a quiet moment by the Heart-Tree Pond with you makes my whole afternoon softer.` },
    ],
    barnaby: [
      { expr: 'proud', text: `${weatherNote} Every bed we build at the homestead makes Cloverhollow Valley ring with life again.` },
      { expr: 'happy', text: state.greenhouseUnlocked ? `That Glass Greenhouse shines like a jewel from my Timber Workshop porch, doesn’t it?` : `Stroll west to my Timber Workshop whenever you’re ready for the Glass Greenhouse!` },
      { expr: 'blush', text: `Here’s a fresh smile and a little boost to keep those tools swinging happy.` },
    ],
    sora: [
      { expr: 'happy', text: `${weatherNote} Oakhaven Market Square just posted fresh prices — step up to the stall counter for surge arrows!` },
      { expr: 'proud', text: `With ${state.heirloomSeeds} Golden Heirloom Seed${state.heirloomSeeds === 1 ? '' : 's'}, traders from the coast are whispering about Rowan.` },
      { expr: 'blush', text: `Always my favorite regular in Oakhaven, starlight.` },
    ],
    kiki: [
      { expr: 'surprised', text: `${weatherNote} I saw two butterflies racing along the mossy trail to the Heart-Tree Pond just now!` },
      { expr: 'happy', text: `Keep up the cozy work! ${state.villagers.kiki.hearts >= 2 ? 'I’ll sneak water to any thirsty plot I spot!' : 'Let’s hang out more and I’ll help water dry beds!'}` },
      { expr: 'blush', text: `Want to watch the fireflies wake up beside the Heart-Tree tonight?` },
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
          id === 'mei'
            ? 'Secret? Sunflower next to Lavender births Sunblossom seeds — the Heart-Tree glows brightest near rare blooms!'
            : id === 'barnaby'
              ? 'Secret? Copper Sprinklers from my Timber Workshop water their own bed AND all four touching neighbors.'
              : id === 'sora'
                ? 'Secret? Oakhaven Bulk Contracts always beat regular stall prices — I tucked 15 coins in your tip jar!'
                : 'Secret? I hid an extra scoop of fluffy Heart-Tree moss compost in your backpack!',
      },
    },
  };
}
