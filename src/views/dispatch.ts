import { ic } from '../core/icons';
import { action, fmt, fmtCompact, toast } from '../core/ui';
import { refresh, get } from '../core/store';
import { AiDispatchProfile } from '../domain/ai/ai.types';
import { runAiCryptoTradingTick, depositAiQuantCapital, withdrawAiQuantCapital } from '../domain/ai/ai.quant';
import {
  activateAiSuiteSystem,
  updateAiFiltersSystem,
  toggleAiEngineSystem,
  executeInstantAutoDispatchSystem,
  clearAiLogsSystem,
  updateAiIntensitySystem
} from '../systems/ai-dispatcher';
import { renderControlTab } from './dispatch/controlTab';
import { renderStrategyTab } from './dispatch/strategyTab';
import { renderBrainTab } from './dispatch/brainTab';
import { renderPlansTab } from './dispatch/plansTab';
import { renderLogsTab } from './dispatch/logsTab';

type SubTab = 'dashboard' | 'strategy' | 'brain' | 'plans' | 'telemetry';

let activeSubTab: SubTab = 'dashboard';
let selectedPlan: '7d' | '1m' | 'auto' | 'year' = '1m';
let includeMaintenance = true;
let includeOfflineDispatch = true;
let includeQuantTrader = false;
let includeExecutiveAutopilot = false;
let autoRenew = true;
let allowExtension = false;

action('ai-set-tab', d => {
  activeSubTab = (d as any).tab;
  refresh();
});

action('ai-toggle-quant', () => {
  const S = get();
  if (!S.aiCryptoBot) S.aiCryptoBot = { enabled: false, strategy: 'momentum', allocatedUsd: 10000, totalProfitUsd: 0, lastTradeTimestamp: 0, tradeHistory: [] };

  const isQuantSubscribed = !!(S.aiState?.quantTraderActive && Date.now() < (S.aiState?.quantTraderExpiresTimestamp || 0));
  if (!S.aiCryptoBot.enabled && !isQuantSubscribed) {
    toast('Quant Bot subscription required to start the engine. Please subscribe in Plans.', 'err');
    activeSubTab = 'plans';
    refresh();
    return;
  }

  S.aiCryptoBot.enabled = !S.aiCryptoBot.enabled;
  refresh();
});

action('ai-set-quant-strategy', d => {
  const S = get();
  if (!S.aiCryptoBot) S.aiCryptoBot = { enabled: false, strategy: 'momentum', allocatedUsd: 10000, totalProfitUsd: 0, lastTradeTimestamp: 0, tradeHistory: [] };
  S.aiCryptoBot.strategy = (d as any).strategy;
  refresh();
});

action('ai-run-quant-now', () => {
  const S = get();
  const result = runAiCryptoTradingTick(S);
  toast(result.message, result.executed ? 'success' : 'info');
  refresh();
});

action('open-ai-subscription', () => {
  activeSubTab = 'plans';
  refresh();
});

action('ai-deposit-capital', d => {
  let amt = +(d as any).amount;
  if (!amt || amt <= 0) {
    const input = document.getElementById('quant-capital-input') as HTMLInputElement;
    if (input) amt = parseFloat(input.value);
  }
  if (!amt || isNaN(amt) || amt <= 0) {
    return toast('Enter a valid amount to deposit', 'err');
  }
  const res = depositAiQuantCapital(get(), amt);
  toast(res.message, res.success ? 'success' : 'err');
  refresh();
});

action('ai-withdraw-capital', d => {
  let amt = +(d as any).amount;
  if (!amt || amt <= 0) {
    const input = document.getElementById('quant-capital-input') as HTMLInputElement;
    if (input) amt = parseFloat(input.value);
  }
  if (!amt || isNaN(amt) || amt <= 0) {
    return toast('Enter a valid amount to withdraw', 'err');
  }
  const res = withdrawAiQuantCapital(get(), amt);
  toast(res.message, res.success ? 'success' : 'err');
  refresh();
});

action('ai-set-plan', d => {
  selectedPlan = (d as any).plan || '1m';
  refresh();
});

action('ai-toggle-maint', () => {
  includeMaintenance = !includeMaintenance;
  refresh();
});

action('ai-toggle-offline', () => {
  includeOfflineDispatch = !includeOfflineDispatch;
  refresh();
});

action('ai-modal-toggle-quant', () => {
  includeQuantTrader = !includeQuantTrader;
  refresh();
});

action('ai-toggle-autorenew', () => {
  autoRenew = !autoRenew;
  refresh();
});

action('ai-toggle-extension', () => {
  allowExtension = !allowExtension;
  refresh();
});

action('ai-toggle-executive', () => {
  includeExecutiveAutopilot = !includeExecutiveAutopilot;
  refresh();
});

action('ai-checkout-usd', () => {
  const success = activateAiSuiteSystem(selectedPlan as any, false, includeMaintenance, includeOfflineDispatch, includeQuantTrader, autoRenew, allowExtension, includeExecutiveAutopilot);
  if (success) refresh();
});

action('ai-checkout-flb', () => {
  const success = activateAiSuiteSystem(selectedPlan as any, true, includeMaintenance, includeOfflineDispatch, includeQuantTrader, autoRenew, allowExtension, includeExecutiveAutopilot);
  if (success) refresh();
});

action('ai-toggle-engine', () => {
  toggleAiEngineSystem();
  refresh();
});

action('ai-execute-now', () => {
  executeInstantAutoDispatchSystem();
  refresh();
});

action('ai-clear-logs', () => {
  clearAiLogsSystem();
  refresh();
});

action('ai-set-profile', d => {
  const profile = (d as any).profile as AiDispatchProfile;
  updateAiFiltersSystem({ profile });
  refresh();
});

action('ai-set-intensity', d => {
  const intensity = (d as any).intensity;
  if (['conservative', 'balanced', 'aggressive'].includes(intensity)) {
    updateAiIntensitySystem(intensity);
    refresh();
  }
});

action('ai-set-cash-goal', d => {
  const inputEl = (d as any).inputId ? (document.getElementById((d as any).inputId) as HTMLInputElement | null) : null;
  const raw = inputEl ? inputEl.value : (d as any).goal;
  const goal = Math.max(0, Math.round(Number(raw) || 0));
  updateAiFiltersSystem({ cashReserveGoalUsd: goal });
  toast(goal > 0 ? `HQ AI Savings Goal set to ${fmt(goal)}` : 'HQ AI Savings Goal set to Auto (Profile Default)', 'success');
  refresh();
});

action('ai-update-filter', d => {
  const field = (d as any).field;
  const val = (d as any).val;
  if (field === 'cashReserveGoalUsd') updateAiFiltersSystem({ cashReserveGoalUsd: Math.max(0, Math.round(+val || 0)) });
  if (field === 'minPayoutUsd') updateAiFiltersSystem({ minPayoutUsd: Math.max(0, +val || 0) });
  if (field === 'minYieldUsdPerKm') updateAiFiltersSystem({ minYieldUsdPerKm: Math.max(0, +val || 0) });
  if (field === 'maxDistanceKm') updateAiFiltersSystem({ maxDistanceKm: Math.max(100, +val || 10000) });
  if (field === 'minTruckHealthPct') updateAiFiltersSystem({ minTruckHealthPct: Math.min(100, Math.max(10, +val || 30)) });
  if (field === 'autoRefuel') updateAiFiltersSystem({ autoRefuel: !!val });
  if (field === 'requireHazmatCert') updateAiFiltersSystem({ requireHazmatCert: !!val });
  if (field === 'allowSubcontracted') updateAiFiltersSystem({ allowSubcontracted: !!val });
  refresh();
});

function formatRemaining(expiresTimestamp: number): string {
  const diff = Math.max(0, expiresTimestamp - Date.now());
  if (diff <= 0) return 'Expired';
  const totalMins = Math.floor(diff / 60000);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export default {
  id: 'dispatch',
  hidden: true,
  label: 'AI Dispatch',
  icon: 'cpu',
  render(S: any) {
    const aiState = S.aiState || {};
    const filters = aiState.filters || {};
    const now = Date.now();

    const isSubActive = !!(aiState.subscriptionActive && now < (aiState.expiresTimestamp || 0));
    const isEngineRunning = isSubActive && filters.enabled;
    const isQuantSubscribed = !!(S.aiState?.quantTraderActive && now < (S.aiState?.quantTraderExpiresTimestamp || 0));
    const playerFlb = (S.cryptoHoldings && S.cryptoHoldings['flb']) || S.coins || 0;

    const idleTrucks = (S.fleet || []).filter((t: any) => t.status === 'idle' && t.driverId);
    const allHubJobs = S.hubJobs
      ? (Object.values(S.hubJobs) as any[][]).flat().filter(Boolean)
      : [];
    const availableJobs = [...allHubJobs, ...(S.jobs || [])];

    const tabs: { id: SubTab; label: string; icon: string }[] = [
      { id: 'dashboard', label: 'Control', icon: 'bolt' },
      { id: 'strategy', label: 'Strategy', icon: 'sliders' },
      { id: 'brain', label: 'Neural & Bot', icon: 'cpu' },
      { id: 'plans', label: 'Plans', icon: 'shield' },
      { id: 'telemetry', label: 'Logs', icon: 'activity' }
    ];

    let tabContent = '';
    if (activeSubTab === 'dashboard') {
      tabContent = renderControlTab({ S, isSubActive, isEngineRunning, idleTrucks, availableJobs });
    } else if (activeSubTab === 'strategy') {
      tabContent = renderStrategyTab(S);
    } else if (activeSubTab === 'brain') {
      tabContent = renderBrainTab(S, isSubActive, isQuantSubscribed);
    } else if (activeSubTab === 'plans') {
      tabContent = renderPlansTab({
        isSubActive,
        selectedPlan,
        includeMaintenance,
        includeOfflineDispatch,
        includeQuantTrader,
        includeExecutiveAutopilot,
        autoRenew,
        allowExtension,
        playerFlb
      });
    } else {
      tabContent = renderLogsTab(aiState);
    }

    return `
      <div class="py-2.5 pb-8 space-y-3 max-w-[780px] mx-auto">
        <!-- Unified AI Operations Hero Header -->
        <header class="rounded-2xl bg-gradient-to-br from-[#141d31] to-[#0e1627] border border-slate-800 p-4 space-y-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0 text-[20px]">
                ${ic('cpu')}
              </div>
              <div class="min-w-0">
                <h2 class="m-0 text-[16px] font-extrabold text-slate-100 truncate">AI Dispatch Center</h2>
                <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
                  Automated freight matching &amp; fleet orchestration
                </div>
              </div>
            </div>

            <div class="text-right shrink-0">
              <div class="text-[11.5px] font-bold ${isSubActive ? 'text-emerald-400' : 'text-amber-300'}">
                ${isSubActive ? `Active · ${formatRemaining(aiState.expiresTimestamp)}` : 'License Needed'}
              </div>
              <button
                type="button"
                data-act="tab"
                data-id="copilot"
                class="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300 bg-transparent border-0 p-0 cursor-pointer"
              >
                <span>Open Copilot</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>

          <!-- Clean 3-Column KPI Strip -->
          <div class="grid grid-cols-3 divide-x divide-slate-800 pt-3 border-t border-slate-800/90">
            <div class="pr-3">
              <div class="text-[10.5px] text-slate-400">Dispatches</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-slate-100">
                ${(aiState.totalDispatchedCount || 0).toLocaleString()}
              </div>
            </div>
            <div class="px-3">
              <div class="text-[10.5px] text-slate-400">AI Revenue</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-emerald-400">
                ${fmtCompact(aiState.totalRevenueGeneratedUsd || 0)}
              </div>
            </div>
            <div class="pl-3">
              <div class="text-[10.5px] text-slate-400">Ready / Loads</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-amber-300">
                ${idleTrucks.length} / ${availableJobs.length}
              </div>
            </div>
          </div>
        </header>

        <!-- Clean 5-Way Sub-Navigation -->
        <nav class="flex items-center gap-1 p-1 rounded-xl bg-[#0e1627] border border-slate-800 overflow-x-auto">
          ${tabs.map(t => `
            <button
              type="button"
              data-act="ai-set-tab"
              data-tab="${t.id}"
              class="flex-1 min-w-[78px] min-h-[38px] px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-all ${activeSubTab === t.id ? 'bg-amber-400 text-slate-950 font-bold shadow-sm' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'}"
            >
              <span class="text-[13px]">${ic(t.icon)}</span>
              <span>${t.label}</span>
            </button>
          `).join('')}
        </nav>

        <!-- Active Section -->
        ${tabContent}
      </div>
    `;
  }
};

action('ai-filter-change', (d) => {
  const field = (d as any).field;
  const rawVal = (d as any).value;
  const checked = (d as any).checked === 'true';
  if (field === 'minPayoutUsd') updateAiFiltersSystem({ minPayoutUsd: Math.max(0, +rawVal || 0) });
  if (field === 'minYieldUsdPerKm') updateAiFiltersSystem({ minYieldUsdPerKm: Math.max(0, +rawVal || 0) });
  if (field === 'maxDistanceKm') updateAiFiltersSystem({ maxDistanceKm: Math.max(100, +rawVal || 2500) });
  if (field === 'minDriverEnergy') updateAiFiltersSystem({ minDriverEnergy: Math.max(0, Math.min(100, +rawVal || 0)) });
  if (field === 'minFuelPct') updateAiFiltersSystem({ minFuelPct: Math.max(0, Math.min(100, +rawVal || 0)) });
  if (field === 'requireHazmatCert') updateAiFiltersSystem({ requireHazmatCert: checked });
  if (field === 'allowSubcontracted') updateAiFiltersSystem({ allowSubcontracted: checked });
  refresh();
});

// Global helper for legacy callers
(window as any).__aiFilterChange = (field: string, val: any) => {
  if (field === 'minPayoutUsd') updateAiFiltersSystem({ minPayoutUsd: Math.max(0, +val || 0) });
  if (field === 'minYieldUsdPerKm') updateAiFiltersSystem({ minYieldUsdPerKm: Math.max(0, +val || 0) });
  if (field === 'maxDistanceKm') updateAiFiltersSystem({ maxDistanceKm: Math.max(100, +val || 10000) });
  if (field === 'minTruckHealthPct') updateAiFiltersSystem({ minTruckHealthPct: Math.min(100, Math.max(10, +val || 30)) });
  if (field === 'autoRefuel') updateAiFiltersSystem({ autoRefuel: !!val });
  if (field === 'requireHazmatCert') updateAiFiltersSystem({ requireHazmatCert: !!val });
  if (field === 'allowSubcontracted') updateAiFiltersSystem({ allowSubcontracted: !!val });
  refresh();
};
