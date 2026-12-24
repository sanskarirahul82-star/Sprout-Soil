import { seasonLabel } from '../systems/state';
import type { Expression, GameState, LetterEntry, VillagerId } from '../systems/types';
import type { DialogueScript } from './storyEngine';

const OPENINGS: Record<VillagerId, string[]> = {
  mei: [
    'The morning dew on the raised beds looked like tiny glass beads today.',
    'I pressed another clover leaf in my journal while thinking of your garden.',
    'The honeybees were humming a particularly cheerful tune near row one.',
  ],
  barnaby: [
    'The windmill sails caught a crisp breeze before breakfast this morning!',
    'I sanded an extra peg for the fence while admiring how tidy your beds look.',
    'Nothing beats a warm mug of cider after inspecting sturdy cedar woodwork.',
  ],
  sora: [
    'Two traveling bakers stopped by my awning asking about Cloverhollow produce!',
    'The market ledger is buzzing today — keep an eye on those rising trend arrows.',
    'A lantern-maker from the harbor sent compliments on your valley’s blossoms.',
  ],
  kiki: [
    'I chased a pastel butterfly all the way from the pond to the wishing well!',
    'Found the fluffiest moss cushion under the pine trees during my morning walk.',
    'The frogs near the lily pads swore tonight will be wonderful for fireflies!',
  ],
};

const CLOSINGS: Record<VillagerId, string[]> = {
  mei: ['May every sprout turn gently toward the light.', 'Always cheering for your next hybrid!'],
  barnaby: ['Holler anytime you want another upgrade raised!', 'Keep up the grand work, neighbor.'],
  sora: ['Swing by the stall for tea whenever you wish.', 'Here’s to golden coins and sunset chats.'],
  kiki: ['Save me a peek at your prettiest bloom today!', 'High-five from the mossy trail!'],
};

const SUBJECTS: Record<VillagerId, string[]> = {
  mei: ['Notes From the Meadow', 'Pressed Petal Postcard', 'Pollen Forecast'],
  barnaby: ['Sawdust & Sunshine', 'Windmill Tune-Up', 'Morning Cider Note'],
  sora: ['Caravan Rumors', 'Tea & Market News', 'A Small Merchant Gift'],
  kiki: ['Pond Frog Report!', 'Forager’s Pocket Find', 'Firefly Update!'],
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
      ? `Folks still whisper about the ${state.stats.hybridsDiscovered} rare hybrid${state.stats.hybridsDiscovered > 1 ? 's' : ''} you've coaxed into bloom!`
      : `You've already gathered ${state.stats.totalHarvests} cozy harvests — Cloverhollow feels brighter every day.`;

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
      : `Isn’t ${seasonLabel(state.season)} Day ${state.dayInSeason} of Year ${state.year} just dreamy?`;

  const lines: Record<VillagerId, Array<{ expr: Expression; text: string }>> = {
    mei: [
      { expr: 'happy', text: `${weatherNote} Have you tried pairing Meadow Berry beside Cobalt Berry lately?` },
      { expr: 'thoughtful', text: `You’ve discovered ${state.discoveredCrops.length} crops in the Almanac so far! My notebook is practically bursting.` },
      { expr: 'blush', text: `Dropping by just to admire the sprouts together makes my whole afternoon softer.` },
    ],
    barnaby: [
      { expr: 'proud', text: `${weatherNote} Every bed you build makes this old valley ring with life again.` },
      { expr: 'happy', text: state.greenhouseUnlocked ? `That Glass Greenhouse shines like a jewel in the morning sun, doesn’t it?` : `Whenever you’re ready for the Glass Greenhouse, just give me the word!` },
      { expr: 'blush', text: `Here’s a fresh smile and a little boost to keep those tools swinging happy.` },
    ],
    sora: [
      { expr: 'happy', text: `${weatherNote} The village market prices just refreshed — check for golden surge arrows!` },
      { expr: 'proud', text: `With ${state.heirloomSeeds} Golden Heirloom Seed${state.heirloomSeeds === 1 ? '' : 's'}, traders from the coast are taking notice.` },
      { expr: 'blush', text: `Always my favorite stop on the road, starlight.` },
    ],
    kiki: [
      { expr: 'surprised', text: `${weatherNote} I saw two butterflies racing over the wishing well just now!` },
      { expr: 'happy', text: `Keep up the cozy work! ${state.villagers.kiki.hearts >= 2 ? 'I’ll sneak water to any thirsty plot I spot!' : 'Let’s hang out more and I’ll help water dry beds!'}` },
      { expr: 'blush', text: `Want to make a wish when the fireflies come out tonight?` },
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
            ? 'Secret? Sunflower next to Lavender births iridescent Sunblossom seeds!'
            : id === 'barnaby'
              ? 'Secret? Copper Sprinklers water their own bed AND all four touching neighbors.'
              : id === 'sora'
                ? 'Secret? Neighbor Bulk Contracts always beat regular stall prices — I tucked 15 coins in your tip jar!'
                : 'Secret? I hid an extra scoop of fluffy forest compost in your apron pocket!',
      },
    },
  };
}
