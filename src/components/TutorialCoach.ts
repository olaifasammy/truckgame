/**
 * Interactive 3-Minute First-Run Tutorial Coach
 * Compact floating bottom-top card guiding new players through their first loop:
 *   0: Welcome to Command Center -> Tap Garage
 *   1: Grab Your First Load (suggests ⚡ FLASH 1.6×)
 *   2: Watch Live Operations (Sim Speed & En-Route Events)
 *   3: Claim $1,500 Rookie Launch Bonus!
 */

import { action, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { showCelebration } from '../core/feedback';

const TUTORIAL_BONUS_USD = 1500;

action('tut-next', () => {
  set((S) => {
    const cur = Number(S.tutorialStep) || 0;
    S.tutorialStep = Math.min(3, cur + 1);
  });
  refresh();
});

action('tut-go-garage', () => {
  set((S) => {
    S.tutorialStep = Math.max(Number(S.tutorialStep) || 0, 1);
    S.tab = 'garage';
  });
  refresh();
});

action('tut-go-settings', () => {
  set((S) => {
    S.tutorialStep = Math.max(Number(S.tutorialStep) || 0, 2);
    S.tab = 'settings';
  });
  refresh();
});

action('tut-claim', () => {
  let claimed = false;
  set((S) => {
    if (S.tutorialCompleted) return;
    S.money = Math.round(((Number(S.money) || 0) + TUTORIAL_BONUS_USD) * 100) / 100;
    S.tutorialCompleted = true;
    S.tutorialDismissed = true;
    S.tutorialStep = 4;
    claimed = true;
  });
  if (claimed) {
    showCelebration({
      title: 'TUTORIAL COMPLETE',
      subtitle: 'Command Center Ready · Happy Hauling!',
      amountLabel: `+$${TUTORIAL_BONUS_USD.toLocaleString()}`,
      metaChips: ['Rookie Bonus', '4/4 Steps'],
      accent: 'gold',
    });
  }
  refresh();
});

action('tut-skip', () => {
  set((S) => {
    S.tutorialDismissed = true;
  });
  toast('Quick tutorial skipped. Replay anytime via Settings → Show Guide.', 'info');
  refresh();
});

export function renderTutorialCoach(S: any): string {
  if (!S || !S.isAuthenticated) return '';
  if (S.tutorialDismissed || S.tutorialCompleted) return '';
  // Don't fight an urgent road event popup
  if (S.pendingRoadEvent) return '';
  // Veteran players (3+ loads already done and never started tutorial) skip automatically
  if ((Number(S.loads) || 0) >= 3 && S.tutorialStep === undefined) return '';

  const activeCount = Array.isArray(S.active) ? S.active.length : 0;
  const loadsDone = Number(S.loads) || 0;
  let step = Number(S.tutorialStep) || 0;

  // Auto-advance smartly when the player completes the real action
  if (step < 2 && (activeCount > 0 || loadsDone >= 1)) step = 2;
  if (step < 3 && loadsDone >= 1) step = 3;

  const steps = [
    {
      badge: 'STEP 1 OF 4 · COMMAND CENTER',
      title: 'Tap Any Building on the Map',
      body: 'Every building shows a real photo, live fleet stats, and quick entry. Tap Dispatch & Garage to assign your first truck.',
      primaryLabel: 'Open Garage →',
      primaryAct: 'tut-go-garage',
      secondaryLabel: 'Next',
      secondaryAct: 'tut-next',
    },
    {
      badge: 'STEP 2 OF 4 · FIRST CONTRACT',
      title: 'Dispatch a ⚡ FLASH 1.6× Load',
      body: 'Open your HQ hub Jobs tab and grab the gold Flash contract (higher pay, 5-min timer). Once rolling, this guide advances automatically.',
      primaryLabel: 'Go to Garage →',
      primaryAct: 'tut-go-garage',
      secondaryLabel: 'Next',
      secondaryAct: 'tut-next',
    },
    {
      badge: 'STEP 3 OF 4 · LIVE OPERATIONS',
      title: 'Control Speed & Road Events',
      body: 'Adjust game speed (0.5×–5×) in Settings anytime. Watch for 2-choice En-Route Incident popups while your trucks haul.',
      primaryLabel: 'Finish & Claim →',
      primaryAct: 'tut-next',
      secondaryLabel: 'Speed Settings',
      secondaryAct: 'tut-go-settings',
    },
    {
      badge: 'STEP 4 OF 4 · LAUNCH BONUS',
      title: 'You Are Ready to Roll!',
      body: 'Claim your $1,500 Rookie Launch Bonus to fund fuel, tires, or your next trailer expansion.',
      primaryLabel: `Claim +$${TUTORIAL_BONUS_USD.toLocaleString()}`,
      primaryAct: 'tut-claim',
      secondaryLabel: '',
      secondaryAct: '',
    },
  ];

  const cur = steps[Math.min(steps.length - 1, Math.max(0, step))];
  const pct = Math.round(((step + 1) / 4) * 100);

  return `
    <div
      role="region"
      aria-label="Interactive Quick Tutorial"
      style="position:fixed; left:50%; transform:translateX(-50%); top:calc(62px + env(safe-area-inset-top)); width:calc(100% - 20px); max-width:460px; z-index:9200; background:linear-gradient(155deg,rgba(15,23,42,0.97),rgba(8,14,28,0.97)); border:1px solid rgba(255,215,0,0.48); border-radius:14px; padding:11px 13px; box-shadow:0 12px 32px rgba(0,0,0,0.68);"
    >
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span style="font-size:10px; font-weight:900; letter-spacing:0.6px; color:#ffd700; font-family:var(--font-mono);">${cur.badge}</span>
        <button data-act="tut-skip" style="background:transparent; border:none; color:#94a3b8; font-size:10.5px; font-weight:700; cursor:pointer; padding:2px 4px;">Skip</button>
      </div>
      <div style="height:3px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden; margin:6px 0 8px;">
        <div style="height:100%; width:${pct}%; background:linear-gradient(90deg,#ffd700,#10b981); transition:width 0.3s ease;"></div>
      </div>
      <div style="font-size:13.5px; font-weight:900; color:#f8fafc;">${cur.title}</div>
      <div style="font-size:11px; color:#cbd5e1; line-height:1.38; margin-top:3px;">${cur.body}</div>
      <div style="display:flex; gap:8px; margin-top:10px;">
        <button class="btn gold" data-act="${cur.primaryAct}" style="flex:1; padding:8px 12px; min-height:34px; font-size:11px; font-weight:900; border-radius:9px;">
          ${cur.primaryLabel}
        </button>
        ${cur.secondaryLabel ? `
          <button class="btn alt" data-act="${cur.secondaryAct}" style="padding:8px 12px; min-height:34px; font-size:11px; font-weight:800; border-radius:9px;">
            ${cur.secondaryLabel}
          </button>
        ` : ''}
      </div>
    </div>
  `;
}
