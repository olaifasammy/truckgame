import { fmt } from '../../core/ui';
import { DotViolationRecord, getCompanySafetyRating } from '../../domain/trucks/registration';
import { FleetComplianceSummary, escHtml, govIconSvg } from './types';

export function renderComplianceTab(S: any, summary: FleetComplianceSummary): string {
  const safety = getCompanySafetyRating(S);
  const violations: DotViolationRecord[] = Array.isArray(S?.violations) ? S.violations : [];
  const money = Number(S?.money || 0);
  const canSettleAll = safety.unpaidCount > 0 && money >= safety.unpaidTotal;

  const gradeTone =
    safety.grade === 'GRADE A'
      ? 'text-emerald-400'
      : safety.grade === 'CONDITIONAL'
        ? 'text-amber-300'
        : 'text-rose-400';

  const gradeBg =
    safety.grade === 'GRADE A'
      ? 'bg-emerald-500/10 border-emerald-500/25'
      : safety.grade === 'CONDITIONAL'
        ? 'bg-amber-500/10 border-amber-500/25'
        : 'bg-rose-500/10 border-rose-500/30';

  const fleetIssues = summary.unregisteredCount + summary.taxExpiredCount + summary.inspectionExpiredCount;

  return `
    <div class="space-y-4">
      <!-- Safety Rating Card -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3.5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-start gap-3 min-w-0">
            <div class="w-11 h-11 rounded-xl border ${gradeBg} ${gradeTone} grid place-items-center shrink-0">
              ${govIconSvg('scale', 'w-5 h-5')}
            </div>
            <div class="min-w-0">
              <div class="text-[11px] text-slate-400 font-medium">FMCSA Carrier Safety Rating</div>
              <div class="text-[16px] font-extrabold font-mono tracking-tight ${gradeTone} mt-0.5">${escHtml(safety.grade)}</div>
              <div class="text-[11.5px] text-slate-400 mt-0.5 leading-snug">
                3+ unpaid citations or $10,000+ in fines places an automatic dispatch hold on your fleet.
              </div>
            </div>
          </div>

          ${
            safety.unpaidCount > 0
              ? `
                <button
                  type="button"
                  data-act="pay-all-dot-violations"
                  ${canSettleAll ? '' : 'disabled'}
                  class="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  Settle All · ${fmt(safety.unpaidTotal)}
                </button>
              `
              : ''
          }
        </div>

        <div class="grid grid-cols-3 divide-x divide-slate-800 pt-3 border-t border-slate-800/80">
          <div class="pr-3">
            <div class="text-[10.5px] text-slate-400">Unpaid Fines</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold ${safety.unpaidCount > 0 ? 'text-rose-400' : 'text-emerald-400'}">
              ${safety.unpaidCount}
            </div>
          </div>
          <div class="px-3">
            <div class="text-[10.5px] text-slate-400">Balance Due</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold ${safety.unpaidTotal > 0 ? 'text-rose-400' : 'text-slate-100'}">
              ${fmt(safety.unpaidTotal)}
            </div>
          </div>
          <div class="pl-3">
            <div class="text-[10.5px] text-slate-400">Hold Threshold</div>
            <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-slate-200">3 / $10k</div>
          </div>
        </div>
      </section>

      ${
        fleetIssues > 0
          ? `
            <div class="rounded-2xl bg-[#11192b] border border-amber-400/25 px-4 py-3 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[12.5px] font-bold text-amber-300">Fleet Permit Action Needed</div>
                <div class="text-[11.5px] text-slate-400 mt-0.5 font-mono tabular-nums">
                  ${summary.unregisteredCount} unregistered · ${summary.taxExpiredCount} tax expired · ${summary.inspectionExpiredCount} DOT expired
                </div>
              </div>
              <button
                type="button"
                data-act="set-gov-dept"
                data-dept="dmv"
                class="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-[12px] font-bold cursor-pointer shrink-0"
              >
                Open DMV
              </button>
            </div>
          `
          : ''
      }

      <!-- Citations Ledger -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">Regulatory Citations</h3>
          <span class="font-mono tabular-nums text-[11px] text-slate-400">${violations.length} recorded</span>
        </div>

        ${
          violations.length === 0
            ? `
              <div class="px-5 py-10 text-center">
                <div class="w-11 h-11 mx-auto rounded-xl bg-emerald-500/10 text-emerald-400 grid place-items-center mb-3">
                  ${govIconSvg('check', 'w-5 h-5')}
                </div>
                <div class="text-[14px] font-bold text-slate-100">Clean compliance record</div>
                <div class="text-[12px] text-slate-400 mt-1">Zero outstanding DOT citations or regulatory holds.</div>
              </div>
            `
            : `
              <div class="divide-y divide-slate-800/80">
                ${violations
                  .slice(0, 20)
                  .map((v) => {
                    const canPay = !v.paid && money >= v.fine;
                    const meta = [
                      v.truckCode ? `Unit ${v.truckCode}` : '',
                      v.driverName || '',
                      new Date(v.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return `
                      <div class="px-4 py-3 flex items-center justify-between gap-3">
                        <div class="min-w-0">
                          <div class="text-[12.5px] font-bold text-slate-100 truncate">${escHtml(v.reason)}</div>
                          <div class="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5 truncate">${escHtml(meta)}</div>
                        </div>
                        <div class="shrink-0">
                          ${
                            v.paid
                              ? `<span class="text-[11.5px] font-mono tabular-nums font-bold text-emerald-400">Paid ${fmt(v.fine)}</span>`
                              : `
                                <button
                                  type="button"
                                  data-act="pay-dot-violation"
                                  data-id="${v.id}"
                                  ${canPay ? '' : 'disabled'}
                                  class="min-h-[40px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold font-mono tabular-nums cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                >
                                  Pay ${fmt(v.fine)}
                                </button>
                              `
                          }
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
        }
      </section>
    </div>
  `;
}
