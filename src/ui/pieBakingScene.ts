/**
 * Interactive Pie-Baking Scene with Mei (Phase 3B signature scene).
 * A cozy 3-step tactile mini-game: pick a filling, stir the dough, and pull the pie from the oven
 * right in the golden-brown sweet spot!
 */

export interface PieBakingOutcome {
  filling: 'berry' | 'apple' | 'honey';
  grade: 'perfect' | 'cozy';
  coins: number;
  hearts: number;
}

export function openPieBakingScene(onComplete: (outcome: PieBakingOutcome) => void): void {
  const existing = document.getElementById('pie-baking-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'pie-baking-overlay';
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 2600;
    display: flex; align-items: center; justify-content: center;
    background: rgba(34, 24, 18, 0.58);
    backdrop-filter: blur(5px);
    padding: 16px;
    font-family: system-ui, -apple-system, sans-serif;
  `;

  let step: 'filling' | 'stir' | 'bake' | 'done' = 'filling';
  let filling: 'berry' | 'apple' | 'honey' = 'berry';
  let stirs = 0;
  let gaugePos = 0.08;
  let gaugeDir = 1;
  let rafId = 0;
  let lastTs = performance.now();

  const card = document.createElement('div');
  card.style.cssText = `
    width: min(420px, 100%);
    background: linear-gradient(180deg, #fff8ec 0%, #f5e6cc 100%);
    border: 2px solid #c9a675;
    border-radius: 22px;
    box-shadow: 0 18px 46px rgba(32, 20, 12, 0.35);
    padding: 20px;
    color: #3d2a1d;
    text-align: center;
  `;
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const cleanup = (): void => {
    if (rafId) cancelAnimationFrame(rafId);
    overlay.remove();
  };

  const renderFilling = (): void => {
    card.innerHTML = `
      <div style="font-size:28px;margin-bottom:4px;">🥧</div>
      <h3 style="margin:0 0 6px;font-size:20px;color:#5a3721;">Baking Together with Mei</h3>
      <p style="margin:0 0 14px;font-size:13px;color:#6e4e37;line-height:1.45;">
        “I tied my apron on crooked already... Which filling should we bake first, Rowan?”
      </p>
      <div style="display:grid;gap:8px;">
        <button data-fill="berry" style="padding:11px 14px;border-radius:14px;border:1.5px solid #b85c75;background:#fff0f4;color:#692638;font-weight:700;cursor:pointer;">🫐 Meadow & Cobalt Berry</button>
        <button data-fill="apple" style="padding:11px 14px;border-radius:14px;border:1.5px solid #bf7642;background:#fff3e6;color:#693818;font-weight:700;cursor:pointer;">🍎 Cinnamon Orchard Apple</button>
        <button data-fill="honey" style="padding:11px 14px;border-radius:14px;border:1.5px solid #cca13b;background:#fffbe6;color:#634b12;font-weight:700;cursor:pointer;">🍯 Lavender Meadow Honey</button>
      </div>
      <button id="pie-cancel" style="margin-top:12px;background:none;border:none;color:#82624a;font-size:12px;cursor:pointer;">Maybe later</button>
    `;
    card.querySelectorAll<HTMLButtonElement>('[data-fill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filling = (btn.dataset.fill as 'berry' | 'apple' | 'honey') || 'berry';
        step = 'stir';
        renderStir();
      });
    });
    card.querySelector('#pie-cancel')?.addEventListener('click', cleanup);
  };

  const renderStir = (): void => {
    const pct = Math.round((stirs / 5) * 100);
    card.innerHTML = `
      <div style="font-size:28px;margin-bottom:4px;">🥣</div>
      <h3 style="margin:0 0 6px;font-size:19px;color:#5a3721;">Fold the Pie Dough</h3>
      <p style="margin:0 0 12px;font-size:13px;color:#6e4e37;">
        ${stirs < 2 ? '“Careful — a tiny cloud of flour just landed on your nose!”' : '“Ooh, it’s coming together so smoothly!”'}
      </p>
      <div style="height:14px;background:#e4cfb0;border-radius:999px;overflow:hidden;margin:0 0 14px;">
        <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#d99a4e,#c95c44);transition:width .16s ease;"></div>
      </div>
      <button id="pie-stir-btn" style="padding:12px 26px;border-radius:999px;border:none;background:#c95c44;color:#fff;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(150,60,40,0.3);">
        Stir (${stirs}/5)
      </button>
    `;
    card.querySelector('#pie-stir-btn')?.addEventListener('click', () => {
      stirs += 1;
      if (stirs >= 5) {
        step = 'bake';
        renderBake();
      } else {
        renderStir();
      }
    });
  };

  const renderBake = (): void => {
    card.innerHTML = `
      <div style="font-size:28px;margin-bottom:4px;">🔥</div>
      <h3 style="margin:0 0 6px;font-size:19px;color:#5a3721;">Pull From the Oven!</h3>
      <p style="margin:0 0 14px;font-size:13px;color:#6e4e37;">
        “Tap when the pointer hits the warm golden crust zone!”
      </p>
      <div style="position:relative;height:28px;background:#4a3121;border-radius:999px;overflow:hidden;border:2px solid #8c6442;margin-bottom:16px;">
        <div style="position:absolute;left:36%;width:28%;top:0;bottom:0;background:linear-gradient(90deg,#e5a94c,#f7cf6f,#e5a94c);"></div>
        <div id="pie-needle" style="position:absolute;top:2px;bottom:2px;width:10px;border-radius:6px;background:#fff8ec;box-shadow:0 0 8px rgba(255,255,255,0.9);left:8%;"></div>
      </div>
      <button id="pie-pull-btn" style="padding:12px 26px;border-radius:999px;border:none;background:#4f8c5e;color:#fff;font-size:15px;font-weight:700;cursor:pointer;">
        Pull Out Pie!
      </button>
    `;
    const needle = card.querySelector<HTMLElement>('#pie-needle');
    lastTs = performance.now();
    const tick = (now: number): void => {
      if (step !== 'bake') return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      gaugePos += gaugeDir * dt * 1.15;
      if (gaugePos >= 0.94) {
        gaugePos = 0.94;
        gaugeDir = -1;
      } else if (gaugePos <= 0.04) {
        gaugePos = 0.04;
        gaugeDir = 1;
      }
      if (needle) needle.style.left = `${(gaugePos * 100).toFixed(1)}%`;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    card.querySelector('#pie-pull-btn')?.addEventListener('click', () => {
      step = 'done';
      if (rafId) cancelAnimationFrame(rafId);
      const perfect = gaugePos >= 0.34 && gaugePos <= 0.66;
      const outcome: PieBakingOutcome = {
        filling,
        grade: perfect ? 'perfect' : 'cozy',
        coins: perfect ? 85 : 50,
        hearts: perfect ? 85 : 60,
      };
      renderDone(outcome);
    });
  };

  const renderDone = (outcome: PieBakingOutcome): void => {
    const label =
      outcome.filling === 'berry'
        ? 'Meadow & Cobalt Berry Pie'
        : outcome.filling === 'apple'
          ? 'Cinnamon Orchard Apple Pie'
          : 'Lavender Meadow Honey Pie';
    card.innerHTML = `
      <div style="font-size:34px;margin-bottom:4px;">${outcome.grade === 'perfect' ? '✨🥧✨' : '🥧💛'}</div>
      <h3 style="margin:0 0 6px;font-size:20px;color:#5a3721;">
        ${outcome.grade === 'perfect' ? 'Golden Perfection!' : 'Warm & Cozy!'}
      </h3>
      <p style="margin:0 0 12px;font-size:13px;color:#6e4e37;line-height:1.45;">
        ${
          outcome.grade === 'perfect'
            ? `“The crust is flaky and glowing! Here — let me brush a little flour off your cheek... our best ${label} yet!”`
            : `“A tiny bit rustic, just like us! Still tastes like the sweetest ${label} in Cloverhollow.”`
        }
      </p>
      <div style="font-size:13px;font-weight:700;color:#4f8c5e;margin-bottom:14px;">
        +${outcome.hearts} ♥ with Mei · +${outcome.coins}g · 📸 Polaroid Saved!
      </div>
      <button id="pie-done-btn" style="padding:11px 24px;border-radius:999px;border:none;background:#c95c44;color:#fff;font-size:14px;font-weight:700;cursor:pointer;">
        Share a Slice
      </button>
    `;
    card.querySelector('#pie-done-btn')?.addEventListener('click', () => {
      cleanup();
      onComplete(outcome);
    });
  };

  renderFilling();
}
