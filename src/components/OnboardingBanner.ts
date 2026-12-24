import { action, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { getTruckRegistrationStatus } from '../domain/trucks/registration';

action('onboard-go-garage', () => {
  set((S) => {
    S.tab = 'garage';
  });
});

action('onboard-go-drivers', () => {
  set((S) => {
    S.tab = 'drivers';
  });
});

action('onboard-go-gov', () => {
  set((S) => {
    S.tab = 'government';
  });
});

action('onboard-go-townhall', () => {
  set((S) => {
    S.tab = 'townhall';
  });
});

action('onboard-toggle', () => {
  set((S) => {
    S.onboardingCollapsed = !S.onboardingCollapsed;
  });
  refresh();
});

action('onboard-dismiss', () => {
  set((S) => {
    S.onboardingDismissed = true;
  });
  toast('New Player Guide hidden. Re-enable it anytime in Settings.', 'info');
});

export function renderOnboardingBanner(S: any): string {
  const completedLoads = S.loads || 0;
  if (S.onboardingDismissed || completedLoads >= 2) {
    return '';
  }

  const activeJobs = (S.active || []).length;
  const fleet = S.fleet || [];
  const drivers = S.drivers || [];
  const hasRegisteredTruck = fleet.some((t: any) => {
    const reg = getTruckRegistrationStatus(t, S);
    return reg && reg.isRegistered;
  });

  const step1Done = fleet.length > 0 && drivers.length > 0;
  const step2Done = hasRegisteredTruck;
  const step3Done = activeJobs > 0 || completedLoads >= 1;
  const step4Done = completedLoads >= 1;

  const doneCount = [step1Done, step2Done, step3Done, step4Done].filter(Boolean).length;
  const progressPct = Math.round((doneCount / 4) * 100);
  const collapsed = !!S.onboardingCollapsed;

  let nextActionLabel = 'Open Dispatch & Garage →';
  let nextActionAct = 'onboard-go-garage';
  if (!step1Done) {
    nextActionLabel = 'Recruit Driver in Town Hall →';
    nextActionAct = 'onboard-go-drivers';
  } else if (!step2Done) {
    nextActionLabel = 'Register Tractor at DMV →';
    nextActionAct = 'onboard-go-gov';
  } else if (!step3Done) {
    nextActionLabel = 'Dispatch First Load →';
    nextActionAct = 'onboard-go-garage';
  }

  return `
    <section aria-label="New Player Operations Guide" style="background:linear-gradient(135deg, rgba(19,26,42,0.98), rgba(11,17,32,0.98)); border:1px solid rgba(255,215,0,0.4); border-radius:14px; padding:12px 14px; margin:0 0 12px; box-shadow:0 8px 24px rgba(0,0,0,0.35);">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <div style="min-width:0; flex:1;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span style="font-size:10px; font-weight:900; color:#090d16; background:var(--gold); padding:2px 7px; border-radius:999px; letter-spacing:0.6px;">
              6× STARTER BOOST
            </span>
            <span style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono); letter-spacing:0.6px;">
              NEW CARRIER GUIDE · ${doneCount}/4
            </span>
          </div>
          <div style="font-size:14px; font-weight:900; color:var(--tx); margin-top:4px;">
            ${activeJobs > 0
              ? `Live Haul in Transit (${activeJobs} Active)`
              : completedLoads === 1
                ? '1st Contract Settled — Complete 1 More!'
                : 'Launch Your Logistics Empire'}
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
          <button data-act="onboard-toggle" style="background:var(--s2); border:1px solid var(--line); color:var(--tx); border-radius:8px; padding:5px 9px; font-size:10px; font-weight:800; cursor:pointer;">
            ${collapsed ? 'Expand' : 'Hide'}
          </button>
          <button data-act="onboard-dismiss" aria-label="Dismiss guide" style="background:var(--s2); border:1px solid var(--line); color:var(--mu); border-radius:8px; padding:5px 9px; font-size:10px; font-weight:700; cursor:pointer;">
            ✕
          </button>
        </div>
      </div>

      <!-- Progress Bar -->
      <div style="height:5px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden; margin-top:10px;">
        <div style="height:100%; width:${progressPct}%; background:linear-gradient(90deg, var(--gold), #10b981); transition:width 0.3s ease;"></div>
      </div>

      ${!collapsed ? `
        <div style="display:flex; flex-direction:column; gap:7px; font-size:11.5px; margin-top:11px; margin-bottom:11px;">
          ${[
            {
              done: step1Done,
              num: 1,
              title: 'Stage Fleet & Driver',
              sub: `${fleet.length} tractor & ${drivers.length} driver stationed at ${S.hqCity || 'HQ'}`,
              act: 'onboard-go-drivers',
            },
            {
              done: step2Done,
              num: 2,
              title: 'DMV Plate & Compliance',
              sub: step2Done ? 'Commercial plate active & DOT compliant' : 'Register your tractor in Government → DMV',
              act: 'onboard-go-gov',
            },
            {
              done: step3Done,
              num: 3,
              title: 'Dispatch Revenue Freight',
              sub: step3Done ? `${activeJobs} active run / ${completedLoads} settled` : 'Tap Dispatch & Garage on the map to assign cargo',
              act: 'onboard-go-garage',
            },
            {
              done: step4Done,
              num: 4,
              title: 'Earn Profit & Climb to VIP Rank',
              sub: 'Complete deliveries for XP toward VIP 1 (3,500 XP) & Town Hall bids',
              act: 'onboard-go-townhall',
            },
          ]
            .map(
              (st) => `
              <div data-act="${st.act}" style="display:flex; align-items:flex-start; gap:8px; padding:7px 9px; border-radius:10px; background:${st.done ? 'rgba(16,185,129,0.08)' : 'rgba(255,255,255,0.03)'}; border:1px solid ${st.done ? 'rgba(16,185,129,0.3)' : 'var(--line)'}; cursor:pointer;">
                <span style="width:20px; height:20px; border-radius:50%; background:${st.done ? 'rgba(16,185,129,0.2)' : 'var(--s2)'}; border:1px solid ${st.done ? 'var(--grn)' : 'var(--line)'}; color:${st.done ? 'var(--grn)' : 'var(--gold)'}; display:grid; place-items:center; font-size:10.5px; font-weight:900; flex-shrink:0; margin-top:1px;">
                  ${st.done ? '✓' : st.num}
                </span>
                <div style="min-width:0; flex:1;">
                  <div style="font-weight:800; color:${st.done ? 'var(--grn)' : 'var(--tx)'}; font-size:11.5px;">${st.title}</div>
                  <div style="font-size:10.5px; color:var(--mu); margin-top:1px;">${st.sub}</div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>

        ${!step3Done ? `
          <button class="btn gold" data-act="${nextActionAct}" style="width:100%; font-size:11.5px; font-weight:900; padding:10px;">
            ${nextActionLabel}
          </button>
        ` : ''}
      ` : ''}
    </section>
  `;
}
