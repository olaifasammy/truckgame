import { action, fmt } from '../../../core/ui';
import { refresh } from '../../../core/store';
import { INSURANCE_POLICIES } from '../../../domain/finance/banking';
import {
  calculateUnderwritingProfile,
  DEDUCTIBLE_TIERS,
  DeductibleTier,
  getEffectivePolicyNumbers
} from '../../../domain/finance/insurance';
import { TRUCK_MODELS } from '../../../domain/trucks/trucks.data';

const INS_UNIT_PAGE_SIZE = 6;
let insuranceUnitPage = 1;

action('ins-unit-prev', () => {
  if (insuranceUnitPage > 1) {
    insuranceUnitPage--;
    refresh();
  }
});

action('ins-unit-next', () => {
  insuranceUnitPage++;
  refresh();
});

export function renderInsuranceTab(S: any): string {
  const ins = S.insurance || { liability: true, collision: true, cargo: false };
  const profile = calculateUnderwritingProfile(S);
  const fleet = Array.isArray(S.fleet) ? S.fleet : [];
  const claims = Array.isArray(S.insuranceClaims) ? S.insuranceClaims : [];

  const riskTextColor =
    profile.riskGrade === 'LOW RISK'
      ? 'text-emerald-400'
      : profile.riskGrade === 'MODERATE'
        ? 'text-amber-300'
        : 'text-rose-400';

  const safetyTextColor =
    profile.safetyGrade === 'SATISFACTORY'
      ? 'text-emerald-400'
      : profile.safetyGrade === 'CONDITIONAL'
        ? 'text-amber-300'
        : 'text-rose-400';

  const totalUnitPages = Math.max(1, Math.ceil(fleet.length / INS_UNIT_PAGE_SIZE));
  if (insuranceUnitPage > totalUnitPages) insuranceUnitPage = totalUnitPages;
  const unitStart = (insuranceUnitPage - 1) * INS_UNIT_PAGE_SIZE;
  const pagedFleet = fleet.slice(unitStart, unitStart + INS_UNIT_PAGE_SIZE);

  return `
    <div class="space-y-3">
      <!-- Underwriting & Risk Summary -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3.5">
        <div class="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-slate-800">
          <div>
            <h3 class="m-0 text-[15px] font-extrabold text-slate-100">Risk &amp; Underwriting Desk</h3>
            <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">
              DOT Safety: <span class="font-bold ${safetyTextColor}">${profile.safetyGrade}</span> ·
              Rate Multiplier: <span class="font-mono tabular-nums font-bold text-slate-200">${profile.premiumMultiplier.toFixed(2)}x</span>
            </p>
          </div>
          <div class="text-right">
            <div class="text-[10.5px] text-slate-400 uppercase">Underwriting Grade</div>
            <div class="font-mono tabular-nums text-[14px] font-extrabold ${riskTextColor}">
              ${profile.riskGrade} (${profile.riskScore}/100)
            </div>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-2.5">
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3">
            <div class="text-[10.5px] text-slate-400">Daily Premium</div>
            <div class="mt-1 font-mono tabular-nums text-[15px] font-extrabold text-rose-400">-${fmt(profile.dailyPremiumUsd)}/d</div>
            <div class="text-[10.5px] text-slate-500 mt-0.5">${profile.activePolicies}/3 active</div>
          </div>
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3">
            <div class="text-[10.5px] text-slate-400">Fleet Health</div>
            <div class="mt-1 font-mono tabular-nums text-[15px] font-extrabold ${profile.avgFleetHealth >= 80 ? 'text-emerald-400' : 'text-amber-300'}">${profile.avgFleetHealth}%</div>
            <div class="text-[10.5px] text-slate-500 mt-0.5">${profile.uncompliantTrucks} uncompliant</div>
          </div>
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3">
            <div class="text-[10.5px] text-slate-400">Claims Paid</div>
            <div class="mt-1 font-mono tabular-nums text-[15px] font-extrabold text-slate-100">${fmt(profile.totalClaimsPaidUsd)}</div>
            <div class="text-[10.5px] text-slate-500 mt-0.5">${profile.claimCount} on record</div>
          </div>
        </div>

        ${(profile.uncompliantTrucks > 0 || profile.fatiguedDrivers > 0) ? `
          <div class="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-[12px] text-amber-200 leading-relaxed">
            <strong>Underwriting Notice:</strong>
            ${profile.uncompliantTrucks > 0 ? `${profile.uncompliantTrucks} unit(s) lack active registration or inspection (raises premiums and voids collision claims)` : ''}${profile.uncompliantTrucks > 0 && profile.fatiguedDrivers > 0 ? ' · ' : ''}${profile.fatiguedDrivers > 0 ? `${profile.fatiguedDrivers} driver(s) flagged for high fatigue` : ''}.
          </div>
        ` : ''}
      </section>

      <!-- Deductible Tier Selector -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-2.5">
        <div class="text-[12px] font-bold uppercase tracking-wide text-slate-300">Deductible &amp; Retention Schedule</div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          ${(Object.keys(DEDUCTIBLE_TIERS) as DeductibleTier[]).map(tierKey => {
            const t = DEDUCTIBLE_TIERS[tierKey];
            const isActive = profile.tier.id === t.id;
            return `
              <button
                type="button"
                data-act="set-insurance-tier"
                data-tier="${t.id}"
                class="min-h-[56px] text-left p-3 rounded-xl border transition-all cursor-pointer ${isActive ? 'bg-amber-400/12 border-amber-400/60 text-slate-100' : 'bg-[#0b1220] border-slate-800 text-slate-300 hover:border-slate-700'}"
              >
                <div class="text-[12.5px] font-extrabold ${isActive ? 'text-amber-300' : 'text-slate-100'}">${t.label}</div>
                <div class="text-[11px] text-slate-400 mt-1 leading-snug">${t.desc}</div>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Commercial Coverage Policies -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-2.5">
        <div class="text-[12px] font-bold uppercase tracking-wide text-slate-300">Commercial Coverage Policies</div>
        <div class="space-y-2.5">
          ${Object.values(INSURANCE_POLICIES).map(p => {
            const active = !!ins[p.id];
            const eff = getEffectivePolicyNumbers(p, profile);
            return `
              <div class="rounded-xl bg-[#0b1220] border ${active ? 'border-emerald-500/40' : 'border-slate-800'} p-3.5 space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-[14px] font-extrabold text-slate-100">${p.name}</span>
                      <span class="text-[11px] font-bold ${active ? 'text-emerald-400' : 'text-slate-400'}">
                        · ${active ? 'Enrolled' : 'Inactive'}
                      </span>
                    </div>
                    <div class="text-[11px] font-semibold text-amber-300 mt-0.5">${p.type}</div>
                    <p class="m-0 text-[12px] text-slate-400 mt-1.5 leading-relaxed">${p.desc}</p>
                  </div>
                  <button
                    type="button"
                    data-act="toggle-insurance"
                    data-id="${p.id}"
                    class="min-h-[40px] px-4 rounded-xl text-[12px] font-extrabold whitespace-nowrap cursor-pointer transition-all shrink-0 ${active ? 'bg-[#141d31] border border-slate-700 text-slate-200 hover:border-rose-500/50 hover:text-rose-300' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'}"
                  >
                    ${active ? 'Cancel' : 'Enroll'}
                  </button>
                </div>

                <div class="grid grid-cols-3 gap-3 pt-2.5 border-t border-slate-800/80 font-mono tabular-nums">
                  <div>
                    <div class="text-[10.5px] text-slate-400">Daily Rate</div>
                    <div class="text-[12.5px] font-bold text-slate-100">${fmt(eff.dailyCost)}/d</div>
                  </div>
                  <div>
                    <div class="text-[10.5px] text-slate-400">Coverage</div>
                    <div class="text-[12.5px] font-bold text-emerald-400">${p.coveragePct}%</div>
                  </div>
                  <div>
                    <div class="text-[10.5px] text-slate-400">Deductible</div>
                    <div class="text-[12.5px] font-bold text-amber-300">${fmt(eff.deductible)}</div>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Fleet Underwriting Matrix & Claims -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="m-0 text-[13px] font-extrabold text-slate-100">Unit Underwriting Status</h3>
            <span class="font-mono tabular-nums text-[11.5px] text-slate-400">${fleet.length} Units</span>
          </div>

          ${fleet.length === 0 ? `
            <div class="rounded-xl bg-[#0b1220] border border-dashed border-slate-800 py-6 px-4 text-center text-[12px] text-slate-400">
              No tractors in fleet yet.
            </div>
          ` : `
            <div class="divide-y divide-slate-800/80 rounded-xl bg-[#0b1220] border border-slate-800 px-3">
              ${pagedFleet.map((t: any) => {
                const m = TRUCK_MODELS[t.modelId];
                const compliant = !!t.regNo && t.registrationStatus !== 'unregistered' && t.registrationStatus !== 'suspended' && t.registrationStatus !== 'inspection_expired';
                const covered = compliant && (ins.liability || ins.collision);
                return `
                  <div class="py-2.5 flex items-center justify-between gap-2 text-[12px]">
                    <div class="min-w-0 truncate">
                      <span class="font-bold text-slate-100">#${t.id} ${t.name || m?.name || t.modelId}</span>
                      <span class="text-slate-400 font-mono text-[11px] ml-1.5">${t.regNo || 'No Plate'}</span>
                    </div>
                    <span class="font-mono text-[11px] font-bold shrink-0 ${covered ? 'text-emerald-400' : !compliant ? 'text-amber-300' : 'text-rose-400'}">
                      ${covered ? 'Insured' : !compliant ? 'Uncompliant' : 'No Policy'}
                    </span>
                  </div>
                `;
              }).join('')}
            </div>

            ${totalUnitPages > 1 ? `
              <div class="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  data-act="ins-unit-prev"
                  ${insuranceUnitPage <= 1 ? 'disabled' : ''}
                  class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[12px] font-bold text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Prev
                </button>
                <span class="font-mono tabular-nums text-[11.5px] text-slate-400">
                  Page ${insuranceUnitPage} / ${totalUnitPages}
                </span>
                <button
                  type="button"
                  data-act="ins-unit-next"
                  ${insuranceUnitPage >= totalUnitPages ? 'disabled' : ''}
                  class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[12px] font-bold text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            ` : ''}
          `}
        </section>

        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
          <h3 class="m-0 text-[13px] font-extrabold text-slate-100">Claims &amp; Loss Ledger</h3>
          ${claims.length === 0 ? `
            <div class="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-[12px] text-emerald-300 leading-relaxed">
              Clean loss record — Carrier qualifies for preferred underwriting rates.
            </div>
          ` : `
            <div class="divide-y divide-slate-800/80 rounded-xl bg-[#0b1220] border border-slate-800 px-3">
              ${claims.slice(-8).reverse().map((c: any) => `
                <div class="py-2.5 flex items-center justify-between gap-2 text-[12px]">
                  <div class="min-w-0">
                    <div class="font-bold text-slate-100 truncate">${c.title || 'Claim Payout'}</div>
                    <div class="text-[11px] text-slate-400">${c.date || ''} · ${c.policyId || 'collision'}</div>
                  </div>
                  <div class="font-mono tabular-nums font-bold text-emerald-400 shrink-0">+${fmt(c.payoutUsd || 0)}</div>
                </div>
              `).join('')}
            </div>
          `}
        </section>
      </div>
    </div>
  `;
}
