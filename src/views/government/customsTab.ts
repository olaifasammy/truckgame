import { fmt } from '../../core/ui';
import { GOV_FEES } from '../../domain/trucks/registration';
import { OPERATING_AUTHORITIES } from '../../domain/dispatch/customs';
import { THIRTY_DAYS_MS, escHtml, formatShortDate, govIconSvg } from './types';

export function renderCustomsTab(S: any, now: number): string {
  const money = Number(S?.money || 0);
  const ezPassActive = Boolean(S?.ezPass && (!S.ezPassExpiresAt || S.ezPassExpiresAt > now));
  const ezPassRenewable = !ezPassActive || !S.ezPassExpiresAt || S.ezPassExpiresAt - now <= THIRTY_DAYS_MS;
  const hasBond = Boolean(S?.customsBond);
  const heldAuths: Record<string, boolean> = S?.operatingAuthorities || {};
  const authorityList = Object.values(OPERATING_AUTHORITIES);
  const heldCount = authorityList.filter((a) => Boolean(heldAuths[a.id])).length;

  return `
    <div class="space-y-4">
      <!-- Tolls & Customs Bond -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-amber-300 shrink-0">${govIconSvg('ticket', 'w-5 h-5')}</span>
            <div class="min-w-0">
              <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100 truncate">Toll Passes &amp; Customs Bond</h3>
              <div class="text-[11px] text-slate-400">Automated highway toll discounts and border tariff surety</div>
            </div>
          </div>
        </div>

        <div class="divide-y divide-slate-800/80">
          <!-- EZ-Pass row -->
          <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[13px] font-bold text-slate-100">Global EZ-Pass Subscription</span>
                ${
                  ezPassActive
                    ? `<span class="text-[11px] font-semibold text-emerald-400 font-mono tabular-nums">Active · Exp ${formatShortDate(S.ezPassExpiresAt)}</span>`
                    : `<span class="text-[11px] font-semibold text-slate-500">Inactive</span>`
                }
              </div>
              <p class="m-0 text-[11.5px] text-slate-400 leading-snug">
                30% discount on all automated highway toll gates across regional corridors for 1 year.
              </p>
            </div>
            <div class="shrink-0">
              ${
                ezPassActive && !ezPassRenewable
                  ? `
                    <div class="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-[12px] font-bold text-emerald-400">
                      ${govIconSvg('check', 'w-4 h-4')}
                      <span>Covered</span>
                    </div>
                  `
                  : `
                    <button
                      type="button"
                      data-act="buy-ez-pass"
                      ${money >= GOV_FEES.EZ_PASS_ANNUAL ? '' : 'disabled'}
                      class="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      ${ezPassActive ? 'Renew' : 'Activate'} · ${fmt(GOV_FEES.EZ_PASS_ANNUAL)}
                    </button>
                  `
              }
            </div>
          </div>

          <!-- Customs Bond row -->
          <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[13px] font-bold text-slate-100">Cross-Border Customs Bond</span>
                ${
                  hasBond
                    ? `<span class="text-[11px] font-semibold text-emerald-400">Active</span>`
                    : `<span class="text-[11px] font-semibold text-slate-500">Not Posted</span>`
                }
              </div>
              <p class="m-0 text-[11.5px] text-slate-400 leading-snug">
                Standing surety bond required for bonded international ADR/high-value/tender freight; waives $180 border clearance tariffs.
              </p>
            </div>
            <div class="shrink-0">
              ${
                hasBond
                  ? `
                    <div class="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-[12px] font-bold text-emerald-400">
                      ${govIconSvg('check', 'w-4 h-4')}
                      <span>Posted</span>
                    </div>
                  `
                  : `
                    <button
                      type="button"
                      data-act="buy-customs-bond"
                      ${money >= GOV_FEES.CUSTOMS_BOND ? '' : 'disabled'}
                      class="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      Post Bond · ${fmt(GOV_FEES.CUSTOMS_BOND)}
                    </button>
                  `
              }
            </div>
          </div>
        </div>
      </section>

      <!-- International Operating Authorities -->
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-sky-400 shrink-0">${govIconSvg('globe', 'w-5 h-5')}</span>
            <div class="min-w-0">
              <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100 truncate">Cross-Border Operating Authorities</h3>
              <div class="text-[11px] text-slate-400">Prevents 4h border holds &amp; $650 customs fines on international routes</div>
            </div>
          </div>
          <span class="font-mono tabular-nums text-[11.5px] font-bold text-slate-300 shrink-0">
            ${heldCount}/${authorityList.length}
          </span>
        </div>

        <div class="divide-y divide-slate-800/80">
          ${authorityList
            .map((auth) => {
              const owned = Boolean(heldAuths[auth.id]);
              const canAfford = money >= auth.cost;
              return `
                <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="min-w-0 space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-[13px] font-bold text-slate-100">${escHtml(auth.name)}</span>
                      <span class="font-mono text-[10.5px] font-semibold ${auth.region === 'Global' ? 'text-amber-300' : 'text-sky-400'}">${escHtml(auth.region)}</span>
                    </div>
                    <p class="m-0 text-[11.5px] text-slate-400 leading-snug">${escHtml(auth.desc)}</p>
                  </div>
                  <div class="shrink-0">
                    ${
                      owned
                        ? `
                          <div class="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-[12px] font-bold text-emerald-400">
                            ${govIconSvg('check', 'w-4 h-4')}
                            <span>Authorized</span>
                          </div>
                        `
                        : `
                          <button
                            type="button"
                            data-act="buy-operating-authority"
                            data-id="${escHtml(auth.id)}"
                            ${canAfford ? '' : 'disabled'}
                            class="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            Acquire · ${fmt(auth.cost)}
                          </button>
                        `
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;
}
