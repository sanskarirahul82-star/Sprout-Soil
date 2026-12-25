import {
  COUPLE_OUTFITS,
  MEMORY_POLAROIDS,
  ROMANCE_ENDINGS,
  checkAndUnlockPolaroids,
  determineEnding,
} from '../story/phase3bData';
import type { CoupleOutfitId, GameState } from '../systems/types';

export interface Phase3BModalActions {
  isWalkingTogether: () => boolean;
  onToggleWalkTogether: () => void;
  onStartStargazingDate: () => void;
  onStartPieBaking: () => void;
  onStartDeveloperDrama: () => void;
  onViewEnding: () => void;
  onSelectOutfit: (id: CoupleOutfitId) => void;
}

type TabId = 'moments' | 'polaroids' | 'outfits' | 'ending';

export function openPhase3BModal(state: GameState, actions: Phase3BModalActions): void {
  const existing = document.getElementById('phase3b-modal-overlay');
  if (existing) existing.remove();

  checkAndUnlockPolaroids(state);

  const overlay = document.createElement('div');
  overlay.id = 'phase3b-modal-overlay';
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 2500;
    display: flex; align-items: center; justify-content: center;
    background: rgba(24, 22, 18, 0.56);
    backdrop-filter: blur(5px);
    padding: 14px;
    font-family: system-ui, -apple-system, sans-serif;
  `;

  const panel = document.createElement('div');
  panel.style.cssText = `
    width: min(560px, 100%);
    max-height: min(86vh, 680px);
    display: flex; flex-direction: column;
    background: #fff9ee;
    border: 2px solid #c9ad82;
    border-radius: 22px;
    box-shadow: 0 20px 52px rgba(24, 18, 12, 0.38);
    overflow: hidden;
    color: #3a2b20;
  `;
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  let activeTab: TabId = 'moments';

  const close = (): void => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  const render = (): void => {
    const walking = actions.isWalkingTogether();
    const isRaining = state.weather === 'rain' || state.weather === 'drizzle';
    const currentEnding = state.endingId ? ROMANCE_ENDINGS[state.endingId] : determineEnding(state);
    const unlockedCount = state.unlockedPolaroids.length;

    const tabBtn = (id: TabId, label: string): string => `
      <button data-tab="${id}" style="
        flex:1; padding:8px 6px; border-radius:12px; border:none; cursor:pointer;
        font-size:12px; font-weight:700;
        background:${activeTab === id ? '#619e72' : '#efe3cc'};
        color:${activeTab === id ? '#ffffff' : '#5e4633'};
      ">${label}</button>
    `;

    let bodyHtml = '';
    if (activeTab === 'moments') {
      const devDone = Boolean(state.storyFlags.developer_drama_resolved);
      const starDone = Boolean(state.storyFlags.stargazing_date_done);
      const postStory = Boolean(state.storyFlags.mei_partner || state.villagers.mei.chapter >= 6);
      bodyHtml = `
        <div style="display:grid;gap:10px;">
          <div style="padding:12px 14px;border-radius:16px;background:#eef7ee;border:1.5px solid #a9cfa9;display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <div style="font-weight:800;font-size:14px;color:#2f5939;">Walk Together Mode ${walking && isRaining ? '☂️' : '🌿'}</div>
              <div style="font-size:12px;color:#4f6e55;margin-top:2px;">
                ${walking ? (isRaining ? 'Sharing a cozy umbrella in the rain!' : 'Mei is walking right beside you.') : 'Invite Mei to walk around the valley with you.'}
              </div>
            </div>
            <button id="p3b-walk-btn" style="padding:8px 14px;border-radius:999px;border:none;cursor:pointer;font-weight:700;font-size:12px;background:${walking ? '#c95c44' : '#4f8c5e'};color:#fff;white-space:nowrap;">
              ${walking ? 'Stop Walk' : 'Invite Mei'}
            </button>
          </div>

          <button id="p3b-star-btn" style="text-align:left;padding:12px 14px;border-radius:16px;border:1.5px solid #96a4d4;background:#eef1fc;cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-weight:800;font-size:14px;color:#2d3c70;">✨ Stargazing Date ${starDone ? '· Revisit' : ''}</div>
              <div style="font-size:12px;color:#4f5f94;">Quilt, chamomile tea & fireflies by the Heart-Tree Pond.</div>
            </div>
            <span style="font-size:18px;">→</span>
          </button>

          <button id="p3b-pie-btn" style="text-align:left;padding:12px 14px;border-radius:16px;border:1.5px solid #deb07e;background:#fff2e3;cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-weight:800;font-size:14px;color:#7a431d;">🥧 Pie-Baking Scene ${state.piesBaked > 0 ? `(${state.piesBaked} baked)` : ''}</div>
              <div style="font-size:12px;color:#8c5832;">Pick a filling, fold the dough & hit the golden crust sweet spot!</div>
            </div>
            <span style="font-size:18px;">→</span>
          </button>

          <button id="p3b-dev-btn" style="text-align:left;padding:12px 14px;border-radius:16px;border:1.5px solid #d9a093;background:#fceee9;cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-weight:800;font-size:14px;color:#7d3326;">📜 Town Developer Drama ${devDone ? '· Resolved ✓' : ''}</div>
              <div style="font-size:12px;color:#8f4c40;">Stand with Mei, Barnaby, Sora & Kiki to save the meadow!</div>
            </div>
            <span style="font-size:18px;">→</span>
          </button>

          <div style="padding:10px 14px;border-radius:14px;background:#f7efe0;font-size:12px;color:#6e553e;">
            ${postStory ? '🏡 <strong>Post-Story Cozy Life Active:</strong> Mei visits your homestead garden each day!' : '🏡 Finish Chapter 6 (or partner with Mei) to invite her for cozy morning farm visits.'}
          </div>
        </div>
      `;
    } else if (activeTab === 'polaroids') {
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;">
          ${MEMORY_POLAROIDS.map((p) => {
            const unlocked = state.unlockedPolaroids.includes(p.id);
            const date = state.polaroidDates[p.id] ?? '';
            return `
              <div style="background:#fff;border:1.5px solid ${unlocked ? p.accent : '#d9cdb8'};border-radius:10px;padding:8px 8px 12px;box-shadow:0 4px 12px rgba(40,28,16,0.1);opacity:${unlocked ? '1' : '0.68'};">
                <div style="border-radius:6px;overflow:hidden;background:#e8dfd0;aspect-ratio:22/15;display:flex;align-items:center;justify-content:center;">
                  ${unlocked ? p.svgArt : '<span style="font-size:26px;">📷</span>'}
                </div>
                <div style="font-weight:800;font-size:12px;margin-top:7px;color:${unlocked ? '#38281c' : '#807060'};">${unlocked ? p.title : 'Locked Memory'}</div>
                <div style="font-size:10.5px;color:#6b5542;margin-top:2px;line-height:1.35;">${unlocked ? p.caption : p.hint}</div>
                ${unlocked && date ? `<div style="font-size:9.5px;color:#917a62;margin-top:4px;font-weight:600;">${date}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (activeTab === 'outfits') {
      bodyHtml = `
        <div style="display:grid;gap:9px;">
          ${COUPLE_OUTFITS.map((o) => {
            const unlocked = o.isUnlocked(state);
            const active = state.coupleOutfit === o.id;
            return `
              <div style="padding:11px 13px;border-radius:15px;border:2px solid ${active ? '#619e72' : '#ded0b6'};background:${active ? '#edf7ee' : '#fff'};display:flex;align-items:center;justify-content:space-between;gap:10px;opacity:${unlocked ? '1' : '0.65'};">
                <div style="display:flex;align-items:center;gap:10px;">
                  <div style="display:flex;gap:4px;">
                    <span style="width:20px;height:20px;border-radius:50%;background:${o.swatchA};border:1.5px solid rgba(0,0,0,0.18);"></span>
                    <span style="width:20px;height:20px;border-radius:50%;background:${o.swatchB};border:1.5px solid rgba(0,0,0,0.18);"></span>
                  </div>
                  <div>
                    <div style="font-weight:800;font-size:13.5px;color:#38281c;">${o.name}</div>
                    <div style="font-size:11.5px;color:#695442;">${unlocked ? o.description : o.unlockHint}</div>
                  </div>
                </div>
                <button data-outfit="${o.id}" ${unlocked ? '' : 'disabled'} style="padding:7px 13px;border-radius:999px;border:none;font-size:12px;font-weight:700;cursor:${unlocked ? 'pointer' : 'default'};background:${active ? '#4f8c5e' : unlocked ? '#d9a45b' : '#d6cab6'};color:#fff;">
                  ${active ? 'Wearing' : unlocked ? 'Wear' : 'Locked'}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      bodyHtml = `
        <div style="text-align:center;padding:8px 6px;">
          <div style="font-size:38px;margin-bottom:4px;">${currentEnding.badge}</div>
          <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${currentEnding.color};">${currentEnding.subtitle}</div>
          <h3 style="margin:4px 0 10px;font-size:22px;color:#38281c;">${currentEnding.title}</h3>
          <p style="margin:0 0 14px;font-size:13.5px;line-height:1.55;color:#574231;">${currentEnding.epilogue}</p>
          <div style="font-size:12px;color:#6e563f;background:#f5ead4;border-radius:12px;padding:10px;margin-bottom:12px;">
            Endings discovered: <strong>${state.unlockedEndings.length}/4</strong> · Traits: Bold ${state.personality.bold} · Shy ${state.personality.shy} · Teasing ${state.personality.teasing}
          </div>
          <button id="p3b-unlock-ending" style="padding:10px 22px;border-radius:999px;border:none;background:${currentEnding.color};color:#fff;font-size:13px;font-weight:700;cursor:pointer;">
            Seal This Ending & Continue Cozy Life
          </button>
        </div>
      `;
    }

    panel.innerHTML = `
      <div style="padding:16px 18px 12px;border-bottom:1.5px solid #e6d5b8;display:flex;align-items:center;justify-content:space-between;">
        <div>
          <h2 style="margin:0;font-size:19px;color:#3b291c;">Rowan & Mei · Romance Scrapbook</h2>
          <div style="font-size:11.5px;color:#785d44;">Phase 3B · ♥${state.villagers.mei.hearts} · ${unlockedCount}/${MEMORY_POLAROIDS.length} Polaroids</div>
        </div>
        <button id="p3b-close" style="width:32px;height:32px;border-radius:50%;border:none;background:#ebddc4;color:#4f3b2b;font-size:16px;font-weight:700;cursor:pointer;">✕</button>
      </div>
      <div style="padding:10px 18px 0;display:flex;gap:6px;">
        ${tabBtn('moments', 'Moments')}
        ${tabBtn('polaroids', `Polaroids (${unlockedCount})`)}
        ${tabBtn('outfits', 'Outfits')}
        ${tabBtn('ending', 'Ending')}
      </div>
      <div style="padding:14px 18px 18px;overflow-y:auto;flex:1;">
        ${bodyHtml}
      </div>
    `;

    panel.querySelector('#p3b-close')?.addEventListener('click', close);
    panel.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = (btn.dataset.tab as TabId) ?? 'moments';
        render();
      });
    });

    panel.querySelector('#p3b-walk-btn')?.addEventListener('click', () => {
      actions.onToggleWalkTogether();
      render();
    });
    panel.querySelector('#p3b-star-btn')?.addEventListener('click', () => {
      close();
      actions.onStartStargazingDate();
    });
    panel.querySelector('#p3b-pie-btn')?.addEventListener('click', () => {
      close();
      actions.onStartPieBaking();
    });
    panel.querySelector('#p3b-dev-btn')?.addEventListener('click', () => {
      close();
      actions.onStartDeveloperDrama();
    });
    panel.querySelector('#p3b-unlock-ending')?.addEventListener('click', () => {
      actions.onViewEnding();
      render();
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-outfit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const oid = btn.dataset.outfit as CoupleOutfitId;
        if (oid) {
          actions.onSelectOutfit(oid);
          render();
        }
      });
    });
  };

  render();
}
