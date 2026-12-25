import introRaw from './scripts/intro.json';
import meiRaw from './scripts/mei.json';
import barnabyRaw from './scripts/barnaby.json';
import soraRaw from './scripts/sora.json';
import kikiRaw from './scripts/kiki.json';
import festivalsRaw from './scripts/festivals.json';
import heartTreeRaw from './scripts/heart_tree.json';
import type { Expression, GameState, SeasonId, VillagerId, WeatherType } from '../systems/types';
import { generateEndlessChat } from './endlessStory';

export interface StoryEffects {
  coins?: number;
  compost?: number;
  seeds?: Record<string, number>;
  hearts?: Partial<Record<VillagerId, number>>;
  flag?: string;
  weather?: WeatherType;
}

export interface DialogueChoice {
  label: string;
  next: string;
  effects?: StoryEffects;
}

export interface DialogueNode {
  speaker: VillagerId;
  expression: Expression;
  text: string;
  next?: string;
  choices?: DialogueChoice[];
  effects?: StoryEffects;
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
}

export class StoryEngine {
  private activeScript: DialogueScript | null = null;
  private currentNodeId: string | null = null;
  private charIndex = 0;
  private typeAccum = 0;
  private readonly charsPerSecond = 44;
  private onEffects: (effects: StoryEffects) => void;
  private onVoiceBlip: (speaker: VillagerId) => void;
  private onFinish?: () => void;
  private lastBlipIdx = -1;

  constructor(
    onEffects: (effects: StoryEffects) => void,
    onVoiceBlip: (speaker: VillagerId) => void
  ) {
    this.onEffects = onEffects;
    this.onVoiceBlip = onVoiceBlip;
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
    if (!state.storyFlags.heart_tree_seen) {
      this.startScript(HEART_TREE_SCRIPT, onFinish);
      return;
    }

    const discovered = state.discoveredCrops.length;
    const hybrids = state.stats.hybridsDiscovered;
    const glowNote =
      hybrids >= 3
        ? 'Its canopy shimmers bright emerald-gold — the valley’s ancient magic is singing again!'
        : hybrids > 0
          ? `A warm glow climbs the mossy trunk, stirred by the ${hybrids} rare hybrid${hybrids === 1 ? '' : 's'} thriving in your beds.`
          : discovered >= 6
            ? 'Tiny pale lights drift between the boughs. Cross-pollinating neighboring crops may reawaken its full radiance.'
            : 'Its lantern-soft pulse rests quietly beneath the bark, waiting for more blooms to return to Cloverhollow Valley.';

    this.startScript(
      {
        id: `heart_tree_reflect_${state.totalDays}`,
        title: 'The Ancient Heart-Tree',
        start: 'r1',
        nodes: {
          r1: {
            speaker: 'mei',
            expression: hybrids > 0 ? 'happy' : 'thoughtful',
            text: `Year ${state.year} · ${discovered} crops recorded · ${hybrids} hybrid${hybrids === 1 ? '' : 's'} awakened. ${glowNote}`,
            choices: [
              {
                label: 'Rest beside the glowing roots',
                next: 'r2a',
                effects: { hearts: { mei: 15 } },
              },
              {
                label: 'Ask Mei for a hybrid hint',
                next: 'r2b',
              },
            ],
          },
          r2a: {
            speaker: 'mei',
            expression: 'blush',
            text: 'The breeze through these leaves always feels like the whole valley exhaling happily. Thank you for tending Cloverhollow, Rowan.',
          },
          r2b: {
            speaker: 'mei',
            expression: 'proud',
            text: 'Try planting Meadow Berry beside Cobalt Berry, Sunbeam Bloom beside Calm Lavender, or Cottage Pumpkin beside Sweet Corn — the bees do the magic!',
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
    // Trigger next main chapter when chapter < 4 and hearts >= chapter (so Ch1 at 1♥, Ch2 at 2♥, Ch3 at 3♥, Ch4 at 5♥)
    const heartThresholds = [1, 2, 3, 5];
    const nextChapterIdx = vs.chapter;
    if (arc && nextChapterIdx < arc.chapters.length && vs.hearts >= (heartThresholds[nextChapterIdx] ?? 1)) {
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

    // Endless cozy dynamic visit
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
    if (node?.effects) {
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
      if (ch && /[a-zA-Z0-9]/.test(ch) && this.charIndex - this.lastBlipIdx >= 3) {
        this.lastBlipIdx = this.charIndex;
        this.onVoiceBlip(node.speaker);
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
    if (choice.effects) this.onEffects(choice.effects);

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
    };
  }
}
