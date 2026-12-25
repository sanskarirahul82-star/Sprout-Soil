import introRaw from './scripts/intro.json';
import meiRaw from './scripts/mei.json';
import barnabyRaw from './scripts/barnaby.json';
import soraRaw from './scripts/sora.json';
import kikiRaw from './scripts/kiki.json';
import festivalsRaw from './scripts/festivals.json';
import heartTreeRaw from './scripts/heart_tree.json';
import type {
  DialogueLogEntry,
  Expression,
  GameState,
  PersonalityTrait,
  SeasonId,
  VillagerId,
  VoiceCharacterId,
  WeatherType,
} from '../systems/types';
import { generateEndlessChat } from './endlessStory';

export interface StoryEffects {
  coins?: number;
  compost?: number;
  seeds?: Record<string, number>;
  hearts?: Partial<Record<VillagerId, number>>;
  flag?: string;
  weather?: WeatherType;
  trait?: PersonalityTrait;
}

export interface DialogueChoice {
  label: string;
  next: string;
  effects?: StoryEffects;
  trait?: PersonalityTrait;
}

export interface DialogueNode {
  speaker: VillagerId;
  expression: Expression;
  text: string;
  next?: string;
  choices?: DialogueChoice[];
  effects?: StoryEffects;
  objective?: string;
}

export interface DialogueScript {
  id: string;
  title: string;
  start: string;
  nodes: Record<string, DialogueNode>;
  isCard?: boolean;
}

interface CharacterArc {
  character: VillagerId;
  chapters: Array<{
    chapter: number;
    title: string;
    start: string;
    nodes: Record<string, DialogueNode>;
  }>;
}

export interface StoryQuestObjective {
  chapter: number;
  title: string;
  summary: string;
  location: string;
  target: string;
}

export const MEI_CHAPTER_THRESHOLDS = [1, 2, 3, 4, 5, 6] as const;
export const VILLAGER_CHAPTER_THRESHOLDS = [1, 2, 3, 5] as const;

export const ROMANCE_QUEST_OBJECTIVES: StoryQuestObjective[] = [
  {
    chapter: 1,
    title: 'Revive the Overgrown Soil',
    summary: 'Clear weeds in the center raised bed, plant Turnips, and meet Mei north near the Heart-Tree Pond.',
    location: 'Homestead Garden',
    target: 'mei',
  },
  {
    chapter: 2,
    title: 'Tea at Oakhaven Market',
    summary: 'Grow Mei to ♥2, then walk east to Oakhaven Market Square and talk with Mei for honey-ginger tea.',
    location: 'Oakhaven Market Square',
    target: 'mei',
  },
  {
    chapter: 3,
    title: 'Shelter Under the Heart-Tree',
    summary: 'Reach ♥3 with Mei and walk north toward the Ancient Heart-Tree & Pond before the rain rolls in.',
    location: 'Ancient Heart-Tree & Pond',
    target: 'mei',
  },
  {
    chapter: 4,
    title: 'First Rare Hybrid Bloom',
    summary: 'Plant compatible neighbors (e.g., Meadow Berry + Cobalt Berry) to unlock your first rare hybrid, then reach ♥4 to stargaze with Mei.',
    location: 'Homestead Beds → Heart-Tree Pond',
    target: 'mei',
  },
  {
    chapter: 5,
    title: 'Restore the Heart-Tree',
    summary: 'Reach ♥5 with Mei and visit the Ancient Heart-Tree together to restore its glow and hear her confession.',
    location: 'Ancient Heart-Tree',
    target: 'heart_tree',
  },
  {
    chapter: 6,
    title: 'Every Morning After',
    summary: 'Reach ♥6 with Mei to unlock your cozy endless life together — morning garden visits, tea dates, and seasonal festivals.',
    location: 'Homestead & Cloverhollow Valley',
    target: 'mei',
  },
];

export function getCurrentQuestObjective(state: GameState): StoryQuestObjective {
  const ch = state.villagers.mei.chapter;
  if (ch >= 6 || state.storyFlags.mei_partner) {
    return {
      chapter: 6,
      title: 'Endless Cozy Life Together',
      summary: 'Enjoy seasonal festivals, morning garden visits, stargazing pond dates, and daily letters with Mei.',
      location: 'Cloverhollow Valley',
      target: 'mei',
    };
  }
  const idx = Math.max(0, Math.min(ROMANCE_QUEST_OBJECTIVES.length - 1, ch));
  return ROMANCE_QUEST_OBJECTIVES[idx];
}

const INTRO_SCRIPT = introRaw as unknown as DialogueScript;
const HEART_TREE_SCRIPT = heartTreeRaw as unknown as DialogueScript;
const ARCS: Record<VillagerId, CharacterArc> = {
  mei: meiRaw as unknown as CharacterArc,
  barnaby: barnabyRaw as unknown as CharacterArc,
  sora: soraRaw as unknown as CharacterArc,
  kiki: kikiRaw as unknown as CharacterArc,
};
const FESTIVALS = festivalsRaw as unknown as Record<SeasonId | 'prestige', DialogueScript>;

export interface ActiveDialogueView {
  active: boolean;
  speaker: VillagerId;
  expression: Expression;
  fullText: string;
  visibleText: string;
  isTyping: boolean;
  choices: DialogueChoice[];
  canAdvance: boolean;
  scriptTitle: string;
  isCard?: boolean;
  objective?: string;
}

function emitVoiceBlipEvent(characterId: VoiceCharacterId, char: string, emotion?: Expression): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('sprout:voice-blip', {
      detail: { characterId, char, emotion },
    })
  );
}

const MAX_LOG_ENTRIES = 60;

export class StoryEngine {
  private activeScript: DialogueScript | null = null;
  private currentNodeId: string | null = null;
  private charIndex = 0;
  private typeAccum = 0;
  private readonly charsPerSecond = 44;
  private onEffects: (effects: StoryEffects) => void;
  private onVoiceBlip: (speaker: VillagerId, char?: string, emotion?: Expression) => void;
  private onFinish?: () => void;
  private lastBlipIdx = -1;
  private history: DialogueLogEntry[] = [];

  constructor(
    onEffects: (effects: StoryEffects) => void,
    onVoiceBlip: (speaker: VillagerId, char?: string, emotion?: Expression) => void
  ) {
    this.onEffects = onEffects;
    this.onVoiceBlip = onVoiceBlip;
  }

  public getHistory(): DialogueLogEntry[] {
    return this.history;
  }

  private pushHistory(node: DialogueNode): void {
    if (!this.activeScript || this.activeScript.isCard) return;
    const last = this.history[this.history.length - 1];
    if (last && last.speaker === node.speaker && last.text === node.text) return;
    this.history.push({
      speaker: node.speaker,
      expression: node.expression,
      text: node.text,
      scriptTitle: this.activeScript.title,
    });
    if (this.history.length > MAX_LOG_ENTRIES) {
      this.history.splice(0, this.history.length - MAX_LOG_ENTRIES);
    }
  }

  public isActive(): boolean {
    return this.activeScript !== null && this.currentNodeId !== null;
  }

  public startIntro(onFinish?: () => void): void {
    this.startScript(INTRO_SCRIPT, onFinish);
  }

  public startFestival(season: SeasonId | 'prestige', onFinish?: () => void): void {
    const script = FESTIVALS[season];
    if (script) this.startScript(script, onFinish);
  }

  public startHeartTree(state: GameState, onFinish?: () => void): void {
    if (!state.storyFlags.heart_tree_seen && !state.storyFlags.heart_tree_restored) {
      this.startScript(HEART_TREE_SCRIPT, onFinish);
      return;
    }

    const restored = Boolean(state.storyFlags.heart_tree_restored || state.storyFlags.mei_confession_done);
    const discovered = state.discoveredCrops.length;
    const hybrids = state.stats.hybridsDiscovered;
    const objective = getCurrentQuestObjective(state);

    const glowNote = restored
      ? 'Its restored canopy pours warm emerald-gold light across the pond — every leaf remembers your confession together!'
      : hybrids >= 3
        ? 'Its canopy shimmers bright emerald-gold — the valley’s ancient magic is singing again!'
        : hybrids > 0
          ? `A warm glow climbs the mossy trunk, stirred by the ${hybrids} rare hybrid${hybrids === 1 ? '' : 's'} thriving in your beds.`
          : discovered >= 6
            ? 'Tiny pale lights drift between the boughs. Cross-pollinating neighboring crops may reawaken its full radiance.'
            : 'Its lantern-soft pulse rests quietly beneath the bark, waiting for more blooms to return to Cloverhollow Valley.';

    this.startScript(
      {
        id: `heart_tree_reflect_${state.totalDays}`,
        title: restored ? 'The Restored Heart-Tree' : 'The Ancient Heart-Tree',
        start: 'r1',
        nodes: restored
          ? {
              r1: {
                speaker: 'mei',
                expression: 'warm',
                text: `Year ${state.year} · ${discovered} crops recorded · ${hybrids} hybrid${hybrids === 1 ? '' : 's'} awakened. ${glowNote}`,
                choices: [
                  {
                    label: 'Hold Mei’s hand beside the glowing roots',
                    next: 'r2a',
                    effects: { hearts: { mei: 30 } },
                  },
                  {
                    label: 'Remember getting caught in the rain here',
                    next: 'r2c',
                    effects: { hearts: { mei: 35 } },
                  },
                ],
              },
              r2a: {
                speaker: 'mei',
                expression: 'blush',
                text: 'Even after all this time, sitting beneath these petals with you makes my heart flutter like our very first hello, Rowan.',
              },
              r2c: {
                speaker: 'mei',
                expression: 'shy',
                text: 'Heehee, I still keep that leaf-green cloak folded right by the door — just in case we ever want another cozy storm under these roots.',
              },
            }
          : {
              r1: {
                speaker: 'mei',
                expression: hybrids > 0 ? 'warm' : 'shy',
                text: `Year ${state.year} · ${discovered} crops recorded · ${hybrids} hybrid${hybrids === 1 ? '' : 's'} awakened. ${glowNote}`,
                choices: [
                  {
                    label: 'Rest beside the glowing roots with Mei',
                    next: 'r2a',
                    effects: { hearts: { mei: 20 } },
                  },
                  {
                    label: 'Ask Mei where to go next',
                    next: 'r2b',
                  },
                ],
              },
              r2a: {
                speaker: 'mei',
                expression: 'blush',
                text: 'The breeze through these leaves always feels like the whole valley exhaling happily. Thank you for staying beside me, Rowan.',
              },
              r2b: {
                speaker: 'mei',
                expression: 'happy',
                text: `Next Objective (Ch ${objective.chapter} · ${objective.title}): ${objective.summary} Tip: plant Meadow Berry beside Cobalt Berry or Sunbeam Bloom beside Calm Lavender for hybrids!`,
              },
            },
      },
      onFinish
    );
  }

  public startSignpost(title: string, text: string, onFinish?: () => void): void {
    this.startScript(
      {
        id: `sign_${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        title,
        start: 's1',
        isCard: true,
        nodes: {
          s1: {
            speaker: 'barnaby',
            expression: 'happy',
            text,
          },
        },
      },
      onFinish
    );
  }

  public startVillagerConversation(id: VillagerId, state: GameState, onFinish?: () => void): void {
    const vs = state.villagers[id];
    const arc = ARCS[id];
    const thresholds = id === 'mei' ? MEI_CHAPTER_THRESHOLDS : VILLAGER_CHAPTER_THRESHOLDS;
    const nextChapterIdx = vs.chapter;

    if (arc && nextChapterIdx < arc.chapters.length && vs.hearts >= (thresholds[nextChapterIdx] ?? 1)) {
      // Gentle milestone for Mei Ch 4 (stargazing after first rare hybrid flower; auto-unlocks at ♥5 to prevent soft-locks)
      if (id === 'mei' && nextChapterIdx === 3 && state.stats.hybridsDiscovered < 1 && vs.hearts < 5) {
        this.startScript(
          {
            id: `mei_ch4_hint_${state.totalDays}`,
            title: 'Objective · First Rare Hybrid',
            start: 'h1',
            nodes: {
              h1: {
                speaker: 'mei',
                expression: 'shy',
                text: 'I packed our stargazing blanket by the Heart-Tree Pond already! Let’s wait until our very first rare hybrid flower blooms so we can press it in my journal that night.',
                next: 'h2',
              },
              h2: {
                speaker: 'mei',
                expression: 'warm',
                text: 'Next Objective: Plant Meadow Berry right next to Cobalt Berry (or Sunbeam Bloom beside Calm Lavender) in touching homestead beds — the bees will do the magic! Once it blooms, come right back for Chapter 4.',
                effects: { hearts: { mei: 20 } },
              },
            },
          },
          () => {
            vs.talkedToday = true;
            onFinish?.();
          }
        );
        return;
      }

      const ch = arc.chapters[nextChapterIdx];
      this.startScript(
        {
          id: `${id}_ch_${ch.chapter}`,
          title: ch.title,
          start: ch.start,
          nodes: ch.nodes,
        },
        () => {
          vs.chapter = nextChapterIdx + 1;
          vs.talkedToday = true;
          onFinish?.();
        }
      );
      return;
    }

    // Endless cozy dynamic visit (including Ch 6+ post-story romance dates for Mei)
    const endless = generateEndlessChat(id, state);
    this.startScript(endless, () => {
      vs.talkedToday = true;
      onFinish?.();
    });
  }

  public startScript(script: DialogueScript, onFinish?: () => void): void {
    this.activeScript = script;
    this.currentNodeId = script.start;
    this.charIndex = 0;
    this.typeAccum = 0;
    this.lastBlipIdx = -1;
    this.onFinish = onFinish;
    this.applyCurrentNodeEffects();
  }

  private applyCurrentNodeEffects(): void {
    const node = this.getCurrentNode();
    if (!node) return;
    this.pushHistory(node);
    if (node.effects) {
      this.onEffects(node.effects);
    }
  }

  private getCurrentNode(): DialogueNode | null {
    if (!this.activeScript || !this.currentNodeId) return null;
    return this.activeScript.nodes[this.currentNodeId] ?? null;
  }

  public update(dt: number): boolean {
    const node = this.getCurrentNode();
    if (!node) return false;
    if (this.charIndex >= node.text.length) return false;

    this.typeAccum += dt * this.charsPerSecond;
    const nextIdx = Math.min(node.text.length, Math.floor(this.typeAccum));
    if (nextIdx !== this.charIndex) {
      this.charIndex = nextIdx;
      const ch = node.text[this.charIndex - 1];
      if (ch && /[a-zA-Z0-9?]/.test(ch) && this.charIndex - this.lastBlipIdx >= 2) {
        this.lastBlipIdx = this.charIndex;
        // Emit window event AND invoke direct callback (audio.ts rate-limits so only one blip plays)
        emitVoiceBlipEvent(node.speaker, ch, node.expression);
        this.onVoiceBlip(node.speaker, ch, node.expression);
      }
      return true;
    }
    return false;
  }

  /** Tap-to-complete typewriter, or tap again to advance to next node / close. */
  public advance(): void {
    const node = this.getCurrentNode();
    if (!node || !this.activeScript) return;

    if (this.charIndex < node.text.length) {
      this.charIndex = node.text.length;
      return;
    }

    // Wait if branching choices are visible
    if (node.choices && node.choices.length > 0) return;

    if (node.next && this.activeScript.nodes[node.next]) {
      this.currentNodeId = node.next;
      this.charIndex = 0;
      this.typeAccum = 0;
      this.lastBlipIdx = -1;
      this.applyCurrentNodeEffects();
    } else {
      this.close();
    }
  }

  public choose(index: number): void {
    const node = this.getCurrentNode();
    if (!node || !this.activeScript || !node.choices) return;
    const choice = node.choices[index];
    if (!choice) return;

    // Gentle Rowan voice blip when selecting a player dialogue choice
    const firstChar = choice.label.match(/[a-zA-Z0-9]/)?.[0] ?? 'a';
    emitVoiceBlipEvent('rowan', firstChar, 'happy');

    const trait = choice.trait ?? choice.effects?.trait;
    if (choice.effects) {
      this.onEffects({ ...choice.effects, trait });
    } else if (trait) {
      this.onEffects({ trait });
    }

    if (choice.next && this.activeScript.nodes[choice.next]) {
      this.currentNodeId = choice.next;
      this.charIndex = 0;
      this.typeAccum = 0;
      this.lastBlipIdx = -1;
      this.applyCurrentNodeEffects();
    } else {
      this.close();
    }
  }

  public close(): void {
    const cb = this.onFinish;
    this.activeScript = null;
    this.currentNodeId = null;
    this.charIndex = 0;
    this.onFinish = undefined;
    cb?.();
  }

  public getView(): ActiveDialogueView | null {
    const node = this.getCurrentNode();
    if (!node || !this.activeScript) return null;
    const isTyping = this.charIndex < node.text.length;
    return {
      active: true,
      speaker: node.speaker,
      expression: node.expression,
      fullText: node.text,
      visibleText: node.text.slice(0, this.charIndex),
      isTyping,
      choices: !isTyping && node.choices ? node.choices : [],
      canAdvance: !isTyping && (!node.choices || node.choices.length === 0),
      scriptTitle: this.activeScript.title,
      isCard: Boolean(this.activeScript.isCard),
      objective: node.objective,
    };
  }
}
