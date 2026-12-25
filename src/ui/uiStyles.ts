const STYLE_ID = 'sprout-ui-overhaul-css';

const OVERHAUL_CSS = /* css */ `
:root {
  --ss-wood-dark: #4b2d18;
  --ss-wood: #7a4b29;
  --ss-wood-mid: #966139;
  --ss-wood-light: #c4915f;
  --ss-parchment: #fdf5e4;
  --ss-parchment-2: #f3e3c3;
  --ss-parchment-3: #e7d0a6;
  --ss-ink: #3a2617;
  --ss-ink-soft: #6c4f37;
  --ss-sage: #5c9e4e;
  --ss-sage-dark: #3a6e30;
  --ss-sage-bright: #79bf68;
  --ss-gold: #f0b93b;
  --ss-gold-dark: #8e5c0c;
  --ss-berry: #d8637d;
  --ss-water: #46b5e8;
  --ss-water-dark: #1d6d96;
  --ss-coral: #cf5c53;
  --ss-coral-dark: #8e332c;
  --ss-shadow-wood: 0 3px 0 rgba(59, 34, 16, 0.88), 0 9px 22px rgba(34, 20, 10, 0.34);
  --ss-shadow-soft: 0 2px 0 rgba(75, 45, 24, 0.45), 0 5px 14px rgba(34, 20, 10, 0.22);
}

/* ============================================================
   1. HOME / TITLE SCREEN (over live 3D valley)
   ============================================================ */
.title-overlay {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: clamp(16px, 4vw, 48px);
  padding:
    calc(18px + var(--safe-top))
    calc(28px + var(--safe-right))
    calc(18px + var(--safe-bottom))
    calc(28px + var(--safe-left));
  background:
    radial-gradient(circle at 26% 42%, rgba(255, 245, 214, 0.12) 0%, transparent 48%),
    linear-gradient(
      110deg,
      rgba(36, 23, 12, 0.56) 0%,
      rgba(36, 23, 12, 0.14) 44%,
      rgba(36, 23, 12, 0.48) 100%
    );
  pointer-events: auto;
  overflow: hidden;
  animation: ssFadeIn 0.48s ease;
}

.ss-title-motes {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.ss-mote {
  position: absolute;
  width: var(--size, 7px);
  height: var(--size, 7px);
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 244, 184, 0.95) 0%, rgba(255, 214, 120, 0) 72%);
  left: var(--x, 50%);
  top: var(--y, 50%);
  opacity: 0;
  animation: ssMoteFloat var(--dur, 7s) ease-in-out var(--delay, 0s) infinite;
}

.ss-title-left {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  max-width: min(52%, 440px);
  gap: 10px;
}

.ss-emblem-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 13px;
  border-radius: 999px;
  background: rgba(58, 37, 21, 0.72);
  border: 1.5px solid rgba(255, 230, 178, 0.62);
  color: #ffeec7;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 14px rgba(24, 14, 8, 0.28);
}

.ss-emblem-pill .icon {
  width: 15px;
  height: 15px;
}

.ss-title-logo {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(2.35rem, 7.2vw, 4.7rem);
  font-weight: 700;
  line-height: 0.95;
  letter-spacing: -0.025em;
  color: #fff9eb;
  text-shadow:
    0 3px 0 #5b381e,
    0 6px 0 rgba(59, 34, 16, 0.65),
    0 12px 28px rgba(28, 17, 9, 0.58);
}

.ss-title-amp {
  color: #ffd76a;
  font-style: italic;
}

.ss-title-tagline {
  margin: 0;
  font-size: clamp(0.84rem, 1.9vw, 1.05rem);
  font-weight: 700;
  color: #fff3da;
  line-height: 1.35;
  text-shadow: 0 2px 10px rgba(28, 17, 9, 0.72);
}

.ss-title-footer-meta {
  position: fixed;
  left: calc(18px + var(--safe-left));
  bottom: calc(10px + var(--safe-bottom));
  z-index: 46;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.68rem;
  font-weight: 800;
  color: rgba(255, 244, 218, 0.88);
  background: rgba(42, 26, 14, 0.5);
  border: 1px solid rgba(255, 232, 186, 0.25);
  border-radius: 999px;
  padding: 3px 10px;
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.ss-title-panel {
  position: relative;
  z-index: 2;
  width: min(310px, 42vw);
  min-width: 224px;
  padding: 16px 16px 14px;
  border-radius: 22px;
  background:
    radial-gradient(circle at 20% 0%, rgba(255, 255, 255, 0.45) 0%, transparent 55%),
    linear-gradient(180deg, rgba(253, 245, 228, 0.96) 0%, rgba(240, 224, 192, 0.95) 100%);
  border: 3px solid var(--ss-wood);
  box-shadow:
    inset 0 0 0 2px rgba(255, 250, 238, 0.8),
    inset 0 -3px 0 rgba(196, 145, 95, 0.45),
    0 5px 0 var(--ss-wood-dark),
    0 18px 40px rgba(22, 12, 6, 0.48);
  display: flex;
  flex-direction: column;
  gap: 9px;
  animation: ssPanelRise 0.5s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.ss-title-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 6px;
  border-bottom: 1.5px dashed rgba(122, 75, 41, 0.3);
}

.ss-title-panel-header span {
  font-family: var(--font-display);
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--ss-wood-dark);
}

.ss-save-badge {
  font-family: var(--font-body) !important;
  font-size: 0.68rem !important;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e2f2da;
  color: var(--ss-sage-dark) !important;
  border: 1px solid rgba(62, 114, 52, 0.35);
}

.ss-save-badge.empty {
  background: rgba(122, 75, 41, 0.1);
  color: var(--ss-ink-soft) !important;
  border-color: rgba(122, 75, 41, 0.2);
}

.ss-menu-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 15px;
  text-align: left;
  position: relative;
  border: 2px solid transparent;
  transition: transform 0.12s ease, box-shadow 0.14s ease, filter 0.14s ease;
}

.ss-menu-btn:active:not(:disabled) {
  transform: translateY(2px) scale(0.985);
}

.ss-menu-btn:disabled {
  cursor: not-allowed;
  opacity: 0.56;
  filter: saturate(0.45);
}

.ss-menu-btn-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ss-menu-btn-icon {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.25);
}

.ss-menu-btn-icon .icon {
  width: 18px;
  height: 18px;
}

.ss-menu-btn-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ss-menu-btn-title {
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.1;
}

.ss-menu-btn-sub {
  font-size: 0.69rem;
  font-weight: 700;
  opacity: 0.88;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ss-menu-btn.continue {
  background: linear-gradient(180deg, #74b861 0%, #4f8f41 100%);
  color: #fffdf7;
  border-color: #2f5b25;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.34), 0 3px 0 #2f5b25, 0 8px 16px rgba(47, 91, 37, 0.32);
}

.ss-menu-btn.continue:disabled {
  background: linear-gradient(180deg, #c9c3b8 0%, #aba294 100%);
  color: #5d554a;
  border-color: #7c7263;
  box-shadow: 0 2px 0 #7c7263;
}

.ss-menu-btn.new-game {
  background: linear-gradient(180deg, #f8cf63 0%, #d99923 100%);
  color: #462a06;
  border-color: #8f5c0d;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45), 0 3px 0 #8f5c0d, 0 8px 16px rgba(143, 92, 13, 0.25);
}

.ss-menu-btn.settings {
  background: linear-gradient(180deg, #fffaf0 0%, #ecd9b5 100%);
  color: var(--ss-ink);
  border-color: var(--ss-wood-mid);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.7), 0 3px 0 var(--ss-wood), 0 6px 12px rgba(59, 34, 16, 0.18);
}

.ss-menu-btn.settings .ss-menu-btn-icon {
  background: rgba(122, 75, 41, 0.12);
}

/* Custom Confirmation Dialog */
.ss-confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(28, 17, 9, 0.56);
  backdrop-filter: blur(5px);
  pointer-events: auto;
  animation: ssFadeIn 0.16s ease;
}

.ss-confirm-card {
  width: min(400px, calc(100vw - 32px));
  padding: 18px 20px 16px;
  border-radius: 22px;
  background: linear-gradient(180deg, #fff9ec 0%, #f1e0be 100%);
  border: 3px solid var(--ss-wood);
  box-shadow: inset 0 0 0 2px rgba(255, 252, 244, 0.8), 0 6px 0 var(--ss-wood-dark), 0 22px 46px rgba(20, 11, 5, 0.5);
  text-align: center;
  animation: modalPop 0.2s cubic-bezier(0.2, 0.9, 0.3, 1);
}

.ss-confirm-card h3 {
  margin: 0 0 6px;
  font-family: var(--font-display);
  font-size: 1.24rem;
  color: var(--ss-wood-dark);
}

.ss-confirm-card p {
  margin: 0 0 14px;
  font-size: 0.86rem;
  font-weight: 600;
  line-height: 1.42;
  color: var(--ss-ink-soft);
}

.ss-confirm-actions {
  display: flex;
  gap: 10px;
  justify-content: center;
}

.ss-confirm-actions .btn {
  flex: 1;
  padding: 10px 14px;
  font-size: 0.88rem;
  border-radius: 13px;
}

/* ============================================================
   2. OVERHAULED LANDSCAPE HUD (Parchment & Wood)
   ============================================================ */
.hud-top {
  position: fixed;
  top: calc(8px + var(--safe-top));
  left: calc(10px + var(--safe-left));
  right: calc(10px + var(--safe-right));
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
  z-index: 18;
}

.ss-hud-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: nowrap;
}

.ss-hud-strip {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 0;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(253, 245, 228, 0.95) 0%, rgba(238, 220, 186, 0.94) 100%);
  border: 2px solid var(--ss-wood);
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), var(--ss-shadow-soft);
  padding: 3px 6px;
  min-height: 36px;
}

.ss-stat-cell {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  font-size: 0.79rem;
  font-weight: 800;
  color: var(--ss-ink);
  white-space: nowrap;
  line-height: 1;
}

.ss-stat-cell + .ss-stat-cell {
  border-left: 1.5px solid rgba(122, 75, 41, 0.24);
}

.ss-stat-cell .icon {
  width: 17px;
  height: 17px;
}

.ss-stat-cell.coins {
  color: #5c3908;
  font-size: 0.84rem;
}

.ss-stat-cell.heirloom {
  color: var(--ss-gold-dark);
}

.ss-stat-cell.daytime {
  color: var(--ss-ink);
  font-size: 0.75rem;
}

.ss-stat-time {
  color: var(--ss-ink-soft);
  font-weight: 700;
  margin-left: 2px;
}

.ss-stat-cell.weather {
  color: var(--ss-wood-dark);
  font-size: 0.74rem;
}

.ss-hud-zone-badge {
  position: fixed;
  top: calc(48px + var(--safe-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 18;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(58, 92, 48, 0.84);
  color: #f4ffec;
  border: 1.5px solid rgba(255, 248, 224, 0.55);
  font-size: 0.7rem;
  font-weight: 800;
  white-space: nowrap;
  box-shadow: 0 3px 10px rgba(24, 42, 18, 0.24);
}

.ss-hud-right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  justify-content: flex-end;
  flex-shrink: 1;
}

.ss-quest-pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 12px 4px 6px;
  max-width: clamp(136px, 27vw, 250px);
  min-height: 36px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 249, 232, 0.96) 0%, rgba(244, 224, 181, 0.95) 100%);
  border: 2px solid var(--ss-wood);
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), var(--ss-shadow-soft);
  text-align: left;
  color: var(--ss-ink);
  overflow: hidden;
}

.ss-quest-pill.ready {
  border-color: #a87012;
  background: linear-gradient(180deg, #fff5d1 0%, #f5da88 100%);
  animation: ssQuestGlow 2.4s ease-in-out infinite;
}

.ss-quest-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(122, 75, 41, 0.12);
  flex-shrink: 0;
}

.ss-quest-icon .icon {
  width: 15px;
  height: 15px;
}

.ss-quest-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.08;
}

.ss-quest-kicker {
  font-size: 0.56rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ss-wood-mid);
}

.ss-quest-text {
  font-size: 0.73rem;
  font-weight: 800;
  color: var(--ss-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ss-hud-icon-btn {
  pointer-events: auto;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #fdf5e4 0%, #ead6b0 100%);
  border: 2px solid var(--ss-wood);
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), var(--ss-shadow-soft);
  position: relative;
  flex-shrink: 0;
}

.ss-hud-icon-btn .icon {
  width: 18px;
  height: 18px;
}

.ss-menu-chip-btn {
  pointer-events: auto;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(180deg, #8e5a32 0%, #643c1e 100%);
  color: #fff6e4;
  border: 2px solid #41240f;
  box-shadow: inset 0 1.5px 0 rgba(255, 232, 198, 0.34), 0 2px 0 #3a1f0c, 0 5px 14px rgba(34, 20, 10, 0.28);
  font-size: 0.76rem;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
}

.ss-menu-chip-btn .icon {
  width: 15px;
  height: 15px;
}

/* Position banners cleanly below HUD */
.zone-banner-wrap {
  top: calc(78px + var(--safe-top));
}

.toast-stack {
  top: calc(52px + var(--safe-top));
  width: min(360px, 64vw);
}

.toast-pill {
  background: linear-gradient(180deg, rgba(75, 45, 24, 0.94) 0%, rgba(52, 31, 16, 0.94) 100%);
  border: 1.5px solid rgba(255, 230, 178, 0.45);
  color: #fff7e6;
  padding: 6px 14px;
  font-size: 0.78rem;
}

.ota-banner {
  top: calc(52px + var(--safe-top));
  background: linear-gradient(180deg, #fff9ec 0%, #f1e1be 100%);
  border: 2px solid var(--ss-wood);
  box-shadow: var(--ss-shadow-wood);
}

/* Thumbstick & Interact cluster wood-parchment polish */
.thumbstick-base {
  background: radial-gradient(
    circle at 50% 50%,
    rgba(253, 245, 228, 0.32) 0%,
    rgba(243, 227, 195, 0.66) 72%,
    rgba(222, 198, 158, 0.84) 100%
  );
  border: 2.5px solid rgba(122, 75, 41, 0.78);
  box-shadow: inset 0 2px 8px rgba(70, 44, 24, 0.16), 0 5px 16px rgba(34, 20, 10, 0.28);
}

.thumbstick-knob {
  background: linear-gradient(180deg, #79bf68 0%, #4b8a3e 100%);
  border: 2.5px solid #fff8ea;
  box-shadow: 0 3px 0 #2f5b25, 0 5px 14px rgba(32, 58, 26, 0.38);
}

.interact-prompt-pill {
  background: linear-gradient(180deg, rgba(75, 45, 24, 0.92) 0%, rgba(52, 31, 16, 0.92) 100%);
  border: 1.5px solid rgba(255, 232, 186, 0.48);
  color: #fff8ea;
  padding: 5px 12px;
  font-size: 0.74rem;
}

.quick-chip-btn {
  background: linear-gradient(180deg, #fdf5e4 0%, #edd9b4 100%);
  border: 2px solid var(--ss-wood-mid);
  box-shadow: var(--ss-shadow-soft);
  color: var(--ss-ink);
}

.quick-chip-btn.active {
  background: linear-gradient(180deg, #dff3d7 0%, #c5e6b8 100%);
  border-color: var(--ss-sage-dark);
  color: var(--ss-sage-dark);
}

.interact-btn {
  border-width: 3px;
  border-color: rgba(122, 75, 41, 0.6);
  background: rgba(253, 245, 228, 0.7);
}

.interact-btn.active {
  border-color: #fff7e4;
  box-shadow: 0 4px 0 #2f5b25, 0 10px 26px rgba(42, 82, 34, 0.45), 0 0 0 4px rgba(121, 191, 104, 0.25);
}

.interact-btn.active.tone-gold {
  box-shadow: 0 4px 0 #8a5609, 0 10px 26px rgba(186, 128, 22, 0.48), 0 0 0 4px rgba(246, 204, 86, 0.34);
}

/* ============================================================
   3. POLISHED WIDESCREEN DDLC-STYLE DIALOGUE BOX
   ============================================================ */
.vn-layer {
  z-index: 42;
  padding:
    calc(8px + var(--safe-top))
    calc(16px + var(--safe-right))
    calc(10px + var(--safe-bottom))
    calc(16px + var(--safe-left));
  background: linear-gradient(
    to top,
    rgba(30, 19, 10, 0.56) 0%,
    rgba(30, 19, 10, 0.2) 48%,
    rgba(30, 19, 10, 0.04) 100%
  );
}

.vn-stage {
  max-width: min(920px, 100%);
  column-gap: 16px;
}

.vn-portrait-wrap {
  position: relative;
  height: clamp(190px, 60dvh, 300px);
  margin-left: 14px;
  margin-bottom: -26px;
}

.vn-portrait-aura {
  position: absolute;
  left: 50%;
  bottom: 18px;
  width: 190px;
  height: 190px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(circle, var(--speaker-aura, rgba(255, 240, 200, 0.38)) 0%, transparent 72%);
  filter: blur(8px);
  pointer-events: none;
  z-index: 0;
}

.vn-portrait-svg {
  position: relative;
  z-index: 1;
  filter: drop-shadow(0 12px 24px rgba(26, 15, 7, 0.38));
}

.vn-portrait-wrap.speaking .vn-portrait-svg {
  animation: ssTalkHop 0.19s ease-in-out infinite alternate;
}

.vn-portrait-wrap.expr-surprised.bounce .vn-portrait-svg {
  animation: ssExprStartle 0.28s cubic-bezier(0.2, 1.45, 0.4, 1), portraitBreath 3.6s ease-in-out 0.28s infinite;
}

.vn-portrait-wrap.expr-blush .vn-portrait-svg {
  animation: ssExprShy 2.8s ease-in-out infinite;
}

.vn-box {
  min-height: 108px;
  max-height: 158px;
  padding: 25px 26px 18px;
  border-radius: 20px;
  background:
    radial-gradient(circle at 12% 0%, rgba(255, 255, 255, 0.55) 0%, transparent 50%),
    linear-gradient(180deg, rgba(255, 250, 239, 0.97) 0%, rgba(242, 227, 196, 0.96) 100%);
  border: 3px solid var(--ss-wood);
  box-shadow:
    inset 0 0 0 2px rgba(255, 252, 244, 0.88),
    inset 0 0 0 4px rgba(150, 97, 57, 0.22),
    0 6px 0 var(--ss-wood-dark),
    0 18px 40px rgba(24, 14, 7, 0.42);
}

.vn-nameplate {
  top: -20px;
  left: 20px;
  padding: 5px 16px;
  border-width: 2.5px;
  border-radius: 999px;
  box-shadow: 0 3px 0 rgba(59, 34, 16, 0.32), 0 6px 14px rgba(34, 20, 10, 0.22);
  font-size: 1.02rem;
  gap: 8px;
}

.vn-name-role {
  font-family: var(--font-body);
  font-size: 0.67rem;
  font-weight: 800;
  opacity: 0.72;
  padding-left: 7px;
  border-left: 1.5px solid currentColor;
}

.vn-chapter-tag {
  top: 8px;
  right: 18px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(122, 75, 41, 0.1);
  color: var(--ss-wood-dark);
  font-size: 0.65rem;
  font-weight: 800;
  opacity: 0.88;
}

.vn-text {
  font-size: clamp(0.95rem, 2.25vw, 1.08rem);
  line-height: 1.5;
  font-weight: 700;
  color: var(--ss-ink);
  padding-right: 22px;
}

.vn-cursor {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ss-sage);
  margin-left: 4px;
  vertical-align: middle;
  animation: arrowBlink 0.55s ease-in-out infinite;
}

.vn-advance-cue {
  position: absolute;
  bottom: 8px;
  right: 16px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.68rem;
  font-weight: 800;
  color: var(--ss-sage-dark);
  animation: arrowBlink 0.9s ease-in-out infinite;
}

.vn-choice-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 15px;
  border-radius: 15px;
  background: linear-gradient(180deg, #fffaf0 0%, #f1e0bd 100%);
  border: 2.5px solid var(--ss-wood);
  box-shadow: 0 3px 0 var(--ss-wood-dark), 0 8px 18px rgba(24, 14, 7, 0.28);
  font-size: 0.89rem;
  font-weight: 800;
  color: var(--ss-ink);
}

.vn-choice-btn:hover {
  background: linear-gradient(180deg, #eef9e8 0%, #d4ecc8 100%);
  border-color: var(--ss-sage-dark);
  transform: translateY(-2px);
}

.vn-choice-key {
  width: 22px;
  height: 22px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--ss-wood);
  color: #fff7e6;
  font-size: 0.72rem;
  font-weight: 800;
  flex-shrink: 0;
}

/* ============================================================
   4. SHEETS / PAUSE MENU (Parchment & Wood)
   ============================================================ */
.sheet-backdrop {
  z-index: 55;
  background: rgba(28, 17, 9, 0.48);
}

.sheet {
  background:
    radial-gradient(circle at 12% 0%, rgba(255, 255, 255, 0.5) 0%, transparent 45%),
    linear-gradient(180deg, #fff8ea 0%, #f2e2c2 100%);
  border: 3px solid var(--ss-wood);
  box-shadow:
    inset 0 0 0 2px rgba(255, 252, 244, 0.82),
    0 6px 0 var(--ss-wood-dark),
    0 22px 48px rgba(20, 11, 5, 0.48);
}

.sheet-header {
  padding-bottom: 8px;
  border-bottom: 2px solid rgba(122, 75, 41, 0.2);
}

.sheet-close {
  background: linear-gradient(180deg, #fff6e6 0%, #e4cfa9 100%);
  border: 2px solid var(--ss-wood-mid);
  box-shadow: 0 2px 0 var(--ss-wood);
}

.sheet-tab {
  background: rgba(122, 75, 41, 0.1);
  border: 1.5px solid rgba(122, 75, 41, 0.2);
  color: var(--ss-wood-dark);
}

.sheet-tab.active {
  background: linear-gradient(180deg, #74b861 0%, #4e8c40 100%);
  border-color: #2f5b25;
  color: #fffdf7;
  box-shadow: 0 2px 0 #2f5b25;
}

.card,
.setting-row {
  border: 1.5px solid #d5ba90;
  background: rgba(255, 252, 245, 0.92);
  box-shadow: 0 2px 0 rgba(122, 75, 41, 0.14);
}

.ss-pause-quickbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.ss-pause-quickbar .btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border-radius: 12px;
  border: 1.5px solid rgba(75, 45, 24, 0.22);
}

.ss-pause-quickbar .btn .icon {
  width: 15px;
  height: 15px;
}

.ss-ota-pill {
  font-size: 0.65rem;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  background: var(--ss-parchment-3);
  color: var(--ss-wood-dark);
}

.ss-ota-pill.ready,
.ss-ota-pill.available,
.ss-ota-pill.up-to-date {
  background: #dff2d8;
  color: #2e6627;
}

.ss-ota-pill.error {
  background: #fde0dc;
  color: #9e3129;
}

.ss-ota-pill.checking,
.ss-ota-pill.downloading {
  background: #fff0c2;
  color: #8f5c0d;
}

/* ============================================================
   5. INTERACTIVE FARMING MINI-GAMES
   ============================================================ */
.mg-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding:
    calc(14px + var(--safe-top))
    calc(16px + var(--safe-right))
    calc(14px + var(--safe-bottom))
    calc(16px + var(--safe-left));
  background: rgba(30, 19, 10, 0.36);
  backdrop-filter: blur(3px);
  pointer-events: auto;
  animation: ssFadeIn 0.16s ease;
}

.mg-card {
  position: relative;
  width: min(460px, calc(100vw - 32px));
  padding: 14px 18px 16px;
  border-radius: 24px;
  background:
    radial-gradient(circle at 20% 0%, rgba(255, 255, 255, 0.55) 0%, transparent 50%),
    linear-gradient(180deg, #fff9ec 0%, #f1e0be 100%);
  border: 3.5px solid var(--ss-wood);
  box-shadow:
    inset 0 0 0 2px rgba(255, 252, 244, 0.85),
    0 6px 0 var(--ss-wood-dark),
    0 22px 46px rgba(20, 11, 5, 0.48);
  animation: modalPop 0.2s cubic-bezier(0.2, 0.9, 0.3, 1);
  overflow: hidden;
}

.mg-card.mg-success {
  border-color: var(--ss-sage-dark);
}

.mg-card.mg-perfect {
  border-color: #c28511;
  box-shadow:
    inset 0 0 0 2px rgba(255, 248, 210, 0.9),
    0 6px 0 #7a4e05,
    0 0 36px rgba(255, 206, 86, 0.52),
    0 22px 46px rgba(20, 11, 5, 0.48);
}

.mg-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.mg-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mg-title-icon {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--ss-parchment-2);
  border: 1.5px solid rgba(122, 75, 41, 0.32);
}

.mg-title-icon .icon {
  width: 18px;
  height: 18px;
}

.mg-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.12rem;
  font-weight: 700;
  color: var(--ss-wood-dark);
  line-height: 1.05;
}

.mg-sub {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--ss-ink-soft);
}

.mg-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--ss-parchment-2);
  border: 1.5px solid var(--ss-wood-mid);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.mg-close .icon {
  width: 14px;
  height: 14px;
}

/* Watering Gauge */
.mg-water-track-wrap {
  position: relative;
  padding: 20px 6px 14px;
}

.mg-water-track {
  position: relative;
  width: 100%;
  height: 44px;
  border-radius: 999px;
  background: linear-gradient(180deg, #4b311e 0%, #6a472d 100%);
  border: 3px solid var(--ss-wood-dark);
  box-shadow: inset 0 4px 10px rgba(24, 14, 7, 0.5);
  overflow: hidden;
}

.mg-water-sweet {
  position: absolute;
  top: 0;
  bottom: 0;
  background: linear-gradient(180deg, #89d872 0%, #4d9e40 100%);
  box-shadow: inset 0 0 12px rgba(255, 255, 255, 0.35), 0 0 14px rgba(137, 216, 114, 0.5);
  border-left: 2px solid #e7ffe0;
  border-right: 2px solid #e7ffe0;
}

.mg-water-bullseye {
  position: absolute;
  top: 0;
  bottom: 0;
  background: linear-gradient(180deg, #ffe784 0%, #f0b83a 100%);
  opacity: 0.7;
}

.mg-water-drop {
  position: absolute;
  top: 50%;
  width: 36px;
  height: 36px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #dcf8ff 0%, #58c1f2 52%, #1d75a1 100%);
  border: 2.5px solid #fffdf8;
  box-shadow: 0 3px 10px rgba(18, 72, 102, 0.58), 0 0 0 3px rgba(88, 193, 242, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  will-change: left;
  z-index: 3;
}

.mg-water-drop .icon {
  width: 19px;
  height: 19px;
}

.mg-water-legend {
  display: flex;
  justify-content: space-between;
  font-size: 0.68rem;
  font-weight: 800;
  color: var(--ss-ink-soft);
  margin-top: 6px;
  padding: 0 4px;
}

.mg-action-btn {
  width: 100%;
  margin-top: 10px;
  padding: 12px 18px;
  border-radius: 15px;
  font-family: var(--font-display);
  font-size: 1.06rem;
  font-weight: 700;
  color: #fffdf8;
  background: linear-gradient(180deg, #5cc6f4 0%, #2b89b8 100%);
  border: 2.5px solid #185778;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.36), 0 4px 0 #185778, 0 8px 18px rgba(24, 87, 120, 0.34);
}

.mg-action-btn:active:not(:disabled) {
  transform: translateY(2px);
}

.mg-action-btn.harvest-btn {
  background: linear-gradient(180deg, #f8cc58 0%, #d49019 100%);
  color: #452905;
  border-color: #825209;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45), 0 4px 0 #825209, 0 8px 18px rgba(130, 82, 9, 0.28);
}

/* Harvesting Pull Stage */
.mg-harvest-stage {
  position: relative;
  height: 158px;
  border-radius: 18px;
  background: linear-gradient(180deg, #c6ecf5 0%, #e7f6d8 56%, #7d5233 56%, #593820 100%);
  border: 2.5px solid var(--ss-wood-dark);
  box-shadow: inset 0 4px 12px rgba(34, 52, 22, 0.14);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  cursor: pointer;
  touch-action: none;
}

.mg-soil-rim {
  position: absolute;
  left: -8%;
  right: -8%;
  bottom: 48px;
  height: 22px;
  border-radius: 50%;
  background: #8c5c38;
  border-top: 3px solid #a8744a;
  z-index: 2;
  pointer-events: none;
}

.mg-crop-puck {
  position: relative;
  z-index: 3;
  margin-bottom: 34px;
  width: 78px;
  height: 78px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 3.5px solid #fff8ea;
  box-shadow: 0 8px 18px rgba(38, 22, 10, 0.38);
  transition: transform 0.1s cubic-bezier(0.2, 1.5, 0.4, 1);
  pointer-events: none;
}

.mg-crop-puck.wobble {
  animation: ssCropPullWobble 0.22s ease;
}

.mg-crop-puck.popped {
  animation: ssCropPopFree 0.55s cubic-bezier(0.18, 1.35, 0.36, 1) forwards;
}

.mg-crop-leaves {
  position: absolute;
  top: -18px;
  display: flex;
  gap: 2px;
}

.mg-crop-leaf {
  width: 18px;
  height: 24px;
  border-radius: 80% 0 80% 0;
  border: 2px solid rgba(36, 68, 28, 0.48);
  transform: rotate(-28deg);
}

.mg-crop-leaf.right {
  border-radius: 0 80% 0 80%;
  transform: rotate(28deg);
}

.mg-crop-initial {
  font-family: var(--font-display);
  font-size: 1.8rem;
  font-weight: 700;
  color: #fffdf8;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
}

.mg-swipe-hint {
  position: absolute;
  top: 10px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 250, 238, 0.88);
  color: var(--ss-wood-dark);
  font-size: 0.67rem;
  font-weight: 800;
  border: 1px solid rgba(122, 75, 41, 0.28);
  pointer-events: none;
}

.mg-swipe-hint .icon {
  width: 13px;
  height: 13px;
}

.mg-timer-chip {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(58, 37, 21, 0.82);
  color: #ffeab8;
  font-size: 0.67rem;
  font-weight: 800;
  pointer-events: none;
}

.mg-progress-bar {
  margin-top: 10px;
  width: 100%;
  height: 14px;
  border-radius: 999px;
  background: #4e331f;
  border: 2px solid var(--ss-wood-dark);
  overflow: hidden;
  padding: 2px;
}

.mg-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #74b862 0%, #f0c243 100%);
  transition: width 0.08s ease;
}

/* Tilling / Weeding 3-Spot Wooden Bed */
.mg-soil-bed {
  position: relative;
  height: 162px;
  border-radius: 18px;
  background:
    repeating-linear-gradient(
      0deg,
      rgba(56, 34, 18, 0.16) 0px,
      rgba(56, 34, 18, 0.16) 8px,
      transparent 8px,
      transparent 20px
    ),
    radial-gradient(circle at 50% 45%, #8d5c38 0%, #633d23 100%);
  border: 6px solid #a06b3f;
  box-shadow:
    inset 0 0 0 2px #5c391f,
    inset 0 8px 18px rgba(24, 14, 7, 0.45),
    0 4px 0 #5b371d;
  overflow: hidden;
}

.mg-soil-spot {
  position: absolute;
  width: 66px;
  height: 66px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 3px solid rgba(255, 240, 200, 0.4);
  background: rgba(74, 46, 26, 0.72);
  color: #fff6e4;
  box-shadow: 0 4px 12px rgba(24, 14, 7, 0.4);
  transition: transform 0.16s ease, background 0.2s ease, border-color 0.2s ease;
}

.mg-soil-spot .icon {
  width: 24px;
  height: 24px;
}

.mg-soil-spot-num {
  position: absolute;
  top: -7px;
  right: -5px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--ss-wood-dark);
  color: #fff6df;
  border: 2px solid #fff6df;
  font-size: 0.72rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mg-soil-spot.active {
  background: radial-gradient(circle, rgba(255, 238, 150, 0.92) 0%, rgba(122, 198, 92, 0.9) 100%);
  color: #2f4d1f;
  border-color: #fffdf0;
  box-shadow:
    0 0 0 6px rgba(255, 230, 122, 0.34),
    0 0 24px rgba(255, 224, 112, 0.8),
    0 5px 14px rgba(24, 14, 7, 0.35);
  animation: ssSpotPulse 0.88s ease-in-out infinite;
}

.mg-soil-spot.done {
  background: radial-gradient(circle, #5b9e4d 0%, #3d7232 100%);
  border-color: #e6ffdc;
  color: #ffffff;
  transform: translate(-50%, -50%) scale(0.92);
  pointer-events: none;
}

.mg-soil-spot.wrong {
  animation: ssShake 0.28s ease;
}

.mg-soil-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 9px;
  font-size: 0.76rem;
  font-weight: 800;
  color: var(--ss-ink-soft);
}

/* Result stamp overlay inside mini-game card */
.mg-result-stamp {
  position: absolute;
  inset: 0;
  z-index: 12;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: rgba(255, 249, 234, 0.78);
  backdrop-filter: blur(2px);
  animation: ssFadeIn 0.14s ease;
  pointer-events: none;
}

.mg-result-badge {
  padding: 7px 18px;
  border-radius: 999px;
  font-family: var(--font-display);
  font-size: 1.28rem;
  font-weight: 700;
  color: #fffdf6;
  background: linear-gradient(180deg, #74b862 0%, #468339 100%);
  border: 2.5px solid #fff8ea;
  box-shadow: 0 4px 0 #2e5925, 0 10px 24px rgba(46, 89, 37, 0.35);
  animation: ssStampPop 0.32s cubic-bezier(0.2, 1.55, 0.4, 1);
}

.mg-result-badge.perfect {
  background: linear-gradient(180deg, #ffd35c 0%, #d99114 100%);
  color: #452905;
  box-shadow: 0 4px 0 #7f5106, 0 10px 28px rgba(217, 145, 20, 0.45);
}

.mg-result-detail {
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--ss-wood-dark);
}

/* Tiny burst specks */
.mg-speck {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  pointer-events: none;
  z-index: 10;
  animation: ssSpeckBurst 0.55s ease-out forwards;
}

/* ============================================================
   6. RESPONSIVE HORIZONTAL PHONE TWEAKS
   ============================================================ */
@media (max-width: 780px) {
  .ss-hud-zone-badge {
    display: none;
  }
  .ss-stat-cell {
    padding: 2px 7px;
    font-size: 0.74rem;
  }
  .ss-stat-weather-label {
    display: none;
  }
  .ss-quest-pill {
    max-width: 170px;
    padding: 3px 10px 3px 5px;
  }
  .ss-menu-chip-label {
    display: none;
  }
  .ss-menu-chip-btn {
    padding: 0 10px;
  }
}

@media (max-height: 440px) {
  .title-overlay {
    padding:
      calc(10px + var(--safe-top))
      calc(22px + var(--safe-right))
      calc(10px + var(--safe-bottom))
      calc(22px + var(--safe-left));
  }
  .ss-title-logo {
    font-size: clamp(2rem, 6.2vw, 3.2rem);
  }
  .ss-title-panel {
    padding: 12px 13px 11px;
    gap: 7px;
  }
  .ss-menu-btn {
    padding: 8px 12px;
  }
  .vn-portrait-wrap {
    height: clamp(160px, 56dvh, 224px);
    margin-bottom: -20px;
  }
  .vn-box {
    min-height: 94px;
    padding: 20px 20px 14px;
  }
  .mg-card {
    padding: 11px 14px 12px;
  }
  .mg-harvest-stage,
  .mg-soil-bed {
    height: 138px;
  }
}

/* ============================================================
   7. KEYFRAMES
   ============================================================ */
@keyframes ssFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes ssPanelRise {
  from { opacity: 0; transform: translateY(18px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes ssMoteFloat {
  0% { opacity: 0; transform: translate3d(0, 12px, 0) scale(0.7); }
  30% { opacity: 0.78; }
  75% { opacity: 0.52; }
  100% { opacity: 0; transform: translate3d(24px, -46px, 0) scale(1.15); }
}
@keyframes ssQuestGlow {
  0%, 100% { box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), var(--ss-shadow-soft); }
  50% { box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.8), 0 0 0 3px rgba(240, 185, 59, 0.34), var(--ss-shadow-soft); }
}
@keyframes ssTalkHop {
  from { transform: translateY(0); }
  to { transform: translateY(-5px); }
}
@keyframes ssExprStartle {
  0% { transform: translateY(12px) scale(0.95); }
  55% { transform: translateY(-10px) scale(1.03); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes ssExprShy {
  0%, 100% { transform: translateY(0) rotate(-0.8deg); }
  50% { transform: translateY(-3px) rotate(0.8deg); }
}
@keyframes ssSpotPulse {
  0%, 100% { transform: translate(-50%, -50%) scale(1); }
  50% { transform: translate(-50%, -50%) scale(1.085); }
}
@keyframes ssShake {
  0%, 100% { transform: translate(-50%, -50%); }
  25% { transform: translate(calc(-50% - 7px), -50%); }
  75% { transform: translate(calc(-50% + 7px), -50%); }
}
@keyframes ssCropPullWobble {
  0% { transform: translateY(var(--pull-y, 0px)) scale(1.06, 0.92) rotate(-5deg); }
  50% { transform: translateY(calc(var(--pull-y, 0px) - 8px)) scale(0.93, 1.1) rotate(5deg); }
  100% { transform: translateY(var(--pull-y, 0px)) scale(1, 1) rotate(0deg); }
}
@keyframes ssCropPopFree {
  0% { transform: translateY(var(--pull-y, -28px)) scale(0.92, 1.12); }
  50% { transform: translateY(-88px) scale(1.18) rotate(8deg); }
  100% { transform: translateY(-70px) scale(1.08) rotate(-4deg); }
}
@keyframes ssStampPop {
  0% { transform: scale(0.55) rotate(-6deg); opacity: 0; }
  70% { transform: scale(1.08) rotate(2deg); opacity: 1; }
  100% { transform: scale(1) rotate(0deg); opacity: 1; }
}
@keyframes ssSpeckBurst {
  0% { transform: translate(0, 0) scale(1); opacity: 1; }
  100% { transform: translate(var(--dx, 24px), var(--dy, -30px)) scale(0.2); opacity: 0; }
}

.ss-fps-badge {
  position: fixed;
  left: calc(12px + var(--safe-left));
  top: calc(58px + var(--safe-top));
  z-index: 48;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(42, 26, 14, 0.72);
  border: 1.5px solid rgba(255, 234, 186, 0.55);
  color: #fff6de;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1.3;
  pointer-events: none;
  font-variant-numeric: tabular-nums;
}
.ss-fps-badge.hidden {
  display: none;
}

/* ============================================================
   8. PHASE 1: COMPASS BAR, AUTO-RUN, JUMP, RADIAL WHEEL & LEDGER
   ============================================================ */
.ss-compass-bar {
  position: fixed;
  top: calc(10px + var(--safe-top));
  left: 50%;
  transform: translateX(-50%);
  width: clamp(160px, 28vw, 240px);
  height: 30px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(64, 40, 22, 0.86) 0%, rgba(44, 27, 14, 0.88) 100%);
  border: 2px solid rgba(255, 232, 186, 0.55);
  box-shadow: 0 3px 10px rgba(24, 14, 7, 0.34);
  overflow: hidden;
  pointer-events: none;
  z-index: 19;
}
.ss-compass-bar.hidden {
  display: none;
}
.ss-compass-center-tick {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 2px;
  height: 7px;
  background: #ffd966;
  border-radius: 0 0 2px 2px;
  z-index: 3;
}
.ss-compass-track {
  position: relative;
  width: 100%;
  height: 100%;
}
.ss-compass-marker {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  will-change: transform, opacity;
  pointer-events: none;
}
.ss-compass-cardinal {
  font-size: 0.62rem;
  font-weight: 800;
  color: rgba(255, 242, 212, 0.72);
  letter-spacing: 0.04em;
}
.ss-compass-cardinal.north {
  color: #ffd966;
}
.ss-compass-pin {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(253, 245, 228, 0.94);
  border: 1.5px solid #5c391b;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
}
.ss-compass-pin .icon {
  width: 12px;
  height: 12px;
}
.ss-compass-pin.quest {
  background: #ffe066;
  border-color: #8f5c0d;
  animation: ssQuestGlow 2s ease-in-out infinite;
}

/* Auto-Run Lock Button beside Thumbstick (44x44px touch target) */
.ss-autorun-btn {
  position: absolute;
  right: -52px;
  bottom: 10px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, rgba(253, 245, 228, 0.92) 0%, rgba(235, 214, 178, 0.92) 100%);
  border: 2px solid var(--ss-wood);
  box-shadow: var(--ss-shadow-soft);
  color: var(--ss-wood-dark);
  pointer-events: auto;
}
.ss-autorun-btn .icon {
  width: 20px;
  height: 20px;
}
.ss-autorun-btn.active {
  background: linear-gradient(180deg, #79bf68 0%, #4b8a3e 100%);
  border-color: #fff8ea;
  color: #fffdf8;
  box-shadow: 0 3px 0 #2f5b25, 0 0 0 3px rgba(121, 191, 104, 0.35);
}

/* Secondary action buttons (Jump + Quick-Equip Tool) */
.ss-action-btn {
  pointer-events: auto;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  background: linear-gradient(180deg, #fdf5e4 0%, #ebd5ae 100%);
  border: 2.5px solid var(--ss-wood);
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), 0 3px 0 var(--ss-wood-dark), 0 6px 14px rgba(34, 20, 10, 0.28);
  color: var(--ss-wood-dark);
  position: relative;
  touch-action: none;
}
.ss-action-btn .icon {
  width: 22px;
  height: 22px;
}
.ss-action-btn-lbl {
  font-size: 0.56rem;
  font-weight: 800;
  line-height: 1;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.ss-action-btn.jump {
  background: linear-gradient(180deg, #dff3fa 0%, #a8dcf0 100%);
  border-color: #2c6d8a;
  color: #194d66;
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.78), 0 3px 0 #1f536b, 0 6px 14px rgba(25, 77, 102, 0.28);
}
.ss-action-btn.tool {
  background: linear-gradient(180deg, #fff6db 0%, #f0d08a 100%);
  border-color: #8f5c14;
  color: #543208;
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.8), 0 3px 0 #7a4c0b, 0 6px 14px rgba(122, 76, 11, 0.28);
}

/* Quick-Equip Radial Wheel Overlay (#89) */
.ss-radial-backdrop {
  position: fixed;
  inset: 0;
  z-index: 65;
  background: rgba(28, 17, 9, 0.38);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  animation: ssFadeIn 0.14s ease;
}
.ss-radial-wheel {
  position: relative;
  width: 244px;
  height: 244px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(253, 245, 228, 0.24) 0%, rgba(58, 37, 21, 0.72) 72%);
  border: 3px solid rgba(255, 232, 186, 0.65);
  box-shadow: 0 16px 38px rgba(20, 11, 5, 0.5);
}
.ss-radial-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 70px;
  height: 70px;
  border-radius: 50%;
  background: linear-gradient(180deg, #fdf5e4 0%, #e7d0a6 100%);
  border: 2.5px solid var(--ss-wood);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 4px;
  font-size: 0.64rem;
  font-weight: 800;
  color: var(--ss-wood-dark);
}
.ss-radial-slice {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 60px;
  height: 60px;
  margin-left: -30px;
  margin-top: -30px;
  transform: translate(var(--rx), var(--ry));
  border-radius: 50%;
  background: linear-gradient(180deg, #fff9ec 0%, #ecd6ae 100%);
  border: 2.5px solid var(--ss-wood);
  box-shadow: 0 4px 10px rgba(28, 17, 9, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--ss-ink);
  transition: transform 0.12s ease, background 0.12s ease;
}
.ss-radial-slice .icon {
  width: 22px;
  height: 22px;
}
.ss-radial-slice span:last-child {
  font-size: 0.52rem;
  font-weight: 800;
  line-height: 1;
}
.ss-radial-slice.active,
.ss-radial-slice.hover {
  background: linear-gradient(180deg, #ffe588 0%, #efb435 100%);
  border-color: #fffdf5;
  transform: translate(var(--rx), var(--ry)) scale(1.12);
}

/* Inventory Bag Sort Toolbar (#95) */
.ss-bag-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.ss-bag-cats {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.ss-bag-cat-btn {
  min-height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 800;
  background: rgba(122, 75, 41, 0.12);
  color: var(--ss-wood-dark);
  border: 1.5px solid transparent;
}
.ss-bag-cat-btn.active {
  background: var(--ss-sage);
  color: #fffdf8;
  border-color: var(--ss-sage-dark);
}

/* End-of-Day Summary Ledger Modal (#97) */
.ss-ledger-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(24, 15, 9, 0.62);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  pointer-events: auto;
  animation: ssFadeIn 0.25s ease;
}
.ss-ledger-card {
  width: min(520px, calc(100vw - 28px));
  max-height: calc(100dvh - 28px);
  overflow-y: auto;
  padding: 18px 22px;
  border-radius: 22px;
  background:
    radial-gradient(circle at 20% 0%, rgba(255, 255, 255, 0.55) 0%, transparent 55%),
    linear-gradient(180deg, #fff9ec 0%, #f1e0be 100%);
  border: 3px solid var(--ss-wood);
  box-shadow: inset 0 0 0 2px rgba(255, 252, 244, 0.85), 0 6px 0 var(--ss-wood-dark), 0 22px 46px rgba(20, 11, 5, 0.5);
  animation: ssPanelRise 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
}
.ss-ledger-title {
  margin: 0 0 4px;
  font-family: var(--font-display);
  font-size: 1.32rem;
  color: var(--ss-wood-dark);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ss-ledger-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 12px 0;
}
.ss-ledger-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(255, 252, 244, 0.78);
  border: 1.5px solid rgba(122, 75, 41, 0.22);
  font-size: 0.82rem;
  font-weight: 800;
  color: var(--ss-ink);
}
.ss-ledger-val {
  color: var(--ss-sage-dark);
  font-weight: 800;
}
.ss-ledger-friends {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin: 8px 0 14px;
}
.ss-ledger-friend-chip {
  padding: 4px 10px;
  border-radius: 999px;
  background: #fde8ec;
  border: 1.5px solid #d8637d;
  color: #8c2d45;
  font-size: 0.75rem;
  font-weight: 800;
}

@media (max-width: 780px) {
  .ss-compass-bar {
    width: 146px;
    height: 26px;
    top: calc(48px + var(--safe-top));
  }
  .ss-hud-zone-badge {
    top: calc(80px + var(--safe-top));
  }
  .zone-banner-wrap {
    top: calc(112px + var(--safe-top));
  }
  .toast-stack {
    top: calc(112px + var(--safe-top));
  }
  .ss-action-btn {
    width: 48px;
    height: 48px;
  }
}

/* Phase 2 Landscape-First Mobile Touch Targets (44px+) */
.sheet-tab,
.sheet-body .btn,
.sheet-close,
.mg-action-btn,
.mg-close {
  min-height: 44px;
  min-width: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* ============================================================
   Phase 3A: Romance & Story Systems
   ============================================================ */
.ss-hud-subrow {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ss-mei-heart-pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 245, 248, 0.94);
  border: 2px solid #d97894;
  box-shadow: 0 2px 0 rgba(128, 48, 72, 0.24), 0 4px 10px rgba(34, 20, 10, 0.16);
  color: #8f2d4b;
  font-family: var(--font-body);
  font-size: 0.7rem;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.12s ease;
}

.ss-mei-heart-pill:active {
  transform: scale(0.95);
}

.ss-mei-heart-icon {
  color: #e3537c;
  font-size: 0.78rem;
  line-height: 1;
}

.ss-mei-heart-label {
  white-space: nowrap;
}

.ss-mei-heart-bar {
  width: 34px;
  height: 5px;
  border-radius: 999px;
  background: rgba(217, 120, 148, 0.24);
  overflow: hidden;
  display: inline-block;
}

.ss-mei-heart-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #ef7c9c, #d9416c);
}

.ss-mei-gift-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e3537c;
  box-shadow: 0 0 0 2px rgba(227, 83, 124, 0.25);
}

/* Dialogue Box Log & Gift Controls */
.vn-box-actions {
  position: absolute;
  top: -16px;
  right: 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  z-index: 4;
}

.vn-mini-btn {
  padding: 4px 10px;
  min-height: 28px;
  border-radius: 999px;
  border: 2px solid var(--ss-wood);
  background: linear-gradient(180deg, #fffaf0, #eedcb8);
  color: var(--ss-wood-dark);
  font-family: var(--font-body);
  font-size: 0.7rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 0 rgba(59, 34, 16, 0.28);
}

.vn-mini-btn:active {
  transform: translateY(1px);
}

.vn-gift-btn {
  background: linear-gradient(180deg, #fff0f4, #f9d1de);
  border-color: #c85c7c;
  color: #7d2440;
}

.vn-log-overlay {
  position: fixed;
  inset: 0;
  background: rgba(24, 14, 7, 0.56);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 80;
}

.vn-log-panel {
  width: min(560px, 92vw);
  max-height: 76dvh;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  border: 3px solid var(--ss-wood);
  background: linear-gradient(180deg, #fff9ec 0%, #f1e0bd 100%);
  box-shadow: 0 6px 0 var(--ss-wood-dark), 0 18px 40px rgba(0, 0, 0, 0.42);
  overflow: hidden;
}

.vn-log-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 2px solid rgba(122, 75, 41, 0.22);
  font-weight: 800;
  font-size: 0.9rem;
  color: var(--ss-wood-dark);
}

.vn-log-close {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid var(--ss-wood);
  background: #fff5e2;
  color: var(--ss-wood-dark);
  font-weight: 800;
  cursor: pointer;
}

.vn-log-scroll {
  padding: 10px 14px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vn-log-row {
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.62);
  border: 1.5px solid rgba(122, 75, 41, 0.16);
}

.vn-log-speaker {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.74rem;
  font-weight: 800;
  margin-bottom: 2px;
}

.vn-log-expr {
  font-size: 0.62rem;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(122, 75, 41, 0.1);
  color: var(--ss-wood-dark);
  text-transform: capitalize;
}

.vn-log-text {
  font-size: 0.82rem;
  line-height: 1.4;
  color: var(--ss-ink);
}

.vn-log-empty {
  padding: 18px;
  text-align: center;
  font-size: 0.84rem;
  color: var(--ss-wood);
  opacity: 0.8;
}

/* Neighbors Trait Card & XP Bars */
.ss-trait-card {
  margin-bottom: 8px;
  background: linear-gradient(180deg, #fff9ee, #f7e8cb);
}

.ss-trait-badge.trait-shy {
  background: #e9e4f8;
  color: #54418a;
}

.ss-trait-badge.trait-bold {
  background: #fde4e8;
  color: #9e2d48;
}

.ss-trait-badge.trait-teasing {
  background: #fff0d6;
  color: #995816;
}

.ss-mei-card {
  border-color: #d9829b;
  background: linear-gradient(180deg, #fff8fa, #f9e9ee);
}

.ss-xp-bar-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 3px 0 2px;
}

.ss-xp-bar {
  flex: 1;
  max-width: 110px;
  height: 6px;
  border-radius: 999px;
  background: rgba(122, 75, 41, 0.14);
  overflow: hidden;
}

.ss-xp-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.ss-xp-text {
  font-size: 0.64rem;
  font-weight: 800;
  color: var(--ss-wood-dark);
  opacity: 0.78;
}

/* Handwritten Mailbox Letters */
.ss-letter-card.handwritten {
  background: linear-gradient(180deg, #fffbf0 0%, #f5e6c5 100%);
  border: 2px solid #c9a673;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.7);
}

.ss-letter-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ss-wax-seal {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: #fff6e8;
  font-size: 0.72rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.22);
}

.ss-letter-body {
  font-size: 0.85rem;
  line-height: 1.5;
  color: var(--ss-ink);
  font-style: italic;
  font-family: Georgia, 'Times New Roman', serif;
  padding: 2px 4px;
}

.ss-letter-signoff {
  font-size: 0.8rem;
  font-weight: 700;
  font-style: italic;
  font-family: Georgia, 'Times New Roman', serif;
  color: var(--ss-wood-dark);
  text-align: right;
  opacity: 0.9;
}

/* Grandmother's Journal Pages */
.ss-journal-page.unlocked {
  background: linear-gradient(180deg, #fffaf0 0%, #f1dfb9 100%);
  border: 2px solid #b58d58;
}

.ss-journal-page.locked {
  background: rgba(232, 220, 198, 0.65);
  border: 2px dashed rgba(122, 75, 41, 0.35);
  opacity: 0.85;
}

.ss-journal-body {
  font-size: 0.84rem;
  line-height: 1.52;
  color: #3f2b18;
  font-family: Georgia, 'Times New Roman', serif;
  padding-top: 2px;
}

@media (max-height: 500px) and (orientation: landscape) {
  .ss-mei-heart-pill {
    padding: 2px 8px;
    font-size: 0.66rem;
  }
  .vn-box-actions {
    top: -15px;
    right: 12px;
  }
  .vn-mini-btn {
    min-height: 24px;
    padding: 2px 8px;
    font-size: 0.66rem;
  }
}
`;

export function injectUiStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = OVERHAUL_CSS;
  document.head.appendChild(style);
}
