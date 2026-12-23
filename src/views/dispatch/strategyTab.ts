import { ic } from '../../core/icons';
import { fmt } from '../../core/ui';
import { AI_STRATEGY_PROFILES } from '../../domain/ai/ai.config';

export function renderStrategyTab(S: any): string {
  const aiState = S.aiState || {};
  const filters = aiState.filters || {};
  const reserveGoal = filters.cashReserveGoalUsd || 0;
  const reservePct = reserveGoal > 0 ? Math.min(100, Math.round(((S.money || 0) / Math.max(1, reserveGoal)) * 100)) : 100;

  return `
    <!-- Risk Intensity Selector -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Operational Intensity</h3>
          <p class="mt-0.5 mb-0 text-[11.5px] text-slate-400">Controls dispatch velocity and quant position sizing</p>
        </div>
        <span class="text-[11.5px] font-semibold text-amber-300 capitalize">${filters.intensity || 'balanced'}</span>
      </div>

      <div class="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
        ${(['conservative', 'balanced', 'aggressive'] as const).map(lvl => {
          const isSelected = (filters.intensity || 'balanced') === lvl;
          return `
            <button
              type="button"
              data-act="ai-set-intensity"
              data-intensity="${lvl}"
              class="min-h-[40px] rounded-lg text-[12px] font-semibold capitalize cursor-pointer transition-all ${isSelected ? 'bg-amber-400 text-slate-950 font-bold shadow-sm' : 'text-slate-300 hover:bg-slate-800/70'}"
            >
              ${lvl}
            </button>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Optimization Profile Grid -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="pb-2 border-b border-slate-800/80">
        <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Optimization Profile</h3>
        <p class="mt-0.5 mb-0 text-[11.5px] text-slate-400">Priority objective for autonomous contract ranking</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${AI_STRATEGY_PROFILES.map(prof => {
          const isSelected = (filters.profile || 'highest_payout') === prof.id;
          return `
            <button
              type="button"
              data-act="ai-set-profile"
              data-profile="${prof.id}"
              class="text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${isSelected ? 'bg-amber-400/10 border-amber-400/80' : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'}"
            >
              <div class="flex items-center justify-between gap-2 w-full">
                <span class="text-[13px] font-bold ${isSelected ? 'text-amber-300' : 'text-slate-100'}">${prof.title}</span>
                ${isSelected ? `<span class="text-amber-300 text-[14px]">${ic('check')}</span>` : ''}
              </div>
              <span class="text-[11.5px] text-slate-400 leading-snug">${prof.shortDesc}</span>
            </button>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Cash Reserve Goal -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="m-0 text-[14.5px] font-bold text-slate-100">HQ Cash Reserve Goal</h3>
          <p class="mt-0.5 mb-0 text-[11.5px] text-slate-400">Pause discretionary purchases until cash exceeds target</p>
        </div>
        <span class="font-mono tabular-nums text-[11.5px] font-bold ${reserveGoal > 0 && S.money < reserveGoal ? 'text-amber-300' : 'text-emerald-400'}">
          ${reserveGoal > 0 ? (S.money < reserveGoal ? `${fmt(S.money)} / ${fmt(reserveGoal)}` : `Met (${fmt(reserveGoal)})`) : 'Auto'}
        </span>
      </div>

      ${reserveGoal > 0 ? `
        <div class="h-1.5 rounded-full bg-slate-950 overflow-hidden">
          <div class="h-full rounded-full transition-all ${S.money >= reserveGoal ? 'bg-emerald-400' : 'bg-amber-400'}" style="width:${reservePct}%"></div>
        </div>
      ` : ''}

      <div class="flex flex-wrap gap-1.5">
        ${[
          { label: 'Auto', val: 0 },
          { label: '$250k', val: 250000 },
          { label: '$1M', val: 1000000 },
          { label: '$3M', val: 3000000 },
          { label: '$5M', val: 5000000 },
          { label: '$10M', val: 10000000 }
        ].map(p => `
          <button
            type="button"
            data-act="ai-set-cash-goal"
            data-goal="${p.val}"
            class="min-h-[36px] px-3 rounded-lg text-[11.5px] font-mono tabular-nums font-bold cursor-pointer transition-colors ${reserveGoal === p.val ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-slate-600'}"
          >
            ${p.label}
          </button>
        `).join('')}
      </div>

      <div class="flex items-center gap-2">
        <input
          id="ai-cash-goal-input"
          type="number"
          min="0"
          step="50000"
          value="${reserveGoal}"
          placeholder="Custom reserve e.g. 3000000"
          class="flex-1 min-w-0 h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-[13px] font-mono tabular-nums text-slate-100 outline-none"
        />
        <button
          type="button"
          data-act="ai-set-cash-goal"
          data-input-id="ai-cash-goal-input"
          class="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-bold shrink-0 cursor-pointer active:scale-95 transition-all"
        >
          Set Goal
        </button>
      </div>
    </section>

    <!-- Dispatch Constraints -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="pb-2 border-b border-slate-800/80">
        <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Dispatch Constraints &amp; Safety</h3>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-slate-400">Min Payout ($ USD)</span>
          <input type="number" value="${filters.minPayoutUsd || 0}" onchange="window.__aiFilterChange('minPayoutUsd', this.value)" class="h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-[13px] font-mono tabular-nums text-slate-100 outline-none" placeholder="0" />
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-slate-400">Min Yield ($/km)</span>
          <input type="number" value="${filters.minYieldUsdPerKm || 0}" onchange="window.__aiFilterChange('minYieldUsdPerKm', this.value)" class="h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-[13px] font-mono tabular-nums text-slate-100 outline-none" placeholder="0" />
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-slate-400">Max Distance (km)</span>
          <input type="number" value="${filters.maxDistanceKm || 10000}" onchange="window.__aiFilterChange('maxDistanceKm', this.value)" class="h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-[13px] font-mono tabular-nums text-slate-100 outline-none" placeholder="10000" />
        </label>

        <label class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-slate-400">Min Truck Health (%)</span>
          <input type="number" value="${filters.minTruckHealthPct || 30}" onchange="window.__aiFilterChange('minTruckHealthPct', this.value)" class="h-[42px] px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-[13px] font-mono tabular-nums text-slate-100 outline-none" placeholder="30" />
        </label>
      </div>

      <div class="pt-2 border-t border-slate-800/80 space-y-1">
        <label class="flex items-center justify-between min-h-[42px] px-2 rounded-lg hover:bg-slate-900/60 cursor-pointer">
          <span class="text-[12.5px] font-medium text-slate-200">Auto-Refuel before departure</span>
          <input type="checkbox" ${filters.autoRefuel !== false ? 'checked' : ''} onchange="window.__aiFilterChange('autoRefuel', this.checked)" class="w-4 h-4 accent-amber-400 cursor-pointer" />
        </label>

        <label class="flex items-center justify-between min-h-[42px] px-2 rounded-lg hover:bg-slate-900/60 cursor-pointer">
          <span class="text-[12.5px] font-medium text-slate-200">Require ADR Hazmat endorsement</span>
          <input type="checkbox" ${filters.requireHazmatCert ? 'checked' : ''} onchange="window.__aiFilterChange('requireHazmatCert', this.checked)" class="w-4 h-4 accent-amber-400 cursor-pointer" />
        </label>

        <label class="flex items-center justify-between min-h-[42px] px-2 rounded-lg hover:bg-slate-900/60 cursor-pointer">
          <span class="text-[12.5px] font-medium text-slate-200">Allow subcontracted charter units</span>
          <input type="checkbox" ${filters.allowSubcontracted ? 'checked' : ''} onchange="window.__aiFilterChange('allowSubcontracted', this.checked)" class="w-4 h-4 accent-amber-400 cursor-pointer" />
        </label>
      </div>
    </section>
  `;
}
