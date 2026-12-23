import { fmt, fmtCompact, action } from '../../../core/ui';
import { refresh } from '../../../core/store';
import { calculateBalanceSheet, calculateIncomeStatement } from '../../../domain/finance/accounting';

let selectedDayKey: string = 'today';
let ledgerFilter: 'all' | 'expense' | 'revenue' = 'all';
let ledgerCategory: string = 'all';
let ledgerSearch: string = '';
let ledgerPage: number = 1;
let ledgerCollapsed: boolean = false;
const LEDGER_PAGE_SIZE = 8;

const LEDGER_CATEGORY_GROUPS: { id: string; label: string; match: (cat: string) => boolean }[] = [
  { id: 'all', label: 'All Categories', match: () => true },
  { id: 'freight', label: 'Freight & Tenders', match: c => c === 'revenue_freight' || c === 'revenue_bonus' },
  { id: 'fuel', label: 'Fuel & Energy', match: c => c === 'expense_fuel' },
  { id: 'payroll', label: 'Payroll & Crew', match: c => c === 'expense_payroll' },
  { id: 'maintenance', label: 'Maintenance & Repairs', match: c => c === 'expense_maintenance' },
  { id: 'tolls', label: 'Tolls & Permits', match: c => c === 'expense_toll' || c === 'expense_permit' },
  { id: 'assets', label: 'Fleet & Hubs', match: c => c === 'expense_purchase' || c === 'expense_unlock' || c === 'revenue_asset' },
  { id: 'finance', label: 'Finance & Markets', match: c => c === 'expense_finance' || c === 'expense_crypto' || c === 'revenue_crypto' },
  { id: 'other', label: 'Other', match: c => c === 'expense_other' || c === 'revenue_other' }
];

function formatLedgerCategory(cat: string): string {
  switch (cat) {
    case 'revenue_freight': return 'Freight';
    case 'revenue_bonus': return 'Bonus';
    case 'revenue_crypto': return 'Crypto Sale';
    case 'revenue_asset': return 'Asset Sale';
    case 'expense_fuel': return 'Fuel';
    case 'expense_toll': return 'Toll';
    case 'expense_payroll': return 'Payroll';
    case 'expense_maintenance': return 'Repair';
    case 'expense_purchase': return 'Acquisition';
    case 'expense_permit': return 'Permit';
    case 'expense_unlock': return 'Expansion';
    case 'expense_crypto': return 'Crypto Buy';
    case 'expense_finance': return 'Finance';
    default: return (cat || 'General').replace(/^(revenue_|expense_)/, '');
  }
}

function escapeHtmlAttr(val: string): string {
  return String(val || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

action('finance-select-day', d => {
  selectedDayKey = (d as any).day || 'today';
  refresh();
});

action('finance-ledger-filter', d => {
  ledgerFilter = ((d as any).filter || 'all') as 'all' | 'expense' | 'revenue';
  ledgerPage = 1;
  refresh();
});

action('finance-ledger-cat', d => {
  if ((d as any).value === undefined) return;
  ledgerCategory = (d as any).value || 'all';
  ledgerPage = 1;
  refresh();
});

action('finance-ledger-search', d => {
  if ((d as any).value === undefined) return;
  ledgerSearch = String((d as any).value || '');
  ledgerPage = 1;
  refresh();
  if (typeof document !== 'undefined') {
    requestAnimationFrame(() => {
      const el = document.getElementById('treasury-ledger-search') as HTMLInputElement | null;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
  }
});

action('finance-ledger-page', d => {
  const targetPage = Number((d as any).page);
  if (Number.isFinite(targetPage) && targetPage >= 1) {
    ledgerPage = Math.floor(targetPage);
    refresh();
  }
});

action('finance-ledger-toggle', () => {
  ledgerCollapsed = !ledgerCollapsed;
  refresh();
});

action('finance-ledger-reset', () => {
  ledgerFilter = 'all';
  ledgerCategory = 'all';
  ledgerSearch = '';
  ledgerPage = 1;
  refresh();
});

function buildDayRecord(S: any, dayKey: string) {
  if (dayKey === 'today') {
    const ds = S.dailyStats || {};
    const revenue = Math.round(ds.revenue || 0);
    const fuel = Math.round(ds.fuel || 0);
    const salaries = Math.round(ds.salaries || 0);
    const maintenance = Math.round(ds.maintenance || 0);
    const insurance = Math.round(ds.insurance || 0);
    const loans = Math.round(ds.loans || 0);
    const parking = Math.round(ds.parking || 0);
    const leases = Math.round(ds.leases || 0);
    const overdraftInterest = Math.round(ds.overdraftInterest || 0);
    const tolls = Math.round(ds.tolls || 0);
    const totalExpenses = fuel + salaries + maintenance + insurance + loans + parking + leases + overdraftInterest + tolls;
    return {
      date: S.dailyAccountingDate || new Date().toISOString().slice(0, 10),
      revenue,
      fuel,
      salaries,
      maintenance,
      insurance,
      loans,
      parking,
      leases,
      overdraftInterest,
      tolls,
      totalExpenses,
      net: revenue - totalExpenses
    };
  }

  const hist = (S.dailyHistory || []).find((h: any) => h.date === dayKey);
  if (hist) {
    const totalExpenses = (hist.fuel || 0) + (hist.salaries || 0) + (hist.maintenance || 0) +
      (hist.insurance || 0) + (hist.loans || 0) + (hist.parking || 0) +
      (hist.leases || 0) + (hist.overdraftInterest || 0) + (hist.tolls || 0);
    return { ...hist, totalExpenses };
  }

  return null;
}

function renderDailyAuditSection(S: any): string {
  const history: any[] = Array.isArray(S.dailyHistory) ? S.dailyHistory : [];
  if (selectedDayKey !== 'today' && !history.some(h => h.date === selectedDayKey)) {
    selectedDayKey = 'today';
  }
  const rec = buildDayRecord(S, selectedDayKey) || buildDayRecord(S, 'today')!;

  const expenseRows = [
    { label: 'Fuel & DEF', value: rec.fuel || 0, hint: 'Diesel, AdBlue & hub refueling' },
    { label: 'Driver Salaries & Wages', value: rec.salaries || 0, hint: 'Daily payroll + trip wages' },
    { label: 'Maintenance & Repairs', value: rec.maintenance || 0, hint: 'Workshops, parts & breakdowns' },
    { label: 'Hub Overflow & Parking Fees', value: rec.parking || 0, hint: 'Trucks parked outside owned hubs or over berth capacity' },
    { label: 'Insurance Policies', value: rec.insurance || 0, hint: 'Fleet & cargo coverage' },
    { label: 'Tractor Leases', value: rec.leases || 0, hint: 'Daily lease installments' },
    { label: 'Commercial Loan Service', value: rec.loans || 0, hint: 'Principal & interest payments' },
    { label: 'Overdraft Interest (18% APR)', value: rec.overdraftInterest || 0, hint: 'Charged whenever cash drops below $0' },
    { label: 'Tolls & Tariffs', value: rec.tolls || 0, hint: 'Highway tolls & border charges' }
  ];

  const sortedExpenses = [...expenseRows].sort((a, b) => b.value - a.value);
  const topDrain = sortedExpenses[0];
  const hiddenWarnings: string[] = [];
  if ((rec.parking || 0) > 0) hiddenWarnings.push(`Overflow Parking is costing ${fmt(rec.parking)} — station idle trucks at hubs with open berths.`);
  if ((rec.overdraftInterest || 0) > 0) hiddenWarnings.push(`Overdraft Interest is costing ${fmt(rec.overdraftInterest)} — keep cash above $0.`);
  if ((rec.salaries || 0) > (rec.revenue || 0) && (rec.salaries || 0) > 0) hiddenWarnings.push(`Driver Salaries (${fmt(rec.salaries)}) exceed Revenue (${fmt(rec.revenue)}) — idle drivers still draw daily pay.`);

  const ledger: any[] = Array.isArray(S.ledger) ? [...S.ledger].reverse() : [];
  const catGroup = LEDGER_CATEGORY_GROUPS.find(g => g.id === ledgerCategory) || LEDGER_CATEGORY_GROUPS[0];
  const q = ledgerSearch.trim().toLowerCase();

  const filteredLedger = ledger.filter((entry: any) => {
    if (ledgerFilter === 'revenue' && !(entry.amount > 0)) return false;
    if (ledgerFilter === 'expense' && !(entry.amount < 0)) return false;
    if (!catGroup.match(entry.category || '')) return false;
    if (q) {
      const desc = String(entry.description || '').toLowerCase();
      const catLabel = formatLedgerCategory(entry.category || '').toLowerCase();
      if (!desc.includes(q) && !catLabel.includes(q)) return false;
    }
    return true;
  });

  const totalFiltered = filteredLedger.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / LEDGER_PAGE_SIZE));
  if (ledgerPage > totalPages) ledgerPage = totalPages;
  const startIdx = (ledgerPage - 1) * LEDGER_PAGE_SIZE;
  const pageEntries = filteredLedger.slice(startIdx, startIdx + LEDGER_PAGE_SIZE);

  const matchedInflow = filteredLedger.reduce((sum, tx) => sum + (tx.amount > 0 ? tx.amount : 0), 0);
  const matchedOutflow = filteredLedger.reduce((sum, tx) => sum + (tx.amount < 0 ? Math.abs(tx.amount) : 0), 0);
  const hasActiveFilter = ledgerFilter !== 'all' || ledgerCategory !== 'all' || q.length > 0;

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
      <div class="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-slate-800">
        <div>
          <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Daily Cashflow &amp; Ledger Audit</h3>
          <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">Recorded revenue and expenses for today and prior operating days</p>
        </div>
        <div class="text-right">
          <div class="text-[10.5px] text-slate-400 font-semibold uppercase tracking-wide">${selectedDayKey === 'today' ? 'Today Net' : `${rec.date} Net`}</div>
          <div class="font-mono tabular-nums text-[18px] font-extrabold ${rec.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
            ${rec.net >= 0 ? '+' : ''}${fmt(rec.net)}
          </div>
        </div>
      </div>

      <!-- Day Switcher -->
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          data-act="finance-select-day"
          data-day="today"
          class="min-h-[38px] px-3 rounded-lg text-[11.5px] font-bold whitespace-nowrap cursor-pointer transition-all shrink-0 ${selectedDayKey === 'today' ? 'bg-amber-400 text-slate-950' : 'bg-[#0b1220] border border-slate-800 text-slate-300 hover:border-slate-700'}"
        >
          Today · ${S.dailyAccountingDate || 'Live'}
        </button>
        ${history.map((h: any) => `
          <button
            type="button"
            data-act="finance-select-day"
            data-day="${h.date}"
            class="min-h-[38px] px-3 rounded-lg text-[11.5px] font-semibold font-mono tabular-nums whitespace-nowrap cursor-pointer transition-all shrink-0 ${selectedDayKey === h.date ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-[#0b1220] border border-slate-800 text-slate-300 hover:border-slate-700'}"
          >
            ${h.date} (${h.net >= 0 ? '+' : ''}${fmtCompact(h.net)})
          </button>
        `).join('')}
      </div>

      <!-- Pending Payroll Strip -->
      <div class="flex items-center justify-between gap-3 flex-wrap px-3.5 py-2.5 rounded-xl bg-[#0b1220] border border-slate-800 text-[12px]">
        <span class="text-slate-400 font-medium">Accrued Weekly Payroll (End-of-Week Settlement)</span>
        <span class="font-mono tabular-nums font-bold text-amber-300">
          ${fmt(Math.round(S.accruedPayroll || 0))} · Payday in ${Math.max(0, 7 - (S.payrollWeekDays || 0)).toFixed(1)}d
        </span>
      </div>

      ${hiddenWarnings.length > 0 || (topDrain && topDrain.value > 0) ? `
        <div class="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-3 space-y-1 text-[12px]">
          <div class="text-[11px] font-extrabold uppercase tracking-wide text-amber-300">Cost-Drain Diagnostic</div>
          ${topDrain && topDrain.value > 0 ? `<div class="text-slate-200">Largest expense: <strong class="text-slate-100">${topDrain.label}</strong> (<span class="font-mono tabular-nums">${fmt(topDrain.value)}</span>)</div>` : ''}
          ${hiddenWarnings.map(w => `<div class="text-rose-300">${w}</div>`).join('')}
        </div>
      ` : ''}

      <!-- Revenue vs Expense Breakdown -->
      <div class="divide-y divide-slate-800/80 text-[12.5px]">
        <div class="py-2.5 flex items-center justify-between gap-3">
          <span class="font-bold text-emerald-400">Total Revenue Recorded</span>
          <span class="font-mono tabular-nums font-extrabold text-emerald-400">+${fmt(rec.revenue || 0)}</span>
        </div>
        ${expenseRows.map(row => `
          <div class="py-2.5 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="${row.value > 0 ? 'text-slate-200 font-semibold' : 'text-slate-400 font-medium'}">${row.label}</div>
              <div class="text-[11px] text-slate-500">${row.hint}</div>
            </div>
            <div class="font-mono tabular-nums font-bold shrink-0 ${row.value > 0 ? 'text-rose-400' : 'text-slate-500'}">
              ${row.value > 0 ? `-${fmt(row.value)}` : '$0'}
            </div>
          </div>
        `).join('')}
        <div class="pt-3 flex items-center justify-between gap-3 font-extrabold">
          <span class="text-slate-100">Total Expenses</span>
          <span class="font-mono tabular-nums text-rose-400">-${fmt(rec.totalExpenses || 0)}</span>
        </div>
      </div>

      <!-- Paginated & Searchable Transaction Ledger -->
      <div class="pt-3 border-t border-slate-800 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h4 class="m-0 text-[13px] font-bold text-slate-100">
              Transaction Ledger <span class="font-mono tabular-nums text-slate-400 font-semibold">(${ledger.length} recorded)</span>
            </h4>
            <div class="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              Matched Inflow <span class="text-emerald-400">+${fmtCompact(matchedInflow)}</span> · Outflow <span class="text-rose-400">-${fmtCompact(matchedOutflow)}</span>
            </div>
          </div>

          <button
            type="button"
            data-act="finance-ledger-toggle"
            class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[11.5px] font-semibold text-slate-300 hover:border-slate-700 cursor-pointer whitespace-nowrap"
          >
            ${ledgerCollapsed ? 'Show Entries' : 'Hide Entries'}
          </button>
        </div>

        ${!ledgerCollapsed ? `
          <!-- Ledger Controls: Flow Filter, Category Select & Search -->
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div class="sm:col-span-5 relative">
              <input
                id="treasury-ledger-search"
                type="text"
                value="${escapeHtmlAttr(ledgerSearch)}"
                data-act="finance-ledger-search"
                placeholder="Search description or category..."
                class="w-full min-h-[40px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[12px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div class="sm:col-span-3">
              <select
                id="treasury-ledger-cat"
                data-act="finance-ledger-cat"
                aria-label="Ledger category filter"
                class="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0b1220] border border-slate-800 text-[12px] text-slate-200 focus:outline-none focus:border-amber-400"
              >
                ${LEDGER_CATEGORY_GROUPS.map(g => `
                  <option value="${g.id}" ${ledgerCategory === g.id ? 'selected' : ''}>${g.label}</option>
                `).join('')}
              </select>
            </div>

            <div class="sm:col-span-4 flex items-center gap-1 p-1 rounded-lg bg-[#0b1220] border border-slate-800">
              ${([
                { id: 'all', label: 'All' },
                { id: 'revenue', label: 'Inflow' },
                { id: 'expense', label: 'Outflow' }
              ] as const).map(f => `
                <button
                  type="button"
                  data-act="finance-ledger-filter"
                  data-filter="${f.id}"
                  class="flex-1 min-h-[32px] px-2 rounded-md text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap ${ledgerFilter === f.id ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'}"
                >
                  ${f.label}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="divide-y divide-slate-800/80 rounded-xl bg-[#0b1220] border border-slate-800 px-3.5">
            ${pageEntries.length === 0 ? `
              <div class="py-6 text-center space-y-2">
                <div class="text-[12px] text-slate-400">No ledger transactions match the active filter.</div>
                ${hasActiveFilter ? `
                  <button
                    type="button"
                    data-act="finance-ledger-reset"
                    class="min-h-[36px] px-3 rounded-lg bg-slate-800 text-slate-200 text-[11.5px] font-semibold cursor-pointer"
                  >
                    Reset Filters
                  </button>
                ` : ''}
              </div>
            ` : pageEntries.map((tx: any) => {
              const isPos = tx.amount >= 0;
              const dateStr = new Date(tx.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
              const catName = formatLedgerCategory(tx.category || '');
              return `
                <div class="py-2.5 flex items-center justify-between gap-3 text-[12px]">
                  <div class="min-w-0 flex-1">
                    <div class="font-semibold text-slate-100 truncate">${tx.description}</div>
                    <div class="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">${dateStr} · ${catName}</div>
                  </div>
                  <div class="font-mono tabular-nums font-bold shrink-0 ${isPos ? 'text-emerald-400' : 'text-rose-400'}">
                    ${isPos ? '+' : ''}${fmt(tx.amount)}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Pagination Footer -->
          <div class="flex items-center justify-between gap-2 flex-wrap text-[11.5px] text-slate-400">
            <div class="font-mono tabular-nums">
              ${totalFiltered === 0
                ? '0 matching entries'
                : `Showing ${startIdx + 1}–${Math.min(startIdx + LEDGER_PAGE_SIZE, totalFiltered)} of ${totalFiltered}`}
              ${hasActiveFilter ? `
                · <button type="button" data-act="finance-ledger-reset" class="text-amber-300 hover:underline font-sans font-semibold cursor-pointer">Clear filter</button>
              ` : ''}
            </div>

            ${totalPages > 1 ? `
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  data-act="finance-ledger-page"
                  data-page="${ledgerPage - 1}"
                  ${ledgerPage <= 1 ? 'disabled' : ''}
                  class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[11.5px] font-semibold text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer hover:border-slate-700"
                >
                  Prev
                </button>
                <span class="px-2 font-mono tabular-nums text-[11.5px] text-slate-300">
                  ${ledgerPage} / ${totalPages}
                </span>
                <button
                  type="button"
                  data-act="finance-ledger-page"
                  data-page="${ledgerPage + 1}"
                  ${ledgerPage >= totalPages ? 'disabled' : ''}
                  class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-slate-800 text-[11.5px] font-semibold text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer hover:border-slate-700"
                >
                  Next
                </button>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    </section>
  `;
}

export function renderTreasuryTab(S: any): string {
  const bs = calculateBalanceSheet(S);
  const pnl = calculateIncomeStatement(S);

  return `
    <div class="space-y-3">
      ${renderDailyAuditSection(S)}

      <!-- Quick Valuation Pair -->
      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-4">
          <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Cumulative Freight Income</div>
          <div class="mt-1 font-mono tabular-nums text-[17px] font-extrabold text-emerald-400">${fmt(pnl.freightRevenueUsd)}</div>
        </div>
        <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-4">
          <div class="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Net Enterprise Equity</div>
          <div class="mt-1 font-mono tabular-nums text-[17px] font-extrabold text-amber-300">${fmt(bs.netEnterpriseValueUsd)}</div>
        </div>
      </div>

      <!-- Recurring Daily Income Statement & Balance Sheet (2-col on desktop) -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        <!-- Income Statement -->
        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
          <div class="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Recurring Income Statement</h3>
              <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">Projected daily inflows &amp; fixed obligations</p>
            </div>
            <div class="text-right">
              <div class="text-[10.5px] text-slate-400 uppercase">Daily Cashflow</div>
              <div class="font-mono tabular-nums text-[16px] font-extrabold ${pnl.netDailyCashflowUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
                ${pnl.netDailyCashflowUsd >= 0 ? `+${fmt(pnl.netDailyCashflowUsd)}` : `-${fmt(Math.abs(pnl.netDailyCashflowUsd))}`}
              </div>
            </div>
          </div>

          <div>
            <div class="text-[11px] font-bold uppercase tracking-wide text-emerald-400 pb-2 border-b border-slate-800">
              Operating Inflows
            </div>
            <div class="divide-y divide-slate-800/80 text-[12.5px]">
              <div class="py-2.5 flex justify-between gap-3">
                <span class="text-slate-200">Expected Freight Operations</span>
                <span class="font-mono tabular-nums font-bold text-emerald-400">+${fmt(pnl.expectedFreightInflowUsd)}</span>
              </div>
              <div class="py-2.5 flex justify-between gap-3">
                <span class="text-slate-400">Terminal Cross-Docking</span>
                <span class="font-mono tabular-nums font-bold text-slate-200">+${fmt(pnl.warehouseInflowUsd)}</span>
              </div>
            </div>
          </div>

          <div>
            <div class="text-[11px] font-bold uppercase tracking-wide text-rose-400 pb-2 border-b border-slate-800">
              Fixed Daily Operating Expenses
            </div>
            <div class="divide-y divide-slate-800/80 text-[12.5px]">
              <div class="py-2.5 flex justify-between gap-3">
                <span class="text-slate-200">CDL Driver Payroll</span>
                <span class="font-mono tabular-nums font-bold text-rose-400">-${fmt(pnl.driverPayrollUsd)}</span>
              </div>
              <div class="py-2.5 flex justify-between gap-3">
                <span class="text-slate-400">Insurance Policies</span>
                <span class="font-mono tabular-nums font-bold text-rose-400">-${fmt(pnl.insuranceExpenseUsd)}</span>
              </div>
              <div class="py-2.5 flex justify-between gap-3">
                <span class="text-slate-400">Debt Service &amp; Interest</span>
                <span class="font-mono tabular-nums font-bold text-rose-400">-${fmt(pnl.debtServiceUsd)}</span>
              </div>
              <div class="py-2.5 flex justify-between gap-3">
                <span class="text-slate-400">Equipment Leases</span>
                <span class="font-mono tabular-nums font-bold text-rose-400">-${fmt(pnl.leaseExpenseUsd)}</span>
              </div>
            </div>
          </div>

          <div class="rounded-xl bg-[#0b1220] border border-slate-800 px-3.5 py-3 flex items-center justify-between gap-3">
            <div>
              <div class="text-[10.5px] text-slate-400 uppercase font-semibold">Liquidity Runway</div>
              <div class="text-[12px] font-bold text-slate-200 mt-0.5">Cash Sustainability</div>
            </div>
            <div class="font-mono tabular-nums text-[13px] font-extrabold ${pnl.runwayDays === null ? 'text-emerald-400' : 'text-amber-300'}">
              ${pnl.runwayDays === null ? 'Self-Sustaining' : `${pnl.runwayDays} Days Left`}
            </div>
          </div>
        </section>

        <!-- Enterprise Balance Sheet -->
        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
          <div class="pb-3 border-b border-slate-800">
            <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Enterprise Balance Sheet</h3>
            <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">Fair market value of corporate assets and liabilities</p>
          </div>

          <div>
            <div class="text-[11px] font-bold uppercase tracking-wide text-slate-400 pb-2 border-b border-slate-800">
              Assets
            </div>
            <div class="divide-y divide-slate-800/80 text-[12.5px]">
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-200">Liquid Cash Reserve</span>
                <span class="font-mono tabular-nums font-bold text-slate-100">${fmt(bs.liquidCash)}</span>
              </div>
              <div class="py-2 flex justify-between gap-3">
                <span class="text-amber-300">Fleet Bonds (${bs.bondsCount % 1 === 0 ? bs.bondsCount : bs.bondsCount.toFixed(2)} FLB)</span>
                <span class="font-mono tabular-nums font-bold text-amber-300">${fmt(bs.bondsValueUsd)}</span>
              </div>
              ${bs.cryptoValueUsd > 0 ? `
                <div class="py-2 flex justify-between gap-3">
                  <span class="text-emerald-400">Digital Crypto Holdings</span>
                  <span class="font-mono tabular-nums font-bold text-emerald-400">${fmt(bs.cryptoValueUsd)}</span>
                </div>
              ` : ''}
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-400">Tractor Fleet (${bs.fleetTractorsCount} Units)</span>
                <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.fleetTractorsValueUsd)}</span>
              </div>
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-400">Yard Trailers (${bs.yardTrailersCount})</span>
                <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.yardTrailersValueUsd)}</span>
              </div>
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-400">Regional Hub Terminals (${bs.hubTerminalsCount})</span>
                <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.hubTerminalsValueUsd)}</span>
              </div>
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-400">HQ Garage Facility (Lv.${bs.garageLevel})</span>
                <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.garageFacilityValueUsd)}</span>
              </div>
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-400">Warehouse Upgrades</span>
                <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.warehouseUpgradesValueUsd)}</span>
              </div>
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-400">Fuel Bunkers &amp; Diesel Stock</span>
                <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.fuelBunkerFacilityValueUsd + bs.fuelInventoryValueUsd)}</span>
              </div>
              ${bs.sparePartsInventoryValueUsd > 0 ? `
                <div class="py-2 flex justify-between gap-3">
                  <span class="text-slate-400">Spare Parts Inventory</span>
                  <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.sparePartsInventoryValueUsd)}</span>
                </div>
              ` : ''}
              ${bs.officesValueUsd > 0 ? `
                <div class="py-2 flex justify-between gap-3">
                  <span class="text-slate-400">Regional Commercial Offices</span>
                  <span class="font-mono tabular-nums font-semibold text-slate-200">${fmt(bs.officesValueUsd)}</span>
                </div>
              ` : ''}
              <div class="pt-3 flex justify-between gap-3 font-extrabold">
                <span class="text-slate-100">Total Gross Assets</span>
                <span class="font-mono tabular-nums text-emerald-400">${fmt(bs.totalAssetsUsd)}</span>
              </div>
            </div>
          </div>

          <div>
            <div class="text-[11px] font-bold uppercase tracking-wide text-rose-400 pb-2 border-b border-slate-800">
              Liabilities
            </div>
            <div class="divide-y divide-slate-800/80 text-[12.5px]">
              <div class="py-2 flex justify-between gap-3">
                <span class="text-slate-200">Commercial Loan Principal</span>
                <span class="font-mono tabular-nums font-bold text-rose-400">-${fmt(bs.loanDebtUsd)}</span>
              </div>
              ${bs.leaseObligationsUsd > 0 ? `
                <div class="py-2 flex justify-between gap-3">
                  <span class="text-slate-400">Equipment Lease Obligations</span>
                  <span class="font-mono tabular-nums font-bold text-rose-400">-${fmt(bs.leaseObligationsUsd)}</span>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="rounded-xl bg-[#0b1220] border border-amber-400/30 px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div class="text-[10.5px] font-bold uppercase tracking-wide text-amber-300">Shareholder Equity</div>
              <div class="text-[13px] font-extrabold text-slate-100">Net Enterprise Value</div>
            </div>
            <div class="font-mono tabular-nums text-[18px] font-extrabold text-amber-300">${fmt(bs.netEnterpriseValueUsd)}</div>
          </div>
        </section>
      </div>
    </div>
  `;
}
