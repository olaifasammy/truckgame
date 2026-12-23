import { ic } from '../../core/icons';
import { AI_SUBSCRIPTION_PLANS, AI_ADDON_PLANS } from '../../domain/ai/ai.config';

export interface PlansTabCtx {
  isSubActive: boolean;
  selectedPlan: '7d' | '1m' | 'auto' | 'year';
  includeMaintenance: boolean;
  includeOfflineDispatch: boolean;
  includeQuantTrader: boolean;
  includeExecutiveAutopilot: boolean;
  autoRenew: boolean;
  allowExtension: boolean;
  playerFlb: number;
}

export function renderPlansTab(ctx: PlansTabCtx): string {
  const {
    isSubActive,
    selectedPlan,
    includeMaintenance,
    includeOfflineDispatch,
    includeQuantTrader,
    includeExecutiveAutopilot,
    autoRenew,
    allowExtension,
    playerFlb
  } = ctx;

  const currentPlan = AI_SUBSCRIPTION_PLANS[selectedPlan] || AI_SUBSCRIPTION_PLANS['1m'];
  const addons = AI_ADDON_PLANS[selectedPlan] || AI_ADDON_PLANS['1m'];
  const maintBase = addons?.maintenance || { priceUsd: 0, priceFlb: 0 };
  const offlineBase = addons?.offline_dispatch || { priceUsd: 0, priceFlb: 0 };
  const quantBase = addons?.quant_trader || { priceUsd: 0, priceFlb: 0 };
  const execBase = addons?.executive_autopilot || { priceUsd: 0, priceFlb: 0 };

  const totalUsd =
    currentPlan.priceUsd +
    (includeMaintenance ? maintBase.priceUsd : 0) +
    (includeOfflineDispatch ? offlineBase.priceUsd : 0) +
    (includeQuantTrader ? quantBase.priceUsd : 0) +
    (includeExecutiveAutopilot ? execBase.priceUsd : 0);

  const totalFlb =
    currentPlan.priceFlb +
    (includeMaintenance ? maintBase.priceFlb : 0) +
    (includeOfflineDispatch ? offlineBase.priceFlb : 0) +
    (includeQuantTrader ? quantBase.priceFlb : 0) +
    (includeExecutiveAutopilot ? execBase.priceFlb : 0);

  const addonRows = [
    {
      act: 'ai-toggle-maint',
      active: includeMaintenance,
      title: 'Autonomous Fleet Maintenance',
      desc: 'Automatically services trucks below 60% condition',
      usd: maintBase.priceUsd,
      flb: maintBase.priceFlb
    },
    {
      act: 'ai-toggle-offline',
      active: includeOfflineDispatch,
      title: 'Offline AI Dispatcher',
      desc: 'Processes eligible freight contracts while away',
      usd: offlineBase.priceUsd,
      flb: offlineBase.priceFlb
    },
    {
      act: 'ai-modal-toggle-quant',
      active: includeQuantTrader,
      title: 'AI Quant Trader Bot',
      desc: 'Neural crypto market trading module',
      usd: quantBase.priceUsd,
      flb: quantBase.priceFlb
    },
    {
      act: 'ai-toggle-executive',
      active: includeExecutiveAutopilot,
      title: 'AI Executive Co-Pilot',
      desc: 'Autonomous regional expansion & hub acquisitions',
      usd: execBase.priceUsd,
      flb: execBase.priceFlb
    }
  ];

  return `
    <!-- License Duration Picker -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
        <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Enterprise License Plan</h3>
        <span class="font-mono tabular-nums text-[11.5px] font-bold text-amber-300">${playerFlb.toLocaleString()} FLB</span>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        ${Object.keys(AI_SUBSCRIPTION_PLANS).map(key => {
          const p = AI_SUBSCRIPTION_PLANS[key];
          const isSelected = selectedPlan === key;
          return `
            <button
              type="button"
              data-act="ai-set-plan"
              data-plan="${key}"
              class="text-left p-3 rounded-xl border cursor-pointer transition-all flex flex-col justify-between gap-2 ${isSelected ? 'bg-amber-400/10 border-amber-400' : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'}"
            >
              <div>
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[13px] font-bold text-slate-100">${p.label}</span>
                  ${isSelected ? `<span class="text-amber-300 text-[13px]">${ic('check')}</span>` : ''}
                </div>
                <div class="text-[11px] text-slate-400 mt-0.5">${p.days} sim days</div>
              </div>
              <div class="font-mono tabular-nums flex items-baseline justify-between pt-1 border-t border-slate-800/70">
                <span class="text-[12.5px] font-bold text-emerald-400">$${p.priceUsd.toLocaleString()}</span>
                <span class="text-[11px] font-semibold text-amber-300">${p.priceFlb} FLB</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Add-On Modules -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-2.5">
      <div class="pb-2 border-b border-slate-800/80">
        <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Automation Modules</h3>
        <p class="mt-0.5 mb-0 text-[11.5px] text-slate-400">Pricing scales with selected license duration</p>
      </div>

      <div class="space-y-2">
        ${addonRows.map(row => `
          <div
            data-act="${row.act}"
            class="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${row.active ? 'bg-emerald-500/8 border-emerald-500/40' : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'}"
          >
            <input type="checkbox" ${row.active ? 'checked' : ''} style="pointer-events:none;" class="w-4 h-4 accent-emerald-400 shrink-0" />
            <div class="flex-1 min-w-0">
              <div class="text-[12.5px] font-bold text-slate-100">${row.title}</div>
              <div class="text-[11px] text-slate-400">${row.desc}</div>
            </div>
            <div class="text-right font-mono tabular-nums shrink-0">
              <div class="text-[12px] font-bold text-emerald-400">+$${row.usd.toLocaleString()}</div>
              <div class="text-[10.5px] text-amber-300">${row.flb} FLB</div>
            </div>
          </div>
        `).join('')}

        <div
          data-act="ai-toggle-autorenew"
          class="flex items-center gap-3 p-3 rounded-xl border bg-slate-950/60 border-slate-800 cursor-pointer"
        >
          <input type="checkbox" ${selectedPlan === 'auto' || autoRenew ? 'checked' : ''} ${selectedPlan === 'auto' ? 'disabled' : ''} style="pointer-events:none;" class="w-4 h-4 accent-amber-400 shrink-0" />
          <div class="flex-1 min-w-0">
            <div class="text-[12.5px] font-bold text-slate-100">Auto-Renewal Optimization</div>
            <div class="text-[11px] text-slate-400">Continuous license coverage without downtime</div>
          </div>
          <span class="text-[11px] font-semibold text-slate-400 shrink-0">Included</span>
        </div>
      </div>
    </section>

    <!-- Checkout Summary -->
    <section class="rounded-2xl bg-[#131d33] border border-amber-400/45 p-4 space-y-3">
      <div class="flex items-end justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <div class="text-[11.5px] font-semibold text-slate-400">Total Package Price</div>
          <div class="text-[13px] font-bold text-slate-100 mt-0.5">${currentPlan.label} License</div>
        </div>
        <div class="text-right font-mono tabular-nums">
          <div class="text-[20px] font-extrabold text-emerald-400 leading-none">$${totalUsd.toLocaleString()}</div>
          <div class="text-[12px] font-bold text-amber-300 mt-1">${totalFlb} FLB</div>
        </div>
      </div>

      ${isSubActive ? `
        <div
          data-act="ai-toggle-extension"
          class="flex items-center gap-3 p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/35 cursor-pointer"
        >
          <input type="checkbox" ${allowExtension ? 'checked' : ''} style="pointer-events:none;" class="w-4 h-4 accent-amber-400 shrink-0" />
          <span class="text-[12px] font-semibold text-amber-200">Extend active subscription (+${currentPlan.days} days)</span>
        </div>
      ` : ''}

      <div class="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          data-act="ai-checkout-usd"
          class="min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[13px] cursor-pointer active:scale-[0.98] transition-all"
        >
          Pay $${totalUsd.toLocaleString()}
        </button>
        <button
          type="button"
          data-act="ai-checkout-flb"
          class="min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[13px] cursor-pointer active:scale-[0.98] transition-all"
        >
          Pay ${totalFlb} FLB
        </button>
      </div>
    </section>
  `;
}
