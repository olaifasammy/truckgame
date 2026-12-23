import { fmt } from '../../core/ui';
import { FREIGHT_LICENSES } from '../../domain/freight/licenses';
import { escHtml, getLicenseIconSvg, govIconSvg } from './types';

export function renderLicensesTab(S: any): string {
  const money = Number(S?.money || 0);
  const ownedIds: string[] = Array.isArray(S?.licenses) ? S.licenses : ['standard'];
  const allLicenses = Object.values(FREIGHT_LICENSES);
  const activeCount = allLicenses.filter((lic) => lic.id === 'standard' || ownedIds.includes(lic.id)).length;

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 overflow-hidden">
      <div class="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <h3 class="m-0 text-[13.5px] font-extrabold text-slate-100">Freight Operating Licenses</h3>
          <div class="text-[11px] text-slate-400">Unlock specialized cargo contracts across hazmat, cold-chain, and heavy haul</div>
        </div>
        <span class="font-mono tabular-nums text-[11.5px] font-bold text-amber-300 shrink-0">
          ${activeCount}/${allLicenses.length}
        </span>
      </div>

      <div class="divide-y divide-slate-800/80">
        ${allLicenses
          .map((lic) => {
            const owned = lic.id === 'standard' || ownedIds.includes(lic.id);
            const canAfford = money >= lic.price;

            return `
              <div class="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0 flex-1">
                  <div class="w-10 h-10 rounded-xl grid place-items-center shrink-0 mt-0.5 ${owned ? 'bg-emerald-500/12 text-emerald-400' : 'bg-slate-800/90 text-amber-300'}">
                    ${getLicenseIconSvg(lic.id, 'w-5 h-5')}
                  </div>
                  <div class="min-w-0 space-y-1">
                    <div class="text-[13px] font-bold text-slate-100 leading-snug">${escHtml(lic.name)}</div>
                    <div class="text-[10.5px] font-mono text-slate-400 truncate">
                      ${escHtml(lic.code)} · ${escHtml(lic.regulatoryBody)}
                    </div>
                    <p class="m-0 text-[11.5px] text-slate-400 leading-relaxed">${escHtml(lic.description)}</p>
                    <div class="text-[11px] text-slate-300">
                      <span class="text-slate-500">Unlocks:</span> ${escHtml(lic.requiredFor)}
                    </div>
                  </div>
                </div>

                <div class="shrink-0 sm:pl-2">
                  ${
                    owned
                      ? `
                        <div class="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-[12px] font-bold text-emerald-400">
                          ${govIconSvg('check', 'w-4 h-4')}
                          <span>Active</span>
                        </div>
                      `
                      : `
                        <button
                          type="button"
                          data-act="buy-gov-license"
                          data-id="${escHtml(lic.id)}"
                          ${canAfford ? '' : 'disabled'}
                          class="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12px] font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          Acquire · ${fmt(lic.price)}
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
  `;
}
