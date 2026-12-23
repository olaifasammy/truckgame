/**
 * Commercial Loans & Enterprise Credit Facilities View
 */

import { fmt, fmtCompact, action } from '../../../core/ui';
import { refresh, set } from '../../../core/store';
import {
  calculateEnterpriseCreditProfile,
  checkLoanEligibility,
  executeTakeLoan,
  executePayoffLoan
} from '../../../domain/finance/commercialLoans';

let customLoanPrincipal = 50000;
let customLoanTerm = 21;
let eligibilityResult: any = null;

action('update-loan-request', d => {
  const principal = parseInt((d as any).principal, 10);
  const term = parseInt((d as any).term, 10);
  if (!isNaN(principal)) customLoanPrincipal = principal;
  if (!isNaN(term)) customLoanTerm = term;
  eligibilityResult = null;
  refresh();
});

action('loan-set-principal', d => {
  const raw = (d as any).value ?? (d as any).amount;
  if (raw === undefined) return;
  const principal = parseInt(String(raw), 10);
  if (!isNaN(principal) && principal > 0) {
    customLoanPrincipal = Math.min(500000, Math.max(5000, principal));
    eligibilityResult = null;
    if ((d as any).amount !== undefined) {
      refresh();
    }
  }
});

action('loan-set-term', d => {
  const raw = (d as any).value;
  if (raw === undefined) return;
  const term = parseInt(String(raw), 10);
  if (!isNaN(term)) {
    customLoanTerm = Math.min(30, Math.max(7, term));
    eligibilityResult = null;
    const label = document.getElementById('loan-term-readout');
    if (label) label.textContent = `${customLoanTerm} Days`;
  }
});

action('check-loan-eligibility', () => {
  const input = document.getElementById('loan-principal-input') as HTMLInputElement | null;
  if (input && input.value) {
    const parsed = parseInt(input.value, 10);
    if (!isNaN(parsed) && parsed > 0) customLoanPrincipal = parsed;
  }
  const termInput = document.getElementById('loan-term-input') as HTMLInputElement | null;
  if (termInput && termInput.value) {
    const parsedTerm = parseInt(termInput.value, 10);
    if (!isNaN(parsedTerm) && parsedTerm >= 7) customLoanTerm = parsedTerm;
  }
  set(S => {
    eligibilityResult = checkLoanEligibility(S, customLoanPrincipal, customLoanTerm);
  });
  refresh();
});

action('finalize-loan-application', () => {
  set(S => {
    const success = executeTakeLoan(S, customLoanPrincipal, customLoanTerm);
    if (success) {
      eligibilityResult = null;
      customLoanPrincipal = 50000;
    }
  });
  refresh();
});

action('payoff-commercial-loan', d => {
  const loanId = (d as any).loanId;
  const amount = (d as any).amount ? parseFloat((d as any).amount) : undefined;
  set(S => {
    executePayoffLoan(S, loanId, amount);
  });
  refresh();
});

export function renderLoansTab(S: any): string {
  const profile = calculateEnterpriseCreditProfile(S);
  const activeLoans = S.loans || [];

  const totalOutstandingBalance = activeLoans.reduce((sum: number, l: any) => {
    const bal = l.balance !== undefined ? l.balance : (l.remainingBalance !== undefined ? l.remainingBalance : (l.principal || 0));
    return sum + bal;
  }, 0);

  const RATING_TIER_NAMES: Record<string, string> = {
    AAA: 'Prime Sovereign Conglomerate',
    AA: 'High-Grade Institutional Carrier',
    A: 'Upper-Medium Commercial Fleet',
    BBB: 'Established Regional Operator',
    BB: 'Early-Growth Carrier',
    B: 'Speculative / Startup Venture'
  };

  const debtRatioPct = ((profile.activeDebtUsd / (profile.totalAssetsUsd || 1)) * 100).toFixed(1);

  return `
    <div class="space-y-3">
      <!-- Corporate Debt & Credit Capacity Overview -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
        <div class="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-12 h-12 rounded-xl bg-amber-400/12 border border-amber-400/35 text-amber-300 font-mono tabular-nums font-extrabold text-[17px] grid place-items-center shrink-0">
              ${profile.creditRating}
            </div>
            <div class="min-w-0">
              <h3 class="m-0 text-[14.5px] font-extrabold text-slate-100 truncate">
                ${RATING_TIER_NAMES[profile.creditRating] || 'Established Operator'}
              </h3>
              <p class="m-0 text-[11.5px] text-slate-400 mt-0.5 truncate">
                Asset base ${fmtCompact(profile.totalAssetsUsd)} · Corporate credit capacity
              </p>
            </div>
          </div>

          <div class="text-right shrink-0">
            <div class="text-[10.5px] text-slate-400 uppercase">Total Debt</div>
            <div class="font-mono tabular-nums text-[16px] font-extrabold ${totalOutstandingBalance > 0 ? 'text-rose-400' : 'text-emerald-400'}">
              ${fmt(totalOutstandingBalance)}
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3">
            <div class="text-[10.5px] text-slate-400 uppercase">Debt-to-Asset Ratio</div>
            <div class="mt-1 font-mono tabular-nums text-[16px] font-extrabold ${profile.activeDebtUsd > 0 ? 'text-rose-400' : 'text-emerald-400'}">
              ${debtRatioPct}%
            </div>
          </div>
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3">
            <div class="text-[10.5px] text-slate-400 uppercase">Available Credit Line</div>
            <div class="mt-1 font-mono tabular-nums text-[16px] font-extrabold text-slate-100">
              ${fmt(profile.availableCreditUsd)}
            </div>
          </div>
        </div>
      </section>

      <!-- Dual Column: Origination Desk & Active Facilities -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
        <!-- Left: Commercial Credit Origination -->
        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
          <div>
            <div class="text-[11px] font-bold uppercase tracking-wide text-amber-300">Commercial Credit Desk</div>
            <h3 class="m-0 text-[15px] font-extrabold text-slate-100 mt-0.5">Request Working Capital</h3>
          </div>

          <div class="space-y-2">
            <label for="loan-principal-input" class="block text-[11.5px] font-semibold text-slate-300">
              Principal Amount ($ USD)
            </label>
            <input
              type="number"
              id="loan-principal-input"
              data-act="loan-set-principal"
              value="${customLoanPrincipal}"
              step="5000"
              min="5000"
              max="500000"
              class="w-full h-[44px] px-3.5 rounded-xl bg-[#0b1220] border border-slate-700 focus:border-amber-400 text-slate-100 font-mono tabular-nums text-[15px] font-bold outline-none"
            />
            <div class="grid grid-cols-4 gap-1.5">
              ${[25000, 50000, 100000, 250000].map(amt => `
                <button
                  type="button"
                  data-act="loan-set-principal"
                  data-amount="${amt}"
                  class="min-h-[36px] rounded-lg text-[11.5px] font-mono tabular-nums font-bold cursor-pointer transition-all ${customLoanPrincipal === amt ? 'bg-amber-400/20 border border-amber-400/50 text-amber-300' : 'bg-[#0b1220] border border-slate-800 text-slate-300 hover:border-slate-700'}"
                >
                  $${amt / 1000}k
                </button>
              `).join('')}
            </div>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between text-[11.5px]">
              <label for="loan-term-input" class="font-semibold text-slate-300">Repayment Term (Max 30d)</label>
              <span id="loan-term-readout" class="font-mono tabular-nums font-bold text-amber-300">${customLoanTerm} Days</span>
            </div>
            <input
              type="range"
              id="loan-term-input"
              data-act="loan-set-term"
              min="7"
              max="30"
              value="${customLoanTerm}"
              class="w-full cursor-pointer"
            />
          </div>

          ${eligibilityResult ? `
            <div class="rounded-xl p-3.5 space-y-3 border ${eligibilityResult.eligible ? 'bg-emerald-500/10 border-emerald-500/35' : 'bg-rose-500/10 border-rose-500/35'}">
              ${eligibilityResult.eligible ? `
                <div class="text-[11px] font-extrabold uppercase tracking-wide text-emerald-400">
                  Credit Committee: Approved
                </div>
                <div class="grid grid-cols-2 gap-2.5 text-[12px] font-mono tabular-nums">
                  <div>
                    <div class="text-[10px] text-slate-400 uppercase">Rate</div>
                    <div class="font-bold text-slate-100">${eligibilityResult.apr}% APR</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400 uppercase">Daily Service</div>
                    <div class="font-bold text-slate-100">${fmt(eligibilityResult.dailyRate)}/d</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400 uppercase">Term</div>
                    <div class="font-bold text-slate-100">${customLoanTerm} Days</div>
                  </div>
                  <div>
                    <div class="text-[10px] text-slate-400 uppercase">Total Interest</div>
                    <div class="font-bold text-amber-300">${fmt(eligibilityResult.totalInterest)}</div>
                  </div>
                </div>
                <button
                  type="button"
                  data-act="finalize-loan-application"
                  class="w-full min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[12.5px] cursor-pointer transition-all"
                >
                  Sign &amp; Disburse ${fmt(customLoanPrincipal)}
                </button>
              ` : `
                <div class="text-[11px] font-extrabold uppercase tracking-wide text-rose-400">
                  Credit Committee: Denied
                </div>
                <div class="text-[12px] text-slate-200 leading-relaxed">${eligibilityResult.error}</div>
              `}
            </div>
          ` : ''}

          <button
            type="button"
            data-act="check-loan-eligibility"
            class="w-full min-h-[44px] px-4 rounded-xl bg-[#0b1220] border border-slate-700 hover:border-amber-400/60 text-slate-100 font-bold text-[12.5px] cursor-pointer transition-all"
          >
            Check Eligibility &amp; Quote Terms
          </button>

          <p class="m-0 text-[11px] text-slate-400 leading-relaxed">
            Missed daily loan payments increase penalty APR. Maturities past 30 days trigger collateral recovery.
          </p>
        </section>

        <!-- Right: Active Commercial Facilities -->
        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Active Credit Facilities</h3>
            <span class="font-mono tabular-nums text-[12px] font-bold text-slate-400">${activeLoans.length} Active</span>
          </div>

          ${activeLoans.length === 0 ? `
            <div class="rounded-xl bg-[#0b1220] border border-dashed border-slate-800 py-8 px-4 text-center space-y-1.5">
              <div class="text-[13px] font-bold text-slate-200">Debt-Free Balance Sheet</div>
              <div class="text-[11.5px] text-slate-400">No active commercial credit facilities on file.</div>
            </div>
          ` : `
            <div class="space-y-2.5">
              ${activeLoans.map((loan: any) => {
                const bal = loan.balance || loan.remainingBalance || 0;
                const delinquent = loan.missedPayments > 0;
                return `
                  <div class="rounded-xl bg-[#0b1220] border ${delinquent ? 'border-rose-500/50' : 'border-slate-800'} p-3.5 space-y-3">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">${loan.lender}</div>
                        <div class="text-[14px] font-extrabold text-slate-100 truncate">${loan.name}</div>
                      </div>
                      <div class="text-right shrink-0">
                        <div class="font-mono tabular-nums text-[14.5px] font-extrabold text-rose-400">${fmt(bal)}</div>
                        <div class="text-[10.5px] text-slate-400">Balance</div>
                      </div>
                    </div>

                    <div class="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800/80 font-mono tabular-nums text-[11.5px]">
                      <div>
                        <div class="text-[10px] text-slate-400">Left</div>
                        <div class="font-bold text-slate-100">${Math.round(loan.daysRemaining)}d</div>
                      </div>
                      <div>
                        <div class="text-[10px] text-slate-400">Daily</div>
                        <div class="font-bold text-slate-100">${fmt(loan.dailyRate)}</div>
                      </div>
                      <div>
                        <div class="text-[10px] text-slate-400">APR</div>
                        <div class="font-bold ${delinquent ? 'text-rose-400' : 'text-slate-100'}">${loan.apr.toFixed(1)}%</div>
                      </div>
                      <div>
                        <div class="text-[10px] text-slate-400">Missed</div>
                        <div class="font-bold ${delinquent ? 'text-rose-400' : 'text-slate-300'}">${loan.missedPayments}d</div>
                      </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-act="payoff-commercial-loan"
                        data-loan-id="${loan.id}"
                        data-amount="5000"
                        class="min-h-[40px] px-3 rounded-lg bg-[#141d31] border border-slate-700 hover:border-slate-600 text-slate-100 text-[12px] font-bold cursor-pointer transition-all"
                      >
                        Pay $5,000
                      </button>
                      <button
                        type="button"
                        data-act="payoff-commercial-loan"
                        data-loan-id="${loan.id}"
                        data-amount="${bal}"
                        class="min-h-[40px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold cursor-pointer transition-all"
                      >
                        Settle Full
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </section>
      </div>
    </div>
  `;
}
