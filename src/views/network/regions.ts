import { fmtCompact } from '../../core/ui';
import { REGIONAL_HUBS, REGION_AUTHORITIES, RegionName, isRegionUnlocked } from '../../domain/logistics/network';
import { LOCATIONS } from '../../data/world';

export function renderRegionsTab(S: any): string {
  const regions = Object.keys(REGION_AUTHORITIES) as RegionName[];
  const depots: string[] = Array.isArray(S.depots) ? S.depots : [];

  return `
    <div class="space-y-3">
      <div class="rounded-2xl bg-[#11192b] border border-slate-800 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div class="min-w-0">
          <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Operating Authorities &amp; Permits</h3>
          <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">Unlock cross-border haulage licenses to acquire regional terminals and lanes</p>
        </div>
        <div class="font-mono tabular-nums text-[12px] text-slate-300">
          ${regions.filter(r => isRegionUnlocked(S, r)).length} / ${regions.length} Authorized
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${regions.map(rName => {
          const auth = REGION_AUTHORITIES[rName];
          const isUnlocked = isRegionUnlocked(S, rName);
          const canAfford = (S.money || 0) >= auth.cost;
          const regionCities = Object.values(LOCATIONS).filter(loc => loc.region === rName);
          const hubsInRegion = REGIONAL_HUBS.filter(h => h.region === rName);
          const ownedCount = hubsInRegion.filter(h => depots.includes(h.id)).length;
          const previewCities = regionCities.slice(0, 6).map(c => c.name).join(' · ');
          const remainingCities = Math.max(0, regionCities.length - 6);

          return `
            <article class="rounded-2xl bg-[#11192b] border ${isUnlocked ? 'border-emerald-500/35' : 'border-slate-800'} p-4 flex flex-col justify-between gap-3.5">
              <div class="space-y-2.5">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-start gap-3 min-w-0">
                    <div class="w-10 h-10 rounded-xl bg-[#0b1220] border border-slate-800 grid place-items-center text-[20px] shrink-0">
                      ${auth.flag}
                    </div>
                    <div class="min-w-0">
                      <div class="text-[11px] font-mono tabular-nums text-amber-300 font-semibold">
                        ${auth.code} · ${rName}
                      </div>
                      <h4 class="m-0 mt-0.5 text-[14px] font-extrabold text-slate-100 leading-snug">
                        ${auth.name}
                      </h4>
                    </div>
                  </div>
                </div>

                <p class="m-0 text-[12px] text-slate-300 leading-relaxed">
                  ${auth.description}
                </p>

                <div class="rounded-xl bg-[#0b1220] border border-slate-800 px-3 py-2.5 space-y-1.5 text-[11.5px]">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-slate-400">Terminals Owned</span>
                    <span class="font-mono tabular-nums font-bold ${ownedCount > 0 ? 'text-emerald-400' : 'text-slate-300'}">
                      ${ownedCount} / ${hubsInRegion.length} hubs
                    </span>
                  </div>
                  <div class="text-[11px] text-slate-400 truncate">
                    Coverage: <span class="text-slate-300">${previewCities}${remainingCities > 0 ? ` +${remainingCities} more` : ''}</span>
                  </div>
                </div>
              </div>

              <div class="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                ${isUnlocked ? `
                  <span class="text-[12px] font-bold text-emerald-400">Authority Active</span>
                  <button
                    type="button"
                    data-act="set-hub-tab-filter"
                    data-tab="hubs"
                    data-region="${rName}"
                    class="min-h-[40px] px-3.5 rounded-lg bg-[#0b1220] border border-slate-700 text-[12px] font-bold text-slate-200 hover:border-amber-400/60 cursor-pointer whitespace-nowrap"
                  >
                    Browse Hubs
                  </button>
                ` : `
                  <div>
                    <div class="text-[10.5px] text-slate-400">Permit Fee</div>
                    <div class="font-mono tabular-nums text-[14px] font-extrabold ${canAfford ? 'text-slate-100' : 'text-rose-400'}">
                      ${fmtCompact(auth.cost)}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-act="unlock-region"
                    data-region="${rName}"
                    ${!canAfford ? 'disabled' : ''}
                    class="min-h-[42px] px-4 rounded-xl bg-amber-400 text-slate-950 text-[12.5px] font-extrabold hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    Obtain Authority
                  </button>
                `}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;
}
