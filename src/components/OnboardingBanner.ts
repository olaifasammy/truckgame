import { action, toast } from '../core/ui';
import { set } from '../core/store';

action('onboard-go-garage', () => {
  set(S => {
    S.tab = 'garage';
  });
});

action('onboard-dismiss', () => {
  set(S => {
    S.onboardingDismissed = true;
  });
  toast('Quick-start guide hidden. Manage your fleet anytime from Garage & HQ Depot.', 'info');
});

export function renderOnboardingBanner(S: any): string {
  const completedLoads = S.loads || 0;
  if (S.onboardingDismissed || completedLoads >= 1) {
    return '';
  }

  const activeJobs = (S.active || []).length;
  const fleetCount = (S.fleet || []).length;
  const driverCount = (S.drivers || []).length;
  const hasActiveRun = activeJobs > 0;
  const step1Done = fleetCount > 0 && driverCount > 0;
  const step2Done = hasActiveRun;
  const step3Done = completedLoads >= 1;

  const progressPct = step3Done ? 100 : step2Done ? 66 : step1Done ? 33 : 0;

  return `
    <section aria-label="First Run Mission" style="background:linear-gradient(135deg, rgba(20,27,45,0.98), rgba(14,19,32,0.98)); border:1px solid rgba(193,154,91,0.45); border-radius:12px; padding:14px; margin:0 0 12px; box-shadow:0 6px 20px rgba(0,0,0,0.35);">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
        <div>
          <div style="font-size:11px; font-weight:900; color:var(--gold); letter-spacing:0.8px; text-transform:uppercase;">
            FIRST DISPATCH GUIDE · ⚡ 6× STARTER SPEED
          </div>
          <div style="font-size:14px; font-weight:800; color:var(--tx); margin-top:2px;">
            ${hasActiveRun ? 'Truck in Transit — Fast Starter Run' : 'Launch Your First 2 Fast-Tracked Contracts'}
          </div>
        </div>
        <button data-act="onboard-dismiss" aria-label="Dismiss guide" style="background:var(--s2); border:1px solid var(--line); color:var(--mu); border-radius:7px; padding:6px 11px; font-size:11px; font-weight:700; cursor:pointer; flex-shrink:0;">
          Dismiss
        </button>
      </div>

      <!-- Progress bar -->
      <div style="height:6px; background:var(--s2); border-radius:999px; overflow:hidden; margin-bottom:12px;">
        <div style="height:100%; width:${progressPct}%; background:linear-gradient(90deg, var(--gold), var(--grn)); transition:width 0.3s ease;"></div>
      </div>

      <!-- Checklist steps -->
      <div style="display:flex; flex-direction:column; gap:8px; font-size:12px; margin-bottom:12px;">
        <div style="display:flex; align-items:center; gap:8px; color:${step1Done ? 'var(--grn)' : 'var(--tx)'};">
          <span style="width:20px; height:20px; border-radius:50%; background:${step1Done ? 'rgba(16,185,129,0.18)' : 'var(--s2)'}; border:1px solid ${step1Done ? 'var(--grn)' : 'var(--line)'}; display:grid; place-items:center; font-size:11px; font-weight:900; flex-shrink:0;">
            ${step1Done ? '✓' : '1'}
          </span>
          <span>Fleet Ready: <b>${fleetCount} Truck</b> &amp; <b>${driverCount} Driver</b> stationed at HQ</span>
        </div>

        <div style="display:flex; align-items:center; gap:8px; color:${step2Done ? 'var(--grn)' : 'var(--tx)'};">
          <span style="width:20px; height:20px; border-radius:50%; background:${step2Done ? 'rgba(16,185,129,0.18)' : 'var(--s2)'}; border:1px solid ${step2Done ? 'var(--grn)' : 'var(--line)'}; display:grid; place-items:center; font-size:11px; font-weight:900; flex-shrink:0;">
            ${step2Done ? '✓' : '2'}
          </span>
          <span>Open <b>Garage</b>, pick a hub contract &amp; dispatch your truck</span>
        </div>

        <div style="display:flex; align-items:center; gap:8px; color:${step3Done ? 'var(--grn)' : 'var(--mu)'};">
          <span style="width:20px; height:20px; border-radius:50%; background:var(--s2); border:1px solid var(--line); display:grid; place-items:center; font-size:11px; font-weight:900; flex-shrink:0;">
            3
          </span>
          <span>${hasActiveRun ? `<b>${activeJobs} load</b> currently in transit — complete delivery to earn profit &amp; XP` : 'Complete your first delivery to unlock profit &amp; XP'}</span>
        </div>
      </div>

      ${!hasActiveRun ? `
        <button class="btn gold" data-act="onboard-go-garage" style="width:100%;">
          Open Garage &amp; Dispatch First Load
        </button>
      ` : ''}
    </section>
  `;
}
