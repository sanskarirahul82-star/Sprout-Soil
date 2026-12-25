import { getCrop } from '../crops/cropData';
import { getPantryItem, isHybridFlower } from '../systems/phase2Data';
import { getDominantTrait, seasonLabel } from '../systems/state';
import type { Expression, GameState, LetterEntry, VillagerId } from '../systems/types';
import { VILLAGERS } from './characters';
import type { DialogueScript } from './storyEngine';

export interface JournalPageDef {
  id: string;
  pageNumber: number;
  title: string;
  seasonNote: string;
  body: string;
  hint: string;
  isUnlocked: (state: GameState) => boolean;
}

export const GRANDMOTHER_JOURNAL_PAGES: JournalPageDef[] = [
  {
    id: 'page_1',
    pageNumber: 1,
    title: 'First Seeds in the Hollow',
    seasonNote: 'Spring · Many Years Ago',
    body: 'Whoever reads this next: do not rush the overgrown bed. Pull every stubborn root by hand, breathe in the wet cedar dirt, and listen. Cloverhollow remembers kindness far longer than it remembers footprints.',
    hint: 'Available from the start.',
    isUnlocked: () => true,
  },
  {
    id: 'page_2',
    pageNumber: 2,
    title: 'Mei’s Little Paper Boat',
    seasonNote: 'Spring · Rainy Afternoon',
    body: 'Little Mei folded a field note into a boat and sailed it across the Heart-Tree Pond today. She claims she is too nervous to speak to newcomers, yet she spent two hours lining up dry spare teacups on the porch rail "just in case."',
    hint: 'Harvest your first crop to discover.',
    isUnlocked: (state) => state.stats.totalHarvests >= 1,
  },
  {
    id: 'page_3',
    pageNumber: 3,
    title: 'Oakhaven Honey-Ginger Recipe',
    seasonNote: 'Summer · Market Morning',
    body: 'Two spoonfuls of meadow honey, a thumb of crushed ginger, and one calm sprig of chamomile. Brew slowly when your hands are cold from weeding — it always loosens shy smiles under Sora’s striped awning.',
    hint: 'Reach ♥2 with Mei.',
    isUnlocked: (state) => state.villagers.mei.hearts >= 2,
  },
  {
    id: 'page_4',
    pageNumber: 4,
    title: 'When Friendly Crops Whisper',
    seasonNote: 'Summer · Bee Hour',
    body: 'Never plant berries and blossoms as lonely islands. Meadow Berry beside Cobalt Berry invites quiet magic from the bees; Sunbeam Bloom beside Calm Lavender wakes petals that glow after dusk. The soil loves good company.',
    hint: 'Discover at least 7 crops or plant a flower.',
    isUnlocked: (state) =>
      state.discoveredCrops.length >= 7 ||
      (state.harvested.sunflower ?? 0) > 0 ||
      (state.harvested.lavender ?? 0) > 0 ||
      (state.harvested.tulip ?? 0) > 0,
  },
  {
    id: 'page_5',
    pageNumber: 5,
    title: 'Shelter Beneath the Roots',
    seasonNote: 'Autumn · Storm Notes',
    body: 'I told Mei once that the Heart-Tree bends lower during rainstorms so two people can share a single cloak without getting soaked. She turned the color of a ripe radish and accused me of inventing folklore. (I was not.)',
    hint: 'Reach ♥3 with Mei or finish Ch 2.',
    isUnlocked: (state) => state.villagers.mei.hearts >= 3 || Boolean(state.storyFlags.romance_ch2_done),
  },
  {
    id: 'page_6',
    pageNumber: 6,
    title: 'The Gardener’s Cup',
    seasonNote: 'Autumn · Clear Midnight',
    body: 'Above the pine ridge sits a tiny tilted arc of stars I named the Gardener’s Cup. On nights when the valley wakes a rare hybrid flower, its glow rises straight up from the pond and meets the sky halfway.',
    hint: 'Discover your first rare hybrid flower.',
    isUnlocked: (state) => state.stats.hybridsDiscovered >= 1,
  },
  {
    id: 'page_7',
    pageNumber: 7,
    title: 'Why the Tree Faded',
    seasonNote: 'Winter · Hearth Entry',
    body: 'The Ancient Heart-Tree never died — it only waited. Magic like that does not wake for a single pair of hands. It wakes when someone new decides to stay, and when someone who was afraid learns to open her heart again.',
    hint: 'Reach ♥5 with Mei or visit the Heart-Tree.',
    isUnlocked: (state) =>
      state.villagers.mei.hearts >= 5 ||
      Boolean(state.storyFlags.heart_tree_restored) ||
      Boolean(state.storyFlags.mei_confession_done),
  },
  {
    id: 'page_8',
    pageNumber: 8,
    title: 'The Blank Page Left Behind',
    seasonNote: 'Final Page · Folded Ribbon',
    body: 'I left this last page empty for you, Rowan, and for whoever shares your morning tea. Fill it with crooked pressed clovers, muddy boots by the door, and soft laughter carried across the valley. — With all my love, Grandmother.',
    hint: 'Complete Year 1 or restore the Heart-Tree with Mei.',
    isUnlocked: (state) =>
      state.year >= 2 ||
      Boolean(state.storyFlags.mei_partner) ||
      Boolean(state.storyFlags.mei_confession_done) ||
      state.villagers.mei.chapter >= 5,
  },
];

/**
 * Checks all Grandmother's Journal pages and appends newly unlocked page IDs
 * into `state.unlockedJournalPages`. Returns the newly unlocked definitions.
 */
export function checkAndUnlockJournalPages(state: GameState): JournalPageDef[] {
  if (!Array.isArray(state.unlockedJournalPages)) {
    state.unlockedJournalPages = ['page_1'];
  }
  const newlyUnlocked: JournalPageDef[] = [];
  for (const page of GRANDMOTHER_JOURNAL_PAGES) {
    if (!state.unlockedJournalPages.includes(page.id) && page.isUnlocked(state)) {
      state.unlockedJournalPages.push(page.id);
      newlyUnlocked.push(page);
    }
  }
  return newlyUnlocked;
}

interface MilestoneLetterDef {
  id: string;
  from: VillagerId;
  subject: string;
  body: string;
  signOff: string;
  reward?: LetterEntry['reward'];
  condition: (state: GameState) => boolean;
}

const COLLECTIBLE_MILESTONE_LETTERS: MilestoneLetterDef[] = [
  {
    id: 'story_mei_first_bloom',
    from: 'mei',
    subject: 'You Woke the First Bed!',
    body: 'I tried to keep my voice steady when I walked past your fence, but I’m writing this before I lose my nerve: seeing green sprouts in that forgotten dirt made my whole chest feel sunny again. Thank you for trying, Rowan.',
    signOff: 'Folded twice, Mei',
    reward: { seeds: { tulip: 2 }, hearts: 20 },
    condition: (state) => state.stats.totalHarvests >= 2,
  },
  {
    id: 'story_barnaby_porch',
    from: 'barnaby',
    subject: 'A Proper Neighbor’s Welcome',
    body: 'Walked past your beds carrying cedar beams this morning and nearly dropped the lot — place looks lively already! Even Mei smiled twice on the road up north. Drop by my workshop west anytime you need a sturdy bed or sprinkler.',
    signOff: 'Sawdust & cheer, Barnaby',
    reward: { coins: 35, hearts: 15 },
    condition: (state) => state.stats.totalHarvests >= 4 || state.villagers.barnaby.hearts >= 2,
  },
  {
    id: 'story_mei_tea_memory',
    from: 'mei',
    subject: 'Still Thinking About That Tea',
    body: 'My glasses are finally unfogged, and I owe you an apology for spilling ginger tea on the saucer. I tucked a spare sprig of Calm Lavender into this envelope — it smells like quiet afternoons when nobody has to rush.',
    signOff: 'Blushing a little, Mei',
    reward: { seeds: { lavender: 2 }, hearts: 25 },
    condition: (state) => state.villagers.mei.hearts >= 2 || Boolean(state.storyFlags.romance_ch2_done),
  },
  {
    id: 'story_sora_rumor',
    from: 'sora',
    subject: 'Totally Innocent Market Notes',
    body: 'Purely as a merchant, I feel obligated to report that honey-ginger tea sales double whenever a certain newcomer walks into Oakhaven Market Square beside a certain flustered botanist. Keep it up, starlight — I’m keeping the good mugs warm!',
    signOff: 'With a wink, Sora',
    reward: { coins: 45, hearts: 20 },
    condition: (state) => state.villagers.mei.hearts >= 3 || state.villagers.sora.hearts >= 2,
  },
  {
    id: 'story_kiki_fireflies',
    from: 'kiki',
    subject: 'Secret Pond Report!!',
    body: 'EMERGENCY: The frogs by the Heart-Tree Pond voted you and Mei "Cutest Couple Most Likely To Pretend They Aren’t Holding Hands." I pressed a moss leaf in here for good luck. Go find more shiny hybrids!',
    signOff: 'Muddy boots, Kiki',
    reward: { compost: 2, hearts: 20 },
    condition: (state) => state.stats.hybridsDiscovered >= 1 || state.villagers.kiki.hearts >= 2,
  },
  {
    id: 'story_mei_after_confession',
    from: 'mei',
    subject: 'For Every Morning After',
    body: 'I still trace the edge of the ribbon in Grandmother’s journal whenever the morning breeze comes through my window. Thank you for staying, Rowan — not just for the valley, but for me. I saved a sunny spot by the pond for us today.',
    signOff: 'Always yours, Mei',
    reward: { coins: 75, seeds: { moonberry: 1 }, hearts: 35 },
    condition: (state) => Boolean(state.storyFlags.mei_confession_done) || state.villagers.mei.chapter >= 5,
  },
];

/**
 * Delivers any unlocked collectible handwritten milestone letters not yet in `state.letters`.
 */
export function checkAndDeliverMilestoneLetters(state: GameState): LetterEntry[] {
  const delivered: LetterEntry[] = [];
  for (const def of COLLECTIBLE_MILESTONE_LETTERS) {
    if (!state.letters.some((l) => l.id === def.id) && def.condition(state)) {
      const entry: LetterEntry = {
        id: def.id,
        from: def.from,
        subject: def.subject,
        body: def.body,
        dayStamp: `Year ${state.year} · ${seasonLabel(state.season)} ${state.dayInSeason}`,
        read: false,
        reward: def.reward,
        rewardClaimed: false,
        handwritten: true,
        signOff: def.signOff,
        isStoryLetter: true,
      };
      state.letters.push(entry);
      delivered.push(entry);
    }
  }
  return delivered;
}

export type GiftItemSource = 'crop' | 'pantry';
export type GiftKind = 'hybrid' | 'tea' | 'flower' | 'crop' | 'pantry';

export interface GiftSelection {
  id: string;
  source: GiftItemSource;
  name: string;
  kind: GiftKind;
  color: string;
  qty: number;
  isFavorite: boolean;
}

const TEA_ITEM_IDS = new Set(['aromatic_tea', 'herbal_tea_cup']);
const FLOWER_CROP_IDS = new Set([
  'sunflower',
  'lavender',
  'tulip',
  'rose',
  'aurora_tulip',
  'crimson_lotus',
  'sunblossom',
  'trufflerose',
]);

export function isTeaItem(itemId: string): boolean {
  return TEA_ITEM_IDS.has(itemId);
}

export function isFlowerCrop(itemId: string): boolean {
  const def = getCrop(itemId);
  return FLOWER_CROP_IDS.has(itemId) || def?.category === 'flower';
}

export function getGiftKind(itemId: string, source: GiftItemSource): GiftKind {
  if (source === 'pantry' && isTeaItem(itemId)) return 'tea';
  if (isHybridFlower(itemId) || getCrop(itemId)?.isHybrid) return 'hybrid';
  if (isFlowerCrop(itemId)) return 'flower';
  return source === 'pantry' ? 'pantry' : 'crop';
}

export function getAllGiftableItems(state: GameState, targetVillager?: VillagerId): GiftSelection[] {
  const items: GiftSelection[] = [];
  const favSet = targetVillager ? new Set(VILLAGERS[targetVillager].favoriteCrops) : new Set<string>();

  for (const [id, qty] of Object.entries(state.harvested)) {
    if (qty <= 0) continue;
    const def = getCrop(id);
    if (!def) continue;
    items.push({
      id,
      source: 'crop',
      name: def.name,
      kind: getGiftKind(id, 'crop'),
      color: def.primaryColor,
      qty,
      isFavorite: favSet.has(id) || (targetVillager === 'mei' && (isHybridFlower(id) || isFlowerCrop(id))),
    });
  }

  for (const [id, qty] of Object.entries(state.pantry ?? {})) {
    if (qty <= 0) continue;
    const def = getPantryItem(id);
    if (!def) continue;
    const isLovedByTarget = targetVillager ? Boolean(def.lovedBy?.includes(targetVillager)) : false;
    items.push({
      id,
      source: 'pantry',
      name: def.name,
      kind: getGiftKind(id, 'pantry'),
      color: def.color,
      qty,
      isFavorite: isLovedByTarget || (targetVillager === 'mei' && isTeaItem(id)),
    });
  }

  return items;
}

export function findBestGiftForVillager(villagerId: VillagerId, state: GameState): GiftSelection | null {
  const all = getAllGiftableItems(state, villagerId);
  if (all.length === 0) return null;

  // Respect player's explicitly held gift first
  if (state.heldGiftCropId) {
    const held = all.find((item) => item.id === state.heldGiftCropId);
    if (held) return held;
  }

  // Priority for Mei: hybrid > tea > flower > favorite > any
  if (villagerId === 'mei') {
    const score = (g: GiftSelection): number => {
      if (g.kind === 'hybrid') return 5;
      if (g.kind === 'tea') return 4;
      if (g.kind === 'flower') return 3;
      if (g.isFavorite) return 2;
      return 1;
    };
    return [...all].sort((a, b) => score(b) - score(a))[0];
  }

  const fav = all.find((g) => g.isFavorite);
  return fav ?? all[0];
}

export function consumeGiftItem(state: GameState, gift: GiftSelection): void {
  if (gift.source === 'crop') {
    state.harvested[gift.id] = (state.harvested[gift.id] ?? 0) - 1;
    if (state.harvested[gift.id] <= 0) delete state.harvested[gift.id];
    if (state.heldGiftCropId === gift.id && !(state.harvested[gift.id] > 0)) {
      state.heldGiftCropId = null;
    }
  } else {
    state.pantry[gift.id] = (state.pantry[gift.id] ?? 0) - 1;
    if (state.pantry[gift.id] <= 0) delete state.pantry[gift.id];
    if (state.heldGiftCropId === gift.id && !(state.pantry[gift.id] > 0)) {
      state.heldGiftCropId = null;
    }
  }
}

export function calculateGiftXp(villagerId: VillagerId, gift: GiftSelection): number {
  if (villagerId === 'mei') {
    if (gift.kind === 'hybrid') return 125;
    if (gift.kind === 'tea') return 100;
    if (gift.kind === 'flower') return 85;
    if (gift.isFavorite) return 80;
    return 50;
  }
  if (gift.kind === 'hybrid') return 95;
  if (gift.isFavorite) return 85;
  return 45;
}

/**
 * Generates a unique, cozy reaction dialogue script when Rowan gifts an item
 * (flowers, tea, hybrids, or crops) to Mei or another villager.
 */
export function buildGiftDialogueScript(
  villagerId: VillagerId,
  gift: GiftSelection,
  state: GameState
): DialogueScript {
  const profile = VILLAGERS[villagerId];
  const dominant = getDominantTrait(state);

  if (villagerId === 'mei') {
    let expr: Expression = 'happy';
    let text = `Oh! A ${gift.name} for me? You always think of the sweetest little things, Rowan.`;
    let followExpr: Expression = 'warm';
    let followText = 'I’ll keep this safe right beside my field notes. Thank you for making my morning brighter.';

    if (gift.kind === 'hybrid') {
      expr = 'blush';
      text = `W-wait... is that a real ${gift.name}?! Rowan, it’s glowing right in your hands! You shouldn’t just casually give away a rare hybrid like this — my heart is pounding so fast my glasses fogged up!`;
      followExpr = 'shy';
      followText =
        dominant === 'bold'
          ? 'And of course you handed it to me so boldly... you really know how to turn my ears strawberry-red.'
          : dominant === 'teasing'
            ? 'Don’t give me that knowing grin either! You’re dangerous when you tease me with flowers.'
            : dominant === 'shy'
              ? 'We’re both getting shy over a flower, aren’t we? Let’s press one petal in my journal together.'
              : 'I’ll press a tiny petal between my favorite pages and treasure it forever.';
    } else if (gift.kind === 'tea') {
      expr = 'blush';
      text = `Oh... warm ${gift.name}? For me? *holds the cup with both hands* It smells like honey and quiet mornings... You really pay attention, don’t you, Rowan?`;
      followExpr = 'happy';
      followText =
        dominant === 'bold'
          ? 'Leave it to you to sweep in with tea and steal all my composure before noon!'
          : dominant === 'teasing'
            ? 'Hmph, making tea this sweet should be illegal if you’re going to smirk like that.'
            : dominant === 'shy'
              ? 'Thank you for sharing something quiet with me... it feels like sitting under the Heart-Tree rain again.'
              : 'Come sit on the rail for a minute — the valley feels softer when we share a cup.';
    } else if (gift.kind === 'flower') {
      expr = 'blush';
      text = `A ${gift.name}...?! *tucks a loose strand of hair behind her ear* Eep, the petals match the shade of my notebook ribbon! Thank you, Rowan.`;
      followExpr = 'warm';
      followText =
        dominant === 'bold'
          ? 'You always hand over flowers so effortlessly — my poor heart never stands a chance!'
          : dominant === 'teasing'
            ? 'Are you trying to fluster the village botanist on purpose? Because it’s working...'
            : dominant === 'shy'
              ? 'I... I really like how gentle you are when you bring flowers over.'
              : 'I’ll put it in the glass jar right on my windowsill so I see it every morning.';
    } else if (gift.isFavorite) {
      expr = 'happy';
      text = `Oh! ${gift.name} is one of my very favorites! You must have noticed me scribbling notes about it in the meadow.`;
      followExpr = 'blush';
      followText = 'Thank you, Rowan. Being noticed by you makes me happier than I know how to say.';
    }

    return {
      id: `gift_mei_${gift.id}_${state.totalDays}`,
      title: `Daily Gift · ${gift.name}`,
      start: 'g1',
      nodes: {
        g1: {
          speaker: 'mei',
          expression: expr,
          text,
          next: 'g2',
        },
        g2: {
          speaker: 'mei',
          expression: followExpr,
          text: followText,
        },
      },
    };
  }

  // Other villagers
  const otherExpr: Expression = gift.isFavorite || gift.kind === 'hybrid' ? 'surprised' : 'happy';
  const otherText =
    villagerId === 'barnaby'
      ? `Well, butter my sawdust! A fresh ${gift.name}? Much obliged, Rowan — makes the Timber Workshop feel mighty neighborly!`
      : villagerId === 'sora'
        ? `Ooh, a ${gift.name} just for me, starlight? You’re spoiling Oakhaven’s favorite merchant — I’ll save the cleanest tea mug for you!`
        : `Whoa, a ${gift.name}!! Thank you, thank you, Rowan! I’m totally showing the frogs by the Heart-Tree Pond!`;

  return {
    id: `gift_${villagerId}_${gift.id}_${state.totalDays}`,
    title: `Daily Gift · ${profile.name}`,
    start: 'g1',
    nodes: {
      g1: {
        speaker: villagerId,
        expression: otherExpr,
        text: otherText,
      },
    },
  };
}
