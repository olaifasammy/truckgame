import { ic } from '../core/icons';
import { fmtCompact, action, toast } from '../core/ui';
import { refresh, set } from '../core/store';
import { AVAILABLE_LOANS, calculateCreditRating, INSURANCE_POLICIES } from '../domain/finance/banking';
import { calculateBalanceSheet, calculateIncomeStatement } from '../domain/finance/accounting';
import { executeTakeLoan, executePayoffLoan } from '../domain/finance/commercialLoans';
import { getCompanySafetyRating } from '../domain/trucks/registration';
import { recordTransaction } from '../core/ledger';
import { slots } from '../systems/offices';
import { createTruck } from '../domain/trucks/trucks.physics';

import { renderTreasuryTab } from './finance/tabs/treasury';
import { renderExchangeTab } from './finance/tabs/exchange';
import { renderLoansTab } from './finance/tabs/loans';
import { renderInsuranceTab } from './finance/tabs/insurance';
import { renderFinanceNav } from './finance/tabs/shared';

if (!(window as any).financeTab) (window as any).financeTab = 'treasury';

action('finance-tab', d => {
  (window as any).financeTab = (d as any).tab;
  refresh();
});

action('take-loan', d => {
  const loanId = (d as any).id || (d as any).offerId;
  const offer = AVAILABLE_LOANS.find(l => l.id === loanId);
  if (!offer) return toast('Loan offer not found.', 'err');
  set(S => {
    executeTakeLoan(S, offer.principal, offer.termDays);
  });
  refresh();
});

action('payoff-loan', d => {
  const loanId = (d as any).id || (d as any).loanId;
  set(S => {
    executePayoffLoan(S, loanId);
  });
  refresh();
});

action('lease-tractor', d => {
  const modelId = (d as any).modelId || 'scania_s730';
  set(S => {
    const downPayment = 18000;
    if (getCompanySafetyRating(S).grade === 'UNSATISFACTORY') {
      return toast('Credit Freeze: Resolve FMCSA Unsatisfactory safety rating before leasing.', 'err');
    }
    if ((S.fleet || []).length >= slots(S)) {
      return toast(`Fleet berth capacity full (${S.fleet.length}/${slots(S)}). Expand depot/garage slots first.`, 'err');
    }
    if (S.money < downPayment) return toast('Insufficient funds', 'err');
    recordTransaction(S, 'expense_finance', -downPayment, `Tractor Lease Down Payment (${modelId})`);
    const newId = (S.fleet.reduce((m: any, t: any) => Math.max(m, t.id), 0) || 0) + 1;
    const homeLoc = (S.homeCity || 'LAGOS').toUpperCase();
    const leasedTruck: any = createTruck(newId, modelId, `Leased ${modelId}`, homeLoc);
    leasedTruck.leased = true;
    S.fleet.push(leasedTruck);
    if (!S.leases) S.leases = [];
    S.leases.push({ id: `L${Date.now()}`, modelId, downPayment, dailyRate: 480, termDays: 45, daysRemaining: 45, truckId: newId });
    toast('Lease Activated ($480/day for 45 days)', 'success');
  });
});

action('toggle-insurance', d => {
  const id = (d as any).id as 'liability' | 'collision' | 'cargo';
  set(S => {
    if (!S.insurance) S.insurance = { liability: true, collision: true, cargo: false };
    S.insurance[id] = !S.insurance[id];
    const policyName = INSURANCE_POLICIES[id]?.name || id;
    toast(`${policyName}: ${S.insurance[id] ? 'Enrolled' : 'Cancelled'}`, S.insurance[id] ? 'success' : 'info');
  });
});

action('set-insurance-tier', d => {
  const tier = (d as any).tier;
  if (!tier) return;
  set(S => {
    S.insuranceTier = tier;
    toast('Deductible schedule updated', 'success');
  });
});

export default {
  id: 'finance',
  icon: 'cash',
  label: 'Account Office',
  render: (S: any) => {
    let financeTab = (window as any).financeTab || 'treasury';
    if (financeTab === 'fuel') {
      financeTab = 'treasury';
      (window as any).financeTab = 'treasury';
    }

    const { rating, score } = calculateCreditRating(S);
    const bs = calculateBalanceSheet(S);
    const pnl = calculateIncomeStatement(S);
    const dailyNet = pnl.netDailyCashflowUsd || 0;

    return `
      <div class="py-2.5 pb-24 space-y-3 max-w-[780px] mx-auto">
        <!-- Account Office Executive Summary -->
        <header class="rounded-2xl bg-gradient-to-br from-[#141d31] to-[#0e1627] border border-slate-800 p-4 space-y-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0 text-[20px]">
                ${ic('cash')}
              </div>
              <div class="min-w-0">
                <h2 class="m-0 text-[16px] font-extrabold text-slate-100 truncate">Account Office</h2>
                <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
                  Treasury ledger, commercial credit, markets &amp; risk underwriting
                </div>
              </div>
            </div>

            <div class="text-right shrink-0">
              <div class="text-[10.5px] text-slate-400">Credit Grade</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-extrabold text-amber-300">
                ${rating} <span class="text-[11px] font-semibold text-slate-400">(${score})</span>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-3 divide-x divide-slate-800 pt-3 border-t border-slate-800/90">
            <div class="pr-3">
              <div class="text-[10.5px] text-slate-400">Liquid Cash</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold ${(S.money || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
                ${fmtCompact(S.money || 0)}
              </div>
            </div>
            <div class="px-3">
              <div class="text-[10.5px] text-slate-400">Net Equity</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-slate-100">
                ${fmtCompact(bs.netEnterpriseValueUsd || 0)}
              </div>
            </div>
            <div class="pl-3">
              <div class="text-[10.5px] text-slate-400">Est. Daily Net</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold ${dailyNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
                ${dailyNet >= 0 ? '+' : '-'}${fmtCompact(Math.abs(dailyNet))}
              </div>
            </div>
          </div>
        </header>

        ${renderFinanceNav(financeTab)}

        <main class="space-y-3">
          ${financeTab === 'treasury' ? renderTreasuryTab(S) : ''}
          ${(financeTab === 'banking' || financeTab === 'loans') ? renderLoansTab(S) : ''}
          ${financeTab === 'exchange' ? renderExchangeTab(S) : ''}
          ${financeTab === 'insurance' ? renderInsuranceTab(S) : ''}
        </main>
      </div>
    `;
  }
};
